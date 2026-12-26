# Work order 00 · Import the new lines

State: written on 26 December 2026; the builder's decisions of that day are in the rules. It was read against the built tools on
the same day, after pull request 18 (decision D75). A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every live line of the harvest manifests that a tool of the museum uses is in the records, and no record rests on a
withdrawn line. `npm run import:plan` prints nothing new, nothing changed and nothing withdrawn for every tool.
The order runs three times: first in phase B and alone; again after each answered request; and once more when
`HARVEST-STATUS.md` gives Morocco the state FINAL.

## 2. Before you start

- Merged, both on 26 December 2026: Set 4 (pull request 10), and the import by manifest (pull request 18, decision D75):
  `tools/ingest/import-plan.ts`, `tools/ingest/import-new.ts`, `schema/imports.json`, `data/_imports/` and the check `imports`.
- Read: `docs/HANDOFF-PHASE-B.md`, sections 3, 4 and 4a; `docs/engineering/19-source-shapes.md`, the last section
  ("Who harvests, and how the museum imports"), points 3 and 5; `docs/engineering/05-ingest.md`, section 6;
  `/Volumes/LaCie/country-museums/harvest-requests/morocco-answers.md`.
- Lessons: `a-shared-disk-stalls-without-warning.md`, `start-from-the-list-that-adds-up.md`,
  `a-robots-file-can-name-the-agent.md`.

## 3. Inputs

All under `/Volumes/LaCie/morocco-museum-raw/manifests/`, read only. Lines as a script counted them on 26 December 2026
at 14:34 UTC. The Commons job still wrote to the big file, so the numbers of your day are other numbers.

| File | Lines | What it holds |
|---|---|---|
| `harvest_manifest.jsonl` | 38,254 | the big manifest; it is growing |
| `harvest_manifest-official.jsonl` | 120 | the 14 official documents with their page texts |
| `harvest_manifest-requests.jsonl` | 4 | two PLOS ONE articles (`cc-by`), two licence pages (`read-only`) |
| `harvest_manifest-requests-git.jsonl` | 68 | Natural Earth (50, `public-domain`) and al-Thurayya (18, `cc-by`), from their Git repositories |
| `harvest_manifest-requests-wikisource.jsonl` | 3 | three resolutions of the United Nations (`official-cite`) |
| `harvest_manifest-rivers.jsonl` | 1 | `places/osm/morocco-rivers.geojson` (`odbl`) |
| `withdrawn.jsonl` | 2,091 | paths that no tool may take: 2,050 of numismatics.org, 41 of ids.si.edu |
| `harvest_manifest.classified.jsonl` | 24,861 | never read: an older copy of the big file with classes |

By the rule of the design the six manifests gave 37,059 paths: 33,847 live, 2,091 withdrawn by the list, 229 without
a hash or a size, 892 of a closed host. The robots state is in `schema/closed-sites.json`. The licence stands on each
line as a sentence, from which `tools/ingest/lib/licence.ts` makes the class; 1,719 live lines have no class of their own
(rule 12). More manifests came after that count, among them `harvest_manifest-requests-lists.jsonl` (2 lines: two pages of the mission
MINURSO), `harvest_manifest-requests-monuments.jsonl` (1 line: the French names of protected monuments), and
`harvest_manifest-requests-books.jsonl` (2 lines: one book); the pattern of rule 4 finds them all. `data/_imports/_state.json` names the
files that the last plan saw. The table by source is
`harvest-inventory.md`. The files for "Morocco today" came last: `harvest_manifest-requests-morocco-today.jsonl`, 107 lines (rule 14).

## 4. Output

- `data/_imports/<tool>.jsonl`, one file for each tool of the list `tools` in `schema/imports.json`: one line for each manifest line
  that the tool took, sorted by `p`. Fields: `p` the `local_path`; `h` the first 16 signs of `sha256`; `l` the licence sentence and
  the `rights`, without an e-mail address; `c` the `license_class`; `s` the `status`; `t` the `timestamp_utc`. The tool writes the
  list when it ends. No hand edits it.
- `data/_imports/_state.json`, written by each run of the plan: the hash of each manifest that it saw, and for each tool the hash of
  its list and the numbers of new, changed and gone lines. The launch check reads it.
- The shards of `data/` that the tools write again.
- Rows of the list `gone` in `schema/former.json`: the addresses of records whose only origin was withdrawn. The list exists; its
  form is `"<class>/<slug>": "<the reason>"`.
- A real line, from `data/_imports/build_rivers.jsonl`:

```json
{"p":"places/natural-earth-git/10m_physical/ne_10m_rivers_lake_centerlines.shp","h":"f9a1cf6d9f58c0a6","l":"Public domain (Natural Earth)","c":"public-domain","s":"","t":"2026-12-26T14:26:33Z"}
```

- The built page to look at: the page of any record that changed, and one address of the list `gone` if there is a new one.

## 5. Rules

1. The museum downloads nothing and reads no book by OCR (`19-source-shapes.md`, last section, point 1; the founder's
   rule in `HARVEST-STATUS.md`).
2. No tool reads a manifest except through the one reader, `tools/ingest/lib/manifest.ts` and `manifest.py` (D75, items 1 and 3).
3. A line is live when it has a `sha256` and a size above 0, is not withdrawn, and its host is not closed. Withdrawn
   means `"withdrawn": true`, or the class or the status `withdrawn`, or a `local_path` that stands in `withdrawn.jsonl`.
   A file that was made, cut or copied from another is live only when that one is live too (D75, item 2).
4. All files `harvest_manifest*.jsonl` are read in the order of their names, without `harvest_manifest.classified.jsonl`.
   For one path the line with the latest `timestamp_utc` stands, in whatever file it is. With the same time, or where a line has
   no time, the line that withdraws the file stands, else the one that is read last (D75, item 1).
5. A file on the drive without a live line is not taken. It may still be arriving (D75, item 3). An input that has no line by its
   nature stands in the list `noManifest` of `schema/imports.json`.
6. **How to read the plan.** `npm run import:plan` changes no record and runs no tool. For each tool: *new*, a live line that is in no
   list; *changed*, the same path with other bytes, another licence, another class or another status (another time alone is no
   change); *withdrawn or gone*, a path of the list with no live line today; *unchanged*. Under the table: the "no tool" lines, the
   number of files that wait for a work order, the number that need no tool, and the steps to run. `--json` gives the same with
   every path.
   - Exit code 1: at least one imported file is withdrawn or gone, and its records are still in `data/`.
   - Exit code 0: everything else. New and changed lines do not change the code, so read the table too.
   - "There is no manifest in …": `MUSEUM_RAW` is not set or the drive is away. Nothing was compared, and the code is 0.
7. A *new*, *changed* or *gone* number above nought means: that step runs, and then every later step of the fixed order
   (D75, item 5). `npm run import:new` does this by itself.
   - The order is the list `order` of `schema/imports.json`, and no document repeats it as a rule. On 26 December 2026
     it is: base, places, atlas, wikidata, islam-museum, wikidata, islam-museum, ancient, lists, objects, commons, wikidata, roads,
     library, documents, measures. A step that stands twice runs twice. The second pass of wikidata and islam-museum makes the joins
     between the two; the third wikidata follows the objects and the pictures.
   - A step whose tool a work order brings (`waits`: on 26 December ancient, lists and roads) prints "no tool yet" and is passed over.
   - `-- --dry-run` prints the commands and runs none. `-- --from <step>` runs from that step on, also when nothing is new.
   - The run stops with the code 1 at the first tool that fails. Start it again after the repair: the lists of the tools that
     ended are written. With nothing open it prints "nothing to run".
   - A run that reaches its end prints the plan once more, and its code is the code of that plan.
8. **A withdrawn line.** The tools build from live lines only, so a record whose only origin was withdrawn is no longer
   written. Its address goes to the list `gone` of `schema/former.json`, with the date and the reason "withdrawn by the provider" in
   one line, and is answered with 410 and a plain page. It never gets a redirect. A record with another origin keeps its page
   and loses only
   the facts, names and pictures of that line (same section, point 3).
9. A tool without its input stops with an error. It never writes an empty shard over a full one (`README.md`, "Rules
   from the sister museum"). If a run would do so, that is a fault of the tool: stop.
10. Answers of the ground work have fixed uses: the documents in work order 09; the river lines as a layer of their
    own; Natural Earth and al-Thurayya only from the `-git` folders; `thumb.wikimedia.org` is open (`19-source-shapes.md`,
    last section, point 5). That document was written before the last three
    manifests: the two pages of the mission are for work order 09, the names of monuments for 05, the book for 03 and 08.
11. Nothing is written on the LaCie drive, and nothing of the ground work is stopped, started or edited (handoff,
    section 4).
12. **The licence class** comes from the licence sentence of the line (`normaliseLicence` in `tools/ingest/lib/licence.ts`). The file
    `harvest_manifest.classified.jsonl` is not read.
    - What restricts is read first. Then the sentence is open only when the whole of it is open: by the grammar (the name or the
      address of one open licence, its version, its port), or as the exact text of a signed row of `schema/licence-statements.json`.
    - The sentence decides over the `license_class` of the line. A sentence that is not open closes the line, whatever class it carries.
      Only a line without a sentence keeps its class.
    - Only one of the two forbids copying: that one stands. Both forbid it: the class of the line. Both allow it: the stricter.
    - The statement of a library that its books are in the public domain is `stated-pd`; a latest possible year of print of 1930 or
      earlier makes the book `pd` (D54). "No known copyright restrictions" is never copied.
    - "Licence Ouverte", the open licence of the French state, is `open-attribution`; the record keeps the licence's own name.
    - A picture of Commons is stricter: its statements must all agree, or it is refused (work order 11, rule 6).
    - An official document of the United Nations that the line marks "read and cited" is `official-cite`.
    Every difference between the sentence and the line is printed in the tool's report.
    - **Who signs a row** of `schema/licence-statements.json`. You may sign one (`by`: the name of your model, `on`: the day) only
      when the statement is the name or the address of an open licence, followed by nothing but a credit or an identifier of the
      holder, like the rows signed on 26 December 2026. You never sign a statement with a condition or a limit ("unless", "except",
      "only", "sauf", a country, a part such as "metadata" or "description"), with a second licence, or with a holder's own
      terms. It stays closed and goes to `docs/work-orders/QUESTIONS.md` (handoff, section 7, point 5). The rows that were left unsigned
      on 26 December stay so, each for the reason in its field `why`.
13. **A new file that no row of `schema/imports.json` names.** The plan prints a line "no tool: <path>" for it. It is not imported, and the
    work goes on. The lines go into the pull request and into `docs/work-orders/QUESTIONS.md`: a new source is the builder's
    decision.
14. **The files for "Morocco today".** The ground work delivered 107 files on 26 December 2026, in
    `documents/official/morocco-since-1999/`, with the manifest `harvest_manifest-requests-morocco-today.jsonl` and a list, `REPORT.md`,
    in the folder. They are inputs of the first import. The path belongs to the tool `documents`, so the plan shows them as new, and a file
    comes in only by its row in `schema/documents.json`. The rules for their use are in work order 16, rule 15.
    - 94 lines are `read-only`. 13 lines have the class `official`, with a sentence on Law 2-00, article 8. The reader finds no open licence
      in that sentence and gives `unknown`. It is no statement that you may sign. On the shelf an official text is `official-cite`
      (work order 08, rule 14): cited by page, not copied.
    - Most issues of the Bulletin officiel are scans without a text layer. The ground work read 17 of them on 26 December 2026 (852 pages: the Constitution of 2011, the Family Code in Arabic and French, Bulletin officiel 6340, 6440 and 6354, the three organic laws in French and five documents of the United Nations): `/Volumes/LaCie/morocco-museum-raw/ocr/<folder>__<file>/pages.json` and `book.txt`. It is machine reading: compare a quotation with the picture of the page before you use it. The page number there is the page of the PDF, not the printed one: say which you cite. Bulletin officiel 6380 (the organic laws in Arabic) keeps its own text layer and was not read again: look at its Arabic before you cite it. The report of the CNDH on Amazigh for 2021 was not read (Tifinagh). A scan not yet read cannot be cited; you read nothing by OCR.
15. **General rules for every order that writes records or texts** (on `main` since 26 December 2026). Each stands again in the order that it
    touches.
    - *The source of each statement.* A record with two or more sources says for each name, fact, tie (`rel`), stop, stretch, `start` and `end`
      which one it comes from: `s`, the number of the row in `src`. The check `sources` refuses it otherwise. A date from the record of
      islam.museum that names no source there points to the row `source/islam-museum`.
    - *The calendar.* `cal` is `gregorian` or `julian`, and no other; without it the date is Gregorian. A date that a source gives in the Hijri
      calendar is stored converted, and the source's words stay in its `note` ("AH 750"). The check `schema` refuses any other calendar. To store a
      Hijri date as such is a change of the design: it comes back to the architect (handoff, section 7).
    - *A political party* comes in by the latest year that its founding date can mean, and only when that year is before 1956 (`keepGroup` in
      `tools/ingest/lib/wd-slice.ts`). No party is left out by name.
    - *A picture that waits for a reader of Arabic* (`waits` in `schema/media-review/<source>.json`) stays `hide`. The tools refuse any other
      word until its row says who read the writing, when, and what it is (`read`: `by`, `at`, `says`).
    - *A vote* is a row of `derived/elections.json`, written by hand from a page that you read, with `source` (the id of a source record), `loc`
      and `says` (the source's own words). The check `sources` refuses a row without them.
    - *A new language.* A language code without the string `rec.lang.<code>` in `site/strings/en.json` stops the build. Add the string in the
      commit of the first record that has the language.
    - *The safety check* reads every tracked text file and every file name, and prints the number of an entry and never a name. A hit is
      repaired by taking the text out. An exception is the founder's decision alone (D79). Nobody writes a name of the list, or the words of
      the look-alike title, in a file, a message or a commit.
    - *The shared drive.* A long job that reads the LaCie drive is started at background priority (`taskpolicy -b <command>`), so that it gives
      way to the other sessions.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-00 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-00-import ../int-wo-00 origin/main && cp -Rc node_modules ../int-wo-00/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. INGEST `npm run import:plan`. Save the output in your scratch folder. Then the same with `--json`
   (`npm run import:plan -- --json`).
5. Write the "no tool" lines into `QUESTIONS.md` (rule 13). Write down, for each tool, the four numbers and the reason for
   each number that is not nought.
6. INGEST `npm run import:new -- --dry-run`, and read the commands. Then INGEST `npm run import:new`. It is one long run on a slow
   disk: start it in the background, one at a time.
7. INGEST `npm run import:plan` again, and commit `data/_imports/` with the records. New, changed and withdrawn must be nought for
   every tool. The big manifest may have
   grown while you worked: lines whose `timestamp_utc` is later than the start of step 6 are named in the pull
   request and wait for the next run.
8. For each withdrawn or gone path: find the records that named it in the old list, and check rule 8 on each.
9. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

At FINAL the steps are the same. The launch check then has its point: the state is FINAL and the plan reports nothing new.

## 7. Checks

- `imports` (D75), `addresses`, `closed`, `sources`, `licences`, `gaps`, `ids`, `schema`, `positions`,
  `places-complete`, `reviewed`; then all of `npm run check` and `npm test`.
- New test: none of its own; the tests come with D75. If a run shows a case that they do not hold, add it there.
- Numbers to reach: nought new, changed and withdrawn in the last plan (except step 7's late lines). The number of
  withdrawn paths that a list of `data/_imports/` still holds is nought; on 26 December the drive's list had 2,091.
  No class may have fewer records than on `main` without a withdrawn line for each one that is missing.

## 8. Read what you made

- Every record that is gone, and every record that lost a fact, a name or a picture.
- The full list of changed records. Of the new ones: the first 40, the last 40, 40 from the middle, and every record of
  importance 1 (`19-source-shapes.md`, section 1, rule 7).
- Look for: a record that names numismatics.org or ids.si.edu; a source without a licence class; a shard that shrank.

## 9. Done when

The pull request shows the first plan and the last plan as printed; the tools that ran; the numbers of records by class
before and after; the list of gone addresses with the reason of each; the "no tool" lines; the differences of licence class;
the list of changed records; the state line of
`HARVEST-STATUS.md`; checks and tests as printed. If the run adds more than 500 records, a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- `import:plan` or `import:new` does another thing than section 5 says.
- A tool would write an empty shard, or a class loses records without a withdrawn line.
- The sentence and the class of a line contradict each other in a way that rule 12 does not hold.
- A record of importance 1, or one that a written account cites, rests only on a withdrawn line.
- A manifest file has a name that the pattern does not find, or a shape without `local_path`.
