# Work order 14 · Roads and crossings

State: draft, 26 December 2026. "OPEN" with a number names a point of `OPEN-2.md`: the builder of phase A answers it before
the order starts. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (section 10).
## 1. Goal

The Roman roads of Tingitana, the medieval roads and the great crossings of the land are records with ordered stops. Each
stretch has the source that names it. Where the sources stop, the line stops, and the page says so.

## 2. Before you start

- Merged: work orders 01 and 07 (the ancient places), and the route example of phase A (`phase-a-pages`: one Roman road with
  its stops). `phase-a-pages` was not on GitHub on 26 December 2026.
- Read: `02-concept-and-journeys.md`, the point "Roads and crossings"; `19-source-shapes.md`, section 2, the row of Itiner-e,
  and section 6, point 5; `04-architecture.md`, the field `stops[]` and the relation `on_route`; `18-page-types.md`;
  `07-maps.md`; work order 07, rule on the circle of 40 km; decisions D68, D60.
- Lesson: `a-point-on-the-map-needs-a-second-witness.md`.

## 3. Inputs

Under `/Volumes/LaCie/morocco-museum-raw/`. Counts of 26 December 2026.

| Input | Count | Licence |
|---|---|---|
| `datasets/itiner-e/route-segments-morocco.geojson` | 109 segments: 47 secondary roads, 37 main roads, 25 sea lanes | CC BY 4.0 |
| … on land and wholly west of 1.95° west | 57 segments with 30 names; 2 more cross that line; 25 lie east of it, in Algeria | |
| … how sure (the 57) | 49 "Conjectured", 5 "Hypothetical", 3 "Certain" | |
| … with the words "Itinerarium Antonini" (the 57) | 30; the other 27 name no itinerary | |
| … with a bibliography (the 57) | 55; 2 have none | |
| `places/al-thurayya-git/master/routes.json` | 2,053 routes; 48 touch the frame; 37 have both ends in Morocco's box, 3 have one | CC BY 4.0 for the data |
| `places/al-thurayya-git/master/places.json` | 2,518 places; 62 in the frame | the same |
| `data/_atlas/rivers.json` (on `phase-a-atlas`) | 4 rivers of Natural Earth: Moulouya, Sebou, Oum Er-Rbia, Sous | public domain |

- The fields of a segment are nested:
  `properties.properties.{name,type,lowerDate,upperDate,segmentCertainty,itinerary,author,bibliography,_lengthInKm,_id}`, and
  `properties.pleiadesPlaces[]` beside them.
- `pleiadesPlaces` are places **near** the segment, up to 10 of them, not its two ends. Of the 57 segments, 17 have a listed
  place within 2 km of both ends, and 23 of one end.
- A route of al-Thurayya has four fields only: `sToponym`, `eToponym`, `id`, `Meter`. An end is a place or a "RoutPoint"
  without a name.

## 4. Output

- `tools/ingest/roads.ts`; `schema/routes.json` (the roads made by hand, rule 11); `data/route/<source>-00.jsonl`; relations
  `on_route` from the places. The kinds are those of `schema/kinds.json`: `roman-road`, `caravan-route`,
  `mountain-pass-road`, `makhzen-road`, `pilgrim-route`, `sea-route`, `railway`, `road`.
- No route record was on GitHub on 26 December: take the shape of the record that phase A built, field by field. A real input
  segment, shortened at the dots, shows what a stretch cites:

```json
{"id": 963, "type": "Feature", "properties": {"name": "Tingi-Tamuda", "type": "Secondary Road", "lowerDate": 0, "upperDate": 0, "constructionPeriod": null, "segmentCertainty": "Conjectured", "itinerary": null, "author": "Mathias H. Johansen", "bibliography": "BAtlas 28", "_lengthInKm": 0.28425331188399183, "_id": 963, …}, "pleiadesPlaces": [{"id": 275732, "properties": {"name": "Tamuda", "type": "settlement", …}}, …]}
```

## 5. Rules

1. **Every stretch has its source.** A stretch is the way from one stop to the next. It cites the segment, the page of a book
   or the route of the gazetteer that says that the two are joined. A stretch without a source is not drawn, and the page
   says "no source in the museum names the way from A to B".
2. **Roman roads.** The name of a segment names its two ends ("Tingi-Tamuda"). Segments with the same two ends, in either
   order, are one stretch. How stretches become roads is OPEN 14-1.
3. **Stops.** A stop is a place record of work order 07, joined by its Pleiades id. A listed place is a stop only when it
   lies within 2 km of the line; the others are near the road and are not listed. A name that joins no record is a stop in
   words, with the source, and no link.
4. **Spelling.** "Sidi Moussa" and "Sidi Moussa Bou Fri" may be one place. Two names are joined only when the segments meet
   at one point; print each joined pair in the pull request.
5. **Certainty** is a fact of each stretch, in the source's word, and the page explains the three words once. The page never
   says "the Roman road ran here" for a conjectured stretch; it says "Itiner-e draws the way as conjectured".
6. **Dates.** `lowerDate` and `upperDate` of 0 mean that the source gives no date. No year is written from them. None of the
   57 segments has a construction period.
7. **Where.** The 57 segments. The 2 that cross 1.95° west keep their name and end where the museum's places end. The 25 in
   Algeria are counted and left out. Septem (Ceuta) and Rusaddir (Melilla) are stops by their ancient names with the sentence
   of the frames.
8. **Sea lanes** are OPEN 14-2.
9. **Medieval roads.** The gazetteer draws from the geographers and gives no source for a single route. What its line may say
   is OPEN 14-3. The 37 routes with both ends in the box are read first; a `RoutPoint` is a bend and never a stop.
10. **Joining the medieval places.** The gazetteer has no identifier that the museum holds. A place is joined by its Arabic
    name (`toponym_arabic`, folded as `readsAs` does) **and** a distance under 10 km to a place record. Both must hold. Print
    all pairs, read all of them. Those that fail stay stops in words.
11. **The crossings that the concept names**: the caravan roads to Sijilmasa and across the Sahara, the passes of the Atlas,
    the Taza corridor, the Strait. Each is a row of `schema/routes.json` written by hand, and each stretch cites a page of a
    book of the library. Which books is OPEN 14-4. No row is written from memory, not even one that everybody knows.
12. **The line on the map** joins the stops with straight lines, and the page says so. The words for a length are "N km as
    the crow flies between the stops". The length of a segment is given only as the source's own number.
13. **No border.** A road that leaves the country goes on to its next stop. A stop abroad that has no record is in words.
14. A road in Western Sahara carries the flag and the standing note, like every record there.
15. **Rivers** are the four of `data/_atlas/rivers.json`. The file of the rivers cut from OpenStreetMap is withdrawn and is
    never used. The missing rivers are rows of `schema/gaps.json`; when the ground work delivers them by Overpass, that is
    another order.
16. A road is no proof of trade, of an army or of a pilgrimage. The page says who used it only with a source.
17. **The floor.** A road has a page when it has two stops with records and a cited stretch between them. The rest is a row
    on the page of the place.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-14 &&`. Two environments are used,
each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-14-roads ../int-wo-14 origin/main && cp -Rc node_modules ../int-wo-14/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when
   free swap is under 1 GB.
4. Write `tools/ingest/roads.ts` with tests. It reads through `liveLines` (D75).
5. INGEST `node tools/ingest/roads.ts --list`. It prints and writes nothing: roads with their stops in order; stretches with
   source, certainty and length; joined names; places near and left out; segments left out with the reason.
6. Read the whole list. Draw each road once on the built atlas and look: a line that doubles back has its stops in a wrong
   order.
7. Run the tool, then `library` and `documents`, the tools after it in the order of `schema/imports.json`.
8. Write the rows of `schema/routes.json` for the crossings, one commit for each, with the page image of the book opened
   first.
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

- `schema`, `ids`, `positions`, `sources`, `cites`, `territory`, `gaps`, `closed-sites`; `ties` and `floor` when they exist.
- New tests: a stretch without a source fails; two segments with their names turned round make one stretch; a date of 0 makes
  no year; a segment of Algeria makes no record; a place 3 km from the line is no stop; a `RoutPoint` is no stop; a medieval
  name that fits but lies 40 km away is not joined; the order of the stops is the same after a second run.
- Every `on_route` has a route that lists the place among its stops, and every stop with a record has its `on_route`.

## 8. Read what you made

- Every road, every stop, every stretch: they are few. A fresh helper compares each Roman road with the segments, each joined
  medieval place with both records, and each hand-made row with the page image of its book.
- Look for: a stop at the modern town where the ancient place lies elsewhere; a road that jumps over a missing stretch; a
  sentence that is surer than its source; a road that ends at a border because the data ends there.
- The page of one Roman road and of one caravan road at 390 and at 1440 pixels, in both themes, and with scripts off: the
  ordered list must say all that the map shows.

## 9. Done when

The pull request shows: 109 segments = used + left out, by reason; roads and stretches by kind and certainty; stops with and
without a record; the 37 medieval routes, each used or left out; joined places with their distance; the crossings of rule 11,
each with its pages, or a line in `QUESTIONS.md`; 0 stretches without a source. A fresh helper reviews; the faults are
repaired; both CI jobs pass.

## 10. Stop and ask

- Two sources give the stops of one road in another order, and both are cited books.
- A stretch or a stop needs a sentence on Western Sahara, Ceuta or Melilla that the frames do not hold.
- A crossing of rule 11 has no page in any book of the library.
- The slave trade across the Sahara comes into the text of a road: the frame of that strand decides, and an account is work
  order 17.
