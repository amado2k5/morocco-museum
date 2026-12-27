# Work order 16 · Accounts, round 1: chapters, lands, doors, dynasties, rulers

State: begun on 27 December 2026. Written and read twice: 18 chapters, 14 lands, 8 doors, 14 states and 34 rulers; the later states and rulers, and three chapters, are open (`QUESTIONS.md`, 45 and 46). Written on 26 December 2026; the builder's decisions of that day are in the rules. A
question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section
10).

## 1. Goal

Every chapter, every land, every door, every state and dynasty of the museum, and every ruler of importance 1 and 2 has its account.
Each sentence stands on a page that the writer opened. Where the library is short, the page says so.

## 2. Before you start

- Merged: work orders 03 to 06 and 08; the checkpoint of phase A with the four example texts (section 4) and the checks `care`,
  `perspectives` and `voice`.
- On `main` since 26 December 2026: the check `coverage`, the row of a text below its floor, and the line `care:`. `node tools/check/run.ts
  coverage`, by itself, prints the words, the citations and the sources of each text beside its floor.
- Read, whole: `docs/editorial/writing.md` (the method; it binds every step here) and `docs/editorial/frames.md` (the seven frames,
  the strands, the register, the word lists); `18-page-types.md`, the rows of the five classes; decisions D17, D43, D59, D60, D73.
- Read as models: the four texts of section 4 with their `.cites.json`, and the packets
  `/private/tmp/claude-501/s/353991817364/scratchpad/helper-packets/1-rif-war.md`, `4-idrisids-and-fez.md` and `5-mellah-of-fez.md`
  in the same folder. A restart clears that folder. When it is gone, rule 2 says all that a packet needs.
- Lessons: `the-newest-document-on-the-shelf-is-not-the-newest-document.md`, `a-date-in-ocr-text-needs-a-second-witness.md`,
  `a-fresh-review-finds-what-green-checks-pass.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| Subjects | 21 chapters (`schema/periods.json`), 14 lands, 8 doors; the states of `schema/states.json` and their rulers as orders 03 and 04 left them | CC0 |
| The full text of the library, by `tools/cite/find.py` and `page.py` | 397 of 914 source records have their pages in the index, 175,432 pages | the class `lic` of each source record: 280 `pd`, 73 `read-only`, 20 `stated-pd`, 14 `official-cite`, 9 `morocco-pd`, 1 `nc` |
| Books with a record and no page in the index | the other source records; a page of them cannot be cited | they are leads for a request |
| The documents shelf (`schema/documents.json`) | 14 documents; order 08 adds more | `official-cite` |
| Research data that waits for this order (order 09) | 5 sets: `source/arab-andalusian-metadata` for the account of Arab-Andalusian music; a link to the 3D model of the jaw Irhoud 11 in the sources of Jebel Irhoud, not shown; links to MedAfriCarbon and to the maps of the western High Atlas in the sources of the chapter of deep time; a link to the Hassani folktale if a page about Hassani letters is written | `schema/imports.json`, the rows that say `work order 16` |
| The records that the text links to | `data/` | by record |

No order reads the web for an account. A missing source is one line in
`/Volumes/LaCie/country-museums/harvest-requests/morocco.md` (what, why, address), and the text goes on with what is there.

## 4. Output

- `content/en/<class>/<slug>.md` with `<slug>.cites.json` beside it, for the classes `period`, `land`, `door`, `state`, `person`.
- Rows of `schema/gaps.json` for texts below their floor (rule 12); rows of `schema/record-fixes.json` for records that a page proves
  wrong (rule 11).
- The packets, outside git, in `$MUSEUM_WORK/packets/<class>/<slug>.md`. `$MUSEUM_WORK` is
  `/Volumes/morocco-build/work`. They quote books that the museum may only read, so they never enter the repository.

The models, on `main`:

| File | What it shows |
|---|---|
| `content/en/state/marinid-sultanate.md` | a plain account of a dynasty |
| `content/en/state/idrisid-dynasty.md` | a founding on which the sources differ; a matter of the register beside its card |
| `content/en/event/rif-war.md` | the care notice; numbers each with its source; the last part "Who speaks here"; a card that waits |
| `content/en/place/mellah-of-fez.md` | the community's own writer first; three years for one event |

The model of a front part and of a sentence that says what is missing, from `rif-war.md`:

```
---
by: Claude Fable 5.2
written: 2026-12-26
care: violence, famine
---

No source in the library counts the dead of the Rif. Harris writes that by 1926 war, sickness and famine had laid the country waste, and that in almost every village the wounded lay without care. {cite:walter-b-harris-france-spain-and-the-rif p.304 "sickness and by famine|wounded lay without treatment"}
```

You write your own model's name in `by:` and the day of writing in `written:`.

## 5. Rules

The rules 1 to 13 bind the orders 17, 18 and 19 too.

1. **Every text has two steps: the packet, then the text.** Nobody writes a sentence before the packet of its page is verified.
2. **The packet** is made by a helper on a cheaper model, one packet for one page. It has these parts, in this order:
   - the frames, strands and order of sources that bind the page;
   - "Read this first": what the library holds on the subject, and whose voices are missing;
   - numbered points along the outline of `writing.md`, section 3. Each point has the marker, ready to copy; the words of the page,
     short; what it says; who speaks, when, and with what standing;
   - where sources differ: both, side by side, marked "sources differ";
   - "Not found in the library"; "Sources that look alike but must not be used"; "What a careful reader would miss";
   - "On the drive, not yet citable": a finding in a file without a source record, with its path and the licence of its manifest
     line. Nothing is cited from it until order 00 has put it on a shelf;
   - "Verification": the command, its last line, and the number of markers.
3. **The packet is checked before it is handed on.** Its markers are copied into a scratch file, and `tools/cite/verify.py` finds
   every one `verified`. A script compares every quoted run of words with the text of its page. A packet with a marker that fails
   goes back to its helper.
4. **Who writes.** You yourself, not a cheaper helper, write every page with a care notice, a card, a living person or a matter of the
   register (`frames.md`, section 5). A helper on your own model may write the others, with this order and `writing.md` in full.
5. **From what.** The writer uses the packet and the pages that they open themselves, and nothing else: no memory, no encyclopedia.
   The writer reads, themselves, every page behind a sentence about killing, slavery, forced conversion, the standing of a faith or
   the name of a people. Then come steps 7 to 9 of `writing.md`, section 1.
6. **The second reader** is always a fresh helper that has seen neither the packet nor the notes. In this order every text has one. For a page with a care notice or a card the reader reads every cited page. The reader answers three
   questions:
   - Which sentence says more than its page?
   - Which hard fact does the page tell, and the text leaves out?
   - Where does a position stand in the museum's own voice?
   The writer repairs, and the same reader gets the repaired page once more. A text does not merge with a reader's "no". A "no" that
   stands after the second reading takes the text out of the pull request and puts one line into `QUESTIONS.md`.
7. **What a text does when the library is short.** It never fills.
   - The page says in words what its sources are and whose voices the library does not hold. The model is "Who speaks here", the last
     part of the Rif War.
   - A count that no source gives is named as missing.
   - A number, a date or a founder on which sources differ is given as each source gives it, with the source in the sentence. The
     text does not choose, round or average (frame 1).
   - A matter of the register whose card is not there yet: rule 10.
8. **Quoting.** A source of the class `read-only` is told in the writer's own words and never quoted. The one quotation of a text
   comes from a class that `writing.md`, section 2, names; `morocco-pd`, `stated-pd` and `nc` are not among them.
9. **Pages and dates.** A page number is the leaf of the scan, as the tools print it. A date from a scan stands only with a second
   witness on the same page. A Hijri date is converted only as the edition converts it. Where the newest document on the shelf is
   older than a year before the day of writing, the sentence begins "As of <day of the document>", and a note
   `<!-- verify-at-launch: … -->` asks what came after.
10. **A matter of the register** is not told in an account of this order. The account tells what all parties agree on, and ends the
    passage with one sentence that sources and parties hold different positions on it. Where a card exists, the sentence links to
    it. The card is work order 18, and no writer makes one here.
11. **The record.** The text never contradicts its record in silence. A record that a page proves wrong is repaired by a row of
    `record-fixes.json` with the reason and the page. A record of islam.museum is never edited (D73): the text says "The sources
    differ", names both, and the pull request lists it for the founder. The first case is Idris I
    (`person/idris-ibn-abdallah`): islam.museum's record says that he died in Meknes. Read the chronicles on it.
12. **A floor that cannot be reached.** The check `coverage` holds the floors below. A text whose pages in the library do not carry
    its floor is merged short, with a row in `schema/gaps.json` (`_phase-a-builds-3.md`, row 10): the id (`text`) of the record,
    the floor, what it has (written by the tool), one sentence of reason, and at least three entries of sources and words that
    were searched. No fixed line stands on the page. A true short text is right. No sentence is written to reach a number.
13. **Care.** An account that tells of killing, a siege with famine, slavery, torture, forced conversion, an epidemic or an
    earthquake with its dead carries the line `care:` with its kinds (`violence`, `slavery`, `famine`, `epidemic`, `earthquake`). It
    names the dead as people, gives no detail of a body, and puts the words of the doer into quotation marks (frame 4).
    - The record carries the notice, and the text names the same kinds. The check `care` compares the two lists and refuses a kind that
      stands on one side alone, so that the page and the data agree.
    - Where the record has not the kind yet, a row of the list `care` in `schema/record-fixes.json` gives it, in the same commit as the
      text. `period/morocco-today` is an example. A land and a door take the kind from the same list, by their id (`tools/ingest/base.ts`).

The rules of this order alone:

14. **The sequence.** The 21 chapters in the order of `periods.json`; the 14 lands by id; the 8 doors by id; the states and dynasties
    by their first year; the rulers of importance 1 and 2 by the same order of states, and in each by the first year of rule.
    Rulers of importance 3 are not in this order: order 17 writes them, as batches of their own.
    `state/marinid-sultanate` and `state/idrisid-dynasty` have their accounts from phase A and are not written again.
15. **Two chapters wait** for documents that order 00 or 08 puts on the shelf. You go on with the next chapter.
    - `period/first-people` and `period/herders-farmers-rock-art` wait for the open articles in `articles/pmc/`: PMC9133045,
      PMC12823423, PMC7075909, PMC11845900 and PMC10806055 for Jebel Irhoud. The packet `helper-packets/2-jebel-irhoud.md` says what
      each carries.
    The order counts as done with these two open only when each has its line in `QUESTIONS.md` with the files that are missing.
    **`period/morocco-today` has an account from phase A, and it is short.** Its row in `schema/gaps.json` (`texts`) says why. You write the
    chapter out from the 107 files that order 00, rule 14, brings, and take the row away when the floor is met. The list of the files is
    `/Volumes/LaCie/morocco-museum-raw/documents/official/morocco-since-1999/REPORT.md`. Rules for them:
    - **Scans.** Most issues of the Bulletin officiel are scans without a text layer. The ground work read 17 of them on 26 December 2026 (852 pages: the Constitution of 2011, the Family Code in Arabic and French, Bulletin officiel 6340, 6440 and 6354, the three organic laws in French and five documents of the United Nations): `/Volumes/LaCie/morocco-museum-raw/ocr/<folder>__<file>/pages.json` and `book.txt`. It is machine reading: compare a quotation with the picture of the page before you use it. The page number there is the page of the PDF, not the printed one: say which you cite. Bulletin officiel 6380 (the organic laws in Arabic) keeps its own text layer and was not read again: look at its Arabic before you cite it. The report of the CNDH on Amazigh for 2021 was not read (Tifinagh). A scan not yet read cannot be cited; you read nothing by OCR. A missing reading is one line to `ground-work`.
    - **The Family Code** is cited as the text of 2004: later amendments are not in it. The two issues to cite are no. 5184 (Arabic) and
      no. 5358 (the official French translation); both are scans. The English translation on the drive is unofficial and is never cited.
    - **HCP.** Its documents are read-only: cited, not copied. Its figures are used with credit to HCP.
    - **The speech of 9 March 2011** is held in French only. The Arabic page linked from it is another speech, on the draft constitution.
    - **Pages that are not quoted.** `REPORT.md` lists pages of six reports of the United Nations at its end. They are not quoted, and
      no name from them enters the museum, a note or a commit (handoff, section 3, rule 2). The scans were not searched for such names:
      look at a page before you cite it.
    - **The United Nations, 2023 to 2026.** Nothing is stated beyond the two dated pages that the chapter cites
      (`source/un-webtv-sc-10260`, `source/un-sg-spokesperson-2026-10-31`), until the pages that the founder saves by hand arrive.
    - **A document of the United Nations is cited by its symbol** (S/RES/…, S/…). The site it was read on is only where the copy was.
16. **One pull request holds** at most one chapter, or two lands, or two doors, or three states, or ten rulers, so that the report of
    the reader fits it.
17. **The floors** (`writing.md`, section 3):

    | Kind | Words | Citations | Its parts |
    |---|---|---|---|
    | Chapter | 1,000 | 25, from 4 sources | three sentences of opening; parts in the order of time; "What remains", with links to records |
    | Land | 500 | 10 | the ground and the water; who lived there, one paragraph for each chapter that has records of the land; what to see |
    | Door | 600 | 12 | what it is and how to know one; how it came to be; three examples by link; the words for it, only from a source |
    | State or dynasty | 600 | 15 | where it rose; its seats; its widest reach; how it ended; what it built |
    | Ruler | 200 | 4 | how the rule began; what the sources tell, good and bad; how it ended |

18. **Three examples of a door** come from the records that work order 05 gave it. A door with fewer names those it has.
19. **A land or a state that reaches into Western Sahara** follows frame 3: the page carries the standing note, and the text names a
    place by its label and does not say whose it is. On 26 December one land had the flag,
    `land/sahara-oued-noun-to-oued-eddahab`. Any other text that names a place with the flag follows the same words.
20. **The chapters `period/protectorates` and `period/independence-hassan-ii`** cite at least one Moroccan source of the time or one
    study by a Moroccan historian, where the library holds one (`frames.md`, section 4). The first says in its first sentences what
    a protectorate was. The years of lead, the Rif of 1958 and the leaving of the Jews are matters of the register: rule 10.
21. **A ruler whose record is a copy from islam.museum** gets an account of this museum like the others. It stands on the page in the
    place of the copied text. The copy stays in the record, with its credit, and the link to islam.museum stays on the page.
22. **Jewish and Amazigh history, and the history of enslaved people, stand in every chapter** where the packet has pages on them,
    and not only on pages of their own. The packet of each chapter has one point for each strand of `frames.md`, section 4, or says
    "nothing found", with the words that were searched.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-16 &&`. Two environments are used, each set in
the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-16-<slug> ../int-wo-16
   origin/main && cp -Rc node_modules ../int-wo-16/node_modules`. For each later pull request a new branch `wo-16-<slug>` from
   `origin/main` in the same worktree; the slug is that of the first text in it.
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Print the list of rule 14 with a script: id, importance, account yes or no. It is the plan, and it goes into the first pull request.
5. BUILD `node tools/check/run.ts coverage`. Keep its table for the comparison at the end.
6. The packet (rules 2 and 3). The helper searches with INGEST `python3 -I tools/cite/find.py "<words>" --book <slug>`, in the language of
   each book, and reads with INGEST `python3 -I tools/cite/page.py <slug> v.<n> p.<n> --around 1`. Then, on the scratch file with the
   markers: INGEST `python3 -I tools/cite/verify.py --verbose <file>`. Up to four packets at one time.
7. The text (rules 4 and 5). Then INGEST `python3 -I tools/cite/verify.py --verbose content/en/<class>/<slug>.md`. Every marker is
   `verified`.
8. INGEST `python3 -I tools/cite/hard-facts.py --deep content/en/<class>/<slug>.md`. Without a path the tool reads every text,
   lands, doors and the cards (`.views.json`) too. Read its list against the pages.
9. BUILD `npm run check`. Repair the text, never the word list.
10. The second reader (rule 6), with the commands of the steps 6 and 8. Repair, and let the same reader read again.
11. Commit the text with its `.cites.json`, one commit for each text. Push.
12. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `cites`, `voice`, `care`, `perspectives`, `territory`, `safety`, `ledes`, `links`, `lives`, `honorifics`, `quran`, `values`;
  `coverage`, `floor`, `claims` and `scripts` when they exist.
- No new test: this order changes no code. A fault of a tool is a line in `QUESTIONS.md`.
- Numbers to reach: 21 chapters (19 while rule 15 holds), 14 lands, 8 doors, every state and dynasty, every ruler of importance 1 and 2; 0
  markers that are not verified; each text at its floor or with its row of rule 12.

## 8. Read what you made

- Read each page as a visitor, at 390 and at 1440 pixels: does the first sentence begin with a place, a year or a thing? Does the text
  repeat the line under the title?
- Read the 21 chapters one after the other, once all are there. Look for: one event told with two dates; a person who rules in two
  chapters under two names; a century that no chapter tells; the same paragraph twice.
- Look for: "golden age", "decline", "great"; a chronicler of a later century told as a witness; a defeat told only by the winner; a town
  that was taken and no word on its people.

## 9. Done when

Each pull request shows: the texts with words, citations and number of sources beside their floors; the last line of `verify.py` for
each; what the reader found and what was changed, text by text; the rows for `gaps.json` and `record-fixes.json`; the voices that the
library does not hold; the requests to the ground work; checks and tests as printed. Both CI jobs pass. The last one shows the table of
step 5 before and after, and the list of step 4 with no line open but those of rule 15.

## 10. Stop and ask

- The sources of the first rank for a subject (`frames.md`, section 2) are not in the library.
- Two sources of the first rank contradict each other, the standing of a state, a faith or a people depends on the answer, and the
  register has no card for it.
- The subject touches the hard block (frame 6).
- A painful event has one witness only, and one party wrote it.
- A check passes and the reader still finds the text on the mellah door, the leaving of the Jews, the years of lead or the Sahara
  one-sided. It goes back to the builder.
