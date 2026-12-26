# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "numpy==2.5.3",
#   "rasterio==1.5.2",
#   "pillow==12.3.0",
#   "pmtiles==3.8.2",
# ]
# ///
"""Draw the land under the atlas in the two themes of the site, and pack each as one PMTiles archive.

    uv run tools/maps/build_basemap.py --raw /Volumes/LaCie/morocco-museum-raw --work <folder> --out <folder> \
        --edition proof --frame-zooms 5-7 --box-zooms 8-10 --box=-5.95,33.35,-3.55,35.0

What is drawn: hill shading from the heights of the Copernicus DEM GLO-30, and six kinds of ground from ESA
WorldCover 2021 (bare ground and sand, scrub and grass, cropped or irrigated land, forest, built land, water). The sea is
the water of WorldCover too. Nothing else is read, so the picture holds no boundary line, no road and no name, and
the ground on both sides of every border is drawn in one way.

The work goes from the sources straight to the tiles, one block of four tiles at a time, with one process and
without rasters in between. For each zoom the tool reads the coarsest level of the source files that still has more
detail than the tile. A run holds 1.6 gigabytes at its peak. The tiles go into one SQLite file in the
work folder, and a block is stored whole or not at all: a run that stops goes on where it stopped.

  --edition      the last part of the names of the archives: limewash-<edition>.pmtiles, night-<edition>.pmtiles.
                 A name never means other bytes (tools/deploy/publish-tiles.mjs): new tiles need a new edition
  --frame-zooms  the zooms that are drawn for the whole frame, as 5-7
  --box-zooms    more zooms, for the ground of --box only (west,south,east,north in degrees; write --box=-5.9,…)
  --count        print how many tiles the call would draw, and stop
  --sample N     draw N blocks of each zoom, spread evenly over the frame, store nothing, and print the measured
                 bytes and seconds of a tile and what they give for all the tiles of the zoom

Look at the memory of the machine before a run (`sysctl vm.swapusage`), and never start two runs at a time.
Nothing is written to the harvest folder.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import sqlite3
import sys
import time
from functools import lru_cache
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "ingest" / "lib"))
import manifest  # noqa: E402

HEIGHTS = "datasets/elevation/copernicus-dem-glo30"
COVER = "datasets/landcover/esa-worldcover-2021"

# The frame in degrees: tools/ingest/lib/frame.ts. tests/basemap.test.ts compares the two.
WEST, EAST, SOUTH, NORTH = -17.6, -0.6, 20.4, 36.6
# The ground that is drawn: the frame with a margin, so no edge is ever in the map. The sources on the drive end at 36
# degrees north, inside the frame. There the tiles become clear in the last 0.08 degrees, north of every place of the
# museum, and the plain shape of the land under them (site/scripts/atlas.js) goes on to the edge of the frame.
DRAWN = {"west": -18.0, "south": 20.0, "east": -0.2, "north": 36.0}
NORTH_FADE = 0.08

TILE = 512  # pixels on a side; the site shows a tile on 256 or on 512 CSS pixels (site/scripts/basemap-layer.js)


def block_side(z: int) -> int:
    """Tiles on a side of a block. A tile of zoom 5 covers 11 degrees, and four of them would fill the memory."""
    return 1 if z <= 5 else 2


WEBP_QUALITY = 80
STYLES = ("limewash", "night")
RADIUS = 6378137.0
ORIGIN = math.pi * RADIUS

# The codes of ESA WorldCover behind each kind of ground. 0 is "no data": in these files it is the open sea. The data
# has one class for bare ground and sand, so the map has one too. Snow (70) lies on bare summits.
GROUND = {"bare": (60, 70), "scrub": (20, 30, 90, 95, 100), "crops": (40,), "forest": (10,), "built": (50,), "water": (80, 0)}

# Wide pixels flatten the slopes, so a low zoom needs more exaggeration of the heights.
EXAGGERATION = {5: 15.0, 6: 11.5, 7: 8.5, 8: 6.5, 9: 5.0, 10: 4.0, 11: 3.4}
# Light from the north-west, with weaker lights from the west and the north (azimuth in degrees, weight).
LIGHTS = ((315.0, 0.6), (270.0, 0.2), (0.0, 0.2))
SLOPE_SHADE = 0.14  # steep ground is a little darker whatever its direction

# The words of the licence of the height model, Article 6(b) and 6(c), as they stand in it. tests/basemap.test.ts holds
# them to tests/fixtures/copernicus-dem-licence.json.
RELIEF_CREDIT = "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"
RELIEF_LIABILITY = "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30"
ATTRIBUTION = (
    f"Relief: {RELIEF_CREDIT}. "
    "Land cover: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by "
    "ESA WorldCover consortium, CC BY 4.0."
)


# ---- tiles and degrees --------------------------------------------------------------------------------------

def tile_x(lon: float, z: int) -> float:
    return (lon + 180.0) / 360.0 * 2 ** z


def tile_y(lat: float, z: int) -> float:
    return (1.0 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2.0 * 2 ** z


def edges(z: int, x: int, y: int, nx: int, ny: int, margin: int) -> tuple[np.ndarray, np.ndarray]:
    """The longitudes and the latitudes of the pixel edges of a block with a margin, west to east and north to south."""
    size = TILE * 2 ** z
    px = np.arange(x * TILE - margin, (x + nx) * TILE + margin + 1, dtype=np.float64)
    py = np.arange(y * TILE - margin, (y + ny) * TILE + margin + 1, dtype=np.float64)
    return px / size * 360.0 - 180.0, np.degrees(np.arctan(np.sinh(math.pi * (1.0 - 2.0 * py / size))))


def tiles_of(z: int, box: tuple[float, float, float, float]) -> list[tuple[int, int]]:
    """Every tile of a zoom that touches a box and the drawn ground."""
    west, south = max(box[0], DRAWN["west"]), max(box[1], DRAWN["south"])
    east, north = min(box[2], DRAWN["east"]), min(box[3], DRAWN["north"])
    return [(x, y) for y in range(math.floor(tile_y(north, z)), math.ceil(tile_y(south, z)))
            for x in range(math.floor(tile_x(west, z)), math.ceil(tile_x(east, z)))]


WHOLE = (-180.0, -89.0, 180.0, 89.0)


def blocks_of(z: int, box=WHOLE) -> dict[tuple[int, int], list[tuple[int, int]]]:
    """The blocks that a box touches, each with all its tiles: a block in the store is always a whole one."""
    side = block_side(z)
    touched = {(x // side, y // side) for x, y in tiles_of(z, box)}
    out: dict[tuple[int, int], list[tuple[int, int]]] = {}
    for x, y in tiles_of(z, WHOLE):
        if (x // side, y // side) in touched:
            out.setdefault((x // side, y // side), []).append((x, y))
    return out


# ---- the sources --------------------------------------------------------------------------------------------

class Source:
    """The files of one data set as one grid of whole degrees. A file that has no live line in the manifests is open sea."""

    def __init__(self, raw: Path, folder: str, name: str, span: int, per_degree: int, shift: float, levels: tuple[int, ...], dtype):
        self.folder, self.name, self.span, self.per_degree = raw / folder, name, span, per_degree
        # Decision D75: a file is taken only through its live line. `held` has their names.
        self.held = {Path(p).name for p in manifest.live_lines([folder + "/"], raw) if p.endswith(".tif")}
        self.shift, self.levels, self.dtype = shift, levels, dtype
        self.open = lru_cache(maxsize=48)(self._open)

    def _open(self, lat: int, lon: int):
        import rasterio
        name = self.name.format(lat=lat, lon=-lon)
        return rasterio.open(self.folder / name) if name in self.held else None

    def level(self, wanted: float) -> int:
        """The coarsest level of the files with at least `wanted` pixels in a degree."""
        return max((k for k in self.levels if self.per_degree / k >= wanted), default=1)

    def read(self, lons: np.ndarray, lats: np.ndarray, k: int):
        """The pixels of level k under a block, and where the given edges lie in them (columns, rows)."""
        from rasterio.windows import Window
        n = self.per_degree // k
        cols = (lons + self.shift + 180.0) * n
        rows = (90.0 + self.shift - lats) * n
        c0, c1 = math.floor(cols[0]) - 1, math.ceil(cols[-1]) + 1
        r0, r1 = math.floor(rows[0]) - 1, math.ceil(rows[-1]) + 1
        out = np.zeros((r1 - r0, c1 - c0), self.dtype)
        side = self.span * n
        for tr in range(r0 // side, (r1 - 1) // side + 1):
            for tc in range(c0 // side, (c1 - 1) // side + 1):
                data = self.open(90 - (tr + 1) * self.span, tc * self.span - 180)
                if data is None:
                    continue
                a0, a1, b0, b1 = max(r0, tr * side), min(r1, (tr + 1) * side), max(c0, tc * side), min(c1, (tc + 1) * side)
                window = Window((b0 - tc * side) * k, (a0 - tr * side) * k, (b1 - b0) * k, (a1 - a0) * k)
                out[a0 - r0:a1 - r0, b0 - c0:b1 - c0] = data.read(1, window=window, out_shape=(a1 - a0, b1 - b0))
        return out, cols - c0, rows - r0


def sources(raw: Path) -> tuple[Source, Source]:
    # A height is the height of a point, so its pixel begins half a pixel to the west and to the north of the degree.
    heights = Source(raw, HEIGHTS, "Copernicus_DSM_COG_10_N{lat:02d}_00_W{lon:03d}_00_DEM.tif", 1, 3600, 0.5 / 3600, (1, 2, 4, 8), np.float32)
    cover = Source(raw, COVER, "ESA_WorldCover_10m_2021_v200_N{lat:02d}W{lon:03d}_Map.tif", 3, 12000, 0.0, (1, 2, 4, 8, 16, 32), np.uint8)
    for source, least in ((heights, 221), (cover, 33)):
        if len(source.held) < least:
            raise SystemExit(f"{source.folder} has {len(source.held)} files with a live line; the map needs {least}")
    return heights, cover


def mean_along(a: np.ndarray, at: np.ndarray) -> np.ndarray:
    """The mean of the rows of `a` between each two neighbours of `at`, which are positions in pixels."""
    total = np.concatenate([np.zeros((1, a.shape[1]), np.float64), np.cumsum(a, axis=0, dtype=np.float64)])
    low = np.floor(at).astype(np.int64)
    part = (at - low)[:, None]
    at_edge = total[low] * (1 - part) + total[np.minimum(low + 1, len(total) - 1)] * part
    return (np.diff(at_edge, axis=0) / np.diff(at)[:, None]).astype(np.float32)


def mean_of(a: np.ndarray, rows: np.ndarray, cols: np.ndarray, pick=None) -> np.ndarray:
    """The mean of `a` in each pixel of the map; with `pick`, the share of the pixels that hold one of these codes.
    It goes in strips of 512 columns, so the sums of a large block never stand in the memory at once."""
    strips = []
    for c in range(0, a.shape[1], 512):
        strip = a[:, c:c + 512]
        strips.append(mean_along(strip if pick is None else np.isin(strip, pick), rows))
    return mean_along(np.concatenate(strips, axis=1).T, cols).T


def value_at(a: np.ndarray, at: np.ndarray, axis: int) -> np.ndarray:
    """The value of `a` in the middle between each two neighbours of `at`, straight between two pixel centres."""
    a = np.moveaxis(a, axis, 0)
    centre = np.clip((at[:-1] + at[1:]) / 2.0 - 0.5, 0, len(a) - 1.001)
    low = centre.astype(np.int64)
    part = (centre - low).astype(a.dtype)[:, None]
    return np.moveaxis(a[low] * (1 - part) + a[low + 1] * part, 0, axis)


# ---- one block ----------------------------------------------------------------------------------------------

def relief(heights: np.ndarray, ground: np.ndarray, k: float) -> np.ndarray:
    """Hill shading from -1 (shadow) to 1 (light), 0 on flat ground, for the inside of `heights` (one pixel less on
    each side). `ground` is the size of a pixel on the ground in metres, for each row of the inside."""
    scale = (k / (2.0 * ground)).astype(np.float32)[:, None]
    gx = (heights[1:-1, 2:] - heights[1:-1, :-2]) * scale  # rises to the east
    gy = (heights[:-2, 1:-1] - heights[2:, 1:-1]) * scale  # rises to the north
    out = np.zeros(gx.shape, np.float32)
    for azimuth, weight in LIGHTS:
        a = math.radians(azimuth)
        out -= np.float32(weight) * np.tanh(gx * np.float32(math.sin(a)) + gy * np.float32(math.cos(a)))
    out -= np.float32(SLOPE_SHADE) * np.tanh(np.float32(0.5) * np.hypot(gx, gy))
    return np.clip(out, -1.0, 1.0)


def shown(lats: np.ndarray, width: int) -> np.ndarray:
    """How much of the map is seen at each pixel: 1 inside, 0 north of the sources."""
    t = np.clip((DRAWN["north"] - (lats[:-1] + lats[1:]) / 2) / NORTH_FADE, 0.0, 1.0)
    return np.repeat((t * t * (3.0 - 2.0 * t)).astype(np.float32)[:, None], width, axis=1)


def layers_of(z: int, x: int, y: int, nx: int, ny: int, heights: Source, cover: Source) -> dict[str, np.ndarray]:
    """What lies under a block of tiles: the share of each kind of ground, the shading, and how much is seen."""
    wanted = TILE * 2 ** z / 360.0  # pixels of the map in a degree of longitude
    lons, lats = edges(z, x, y, nx, ny, 0)
    codes, cols, rows = cover.read(lons, lats, cover.level(4 * wanted))
    out = {}
    present = set(np.flatnonzero(np.bincount(codes.ravel(), minlength=256)).tolist())
    named = {c for group in GROUND.values() for c in group}
    if present - named:
        raise SystemExit(f"the land cover holds codes without a kind of ground: {sorted(present - named)}")
    for kind, group in GROUND.items():
        if present & set(group):
            out[kind] = mean_of(codes, rows, cols, group)
    del codes
    lons1, lats1 = edges(z, x, y, nx, ny, 2)
    level = heights.level(1.5 * wanted)
    metres, cols, rows = heights.read(lons1, lats1, level)
    if heights.per_degree / level >= 2 * wanted:
        metres = mean_of(metres, rows, cols)
    else:
        metres = value_at(value_at(metres, rows, 0), cols, 1)
        blur = np.array([0.2, 0.6, 0.2], np.float32)  # the model has a grain at its own pixel size
        inner = metres[:-2] * blur[0] + metres[1:-1] * blur[1] + metres[2:] * blur[2]
        metres[1:-1] = inner
        metres[:, 1:-1] = metres[:, :-2] * blur[0] + metres[:, 1:-1] * blur[1] + metres[:, 2:] * blur[2]
    middle = np.radians((lats1[:-1] + lats1[1:]) / 2)[1:-1]
    ground = 2 * ORIGIN / (TILE * 2 ** z) * np.cos(middle)
    out["relief"] = relief(metres, ground, EXAGGERATION[z])[1:-1, 1:-1]
    out["shown"] = shown(lats, len(lons) - 1)
    return out


def rgb(value: str) -> np.ndarray:
    return np.array([int(value[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def compose(style: dict, layers: dict[str, np.ndarray]) -> np.ndarray:
    """The picture of a block in one style, as red, green, blue and how much is seen. Each kind of ground gives its
    colour by its share of the pixel."""
    light, dark = np.clip(layers["relief"], 0, 1)[..., None], np.clip(-layers["relief"], 0, 1)[..., None]
    out = np.zeros((*layers["relief"].shape, 3), np.float32)
    for kind in GROUND:
        if kind not in layers:
            continue
        colour = style[kind]
        if isinstance(colour, str):
            out += rgb(colour) * layers[kind][..., None]
            continue
        flat, k = rgb(colour["flat"]), np.float32(colour["relief"])
        out += (flat + (rgb(colour["light"]) - flat) * light * k + (rgb(colour["shadow"]) - flat) * dark * k) * layers[kind][..., None]
    seen = layers["shown"][..., None] * np.float32(255)
    return np.clip(np.rint(np.concatenate([out, seen], axis=2)), 0, 255).astype(np.uint8)


def draw(z: int, block: tuple[int, int], tiles, sources_, styles: dict):
    """The tiles of one block in both styles: (style, z, x, y, bytes). A tile outside the drawn ground is left out."""
    from PIL import Image
    x0, y0 = min(t[0] for t in tiles), min(t[1] for t in tiles)
    nx, ny = max(t[0] for t in tiles) - x0 + 1, max(t[1] for t in tiles) - y0 + 1
    layers = layers_of(z, x0, y0, nx, ny, *sources_)
    out = []
    for name in STYLES:
        picture = compose(styles[name], layers)
        for x, y in tiles:
            part = (slice((y - y0) * TILE, (y - y0 + 1) * TILE), slice((x - x0) * TILE, (x - x0 + 1) * TILE))
            if not layers["shown"][part].any():
                continue
            buffer = io.BytesIO()
            whole = picture[part][..., 3].min() == 255  # a tile without a clear part needs no fourth channel
            Image.fromarray(np.ascontiguousarray(picture[part][..., :3] if whole else picture[part])).save(buffer, "WEBP", quality=WEBP_QUALITY, method=6)
            out.append((name, z, x, y, buffer.getvalue()))
    return out


# ---- the store and the archives -----------------------------------------------------------------------------

def open_store(path: Path) -> sqlite3.Connection:
    """The drawn tiles of one edition. Tiles of two versions of this tool or of its colours never mix."""
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE IF NOT EXISTS made (by TEXT)")
    db.execute("CREATE TABLE IF NOT EXISTS tile (style TEXT, z INT, x INT, y INT, data BLOB, PRIMARY KEY (style, z, x, y))")
    db.execute("CREATE TABLE IF NOT EXISTS block (z INT, x INT, y INT, seconds REAL, PRIMARY KEY (z, x, y))")
    by = hashlib.sha256((HERE / "styles.json").read_bytes() + Path(__file__).read_bytes()).hexdigest()
    held = db.execute("SELECT by FROM made").fetchone()
    if held is None:
        db.execute("INSERT INTO made VALUES (?)", (by,))
        db.commit()
    elif held[0] != by:
        raise SystemExit(f"{path} holds tiles of another version of this tool or of styles.json: move it away, or choose another --edition")
    return db


def pack(db: sqlite3.Connection, out: Path, edition: str, frame_zooms: list[int], wanted: set[tuple[int, int, int]], styles: dict) -> dict:
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    for style in STYLES:
        keys = [k for k in db.execute("SELECT z, x, y FROM tile WHERE style = ?", (style,)) if k in wanted]
        target = out / f"{style}-{edition}.pmtiles"
        part = target.with_suffix(".part")
        zooms: dict[int, list[int]] = {}
        with open(part, "wb") as handle:
            writer = Writer(handle)
            for number, (z, x, y) in sorted((zxy_to_tileid(*k), k) for k in keys):
                data = db.execute("SELECT data FROM tile WHERE style = ? AND z = ? AND x = ? AND y = ?", (style, z, x, y)).fetchone()[0]
                writer.write_tile(number, data)
                entry = zooms.setdefault(z, [0, 0])
                entry[0] += 1
                entry[1] += len(data)
            writer.finalize({
                "tile_type": TileType.WEBP, "tile_compression": Compression.NONE,
                "min_lon_e7": round(WEST * 1e7), "min_lat_e7": round(SOUTH * 1e7), "max_lon_e7": round(EAST * 1e7), "max_lat_e7": round(NORTH * 1e7),
                "center_zoom": min(zooms), "center_lon_e7": round((WEST + EAST) / 2 * 1e7), "center_lat_e7": round((SOUTH + NORTH) / 2 * 1e7),
            }, {
                "name": f"morocco.islam.museum, the land under the atlas: {style}",
                "description": "Hill shading, land cover and water. No names, no roads and no boundary line.",
                "attribution": ATTRIBUTION, "legal_notice": f"{RELIEF_LIABILITY}.", "type": "baselayer", "format": "webp", "tile_size": TILE, "style": style,
                "background": styles[style]["background"], "edition": edition, "frame_zooms": frame_zooms,
            })
        part.replace(target)
        report[target.name] = {"bytes": target.stat().st_size, "tiles": sum(v[0] for v in zooms.values()),
                               "zooms": {str(z): {"tiles": v[0], "bytes": v[1]} for z, v in sorted(zooms.items())}}
        print(f"{target}: {target.stat().st_size:,} bytes, {report[target.name]['tiles']} tiles")
    return report


# ---- the command line ---------------------------------------------------------------------------------------

def zoom_range(text: str) -> list[int]:
    low, _, high = text.partition("-")
    zooms = list(range(int(low), int(high or low) + 1))
    if not zooms or zooms[0] < min(EXAGGERATION) or zooms[-1] > max(EXAGGERATION):
        raise argparse.ArgumentTypeError(f"zooms are from {min(EXAGGERATION)} to {max(EXAGGERATION)}, as 5-7")
    return zooms


def box_of(text: str) -> tuple[float, float, float, float]:
    box = tuple(float(v) for v in text.split(","))
    if len(box) != 4 or box[0] >= box[2] or box[1] >= box[3]:
        raise argparse.ArgumentTypeError("a box is west,south,east,north")
    return box


def sample(zooms: list[int], n: int, sources_, styles: dict) -> None:
    """The measured rate of each zoom times the number of its tiles."""
    all_bytes, all_seconds, all_tiles = dict.fromkeys(STYLES, 0.0), 0.0, 0
    for z in zooms:
        blocks = sorted(blocks_of(z).items(), key=lambda b: (b[0][1], b[0][0]))
        count = sum(len(t) for _, t in blocks)
        chosen = [blocks[int((i + 0.5) * len(blocks) / n)] for i in range(min(n, len(blocks)))]
        start, held, tiles = time.time(), dict.fromkeys(STYLES, 0), 0
        for key, block in chosen:
            tiles += len(block)
            for style, *_, data in draw(z, key, block, sources_, styles):
                held[style] += len(data)
        seconds = time.time() - start
        all_tiles += count
        all_seconds += seconds / tiles * count
        for s in STYLES:
            all_bytes[s] += held[s] / tiles * count
        print(f"zoom {z}: {tiles} of {count} tiles drawn, {seconds / tiles:.3f} s a tile, "
              + ", ".join(f"{s} {held[s] / tiles:,.0f} bytes a tile" for s in STYLES)
              + f"; the zoom: {seconds / tiles * count / 60:.1f} min, " + ", ".join(f"{s} {held[s] / tiles * count / 1e6:.1f} MB" for s in STYLES), flush=True)
    print(f"zooms {zooms[0]} to {zooms[-1]}: {all_tiles} tiles, {all_seconds / 60:.0f} min, " + ", ".join(f"{s} {b / 1e6:.0f} MB" for s, b in all_bytes.items()))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--raw", type=Path, required=True)
    parser.add_argument("--work", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--edition", required=True)
    parser.add_argument("--frame-zooms", type=zoom_range, required=True)
    parser.add_argument("--box-zooms", type=zoom_range, default=[])
    parser.add_argument("--box", type=box_of)
    parser.add_argument("--count", action="store_true")
    parser.add_argument("--sample", type=int)
    a = parser.parse_args()
    if bool(a.box_zooms) != bool(a.box):
        parser.error("--box-zooms and --box belong together")
    if not a.edition.replace("-", "").isalnum() or a.edition != a.edition.lower():
        parser.error("--edition is lower-case letters, digits and dashes")
    jobs = [(z, key, tiles) for z in a.frame_zooms for key, tiles in blocks_of(z).items()]
    jobs += [(z, key, tiles) for z in a.box_zooms if z not in a.frame_zooms for key, tiles in blocks_of(z, a.box).items()]
    wanted = {(z, x, y) for z, _, tiles in jobs for x, y in tiles}
    if a.count:
        for z in sorted({z for z, *_ in jobs}):
            print(f"zoom {z}: {sum(len(t) for q, _, t in jobs if q == z)} tiles")
        print(f"{len(wanted)} tiles in each style")
        return
    styles = json.loads((HERE / "styles.json").read_text())
    from rasterio import Env
    with Env(GDAL_CACHEMAX=128, GDAL_NUM_THREADS="1", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"):
        both = sources(a.raw)
        if a.sample:
            sample(a.frame_zooms, a.sample, both, styles)
            return
        db = open_store(a.work / f"tiles-{a.edition}.sqlite")
        done = set(db.execute("SELECT z, x, y FROM block"))
        start = last = time.time()
        for i, (z, key, tiles) in enumerate(jobs):
            if (z, *key) in done:
                continue
            began = time.time()
            db.executemany("INSERT OR REPLACE INTO tile VALUES (?, ?, ?, ?, ?)", draw(z, key, tiles, both, styles))
            db.execute("INSERT INTO block VALUES (?, ?, ?, ?)", (z, *key, time.time() - began))
            db.commit()
            if time.time() - last > 20 or i == len(jobs) - 1:
                last = time.time()
                print(f"  block {i + 1} of {len(jobs)} (zoom {z}), {last - start:.0f} s", flush=True)
    seconds = {str(z): round(s, 1) for z, s in db.execute("SELECT z, SUM(seconds) FROM block GROUP BY z")}
    report = {"edition": a.edition, "seconds": seconds, "archives": pack(db, a.out, a.edition, a.frame_zooms, wanted, styles)}
    (a.work / f"report-{a.edition}.json").write_text(json.dumps(report, indent=1) + "\n")
    print(f"drawn in {sum(seconds.values()):.0f} s: " + ", ".join(f"zoom {z} {s} s" for z, s in seconds.items()))


if __name__ == "__main__":
    main()
