# 07 · Maps

The rule of the commission: a map of the museum starts from the terrain and the settlements, and a boundary line
carries its source and its date. This document says which maps exist, how each is made, and what is still open.

## 1. The maps of the museum

| Map | Where | What it draws | State |
|---|---|---|---|
| Tile map | chapters, lands, the Turns strip | one square for each of the 14 lands; no coast, no line | built (Set 1 design, Set 2 engine) |
| Locator | the page of a record with a position | the land, the high ground, the rivers, one mark | built (Set 3) |
| Atlas | `/land/atlas/` | terrain, land cover, water, rivers, the points of the records; no boundary line | built, with the tiles of one land as proof (D68) |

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
- **The rivers** on the locator and the still map are the four of Natural Earth. The interactive atlas has its own river layer.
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

## 3. The atlas

The rule is decision D68. The page is `/land/atlas/`.

**The parts.**

| Part | File |
|---|---|
| The page, complete without scripts | `site/templates/atlas.ts` |
| The points: `/atlas/index.json`, `/atlas/top.json`, one file for each land | `site/lib/atlas.ts` |
| The script of the map | `site/scripts/atlas.js` |
| Which files of points are asked for, and what the page says about them | `site/scripts/atlas-points.js` |
| The layer that reads the tiles | `site/scripts/basemap-layer.js` |
| The shape of the box, and the still picture `/atlas/land.svg` | `site/lib/atlas-frame.ts` |
| The styles | `site/styles/atlas.css` |
| Leaflet and PMTiles, copied from `node_modules` into `assets/vendor/`, each with its licence (`<name>.LICENSE.txt`; the check `manifest` holds it) | `site/lib/assets.ts` |
| The overlays: the list and its rule | `schema/map-overlays.json`, `site/lib/overlays.ts` |
| The rivers | `tools/maps/build_rivers.ts`, `data/_atlas/rivers.json` |
| The land under the points | `tools/maps/build_basemap.py`, `tools/maps/styles.json` |

**The box of the map** has the shape of the frame of D53. `frameRatio` computes the width divided by the height from the
corners of the frame in Web Mercator (0.917), the build writes the number into `atlas.css`, and the box takes it as its
`aspect-ratio`, so the room is kept before the script runs. The first view fits the frame to the box; that zoom is the
smallest one, and the bounds are the frame, so a visitor never sees past the picture.

- From 900 pixels: the map on the left, at most 82 hundredths of the screen high; on the right "Go to a land", the groups
  one under the other, the legend (open), the sentence about the rivers, the credits.
- Below 900 pixels: the controls, the map (narrower and centred when 82 hundredths of the screen is its limit), the legend
  (closed), the credits.
- A name stays in the box: it goes to another side of its point or is not written. A popup without room above its point
  stands under it, because the map cannot move to make room. A message of the map stands on its lower edge.
- The browser check looks at the shape, the first view, the names and the legend at each of its 14 sizes, and holds the layout
  shift of the atlas under 0.05 at each of them, also with the two stand-in fonts for the Arabic names.

**Without scripts** the same box shows a still picture of the whole frame: the drawing of the locator, moved to the Mercator
map by the build, with the best-known places as dots. The list of the 14 lands and the 12 regions follows, each with the drawing of the locator, its
places as dots, and a link. The same lists stand under the map when scripts run. When the script of the map cannot
run, the still picture and the lists are the page again.

**The land** is two PMTiles archives of WebP tiles, one for each theme. A tile has 512 pixels. It stands on 256 CSS
pixels on a dense screen and on 512 on another. The script reads the zooms from the header of the archive. Where the
archive has no tile, the layer draws the part of a wider tile that covers the same ground: less detail, never a hole.

- The drawing has six kinds of ground: bare ground and sand, scrub and grass, cropped or irrigated land, forest,
  built land, water. WorldCover has one class for bare ground and sand, so the atlas cannot tell them apart.
- The sea and the inland water have one colour. WorldCover gives the open sea no value, and two colours would draw a
  line between the two that is not on the ground.
- The heights and the land cover on the drive end at 36.0 degrees north. The frame ends at 36.6. The tiles
  become clear from 35.92 to 36.0 degrees, north of every place of the museum. Under them lies the plain shape of the land
  of Natural Earth, taken from the still picture, so the Strait and the south of Iberia are drawn to the edge of the box
  in one flat colour, without hills. The other three edges of the drawing lie outside the frame, and nobody sees them.
  The same plain land shows when the tiles do not come.
- `tests/basemap.test.ts` holds that a name is readable on every colour of the ground (4.5:1), that a point stands
  out from it (3:1), and that the tool opens the two sources and nothing else.

**The rivers** are lines over the land and under the points, with their own colour in each theme.
`node tools/maps/build_rivers.ts` checks the live manifest entry, size and SHA-256 of the stored answer from Overpass
(step `atlas`, D75) and writes `data/_atlas/rivers.json`. The data are from 26 December 2026, © OpenStreetMap contributors,
ODbL 1.0. The tool groups 254 ways into eight rivers by the names on the file. It joins only endpoints that coincide,
keeps gaps between the ways and simplifies the curves for the first view with a tolerance of 0.014 degrees. The points
are rounded to four decimal places. The single way assigned to the Bou Regreg is labelled Oued Grou and is left out.
The folder `data/_atlas/` holds no records. The build copies the file to `/atlas/rivers.json`. The names are those of the
source, in italics, from the first view on; a name that would cover a place of importance 1 or 2 waits for a nearer view.
When the file does not come, the map says so and draws the rest.

**The points** are the records of places and monuments with a position. The colour says the family of the land, the
shape says the group: a town or village, a commune (a ring), an ancient place, a monument, a place of nature. A
region, a province, a prefecture and a river are no points: one position does not say where they are. A record whose
position the museum doubts is no point. Below zoom 8 the page asks for the best-known places only: the points of importance 1 and 2. For a
place of the census that is the number of languages of Wikipedia that have it: 80 or more give 1, 25 or more give 2. A monument has 2
from 15 languages; only a list made by hand gives it 1. On 26 December 2026 that is 73 of 1,646 points (9 and 64): 65 towns, 4
monuments, 2 communes, Volubilis and Sijilmasa. From zoom 8 it asks
for the files of the lands in view. A land that the visitor chooses comes whole at any zoom. The first view of a phone
asks for three small files, 16 kilobytes together before compression. The still picture
is one more, 23 kilobytes before compression. A test holds them under 24,000 bytes, and every file of points
under 25,000.

**A land with very many villages** (the Strait and Jbala, the Rif) does not fit in one such file. Its douars then stand in files of their own,
`/atlas/<land>-villages-<n>.json`, each for one area; `partsOf` halves the list across its longer side until each part is small enough.
The index names the box of each part (`parts`). From zoom 10 (`VILLAGES`) the page asks for the parts in view, and at any zoom for those of a land that the visitor chose. At zoom 9 a sentence says that the
villages of the land wait until the visitor comes closer. The build decides by the size, so a land that grows is divided without a change of the code.

**Three states of the points** are tested in `tests/atlas.test.js`, and in a browser by `npm run check:browser`: the
points come; a land without a point says so; a file does not come, the map says so, and the lists stay.

**The list under the map** names every place that the map draws, with the same words as the popup, and with the standing note
where the popup has it. The points are drawn on a canvas, so the list is the way in for a keyboard and a screen reader. Above
1,200 points in one view the map draws the best known, and the list says how many wait until the visitor comes closer.

**The address** holds the view: `/land/atlas/?at=10/34.0433/-5.0033`, or a land: `/land/atlas/?land=draa`. The
page of a place links to its point.

**An overlay** is added in one place, `schema/map-overlays.json`:

    {"id": "…", "label": "…", "file": "schema/overlays/….json", "source": "…", "url": "https://…", "date": "2015-02-20"}

The file is GeoJSON with lines only. The build stops when the source, its address or the date is missing. The switch is
off when the page opens; the source and the date stand beside it, with the sentence that the line is the source's. The
list is empty in version 1. A line also needs its credit on the licences page. An overlay without a source or without a
date is refused: the build stops, and `tests/atlas.test.ts` holds it.

**How an overlay is drawn** is fixed in `site/scripts/atlas.js`, for every overlay alike: a dashed line (6 pixels drawn, 5
left out), 2 pixels wide, in the colour of the text of the theme, over the rivers, with no fill and no name on the map. So no boundary
looks more certain than another, none looks like a river (whole, in the colour of water), and none colours the ground on one side.
The list has no field for a colour or a style: a change of the style is a change for all of them, with a decision.

**The licence of the heights** was read in the file `datasets/elevation/licence/copernicus-dem-licences-2025-02-21.pdf` of the
harvest, page 23 (GLO-30, Article 6). The credit for adapted data is on the atlas, in the archives, in the table of the
sources and on the licences page; the notice about liability is on the licences page and in the archives. The manifest of
the harvest calls the tiles `cc-by`; that is wrong, and `tools/ingest/lib/licence.ts` reads their licence as `copernicus-dem`.

**The tiles.** The commands, the measured sizes and times, and the way from the proof to the full build are in
[`tools/maps/README.md`](../../tools/maps/README.md). The archives are not in git: the hygiene check refuses them, as
in the sister museum. `derived/tiles/tiles.json` holds their names, sizes and hashes. A deploy takes them from the
release `media-packs`.

## 4. Checked

- Tangier, Fez, Oujda, Marrakesh, Laayoune and Dakhla were drawn as marks on the drawing and looked at: each lies
  where it lies on the ground (26 December 2026). The test holds the directions for four of them (target T9).
- The page of Fez was looked at in both themes in the local server. No console message.

## 5. What version 1 leaves out

- **The overlay of the regions** (the administrative division of 2015): version 1 has none (decision D68).
- **A filter by chapter in the atlas.** The page of each chapter and the filter by class serve the need.
- **The shapes of the provinces.** No boundary is used, fetched or asked for (work order 01, rule 14; decision D60).

## 6. Open

- **Rivers.** The Bou Regreg still needs a fuller source. The interactive river layer uses the stored Overpass answer.
- **The locator** still has its land and rivers from the first copy of Natural Earth. The copy from the project's own
  repository (`places/natural-earth-git/`) can replace it.
- **The full build of the land**, zoom 5 to 11 for the whole frame (`tools/maps/README.md`), and the two archives in
  the release before the first deploy.
- WebKit and Firefox have not been looked at yet for the locator; the browser check of the set does that.
