# Phase A and phase B

On 26 December 2026 the founder split the rest of the build in two.

- **Phase A** is the work that needs judgment, design or architecture. Claude Fable 5.2 does it, in this
  session. Where a step of phase A is mechanical (a merge, a long run, a bulk change, an ingest tool after its
  shape is decided), a helper on a lower model does it from a full brief, and the builder checks the report
  against the files.
- **Phase B** is the bulk work. A lower model does it later by following the work orders in
  `docs/work-orders/`, in the order that `docs/HANDOFF-PHASE-B.md` gives.

Phase A ends with a checkpoint: everything merged through pull requests, one message to the founder (phase A is
complete; what is in place; how many work orders; the line to paste after the model is switched), and then a stop.
No bulk work starts before the founder switches the model.

The rules of the commission hold in both phases: no agent deploys anything; the hard block; no Qur'an text and no
honorific typed; no picture of a prophet or a Companion; robots.txt and the licences, with the closed hosts of
decision D63; no original book or PDF in the repository; English first; this museum's own subdomain, Worker,
bucket folder and graph instance.

## What phase A must deliver

Read this list after every compaction. A line is ticked only when a tool result shows it.

### 1. The sets in work, landed

- [x] Set 3 merged (pull request 7, `999d2f6` on `main`): the library repairs joined, decisions D65 and D66.
- [x] Set 4 merged (pull request 10, `fe37e62` on `main`): the census spine; the units of OpenStreetMap through the Overpass API
      (D64); a fresh review.

### 2. Architecture, settled and written

- [x] The harvest helper asks the robots.txt of each address before a request; the closed list and the list of
      published APIs are its only exceptions. A helper of phase B needs no judgment to fetch. (Pull request 8, D69.)
- [ ] The shape of every class, with one real record of each through ingest, page, search, map and graph:
      event, route, group, object, holder, media, work, topic, story, and a record copied from islam.museum.
      (Period, state, land, place, door, monument, person and source have records since Sets 3 and 4.)
- [ ] The tie-to-Morocco rule, the floor of a page (T6) and the name guard: complete, with tests.
- [ ] Pictures: one open picture through derive, card, pack and review; the notice for human remains; the list
      of what is never shown.
- [ ] Maps: the atlas with the terrain in both themes for one region; the rule for a boundary line; one road
      with its stops.
- [ ] The graph: the projection under the limits of the free instance, and the number that the sync asks for.
- [ ] Deploy: the workflows as they will run, and the runbook for the founder with every question asked once.
- [ ] Every acceptance target T1 to T20 has its check, or a line that says why not yet.

### 3. Design and structure

- [ ] Every page type exists, built and checked, with at least one real example: the home page, the seven
      halls, Find your place, the Turns, a chapter, a land, a crossing of land and chapter, a door, each record
      class, the calendar pages, a story with its show, a walk, the search, the connections, the library with a
      scan, the legal and method pages.
- [ ] The design pass on the key screens, from a phone to a projector, in both themes.

### 4. The editorial frames

- [ ] `docs/editorial/`: who speaks, which perspectives, which sources, which words, for the Sahara, the
      colonial time, the Amazigh, Jewish and Andalusi strands, painful history, human remains, faith, living
      people and the hard block.
- [x] The perspectives card as a part of a page, with its data shape and its check. (Pull request 13, D67.)
- [ ] One finished, cited page for each kind of frame.

### 5. The work orders and the handoff

- [ ] `docs/work-orders/`: one brief for each remaining task, with inputs, output shape, commands, checks,
      done-criteria, an example from the slice, and what to stop and ask about. No brief leaves a decision open.
- [ ] `docs/HANDOFF-PHASE-B.md`: the state of every set, the order of the work orders, the rules, how to land
      work, what comes back to Fable, and the line to paste.

## State of the work (kept current; newest first)

- **26 Dec, night: phase A is complete.** Pull request 30 (the private list of the hard block) and this branch are the last two. The history of
  the repository was rewritten (D79). The state of every set, with its numbers, stands in `docs/HANDOFF-PHASE-B.md`, section 2.
  The last steps of phase A (the rewrite, pull request 30, the handoff's sections 2 and 8) were done by Claude Opus 5.6, after the
  founder switched the model; everything before them by Claude Fable 5.2 and its helpers.

- **26 Dec, evening.** `main` is at `9b4b07b`. Merged since the entry below, each through its pull request: the documents shelf (9),
  the comparison with the sister museum (11), Set 4 (10), the records of islam.museum (12), the perspectives card (13), the
  objects and the media tools (14), the preview deploy (16), the atlas (15), the classes (19), the hard block for the old copies (20),
  the import by manifest (18), the example accounts (21), the checks (17), two accounts with a care row for a chapter (23), the engine
  repairs (22 and 25), the importer follow-up with the strict licence reader (24), the tools (26), the page types (27), the wider
  safety check with the source rules (28) and the picture importer (29). Nothing of phase A's code is open. In work: this branch,
  `phase-a`, with the documents. The state of each point stands in the lists `docs/work-orders/_phase-a-builds*.md`.
- **26 Dec, afternoon.** `main` is at `6c853b7`: Set 3 (pull request 7) and the harvest guard (pull request 8,
  decision D69). Branches in work, each in its own worktree beside the working clone:
  - `set-04-places` (`int-set-04`): the repairs of the fresh review are pushed; nine open points were decided
    (a wide unit stands at its seat; doubles by the same words; the kind `archaeological-site`; witnesses that
    disagree). Then `main` is merged in, the pull request opened, CI read, and the set merged.
  - `phase-a-cards` (`int-cards`): the perspectives card, the checks `voice`, `care`, `perspectives`, document
    17, decision D67. Two hits of `voice` ("rebels" on the method and sources pages) are reworded at the merge.
  - `phase-a-atlas` (`int-atlas`): the atlas with the terrain of one region (decision D68).
  - `phase-a-documents` (`int-docs`): the documents shelf (decision D70), with fourteen documents of the United
    Nations and the Court that a helper could fetch.
  - `phase-a` (`int-phase-a`): the documents of phase A (this file, `docs/editorial/`, `18-page-types.md`,
    `19-source-shapes.md`, `docs/work-orders/`).
- **Order of the merges into `main`** (as planned that afternoon; the entry above says what is merged): Set 4; then cards, atlas and
  documents, each after `main` is merged into it; then `phase-a`. Then the class examples (helpers, from `19-source-shapes.md`): Wikidata classes with the
  tie and the floor; objects with pictures and the media tools; the records of islam.museum; the page types of
  `18-page-types.md`. Then the example pages of the frames, the work orders, the handoff.
- **The official documents on Western Sahara.** The hosts of the United Nations that hold the resolutions, and
  the PDFs of the Court, refuse automated requests or put a bot check before them. Nothing was forced. The
  founder is asked once to save the files in a browser (the list is in the runbook's questions). The page of
  phase A stands on the reports of the Secretary-General, resolution 2602 and the Court's own overview, and
  says so. The mission of the United Nations ended its work on 1 November 2026 (the statement of the
  Secretary-General's spokesperson of 31 October 2026 is on the shelf): no page says that it "is" deployed.

## Where the work is done

The working clone is on the internal disk since 26 December (the drive is shared, and git stalled there):
`/private/tmp/claude-501/s/353991817364/scratchpad/repo-int`, with one git worktree for each branch beside it
(`int-set-04`, `int-phase-a`). A restart can clear that folder, so every finished step is pushed. A new clone is
`git clone https://github.com/amado2k5/morocco-museum.git`, then `npm ci`. The work data stays on the build image
(`/Volumes/morocco-build/work`), and the harvest on the LaCie drive, read only.

## Egypt's handover, point by point (26 December 2026)

The founder asked for a check against `/Volumes/LaCie/country-museums/egypt-handover-NEW-COUNTRY-MUSEUM.md`.
"Done" was read from the code on the day; "phase A" is a line of the list above; "work order" names the brief.

| Point | State | Where |
|---|---|---|
| 1. The Worker judges the age of its own edge copies | Done | `workers/site/src/handler.js`, `EDGE_TIME` (decision D14) |
| 2. One configuration, tested; no key outside `morocco/` | Done | `tests/deploy/guard.test.js` (the folder, the two buckets, the Worker names, the graph Workers' own counters, the workflows) |
| 3. The page head is final before the first deploy | Phase A | Cards are JPEG, 1200 × 630, none for human remains; the privacy page names `/.webmcp/bridge.js`. The preloads and the layout of the name plate are done (D74) |
| 4. The shared allowance of R2 writes | Phase A | The publisher plans and refuses above `max_writes`; the runbook gets the shared million and the write cost of each kind of deploy (list 2, deploy) |
| 5. The smoke test tests all that the site promises; a second deploy; media, graph, site; `announce_all`; no delete of media | Done, and phase A | `tools/deploy/smoke-parts.mjs` compares every stylesheet and script; `06-hosting-and-deploy.md` has the order and `announce_all`; the publishers never delete. The planned small second deploy goes into the runbook |
| 6. Records: fixed order, ids against the published version, the same person, aliases, offices against the life, museums by place, title pages, the count before 1800 | Done in part, and work orders | Order: `05-ingest.md`. Ids: check `addresses`. Aliases: `schema/names-guard.json`. Offices: check `lives`. The others are steps of the work orders for people, objects and the library |
| 7. A second reader for sensitive pages; a flag's check on other data; picture review before cards | Work orders, and phase A | Decision D65, point 5; `docs/editorial/frames.md`; every writing brief ends with a fresh reader. The independent check of each flag is a line of list 2 |
| 8. Three states of a filled page; a slow network; 740 × 360 and 844 × 390; a Worker exports only its handlers | Done | `tools/check/browser.ts` (14 sizes, the slow network, the empty answer); `workers/*/src/index.js` |
| 9. One build at a time; no only copy on a memory disk; the Playwright switch; a scratch folder for each helper; robots.txt for single pages | Done, and phase A | Lessons `a-shared-disk-stalls-without-warning`, `an-installer-cleans-a-shared-cache`; every step is pushed. The robots.txt rule for a single page is part of the harvest helper (list 2) and of every brief |
| 10. islam.museum's clean-up script protects `morocco/` | Done | islam.museum's pull request 11996; the door itself is work order 26, after the launch, on the founder's yes of that day |
| 11. The gap in the list of blocked organisations; a movement whose legal status changed | To ask | `plan.md`, section 5; asked with the runbook |

## Who harvests (the founder, 26 December 2026)

The ground-work session harvests and reads (OCR); this session ingests, writes and builds. The rules are in
`/Volumes/LaCie/country-museums/HARVEST-STATUS.md` and in `19-source-shapes.md`, section 6; a request is a message to `ground-work`.

- The museum holds no record, picture or text from the American Numismatic Society or from the Smithsonian's
  picture host (searched in `data/` and `content/` of `main`, Set 4 and the cards branch: no file). The names
  stand only in the list of closed hosts, its tests, the decision, the lesson and the journal, and in the
  repository's old copy of the ground work's manifest and catalogue.
- Done: the import by manifest (D75, pull request 18: one reader of live lines, the lists in `data/_imports/`, `import:plan`,
  `import:new`, the check `imports`, the list of gone addresses). Work order 00 uses it.
- Open: the repository's folders `manifests/`, `catalogue/`, `sources-raw/` and `scripts/` are copies of the
  ground work's from the first day (the manifest in git has fewer lines than the one on the drive). The import
  reads the drive, never these copies. Whether the copies stay in the repository is a question for the founder.

## Egypt's lessons, second list (the founder, 26 December 2026)

| Point | State | Where |
|---|---|---|
| 1. The storage folder; the clean-up script of islam.museum | Right since 26 December 2026: islam.museum's pull request 11996 (the Egypt session's) is merged, `morocco/` is on the script's list on `main`, and an unknown top-level folder stops the script before it deletes anything. This museum opened no pull request there | `scripts/r2-cleanup.mjs` of `amado2k5/islam-museum`, read on `main` |
| 2. Old stylesheets and scripts at the edge | The Worker already gave each stored copy its own time. One gap closed: the smoke test compares every stylesheet and script of the manifest, in whatever folder (Egypt's still compares only `assets/`) | pull request 11, D76 |
| 3. The focus outline of the search field | The fault was here too. Fixed; the browser check reads the ring from the pixels | pull request 11, D76 |
| 4. A hidden picture is not a deleted file | Pictures are reviewed before the first upload; what is refused never enters a pack; the list of files to delete goes to the founder | work order 12; the runbook |
| 5. The door on islam.museum | One pull request like 11990, seven languages, `/` and `/en/` both tested, the founder merges. Not a part of phase A: it comes after the launch and waits for the founder's yes on the day | work order 26 |
| 6. This Mac | One heavy build at a time, memory and open files read first, small commits pushed often, a disk looked at in one command and ejected in a later one | the rules of every work order |

A helper read Egypt's `20-next-country.md` (56 points) and its 73 lessons against this museum: 21 rows were
missing. Twelve are now rules of every work order; the graph's three states are in work order 21; the runbook's
table of exact values, the shared allowance of writes, the deletion of a hidden picture and the look on a real
phone are in work order 25 and in the runbook of phase A; the checks `floor`, `coverage` and `claims` that the
plan promises are on the open list of phase A (section 2). Two lessons apply only where a film is made.
