# Build morocco.islam.museum

### Why this museum exists

The founder of islam.museum is commissioning a second sister museum, **morocco.islam.museum**. It is a free, open,
all-digital museum of the whole history of Morocco, from the first people at Jebel Irhoud to today. It is for everyone
who wants to know Morocco: a child, a student, a teacher, a scholar, a visitor planning a journey, the Moroccans of the
diaspora, and every Moroccan who wants to find their own city, village, tribe or valley and its past.

No digital museum does this today. `docs/kickoff/digital-morocco-museums-survey.md` shows why:
- Morocco has no open museum catalogue, and every Moroccan museum site is all rights reserved;
- the objects of Moroccan history are scattered across dozens of museums abroad;
- most digital projects stop at one city, one craft or one period.

This museum brings them together, cited and open.

The first sister museum, **egypt.islam.museum**, went live on 25 December 2026. One session built it from a prompt like
this one and from the same kind of groundwork, in about 29 hours. Its code, its engineering documents and its 70 lessons
are yours to learn from and to reuse (section 5a). It also left gaps, and this museum must close them (section 2a).
The goal of this run is to get Morocco right the first time: start from what Egypt proved, and avoid what Egypt had to
redo.

Nobody will be at the Mac during most of the run. The founder reads what you write in this conversation, the live
progress board and the build journal (section 7).

### 1. Your freedom and your ownership

You are the architect, designer and builder of morocco.islam.museum. **You are the owner and long-term maintainer of
this codebase, and its design is up to you.**

Design something magnificent and new. Do not make a copy of egypt.islam.museum with other colours. Invent the visitor
experience:
- how a visitor enters;
- how they travel through 300,000 years without getting lost;
- how the land carries the story: the Atlas and the Rif, the Sahara and its oases, the Atlantic and the Mediterranean,
  and the caravan roads to Sijilmasa and beyond;
- how a medina, a kasbah, a mellah, a zawiya, a ksar and a souk become ways into history;
- how three scripts (Arabic, Tifinagh and Latin) live on one page without clutter;
- how objects held in dozens of museums come home to the places and people they came from;
- how each kind of visitor finds their way.

Use these as evidence and inspiration, not as templates:
- `docs/kickoff/islam-museum-survey.md`: what islam.museum is and what to reuse;
- `docs/kickoff/digital-morocco-museums-survey.md`: the digital Moroccan museums and collections, their gaps, and the
  record model worth learning from (Discover Islamic Art);
- `docs/kickoff/concepts-chatgpt/concepts.md`: six concepts by ChatGPT ("The Unfinished Atlas", "The Name You
  Brought", "Whose Turn Is It?", "A Bed for the Horse", "Unmake It" and "Before the Footnote"), with twelve hard
  questions and ChatGPT's suggested answers. The founder has no preferred direction among them: the design is yours;
- egypt.islam.museum itself, live, and its repository (section 5a).

Where the code of egypt.islam.museum or islam.museum serves your design, reuse it. The engine below the design (build,
publish, Worker, graph service, checks) should be Egypt's, adapted, because it is proved in production (section 5a).

### 2. Scope: the entire story of Morocco

Everything about Morocco: all its regions, cities, towns, villages and tribes, and all its history from the first
people until now. `GROUNDWORK.md` gives the founder's full scope list. In short:

- **Every place.** All 12 regions, every province and prefecture, every commune, every city, town, village, ksar and
  oasis. A visitor from any village in Morocco should find it: its name in English, Arabic and, where one exists,
  Tifinagh; where it is; what it belonged to in each period; and the history, monuments, people and objects that
  belong to it. `index/gazetteer/` joins Wikidata, GeoNames and OpenStreetMap: 118,916 places, 62,527 with an Arabic
  name, 65,016 with coordinates (counts in `index/gazetteer/morocco-summary.json`). The administrative divisions are
  not joined to it yet: join them from `places/admin-divisions/`. The ancient and medieval layers come from Pleiades,
  al-Thurayya, the Ancient World Mapping Center and Itiner-e.
- **Every period, each given its full weight:**
  - prehistory: Jebel Irhoud, the Aterian, Taforalt, the Neolithic, and the rock art of the Atlas and the Sahara;
  - the Phoenicians and Carthage at Lixus, Mogador and Tingi; the kingdom of Mauretania, Juba II and Ptolemy;
  - Roman Mauretania Tingitana, Volubilis and Sala; the Vandals and the Byzantines at Septem;
  - the Arab conquest, Kusayla and Dihya, the Great Berber Revolt, the Barghawata, Nekor and Sijilmasa;
  - the Idrisids and Fez; the Almoravids; the Almohads; the Marinids and the Wattasids; the Saadians;
  - the Portuguese and Spanish presidios, the Moriscos, and the corsair Republic of Salé;
  - the 'Alawi dynasty, Moulay Ismail and Meknes, the Dila'iyya, and the nineteenth-century crises;
  - the French and Spanish protectorates, the Rif War and the Rif Republic, the Tangier International Zone, the
    nationalist movement;
  - independence in 1956, the kingdom since, and Morocco today.
- **Every people and faith that made Morocco:** Amazigh, Arab, Andalusi, Jewish, sub-Saharan and European. Moroccan
  Jewish history is a full strand, not a sidebar.
- **Every subject:** places, monuments, objects, events, people, languages and scripts, rulers, states and dynasties,
  wars, land and water, trade, daily life, work, science, law, literature, art, architecture, music, crafts, food,
  Sufi orders and saints, living culture, and feature exhibits on unique topics.

**Language (founder, 25 December 2026).** The first version is in **English only**, as Egypt's was: pages, interface,
labels, alt text and legal pages. Arabic and Tifinagh appear inside the English where they belong: the Arabic and
Amazigh forms of a name, a place or a term, with a transliteration. Keep the code able to take more languages later,
but build none now. Sources in Arabic, French, Spanish and other languages are read and cited; the prose is English.

**Western Sahara (founder, 25 December 2026).** Tell its history in full. Show Morocco's position, the Polisario
Front's position and the United Nations' record as labelled, dated and sourced perspectives, with no verdict from the
museum. Maps start from terrain and settlements, and any boundary line carries its source and its date. ChatGPT's
advice is hard question 6 in `docs/kickoff/concepts-chatgpt/concepts.md`; the UN documents are under `modern/`.

All the founder's decisions are in `docs/kickoff/founder-decisions.md`. Read it before you plan.

#### 2a. What egypt.islam.museum left undone, and what this museum must do better

Two audits of the Egypt museum are in `docs/kickoff/egypt-lessons/` (`groundwork-usage-audit.md` and
`live-site-audit.md`). Read both before you plan. In short:
- **Thin pages.** Egypt has 140,967 pages and no broken links, but only about 1% of object pages and 12% of person
  pages carry prose, and 88% of person pages have neither prose nor a picture. A page with a title and a Wikidata
  sentence is not an exhibit.
- **Balance.** Egypt has 14,444 New Kingdom records and 149 for the Arab conquest.
- **Errors that checks should have caught:** many places sharing one point; slugs that repeat a word
  (`champollion-street-street`) or carry a Wikidata number; a state named "Dynasty 00"; raw Wikidata descriptions used
  as the opening line of a page.
- **Groundwork left unused, and books left unread.** About a third of Egypt's folders were never read by any ingest
  tool. 381 of 428 book folders had no text in the index, because nobody OCR'd them in time. For Morocco, the Arabic
  books are being OCR'd with Apple Vision and loaded into the page index (sections 3b and 3c).
- **Harvests that had to be redone.** Egypt's Met and Cleveland harvests took only one department; the Art Institute
  stopped at its API's ceiling of 1,000 results; the Smithsonian "images" were refusal pages. Morocco's harvests were
  made by place, and every image file of the museum harvests was checked to be a real image. Check again what you rely
  on.
- **Usage limit.** Fable reached its usage limit after 8.7 hours of the Egypt run, and the founder switched the session
  to another model. Keep your plan, progress and decisions in files at all times (section 8), so any model can
  continue from them.
- **Memory.** The Mac had a kernel panic at the end of the Egypt run, very likely from memory pressure. Keep to the
  memory budget in section 3b.

**What "done" means for this museum.** Before you build, write your acceptance targets down in
`docs/engineering/plan.md`, and turn each one into a check that runs on every set (Egypt's lesson
`write-the-check-the-doc-promises.md`). Choose the numbers yourself. At the least, the targets cover:
- every item of `index/must-not-miss/` has a record, or a written reason why not;
- every region, province and prefecture, and every commune, has a page with its names, its place on the map and its
  history in each period;
- the prose and picture coverage of each class and each period, measured and published on the method page;
- no period falls below the weight you set for it;
- the error classes above are zero.

### 3. Your working ground, your tools and your material

#### 3a. The LaCie is your working ground

Work on the LaCie drive, at `/Volumes/LaCie/morocco-museum-raw/`. It is this museum's repository and its store of
material in one folder, with 3.9 TB free on 26 December 2026. Start with `START-HERE.md`, `GROUNDWORK.md`,
`groundwork-summary.json` and `sources-raw/decisions.md`. Keep everything you make or download on the LaCie, not on the
Mac's internal disk, except caches that tools put there themselves.

The LaCie is formatted exFAT, and that has three consequences:
- exFAT has **no symbolic links**, and it stores many small files slowly. `node_modules`, build output and anything
  else that needs symlinks or holds thousands of small files will fail or crawl there. Make an APFS disk image on the
  LaCie for them (`hdiutil create -size 300g -type SPARSEBUNDLE -fs APFS -volname morocco-build
  /Volumes/LaCie/morocco-build.sparsebundle`, then `hdiutil attach` it), and keep a clone of the repository there for
  all repository work (Egypt's lesson `work-in-the-build-image.md`). The exFAT folder stays the store of harvested
  material. Do not mount or write to `egypt-build.sparsebundle`: it belongs to the Egypt museum.
- macOS writes `._*` files beside every file it touches on exFAT. They are not ours: never commit them, and delete them
  from `.git` if they appear there (they break git packs).
- Unpack any archive inside the APFS image, not on the exFAT folder itself.

#### 3b. Your tools and your budget

- **Memory and load budget.** The Mac has 128 GB of memory. Jobs started during the groundwork may still be running
  when you begin: downloaders and two OCR workers (their logs are in `logs/`). Leave them to finish; you may restart
  one after it ends, because every script is resumable. Count them in your load. Run at most four heavy processes of
  your own at once (builds, OCR workers, image processing, large downloads). Watch `memory_pressure` and
  `sysctl vm.swapusage`, and slow down when free swap falls below 1 GB. Egypt put its build output on a RAM disk
  (`build-output-on-a-ram-disk.md`) and then had a kernel panic from memory: prefer the APFS image, and use a RAM disk
  only for small, measured outputs.
- **The Mac's browsers.** You can use a browser on this Mac: Claude in Chrome (the founder's own Chrome, with his
  sign-ins) and the built-in browser pane of the Claude app. Use them to read sources, search catalogues, look at museum
  collections, check how other sites solve a problem, and test the museum on localhost and, once it is live, at
  morocco.islam.museum. Open your own tabs and close them when you are done; leave the founder's tabs alone. A sign-in
  that a site needs is the founder's to give. Do not sign out of an account, change account settings, solve a CAPTCHA
  or get around a bot check.
- **Apple Vision for anything that needs reading.** Use Apple's Vision text recognition (through `ocrmac`) for scanned
  books, page images, map labels and captions, in Arabic, French, Spanish, English and the other languages it reads.
  The tool is islam.museum's `/Users/ahmedabdelaal/islam-museum/scripts/harvest/library/ocr_book.py`.
  `scripts/ocr_queue2.sh` (two workers, `logs/ocr-worker-1.log` and `-2.log`) runs it pass after pass: each pass
  rebuilds `ocr/queue2.tsv` with `scripts/ocr_queue_build.py`, with a lock folder per book, and a worker stops after a
  pass with nothing to do. Restart them the same way if they have stopped and books remain:
  `for i in 1 2; do nohup scripts/ocr_queue2.sh $i >/dev/null 2>&1 & done`. Order: first the Arabic-text editions that
  had kept Internet Archive's text layer (it turns Arabic script into noise; the old output is kept as
  `pages-layer.json`), then the Arabic books of the book lists, then every ACO volume. `scripts/index_ocr.py` loads
  `ocr/*/pages.json` into `index/books.sqlite` (volumes whose folder starts with `ocr/`, engine `apple-vision`); run it
  again after each batch. For a book that has both, search the Vision volume, not the IA one. Read a page against its
  scan before you quote it (`read-the-text-layer-before-you-index-it.md`).
- **Download, harvest, mine and ingest from anywhere.** You may download anything the museum needs, from any website,
  archive, library, museum collection, API, dataset or book, and harvest, mine and ingest it as you judge best. Read
  anything, copyrighted or not, and rewrite what you learn in the museum's own words with a citation. What you copy into
  the museum, as text, images, sound or data, must carry a licence that allows reuse (section 4); `read-only` and
  `link-only` material is cited or linked, never copied. Keep the harvest etiquette of this groundwork: read
  `robots.txt` first, on download hosts too, and respect it and its crawl delays; identify the client as
  `islam.museum research (https://islam.museum)`; prefer an API or a bulk dump to scraping; do not get around a login,
  paywall or bot check; stop when a site says no. Record every file you keep in `manifests/harvest_manifest.jsonl`
  through `scripts/common.py`, as the existing scripts do. Do not link to the Archives du Maroc home page: on the day of
  the groundwork it carried injected gambling spam.
- **The downloaders already written** (`scripts/`). Each takes the country, or a list name such as `morocco-r2`, as its
  argument, and reads `scripts/countries/<name>*.json`. The root is `MUSEUM_RAW`, then `EGYPT_RAW`, then the folder
  above `scripts/`. Set `MUSEUM_RAW` in the same command that starts a writing tool (Egypt's lesson
  `a-default-path-can-be-another-drive.md`). Reuse and extend them rather than writing new ones.
- **No originals in git.** The founder's rule: books, PDFs, OCR text, page images, scans, dumps and other original
  files stay on the LaCie or the Mac. They are never committed. Media reach the site through R2.

#### 3c. The material already gathered

Read `groundwork-summary.json` for the real counts (written 26 December 2026, 01:32 UTC: 24,845 manifest lines,
every one with a licence class in `manifests/harvest_manifest.classified.jsonl`). Two jobs were still running when
this prompt was finished, and both are resumable: the Wikimedia Commons sets (`scripts/commons.py morocco`, 35 of 125
sets done) and the Apple Vision OCR (section 3b). The folders may hold more than the figures here.

- **The entity backbone.** `index/wikidata/compact.jsonl.gz`: 176,504 Wikidata items about Morocco and its historical
  states, one line each, with labels in 15 languages (Arabic 112,935, English 111,757, French 67,652, Darija 10,300,
  Tashelhit 2,893, Standard Moroccan Amazigh 2,836), statements with their start and end dates, dates with precision
  and calendar, coordinates, external ids and sitelinks.
- **Must-not-miss lists.** `index/must-not-miss/`: 123 states and dynasties, rulers for 48 of them (1,331 rows), the
  top 1,500 people, 1,000 places, 800 buildings and sites, 523 events and 361 works; Wikipedia's ruler lists in
  English, French and Arabic at recorded revisions (a check list only); and Gemini's coverage checklist of 335 items,
  resolved against Wikidata. Gemini wrote it from memory: an item flagged `needs_check` or `not-found` must be confirmed
  in a real source before it enters the museum.
- **Places.** The gazetteer (above); Pleiades, AWMC, al-Thurayya, Natural Earth, GeoNames, the OpenStreetMap Morocco
  extract and admin boundaries in `places/`; Copernicus 30 m elevation (221 tiles) and ESA WorldCover land cover in
  `datasets/`; daily weather records of the 21 NOAA GHCN stations in Morocco and Western Sahara in
  `datasets/noaa-ghcn/`; 271 maps of the Perry-Castañeda Library in `maps/pcl/`; the PeriodO periods in `periods/`.
- **Books.** 434 Internet Archive items in `books-public-domain/archive-org/` (the chronicles: al-Istiqsa, Salwat
  al-anfas, Rawd al-qirtas, al-Bayan al-mughrib, al-Bakri, Leo Africanus, Ibn Khaldun's Bulaq 'Ibar; travellers;
  protectorate, Jewish and Amazigh studies; Hespéris and Hespéris-Tamuda), and all 567 volumes of NYU's Arabic
  Collections Online in `books-public-domain/aco/` (383 about Morocco itself, the rest the Maghrib and al-Andalus;
  `_selection.jsonl` lists them) — 114 GB in all. `index/books.sqlite` holds 444 books, 478 volumes and 190,834 pages,
  searchable page by page (FTS5); 64 of the volumes are Apple Vision OCR, and the Arabic is good (Sijilmasa, Marrakesh
  and the like are found by page in the Bulaq Ibn Khaldun). Fifteen Archive.org books are lending-library only (401);
  they were not downloaded, and are cited by link. The remaining ACO volumes are OCR'd as the queue reaches them; load
  each batch with `scripts/index_ocr.py`. 154 books of the Egypt library index are relevant to Morocco
  (`index/egypt-books-morocco-relevant.json`): read them in place, in the Egypt index.
- **Objects, coins and pictures.** The Met (625 public-domain objects with images), Cleveland (52), the Rijksmuseum
  (503 records, 321 images), the American Numismatic Society (1,743 records; 154 coins with open photographs of both
  sides), Minneapolis (239 records; images not yet saved, terms to settle), Princeton (68 records, 8 images), the
  Berlin coin cabinet (8 Mauretanian coins), the Wellcome Collection (283 images), the Smithsonian, the Walters, the Art
  Institute of Chicago and Penn Museum, in `met-open-access/`, `cleveland-open-access/`, `museums/` and `images/`;
  about 12,500 Wikimedia Commons files in `images/commons/` (with 39 named files the chatbots asked for, in
  `named-files/`), each image with a JSON of its licence, author and description; US government photographs (DVIDS,
  68), ESA (12) and NASA (88 images, 60 captions) in `images/`. Open-museum and unowned-source reports, with every
  refusal and its reason: `sources-raw/open-museums-harvest-report.md`, `sources-raw/unowned-sources-report.md`.
- **Inscriptions, languages, research data and articles.** 293 Latin inscriptions of Mauretania Tingitana (EDH) and 109
  Roman road segments (Itiner-e) in `datasets/`; language data for 17 languages of Morocco (CLDF: WALS, Grambank,
  PHOIBLE, Glottolog, ASJP); 5 Zenodo, 14 Mendeley and 4 Hugging Face datasets; 20 open-access articles in
  `articles/pmc/` (two more are link-only, NC-ND); Or HaChaim of Hayyim ibn Attar of Salé in five open versions in
  `texts/sefaria/`. Report: `sources-raw/chatgpt-1-download-report.md`.
- **Maps and the land.** 271 Perry-Castañeda maps in `maps/pcl/` and 32 ICGC maps of Morocco in `maps/icgc/`; the USGS
  records of the Agadir (1960) and al-Haouz (2023) earthquakes.
- **Modern Morocco.** The constitutions from 1908 to 2011; the treaties and founding texts from Lalla Marnia (1845) to
  the Madrid declaration (1975); 23 volumes of the Foreign Relations of the United States, 1904–1980; census results;
  data.gov.ma; the World Bank indicators. All in `modern/`.
- **islam.museum's own records.** `existing-museum/morocco-records.jsonl`: 4,059 records that touch Morocco. Link to
  them; do not duplicate them.
- **Web sources.** `catalogue/web-sources.jsonl`: 289 sources found by ChatGPT and Gemini, each with its use
  (`harvest` or `read-and-cite`), licence and terms. Gemini's rows are unverified.

Licences: each manifest line has a `license_class`: `pd`, `cc0`, `cc-by`, `cc-by-sa`, `pdm`, `us-gov`, `official`
(Moroccan official texts, which Law 2-00 article 8 leaves outside copyright), `odbl`, `ofl`, `unicode`, `read-only`
(read and cite, never republish), `morocco-pd` (public domain in Morocco by the author's death date: check before you
republish) and `nc-nd` (link only). `manifests/harvest_manifest.classified.jsonl` is the same manifest with every line
classified; use it.

If the material is missing something the museum needs, harvest it yourself (3b).

#### 3d. The research already done

All of it is yours to read and build on:
- **About the Egypt museum** (`docs/kickoff/egypt-lessons/`): the two audits, Egypt's 70 engineering lessons
  (`engineering-lessons/`, copied from its repository on 25 December 2026) and its hosting and deploy document.
- **About islam.museum** (`docs/kickoff/islam-museum-survey.md`) and its records on Morocco (above).
- **About digital Moroccan museums** (`docs/kickoff/digital-morocco-museums-survey.md`).
- **Source research with Gemini and ChatGPT** (`sources-raw/`) and the decision record of the groundwork
  (`sources-raw/decisions.md`): what was taken, what was left, and why.
- **Concepts** (`docs/kickoff/concepts-chatgpt/`).

### 4. The rules that carry over from islam.museum

These bind this museum. Each has a reason; keep to the reason as well as the words.

- **Sources.** Every fact cites a source, and one source is enough. Never invent a date, quote, page number or
  citation: a museum that invents is worse than none. Take every identifier (a Wikidata id, a page number, an
  accession number) from a tool, and check the label that comes back. Record provenance on everything a model writes.
- **Licences.** Copy only material whose licence allows reuse: public domain, CC0, CC BY, CC BY-SA, government works
  and Moroccan official texts. Third-party material keeps its licence and its credit. The reason: the museum is open,
  and everything in it must be lawful to share.
- **Qur'an text** is shown only from a frozen source, never typed, completed or corrected. Honorifics are not typed; the
  interface renders them.
- **No figurative depictions of prophets or Companions,** historical art included.
- **AI illustrations are allowed, labelled.** Use them for reconstructions and scenes where no open image exists. Each
  is labelled as the model's imagining. No AI portrait of a real person or of a prophet.
- **Human remains with care.** Show burials and remains (Taforalt, Jebel Irhoud) only where the exhibit needs them,
  behind a notice and a blurred preview that the visitor chooses to open, with respectful captions.
- **Editorial frame.** For prehistoric, Phoenician, Roman, Jewish and other non-Islamic Morocco, academic consensus is
  the default. For the Islamic era, islam.museum's frame applies: Sunni sources first, then the academic view, then any
  other view, each labelled. Contested questions (the origins of the Idrisids, the Barghawata's scripture, the
  protectorate, the Rif War, the years after independence, Western Sahara) show labelled perspectives with their
  sources and no verdict. Opponents, rebels and critics are told fairly, with their own sources where they exist.
- **The hard block on terrorist organisations,** exactly as in islam.museum's `AGENTS.md` and
  `docs/agents/content-safety.md`: no mention, citation or material of any listed organisation or its media. Several
  listed groups were active in the Maghrib and the Sahel. Where a modern event involves one (for example the Casablanca
  bombings of 2003 or the Marrakesh bombing of 2011), tell it neutrally ("an armed group") or leave it out. Build the
  check that enforces this into your validation, as islam.museum has.
- **Voice.** A warm, precise, neutral docent: describe, never prescribe.
- **Accessibility.** WCAG 2.2 AA. Every page readable without JavaScript. Alt text on every image.
- **No AI at runtime.** Nothing a visitor does calls a model or per-visitor server code. The site is built ahead of
  time. The graph service is the one exception, as for Egypt: fixed, parameterised queries, no model.
- **Truth in public claims.** Every figure the site states about itself is read from the data on the day it is written,
  and the method page says plainly that AI agents built the museum.

The rest of islam.museum's `AGENTS.md` was written for that repository: its seven languages, its packet pipeline, its
release notes, its decision ledger. Read it as lessons (section 5a), not as rules for this repository, unless this
prompt carries a rule over.

### 5. What to deliver

**The complete museum, live.** End to end, not a draft, not a pilot, not a demo: all the interface and experience,
every page type with its content, search, maps, timelines and explorers, the legal pages, and the deploy. Nothing is
left as a placeholder for later. Plan the order of work as you judge best; the target is the whole museum.

**Write the design and the architecture down before you build them,** in this museum's engineering docs: the concept,
the visitor journeys, the information architecture, the visual language and key screens; then the data model,
repository layout, build, hosting, search, maps, media pipeline, checks, and how this museum shares the graph with
islam.museum and egypt.islam.museum. The build follows these documents, and they change when the build teaches you
something.

**Prove the whole path early.** Egypt's slowest days came from parts that met for the first time near the end: a
Worker entry that the runtime refused, a deploy that was green while one part was dead, an edge that changed pages.
Early on, take one thin slice (one region, one dynasty, a few objects) through every layer: ingest, page, search, map,
graph, the publisher in plan-only mode, and the Worker in the local Workers runtime. Then widen.

**Ship in completed sets that you define.** After each set: commit it, push it, open a pull request, let CI run, fix
what CI finds, and merge it. No effort is ever lost, and CI reports every defect as it appears. Do not weaken a test or
a check to make it pass; fix the cause, which is usually in the ingest (Egypt's lesson `checks-find-source-defects.md`).

**Check your own work as you build.** Set up your own checks early (build, links, accessibility, contrast, page weight,
licences on every image, sources on every fact, Arabic and Tifinagh rendering, the acceptance targets of section 2a,
every screen size) and run them on every set. After every change to an ingest rule, read a sample of the records it
produced (the well-known ones and the longest ones as well as a random draw), and compare the ids with the published
version. Before a large set is merged, have a fresh subagent with no part in the work review it against this prompt
and the design docs; check each finding against the data, and fix what holds. Before launch, read the museum against
itself, subject by subject, for contradictions between pages.

### 5a. Learn from egypt.islam.museum and islam.museum first

Before you design or write code, read:
- **egypt.islam.museum**: its repository `amado2k5/egypt-museum` (read it from GitHub or with a fresh clone inside
  your own build image, not from Egypt's working tree), above all `docs/engineering/` (lessons from islam.museum,
  concept, design system, architecture, hosting and deploy, maps, places, graph service, library and citations,
  search, media, open points, decisions), its 70 lessons (also copied to `docs/kickoff/egypt-lessons/engineering-lessons/`),
  its workflows (`validate`, `deploy`, `deploy-uat`, `media`, `neo4j-sync`, `neo4j-awake`, `neo4j-check`,
  `cloudflare-check`) and its open points (`docs/engineering/18-open-points.md`).
- Its engine was proved in production on 25 December 2026: one Worker serving one folder of the bucket, a publisher
  that uploads only what changed and writes its manifest last, a write budget (`max_writes`) and a plan-only mode, a
  smoke test that asks for what the site promises, IndexNow, a media pipeline that lands packs from a GitHub release,
  and a read-only graph Worker. **Copy it and adapt it, with the country as a parameter.** Do not edit the Egypt
  repository, its bucket folder, its Workers or its graph instance.
- **islam.museum** (`/Users/ahmedabdelaal/islam-museum`; read `origin/main`, because the local checkout is stale):
  `AGENTS.md`, `docs/engineering/`, `docs/site/README.md`, the deploy workflows, the Workers, and the checks under
  `scripts/`.

Of Egypt's lessons, these cost the most time; read them first: `ingest-run-order.md`, `identifiers-from-tools.md`,
`read-samples-of-ingest-output.md`, `read-every-pair-not-only-a-sample.md`, `compare-ids-with-the-published-version.md`,
`a-name-is-not-a-person.md`, `an-alias-of-wikidata-can-be-an-insult.md`, `a-date-reader-knows-one-period.md`,
`draw-the-positions-once.md`, `index-page-is-the-scan-leaf.md`, `look-inside-a-scan-before-you-name-its-author.md`,
`true-to-the-page-is-not-the-whole-page.md`, `a-pipe-hides-a-failed-build.md`, `worker-entry-exports-handlers-only.md`,
`run-the-workflow-from-a-branch.md`, `moved-main-fails-the-address-check.md`, `a-green-deploy-with-a-dead-part.md`,
`the-zone-changes-pages-at-the-edge.md`, `a-weekly-job-does-not-keep-awake.md`, `r2-legacy-cleanup-risk.md`,
`measure-the-screen-that-people-hold-sideways.md` and `svg-use-and-the-theme.md`.

Write down, in this museum's engineering docs, the pitfalls you found and how this museum avoids each one: deploy churn
(a line baked into every page rewrites every page), R2 Class A write costs, page weight, Arabic bidirectional text and
parentheses, Tifinagh fonts, link rot, licence and source mistakes, and CI failures that kept coming back.

### 5b. Every screen, from phone to projector

Design for phones (portrait and landscape), tablets, laptops and desktops, large TV screens, and projectors in a room or
a classroom. Design each layout; do not just stretch one. Many visitors will be on a phone on a slow mobile
connection: measure the pages on a throttled connection.

### 5c. Three scripts as text, and the visual language

- **Arabic and Tifinagh are text, not pictures.** Show Arabic names in an open Arabic typeface, and Tifinagh (Unicode
  U+2D30 to U+2D7F) in Noto Sans Tifinagh (OFL; in `scripts-and-languages/`) or another open face you test. Give a
  Latin transliteration beside both. Follow islam.museum's rule on Arabic parentheses (isolate them with U+2066 and
  U+2069). Test both scripts in every browser and on every phone you can reach.
- **Colour, themes and type.** Choose a palette, typefaces and textures that suit Morocco and work in every scenario,
  drawn from its material culture without cliché. Build a dark theme and a light theme, both complete and equally
  designed, following the visitor's system setting and switchable. Every pairing meets WCAG 2.2 AA contrast.

### 5d. Document every decision

Keep an engineering folder in this repository. Record each design, implementation and coding decision as you make it,
with its reasons and the options you set aside. Write it so the next agent, or the next country's museum, can continue
without asking.

Keep your own working memory in the repository too, in `docs/engineering/lessons/`: one lesson per file, with a
one-line summary at the top. Update a lesson rather than adding a duplicate, and delete one that turns out to be wrong.
Read the folder again after each compaction.

### 5e. Legal pages and the footer

The footer carries the same family of links as islam.museum's and egypt.islam.museum's, each written for this museum:
privacy policy; disclaimer; licences and credits (every source collection and its licence); how to cite; the method
(how the museum was made, AI agents included); the sources policy; an accessibility statement; a changelog; and how to
report an error or ask for a takedown. Every statement must be true for this museum on the day it goes live.

### 5f. What Egypt learnt after its launch

Egypt's second deploy (run 51732654403) went red at the smoke test, and its last pull request (42) fixed what it found.
A helper read both repositories on 25 December 2026 (egypt-museum `a4127757`, islam-museum `8c755a8d`) and wrote the
details in `docs/kickoff/egypt-lessons/updates-since-groundwork.md`. Start from these, not from the first deploy:
- **The zone's edge keeps old copies.** It served old stylesheets and scripts for more than 50 minutes despite
  `max-age=300`. Egypt's site Worker now stamps each edge copy and judges its age itself (H26, D358), and its smoke test
  compares every stylesheet and script with the build and tells a stale bucket from a stale edge. Copy both. The deploy
  form has an `announce_all` input for IndexNow (H27). The deploy path counts as proved only after a small second
  deploy has passed too.
- **Decisions to adopt from the first day:** a layout-shift check on a slow network that fails above 0.1 (D353); offices
  dated outside a person's life are dropped (D354); adoption and doubt qualifiers in kinship (D355); a 1200 × 630 JPEG
  preview card for every picture that may be shown, and none for human remains or hidden pictures (D356).
- **The publisher never deletes.** A picture hidden after upload stays in the bucket until someone deletes it by hand
  (D357). Review every picture of people and of religious figures with fresh eyes before the first media upload.
- **Runbook facts:** start every workflow from `main`, because the owner guard refuses branches; a new certificate came
  in under 13 seconds; IndexNow may answer 403 once and then 200.
- **The graph:** Egypt's free instance holds 341,516 relationships for 123,270 nodes (85.4% of the limit).
  Relationships run out before nodes: size Morocco's graph against the 400,000 relationships first.
- **The safety list has a known gap** (Egypt open point 7): one blocked group is missing from the list that Egypt
  copied, and no file names it. Ask the founder for the name once, and add it to this museum's check.
- **The zone's WebMCP script:** name `/.webmcp/bridge.js` on the privacy page, as Egypt does, and have the smoke test
  note the injected tag and the missing ETag, not fail on them, until the founder decides (Egypt open point 2).

### 6. Hosting, deploy and storage

- **The subdomain is made by the deploy workflow, as egypt.islam.museum's was.** Read Egypt's
  `docs/engineering/06-hosting-and-deploy.md` (a copy is in `docs/kickoff/egypt-lessons/egypt-06-hosting-and-deploy.md`).
  In short: the site Worker's production configuration (`wrangler.production.toml`) names the Custom Domain
  `morocco.islam.museum` on the `islam.museum` zone, and the UAT configuration names `uat-morocco.islam.museum`. Nobody
  adds a DNS record by hand. The first `wrangler deploy` from the deploy workflow creates the record and the
  certificate. The zone's wildcard record does not block it, but a CNAME record of its own would. Give the first smoke
  test up to 600 seconds, because a new certificate takes time. Set `workers_dev = false` and `preview_urls = false`,
  so the museum is reached at its own name only.
- **The repository** is `amado2k5/morocco-museum` (public). Its working tree is the LaCie folder, and the founder's two
  check workflows are already in it. Its `.gitignore` admits only listed paths, so the harvested books, images and
  dumps never reach git. Extend that list for the site's code and content; never commit harvested source files.
- **Storage.** A new top folder, `morocco/`, in islam.museum's existing buckets (`islam-museum-search` for production,
  `islam-museum-uat` for UAT), served by this museum's own Worker, as `egypt/` is. No tool or Worker of this museum
  reads or writes a key outside `morocco/`. Upload only what changed. islam.museum's R2 clean-up script does not protect
  `egypt/` (Egypt open point 3), and it will not protect `morocco/` either. Say so in the deploy runbook, and include the
  one-line fix (add `egypt|morocco` to the protected-folder pattern at `scripts/r2-cleanup.mjs` line 101, as read on 25
  December 2026) in the islam.museum pull request of section 10, so the founder can review it.
- **Media.** Egypt landed its pictures, sounds, films and map tiles as packs attached to a GitHub release, which the
  `media` workflow uploads to R2. A workflow cannot read a draft release, so the founder had to make it public first.
  Write that step into the runbook.
- **The graph (founder, 25 December 2026).** This museum has its own schema, reusing islam.museum's and Egypt's
  classes and predicates where they fit. Islamic-era records stay owned by islam.museum: copy them in read-only, with
  links back, and never fork them. The graph service runs on **its own Neo4j AuraDB Free instance**, in an Aura account
  of its own (see `docs/kickoff/founder-decisions.md` for its state). The free tier allows 200,000 nodes and 400,000
  relationships, pauses after 72 hours without queries, and is deleted after 30 days paused. Plan what goes into it,
  keep it awake as Egypt does (`neo4j-awake.yml` and a daily query), and design every page to work without the service.
- **UAT.** Build the UAT configuration and workflow, as Egypt did. The founder left UAT out of Egypt's first deploy, so
  plan for a production deploy that does not depend on UAT.
- **Workflows.** Create every workflow the museum needs in `.github/workflows/`, starting from Egypt's. At the least: a
  validate workflow on every pull request; a production deploy workflow that starts by hand, refuses anyone but the
  repository owner or an admin, has a plan-only mode and a write budget, uploads only what changed, deploys this
  museum's Workers (the graph Worker first, because the site Worker binds it), runs a smoke test of the live pages,
  records what was deployed, and submits the changed URLs to IndexNow with `MOROCCO_INDEXNOW_KEY`; the UAT deploy; the
  media workflow; Neo4j sync and keep-awake. Keep `neo4j-check.yml` and `cloudflare-check.yml`. Pin actions to
  versions, give each workflow only the permissions it needs, and never print a secret.
- **Crawlers: allow everything.** A `robots.txt` that allows every crawler, search engines and AI crawlers included;
  XML sitemaps; an `llms.txt`; an `X-Robots-Tag: all` header; no noindex in production; no bot challenge.
- **Secrets.** The secrets the workflows need are `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (edit Workers in the
  account and add a Custom Domain on the `islam.museum` zone), `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` (objects
  in both buckets), `MOROCCO_INDEXNOW_KEY`, and `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE`
  (the database name is in the instance's credentials file; it is not `neo4j`). The founder adds them. Their state on
  the day you start is in `docs/kickoff/founder-decisions.md`; check it yourself with `gh secret list`. Start
  `cloudflare-check.yml` and `neo4j-check.yml` yourself to prove they work: both read the secrets by name only.
- **The first deploy.** Write a step-by-step runbook for the founder, modelled on Egypt's table in its hosting
  document: each workflow, its branch, its inputs, what a good result looks like, and how many R2 operations it costs.

### 7. Show your work: the conversation, the live board and the journal

The run is not screen-recorded this time (founder, 25 December 2026). The written record matters all the more.

- **In this conversation.** Before you start, say in a line what you are about to do. Every few tool calls, give a
  one-line update. After each set, write a short recap that stands on its own: what you built, what CI said, what is
  next.
- **On the live board.** After each meaningful step, rewrite `making-of/live/status.js` in the format of
  `docs/making-of/live-board/status.example.js`; `docs/making-of/live-board/index.html` shows it. Write the phase, what
  you are doing now and why in one sentence, what is next, what just finished, the counts and the last CI result. Read
  every time, count and CI result from a tool, not from memory (Egypt's lesson `board-facts-from-tools.md`). Plain data
  only, never a secret.
- **In the build journal.** Append one dated entry per set to `docs/making-of/build-journal.md`: what the set was, the
  decisions it took, what went wrong and how it was fixed.

Before you report progress anywhere, check each claim against a tool result from this session. Report only work you
can point to evidence for; if something is not yet verified, say so. If tests fail, say so with the output.

### 8. Finishing work

Please avoid stopping while you still owe work the founder asked for. Be persistent. Nobody is watching in real time,
so a question such as "Shall I continue?" blocks the work for hours: for reversible steps that follow from this prompt,
proceed. If you notice yourself offering to wait or inviting the founder to redirect you, go on to the next part of the
work instead.

You will meet ordinary obstacles: errors, timeouts, rate limits, failing tools, a slow CI run, a flaky test, a missing
font. Diagnose them, and work through them with the access you have: wait and retry, fix the request, use another tool
or source. If something is a deliberate blocker (the actions in section 9, the hard block, a licence that forbids
reuse, a site that says no), leave it alone, say plainly what you found, and look for another safe way to finish. When
an open question has no answer in this prompt or in `docs/kickoff/founder-decisions.md`, decide it yourself, record the
decision and its reasons in the engineering docs, keep it reversible, and go on. While you wait for an answer from the
founder, carry on with everything that does not depend on it.

Keep your plan, your progress and your decisions in files in the repository (`docs/engineering/plan.md`, the decisions
file and the lessons folder), and keep them current after every set. The conversation is compacted automatically, and
the session may reach its usage limit and be continued by another model: either way, whoever continues reads those
files first. Never stop, trim your work or suggest a new session because of context.

### 9. What needs the founder, and what does not

**Needs nobody's approval** (do it): editing any file in this museum's repository; installing development
dependencies; running builds, tests and checks; local servers on localhost and the local Workers runtime; making APFS
disk images and folders on the LaCie for this museum; downloading, reading, OCR'ing, harvesting, mining and ingesting
material within the licence and etiquette rules (3b); using the Mac's browsers in your own tabs; creating and changing
this repository's workflows and repository variables; starting this repository's `validate`, `cloudflare-check` and
`neo4j-check` workflows; committing, pushing, opening and merging pull requests in this museum's repository once CI
passes; creating and uploading to this repository's GitHub releases; reverting your own changes; starting subagents.

**Needs the founder** (prepare everything, then ask once, in plain words, and carry on with other work while you wait):
- **Starting any deploy, media or Neo4j sync workflow, plan-only runs included.** When a deploy is due, make sure the
  workflow is tested, write down which workflow to run and with what inputs (the runbook of section 6), and ask. The
  founder starts each run by hand from the Actions tab.
- **Making a release public.**
- **Creating a Neo4j instance, a Cloudflare API token or any secret, or entering a secret value anywhere.** Write down
  exactly what is needed: its name, its permissions and the secret name it goes to. The founder creates it.
- **Changing DNS, a Cloudflare setting or route on islam.museum's zone, or billing.**
- **Merging into `amado2k5/islam-museum`** (section 10).
- **Anything in the Egypt museum's repository, bucket folder, Workers or graph instance.**
- **Deleting anything you did not create,** and anything on the LaCie drive outside this museum's own folders.

### 10. The last step: the Morocco door on islam.museum

When morocco.islam.museum is live, add a door to it on islam.museum, in one pull request to `amado2k5/islam-museum`.
In that repository, every rule of its `AGENTS.md` applies.

- **Model it on the Egypt door,** pull request 11990 (commit `a45d0b6e01b`, "a door to egypt.islam.museum, in seven
  languages"). It added `site/src/lib/egypt.ts` (the address and one on/off switch), `EgyptFront.astro` and
  `egypt-front.css`, the banner in `Landing.astro`, the Egypt link in `BaseLayout.astro` and `SiteFooter.astro`, six
  labels in each of the seven `i18n/*.yaml` files, `scripts/egypt-front.test.ts`, an entry in
  `tools/deploy/shell-paths.list`, the browser check in `tools/site-audit/browser-regressions.mjs`, and a note under
  `canary.d/`. Read that diff from `origin/main` before you write yours.
- **The Morocco banner goes on the landing page right after the Egypt banner.** Add a Morocco link right after the
  Egypt link in the header and in the footer. Labels in all seven languages; the banner says that the museum of Morocco
  is in English. One switch in one file turns all three on or off.
- Put the Morocco element directly after the Egypt element. Give it a CSS prefix of its own, outside the shared
  sheets. Do not use the word "Egypt" in any Morocco code or comment in `Landing.astro`, `BaseLayout.astro` or
  `SiteFooter.astro`: `egypt-front.test.ts` checks that the word is gone from those files when the Egypt switch is off.
- Add the tests of the feature, and extend the browser check (its ordered list of addresses) with
  `https://morocco.islam.museum/` after the Egypt address, expected while the Morocco switch is on.
- Egypt's door was merged without `npm run validate`, `npm test` and `npm run build`, on the founder's instruction of
  25 December 2026, because they take hours; on that day islam.museum's own build on `main` was also failing for a
  reason not yet found. Run the feature's tests and the browser check; ask the founder once whether the full checks
  are wanted for this pull request. Add the
  note under `canary.d/` and the `rewrites-all-pages` label, because the header and footer are on every page.
- Put the R2 clean-up fix of section 6 (protect `morocco/`, and `egypt/` if it is still missing) in the same pull
  request or in a second one, as islam.museum's rules prefer.
- Keep the change as small as the task allows. The founder merges it and starts the islam.museum deploy.

### 11. Delegation

Subagents help where work is independent and runs well in parallel: reading many sources, building separate page
families, harvesting, OCR, writing prose for separate periods, and reviewing finished sets with fresh eyes. Each one
adds to the cost of the session and to the Mac's load, so delegate where it saves real time or gives an independent
check. Brief each subagent fully: the goal, the files, the rules in section 4 that apply, the memory budget, and what
done looks like. Read the code before you tell a subagent what does not exist (Egypt's lesson
`read-the-code-before-you-brief-a-helper.md`). Check what each one reports against the files before you rely on it.

### 12. Communicating clearly

Write for an intelligent but low-context reader. The person reading has not seen your tool calls, your reasoning or the
files you opened, and may be switching in from other work. Messages should be self-contained, with the key points
first. Use plain words and clear, full sentences, mostly in the style of ASD-STE100 Simplified Technical English: short
sentences, one idea per sentence, active voice, the same word for the same thing. Use a paragraph of prose where ideas
connect, and bullets for lists of separate items. Do not use terms or abbreviations you made up during the work.

When the museum is live and linked, close with a report to the founder: what was built, where it is, what the checks
showed, what was decided on his behalf and why, and what is left for him to do.
