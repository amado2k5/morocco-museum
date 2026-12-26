# morocco.islam.museum: start here

**Purpose (founder, 24 December 2026).** Everything in this folder is ground work for Claude Fable 5.2, which designs,
builds and prepares the deploy of morocco.islam.museum from it. The kickoff prompt is
`docs/kickoff/fable-kickoff-prompt.md`.

**Where things live.** This folder (`/Volumes/LaCie/morocco-museum-raw`) is the working ground and the working tree
of the public repository `amado2k5/morocco-museum`. Git holds the scripts, source lists, decision records, the
catalogue, the summaries and these notes. The downloaded books, images, data and indexes stay out of git
(`.gitignore` admits only listed paths).

## Read in this order

1. `docs/kickoff/founder-decisions.md`: what the founder has decided (Western Sahara, language, graph database,
   recording, the door on islam.museum, the subdomain) and what is still open.
2. `GROUNDWORK.md`: the scope, and every folder with its source, script, licence and use.
3. `groundwork-summary.json`: the counts measured on the disk and in the manifest (run
   `python3 scripts/groundwork_summary.py` again for fresh numbers).
4. `sources-raw/decisions.md`: the judgements made while gathering: which sources to trust, licences, refusals.
5. `docs/kickoff/egypt-lessons/`: two audits of egypt.islam.museum, its 70 engineering lessons, its hosting document,
   and what changed in both repositories after the ground work began (`updates-since-groundwork.md`).
6. `docs/kickoff/concepts-chatgpt/concepts.md`, `docs/kickoff/digital-morocco-museums-survey.md`.
7. `docs/groundwork-log.md`: how this ground work was done, step by step (also the playbook for the next country).

## State on 26 December 2026, 01:30 UTC

Two resumable jobs were still running: the Wikimedia Commons sets (`logs/commons.log`, 35 of 125 sets done) and the
two Apple Vision OCR workers (`logs/ocr-worker-1.log`, `-2.log`; about 18 hours of ACO volumes left). Everything else
had finished. Every script is resumable.

- Manifest: 24,845 lines; the classified copy `manifests/harvest_manifest.classified.jsonl` gives every line a licence
  class (pd 8,321, cc-by-sa 6,141, cc0 4,119, odbl 1,745, pdm 1,237, cc-by 1,235, us-gov 757, withdrawn 701,
  read-only 406, nkcr 194).
- Books: 3,079 files, 114 GB: 434 Internet Archive items and all 567 ACO volumes. `index/books.sqlite`: 444 books, 478
  volumes, 190,834 pages, 64 of them Apple Vision OCR (the Arabic-text editions re-OCR'd, the Arabic chronicles).
- Images: 25,505 files, 48 GB (Commons, DVIDS, ESA, NASA, NGA, Berlin coins); 625 Met and 52 Cleveland objects; 3,857
  files in `museums/` (Rijksmuseum, ANS coins, Mia, Princeton, Wellcome and others); 379 map files; 221 elevation tiles.
- Datasets: 755 files, 9.4 GB (elevation, land cover, climate, inscriptions, Roman roads, languages, research data);
  20 articles; Sefaria texts.
- Wikidata: 176,504 items in `index/wikidata/compact.jsonl.gz`; must-not-miss lists in `index/must-not-miss/`.
- Gazetteer: 118,916 places in `index/gazetteer/`.
- Catalogue: 289 web sources in `catalogue/web-sources.jsonl`; harvest reports in `sources-raw/*-report.md`.
- Graph database: AuraDB Free instance `morocco-islam-museum` (id `e2acaa1c`), empty.
- Secrets of `amado2k5/morocco-museum`: all nine set and checked on 25 December (`neo4j-check`, `cloudflare-check`).
