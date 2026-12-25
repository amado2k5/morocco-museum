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

## State on 25 December 2026, evening

Some downloads and two OCR workers were still running; their logs are in `logs/`. Every script is resumable.

- Manifest: 14,149 lines; the classified copy is `manifests/harvest_manifest.classified.jsonl`.
- Books: 1,810 files, 65 GB (Internet Archive and NYU's Arabic Collections Online); `index/books.sqlite` indexes the
  Internet Archive books page by page; `ocr/` holds the Apple Vision OCR as it is made.
- Images: about 12,400 files in `images/commons/` (30 GB); 625 Met and 52 Cleveland objects with images; 645 more
  images in `museums/`; 270 maps; 221 elevation tiles.
- Wikidata: 176,504 items in `index/wikidata/compact.jsonl.gz`; must-not-miss lists in `index/must-not-miss/`.
- Gazetteer: 118,916 places in `index/gazetteer/`.
- Catalogue: 289 web sources in `catalogue/web-sources.jsonl`.
- Graph database: AuraDB Free instance `morocco-islam-museum` (id `e2acaa1c`), empty.
- Secrets of `amado2k5/morocco-museum`: check with `gh secret list -R amado2k5/morocco-museum`.
