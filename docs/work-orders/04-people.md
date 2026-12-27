# Work order 04 · People: the lists that must not be missed, and the floor of a page

State: built on 27 December 2026; what was found stands in `docs/making-of/build-journal.md`, and the open points are entries 20 to 22 of
`QUESTIONS.md`. Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every person with a stated tie to Morocco by the rules has a record. Every person of the must-not-miss lists has a record
or a written reason. A person below the floor of a page is a row and an entry of the search, and has no page.

## 2. Before you start

- Merged: work order 03. On `main` since 26 December (pull request 19, decision D72): `tools/ingest/must.ts`, `schema/must.json`,
  `schema/ties.json` as rules, the checks `ties` and `floor`.
- Read: `19-source-shapes.md`, section 1 rule 3, section 2 row "The must-not-miss lists", section 3 "Person";
  `18-page-types.md`, section 2; `frames.md`, frames 5, 6 and 7; decisions D7, D42, D47, D61; `plan.md`, targets T1, T6, T7.
- Lessons: `the-wikidata-backbone-is-modern-and-rural.md`, `a-title-can-match-the-safety-list.md`,
  `a-decade-is-not-its-first-year.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/people-top-1500.json` | 1,500 items; 267 lived before 1800 by their years; 3 have no year; the first is Aristotle | made from Wikidata, CC0 |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/gemini-coverage-checklist-resolved.json` | 335 items, of them 126 of the kind `person` | a lead: written by an AI, not a source |
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines | CC0; published API (D63) |
| The records of places, states, works and groups on `main` | read them on the day | the museum's own |

`$MUSEUM_WORK/must/` holds the small copies of the lists. `must.ts` makes them on its first run with `MUSEUM_RAW` on the harvest, and
then needs no drive.

## 4. Output

`data/person/wikidata-NN.jsonl`, written by `tools/ingest/wikidata.ts`; `schema/must.json`, written by `must.ts`; rows of
`schema/gaps.json`.

| Field | Rule |
|---|---|
| `label` | the English label of the source; a person without one has no page (`18-page-types.md`, section 2, condition 1) |
| `names` | labels in Arabic, Tifinagh, French, Hebrew as the source gives them; aliases only through the name guard |
| `start`, `end` | birth and death with their precision (D42, D61) |
| `desc` | built by a rule from the statements, never the description of Wikidata (target T7; section 1, rule 5) |
| `rel` | `born_in`, `died_in`, `buried_in`, `child_of`, `member_of`, `author_of`, offices with their years, `in_period` |
| `tie` | one clause from the statement that ties the person |
| `flags` | `below-floor`, `no-depiction`, `contested`, `western-sahara` by their rules (`schema/flags.json`) |
| `src` | `source/wikidata` with the Q number |

The model, from `origin/main`:

```json
{"id":"person/abu-al-salim-al-marini","kind":"person","label":"Abu al-Salim al-Marini","names":[{"t":"ابو السالم المريني","lang":"ar","s":0}],"desc":"Marinid sultan from 1359 to 1361, after Abu Bakr ibn Faris.","start":{"y":1335,"p":"year"},"end":{"y":1361,"p":"circa"},"rel":[["ruler_of","state/marinid-sultanate",{"s":0,"from":1359,"to":1361}],["successor_of","person/abu-bakr-ibn-faris",{"s":0}],["child_of","person/abu-al-hasan-ali-ibn-uthman",{"s":0,"role":"father"}],["sibling_of","person/abu-inan-faris",{"s":0}],["sibling_of","person/muhammad-ben-yaqub",{"s":0}],["sibling_of","person/tashfin-ibn-ali",{"s":0}],["sibling_of","person/abu-faris-abdul-aziz-i-al-marini",{"s":0}],["sibling_of","person/abu-zayyan-muhammad-v-ibn-ali",{"s":0}],["born_in","place/fez",{"s":0}],["died_in","place/fez",{"s":0}],["of_people","group/banu-marin",{"s":0}],["in_period","period/marinids",{"s":0,"by":"state"}]],"ext":{"wikidata":"Q16847190"},"src":[{"id":"source/wikidata","loc":"Q16847190","url":"https://www.wikidata.org/wiki/Q16847190","at":"2026-12"}],"prov":{"by":"ingest/wikidata","v":2},"imp":2,"tie":"Marinid sultan, ruled 1359 to 1361."}
```

Its page: `/person/abu-al-salim-al-marini/`.

## 5. Rules

1. A person is kept when one of these holds: born in, died in, buried in or active in a place of the museum; holder of an
   office of a state of the list; author of a work of the museum; member of a group of the museum
   (`19-source-shapes.md`, section 3). "Active in" means the statement "work location" (P937) and
   nothing else. Residence is no tie.
2. Citizenship of Morocco alone ties nobody, except a person on a must-not-miss list (same place).
3. An item of the lists is due only when its statements give it a tie. An item without one gets one row in
   `schema/gaps.json` with the reason "the list was made by links between pages, not by subject" (section 2, "The
   must-not-miss lists"). The checklist is a lead: a name on it is looked up, and nothing is copied from it.
4. **The same-person test.** Two entities are one person only when years and descriptions agree (section 3).
5. **Offices against the years of a life.** An office outside them is dropped (same place; check `lives`).
6. **Aliases.** An alias of Wikidata is a name only after the name guard. Its lists are empty: fill them with what
   reading finds, and give each row its reason.
7. **Living people.** A living person is kept with a public office, a published work, or a record in sport or
   the arts (frame 7). The page tells the office, the work or the record, and nothing of private life, health, family, belief
   or wealth. A person
   known for a trial, a protest or as a victim has no page and is not named (frame 7; `schema/living.json`,
   `schema/caution.json`). Who may be alive is decided by `lib/living.ts`.
8. The hard block runs before a record is made (`tools/safety/blocked.ts`). A name that only looks like a blocked one is
   held back and asked about (handoff, section 3, rule 2).
   Two more doors, because a tie can stand only in words:
   - *The private list.* The ingest leaves out the ids of a list that the ground work keeps outside every repository,
     and stops without it (`tools/ingest/lib/private-ids.ts`). Never commit, print, quote or copy an id of it, and never
     say of a person that they are on it.
   - *The opening of the article.* No statement and no list finds everybody: the sister museum found people whom
     Wikidata calls by a trade alone. Before a person who died after 1900, may be living, or has no date gets a page, the
     opening of the person's Wikipedia article (English; Arabic or French where there is no English one) is read through
     `findBlocked`. The ground work reads them into
     `index/wikipedia-openings/openings.jsonl` of the harvest (id, language, title, revision, text). Its message of
     26 December 2026 says that the file is complete: 9,428 articles. 105 of those asked gave no opening, and 39 have under 40 characters: both
     count as no article. It judged none of them. About 5,500 of the 13,869 people have no article in the three languages: a modern or undated one of them gets no page
     until a second source on the person was read. Each hit is read by hand: a victim, a lawyer, a negotiator or a person who left
     may stay, and a tie of a relative is a reason to read, not to remove. Whom you leave
     out goes to the ground work by the mailbox, for its private list, and into no file of the repository: a public row that marks an id says it
     of a person in public. The import then leaves them out by itself.
9. The list of people who are never shown runs before a record is made. Every person who died before 750 CE is read by hand
   for the mark `no-depiction` (frame 5).
10. **The floor.** A page needs an English label and a line of its own; a stated tie; and an account, or a picture, or
    three or more sourced facts or links of different kinds (`18-page-types.md`, section 2). This is the one
    form of the floor. The check `floor` decides, not the hand.
11. **Count what is missing before 1800.** The stored Wikidata is modern. After the run, count the people by chapter, name
    the chapters with few, and list who is missing from the checklist and from the chronicles of the library. The list goes
    to work order 23; nobody is added from memory.
12. No text gives a person a people, a faith or a rank that no source states (`frames.md`, section 4). The word is
    "profession", never "occupation", in an address or a string.
13. **The trial list.** A bulk run has no fixed number at which it stops. It first writes its trial list to the work folder
    (`$MUSEUM_WORK/trial/people.jsonl`): id, label, kind, tie, and the rule that brought the record. The counts by rule go
    into the pull
    request. For each rule, 200 records of its list are read, taken at even steps (all of them where there are fewer). A rule with
    more than 5 wrong records in its sample is not written: it goes to `QUESTIONS.md` with the wrong records. The other rules are
    written.
14. **Sources and calendars.** Every name, fact, tie and date of a record with two or more sources has its `s`, and a date is Gregorian or
    Julian, with a Hijri wording in its `note` (order 00, rule 15).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-04 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-04-people ../int-wo-04 origin/main && cp -Rc node_modules ../int-wo-04/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. INGEST `node tools/ingest/must.ts`. Read its head first. Hold its totals against section 3.
5. Widen the person rule in `tools/ingest/lib/wd-slice.ts`, a test for each branch in `tests/wikidata-slice.test.ts`.
6. INGEST `node tools/ingest/wikidata.ts --list`, first as a trial: write the trial list of rule 13 and count who comes in
   by each branch of rule 1, before and after 1800, living and dead.
7. Read the sample of each rule (rule 13) for wrong ties, blocked words and private persons. Repair the rule, not the row, and read
   a new sample after a repair.
8. INGEST `node tools/ingest/wikidata.ts`, `node tools/ingest/islam-museum.ts`, and both once more; then every later tool
   of the fixed order.
9. Write the rows of `schema/gaps.json`.
10. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `lives`, `ledes` (once with INGEST, so that it compares with the stored descriptions: `node tools/check/run.ts ledes`),
  `gaps`, `ids`, `values`, `encoding`, `honorifics`, `safety`, `reviewed`, `addresses`, `sources`; `ties` and `floor`.
- New tests: a citizen without another tie is left out; the same citizen on a list is kept; an office after the death is
  dropped; two people of one name and other years stay two; an alias that names another person does not become a name.
- Numbers to reach: rows that have a record + rows with a reason = all rows of the lists (1,500, and the 126 people of
  the checklist); no chapter from the Arab conquest on without a person. People who may be living have no number to reach (D77,
  item 6): each has a source that is an official text or an academic study, and `npm run check:launch` names each one that has none.

## 8. Read what you made

- In full: every person before 1800; every person of importance 1; every person with a flag; 100 living people, chosen
  at even steps through the list; the first 40, the last 40 and 40 from the middle of the rest.
- Look for: a footballer's one match that made a tie; a visitor who only died here; a wrong century; a family name as a
  label; a description that praises.
- All ids against `main`, and the full list of changed records.

## 9. Done when

The pull request shows the numbers by branch of the tie rule with the sample of each (read, wrong, written or not), by
chapter, before and after 1800, living and dead, with a page
and below the floor; the rows of the lists with a record and with a reason; the new rows of the name guard; the list of
changed records; checks and tests as printed. More than 500 records and living people: a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A person of the lists is known only for a matter that frame 6 or frame 7 keeps out.
- A name may be on the blocked list, or looks like it.
- A person who may be a prophet, a Companion or of the Prophet's household has no mark.
- Two sources give one person two peoples, two faiths or two birthplaces that parties dispute.
- A must-not-miss person of importance has an entity without any statement that ties them.
