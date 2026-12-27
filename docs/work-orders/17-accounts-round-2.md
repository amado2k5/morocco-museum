# Work order 17 · Accounts, round 2: towns, regions, provinces, people, rulers, monuments, events, groups, works, subjects

State: under way since 27 December 2026. On `main` with this file: 9 main towns and 5 of Western Sahara, 52 regions,
provinces and prefectures, 28 monuments, 19 people of learning and of the old states, 19 events, 5 groups. The other towns and
provinces, more people, the objects and the subjects follow in pull requests of their own (entry 47 of the questions).
Written on 26 December 2026; the builder's decisions of that day are in the rules. A
question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section
10).

## 1. Goal

Every region, province and prefecture has its account, and so has every record of importance 1 and 2 of the classes below, the
towns among them, and every ruler of importance 3 of a Moroccan state. A visitor who follows a link from a chapter comes to a
page that tells something, with its sources.

## 2. Before you start

- Merged: work order 16. Its two waiting chapters may still be open, when each has its line in `QUESTIONS.md`.
- On `main` since 26 December 2026: the check `coverage`, the line `care:`, and the token of rule 5.
- Read, whole: work order 16. Its rules 1 to 13 bind here, with the one change of rule 3 below. Then `docs/editorial/writing.md` and
  `docs/editorial/frames.md`; `18-page-types.md`, the rows of the classes; `schema/living.json` and `schema/caution.json`, the part
  `about`; decisions D43, D47, D60, D73.
- Read as models: `content/en/place/mellah-of-fez.md`, `content/en/event/rif-war.md` and `content/en/topic/tifinagh.md`. These three are written and are not written again.
- Lessons: as in order 16.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| Regions, provinces, prefectures | 12, 62 and 13; ten of the 87 have the flag `western-sahara` | CC0; the census by its source record |
| The count of the census of 2024 | the facts `population`, `households`, `urban population` and `rural population` of the unit's record, from `source/hcp-census-2024` | by the source record |
| Places of importance 1 | 9: Agadir, Casablanca, Fez, Laayoune, Marrakech, Meknes, Rabat, Tangier, Tetouan | CC0 |
| Other places of importance 2 | 60: 42 cities, 14 towns, 2 communes, Sijilmasa and Volubilis | CC0 |
| Other records of importance 1 and 2, counted on `phase-a-classes`, which is merged, before the orders 03 to 06 | people 54, events 10, monuments 6, topics 5, groups 2; the orders add more | by record |
| The library and the packets | as in order 16, section 3 | as there |

## 4. Output

- `content/en/<class>/<slug>.md` with `<slug>.cites.json`, for the classes `place`, `person`, `monument`, `event`, `group`, `work`,
  `topic`, and for `route` and `object` where a record has importance 1 or 2.
- Rows of `schema/gaps.json` and `schema/record-fixes.json`, as order 16 has them; the packets in `$MUSEUM_WORK/packets/`.

The model of a fact of a unit, from `data/place/`: the number stands in the record and is never typed into a text.

```json
{"k": "population", "v": 53298, "at": "2024", "s": 0}
```

The model of an opening, from `mellah-of-fez.md`: a year, a person and a thing in the first sentence.

```
In 1879 a rabbi of [Fez](/place/fez/), Abner Hassarfaty, counted his quarter: ten streets, 235 houses, 1,461 rooms and 5,844 people. {cite:hesperis-annual-volume-1934 p.320 "5.844 personnes|dix rues"}
```

## 5. Rules

1. **The sequence.** The nine places of importance 1 that are no unit; then regions, provinces, prefectures; then people of
   importance 1; then the rulers of importance 3, in batches of their own, by the order of states of rule 14 of order 16; then
   monuments, events, groups, works and topics of importance 1; then the same classes of importance 2, with the places last; then
   routes and objects of importance 1 and 2. In each class by the first year, the oldest first, and by id where years are equal or
   missing. A script prints the list, and you choose nothing.
2. **One pull request holds** at most twenty texts of one class.
3. **The second reader.** These texts always get one: a text with a care notice, with a living person, or with a matter of a word list
   of the strands (`frames.md`, section 4). Of the others, one in five: the first, the sixth, the eleventh and the sixteenth of the
   batch by the list of rule 1. When the reader finds a sentence that says more than its page in one of these, all others of
   the batch are read too. The rest is rule 6 of order 16.
4. **The floors** (`writing.md`, section 3): 500 words, 10 citations and 3 sources for a town of importance 1 (the floor of a
   land); 250 words and 5 citations for a town of importance 2 and for a region, a province or a prefecture; 200 words and 4
   citations for a ruler; 150 words and 3 citations for any other person, a monument, an event, a work, a group, a topic, an
   object and a route. A text below its floor: rule 12 of order 16.
5. **A unit** (region, province, prefecture) tells: the seat and the ground; three to five turns of its history, each with a place of
   the unit by link; the count of the census.
   - The count comes from the unit's record by a token that the build fills: `{{fact:population}}` gives the number with its day and its source,
     "1,234 (2024)". The others are `{{fact:households}}`, `{{fact:urban-population}}` and `{{fact:rural-population}}` (`fillFacts` in
     `site/lib/prose.ts`). Write no citation after it, and type no count. A token that the record cannot fill stops the build.
   - Many units are younger than their history. The text says which act made the unit only when a source gives it, and speaks of
     "the land that is this province" for older times.
   - Two units never share a paragraph. What belongs to a whole land stands in the account of the land, and the unit links to it.
6. **The ten units with the flag `western-sahara`:** Aousserd, Assa-Zag, Boujdour, Dakhla-Oued Ed-Dahab, Es-Semara, Guelmim-Oued
   Noun, Laâyoune, Laâyoune-Sakia El Hamra, Oued Ed-Dahab and Tarfaya, by the flag of their records on 26 December. The page
   carries the standing note. The text uses the museum's own words of `frames.md`, section 4, "The Sahara", and none of the words
   that stand only in a view. It says "Morocco's administrative division of 2015" for the unit. It says nothing on status, on a
   vote or on a plan, and it links to `/story/western-sahara-perspectives/`. Each of the ten has a second reader.
7. **A person who may be living** (no date of death in the record): frame 7. The text rests only on an official text or a published
   academic source. It tells the office, the work or the record in sport or the arts, with its years, and nothing of private life,
   health, family, belief or wealth. Where the library has neither source, there is no account: the record's page stands without
   one, and the id stands in the list of the pull request, with no row of its own. No encyclopedia fills the place.
8. **A person known for a trial, a protest or as a victim** gets no account (frame 7). An account of an event does not name them.
9. **A monument in use** (a mosque, a shrine, a synagogue, a church): the text tells its building and its history. It says who may enter
   only when a source says it, with the day. **A site of human remains**: frame 5; the text speaks of the people who are buried
   there.
10. **An event** with dead, captives or a sack carries the line `care:`. The numbers of an army and of the dead are given each with its
    source, and the text says which side counted.
11. **A group** is called what the source calls it. The museum does not sort people into "Arabs" and "Amazigh". A story of descent is a
    report: "by the tradition of the order, …".
12. **A work** is told from the work itself or from a study of it: who wrote it, when, what it holds, which copy or print the museum's
    library has. A work of religion is described and not judged. No verse is typed.
13. **A topic** tells the subject through the ages and links the records of `schema/topics.json`. `topic/makhzen` leaves the model of
    "the land of the government and the land of dissidence" to its card (order 18).
14. **A route** that carried enslaved people says so, with its sources (`frames.md`, section 4, the strand of slavery). Order 14 left
    this to you.
15. **A matter of the register:** rule 10 of order 16. The packet names the row, the text tells what all agree on, and one sentence
    says that the positions differ.
16. **A record of islam.museum** with a copied text: this museum's account stands as the account on the page, as rule 21 of order 16
    has it. The copy stays in the record, and its link to islam.museum stays on the page.
17. **What makes a reader come.** The last sentence says why a visitor meets this person or thing here: the tie to Morocco, in words,
    from the record or a page.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-17 &&`. Two environments are used, each set in
the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-17-<class>-01 ../int-wo-17
   origin/main && cp -Rc node_modules ../int-wo-17/node_modules`. Each later batch is a new branch `wo-17-<class>-<nn>` from
   `origin/main` in the same worktree.
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Print the list of rule 1: id, importance, first year, flags, account yes or no, reader yes or no. BUILD `node tools/check/run.ts
   coverage`, and keep its table.
5. For each batch: one packet for each text, as order 16, step 6. A helper may make the packets of five units of one land in one go;
   each unit still has its own file.
6. For each text the steps 7 to 9 of order 16: write, `verify.py`, `hard-facts.py --deep` with the path of the file, `npm run check`.
7. The readers of rule 3. Repair, and let the same reader read again.
8. Compare the texts of the batch with each other by a script: no run of 12 words stands in two of them, outside names and
   citations.
9. One commit for five texts at most, each with its `.cites.json`. Push.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `cites`, `voice`, `care`, `territory`, `lives`, `safety`, `ledes`, `links`, `honorifics`, `quran`, `values`, `closed`,
  `coverage`, `floor`, `claims`, `scripts`.
- No new test: this order changes no code.
- Numbers to reach: 87 units with an account; every ruler of importance 3 of a Moroccan state; importance 1 all; importance 2 at 80% or more in each class (T4), and the list goes on to
  its end; 0 markers that are not verified; 0 living persons without a source of rule 7; 0 runs of words in two texts.

## 8. Read what you made

- Ten pages of each batch as a visitor, at 390 pixels: is there a reason to read on after the first sentence?
- Every text on a living person, in full, with its sources.
- Every number of dead, of an army or of a people, against its page.
- Look for: a province told as if it were as old as its towns; the birthplace of a person taken for the place of their work; "still",
  "today"; a woman told only as a wife or a mother where the page says more; the word "tribe" where the source has none; a colonial
  officer's judgment without the officer's name.

## 9. Done when

Each pull request shows: the texts with words, citations and sources beside their floors; the last line of `verify.py`; which texts had
a reader, what the reader found and what was changed; the persons without an account by rule 7; the rows for `gaps.json` and
`record-fixes.json`; the differences with islam.museum, for the founder; checks and tests as printed. Both CI jobs pass. The last one
shows the table of step 4 before and after, by class and by importance.

## 10. Stop and ask

- The points of section 10 of order 16.
- A living person has an official text that tells of a trial, an illness or a family matter, and the office cannot be told without it.
- A batch has more than five texts that cannot reach their floor: the class needs sources before it needs texts.
- An account would have to say to which state a place belongs.
- A group or a work of the list stands on the content-safety list, or a source about it does.
