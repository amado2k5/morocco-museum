# Work order 06 · Events, works, groups and subjects

State: written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does not answer
is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).
## 1. Goal

The events, the written works, the groups and the subjects that the sources tie to Morocco have records, each with its tie in one
clause. The two great earthquakes have their pages, and the chapter of today has five figures of the World Bank.

## 2. Before you start

- Merged: work order 03 (the states and their houses). On `main` since 26 December 2026 (pull request 19, decision D72): the rules of
  the four classes, the tie, the floor, `schema/topics.json`. Read D72 first: where it and this order
  differ, D72 stands, and the difference is a line in `QUESTIONS.md`. D72 has the party founded before 1956 too (rule 10).
- Read: `19-source-shapes.md`, section 2 (the rows of the must-not-miss lists, USGS, World Bank, Sefaria) and section 3 (Event,
  Work, Group, Topic); `18-page-types.md`, section 2 (the floor); `docs/editorial/frames.md`, frames 4, 6 and 7 and the register in
  section 5; decisions D53, D61, D72.
- Lessons: `a-date-in-ocr-text-needs-a-second-witness.md`, `a-decade-is-not-its-first-year.md`.

## 3. Inputs

Counts of 26 December 2026. The three rows of Wikidata were counted before the class rules of D72 existed: they show the size of the
field, not the result.

| Input | Count | Licence |
|---|---|---|
| `/Volumes/morocco-build/work/wd/compact.jsonl` | 176,493 lines | CC0; published API (D63) |
| … types that `schema/wikidata-types.json` maps to `event` | 879; 389 with the country Morocco; 187 with a place or a participant of the museum | the same |
| … to `work` | 970; 38 with the country Morocco; 3 with an author who had a record that day | the same |
| … to `group` | 708; 535 with the country Morocco; 279 at a place of the museum | the same |
| `/Volumes/LaCie/morocco-museum-raw/index/must-not-miss/events-top-800.json` | 523 items; the first is Ancient Rome | a lead, made from Wikidata |
| `…/must-not-miss/works-top-500.json` | 361 items | the same |
| `…/must-not-miss/gemini-coverage-checklist-resolved.json` | 335 items: 44 of the kind `event`, 14 `text`, 19 `practice` | a lead, not a source |
| `/Volumes/LaCie/morocco-museum-raw/modern/usgs/agadir-1960-02-29/` and `…/al-haouz-2023-09-08/` | 285 live lines; one `event.geojson` in each | `pd` |
| `/Volumes/LaCie/morocco-museum-raw/modern/world-bank/wdi-morocco-all-indicators.zip` | 1 live line; 1,497 series | CC BY 4.0 (World Bank) |
| `/Volumes/LaCie/morocco-museum-raw/texts/sefaria/Or HaChaim on Genesis/` | 6 live lines: five versions of the text and one file of bibliographic facts | the facts CC0 |

The 465 events that have the country Morocco or a tie, by kind: election 216, battle 106, siege 47, military operation 20, treaty
12, protest 12, war 8, gathering 8, summit 7, census 7, accident 6, revolt 4, epidemic 4, conquest 4, event 3, famine 1. The 539
groups of the same sort, the largest kinds: football club 201, government body 68, political party 64, university 54, tribe 49,
institute 28, people 23.

## 4. Output

- Records in `data/event/`, `data/work/`, `data/group/`, `data/topic/`, written by `tools/ingest/wikidata.ts` and by one small new
  tool, `tools/ingest/usgs.ts`. Five facts on `period/morocco-today`, written by `tools/ingest/base.ts` from the zip.
- `derived/elections.json`: the rows of the table of elections (rule 17).
- A real event line of the museum shows the shape (from `data/event/im-00.jsonl`, cut after the relations):

```json
{"id":"event/berdugo-meknes-disputation","kind":"event","label":"The Meknes Disputation — Rabbi Berdugo vs a Sunni scholar","names":[{"t":"مناظرة مكناس بين الحاخام بردوغو وعالم سني","lang":"ar","s":0}],"start":{"y":1785,"p":"year","note":"AH 1200","s":0},"rel":[["occurred_at","place/meknes",{"s":1}],["in_period","period/sidi-mohammed-to-isly",{"s":2,"by":"date"}]], …}
```

- That record belongs to islam.museum and is never edited here. A record of this order has the same fields without `own`.

The works of the people that work order 04 added are in already: `wikidata.ts` reads the works a second time after the people.

## 5. Rules

1. **Trial list first.** The tool writes no record at its first run. It writes a list to `$MUSEUM_WORK/trial/06-<class>.tsv`: id,
   label, kind, tie, rule. No fixed number is expected. The counts by rule go into the pull request.
2. **Sample.** Read 200 lines of each rule, spread over its list (all of them when it has fewer). A rule with more than 5 wrong
   records in its sample is not written. It goes to `QUESTIONS.md` with the wrong ones.
3. **Event.** A battle, war, treaty, siege, rising, congress, earthquake, epidemic, famine or a dynasty's founding, at a place of
   the museum or with a state of `schema/states.json` as a party. The country alone ("country: Morocco") is no tie: such an event is
   counted and left out. Protests, summits, censuses and accidents are counted in the report and left out; a census is a source, not
   an event.
4. The type "revolt" or "rebellion" is shown as "rising". The source's own type stays as a fact.
5. **Dates** keep the precision that the source gives. A decade is never written as its first year. A date without a calendar in the
   source is written as the source has it, without a guess at Julian or Gregorian.
6. **Participants** are links to states and persons that have records. Any other participant is a fact in words.
7. **Numbers of the dead** come only with a source, and as a range with both ends cited where sources differ (frame 1).
8. **Care.** An event of war, massacre, forced exile, famine, epidemic or disaster carries the care flag with its kind (frame 4). An
   armed group of the present gets no record (frame 6). A private person known only by a misfortune gets none, and the event is not
   named after them: Q110819505 is such an entity.
9. **Work.** A written work whose author is a person record or whose subject is a record. The library's scans of it are linked
   through their titles; two editions of one work are one work. No text is copied from Sefaria: one work record with its author.
10. **Group.** A tribe, a confederation, a religious community, a Sufi order, the house of a listed state, or a political party
    founded before 1956, with a seat or an origin in a place of the museum. A dynasty is two records, the state and its house,
    linked. The Polisario Front is a group record; the republic that it proclaimed is no state. No other group of the present
    becomes a record: football and sports clubs, government bodies, parties since 1956, universities, institutes and cabinets are
    counted. A university that is a monument already stays a monument.
    - A party is admitted by the latest year that its founding date can mean, which must be before 1956: a decade or a century counts by its
      last year, "about 1955" by its decade, and another year in the note counts too. A party without a founding year stays out. No party is
      left out by name. Built: `keepGroup` in `tools/ingest/lib/wd-slice.ts` (D72, item 1); seven parties are on `main`.
11. The peoples that work order 07 printed from Pleiades are leads for groups. One becomes a record only with a second source.
12. **Topic.** Only a line of `schema/topics.json`, its Wikidata id read back with label and description. You add no line. Every
    other subject that a source offers goes into one list of leads (label, id, the source that names it), and the list goes to
    `QUESTIONS.md` once.
13. **The register's events** (section 5 of `frames.md`) must be there: `event/rif-war`, `event/sand-war`, `event/treaty-of-fes`,
    `event/dahir-of-16-may-1930`, `event/moroccan-expedition-to-songhay`, `event/rif-uprising-1958`, `group/abid-al-bukhari`. Look
    each one up in the compact file and read its id back. The dahir of 1930 is an **event**: its promulgation and what followed.
    Wikidata types Q932968 as a legal text, so the entity gets a line in the list of fixes of phase A, and no work is made of it.
    One that is not in the file is a line in `QUESTIONS.md`.
14. A must-not-miss item is due only when its statements give it a tie. The others get one line in `schema/gaps.json` with the
    reason "the list was made by links between pages, not by subject". Some items have no English label: read them by id.
15. **Earthquakes.** Time, place, depth and strength come from `event.geojson`. On 26 December it gave: Agadir, 5.91 (`mw`), depth
    10 km; Al Haouz, 6.8 (`mww`), depth 19 km. Print the strength with its scale. The time in the file is in milliseconds of
    universal time: write the day in Morocco's local time only when a second source gives it. No map of shaking is used, because
    such a picture draws borders. The epicentre stands on the museum's own map, with the USGS as its source: the page draws the mark
    for an event that has `geo` and `x.epicentre` with `s`, the row of the USGS in `src` (`epicentreSource` in `site/lib/locator.ts`).
16. **World Bank.** Read the series by code: `SP.POP.TOTL`, `SP.URB.TOTL.IN.ZS`, `SP.DYN.LE00.IN`, `SE.ADT.LITR.ZS` and
    `NY.GDP.PCAP.KD`. The page names the last one as the series of income per person and says "constant dollars of 2015". For each:
    the first and the newest year that has a value, with the words "the World Bank's figure for Morocco". Adult literacy had only 8
    years with a value, the newest 2014: the page says the year.
17. **Elections** are rows of one table, without records and without pages. The table stands on `period/morocco-today` for the votes
    since 1999 and on `period/independence-hassan-ii` for those from 1956 to 1998; the page picks the rows by their date.
    - `derived/elections.json` has `v` (1), `about` (who wrote it and from what) and `rows`. A row has `date`, `vote` (what was voted on, with its
      figures), `source` (the id of a source record), `loc` (the place in it) and `says` (the source's own words). You write it by hand
      from a page that you read. The build and the check `sources` refuse a row without them. The compact file is a lead and no such page.
    - A vote without a page in the library or on the shelf has no row; it is a line in `QUESTIONS.md`.
    Only a vote of the whole country is a row: on 26 December the compact file had 216 elections and referendums with the country
    Morocco (16 before 1999), and 186 of them are the vote of one constituency, "part of" (P361) another. Those are counted and not
    listed.
18. **The opening of the article** of a group or an event dated after 1900, or without a date, is read through
    `findBlocked` before it has a page, as order 04, rule 8, says for persons. The ingest itself leaves out the private list.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-06 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-06-events ../int-wo-06 origin/main && cp -Rc node_modules ../int-wo-06/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Write the trial lists with INGEST `node tools/ingest/wikidata.ts`. The tool has `--land` and `--list` (it prints a line for each record and still
   writes) and no trial: add `--trial` with a test. Read the samples (rule 2). Correct the lists in `schema/`, never the output.
5. Write the records. Then run every later tool in the order of `schema/imports.json`.
6. Write `tools/ingest/usgs.ts`, the table of elections and the five facts, each with a test. `usgs` stands in `order` of
   `schema/imports.json` after `lists`.
7. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `schema`, `ids`, `values`, `sources`, `gaps`, `territory`, `ledes`, `closed`, `ties`, `floor`, `coverage`.
- New tests: a treaty at a place of the museum becomes an event; an election makes no record and stands in the table; a trade
  agreement of our time with no place in Morocco makes no record (Q192135); a football club makes no record; a type of revolt reads
  "rising"; a missing English label does not stop the tool; the zip without a series stops it.
- Every record of the four classes has a tie. The check fails on one without.

## 8. Read what you made

- A fresh helper reads all events of importance 1, the seven records of rule 13, both earthquakes, all topics, and of each class the
  first 40, the last 40 and 40 from the middle, against the entity in the compact file.
- Look for: a siege of a town in another country with the same name; a battle put at the capital because the source gives only the
  country; a modern accident with a private name; a book tied to a person of the same name; one event under two ids.
- Every record with the flag `western-sahara`, in full. Every changed person whose group is new.

## 9. Done when

The pull request shows: records by class, kind and rule; trial lines read and wrong, for each rule; the seven records of rule 13
with their ids; 2 earthquakes; the rows of the table of elections; 5 series with 10 values and their years; the must-not-miss items
that are records, that are gaps, and that are neither (0); records below the floor by class. More than 500 records: a fresh helper
reviews; the faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A rule would bring in more than 2,000 records of one class: write none, give the count and the first 30 labels.
- An event of the register, or one after 1999, fits no frame.
- A kind of event or group has no word in `schema/kinds.json`.
- An entity's label and description do not fit each other.
