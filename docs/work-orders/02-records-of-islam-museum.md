# Work order 02 · The records of islam.museum that touch Morocco, read-only

State: the first run was done on 27 December 2026: 249 records (`05-ingest.md`, section 8). The second run was done on 27 December 2026, after orders 03 to 14: 330 records. Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Every published record of islam.museum on the harvest's list that links to a place, a state or a person of this museum
stands here, unchanged, with the words "Kept by islam.museum" and a link to its page there. One thing has one record.

## 2. Before you start

- Merged: Set 4, work order 00, and the records of islam.museum of phase A (in `main` since 26 December, pull request 12):
  the tools, the check `im` and decision D73. Read the counts of the tool on the day, not the ones of that pull request.
- **This order runs twice.** First now, after Set 4: it takes the records that link to a place. Then again after work orders 03, 04
  and 05 (the line "02 again" in the list of `README.md`), when the states, the people and the monuments are there to be linked to.
  The second run is steps 4 and 6 to 10, with a pull request of its own.
- Read: `05-ingest.md`, section 8; decision D73; `19-source-shapes.md`, section 2, the row "The records of islam.museum";
  `docs/editorial/frames.md`, sections 2 and 5.
- Lessons: `two-places-that-decide-one-thing-drift-apart.md`, `a-fresh-review-finds-what-green-checks-pass.md`.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence and robots |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/existing-museum/morocco-records.jsonl` | 4,059 lines: published 1,516, draft 2,543 | the sister museum's own; no download |
| The local clone `/Users/ahmedabdelaal/islam-museum`, read by `im_export.py` at the commit `d61cb85f13d` | the tool stops when an id, a label or a status differs from the list | the same |
| `/Volumes/morocco-build/work/im/records.jsonl` | 5,044 lines: the list and 985 sources that it cites | the same |
| `/Volumes/morocco-build/work/im/targets.jsonl` | 3,206 lines | the same |
| `schema/im-more.json` | no record on the list | the same |

Published records of the classes that are imported, counted from `records.jsonl`: person 455, source 391, work 193,
concept 69, event 63, group 8, place 8, building 5, polity 3, object 1. That is 1,196, and the ceiling of this order
before the rule of the link and the hard block.

## 4. Output

`data/<class>/im-NN.jsonl`, written by `writeShards(<class>, 'im', …)`. The class: `person`, `place`, `object`, `event`,
`work`, `group` and `source` keep their name; `building` is `monument`, `polity` is `state`, `concept` is `topic`.

| Field | Rule |
|---|---|
| `id` | the slug of islam.museum under this museum's class; when the joined record had another id, that one stands in `aliases` and in `former` of `schema/record-fixes.json` |
| `label`, `names`, `start`, `end`, `desc` | as islam.museum has them; `desc` is the whole first sentence of the text when it has at most 300 letters, else it is left out |
| `x.summary` | the text, unchanged, with its markers |
| `rel` | islam.museum's links to records that exist here; a link to a record that is not here is a fact with its label |
| `x.joined` | the list of what this museum added |
| `ext.im`, `own`, `prov` | the id there; `"im"`; `{"by":"islam.museum","v":1}` |
| `src` | first `source/islam-museum` with the id, the address there and the commit |
| `tie` | one clause, for person, object, event, work and group |

The model, from `origin/main`, a ruler joined with the record of Wikidata:

```json
{"id":"person/abd-al-haqq-ii-marinid","kind":"person","label":"Abd al-Haqq II al-Marinid","names":[{"t":"عبد الحق الثاني المريني","lang":"ar","s":0},{"t":"السلطان عبد الحق بن أبي سعيد المريني","lang":"ar","type":"full","s":0},{"t":"Abd al-Haqq II","lang":"en","type":"variant","s":3}],"desc":"Abd al-Haqq II ibn Abi Sa'id, Marinid sultan of Fez; died Ramadan 869.","start":{"y":1419,"p":"year","cal":"julian","s":2},"end":{"y":1465,"p":"circa","cal":"julian","note":"about May 1465; AH 869","s":1},"rel":[["ruler_of","place/fez",{"s":1}],["ruler_of","state/marinid-sultanate",{"s":3,"from":1420,"to":1465}],["successor_of","person/abu-said-uthman-iii",{"s":3}],["child_of","person/abu-said-uthman-iii",{"s":3,"role":"father"}],["died_in","place/fez",{"s":3}],["of_people","group/banu-marin",{"s":3}],["in_period","period/marinids",{"s":3,"by":"state"}]],"facts":[{"k":"occupation","v":"sultan","s":0}],"ext":{"im":"person/abd-al-haqq-ii-marinid","wikidata":"Q307564"},"x":{"summary":"Abd al-Haqq II ibn Abi Sa'id, Marinid sultan of Fez; died Ramadan 869 {cite:shadharat-dhahab p. 310}.","ds":0,"joined":["name: Abd al-Haqq II","rel: ruler_of state/marinid-sultanate","rel: successor_of person/abu-said-uthman-iii","rel: child_of person/abu-said-uthman-iii","rel: died_in place/fez","rel: of_people group/banu-marin","rel: in_period period/marinids","tie","imp"]},"src":[{"id":"source/islam-museum","loc":"person/abd-al-haqq-ii-marinid","url":"https://islam.museum/en/person/abd-al-haqq-ii-marinid/","at":"d61cb85f13d"},{"id":"source/shadharat-dhahab"},{"id":"source/wikidata"},{"id":"source/wikidata","loc":"Q307564","url":"https://www.wikidata.org/wiki/Q307564","at":"2026-12"}],"prov":{"by":"islam.museum","v":1},"own":"im","imp":2,"aliases":["person/abd-al-haqq-ii"],"tie":"Marinid sultan, ruled 1420 to 1465."}
```

Its page here: `/person/abd-al-haqq-ii-marinid/`. Its page there:
`https://islam.museum/en/person/abd-al-haqq-ii-marinid/`.

## 5. Rules

1. A record of islam.museum stands here unchanged, labelled and linked. This museum adds and never edits. No row of
   `schema/record-fixes.json`, no `retidy.ts` and no name guard touches it. A mistake is told to the builder, and is put
   right there (D73, points 1 and 2).
2. **Drafts stay out.** Only a published record is copied. The run lists the drafts that it left out (D73, point 6).
3. A record is imported only when one of its own links names a place, a state or a person of this museum. The list does
   not say why a record touches Morocco (`05-ingest.md`, section 8, "Which records").
4. A source comes only with a record that cites it (same place).
5. Not imported: passage, exhibit, question, invention, job, course, media, quote, screen, journey, practice, listing,
   figure (same place; 1,032 records of the list).
6. **One thing, one record.** The same Wikidata id joins a state, a place or a building (D73, point 3).
7. **The same-person test.** Two records of a person are one only when, besides the id, their years and their
   descriptions do not contradict each other. Without the id, both years of life must be the same and the names agree.
   Else there are two records, and the run names the pair (D73, point 3; `19-source-shapes.md`, section 3).
8. An addition that would contradict (a second place of birth) is not made. Each addition has its own source (D73, point 4).
9. A link to a record that is not here is a fact with that record's label, not a link (D73, point 5).
10. The hard block reads the whole record first. A record whose text has typed words of the Qur'an is left out whole (D73,
    point 7).
11. The list of people who are never shown runs before any record is made. A prophet, a Companion or a member of the
    Prophet's household gets no picture here (`19-source-shapes.md`, section 3; frame 5; `schema/no-depiction.json`).
    Every person with a death before 750 CE is read by hand for this mark.
12. **Concepts.** A published concept becomes a topic only when it has a line in `schema/topics.json`. The
    others are printed in the report as leads for the list of topics; that list is the builder's.
13. `reasonsOf` in `tools/ingest/lib/im.ts` holds rule 3 for the whole list. A link marked "low confidence" there is no reason, a text that calls itself
    a draft waits, and `schema/im-out.json` names what a reader left out (`05-ingest.md`, section 8).
14. **The source of a date.** A date that names sources at islam.museum has as its `s` the first of them that this museum has. A date that names
    none points to the row `source/islam-museum`. `islam-museum.ts` writes it, and the check `sources` refuses a record of two sources without it.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-02 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-02-islam-museum ../int-wo-02 origin/main && cp -Rc node_modules ../int-wo-02/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. INGEST `python3 -I tools/ingest/im_export.py`. It needs PyYAML and the clone; it fetches nothing. When it stops
   because the clone is at another commit, see section 10.
5. Change `tools/ingest/islam-museum.ts` and `lib/im.ts` so that rule 3 decides, with its tests in `tests/im.test.ts`.
6. INGEST `node tools/ingest/wikidata.ts`, then INGEST `node tools/ingest/islam-museum.ts --list`, then both once more.
   The first round makes the joins in `$MUSEUM_WORK/im/joins/`; the second reads them (`05-ingest.md`, section 8). When
   the tool stops and prints a row for `former`, put the row into `schema/record-fixes.json` by hand, as text, and run
   again.
7. Run every later tool of the fixed order that exists by then.
8. Read `$MUSEUM_WORK/im/report.json`. Hold its sums against section 3.
9. **A re-import** (a newer commit of islam.museum): add a row to `tools/ingest/lib/im-version.ts`, INGEST
   `python3 -I tools/ingest/im_export.py --commit <id>`, then steps 6 to 8. A record that islam.museum took back leaves
   this museum too; its address gets a line in `schema/former.json`.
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

- `im` (it compares each record with the copy, so run it once with INGEST: `node tools/check/run.ts im`), `quran`,
  `honorifics`, `safety`, `lives`, `addresses`, `ids`, `sources`, `cites`, `textlinks`, `ledes`, `gaps`.
- `voice` holds the museum's own words (the texts of `content/en/` and the interface strings) and passes by records with `own: "im"`.
  `islam-museum.ts` prints what `voice` would have said about their texts, as a report for islam.museum. `npm run voice:im` prints the same
  without an import (`tools/dev/im-voice.ts`), changes nothing and fails nothing; the pull request carries it, and the builder gives it to the founder. No text is changed.
- The hard block, the Qur'an rule and the picture rules still read every record. A record that fails one of them is left out (D73).
- New tests: a published record with one link is written; a draft with ten links is not; a record that links to nothing
  here is not; a pair whose years agree and whose descriptions do not stays two.
- One more new test runs the import whole on a small made-up copy with a made-up private list: a listed person, a record and a source
  that link to that person, and a former id. No name of that person stands in the records, the log or the report. The test on the door
  (`tests/private-ids.test.ts`) sees only a tool that names the files, not one that calls `readCopy` with an empty list.
- Numbers to reach: more than the 87 records of phase A (person 23, event 2, monument 1, source 61); the second run gives
  no fewer than the first. In the report,
  written + left out by each reason = 4,059.

## 8. Read what you made

- Every record that is no person, no work and no source. Every joined pair. Every pair that the tool named and did not
  join. Every person who died before 750 CE. Of the rest: the first 40, the last 40, 40 from the middle.
- Look for: two pages for one person; a chapter that does not fit the life (Idris I is the known case); a text that is cut
  in the middle; a marker without its source; "of the scan" at a page number of islam.museum.
- All ids against `main`, and the full list of changed records: a ruler of Wikidata who is now a record of islam.museum
  keeps his old address through an alias.

## 9. Done when

The pull request shows the tool's report as printed; records by class; the drafts left out, by class; the pairs, joined and
not joined, with the reason; the records left out for typed words of the Qur'an or for the hard block, as a number only;
the concepts printed as leads; the report of `voice`; the commit of islam.museum; checks and tests as printed. This is a
subject of faith: a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- The clone is at another commit, or `im_export.py` stops because the list differs.
- Two published records of islam.museum are one person.
- A record contradicts a cited account of this museum. Do not change either.
- A person who may be a prophet, a Companion or of the Prophet's household has no mark.
- A record of islam.museum stands on a matter of the register (`frames.md`, section 5) and tells one view only.
