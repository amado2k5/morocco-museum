# Ground-work decisions for morocco.islam.museum

Judgements made while gathering the material, 24–25 December 2026, by Claude Code (Opus 5.5) and its helpers. Each
entry gives the decision, the reason and whether it can be reversed. The founder's own decisions are in
`docs/kickoff/founder-decisions.md`.

## Sources and trust

1. **Gemini's source rows are unverified.** Gemini answered from memory, without tool calls, in three batches
   (`gemini-1`, `-2`, `-3`). Each row carries `verified_by_chatbot: false` in `catalogue/web-sources.jsonl`. Its
   lists were checked one by one against the Internet Archive, HathiTrust, the Online Books Page and NYU's ACO
   (`gemini-1-2-resolution.md`). Reversible: a row becomes trusted once a tool confirms it.
2. **Gemini's Wikidata ids are mostly wrong.** Of the 279 Q-ids Gemini gave, only 27 agree with their labels. The
   checklist was resolved by name search instead (`index/must-not-miss/gemini-coverage-checklist-resolved.json`):
   27 given and agreeing, 194 found by name search and flagged `needs_check`, 114 not found. Never use an id that a
   tool did not return.
3. **ChatGPT's rows were checked by ChatGPT itself** (136 of 155 marked verified, 150 reusable). Its key finds were
   downloaded by a helper: NYU's ACO Arabic books, the Epigraphic Database Heidelberg, Itiner-e (Roman roads), the US
   National Geospatial-Intelligence Agency names, Catalonia's ICGC maps, e-rara, Zenodo, Mendeley and Hugging Face
   datasets, the Library of Congress and UN documents.
4. **Wikipedia is a fact-check list only.** The three ruler lists (en, fr, ar) are kept at recorded revisions as a
   check of the Wikidata rulers. They are not a source for prose.
5. **The first Wikidata pass missed the ancient and early-Islamic items** (Juba II, Kusayla, Dihya, the
   Barghawata), because it walked out from the modern state. A second pass (`scripts/wikidata_extra.py`) walked from
   every historical state through citizenship, office, part-of, country, origin, capital, location and participant,
   and fetched 2,463 more entities.

## Licences

6. **Licence classes** used in the manifest: `pd`, `cc0`, `cc-by`, `cc-by-sa`, `pdm`, `us-gov`, `official`,
   `odbl`, `ofl`, `unicode`, `read-only`, `morocco-pd`, `nc-nd`. `nc-nd` is link-only.
7. **Moroccan official texts** (laws, constitutions, decrees, treaties in the Bulletin officiel) are taken as
   outside copyright under Law 2-00 on copyright, article 8. Marked `official`.
8. **Moroccan public domain** (`morocco-pd`): Law 2-00 protects a work for the author's life and 70 years. Used for
   one item: volume 1 of al-Nasiri's al-Istiqsa (AAlexandrina-134740). The author died in 1897, but the Internet
   Archive dates this copy only "19--", so an editor's later notes may be in it. Check the title page before you rely
   on the label.
9. **data.gov.ma** publishes under an adapted ODbL (https://data.gov.ma/fr/node/14): attribution and share-alike on
   the database. **HCP**: the indicators are CC BY 4.0; its documents need permission, so they are read and cited.
10. **Copyrighted books are downloaded only when the Internet Archive serves them openly**, and they are marked
    `read-only`: read and cited with page numbers, never reproduced beyond a short quotation. 17 lending-only items
    refused the download (HTTP 401), as expected.

## Etiquette and refusals

11. Every request used the user agent `islam.museum research (https://islam.museum)` and respected `robots.txt`.
12. **HathiTrust and Gallica** sit behind Cloudflare bot challenges. They were not bypassed. The 831 HathiTrust
    full-view candidates are listed for a person to fetch or for a citation by link.
13. **chambredesrepresentants.ma** disallows ClaudeBot: nothing was taken from it.
14. **GeoNames' download host** (`download.geonames.org`) disallows every robot in its `robots.txt`. Its three Morocco
    files (MA, EH, alternate names) were fetched in the first pass, which copied Egypt's file list, before that
    `robots.txt` was read. They are kept, because the data is CC BY 4.0 and already in the gazetteer, but nothing more
    is fetched from that host. The Egypt build learnt the same lesson (`robots-txt-on-a-dump-host.md`).
15. **The hard block applies to harvesting.** No search, list or download aimed at the organisations on islam.museum's
    blocked list. The Rif, the Sahara and the years of lead were gathered from academic, official and UN sources.

## Scope and method

16. **Harvest by place, not by department.** Egypt showed that a museum's "Islamic" or "African" department misses
    most of a country's objects. Every collection was searched by the object's place of making or finding.
17. **Western Sahara is in every geographic box** (20° N to 36° N, 1° W to 18° W): the elevation tiles, the
    gazetteer and the place searches cover it, because its history is part of the story whatever the present
    status. How it is shown is the founder's decision 1.
18. **OCR**: Apple Vision (Arabic, accurate) through islam.museum's `ocr_book.py`, two workers at most, because the
    Mac's swap was nearly full and the Egypt run ended with a kernel panic. The chronicles go first.
19. **No originals in git**: books, PDFs, OCR text, scans, images and dumps stay on the LaCie. Git holds the scripts,
    the lists, the catalogue, the summaries and the notes.
20. **Manifest classes added at the freeze.** `manifests/harvest_manifest.classified.jsonl` (written by
    `scripts/classify_manifest.py`) adds `nkcr` for 167 Wikimedia Commons files whose only rights statement is "No
    restrictions" (shown only if the founder allows it: Egypt open point 1), and keeps `withdrawn` tombstones (689
    Rijksmuseum records that a re-check found outside Morocco or the content rules; their files were deleted). Lines
    classified at the freeze carry `license_class_derived: true`.
