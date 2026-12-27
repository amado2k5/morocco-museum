# Work order 05 · Monuments and sites; the examples of the eight doors

State: built on 27 December 2026; what was found stands in `docs/making-of/build-journal.md`, and the open points are entries 23 to 26 of
`QUESTIONS.md`. Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

The monuments and sites of Morocco that the sources place in a place of the museum have records. Every row of the ten
official lists of protected sites is joined to a record, or is a row on the page of its province. Every door
shows its examples.

## 2. Before you start

- Merged: work orders 01 and 02, and `phase-a-pages` (the part "Here" by kind, and the parts of a door page), on `main` since
  26 December (pull request 27). The floor is on `main` since that day (pull request 19).
- Read: `19-source-shapes.md`, section 2, the row of data.gov.ma, and section 3, "Monument"; `18-page-types.md`, sections 2
  and 3; `schema/doors.json`; decisions D7, D43, D49, D53, D56, D60; `docs/work-orders/harvest-leads.md`, part 3, source 53.
- Lessons: `a-point-on-the-map-needs-a-second-witness.md`, `a-test-can-hold-a-fault-in-place.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/modern/data/data-gov-ma/*.doc` | 10 lists by region. My count, with merged cells opened: 611 rows with a name of a site. `harvest-leads.md` counted 606 by another way | `odbl`, by the licence sentence of the line (rule 16) |
| `…/data-gov-ma/cartographie-des-musees-au-maroc.xlsx` | 24 rows with the heading, so 23 museums | the same |
| `…/data-gov-ma/guide-des-musees-du-maroc.docx` | a guide in Arabic and French; its text says 23 museums (`harvest-leads.md`) | the same |
| `/Volumes/LaCie/morocco-museum-raw/modern/data/monument-names-fr.jsonl` (line in `harvest_manifest-requests-monuments.jsonl`) | 471 monuments from the French Wikipedia's lists of protected monuments by town: 469 with an Arabic and a Latin-letter name, 397 with a position, 469 with a number of the ministry's own inventory (`external_ids.P5694`); 15 of the 471 were records on `main` | CC0 (labels and positions of Wikidata; the lists give only the selection) |
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines | CC0; published API (D63) |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/buildings-and-sites-top-800.json` | 800 items; the first is a college in London | made from Wikidata, CC0 |
| `…/must-not-miss/gemini-coverage-checklist-resolved.json` | 335 items: 71 of the kind `site`, 27 `monument` | a lead, not a source |

Rows by list, with merged cells opened: Tanger-Tétouan-Al Hoceïma 144, Casablanca-Settat 133, Fès-Meknès 98,
Rabat-Salé-Kénitra 97, Marrakech-Safi 55, Oriental 30, Laâyoune-Sakia El Hamra with Guelmim-Oued Noun 15, Souss-Massa 14,
Drâa-Tafilalet 13, Béni Mellal-Khénifra 12. There is no list for Dakhla-Oued Ed-Dahab. The columns: the official gazette
(number and date), the decree, the kind of protection, the site, the year, the province; all in Arabic. Two lists begin
with an empty row, and many cells are merged.

## 4. Output

- `data/monument/wikidata-NN.jsonl` from `tools/ingest/wikidata.ts`.
- `$MUSEUM_WORK/lists/protected-sites.json`, from a new Python step on the Mac, `tools/ingest/lists_export.py` (as `census_export.py`
  does it for the census). It opens the `.doc` files, so it runs on the Mac only.
- From a new tool, `tools/ingest/lists.ts`, which reads that file (`lists` in the order of `schema/imports.json`, after `ancient`):
  the facts of the joined rows; `data/monument/lists-NN.jsonl` for the monuments of the French names file that are no record yet
  and that a row of an official list joins; `data/holder/lists-NN.jsonl` for the museums; the rows of the province pages, in
  `derived/protected/<province>.json`; and the lists as a layer of their own in the data export, with the notice of the ODbL.
  The form of a file of `derived/protected/` (`protectedOf` in `site/lib/derived.ts`): `v` (1), `province`, `src`, and `rows` with `ar`,
  `kind` (`classified` or `listed`), `act` in English, `date` (YYYY-MM-DD, YYYY-MM or the year) and `s`. The build stops at any other kind. So a
  site with an open procedure (rule 4) has no row there; it stands in `schema/gaps.json` only.
- Rows of `schema/gaps.json`, one for each row of the lists that joins nothing.

| Field | Rule |
|---|---|
| `kind` | from the type of the source through `schema/wikidata-types.json`; for a protected site, as the type allows |
| `label` | the English label of Wikidata; for a monument that comes from the names file, rule 3 |
| `desc` | built: "Madrasa in Fez, commissioned by Abu Sa'id Uthman II." |
| `rel` | `located_in` the nearest place of the museum; `commissioned_by`; `in_period` by the date |
| `geo`, `geop` | from Wikidata, tested by `framed()` |
| `facts` | for a protected site: the kind of protection, the act, its date and the number of the gazette, with the list as source and its licence named |
| `flags` | `western-sahara` from the place that holds it; `below-floor` by the check |

The model, from `origin/main`:

```json
{"id":"monument/al-attarine-madrasa","kind":"madrasa","label":"Al-Attarine Madrasa","names":[{"t":"مدرسة العطارين","lang":"ar","s":0},{"t":"Médersa Al-Attarine","lang":"fr","s":0}],"desc":"Madrasa in Fez, commissioned by Abu Sa'id Uthman II.","start":{"y":1320,"p":"year","note":"the source also gives 1323"},"geo":[34.06514,-4.97361],"geop":"approx","rel":[["located_in","place/fez",{"s":0}],["commissioned_by","person/abu-said-uthman-ii",{"s":0}],["in_period","period/marinids",{"s":0,"by":"date"}]],"ext":{"wikidata":"Q4702240"},"src":[{"id":"source/wikidata","loc":"Q4702240","url":"https://www.wikidata.org/wiki/Q4702240","at":"2026-12"}],"prov":{"by":"ingest/wikidata","v":2},"imp":2}
```

Its page: `/monument/al-attarine-madrasa/`.

## 5. Rules

1. A monument is an instance of a kind of the doors or of the kinds of the class, with a place of the museum as its
   location. No date is needed for a record; the floor decides the page (`19-source-shapes.md`, section 3).
2. A row of the official lists is joined to a monument or place by its Arabic name **inside its province**, the names folded
   as `readsAs` does (section 2, the row of data.gov.ma).
   - A row joins a record when both lie in the same commune or province **and** the Arabic name of the row equals a name of the
     record. It then adds its facts to that record.
3. **The French names.** A row that finds no record is looked up in `monument-names-fr.jsonl`.
   - It joins a line of that file only by the Arabic name **and** the town. A name alone is no join, because names repeat.
   - The label of the record is the English label of the file, where it has one (470 of the 471 lines); the French label is a
     variant tagged `fr`. Where the file has only a French label, that is the label of the record, tagged `fr`, and it passes the
     floor (`18-page-types.md`, section 2, the one exception).
   - A generic label ("Médina") is read by hand before it is used. A label or an alias with broken letters is not used.
   - That a monument stands in this file is no proof of protection. The act and its date come from the ministry's list only.
   - Every identifier is read back with its label in the same step.
   - A line of the file that no official row joins makes no record by itself. It is a monument by rule 1 or it is left out.
   **A row that joins nothing is no record.** It is a row of the part "Protected sites of this province, from the official list" on
   its province's page: the Arabic name as text, the kind in English (rule 4), the act and its date. Each such row is one row of
   `schema/gaps.json` with the reason "no name in Latin letters in a source". No Latin form is made (D59).
4. **The two kinds of protection** (the numbers are of the 611 rows). الترتيب (303 rows, and 2 spelt الرتيب) is "classified". التقييد
   (303 rows, and 1 spelt لتقييد) is "listed". These words are the museum's translation: the Arabic word stands beside the
   English at its first use on a page, and the list of words on the method page says that the translation is the museum's. If a
   text of the law in the library gives English words, use those and say so in the pull request. Two rows say that a procedure is open
   (إجراء البحث من اجل الترتيب). Such a site is not yet protected and is not called so.
5. Every row is a due item of target T1 (same place).
6. **The sentence about protection** is one of these two, for every site, north and south: "Classified by <act> of <date>" or "Listed
   by <act> of <date>", and then "(the list of protected sites of Morocco's ministry of culture)" as the source. It reports an act
   and its date. No other sentence about protection is written. The list of Laâyoune and Guelmim names sites south of the
   parallel: such a record has the flag `western-sahara`, and the standing note stands there as on every flagged page (D43, D53,
   D60).
7. The 23 museums become holders of the kind `museum` with their town (same place). The guide is read to check a name; no
   text of it is copied.
8. The door examples are the records whose kind stands in `schema/doors.json`. The medina, the mellah, the kasbah and the
   ksar are kinds of the class `place` and of the class `monument`: one thing gets one record. A lived-in
   quarter or village is a place; a single building is a monument; the type of the source decides. A place whose name
   says "Medina of", "Mellah of" or "Kasbah of" has that kind and is a place (D49).
9. **The door words.** The words in Arabic and in Tifinagh for a door come only from a source. Today the mellah and the
   agadir have one from Wikidata. The other six stay without, each with a row in `gaps.json` (`plan.md`, section 4b).
10. Mosques stand on the page of their place under "Here" (`18-page-types.md`, section 3). The stored Wikidata holds very many
    mosques with a name and a point only. Such a mosque is a row there and has no page.
11. A monument with no `located_in` of the museum is left out and counted. A monument outside the frame has the flag
    `off-map` (`schema/flags.json`).
12. The same thing twice: one Wikidata id is one record; without it, the same folded Arabic name in one place, and points that
    do not contradict each other, are read by hand before a join.
13. An item of the list of 800 without a tie gets its row in `gaps.json` with the reason of the lists (section 2).
14. A museum is placed by its own address, never by the origin of its objects (the sister museum's rule "place of the object").
15. A site of human remains, a shrine or a synagogue in use: the line says what it is, and nothing of who may enter unless a
    source says it.
16. **The licence of the official lists** is the class `odbl`. The facts of a row (the act, its date, the kind of protection,
    the place) may stand on a record, with the list as their source and its licence named, as the seats of OpenStreetMap do
    (D64). The lists are also kept as a layer of their own in the data export, with the notice of the ODbL.
17. **The examples of a door.** Each door needs three examples with a picture (`SHOW_FROM` in `site/templates/doors.ts`). A door with fewer has no show, and the launch
    check names it. No example is taken from another door to fill the number.
18. **The trial list.** A bulk run has no fixed number at which it stops. It first writes its trial list to the work folder
    (`$MUSEUM_WORK/trial/monuments.jsonl`): id, label, kind, tie, and the rule that brought the record. The counts by rule go into the
    pull request. For each rule, 200 records of its list are read, taken at even steps (all of them where there are fewer). A rule
    with more than 5 wrong records in its sample is not written: it goes to `QUESTIONS.md`. The other rules are written.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-05 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-05-monuments ../int-wo-05 origin/main && cp -Rc node_modules ../int-wo-05/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. Read the ten lists. The groundwork turned them into text with `textutil`, a tool of macOS, into your scratch folder:
   `textutil -convert html -output <scratch>/<name>.html <file>.doc`. Open the merged cells: a province or a decree can stand
   for many rows. Count rows with a name against section 3. Then write `lists_export.py`, which does the same into the work
   folder, and `lists.ts`, which reads that file.
5. INGEST `python3 -I tools/ingest/lists_export.py`, then `node tools/ingest/lists.ts --list`. Read the report: joined to a
   record, joined through the French names, rows of a province page, empty, open procedures, provinces that it could not read.
6. Widen the monument rule in `lib/wd-slice.ts`, with tests, and write the trial list first (rule 18): INGEST
   `node tools/ingest/wikidata.ts --list`.
7. INGEST `node tools/ingest/wikidata.ts`, `node tools/ingest/islam-museum.ts`, both once more, then `ancient` if it
   exists, then `node tools/ingest/lists.ts`, then every later tool of the fixed order.
8. Look at the eight door pages in the local server (`npm run serve` after the build).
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

- `positions`, `territory`, `gaps`, `ledes`, `ids`, `schema`, `sources`, `licences`, `values`, `encoding`, `empty`,
  `weight`; `floor` and `ties` when they exist.
- New tests: a merged cell gives its value to each of its rows; a row joins only inside its province; an empty row makes
  nothing; a row with an open procedure is not called protected; a name of the
  French file in another town joins nothing; a row that joins nothing makes no record and one line in `gaps.json`; no page holds
  another sentence about protection than the two of rule 6.
- Numbers to reach: joined to a record + joined through the French names + rows of province pages + left out with a reason = the rows
  that the tool counted, 611 or more; 23
  holders from the list of museums; each of the ten lists gives at least as many rows as section 3 says. Each
  door has three examples with a picture, or the launch check names it.

## 8. Read what you made

- Every row of the official lists against its record, all of them. Of the monuments from Wikidata: the first 40, the last
  40, 40 from the middle, and every one of importance 1.
- Every record with the flag `western-sahara`, in full.
- Look for: a hotel or a stadium as a monument; a mosque with the name of a street; "House in Fez" where the source knows
  more; a kind that the door does not mean.
- All ids against `main`, and the full list of changed records.

## 9. Done when

The pull request shows the rows of each official list with joined, joined through the French names, on the province's page
and left out; monuments by kind and by region; the
examples of each door; the museums; the rows of `gaps.json`; the changed records; checks and tests as printed. More than 500
records: a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A kind of thing has no kind in `schema/kinds.json`.
- A row of the lists names a site in Western Sahara, in Ceuta or in Melilla and the frames do not cover its sentence.
- The licence sentence of a file changes, or a second file of the lists comes (the ground work was asked for a French version).
- Two sources put one monument in two provinces.
