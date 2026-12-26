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
| `06-hosting-and-deploy.md` | The site Worker, the bucket layout, the deploy tools and workflows, the guards, roll back, the founder's runbook (arrives with the engine, Set 2, and is finished in Set 15) |
| `decisions.md` | Every decision with its reasons, the options set aside, and how to reverse it |
| `lessons/` | Working memory: one lesson a file, with a one-line summary at the top. Read the folder again after every compaction |

Related, outside this folder:

- `docs/kickoff/fable-kickoff-prompt.md`: the founder's commission. It is the specification.
- `docs/kickoff/founder-decisions.md`: what the founder has decided.
- `docs/kickoff/egypt-lessons/`: two audits of the Egypt museum, its 70 lessons, its hosting document, and what
  changed after its launch.
- `docs/making-of/build-journal.md`: one dated entry for each completed set.
- `START-HERE.md` and `GROUNDWORK.md`: what the harvested material is and where it is on the drive.

The order of work: learn (01), design (02, 03), architecture (04), then build in sets (`plan.md`). A set ends with a
commit, a pull request, a CI run and a merge. When the build teaches something, the document that covers it changes
in the same pull request.
