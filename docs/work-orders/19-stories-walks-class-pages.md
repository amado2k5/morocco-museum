# Work order 19 · Stories, walks and the pages for a class

State: written on 26 December 2026; the builder's decisions of that day are in the rules. A
question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section
10).

## 1. Goal

The Stories hall holds twenty stories or more, one of them at least a long view through the chapters. There are walks along roads,
walls and rivers that the museum already holds, and one journey through the lands. Every hall and every list of a class opens with a short introduction that has its
sources. No text of this order says anything that a merged account does not say.

## 2. Before you start

- Merged: work orders 16 and 17, and work order 14 for the walks. Work order 12 for the pictures: only a picture with the word `ok`
  in `schema/media-review/` stands in a story.
- On `main` since 26 December 2026 (pull request 27): the kind `walk` (`site/lib/story.ts`) and the introductions of the lists
  (`site/lib/intros.ts`). No walk and no introduction is written yet.
- Read, whole: `docs/editorial/writing.md`; `docs/editorial/frames.md`, frames 2, 4 and 5; work order 16, rules 1 to 13, which
  bind here; `site/lib/story.ts`, the head and `parseStory`; `02-concept-and-journeys.md`, sections 3 and 4.
- Read as a model: `content/en/story/western-sahara-perspectives.md`. No story with parts was in the repository on 26 December.
- Lessons: as in order 16.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| The merged accounts of the orders 16 and 17, with their `.cites.json` | as those orders left them | the museum's own |
| `site/config/site.json`, `long_view` | `min_chapters` 12, `max_share` 0.25 | – |
| The floors of `tools/check/launch.ts` | 20 stories; one long view | – |
| `data/route/` | none on 26 December; order 14 makes them: one Roman route, medieval roads, crossings | by route |
| `data/_atlas/rivers.json` | 4 rivers: Moulouya, Sebou, Oum Er-Rbia, Sous | public domain |
| Classes of records with a list of their own | 17 in `schema/classes.json`; a class without records has no list | – |
| Halls | 7: time, land, doors, people, collection, library, stories | – |

## 4. Output

- `content/en/story/<slug>.md` with `<slug>.cites.json`: the kinds `exhibit`, `long-view` and `walk`. The kind `perspectives` belongs to
  order 18.
- The introductions of the listing pages, in `content/en/list/<name>.md`.

The form of a story, as `parseStory` reads it. The words in angle brackets are yours to fill; nothing else is added.

```
---
title: <the title>
kind: exhibit
line: <one sentence for the lists and the first slide>
by: <the name of the model that wrote the text>
written: <the day, as 2026-12-26>
---

<the opening: one paragraph, with its citations>

## <the title of a part>

:: picture media/<id>

:: period period/<id>

<the text of the part, with its citations>
```

A directive has an empty line above and below it. `:: place <id>` takes a place or a monument, and `:: see <id>, <id>` names records to
go on to. A story about painful history adds `care: <kinds>` to the front part.

## 5. Rules

Stories:

1. **The list of the stories.** You write these, in this order: the long view of water; one exhibit for each of the 14 lands, by
   id, which walks through the chapters of that land; then the long views of trade, of crafts, of law and of science. With the
   story on Western Sahara, which exists, that makes twenty. You choose no other subject. A story on one person or one object is
   not among the twenty; order 23 may propose one in `QUESTIONS.md`.
2. **Only from merged accounts.** A story adds no fact that an account does not hold. Each part carries the citations of the sentences
   that it retells, the same markers, sign by sign. A script compares: every marker of a story stands in an account on `main`.
   What an account lacks is first added to the account, in a pull request of its own by order 17, and then told.
3. **A part** (`##`) has 80 to 120 words (`writing.md`, section 3). The build stops at a part with more than 120
   (`PART_WORDS` in `site/lib/story.ts`). You do not change the constant.
4. **The floor:** 800 words and 15 citations for a story. With parts of 80 to 120 words that is eight parts or more. A story that
   cannot reach it is not written, and its line stands in the pull request with the accounts that are missing.
5. **One picture or one map for each part:** `:: picture` with a picture that shows what the part tells, or `:: place`, which draws the
   small map. A picture of another place or another time is not used to fill. What frame 5 never shows is not shown, and a picture
   with the word `veil` stands in no story. A part on a painful event has a map or the picture of a place.
6. **A long view** follows one subject through time: every part has its `:: period`, the parts go forward in time, there are 12 chapters
   or more, and no chapter has more than a quarter of the parts. The build stops when one of these fails. When the merged accounts
   carry the subject in fewer than 12 chapters, the long view waits, and the pull request says which chapters are silent.
7. **A matter of the register** stands in no story of this order. A story that comes near it links to the card and says nothing about the
   matter. Where the card waits, the story says in one sentence that the positions differ and links to the account.
8. **A story is not an account cut in pieces.** It keeps one thread, and each part ends where the next one begins. No sentence of an
   account is copied whole, except a sentence with a number or a date, where another word could change it.

Walks:

9. **A walk is a list of records with a place, in the order of a route that you do not invent.** The route is a road, a wall or a river
   that a record or the atlas already holds. The stops of a road are the stops or rows of its route record. The stops along a river
   or a wall are records that a record or the atlas puts on it, in the order of the line.
10. **Which walks:** one for each route record with five stops or more that have a page. Then one for each of the four rivers,
    when five records or more with a page lie on it by the data. Then the one journey of rule 15. No other.
11. **A stop** has three sentences and one question (`02-concept-and-journeys.md`, section 3). The first line under its heading is
    `at: <id>`, the id of a place or a monument and of nothing else, and an empty line follows. The build stops at a stop without it. The
    question is the last paragraph and ends with a question mark. A child of ten can answer it by looking at the picture or the map.
    The three sentences come from the account or the record of the stop, with their citations. The floors of the rules 3 and 4 do not
    bind a walk; the 120 words at most of rule 3 do, the question counted.
12. **No distance and no time** that a tool did not measure. The page may print what the build computes; the text prints none. The walk
    does not say that a way can be walked: a source would have to say so.
13. **A gap in the route is a gap in the walk.** Where the route record says that no source names the way, the walk says so between the
    two stops.
14. **No picture behind a notice** and no page with the care notice of violence is a stop, because children walk here. A stop that falls
    out for this reason is named in the pull request.
15. **"A journey through the lands"** is the one walk that follows no line of a record. It has one stop in each land, from north to
    south. Its first part says that it follows no road. It takes the place of the walk "Walk the land" that the concept promises.
    Every other walk follows a line that a record or the atlas holds.

The pages for a class:

16. **Which pages:** the 7 halls, and the list of each class that has records. One introduction each, in
    `content/en/list/<name>.md`, with `<name>.cites.json`. `<name>` is the address of the page with "-" for "/": `people.md`, `people-all.md`,
    `library-sources.md` (`INTRO_PAGES` in `site/lib/intros.ts`). The front part has `by:` and `written:`.
17. **An introduction has 60 to 120 words** and is cited like any text. It says what stands on this list, where the records come from, and
    what is missing. It begins with a thing or a place and not with "This page".
18. **A number of the museum about itself** is never a digit that you type (the check `claims`). An introduction has no token, so its
    sentences do without such a number.
19. A list that holds records in Western Sahara, in Ceuta or in Melilla says nothing on status in its introduction; the pages of the
    records carry the note.

All:

20. **The packet** of a story or of an introduction is short: the accounts and the sentences that it retells, each with its marker, in the
    order of the parts; the pictures with their ids and their word in the review; the matters of the register that lie near. A
    script checks the markers against the accounts, and `verify.py` runs on the finished file.
21. **Who writes and who reads.** You write the stories with a care notice; a helper on your own model may write the others. Every story
    and every walk has a fresh reader (order 16, rule 6). The reader has two more questions: does the story say something that its
    accounts do not say? Does it leave out, for the sake of the story, the hard part that the account tells?
22. **One pull request holds** at most three stories, or three walks, or all introductions of one hall and its classes.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-19 &&`. Two environments are used, each set in
the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-19-<slug> ../int-wo-19
   origin/main && cp -Rc node_modules ../int-wo-19/node_modules`. Each pull request is a new branch from `origin/main` in the same
   worktree.
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Print with a script, for each story of rule 1: the merged accounts that carry it, by chapter; the pictures with the word `ok` for each.
   A story without enough of them is named now, not after it is written.
5. For each story: the packet (rule 20), the text, then INGEST `python3 -I tools/cite/verify.py --verbose
   content/en/story/<slug>.md`. Every marker is `verified`.
6. INGEST `python3 -I tools/cite/hard-facts.py --deep content/en/story/<slug>.md`, then BUILD `npm run build` and BUILD `npm run check`.
   Open the story and its show in the local server at 390 and at 1440 pixels.
7. The walks: print the routes of rule 10 with their stops, the page and the picture of each. Then write, as in the steps 5 and 6.
8. The readers of rule 21. Repair, and let the same reader read again.
9. The introductions, hall by hall, with the classes of each.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `cites`, `voice`, `care`, `perspectives`, `reviewed`, `licences`, `safety`, `links`, `ledes`, `quran`, `honorifics`,
  `coverage`, `claims`, `scripts`; `tests/story.test.ts`.
- No new test: this order changes no code.
- Numbers to reach: 20 stories and 1 long view on the launch check; 0 markers of a story that stand in no account; 0 parts without a
  picture or a map; an introduction for each page of rule 16; 0 digits typed for a count of the museum.

## 8. Read what you made

- Go through each show from the first to the last slide with the arrow keys, at 1280 × 720.
- Read each story beside its accounts: what did the thread leave out? Is it the hard part?
- Do each walk as a child would: read the question, look at the picture, answer.
- Read all introductions one after the other. They must not sound alike.
- Look for: a picture of another town; a link word that makes a cause of two facts ("so", "therefore") where the account has none; a
  walk that jumps over the sea; "you can walk from".

## 9. Done when

Each pull request shows: the stories or walks with parts, words, citations and pictures; the script of rule 2 with 0 markers outside the
accounts; the last line of `verify.py`; what the reader found and what was changed; what waits, with the reason; checks and tests as
printed. Both CI jobs pass. The last one shows the launch check without a point on stories.

## 10. Stop and ask

- A story of rule 1 has no merged accounts that carry it, and the twenty cannot be reached.
- A story is true in each part and one-sided as a whole.
- The route of a walk crosses the line of 27°40′ north, or passes Ceuta or Melilla.
- An introduction cannot say what a list holds without a sentence on a contested matter.
