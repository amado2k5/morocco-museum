# Work order 08 · The library

State: done on 27 December 2026: the title pages of round 1, the hits of "In the library" and 42 papers of the shelf (`10-library-and-citations.md`). Round 2 of the title pages is order 23. Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every page that the ground work has read since the last export can be cited and searched here. Every book that the
museum names has had its title page looked at. A record shows "In the library" the pages of the open books that name it.
The museum itself reads no book by OCR.

## 2. Before you start

- Merged: work order 00 and `phase-a-imports` (D75).
- Read: `docs/engineering/10-library-and-citations.md`, whole; decisions D54, D65, D66, D70; `05-ingest.md`, section 2, row 11;
  `19-source-shapes.md`, section 2, the row of the library, and the last section, point 1; the field `about` of
  `schema/library-books.json`; `plan.md`, section 4b, the items on the library.
- Lessons: `a-date-in-ocr-text-needs-a-second-witness.md`, `a-statement-of-a-holder-is-not-the-museums-check.md`,
  `a-title-can-match-the-safety-list.md`. In the sister museum's reference clone, read only:
  `/Volumes/morocco-build/ref/egypt-museum/`, the lesson `look-inside-a-scan-before-you-name-its-author`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/index/books-2026-12-26.sqlite`, opened read only | 590 books, 624 volumes, 230,841 pages; 209 volumes are the ground work's own reading. The old file `books.sqlite` is not read | the ground work's index; the class stands on each record |
| `/Volumes/LaCie/morocco-museum-raw/ocr/` | 214 folders with `pages.json`, 209 of them in the index; the reading goes on | the same |
| `/Volumes/LaCie/morocco-museum-raw/ocr/queue2.tsv` | 449 lines; two workers were running | read only |
| `/Volumes/LaCie/morocco-museum-raw/books-public-domain/archive-org/` | 1,381 live lines: `pd` 1,052, `read-only` 329 | allowed (inventory, block 15) |
| `/Volumes/LaCie/morocco-museum-raw/books-public-domain/aco/` | 1,697 live lines, class `pd` in the manifest; the museum's class is another (rule 4) | allowed (inventory, block 16) |
| `/Volumes/morocco-build/work/library/scans.jsonl` | 1,037 scans | made by `library_export.py` |
| `data/source/library-00.jsonl` | 829 records: `pd` 416, `stated-pd` 309, `read-only` 91, `morocco-pd` 11, `nc` 2 | by record |
| `/Volumes/morocco-build/ref/egypt-museum/tools/ingest/library-matches.py` | the tool to bring over | the sister museum's code |

**The other papers of the documents shelf** are part of this order: the constitutions and treaties (20 lines: `read-only` 17, `pd` 2,
`us-gov` 1), the 20 open articles of `articles/pmc/`, and the reports of the census. What arrived by request (three resolutions, two
articles of PLOS ONE, two pages of the mission MINURSO) is work order 09. Rules 12 to 14 hold here.

## 4. Output

- `data/source/library-NN.jsonl`, from `tools/ingest/library.ts`. Ids do not change.
- `derived/library/<class>-NN.jsonl`, from `library-matches.py`: one line for a record with a match:
  `{"id": …, "hits": [{"s": <source>, "v": <volume>, "p": <page>, "n": <pages that name it>}]}`.
- `schema/library-books.json`: rows of `volumes`, `ids`, `years`, `leave_out`, `written`, `common_words`, `not_searched`,
  each with `says`.
- `schema/library-books.json`, the list `seen`, which is there and empty on 26 December: one row for each scan whose title page was looked at, `[<record>, <volume>, <day>,
  "<what the page says: author, title, year, publisher>"]`. What the look finds wrong is a row of the other lists.
- `schema/documents.json`: a row for each paper of the documents shelf, and their records in `data/source/documents-NN.jsonl`.
- `schema/gaps.json`: one row for each of the two articles of rule 13.

| Field that this order may change | Rule |
|---|---|
| `x.vols[].f`, `n`, `r` | the folder, the pages with text and the reading, when a volume had none |
| `x.indexed`, `x.pages` | follow from them |
| `facts` (author, year, publisher), `label` | only with the evidence of the title page |
| `lic`, `x.basis` | follow from the year, by D54 and D66 |

The model, from `origin/main`:

```json
{"id":"source/a-j-dawson-things-seen-in-morocco","kind":"book","label":"A. J. Dawson, Things Seen in Morocco","names":[{"t":"Things seen in Morocco: being a bundle of jottings, notes, impressions, tales, and tributes","lang":"en","s":0}],"desc":"Book in English by A. J. Dawson, printed in 1904.","start":{"y":1904,"p":"year","s":1},"facts":[{"k":"author","v":"A. J. Dawson","s":1},{"k":"year","v":1904,"s":1},{"k":"publisher","v":"London : Methuen & Co.","s":0},{"k":"language","v":"en","s":1},{"k":"volumes","v":1,"s":0},{"k":"pages","v":454,"s":0}],"ext":{"ia":"thingsseeninmoro00dawsrich"},"lic":"pd","page":"https://archive.org/details/thingsseeninmoro00dawsrich","x":{"ia":["thingsseeninmoro00dawsrich"],"vols":[{"v":"1","ia":"thingsseeninmoro00dawsrich","f":"books-public-domain/archive-org/thingsseeninmoro00dawsrich","n":412,"r":"ia","skip":[1,12,13,452,453,454]}],"indexed":true,"pages":412,"basis":"harvest list morocco-books.json: pd"},"src":[{"id":"source/internet-archive","loc":"thingsseeninmoro00dawsrich","url":"https://archive.org/details/thingsseeninmoro00dawsrich"},{"id":"source/morocco-museum","note":"The list that the museum worked from when it gathered its library names the author, the title, the editor or translator, the volume and the year."}],"prov":{"by":"ingest/library","v":2},"imp":3}
```

Its page: `/source/a-j-dawson-things-seen-in-morocco/`.

## 5. Rules

1. **The museum runs no OCR** and starts, stops or edits no job, queue or script of the ground work, `index_ocr.py` included
   (`HARVEST-STATUS.md`; `19-source-shapes.md`, last section, points 1 and 2). `tools/library/ocr-queue.py` and
   `ocr-vision.py` of this repository are not run.
2. **The index is the dated file** that `bookIndex` of `schema/imports.json` names, today `index/books-2026-12-26.sqlite`. When a message
   of the ground work names a newer dated file, change that one line and say so in the pull request. A volume is ready when its
   pages are in this index. A folder of `ocr/` that is not in it waits for the next dated file; there is one
   index, the ground work's, and the museum keeps no copy and loads nothing into it.
3. A reading never changes under a record. When a new reading arrives the old one stays cited, unless a person moves the
   book in the hand list (`10-library-and-citations.md`, "What a page number means"). Ids, volume labels and readings of the
   829 records stay as they are.
4. The class of a book: D54 and D66. The year that decides is the latest possible year of print. `stated-pd` is read and
   cited; nothing of it is copied.
5. **Look at the title page of each scan.** The catalogue names the wrong author, year or volume more often than one
   thinks. What the page says is a second witness; a year read by OCR alone is none (the lesson on dates). Every library
   record gets its look, and its row in `seen`, before the launch (a point of the launch check), in two rounds. *Round 1 is this
   order:* first the books that an account cites, then the books without an author, without a year or without a sure year. *Round
   2 is work order 23:* all the others.
6. No text, no page picture and no scan goes into git (handoff, section 3, rule 7).
7. "In the library": one hit for each book, at most 8 hits, one edition of a work, a book cannot name what is younger than
   itself, a shared name counts only near its district (`05-ingest.md`, section 2, row 11). Only open books count.
8. No word, example or number of the sister museum stays in the tool that is brought over (check `residue`; target T18).
9. A record whose words match the content-safety list is not written. The founder allowed one exact string of the harvest lists on 26 December 2026
   (`REVIEWED` in `tools/safety/blocked.ts`, D79); every other form of that title stays caught, and nobody writes its words. A new
   exception is the founder's decision alone (`10-library-and-citations.md`, "Statuses and licence classes"). The class of a book follows the same part: the statement of
   a library is `stated-pd`, and a year of print of 1930 or earlier makes it `pd`.
10. The repairs of `plan.md`, section 4b, belong here: the publisher that holds "place : publisher"; a title in Latin letters
    that is marked Arabic; "Morocco.islam.museum" as a name; the French forms in `tools/cite/variants.json` (a form goes in
    when it stands on 5 pages or more).
11. The book lists are read from the drive's `scripts/countries/`, not from the repository's copies (`19-source-shapes.md`, last
    section, point 5; built with D75).
12. **The second root of the documents shelf** (a change of phase A; look for it in `tools/library/documents.py` before you begin). The
    original stays where the ground work put it, and its manifest line names it. The page texts that the museum makes go to
    `$MUSEUM_WORK/documents-pages/<slug>/pages/NNNN.txt`. The index step looks on the drive first, then there. Nothing is written
    on the drive. The texts come from the text layer of the file; a file without a text layer is not read here: it is a
    message to `ground-work`.
13. **Two articles are left out:** PMC11531600 and PMC8478944. The list that names them came from a closed host, so its line is not
    live. Each gets a row in `schema/gaps.json` with that reason, and no link.
14. **The class of an official text** on the shelf is `official-cite`, whatever its manifest line says, except a line of the
    class `pd` or
    `us-gov`, which keeps its class. An article keeps its own licence, read by order 00, rule 12. An official text is cited by page and never copied.
15. **A new language.** The Library hall lists the sources by language. A code without the string `rec.lang.<code>` in `site/strings/en.json`
    stops the build: add the string with the first record that has it (order 00, rule 15).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-08 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-08-library ../int-wo-08 origin/main && cp -Rc node_modules ../int-wo-08/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. INGEST `python3 -I tools/ingest/library_export.py`, in the background: the drive is slow. Then INGEST
   `node tools/ingest/library.ts`. Read `$MUSEUM_WORK/library/report.json`.
5. Compare: volumes that got text; records that changed; ids that changed (none may).
6. Test one new volume by hand: INGEST `python3 -I tools/cite/find.py "<a name of the book>" --book <slug>`, then INGEST
   `python3 -I tools/cite/page.py <slug> v.<n> p.<n>`. Open the scan's leaf from the PDF on the drive beside it.
7. Title pages, round 1, in the order of rule 5: open the first leaves from the PDF on the drive, into your scratch
   folder. Write the row of `seen`, and a row of the other lists where the record is wrong; run step 4 again after each batch.
8. Bring `library-matches.py` and its tests over, make it this museum's own, then INGEST `python3 -I
   tools/ingest/library-matches.py --explain <id>` for five records that you know, then the whole run.
9. The papers of the shelf (rules 12 to 14): make the page texts, add the rows to `schema/documents.json` as text, INGEST
   `python3 -I tools/library/documents.py`, then INGEST `node tools/ingest/documents.ts`. Read three pages of each paper
   beside the file.
10. INGEST `python3 -I tools/cite/verify.py --verbose <file>` for every account in `content/`: a changed reading must break
   no citation.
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

- `cites` (once with INGEST: `node tools/check/run.ts cites`), `licences`, `sources`, `ids`, `addresses`, `rawtext`, `safety`,
  `residue`, `hygiene`, `encoding`; `npm test` with the tests of the library.
- New tests: those of `library-matches.py`, with cases of this museum; the ids of the 829 records are the ids of `main`.
- Numbers to reach: 829 records or more, with the same ids; pages in the index never fewer than 230,841; every book of round 1
  has its row in `seen`; every volume that is in the index has its `f`, `n` and `r`.

## 8. Read what you made

- Every record that changed. Every row of the hand list. 40 lines of "In the library" from the start, 40 from the end and
  40 from the middle: open the page and see that it speaks of that person or place.
- Look for: a namesake; a book that "names" what came after it; a title page that contradicts the label.

## 9. Done when

The pull request shows volumes with text before and after; the folders that still wait for the index; the scans looked at,
with what was changed and why; how many records still have no row in `seen`; the papers of the shelf with their pages and
class; the numbers of "In the library" by class; the name of the index file that was read; the changed
records; checks and tests as printed; and, when more than 500 records change, a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A new reading would change the page number of a citation.
- A title page shows another author than the one an account names.
- A book's title or author matches the content-safety list.
- A book turns out to be younger than its class allows, and an account quotes it.
