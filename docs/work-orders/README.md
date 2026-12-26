# The work orders of phase B

One file for each task that is left after phase A (`docs/engineering/phase-a.md`). A work order is complete in
itself: a model that has read `docs/HANDOFF-PHASE-B.md` and one work order can do the task and decides nothing
about design or content. Where a work order seems to leave a choice open, that is a fault of the work order:
stop, and ask the builder of phase A (the kinds of question are in the handoff).

## The form of a work order

Every file has these parts, in this order.

1. **Goal.** What is true when the task is done, in two or three lines.
2. **Before you start.** The work orders that must be merged first; the documents to read; the lessons that
   apply.
3. **Inputs.** Each input with its exact path, its size or count as a tool printed it on the day of writing, and
   its licence and robots state. An input that is not in this list is not used.
4. **Output.** The exact shape: the record class, each field with its rule, the file names, and one real record
   from the slice as the model.
5. **Rules.** Every decision that the task needs, numbered. Each rule that came from a decision names it (D…).
6. **Steps.** The commands in order, with the environment of each.
7. **Checks.** The checks and tests that must pass, the new test that the task adds, and the numbers that the
   run must reach (a floor, never a typed total).
8. **Read what you made.** How many records to read in full, which kinds, and what to look for. A changed rule
   means: compare all ids with `main`, and read the full list of changed records.
9. **Done when.** The list that the pull request must show.
10. **Stop and ask.** The cases that come back to the builder.

## Rules of every work order

- **One branch and one pull request for each work order.** Branch from `main`; name it `wo-<number>-<word>`.
  Run type check, build, all checks, all tests and the browser check; push; open the pull request; read CI; a
  fresh helper that had no part in the work reviews a work order that adds more than 500 records or any account;
  repair; merge. Never weaken, skip or delete a check or a test.
- **Ingest order.** One list: `order` in `schema/imports.json`. No document repeats it as a rule. After any rule change run
  every tool after it in that order.
- **The museum does not harvest.** The ground-work session downloads and reads (OCR) every source
  (`/Volumes/LaCie/country-museums/HARVEST-STATUS.md`; read it before each work order, it binds phase B). A work
  order uses only what has a live line in the manifests (`19-source-shapes.md`, section 6). A source that is
  missing is one message to `ground-work` (what, why, address; the handoff, section 4a), and the work goes on with the rest.
  No job, queue or script of the ground work is stopped, started again or
  edited. To take the harvest over, the handoff's rule applies: ask the founder, and wait for the state HANDED
  OVER.
- **A question that a work order does not answer** is one line in `docs/work-orders/QUESTIONS.md` (the order, the question, what waits
  for it), and the work goes on with the rest. The first line makes the file. The builder answers it there and in the order.
- **No request to a host before its robots.txt is read** for all robots, for the harvest's name and for the
  agents of Claude; a single page that is opened only to be cited counts too. The harvest helper
  (`scripts/common.py`) refuses a closed host and a closed address. Never get around a refusal.
- **Every number in a document or a message is read from a tool in the same minute.** No identifier, page
  number, date or quotation from memory.
- **The editorial frames** (`docs/editorial/frames.md`) bind every text. A work order that writes about a
  sensitive subject ends with a second reader: a fresh helper reads the whole page and the pages of its sources,
  and reports what the page leaves out.
- **The machine.** One full build at a time; at most four heavy processes; read `memory_pressure` and
  `sysctl vm.swapusage` before a heavy step and wait when free swap is under 1 GB; the working clone on the
  internal disk; push after every finished step; `PLAYWRIGHT_SKIP_BROWSER_GC=1`; each helper gets a scratch
  folder of its own; nothing is written to the LaCie drive outside `MUSEUM_RAW` set in the same command.
  Several sessions share this Mac, and the ground work's downloads and OCR run all the time: before a heavy
  step read also the count of open files (`sysctl kern.num_files kern.maxfiles`). Commit and push small pieces
  often, because a restart clears the scratch folders and the memory disks. Look inside a disk image in one
  command, and eject or delete it in a later one, never in the same command: another session may be using it.
- **Rules from the sister museum** (Egypt's handover and lessons, read again on 26 December 2026).
  - A tool without its input stops with an error. It never writes an empty shard over a full one.
  - A side record (a picture, a source of one object) goes into the shard of its main record.
  - After an ingest, count what the tool dropped for each property, and compare the derived fields of the
    neighbours of the new records, not only the new records.
  - When the drive holds both an extract from an API and a full dump of the same holder, count both; the larger
    one is the input.
  - A column of a source that names two units is read row by row; a number never takes the unit of its column.
  - A decision that narrows a rule changes the rule and its test in the same commit.
  - The hand-formatted files of `schema/` are edited as text. No tool loads one and writes it back.
  - A running shell script is never edited; copy it, edit the copy, start the copy.
  - Many small files of the turning disk are read in the order in which they were written (the manifest's
    order), not in the order of their names.
  - After a new field reaches a template, build and look at one page that has it, at 390 and at 1440.
  - A security risk or a private matter goes into the report to the founder, never into this public repository.
  - A repair of the engine that the sister museum lacks is named in the report, so that the founder can pass it
    on. Open now: Egypt's smoke test compares only the stylesheets and scripts under `assets/` (D76).
- **Nobody deploys.** No agent starts a deploy, a media upload or a graph sync, plan-only runs included, creates
  a secret or changes the zone. The runbook tells the founder what to start.

## The list

The order is the order of the numbers. Work orders with the same letter can run at the same time, each in its
own worktree. Each order from 00 to 26 has its file.

| No. | Work order | After | Group |
|---|---|---|---|
| 00 | Import the new lines: `npm run import:plan`, then `import:new`; the first step of phase B, again after each answered request, and once more when `HARVEST-STATUS.md` says Morocco is FINAL | Set 4 | first, alone |
| 01 | Villages and douars: the census list of douars as places below their commune | 00 | A |
| 02 | The records of islam.museum that touch Morocco, read-only; the first run | Set 4 | A |
| 03 | States and dynasties, with their rulers in order | 02 | B |
| 04 | People: the lists that must not be missed, and the floor of a page | 03 | B |
| 05 | Monuments and sites; the eight doors' examples | 01 | B |
| 02 again | The second run of 02, when the states, the people and the monuments are there to be linked to | 03, 04, 05 | C |
| 06 | Events, works, groups and subjects | 03 | C |
| 07 | Ancient places and inscriptions: Pleiades and the Latin inscriptions of Tingitana | 01 | C |
| 08 | The library: the pages that the ground work has read since the last export, exported from the one index, which is the ground work's; title pages, round 1; constitutions, treaties, open articles and census reports on the documents shelf; "In the library". No OCR is run here | 00 | A |
| 09 | What arrived by request, and the research data already on the drive, item by item. Nothing is fetched: a missing source is a request | 00 | A |
| 10 | Objects: one ingest tool for each open holder | 03, 05 | D |
| 11 | Pictures from Wikimedia Commons, tied to places and monuments | 05 | D |
| 12 | Picture review before the first upload (a hidden picture is not a deleted file: what is refused never enters a pack; the order ends with the list of files, if any, that the founder must delete in Cloudflare and purge), derivatives, cards and packs | 10, 11 | E |
| 13 | The terrain tiles of the whole land, in both themes (the licence notice of the height model is in place, D68, item 9) | — | A |
| 14 | Roads and crossings | 01, 07 | D |
| 15 | Time: centuries, years and days; the Turns for every chapter | 03, 06, 08 | E |
| 16 | Accounts, round 1: chapters, lands, doors, dynasties, rulers | 03 to 06, 08 | F |
| 17 | Accounts, round 2: towns, regions, provinces, cornerstone people, rulers of importance 3, monuments, events, subjects | 16 | G |
| 18 | The cards of the register of contested matters | 16 | G |
| 19 | Stories, walks and the pages for a class | 17 | H |
| 20 | Search guides, the list of names, the sitemaps | 17 | H |
| 21 | The graph: the projection, its size, the dry run; the browser check looks at the three states of the connections (an answer, an empty answer, the service away) | 17 | H |
| 22 | The legal, method and data pages with the measured numbers | 20, 21 | I |
| 23 | Fill and fix: the gaps by chapter and by land, the count before 1800; title pages, round 2: every library record has its row in `seen` | 17 | I |
| 24 | The museum read against itself | 23 | J |
| 25 | The launch check to zero (one point: the harvest is FINAL and the last import took every live line), the runbook's numbers (the table of the exact value of every field of every workflow that the founder starts; the shared allowance of one million free writes for all museums and the writes of one full deploy; how to delete a hidden picture and purge its address), one look on a real phone or the simulator, the questions for the founder | 24, 00 run again | K |
| 26 | The door on islam.museum, after the launch and on the founder's yes of that day; no part of phase A: one pull request for a banner and links, like islam.museum's pull request 11990; all seven languages checked; `/` is Arabic and `/en/` is English, and both are tested; the founder merges. No change to `scripts/r2-cleanup.mjs`: the Egypt session's pull request adds `morocco/` to its list | the founder's deploys | L |
