# Work order 20 · Search guides, the list of names, the sitemaps

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

A visitor who types a common word, in English, French, Arabic or Tifinagh, meets the right page first. The search page offers
people and connections to start with. The lists of names are complete and in order. Every page that a crawler should read stands
in exactly one sitemap.

## 2. Before you start

- Merged: work order 17 (the accounts that the guides lead to). Orders 19 and 21 can run at the same time: when a story is merged
  later, this order's list gets one more line for it (rule 3).
- Read: `site/lib/guides.ts`, `site/scripts/search-keys.js`, `site/templates/arabic.ts`, `site/lib/meta.ts`,
  `tools/check/search.ts`, whole; the field `about` of `schema/search-guides.json`; `docs/engineering/16-connections.md`;
  `docs/engineering/plan.md`, section 4b, the items on the search. The code names `docs/engineering/11-search.md`; on 26 December
  that document was not written. If it is there now, read it too.
- Lessons: `the-list-of-test-pages-is-part-of-the-check.md`, `two-places-that-decide-one-thing-drift-apart.md`.

## 3. Inputs

Counts of 26 December 2026, on `main` at `ee91b05`.

| Input | Count | Licence |
|---|---|---|
| `schema/search-guides.json` | 0 guides, 0 famous names, 0 people, 0 connections, 0 typed queries | the museum's |
| `schema/periods.json`, `schema/lands.json` | 21 chapters, 14 lands | the museum's |
| `data/` | 2,745 records: 1,726 places, 914 sources, 41 people, 21 chapters, 18 monuments, 14 lands, 8 doors, 2 events, 1 state | by record |
| `content/en/story/` | 1 story; the floor of the launch check is 20 | the museum's |
| `FIRST_WORDS` in `site/templates/arabic.ts` | 20 first words of Arabic place names | code |

No file of the harvest drive is an input. The names come from the records, where each has its source.

## 4. Output

- `schema/search-guides.json`, edited as text, never loaded and written back by a tool:

| Key | Form | Floor |
|---|---|---|
| `guides` | `words`, `ar`, `title`, `to` (2 to 7 targets), and `lead` where one word asks for one of the pages | 50 |
| `first` | `words` as a visitor types them, `to`: the records that stand first | rule 5 |
| `start.people` | the record id and a year in which the person lived, in the order of time | 40 |
| `start.connections` | `one`: record ids; `two`: pairs of record ids | both not empty |
| `typed` | the query and the address that must come first | 12 |

- A target is a record id, a story with the number of its part (`story/<slug>#2`), or `["/time/", "Time"]`.
- No guide exists yet, so there is no real line to copy. This line was made from records of `main`, and `wordFaults` of
  `site/lib/guides.ts` found no fault in it on 26 December:

```json
{"words":["marinids","merinids"],"ar":["المرينيون"],"title":"The Marinids","to":["period/marinids","state/marinid-sultanate"]}
```

- Built pages: `/search/`, `/search/subjects/`, `/search/guides.json`, `/people/`, `/connections/`, `/land/arabic/` and its lists,
  the A to Z lists of the halls, `/sitemap.xml`, `/sitemaps/pages-NN.xml`, `/robots.txt`, `/llms.txt`.

## 5. Rules

1. **The subjects of the guides:** the 21 chapters, the 8 doors, the 14 lands and every line of `schema/topics.json` that has a
   page, one guide each. When these give fewer than 50, the list is filled to 50 from records with an account: first of the class
   `topic`, then `monument`, then `work`; in each class by the number of links that lead to the record, the most first, and by id
   where two are equal. A script prints the list, and the list goes into the pull request. You choose nothing.
2. **A guide leads to pages that have something to read.** The first target is the page of the subject. The others are, in this
   order: its state, its best-known ruler or person, a monument, a story part. A record without an account is no target.
3. Every story and every hall (`/time/`, `/land/`, `/doors/`, `/people/`, `/collection/`, `/library/`, `/stories/`) stands in one
   guide or more, and every guide has Arabic words. The test `tests/guides.test.ts` holds both.
4. **Words come from the records:** the label, the names and the variants that a record already holds, with their source. A word
   in Arabic or in Tifinagh is copied from a record, never written from memory and never made by a rule of letters. A word leads
   to one guide only.
5. `first` holds the names that more than one record carries (a city, its province and its prefecture; two rulers of one name).
   The city stands before its province; the ruler of importance 1 before the others.
6. **The people to start with:** people of importance 1 that have an account, at most three for one chapter, each with a year of
   the record itself. Where a chapter has a woman of importance 1 or 2 with an account, one of its three is she: the first by
   importance, then by id. No living person, no prophet and no Companion. The pull request prints how many of the 40 are women.
7. `start.connections`: at least 6 records and 6 pairs, all of them nodes of the graph (importance 1, with ten or more links). For
   each pair the way must exist: try it in the local explorer (step 7). Order 21 reads the same lists.
8. `typed`: at least 12 queries, three each in Arabic, French, Tifinagh and an English spelling that is not the label. The first
   address is what the record of that name has as its page.
9. **The loose key** (`skeleton` in `search-keys.js`) joins Marrakech and Marrakush, Ouarzazate and Warzazat, Kenitra and
   Qunaytira, Ksar and Qasr, Oujda and Wagda. It does not join Djebel and Jebel, Tanger and Tanja, Guercif and Jarsif, Essaouira
   and Sawira (measured on 26 December). Phase A adds the French forms (dj and j, the soft c, the final -er, the article es-), each
   with a test (`_phase-a-builds-3.md`, row 1). You do not change this function. Do not start step 6 until the test of row 1 exists.
   A pair that still does not join is a line in the pull request.
10. **The list of names.** The launch check named five first words on 26 December: `oulad`, `ait`, `sidi`, `douar` and `ksar`. It
    asks for a list of a first word only where 100 or more records begin with it. A row on the page of a commune is no record and
    does not count. Words that no record can reach are dropped from its list, and the check prints which (`_phase-a-builds-3.md`,
    row 2). Never lower the number, and never add a name to reach it. Do not start step 10 until the check prints that line.
11. **The sitemaps.** Every page is in exactly one map, at most 45,000 addresses to a file. A day without a record is left out of
    the maps, and the check `sitemaps` knows this one exception (`_phase-a-builds-3.md`, row 3). No page gets `noindex` for it. Do
    not start step 9 until the check knows the exception, and do not change the check yourself.
12. `robots.txt` allows every crawler and names the sitemap. No line `Disallow` with a path.
13. No guide and no typed query uses a word of the content-safety list. Western Sahara: the guide leads to the story of the
    perspectives and the note, and its title is "Western Sahara", no party's name for it.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-20 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-20-search ../int-wo-20
   origin/main && cp -Rc node_modules ../int-wo-20/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. BUILD `npm run build`. Print the lists that you choose from: records of importance 1 with an account, by class; the names that
   two or more records share; the number of names for each first word. The script stays in your scratch folder.
5. Write the guides in this order: chapters, doors, lands, subjects, stories. Build after each group: the build stops at a page
   that does not exist and at a word that stands twice.
6. Write `first`, `start.people`, `start.connections`, `typed`. Then BUILD `node tools/check/run.ts search`.
7. Try the pairs without a database: `node tools/dev/graph-local.mjs --port 8787`, and in a second shell `node tools/dev/serve.mjs
   --dist dist --graph http://127.0.0.1:8787`. Open `/connections/` and follow each offer. Stop both.
8. Look at `/search/subjects/` with the script switched off: all guides stand there as plain links.
9. Count the addresses of all sitemaps and compare with the number of pages of the build, less the pages with `noindex`.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `search`, `sitemaps`, `links`, `html`, `empty`, `scripts`, `weight`, `safety`; `tests/guides.test.ts` with no skipped test;
  `tests/check-launch.test.ts`.
- New test: one case for each query of `typed` that a visitor writes with accents or with the Arabic article.
- Numbers to reach: 50 guides or more; 40 people or more; 12 typed queries or more, all with their page first; 0 pages in no
  sitemap, except the days without a record, and 0 in two.
- The launch check prints no line for `schema/search-guides.json`.

## 8. Read what you made

- A fresh helper, who has not seen the lists, gets the built site and writes down 40 words that a visitor would type: 10 each in
  English, French, Arabic and Tifinagh, taken from the names of the records of importance 1. It types each one and notes the first
  three results.
- The same helper opens every target of every guide, all of them, and says whether the page speaks of the subject of its title.
- It reads the first 40, the last 40 and 40 names from the middle of `/land/arabic/`, and the first and last page of each list.
- Look for: a guide that leads to a list where an account exists; a province before its city; an Arabic word with another meaning;
  a name in the wrong letter; a person in the wrong century.

## 9. Done when

The pull request shows: the number of guides, people, connections, pairs and typed queries; the list of rule 1 as the script
printed it; how many of the people are women; the 40 words of the helper, with 36 or more (the builder's number of 26 December 2026) whose
right page is among the first three, and each other one with its reason; 0 faults left of the read targets; the number of records
for each first word, and the words that the check dropped; the number of pages, of addresses in the sitemaps and of files; checks
and tests as printed. Both CI jobs pass.

## 10. Stop and ask

- A guide needs a page that no record and no story has.
- A word means two subjects that no title can hold together.
- A typed query finds the wrong page, and only a change of `search-keys.js` or of the order of results would repair it.
- An Arabic or Amazigh form is needed and no record holds it.
- A check would have to be changed for the sitemaps to pass.
