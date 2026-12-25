# Updates since the ground work: Egypt museum and islam.museum

Written 25 December 2026 (read between about 21:00 and 22:00 UTC). Read-only review; nothing was changed in either repository.

Commits read:

- `amado2k5/egypt-museum` main: `a412775790d063854b0ecbce0fb9eb6369fce3b4` (merge of pull request 42, 06:45 UTC). **Nothing has been merged to main since then.** No branch is ahead of main.
- `amado2k5/islam-museum` main: `8c755a8d83952d980fdd39966e7bf798f717a261` (merge of pull request 11994, 16:03 UTC).

Scope note. The ground work copied the lessons on 25 December, and the copy in `engineering-lessons/` already holds the four newest lesson files. This file records what changed in the Egypt repository after its first production deploy (run 51707302896, 02:11 UTC). Those changes are pull requests 39 to 42 (sets 39 to 42). It also records the deploys after that one and the live state checked today.

## Deploys and workflow runs after the first deploy

All from `gh run list -R amado2k5/egypt-museum` and `gh run view`.

- 02:38, 03:35 and 05:06 UTC: "Deploy production" green (runs 51710879714, 51717996820, 51729312095).
- 04:09 UTC: "Deploy production" (51722168484) and "Media" (51722165895) were started from the branch `set-42` and failed at once, at the guard step "Only the repository owner or an admin may start this workflow, and only from main". The guard worked.
- 05:33 UTC: "Deploy production" run **51732654403** for sets 38 to 41 went red at "Smoke test the live site". Everything had been uploaded. See the first lesson below.
- 06:45 UTC: pull request 42 (`fix-edge-copy`, commit `bfd4edb`) merged the repair. Validate green on the PR and on main.
- 06:48 UTC: "Deploy production" run 51742255187 green. From its log: `ANNOUNCE_ALL: true`, `WRITES: 0`, `DELETES: 0` (only the Workers changed), "all 113 smoke-test checks passed", and "IndexNow received 140967 addresses". No Egypt run has started since then.

## New lessons and fixes

- **The edge kept old stylesheets and scripts for more than 50 minutes.** `docs/engineering/lessons/a-copy-needs-its-own-clock.md`, `docs/engineering/06-hosting-and-deploy.md` (section 4, point 6; H26), `docs/engineering/decisions.md` (D358). The Worker's copies said `max-age=300`, but the zone's edge served the old `site.css` and seven more files for more than 50 minutes, and the live atlas showed four filters named "undefined". Now each copy carries `x-museum-kept` (the time it was made), and the Worker itself refuses a copy that is too old or has no time. For Morocco: copy Egypt's `workers/site/src/handler.js` from `a4127757` or later, not an older version.
- **The smoke test now compares every stylesheet and script, not one.** `06-hosting-and-deploy.md` (smoke test section), `tools/deploy/smoke.mjs`, `tests/deploy/serve-smoke.test.js`. When a file is not the one of the build, it asks with `HEAD` (answered from the bucket) and says whether the bucket or only the edge copy is old. For Morocco: copy this smoke test as is.
- **`announce_all` input on the deploy form.** `06-hosting-and-deploy.md` (H27), `.github/workflows/deploy.yml`, `tools/deploy/publish.mjs`. A run whose smoke test fails has published its pages but never tells IndexNow, and the next deploy finds no change to announce. Setting `announce_all` sends every page. For Morocco: include the input, and add a runbook row "after a red smoke test, set `announce_all` on the next deploy".
- **A rule about "the time after a deploy" needs a second deploy.** `lessons/a-copy-needs-its-own-clock.md`. On a first deploy nothing can be stale, so the first deploy proved nothing about caching. For Morocco: plan a small second deploy (or a test in which the cache does not keep its word) before calling the deploy path proved.
- **Pages jumped while loading on the live site.** `lessons/a-fast-machine-hides-the-jump.md`, `decisions.md` (D353). Layout shift measured live: 0.51 on the atlas, 0.24 on search, 0.17 on connections, 0.15 on the hall of Time (the limit is 0.1). Local checks missed it because every file arrives at once. The repaired check, `tools/check/browser.ts`, slows the network (150 ms for each request), answers pictures half a second late with an empty picture of the right size, scrolls, and fails above 0.1. It was first run on the build before the repair and found 23 places. For Morocco: build this check from the start, give pictures and script output their space from the first paint, preload the two main typefaces, and see the check fail once.
- **Link previews in chat apps.** `lessons/a-link-is-a-page-too.md`, `decisions.md` (D356), `docs/engineering/13-media.md`. Pages named an AVIF file as their preview, and many chat apps (Bluesky, Discord, iMessage, LinkedIn, Mastodon, Slack, X) do not show AVIF. Now every picture that may be shown has a 1200 × 630 JPEG card with the whole picture on the night background, never cropped. Pages without a picture use `site/static/share.jpg`. Human remains and hidden pictures get no card. Cost: 31,670 files, about 1.5 GB. The cards are a fifth family in the media index. For Morocco: plan the JPEG cards from the start. Look at each line in the page head and ask which program reads it.
- **An office outside a life belongs to somebody else.** `decisions.md` (D354), `schema/record-fixes.json`. Wikidata gave a man who died in 1914 a ministry in 1949, but that was a namesake. An office or a team that starts before birth, or more than one year after death, is dropped with its whole statement. Dates before our era, and dates known only to the century or as "about", are not compared. Ten records changed. For Morocco: put this rule in the ingest from the first harvest.
- **Adoption and words of doubt from Wikidata qualifiers.** `decisions.md` (D355), `tools/ingest/lib/kinship.ts`. The ingest had dropped the "by adoption" qualifier, so Severus Alexander showed as the son of his cousin. Fifteen parents are now marked "by adoption". Doubt words such as "disputed", "presumably" and "possibly" are read too and shown on both people's pages. For Morocco: copy `kinship.ts` as it is now.
- **A list with a limit is not the whole.** `lessons/count-what-is-not-there.md` (changed). The writers got 501 rulers (those above a cut-off in the number of languages), and for half a day the docs said "501 rulers had no story". The full count was 762. For Morocco: write the limit into the head of every work list, and take public numbers from the full count.
- **Measure an estimate before it stops the work.** `lessons/measure-before-you-ask.md`. "Two to three days" for the islam.museum build came from one observation. A one-minute test of each step showed about an hour and a half, and only the copying of small source files was slow (26 seconds on a memory disk). For Morocco: before asking the founder anything because "it takes days", measure each step for a minute.
- **Nothing in a commit may change after its tests.** `docs/making-of/build-journal.md` (Set 41). Tests were run, then the cards were packed, and a test that knows the packs by name failed in CI. For Morocco: run the tests again after any packing or generating step that changes committed files.
- **A sentence about the state of something needs a fresh look.** `build-journal.md` (Set 39). The team kept saying "the release is still a draft" after the founder had made it public. For Morocco: re-check state (release, run, bucket) in the same minute you report it.
- **Pictures hidden after upload stay in the bucket.** `06-hosting-and-deploy.md` ("What to start next"), `decisions.md` (D357). Four pictures were hidden after they reached R2. The publisher never deletes, so twelve objects under `egypt/media/later/` must be deleted by hand in the dashboard and purged from the cache. On 25 December about 21:30 UTC, `HEAD https://egypt.islam.museum/media/later/cleveland-131998-400.avif` and `.../met-446224-400.avif` both answered 200 (I checked 2 of the 12). For Morocco: do the fresh-eyes picture review (all pictures of people, and every class the word rules could misread) **before** the first media upload.
- **Deploy guard confirmed.** Runs 51722168484 and 51722165895 (above). Production workflows refuse a start from a branch or by anyone but the owner or an admin. For Morocco: keep that guard, and tell the founder in the runbook to start every workflow from `main`.
- **Section 11, "What only a real deploy could prove", is now answered.** `06-hosting-and-deploy.md` section 11 (table). The token can create Workers, the Custom Domain and secrets. A Custom Domain works beside the wildcard record. R2 accepts the publisher's requests. The first certificate took less than 13 seconds. The first deploy needed 150,628 operations in 1,145 seconds. IndexNow gave a 403 on the first request and a 200 twenty seconds later. Media took 24 minutes for 88,259 files (8.3 GB). The two UAT Workers were never created. For Morocco: these answers can go straight into the runbook as expectations.
- **The edge script and ETags.** Smoke test note in the log of run 51742255187. The zone adds `/.webmcp/bridge.js` to 21 of the pages tested, and those pages have no ETag, so browsers read them again on each view. This is the same zone script as open point 1.2 below.

## Open points still open

From `docs/engineering/18-open-points.md` at `a4127757`, section 1 (questions only the founder can answer):

1. Pictures with "no known copyright restrictions" (D145), 175 of them: may they stay?
2. The zone's WebMCP script on every page: should it be there?
3. islam.museum's clean-up script can delete `egypt/` (see the next section: still true).
4. Companions who are not on islam.museum's list, and so get no honorific.
5. Four ancient objects with a nude figure are shown (D140).
6. The Egyptian Muslim Brotherhood: the US Treasury (OFAC) has listed it since 13 January 2026, but islam.museum's document says no list has it (D321).
7. **New: "The block list has a gap."** One listed group is missing from islam.museum's list of blocked names, and so from Egypt's `safety` check, which was built from it. The file does not name the group; it says "The final report of the session gives the name".
8. **New: a second alarm clock for the graph database.** The Worker queries the database once a day (D284). The "Neo4j keep awake" workflow does the same but only starts by hand. Should it run on a timer too?

Section 7 ("Not proved"), changed: the daily heartbeat and the graph service's rate limit are listed as unproved, and UAT was never deployed. The preview cards (D356) have not been seen in the real chat apps.

Checked live: `https://egypt.islam.museum/api/graph/health` (about 21:30 UTC) returned `"heartbeat":{"at":"2026-12-25T04:23:35.383Z","schedule":"daily"}`, so the heartbeat has fired once. The open-points file still lists it as unproved. The same answer gave `nodes 123270` (61.6% of 200,000) and `relationships 341516` (**85.4% of 400,000**), synced from commit `a9bab61` at 05:32:40 UTC. The rate limit is still untested on the live site.

Settled since the first deploy (removed from the file): the seven records that mixed two people of one name (D354), and al-Nasir Dawud, who now has an account.

## State of the islam.museum side (door, R2 clean-up protection)

- **The Egypt door is merged and live.** Pull request 11990, commit `a45d0b6e01b`, merged 09:38 UTC. `curl https://islam.museum/en/` shows the banner "Egypt: the whole story" and three links to `egypt.islam.museum`. It most likely went out with "Deploy all parts to production (fast)", run 51794853437 at 13:48 UTC; I did not open that run.
- **How the door is built** (from the commit's files):
  - `site/src/lib/egypt.ts` holds `EGYPT = "https://egypt.islam.museum/"` and `EGYPT_IS_LIVE = true`.
  - `EgyptFront.astro` and `egypt-front.css`: a single plain link, an inline SVG with no text or fetch, turned 180° (never mirrored) for right-to-left languages, and every class prefixed `egf`.
  - In `Landing.astro` it sits right after `{ASK_IS_LIVE && <AskFront lang={lang} />}`, with no space between.
  - In the header (`BaseLayout.astro`) and the footer (`SiteFooter.astro`) the link sits right after Theory.
  - `nav.egypt` plus five `egypt_front` keys in each of the seven `i18n/*.yaml` files.
  - `site/src/lib/egypt.ts` was added to `tools/deploy/shell-paths.list`, so the change rewrites every page.
  - `tools/site-audit/browser-regressions.mjs` now expects an exact, ordered list of header programme links, with Egypt appended only while the switch is on.
  - `canary.d/2026-12-24-egypt-museum-door.md` (`bump: minor`).
- **Constraints in `scripts/egypt-front.test.ts` that a Morocco door must respect:**
  - The "switched off" test removes the Egypt link and the Egypt imports from `Landing.astro`, `BaseLayout.astro` and `SiteFooter.astro`, then fails on **any remaining "egypt" (any case)**. So the Morocco code and comments in those three files must not contain the word "Egypt", not even in a comment like "after the Egypt banner".
  - The "switched on" test needs `{ASK_IS_LIVE && <AskFront lang={lang} />}{EGYPT_IS_LIVE && <EgyptFront lang={lang} />}` to stay adjacent. Appending `{MOROCCO_IS_LIVE && ...}` right after the Egypt element keeps it passing.
  - `global.css`, `museum-ui.css` and `museum-layout.css` must not contain `.egf`. A Morocco banner should keep its own prefix out of the shared sheets in the same way.
  - The strings must contain no digit. Each language must say "in English only" and "AI".
- **The Egypt door was merged without the full checks.** The commit message says: "validate, the full test suite and the build were not run before the merge, on the founder's instruction of 25 December 2026." Only the six feature tests and the YAML parse were run.
- **Main's full build is not green today.** "Build islam.museum" on main failed at 11:10 UTC (run 51775654201) and 16:03 UTC (run 51811510595). The 09:38 run was cancelled, and "Build islam.museum by language (fast)" passed at 09:38 (run 51764355314). The failed logs end in the middle of page generation with no error line. I did not find the cause.
- **R2 clean-up: `egypt/` is still not protected.**
  - `scripts/r2-cleanup.mjs` line 101 on main still reads `if (/^(games|dive|university|school|_r2-sync)\//.test(key) || referenced.has(key))`. The file last changed on 16 December 2026 (`1cb66cd8e85`). `morocco/` will not be protected either.
  - `.github/workflows/r2-cleanup-prod.yml` and `r2-cleanup-uat.yml` run on a weekly schedule (Mondays 07:00 and 07:30 UTC), but the scheduled path is the read-only inventory (`scripts/r2_inventory.py`, whose `classify` returns `unknown-protected` for unknown folders).
  - The legacy delete path runs only by hand: `inventory_run_id` blank, `dry_run` default `true`. The last prod run was on 21 December.
- **AGENTS.md and `docs/ai-change-gates.md`:** no commit since 23 December. Nothing about sister sites was added.
- **Neo4j/AuraDB on islam.museum:** no change since the ground work. `docs/engineering/93-neo4j-graph-api.md` last changed 14 December, `workers/graph-api` 13 December, `scripts/graph` 20 December, `neo4j-sync.yml` 8 December.
- **WebMCP zone script:** no decision is recorded on the islam.museum side. The only mention found in the docs, workers and tools folders read is `docs/engineering/quick-files.md` line 33, which says Cloudflare injects `/.webmcp/bridge.js` into HTML at the edge and that the Discord games' byte-exact check allows for it.
- **Other islam.museum work since 24 December** was Ask (medium English model, PRs 11985–11994), rankings in `docs/status.md`, and doc-link fixes. None of it touches sister sites.

## What the Morocco prompt should add or change

- **Worker cache:** say that the site Worker stamps each edge copy with its creation time and judges its age itself (Egypt H26, D358). Never trust `max-age` on this zone. Copy `workers/site/src/handler.js` from Egypt at `a4127757` or later.
- **Smoke test:** compare every stylesheet and script with the build, and use `HEAD` against `GET` to say whether the bucket or the edge is stale (Egypt `tools/deploy/smoke.mjs`).
- **Deploy form:** add the `announce_all` input (Egypt H27), and a runbook line for using it after a red smoke test.
- **Second deploy:** require a small second deploy (or a test where the cache does not keep its word) before the deploy path counts as proved.
- **Layout-shift check:** require it from the first layout. Slow network (150 ms per request), pictures half a second late, scroll, fail above 0.1, at two sizes. Run it once on a broken build to see it fail (D353).
- **Preview cards:** a 1200 × 630 JPEG for every picture that may be shown, a default card, and none for human remains or hidden pictures (D356). Budget the files and the GB in the R2 plan.
- **Ingest rules from day one:** office or team outside a life is dropped (D354), and adoption and doubt qualifiers are read (D355, `tools/ingest/lib/kinship.ts`).
- **Picture review before the first media upload:** a fresh-eyes pass over all pictures of people and of religious figures, because the publisher never deletes. Otherwise there are manual bucket deletions and purges, like Egypt's twelve open objects (D357).
- **Work lists:** write the cut-off into the head of every list, and take public numbers from the full count (`count-what-is-not-there.md`).
- **Estimates:** measure each step for a minute before an estimate becomes a question to the founder (`measure-before-you-ask.md`).
- **Tests after generation:** re-run the tests after any pack or generate step that changes committed files.
- **Runbook:**
  - Start every workflow from `main`; the owner/admin guard refuses branches (runs 51722168484, 51722165895).
  - Re-check the release state in the same minute before saying "draft".
  - Expected timings: first certificate under 13 s; IndexNow may answer 403 once, then 200.
- **Graph:**
  - Egypt's free instance already holds 341,516 relationships (85.4% of 400,000) for 123,270 nodes. Size Morocco's graph against the 400,000 limit first, because relationships, not nodes, run out first.
  - Decide whether `neo4j-awake.yml` gets a timer (Egypt open point 8).
  - Note that Egypt's daily heartbeat has fired (04:23:35 UTC on 25 December) and the rate limit is still untested.
- **Safety check:** if Morocco's safety check is built from islam.museum's block list, it inherits the gap of Egypt open point 7. The group's name is not in any file. The coordinator should get it from the Egypt session's final report or from the founder, and give it to Fable.
- **WebMCP:** the privacy page should name the zone's `/.webmcp/bridge.js` script, as Egypt's does. The smoke test should treat the injected tag (and the missing ETag) as a note, not a failure, until the founder answers Egypt open point 2.
- **Door on islam.museum (section 10 of the prompt):**
  - Correct "six labels" to "the `nav` label plus five `egypt_front`-style keys", if exactness matters.
  - Add a warning that no Morocco code or comment in `Landing.astro`, `BaseLayout.astro` or `SiteFooter.astro` may contain the word "Egypt", or `egypt-front.test.ts` fails.
  - Append the Morocco element directly after the Egypt element, with no space or newline.
  - Extend the ordered list in `browser-regressions.mjs` with `https://morocco.islam.museum/` after the Egypt address.
  - Use a CSS prefix of its own, kept out of the shared sheets.
- **Checks for the door:** say whether to run `npm run validate`, `npm test` and `npm run build` before that pull request. Egypt's door skipped them on the founder's instruction, and AGENTS.md asks for them. Also say that main's "Build islam.museum" was failing on 25 December for a reason not yet found.
- **Clean-up fix:** the one-line fix still applies. Add `egypt|morocco` to the regex at `scripts/r2-cleanup.mjs` line 101. No one has done it since the ground work.
- **UAT:** Egypt never deployed UAT, and its two UAT Workers do not exist. Keep the prompt's line that production must not depend on UAT.
