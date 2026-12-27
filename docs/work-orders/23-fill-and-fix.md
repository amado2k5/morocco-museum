# Work order 23 · Fill and fix: the gaps, the time before 1800, the last title pages

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

No chapter and no land of the museum is thin without a stated reason. The museum holds the older Morocco, and not only the modern
one that Wikidata knows best. Every book of the library has had its title page looked at. Every well-known subject is a record or
a row with a reason.

## 2. Before you start

- Merged: work order 17. Order 00 has run again since the last answered request.
- Read: `docs/engineering/plan.md`, section 2 (targets T1 to T5) and section 4b; `docs/engineering/18-page-types.md`, section 2;
  `docs/editorial/writing.md` and `frames.md`, whole; work order 08, rule 5; the orders 03 to 07 for the rules of each class; the
  field `about` of `schema/gaps.json` and of `schema/library-books.json`.
- Lessons: `the-wikidata-backbone-is-modern-and-rural.md`, `start-from-the-list-that-adds-up.md`,
  `a-date-in-ocr-text-needs-a-second-witness.md`. In the sister museum's reference clone, read only: `count-what-is-not-there` and
  `look-inside-a-scan-before-you-name-its-author`.

## 3. Inputs

Counts of 26 December 2026, on `main` at `986e84a`, before the orders 01 to 17.

| Input | Count | Licence |
|---|---|---|
| Records without sources and chapters, with a year of beginning | 53 of 1,810 | by record |
| Of these, beginning before 1800 | 46: 30 people, 13 monuments, 2 events, 1 state | |
| `data/source/library-00.jsonl` | 829 books and journals | by record |
| Library records without a row in `seen` | 829; the list `seen` is there and empty | |
| `schema/gaps.json` | `subjects` 0, `left` 1 | the museum's |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/` | people 1,500; places 1,000; buildings 800; events 523; works 361; states 123; rulers of 48 states; the checked list 335 | names from Wikidata, CC0; the checked list is a lead, no source |
| `/Volumes/LaCie/morocco-museum-raw/index/books-2026-12-26.sqlite`, read only; the name of the day is `bookIndex` in `schema/imports.json` | 624 volumes, 230,841 pages | by volume |

The first names of the big lists are not Moroccan (the list of people begins with Aristotle, the list of places with Paris). A
name of a list enters only by its tie.

**From work order 04.** 34 of the 126 people of the checked list have no record after it. Each is looked up again with a page of a book; nobody is added from memory. The chronicles of the
library were not searched for more names. Cleopatra Selene II, Baga, Hanno, Aedemon, Julianus of the Zegrenses, Uqba ibn Nafi, Tariq ibn Ziyad, Musa ibn Nusayr, Khalid ibn Hamid
al-Zanati, Dihya, Kusaila, Salih ibn Tarif, Ishaq of the Awraba, Umar II, Abu Qurra al-Ifrani, Ismail ibn Ubayd Allah, Yazid ibn Abi Muslim, Kenza al-Awrabiya, Maryam al-Fihriya, Ziri ibn
Atiyya, Judah ibn Quraysh, al-Mu'tamid ibn Abbad, Maimonides, Abu Madyan, al-Idrisi, Ibn Khaldun, Ibn Juzayy, Ahmad Baba al-Timbukti, Lalla Masuda, Sidi Rahhal, Khunata bint
Bakkar, al-Hasan al-Yusi, Muhammad ibn Idris al-Amrawi, Hubert Lyautey (the source gives no office of a Resident-General).

## 4. Output

- `derived/coverage.json`, written by the build; `schema/gaps.json`, edited as text; `schema/library-books.json`, the
  list `seen`.
- New records only through the ingest tool of their class and its hand lists in `schema/`; new accounts in
  `content/en/<class>/<slug>.md` with `<slug>.cites.json`.
- A real row of `left`, as `main` holds it (shortened here at the dots):

```json
["Q25383554", "Population census of Morocco", "The museum has no record of the earlier censuses, and a unit of the census shows its count of 2024 only: …"]
```

- The form of a row of `seen` (work order 08): `["<record>", "<volume>", "<day>", "<what the page says: author, title, year,
  publisher>"]`.
- Built pages to look at: `/time/`, each `/period/<slug>/`, each `/land/<slug>/`, `/about/method/`.

## 5. Rules

1. **Count first, then fill.** The table of step 4 decides the work, not what is easy to find. The number for a public sentence
   comes from the whole, never from a list with a limit; a work list carries its limit in its head.
2. **The floors.** Chapters from "The Arab conquest and the great revolt" on: 40 records with an account. The four chapters of
   antiquity: 25. The two of deep time: 12. Every land: records in two chapters or more. Accounts: importance 1 all, importance 2
   80% (T4, T5).
3. **The order of the work:** (a) a floor of T4 that is not reached; (b) the chapter that is furthest below its floor, in percent;
   (c) the land with the fewest chapters; (d) the subjects of the must-not-miss lists without a record; (e) title pages, when a
   helper is free.
4. **A chapter that cannot reach its floor** gets a row in `schema/gaps.json`, and only with that row does the check `coverage`
   accept it (`_phase-a-builds-3.md`, row 6). You never lower a floor and never fill one: no thin records, no second text on one
   subject, no record moved to a chapter where its dates do not put it. The row has five fields:
   - `chapter`: the id of the period;
   - `floor`: the number of rule 2;
   - `has`: the number of records with an account, written by the tool and never by hand;
   - `reason`: one sentence;
   - `searched`: the sources and the words that were searched, at least three entries.
   The page of the chapter then says in one fixed line that the open sources carry fewer records for this time. No worker writes that
   line. Do not write a row until the check reads the form.
5. **Before 1800** there is no number of its own: the floors of rule 2 are the floor, because 17 of the 21 chapters begin before
   1800. The count by class and century of beginning is printed in the pull request and stands on the data page. Older people,
   places, works and events come from the books of the index, not from another run over Wikidata. A person whom only a book knows
   becomes a record with that page as its source, when the page gives a tie to Morocco, a time and something to say; else the name
   stays a name in the account.
6. A record gets a page only by the floor of `18-page-types.md`, section 2: a label in English and one line of its own; a stated
   tie; and an account, a picture, or three sourced facts or links of different kinds. A place with a position passes the third
   part.
7. **No identifier, date, page or name from memory.** A new Wikidata id is confirmed by its label on the drive (`node
   tools/dev/left-out.ts --find "<name>"`). A year from OCR needs a second witness.
8. A subject that no source on the drive supports is a row of `left` with its reason, and, when it matters, one message to
   `ground-work` (`/Volumes/LaCie/country-museums/messages/mail.py`): what, why, address. The museum downloads nothing and reads
   nothing by OCR.
9. **A bulk rule** (a rule that makes more than 200 records) needs a trial list and a sample of 200 read against the source. More
   than 5 wrong: the rule is not written. The sample holds the longest tenth too, not only a random draw.
10. Every new account follows `writing.md`: page citations from `tools/cite/`, the second reader for one text in five and for all
    sensitive ones. A record of islam.museum is never edited (D73); an account for it is written only under the rules of order 02.
11. **Title pages, round 2:** every library record that has no row in `seen`. The page is looked at in the PDF, not in its OCR.
    What it contradicts goes into the hand list that work order 08 names (`years`, `volumes`, `ids`, `leave_out`), and the tool
    runs again. A book whose licence class changes for the worse is a question when an account quotes it.
12. A scan can hold several works. Look at the table of contents too, and at the first page after a preface; a part by another
    author gets its row in `schema/source-parts.json`, if that file is in the museum, else a line in `QUESTIONS.md`.
13. **Living people** have no floor. The number 800 leaves the launch check. In its place the check asserts that every person record
    without a date of death passes frame 7, and it prints how many there are (`_phase-a-builds-3.md`, row 7). This order adds no
    person to reach a number.
14. **A story on one person or one object** is not among the twenty of order 19. You may propose one, as one line in `QUESTIONS.md`.
15. **One house form for each name of a unit.** The labels of the museum are English. A unit that is named after a place carries the
    English label of the museum's record of that place, the form on the page of the place: Laayoune, Smara.
    - The form of the census list stays among the names of the record as the French name, with its source.
    - Where the museum has no record of a place of that name, the unit keeps its own label, and nothing is changed.
    - The units to bring into line are found by reading the records, not from a typed list. The review of Set 4 counted 13
      (`plan.md`, section 4b). A comparison of the labels on 26 December 2026 found 10 of them; the worker finds the rest by this rule.
    - The rule is written in the tool of the places, not by hand in `data/`. Where an address changes, `former.ts` keeps the old one.
16. **Small work left from phase A.** Each row has its source of truth; without that source the row stays open and nothing is guessed.

| Small work | Source of truth |
|---|---|
| The locator is drawn from the first copy of Natural Earth; draw it from the newer one (`tools/maps/build_locator.py`) | `places/natural-earth-git/` on the harvest drive |
| The doors without a word in Arabic, and all eight without one in Tifinagh | a page of a book or dictionary of the index, cited; for Tifinagh a source of IRCAM |
| Tifinagh names of places that failed the second witness, or that read like another word (`plan.md`, section 4b) | a source of IRCAM; until one is on the drive they wait |
| `tools/ingest/lib/townfigures.ts`, used by one test and by no tool: adapt it or take it out | the code; `tests/tell-apart.test.ts` is the test |
| Pages for the 213 cercles; optional | the census list of 2024; the relations of level 6 in the stored answer of OpenStreetMap |
| `wdMarks` in `no-depiction.ts` reads P-ids where the stored copy names statements by words; the unit words of `namesAUnit` in `placenames.ts` are those of another country | the names of the statements in the stored copy of Wikidata; the labels of Morocco's unit types |

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-23 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-23-fill ../int-wo-23
   origin/main && cp -Rc node_modules ../int-wo-23/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. BUILD `node tools/check/run.ts coverage gaps places-complete`. Print one table: chapter, records, with account, floor, missing;
   one for the lands by chapter (14 rows, 21 columns); one of records by class and century of beginning. Put the three into the
   pull request at once.
5. For each must-not-miss list: names with a Moroccan tie, those with a record, those without. Only the last group is work.
6. Fill in the order of rule 3, one chapter or land at a time: look in the index (INGEST `python3 -I tools/cite/find.py
   "<name>"`), write the row of the hand list, run the tool of the class and every later tool of the list `order` in
   `schema/imports.json`, then write the accounts. One commit for each chapter.
7. INGEST `python3 -I tools/cite/verify.py --verbose <file>` for each new account, then `python3 -I tools/cite/hard-facts.py
   --deep`.
8. Title pages: rounds of 100. After each round INGEST `node tools/ingest/library.ts`, read the changed records, commit.
9. Run step 4 again. Show both tables side by side. Then look at the table by class and century on the built data page. Phase A
   builds it from the data (`{{century-table}}`, `site/templates/about.ts`), and nobody types it.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `coverage`, `gaps`, `places-complete`, `floor`, `cites`, `accounts`, `voice`, `perspectives`, `care`, `quran`, `honorifics`,
  `lives`, `values`, `ids`, `addresses`, `safety`, `imports`.
- New test: one for each hand rule that this order adds; none that types a total.
- Numbers to reach: every floor of rule 2, or a row by rule 4; 829 library records or more with a row in `seen`, and 0 without; 0
  subjects of the lists in neither `subjects` nor `left`.

## 8. Read what you made

- A fresh helper reads every new account of importance 1, one in five of the others and all on war, faith, slavery, the
  protectorates or Western Sahara, beside the whole cited page and the page after it.
- It reads 60 new records against their source: 20 at random, 20 with the most facts, 20 from the oldest three chapters.
- It opens 40 title pages by its own draw and compares them with `seen`.
- Look for: two records for one person under two spellings; a chapter filled from one book only; a Moroccan tie that is only a
  birthplace abroad; a page of a translator given to the old author; dead whom the page names and the account does not.

## 9. Done when

The pull request shows: the three tables before and after; each floor with its number; the rows added to `left`, with their
reasons; the records and accounts added by chapter and by land; the share of records that begin before 1800 before and after;
`seen` with 829 rows or more and what the looks changed; the messages sent to `ground-work`; the faults that the helper found,
repaired; checks and tests as printed. Both CI jobs pass.

## 10. Stop and ask

- A chapter from "The Arab conquest and the great revolt" on stays below half of its floor after the index was searched for its
  rulers, seats, works and events. (Between half and the floor, the row of rule 4 is enough.)
- Two sources give two people or two places for one name, and nothing on the drive decides it.
- A subject would need a tension card that the register of `frames.md` does not hold.
- A title page shows that an account cites the wrong author or a book that may not be quoted.
- A name of the content-safety list turns up.
