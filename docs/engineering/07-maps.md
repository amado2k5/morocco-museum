# 07 · Maps

The rule of the commission: a map of the museum starts from the terrain and the settlements, and a boundary line
carries its source and its date. This document says which maps exist, how each is made, and what is still open.

## 1. The maps of the museum

| Map | Where | What it draws | State |
|---|---|---|---|
| Tile map | chapters, lands, the Turns strip | one square for each of the 14 lands; no coast, no line | built (Set 1 design, Set 2 engine) |
| Locator | the page of a record with a position | the land, the high ground, the rivers, one mark | built (Set 3) |
| Atlas | `/land/atlas/` | terrain, rivers, settlements, the points of the records | Set 8 |

## 2. The locator

One drawing serves every page: `site/static/map-land.svg`, made by `tools/maps/build_locator.py`. A page names it
with `<use href="/map-land.svg#land"/>` and adds its own mark, so a page grows by a few hundred bytes and needs no
script.

- **The frame** is 17.6 to 0.6 degrees west and 20.4 to 36.6 degrees north (`tools/ingest/lib/frame.ts`). One
  degree of latitude is 50 units; one degree of longitude is 43.9 units, shorter by the cosine of the middle
  latitude. The drawing is 746 by 810 units. `tests/locator.test.ts` compares the numbers of the tool, of the frame
  file and of `site/lib/locator.ts`.
- **The land** is the land of Natural Earth 1:10m, joined into one shape. No line divides it.
- **The high ground** is four shapes: above 500, 1,000, 2,000 and 3,000 metres. They come from the Copernicus DEM
  GLO-30 (221 tiles on the drive, 20 to 36 north). The tool reads each tile at one cell for a minute of arc, the
  mean of the heights in it, and keeps the grid in `$MUSEUM_WORK/maps/heights-1min.npy`. The highest cell is
  3,808 metres. The south of Iberia has no tile, so it has no high ground in the drawing.
- **The rivers** are the four that Natural Earth has in the frame: Moulouya, Sebou, Oum Er-Rbia, Sous.
- **The mark** is a dot for a place at a point and a ring for a wide place (a region, a province, a range, a
  river). A record whose position the museum doubts has no map.
- **The words** under the map say the same as the picture: "In Fez Prefecture." On a page that carries the
  standing note on Western Sahara: "In Laâyoune Province, a unit of Morocco’s administrative division."
- **The colours** are custom properties that the page sets and that pass into the drawing through `<use>`. Each is
  a plain value: Limewash in the rule `.pm`, Night twice (the device asks for a dark page; the visitor chose Night),
  as `tokens.css` writes its colours (decision D13). `tests/locator.test.ts` holds that both sets of Night are the
  same and that no value needs `light-dark()`. Higher ground is darker in Limewash and lighter in Night.
- **No boundary line.** The test fails when the drawing has an outline on the land, a line that is no river, or
  any shape that the tool does not name; and when the template adds a path.
- **Credits** are on `/about/licences/#a-maps`; the line under the map links there.

To make the drawing again:

    uv run tools/maps/build_locator.py --raw /Volumes/LaCie/morocco-museum-raw --work /Volumes/morocco-build/work

## 3. Checked

- Tangier, Fez, Oujda, Marrakesh, Laayoune and Dakhla were drawn as marks on the drawing and looked at: each lies
  where it lies on the ground (26 December 2026). The test holds the directions for four of them (target T9).
- The page of Fez was looked at in both themes in the local server. No console message.

## 4. Open

- **Set 8.** More rivers. The Draa, the Tensift, the Ziz, the Bou Regreg and the Loukkos are not in Natural Earth.
  The OpenStreetMap extract on the drive has them (ODbL: credit on the licences page).
- **Set 8.** The atlas, and the choice of what it draws for a boundary. Any line needs its source and its date
  beside it.
- **Set 4.** The shapes of the provinces (geoBoundaries ADM2) are needed to find the province of a place by its
  point. They are used for that sum only; no page draws them unless a decision says so, with source and date.
- **Launch.** Compare the notice of the Copernicus DEM on the licences page word for word with the licence page.
- WebKit and Firefox have not been looked at yet for the locator; the browser check of the set does that.
