# Work order 09 · What arrived by request, and the research data on the drive, item by item

State: done on 27 December 2026: each of the 24 sets of research data has its answer (`schema/gaps.json`, `datasets`; `schema/imports.json`), and the mission's two lists and the Spanish article stand on the shelf. The four links wait for their pages (order 16). Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does
not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).

## 1. Goal

Everything that the ground work brought by request is in use as `19-source-shapes.md` says. Each research dataset on the
drive has one written answer: used, and how, or not used, and why. Nothing is fetched.

## 2. Before you start

- Merged: work order 00.
- Read: `19-source-shapes.md`, section 2 (documents, articles, Commons), section 5 (last row) and the last section, point 5;
  `harvest-leads.md`, part 3; `10-library-and-citations.md`, "The documents shelf"; decisions D63, D69, D70; `frames.md`,
  frames 2, 3, 5 and 7; the second root of the documents shelf (a change of phase A; rule 14);
  `/Volumes/LaCie/country-museums/harvest-requests/morocco-answers.md`.
- Lessons: `a-statement-of-a-holder-is-not-the-museums-check.md`, `a-robots-file-can-name-the-agent.md`.

## 3. Inputs

All under `/Volumes/LaCie/morocco-museum-raw/`; lines and classes from the manifests, read on 26 December 2026.

**A. By request**

| Input | Count | Class |
|---|---|---|
| `documents/official/` (14 folders) | 120 lines | `official-cite` |
| `documents/official/wikisource/` | 3 files: resolution 1514 (XV) of the General Assembly (HTML), 380 and 1754 of the Security Council (wikitext) | `official-cite` |
| `documents/official/minurso-lists/` (`harvest_manifest-requests-lists.jsonl`) | 2 pages of the mission MINURSO: "Security Council resolutions and statements" and "Secretary-General reports" | `official-cite` |
| `articles/plos/journal.pone.0202021.xml`, `journal.pone.0162280.xml` | 2 files | `cc-by` |
| `datasets/licences/` | 2 pages kept as proof | `read-only` |
| `places/natural-earth-git/` | 50 lines, seven layers | `public-domain`; the code makes it `pd` |
| `places/al-thurayya-git/` | 18 lines | `cc-by` |
| `places/osm/morocco-rivers.geojson` | 1 line; 6,488 river lines (`morocco-answers.md`) | `odbl` |

**B. Research data**: `datasets/zenodo/` 5 folders, 10 lines; `datasets/mendeley/` 15 folders, 88 lines;
`datasets/huggingface/` 4 folders, 14 lines. 24 items. The table with what each is, its licence and its path is
`harvest-leads.md`, part 3, sources 42 to 44; the answers are in rule 12. No host of these three is on the
closed list.

**C. Open articles from before**: `articles/pmc/`, 20 folders with one PDF, one XML and one JSON each, `cc-by`. They are work
order 08, except the two
of rule 5.

## 4. Output

- `schema/documents.json`: three rows for the resolutions and two for the pages of the mission.
  `data/source/documents-00.jsonl` from `tools/ingest/documents.ts`,
  and the index `$MUSEUM_WORK/index/documents.sqlite` from `tools/library/documents.py`.
- Two source records of the kind `article` on the documents shelf.
- For the items of B: two source records, four links in the sources of a page, and 18 rows in `schema/gaps.json` (rule 12).

| Field of a document | Rule |
|---|---|
| `id` | `source/<slug>`, the slug from the body and the number, as `un-s-res-2602-2021` is |
| `label`, `x`, `facts` | from the row of `schema/documents.json`; every value is read from the document, a missing one is null |
| `lic` | `official-cite` |
| `page` | the address that the manifest gives, with its fixed revision |
| `note` | says that the text is a transcription of Wikisource at that revision |

The model, from `origin/main`:

```json
{"id":"source/icj-western-sahara-overview","kind":"document","label":"Western Sahara: overview of the case","desc":"Web page of the International Court of Justice, read on 26 December 2026.","facts":[{"k":"issued by","v":"International Court of Justice","s":0},{"k":"read on","v":"26 December 2026","s":0},{"k":"note","v":"The Court says of this page: “This overview is provided for information only and in no way involves the responsibility of the Court.”","s":0}],"lic":"official-cite","page":"https://www.icj-cij.org/case/61","x":{"shelf":"documents","vols":[{"v":"1","f":"documents/official/icj-western-sahara-overview"}],"indexed":true,"pages":1,"locator":"the web page is one page: page 1"},"src":[{"id":"source/icj-western-sahara-overview","url":"https://www.icj-cij.org/case/61","at":"2026-12-26"}],"prov":{"by":"ingest/documents","v":1},"imp":3}
```

Its page: `/source/icj-western-sahara-overview/`.

## 5. Rules

1. Nothing is fetched. A source that is missing is one message to `ground-work` (handoff, section 4a).
2. The 14 documents are read from their lines in `harvest_manifest-official.jsonl`; their records do not change
   (`19-source-shapes.md`, last section, point 5).
3. **How the three resolutions are split** (same place). 1514 (XV): seven pages, by the attribute `data-page-index` of the
   elements of the class `ws-pagenum`; the number in `data-page-number` is cited as a printed page only after it is checked.
   380 and 1754: one page each, cited by the number of the paragraph, links and templates stripped before the index. The
   text of 1754 ends at paragraph 9; the note on a report that follows in the file is left out and is never quoted as the
   Council's words.
4. The cards on Western Sahara cite the three where they now cite a report (same place). Changing a card's text is
   work order 18; here only the source stands ready. No sentence is written here.
5. The two articles are sources of the chapter of deep time, on the documents shelf as open articles (same place). The same two
   works lie already under `articles/pmc/` (PMC6169849 and PMC5031315): one work is one record. The
   copy whose manifest line is live is cited; when both are live, the PMC copy, because it has pages. The shelf takes articles, as the
   kind `article`, through its second root (rule 14).
6. `thumb.wikimedia.org` is open: the guard gets one row with the reason "no robots.txt of its own; the addresses came from the
   API of Commons" (same place; built with D75). The pictures are work order 11.
7. Natural Earth: the `-git` folder replaces the six old files, which stay unused; the locator map may use it. The drawing is
   work order 13 (same place).
8. The rivers are a layer of their own in the atlas, with the credit of OpenStreetMap beside the map, and are never mixed into
   another layer's file (same place; ODbL).
9. al-Thurayya: only the `-git` folder; the medieval routes of work order 14 use it (same place).
10. The licence pages are proof. The credit of the height model quotes the provider's own page; the museum states no years
    for it (same place).
11. Not coming: the two lending books of the Internet Archive (cited by link) and the pictures of Minneapolis (same place).
12. **The research data, item by item** (folders under `datasets/`).
    - *A source record, cited where an account uses it:* `zenodo/arab-andalusian-metadata`;
      `zenodo/eastern-rif-medieval-archaeology` (an article in Spanish, on the shelf).
    - *A link only, in the sources of one page:* `zenodo/irhoud-11-mandible-3d` on the page of Jebel Irhoud (no model is shown: frame
      5); `zenodo/medafricarbon` in the chapter of deep time; `mendeley/western-high-atlas-paleomaps` in the same chapter;
      `mendeley/hassani-folktale-asmaimee-enda` on the subject page about Hassani letters, if that page is written.
    - *Not used,* one row each in `schema/gaps.json`. The reason "living people":
      `mendeley/casablanca-real-estate-heritage-survey`, `mendeley/moroccan-video-its`, `mendeley/northern-morocco-students-sport`,
      `mendeley/oasis-household-survey-2026`, `huggingface/commonvoice-tamazight-zgh`, `huggingface/darijacs-asr-eval`. The reason
      "no page type of version 1 shows it": `zenodo/times-mage-energy-scenarios`, `mendeley/arekmane-shoreline-1984-2024`,
      `mendeley/avo-airdb-uav`, `mendeley/casablanca-traffic`, `mendeley/moroccan-seismic-activity`,
      `mendeley/morocco-equity-risk-2015-2024`, `mendeley/morocco-processed-food-nutrition`, `mendeley/morocco-regional-indicators`,
      `mendeley/morocco-unit-labour-costs`, `mendeley/souss-massa-agrometeorology`, `huggingface/amawal`,
      `huggingface/tashelhit-tifinagh-latin-tatoeba`.
    A link waits in the row of its page until the page is written; the pull request lists the four.
13. An item is used only with an open licence that its own page or file states, and whose whole statement is open (order 00, rule 12); an item about living
    private persons (surveys, pupils, voices) follows frame 7; human remains follow frame 5.
14. **Where page texts go.** The museum writes nothing on the drive. The original stays where the ground work put it. The
    page texts that
    the museum makes (the three resolutions, the two pages of the mission) go to
    `$MUSEUM_WORK/documents-pages/<slug>/pages/NNNN.txt`. The index step looks on the drive first, then there. Phase A builds this
    into `tools/library/documents.py`.
15. **The Security Council after 2021.** The mission's own page lists four resolutions after 2602 (2021): 2654 (2022), 2703
    (2023), 2756
    (2024) and 2797 (2025). The page goes on the shelf and is cited for the numbers of the resolutions and the dates of the mandate
    only.
    - A copy of 2654 came with the files for "Morocco today" (order 00, rule 14); it goes on the shelf and is cited by its symbol. The
      museum does not hold the texts of the other three. The founder is asked to save them with a browser. Until they are on the shelf,
      nobody states what 2797 says from a secondary source, the one line on this page included.
    - Nobody writes that nothing was adopted after 2797. A page that states the Council's position gives the document and its date.
    - The page has a notice above the list: the mandate was not renewed, and the mission ceased its operations on 1 November 2026. It
      stands beside the last mandate date in every use of the list.
    - The list has slips: its entry for 28 April 2017 prints the number 2531, which is higher than those it prints for 2018. A
      number is cited from this page only when it fits the order of its neighbours or a second document of the shelf has it.
16. **A new language.** The Library hall lists the sources by language. A code without the string `rec.lang.<code>` in `site/strings/en.json`
    stops the build: add the string with the first record that has it (order 00, rule 15).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-09 &&`. Two
environments are used, each set in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-09-requests ../int-wo-09 origin/main && cp -Rc node_modules ../int-wo-09/node_modules`
3. Read `sysctl vm.swapusage` and `memory_pressure` before each heavy step. Wait when free swap is under 1 GB.
4. Read the three files of Wikisource whole. Make the page texts by rule 3. Write them to the place of rule 14.
   Do the same for the two pages of the mission, one page text each.
5. Add the five rows to `schema/documents.json`, as text, each value read from the file or from its manifest line. The
   address of a resolution is the one with `oldid`.
6. INGEST `python3 -I tools/library/documents.py`, then INGEST `node tools/ingest/documents.ts`.
7. INGEST `python3 -I tools/cite/find.py "<words of a paragraph>" --book <slug>` for each of the five.
8. The two articles, by rule 5.
9. The 24 items of B, by rule 12.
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

- `sources`, `licences`, `closed`, `cites`, `gaps`, `safety`, `ids`, `hygiene`, `territory`.
- New tests: 1514 has seven pages; 380 and 1754 have one; the page of 1754 does not hold what stands after paragraph 9; no
  page text holds a template or a link mark.
- Numbers to reach: 19 documents on the shelf (14 on `main`, three resolutions, two pages of the mission), and three articles (the two
  of PLOS ONE and the Spanish one). Items used or linked + rows in `gaps.json` = 24.

## 8. Read what you made

- The three resolutions and the two pages of the mission, every page text beside the file, in full. The pages of the five sources in
  the browser.
- Each record or fact that came from an item of B, in full.
- That the 14 documents are the same as on `main`, byte for byte.

## 9. Done when

The pull request shows the documents of the shelf with their pages as the tool prints them; the table of the 24 items with
what was done with each; the rows of `gaps.json`; checks and tests as printed. The resolutions are on a
sensitive subject: a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- The text of a resolution at Wikisource differs from a quotation that another document of the shelf gives.
- A file has another licence inside than on its manifest line.
- An item of B names living private persons, or shows them.
- A new answer of the ground work has no line in `19-source-shapes.md`.
