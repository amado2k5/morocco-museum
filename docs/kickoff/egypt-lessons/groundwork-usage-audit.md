# How the Egypt build used its groundwork: an audit for the Morocco groundwork

Written on 25 December 2026 by a read-only audit agent (Claude Opus 5.5). It reads the Egypt groundwork, the build's
repository and the build session's transcript. Nothing outside this file was changed.

Evidence used:

- the groundwork tree `/Volumes/LaCie/egypt-museum-raw` (`START-HERE.md`, `GROUNDWORK.md`, `manifests/`, `index/`);
- the build's result on `origin/main` of `amado2k5/egypt-museum` (fetched on 25 December 2026; last commit `a4127757`,
  the merge of pull request 42);
- the build journal (`docs/making-of/build-journal.md`), the 72 lesson files (`docs/engineering/lessons/`), the decision
  log (`docs/engineering/decisions.md`, 300 decisions), the open points (`docs/engineering/18-open-points.md`) and the
  build's own inventory of the drive (`docs/engineering/research/data-inventory-2026-12-24.md`);
- the 42 pull requests and 148 workflow runs of the repository (`gh pr list`, `gh run list`);
- the main transcript (`e6bb8b51-…jsonl`, 76,825 lines, streamed) and its 182 helper transcripts (2.28 GB, streamed one
  at a time).

All times are UTC. "The build" means the session that started at 01:29 on 24 December and ended at 06:45 on
25 December.

## Key findings

1. **The build used the core of the groundwork, and used it hard.** 158,963 records are in `data/`. Most come from five
   families that the groundwork had ready: museum objects (Penn 41,870 lines, the Met 39,556, Fitzwilliam 12,505),
   Wikidata (21,291), and the gazetteer with the administrative divisions (16,000 place records). The full-text book
   index (`index/books.sqlite`) carried the writing: 26,702 citations to 1,320 sources in 3,037 texts.
2. **About a third of the groundwork's folders were never used.** Hindawi, the treebanks, the Coptic dictionary, the
   Coptic and papyri corpora, AWMC, al-Thurayya, the Jacotin map, most of Zenodo, the 72 Texas maps, the World Bank,
   FAO, football and Cairo transit data, and the USGS, NASA and Rijksmuseum images were not read by any ingest tool.
3. **The books on the LaCie were mostly not OCR'd, so they were mostly not used.** The prompt asked the build to OCR
   them. It did not have time. 381 of 428 LaCie book folders with a PDF had no text in the index
   (`10-library-and-citations.md`). The index grew from 1,096 to 1,294 books during the build (152 modern documents and
   46 Egyptology books). The build OCR'd four key books itself for the village history (Ramzi, *al-Tuhfa*, the
   censuses, Ali Mubarak's *Khitat*).
4. **Several harvests were incomplete or broken, and the build had to redo them.** The Met and Cleveland harvests took
   only the Egyptian department (6,474 Met objects of Egypt stood elsewhere). The Art Institute harvest stopped at the
   1,000-result ceiling of its API. All 1,328 "images" of the Smithsonian were 245-byte refusal pages. The build
   fetched about 12,400 Met files, 968 Cleveland files, 345 AIC files and 1,430 Commons files itself.
5. **The groundwork notes were stale on the day of the kickoff.** Harvesters were still running. `START-HERE.md` gave
   wrong counts for Wikidata, AIC, Wellcome and the catalogue. The manifest had 179 free-text licence values, rights
   conflicts in 21 rows, and private uploader e-mail addresses in `_meta.json`.
6. **The kickoff prompt worked.** The build designed its own museum, shipped 36 pull requests of its own (7 to 42),
   never weakened a check, used 25 fresh reviewers, and went live at 02:37 on 25 December. The main delays were the
   Fable usage limit (10:12 to 10:43, four helpers lost), waiting for the founder's deploy (00:01 to 01:38), two
   first-deploy refusals by the museum's own guards, and a stale edge cache after the second deploy.
7. **The biggest time sink was writing and checking prose, not data.** About 15 of the 29 hours went to accounts,
   chapters and their reviews (13:52 on 24 December to 05:06 on 25 December). The places took about 6 hours because of
   two review rounds. Pre-built, well-titled, OCR'd books and a pre-joined gazetteer would save most of the rework.
8. **The build ran with up to five RAM disks of 6 to 12 GB** on a Mac that was already loaded by OCR and harvest jobs.
   It reported swapping in Set 26. The Morocco prompt should set a memory budget.

## 1. Was each groundwork folder used?

"Ingested" means a tool under `tools/` reads the folder and records come from it. "Cited" means texts cite it.
"Read" means the transcripts show agents opening it, but nothing in the records comes from it. Counts are lines in
`data/*/*.jsonl` and `derived/*/*.jsonl` on `origin/main`, and citation markers in `content/en/**/*.md`.

### Used: ingested into records and shown on the site

| Groundwork folder | Tool that reads it | What came out (records) |
|---|---|---|
| `existing-museum/egypt-records.jsonl` | `tools/ingest/im_export.py` uses it as the list; the full records are read from islam.museum's `origin/main` | 2,144 read-only copies (`data/*/im-00.jsonl`); 181 citations to `islam-museum` |
| `wikidata/entities`, `wikidata/queries` | `tools/ingest/wikidata-compact.ts`, `wikidata.ts`, `wikidata-measures.ts`, `mosques.ts`, `places.ts` | 21,291 records (people 13,471, works 2,310, monuments 2,063, objects 1,245, groups 780, events 468, topics 415, holders 259, deities 166, states 114); 10,252 mosques in `derived/local/mosques-00.jsonl`; 1,492 citations |
| `index/gazetteer/egypt-places.jsonl`, `egypt-divisions.json` | `tools/ingest/places.ts`, `tools/maps/geodata.py` | 9,891 gazetteer places and 6,108 administrative units (`data/place/`) |
| `places/geonames/EG.zip`, `places/pleiades/` | `tools/ingest/places_export.py` | through the gazetteer; 504 Pleiades places and 233 Pleiades monuments; 26 citations to Pleiades |
| `places/osm/` (PBF), `places/natural-earth/`, `datasets/elevation/`, `datasets/landcover/`, `datasets/boundaries/` (geoBoundaries ADM2) | `tools/maps/geodata.py`, `build_basemap.py`, `build_geo.py`, `places.ts` | the basemap (PMTiles), district polygons for the joins, 443 OSM-only places |
| `periods/periodo/` | `tools/ingest/base.ts`, `schema/periods.json` | the dates of the 30 chapters |
| `met-open-access/` | `tools/ingest/objects/met.ts` | 13,811 objects and 13,588 media records from the groundwork; 836 citations |
| `cleveland-open-access/` | `objects/cleveland.ts` | 885 objects, 882 media; 108 citations |
| `museums/penn/` (CSV) | `objects/penn.ts` | 41,870 objects (text only, no pictures) |
| `museums/fitzwilliam/` (tarball) | `objects/fitzwilliam.ts` | 12,505 objects (text only) |
| `museums/smithsonian/` | `objects/smithsonian.ts` | 4,392 objects; no pictures (see section 3) |
| `museums/walters/` | `objects/walters.ts` | 1,334 objects, 19 media |
| `museums/wellcome/` | `objects/wellcome.ts` | 542 objects, 593 media |
| `museums/aic/` | `objects/aic.ts` | 998 objects from the groundwork, then 279 more fetched by the build |
| `images/commons/` | `tools/ingest/commons-media.ts`, `description-plates.ts`, `pictures.ts` | 9,461 media records from ten sets plus two sets fetched by the build; 898 *Description de l'Égypte* plates |
| `hieroglyphs/unicode-tables/Unikemet.txt`, `hieroglyphs/jsesh/` | `tools/ingest/signs.ts`, `tools/hiero/tables.py` | 1,072 sign records and the hieroglyph engine |
| `index/books.sqlite` | `tools/cite/*`, `tools/ingest/library_export.py`, `library-matches.py` | the library: 853 source records (575 indexed); 26,702 citations in all |
| `index/harvest-register-snapshot.yaml`, `scripts/countries/egypt*.json` | `library_export.py` | titles, authors and licences of the books |
| `manifests/harvest_manifest.jsonl` | `tools/ingest/lib/manifest.ts`, `library_export.py`, `tools/check/hygiene.ts` | the licence of each file |
| `modern/` (FRUS, CRS, CIA, UN, UK command papers and cabinet papers, laws, constitutions, *Egypt: A Country Study*) | `tools/library/modern-text.py`, `modern-documents.json` | 152 documents in the index; *Egypt: A Country Study* alone has 1,391 citations, CRS 239, FRUS 191, UN 136, constitutions 110 |
| `3d/zenodo-24487860/` (Petrie vessels) | `tools/media/models.py`, `objects/petrie.ts` | 20 vessels as 3D models (19 of 39 scans wait for licence or object data) |
| `film/`, `sound/` | `tools/media/av.ts`, `tools/ingest/film-sound.ts` | part of 16 films and 6 sounds (most were fetched by the build; section 2) |
| `books-public-domain/archive-org/` | `library_export.py`, `tools/library/ocr-queue.py` | source records for the books; only some were OCR'd (finding 3) |

### Read, but not used

| Folder | Evidence |
|---|---|
| `docs/kickoff/concepts-chatgpt/` | read once at 01:29; `02-concept-and-journeys.md` says which three ideas were taken and that the visual language is the build's own |
| `catalogue/web-sources.jsonl` | 3 tool calls touch it; no tool reads it; the build checked `robots.txt` of cited hosts itself (section 3) |
| `sources-raw/`, `sources-*-decisions.md` | read a few times (19 tool calls), never ingested |
| The Facebook photo line (`NOTES-LOCAL.md`, its analysis index) | read at 01:29 and 08:35, before briefing a writer; no source record or citation names it on `origin/main` |
| `datasets/zenodo/` (other than the 3D scans) | 3 tool calls; the Cairo Geniza story was not written at 13:50 "for want of a source in the library", although the MiDRASH Geniza transcriptions were on the drive |
| `museums/` images of Getty and Museo Egizio | listed in `schema/sources.json`; no media records |

### Never touched by any ingest tool

`texts/hindawi-arabic-ebooks/` (1,745 books), `texts/treebanks/`, `texts/coptic-dictionary/`,
`texts/archives/` and `datasets/corpora/` (Coptic Scriptorium and papyri.info, used only in a vocabulary file),
`places/awmc/`, `places/al-thurayya/`, `maps/jacotin-1828/`, `maps/pcl/` (72 maps), `images/usgs/`, `images/nasa/`,
`images/rijksmuseum/`, `images/awm/` (other than one film), `modern/data/` (World Bank), `modern/fao/`,
`modern/sport/`, Transport for Cairo, `datasets/chatgpt-5/` (HDX admin 3 polygons), the `places/admin-divisions/`
tarball (the gazetteer's copy was used instead), `books-open/` and `articles/` (195 PMC PDFs with no titles on disk).

Three Commons sets were harvested and never shown: `egyptian-revolution-2011` (595 files), `october-war-1973`
(1,805) and `suez-crisis` (607). They wait in `WAITING` in `tools/ingest/commons-media.ts` because nobody looked at
every picture (`13-media.md`, section 10).

## 2. What the build had to fetch or make itself

### New downloads (manifest lines with a time inside the build window)

| What | Files | When | Why |
|---|---|---|---|
| The Met, departments other than Egyptian Art (`met-open-access/metadata-later`, `images-later`) and the Met's open-access CSV dump | 12,421 + 1 | 15:00 to 16:57 | Lesson `a-museum-is-more-than-its-egyptian-department`: 6,474 Met objects of Egypt stood outside "Egyptian Art"; lesson `a-museum-api-can-hold-less-than-its-dump`. Set 26 brought 7,105 objects of Christian, Islamic and modern Egypt |
| Cleveland, other departments (`metadata-later`) | 968 | 15:31 | the same reason |
| AIC, the 280 records beyond the API ceiling, and 64 images | 345 | 15:30 | lesson `a-search-answer-has-a-ceiling`: 28 of 65 Fatimid pieces were missing |
| Commons lead pictures for notable subjects (`wikidata-leads`) | 406 | 12:34 to 13:06 | pages of people and monuments had no picture |
| Commons pictures chosen by hand (`hand-picked`) | 992 | 17:44 to 01:09 | faces of rulers, gods, dynasties (Sets 33 to 37) |
| Films and sounds from the Internet Archive and Commons (`opus-1`) | 72 | 13:01 to 13:27 | the film and sound gallery |
| Unicode data, two papers from ORBi | 3 | | hieroglyph tables, one exhibit |

The groundwork's own harvesters were still running when the build started: about 2,700 Met files (01:29 to 02:59),
3,837 Commons files (01:29 to 03:07) and about 110 archive.org items (01:29 to 05:59) were written during the build
by jobs started before it (`lessons/shared-machine-load.md`; PR 11 "the last groundwork downloads" at 03:09).

### Data and tools the build had to make

- **OCR.** Apple Vision readings with word boxes of Ramzi's *Qamus*, *al-Tuhfa al-Saniyya*, the censuses of 1897 and
  1907 and Ali Mubarak's *Khitat*, each read twice and joined (`tools/library/ramzi*.py`, `tuhfa.py`, `census.py`,
  `khitat.py`; `derived/gazetteer/`: 3,753 Ramzi villages, 860 Tuhfa, 4,445 census rows, 700 Khitat, 394 lost
  villages, 525 village-name stories). 152 modern documents and 46 more Egyptology books went into the index; weak
  scans were read again (Set 30). 70 + 57 + 40 tool calls ran OCR tools.
- **Book titles.** 560 of 1,096 books in the index had no title. The build joined them to the microSD's Egyptology
  manifest. The 13 volumes of the *Encyclopaedia of Islam* could not be cited until then (Set 26); they now have 959
  citations.
- **The place model.** Places and divisions were not linked in the gazetteer. The build joined them by polygon and
  name, cut about 675 double pages to 135 pairs, fixed governorate errors (Esna and Armant under Qena), and wrote
  plain-letter English names for 9,293 places (Sets 5 and 38, decisions D65 to D70, D119 to D130, D347).
- **A hieroglyph font.** The Noto font on the drive cannot form groups and lacks Extended-A, so the build fetched
  NewGardiner (26 tool calls) and laid out signs at build time.
- **Royal names** fetched by `tools/hiero/fetch-royal-names.py`; **map margins** by `tools/maps/fetch_margin.py`.
- **Wikidata extras**: English labels hidden under "all languages" (165 records, Set 35), 229 notable subjects missing
  from the harvest (Set 36), the Arab League and other things that name only the city of Cairo (Set 37). All through
  the API, 25 curl calls to `www.wikidata.org`.
- **Web pages cited**: `tools/cite/fetch-cited.py` read 510 pages with a `robots.txt` check and a 3-second pause; 6,267
  of 26,696 citations point to web pages or records that the book index cannot check (Set 38).
- **Guards**: a name guard against malicious Wikidata aliases (125 names dropped), a unit fix for 1,628 measures, a
  licence map for the manifest's free-text licences, a list of closed sites (`schema/closed-sites.json`).
- **Captions** for films with a speech model (`tools/media/transcribe.py`), 3D models decimated from STL
  (`tools/media/models.py`), 31,670 preview cards (Set 41).

## 3. What in the groundwork caused friction

**Broken or empty files.**

- All 1,328 Smithsonian "images" are 245-byte refusal pages (`13-media.md`, section 8). The manifest records them as
  harvested files.
- AIC images and Walters images were refused by their servers after 21; Penn and the Fitzwilliam have text only.
- `books-public-domain/gutenberg/` was empty; Smithsonian `eepa`, `naa` and `sia` had a one-byte `records.jsonl`
  that breaks a JSON parser; the Commons sets `lepsius-denkmaeler` (1 image), `frith-egypt` (8) and
  `david-roberts-egypt` (9) were near-empty (inventory, section 0).
- Four manifest sizes disagree with disk, one PDF possibly truncated; 9 paths appear twice.
- A helper at 14:53 looked for a Gutenberg text at `egyptology/gutenberg-10764/`, which does not exist.

**Missing or conflicting licences.**

- The manifest's `license` field had 179 distinct free-text values (204 on 25 December). The build needed a map.
- 19 archive.org rows say "public domain" in `license` and BY-NC-ND in `rights`; 2 say in copyright.
- 114 of 853 book sources still have licence `unknown`; 96 have "no licence statement in the harvested material".
- Commons sidecars, Zenodo `_record.json`, 47 files in `modern/`, about 33 in `books-public-domain` and both corpus
  tarballs had no manifest line.
- 175 pictures say only "no known copyright restrictions"; their use is an open founder question
  (`18-open-points.md`, item 1).

**Private or unsafe content in the material.** `_meta.json` files hold uploader e-mail addresses. An OpenAlex file
carried text addressed to AI agents (`datasets/chatgpt-5/openalex-egy-inst-1.json`, `meta.notice`). Wikidata held
insulting aliases for living people and one Cairo quarter (Sets 14 and 38).

**Wrong shapes and traps in the data.**

- The gazetteer stores points as `[lat, lon]`. The home page's first night map put the lights in the sea
  (`lessons/draw-the-positions-once.md`).
- Places and divisions were not linked; shiyakha slugs were unreliable (inventory, section 1).
- `existing-museum/egypt-records.jsonl` has no prose, dates or points, so the full records had to be read from
  islam.museum; the local islam.museum checkout was stale (`lessons/islam-museum-read-origin-main.md`).
- Penn's unit column says "Centimeters/Inches" on every row (`lessons/a-unit-column-can-lie.md`); Wikidata measures
  lost their units (the tomb of Tutankhamun "30.79 km long", 1,628 records).
- Index page numbers are PDF leaves, not printed pages (`lessons/index-page-is-the-scan-leaf.md`); some scans hold a
  modern translation under the old author's name (`lessons/look-inside-a-scan-before-you-name-its-author.md`); some
  text layers were reversed or garbled (`lessons/read-the-text-layer-before-you-index-it.md`).

**Duplicates.** `texts/archives/` and `datasets/corpora/` hold the same corpora; Natural Earth and the OSM extract are
in both `places/` and `datasets/`.

**Stale notes.** `START-HERE.md` said Wikidata was 8% done (it was complete), AIC 1,224 (998), and gave old counts for
Wellcome and the catalogue (inventory, section 0, item 2). The prompt quoted 51,081 manifest lines; there were
52,550 at 01:40.

**The drive and the machine.**

- exFAT has no symbolic links and writes `._*` files. All repository work moved at 01:32 to an APFS image
  (`/Volumes/egypt-build`); 30 tool calls had to step around `._*` files (`lessons/work-in-the-build-image.md`).
- Builds slowed from 51 seconds to over six minutes while helpers used the drive; output moved to RAM disks
  (`lessons/build-output-on-a-ram-disk.md`). The build made RAM disks `egypt-ram2` to `egypt-ram6` of 6, 8, 10 and
  12 GB, plus a 400 GB image. Set 26 reports swapping ("Memory that was not memory").
- `scripts/common.py` defaults to the microSD when `EGYPT_RAW` is not set. A helper wrote 189 pictures and manifest
  lines to the wrong drive (`lessons/a-default-path-can-be-another-drive.md`).
- Load average was 25 to 43 on 16 cores from OCR, `met.py`, `commons.py` and `books.py` jobs started before the
  build (`lessons/shared-machine-load.md`).
- Three removals of RAM-disk folders were refused by safety checks (08:35, 12:27, 13:58); the build worked around
  them by making new folders.

**Etiquette discovered late.** `download.geonames.org` disallows every robot, so the language of GeoNames spellings
could not be fetched (`lessons/robots-txt-on-a-dump-host.md`). Five cited news pages were on sites whose `robots.txt`
refuses such clients; Penn's site, UCL and Smithsonian Magazine refused later; three hosts name Claude in their
`robots.txt` (01:02 on 25 December). The catalogue had checked `robots.txt` for harvests, not for single pages.

## 4. The kickoff prompt: what helped, what was ignored, what caused delays

The prompt is `docs/kickoff/fable-kickoff-draft.md` (draft 3; the same bytes are on `origin/main`).

### What helped

- **Goals and reasons, and freedom to design.** The build wrote its design first (PR 7, merged 01:59, 33
  decisions) and invented its own concept, the River and the Ribbon. It took only three ideas from the ChatGPT concepts.
- **Ship in sets with CI.** 36 pull requests of its own (7 to 42), each with checks. Only 2 of 98 Validate runs
  failed; 13 were cancelled by newer pushes.
- **"Never weaken a check."** Followed throughout: "No check was changed" (Sets 3 and 4); lesson
  `checks-find-source-defects`.
- **Fresh reviewers.** 25 review helpers. The first places review said "do not go live" and found real faults
  (Set 5, reviewed). Lesson `a-reviewer-with-no-stake-before-the-merge`.
- **Claims backed by tools.** The board is written by `tools/making-of/board.mjs` after a hand-typed time was 45
  minutes wrong; the journal corrected its own numbers twice (Sets 26 and 33). Lesson `board-facts-from-tools`.
- **The approvals list.** The build ran plan-only deploy tests, wrote a seven-step runbook and asked once, at 00:01 on
  25 December. It never ran a real deploy itself.
- **"Finishing work" and "you have ample context".** The session was compacted 75 times and never stopped to ask.
  The only idle gaps over 15 minutes were the usage limit (29 minutes) and three short waits for CI or builds.
- **"The country is a parameter."** Followed: `site/config/site.json`, `schema/`, `scripts/countries/`, and
  `06-hosting-and-deploy.md` section 13 "For another country's museum".

### What was ignored, misunderstood or not done

- **The live board path.** The prompt named `/Volumes/LaCie/egypt-museum-raw/making-of/live/status.js`. The session ran
  in a git worktree, and the app refused the write at 01:31. The board moved into the session's folder (journal,
  Set 1). Later the board tab and the work tab were confused (`lessons/the-board-tab-is-not-a-work-tab.md`).
- **"Work on the LaCie."** Impossible as written for code and builds; the build used an APFS image and RAM disks.
- **"OCR the LaCie books and add them to the index."** Mostly not done (finding 3).
- **"Harvest the `harvest` entries of the catalogue."** Not done; the catalogue was not used.
- **AI illustrations.** Allowed by the prompt; the build chose none (D6).
- **UAT.** The prompt allowed a UAT deploy. The founder's runbook had it as step 4, but "the UAT copy was never
  deployed" (`18-open-points.md`, section 7).
- **Section 10, the islam.museum link.** Prepared during the build ("ready and switched off", 02:20 on 25 December).
  The pull request, amado2k5/islam-museum#11990, was merged at 09:38 on 25 December, after the build session ended.
- **Side quests.** 61 calls to the iOS Simulator at 02:49 on 25 December, which needed Xcode that was not installed.

### What caused delays

| Delay | Evidence | Cost |
|---|---|---|
| The Fable usage limit | 10:12:53 "You've hit your Fable limit"; four helpers failed 10:12 to 10:14; the founder switched to Opus 5.6 at 10:43 | 30 minutes idle, four helpers restarted (agents at 10:45 to 10:46 named "Finish …") |
| Waiting for the founder's deploy | "the launch is ready and waits for you" at 00:01; the first real run at 01:38 | 1 h 37 min (work went on meanwhile) |
| Two refused first deploys | run 51703293964 (01:39): 88,128 picture files missing, nothing written; run 51706621565 (02:05): the allowed number of writes too low; run 51707302896 (02:11 to 02:37): live | about 1 hour |
| A stale edge cache after the second deploy | run 51732654403 (05:33 to 06:25) red; the founder asked at 06:35 "can you check and fix the last deployment"; PR 42 merged 06:45; run 51742255187 green at 06:55 | about 1.5 hours |
| The recording and the board | 61 board updates and 55 journal edits in the main session | small; the board itself was useful |
| The deploy rules | The build ran the deploy workflows in plan-only mode itself (10:51, 16:16, 19:57, 23:46, 23:53), which the prompt did not clearly allow or forbid ("make sure the workflow is tested") | none, but ambiguous |

## 5. The build's own lessons, one line each

From `docs/engineering/lessons/` (72 files):

- **a-check-must-know-the-almost-right**: also search for markers that are almost right.
- **a-check-that-fails-on-new-data-may-be-right**: ask what a failing check protects before changing anything.
- **a-copy-needs-its-own-clock**: stamp the time into cached copies; compare every stable-named file after a deploy.
- **a-date-reader-knows-one-period**: give each kind of date source its own parser and tests.
- **a-default-path-can-be-another-drive**: set the harvest root in the same command; read the log's first lines.
- **a-fast-machine-hides-the-jump**: test once over a slow network with late pictures.
- **a-green-deploy-with-a-dead-part**: list every promise to a visitor and make the smoke test ask for each.
- **a-key-must-lead-back**: test paired directions (next and previous) both ways over the whole list.
- **a-link-is-a-page-too**: look at the site as chat previews, feeds and search engines see it.
- **a-museum-api-can-hold-less-than-its-dump**: compare a museum's API with its dump.
- **a-museum-is-more-than-its-egyptian-department**: harvest by the object's place, not by department.
- **a-name-is-not-a-person**: a hand list of people needs a year to confirm the right record.
- **a-new-name-in-a-table-touches-more-than-you-meant**: after a name-table change, read every changed record.
- **a-new-record-changes-its-neighbours**: compare derived fields of all records before and after an ingest change.
- **a-number-without-its-unit-is-a-wrong-fact**: carry value pairs (amount and unit, date and calendar) to the end.
- **a-pipe-hides-a-failed-build**: use `pipefail`; a pipe to `tail` hides a failed build.
- **a-repair-can-break-the-brief**: check why a rule exists before loosening it on a reviewer's advice.
- **a-reviewer-with-no-stake-before-the-merge**: a fresh agent reviews each large set before the merge.
- **a-rule-without-data-wakes-up**: when new data arrives, list what a dormant rule now does.
- **a-safeguard-needs-its-own-check**: a protective flag (no depiction) needs a test of its own.
- **a-search-answer-has-a-ceiling**: compare the kept count with the source's total; query in slices.
- **a-side-record-needs-the-shard-of-its-main-record**: records made beside a main record need its shard.
- **a-tool-without-its-input-must-stop**: "found nothing" and "could not look" must differ.
- **a-unit-column-can-lie**: check unit columns against the source's own pages, with extreme rows.
- **a-weekly-job-does-not-keep-awake**: compare a job's period with the limit it must beat.
- **an-alias-of-wikidata-can-be-an-insult**: guard every Wikidata alias and description before it reaches a page.
- **board-facts-from-tools**: never type a time, count or CI result by hand.
- **build-output-on-a-ram-disk**: when builds crawl, look at the disk first.
- **checks-find-source-defects**: fix the ingest, never the check.
- **compare-ids-with-the-published-version**: compare ids with the published version after each rule change.
- **count-what-is-not-there**: lay the list of all subjects of a kind beside the list of texts.
- **do-not-edit-a-running-script**: a shell reads its script while running.
- **draw-the-positions-once**: draw positions once; swapped latitude and longitude pass number tests.
- **edit-schema-files-as-text**: edit hand-formatted JSON as text, not by load and dump.
- **identifiers-from-tools**: never write an identifier from memory.
- **index-page-is-the-scan-leaf**: index pages are scan leaves counted from 1.
- **ingest-run-order**: run ingest tools in a fixed order so ids are stable.
- **islam-museum-read-origin-main**: read islam.museum from `origin/main`, not the stale checkout.
- **look-at-the-page-after-a-field-is-added**: look at one built page after a new field is added.
- **look-inside-a-scan-before-you-name-its-author**: check the title page and contents of each volume.
- **mark-before-you-write**: a job that can be killed writes its intent first.
- **measure-before-you-ask**: measure each step before saying something takes days.
- **measure-the-screen-that-people-hold-sideways**: test low, wide phone screens.
- **moved-main-fails-the-address-check**: the address check fails when `main` moves on.
- **new-records-go-into-shards-of-their-own**: new records go into new shards, so diffs stay readable.
- **r2-legacy-cleanup-risk**: islam.museum's old R2 clean-up would delete `egypt/`.
- **random-samples-hide-the-long-entries**: also sample the longest entries.
- **read-a-tool-before-you-ask-it-for-help**: a command without `--help` starts real work.
- **read-every-pair-not-only-a-sample**: after a join change, read every distinct pair with its count.
- **read-robots-before-you-cite**: read `robots.txt` before reading any single page to cite.
- **read-samples-of-ingest-output**: read samples and well-known records after every ingest change.
- **read-the-code-before-you-brief-a-helper**: check the code before telling a helper what is missing.
- **read-the-museum-against-itself**: compare texts with each other, subject by subject, before launch.
- **read-the-text-layer-before-you-index-it**: score text layers against a Vision reading.
- **read-times-from-the-finished-file**: take caption times from the finished film.
- **robots-txt-on-a-dump-host**: read `robots.txt` on download hosts too.
- **run-the-workflow-from-a-branch**: test a workflow from a branch before claiming it works there.
- **shared-machine-load**: other jobs share the Mac; size your work around them.
- **shared-scratch-folder-shadows-modules**: keep scripts in your own folder and run Python with `-I`.
- **speech-models-write-words-where-there-are-none**: compare two speech models; read drafts against the sound.
- **svg-use-and-the-theme**: colours in external SVG need a registered `@property`.
- **test-and-commit-in-one-chain**: a filtered test output let a commit with failing tests through.
- **tests-with-shared-counters-in-a-pool**: count injected failures per file, not over all requests.
- **the-board-tab-is-not-a-work-tab**: name the work tab on every browser call.
- **the-zone-changes-pages-at-the-edge**: Cloudflare's zone adds a script and drops ETags.
- **true-to-the-page-is-not-the-whole-page**: a citation check does not see what the page says and the text omits.
- **wait-for-a-signal-not-for-a-time**: wait for a page to say it is at rest, not for a time.
- **work-in-the-build-image**: do repository work in the APFS image, not on exFAT.
- **worker-entry-exports-handlers-only**: a Worker entry exports handlers only; run it once locally.
- **write-the-check-the-doc-promises**: write the promised check before calling a set done.

The journal adds lessons that are not separate files: count numbers from records on the day of writing (Sets 26
and 33); the hard half of a page (killings, slavery, plunder) is what writers leave out, so a tool
(`tools/cite/hard-facts.py`) and fresh readers search for it (Sets 32 to 38); and a decision already answered by the
founder must be looked up before acting (Set 29, the Brotherhood order withdrawn in minutes).

## 6. Timeline

| Moment | Time (UTC) | Evidence |
|---|---|---|
| Prompt sent, Fable 5.2 starts | 24 Dec 01:29 | first transcript line |
| Work moves to the APFS image | 01:32 | SAY at 01:32:40 |
| First green CI, design documents merged | 01:58 to 01:59 | Validate run on `set-01-design-docs`; PR 7 |
| First records (22,639) | 02:32 commit, PR 9 merged 02:33 | commit `0f0e8a5a` |
| Deploy tools, graph service, library, hieroglyphs, basemap (helpers) | 03:34 to 04:21 | PRs 12, 13, 15, 16, 17 |
| First pages (26,681 from the generator) | PR 14 merged 04:04 | journal, Set 4 |
| Places, after one review | PR 19 merged 07:51 | journal, Set 5 |
| Search and atlas | PR 20 merged 07:55 | |
| Fable usage limit; switch to Opus 5.6 | 10:12 to 10:43 | transcript |
| First plan-only deploy test (UAT) | 10:51 | run 51569517417 |
| Chapters 1 to 12, 13 to 26 | PRs 21 (11:12) and 23 (12:13) | |
| Objects of eight museums | PR 18, open 05:20 to 16:14 | |
| Accounts, pictures, reviews (Sets 15 to 38) | 13:52 to 02:38 next day | PRs 24 to 38 |
| Launch ready; founder asked | 25 Dec 00:01 | transcript |
| First real deploy tries | 01:39 and 02:05, both refused by guards | runs 51703293964, 51706621565 |
| First production deploy; site live | 02:11 to 02:37 (150,610 files in 19 minutes) | run 51707302896; journal, Set 39 |
| Second production deploy (Sets 38 to 41) | 05:33 to 06:25, red: stale edge cache | run 51732654403 |
| Fix merged; deploy green | PR 42 at 06:45; run 51742255187 at 06:55 | |
| Session ends | 06:45 | last transcript line |
| UAT real deploy | never | `18-open-points.md`, section 7 |

**What took the most hours** (estimated from pull request times and helper launches):

1. Prose and its checking, about 15 hours: 37 writer helpers and 25 review helpers. Accounts grew from 707 (Set 15) to
   3,036 texts (Set 38); every round had a fresh reader and repairs.
2. Objects and pictures, about 11 hours of an open pull request (PR 18), and later the re-harvest of other departments
   (Set 26) and the hand-picked pictures (Sets 30 to 37).
3. Places, about 6 hours with two independent reviews and fixes (PRs 19 and 22).
4. The library and OCR for villages, spread across the day (Sets 7 and 17).
5. Deploying and fixing the first two deploys, about 2.5 hours on 25 December.

The main session made 5,681 tool calls (4,825 Bash), ran 104 helpers, and used Fable 5.2 for 2,724 replies and Opus
5.6 for 8,263. The helpers used Opus 5.6 for 31,297 replies, Fable 5.2 for 11,161 and Haiku 5.5 for 818.

## 7. Recommendations for Morocco

### The groundwork: what to harvest, in which format, and what to pre-build

1. **Finish every download before the kickoff, then freeze.** No harvester or OCR job running. Write a
   `groundwork-summary.json` from the files (counts per folder, per licence, per source) and let `START-HERE.md` quote
   it. The Egypt prompt and notes were wrong within hours.
2. **OCR every book before the kickoff and put it in the index with full metadata.** Every row of `books` needs
   title, author, year, language, licence, `rights`, and the file name inside the archive.org item. Use two readings
   (Vision in two language pairs) for gazetteers, censuses and chronicles, and record a text-quality score per volume.
   Egypt: 381 of 428 LaCie folders were not indexed, 560 books had no title, and the build spent hours on OCR.
3. **Pre-build the gazetteer as the build needs it.** Join places to the administrative units (regions, provinces and
   prefectures, communes) by polygon and name; give each place one id, a plain-letter English name, Arabic, French
   and Amazigh (Tifinagh and Latin) names, former names, and its unit; mark doubles and the near-pairs within 500 m;
   state the point order (`[lat, lon]` or GeoJSON) in the file's header. Egypt needed two review rounds for this.
4. **Pre-read the village-history books into tables.** Do for Morocco what the build did for Ramzi and the censuses:
   one JSONL per book, with place name, page and the facts. Choose the books with ChatGPT and Gemini, and check each
   one's licence and scan.
5. **Harvest museums by place of the object, not by department.** For the Met, Cleveland, AIC and others, query by
   Morocco and its cities and regions; page through API ceilings and compare with the stated total; take the dump
   where one exists (the Met CSV) and compare. The Morocco tree already has `met-open-access/` and
   `cleveland-open-access/`: check how they were queried.
6. **Check every downloaded file.** Reject files whose type or size shows a refusal page (Smithsonian: 1,328 files of
   245 bytes). Do not write manifest lines for them. Record "refused" in a separate list.
7. **One licence vocabulary in the manifest.** Write `license` as one of a fixed list (pd, cc0, cc-by, cc-by-sa,
   official, egypt-pd style local terms, read-only, nc, unknown), keep the source's own words in `license_text`, and
   flag rows where `license` and `rights` disagree. Give every file a manifest line, sidecars and `_record.json`
   included.
8. **Strip private data and text aimed at AI agents** from sidecars before the kickoff (uploader e-mail addresses,
   API notices).
9. **Pre-build a compact Wikidata file** in the shape the build used (`out/wd/compact.jsonl`): English labels with the
   "mul" fallback, units kept with values, a name guard for aliases and descriptions, and harvests by every city as
   well as the country (the Arab League named only Cairo).
10. **Pre-build the "must not be missing" lists.** All Wikidata subjects of Morocco with 20 or more sitelinks; all
    rulers by dynasty; all regions and provinces. The Egypt build found 229 missing subjects and 762 rulers without a
    text late (Sets 36 and 38).
11. **Check `robots.txt` per host in the catalogue,** for single pages as well as harvests, comment lines included, and
    give the build a closed-sites list. Note hosts that name Claude or AI crawlers.
12. **Pre-review picture sets or do not harvest them in bulk.** 3,007 Commons pictures of three sets were never shown
    because nobody looked at each one. Harvest the lead image of each notable subject (Wikidata P18) instead; the
    build fetched 1,398 such pictures itself.
13. **Drop or deprioritise what Egypt never used:** general Arabic e-book corpora, treebanks, dictionaries, bulk
    economic series (World Bank, FAO), sport and transit data, satellite stills, and research datasets without a clear
    page to serve. Keep the modern official documents: *Egypt: A Country Study* (1,391 citations), CRS (239) and FRUS
    (191) were among the most cited sources. Look for the same kinds for Morocco.
14. **Fonts.** Test the fonts the museum will need (Tifinagh, Maghrebi Arabic, Hebrew for Moroccan Jewish history)
    for coverage and shaping before the kickoff, and harvest a better font if one is needed. Egypt's Noto
    hieroglyph font was not enough.
15. **Remove duplicates and empty folders,** and keep one copy of each corpus.
16. **Prepare the machine.** Mount the APFS image with the repository clone, `node_modules` and the Playwright
    browsers already installed. Make the harvest scripts' default root the LaCie Morocco folder, not the microSD.

### The kickoff prompt: what to say and what to drop

**Keep:** the reasons first; the freedom to design; the approvals list; "never weaken a check"; fresh reviewers before
each merge; claims backed by tool output; the lessons folder; "finishing work"; "the country is a parameter"; the
content-safety block. Point the build to Egypt's `docs/engineering/` and its 72 lessons, and to this audit, so it
starts with them.

**Add or change:**

1. **Give real paths.** Say that the session starts in a git worktree; name the board file inside it (or say "write
   the board only with `tools/making-of/board.mjs`"); name the mounted APFS image.
2. **Set a memory and load budget.** For example: at most two heavy processes at once, at most one RAM disk of a stated
   size, delete it when done. The Egypt build ran five RAM disks of 6 to 12 GB and swapped, and the Mac later crashed
   from memory pressure.
3. **Plan for the usage limit.** Say which model takes over, and that state must be on disk so helpers can be
   restarted. Or start on the model that will finish.
4. **Settle the deploy steps.** State that the build may start plan-only and dry-run workflow runs itself, or that it
   may not. Give a deploy window when the founder will be present. Write the order of the first deploy into the prompt:
   media first, then the graph, then pages, with a writes ceiling the build computes. Ask the build to test the edge
   cache before the second deploy.
5. **Decide the open questions before the run,** in section A, for Morocco's sensitive topics and for the ones Egypt
   left open: pictures marked "no known copyright restrictions", the zone's injected script, nude figures in ancient
   art, honorifics for Companions not on islam.museum's list, and the language of the first version.
6. **Say whether UAT is required** before production. Egypt's UAT was never deployed.
7. **Point to the summary file for figures** instead of quoting counts in the prompt.
8. **Ask for the writing workflow Egypt arrived at,** from the start: cite pages from the index, run the citation
   checker, run the hard-facts tool, read texts against each other, and give each round a fresh reader.

**Drop or shorten:** the instruction to OCR the drive's books (do it in the groundwork); the instruction to harvest
the catalogue's open entries (do it in the groundwork); long inventories of folders the build will not need; the
Facebook photo line unless there is a Morocco equivalent with a clear use; the six concept mock-ups, which were
used lightly.
