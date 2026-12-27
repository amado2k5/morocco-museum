# Work order 01 · Villages and douars

State: done on 27 December 2026 with 1,181 records, after a fresh review and its repairs (`05-ingest.md`, section 7b). Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every douar of the census of 2024 is a row on the page of its commune and an entry of the search. A douar with a
position from a second source and a second fact has a record and a page of its own. A visitor from any village finds it.

## 2. Before you start

- Merged: Set 4 (in `main`, pull request 10), work order 00, and the branch
  `phase-a-pages` with the part "Villages and douars" (decision D74), on `main` since 26 December 2026 (pull request 27).
- Read: `docs/engineering/19-source-shapes.md`, section 2, first row, and section 5; `18-page-types.md`, sections 2 and 3;
  `05-ingest.md`, the parts on the places; decisions D7, D49, D53, D56, D58, D59, D60, D64.
- Lessons: `start-from-the-list-that-adds-up.md`, `a-point-on-the-map-needs-a-second-witness.md`,
  `a-wide-unit-is-not-its-point.md`, `the-wikidata-backbone-is-modern-and-rural.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/morocco-build/work/census/douars-2024.jsonl`, made by `tools/ingest/census_export.py` from `modern/census/hcp/rgph-2024-population-menages-par-douars.xlsx` and its sister files | 33,189 lines in 1,279 communes, 13,551,229 people; `kind`: grouped 19,096, split 8,477, scattered 5,616 | the manifest's class of the 16 files of `modern/census/hcp/` is `cc-by`; the host is allowed (inventory, block 52) |
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines; 56,157 are typed "douar in Morocco" (Q23925393): 56,152 have an Arabic label, 25,182 an English one, 2,460 a position | CC0; the API of Wikidata is a published road (D63, `schema/api-roads.json`) |
| `data/place/census-units-00.jsonl` and `wikidata-places-00.jsonl` of Set 4 | 1,631 and 95 records | the museum's own |

Every one of the 1,279 commune codes of the list is the `ext.hcp` of a place of Set 4. A line of the douar list has
`ar`, `code`, `commune`, `commune_ar`, `fraction_ar`, `cercle_ar`, `province_ar`, `region_ar`, `households`, `population`
and `kind`; it has no name in Latin letters and no position.

Not inputs: GeoNames, the gazetteer and `gazetteer/positions.jsonl` in the work folder, which was made from them, and the
OpenStreetMap extract of Geofabrik (closed roads; `19-source-shapes.md`, section 5). The answer of the Overpass API
(`osm/overpass-admin.json`) holds the relations of the units without geometry, so there are no commune shapes on
hand, and none are asked for (rule 14).

## 4. Output

1. `derived/villages/<commune>.json`, one compact file for each commune with douars; `<commune>` is the slug of its record. The reader is
   `villagesOf` in `site/lib/derived.ts`, and the build stops at a file that does not keep the form: `v` (1), `commune`, `src` (one
   source or more, in the form of a record's `src`) and `rows`. A row has `name`, and where known `ar`, `people`, `at` (the day of the count)
   and `s` (the row of `src`, 0 when absent). The census gives an Arabic name only: `name` is then that name, without `ar`; the page tags its
   script. For a douar with a record `name` is the label of the record, `ar` the name of the census and `id` the record, so that the page shows it once and links it; `in` is the fraction, where two rows of one commune share a name
   (`villagesSection` in `site/templates/place-parts.ts`). These files are the only source of the rows (rule 15).
2. Records of the class `place`, kind `douar` (or `village`, as the source types it; both are in `schema/kinds.json`),
   for the douars that rule 3 lets in, written by `tools/ingest/places.ts` with `writeShards`. File: a shard of the
   places tool, `data/place/census-douars-NN.jsonl` (rule 16).

| Field | Rule |
|---|---|
| `id` | `place/<slug>`, slug from the English label by `lib/slug.ts`; two of one name get their commune (`Registry`) |
| `label` | the English label of the Wikidata entity; none is made (D59, rule 7) |
| `names` | the Arabic name of the census, with `lang` `ar`; Tifinagh only where a source gives it |
| `desc` | built by the tool: "Douar in the commune of X." |
| `geo`, `geop` | the position of Wikidata, `approx`, tested with `framed()` |
| `rel` | `["located_in", <the commune>]` |
| `facts` | `population` and `households`, `at` "2024" |
| `ext` | `wikidata`, and `hcp` with the code of the douar |
| `src` | `source/hcp-census-2024` with the code as `loc`; `source/wikidata` |
| `flags` | `western-sahara` by the rule of `lib/frame.ts` |

No douar has a record yet. The model is the commune above it, from `origin/main`:

```json
{"id":"place/aarab-sebbah-gheris","kind":"commune","label":"Aarab Sebbah Gheris","names":[{"t":"اعرب صباح اغريس","lang":"ar","tr":"Aarab Sebbah Gheris","s":0},{"t":"ⵄⵕⴱ ⵚⴱⴱⴰⵃ ⵖⵔⵉⵙ","lang":"tzm","s":1}],"desc":"Rural commune of Morocco's administrative division of 2015, in the cercle of Arfoud, Errachidia Province.","geo":[31.42,-4.32222],"geop":"approx","rel":[["located_in","place/errachidia-province",{"s":0}]],"facts":[{"k":"population","v":4758,"at":"2024","s":0},{"k":"households","v":911,"at":"2024","s":0},{"k":"cercle","v":"Arfoud","s":0}],"ext":{"wikidata":"Q20384963","geonames":"6546837","hcp":"82010301","osm":"relation/2884807"},"x":{"gs":1,"join":"name and count","prov":"Q2024447","region":"Q19950954","commune":"rural","dh":"09c8b078873c7a2f72a44adf0b78d5ad4823b4fbcf17fb3fd3238141828b2a8d"},"src":[{"id":"source/hcp-census-2024","loc":"geographic code 82010301","url":"https://www.hcp.ma/file/242341/","at":"2026-12"},{"id":"source/wikidata","loc":"Q20384963","url":"https://www.wikidata.org/wiki/Q20384963","at":"2026-12"}],"prov":{"by":"ingest/places","v":2},"imp":3}
```

Its page: `/place/aarab-sebbah-gheris/`.

## 5. Rules

1. The census list is the spine. A douar exists for the museum when it stands there (D56; `19-source-shapes.md`,
   section 2, "The census of 2024").
2. A douar without a position is a row on its commune's page and an entry of the search, and has no page (D7;
   `19-source-shapes.md`, section 2).
3. A douar gets a record with a page only when it has **both** a position from a second source **and** a second fact: a
   Wikidata entity joined by the commune and the name, with two witnesses as in D56 (`19-source-shapes.md`, section 2).
4. How the entity finds its commune. The parent of a douar in Wikidata is in most cases a *fraction* (Q28912853), and the
   parent of the fraction is the commune. A join by the direct parent alone finds almost none. A probe with a simple
   folding of the Arabic letters gave: 31,260 entities reach a commune of the census in two steps; for 17,214 commune and
   name agree with a row; for 7,745 the name of the fraction agrees too; 1,356 agree and have a position, 1,354 of them
   with one row only, 1,121 of these 1,356 with an English label. (Rule 5 says how they join.)
5. **The witnesses.** Commune and name are the two witnesses, and one entity joins one row. Where two rows of one commune share the
   name (152 such names), a third witness is asked: the name of the fraction, or, where that does not decide, the count of
   people. A row that still cannot be told apart stays a row, and no entity joins it.
6. Names are compared folded, as `readsAs` of the places tool does it. The Arabic name is written as the census has it.
7. The museum makes no Latin form of an Arabic name (D59). A douar without an English label at Wikidata gets no record, even when it
   has a position: it stays a row of its commune's page, with the name as the census prints it, tagged with its language. A
   French label does not stand in for the English one. The flag `romanised` is not used for places.
8. A position outside the frame, or with its two numbers in the wrong order, is never used; the tool stops on the second
   (D53).
9. A douar south of 27°40′ north gets the flag `western-sahara`; the units above it take the flag too (D53, D60).
   The flag of a commune follows the point of its seat, and no outline of a commune is asked for. No
   text names a country for the ground (D43).
10. The word is "douar" or "village" as the source types it. "City" and "town" are the census's words (D58).
11. `population` never sums over split douars: `kind` "split" means that the list gives a douar in parts. Each line of the
    census is one row, as printed; rows of one name are not put together and not added up.
12. Douars go last into the graph, within the limit of the free instance (D16). This order starts no sync.
13. Guard against wrong names: an alias of Wikidata is never taken as a name without the name guard
    (`tools/ingest/names-guard.ts`).
14. **No shapes.** The commune of a douar comes from the census list and from the parents at Wikidata. No boundary of a commune is
    used, fetched or asked for.
15. **The rows come from the compact files only** (`derived/villages/`). No douar without a page gets a record in `data/`, and the flag
    `below-floor` is not set on a place.
16. The work is a rule set of `tools/ingest/places.ts`, not a tool of its own; its shard is `census-douars-NN`.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-01 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-01-villages ../int-wo-01 origin/main && cp -Rc node_modules ../int-wo-01/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. If `census/douars-2024.jsonl` is missing: INGEST `python3 -I tools/ingest/census_export.py`. If `wd/compact.jsonl` is
   missing: INGEST `node tools/ingest/wikidata-compact.ts`.
5. Add the rule set to `tools/ingest/places.ts`: the reader of the douar list, the two-step parent, the join, the report
   (joined; no name; two rows; no position; no English label; outside the frame). Raise the tool's `v`.
6. INGEST `node tools/ingest/places.ts`. Read the report before you go on.
7. Run every later tool of the fixed order (`order` in `schema/imports.json`: `wikidata.ts`, `islam-museum.ts`, both once
   more, and the others that exist by then). A monument may now find a nearer place.
8. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `places-complete`, `positions`, `ids`, `addresses`, `values`, `encoding`, `residue`, `schema`, `sources`, `gaps`,
  `territory`, `search`, `weight` (a commune with many rows: the page stays at 200 KB or less, target T16), `links`.
- New test: the rows of all files of `derived/villages/` together are as many as the lines of `douars-2024.jsonl`, by
  the tool's report; a douar joins through its fraction; two rows of one name join nothing; a douar without a
  position makes no record.
- Numbers to reach: rows on pages = the lines of the input that the tool counted (33,189 on 26 December). Records: the
  probe found 1,121 with commune, name, position and English label; rules 5 and 7 may move this a little; the
  pull request explains the difference.
  There can never be more than the entities with a position (2,460). The launch check wants lists for the first words oulad,
  ait, sidi, douar and ksar
  (D47); say which of them the names now fill.

## 8. Read what you made

- Of the new records: the first 40, the last 40 and 40 from the middle, in full. Every record with the flag
  `western-sahara`, in full. The 40 douars whose
  points lie farthest from the seat of their commune.
- The pages of three communes: the one with the most rows, one with none, one south of the parallel; at 390 and at 1440.
- The full list of changed records: a town that became a douar, or an address that moved, is a fault.

## 9. Done when

The pull request shows the tool's report; rows and records by region; the number of douars by reason for having no page;
the pages of the three communes; the list of changed records; checks and tests as printed; and, because the order adds more
than 500 records, a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A douar of the sample is joined to a wrong entity, and the cause is the rule and not one row.
- A commune code of the list has no place.
- A name on the list matches the content-safety patterns.
- A page over 200 KB that only a new design (a page of its own for the rows) would repair.
- Any doubt about a place in or near Western Sahara.
