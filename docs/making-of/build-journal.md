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

