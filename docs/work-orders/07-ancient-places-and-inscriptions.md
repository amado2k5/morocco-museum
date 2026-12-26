# Work order 07 · Ancient places and inscriptions: Pleiades and the Latin inscriptions of Tingitana

State: draft, 26 December 2026. "OPEN" with a number names a point of `OPEN.md` that no document decides. The
builder answers it before this order is given out. A step that hangs on such a point says so.

## 1. Goal

The ancient places that Pleiades holds inside the frame of the map are places of the museum, each joined to the record
that the museum already has or named "near" the closest commune. The 293 inscriptions of the Heidelberg database are
objects, each at the place of its find, with its text, its reading and its credit.

## 2. Before you start

- Merged: work order 01, and `phase-a-objects` (`2a947d3` on 26 December; it brings the page of an object and the tools of
  the pictures).
- Read: `19-source-shapes.md`, section 2, the rows of Pleiades and of the Heidelberg database; `18-page-types.md`, section 2;
  `frames.md`, sections 2 and 4 (who speaks for the time before Islam; the Amazigh strand); decisions D42, D53, D56, D60;
  `harvest-inventory.md`, blocks 7 and 39.
- Lessons: `a-point-on-the-map-needs-a-second-witness.md`, `the-first-record-of-a-class-wakes-waiting-tests.md`.

## 3. Inputs

All under `/Volumes/LaCie/morocco-museum-raw/`.

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `places/pleiades/pleiades-places-latest.csv.gz` | 42,573 places; 329 have a point inside the frame (precise 275, rough 42, related 12) | "CC BY 3.0 (Pleiades)"; the manifest gives no class; `atlantides.org` has no robots.txt (inventory, block 7) |
| `places/pleiades/pleiades-names-latest.csv.gz`, `pleiades-locations-latest.csv.gz`, `pleiades-places-latest.json.gz` | not counted | the same |
| `datasets/edh/edh_data_text.csv` | 293 inscriptions: 289 of the province MaT, 4 of MaC; country `ma` 288, `es` 5 | CC BY-SA 4.0, class `cc-by-sa`; no robots.txt (inventory, block 39) |
| `datasets/edh/edh_data_geo.csv`, `edh_data_pers.csv`, `edh_data_biblio.csv` | 48, 85 and 365 rows | the same |
| `datasets/edh/epidoc/*.xml` | 293 files, one for each inscription | the same; each file repeats the licence |
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines; 94 Pleiades ids stand in it (property P1584), 41 of them among the 329 | CC0; published API (D63) |

How full the table of inscriptions is: a Pleiades id 268; an ancient find place 279, a modern one 290; a findspot 31; a place
of keeping 51; a material 22; a first year 40, a last year 25; the text and the reading 293. The photographs of the
database are not on the drive and are not used.

## 4. Output

- `data/place/ancient-NN.jsonl` and `data/object/edh-NN.jsonl`, from a new tool `tools/ingest/ancient.ts`. The name
  "ancient" stands in the fixed order of `19-source-shapes.md`; the tool does not exist.

| Field of an ancient place | Rule |
|---|---|
| `kind` | from `featureTypes`, by a table that does not exist yet (OPEN 07-1) |
| `label`, `names` | the title and the names of Pleiades, with their language where the file gives one |
| `geo`, `geop` | the representative point; `approx`; flag `rough-position` where `locationPrecision` is "rough" |
| `rel` | `located_in` a unit of the census only by a rule (OPEN 07-2); `near` the nearest commune seat with the distance |
| `ext` | `pleiades` |
| `desc` | built by the tool, never the description of Pleiades (`19-source-shapes.md`, section 1, rule 5) |

| Field of an inscription | Rule |
|---|---|
| `id`, `label` | from the kind and the find place; the number of the database is no part of an address (target T8) |
| `kind` | `inscription` |
| `start`, `end` | the range of the source (`dat_jahr_a`, `dat_jahr_e`); none where it has none |
| `rel` | `found_at` the place, through its Pleiades id; `in_period` by the date |
| `facts` | the Latin text (`btext`), the reading (`atext`), the type, the material and the size where given, the literature |
| `ext`, `src` | the number `HD…`; a source record of the database with the class `cc-by-sa` and its credit |

No object and no record with a Pleiades id exists yet. The model is the ancient city that both sources name, from
`origin/main`; Pleiades has it as 275740, and its Wikidata entity carries that id:

```json
{"id":"place/volubilis","kind":"ancient-city","label":"Volubilis","names":[{"t":"وليلي","lang":"ar","s":0},{"t":"ⵡⴰⵍⵉⵍⵉ","lang":"zgh","s":0},{"t":"Oualili","lang":"fr","s":0}],"desc":"Ancient city in the commune of Oualili.","geo":[34.03996,-5.56269],"geop":"approx","rel":[["located_in","place/oualili",{"s":0}]],"ext":{"wikidata":"Q391215","geonames":"2526544"},"x":{"prov":"Q3408890","region":"Q19951027"},"src":[{"id":"source/wikidata","loc":"Q391215","url":"https://www.wikidata.org/wiki/Q391215","at":"2026-12"}],"prov":{"by":"ingest/places","v":2},"imp":2}
```

Its page: `/place/volubilis/`.

## 5. Rules

1. A place of Pleiades is taken when its point lies inside the frame (17.6 to 0.6 west, 20.4 to 36.6 north) (`19-source-shapes.md`,
   section 2; D53). The frame also holds the south of Spain, the west of Algeria and the Canaries: OPEN 07-3.
2. `same_as` a place of the museum only when the Wikidata entity of that place carries the Pleiades id. Else the page says
   "near", with the distance to the nearest commune seat (same row). A like name is no proof.
3. All 293 inscriptions become objects (same section, the row of the database).
4. `found_at` goes through the Pleiades id of the find place (same row). **Three of these ids are wrong or lead nowhere,
   and may not be followed blindly.** 22 rows of Sala (Chellah) carry 866051, a Sala of another map of the ancient world
   without a point, while Pleiades has the Moroccan one as 275696. 4 rows of Lixus carry 275667, the river, while the town
   is 275666. 4 rows of Tamuda carry 275733, the river, while the town is 275732. The repair is OPEN 07-4.
5. 25 rows have no Pleiades id, and 4 more have one without a point (321684, three rows; 278611, one row): OPEN 07-5.
6. The date is the range that the source gives. No date is worked out from the letters or the titles. A year before 264
   BCE is "about" (D42).
7. The text and the reading are the database's, unchanged, tagged `lang="la"`, with the credit and the licence beside them.
   An English translation is not made (`19-source-shapes.md` names none).
8. The people of an inscription are facts and not records (same row).
9. The fields of the source are in German. Material, type and keeping place are shown only through a table of words that
   a person has read; the check `values` holds the closed lists (OPEN 07-6).
10. Museums by the place of the object: `held_by` is a holder only when the source names a museum. "Forum" is a place on the
    site, not a holder.
11. An inscription with a findspot in Ceuta (5 rows, `es`) is an object of its find place; the place's own note says the
    rest (`frames.md`, frame 3).
12. Who speaks: archaeology and academic consensus. The people of the land are named as the source names them. "Roman" is
    not a word for everything that is old (`frames.md`, sections 2 and 4).
13. A Latin or Punic name in Latin letters is a variant, not a native name in a script (`05-ingest.md`, section 2, row 13:
    "decide the same": OPEN 07-7).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-07 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-07-ancient ../int-wo-07 origin/main && cp -Rc node_modules ../int-wo-07/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. Write `tools/ingest/ancient.ts` and its lists in `schema/`, with tests in `tests/`. It reads through `liveLines` (D75).
5. INGEST `node tools/ingest/ancient.ts`. The report: places in the frame, by type; joined, near, left out with the reason;
   inscriptions by find place, with and without an id, with and without a date.
6. Run every later tool of the fixed order. Then `places.ts` is **not** run again: `ancient` stands after it.
7. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `positions`, `schema`, `ids`, `values`, `sources`, `licences`, `encoding`, `gaps`, `territory`, `ledes`, `rawtext`,
  `texts`; `floor` and `ties` when they exist.
- New tests: a row of Sala stands at the Sala of Morocco; a row of Lixus stands at the town; a place without the id at
  Wikidata gets `near` and no `same_as`; the text keeps its marks (`/`, brackets, the sign of the centurion).
- Numbers to reach: 293 inscriptions, all of them records; joined + near + left out = the places in the frame that the
  tool counts (329 on 26 December); no fewer than the 41 with an entity are held against a record.

## 8. Read what you made

- All 293 inscriptions, in full: place, date, text. All ancient places, in full. Each point on the small map of its page.
- Look for: a river as a town; a house of Volubilis as a city; a place in Spain; a text that lost a line; a German word.
- All ids against `main`, and the full list of changed records: Volubilis, Banasa and Lixus have records already.

## 9. Done when

The pull request shows the tool's report; the list of the joined pairs; the list of the inscriptions without a place; three
pages at 390 and at 1440 (a town, an inscription, a place that is only "near"); the changed records; checks and tests as
printed. If more than 500 records are added, or any account is written, a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A feature type has no kind in `schema/kinds.json`.
- The id at Wikidata and the point disagree by more than the two sources' own precision allows.
- An inscription names a person whom the museum has as a record: a link would be a new rule.
- A place lies in Western Sahara.
