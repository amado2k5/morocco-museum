# Work order 09 · What arrived by request, and the research data on the drive, item by item

State: draft, 26 December 2026. "OPEN" with a number names a point of `OPEN.md` that no document decides. The
builder answers it before this order is given out. A step that hangs on such a point says so.

## 1. Goal

Everything that the ground work brought by request is in use as `19-source-shapes.md` says. Each research dataset on the
drive has one written answer: used, and how, or not used, and why. Nothing is fetched.

## 2. Before you start

- Merged: work order 00.
- Read: `19-source-shapes.md`, section 2 (documents, articles, Commons), section 5 (last row) and the last section, point 5;
  `harvest-leads.md`, part 3; `10-library-and-citations.md`, "The documents shelf"; decisions D63, D69, D70; `frames.md`,
  frames 2, 3, 5 and 7;
  `/Volumes/LaCie/country-museums/harvest-requests/morocco-answers.md`.
- Lessons: `a-statement-of-a-holder-is-not-the-museums-check.md`, `a-robots-file-can-name-the-agent.md`.

## 3. Inputs

All under `/Volumes/LaCie/morocco-museum-raw/`; lines and classes from the manifests, read on 26 December 2026.

**A. By request**

| Input | Count | Class |
|---|---|---|
| `documents/official/` (14 folders) | 120 lines | `official-cite` |
| `documents/official/wikisource/` | 3 files: resolution 1514 (XV) of the General Assembly (HTML), 380 and 1754 of the Security Council (wikitext) | `official-cite` |
| `articles/plos/journal.pone.0202021.xml`, `journal.pone.0162280.xml` | 2 files | `cc-by` |
| `datasets/licences/` | 2 pages kept as proof | `read-only` |
| `places/natural-earth-git/` | 50 lines, seven layers | `public-domain`; the code makes it `pd` |
| `places/al-thurayya-git/` | 18 lines | `cc-by` |
| `places/osm/morocco-rivers.geojson` | 1 line; 6,488 river lines (`morocco-answers.md`) | `odbl` |

**B. Research data**: `datasets/zenodo/` 5 folders, 10 lines; `datasets/mendeley/` 15 folders, 88 lines;
`datasets/huggingface/` 4 folders, 14 lines. 24 items. The table with what each is, its licence and its path is
`harvest-leads.md`, part 3, sources 42 to 44; the answers are asked in `OPEN.md`, 09-1. No host of these three is on the
closed list.

**C. Open articles from before**: `articles/pmc/`, 20 folders with one PDF, one XML and one JSON each, `cc-by`. See OPEN 08-5.

## 4. Output

- `schema/documents.json`: three rows for the resolutions. `data/source/documents-00.jsonl` from `tools/ingest/documents.ts`,
  and the index `$MUSEUM_WORK/index/documents.sqlite` from `tools/library/documents.py`.
- Two source records of the kind `article` on the documents shelf.
- For each item of B: what the answer to OPEN 09-1 says; else one row in `schema/gaps.json` with the reason.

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
   works lie already under `articles/pmc/` (PMC6169849 and PMC5031315): one work is one record. Which copy is cited is
   OPEN 09-2. The shelf's list takes documents under `documents/official/` only, and no article: OPEN 09-3.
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
12. The research data are decided item by item (section 5 of the document), and no document holds the answers. Do not answer
    in the builder's place. Before the answer, no item is imported.
13. Whatever the answer: an item is used only with an open licence that its own page or file states; an item about living
    private persons (surveys, pupils, voices) follows frame 7; human remains follow frame 5.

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
4. Read the three files of Wikisource whole. Make the page texts by rule 3. Where they are written is OPEN 09-4, because
   the shelf reads them from the drive and the museum writes nothing there.
5. Add the three rows to `schema/documents.json`, as text, each value read from the file or from its manifest line. The
   address is the one with `oldid`.
6. INGEST `python3 -I tools/library/documents.py`, then INGEST `node tools/ingest/documents.ts`.
7. INGEST `python3 -I tools/cite/find.py "<words of a paragraph>" --book <slug>` for each of the three.
8. The two articles, by the answers to OPEN 09-2 and 09-3.
9. The 24 items of B, by the answers to OPEN 09-1. An item that is not used gets its row in `schema/gaps.json`.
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
- Numbers to reach: 17 documents on the shelf (14 on `main` and three), and the two articles when OPEN 09-3 is answered.
  Items used + rows in `gaps.json` = 24.

## 8. Read what you made

- The three resolutions, every page text beside the file, in full. The pages of the three sources in the browser.
- Each record or fact that came from an item of B, in full.
- That the 14 documents are the same as on `main`, byte for byte.

## 9. Done when

The pull request shows the documents of the shelf with their pages as the tool prints them; the table of the 24 items with
the answer to each and where it was given; the rows of `gaps.json`; checks and tests as printed. The resolutions are on a
sensitive subject: a fresh helper that had no part in the work reads the records and
the pages, and reports what is wrong and what a page leaves out (`README.md`, "Rules of every work order"); the
faults are repaired; both CI jobs pass.

## 10. Stop and ask

- The text of a resolution at Wikisource differs from a quotation that another document of the shelf gives.
- A file has another licence inside than on its manifest line.
- An item of B names living private persons, or shows them.
- A new answer of the ground work has no line in `19-source-shapes.md`.
