# How the Morocco ground work was done: a log and a playbook for the next country

Kept by Claude Code (Opus 5.5) for the founder, 24–25 December 2026. It records every step of the Morocco ground work
in order: what was run, which prompts went to Gemini and ChatGPT, what went wrong and how it was fixed. The next
country (Turkey) follows the same path. **Turkey does not start until the Morocco prompt and every other piece of the
Morocco ground work is ready for Fable (founder, 25 December 2026).**

## The path, step by step

| # | Step | What was done | Output |
|---:|---|---|---|
| 1 | Working tree | A folder on the LaCie (`/Volumes/LaCie/morocco-museum-raw`), made the working tree of a new public repository (`amado2k5/morocco-museum`) with a `.gitignore` that admits only listed paths. The founder's two check workflows (`cloudflare-check.yml`, `neo4j-check.yml`) copied from Egypt | first commit `ccde09b` |
| 2 | Reuse Egypt's harvesters | Egypt's `scripts/` copied and made country-neutral: each takes a country or list name and reads `scripts/countries/<name>*.json`; the root is `$MUSEUM_RAW`, then `$EGYPT_RAW`, then the parent of `scripts/` | `scripts/`, `scripts/countries/morocco*.json` |
| 3 | islam.museum's own records | The records of islam.museum (origin/main) that touch Morocco | `existing-museum/morocco-records.jsonl` (4,059) |
| 4 | Lessons from the last country | Two read-only audits of Egypt: how its build used the ground work, and the live site | `docs/kickoff/egypt-lessons/` |
| 5 | Survey | The digital Moroccan museums and collections, their licences and gaps | `docs/kickoff/digital-morocco-museums-survey.md` |
| 6 | Source research, Gemini | The sources prompt (`gemini-sources-prompt.md`) typed inline in new chats, in three batches | `sources-raw/gemini-1..3-*.jsonl` (134 rows, unverified) |
| 7 | Source research, ChatGPT | The sources prompt (`chatgpt-sources-prompt.md`) in one chat with browsing | `sources-raw/chatgpt-1-morocco.jsonl` (155 rows, 136 checked by ChatGPT) |
| 8 | Concepts, ChatGPT | The concepts prompt (`docs/kickoff/chatgpt-concepts-prompt.md`): six museum concepts and twelve hard questions | `docs/kickoff/concepts-chatgpt/concepts.md` |
| 9 | Resolve the leads | A helper checked Gemini's lists against the Internet Archive, HathiTrust, the Online Books Page and NYU's ACO, and wrote second-round lists | `sources-raw/gemini-1-2-resolution.md`, `morocco-r2-books.json` (128), `morocco-r2-files.json` (49), `hathitrust-candidates.jsonl` (831) |
| 10 | Wikidata | SPARQL on the country and its historical states, full entity JSON; then a wider pass (`wikidata_extra.py`) for ancient and early-Islamic items and one hop out from rulers and top people; then a compact index | `wikidata/`, `index/wikidata/compact.jsonl.gz` (176,504 items) |
| 11 | Must-not-miss lists | States, rulers by state, the most-linked people, places, buildings, events and works; Wikipedia ruler lists (en, fr, ar) at recorded revisions; Gemini's checklist resolved | `index/must-not-miss/` |
| 12 | Gazetteer | Wikidata + GeoNames + OpenStreetMap joined | `index/gazetteer/` (118,916 places) |
| 13 | Files | Places, periods, maps, modern documents, census, open data, constitutions and treaties, FRUS, World Bank, fonts | `scripts/files.py morocco`, `morocco-r2`, `morocco-r3` |
| 14 | Books | Internet Archive books from both lists; NYU ACO Arabic books | `books-public-domain/` |
| 15 | Objects and images | Met, Cleveland, Smithsonian, AIC, Walters, Wellcome, Penn, ANS, Rijksmuseum and others, by place; Wikimedia Commons categories | `met-open-access/`, `cleveland-open-access/`, `museums/`, `images/commons/` |
| 16 | Elevation and land cover | Copernicus DEM GLO-30 tiles and ESA WorldCover over the country's box (Western Sahara included) | `datasets/elevation/`, `datasets/landcover/` |
| 17 | Book index | Page-level full-text index of the Internet Archive books (IA's hOCR, else djvu) | `index/books.sqlite` |
| 18 | Arabic OCR | Apple Vision through islam.museum's `ocr_book.py`, two workers, chronicles first | `scripts/ocr_queue.sh`, `ocr/` |
| 19 | Cross-library | The Egypt library index searched for the country's place names | `index/egypt-books-morocco-relevant.json` (154 books) |
| 20 | Checks of the harvest | Every image file checked by its magic bytes (Egypt's Smithsonian "images" were refusal pages): all real | in `sources-raw/decisions.md` |
| 21 | Catalogue | Every chatbot row turned into one catalogue line with its use and licence | `scripts/catalogue_build.py` → `catalogue/web-sources.jsonl` (289) |
| 22 | Founder questions | Asked in one card: Western Sahara, language, graph database, recording | `docs/kickoff/founder-decisions.md` |
| 23 | Making-of | Egypt's live board and recording plan copied and adapted | `docs/making-of/` |
| 24 | Docs | `GROUNDWORK.md`, `START-HERE.md`, `sources-raw/decisions.md`, this log | |
| 25 | Freeze | `groundwork_summary.py`, the classified manifest, `._*` removed | `groundwork-summary.json`, `manifests/harvest_manifest.classified.jsonl` |
| 26 | Kickoff prompt | Rewritten from Egypt's for Fable 5.2 (goals over steps, ownership, finishing, specific approvals, progress updates, delegation, clear reports), with the Egypt lessons and the founder's decisions | `docs/kickoff/fable-kickoff-prompt.md` |
| 27 | Latest of both repositories | A read-only helper read what changed on `main` of islam-museum and egypt-museum since the ground work started | `docs/kickoff/egypt-lessons/updates-since-groundwork.md` |
| 28 | Graph database and secrets | A new AuraDB Free account and instance for the museum; the secrets listed for the founder to add | `docs/kickoff/founder-decisions.md` |
| 29 | Secrets checked | The founder set the nine secrets from the terminal (`pbpaste | gh secret set ...`); the Cloudflare API token and the R2 account token were filled in by Claude in Chrome up to the Create button, the founder clicked it and copied the values; `neo4j-check` and `cloudflare-check` passed | `docs/kickoff/founder-decisions.md` |
| 30 | OCR fixed | Eleven Arabic-text editions had kept Internet Archive's text layer, which turns Arabic into noise; a self-rebuilding queue OCRs them again with Vision first, then the new Arabic books and every ACO volume | `scripts/ocr_queue_build.py`, `scripts/ocr_queue2.sh`, `scripts/index_ocr.py` |
| 31 | Gap check against Egypt | Folder by folder against `egypt-museum-raw`; climate records were missing (NOAA GHCN, 21 stations) and were added | `scripts/countries/morocco-r4-files.json` |
| 32 | Last harvests | Helpers finished the ChatGPT rows (ACO complete, 567 volumes; datasets, inscriptions, articles, ICGC maps, USGS), the open museums by place (Rijksmuseum, ANS, Mia, Princeton) and ten unowned rows (Sefaria, DVIDS, ESA, NASA); 39 named Commons files by title | `sources-raw/*-report.md`, `scripts/commons.py` (`@file` sets) |
| 33 | Index and classify | The books re-indexed after the second batch landed; the Vision OCR loaded into the index; every manifest line given a licence class (public domain mark and facts-only API records added) | `index/books.sqlite`, `manifests/harvest_manifest.classified.jsonl` |
| 34 | Freeze and final prompt | Counts written into the prompt, GROUNDWORK.md and START-HERE.md; Commons and OCR left running, resumable | `docs/kickoff/fable-kickoff-prompt.md` |

## What went wrong, and how it was fixed

- **An index run before the downloads had landed** added only 7 of 128 books. Fix: run the indexer again once the
  downloader has finished (it skips what is done).
- **Helpers rewrote the shared manifest** to drop their own bad lines while other harvesters were writing. It was
  done atomically and checked afterwards (every line parses, other sources' lines intact), but for Turkey give each
  helper its own manifest file and merge them at the freeze.
- **Serial helpers.** A helper waited hours for one slow host (ACO) before starting sources on other hosts. Tell
  helpers to run different hosts in parallel from the start.

- **Secrets set from an empty clipboard.** `pbpaste | gh secret set` saves whatever the clipboard holds, so running
  the lines before copying a value saved junk. Fix: open the exact page, fill the form up to its last button, and run
  each line right after its value is copied; then run the check workflows. For Turkey, set the Account ID from the
  dashboard address (it is not a secret) and give one line per value.
- **Internet Archive's text layer kept for Arabic.** `ocr_book.py` uses a PDF's text layer when there is one; IA's
  layer of Arabic script is noise. Fix: `--force-ocr` for every Arabic-text edition from IA or Google Books.
- **A `find` over the whole tree** to remove `._*` files took minutes on 100 GB of exFAT. Fix: limit it to the
  folders being committed (`-maxdepth`, or the paths in the commit).

- **Gemini with an attached file** answered "0 search/tool calls remaining". Fixed: start a new chat and type the
  prompt inline, in batches.
- **Gemini's Wikidata ids were mostly wrong** (27 of 279 agreed with their labels). Fixed: resolve every name with a
  tool; keep only what a tool returned, and flag the rest `needs_check`.
- **The first Wikidata pass missed the ancient and early-Islamic items**, because it walked from the modern state.
  Fixed: walk from every historical state through several properties (`wikidata_extra.py`).
- **`must_not_miss.py` brings back duplicate states** when it is run again. Fixed by a dedupe by qid after each run.
- **The gazetteer crashed** on an empty admin-division list (`'list' object has no attribute 'items'`). Fixed: the
  default is `{}`.
- **The Smithsonian script** at first referenced an undefined name; fixed to read the country from `sys.argv[1]`, with
  an `SI_UNITS` override.
- **The book indexer** met lists instead of objects in the book lists, and IA file names that differ from the item id.
  Fixed: normalise the items; look the files up through `/metadata/<id>/files`; fall back to `_djvu.xml`.
- **17 lending-only books** refused the download (HTTP 401). Expected; they stay in the list as `read-only` leads.
- **HathiTrust and Gallica** sit behind Cloudflare bot challenges: not bypassed; listed for citation by link.
- **GeoNames' download host disallows robots**, and its files were fetched before its `robots.txt` was read (the file
  list was copied from Egypt). Kept as CC BY data; nothing more fetched. For Turkey: read `robots.txt` of every
  download host before the first request, and drop GeoNames' dump host from the copied list.
- **Memory.** Swap was nearly full during the harvest; the Egypt build ended in a kernel panic. Kept to two OCR workers
  and a few downloaders at once.
- **Browser tabs.** Close every tab when done (founder's standing instruction).

## For Turkey: what to change

1. New folder `/Volumes/LaCie/turkey-museum-raw` and repository `amado2k5/turkey-museum`, same `.gitignore` and check
   workflows.
2. `scripts/countries/turkey.json` with its Wikidata country (Q43) and its historical states (the Hittites, Urartu,
   Lydia, Phrygia, the Achaemenid and Hellenistic kingdoms, Rome and Byzantium, the Seljuks of Rum, the beyliks, the
   Ottoman Empire, the Republic), its gazetteer files, its bounding box and its Commons categories.
3. Rewrite the Gemini, ChatGPT and concepts prompts for Turkey (the Morocco ones are in the outputs folder and in this
   repository); keep the inline-batch method for Gemini.
4. Ask the founder the same four questions early (contested topics, language, graph database, recording).
5. Re-read the latest Morocco build's lessons as well as Egypt's before writing the Turkey prompt.
