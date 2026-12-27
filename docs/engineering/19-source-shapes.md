# 19 · What each source becomes

Written on 26 December 2026, in phase A, from the inventory of the harvest
(`docs/work-orders/harvest-inventory.md`: 62 sources, with paths, counts, licences and the robots state of every
host). This document decides, for each source, whether version 1 uses it, which class of record it becomes, the
rule that ties a record to Morocco, and which work order does the work. An ingest tool is written from this
document and the work order; neither leaves a choice open. The shape of a record is in `04-architecture.md`,
section 4a; the fields named here are the fields of the source.

## 1. Rules that hold for every source

1. **Only what is on the drive, by an allowed road.** A file is used only when the manifest names it, its
   licence class may be copied (or it is read and cited only), and the host that gave it is not closed and not
   refused by its robots.txt (decisions D63, D69). The manifest reader skips the lines of a closed host; the
   check `closed` fails on a record that names one.
2. **A host whose robots.txt could not be read is closed until it is read.** The ground-work session reads it
   again (one message to `ground-work`). Until then nothing from it
   is published: the launch check has a point for it.
3. **The tie to Morocco** (`schema/ties.json`, check `ties`). A record from a source that was found by a search
   for a word is kept only when one of these holds, in this order, and the record's `tie` says which:
   a. *made or found in*: a place field of the source names Morocco, Western Sahara, or a place, land or state
      of the museum (the label or a name of a record, whole words, case and accents folded);
   b. *of a people or a house*: the source's field for culture, dynasty or people names one of the states of
      `schema/states.json` or a group of the museum;
   c. *by or of a person*: the maker, the author or the person shown is a person record of the museum;
   d. *shows*: the thing is a picture (painting, drawing, print, photograph, map) and its title names Morocco
      or a place of the museum;
   e. *about*: the thing is a text, and its subject headings name Morocco or a place of the museum.
   Anything else is left out, and the tool counts it under "no tie". No tool writes a tie by a guess, and no
   record gets a tie from the word of a search alone.
4. **The floor of a page** (`18-page-types.md`, section 2) decides whether a kept record gets a page.
5. **One line "In one line"** is built from the fields, by a rule of the tool, never copied from a description.
6. **Order of the tools**: the list `order` of `schema/imports.json`, and no other. After a change of a rule, every tool
   after it in this order runs again, all ids are compared with
   `main`, and the full list of changed records is read.
7. **Reading after a run.** The tool prints its counts and every reason for leaving something out. The first
   40 records, the last 40 and 40 from the middle are read in full, with every record of importance 1.

## 2. The sources that version 1 uses

| Source (inventory no.) | Becomes | Rule of the tie and of the shape | Work order |
|---|---|---|---|
| The census of 2024 and its list of douars (52) | `place`: regions, provinces, prefectures, communes, arrondissements (done, Set 4); villages and douars | A douar is a row of its commune's page and an entry of the search. It gets a record with a page only when it has a position from a second source and a second fact (a Wikidata entity with an English label, joined by the commune and the name; these are the two witnesses. Where two rows of one commune share the name, a third is asked: the fraction, else the count) | 01 |
| Wikidata, the stored entities and the compact file (2, 3, 4) | `state`, `person`, `monument`, `event`, `work`, `group`, `topic`, lower `place` | The rules of `lib/wd-slice.ts`, widened class by class: section 3 below | 03 to 06 |
| The must-not-miss lists (5) | no record: the list for target T1 | An item is due only when it has a tie by rule 3 through its statements. An item without one gets one line in `schema/gaps.json` with the reason "the list was made by links between pages, not by subject" (the lists begin with Paris and with a college in London) | 04 |
| The records of islam.museum (1) | read-only records with `own: "im"` | Kept as they are: `person`, `place`, `object`, `event`, `work`, `group`, `source`; `building` becomes `monument`, `polity` `state`, `concept` `topic`, and only when the concept has a line in `schema/topics.json` (the others are leads for that list). A record that Wikidata also gives is one record: islam.museum's text stands first, and Wikidata adds only links and dates that do not contradict it. Never edited here; the page says "Kept by islam.museum" and links to its page there; the commit of islam.museum is recorded | 02 |
| Pleiades (7) | `place`, kind `ancient-city` or `ancient-place` | A built place of Pleiades within 40 km of a place record of the census, not north of 35.95° north and not in Algeria; any other only when a source ties it to Tingitana or to a record of the museum, with the flag `outside`. Its type is a fact. Rivers, roads, peoples, regions and labels are no records (the table of the types is in the work order). `same_as` to a place of the museum only when the Wikidata entity of that place carries the Pleiades id; else the page says "near", with the distance to the nearest commune seat | 07 |
| Epigraphic Database Heidelberg (39) | `object`, kind `inscription` | All 293. `found_at` the place of the find through its Pleiades id; the date as the range that the source gives; the Latin text and its reading as facts (CC BY-SA, with the credit). The people named in an inscription are facts, not records | 07 |
| Itiner-e (40) | `route`, kind `roman-road` | Version 1 has one route, "Roman roads of Tingitana". Every stretch is a row: its two ends as the data names them ("Tingi-Tamuda"), the place of Pleiades where an end lies within 2 km of one, its length and its certainty, with the segment as its source. No named road and no order of stops is made up. The 57 segments on land and west of 1.95° west are used; the 25 sea lanes and the segments in Algeria are counted and left out | 14 |
| PeriodO (14) | the dates of the chapters | Done in Set 3 | — |
| The library: Internet Archive, Arabic Collections Online, the OCR, the index, the books of the sister index (15 to 19) | `source`, kind `book` or `journal` | 830 records. Phase B: the ground work reads the scans and loads its index, and the museum exports from it again (the museum runs no OCR); a look at each title page in two rounds, written in the list `seen` of `schema/library-books.json`; "In the library" | 08 |
| Constitutions, treaties and official texts (51); documents of the United Nations and of courts; the census publications | `source`, kind `document`, on the documents shelf (decision D70) | Class `official-cite`, except a line of the class `pd` or `us-gov`. Cited by page; never copied; a short phrase may be quoted under its author's name. The page texts that the museum makes go to `$MUSEUM_WORK/documents-pages/<slug>/pages/`, never to the drive. What arrived by request is work order 09 | 08, 09 |
| Open-access articles (49) | `source`, kind `article`, on the documents shelf | Only the articles whose licence class may be copied or cited. PMC11531600 and PMC8478944 are left out, with a row in `schema/gaps.json`: their list came from a closed host. The two articles of PLOS ONE are work order 09 | 08, 09 |
| Wikimedia Commons (20) | `media` | Files from `upload.wikimedia.org`, and the 1,080 lines of `thumb.wikimedia.org` (section 6, point 5). Tied to a record only by a statement: the Commons category or the picture statement of a Wikidata entity that is a record, or the set of the harvest list when the list `sets` of `schema/commons-places.json` ties that set to one record (the builder confirms each row). At most 3 pictures for a record in the first round. Maps drawn by users of Commons are not used. A file of the licence strings that map to no class is not used. Review before any card is made (section 4) | 11, 12 |
| The Metropolitan Museum of Art (21), Cleveland (22), the Walters (30), the National Gallery of Art (37), Minneapolis (25), Chicago (27), Princeton (26), the Berlin coin cabinet (38) | `object`, `holder`, `media` | Rule 3 decides; of the 625 records of the Met, 75 name Morocco as their country and 457 name no country, so most are decided by rules 3b to 3d or left out. Pictures only where the manifest gives an open class and the picture's host is open: Minneapolis and Chicago come without pictures; Princeton comes with facts only until the ground work has answered whether the robots.txt of its picture host was read (8 pictures have a live line). The Walters gets no tool: no row is tied by a rule, and no picture is on the drive. The coins of Berlin are tied by their issuer, a ruler who has a record. One ingest tool for each holder, after the model of the Met | 10 |
| Old maps: Perry-Castañeda (32), ICGC (33) | `source`, kind `map`, with its picture as `media` | Each map is a source in the Library, under "Maps". The 263 sheets of the Army Map Service (class `us-gov`) are one source with its sheets as plates. Of the other 8 maps of Perry-Castañeda, those printed before 1931 are `pd`; the rest are cited and linked. A map is not tied to a place by a guess from its file name | 11 |
| Satellite pictures of ESA (35) | `media` | Tied to a land or a place only when the title of the picture names exactly one of them; else not shown | 11 |
| The height model and the land cover (46, 47) | the terrain of the atlas and of the locator | `07-maps.md` | 13 |
| Earthquakes of the USGS (56) | `event`: Agadir 1960, Al Haouz 2023 | Time, place and strength as facts with the USGS as source; no shaking map, because it draws borders: the epicentre stands on the museum's own map. Both pages carry the care notice (kind `disaster`) | 06 |
| World Bank indicators (57) | facts of `period/morocco-today` | Five series, each with its year and the words "the World Bank's figure for Morocco": total population, the share that lives in towns, life expectancy at birth, adult literacy, income per person (`NY.GDP.PCAP.KD`, "constant dollars of 2015"). The first and the newest year of each | 06 |
| The official lists of protected sites and of museums, data.gov.ma (53) | facts of a `monument` or `place`; rows of a province's page; `holder`, kind `museum` | Class `odbl`. Ten lists by region, 611 rows with the name of a site: the site, its province, the kind of protection, the year and the number of the official gazette. A row is joined to a monument or place of the museum by its Arabic name inside its province (names folded as `readsAs` does); then through the French names of `modern/data/monument-names-fr.jsonl`, by the Arabic name and the town (the English label of that file is the record's label, the French one a variant). A row that joins nothing is no record: it is a row of the part "Protected sites of this province, from the official list" on its province's page, and a line of `schema/gaps.json` with the reason "no name in Latin letters in a source". The sentence is "Classified by <act> of <date>" or "Listed by <act> of <date>", with the ministry's list as its source, and no other. Every row is a due item of target T1. The 23 museums of the second list become holders with their town | 05 |
| Sefaria (50) | `work` | One work record with its author, tied by rule 3c; the text is not copied | 06 |
| Unicode data and the Tifinagh typeface (59, 60) | the typefaces of the site | Done | — |

## 3. Wikidata, class by class

The tool reads the compact file. Every rule below is a rule of `lib/wd-slice.ts` or joins it, with a test.

- **State**: only a line of `schema/states.json`. The list is completed in work order 03 from the 123 items of
  the must-not-miss list "states and dynasties", each kept only when its seat or its territory lay in the frame
  of the map for some of its years. A polity on this ground gets a state
  record; a power abroad is a row of `others` only when a source says that it ruled a part of this ground, with the years and
  the part. The entity typed as a state gives the record, and its dynasty a group. Western Sahara, the republic that the
  Polisario Front proclaimed and Morocco's administration there are no state records (`frames.md`, section 5).
  A power abroad has a record and ties nothing: no event, no work, no object and no due item comes in because it names France
  or Spain (`abroadIn` in `lib/states.ts`).
- **Ruler**: a holder of an office over a state of the list (as in the slice). The list of each state is
  compared with one printed list before the page says that the list is complete. The printed list is S. Lane-Poole,
  *The Mohammadan Dynasties* (1894). A state that was compared says so with the pages; the others say "This list has not yet been
  compared with a printed list of rulers." A difference is a question, never a correction to the book (work order 03, rule 12).
  The steps "Earlier" and "Later" keep to the line of one state. From the last ruler of a state they lead to the next state of `line` when its first ruler
  began later; a state of `others` has a line of its own. An office of several houses stands in the line that `lines` of `schema/rulers.json` names for its years.
- **Person** (not a ruler): born in, died in, buried in or active in a place of the museum ("active in" is
  the statement "work location", P937; residence is no tie); or a holder of an
  office of a state of the list; or the author of a work of the museum; or a member of a group of the museum.
  A citizen of Morocco by the statement of citizenship alone, with none of these, is kept only on a
  must-not-miss list. Before two entities are joined as one person, their years and their descriptions must
  agree. An office outside the years of a life is dropped. A living person is kept only with a public office, a
  published work, or a record in sport or the arts, and shows only the facts that the frames allow (frame 7).
- **Monument**: an instance of a kind of the doors or of the kinds of `04-architecture.md` 4b, with a place of
  the museum as its location. No date is needed for a record; the floor decides the page.
- **Event**: a battle, a treaty, a siege, a revolt, a congress, an earthquake, an epidemic, a famine or a dynasty's
  founding that took place at a place of the museum, or to which a state of the list was a party. The kind
  word "revolt" is the source's type and is shown as "rising". The country alone is no tie. National elections are rows of one table on
  `period/morocco-today` and `period/independence-hassan-ii`, without pages. Protests, summits, censuses and accidents are counted and left out.
- **Work**: a written work whose author is a person record, or whose subject is a record of the museum.
- **Group**: a tribe, a confederation, a religious community, a Sufi order, a dynasty as a family, a political
  party before 1956 that the frames allow, with a seat or an origin in the museum's places. No other group of the present.
- **Topic**: only a line of `schema/topics.json` (new in phase A): the subjects that the museum explains, each
  with its Wikidata entity read back. No topic comes from a search.
- **The hard block and the list of people who are never shown** run before any record is made, as today.

## 4. Pictures

- A picture reaches a page only after review (`tools/media/review`): it is the thing that its caption says; it
  shows no prophet and no Companion; a picture of human remains gets the flag and stands behind its notice with
  no preview card; a picture of a living private person in a private setting is not used.
- Writing in a picture: the museum shows it and types none of it ("a band of Arabic writing"). A person shown as a "type" is hidden until an
  account frames the picture. The rules in full are in work order 12, rules 4 to 6.
- The review of pictures of human remains and of holy figures is done before any card or pack is made.
- No AI picture of a real person. An AI illustration is labelled on the page and in its record.

## 5. On the drive, and not used in version 1

Each line goes to `schema/gaps.json` with its reason, and to the method page as a group.

| Source | Reason |
|---|---|
| GeoNames (11); the gazetteer made from it (6) | The host of the files is closed to all robots. Villages come from the census and from Wikidata |
| The OpenStreetMap extract (12) | The host closes the file to robots. The units of OpenStreetMap were asked from the Overpass API (D64) |
| The American Numismatic Society (24), the Smithsonian (29), the Wellcome Collection (31), the Penn Museum (28), the Rijksmuseum (23) | Closed hosts, or the host of the pictures is closed (D63). A record without its picture adds little; the holder is named on the method page as not used |
| NASA pictures (36); the six old files of Natural Earth (10) | The robots.txt of the host could not be read. Natural Earth is used from its Git copy (section 6, point 5) |
| geoBoundaries (13), the list of divisions from GitHub (45), the language data (41), the old archive of al-Thurayya (9) | Taken through an address of github.com that its robots.txt closes. al-Thurayya is used from its Git copy (section 6, point 5). The other three are not needed (the census is the spine) |
| The layers of the Ancient World Mapping Center (8) | The manifest and the list of the ground work name two different licences; the roads come from Itiner-e |
| Photographs of DVIDS (34) | Pictures of military exercises; no place in the museum's subjects |
| Weather of NOAA (48), the travels of the State Department (55), football results (58), the volumes of FRUS (54) | No page type of version 1 shows them. FRUS may be put on the documents shelf later for the years 1942 to 1956 |
| The catalogue of web sources and the raw answers (61, 62) | Leads, not sources (`docs/work-orders/harvest-leads.md` sorts all 289). Most open ones stand behind a bot check or a refusal. The museum fetches none of them: the few that it needs are requests to the ground-work session (the file of requests names them, the official documents on Western Sahara among them) |
| Research data of Zenodo, Mendeley and Hugging Face (42 to 44) | On the drive. Decided item by item in work order 09, rule 12: two are source records, four are links, and 18 are not used; nothing is fetched |

## 6. Who harvests, and how the museum imports (26 December 2026)

The founder's rule (`/Volumes/LaCie/country-museums/HARVEST-STATUS.md`, which binds phase A and phase B): the
ground-work session finds, downloads and reads (OCR) every source, and keeps `manifests/`, `catalogue/`,
`sources-raw/`, `index/` and its scripts. The museum's build session owns the ingest: records, links, media
sizes, graph and search; and the prose and the site.

1. **The museum downloads nothing and reads no book by OCR.** Before a work order names a source it is looked
   for in the manifests, in `catalogue/web-sources.jsonl` and in `scripts/countries/`, and
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco` shows what runs. A missing source is one message to
   `ground-work` (what, why, address; the handoff, section 4a); the work goes on without it. A single page that is opened
   only to cite a fact needs no request; its robots.txt is still read first
   (`tools/cite/fetch-cited.py`).
2. **No job, queue or script of the ground work is stopped, started again or edited.** The repository's folder
   `scripts/` holds copies that the museum does not run, except `scripts/common.py`, whose guard the museum's own
   three tools use (`tools/cite/fetch-cited.py`, `tools/fonts/fetch-text.py`, `tools/ingest/osm_admin_fetch.py`).
3. **Every import is by manifest and can be repeated (decision D75).**
   - *One reader.* `liveLines(prefixes)` of `tools/ingest/lib/manifest.ts` (and the same function in Python for
     the tools written in Python) reads every file `manifests/harvest_manifest*.jsonl` of `MUSEUM_RAW` in the
     order of their names, except `harvest_manifest.classified.jsonl` (the ground work's answers arrive in files
     of their own: `-official`, `-requests`, `-requests-git`, `-requests-wikisource`,
     `-requests-lists`, `-requests-monuments`, `-requests-books`, `-rivers`). For one `local_path` the line with the latest `timestamp_utc`
     stands. A line is **live** when it has a `sha256`
     and a size above 0, is not withdrawn (`"withdrawn": true`, `"license_class": "withdrawn"`, or its `local_path` stands in
     `manifests/withdrawn.jsonl`, which holds the 2,050 lines of numismatics.org and the 41 of ids.si.edu while a
     running job still writes the big manifest), and its host is not closed. No tool reads a manifest in another way, and no tool takes a file of the drive that has no
     live line: a file without a finished line may still be arriving.
   - *The list of what was imported.* Each ingest tool writes `data/_imports/<tool>.jsonl` when it ends: one
     line for each manifest line that it took, `{"p": local_path, "h": the first 16 signs of sha256, "l": licence and rights,
     "c": license_class, "s": status, "t": timestamp_utc}`, sorted by `p`. The list is in git. It holds no original.
   - *The plan.* `npm run import:plan` compares the live lines with the lists and prints, for each tool, how
     many lines are new, changed (other bytes, another licence, class or status), withdrawn or gone since the last import, and unchanged, and
     which tools must run. `npm run import:new` runs those tools in the fixed order of the ingest
     (`order` in `schema/imports.json`) and then every tool after them in that order. For a new file that no row of this document
     names, the plan prints a line "no tool"; the work goes on, and the line goes into the pull request and into
     `docs/work-orders/QUESTIONS.md`, because a new source is the builder's decision.
   - *The licence class* (decision D75, item 6; `lineLicence` in `tools/ingest/lib/licence.ts`). The sentence of the line decides, not
     its `license_class`. What restricts is read first. Then a statement is open only when the whole of it is open: by the grammar
     (the name or the address of one open licence, with its version and its port), or as the exact text of a signed row of
     `schema/licence-statements.json`. One word more, and the statement is `unknown` and is not copied, whatever class the line carries.
     A doubt in the sentence beside an open class on the line gives `read-only`.
     Where only one of the two forbids copying, that one stands. Where both forbid it, the class of the line; where both allow it, the
     stricter. A line without a sentence keeps its class. Every difference is printed in the tool's report.
     - The statement of a library that its books are in the public domain is `stated-pd`: read and cited. A latest possible year of print
       of 1930 or earlier makes the book `pd` (D54).
     - "No known copyright restrictions" is a class of its own, `no-known-restrictions`, and is never copied.
     - "Licence Ouverte" (the open licence of the French state) is `open-attribution`, with its own name kept on the record.
     - Documents of the United Nations that the ground work marks "read and cited" are `official-cite`.
     - Who signs a row in phase B: `docs/HANDOFF-PHASE-B.md`, section 3, rule 6.
   - *A withdrawn line.* The tools build their records from the live lines only, so a record whose only origin
     was withdrawn is no longer written. Its address then goes to the list `gone` of `schema/former.json`
     (answered with 410 and a plain page), never to a redirect; a record that keeps another
     origin loses only the facts, names and pictures of the withdrawn line. The check `imports` (it needs no
     drive) fails when a record names a `local_path` that is in no list of `data/_imports/`, and when a list
     holds a path that the repository's own list of withdrawn sources (`schema/closed-sites.json` and the
     sources named in D63) excludes.
   - *When.* At the start of phase B (work order 00), after each answer to a request, and once more when
     `HARVEST-STATUS.md` gives Morocco the state FINAL. The launch check has a point: the state is FINAL and
     `npm run import:plan` on the Mac reports nothing new.
4. **What this session had fetched itself before the rule,** and where the one copy is: 14 official documents
   of the United Nations and of the Court (`documents/official/`, 106 page texts; the ground work holds none of
   them; a request asks it to take their 120 manifest lines over), and one answer of the Overpass API with the
   administrative units of OpenStreetMap (`/Volumes/morocco-build/work/osm/overpass-admin.json`, in the build
   image, not on the drive; the ground work holds the Geofabrik extract, which the museum does not use). The
   museum has read no book by OCR; the page texts of the 14 documents come from the text layer of their files.
5. **The ground work's answers of 26 December 2026**
   (`/Volumes/LaCie/country-museums/harvest-requests/morocco-answers.md`), and what each becomes:
   - The 14 official documents have their lines in `harvest_manifest-official.jsonl`; the documents shelf reads
     them from there.
   - Security Council resolutions 380 and 1754 and General Assembly resolution 1514 (XV), from Wikisource at fixed
     revisions, read and cite (`harvest_manifest-requests-wikisource.jsonl`): three more documents of the shelf
     (`schema/documents.json`), and the cards on Western Sahara cite them where they now cite a report. The other
     documents on the list refuse robots; the founder may save them by hand; until then the pages rest on what
     the shelf holds.
   - Two pages of the mission MINURSO (`harvest_manifest-requests-lists.jsonl`) go on the shelf in work order 09. The list of
     resolutions names four after 2602 (2021): 2654 (2022), 2703 (2023), 2756 (2024) and 2797 (2025). It is cited for numbers and
     mandate dates only. A copy of 2654 is on the drive since 26 December; the texts of the other three need the founder's browser. Nobody states what 2797 says from a secondary source, and
     nobody writes that nothing was adopted after it.
   - 471 French names of protected monuments (`harvest_manifest-requests-monuments.jsonl`), for work order 05.
   - Lane-Poole, *The Mohammedan dynasties*, 1894 (`harvest_manifest-requests-books.jsonl`): the printed list of rulers, for work
     orders 03 and 08.
   - The book index is a dated file, `index/books-2026-12-26.sqlite`, and `bookIndex` in `schema/imports.json` names it. The old
     `index/books.sqlite` is not read. A message of the ground work names a newer file.
     How the three texts are split (work order 09; the files are in `documents/official/wikisource/`, one for each
     resolution): 1514 (XV) is HTML with seven page marks (elements of the class `ws-pagenum`, attribute
     `data-page-index` 1 to 7): `pages/0001.txt` to `0007.txt` by that index; the number in `data-page-number` is
     Wikisource's label of the scan and is cited as a printed page only after it is checked. 380 and 1754 are
     wikitext without page marks: one page each (`pages/0001.txt`), cited by the number of the paragraph, links
     and templates stripped before the index. The text of 1754 ends at paragraph 9 ("Decides to remain seized of
     the matter"); what follows in the file is a note on a report, is not part of the resolution, is left out of
     the page text and is never quoted as the Council's words. The source record of each says that the text is a
     transcription of Wikisource at the fixed revision that the manifest gives.
   - Two articles of PLOS ONE on the Middle Stone Age, CC BY 4.0 (`harvest_manifest-requests.jsonl`): sources of
     the deep-time chapter, on the documents shelf as open articles.
   - `thumb.wikimedia.org` is open for the 1,080 lines: the host has no robots.txt of its own, and the addresses
     came from the API of Commons. `schema/closed-sites.json` does not name it; the guard gets one row for this
     host with that reason.
   - Natural Earth from the project's Git repository (`places/natural-earth-git/`, seven layers) replaces the old
     six files, which stay unused. The locator map may use it.
   - The river lines cut from the extract (`places/osm/morocco-rivers.geojson`) are withdrawn and are not used. Version 1 draws the four
     rivers of Natural Earth. `places/osm/morocco-rivers-overpass.geojson` (nine rivers, through Overpass) is used only after the founder has
     confirmed the rule on published APIs in this museum's chat (work order 14, rule 15).
   - al-Thurayya from its Git repository (`places/al-thurayya-git/`, CC BY 4.0 for the data) replaces the
     codeload archive: work order 14 uses it for the medieval routes. It gives no source for a single route, so a road gets a
     page only when a book names it too.
   - The licence pages are in `datasets/licences/`. The credit of the height model quotes the provider's own
     page; the years are not stated by the museum until that page states them.
   - Not coming: the two Internet Archive books (lending only; cited by link) and the pictures of Minneapolis.
   - The repository's copies of `scripts/`, `manifests/`, `catalogue/` and `sources-raw/` stay, are not edited
     again and are never imported from; the ground work refreshes them once, at FINAL. The book lists that
     `tools/ingest/library_export.py` reads are read from the drive's `scripts/countries/`.
   - The Overpass answer stays the museum's own: a line in the museum's source list (ODbL, with credit).
