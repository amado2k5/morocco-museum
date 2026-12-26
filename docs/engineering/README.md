# Engineering notes of morocco.islam.museum

Read these before you change the museum. They are written so that the next agent, or the next country's museum,
can continue without asking. **After a compaction, or when you take the work over, read `plan.md` first.**

| File | What it holds |
|---|---|
| `plan.md` | The plan, the acceptance targets and their checks, the order of the sets, the state, the open questions for the founder |
| `01-pitfalls.md` | What went wrong at islam.museum and at the Egypt museum, and how this museum avoids each pitfall |
| `02-concept-and-journeys.md` | The concept, the visitors and their journeys, the halls, the page of a record, the chapters, the lands, the scope rules |
| `03-design-system.md` | Colour, type, three scripts, space, layouts by screen, Room view, motion, components, key screens |
| `04-architecture.md` | Repository layout, data model, ingest, generator, hosting, search, maps, checks, workflows |
| `05-ingest.md` | The ingest library, what was set aside from it and which set brings each part back, the lists to fill, the identifiers that were read back, the tools of the thin slice and the order to run them |
| `06-hosting-and-deploy.md` | The site Worker, the bucket layout, the deploy tools and workflows, the guards, roll back, and what the founder starts. The runbook itself is written in Set 14 |
| `07-maps.md` | The maps of the museum: the tile map, the locator on a record page (land, high ground, rivers, no boundary line), how the drawing is made, the atlas and its rule for a line, what the full build of the land needs |
| `09-graph-service.md` | The graph: what is loaded and in which order, the sync and its guards, the graph Worker and its fixed questions, the heartbeat that keeps the Free instance awake |
| `13-media.md` | The road of a picture, its review and what is never shown, human remains, sizes, cards, packs, the publisher |
| `picture-review.md` | Every picture that is hidden or left out, with the reason, and the files to delete before the first upload |
| `16-connections.md` | The Connections explorer: the page, its script, what it asks the graph service, what a visitor without a script gets |
| `17-perspectives.md` | The perspectives card on a record page and in a story, the care notice, and the checks `perspectives`, `voice` and `care` |
| `18-page-types-built.md` | The parts of the page types: the code of each, and a real page that shows it |
| `decisions.md` | Every decision with its reasons, the options set aside, and how to reverse it |
| `lessons/` | Working memory: one lesson a file, with a one-line summary at the top. Read the folder again after every compaction |

Related, outside this folder:

- `docs/kickoff/fable-kickoff-prompt.md`: the founder's commission. It is the specification.
- `docs/kickoff/founder-decisions.md`: what the founder has decided.
- `docs/kickoff/egypt-lessons/`: two audits of the Egypt museum, its 70 lessons, its hosting document, and what
  changed after its launch.
- `docs/making-of/build-journal.md`: one dated entry for each completed set.
- `START-HERE.md` and `GROUNDWORK.md`: what the harvested material is and where it is on the drive.

The numbers 07, 08 and 10 to 15 are kept for documents that later sets write (maps, library and citations,
search, media, calendar, stories); `plan.md`, section 4b, names them.

The order of work: learn (01), design (02, 03), architecture (04), then build in sets (`plan.md`). A set ends with a
commit, a pull request, a CI run and a merge. When the build teaches something, the document that covers it changes
in the same pull request.
