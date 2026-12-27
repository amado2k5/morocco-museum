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

## Set 3 · The thin slice: one land, one dynasty, the whole path (26 December 2026)

**What the set is.** Before the museum is filled, one thin slice of real material goes through every stage: ingest,
page, search, map, graph, publisher and Worker. If a stage is wrong, it is cheaper to learn it with 1,000 records
than with 300,000.

**What is in the slice.** 204 places of the lands around Fez and Meknes, one state (the Marinid sultanate), 22 of its rulers, 13 monuments, and 829 books and journals of the library. With the chapters, the lands, the doors and the sources of the schema the museum holds 1,121 records. The slice first held 5 coins with 10 photographs as well; they were taken out before the merge (see "The coins were taken out" below).

**How the records were made.** Three helpers worked side by side, each on its own files: one on the people, the
state and the monuments from Wikidata, one on the coins, one on the library. Each report was checked against its
files before anything was built on it.
- *Places* come from the gazetteer of the groundwork. A place carries the key of its province and its region
  (D48); a commune that is a city or a town has that kind (D49); French and Spanish letters stay in a name (D50);
  the line under the name is built from statements, never copied from Wikidata (D51). The check `positions`
  refuses two unrelated records on one point (target T9), and the check `ledes` refuses a raw description of
  Wikidata as an opening line (T7).
- *The small map* of a record starts from the ground: land, heights, the sea. It has no boundary line (D52), and
  its frame is a tool, not a border (D53).
- *Coins.* Five Marinid coins of the American Numismatic Society with their photographs came through every
  stage, and proved the path of an object and of a picture. They are no longer in the museum (decision D63).
- *The library.* The books that the groundwork scanned became 829 source records: one record for a book, not for
  a volume, and the meaning of a page number is fixed.

**The first account.** The page of the Marinid sultanate holds the museum's first written text: seven paragraphs with 20 citations. The checker found the cited words on the cited page for 16 of them (Ibn Khaldun in de Slane's translation, volume 4, and al-Nasiri in Hamet's translation, tome 4); the other four cite Wikidata, which the page index cannot check, and each of those names its entity.
Each sentence was written after its page was read. Where two sources give different dates (the Attarine madrasa,
the death of Abu Inan Faris), both are named and the museum does not choose.

**What reading the records found.**
- 281 books had the class "public domain" on the word of their holder alone, among them books printed in the
  1950s. The museum now reads and cites them and copies nothing (D54, class `stated-pd`). After the repairs of the review it is 309 books (D66). Lesson:
  `a-statement-of-a-holder-is-not-the-museums-check`.
- The content-safety check stopped one academic book whose title uses, in a historical sense, words that the list
  blocks. The list is the founder's: the ingest leaves the book out, and the question is on the founder's list.
  Lesson: `a-title-can-match-the-safety-list`.
- The text of the scans misreads digits ("4275" for 1275). Every date of the account has a second witness on its
  page. Lesson: `a-date-in-ocr-text-needs-a-second-witness`.
- The collection linked to a page that the build does not make when a class has one kind only. Four tests that
  came with the engine held numbers of a full museum; they are points of the launch check now, with floors read
  from the groundwork lists (D47). Lesson: `two-places-that-decide-one-thing-drift-apart`.
- On the page of the rulers the first Marinid emirs stood under the Almohads, because the two chapters overlap. A
  ruler of a state that a chapter is named for now stands under that chapter only.

- A book's page said "Year 1,953", showed the code of its language, named the chapter of its year of print, and
  cited itself as its source. It now names the holder of its scan (447 records with 536 volumes come from Arabic
  Collections Online, 382 records with 468 volumes from the Internet Archive), and a row "Rights" says in words what the museum does with the book.
- The first photographs woke five more tests of the engine that had waited for "a picture". Two were about the
  pictures of Wikimedia Commons and now wait for that source. Three held the fullness of the sister museum; their
  questions are points of the launch check. Lesson: `the-first-record-of-a-class-wakes-waiting-tests`.
- The proof of the path found what a deploy of today would meet after it had published: the smoke test looks up
  the word "Atlas" in the texts, and no text has it yet. The launch check now holds that point, and two more of
  the same kind (the kinds of media that the smoke test asks for; the list of the tile archives).

**The proof of the path.** `npm run prove` runs the tools of a deploy in their order on one machine, with stand-ins
for the bucket and the database: the publisher plans and writes nothing (4,372 writes planned, 0 objects after the plan); it then writes the build, every key under `morocco/`; a second run has nothing to write; the site Worker's code serves what was published; the graph service answers with 283 nodes and 408 relationships behind it; the smoke test of a deploy passes its 74 checks; a word of the texts is found through the site; the page of the Marinid sultanate answers with its 26 links from the graph; Nothing leaves the machine and no secret is read. The workflow `validate` runs it on every commit.

**The fresh review before the merge.** Two reviewers that had not seen the work read the set when all 35 checks
and the suite were green: one read the whole set as a visitor and as an engineer (16 findings), one read the
library tools (9 findings). Neither found a reason to stop the merge; both found faults that a visitor would
meet. What was repaired in the set:

- *A sultan who died before he ruled.* The source knows some dates only to the decade. The tool kept the first
  year of the decade and the page wrote "c. 1380", so Abu Zayyan Muhammad V "died c. 1380" and ruled from 1386.
  The source also gives a second, exact value and bounds for such a date; the tool now reads them (he died in
  1387), and a date that stays a decade is written "the 1380s". Nine records changed. A second value of the
  source that names another year stands in the note of the date ("the source also gives 1362").
- *Two answers on one page.* A sultan with two rules had "Later: X" beside "Succeeded by: Y". The steps Earlier
  and Later now follow the rules in their order, not the persons, and a test holds that they never contradict the
  source's own statement.
- *A rule outside a life.* The check of lives now finds a rule that begins after the death or before the birth.
- *A check that passed the case in its own header.* The check of positions let a province tie the four places on
  its point to each other. A record that holds the others of a point now ties nothing.
- *A page that stated a rule it no longer followed.* The rulers page says that each ruler stands under the
  chapters of his years; the first Marinid emirs stand under the Marinids only. The page now says so, and the
  chapter of their years names them and points to their rows.
- *A question that a repaired test had lost.* A family of pictures that the media index lacks is a point of the
  launch check, and a test holds the two lists together.
- *One date of three.* The account gave one of the three dates that the source holds for the death of Abu Inan
  Faris, and called it the source's date. It now names the three.
- *Documents behind the work.* The plan, the hosting document and one decision said what was true a day before.
- *The library, repaired on a branch of its own and then joined.*
  - The dates of the catalogue keep their doubt: a range, a choice of two years, an open date. The latest possible
    year of print decides the class (D66), and 28 books moved from `pd` to `stated-pd`.
  - The label of a volume is the one that the catalogue states, and the record keeps the words of the catalogue
    beside it.
  - An id names no holder and no working note, and a long title no longer cuts off the volume, the town or the
    year. 36 records have a new id. No published address is lost, because no record of the library was published.
  - Three pairs of records were one book each, as two scans or as two files, and are one record each now. One record
    joined a copy that states "v.1" with a copy that states no volume; nothing says that they are the same, so it is
    two records. So 831 records became 829.
  - The labels are plain: "MEI copy" and "edition not identified" are gone from them.
  - The Python tests of the library run in the suite now. Before, no suite started them.
  - A citation verifies on the cited page only. The first repair also asked for the terms of the English sentence
    beside every hint, and 7 of the 16 book citations of the account failed, because a French page writes "Tanger"
    and gives a year of the Hijra. The rule is now D65: a hint of two or more parts decides, and each result says
    what verified it. All 16 pass on their cited page, 15 by the hint and one by the terms.
  - Lesson: `a-catalogue-date-is-not-one-year`.

Two tests had held a fault in place: one expected "c. 1930" for a decade, one expected every ruler to lead back
to the one before by person. Each was changed to the right rule with the review's case as its fixture; no check
was made weaker. Carried to a later set, each with its line in `plan.md` §4b: the population of a place (Set 4
takes the census of 2024), a province on both sides of the parallel of the standing note (Set 4), the labels of
the coins (Set 7), the doubts about three rulers that only a printed list can settle (Set 5). Lessons:
`a-decade-is-not-its-first-year`, `a-test-can-hold-a-fault-in-place`.

**The coins were taken out before the merge.** On 26 December the founder read two robots.txt files again and
wrote to the builder: numismatics.org, the host of the American Numismatic Society, names ClaudeBot and closes
the whole site to it; ids.si.edu, the host of the Smithsonian's pictures, is closed to every robot that it does
not name. The builder read both files again and found the same. The groundwork had gathered from both under the
harvest's own name, and the licence of the coin data is open; but an AI agent runs this harvest, and the site had
said no to it. So the five coins, their ten photographs, the holder, the source and the tool that read them left
the set. The list of closed sites now closes a host in four places: the harvest helper refuses the request, the
reader of the manifest leaves the files out, the media tools do not list them, and the check `closed` reads every
record and list for the name of such a host. The exception for a data file with an open licence is gone. The
museum has no object and no picture until Set 7 takes them from holders whose hosts allow it; the tests that need
a picture wait again. Decision D63; lesson `a-robots-file-can-name-the-agent`.

**Measures** (at the end of the set, in the working copy on the internal disk). The build writes 1,980 pages (4,373 files) from 1,121 records. All 35 checks pass. The browser check found no problem on 56 pages at 14 sizes. The whole suite has 1,419 tests: 1,400 pass and 19 wait for records or files that a later set brings; none fails. The type check passes. The proof of the path holds in its 9 steps. The launch check lists 74 points that stand between the museum and its launch; it is not a failure of this set, it is the list of the work ahead.

**Two repairs of the sister museum, looked for here.** On 26 December the founder sent six lessons from Egypt. The
repair against old files at the edge was here already, from the first day of the fork. Its smoke test had one blind
spot, in both museums: a script outside the folder `assets/` was never compared. The second repair was missing: a
visitor who came to the search field with the keyboard saw a ring with three sides, because the button lay over the
fourth. The ring is whole now, and the browser check looks at it in a picture. Decision D76.

## Set 4 · Every unit of the census of 2024, from its list (26 December 2026)

**What this set is.** The thin slice had the places of one land. This set gives a page to every region, province,
prefecture, commune and arrondissement of the census list: 1,631 units. It is the first half
of the places; the villages and the douars follow in the same set number as a second pull request.

**The choice that made it possible.** The first plan was to take the communes from Wikidata, as the thin slice had
done. That gave 1,499 entities of three commune types for 1,503 communes, and no way to say which were missing or
double. The Haut-Commissariat au Plan published the legal population of the census of 2024 as a list of every unit
with its code, its French and Arabic name and its count, and the terms of its site allow reuse (CC BY 4.0). The
list is complete and it adds up: the tool that reads it stops unless every sum is exact, up to the 36,828,330
people of the whole list. So the list is now the spine (D56). A commune has a page because the census names it;
Wikidata adds an English label, a Tifinagh name and a point where it has them.

**Two witnesses for every join.** An entity is joined to a unit only when it lies in the unit above and has the
name, or lies in the unit above and has the count of 2024. 1,487 communes were joined by both name and count, 11
by the name, 3 by the count. One commune (Mijik) has no entity; its page stands on the list alone.

**The third witness, and what it found.** The boundaries in OpenStreetMap carry the code of the census. Compared
with the seat that the boundary of each commune names, the point of Wikidata was right for most communes (the
median distance is zero) and wrong for 65: more than 10 km away, one of them 529 km, on a place of the same name
in another province. Every check of the museum had passed those points. The seat is now the position of such a
commune, with OpenStreetMap named as its source (D57). The same code found the entity of La Güera, which has no
parent in Wikidata, and showed that nine communes have their seat in the commune beside them; their pages say so.

**Another road to the same witness.** The tool first read the boundaries from the extract of Geofabrik. The robots.txt
of that host closes such files to robots, so the tool now reads the answer to one query of the Overpass API. The two
lists of 1,656 units are the same, line for line, and no place record changed (D64).

**What reading the pages found.**
- A place of 1,019 people was a "city", because the source types it so. The museum's words are now decided by the
  census: a city is an urban commune of 50,000 people or more, or one divided into arrondissements (D58).
- "Casablanca" stood beside الدار البيضاء as its Latin form. It is another name, not a reading. A rule now compares
  the consonants of the two names; five units keep no Latin form beside the Arabic (D59).
- Casablanca had eleven "counts", estimates among them. Older counts were then kept only for the census years, and
  never a round thousand. (The fresh review took them out of the units altogether; see below.)
- A first draft of one note gave a reason that the list does not give. The note now says only what the list
  says: four counts in the south carry a star, "collected from the local administration".
- A town and the rural commune around it stood on one point: the check of positions found it, and the tie
  between the two is now a statement with a source.
- A region page had no lines for the chapters, because a region is wider than one land. It now leads to each of
  its lands in every chapter.

**The speed of the work.** Until this set a run of the tests took three to eight minutes and a build up to ten, on
the build image on the shared drive. A working copy on the internal disk runs the same tests in 5 seconds and the
build in under 2 (D55). The checks are the same; the place of the files was the whole difference.

**The fresh review before the merge.** A reviewer who had not built the set read it again and named 22 findings, 5 of
them reasons not to merge; every check had passed. 21 rural communes were called cities and towns, because a code that
says "in no cercle" had been read as "urban". The list of the douars decides it now, and the urban population of each of
the 75 provinces and prefectures proves it. Tifinagh names of other places stood on some records, a whole province among
them; a form is now shown only when its consonants agree with a name of the place, and 1,012 units have one instead of
1,131. Bni Chiker was titled "Tangier", an error of the source; 7 labels and their addresses changed. The line of every
unit now names Morocco's administrative division of 2015, also where the line travels without the note on Western Sahara.
The older counts of Wikidata stood under the marker of the census; they are gone from the units until the official files
are read, and each value of a row points to its own source, on the pages of every class. 59 communes and every region, province and
prefecture but one take the point of their seat, six second records of one place joined their unit, and one place whose
point and province disagree has no position. The rules that had no test are in a library with tests, and the checks `places-complete`,
`positions` and `territory` hold them. What waits is in `plan.md`, section 4b. Lesson:
`a-code-is-not-the-word-you-read-into-it`.

**Measures** (after the repairs of the review). 1,726 place records (12 regions, 62 provinces, 13 prefectures, 81
cities, 139 towns, 1,283 other communes, 41 arrondissements, 95 other places); 1,012 units have a Tifinagh name from a
source. The build writes 3,581 pages (6,552 files) from 2,648 records. All 36 checks pass, the new
`places-complete` (target T2) among them; 1,504 tests, of which 1,485 pass and 19 wait for records or files that a later set brings; none fails. (Counted
after the coins were taken out of Set 3 and that state was merged in, decision D63.) Lessons: `start-from-the-list-that-adds-up`,
`a-point-on-the-map-needs-a-second-witness`, and the measurements in `a-shared-disk-stalls-without-warning`.

**Not done in this set.** The 33,189 douars of the census and the villages of the gazetteer; the 58,254 places of
the stored Wikidata that reach no province; the words of the eight doors in Arabic and Tifinagh. A place page
shows its lines for the chapters only where its land has records, which is one land today.

## Phase A · The records of islam.museum (26 December 2026)

**What it was.** The road by which a record of islam.museum stands in this museum: the copy (`im_export.py`), the tool
(`islam-museum.ts`), the check `im`, and the notice "Kept by islam.museum" in the head of the page. The road was proved
on 26 records of Fez, Meknes and the Marinid state, with the 61 sources that they cite.

**What was found.**

- The list of the harvest does not say why a record touches Morocco, and names no commit. The links of the record give
  the reason. The commit was found by comparing every id, label and status of the list with the clone.
- Two thirds of the set (68 of 95) are drafts at islam.museum. A copy would publish them here, so they wait there.
- Four sultans had a record from Wikidata already. They are one record each now, and one old address leads to the new one.

**What went wrong, and was put right.**

- The writer of the lines changed words in every record. A record of islam.museum goes past those rules now.
- A first sentence that was too long stood cut, with "…", as the line under the name. Now there is no line, and the text stands.
- A page number of islam.museum was shown as a "page of the scan", which is true only for the library of this museum.
- The licence of the text stood on the page only when the line under the name was shown. It stands in the notice now.

**Decision.** D73.

## Phase A · Objects, holders and pictures, through every layer (26 December 2026)

**What it was.** The museum had no object and no picture since the coins were taken out (D63). One holder, the
Metropolitan Museum of Art, now goes the whole road: 130 objects, 116 pictures, preview cards, packs, pages, search,
the graph and the plan of the publisher. The modules are complete, so a later holder is a tool, a row and a review.
The harvest inventory of phase A read both hosts of the files (`collectionapi` and `images.metmuseum.org`): neither has
a robots.txt. No request was made for this set.

**The decision** is D71. A tie to Morocco decides, and the page prints it. Of the 625 records of the harvest, 81 name
Morocco as the place of the object, 41 in the title of a picture, and 8 have the culture "Moroccan" and no place; 493
have no tie; 2 are left out by hand.

**What reading and looking found.**
- "The Emperor of Morocco" in one print is an insect, and the man who hunts it is Joseph Banks.
- When the places of the census were merged in, six pictures came in by a wrong tie: "Berger" is a quarter of a town and
  also a shepherd and a surname, and "Saâda" is a commune and also a woman. A small place alone in a title is no tie now.
- A line read "by Probably by A. Chauffy". The words of the source for the part of a maker now stay as they are.
- The line under the name of Jebel Irhoud was, word for word, the line of Wikidata, because the statements give only a
  kind and a country. Only a run of the checks beside the work folder sees that. The museum wrote its own line.
- `npm run prove` failed when its sample met an object page for the first time: the page names a card, and CI has no
  pictures. The files that the index in git names stand in now; a card of no pack still fails.
- The line of the review is written by somebody who looked, so it became the alternative text of the picture.
- Three objects carry Arabic writing that nobody has read yet, and two necklaces may carry some. Their pictures wait for a
  reader.
- Two caricatures and seven studio photographs of people as "types" wait for an account that says what they are
  (`docs/engineering/picture-review.md`: 14 hidden pictures in all).

**A fresh reader then compared every record with the stored file of the Met,** and the set was repaired: the years of the
Met decide a date and its words are printed; a tie is the statement of the Met with its doubt; a printer is no maker; "From"
is no findspot; every page says whose title it prints and why a picture is held back; a picture without a line of the review
gets no record. Two necklaces left, because their culture is doubted. Four printed cards of "types" and nations are hidden too.
After it: 128 objects (81, 41 and 6), 110 pictures shown, 18 hidden.

**Human remains.** Jebel Irhoud has its page, and its picture stands behind the notice: no card, no thumbnail.

**Measures.** 3,931 pages (7,016 files), with the records of islam.museum merged in. All 37 checks pass. 1,566 tests:
1,556 pass, 10 wait, none fails.

## Phase A · The import by manifest, and more documents on the shelf (26 December 2026)

**What it was.** The ground work still brings files, and withdraws some. The tools of the museum listed folders of the
drive, or read one manifest of several, each in its own way. Nothing said what had been imported, so nobody could say what was
new. Now one reader decides which lines are live, each tool leaves a list of the lines that it took, and
`npm run import:plan` compares the two.

**What was found.**
- The manifests are twelve files today and not one. A withdrawal is written in four ways: a flag, a class, a status, a list of its own.
- `harvest_manifest.classified.jsonl` is an older copy of the big manifest with licence classes. Read as a manifest, it
  would have brought back lines that were withdrawn since.
- The book index has a new name with a date. The name stands in one place now, `bookIndex` in `schema/imports.json`.
- The licence sentence and the class of a line do not always agree. "Licence Ouverte" had no class at all.
- The guard of the museum's own requests was a file of the ground work. It is a file of the museum now, with the same
  answers; a test asks both.
- An address of a record that was withdrawn had only two ends: a redirect or a page "not found". It has a third, 410.

**The documents shelf** has 30 documents: articles on the first people, the constitution of 2011, resolutions on Western
Sahara, the census note, the record of the earthquake of 2023, and a table of the World Bank, whose figures are cited by
series and year.

**What went wrong, and was put right.**
- A tool was started with `--help` to read its options. It has none, and it ran: it fetched eleven font files into a folder
  that git ignores. They were removed. Read how a tool takes its arguments before you start it. Both tools that worked
  this way (`fetch-text.py`, `osm_admin_fetch.py`) ask the network only with `--fetch` now; `fetch-cited.py` always had its options and asks unless `--plan` is given, and a test runs `--help` of each under a guard that ends it at the first socket.
- A fresh reader of the branch found that a change of licence on the same bytes went unnoticed, that a cut of a cut of a
  closed file was live, and that the census note was `cc-by` although its holder opens the figures only. All three are repaired.
- The lists then held the rights sentence of each line, and with it would have come the e-mail addresses of librarians. An
  older test failed and showed it. The addresses are taken out, and the check refuses a list that holds one.
- While this was built, the tools of the Met and of Commons came to the main branch and listed folders of the drive. They
  take their files through the live lines now, and a changed file is read again; before, the work file kept the old one.

**Decision.** D75.

## 26 December 2026 · Events, groups, works and subjects, and the floor of a page

The Wikidata tool learned four more classes: 150 events, 12 groups, 2 works and 5 subjects. Most of what the harvest offers stayed out, and the
run says how many of each kind and why (`05-ingest.md`, section 6; decision D72).

**A page must have something to read.** The first build made a page of every battle that has a name and a year. Now a record below the floor
is a row on the page of its town or its state, and an account lifts it again without a run of any tool.

**What the new checks found on their first run.**
- Jebel Irhoud lay in no place of the museum, and nothing on its page said why it is there.
- The lists of the rulers used the year of the day of the build: two builds on two sides of a New Year would have differed.
- 1,023 pages printed Tifinagh without its direction, and five Arabic lines had one bracket of a pair outside.
- The method page promised measured numbers and had none. It has two tables now, from one file.

**What the lists of the harvest are worth.** Of the 4,987 items of the seven lists "must not miss", 922 have no tie in the source at all: the lists
were made by links between pages, and Aristotle and Paris stand in them.

**What a second reader found and 46 checks had not.** 24 battles named Morocco and called the other side "one more party". Every word was
true, and the page took a side. The names were missing in the stored copy, and nobody had asked what a missing name says on contested ground. Now such
a page names both sides or none, and a check holds it. Four battles lacked the standing note because they lay north of the parallel: a battle
takes the flag from its war now. And one name in a list belonged to a person whom the hard block excludes: the words of the entry were clean, the
membership was not. The block reads the statements too.

**A guard that removed history.** The block for organisations of today was made to read more, and it read every language of the source. A Catalan
spelling of the battle of Sagrajas (1086) looks like a name on the list, and the battle left the museum. The commit said "a hit of the rule" and
nobody read which one. Now nothing dated before 1900 can be dropped, the run prints the reason of each hit, and a test asks for the battle.

## 26 December 2026 · The page types are complete

The concept promised more than the pages had: lists of the collection, neighbours, a page of deep time, the stops of a road, a walk.
They are built now, before the harvest fills them. Many wait on invented examples, because the museum has no road, no walk and no door
with three pictures yet (`docs/engineering/20-page-types-built.md` says which).

**What looking at the pages found, and no check had.**
- The years of a chapter ran out of its band in the drawing of deep time. Text in a drawing does not wrap; the build cuts the lines now.
- A date in thousands of years was printed as an exact year: "from 300,000 years ago". It says "c." now.
- A row of the care notice for a land or a door had no effect: the tool gave it to chapters alone. No page was wrong, because no such row exists yet.

**What a test corrected.** The care notice of a door was first built by letting a row name the door by its id. An older test says that a
record with a Wikidata id is named by that id. The rule stayed, and the new code follows it.

**Decision.** D74.

## 26 December 2026: the first deploy, as a production preview

The founder asked for a first version on the public host to test and review, and chose the production preview
(decision D78): the production Worker, bucket folder and host, closed to search engines, with the launch check
printed as a list and not as a stop, and nothing announced.

- The media release `media-packs` was made public. "Media" for production: 385 pictures from 6 packs and the two
  tile archives of the atlas, 391 Class A operations.
- "Deploy production preview", plan only: every step passed; 7,057 files to write, none to delete.
- The deploy: `20261226T170957Z-4416d80`, commit `4416d80`, 7,057 files written, 0 deleted, 3,935 page addresses.
  The smoke test passed all 94 of its checks on `https://morocco.islam.museum`, among them every stylesheet and
  script of the build (26), the atlas and its tiles, the pictures, the text search and the graph Worker's answer
  while the database rests.
- Read by hand afterwards: `robots.txt` closes the whole host; every answer carries `x-robots-tag: noindex,
  nofollow`; the home page, the atlas and the page of Fez look as they do locally; the console holds no error.
- The edge of the zone adds a script tag (`/.webmcp/bridge.js`) to pages and removes their ETag. It is a setting of
  the zone, which is the founder's.

Each further preview run needs the founder's word. The preview workflow and `workers/site/wrangler.preview.toml`
leave the repository at the launch (work order 25).

**The hard block reached a medieval battle.** A rule that a helper had widened dropped the Battle of Sagrajas
(1086) from every list, because a Catalan alias of the battle met a pattern of the list. A reader and the architect
each found it. The rule now reads only the languages that the museum keeps, never drops anything dated before 1900,
and the ingest stops if it would. The lesson: a removal under the hard block is read by a person of the present
case by case, by id, with the reason; a rule that widens it gets a second reader before it runs.

## 26 December 2026, night: the history is rewritten, and phase A ends

**The rewrite.** The founder had decided it ("Rewrite history"). A backup bundle was made and verified; the rewrite ran on a copy; the
copy was read whole against the safety list; then 35 branches and the tag moved in one push, all or nothing. The files of `main` did not
change by a byte. The first reading of the copy started two git processes for each of 3,620 files and had not ended after 40 minutes. The
second read each distinct stretch of text once, in pieces, and ended in 17 seconds, commit messages and file names included. The same
reading of the old history found the rows that had to go: a scan that finds nothing is believed only when it finds what is known to be there.

**A gap in the hard block, found by a colleague.** The ground work saw that a person whose tie to a listed organisation stands only in
words passes a screen of names and links. It keeps a private list of ids. Morocco's ingest knew most of them by its own rule for ties;
14 people of the stored data would have passed. None had a record. The ingest now reads the list, writes nothing of it, and stops
without it. The sister museum added that the opening of an article finds people whom no link finds; that became a rule of order 04.

**The review found more.** A fresh reader showed that the import of islam.museum's records did not ask for the ids, and that a reader's tool
could print one. No listed person was in the copy, so no record changed. The same evening a table of the museum's own turned out to mark five
ids as left out by the hard block, two of them people. It protected nothing that the rule for ties did not, and it said in public what must not
be said. It is gone, and a test fails when such a row returns.

**Decision.** D79.

**A second rewrite.** The founder read of the five ids and had them taken out of the history too. The tools of the first rewrite were there, so
it took one pass: 483 commits, two files, 15 branches, one push. Every branch was compared with the old one commit by commit before it.

## 27 December 2026: phase B begins, and "Morocco today" gets its papers (work order 00)

The first import of phase B compared every line of the harvest manifests with what the records stand on. One tool had something new: the
documents shelf. Of the 107 files that the ground work had fetched for "Morocco today", 91 are now sources with pages: 51 papers of the
United Nations, the Constitution and the Family Code in the official gazette, the laws on the regions, the final report of the
Equity and Reconciliation Commission, reports of the human rights council and of the Court of Accounts, two of the census of 2004, one decision of the
African Union, and five pages with royal speeches. The shelf went from 30 documents to 121, and no earlier record changed.

**Seventeen of them are scans.** The museum reads no scan itself. The shelf now takes the pages that the ground work read by machine, says so on
the page of the source, and stops when there is no reading.

**A date has to be printed.** The tool looks for the date of each document on the page that prints it. The new papers print theirs in Arabic,
in figures, or on the last page of a book as the year of its legal deposit, so the tool learnt those forms and the list can name the page. Two
speeches and two reports print no date, and their records have none.

**Fourteen files wait.** Some Arabic PDFs hold a text that is not what the page shows: one turns "2014" into "4102". They are not on the shelf, and the
ground work has been asked for a machine reading. The first questions of phase B are in `docs/work-orders/QUESTIONS.md`.

## 27 December 2026: every village of the census (work order 01)

The census of 2024 lists 33,189 douars in 1,279 rural communes. Each is now a line on the page of its commune, with its name in Arabic and its
count of people, and each is found by the search: a visitor who types the name of a hamlet of twelve people comes to its line. 1,241 of them have
a page, because the stored Wikidata gives them a position and an English name.

**What decides a page.** The commune and the Arabic name join a line to an entity. The fraction, or the count of people, tells two lines of one
name apart. Then the English label must be the name of the census too: 34 labels were another name ("Aït Aazimène" for بني عزيمان), and
those douars stay lines. Two points lay 71 and 196 km from the commune. The probe of the work order had counted 1,121; it asked the
Arabic label alone, and the tool also reads the other Arabic names of an entity.

**What went wrong.** A village called Ajdir took the old address of the town of Ajdir, which leads to Aknoul: the registry did not know the list of
old addresses, and does now. A rule that tied Merzouga to a line of its name was written and taken out: the only line with just that name is
a hamlet somewhere else.

**What is uneven.** 1,009 of the 1,181 pages lie in the region Tangier-Tetouan-Al Hoceima. The source has positions there and few elsewhere. The lines
cover the whole country.

**What the fresh review found.** A reader who had no part in the work read the first version, which had 1,241 pages. Some villages had the
English name of another village, because one consonant could differ; the rule is strict now, and the pairs that it judges wrongly stand in
`schema/douar-names.json` with a reader's judgment. Nine records stood on an entity that gives another count for 2024. On a phone, the atlas hid the
villages of a chosen land. The list of a commune left out the douars that have a page. All five were repaired, and 65 addresses of the first
version lead on to the new page or to the commune.

**What the repairs broke.** They were merged before a build or a test had run, and `main` was red: the check `places-complete` refused 15 villages
that the tool had let in. The tool read the reader's judgments and the check did not (lesson `two-places-that-decide-one-thing-drift-apart`).
The check reads the same rows now, each for one label and one name only; a pair that the reader called two names fails.

## 27 December 2026: the records of islam.museum (work order 02, first run)

Every published record of islam.museum that names a place, a state or a person of this museum stands here now, unchanged, with a link to its
page there: 249 in place of 87. They are 63 people, two events, one building and the 183 sources that they cite. Among the people are al-Qadi Iyad, Leo Africanus,
Ma al-'Aynayn and Moulay Ismail. Seven are one record with a record of Wikidata, so nobody has two pages.

**What stays out, and why.** 206 records that fit are drafts at islam.museum. 39 people are tied to a place here only by a link that islam.museum itself
doubts: many were read out of a name, because a man whose teacher was called al-Fasi need not have seen Fez. One published record calls itself a
draft. Three were read and left out by hand; one of them is a second record of one caliph.

**What went wrong.** The new test of the whole import expected that a person drops out when the record is only linked to somebody who is left out. The rule, with a test of its
own, says that the link goes and the record stays; the test holds that now. The check of the documents shelf took a paper that
islam.museum owns for one of the shelf's own; it reads the owner now.

**What the fresh review found.** A reader who had no part in the work read all 67 people, events and buildings with green checks beside them. The copying was
right; what this museum adds by rule was not always. A king was introduced as "Born in Fez", and a ruler who fell in a battle outside Marrakesh as "Died
in Marrakech". The links that islam.museum calls "medium" stood without that word. Two texts name Western Sahara and had no standing note. One man
was the brother of a father and of his son, and a mosque of 808 was founded by a man who died in 791. The text of a living person told of a trial; that record
does not stand here. Each fault is repaired, and where a check can see one, the check now looks: `lives` for the founder, the brother and the trial, `territory` for the words.

## 27 December 2026: the library (work order 08)

The first leaves of 498 scans were looked at, for 383 of the 830 books and volumes. 202 of them say something that the catalogue does not say, or that it has wrong:
an author, an editor, a year, a volume. "Volume 18" of the memoirs of the last Zirid ruler of Granada was the number of a series. The journal volume "of 1907" is
a number of September 1904. The commentary on a poem stood under the poet's name.

109 records of people, places, events and buildings have the pages of the open books that name them, at most eight, one for each book; the 89 of them that have a page of their own show them there, under "In the library".
42 papers came to the shelf of documents, among them articles on the first people of Morocco and official texts; it holds 162 papers and one table.

**What went wrong.** A name on a page is not yet the person or the place. The first run gave Nador a mountain in Algeria, a stream near Algiers and half of the Spanish
word "governador"; the "Mohammed V" of a poem is the Ottoman sultan. 63 pairs of a record and a book are left out by hand after reading the page. "Description de l'Afrique" is
also the title of al-Bakri's book, so that title is not searched; the rule said so, and the code had never applied it to works.

**What a reprint does.** 40 volumes of the Revue africaine and three other records show later reprints that still print the first year. The first repair gave them no year or the wrong one. They keep the year of the first print
now, and the page says that the scan shows a later reprint and whose.

**What the fresh reader found.** One work stood in one list three times, in three editions: a list of works now names them. A second title page, on leaf 415 of one scan, gave the
year 1911 that the first repair had taken away. About a hundred records still had the town inside the name of the publisher, though the plan called that done.

**What waits.** 447 records have no look at their title page yet: that is round 2, order 23. 145 volumes that the ground work has read are not in its index yet.
Two treaties of the shelf are scans without text.

## 27 December 2026: requests and research data (work order 09)

24 sets of open research data lay on the drive, and each has one written answer now. An article in Spanish on the medieval sites of the eastern Rif stands on
the shelf of documents. The lists of a research project on Arab-Andalusian music are a source record, ready for the account that needs them. Four sets are links that wait for
a page. 18 are not used: six speak of living people, their voices, their bodies or their households, and twelve fit no page of the museum.

The three resolutions of the United Nations that came by request were read in full beside their files. The transcription of resolution 380 has two slips and probably a third, and a later paper on the shelf quotes one
phrase of it in other words; its record says so. The
mission's list of reports gives another day than the report prints for four of its ten reports, so the museum cites the list for the numbers only.

A fresh reader found that the new article could not be built: its journal prints the year between the volume and the pages, and its day in figures. The
first run had stopped there and its last command had still ended well, so the run looked green. The check reads both forms now.

**What was slow.** The shelf step read 8,000 small files one after another from a slow drive and took twelve minutes. It reads four documents at a time now.

## 27 December 2026: states and dynasties (work order 03)

The museum had four states. It has 27 now, from the Kingdom of Mauretania to the Kingdom of Morocco. The rulers of the seven great states stand in the order of their rules, and
so do the emirs of Nekor and of Sijilmassa. The list that the work began from has 123 items; more than half of them are tribes and families. Each one is a record or has its
reason in a row.

**What went wrong.** France, Spain and England got a record because they ruled a part of this ground. At once their wars came in as events, and almanacs printed in Paris came in as objects. A power abroad
ties nothing now.

**The step from one ruler to the next.** All rulers stood in one line by their years. When two states ruled side by side, an Almohad caliph led to a Marinid emir and back, and "Earlier" on the page of Mohammed V led
to Abd el-Krim. Each state has its own line now.

**One entity, two sultans.** The entity of the sultan of 1362 also carried the rule of 1358. Two books on the shelf have no such sultan in 1358, so that statement is left out, with the pages.

**The printed list.** Six lists were compared with Stanley Lane-Poole's tables of 1894, from the images of the pages. The differences stand in `QUESTIONS.md`, and no record was changed to follow the book.

**The fresh reader** read every state, every ruler, their pages and the events of the Western Sahara war, and named 22 points. The page of the rulers had put a gap after the reigning king. The page of the Idrisids led on to
the Kingdom of England, because the states stood in one line by their first years. The page of the kingdom did not say where the sultans before 1956 are. These are repaired, and so are the words about seats, about three sultans who
began in one year, and about five rulers whose sources do not agree on the end of their lives. What rests on the words of a source is entry 19 of `QUESTIONS.md`.

**What waits.** Four entities stand for the state of the 'Alawi sultans, and they do not agree about its years. Until the founder answers, the sultans stand under their office.

## 27 December 2026: people (work order 04)

The museum had about 160 people. It has 5,236 now. A person comes in by a birth, a death, a grave or work in a place of the museum, by an office of one
of its states, by a work or a group of the museum, or by a must-not-miss list. Two people of every three have no date of death in the source. For
them the page tells an office, a work or a record in sport or the arts, and nothing of a private life.

**Who has no page.** 1,951 people have a tie and no second text that was read. 295 have no English label, and 219 who may be living have no public office, work or record in the source. The
counts are written by the tool; the names stay in the work folder.

**What went wrong.** The first samples had people whose only tie was a citizenship, and offices told in the words of Wikidata. The rules were repaired, not the rows. A mosque of about 1600 had a
patron who died in 1540, and a building begun outside a life names no founder now.

**One person, two pages.** Nine people stood twice, once from islam.museum and once from Wikidata. Two pairs stayed apart because a third person had a like name and near years, and two because one source says
"mystic" where the other says "Sufi". The rules are repaired. The other five are joined by hand, each with its evidence. Leo Africanus is one of them: islam.museum has him die about 1554, and Wikidata some time from
1527 to 1555. islam.museum itself had the historian al-Nasiri twice, and a book of al-Qadi Iyad stood twice.

**What waits.** The stored Wikidata is modern: 4,426 of the people belong to the last two chapters. The first three chapters and "After Rome" have nobody. 34 of the 126 people of the checklist have no
record; work order 23 has the list. The chronicles of the library were not searched for more names.

**The fresh reader** read the pages and named faults that no check had seen. Offices stood in the order of the source, so a minister was told first as a member of a party; they stand by rank now. The first
sentence of an article alone was read for a word of a crime or a trial; the whole opening is read now for a person who may be living, and 19 people stay by hand, each with its reason. Some words of the source
were wrong in English and have a row in `schema/values.json`.

**The second reading, of all 5,242 records,** found nine faults, and each was repaired at its source. Four footballers stood twice under two spellings. A historian of the nineteenth century stood once from each museum. A
mother was the daughter of her son. The guard of the living knew no seat in a parliament and gave 62 people their trade in place of their office. One text of islam.museum tells of convictions of a living person: a record
of that museum is never changed here (decision D73), so it stays there, and the page here is made from Wikidata.

**What the reader found and the source does not repair.** At least eight people have died, by the opening of an article, and Wikidata has no date of death: their pages give the birth alone. A person with an office of the Sahrawi Arab
Democratic Republic has it among the facts and not in the line under the name (entry 20 of `QUESTIONS.md`). The lines of Ibn Tumart, Fatima al-Fihriya and Maysara wait for the accounts of work orders 16 and 17.

## 27 December 2026: the land under the atlas (work order 13)

The atlas had ground for a proof alone: the whole land to zoom 7, and a box around Fez and Meknes to zoom 10. It has the whole frame to zoom 11 now, in the light and in the dark theme: 14,241 tiles in each
archive. The estimate was 6.7 hours; the run took two and a quarter.

**What was looked at.** 80 views of the built atlas, in both themes, by the builder and then by a fresh helper who had no part in the work. Neither found a fault in the ground: no seam, no hole, no tile of the wrong theme.
The helper named three things in the lines that lie on the ground, which the tiles do not draw. The river Sous makes a hook beside its mouth near Inezgane from zoom 9 on, the Sebou runs in
straight pieces at zoom 11, and the coast of Spain is coarse. The lines come from Natural Earth, which is drawn for smaller scales.

## 27 December 2026: the first start of the graph sync

The founder started the sync, and it stopped at its first step: it could not find the package that turns Markdown into HTML. The job installs no package, because it holds the secrets of
the database. The sync reads the stories, and the file of the stories had begun to use the file that writes Markdown. A test holds the rule, but it followed the imports of the checks and not those of the sync.

The part of a written text that needs no package has a file of its own now (`site/lib/written.ts`), and the test follows the sync too. The job still installs nothing.

## 27 December 2026: the monuments and the protected sites (work order 05)

The museum had 44 monuments and has 1,414. 661 of them are mosques, because the stored Wikidata has many mosques and few granaries, markets and houses. 136 have a date and 695 a point on the map.

**The lists of the Ministry of Culture.** The ten files hold 611 rows, in Arabic, and most sites have no name in Latin letters there. A row is joined to a record only with evidence: 87 by hand, 36 through a second list with
French names, 19 by the name itself. 453 stand on the page of their province, in Arabic, as the list has them, and 16 are procedures that were still open. The licence of the files asks for the same terms for what is made
from them. So the protection is a layer of its own beside the CC0 data, with its own file, and a page that shows it names the list.

**What the lists get wrong.** Some numbers and dates stand reversed or one row too low, and one row can hold several acts. The tool repairs what the row itself proves, and a test holds each case. The Souira Qedima stands in two
lists, under Safi and under Essaouira: it is one record.

**What the fresh reader found.** Fourteen buildings that stood twice under two names or two spellings, three private homes, a kind that the source has too wide, sites in the wrong province because the
nearest town lies across a border, and labels with the code of an apostrophe in them. Each has a row with its reason in the files of the schema, or a rule with a test.

**What is not done.** Five museums stand in historic buildings, and the pages do not tie the two yet: Dar Batha, Dar Si Said, Dar Jamai, Dar el Bacha and Bab el-Okla. The burial place of al-Suhayli waits for a source. Entries 23 to 26 of
`QUESTIONS.md` have the open choices.

## 27 December 2026: the ancient places and the inscriptions (work order 07)

The museum has 119 more ancient places and its first 293 inscriptions. The places come from Pleiades, the inscriptions from the database of Heidelberg.

**The places.** The frame around the museum holds 329 rows of Pleiades. Ten are places that the museum had, and they carry the id of Pleiades now. 119 are records, and each says which commune it lies near. 84 built places are left
out, most of them because they lie in Spain or Algeria. Peoples and roads make no place: 17 and 22 rows wait as leads. Three places lie in Ceuta and Melilla and wait for the three sentences on the status of the two towns.

**The inscriptions.** 274 stand at the place of their find, 156 of them at Volubilis. 19 name no place that the museum can hold with certainty, and the tool gives the reason for each. The text keeps the marks of its editors, and beside it
stands the reading with the letters that they supply. Only 40 have a date in the source.

**A licence for data.** Both sources ask for credit, and Heidelberg asks for the same terms for what is made from its rows. The records say so, and the page prints the credit.

**Five museums and their buildings.** Order 05 left them open. Dar Batha, Dar Si Said, Dar Jamai, Dar el Bacha and Bab el-Okla each have the tie to the museum inside now. On the way the address of a museum of
the list proved to hang on the order of the rows. It comes from the name and the town alone now, and a test holds it.

**What two readers found.** Two fresh readers compared every inscription and every place with its row in the source. Most faults were in the tool, and it was repaired there:
the marks of a name that was chiselled out in antiquity were lost, the literature lost pages and additions, a full date lost its day, and a place near a town read "Found near" without the town. Lemnis went out: by the borders of
Natural Earth its point lies in Algeria. The point of Sidi Hassine lies about 100 km south of the square of the atlas that its own source names, and its page says so.

## 27 December 2026: the events, the votes and the figures of today (work order 06)

Most events, groups, works and subjects stood on `main` since decision D72. This order adds what was missing: four records of the register, two earthquakes with the data of their catalogue, a table of 16 votes, and five figures of the World Bank.

**The register.** The rising in the Rif of 1958, the army of the Abid al-Bukhari, the battle of Tondibi and the expedition to Songhay are records now. The expedition is written by hand from three books of the shelf, because the stored Wikidata has the battle alone.
Two sources give two days for that battle, and each record keeps the day of its own.

**The earthquakes.** Agadir and Al Haouz have their point, strength, depth and time from the catalogue of the USGS. The time is universal time, as the catalogue gives it. In local time the first shock of 1960 may fall on another day, and no source on the shelf settles it.

**The votes.** Each of the 16 rows was written by hand from a page that was read, with its words. A vote that no page of the shelf tells has no row: the referendums of 1980 and 1995 and the elections of 1993, 1997 and 2002 wait.

**The figures.** Each of the five series gives its first and its newest year with a value. Adult literacy ends in 2014, and the page says so.

## 27 December 2026: the objects of seven more museums (work order 10)

The museum had objects of one holder. It has 372 more now, from seven: Minneapolis 204, Washington 68, Chicago 42, Cleveland 32, Princeton 17, Berlin 8 and Baltimore 1.

**What ties an object.** A word that a search found is no tie. Each object is here because a field of its own record names a place, a maker or an issuer of Morocco, or because the title of a picture names a place there. The line on the page says which.
Cleveland has no field for a place: its place stands in the culture, and the tool reads it there. The eight coins of Berlin are denarii of Juba II, tied by the ruler in whose name they were struck.

**Old spellings.** The holders write "Tangiers", "Tetuan" and "Xauen". These old forms are names of the places now, marked as old. They tied more prints and paintings than the order had counted, and one painting of the Walters Art Museum in Baltimore, which had
stood in the list of holders that give nothing. It has a tool of its own now.

**What stays out.** Of the rows of the first six holders, 150 have no tie and 11 have a wrong one, each with its reason: "Rabat-joie" is a killjoy and not a city. Photographs whose captions name Tangier in passing and were taken in Paris, Venice or New York are out, and so are three that show or
tell the private life of a named person.

**What two readers found.** Two fresh readers compared every record of the first six holders with the stored files, and read 50 of the rows left out. The faults were repaired in the tools. Nine rows that no rule ties are leads, and entry 36 of
`docs/work-orders/QUESTIONS.md` names them.

**Pictures.** 53 pictures wait for the review of order 12: 32 of Cleveland, 16 of Berlin and 5 of Washington. Chicago, Minneapolis and Baltimore came without pictures, and nothing is copied from Princeton.

## 27 December 2026: the roads (work order 14)

**The Roman roads of Tingitana.** One route with 28 stretches, from 56 of the 109 segments that the atlas Itiner-e has in and around Morocco. Of the others, 25 are sea lanes, 25 lie east of 1.95° west, 2 cross that line, and one is the rest of a stretch that crosses it. The longest
of those left out is a hypothetical road of 431 km from Volubilis to Numerus Syrorum. Each row has its two ends, its length, the word of the source for how sure it is, and the literature where the source names some.

**What the length means.** A fresh reader compared every row with the source. Three lines stood there two times and were counted twice. Worse, the atlas gives a piece of way that two roads share to one of them only: the line called Thamusida to Volubilis
reaches neither. Its 38.6 km would have passed for the way between two places that lie 91 km apart. Such a row now says which end it does not reach.

**A near place is not yet the right one.** The rule joined an end to any listed place within two kilometres. The Sidi Moussa end of one road would then have led to Bou Rebaa. An end now needs the name as well, and 12 have a record.

**The medieval routes.** The gazetteer al-Thurayya gives no source for a single route, so a route is a line on the page of a place and no road of its own. A place joins a record only when the Arabic name fits and it lies within 10 kilometres. Six do: Fez, Tangier,
Taza, Sijilmasa, Basra and Volubilis. The monument of Basra has no page yet, so five pages show the ways. The first run had joined Walila to the commune of Oualili, which has the same name and lies around the ruins; communes are out of the choice now.

**The crossings wait.** A reader opened the pages of al-Bakri, al-Idrisi, Ibn Battuta, Foucauld and Lenz and found twelve ways, stop by stop. The order lets nobody write them before an answer. They stand in entry 38 of the questions.

## 27 December 2026: the second run of the records of islam.museum, and the dates (work orders 02 and 15)

**330 records, against 249.** After the states, the people and the monuments had come, more records of islam.museum name something here. They came with the runs of the orders between, a few at a time. A fresh reader then read
them as one set, 34 new records with their pages and 52 changed ones, and compared them with the original.

**What the reader found.** No wrong identity, no person twice, and no word of islam.museum changed. But the museum's own additions had faults. A sultan who died in 1790 lay in a palace of 1864, and a caliph died in Oujda although the text on his page says Tlemcen.
A sheikh who proclaimed himself sultan in 1912 stood in the century before. Rules hold the first and the last kind now, and rows by hand the others.

**The sources of living people.** The museum tells of a living person an office, a work, sport or the arts. The pages of their sources told more: faith, family, accusations. Such a source stands here with its name and address alone (decision D73, point 8).

**1 January.** Thirty-five dates lay on that day, where chance gives about eight. A registry that knows the year of a birth and no day writes it so. A birth, a work or an old death on 1 January by Wikidata is a date of its year now, and the note says what the source gives.
An event keeps its day: the battle of Castillejos was fought on 1 January 1860.

**A wrong point.** Volubilis stood 3.7 km south of its ruins. It has the point of Pleiades now.

## 27 December 2026: the Turns, who governed where in each chapter (work order 15)

**What stands there now.** Nineteen of the 21 chapters have statements on who held which land, 245 in all, each with its page. The first two chapters wait for articles that the library does not hold.

**What two readers found.** They opened the pages behind the statements. Of 84 that the first one read, 62 were right and 22 had a fault; of 154 that the second one read, 134 were right and 20 had one. All were repaired.

**The chapters since 1912.** From 1912 to 1956 the map marks seats of government alone, and words with their pages tell of the zones. A filled square would have given a land to a protecting power (entry 44 of the questions).

## 27 December 2026: the first accounts of chapters, lands, doors, states and rulers (work order 16)

**Who wrote and who read.** A language model wrote the texts, several copies of it at a time. For each text another one, which had not seen it being written, opened every cited page and compared. The writer repaired, and the reader looked again.

**What the readers found.** Few sentences were wrong. More were a shade too strong: a report told as a fact, one region made into a whole country, a town that "never" did a thing. The commonest hard fault was softness. A chronicle says that a king had a family
killed, and the text said that they were "seized". A sentence in the passive hid who did the killing. The readers were told to look for this, and it is why the texts say plainly what the pages say.

**A repair makes new faults.** A sentence put between another sentence and its marker takes the marker away from it. Nearly every second look found one. A pronoun loses its noun in the same way: "he" becomes the wrong king.

**Dates in a scan.** Two years in the chapter of the Idrisids came from the machine-read text, which had an 8 for a 3. The reader who had given them looked at the picture of the page in the second round and took them back.

**A house with too many sons.** The chronicles make four men of the Marinid house grandsons where the stored Wikidata makes them sons, and brothers of their own uncles. Those statements went out of use, each with its page.

**A flag without its words.** The records of islam.museum that are joined with an entity of Wikidata took over the flag of the care notice and not its kinds, and the build stopped. The kinds come with the flag now, and a test holds it.

**Records that the pages correct.** Statements of the stored Wikidata went out of use on the evidence of cited pages, eight of them outside that house: the mosque of Bab Doukkala is of 1557, not 1586; the Spanish protectorate begins with the convention of 27 November 1912; Muhammad al-Nasir died in Marrakesh and not in Rabat.

## 27 December 2026: the 'Alawi rulers, towns, regions, provinces, monuments, events and scholars (work orders 16 and 17)

**The page says more than the text.** The same fault came back in every class. A text on a gate gave its stones and its date, and passed over the line of the same page on people who were killed or sold there. The readers got one more question: what does the cited page say that the text leaves out?

**No name of a victim.** The report of the truth commission names people who were shot. One name had come into the marker of a citation, where nobody looks. The museum says how a person died and gives no name, and that holds for the markers too.

**Two answers to one date.** For several monuments no page that was read prints the year of the record. The text says so and does not repeat the year as if a page had it.

**A false charge.** A text laid home-made explosives on "young people" of a town. The report that it cited says that unknown persons threw them. The second reader opened the page, and the sentence never reached the museum. It is the best reason for the second reader that this work has given.

**Both sides of a war.** The page on the war in Western Sahara counted the prisoners of one side only, and the breaches of the ceasefire too. Each sentence was true, and the page leaned. Now a sentence on one side has its counterpart where the library has a page for it, and where it has none, the text says that the count is missing.

**Who is "he"?** A sentence pasted between two others takes the pronoun away from the second. After the repairs a reader went through the texts for this alone and found it in nearly every one.

**A life corrected from a book.** Five people had a day of death that the page of a chronicle or of a study contradicts. The table of corrections took such dates for states, events and monuments; now it takes them for a person of the past, and never for one who may be living.

**A date in two places.** The account of Ali of Morocco gave the museum's record as its source for a death in Fez. The record now leaves the date and place open. The account names Wikidata and gives the later evidence from al-Nasiri. The account of Muhammad IV likewise names Wikidata for the date that differs from the one in the record.
