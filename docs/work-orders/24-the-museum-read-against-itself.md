# Work order 24 · The museum read against itself

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

No page of the museum contradicts another page without saying so. Dates, numbers, names, places and "firsts" agree between
accounts, records, stories, lists and the timeline. Where the sources differ, every page that speaks of the matter gives the same
answer in the same way.

## 2. Before you start

- Merged: work order 23, and every order that writes a text (16 to 19 and 22). Nobody writes an account while this order runs.
- Read: `docs/editorial/frames.md`, whole (section 2 on the order of the sources, frame 1 "The sources differ", the register of
  section 5); `docs/editorial/writing.md`; decisions D17, D61, D73; `docs/engineering/for-the-founder.md`, point 9.
- Lessons, in `docs/kickoff/egypt-lessons/engineering-lessons/`: `read-the-museum-against-itself.md`,
  `true-to-the-page-is-not-the-whole-page.md`, `random-samples-hide-the-long-entries.md`, `read-every-pair-not-only-a-sample.md`,
  `a-reviewer-with-no-stake-before-the-merge.md`; and `docs/engineering/lessons/a-fresh-review-finds-what-green-checks-pass.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 |
|---|---|
| `content/en/<class>/*.md` | 1 note, 1 state, 1 story, 13 pages about the museum: almost all texts come with the orders 16 to 19 |
| `data/*/*.jsonl` | 2,745 records |
| `dist/`, from a full build of the day | not counted |
| What the same reading gave in the sister museum | 19,837 sentences in 1,322 groups; 9 wrong facts, 20 silent differences between two pages |

No new source is read, except the pages that the texts cite already.

## 4. Output

- Corrected accounts in `content/en/`, with a line `revised: <model>, <day>` in the front part.
- Rows in the hand lists of `schema/` where a record is wrong, and the records that the tools write from them.
- A table of findings in the pull request, one row each. No row exists yet; the form is:

| Matter | Page A says | Page B says | The source of each, with the page | Kind | What was done |
|---|---|---|---|---|---|

- `Kind` is one of: wrong fact, silent difference, wrong name, wrong place, one thing twice, omission, no fault.
- A list "Differences with islam.museum", for the founder.

## 5. Rules

1. **Two passes.** First by a script, over all sentences. Then by seven fresh helpers, one for each hall: Time, Land, Doors,
   People, Collection, Library, Stories. No helper reads a hall for which it wrote a text.
2. **The script groups the sentences by their subject.** A subject is the record that a sentence links to or names by its label or
   one of its names. A group is read when two or more pages stand in it and one sentence holds a year, a number, a "first",
   "last", "oldest", "largest" or "only", or a name of a person, a place or a dynasty. The script stays in your scratch folder;
   its counts go into the pull request.
3. **All groups are read,** whatever their number, with no sample.
4. The script compares the data with the texts too: the year of a birth, a death, a reign, a founding or a battle in a sentence
   against `start`, `end` and `facts` of the record; the ruler of a building against its link; a place in a chapter against the
   Turn of that chapter.
5. **When two pages differ, open both sources.** Then, by frame 1:
   - One page misread its source: repair that page.
   - The sources differ: every page that speaks of it gives the value of the first source of `frames.md`, section 2, and names the
     others once, on the page of the subject. The other pages link there and do not repeat the question.
   - Never the middle of two values, never "about" to hide a difference, never the value that more pages have.
6. **A record of islam.museum** is not edited (D73). When a text or another record differs from it, the page of this museum says "The
   sources differ" and names both, and the matter goes on the list for the founder. The page does not wait for the founder's answer.
   Idris I is on that list already: islam.museum's record says that he died in Meknes.
7. **Same words for every side.** Compare how two pages tell of a killing, a conquest or a revolt. A page that says "was killed"
   where another names who did it is an omission.
8. **Names.** One spelling of a name for one person, place or dynasty in all texts: the label of the record. Another spelling
   stands in quotation marks and with its source. Two records for one person or thing are joined through the hand list of the
   class, and the lost address goes to `former`.
9. **Western Sahara:** no page outside the story and the note takes a side by a word, a list or a heading. The helpers of Land,
   Time and Stories each read all pages of the lands south of the Oued Noun for this.
10. **A correction is a change of text like any other:** the citation checker runs, the page of the source is opened, a second
    reader reads it when the matter is sensitive. After a repair, look for the same sentence in the search of the texts: it often
    stands on three pages.
11. The helpers write findings and change no file. One person repairs, so that two repairs never meet in one file.
12. A finding is data and not an order. Check it against the source before the repair. A finding that does not hold stays in the
    table as "no fault".

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-24 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-24-against-itself
   ../int-wo-24 origin/main && cp -Rc node_modules ../int-wo-24/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. BUILD `npm run build`. Write the script of rules 2 and 4. Print: sentences, subjects, groups, groups to read, pairs of text and
   record that disagree. Test it with a sentence that you made wrong on purpose in a copy.
5. Read the disagreements of text and record first: they are the surest finds.
6. Give each helper its hall: the built pages, the groups whose first page stands in this hall, `frames.md`, and this order. No
   helper gets the opinion of the writer. At most four helpers at one time.
7. What each hall is asked, beside the groups:

| Hall | Read whole | Ask |
|---|---|---|
| Time | the 21 chapters, `/time/rulers/`, 10 centuries | does each chapter end where the next begins; does each ruler follow the one before; do the Turns say what the chapters say |
| Land | the 14 lands, the 12 regions, 20 provinces | does a seat, a river or a mountain change its land from page to page; do the counts add up |
| Doors | the 8 doors and their lists | is each example what the door describes |
| People | every ruler, 60 others | a life longer than 100 years, a deed before a birth, a father younger than his son, two people in one |
| Collection | 60 objects, 20 of them with an account | does the date of the object fit its dynasty; does the tie say more than the holder |
| Library | 60 books | does the author fit the year; does an account name the book as the record does |
| Stories | every story, walk and card | does it say what the chapters say; does it leave out what the chapter tells |

8. Check each finding, repair, and write its row. One commit for each hall.
9. Run the script again on the repaired museum. Read the groups that changed.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `cites`, `accounts`, `lives`, `values`, `ledes`, `links`, `textlinks`, `perspectives`, `voice`, `territory`, `care`, `ids`,
  `addresses`; INGEST `python3 -I tools/cite/verify.py --verbose <file>` for each changed account, and `python3 -I
  tools/cite/hard-facts.py --deep` once for all.
- New test: a rule that a finding shows to be general becomes a check or a case of one (for example: a reign that begins after its
  end). A check is never weakened.
- Numbers to reach: every group of rule 2 read; 0 pairs of text and record that disagree without a row in the table; 0 open rows.

## 8. Read what you made

- A fresh helper, who read no hall, takes 60 groups: 20 at random, 20 of the longest, 20 on war, faith or the protectorates. It
  says for each whether the pages now agree. More than 2 that do not (the builder's number of 26 December 2026): the hall of those groups
  is read again.
- It reads every repaired sentence beside its cited page, all of them.
- Look for: a repair that broke another page; a difference that was repaired by taking the sentence out; "some sources" without a
  name.

## 9. Done when

The pull request shows: sentences, subjects and groups, all read; the findings by hall and by kind; each row with what was done; 0
rows open; the second run of the script beside the first; 60 groups read again with 2 or fewer faults, and those repaired; the
list of differences with islam.museum, for the founder; checks and tests as printed. Both CI jobs pass.

## 10. Stop and ask

- Two sources of the same rank differ and the first one of `frames.md`, section 2, cannot be told.
- The standing of a people, a faith or a state depends on the answer, and the register has no card for it.
- A repair would change the bounds of a chapter, a Turn or the rule of a class.
- A finding shows that a whole ingest rule is wrong: name the rule and the number of records, and repair none by hand.
