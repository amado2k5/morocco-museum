# Work order 14 · Roads and crossings

State: built on 27 December 2026, but for the crossings of rule 11, which wait for an answer (entry 38 of
[the questions](QUESTIONS.md)). Entries 39 to 41 say where the build differs from the text below. The gazetteer has 47 routes with an
end in the frame of the maps, 41 of them with both; the 37 below were counted in a smaller box. Three segments are second
copies of others, so two rows form no chain and not five.

## 1. Goal

The Roman roads of Tingitana, the medieval roads and the great crossings of the land are records. The Roman roads are one route with
its stretches as rows; the others have ordered stops. Each stretch has the source that names it. Where the sources stop, the line
stops, and the page says so.

## 2. Before you start

- Merged: work orders 01 and 07 (the ancient places), and `phase-a-pages`, on `main` since 26 December 2026 (pull request 27): the page of a
  road with its stops and its stretches (`site/templates/route.ts`). `main` has no route record: the page was tested on invented ones
  (`tools/check/trial-pages.ts`), and this order writes the first.
- Read: `02-concept-and-journeys.md`, the point "Roads and crossings"; `19-source-shapes.md`, section 2, the row of Itiner-e, and
  section 6, point 5; `04-architecture.md`, the field `stops[]` and the relation `on_route`; `18-page-types.md`; `07-maps.md`; work
  order 07, rule on the circle of 40 km; decisions D68, D60.
- Lesson: `a-point-on-the-map-needs-a-second-witness.md`.

## 3. Inputs

Under `/Volumes/LaCie/morocco-museum-raw/`. Counts of 26 December 2026. A licence is read by order 00, rule 12; the statements of Itiner-e
and of al-Thurayya are signed rows of `schema/licence-statements.json`.

| Input | Count | Licence |
|---|---|---|
| `datasets/itiner-e/route-segments-morocco.geojson` | 109 segments: 47 secondary roads, 37 main roads, 25 sea lanes | CC BY 4.0 |
| … on land and wholly west of 1.95° west | 57 segments with 30 names; 2 more cross that line; 25 lie east of it, in Algeria | |
| … how sure (the 57) | 49 "Conjectured", 5 "Hypothetical", 3 "Certain" | |
| … with the words "Itinerarium Antonini" (the 57) | 30; the other 27 name no itinerary | |
| … with a bibliography (the 57) | 55; 2 have none | |
| `places/al-thurayya-git/master/routes.json` | 2,053 routes; 48 touch the frame; 37 have both ends in Morocco's box, 3 have one | CC BY 4.0 for the data |
| `places/al-thurayya-git/master/places.json` | 2,518 places; 62 in the frame | the same |
| `data/_atlas/rivers.json` | 4 rivers of Natural Earth: Moulouya, Sebou, Oum Er-Rbia, Sous | public domain |

- The fields of a segment are nested:
  `properties.properties.{name,type,lowerDate,upperDate,segmentCertainty,itinerary,author,bibliography,_lengthInKm,_id}`, and
  `properties.pleiadesPlaces[]` beside them.
- `pleiadesPlaces` are places **near** the segment, up to 10 of them, not its two ends. Of the 57 segments, 17 have a listed place
  within 2 km of both ends, and 23 of one end.
- A route of al-Thurayya has four fields only: `sToponym`, `eToponym`, `id`, `Meter`. An end is a place or a "RoutPoint" without a
  name.

## 4. Output

- `tools/ingest/roads.ts`; `schema/routes.json` (the roads made by hand, rule 11); `data/route/<source>-00.jsonl`; relations
  `on_route` from the places. The kinds are those of `schema/kinds.json`: `roman-road`, `caravan-route`, `mountain-pass-road`,
  `makhzen-road`, `pilgrim-route`, `sea-route`, `railway`, `road`.
- The shape is in `tools/ingest/lib/types.ts` and `04-architecture.md`, section 4. A stretch of `stretches[]` has `from` and `to` (`t` the words,
  `id` where a record is joined), `km` (a list of lengths), `cert` (the source's word), `s` (required) and `line` (a list of lines, each point
  `[latitude, longitude]`). A stop of `stops[]` has `id` or `t`, `geo` and `s`. An id that is no record stops the build.
- `derived/thurayya.json`, the routes that the gazetteer alone gives (rule 9): `v` (1), `src`, and `rows` with `place` (a record), `to` (words), `id`
  (a record, where the other end has one) and `s`. The reader is `thurayya` in `site/lib/derived.ts`.
- A real input segment, shortened at the dots, shows what a stretch cites:

```json
{"id": 963, "type": "Feature", "properties": {"name": "Tingi-Tamuda", "type": "Secondary Road", "lowerDate": 0, "upperDate": 0, "constructionPeriod": null, "segmentCertainty": "Conjectured", "itinerary": null, "author": "Mathias H. Johansen", "bibliography": "BAtlas 28", "_lengthInKm": 0.28425331188399183, "_id": 963, …}, "pleiadesPlaces": [{"id": 275732, "properties": {"name": "Tamuda", "type": "settlement", …}}, …]}
```

## 5. Rules

1. **Every stretch has its source.** A stretch is the way from one stop to the next. It cites the segment, the page of a book or the
   route of the gazetteer that says that the two are joined. A stretch without a source is not drawn, and the page says "no source
   in the museum names the way from A to B".
2. **One Roman route.** Version 1 has one route, "Roman roads of Tingitana", with every stretch as a row and all of them as lines on
   the map. You make no named road and no order of stops. The name of a segment names its two ends ("Tingi-Tamuda"). Segments with
   the same two ends, in either order, are one row: 29 rows for the 57 segments.
3. **A row** has the two ends as the data names them; the place record of an end, joined by its Pleiades id, where a listed place
   lies within 2 km of that end of a segment; the length; the certainty; the source. Twenty-one places lay so on 26 December. An end
   that joins no record stays in words, without a link. The length is the sum of the segments when they form one chain. Five rows do
   not (Tingi and Tamuda, Ad Mercuri and Zilil, Tabernae and Lixus, Tingi and Zilil, Tocolosida and Sidi Moussa Bou Fri): they give
   the length of each segment.
4. **Spelling.** "Sidi Moussa" and "Sidi Moussa Bou Fri" may be one place. You join no two names: the pair is named in the pull
   request.
5. **Certainty** is a fact of each stretch, in the source's word, and the page explains the three words once. The page never says
   "the Roman road ran here" for a conjectured stretch; it says "Itiner-e draws the way as conjectured".
6. **Dates.** `lowerDate` and `upperDate` of 0 mean that the source gives no date. No year is written from them. None of the 57
   segments has a construction period.
7. **Where.** The 57 segments. The 2 that cross 1.95° west and the 25 in Algeria are counted and left out. Septem (Ceuta) and
   Rusaddir (Melilla) are stops by their ancient names with the sentence of the frames.
8. **Sea lanes.** The 25 sea lanes are left out and counted.
9. **Medieval roads.** The gazetteer al-Thurayya gives no source for a single route. A medieval road has a page only when a book
   names it too, by the page. With the gazetteer alone it is a row on the page of the place: "al-Thurayya joins this place to …",
   with the gazetteer as the source. The 37 routes with both ends in the box are read first; a `RoutPoint` is a bend and never a
   stop.
10. **Joining the medieval places.** The gazetteer has no identifier that the museum holds. A place is joined by its Arabic name
    (`toponym_arabic`, folded as `readsAs` does) **and** a distance under 10 km to a place record. Both must hold. Print all pairs,
    read all of them. Those that fail stay stops in words.
11. **The crossings that the concept names**: the caravan roads to Sijilmasa and across the Sahara, the passes of the Atlas, the
    Taza corridor, the Strait. Search the index of the library first, and bring one list for all of them to `QUESTIONS.md`: the
    crossing, the book, the page, and what the page says. Write no row before the builder has answered. Then each is a row of
    `schema/routes.json`, and each stretch cites its page. No row is written from memory, not even one that everybody knows.
12. **The line on the map.** The Roman stretches are drawn as the segments of Itiner-e run. A medieval road or a crossing joins its
    stops with straight lines, and the page says so; the words for its length are "N km as the crow flies between the stops". The
    length of a segment is given only as the source's own number.
13. **No border.** A road that leaves the country goes on to its next stop. A stop abroad that has no record is in words.
14. A road in Western Sahara carries the flag and the standing note, like every record there.
15. **Rivers** are the four of `data/_atlas/rivers.json`. The file of the rivers cut from the extract of OpenStreetMap
    (`places/osm/morocco-rivers.geojson`) is withdrawn and is never used. `places/osm/morocco-rivers-overpass.geojson` (nine rivers,
    255 lines, through Overpass) is used only after a line in `docs/work-orders/QUESTIONS.md` or in the handoff says that the
    founder confirmed the rule on published APIs in this museum's chat. Even then the one short line of the Bou Regreg is not drawn
    as the whole river. The ground work has cut Morocco from the
    world file of OpenStreetMap of 21 December 2026 (its message of 26 December): `/Volumes/LaCie/country-museums/osm/extracts/morocco.osm.pbf`,
    sha256 `f01d08562236257a131d9a32a30382e298e1f5d75bf84ac91cf1775decd3d4f8`, ODbL 1.0, with its line in
    `manifests/harvest_manifest-osm.jsonl`. The rivers can come from it, without Overpass. Copy the file to the Mac's own disk before you read
    it. What is made from it stands apart from CC0 data, with "© OpenStreetMap contributors". Its boundaries follow who controls the ground:
    no line of Western Sahara is drawn from it except as that source's view, with its date.
16. A road is no proof of trade, of an army or of a pilgrimage. The page says who used it only with a source.
17. **The floor.** The Roman route has its page. Another road has a page when it has two stops with records and a stretch between
    them that a book names. The rest is a row on the page of the place.
18. **A lead for the builder.** The 29 stretches by name, with their segments and their itinerary, go to `QUESTIONS.md` as one list,
    for named roads in a later version.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-14 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-14-roads ../int-wo-14 origin/main && cp -Rc node_modules ../int-wo-14/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Write `tools/ingest/roads.ts` with tests. It reads through `liveLines` (D75).
5. INGEST `node tools/ingest/roads.ts --list`. It prints and writes nothing: the 29 Roman rows; the medieval routes with their two
   ends; stretches with source, certainty and length; joined names; places near and left out; segments left out with the reason.
6. Read the whole list. Draw each road once on the built atlas and look: a line that doubles back has its stops in a wrong order.
   Write the two lists for the builder (rules 11 and 18).
7. Run the tool, then `library` and `documents`, the tools after it in the order of `schema/imports.json`.
8. Write the rows of `schema/routes.json` for the crossings, one commit for each, with the page image of the book opened first.
9. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `schema`, `ids`, `positions`, `sources`, `cites`, `territory`, `gaps`, `closed`, `ties`, `floor`.
- New tests: a stretch without a source fails; two segments with their names turned round make one row; a row whose segments form no
  chain gives no sum; a date of 0 makes no year; a segment of Algeria makes no record; a place 3 km from the end of a segment is not
  linked to it; a `RoutPoint` is no stop; a medieval name that fits but lies 40 km away is not joined; the order of the rows is the
  same after a second run.
- Every `on_route` has a route that names the place in a row or a stop, and every row or stop with a record has its `on_route`.

## 8. Read what you made

- Every row, every stop, every stretch: they are few. A fresh helper compares each Roman row with its segments, each joined medieval
  place with both records, and each hand-made row with the page image of its book.
- Look for: a stop at the modern town where the ancient place lies elsewhere; a road that jumps over a missing stretch; a sentence
  that is surer than its source; a road that ends at a border because the data ends there.
- The page of the Roman route and of one other road at 390 and at 1440 pixels, in both themes, and with scripts off: the list must
  say all that the map shows.

## 9. Done when

The pull request shows: 109 segments = used + left out, by reason; roads and stretches by kind and certainty; stops with and without
a record; the 37 medieval routes, each used or left out; joined places with their distance; the crossings of rule 11, each with its
pages, or waiting for the answer in `QUESTIONS.md`; 0 stretches without a source. A fresh helper reviews; the faults are repaired;
both CI jobs pass.

## 10. Stop and ask

- Two sources give the stops of one road in another order, and both are cited books.
- A stretch or a stop needs a sentence on Western Sahara, Ceuta or Melilla that the frames do not hold.
- A crossing of rule 11 has no page in any book of the library.
- The slave trade across the Sahara comes into the text of a road: the frame of that strand decides, and an account is work order
  17.
