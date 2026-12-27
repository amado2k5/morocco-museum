# Work order 03 · States and dynasties, with their rulers in order

State: done on 27 December 2026: 27 states, the rulers of eleven of them, and a row in `schema/gaps.json` for each other item of the 123. The state of the 'Alawi sultans before 1956 waits for an answer (`QUESTIONS.md`, entry 14). Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every state whose seat or territory lay in the frame of the map has a record with its years and its seat. Its rulers stand
in the order of their rules, each with the years of the source, and the steps "Earlier" and "Later" lead along that line.

## 2. Before you start

- Merged: work order 02 (its first run). On `main` since 26 December (pull request 19, decision D72): the class
  `group`, the tie, the floor, and the chapter of a ruler from the years of the office.
- Read: `19-source-shapes.md`, section 3, "State", "Ruler" and "Group"; decisions D47, D61, D62; `plan.md`, section 4b, the
  items "From Set 3" and "From the fresh review of Set 3"; the field `about` of `schema/states.json` and of
  `schema/rulers.json`; `docs/editorial/frames.md`, sections 4 and 5.
- Lessons: `a-decade-is-not-its-first-year.md`, `start-from-the-list-that-adds-up.md`,
  `the-first-record-of-a-class-wakes-waiting-tests.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/states-and-dynasties.json` | 123 items | made from Wikidata, CC0 |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/rulers-by-state.json` | 48 keys, 1,331 rows; "Sultan of Morocco (position)" has 42, "Morocco" (Q1028) 759 | the same |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/wikipedia-ruler-lists/*.wikitext` | 3 files (Arabic, English, French) | to check facts only; no text is copied |
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines | CC0; published API (D63) |
| `schema/states.json`, `schema/rulers.json` | today one state (Q582861) and two jurisdictions | the museum's own |
| `data/source/library-00.jsonl` | 829 books. None names Bosworth or his *New Islamic Dynasties* (search for the name) | by record |
| `/Volumes/LaCie/morocco-museum-raw/books-public-domain/archive-org/mohammedandynast00lane/` | Stanley Lane-Poole, *The Mohammedan dynasties: chronological and genealogical tables with historical introductions*, 1894, 424 images (its `_meta.json`). In `/Volumes/LaCie/morocco-museum-raw/index/books-2026-12-26.sqlite` as the book `mohammedandynast00lane`: 424 pages, with the printed page numbers in `printed_page` | the line says public domain, published 1894 |

The list of 123 holds four sorts of thing: states of this ground; foreign powers (France, Germany, Malta); tribes (more
than half of it); and families of other countries (the houses of Orléans and of Pourtalès).

## 4. Output

- `schema/states.json`: rows of `line`, `others` and `out`. The form of a row of `line` is
  `["state/marinid-sultanate", "Q582861", "Marinid Sultanate", "sultanate"]`: id, Wikidata id, label, kind. The file is
  edited as text.
- `schema/rulers.json`: a row of `jurisdictions` for each state, and for each seat with `seat_of`; `generic_offices` where a
  new one is needed; `ruler_of`.
- `schema/record-fixes.json`: a row of `labels` where the label of the record is not Wikidata's, with the reason.
- `data/state/wikidata-NN.jsonl` and `data/person/wikidata-NN.jsonl`, written by `tools/ingest/wikidata.ts`.
- `schema/gaps.json`: one row, with its reason, for each of the 123 that is no record.

| Field of a state | Rule |
|---|---|
| `kind` | from the row; a kind of `schema/kinds.json` (class `state`) |
| `start`, `end` | the years of the source with their precision (D42, D61); a second value stands in the note |
| `desc` | built: "Sultanate, 1215 to 1465; a seat of the state was Fez." |
| `rel` | `seat_at` with the years of the seat where a source gives them; `in_period`; `successor_of` |
| `src` | `source/wikidata` with the Q number |

| Field of a ruler | Rule |
|---|---|
| `rel` | `ruler_of` the state with `from` and `to`, one for each rule; `successor_of`; `child_of` |
| `desc`, `tie` | built from the rule: "Marinid sultan from 1348 to 1358, after …", "Marinid sultan, ruled 1348 to 1358." |

The models, from `origin/main`, a state and a ruler:

```json
{"id":"state/marinid-sultanate","kind":"sultanate","label":"Marinid Sultanate","names":[{"t":"الدولة المرينية","lang":"ar","s":0},{"t":"ⵉⵎⴰⵔⵉⵢⵏⵏ","lang":"zgh","s":0},{"t":"Mérinides","lang":"fr","s":0},{"t":"Marinid dynasty","lang":"en","type":"variant","s":0}],"desc":"Sultanate, 1215 to 1465; a seat of the state was Fez.","start":{"y":1215,"p":"year"},"end":{"y":1465,"p":"year"},"rel":[["in_period","period/marinids",{"s":0,"by":"name"}],["seat_at","place/fez",{"s":0}]],"ext":{"wikidata":"Q582861"},"src":[{"id":"source/wikidata","loc":"Q582861","url":"https://www.wikidata.org/wiki/Q582861","at":"2026-12"}],"prov":{"by":"ingest/wikidata","v":2},"imp":1}
{"id":"person/abu-al-salim-al-marini","kind":"person","label":"Abu al-Salim al-Marini","names":[{"t":"ابو السالم المريني","lang":"ar","s":0}],"desc":"Marinid sultan from 1359 to 1361, after Abu Bakr ibn Faris.","start":{"y":1335,"p":"year"},"end":{"y":1361,"p":"circa"},"rel":[["ruler_of","state/marinid-sultanate",{"s":0,"from":1359,"to":1361}],["successor_of","person/abu-bakr-ibn-faris",{"s":0}],["child_of","person/abu-al-hasan-ali-ibn-uthman",{"s":0,"role":"father"}],["sibling_of","person/abu-inan-faris",{"s":0}],["sibling_of","person/muhammad-ben-yaqub",{"s":0}],["sibling_of","person/tashfin-ibn-ali",{"s":0}],["sibling_of","person/abu-faris-abdul-aziz-i-al-marini",{"s":0}],["sibling_of","person/abu-zayyan-muhammad-v-ibn-ali",{"s":0}],["born_in","place/fez",{"s":0}],["died_in","place/fez",{"s":0}],["of_people","group/banu-marin",{"s":0}],["in_period","period/marinids",{"s":0,"by":"state"}]],"ext":{"wikidata":"Q16847190"},"src":[{"id":"source/wikidata","loc":"Q16847190","url":"https://www.wikidata.org/wiki/Q16847190","at":"2026-12"}],"prov":{"by":"ingest/wikidata","v":2},"imp":2,"tie":"Marinid sultan, ruled 1359 to 1361."}
```

Their pages: `/state/marinid-sultanate/` and `/person/abu-al-salim-al-marini/`. A ruler whom islam.museum has too stands in
`data/person/im-NN.jsonl`
and is not edited (D73).

## 5. Rules

1. A state is only a line of `schema/states.json`. The tool stops on an entity that is a state and is not on the list
   (`19-source-shapes.md`, section 3; the field `about` of the file).
2. An item of the 123 becomes a state only when its seat or its territory lay in the frame of the map (17.6 to 0.6 west,
   20.4 to 36.6 north) for some of its years (`19-source-shapes.md`, section 3; D53). The proof is a statement or a cited
   page, written into the pull request.
3. **Rule from abroad has two forms.**
   - *(i) A polity on this ground* gets a state record of its kind (a row of `line`): the French protectorate, the Spanish
     protectorate, the international zone of Tangier, English Tangier, the Portuguese places, Mauretania Tingitana as a Roman
     province, and Spanish Sahara (rule 18).
   - *(ii) A power abroad* is a row of `others` only when a source says that it ruled a part of this ground, with the years and the
     part. The source is a statement of Wikidata on a record of the museum, or a page of the library or of the documents shelf. The
     tie of the record says it in one line.
   - The candidates for (ii). **These are search words, not facts:** Carthage; Rome; the Vandal kingdom; the Byzantine empire; the
     Umayyad caliphate; the caliphate of Córdoba; the Fatimid caliphate; Portugal; Castile and Spain; England; France; and
     Mauritania for the years 1976 to 1979, with the flag `western-sahara` and the page of the United Nations on the documents shelf
     as its source (`source/minurso-background`). Test each one. Its identifier comes from the compact file and its label is read
     back in the same step; its years and its part come from the source, also where this line names them. A candidate without a
     source is left out and listed in the pull request.
   - The two lists are closed. Another power goes to `QUESTIONS.md`.
4. **Several entities can stand for one state**, a dynasty and its state (Q199688 and Q10406562 for the Almohads). The entity that
   is typed as a state gives the state record. The dynasty gives a group, with a link between the two. Where no entity is typed as a
   state, the entity of the dynasty gives the state record, and a row of `labels` in `schema/record-fixes.json` gives its label, as
   for the Marinids.
   *The 'Alawi state:* print the four entities (Q1129036, Q131429368, Q12183875, Q86613415) with their labels, types and years into the
   pull request. The state before 1956 is the one that is typed as a state and whose label names the sultanate. Morocco from 1956 is
   the entity of the Kingdom of Morocco (rule 6). When the four do not sort by this rule, write them to `QUESTIONS.md` and write
   no state before 1956 until the answer.
5. A tribe, a confederation, a family or an order of the list is no state. It is a `group` by the rule "Group" of
   `19-source-shapes.md`, section 3, and belongs to work order 06.
6. The Kingdom of Morocco (Q1028) has a record (D47). `state/idrisid-dynasty` and `state/barghawata` are the addresses that
   the register names for its cards: use exactly these ids (`frames.md`, section 5).
7. A ruler is a holder of an office of rule over a state of the list, by `schema/rulers.json` ("Ruler", same section). A
   minister, a governor or a resident is no ruler of the line; the list of "Morocco" with 759 rows is mostly such offices.
8. **Offices against a life.** A rule outside the years of the life is dropped (`rulesInLife`; the check `lives`).
9. **The same-person test**: years and descriptions must agree before two entities are one ruler. A person who ruled twice
   is one person with two rules (D62).
10. The steps follow the rules and not the persons (D62). A coarse date stays coarse; the page writes "the 1380s" (D61).
11. Aliases of Wikidata pass the name guard before they become names (`tools/ingest/names-guard.ts`; its lists are empty
    and are filled here with what the run finds wrong).
12. **The printed list.** No page says that a list of rulers is complete before it was compared with a printed list. The printed list is
    S. Lane-Poole, *The Mohammadan Dynasties* (1894; section 3).
    - *Where to look* (printed pages; the index has the number of the scan too, 37 higher here): Idrisids 35, Almoravids 41, Almohads
      45, Marinids 57, Sharifs 60, Hasani Sharifs 61, Filali Sharifs 63. Find the Wattasids in the index, and read where each list ends.
    - The text is the Internet Archive's OCR and has errors in names and numbers. Check every name and every date against the page
      image of the PDF before you compare it.
    - A difference from the museum's list goes into the pull request as a question and into `QUESTIONS.md`. The museum's list is
      never corrected to the book.
    - When the comparison of a state is done, its rulers' page says "Compared with the list of S. Lane-Poole (1894), pp. N–N.", with the
      printed pages and a citation. The marker of the citation takes the number of the scan (`10-library-and-citations.md`). It needs
      the source record of the book: when `data/source/` has none yet, run the library tools first (work order 08, step 4).
    - For a state with rulers after 1893 the page adds: "The rulers after 1893 have not been compared with a printed list."
    - A state that is not compared, or that the book does not list, says: "This list has not yet been compared with a printed list of
      rulers."
13. The Wikipedia lists are read to find a missing or a doubtful name. They are no source of a fact.
14. The seat gets its years from a source, and the line then says them (`plan.md`, section 4b).
15. The chapter of a ruler comes from the years of the office, and for a founder from the first year of the state (D72, in
    `briefs/wikidata-classes.md`; test: Idris I stands in the chapter of the Idrisids).
16. Descent, creed and founding of the Idrisids, the Barghawata and the Almohads are contested. The records state only what
    the source's statements hold; no line decides it (`frames.md`, section 5).
17. **Western Sahara (the entity of the territory, Q6250) is no state record.** The land record stands for the ground.
18. **Spanish Sahara (Q689837) is a state record** of the kind `colony`, with its years from the entity, the flag
    `western-sahara` and the standing note.
19. The republic that the Polisario Front proclaimed is no state record, and Morocco's administration of the territory is no state
    record either. Both are told, dated and sourced, on the story "Western Sahara: the positions, side by side"
    (`/story/western-sahara-perspectives/`). The Polisario Front is a group record (work order 06). Each of the two gets a row in
    `schema/gaps.json` with the reason "a contested status: see the story".
20. The page of the list of states carries one line that says this and links to the story. Phase A builds the place for the line. Its words are:
    "The status of Western Sahara is disputed, and this list names no state for the territory
    after the end of Spain's rule. The story 'Western Sahara: the positions, side by side' gives each position with its dates and
    sources." No other sentence stands there. Any other doubt on
    this ground goes to `QUESTIONS.md`.
21. **Sources and calendars.** Every name, fact, tie and date of a record with two or more sources has its `s`, and a date is Gregorian or
    Julian, with a Hijri wording in its `note` (order 00, rule 15).

22. **From the review of order 02.** The steps "Earlier" and "Later" of a ruler pass over people whose reign the museum does not know: from Moulay
    Ismail to Hassan I, from Moulay Slimane to Mohammed V, from Idris I past Idris II. Sultan, amir, caliph and king are one line. Idris II has no link to his
    father or his dynasty, though the stored Wikidata has both. Look at these three pages when the offices are in.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-03 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-03-states ../int-wo-03 origin/main && cp -Rc node_modules ../int-wo-03/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. For each of the 123, read its entity in `compact.jsonl` (types, years, seat, territory, label, description). Write
   the table: item, sort, in the frame or not and by which statement, what it becomes. Put it into the pull request.
5. Fill `schema/states.json` and `schema/rulers.json`. Read every Wikidata id back from the compact file in the same step.
6. INGEST `node tools/ingest/wikidata.ts --list`. It stops where a label differs from the stored one.
7. Repair the known cases, each by a row of `schema/record-fixes.json` with its evidence (`plan.md`, section 4b): the four
   early Marinid emirs whose records name no state; `person/muhammad-ben-yaqub`, whose entity mixes two rulers; the birth of
   `person/abu-bakr-ibn-faris`; the birth of Abu Zayyan Muhammad IV, about 1382, against a rule from 1386.
8. Compare the rulers of each state with Lane-Poole (rule 12), page image beside the list, and write the differences down.
9. INGEST `node tools/ingest/wikidata.ts`, `node tools/ingest/islam-museum.ts`, and both once more (the joins); then every
   later tool of the fixed order.
10. Raise the floors of D47 in `tools/check/launch.ts` to what you measured (`plan.md`, section 4b, "From Set 3").
11. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `schema`, `values`, `lives`, `ledes`, `ids`, `addresses`, `sources`, `gaps`, `residue`, `safety`, `ties`, `floor`.
  `npm test`: the tests of the rulers, the states and the Wikidata slice.
- New tests: named rulers that must and must not stand on the page `/time/rulers/`, and named neighbours on the steps
  (`05-ingest.md`, section 2, row 1). Read each name from the compact file or from the printed list, not from memory. A test holds the three
  sentences of rule 12: a state that was compared, one with rulers after 1893, and one that the book does not list.
- Numbers to reach: 41 or more rulers with a ruler after them (`PEOPLE_FLOORS.rulerSteps`, D47); the state Q1028 has its
  record; records + rows of `gaps.json` for the list = 123.

## 8. Read what you made

- Every state and every ruler, in full, in the order of the line. Look for: a gap of years between two rules; two rulers
  at once without a word that says why; a rule longer than the life; a son older than his father; a repeated name.
- The page `/time/rulers/` and three state pages, at 390 and at 1440.
- All ids against `main`; the full list of changed records.

## 9. Done when

The pull request shows the table of the 123; states and rulers by state, as the tool prints them; for each state the
pages of Lane-Poole and the differences, as questions, or the words "not compared"; each candidate of rule 3 with its source, or left out;
the four entities of rule 4; the repaired cases with their evidence; the launch floors, old and
new; the list of changed records; checks and tests as printed. The subject is sensitive (the Sahara, the Idrisids, the
Barghawata, the protectorates): a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A state needs a kind or a relation that the schema does not have.
- An item of the list touches Western Sahara and rules 3 and 17 to 20 do not name it.
- A power that rule 3 does not name ruled a part of this ground.
- The page image of the printed list cannot be read, or a state has two lists in the book.
- An entity mixes two rulers and no other entity stands for the second.
