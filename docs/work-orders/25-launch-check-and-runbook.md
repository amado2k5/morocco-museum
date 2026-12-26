# Work order 25 · The launch check to zero, and the founder's runbook

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

`npm run check:launch` names no point, or only points that the founder alone can close. The founder has one page that says which
workflow to start, with the exact value of every field, in which order, and what green looks like. Every question for the founder
is asked once, in one list. **The worker starts nothing.**

## 2. Before you start

- Merged: work orders 20 to 24. Order 00 has run again: `HARVEST-STATUS.md` gives Morocco the state FINAL, and `npm run
  import:plan` prints nothing new, nothing changed and nothing withdrawn. While the state is not FINAL, the launch waits: do the
  other parts of this order, and ask for no deploy before FINAL without the founder's own word in the chat.
- Read: `docs/engineering/06-hosting-and-deploy.md`, whole; `09-graph-service.md`, sections 6, 8 and 9; `13-media.md`;
  `docs/engineering/picture-review.md`; `docs/engineering/for-the-founder.md`; `plan.md`, sections 2, 4b and 5;
  `tools/check/launch.ts`; every file of `.github/workflows/`; decisions D20 and D24.
- Lessons, in `docs/kickoff/egypt-lessons/engineering-lessons/`: `a-green-deploy-with-a-dead-part.md`,
  `the-zone-changes-pages-at-the-edge.md`. In the sister museum's reference clone, read only:
  `/Volumes/morocco-build/ref/egypt-museum/docs/engineering/06-hosting-and-deploy.md`, sections 10 and 11.

## 3. Inputs

Counts of 26 December 2026.

| Input | Count |
|---|---|
| Points of the launch check on `main` at `ee91b05`, without a build | 70: 27 notes, 7 empty classes, 19 Turns, 17 others |
| Workflows that the founder starts | 7: "Cloudflare secrets check", "Neo4j connection check", "Neo4j keep awake", "Neo4j sync", "Media", "Deploy UAT", "Deploy production". "Validate" runs by itself |
| The free allowance of R2 | one million Class A operations a month for the whole Cloudflare account, islam.museum and every sister museum together; after it $4.50 for a million (Cloudflare's price page, as the sister museum read it on 23 December 2026) |
| The sister museum's first deploy, for scale | 150,628 operations and 1,145 seconds; its media 88,259 files, 24 minutes; both hosts together about 478,000 operations |
| State of the harvest | GROWING |

## 4. Output

- `docs/engineering/06-hosting-and-deploy.md`, section 10, completed: the table below with the numbers of the day, the part "The
  shared allowance", the part "Delete a hidden picture", the part "What to look at".
- `docs/engineering/for-the-founder.md`: every open question once. The list of `plan.md`, section 5, and the lines that the orders
  00 to 24 left in `QUESTIONS.md` for the founder go into it, and the old places point to it. The lines of
  `_for-the-founder-3.md` stand in it too.
- The table has this form. Every start is: GitHub, **Actions**, the workflow, **Run workflow**, branch `main`. "Cleared" is a box
  without a tick. N is the number that the plan of the step before prints, rounded up to the next thousand:

| Step | Workflow | Fields, exact values | Green looks like |
|---|---|---|---|
| 1 | Cloudflare secrets check | none | the token is active; both buckets are listed |
| 2 | Neo4j connection check | none | connected; "Last sync: none" |
| 3 | (no workflow) make the release `media-packs` public | `gh release edit media-packs --repo amado2k5/morocco-museum --draft=false` | `gh release view media-packs --repo amado2k5/morocco-museum --json isDraft --jq .isDraft` prints `false` |
| 4 | Media | `environment` uat; `plan_only` ticked; `max_writes` 20000 | the plan with its number |
| 5 | Media | `environment` uat; `plan_only` cleared; `max_writes` N | 0 files missing |
| 6 | Neo4j sync | `dry_run` ticked; `allow_large_delete` cleared | the plan has the numbers of work order 21 |
| 7 | Neo4j sync | `dry_run` cleared; `allow_large_delete` cleared | the database holds those numbers |
| 8 | Deploy UAT | `plan_only` ticked; `max_writes` 20000; `allow_deletes` cleared | the plan; the launch points printed are 0 |
| 9 | Deploy UAT | `plan_only` cleared; `max_writes` N; `allow_deletes` cleared | every check of the smoke test passed |
| 10 | (no workflow) look at `https://uat-morocco.islam.museum` | the list "What to look at" | |
| 11, 12 | Media | as 4 and 5, with `environment` production | as 4 and 5 |
| 13, 14 | Deploy production | as 8 and 9, and `announce_all` cleared | as 9, at `https://morocco.islam.museum`; IndexNow was told |
| 15 | Deploy production, a second time, on the same day, after one merged line of the changelog | `plan_only` cleared; `max_writes` 20000; `allow_deletes` cleared; `announce_all` cleared | few operations; every stylesheet and script is the new one |
| 16 | Neo4j connection check, two days later | none | "Last heartbeat" is less than a day old |

## 5. Rules

1. **You start no workflow, plan-only runs and dry runs included** (D20). You make no release public, set no secret, open no
   dashboard and change nothing at Cloudflare, Neo4j or GitHub's settings.
2. The nine secrets stand in the runbook by name only: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `MOROCCO_INDEXNOW_KEY`, `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE`.
3. **Field names and defaults are read from the workflow files** on the day, never from this order. When they differ from the
   table, the file is right.
4. **A point of the launch check is closed by the thing it asks for.** Never lower a floor, never take a check out, never write an
   empty file to please it. A point that belongs to an earlier order goes back to that order's rules.
5. **Points that only the founder can close:** the newest resolution of the Security Council, the contact address, the word on
   published APIs, the look of order 22 at the zone and the bridge script. They are listed by name, with what is needed. This order
   is done when only such points are left. The deploy waits for them: nobody asks for one while a point is open, and the check
   never passes them by.
6. **UAT first,** with a full deploy, as the table has it. It costs the writes of a second host out of the shared million, and the
   runbook says how many. UAT and production share one graph database, so one sync serves both.
7. **What one deploy writes.** Count from the build: files of `dist/`, plus media files, plus tile archives. A file up to 64 MiB
   is one operation; a larger one is its size divided by 32 MiB, rounded up, plus 2. Print the sum for one host and for both, and
   the share of the free million. A change in the head, the header or the footer of every page writes every page again: the
   runbook says so, and that such changes are gathered into one deploy.
8. The founder reads in the Cloudflare dashboard how much of the month's million is used before step 5. When the rest is smaller
   than both hosts need, the runbook says what it costs at the list price, with the day of the price, and that waiting for the
   next month is free.
9. **Delete a hidden picture.** The publisher never deletes media, and media are kept for a year at the edge and in browsers. So
   the runbook has these steps for the founder: (a) the list "Files to delete" of `picture-review.md`; (b) in both buckets,
   `islam-museum-uat` and `islam-museum-search`, below `morocco/media/` only, delete each object: every width (`<base>-400.avif`,
   `<base>-960.avif`, `<base>-1920.avif`), the preview `<base>-veil.avif` if there is one, and the card `share/<base>.jpg`; (c) in
   the zone `islam.museum`, purge those addresses `https://morocco.islam.museum/media/…` by address, and never the whole cache;
   the same for `https://uat-morocco.islam.museum/media/…`; (d) open each address: it answers 404. A browser that has the file
   keeps it for up to a year, and the runbook says so. Nothing outside `morocco/` is touched. Before the first upload the list is
   empty by order 12.
10. **After a red smoke test** the pages are live and IndexNow was told nothing: the next production deploy has `announce_all`
    ticked. A deploy that a guard refused has written nothing.
11. No DNS record is made by hand: the first deploy makes the address and the certificate. islam.museum's old clean-up script
    protects `morocco/` since 26 December 2026; read that line on that repository's `main` again on the day (read only) and put
    the answer into the founder's list; if it is gone, the founder must know before step 5.
12. A security risk or a private matter goes into the report to the founder, never into this public repository.
13. **The small second deploy** (step 15 of the table) publishes one line of the changelog. The worker prepares that line as a pull
    request of its own before the first deploy; the founder merges it and starts the deploy on the same day. It proves that only the
    changed files are written.
14. **The founder's look at the zone** is a list of its own in the runbook: what Cloudflare counts at the edge (order 22, the privacy
    page), and what `/.webmcp/bridge.js` does on a live page of UAT, after step 9 of the table. Each line says where to look and
    which sentence of the museum waits for the answer.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-25 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-25-launch ../int-wo-25
   origin/main && cp -Rc node_modules ../int-wo-25/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. INGEST `npm run import:plan`. It must be empty for every tool. Then BUILD `npm run build` and `npm run check:launch`. Sort the
   points: yours, an earlier order's, the founder's. Close yours, one commit each.
5. BUILD `npm run prove`: it plans site, media and tiles against a stand-in bucket and writes nothing. Keep its numbers.
6. The three engines: ask the machine for `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser` with Chromium; with `-- --engine
   firefox` and `-- --engine webkit` too when they are installed. To install them is a download: it goes on the founder's list,
   and the accessibility page names only the engines that ran.
7. **One look on a phone.** The simulator of this Mac (on 26 December: iPhone 17 Pro, iOS 26.0) with `node tools/dev/serve.mjs
   --dist dist`, one simulator, only with 1 GB of swap free, closed afterwards. Look at `/`, a chapter, a land, the atlas, a
   place, an object, a story and its show, the search, `/connections/`: upright and on its side. A real phone is the founder's
   look, after step 9 of the table.
8. Write the four parts of the runbook. Put the numbers in. Read every field against its workflow file.
9. Gather the founder's questions. Each has: what is asked, why, what happens without an answer, the answer that the builder
   advises. None stands twice.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `check:launch`; all of `npm run check` and `npm test`, with `tests/deploy/`, `tests/workers/` and
  `tests/graph-workflow.test.ts`; `doclinks`; `npm run prove`.
- New test: each workflow named in the runbook exists, and each field in its table is an input of that workflow.
- Numbers to reach: 0 points, or only founder's points, each named; `import:plan` 0, 0, 0; 0 keys outside `morocco/` in the plan
  of `prove`.

## 8. Read what you made

- A fresh helper reads the runbook as somebody who has never deployed anything. It writes down each click and value, step by step,
  and every place where it had to guess. A guess is a fault.
- It compares all fields and defaults with the workflow files, all the numbers with the output of `prove`, and all questions with
  `QUESTIONS.md`, `OPEN.md`, `OPEN-2.md` and `OPEN-3.md`: a question that is open there and not in the list is a fault.
- Look for: a step that needs a value that no step printed; a number of the sister museum given as this museum's; a secret's
  value; a word like "just".

## 9. Done when

The pull request shows: the launch check as printed, with 0 points or the founder's by name; the last `import:plan`; the state
line of the harvest; operations for media, site and tiles, for one host and for both; the finished table; the views on the
simulator, with faults and repairs; the engines that ran; the founder's list with its number of questions; 0 guesses left. Both CI
jobs pass. The pull request says: "Nothing was started."

## 10. Stop and ask

- A point can only be closed by a lower floor or a changed check.
- The plan passes 64 MiB for a file that is no tile archive, or needs more than a million operations for both hosts.
- A field, a default or a guard of a workflow contradicts the rule of the runbook.
- Somebody asks you to start a run, also a plan-only one: that is the founder's.
