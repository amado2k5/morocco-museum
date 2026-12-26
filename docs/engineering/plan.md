# The plan of morocco.islam.museum, and its state

**Read this file first after every compaction, and whenever another model continues the work.** It says what is
being built, in which order, what "done" means, and where the work stands. It is updated at the end of every set.
Times are UTC. The founder's commission is `docs/kickoff/fable-kickoff-prompt.md`; his decisions are
`docs/kickoff/founder-decisions.md`.

## 1. Where everything is

| Thing | Place |
|---|---|
| The working clone (all repository work) | `/Volumes/morocco-build/morocco-museum` (APFS image `/Volumes/LaCie/morocco-build.sparsebundle`; attach it with `hdiutil attach` if `/Volumes/morocco-build` is missing) |
| The harvested material (read-only for the build; harvest scripts write here) | `/Volumes/LaCie/morocco-museum-raw` (exFAT). Set `MUSEUM_RAW` to it in the same command that starts a tool |
| The working data that tools make from the material | `/Volumes/morocco-build/work` (`MOROCCO_WORK`) |
| Egypt's repository, read-only reference | `/Volumes/morocco-build/ref/egypt-museum` (fresh clone at `a4127757`). Never edit it |
| Helpers' notes and digests | `/Volumes/morocco-build/notes/` |
| The live board | `/Volumes/LaCie/morocco-museum-raw/making-of/live/status.js`, written only by `node tools/making-of/board.mjs '<json patch>'` |
| The build journal | `docs/making-of/build-journal.md` |
| Decisions | `docs/engineering/decisions.md` |
| Lessons (working memory) | `docs/engineering/lessons/` and Egypt's 70 lessons in `docs/kickoff/egypt-lessons/engineering-lessons/` |

Rules of the ground that bind every step:

- Never commit a harvested original, an OCR text, a scan or a dump. Never commit a `._*` file.
- At most four heavy processes of our own at once. Other jobs share the Mac (the Commons downloader, two OCR
  workers, and the Turkey groundwork of another session). Watch `memory_pressure` and `sysctl vm.swapusage`.
- Deploy, media and Neo4j sync workflows are started only by the founder. `validate`, `cloudflare-check` and
  `neo4j-check` may be started by the builder.
- Nothing is written outside `morocco/` in the buckets, and nothing is changed in the Egypt museum.

## 2. What "done" means: the acceptance targets

Each target is a check that runs on every set (`npm run check`). A target without a check is not a target. The
numbers were chosen by the builder on 26 December 2026; a change of a number is a decision with a reason.

| # | Target | Check |
|---|---|---|
| T1 | Every item of `index/must-not-miss/` has a record, or a written reason in `schema/gaps.json` | `gaps` |
| T2 | All 12 regions, all 75 provinces and prefectures and every commune of the administrative list have a page with: an English and an Arabic name (Tifinagh where a source gives one), a position on the map, and a line for every chapter of history | `places-complete` |
| T3 | Prose and picture coverage is measured for every class and every chapter, written to `derived/coverage.json`, and printed on the method page from that file | `coverage` |
| T4 | Floors of written accounts: every chapter has its long account (1,000 words or more, 25 citations or more); every land, region, province, prefecture, door and listed state has an account; every ruler of a Moroccan state has an account; cornerstone records (importance 1) 100%, major records (importance 2) 80% or more | `coverage` |
| T5 | Balance: no chapter from "the Arab conquest" on has fewer than 40 records with a written account; chapters of antiquity have 25 or more; the two chapters of prehistory have 12 or more | `coverage` |
| T6 | A page exists only when it has something to read or see. A person, object, monument, event, work or group gets a page only with an account, an open picture, or two or more connections to other records, and with a stated tie to Morocco. A record below the floor stays in the lists, the search and the open data | `floor` |
| T7 | No raw Wikidata description is the opening line of a page: a description is written or edited by the museum, or the line is left out | `ledes` |
| T8 | Addresses: no slug repeats a word, carries a Wikidata number or a source's internal number, or is cut off; no label is a placeholder ("Dynasty 00", "unnamed") | `ids` |
| T9 | Positions: no cluster of unrelated records on one identical point; every position lies inside the frame of the map; latitude and longitude are never swapped (two known places are tested in each direction) | `positions` |
| T10 | Every record has a source; every fact points to one; every citation marker in the prose is verified against the page it names | `sources`, `cites` |
| T11 | Every picture has an allowed licence, a credit and the address of its source; no picture of a prophet or a Companion; human remains only behind their notice | `licences`, `images` |
| T12 | The hard block: the content-safety patterns find nothing in records, prose or built pages | `safety` |
| T13 | Three scripts as text: every Arabic, Tifinagh and Hebrew string has `lang` and `dir`, Arabic parentheses are isolated, and every character used is in the subset typeface of its script | `scripts` |
| T14 | WCAG 2.2 AA: axe finds nothing on one page of every family in both themes; every colour pair of the tokens passes; every page is readable with scripts off | `contrast`, `browser` |
| T15 | Screens: no overflow and no clipped control at 14 sizes from 320 × 568 to 3840 × 2160, low wide phones included; layout shift on a slow network is 0.1 or less | `browser` |
| T16 | Weight: HTML 200 KB or less a page; first-load script 35 KB or less; stylesheet 60 KB or less; a typical record page 300 KB or less in all on a first visit | `weight` |
| T17 | A build is a function of the commit: two builds are byte-identical; nothing volatile stands in the shared parts of a page | `deterministic`, `shell` |
| T18 | No word of the Egypt museum is left in the code, the strings or the built site (outside `docs/kickoff/` and the documents that cite Egypt as a lesson) | `residue` |
| T19 | Every figure the site states about itself is read from the data of the build | `claims` |
| T20 | The deploy path is proved: plan-only publish, the Worker in the local Workers runtime, the smoke test against the local server, and a second small publish in which only changed files are written | tests in `tests/deploy/` |

## 3. The order of work: sets

A set ends with: commit, push, pull request, CI, fix, merge, a journal entry, the board, and this file.

| Set | What | State |
|---|---|---|
| 1 | Design and architecture documents, the plan, the board tool | in work (26 Dec, 02:10) |
| 2 | The engine: Egypt's generator core, checks, deploy tools, Workers, tests and workflows copied and adapted, with the country as a parameter; `validate` green on an empty museum | |
| 3 | The thin slice: one land, one dynasty, a few objects through every layer (ingest, page, search, map, graph projection, plan-only publisher, Worker in the local runtime) | |
| 4 | Places: the administrative tree joined to the gazetteer; lands; names in three scripts; the locator map | |
| 5 | The backbone: islam.museum's records (read-only), Wikidata people, states, rulers, monuments, events, works, groups; the tie-to-Morocco rule; the name guard | |
| 6 | The library: source records, the citation tools, "In the library", the OCR batches in the index | |
| 7 | Objects, coins and pictures: every open collection on the drive, checked file by file; media derivatives, cards and packs | |
| 8 | Maps: the terrain basemap in two themes as PMTiles, the atlas, the roads and crossings | |
| 9 | Time: the chapters, the Turns, rulers in order, centuries, years, days | |
| 10 | Writing, round 1: chapters, lands, doors, dynasties, rulers (writers with page citations, checked) | |
| 11 | Writing, round 2: regions, provinces, cornerstone people, monuments, events, topics, stories, perspectives | |
| 12 | Search, connections, the graph service and its sync tool | |
| 13 | Legal pages, open data, method page with the measured coverage | |
| 14 | Reviews with fresh eyes; the museum read against itself; picture review before the first media upload | |
| 15 | Deploy workflows tested, runbook written, the founder asked | |
| 16 | After the first deploy: the smoke test, a small second deploy, the door on islam.museum | |

Sets 6 to 12 overlap: helpers work in their own git worktrees and each opens its own pull request.

## 4. State

- **26 Dec 02:00** The session started. All nine secrets are set (`gh secret list`); `neo4j-check` and
  `cloudflare-check` passed on 25 December (runs 51857726074 and 51860617792).
- **26 Dec 02:05** The build image was made and both repositories were cloned into it.
- **26 Dec 02:10** Set 1 in work on the branch `set-01-design-docs`.

## 5. Open questions for the founder (asked once, when the answer is needed)

| Question | Needed for | State |
|---|---|---|
| The name of the listed group that is missing from islam.museum's block list (Egypt open point 7) | the `safety` check, before the first deploy | to ask |
| Whether the full islam.museum checks are wanted for the door pull request | Set 16 | to ask with the pull request |
| Start of the media, Neo4j sync and deploy workflows; making the media release public | Set 15 | to ask when the runbook is ready |
