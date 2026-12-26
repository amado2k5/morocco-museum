# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "numpy==2.5.3",
#   "shapely==2.2.0",
#   "pyshp==3.1.6",
#   "rasterio==1.5.2",
# ]
# ///
"""Make the one drawing of the small locator maps: site/static/map-land.svg.

    uv run tools/maps/build_locator.py --raw /Volumes/LaCie/morocco-museum-raw --work /Volumes/morocco-build/work

A page of the museum does not hold the drawing. It names it: <use href="/map-land.svg#land"/>, and it draws only
its own mark. So the drawing is once on the site, and a page grows by a few hundred bytes.

What is in the file, in one group with the id `land`:

  the land of the frame   one shape for all the land, from the south of Iberia to the Sahara
  the high ground         four shapes: the ground above 500, above 1,000, above 2,000 and above 3,000 metres
  the rivers              the rivers of the frame; a river that does not run all the year is a dashed line

What is NOT in the file: a boundary line. The land is one shape, and no line divides it. The rule of the museum is
that a map starts from the ground, and that a boundary line carries its source and its date. This drawing has none,
and tests/locator.test.ts holds it to that.

The colours are custom properties (--pm-land, --pm-h1 to --pm-h4, --pm-river), which come from the page that
uses the drawing, so the map follows the theme. The value after the comma is the colour of the file when it is
opened alone.

Sources: Natural Earth 1:10m, public domain (the land of ne_10m_admin_0_countries, joined into one shape, and
ne_10m_rivers_lake_centerlines); Copernicus DEM GLO-30 for the heights (free, with attribution; the tiles reach from
20 to 36 north, so the south of Iberia has no high ground in the drawing). The tool reads the archives and the
tiles where they lie and unpacks nothing. The heights are the mean of each minute of arc, about 1.9 kilometres, so a
narrow summit is lower in the drawing than on the ground. The grid of heights is kept in the work folder
(maps/heights-1min.npy), and a second run reads it from there.

The frame stands in tools/ingest/lib/frame.ts and the scale in site/lib/locator.ts; the test compares both with the
numbers here.
"""
from __future__ import annotations

import argparse
import io
import sys
import zipfile
from pathlib import Path

import numpy as np
import shapefile
import shapely
from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import linemerge, unary_union

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "ingest" / "lib"))
import manifest  # noqa: E402

NATURAL_EARTH = "places/natural-earth"
HEIGHTS = "datasets/elevation/copernicus-dem-glo30"
# The tiles of the heights: whole degrees, the south-west corner of each in its name.
TILE_SOUTH, TILE_NORTH, TILE_WEST, TILE_EAST = 20, 36, -18, 0
CELLS = 60  # cells in one degree: one minute of arc
LEVELS = (500, 1000, 2000, 3000)  # metres
# The frame in degrees: tools/ingest/lib/frame.ts.
WEST, EAST, SOUTH, NORTH = -17.6, -0.6, 20.4, 36.6
# Units of the drawing for one degree. The longitude is shorter by the cosine of the middle latitude (28.5 north).
KX, KY = 43.9, 50.0
W, H = round((EAST - WEST) * KX), round((NORTH - SOUTH) * KY)
LIMIT = 40_000  # bytes


def read_shapes(raw: Path, name: str):
    """The records and the shapes of one Natural Earth archive, read from the archive itself."""
    with zipfile.ZipFile(manifest.raw_file(f"{NATURAL_EARTH}/{name}.zip", raw)) as z:
        part = {ext: io.BytesIO(z.read(f"{name}.{ext}")) for ext in ("shp", "shx", "dbf")}
    with shapefile.Reader(shp=part["shp"], shx=part["shx"], dbf=part["dbf"], encoding="utf-8") as reader:
        for item in reader.iterShapeRecords():
            if item.shape.shapeType:
                yield item.record.as_dict(), shape(item.shape.__geo_interface__)


def heights(raw: Path, work: Path):
    """The mean height of every minute of arc, north row first. A tile that the drive does not hold is sea: 0."""
    kept = work / "maps" / "heights-1min.npy"
    if kept.exists():
        return np.load(kept)
    import rasterio
    from rasterio.enums import Resampling

    grid = np.zeros(((TILE_NORTH - TILE_SOUTH) * CELLS, (TILE_EAST - TILE_WEST) * CELLS), dtype=np.float32)
    read = 0
    live = manifest.live_lines([HEIGHTS + "/"], raw)
    for lat in range(TILE_SOUTH, TILE_NORTH):
        for lon in range(TILE_WEST, TILE_EAST):
            tile = f"{HEIGHTS}/Copernicus_DSM_COG_10_N{lat:02d}_00_W{-lon:03d}_00_DEM.tif"
            if tile not in live:
                continue
            with rasterio.open(raw / tile) as src:
                cells = src.read(1, out_shape=(CELLS, CELLS), resampling=Resampling.average)
            row, col = (TILE_NORTH - 1 - lat) * CELLS, (lon - TILE_WEST) * CELLS
            grid[row:row + CELLS, col:col + CELLS] = cells
            read += 1
    assert read >= 200, f"{read} tiles of the heights; the drive holds 221"
    kept.parent.mkdir(parents=True, exist_ok=True)
    np.save(kept, grid)
    return grid


def high_ground(grid, level: int, land):
    """The ground above one height, as shapes in the units of the drawing, cut to the land."""
    from rasterio import features
    from rasterio.transform import from_origin

    mask = (grid >= level).astype(np.uint8)
    cell = 1 / CELLS
    found = [shape(g) for g, v in features.shapes(mask, mask=mask.astype(bool), transform=from_origin(TILE_WEST, TILE_NORTH, cell, cell)) if v == 1]
    if not found:
        return []
    area = to_units(unary_union(found))
    # A step of the grid is about 0.8 units wide. Rounding the corners makes the edge of a height read as a slope.
    smooth = area.buffer(1.2).buffer(-1.6).buffer(0.4).simplify(0.7)
    return parts(shapely.make_valid(smooth).intersection(land), 5)


def to_units(geom):
    return shapely.transform(geom, lambda xy: (xy - [WEST, NORTH]) * [KX, -KY])


def parts(geom, least: float = 0.0) -> list[Polygon]:
    polys = [geom] if isinstance(geom, Polygon) else [g for g in getattr(geom, "geoms", []) if isinstance(g, Polygon)]
    return [p for p in polys if p.area >= least]


def lines(geom) -> list[LineString]:
    found = [geom] if isinstance(geom, LineString) else [g for g in getattr(geom, "geoms", []) if isinstance(g, LineString)]
    return [g for g in found if len(g.coords) > 1]


def number(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".").replace("-0.", "-.") if abs(v) >= 0.05 else "0"


def ring_path(coords, close: bool) -> str:
    """A path in relative steps with one decimal; the rounding error does not add up."""
    out, at = [], None
    for x, y in (coords[:-1] if close else coords):
        x, y = round(x, 1), round(y, 1)
        if at is None:
            out.append(f"M{number(x)} {number(y)}l")
        else:
            dx, dy = round(x - at[0], 1), round(y - at[1], 1)
            if dx == 0 and dy == 0:
                continue
            step = number(dx) + ("" if dy < 0 else " ") + number(dy)
            out.append(step if out[-1].endswith("l") or step.startswith("-") else " " + step)
        at = (x, y)
    return "".join(out) + ("z" if close else "")


def polygon_path(polys: list[Polygon], holes_from: float = 6.0) -> str:
    rings = []
    for p in sorted(polys, key=lambda p: -p.area):
        rings.append(ring_path(list(p.exterior.coords), True))
        rings.extend(ring_path(list(i.coords), True) for i in p.interiors if Polygon(i).area >= holes_from)
    return "".join(rings)


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("--raw", type=Path, required=True)
    args.add_argument("--work", type=Path, required=True)
    args.add_argument("--out", type=Path, default=ROOT / "site" / "static" / "map-land.svg")
    a = args.parse_args()
    frame = box(WEST, SOUTH, EAST, NORTH)
    canvas = box(0, 0, W, H)

    # All the land of the frame as one shape. The shapes of the source meet edge to edge; a very small widening
    # closes the hair lines between them, so that no trace of a line between two of them stays in the drawing.
    pieces = [shapely.make_valid(g).intersection(frame.buffer(1)) for _, g in read_shapes(a.raw, "ne_10m_admin_0_countries") if g.intersects(frame)]
    joined = unary_union([p.buffer(0.002) for p in pieces]).buffer(-0.002)
    land = shapely.make_valid(to_units(joined).simplify(0.6)).intersection(canvas.buffer(3))
    shapes = parts(land, 2.5)
    # Inside the land there is no ring of a lake in this source, so every inner ring would be a trace of a line.
    shapes = [Polygon(p.exterior) for p in shapes]

    grid = heights(a.raw, a.work)
    whole = unary_union(shapes)
    bands = [high_ground(grid, level, whole) for level in LEVELS]
    assert all(bands), "each height has a shape: the High Atlas rises above 3,000 metres"

    steady, dry, names = [], [], set()
    for at, g in read_shapes(a.raw, "ne_10m_rivers_lake_centerlines"):
        if not g.intersects(frame):
            continue
        cut = to_units(g.intersection(frame.buffer(0.1)))
        merged = linemerge(cut) if cut.geom_type == "MultiLineString" else cut
        found = [x.simplify(0.5) for x in lines(merged) if x.length >= 4]
        if not found:
            continue
        names.add(str(at.get("name_en") or at.get("name") or "?"))
        (dry if "Intermittent" in str(at.get("featurecla")) else steady).extend(found)
    river = "".join(ring_path(list(line.coords), False) for line in steady)
    wadi = "".join(ring_path(list(line.coords), False) for line in dry)

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
<!-- The locator map of morocco.islam.museum, made by tools/maps/build_locator.py. Land and rivers: Natural Earth 1:10m, public domain. Heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved (see /about/licences/). The land is one shape: the drawing holds no boundary line. -->
<g id="land" stroke-linejoin="round" stroke-linecap="round">
<path fill="var(--pm-land,#e9dfc8)" d="{polygon_path(shapes)}"/>
<path fill="var(--pm-h1,#e2d5b6)" d="{polygon_path(bands[0], 12)}"/>
<path fill="var(--pm-h2,#d6c298)" d="{polygon_path(bands[1], 12)}"/>
<path fill="var(--pm-h3,#c2a674)" d="{polygon_path(bands[2], 12)}"/>
<path fill="var(--pm-h4,#a3824e)" d="{polygon_path(bands[3], 12)}"/>
<path fill="none" stroke="var(--pm-river,#3d6c8c)" stroke-width="2.2" d="{river}"/>
<path fill="none" stroke="var(--pm-river,#3d6c8c)" stroke-width="1.8" stroke-dasharray="1 5" d="{wadi}"/>
</g>
</svg>
"""
    a.out.write_text(svg, encoding="utf-8")
    size = len(svg.encode())
    assert size <= LIMIT, f"{size} bytes; the limit is {LIMIT}"
    assert len(shapes) >= 2, "the land of Africa and the land of Iberia are two shapes at least"
    print(f"{a.out}: {size} bytes, frame {W} by {H} units; land {len(shapes)} shapes with {sum(len(p.exterior.coords) for p in shapes)} points; "
          f"high ground {', '.join(f'{level} m: {len(b)} shapes' for level, b in zip(LEVELS, bands))}; highest cell {int(grid.max())} m; "
          f"rivers {len(steady)} lines, rivers that do not run all the year {len(dry)} lines")
    print("rivers of the frame: " + ", ".join(sorted(names)))


if __name__ == "__main__":
    main()
