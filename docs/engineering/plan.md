# The plan of morocco.islam.museum, and its state

**Read this file first after every compaction, and whenever another model continues the work.** It says what is
being built, in which order, what "done" means, and where the work stands. It is updated at the end of every set.
Times are UTC. The founder's commission is `docs/kickoff/fable-kickoff-prompt.md`; his decisions are
`docs/kickoff/founder-decisions.md`.

## 1. Where everything is

| Thing | Place |
|---|---|
| The working clone (all repository work) | `/private/tmp/claude-501/s/353991817364/scratchpad/repo-int` on the internal disk, with one worktree for each branch beside it (`docs/HANDOFF-PHASE-B.md`, section 5). No git in `/Volumes/morocco-build/` or on the LaCie drive: it stalls there |
| The harvested material (read-only for the build; harvest scripts write here) | `/Volumes/LaCie/morocco-museum-raw` (exFAT). Set `MUSEUM_RAW` to it in the same command that starts a tool |
| The working data that tools make from the material | `/Volumes/morocco-build/work` (`MUSEUM_WORK`), in the APFS image `/Volumes/LaCie/morocco-build.sparsebundle`; attach it with `hdiutil attach` if `/Volumes/morocco-build` is missing |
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

Each target is a check. A target without a check is not a target. A target that is a rule ("no record without a
source") runs on every set in `npm run check`. A target of fullness ("every chapter has its long account") cannot be
true while the museum is being filled; it runs in `npm run check:launch`, which the deploy workflow of the public
host runs and which stops a deploy (decision D24). `validate` prints the open points of the launch check in its run
summary on every commit. The numbers were chosen by the builder on 26 December 2026; a change of a number is a
decision with a reason.

| # | Target | Check |
|---|---|---|
| T1 | Every item of `index/must-not-miss/` has a record, or a written reason in `schema/gaps.json`; an item that is due (`schema/must.json`) and has no record is a point of the launch check | `gaps`, `check:launch` |
| T2 | All 12 regions, all 75 provinces and prefectures and every commune of the administrative list have a page with: an English and an Arabic name (Tifinagh where a source gives one), a position on the map, and a line for every chapter of history | `places-complete` |
| T3 | Prose and picture coverage is measured for every class and every chapter, written to `derived/coverage.json`, and printed on the method page from that file | `coverage` (`tools/check/coverage.ts`), `claims` |
| T4 | Floors of written accounts: every chapter has its long account (1,000 words or more, 25 citations or more); every land, region, province, prefecture, door and listed state has an account; every ruler of a Moroccan state has an account; cornerstone records (importance 1) 100%, major records (importance 2) 80% or more | the texts that exist: `coverage`; the shares: `check:launch` |
| T5 | Balance: no chapter from "the Arab conquest" on has fewer than 40 records with a written account; chapters of antiquity have 25 or more; the two chapters of prehistory have 12 or more | the written reasons: `coverage`; a chapter without one: `check:launch` |
| T6 | A page exists only when it has something to read or see: a name in English and a line of its own; a stated tie to Morocco; and an account, a picture, three or more sourced facts or links of different kinds, or for a place its position (decisions D72 and D77). A record below the floor is a row on the page of its parent, and stays in the search and the open data | `floor` (`tools/check/floor.ts`), `ties` (`tools/check/ties.ts`) |
| T7 | No raw Wikidata description is the opening line of a page: a description is written or edited by the museum, or the line is left out | `ledes` |
| T8 | Addresses: no slug repeats a word, carries a Wikidata number or a source's internal number, or is cut off; no label is a placeholder ("Dynasty 00", "unnamed") | `ids` |
| T9 | Positions: no cluster of unrelated records on one identical point; every position lies inside the frame of the map; latitude and longitude are never swapped (two known places are tested in each direction) | `positions` |
| T10 | Every record has a source; every fact points to one; every citation marker in the prose is verified against the page it names | `sources`, `cites` |
| T11 | Every picture has an allowed licence, a credit and the address of its source; no picture of a prophet or a Companion; human remains only behind their notice | `licences`, `images` |
| T12 | The hard block: the content-safety patterns find nothing in records, prose or built pages | `safety` |
| T13 | Three scripts as text: every Arabic, Tifinagh and Hebrew string has `lang` and `dir`, Arabic parentheses are isolated, and every character used is in the subset typeface of its script | `scripts` (`tools/check/scripts.ts`) |
| T14 | WCAG 2.2 AA: axe finds nothing on one page of every family in both themes; every colour pair of the tokens passes; every page is readable with scripts off | `contrast`, `browser` |
| T15 | Screens: no overflow and no clipped control at 14 sizes from 320 × 568 to 3840 × 2160, low wide phones included; layout shift on a slow network is 0.1 or less | `browser` |
| T16 | Weight: HTML 200 KB or less a page; first-load script 35 KB or less; stylesheet 60 KB or less; a typical record page 300 KB or less in all on a first visit | `weight` |
| T17 | A build is a function of the commit: two builds are byte-identical; nothing volatile stands in the shared parts of a page | `npm run check:deterministic`, `shell` |
| T18 | No word of the Egypt museum is left in the code, the strings or the built site (outside `docs/kickoff/` and the documents that cite Egypt as a lesson) | `residue` |
| T19 | Every figure the site states about itself is read from the data of the build | `claims` (`tools/check/claims.ts`) |
| T20 | The deploy path is proved: plan-only publish, the Worker in the local Workers runtime, the smoke test against the local server, and a second small publish in which only changed files are written | tests in `tests/deploy/` |

The checks `floor`, `coverage`, `claims`, `scripts` and `deterministic` are built by phase A before the checkpoint. The check `browser`
is the command `npm run check:browser`.

## 3. The order of work: sets

A set ends with: commit, push, pull request, CI, fix, merge, a journal entry, the board, and this file.

| Set | What | State |
|---|---|---|
| 1 | Design and architecture documents, the plan, the board tool | merged 26 Dec (pull request 5) |
| 2 | The engine: Egypt's generator core, checks, deploy tools, Workers, tests and workflows copied and adapted, with the country as a parameter; `validate` green on an empty museum | merged 26 Dec (pull request 6) |
| 3 | The thin slice: one land, one dynasty, a few objects through every layer (ingest, page, search, map, graph projection, plan-only publisher, Worker in the local runtime) | merged 26 Dec (pull request 7) |
| 4 | Places: the administrative tree from the census list; lands; names in three scripts; the locator map | merged 26 Dec (pull request 10): the census list is the spine (1,631 units); the villages and douars are work order 01 |
| 5 | The backbone: islam.museum's records (read-only), Wikidata people, states, rulers, monuments, events, works, groups; the tie-to-Morocco rule; the name guard | one example of each class on `main`; the rest: orders 02 to 06 |
| 6 | The library: source records, the citation tools, "In the library"; the pages that the ground work reads, exported from its index (the museum runs no OCR) | shelf, citation tools and first records on `main`; the rest: orders 07 to 09 |
| 7 | Objects, coins and pictures: every open collection on the drive, checked file by file; media derivatives, cards and packs | tools, review and first packs on `main`; the rest: orders 10 to 12 |
| 8 | Maps: the terrain basemap in two themes as PMTiles, the atlas, the roads and crossings | atlas with the terrain of one region on `main`; the rest: orders 13 and 14 |
| 9 | Time: the chapters, the Turns, rulers in order, centuries, years, days | chapters, Turns and deep time on `main`; the rest: order 15 |
| 10 | Writing, round 1: chapters, lands, doors, dynasties, rulers (writers with page citations, checked) | one finished account of each frame on `main`; the rest: orders 16 and 18 |
| 11 | Writing, round 2: regions, provinces, cornerstone people, monuments, events, topics, stories, perspectives | one story and one subject on `main`; the rest: orders 17 to 19 |
| 12 | Search, connections, the graph service and its sync tool | search, connections and the sync tool on `main`; the rest: orders 20 and 21 |
| 13 | Legal pages, open data, method page with the measured coverage | pages on `main` with the numbers of the day; the rest: order 22 |
| 14 | Reviews with fresh eyes; the museum read against itself; picture review before the first media upload | each large set of phase A was read by a fresh reviewer; the rest: orders 12, 23 and 24 |
| 15 | Deploy workflows tested, runbook written, the founder asked | built and tested; one production preview by the founder's word (D78); the rest: order 25 |
| 16 | After the first deploy: the smoke test, a small second deploy. The door on islam.museum is work order 26: after the launch, on the founder's yes of that day | orders 25 and 26 |

Sets 6 to 12 overlap: helpers work in their own git worktrees and each opens its own pull request.

## 4. State

- **26 Dec 02:00** The session started. All nine secrets are set (`gh secret list`); `neo4j-check` and
  `cloudflare-check` passed on 25 December (runs 51857726074 and 51860617792).
- **26 Dec 02:05** The build image was made and both repositories were cloned into it.
- **26 Dec 02:10** Set 1 in work on the branch `set-01-design-docs`.
- **26 Dec 03:10** Set 1 merged (pull request 5). Set 2 in work on the branch `set-02-engine`.
- **26 Dec 07:57** (UTC, as every time here) Set 2: a fresh review of the first commit named 21 points; the repairs are on the
  branch (three commits and two merged helper branches). Set 3, the thin slice, is in work in a worktree of its own
  (`set-03-thin-slice`): 204 places of one land, one state, 22 rulers, 13 monuments, the small map of a record.
- **26 Dec 08:39** Set 2 merged (pull request 6, after a fresh review and its repairs; decisions D43 to D46).
- **26 Dec 09:21** Set 3, the thin slice, on the branch `set-03-thin-slice` with `main` merged in: 204 places, the
  Marinid sultanate, 22 rulers, 13 monuments, 829 books and journals of the library, and
  the museum's first account (20 citations, 16 verified against the pages of two books, 4 to Wikidata). Decisions
  D47 to D54, D61 to D63, D65 and D66. The proof of the whole path is `tools/dev/prove-path.mjs`. The slice first
  held 5 coins of the American Numismatic Society with 10 pictures; they were taken out before the merge, because the robots.txt of the
  host names ClaudeBot (decision D63).
- **26 Dec 11:40** Set 4 on the branch `set-04-places` (on top of Set 3): the census of 2024 is the spine of the
  places. 1,732 place records: 12 regions, 62 provinces, 13 prefectures, 1,503 communes (94 cities, 147 towns,
  1,261 rural communes and one urban commune whose count the census did not collect itself), 41 arrondissements
  and 101 other places. Target T2 has its check
  (`places-complete`). With the last state of Set 3 merged in (no coins, decision D63), all 36 checks pass, and of
  1,425 tests 1,406 pass, 19 wait and none fails, in the working copy on the internal disk (D55). Decisions
  D55 to D60 and D64 (the units of OpenStreetMap come through the Overpass API). The work is done in a working copy on the internal disk.
  After the fresh review (the same day): 1,726 place records, with 81 cities, 139 towns, 1,282 rural communes, one urban
  commune with a starred count, and 95 other places; 1,504 tests, 1,485 pass, 19 wait and none fails.
- **26 Dec** Phase A, the records of islam.museum, on the branch `phase-a-im`: the copy, the tool and the check for all
  4,059 records of the list, and 26 records of Fez, Meknes and the Marinid state with 61 sources they cite
  (decision D73, `05-ingest.md` section 8). Phase B runs the tool on the whole list, after the places and the states.
- **26 Dec, evening.** `main` is at `6ca4eaa`: the tools (pull request 26), the page types (27), the wider safety check with the source rules
  (28) and the picture importer (29) are merged. Nothing of phase A's code is open. The founder split the rest into phase A and phase B: the state of
  phase A is in `phase-a.md`, and the sets from 5 on are the work orders of `docs/work-orders/`.

## 4a. What Set 2 set aside, and the set that brings it back

A module of the Egypt engine that needs Morocco's data was taken out of the fork and is copied again from the
reference clone (`/Volumes/morocco-build/ref/egypt-museum`, read only) when its set begins (decision D21).

| Module | Comes back in | What the Morocco version must do |
|---|---|---|
| The atlas (`site/templates/atlas.ts`, `site/scripts/atlas.js`, the Leaflet and PMTiles vendoring, `tools/maps/`) | back (D68) | Built, with the tiles of one land as proof. The full build of the land is open (`tools/maps/README.md`) |
| The locator map and the static maps of a record | Sets 4 and 8 | One projection for every static map; a test of two known places in each direction (T9) |
| The media tools (`tools/media/`: probe, derive, pack, cards, review) | **back** (D71) | Every picture has a line of the review; no card for human remains or hidden pictures: `13-media.md` |
| The objects of a holder (`tools/ingest/objects/`), the pictures of Commons that a list names (`commons-media.ts`) | **back** (D71), with the Metropolitan Museum of Art | Phase B adds one tool for each open holder and its row in `schema/holders.json` |
| The picture linker (`tools/ingest/pictures.ts`) | **back** (pull request 29) | Links whole sets of Commons to records (`13-media.md`, section 9). No link is written yet: work order 11 |
| The 3D tool (`tools/media/models.py`) | not planned | One open 3D file is on the drive, a mandible of Jebel Irhoud (`datasets/zenodo/irhoud-11-mandible-3d`). It is linked and not shown: human remains, frame 5 (work order 09); `MEDIA_KINDS` in `tools/deploy/smoke-parts.mjs` is empty: pictures only (D71) |
| The plates gallery of one book | not planned | A gallery of early pictures only if a set of open plates of Morocco is on the drive |

Tests that wait for files (decision D22). Each reads its condition from the files and turns itself on; the reason
is printed in the run. The whole suite at the end of Set 3 (26 December, after the repairs of the review and
of the library, and after the coins were taken out): 1,419 tests, 1,400 pass, 19 wait, 0 fail.
On the branch of Set 4, with that state merged in and the repairs of its review made: 1,504 tests, 1,485 pass, 19 wait, 0 fail.
On the branch `phase-a-objects` (D71), with Set 4 and the records of islam.museum merged in: 1,566 tests, 1,556 pass, 10 wait, 0 fail.
On the branch of the atlas, with that state merged in and the tests of the tile list awake: 1,654 tests, 1,647 pass, 7 wait, 0 fail. They wait for:

| What is missing | Tests that wait | Set |
|---|---|---|
| Done: a projection of at least `MIN_NODES` nodes. The number is 1000, by the rule of D77, item 8; the museum has 2,071 nodes on 26 December | `tests/graph-workflow.test.ts` (1) runs | order 21 sets it anew from the measured graph |
| Records of the class work | 1 test of sizes | 5, 6 |
| The search guides, the list of names | 3 tests (`guides`, `arabic`, the page state) | 11, 12 |
| The harvest of labels on this machine (`schema/rulers.json`) | 1 test | 5 |
| A local Neo4j (`GRAPH_TEST_NEO4J_URI`) | 1 test; it never runs in CI | not planned |

To see the list with every reason: `npm test 2>&1 | grep '^﹣'`.

## 4b. Open items that a later set must close

- Door words in Arabic and Tifinagh for the eight doors, each from a source (Set 4).
- The record of the United Nations on Western Sahara: harvest the resolutions and reports, write the standing note and the three labelled positions (Set 11). The flag `western-sahara` on a land is in place.
- The Turns statements for the nineteen chapters of history, each with book and page (Set 9); the launch check lists the chapters that have none.
- A title never falls back to a Wikidata number; labels are cleaned of bidirectional marks at ingest (one Arabic label of the stored Wikidata carries U+202B and U+202C) (Set 5).
- The 24 `verify-at-launch` notes of the about pages (Set 13); the launch check lists each with its file and line. The repository names no contact address for corrections and takedowns: ask the founder with the runbook.
- `schema/search-guides.json`: subject guides, people to start with and typed queries (Set 12).
- The loose key of the search (`skeleton()` in `site/scripts/search-keys.js`) came with the engine and was made for
  another romanisation. Measured on 26 December: it joins Marrakech and Marrakush, Ouarzazate and Warzazat, Kenitra
  and Qunaytira, Ksar and Qasr, Oujda and Wagda; it does not join Djebel and Jebel, Tanger and Tanja, Guercif and
  Jarsif, Essaouira and Sawira. Set 12 measures it against the alternative names of the gazetteer and adds the
  French forms (dj, the soft c, the final -er, the article es-), each with a test.
- Done: the engineering documents that code comments name are written: 10 (library and citations), 11 (search),
  14 (calendar), 15 (stories).
- The deploy workflows check the tile archives of the atlas without a condition; a deploy stops there until the
  archives of `derived/tiles/tiles.json` are in the release and in the bucket. The start records of the Connections
  explorer (`schema/search-guides.json`, `start.connections`) are an empty list to fill.
- The ingest library: what was set aside, the empty lists and the open points of Sets 4 to 9 are in `05-ingest.md`, sections 2, 3 and 5.
- Firefox and WebKit runs of the browser check before the launch (`PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install webkit firefox`).
- From the fresh review of Set 2 (26 December). The launch check now has two points for Western Sahara: the
  sourced text of the standing note and the story of the three positions (D44); Set 11 closes both. Set 11 also
  names the source of every statement about which towns lie in the territory. The owner-or-admin guard stands
  inside the workflow files only: the runbook recommends a GitHub environment with a required reviewer for the
  secrets (Set 15). The answers of the graph service carry `x-robots-tag: noindex`; that is kept, because the
  answers are data for the explorer and every record has its own page (`09-graph-service.md`).
- The harvest scripts in `scripts/` came from the groundwork. The residue check reads them for the places on the
  network and the environment names of the sister museum only. Their defaults and examples still name the first
  museum (`official_docs.py`, `--country` in `cleveland.py` and `met.py`, `gazetteer.py`, the list file of
  `un_docs.sh`); the set that next runs a script cleans it (Sets 6, 7, 11). `tests/library/test_build_index.py`
  fails 2 of 3 tests against the committed `scripts/build_index.py`; it is not part of `npm test`; Set 6 repairs or
  removes it.
- `tools/graph/sync.ts` still has `--no-first-load` although no workflow passes it (D37): it goes when the founder
  has decided about the timer.
- From Set 3 (26 December):
  - The launch check asks for at least 41 rulers with a ruler after them (D47); Set 5 raises the number to what it
    measures. People who may be living have no number to reach (D77, item 6). Set 5 also gathers the four early Marinid emirs whose records
    name no state, checks the lists of rulers against a printed list, and repairs one Wikidata entity that mixes
    two rulers (the successor that the page of Abu Inan Faris names).
  - The check `ledes` (T7) compares a description word for word with Wikidata only where the stored Wikidata is on
    the machine; Set 5 runs it there and writes the result into the journal.
  - The small map of a record has no rivers. Set 8 adds them from OpenStreetMap, with the credit. The notice of
    the Copernicus elevation data on the licences page is compared word for word with the licence before launch.
    A place outside the frame of the maps (Cordoba, Timbuktu) needs a flag `off-map` when it arrives (Set 4).
  - The museum has 128 objects of the Met (D71) and no coin. Phase B takes the coins of the dynasties from
    holders whose hosts allow the harvest: Cleveland (open access files on the drive), Wikimedia
    Commons, and Berlin's coin cabinet (ikmk.smb.museum) once its robots.txt and that of its picture host are
    read. Before Set 7 reads a folder of the harvest, the robots.txt of the host of its pages and of the host of
    its files is read for all robots, for the harvest's own name and for the agents of Claude; the result is a
    row of `schema/closed-sites.json` or a line in the journal. The harvest still holds files of closed hosts
    (the Society, the Smithsonian's pictures, the Wellcome Collection); the reader of the manifest leaves them out.
  - The library: 309 books of Arabic Collections Online are `stated-pd` (D54, D66); a later set may confirm single
    books by the year of death of the author. One handbook of the United States Army (1985) is `pd` by the harvest
    list and may be `us-gov`; four records have no sentence and five labels read badly (Set 6 reads them in
    `10-library-and-citations.md`). `tools/cite/variants.json` gets the
    French forms of names (Mérinide, Youçof, Tanger, Merrakech) so that fewer citations need a hint (Set 6).
  - One book is held back by the content-safety check; see the questions for the founder.
  - The page of a book, read as a visitor: the publisher of a volume of Arabic Collections Online is the string
    of the catalogue ("place : publisher"); a title in Latin letters has the language "Arabic" in the table of
    names; the museum's own source is written "Morocco.islam.museum". Set 6 repairs the three.
  - The proof of the path (`npm run prove`) showed what a deploy of today would meet: no text of the museum has
    the word "Atlas", which the smoke test looks up after it has published (the text of the land Atlas, Set 10);
    the list of the tile
    archives is not in git (Set 8). Each is a point of the launch check now. The launch check stops the deploy
    of the public host only; the deploy of the test host prints the points and goes on, and its smoke test would
    then fail after it has published. So the founder is asked for a deploy, of either host, only when
    `npm run check:launch` names no point.
  - The review of the pictures writes its refusals and its chosen lead pictures in `schema/picture-links.json`
    before the first upload of the media (Set 7, Set 14); the launch check waits for it.
  - Settled: a day with no record keeps its page, which names the nearest days with one, and no sitemap names it (D77, item 11).
- From the fresh review of Set 3 (26 December; the journal names what was repaired in the set):
  - Set 5, with the printed list of the rulers: the entity behind `person/muhammad-ben-yaqub` mixes two rulers and
    its page carries no word of doubt; the source gives "the 1340s, not before 1346" for the birth of Abu Bakr ibn
    Faris, and the book of the account calls him a child of five in 1358; Abu Zayyan Muhammad IV is born "about
    1382" and rules in 1386. A second value of the source now stands in the note of a date; where it disagrees with
    a book, `schema/record-fixes.json` gets the row.
  - Set 5: the line of a state says "a seat of the state was Fez", because the source gives no years for the seat.
    When the states are gathered, a seat gets its years from a source, and the line says them.
  - Set 7: when coins come back, two coins of one type must not share one label, and a label does not carry the
    holder's spelling of a name that the museum has a record for (the reviewer saw "Ya`qub" and "Tilimsan" on
    the coins that were taken out with decision D63).
  - Set 7 and Set 14: the test for captions in another language is a word list for seven languages. A caption in
    another language is found only by the eye of the picture review.
  - `monument/dar-al-magana` reads "House in Fez": the type of the source is right and says little; the writing
    sets give the monument its sentence.
- From Set 4 (26 December), rule set 2 of the places:
  - The douars (33,189 in the census list, with an Arabic name, a commune and counts; no position) and the 58,254
    places of the stored Wikidata that reach no province: rule set 3 (work order 01). It uses no shapes and no
    gazetteer: the commune comes from the census list and from the parents at Wikidata.
  - A place page shows its lines for the chapters only when its land has a record in some chapter. Today that is
    one land. Set 5 fills the lands; the launch check then gets the point "every land has records in two chapters
    or more", so that T2 is true on every page.
  - Done in Set 4 after the review of Set 3: a place outside the list takes the newest count that the source gives
    with a year, and a count with no year is left out (the check `places-complete` holds it).
  - Done in Set 4 after the review of Set 3: a province or a region with a part south of the parallel of the
    standing note carries the note and names the part (decision D60; Assa-Zag, Tarfaya, Guelmim-Oued Noun). A
    record of another class (a monument, an event) that lies in a flagged place takes the flag from its own tool;
    Set 5 gives those tools the same rule and the check its second half.
  - The Tifinagh names of OpenStreetMap (462 units) wait for a sample read against a source of IRCAM.
  - The eight doors have no word in Arabic and in Tifinagh yet; each needs a source.
  - "Mechouar" (Casablanca) is the label of a commune and reads like a common word; the page of Volubilis says
    "in Oualili"; both are for the writing sets.
  - The licence line "This record is made from OpenStreetMap data" must say which part (Set 13).
  - A cercle is a fact on its communes. If a later set wants pages for the 213 cercles, the list and the
    relations of level 6 are there.
- From the fresh review of Set 4 (26 December; the journal names what was repaired in the set):
  - 13 units have another English form than the unit above them (Marrakech in Marrakesh Prefecture, Laayoune in Laâyoune
    Province, Smara in Es Semara Province, Fkih Ben Saleh in Fquih Ben Salah Province). Decided: such a unit carries the English label of
    the museum's record of the place, and the census form stays as its French name (work order 23, rule 15).
  - `place/karia` is "in El Jadida Province" and lies 2.4 km from Sidi Bennour, in another province; communes of El Jadida
    lie within 25 km, so no rule decides it. `place/iulia-valentia-banasa` carries the Arabic name of a modern village,
    which is a douar of the census and no unit, so no rule takes it away before the douars have records (rule set 3).
  - Taznakht and Amtoudi lost an Arabic name because a commune with another label has the same one.
  - The communes near the parallel (Tah lies 0.6 km north of it) are decided: the flag
    follows the point of the seat, for Tah as for every commune (D60). No shapes come, and the method page says so.
  - The check `places-complete` does not test the lines for the chapters: 1,034 pages have none until Set 5 fills the lands.
  - When a place reaches two provinces through its parents, the first in the order of the source is taken. The tool
    counts and lists such places now; today none of the 95 is one.
  - `tools/ingest/lib/townfigures.ts` is used by one test and by no tool, and speaks of units of Egypt: adapt it or take
    it out.
  - Tifinagh names that failed the second witness (among them Casablanca, Beni Mellal, Zagora) wait for a source of IRCAM.
  - The Tifinagh form of Talmest ends in a stray letter in the source (that of El Hanchane is not shown any more). Aguinane, Al Oued and Ourika show a
    form that the loose comparison lets through and that reads like another word. Each needs a source of IRCAM.
- From phase A, the records of islam.museum (26 December):
  - Phase B: the tool writes the set of `reasonsOfPhaseA` only. The rule for the whole list is ready (a link to a place, a
    state or a person of this museum) and with the places of Set 4 it keeps 292 of the 2,577 records that are neither a source nor
    of a class left out.
  - 68 of the 95 records of the set are drafts at islam.museum and are left out (D73). When they are published there, a new
    copy brings them. `$MUSEUM_WORK/im/report.json` lists them.
  - Settled: a person who held an office stands in the chapter of the office; ten years before the death is the rule for
    a person without one (D72, item 8).

## 5. Open questions for the founder (asked once, when the answer is needed)

| Question | Needed for | State |
|---|---|---|
| The name of the listed group that is missing from islam.museum's block list (Egypt open point 7) | the `safety` check, before the first deploy | to ask |
| Whether the full islam.museum checks are wanted for the door pull request | work order 26 | to ask on the day of the door |
| Start of the media, Neo4j sync and deploy workflows; making the media release public | Set 15 | to ask when the runbook is ready |
| A contact address for corrections and takedown requests (the repository names none) | the report and privacy pages, before the first deploy | to ask with the runbook |
| Whether "Neo4j keep awake" gets a daily timer, or the founder starts it by hand: the AuraDB Free instance pauses after 72 hours without activity and is deleted after 30 days paused; before the first deploy nothing else writes the heartbeat (D37) | the graph, from now until the first deploy | to ask with the runbook; `neo4j-check` shows whether the instance is awake |
| Whether "Neo4j sync" gets its Monday timer after the founder's first load (D37) | Set 15, after the first sync | to ask with the runbook |
| One academic book of the year 2000 about the Marinid state (Internet Archive item `berbersislamicst0000scha`, read-only) has a title that the content-safety list reads as the name of a listed group. No page names it. The whole string of the harvest lists (author, title, year and note) is now a reviewed row (`REVIEWED` in `tools/safety/blocked.ts`), because three of them hold it and the check reads them; the title with anything added, every other form of it, an id made from it too, stays caught | the library (Set 6) | decided by the founder on 26 December 2026: the exact title is allowed; the museum is complete without the book |
| Whether the secrets move into a GitHub environment with the founder as required reviewer, so that the rule "only the owner starts a deploy, a media upload or a sync" also holds outside the workflow files | Set 15 | to recommend in the runbook |
| Whether the letter of robots.txt binds a published API. The robots.txt of Wikidata closes `/w/` to all robots, and the Action API that every sister museum used lives there; the Overpass API of OpenStreetMap is closed the same way. The builder reads a published API with a policy for programs as an invitation, and treats a closed file path (Geofabrik, the GeoNames dumps, the `/raw/` addresses of github.com) as closed (`05-ingest.md`, the table of hosts; decision D63) | the stored Wikidata, on which every set rests | asked on 26 December with the report of decision D63; the work goes on with the builder's reading, and a work order of phase B fetches the same entities again through `Special:EntityData` if the founder says so |

