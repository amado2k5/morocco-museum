# Work order 22 · The legal, method and data pages

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

Every sentence that the museum says about itself is true on the day of the launch, and every number in it is printed by a tool in
the same step. The method page says plainly that AI agents built the museum. The licences page names every source and carries the
notice of the height model word for word. No note `verify-at-launch` is left without an answer.

## 2. Before you start

- Merged: work orders 20 and 21, and 12 (which pictures there are) and 13 (the credit of the height model, in one place).
- Read: all 13 files of `content/en/pages/`; `site/templates/about.ts` (the tokens); `site/lib/licence.ts`;
  `schema/licences.json`; `docs/engineering/04-architecture.md`, sections 4 and 5; `docs/engineering/18-page-types.md`, section 2;
  `docs/engineering/19-source-shapes.md`, section 5; `docs/engineering/plan.md`, target T3 and section 4b; decisions D17 and D73.
- Lessons: `a-statement-of-a-holder-is-not-the-museums-check.md`, `a-note-for-builders-can-reach-the-page.md`. In the sister
  museum's reference clone, read only: the lessons `count-what-is-not-there` and `the-zone-changes-pages-at-the-edge`.

## 3. Inputs

Counts of 26 December 2026, on `main` at `ee91b05`.

| Input | Count |
|---|---|
| `content/en/pages/*.md` | 13 files, 601 lines |
| Notes `verify-at-launch` in them | 26: licences 4, method 4, privacy 4, accessibility 3, disclaimer 2, help 2, press 2, sources 2, cite 1, data 1, report 1 |
| One more, in `content/en/story/western-sahara-perspectives.md` | 1; it waits for the founder and is no part of this order |
| Kinds of token in the pages | 20, `{{n:records}}` and `{{sources-table}}` among them |
| `derived/coverage.json` | the build writes it, and the check `coverage` compares it with the records (D77, item 2); it is not in git |
| `/Volumes/LaCie/morocco-museum-raw/datasets/elevation/licence/copernicus-dem-licences-2025-02-21.pdf` | the licence, with a live line; the part that holds is "Licence for Copernicus DEM instance COP-DEM-GLO-30-F Global 30m Full, Free & Open", near the end |

## 4. Output

- The 13 pages, with every note answered: the sentence is confirmed, corrected or taken out, and the note goes.
- `site/templates/about.ts`: a token for the coverage table, if phase A has not made it. It reads `derived/coverage.json`.
- The proposed text for `LICENSE.md`, in the pull request only (rule 15).
- Built pages: `/about/`, `/about/method/`, `/about/licences/`, `/about/data/`, `/about/privacy/`, `/about/sources/` and the
  others of the folder; `/data/index.json`.
- A real line, as a page holds it, and as it must stay: a number is a token, never a digit in the text:

```
<!-- verify-at-launch: the table names every collection and dataset that the records of the launch build come from, each with its publisher and its licence -->
```

## 5. Rules

1. **No number is typed.** A count of the museum is a token that the build fills. A number that no token gives is either a new
   token or it is not said. Numbers about others (a law, a limit) stand with their source.
2. **Take each note by itself.** Write a table in the pull request: the note, the command or the file that answers it, the answer,
   the sentence as it stands now. "I believe so" is no answer.
3. **The method page says that AI agents designed, wrote and built the museum,** that no human historian has reviewed the whole,
   and what the checks do and do not prove. It names the builder, Claude Fable 5.2, as the model that designed the museum, and then
   says that other models wrote and maintain it and that each is named beside its text. A script reads all names from the lines
   `by:` and `revised:` of the texts, and the page gives the list that the script printed.
4. **What the museum does not hold** stands on the method page too: the coverage by class and by chapter from
   `derived/coverage.json`; the records below the floor by class; the group "sources not used" with the reason of each; the rows
   `left` of `schema/gaps.json` by number.
5. **The records of islam.museum** are copies and are never edited here (D73). The sentence of the method page is: "The museum does
   not change these records. Where its sources differ, its page says so."
6. **The height model.** Two texts go in, each copied from the PDF by a tool and compared sign by sign:
   - Article 6(b), the credit for drawn terrain, on the atlas and on the licences page. It begins "produced using Copernicus
     WorldDEM-30 ©".
   - Article 6(c), the sentence on liability, on the licences page only.
   - Never "CC BY" beside the terrain, and no word that suggests that the programme endorses the museum. Article 6(e): the page
     says that whoever takes the tiles on takes these duties with them.
7. **Maps:** Natural Earth; ESA WorldCover; the Copernicus height model; and OpenStreetMap only for what is drawn from it on that
   day, with the words "© OpenStreetMap contributors" and the class ODbL. The page says which part comes from which.
8. **The licences table** is the token `{{sources-table}}`. It names each source with its class. A source of the class `read-only`
   or `official-cite` is cited and not copied, and the page says so.
9. **The contact address** comes from the founder only. Until it is there, the three notes on it stay (report, press, cite) and
   stay a point of the launch check (order 25). Never write an address that you found or made up.
10. **What needs a look outside.** Two kinds:
    - *The privacy, disclaimer and support pages of islam.museum.* You read each of the three once. For each address `python3 -I
      scripts/common.py --may-fetch <address>` must say yes first; it reads the robots.txt for our user agent. Write the day of the
      reading into the table of rule 2. When it says no, you make no request, and the note goes to the founder's look.
    - *What Cloudflare counts at the edge, and what `/.webmcp/bridge.js` does.* The founder looks, with the list of order 25. You make
      no request and open no dashboard. Those notes stay and are listed.
11. **"Last updated"** on the privacy, disclaimer and accessibility pages is the day of the last change of the words of that page:
    `git log -1 --format=%cs -- <file>`, set in the last commit of the order.
12. **The accessibility page** says what was tested and with what: the axe version of `package.json`, the engines that ran, the
    sizes. A screen reader or a real phone is named only when somebody used one (order 25). Failures that are known are named.
13. A note for builders never reaches a built page: search `dist/` for the word `verify`.
14. Plain words, short sentences, no praise of the museum, no promise about the future.
15. **`LICENSE.md` stays as it is** until the founder says yes in the chat (OPEN-3, point 22-3). On 26 December it gave the MIT
    licence to `scripts/` only. You write the proposed text into the pull request: the MIT licence for `site/`, `tools/`,
    `workers/`, `tests/` and `.github/` too, and for `data/`, `schema/` and `derived/` the words of the licences page. Until the
    yes the licences page says only what `LICENSE.md` says: its line on the source code names the folders that the file names.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-22 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-22-about ../int-wo-22
   origin/main && cp -Rc node_modules ../int-wo-22/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. `grep -rn 'verify-at-launch:' content/en` gives the list of the day. Compare with section 3 and put it into the table of rule
   2.
5. Read the licence with `pdftotext -layout` into your scratch folder. Find the two articles in the part that holds (not in the
   general terms at the front, which are for another product). Compare with the present sentence of `licences.md` by a script.
6. Print what the pages speak of: records by class, sources by licence class, pictures by licence and holder, layers of the map,
   records below the floor, `left` rows. One script, in your scratch folder, that reads `data/`, `schema/` and `derived/`.
7. Answer the notes page by page, in this order: licences, sources, data, method, privacy, accessibility, help, press, report,
   cite, disclaimer. One commit for each page.
8. BUILD `npm run build`. Read each number of the built pages against the script of step 6.
9. Follow every link of these pages inside the museum. The outside addresses go into a list for the founder's look (order 25).
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `claims` (each number of the museum about itself comes from data), `coverage`, `licences`, `sources`, `links`, `textlinks`,
  `voice`, `ledes`, `residue`, `html`, `contrast`; `tests/check-launch.test.ts`.
- New tests: the credit of the height model on the page is the text of the tile tool, sign by sign; the coverage table has a row
  for each class and each chapter; no built page holds `verify-at-launch`.
- Numbers to reach: 0 notes left, except those of rules 9 and 10, each named; 0 digits typed for a count of the museum.

## 8. Read what you made

- A fresh helper reads all 13 built pages, whole, and makes a list of every sentence that claims something. For each it finds the
  file, the check or the number that proves it. A sentence without a proof is a fault.
- It opens 20 pictures, 20 records of 20 different sources and 10 data files, and compares licence and credit with the page.
- It reads the pages as three people: somebody who wants a picture taken down, somebody who wants to reuse the data, and somebody
  who asks who wrote this. Each must find the answer in two steps from `/about/`.
- Look for: a sentence of the sister museum that is not true here; "all", "every" and "never" without a check behind them; a
  source in the table that no record cites; a licence that the page calls free and the record does not.

## 9. Done when

The pull request shows: the table of the 26 notes with the answer of each; the notes that stay, with who must answer; the two
articles beside the page with 0 differences; the numbers of step 6 beside the built page with 0 differences; the claims that the
helper read and the faults repaired; the three pages of rule 10 with the day of the reading; the proposed text of rule 15, with
the words "not in `LICENSE.md` before the founder's yes"; the list of outside addresses; checks and tests as printed; the lines of
the launch check that are left for these pages. Both CI jobs pass.

## 10. Stop and ask

- A sentence is false, and the true one would change a promise of the museum (a licence, privacy, what is stored).
- A source on the drive has terms that differ from its class in `schema/licences.json`.
- The licence of the height model says something else than rule 6.
- A picture or a data file has no licence that the page can name.
- A page needs a legal statement that no document of the museum holds.
