# Work order 15 · Time: centuries, years and days; the Turns for every chapter

State: the dates (steps 4 and 5, and the tests) were done on 27 December 2026, with the second run of order 02; the Turns followed the same day, 19 of the 21 chapters (the first two wait for articles that the library does not hold; the form of the chapters since 1912 is entry 44 of QUESTIONS.md). Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does not answer
is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).
## 1. Goal

The pages of time are right when the museum is full: each dated record stands under its century, its year and its day, with the
precision of its source. Each of the 19 chapters of history has its Turn: where its power rose, where it sat and which lands it
reached, each statement with a book and a page.

## 2. Before you start

- Merged: work orders 03, 06 and **08** (the books of the Turns are read in its index), and `phase-a-pages` (`/time/deep/`, decision
  D74), on `main` since 26 December 2026.
- Read: `schema/turns.json`, the field `about`; `site/lib/turns.ts`, the type `Turn`; `site/lib/calendar.ts`; `schema/periods.json`;
  `18-page-types.md`; `10-library-and-citations.md`; `docs/editorial/frames.md`, section 2, frames 1 and 3, and "The Sahara";
  decisions D42, D43, D61, D62.
- Lessons: `a-date-in-ocr-text-needs-a-second-witness.md`, `a-decade-is-not-its-first-year.md`.
- Read also `docs/engineering/14-calendar.md`.

## 3. Inputs

Counts of 26 December 2026.

| Input | Count | Licence |
|---|---|---|
| `schema/periods.json` | 21 chapters: 2 of deep time, 19 of history | the museum's; bounds from PeriodO and Wikidata |
| `schema/turns.json` | 0 statements | |
| `schema/lands.json` | 14 lands | |
| `schema/states.json` | 1 state on `main` before work order 03 | |
| Dates to the day in the records of that day | 30, sources included | |
| `/Volumes/LaCie/morocco-museum-raw/index/books-2026-12-26.sqlite` | 624 volumes, 230,841 pages (count of the ground work) | by volume |

The 19 chapters, with their years, as `schema/periods.json` gives them: Phoenician and Punic shores (1000 to 350 BCE), Mauretania
(350 BCE to 40), Tingitana (40 to 400), After Rome (400 to 681), the conquest and the great revolt (681 to 788), the Idrisids (788
to 974), the Zenata emirates (974 to 1056), the Almoravids (1040 to 1147), the Almohads (1121 to 1269), the Marinids (1215 to 1465),
the Wattasids and the Portuguese coast (1415 to 1554), the Saadians (1549 to 1659), zawiyas, corsairs and the first Alawis (1603 to
1672), Moulay Ismail and his successors (1672 to 1757), Sidi Mohammed to Isly (1757 to 1844), the crises (1844 to 1912), the
protectorates (1912 to 1956), independence and Hassan II (1956 to 1999), Morocco today (from 1999).

## 4. Output

- `schema/turns.json`: one object for each chapter, edited as text. `tools/ingest/base.ts` writes from it the relations `rose_in`,
  `seat_at` and `reached`. Built pages: `/time/`, `/time/centuries/`, `/century/<n>/`, `/year/<n>/` (with `-bce` before our era),
  `/day/MM-DD/`, `/time/rulers/`.
- No real statement exists yet, so this is the shape only, with words in capitals where a source must fill it (from the type
  `Turn`):

```json
{"chapter":"period/marinids","who":["state/marinid-sultanate"],"rose":[{"land":"land/ID","s":{"id":"source/SLUG","loc":"PAGE"}}],"sat":[{"place":"place/fez","from":YEAR,"to":YEAR,"s":{"id":"source/SLUG","loc":"PAGE"}}],"reached":[{"land":"land/ID","s":{…}}],"partly":[{"land":"land/ID","s":{…}}],"beyond":[{"text":"WORDS","s":{…}}]}
```

## 5. Rules

1. **A statement of a Turn says what the page of its source says.** The page image is opened, not only the text of the machine. The
   locator is the page of the scan, as `about` asks; the check `cites` reads it.
2. **Which books.** All are in the library; the ids were read from `data/source/library-00.jsonl` on 26 December.
   - Before the Islamic era: `source/stephane-gsell-histoire-ancienne-de-lafrique-du-nord` (8 volumes in the index).
   - From the conquest to the nineteenth century: al-Nasiri's Kitab al-Istiqsa, in the edition whose volume the index holds for that
     dynasty. The index of 26 December holds three volumes of the Arabic text:
     `source/al-nasiri-al-salawi-kitab-al-istiqsa-li-akhbar-duwal-vol-1`, `source/al-nasiri-al-salawi-kitab-al-istiqsa` (the rise of
     the Marinids) and `source/al-nasiri-al-salawi-kitab-al-istiqsa-li-akhbar-duwal-vol-4`. Of `source/al-nasiri-kitab-al-istiqsa`
     it holds one page, and none of the three records that begin `source/salawi-kitab-al-istiqsa-`: look again on your day.
   - The translations of the Archives marocaines (`source/al-nasiri-kitab-el-istiqca`, `…-tome-1`, `…-tome-4`) may be read to find
     the passage. The citation names the edition that was read.
   - Where no indexed volume of it serves a chapter: `source/ernest-mercier-histoire-de-lafrique-septentrionale`.
   - The chapters since 1912, and deep time where it is touched: first bring a list of what the index and the documents shelf hold
     for each, with pages, to `QUESTIONS.md`. Write those Turns after the answer.
3. **A source names towns, the map has lands.** A land counts as reached only when the source says that the power held a town or a
   region that lies in it. The page names the town ("reached: Taza"), by a statement with `place`. Nobody fills a land because its
   neighbours are filled.
4. **`partly`** is for a land of which the source says that a part was held, or that the hold was contested or by tribute. A doubt
   between `reached` and `partly` is `partly`.
5. **A land that no source names stays empty.** The page says that the map marks only what a source says. An empty land is no
   statement that the power was absent.
6. **Seats** are place records with the years of the source. Two seats at one time are two statements.
7. **Beyond** the fourteen lands: words with a source (al-Andalus, Tlemcen, the Niger). No tile.
8. **Overlapping chapters.** Two powers can hold one land in one year. Each chapter tells its own power; the page draws no winner.
9. **Chapters without one leading power.** Before 788 (the Phoenician and Punic shores, After Rome, the conquest and the great
   revolt): the Turn shows places without a power, by `sites` and without `who`, `rose`, `sat` or `reached`. The page then has the heading
   "Places without one leading power"; "traces" is a word of deep time (D74, item 9). Later (the Zenata
   emirates, the Wattasids and the Portuguese coast, zawiyas and corsairs): the marks are those of the power that sat in Fez or
   Marrakesh, or else of the state that the chapter is named after; `who` names it, and the others are named under `beyond` or in
   the account.
10. **The protectorates.** The French zone, the Spanish zones and Tangier are told by the treaties on the documents shelf, each with
    its article. They are no states of the list unless work order 03 made them so.
11. **Western Sahara.** For the chapters since 1956 no tile is marked `reached` or `partly` for any land of Western Sahara. The page
    has the standing note and the link to the story of the three positions. `land/sahara-oued-noun-to-oued-eddahab` therefore stays
    empty in these chapters, its ground north of 27°40′ too. For earlier chapters it is marked only with a cited page. No sentence
    of this order says whose land it is.
12. **Dates.** A date has its source and its calendar. A year of the Hijra covers parts of two years of our era: it is written as
    the source has it, with both years ("AH 1200, 1785 or 1786"), unless the source gives the month. A converted date says that it
    was converted. In a record the date is stored converted, `cal` is `gregorian` or `julian`, and the source's words stand in the `note`
    ("AH 1200"); the check `schema` refuses a Hijri calendar (order 00, rule 15).
13. **A date in machine-read text needs a second witness**: the page image, or another source. Otherwise the precision goes down to
    the century.
14. **Precision decides the page.** Day, month and year stand on the year page. "About", a decade and a century do not. An object
    with a span of making stands on no year page. The code does this; the order proves it on the full museum.
15. **A Julian day** is listed under the day and month that the source gives, with the words "Julian calendar". It is not converted.
16. **There is no year 0** and no century 0. Count years across the era with the function `yearsBetween`, never by hand.
17. **Two things on one day are not connected** by it. No text of a page of time suggests it.
18. **A day without a record keeps its page.** All 366 pages stay, with the sentence "The museum has no record that a source dates
    to this day yet." and the links to the nearest days that have a record. The empty ones stay out of the sitemap.
19. **The rulers.** Where no record gives the ruler of some years, the page says that a record is missing. Nobody fills the gap
    here: that was work order 03.
20. No birthday of a living private person stands on a day page (frame 7).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-15 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-15-time ../int-wo-15 origin/main && cp -Rc node_modules ../int-wo-15/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Read the pages of time as they are after work orders 03 and 06. With BUILD `npm run build`; print the records on the day pages,
   the year pages and the century pages, and the days without a record.
5. Repair the dates that rules 12 to 16 forbid, in the list or the tool that made them, each with a test.
6. The Turns, one chapter at a time, in the order of section 3, one commit each. Search the index for the state and its towns; open
   the page images; write the statements; INGEST `node tools/ingest/base.ts`; look at the page of the chapter.
7. A second reader for each chapter: a fresh helper gets the statements and the page images, not your notes.
8. Run every tool after `base` in the order of `schema/imports.json`. Land it, in one pull request for the dates and one for the
   Turns:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `schema`, `values`, `cites`, `sources`, `territory`, `built`, `addresses`; the faults that `turnFaults` prints are 0.
- `check:launch` has no point any more that begins with `schema/turns.json`.
- New tests: an empty day is built and is not in the sitemap; a chapter since 1956 with a mark on the Sahara fails; a year of the
  Hijra without a month gives two years; a decade is on no year page; a Julian day keeps its day; 1 BCE and 1 CE are one year apart;
  a statement of a Turn without a page fails; a living private person is on no day page.

## 8. Read what you made

- Every statement of the 19 Turns against the page image of its source: all of them, by the second reader.
- 50 year pages, 20 century pages and 30 day pages, spread from the first to the last, each entry against the date of its source
  record; and the days of the great dates that the museum tells in its accounts.
- Look for: a cluster of records on 1 January, which is a year written as a day; a ruler who died before the first year of the rule;
  a century that is one too low before our era; a filled land without a town of its own in the source.
- The Turns as a strip at 390 and at 1440 pixels, in both themes, with scripts off, and read aloud by the screen reader's text.

## 9. Done when

19 of 19 chapters have their Turn (3 of them by `sites`), or the chapter waits for an answer in `QUESTIONS.md`; 0 statements without
a page; 0 statements that the second reader could not find; the counts of step 4 before and after; the dates changed, all listed,
with the old and the new value; `check:launch` without a point on the Turns. Both CI jobs pass.

## 10. Stop and ask

- No book of the library says where a power rose or how far it reached: the chapter waits, and the message to `ground-work` names
  the need.
- Two good sources differ on a seat or on the reach. Write both, and ask which one the map draws.
- A statement touches the register of contested matters (the founding of Fez, Western Sahara, the zones of the protectorate).
- A repair of a date would change the chapter of more than 100 records.
