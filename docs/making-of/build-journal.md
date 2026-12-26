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

**The fresh review before the merge.** Two reviewers that had not seen the work read the first commit of the set,
one the hosting side and one the site. Every check was green on that commit. They named 21 points: eight on the hosting side and thirteen on the site.
- The worst on the hosting side: nothing in the code tied the graph tools and the graph Worker to this museum's
  database. If the four secrets had ever held the values of the sister museum, the heartbeat and the sync would
  have written there. Now the id of the instance is in `site/config/site.json` and in both configuration files of
  the graph Worker, and the tools and the Worker refuse an address that does not name it, before any request. The
  heartbeat and the keep-awake tool also read the stamp of the last sync and write nothing into a database that
  another museum stamped. A refusal names no value of the other database.
- The head of the sync workflow told how to add a Monday timer, and the script already had a branch for a timed
  run. That was a self-starting sync, waiting for one line. The recipe and the branch are gone; the tests refuse
  any trigger but a start by hand (D37, changed).
- A deploy on a commit without the index of the media would have published everything and then failed in its
  smoke test. Now it stops before the first step that holds a secret, and the launch check has a point for it.
- A cut of the graph at the relationship limit removed single relationships of a record that stayed. Now it
  removes whole records from the end of the plan (D16, D40).
- The worst on the site: the museum's own voice named an owner of the ground ("All of Morocco" above the map of
  the fourteen lands, "a region of Morocco" on a page of the Sahara). The rule is now D43: the lands are the
  museum's way to divide the ground of this history; a region or a province is a unit of the administrative
  division; positions on Western Sahara stand only in the sourced note and the story, each with holder, date and
  source. The standing note promised a text that is not written; it now says the rule and says that the text is
  not written yet (D44). A new built-site check, `territory`, holds the note on every page that needs it, and the
  launch check holds the public deploy until the sourced text and the story of the three positions exist.
- The Turns strip showed empty grids under the words "a filled square is a land that the state held", which
  reads as "it held nothing". A map that is not drawn now says so (D45).
- Room mode put the place line below the screen on a projector and hid the way to the halls. The theme switch
  changed its label and nothing else in a browser without `light-dark()`: both themes are now plain sets of
  colours (D13, changed), and the contrast check refuses the function. The search page had three faults for a
  visitor without a mouse or without script. Five links pointed to places on a page that do not exist; the
  `links` check cut the fragment off before it looked, and now looks.
- Of the 21 points one was no defect, one is kept as it is with its reason (the answers of the graph service
  carry `x-robots-tag: noindex`), and one becomes a recommendation of the runbook (the owner-or-admin guard stands
  only inside the workflow files; a GitHub environment with a required reviewer would hold it outside them).
Lesson: `a-fresh-review-finds-what-green-checks-pass`. Two helpers made the repairs in worktrees of their own
(41 and 36 files); each report was checked against its commit before the merge.

**What GitHub found that the Mac did not.** With the repairs merged, every check passed on the Mac: 33 checks,
the browser check on 42 pages at 14 sizes. The run on GitHub for the same commit failed on one point: the home
page on a phone moved while it loaded (0.13; the limit is 0.1). The name plate held the Arabic and the Tifinagh
name in one row. With the web fonts the row had 18 pixels to spare; the Linux machine drew the first paint with a
wider font, in two lines, and the page moved up by 46 pixels when the web fonts arrived. Now each script has a
line of its own at every width, on the home page and on every record (D46), and a test holds the rule in the style
sheets. Lesson: `a-wrap-that-depends-on-the-font-moves-the-page`. The other way round, one test file failed on the
Mac and passed on GitHub: the local Workers runtime needed 412 seconds to start on the shared disk (its limit is
180), and 0.8 seconds on GitHub. The limit was not raised. The residue check, which now also refuses the name of
a collection of the sister museum, found that name in seven lines of the media tools; the folder of the 3D scans
is now named for what it holds.

**Open for the founder** (asked once, with the runbook): the name that is missing from the block list; a contact
address; the two timers of the graph database; the starts of the media, sync and deploy workflows.
