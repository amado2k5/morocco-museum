# morocco.islam.museum: the ground work, folder by folder

Gathered 24–25 December 2026 by Claude Code (Opus 5.5) for the builder of morocco.islam.museum. This file says what
each folder holds, which script made it, its licence, and how to use it. The live counts are in
`groundwork-summary.json` (run `python3 scripts/groundwork_summary.py` again for fresh numbers). Every downloaded file
has one line in `manifests/harvest_manifest.jsonl` with its source, URL, licence, sha256, size and time.

Several downloads were still running when this was written: their logs are in `logs/`. Every script is resumable:
it skips what the manifest already records, so you can run it again at any time.

## The scope (founder, 24 December 2026)

The whole story of Morocco, from prehistory to today, and every region, province, city, town and village. That includes:

- Prehistory: Jebel Irhoud (the oldest known Homo sapiens), the Aterian, Taforalt, the Capsian and Neolithic, the
  rock art of the Atlas and the Sahara.
- Phoenician and Carthaginian trading posts (Lixus, Mogador); the Mauretanian kingdom (Bocchus, Juba II and Cleopatra
  Selene, Ptolemy); Roman Mauretania Tingitana (Volubilis, Sala, Tingis); Vandals and Byzantines; Amazigh kingdoms.
- The Arab conquest, Kusayla and Dihya (the Kahina), the Kharijite revolts, the Barghawata, Nakur, Sijilmasa and the
  Midrarids, the Idrisids and Fes.
- The Almoravids, the Almohads, the Marinids and Wattasids, the Saadians (Ahmad al-Mansur, the battle of Wadi
  al-Makhazin, the Songhay expedition), the Alaouites (Moulay Ismail, Meknes), the Dila'iyya and Tazerwalt.
- Al-Andalus and its exiles (the Moriscos, Rabat-Salé's corsair republic), Portuguese and Spanish enclaves, the
  Jewish communities (the mellahs, the megorashim, the Jewish exodus after 1948), the Sufi orders and the zawiyas.
- The nineteenth century (Isly, Tetouan 1860, the reforms), the Algeciras conference, the French and Spanish
  protectorates (1912), the Rif War and Abd el-Krim, Tangier's international zone, the nationalist movement,
  independence (1956), Mohammed V, Hassan II, the Green March (1975), Western Sahara, the years of lead and the
  Equity and Reconciliation Commission, Mohammed VI, the 2011 constitution, and Morocco today.
- Threads across all of it: Amazigh languages and Tifinagh, Darija, Arabic, Hassaniya, Judeo-Arabic, French and
  Spanish; architecture (ksour, kasbahs, medinas, riads, mosques, madrasas); crafts (zellij, carpets, leather,
  pottery); music (Andalusi, Gnawa, Ahwash, chaabi, rai); food; the trans-Saharan trade, gold and salt; pilgrimage;
  science and books (al-Qarawiyyin, Ibn Rushd in Marrakesh, Ibn Battuta, Ibn Khaldun in Fes, al-Idrisi).

## Folders

| Folder | What it holds | Made by | Licence | How to use it |
|---|---|---|---|---|
| `existing-museum/morocco-records.jsonl` | 4,059 records of islam.museum (origin/main) that touch Morocco | a one-off query of islam.museum's `data/` and `content/` at origin/main, 24 Dec 2026 | the museum's own | Link to islam.museum, don't duplicate it. Persons and events here already have Arabic and cited prose |
| `wikidata/entities/`, `wikidata/entities-extra/` | Full Wikidata JSON for Morocco and its historical states, then a wider second pass (ancient and early-Islamic items, office holders, one hop out from rulers and top people) | `scripts/wikidata.py`, `scripts/wikidata_extra.py` | CC0 | Don't read these raw: use `index/wikidata/compact.jsonl.gz` |
| `index/wikidata/compact.jsonl.gz` | 176,504 items, one line each: labels in 15 languages (ar 112,935; en 111,757; fr 67,652; ary 10,300; shi 2,893; zgh 2,836), statements with start and end qualifiers, dates with precision and calendar, coordinates, external ids, sitelinks | `scripts/wikidata_compact.py` | CC0 | The entity backbone. Wikidata is a source for facts (dates, places, ids), never for prose |
| `index/must-not-miss/` | Ranked lists so nothing important is missed: 123 states and dynasties; rulers for 48 of them (1,331 rows); the top 1,500 people, 1,000 places, 800 buildings and sites, 523 events, 361 works. Also the three Wikipedia ruler lists (en, fr, ar) at recorded revisions, and Gemini's 335-item checklist resolved against Wikidata | `scripts/must_not_miss.py`, `scripts/wikidata_extra.py` | CC0 / CC BY-SA (lists for fact checks only) | Coverage tests: every item on these lists gets a record or a written reason why not. Rerunning `must_not_miss.py` brings back duplicates: dedupe by qid after each run |
| `index/gazetteer/` | 118,916 places of Morocco (Wikidata 59,181; GeoNames 48,712; OSM 19,442), 62,527 with an Arabic name, 65,016 with coordinates | `scripts/gazetteer.py` | CC0 / CC BY / ODbL | Every region, province, commune, town and village. The admin divisions are not joined yet (`divisions` is empty): join them from `places/admin-divisions/` |
| `places/` | Pleiades (ancient places), the Ancient World Mapping Center layers, al-Thurayya (early Islamic places and routes), Natural Earth, GeoNames MA and EH, the OpenStreetMap Morocco extract, admin boundaries | `scripts/files.py morocco` | CC BY / CC BY / CC BY / PD / CC BY / ODbL | GeoNames' download host disallows robots in `robots.txt`; its three files were fetched in the first pass before that was read. Fetch nothing more from it |
| `periods/periodo/` | The PeriodO dataset | `scripts/files.py` | CC0 | Period definitions with their sources |
| `books-public-domain/archive-org/` | 434 Internet Archive items from the first list and the second-round list (`scripts/countries/morocco-books.json`, `morocco-r2-books.json`): al-Istiqsa, Salwat al-anfas, Ibn Abi Zar's Rawd al-qirtas, Ibn Idhari, al-Bakri, Leo Africanus, Ibn Khaldun's Berbers and the Bulaq 'Ibar, Nuzhat al-hadi, the Almohad histories, travellers, protectorate studies, Jewish history, Hespéris-Tamuda. Fifteen lending-library books (HTTP 401) were not downloaded | `scripts/books.py` | PD; titles marked `read-only` are copyrighted and are read and cited, never reproduced | Search them through `index/books.sqlite` |
| `books-public-domain/aco/` | NYU's Arabic Collections Online: all 567 volumes selected for the Maghrib and al-Andalus (383 about Morocco itself), 96 GB, each with its MARC record; `_selection.jsonl` lists them with title, author, subjects and why each was chosen | `scripts/aco.py` | PD (ACO's statement) | Arabic primary and secondary sources. OCR'd by the queue (below) |
| `index/books.sqlite` | Full-text search, page by page: 444 books, 478 volumes, 190,834 pages on 26 December. The Internet Archive books come from IA's hOCR or djvu, with the printed page number where IA has it; the Apple Vision OCR volumes (folder `ocr/<id>`, engine `apple-vision`) are loaded by `scripts/index_ocr.py` | `scripts/index_ia_books.py`, `scripts/index_ocr.py` | built here | `SELECT v.folder, p.page, snippet(pages_fts,0,'[',']','…',10) FROM pages_fts JOIN pages p ON p.rowid=pages_fts.rowid JOIN volumes v USING(vol_id) WHERE pages_fts MATCH '...'`. The page is the scan leaf counted from 1. For an Arabic book that has both, use the Vision volume |
| `index/egypt-books-morocco-relevant.json` | 154 books in the Egypt library index (`/Volumes/LaCie/egypt-museum-raw/index/books.sqlite`, 1,294 books, 1.2 million pages) with 10 or more hits on Moroccan place names: Ibn Khaldun's 'Ibar, Nafh al-tib, al-Bayan al-mughrib, Ibn Battuta, al-Idrisi, the Encyclopaedia of Islam | a one-off query of the Egypt index for Moroccan place names, 25 Dec 2026 | as in the Egypt index | Read-only: open the Egypt index, don't copy it |
| `ocr/` | Apple Vision OCR of the Arabic PDFs (the chronicles first, then ACO), one folder per book: `pages.json` and `book.txt` with `===== [pN] =====` page marks | `scripts/ocr_queue2.sh` (two workers, pass after pass, queue from `scripts/ocr_queue_build.py`); loaded into `index/books.sqlite` by `scripts/index_ocr.py` | from PD books | Resumable. The Arabic-text editions that had kept Internet Archive's text layer were OCR'd again with Vision (`--force-ocr`; the old output kept as `pages-layer.json`). Check a page against its scan before you quote it |
| `images/commons/` | About 12,500 Wikimedia Commons images (35 of 125 sets done on 26 December; `scripts/commons.py morocco` resumes; the set `named-files` holds 39 files named by title in `scripts/countries/morocco-commons-files.txt`) in Morocco's categories (cities, monuments, historic photographs, maps, the 1900s), each with a JSON of its licence, author and description | `scripts/commons.py` | open licences only (PD, CC0, CC BY, CC BY-SA) | Media for pages. Credit as the JSON says |
| `met-open-access/` | 625 public-domain objects of the Met made in Morocco or its region, with images | `scripts/met.py` | CC0 | Objects |
| `cleveland-open-access/` | 52 Cleveland objects with images | `scripts/cleveland.py` | CC0 | Objects |
| `museums/` | The Rijksmuseum (503 records, 321 images), the American Numismatic Society (1,743 records; 154 coins with open photographs of both sides; modern CC BY-NC coins as metadata only), Minneapolis Mia (239 records; 129 images not yet saved), Princeton (68 records, 8 images), the Art Institute of Chicago (metadata), Penn Museum, the Smithsonian (Freer, Sackler, American art), the Walters, the Wellcome Collection. Withdrawn files (false matches, a first pass with colliding ids) keep their own manifest lines | `scripts/openmuseum.py`, `museums.py`, `smithsonian.py`, `ans.py`, `rijksmuseum.py`, `wellcome.py`, `mia.py`, `princeton.py` | per record: CC0, PD, PDM, ODbL metadata | Objects, coins and photographs, harvested by the object's place. Report and refusals: `sources-raw/open-museums-harvest-report.md` |
| `maps/pcl/` | 271 maps from the Perry-Castañeda Library (University of Texas): Africa, the Army Map Service sheets, historical maps | `scripts/files.py` | PD | Base maps and old maps |
| `maps/icgc/` | 32 maps of Morocco at full size from the Institut Cartogràfic i Geològic de Catalunya (10 in copyright skipped) | `scripts/icgc.py` | Public Domain Mark | Old maps of the protectorate and earlier |
| `images/dvids/`, `images/esa/`, `images/nasa/`, `images/nga/`, `images/berlin-muenzkabinett/` | US government photographs from DVIDS (68: African Lion exercises, USAID work), ESA satellite images (12), NASA Image Library (88) and Earth Observatory captions (60), the US National Gallery of Art (37), Berlin's Münzkabinett (8 Mauretanian coins) | `scripts/dvids.py`, `esa.py`, `nasa.py`, `nga.py`, `ikmk.py` | us-gov, CC BY-SA 3.0 IGO, PD, PDM | Pictures of the land and modern life. DVIDS JSONs carry a caution about identifiable people and children |
| `datasets/edh/`, `datasets/itiner-e/` | 293 Latin inscriptions of Mauretania Tingitana (Epigraphic Database Heidelberg) and 109 Roman road segments | `scripts/edh.py`, `itinere.py` | CC BY-SA | Roman Morocco |
| `datasets/cldf/` | Language data for 17 languages and 66 languoids of Morocco (WALS, Grambank, PHOIBLE, Glottolog, ASJP) | `scripts/cldf.py` | CC BY | Languages: Arabic varieties, Amazigh languages |
| `datasets/zenodo/`, `datasets/mendeley/`, `datasets/huggingface/`, `datasets/github/` | Research datasets: 5 Zenodo records, 14 Mendeley datasets, 4 Hugging Face repositories, open admin data | `scripts/zenodo.py`, `mendeley.py`, `huggingface.py`, `github_files.py` | CC BY, CC BY-SA, CC0 | Lists in `scripts/countries/morocco-*.txt`; report `sources-raw/chatgpt-1-download-report.md` |
| `articles/pmc/` | 20 open-access research articles (PDF and XML); two NC-ND articles are listed as link-only in `_link_only.json` | `scripts/articles.py` | CC BY | Recent research to read and cite |
| `texts/sefaria/` | Or HaChaim on Genesis by Hayyim ibn Attar of Salé, five open versions (Hebrew and English) | `scripts/sefaria.py` | CC0, CC BY, PD | Moroccan Jewish scholarship |
| `datasets/elevation/`, `datasets/landcover/` | Copernicus DEM GLO-30 tiles (221 tiles, 20°–35° N, 1°–18° W) and ESA WorldCover 2021 | `scripts/files.py morocco-r3` | Copernicus DEM licence (free, with attribution); CC BY 4.0 | Terrain for the map. Western Sahara is in the box |
| `datasets/noaa-ghcn/` | Daily weather records of the 21 NOAA GHCN stations in Morocco (MO) and Western Sahara (WI), and the station list | `scripts/files.py morocco-r4` | CC0 (NOAA) | Climate for places and for the land's story |
| `modern/law/` | Morocco's constitutions (the 1908 draft, 1962, 1970, 1972, 1992, 1996, 2011 in Arabic, French and English) and treaties and founding texts (Lalla Marnia 1845, Madrid 1880, the Franco-Spanish accords 1904, Algeciras 1906, Fes 1912, the Tangier statute 1923, the Independence Manifesto 1944, the 1956 declaration, the Madrid declaration of principles 1975) | `scripts/files.py morocco-r2` | official texts (Law 2-00, article 8) or PD | Modern history, quoted with the source |
| `modern/census/hcp/`, `modern/data/data-gov-ma/` | Census results of the Haut-Commissariat au Plan; open data of data.gov.ma (museums, heritage) | `scripts/files.py morocco-r2` | HCP indicators CC BY 4.0, HCP documents read and cite; data.gov.ma ODbL (adapted) | Figures with their source and year |
| `modern/frus/`, `modern/historyatstate/` | 23 volumes of the Foreign Relations of the United States on Morocco, 1904–1980, as TEI XML; the State Department's visits and travels data | `scripts/files.py` | PD (US government) | Diplomatic history |
| `modern/world-bank/`, `modern/sport/` | World Bank indicators for Morocco; openfootball | `scripts/files.py` | CC BY 4.0; CC0 | Today's Morocco |
| `scripts-and-languages/` | Unicode Tifinagh and Arabic charts, Noto Sans Tifinagh and Noto Naskh Arabic | `scripts/files.py` | Unicode licence; OFL | Type and script support |
| `catalogue/web-sources.jsonl` | 289 web sources found by ChatGPT and Gemini, each with its use (`harvest` or `read-and-cite`), licence, terms and how to filter it for Morocco | `scripts/catalogue_build.py` | facts about sources | What exists and what you may take. Gemini's rows came from memory and are unverified |
| `sources-raw/` | The chatbots' raw answers, the resolution of Gemini's lists, 831 HathiTrust candidates (HathiTrust is behind a bot challenge; not bypassed), the helpers' reports, and `decisions.md` | — | — | Background. Read `decisions.md` |
| `docs/kickoff/` | Founder decisions, the ChatGPT concepts (six concepts and twelve hard questions), the Egypt lessons (two audits), the survey of digital Moroccan museums, the kickoff prompt | — | — | Read `founder-decisions.md` first |
| `docs/making-of/` | The live board (`live-board/index.html` shows `making-of/live/status.js`) and the recording plan (no recording this time) | copied from Egypt | — | Keep the board and the journal current |

## What is not here, and why

- Gallica (BnF) and HathiTrust: behind Cloudflare bot challenges. Not bypassed. Their catalogue entries are in
  `sources-raw/`; cite them by link.
- The House of Representatives (chambredesrepresentants.ma) disallows ClaudeBot in `robots.txt`: nothing was taken.
- adala.justice.gov.ma and sgg.gov.ma did not answer.
- Europeana needs an API key (the founder's account).
- Behind bot checks (not bypassed): the Library of Congress, Yale, Museums Victoria, Finna, Open Siddur, the National
  Library of Israel. Account or key needed: Paris Musées, NYPL, Te Papa, Albert-Kahn, ETH e-pics, DVIDS (originals).
  robots.txt says no: e-rara, e-manuscripta, the Science Museum Group's API, NASA's asset host (captions kept, images
  from the NASA Image Library instead), af.mil (403). tafra.ma's certificate had expired; retry it.
- Copyrighted modern books, photographs and films: catalogued as `read-only` or link-only, not downloaded.
- Nothing by or about the organisations on islam.museum's blocked list was gathered.
