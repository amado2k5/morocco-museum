# What phase A builds for the work orders 16 to 26

Written on 26 December 2026. The rows 1 to 9 come from the builder's answers to `OPEN-3.md`. The rows 10 to 19 were found while the
orders 16 to 19 were written; those marked "asked" wait for the answer to the point of `OPEN-4.md`. This list is for the builder of
phase A. The drafter changed nothing in code, in `schema/` or in `data/`. A row that is built is taken out here only when its order
no longer names it. The earlier lists are `_phase-a-builds.md` and `_phase-a-builds-2.md`.

A worker does not start a step that names a row of this list until the check or the file in the last column exists.

## From the answers to the orders 20 to 26

| No. | What | Where | Order | How the order tells that it is there |
|---|---|---|---|---|
| 1 | The French forms join: dj and j, the soft c, the final -er, the article es- | `site/scripts/search-keys.js`, the function `skeleton` | 20, step 6 | a test for each of the four forms, and all pass |
| 2 | The launch check asks for a list of a first word only where 100 or more records begin with it. Words that no record can reach are dropped, and the check prints which. Rows are not records | `tools/check/launch.ts`, `FIRST_WORD_LISTS` | 20, step 10 | `npm run check:launch` prints the dropped words |
| 3 | The check `sitemaps` knows one exception: a day without a record is in no map. No page gets `noindex` for it. Built with row 16 of `_phase-a-builds-2.md` | `tools/check/built.ts` | 20, step 9 | a test with an empty day passes |
| 4 | `MIN_NODES` by a rule in code: 80 percent of the measured nodes, rounded down to a thousand, measured by the tool and never typed, with a comment that says so | the sync tool and `.github/workflows/neo4j-sync.yml` | 21, step 6 | the dry run prints the number with the rule |
| 5 | The three states of the connections (an answer, an empty answer, the service away), with the stand-in of `tests/graph-fake.ts` | `tools/check/browser.ts` | 21, step 7 | `npm run check:browser` names the three states |
| 6 | The row of a chapter below its floor: `chapter`, `floor`, `has` (written by the tool), `reason`, `searched` (three entries or more). The check accepts a chapter under its floor only with such a row, and the page of the chapter says in one fixed line that the open sources carry fewer records for this time | `schema/gaps.json`, the check `coverage`, the page of a chapter | 23, rule 4 | the check `coverage` runs, and the `about` of `gaps.json` describes the row |
| 7 | `PEOPLE_FLOORS` loses the number for people who may be living. In its place the check asserts that every person record without a date of death passes frame 7, and prints the count | `tools/check/launch.ts` | 23, rule 13 | `npm run check:launch` prints the count |
| 8 | The finished drawing of the banner: ridges of the Atlas in three tones of the museum's own tokens; no place named, no line of a border, no coast. The same drawing for every language | an SVG file in this repository; the builder names the path in order 26 | 26, step 4 | the file exists |
| 9 | The table of records by class and century of beginning, from the data of the build | the data page, `/about/data/` | 23, step 9 | the built page has the table |

## For the orders 16 to 19

| No. | What | Where | Order | How the order tells that it is there |
|---|---|---|---|---|
| 10 | The row of a text below its floor, in the form of row 6, with `text` (the id of the record) in place of `chapter`; `has` counts words and citations. No fixed line stands on the page. The checks accept a short text only with such a row (asked: 16-1) | `schema/gaps.json`, the check `coverage` | 16, 17, 19 | the check `coverage` runs, and the `about` of `gaps.json` describes the row |
| 11 | The front line `care:` of an account. `writing.md`, section 4, asks for it, and two examples have it (`event/rif-war.md`, `monument/mellah-of-fez.md`). `accountSection` in `site/lib/prose.ts` calls `splitFront` without that name, so the build stops with "the front part has an unknown line" (read in the code on 26 December 2026, not run). The line should give the notice also to a record that no tool can flag: a chapter, a land, a door, a record of islam.museum (asked: 16-2) | `site/lib/prose.ts`, `site/lib/care.ts`, `tools/check/care.ts` | 16, 17, 18 | the check `care` passes with an account that has the line on a record without the flag |
| 12 | The default list of classes gains `land` and `door`, and the tool reads `.views.json` | `tools/cite/hard-facts.py` | 16, 18 | until then the orders give the path of each file, and the pages of a card are read by hand |
| 13 | The limit of a part. `PART_WORDS` is 120, and `writing.md` allows 160: a part of 121 words stops the build (asked: 19-1) | `site/lib/story.ts` | 19 | the constant is 160; until then the order says 80 to 120 |
| 14 | The kind `walk` of a story, with `at:` for each stop and "What you saw" | `site/lib/story.ts`, `site/templates/story.ts` (`phase-a-pages`) | 19, step 7 | the test of the kind in `tests/story.test.ts` passes |
| 15 | A place for the introductions of the listing pages: one cited text for each page, read by the build and by the checks `cites`, `voice` and `coverage`. On 26 December the lists take one sentence from the strings and no citation (asked: 19-3) | proposed: `content/en/list/<name>.md`, read by `site/templates/lists.ts` and the halls | 19, step 9 | the folder is named in `04-architecture.md`, and one text of phase A stands in it |
| 16 | The ids of the register: `person/mohammed-v` is `person/mohammed-v-of-morocco` on `main`; the monument is `monument/al-qarawiyyin-mosque` in the records of `phase-a-classes` (asked: 18-1) | `docs/editorial/frames.md`, section 5 | 18 | the register has the ids; until then order 18 names them |
| 17 | The sources of the three sentences of the standing note on Ceuta, Melilla and the smaller Spanish places | `schema/frames.json`, `spanish_city` (`phase-a-classes`), and the documents behind it | 18, first card | the list has three rows |
| 18 | The spread of texts: the check prints words, citations and sources of each text beside its floor | the check `coverage`, `derived/coverage.json` | 16, 17 | `node tools/check/run.ts coverage` prints them |
| 19 | A token for a fact of the page's own record in an account, such as `{{fact:population}}`, filled by the build with the number and its day. `writing.md`, section 3, wants the count of the census in the text, and the number is never typed. The text of an account has no token on 26 December; the pages under `/about/` have `{{n:…}}` (asked: 17-2) | `site/lib/prose.ts`, `site/templates/about.ts` as the pattern | 17, rule 5 | a test fills the token of one province |
