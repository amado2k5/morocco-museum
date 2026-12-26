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

- [x] Set 3 merged (pull request 7, `a575225` on `main`): the library repairs joined, decisions D65 and D66.
- [ ] Set 4 merged: the census spine; the units of OpenStreetMap through the Overpass API (D64); a fresh review.

### 2. Architecture, settled and written

- [ ] The harvest helper asks the robots.txt of each address before a request; the closed list and the list of
      published APIs are its only exceptions. A helper of phase B needs no judgment to fetch.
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
- [ ] The perspectives card as a part of a page, with its data shape and its check.
- [ ] One finished, cited page for each kind of frame.

### 5. The work orders and the handoff

- [ ] `docs/work-orders/`: one brief for each remaining task, with inputs, output shape, commands, checks,
      done-criteria, an example from the slice, and what to stop and ask about. No brief leaves a decision open.
- [ ] `docs/HANDOFF-PHASE-B.md`: the state of every set, the order of the work orders, the rules, how to land
      work, what comes back to Fable, and the line to paste.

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
| 3. The page head is final before the first deploy | Phase A | Cards are JPEG, 1200 × 630, none for human remains; the privacy page names `/.webmcp/bridge.js`. Open: font preloads and the last layout repairs, in the design pass (list 3) |
| 4. The shared allowance of R2 writes | Phase A | The publisher plans and refuses above `max_writes`; the runbook gets the shared million and the write cost of each kind of deploy (list 2, deploy) |
| 5. The smoke test tests all that the site promises; a second deploy; media, graph, site; `announce_all`; no delete of media | Done, and phase A | `tools/deploy/smoke-parts.mjs` compares every stylesheet and script; `06-hosting-and-deploy.md` has the order and `announce_all`; the publishers never delete. The planned small second deploy goes into the runbook |
| 6. Records: fixed order, ids against the published version, the same person, aliases, offices against the life, museums by place, title pages, the count before 1800 | Done in part, and work orders | Order: `05-ingest.md`. Ids: check `addresses`. Aliases: `schema/names-guard.json`. Offices: check `lives`. The others are steps of the work orders for people, objects and the library |
| 7. A second reader for sensitive pages; a flag's check on other data; picture review before cards | Work orders, and phase A | Decision D65, point 5; `docs/editorial/frames.md`; every writing brief ends with a fresh reader. The independent check of each flag is a line of list 2 |
| 8. Three states of a filled page; a slow network; 740 × 360 and 844 × 390; a Worker exports only its handlers | Done | `tools/check/browser.ts` (14 sizes, the slow network, the empty answer); `workers/*/src/index.js` |
| 9. One build at a time; no only copy on a memory disk; the Playwright switch; a scratch folder for each helper; robots.txt for single pages | Done, and phase A | Lessons `a-shared-disk-stalls-without-warning`, `an-installer-cleans-a-shared-cache`; every step is pushed. The robots.txt rule for a single page is part of the harvest helper (list 2) and of every brief |
| 10. islam.museum's clean-up script protects `morocco/` | Work order | The brief of the door pull request |
| 11. The gap in the list of blocked organisations; a movement whose legal status changed | To ask | `plan.md`, section 5; asked with the runbook |
