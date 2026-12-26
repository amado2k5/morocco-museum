# What is open in the work orders 20 to 26

Written on 26 December 2026 by the drafter, for the builder of phase A. Each point can be answered in one line ("20-1: a"). The
numbers were read from the files on that day. A point whose answer is "as it leans" needs no more words. Most orders say what the
worker does until the answer. The limits in the parts "Read what you made" (36 of 40 words, 2 of 60 groups, 20 hubs) and the load
of 2,000 nodes in order 21 are the drafter's: change them freely.

## 20 · Search guides, the list of names, the sitemaps

- **20-1 · Which subjects get a guide.** The launch check asks for 50 guides; no document lists them. Chapters (21), doors (8) and
  lands (14) make 43.
  - a. These 43 and every subject of `schema/topics.json` with a page (`OPEN-2.md`, first form, speaks of seven lines: that would
    be 50). Cost: the words that visitors type most (tagine, zellige, Ramadan) may have none.
  - b. The same, and the builder writes a list of further subjects into the order.
  - Leans to a, because a worker chooses no content; b is better for the visitor.
- **20-2 · The 40 people to start with.** The floor is 40; `prominence` or a list of names is in no document.
  - a. Importance 1 with an account, at most three for a chapter. b. The builder names the 40.
  - Leans to a (order 20, rule 6). Cost: the choice follows Wikidata's fame, and few women will be in it.
- **20-3 · French forms and the loose key.** `plan.md` gives the forms dj, soft c, final -er and es- to Set 12. The function
  `skeleton` did not join Djebel and Jebel, Tanger and Tanja on 26 December.
  - a. Phase A changes `search-keys.js`, with a test for each form. b. The worker does. c. No change: the French names of the
    records are enough.
  - Leans to a: `HANDOFF-PHASE-B.md` lets a worker decide nothing about the engine.
- **20-4 · Lists for `douar` and `oulad`.** The launch check asks for a list of its own for five first words; a list needs more
  than 100 names. Douars are rows below their commune and no records (order 01), so these names may never come.
  - a. The rows count in `/land/arabic/`. b. The check drops the words that no record can reach. c. As it is; the point stays
    open.
  - No document leans. The two rules exclude each other if the villages do not reach 100.
- **20-5 · Empty days and the check `sitemaps`.** `_phase-a-builds-2.md`, row 16, leaves a day without a record out of the
  sitemap. `tools/check/built.ts` fails for every page that is in no map.
  - a. The page gets `noindex`, and the check already leaves such pages out. b. The check learns the exception.
  - Leans to b: decision "crawlers: allow everything". Phase A builds it with row 16.

## 21 · The graph

- **21-1 · `MIN_NODES`.** It is 15,000, from the sister museum; the projection had 1,831 nodes. The launch check stays open until
  they fit.
  - a. 80% of the measured nodes, rounded down to a thousand. b. A number of the builder. c. 15,000 stays, as a floor for a full
    museum.
  - Leans to a: the comment beside it says "Raise it as the museum grows".
- **21-2 · Where the plan for the founder stands.** a. In `09-graph-service.md`, section 6, with the commit and the day. b. In the
  pull request only. c. In `docs/engineering/for-the-founder.md`.
  - Leans to a: the runbook of `06-hosting-and-deploy.md` links there.
- **21-3 · Who writes the three states into `tools/check/browser.ts`.** The README gives the look to order 21;
  `HANDOFF-PHASE-B.md` gives the engine to phase A.
  - a. Phase A, with the stand-in of `tests/graph-fake.ts`; the worker runs it on the full museum. b. The worker, by rule 6 of the
    order.
  - Leans to a. Cost of b: a change of the check on which every other order rests.

## 22 · The legal, method and data pages

- **22-1 · Which models the method page names.** It names Claude Fable 5.2 as the model that designs, builds and maintains the
  museum. Another model does phase B.
  - a. The builder by name, and "other models, named beside each text", with all names read from `by:` and `revised:`. b. All
    names in one sentence. c. As it is.
  - Leans to a (`writing.md`, section 4; the founder's rule on truth in public claims).
- **22-2 · The look outside.** Six notes need a request to islam.museum or a look at the live zone: privacy, disclaimer and
  support pages, the count at the edge, the bridge script.
  - a. The founder looks, with the list of order 25. b. A worker may open these public pages after reading robots.txt. c. The
    builder does it once.
  - Leans to b for the three pages (the museum's own site) and to a for the zone. The bridge can be read only on a live page,
    after UAT.
- **22-3 · `LICENSE.md`.** It gives the MIT licence to `scripts/` only, and CC0 to old folders of the ground work. The licences
  page says "Source code: MIT".
  - a. The worker adds `site/`, `tools/`, `workers/`, `tests/` and `.github/`, and `data/`, `schema/`, `derived/` with the words
    of the licences page. b. The founder decides first.
  - Leans to a in the note itself; a licence is a promise, so one yes of the founder is wise.
- **22-4 · The sentence on corrected copies.** The note in `method.md` asks whether the museum corrects its copies of
  islam.museum's records at all (D17 against `record-fixes.json`).
  - a. "The museum does not change these records. Where its sources differ, its page says so." b. Another sentence of the builder.
  - Leans to a (D73).

## 23 · Fill and fix

- **23-1 · A chapter that cannot reach its floor.** T5 asks for 40, 25 or 12 records with an account. "After Rome" and the two
  chapters of deep time may not have them in the open sources.
  - a. A row with its reason in `schema/gaps.json`, and the check `coverage` accepts it. b. The builder lowers the floor for a
    named chapter, once. c. The launch waits.
  - Leans to a: T1 already has the row with a reason. The form of a row for a chapter is not there yet.
- **23-2 · How much must begin before 1800.** The README says "the count before 1800" and no number. On 26 December it was 46 of
  53 dated records, before the orders 01 to 17.
  - a. No floor: the count by class and century is printed and shown. b. At least half of the dated people, monuments, works and
    events. c. T5 is the floor, because 17 of the 21 chapters begin before 1800.
  - Leans to c, with the table of a.
- **23-3 · 800 people who may be living.** `PEOPLE_FLOORS` in `launch.ts` asks for 800 (D47), from a list of 1,500 names. Order 04
  and the frames let few living people in.
  - a. The floor becomes the number that order 04 keeps, less a tenth. b. The point goes. c. 800 stays.
  - No document leans; rule 13 of order 23 forbids filling it.

## 24 · The museum read against itself

- **24-1 · A difference with a record of islam.museum.** a. The page of this museum says "The sources differ" and names both; the
  list goes to the founder. b. Nothing on the page until the founder has answered.
  - Leans to a (frame 1; D73). Idris I is the first case.
- **24-2 · More than 3,000 groups.** The sister museum had 1,322 groups. a. All are read, whatever the number. b. Above 3,000: all
  with a "first", a ruler, a battle, a number of dead or a founding, and one in three of the others.
  - Leans to a (`read-every-pair-not-only-a-sample`); b is the cheaper.

## 25 · The launch check and the runbook

- **25-1 · Zero, and points that only the founder can close.** `plan.md`, section 4b, wants no deploy asked for while a point is
  open. The resolutions of the Security Council, the contact address and the word on published APIs are the founder's.
  - a. The order is done when only those are left, each by name; the deploy waits for them. b. The order is done at zero only. c.
    The check marks them as the founder's and passes.
  - Leans to a: section 1 of the order says so. c would weaken the check.
- **25-2 · The harvest is not FINAL when all else is done.** On 26 December it was GROWING, and OCR and pictures still arrived.
  - a. The launch waits for FINAL. b. The founder may say "launch with what is there"; the last import of the day is named, and
    the rest comes later through order 00.
  - Leans to a: README and `plan.md` make it a point of the launch check. b is a question for the founder's list.
- **25-3 · UAT.** The README and the brief say UAT first; the sister museum never deployed its UAT, and
  `updates-since-groundwork.md` says that production must not depend on it.
  - a. UAT first, as the table has it. Cost: twice the operations, out of the shared million. b. UAT with a plan-only run only. c.
    Straight to production.
  - Leans to a.
- **25-4 · The small second deploy.** a. The first real repair after the launch. b. A line of the changelog, on the same day.
  - Leans to b (`01-pitfalls.md`, B2: the deploy path is not proved before it).

## 26 · The door on islam.museum

- **26-1 · The drawing of the banner.** The model draws the Nile. A coast or an outline of Morocco would draw a border.
  - a. Ridges of the Atlas in three tones, with no place named. b. A horseshoe arch with a band of geometric tiles. c. No drawing,
    a ground of one colour.
  - Leans to a: the museum's own maps begin from the terrain (D68). The builder should give the colours or the finished SVG.
- **26-2 · The words in seven languages.** They stand in the order, made from the model's rows and checked against its test on
  "English only", the name islam.museum and digits. No native speaker has read them. a. As they stand. b. The builder corrects
  them.
  - Also to say: Urdu `مراکش` is the country and the city; the model's word for "lands" is new in each row.
- **26-3 · The clone and the full checks.** `validate`, the tests and the build of that repository take hours and did not run for
  the model, on the founder's word of 25 December for that pull request only.
  - a. The door's tests and the browser check only, if the founder says so again. b. All. The clone: a fresh one in the scratch
    folder, as order 26 has it.
  - Leans to a; it is question 15 of `for-the-founder.md`.
- **26-4 · The founder's yes.** `founder-decisions.md`, point 5, asks for the door when the museum is live. Does that count as the
  yes that `docs/ai-change-gates.md` of islam.museum wants, or is the yes asked again on the day?
  - Leans to asking on the day, together with 26-3, because opening the pull request is public.
