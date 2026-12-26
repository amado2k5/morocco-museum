# Build journal of morocco.islam.museum

One dated entry for each completed set of work: what the set was, the decisions it took, what went wrong and how it
was fixed. Times are UTC and are read from tools (git, GitHub, the clock of the Mac), not from memory.

The builder is Claude Fable 5.2, in one session that started on 26 December 2026 at 02:00 UTC. The founder's prompt is
`docs/kickoff/fable-kickoff-prompt.md`. The plan and its state are in `docs/engineering/plan.md`.

## Set 1 · Design and architecture, written before the build (26 December 2026)

**What it was.** The reading, the plan and the design documents: `plan.md` with twenty acceptance targets and their
checks, `01-pitfalls.md`, `02-concept-and-journeys.md`, `03-design-system.md`, `04-architecture.md`, `decisions.md`
(D1 to D20), the lessons folder, and the board tool.

**What was read first.** The founder's prompt and decisions; the two audits of the Egypt museum and the review of
what changed after its launch; Egypt's architecture, concept and first engineering document; the 26 lessons that
cost Egypt the most time; the six ChatGPT concepts. Two helpers wrote digests of the surveys and of Egypt's long
documents into `/Volumes/morocco-build/notes/`.

**What was measured.** The Mac: 128 GB of memory, 16 cores, 3.9 TB free on the LaCie. Still running from the
groundwork: the Commons downloader and two OCR workers. Another session runs the groundwork of a Turkey museum on
the same Mac. All nine secrets are set. The stored Wikidata: 176,504 items; 13,869 people, of whom 8,490 were born in
the twentieth century and about 600 before 1800 (lesson `the-wikidata-backbone-is-modern-and-rural`).

**Decisions.** The engine is Egypt's and the experience is new (D1). The concept is the island of three shores,
where the land takes turns (D2); "Find your place" is the main entrance (D3); eight doors (D4); fourteen lands in six
quarters (D5); twenty-one chapters with equal room (D6); a floor for every page (D7).

**What went wrong.** The first draft chose fingerprinted names for stylesheets and scripts, after the audit of the
live Egypt site. Egypt's first engineering document showed the cost: a name that changes is a line baked into every
page. The draft was corrected before the first commit (D14, lesson
`read-the-reason-before-you-reverse-a-proved-choice`).

**CI.** This repository has no validate workflow yet; it arrives with the engine in Set 2.


## Set 2 · The engine, forked and made this museum's own (26 December 2026)

**What it was.** The sister museum's engine was copied whole and then adapted: the generator (`site/`), the checks
(`tools/check/`), the deploy tools, the graph tools, the two Workers, the tests and the eight workflows. On top of it
stands the first version of this museum's own experience: the home page with the tile map of fourteen lands, the
Turns strip of twenty-one chapters, the rosette of eight doors, the line "where and when", the name plate in three
scripts, the themes Night and Limewash, and the 294 crossings of a land with a chapter.

**How the fork was done (D21, D22).** Each module took one of three roads: adapted, waiting, or set aside until its
set (the atlas, the media tools, the source-specific ingest scripts). Each test took the same roads. A test that
needs files of a later set waits with a condition that it reads from the files, so it turns itself on; no test was
weakened. The count floors that came with the engine moved to a new launch check (D24): rules run on every commit,
fullness runs before a launch.

**What was measured.**
- The build: 763 pages, 1,502 files. A sample built twice gives the same bytes.
- The tests: 1,249 tests; 1,220 pass, 29 wait for files of later sets, 0 fail. The Workers runtime test (workerd,
  with a stand-in bucket) passes.
- The checks: 31 checks of the records, the sources and the built site.
- The browser check: 41 pages at 14 screen sizes in Chromium 161, from a 320-pixel phone to a 3840-pixel wall, both
  themes, with and without a script: no problem found.
- The launch check lists 63 open points. It is the honest distance to the launch: 24 claims of the about pages that
  are not yet true, the classes without a record, the chapters without a Turn, the guides, the graph.
- The Tifinagh table: 2,337 entities of the stored Wikidata have both a Tifinagh and a Latin Tachelhit label; in
  2,221 of them the two have the same length, and 36,428 of 36,574 letter pairs agree with the table (D32).

**Decisions.** D21 to D42 in `decisions.md`. The ones a later reader will look for: the residue check (D23, D38),
two kinds of check (D24), an empty answer keeps the page as long as it was (D28), the tile map with no coast and no
boundary (D33), chapters 17 and 18 meet in 1844 (D35), no timer on the graph workflows (D37), a bare year from
Wikidata is exact from 264 BCE on (D42).

**What went wrong.**
- The first browser run found ten problems. Nine were the new design on small screens. The tenth was in the copied
  code and is live in the sister museum: a search that finds nothing shortens the page under a visitor who has
  scrolled, and the page jumps (layout shift 0.15; the limit is 0.1). The sister's list of test pages has no empty
  search. Repair: D28; lesson `the-list-of-test-pages-is-part-of-the-check`.
- `npx playwright install chromium` removed four older browser builds from the Mac's shared Playwright cache
  (`~/Library/Caches/ms-playwright`: chromium-1248, chromium_headless_shell-1248, firefox-1555, webkit-2370). They
  were not this session's. Another project on this Mac that pins those builds downloads them again on its next
  install. From now on the install runs with `PLAYWRIGHT_SKIP_BROWSER_GC=1`. Lesson
  `an-installer-cleans-a-shared-cache`.
- The same command took 0.4 seconds or 42 seconds: the disk and the memory of the Mac are shared with other
  sessions and with the groundwork jobs, and swap stood at 5.1 of 6.1 GB all day. A test that times out is run
  again alone before it is believed. Lesson `a-shared-disk-stalls-without-warning`.
- The copied sync workflow had a timer for every Monday. On `main` it would have started a Neo4j sync without the
  founder. The copied explorer offered "Try: Hatshepsut". Comments cited the sister museum's decision numbers. A
  helper that wrote the hosting documents from the code found all three, because it could not explain them.
  Repair: D37, D38, two new rules in the residue check. Lesson
  `a-copied-engine-brings-its-timers-and-its-examples`.

**What a helper did.** One helper wrote `06-hosting-and-deploy.md`, `09-graph-service.md` and `16-connections.md`
from the code; every code name in the three documents was checked against the code by a script, and the numbers by
hand. A second helper adapted the ingest library and its tests (`05-ingest.md`). Its hand-over was checked: the typecheck
and the whole suite were run again, its counts were read from the files, the fifteen identifiers it named were read
back from the stored Wikidata, and 34 more, which the stored copy does not hold, were read back from the Wikidata API.

**Open for the founder** (asked once, with the runbook): the name that is missing from the block list; a contact
address; the two timers of the graph database; the starts of the media, sync and deploy workflows.
