# The maps: how the drawings are made

| Tool | What it writes |
|---|---|
| `build_locator.py` | `site/static/map-land.svg`, the drawing on the page of a place (`docs/engineering/07-maps.md`, section 2) |
| `build_basemap.py` with `styles.json` | the land under the atlas: one PMTiles archive for each theme (section 3 there, decision D68) |
| `build_rivers.ts` | `data/_atlas/rivers.json`, the rivers of the atlas: a layer of its own, not a part of the tiles (`node tools/maps/build_rivers.ts`) |
| `tile-list.mjs` | `derived/tiles/tiles.json`: the name, the size and the hash of each archive |

`build_basemap.py` reads two folders of the harvest and nothing else: `datasets/elevation/copernicus-dem-glo30`
(221 files) and `datasets/landcover/esa-worldcover-2021` (33 files). No boundary, no road and no name can be in the
picture. It downloads nothing, except that `uv` fetches the four libraries on the first run.

## Before a run

- `sysctl vm.swapusage` and `memory_pressure`: at least 1,000 MB of swap free. The run holds 1.6 GB at its peak.
- One run at a time. The tool is one process, and most of its time it waits for the drive.
- A run that stops goes on where it stopped, when it is started again with the same words. After a change of the tool
  or of `styles.json` it refuses the old store: delete the file `tiles-<edition>.sqlite` or give another edition.

## The proof build (made on 26 December 2026)

Zoom 5 to 7 for the whole frame, zoom 8 to 10 for the land "Fez, Meknes and the Saïs". The box is the box of the
places of that land (5.794 to 3.729 west, 33.513 to 34.817 north) with a margin.

    uv run tools/maps/build_basemap.py --raw /Volumes/LaCie/morocco-museum-raw \
      --work /Volumes/morocco-build/work/maps/basemap --out /Volumes/morocco-build/work/maps/tiles-proof-4 \
      --edition proof-4 --frame-zooms 5-7 --box-zooms 8-10 --box=-5.95,33.35,-3.55,35.0
    node tools/maps/tile-list.mjs --from /Volumes/morocco-build/work/maps/tiles-proof-4

| Archive | Tiles | Bytes |
|---|---|---|
| `limewash-proof-4.pmtiles` | 175 | 2,725,397 |
| `night-proof-4.pmtiles` | 175 | 2,368,442 |

Both were drawn in one run of 333 seconds. The first proof (edition `proof`) took 708 seconds for as many tiles on a busier
drive: 79 of them were work of the processor. The second edition differed in the credit line of the archive. The third has
no fade at the edges of the frame, and is clear north of the sources (36 degrees), where the page draws the plain land. The fourth
carries the credit and the notice that the licence of the heights asks for.
The table below keeps the slower rates of the first run.

To see it:

    npm run build
    node tools/dev/serve.mjs --dist dist --tiles /Volumes/morocco-build/work/maps/tiles-proof-4
    npm run prove -- --tiles /Volumes/morocco-build/work/maps/tiles-proof-4

## The full build (made on 27 December 2026, edition 1)

Zoom 5 to 11 for the whole frame: 14,241 tiles in each archive. Give it an edition of its own: a name never means other
bytes. Use an empty folder for `--out`, because `tile-list.mjs` lists every archive that it finds.

    uv run tools/maps/build_basemap.py --raw /Volumes/LaCie/morocco-museum-raw \
      --work /Volumes/morocco-build/work/maps/basemap --out /Volumes/morocco-build/work/maps/tiles-1 \
      --edition 1 --frame-zooms 5-11
    node tools/maps/tile-list.mjs --from /Volumes/morocco-build/work/maps/tiles-1

Then, in one commit:

1. `TILES` in `site/templates/atlas.ts` names `limewash-1.pmtiles` and `night-1.pmtiles`;
2. `derived/tiles/tiles.json` is the new list. A test compares the two.

Before the deploy the two archives go into the release `media-packs`, and the Media workflow brings them to the bucket
(`docs/engineering/06-hosting-and-deploy.md`, section 6d). The script of the page needs no change: it reads the zooms
from the archive.

**What it will take.** Measured with `--sample 12` (12 blocks of each zoom, spread over the frame, on the same drive),
as a rate times the number of tiles:

| Zoom | Tiles | Drawn | Seconds a tile | Limewash, bytes a tile | Night, bytes a tile | Time | Limewash | Night |
|---|---|---|---|---|---|---|---|---|
| 5 to 7 | 71 | 71 | 8.15 | 4,942 | 4,364 | 10 min | 0.4 MB | 0.3 MB |
| 8 | 182 | 44 | 3.005 | 6,937 | 6,130 | 9 min | 1.3 MB | 1.1 MB |
| 9 | 676 | 44 | 2.225 | 6,940 | 6,220 | 25 min | 4.7 MB | 4.2 MB |
| 10 | 2,704 | 48 | 1.472 | 5,827 | 4,842 | 66 min | 15.8 MB | 13.1 MB |
| 11 | 10,608 | 48 | 1.643 | 4,647 | 3,643 | 291 min | 49.3 MB | 38.6 MB |
| all | 14,241 | | | | | 6.7 hours | 71 MB | 57 MB |

The sample was small at zoom 11 (48 tiles of 10,608), so the size could differ much from the table.

**What it took.** One run from 01:46:46 to 04:01:48 on 27 December 2026, without a restart. The seconds below are
the seconds of the drawing of a zoom, as the tool wrote them in `report-1.json`: 4,969 in all.

| Zoom | Tiles | Seconds a tile | Limewash, bytes a tile | Night, bytes a tile | Drawing | Limewash | Night |
|---|---|---|---|---|---|---|---|
| 5 | 6 | 2.28 | 3,064 | 2,744 | 13.7 s | 0.0 MB | 0.0 MB |
| 6 | 16 | 1.12 | 4,354 | 3,887 | 18.0 s | 0.1 MB | 0.1 MB |
| 7 | 49 | 0.86 | 5,502 | 4,842 | 41.9 s | 0.3 MB | 0.2 MB |
| 8 | 182 | 0.69 | 5,845 | 5,157 | 125.3 s | 1.1 MB | 0.9 MB |
| 9 | 676 | 0.49 | 5,828 | 5,066 | 327.9 s | 3.9 MB | 3.4 MB |
| 10 | 2,704 | 0.47 | 5,375 | 4,618 | 1,267.5 s | 14.5 MB | 12.5 MB |
| 11 | 10,608 | 0.30 | 4,223 | 3,528 | 3,174.4 s | 44.8 MB | 37.4 MB |
| all | 14,241 | | | | 4,969 s | 62.1 MB | 52.0 MB |

## The format

WebP at quality 80, tiles of 512 pixels, as in the sister museum. It compared the formats on its own ground: AVIF was
about a quarter smaller and took three times as long to write. The comparison was not made again here.
