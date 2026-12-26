# Open points of the first nine work orders

Written on 26 December 2026 with the drafts 00 to 05 and 07 to 09. Each point is one that no document decides, or that two
documents decide in two ways. Nothing here is decided by the drafter. "Leans" says which way the documents point, and where.
Every count was printed by a tool on that day. When a point is answered, write the answer into the work order and into the
document that should have held it, and take the point out of this list.

## Work order 00 · Import the new lines

**00-1 · The tools do not exist yet.** `import:plan`, `import:new`, `schema/imports.json`, `schema/gone.json`, `data/_imports/`
and the check `imports` are a design; the branch `phase-a-imports` is not on GitHub. The order cannot be tried.
- a. Read the order again against the tools after that branch is merged (an hour of a helper). b. Give it out as it is.
- Leans to a: `README.md` says that a work order leaves nothing open.

**00-2 · The fixed order of the ingest stands in three forms.** `import:new` has to hold one.
- `README.md`: base, places, islam-museum, wikidata, objects, commons, roads, library. `19-source-shapes.md`, section 1.6: the
  same with `ancient` after wikidata and `documents` at the end. `05-ingest.md`, section 7, on `phase-a-im`: wikidata comes before
  islam-museum, and both run twice for the joins.
- a. The form of document 19, with "islam-museum, wikidata" run as a pair, twice. b. The form of `05-ingest.md`, with `ancient` and
  `documents` added. Cost of either: one line in each document, and one list in code that all name.
- Leans to b for the pair, because the built tool needs it; to 19 for the rest.

**00-3 · A new line that no document gives a use.** The ground work can answer with files that `19-source-shapes.md` does not
name. The plan would name no tool for them.
- a. The plan prints "no tool" lines, and the work goes on without them. b. The run stops until document 19 has a row.
- Leans to a: document 19 says "the work goes on"; but it has no word on such lines.

**00-4 · Where the licence class comes from.** Three places say three things. `04-architecture.md`, section 5, `01-pitfalls.md`, F4, and
the commission: from `harvest_manifest.classified.jsonl`. `19-source-shapes.md`, last section, point 3: that file is not read. The code
(`normaliseLicence` in `tools/ingest/lib/licence.ts`): from the licence sentence of the line. Run over the live lines, the code gives a
class to all but 396. 329 of these are pictures of Commons with the "Licence Ouverte", which the manifest calls `cc-by`. The three
resolutions from Wikisource become `read-only` by the code and are `official-cite` in the manifest.
- a. The code's rule stands, with the missing sentences added, and the two old documents are changed. b. The class of the line
  wins where there is one (1,719 live lines have none).
- Leans to a: it is what is built and tested. It touches work orders 09 and 11 most.

## Work order 01 · Villages and douars

**01-1 · There are no shapes of the communes.** `plan.md`, section 4b, says that villages get their commune "with the boundaries of
the communes from OpenStreetMap as shapes". The Overpass answer in the work folder has the relations without geometry.
- a. No shapes: the commune comes from the list and from Wikidata's parents (31,260 of 56,157 entities reach one). b. A
  message to `ground-work` for the shapes; the order waits or runs twice.
- Leans to a: `19-source-shapes.md`, section 2, needs only commune and name; shapes would also test the positions.

**01-2 · A douar without an English label.** A page needs a label in English (`18-page-types.md`, section 2), and D59 allows no Latin
form of the museum's own. Of 1,356 entities that agree on commune and name and have a position, 1,121 have an English label.
- a. The others stay rows. b. The French label stands in, where there is one. c. A romanised name with the flag `romanised` of
  `schema/flags.json` ("the English name was romanised by the museum"), which contradicts D59.
- Leans to a.

**01-3 · Which two witnesses join a douar.** `19-source-shapes.md` says "joined by the commune and the name, with two
witnesses as in D56". The witnesses of D56 are made for units (code, name, count, position).
- a. Commune and name are the two witnesses: 17,214 joins, 17,018 of them with one row. b. A third is asked: the fraction (7,745) or
  the count. c. b only where two rows share a name.
- Leans to a by the words of document 19.

**01-4 · Split douars.** 8,477 rows have the kind "split". Two rows can be parts of one village.
- a. One row for each line of the census, as printed. b. Rows of one name in one commune are shown as one, with the sum.
- Leans to a: `start-from-the-list-that-adds-up.md`.

**01-5 · Two sources for the rows of a commune's page, and a flag that places may not have.** `briefs/pages.md`, point 10, builds the
rows from records with the flag `below-floor` and from `derived/villages/`. `schema/flags.json` does not allow `below-floor` on a place.
- a. Only the compact files. b. The flag is allowed on places, and 33,189 records enter `data/`.
- Leans to a: document 19 says "a douar is a row of its commune's page", and a record only with two facts.

**01-6 · The name of the shard,** and whether `villages` is a rule set of `places.ts` or a tool of its own in the fixed order.
- a. A rule set of `places.ts` (its head and `plan.md` say "rule set 3"). b. A new tool. Leans to a.

## Work order 02 · The records of islam.museum

**02-1 · Before or after the states.** `README.md` puts 02 "after Set 4" and 03 after 02. `05-ingest.md`, section 7 (`phase-a-im`), says
"The gazetteer and the states must be complete before the whole list runs". With one state and few persons most records name
nothing here: 2,427 of the list.
- a. Run 02 now and again after 03, 04 and 05 (cheap: the tool can be repeated). b. Move 02 behind 05; the people of
  Wikidata are then made first and joined later. c. Leave it, and accept few records.
- Leans to a. One line in the list of `README.md`.

**02-2 · Concepts as topics.** `19-source-shapes.md`, section 2: "`concept` `topic`". Section 3: a topic is "only a line of
`schema/topics.json` … No topic comes from a search". 69 published concepts are on the list.
- a. Only a concept that has a line in `schema/topics.json`. b. Every published concept that passes the rule of the link.
- Leans to neither. Under rule 3 of the order a concept needs a link to a place, state or person.

**02-3 · The checks on words read the text of islam.museum, or not.** The check `voice` (`phase-a-cards`) holds the museum's own words.
D73 forbids any change of an islam.museum text.
- a. `voice` passes by records with `own: "im"`. b. It reads them, and a record that fails is left out. c. It prints them as a
  report for islam.museum.
- Leans to a with c: D73, point 1.

## Work order 03 · States and dynasties

**03-1 · Foreign powers.** France, Spain, Portugal, the Umayyads, Cordoba and others ruled a part of the ground for some years.
Read by the letter, "its territory lay in the frame of the map" lets each in as a state.
- a. A record only for the state on this ground (`French protectorate in Morocco`, Q907234), and the power is a fact. b. A row of
  `others` with its tie for each. c. b only for those whose rulers the museum names.
- Leans to b: the field `about` of `schema/states.json` describes `others` as "states and ruling houses abroad".

**03-2 · Which entity is the state.** Dynasty and state are often two entities: Q199688 and Q10406562 (Almohads); Q1129036,
Q131429368, Q12183875 and Q86613415 ('Alawi). The label that `schema/record-fixes.json` gives the Marinids shows the way for one.
- a. The entity typed as a state gives the record; the dynasty gives a group (work order 06). b. One record for both, with the second
  id as a fact.
- Leans to a: `briefs/wikidata-classes.md`, point 4, makes "the state and its house two records with a link". The choice for the
  'Alawi state needs the builder in any case.

**03-3 · The printed list.** `19-source-shapes.md`, section 3, asks for Bosworth's *New Islamic Dynasties* "where the library has it". The
library's 829 records do not name it. The second road, "the chronicle that the state's account cites", needs the accounts, and
those are work order 16.
- a. The builder names one book of the library for each state now. b. The page says "not yet compared with a printed list" until 16.
  c. A message to `ground-work` for a list that may be read and cited.
- Leans to none. Without an answer no page can say that a list is complete.

**03-4 · Western Sahara in the list of states.** Q689837 (Spanish Sahara) and Q6250 (Western Sahara) are among the 123. Whether each
is a state, a land or a place, and its one line, is a matter for the frames.
- a. Neither is a state record; `gaps.json` gives the reason. b. Spanish Sahara is a state of the kind `colony` with its years and the
  flag. Leans to b for the first (the kind exists); the handoff, section 7, point 3, gives every doubt here to the builder.

## Work order 04 · People

**04-1 · "Active in".** `19-source-shapes.md`, section 3, keeps a person "active in a place of the museum". No statement is named.
- a. Work location (P937). b. P937 and residence (P551). c. Only with years. Cost: P551 brings many people who passed through.
- Leans to none.

**04-2 · Living people.** `frames.md`, frame 7: a public office, a published work, "or a record in sport or the arts".
`19-source-shapes.md`, section 3: "only with a public office or a published work". D47 wants 800 living people at launch, from a list
where 919 have no death and were born in 1915 or later.
- a. Frame 7 holds. b. Document 19 holds, and the floor of D47 is lowered with a reason.
- Leans to a: the frames bind every text, and the floor of D47 was counted with athletes and artists in the list.

**04-3 · The floor of a page has two forms.** `18-page-types.md`, section 2: three or more sourced facts or links of different kinds.
`plan.md`, T6, and `schema/flags.json`: two or more connections, or fewer than two is below. `16` and the graph follow the floor.
- a. Document 18, and the two others are changed. b. T6. Cost: a leaves more people without a page.
- Leans to a: 18 is the newer, and `briefs/wikidata-classes.md`, point 7, builds it.

**04-4 · The stop at 2,000 records.** `briefs/wikidata-classes.md` stops a rule that brings more than 2,000 records of one class. That
was for phase A. The orders 04 and 05 are the bulk runs.
- a. No number: the trial list is read, then written. b. A new number for each class. c. The stop stays, and the builder looks.
- Leans to none. It holds for work order 05 too.

## Work order 05 · Monuments and sites

**05-1 · The licence of data.gov.ma.** The manifest's string says "adapted from the ODbL (attribution, share-alike, keep open)"; its
class is `cc-by`, which has no share-alike.
- a. The class `odbl`, with the lists kept as a layer of their own. b. `cc-by` as it is. c. `read-only`: only facts, cited.
- Leans to a: the museum's own code reads the sentence as `odbl` today. Joining its facts into the records then needs the builder's
  word on the share-alike.

**05-2 · The tool for the official lists.** No document names it, its place in the fixed order, or what reads a `.doc`. The ground work
used `textutil` of macOS, so CI could not repeat it.
- a. A Python step on the Mac writes one JSON file into the work folder (as `census_export.py` does), and a tool after `wikidata`
  reads it. b. Rows by hand in `schema/`. Leans to a.

**05-3 · A protected site has only an Arabic name.** A record needs an English label, and D59 allows no Latin form of the museum's own.
More than 600 rows are concerned, less those that join.
- a. Unjoined rows are no records: only rows on the province's page, in Arabic. b. A label of kind and place ("Protected site in
  Safi"), which T8 forbids as a placeholder when it repeats. c. An English label written and read by a person for each.
- Leans to c or a; document 19 wants a record for each. This one blocks the second half of the order.

**05-4 · The words for the two kinds of protection.** الترتيب and التقييد need fixed English words. No source on the drive was found that
gives them.
- a. "classified" and "registered", confirmed from a text of the law that the library holds. b. The Arabic word with a plain sentence.
- Leans to none.

**05-5 · Moroccan protection south of the parallel.** "Protected by Morocco's law on monuments" is fixed; whether the sentence stands
alone on a site in Western Sahara is not.
- a. The same sentence, with the standing note. b. A form that names the act and its date ("listed by a Moroccan decree of …").
- Leans to b (D43, and `frames.md`, section 1: a report). The builder decides.

**05-6 · Medina, mellah, kasbah and ksar: place or monument.** The four kinds stand in both classes (`schema/kinds.json`). D49 makes a
"Medina of …" a place. A kasbah that is one fort is a monument.
- a. A lived-in quarter or village is a place, a single building a monument; the type of the source decides. b. Always a place.
- Leans to a by D49; the table of types has no row for these four.

**05-7 · How many examples a door needs.** T4 asks for an account of each door, and a show needs three examples with a picture
(`briefs/pages.md`, point 3). No floor of examples is written.
- a. Three for each door. b. No floor; the numbers are printed. Leans to none.

## Work order 07 · Ancient places and inscriptions

**07-1 · Types of Pleiades to kinds.** The 329 places have about fifty feature types. `19-source-shapes.md`, section 2, and
`04-architecture.md`, section 4b, name the kind `fort`; `schema/kinds.json` has none (it has `fortress`, class `monument`). 27 are "fort".
Rivers (22), roads (22), peoples (17) and labels (19) are no places in the museum's sense.
- a. A new kind `fort` of the class `place`. b. `ancient-place` for all that has no better kind, with the type as a fact. c. Forts,
  villas and baths as monuments. Cost: a and c change the schema or the class; b changes nothing.
- Leans to a by the two documents. The table of the other types has to be written in any case.

**07-2 · The parent of an ancient place.** Pleiades names no commune, and there are no shapes (01-1).
- a. Only `near` the closest seat, and no `located_in`. b. `located_in` the commune of the closest seat (a guess). Leans to a.

**07-3 · Places of the frame that are not in Morocco.** The frame is a tool for drawing (D53). 68 of the 329 lie north of 35.95°, near
or beyond the Strait; 48 lie east of 1.7° west; some of these are in Spain and Algeria.
- a. Keep all, with the flag `outside` of frame 3. b. Keep only what a source ties to Tingitana or to a place of the museum.
- Leans to a by the words of document 19, to b by the rule of the tie. The flag `outside` is not in `schema/flags.json`, which has
  `off-map` for another thing.

**07-4 · Wrong Pleiades ids in the Heidelberg table.** 30 of the 268 rows with an id: Sala 22 (866051, a Sala of another map;
Morocco's is 275696), Lixus 4 (275667, the river; the town is 275666), Tamuda 4 (275733, the river; the town is 275732).
- a. Three rows in `schema/record-fixes.json` (`pleiadesOf` exists) with this evidence. b. Follow the id, and be wrong.
- Leans to a. It needs the builder's yes, because document 19 says "through its Pleiades id".

**07-5 · Inscriptions without a usable id.** 25 rows have none: 5 from Ceuta, 4 of Zili (Dchar Jdid), the others mostly with a modern
name only; 3 of these 25 have no place at all. 4 more (Oppidum Novum 3, Gilda 1) have an id without a point.
- a. `found_at` by the modern name when it is one place of the museum, read by hand. b. No `found_at`; the name is a fact and the tie
  is "Found in Morocco". Leans to a for the named ones: 29 rows can be read one by one.

**07-6 · German words, and the keeping place.** Material, type and keeping place are in German; 51 rows have a keeping place, some of
them a spot on the site. No table of words exists.
- a. A table in `schema/values.json`, read by a person. b. The German word, tagged. Leans to a.

**07-7 · Latin and Punic names.** `05-ingest.md`, section 2, row 13: "Decide the same for Punic, Libyco-Berber and Latin names".
- a. Variants with their language. b. Native names. Leans to a, as the sister museum's rule does.

## Work order 08 · The library

**08-1 · "The museum's index".** `README.md` says "from its index into the museum's". `10-library-and-citations.md` and the tools know one
index, the ground work's `books.sqlite`, which they read on the drive. 141 of 205 folders with text are not in it, and
`scripts/index_ocr.py`, which would load them, is the ground work's.
- a. One index; the museum asks the ground work to run its index step, and exports again. b. The museum keeps a copy in its work
  folder and loads the new folders into it with a tool of its own.
- Leans to a (`HARVEST-STATUS.md`: the ground work keeps `index/`). Until this is answered the order can add no page.

**08-2 · Where a look at a title page is written.** No document has a shape for it.
- a. Rows of `schema/library-books.json` for what is wrong, and one new list `seen` (record, volume, day, what the page says). b. Facts
  on the record. c. Only the pull request. Cost: a is one field in a schema file. Leans to a.

**08-3 · Which scans are looked at.** `README.md` says "title pages"; document 19 says "each title page". There are 829 records and
1,037 scans, on a slow disk.
- a. All. b. The books that an account cites, and those without an author, a year or a sure year; the rest later. Leans to a by the
  words of 19.

**08-4 · Two link-only articles whose list comes from a closed host.** `19-source-shapes.md`, section 2, makes PMC11531600 and
PMC8478944 "a link in a source record". The manifest line of `articles/pmc/_link_only.json` has the address `europepmc.org`, a closed
host, so the line is not live.
- a. Leave them out, with a row in `gaps.json`. b. A new source for the two titles by a message to `ground-work`. Leans to a (D63).

**08-5 · The other papers of the documents shelf.** Document 19 gives constitutions and treaties (20 lines: `read-only` 17, `pd` 2,
`us-gov` 1), 20 articles and the census reports to work order 08. The list `schema/documents.json` takes files under
`documents/official/` only, and the index step reads page texts from the drive, where the museum may not write.
- a. The shelf learns a second root (the file where it lies, the page texts in the work folder). b. The ground work puts the files on
  the shelf. c. They become plain source records with a link and no pages, so no page of them can be cited.
- Leans to a; it is a change of a tool of phase A. For the class `read-only` against `official-cite` of the same kind of text, the
  builder has to say which holds.

## Work order 09 · Requests and research data

**09-1 · The 24 research datasets.** `19-source-shapes.md`, section 5, says "Decided item by item in work order 09, from the list";
no document holds an answer. For each: a. use it as named here; b. cite it by link only; c. not used, one row in `gaps.json`. No
document leans, except where a word says so.

| Item (folder under `datasets/`) | Licence | What a use would be |
|---|---|---|
| `zenodo/arab-andalusian-metadata` | CC BY 4.0 | a source for the topic of Andalusi music |
| `zenodo/eastern-rif-medieval-archaeology` | CC BY 4.0 | an article (Spanish) on the shelf; sites of the eastern Rif |
| `zenodo/irhoud-11-mandible-3d` | CC BY-SA 4.0 | a model of human remains: frame 5; `plan.md`, section 4a, plans no 3D tool, "no open 3D data of Morocco" was found |
| `zenodo/medafricarbon` | CC BY 4.0 | dated sites, about 9600 to 700 BC, for deep time |
| `zenodo/times-mage-energy-scenarios` | CC BY 4.0 | energy scenarios; no page type shows them |
| `mendeley/arekmane-shoreline-1984-2024` | CC BY 4.0 | pictures of a coast |
| `mendeley/avo-airdb-uav` | CC BY 4.0 | metadata only; the data are not on the drive |
| `mendeley/casablanca-real-estate-heritage-survey` | CC BY 4.0 | answers of 50 architects: living people |
| `mendeley/casablanca-traffic` | CC BY 4.0 | figures of 22 communes |
| `mendeley/hassani-folktale-asmaimee-enda` | CC BY 4.0 | a tale with its translation: a work, or a source on Hassani letters; touches the Sahara |
| `mendeley/moroccan-seismic-activity` | CC BY 4.0 | quakes from 1909 to 2024; the USGS is the named source for the two events |
| `mendeley/moroccan-video-its` | CC BY 4.0 | street videos: living people may be seen |
| `mendeley/morocco-equity-risk-2015-2024` | CC BY 4.0 | market figures; no page type |
| `mendeley/morocco-processed-food-nutrition` | CC BY 4.0 | food labels; no page type |
| `mendeley/morocco-regional-indicators` | CC BY 4.0 | figures by region; the World Bank is the named source for figures |
| `mendeley/morocco-unit-labour-costs` | CC BY 4.0 | labour costs; no page type |
| `mendeley/northern-morocco-students-sport` | CC BY 4.0 | measures of pupils of 11 to 19: children |
| `mendeley/oasis-household-survey-2026` | CC BY 4.0 | a survey of households: living people |
| `mendeley/souss-massa-agrometeorology` | CC BY 4.0 | weather in an orchard; no page type |
| `mendeley/western-high-atlas-paleomaps` | CC BY 4.0 | a map figure for deep time |
| `huggingface/amawal` | CC BY 4.0 | a word list Amazigh, French, Arabic: a source for words (door words, 05) if its own source is named |
| `huggingface/commonvoice-tamazight-zgh` | CC0 | voices of living people |
| `huggingface/darijacs-asr-eval` | CC BY 4.0 | voices of living people |
| `huggingface/tashelhit-tifinagh-latin-tatoeba` | CC BY 2.0 | sentences in two scripts: examples for "Three scripts" |

**09-2 · Two articles are on the drive twice.** The PLOS files asked for by request (`articles/plos/`) are the works PMC6169849 and
PMC5031315 of `articles/pmc/`, both with a PDF. a. Cite the PMC copy, which has pages. b. Cite the PLOS copy (XML, no pages). Leans to
none: point 5 of document 19 names the request's files only.

**09-3 · Articles on the documents shelf.** Document 19 puts articles on it as the kind `article`; the shelf's list and record know the
kind `document` only, and an XML has no pages. a. The shelf learns articles with their PDF (with 08-5). b. A book-like record in the
library shard. Leans to a.

**09-4 · Where the page texts of the three resolutions go.** The shelf reads `pages/0001.txt` from the drive. The files of Wikisource lie
loose in `documents/official/wikisource/`, and nothing may be written there.
- a. The museum's page texts go to `$MUSEUM_WORK`, and the tool looks there second. b. The ground work makes them, by the rule of
  document 19. Leans to none: point 5 gives the rule and not the place.

## Contradictions between documents

Those that are open points above: the order of the tools (00-2); the source of the licence class (00-4); 02 before the states
(02-1); concepts and topics (02-2); living people (04-2); the floor (04-3); the kind `fort` (07-1); the index (08-1); Latin labels, D59
against the flag `romanised` (01-2). The others:

| No. | One place | The other place |
|---|---|---|
| C1 | `README.md` and `19-source-shapes.md`, last section, point 1: a missing source is one line in `harvest-requests/morocco.md` | `HANDOFF-PHASE-B.md`, sections 4 and 4a: it is a message to `ground-work` |
| C2 | `19-source-shapes.md` has two sections with the number 4 ("Pictures"; "Who harvests") | `README.md` and the handoff cite "section 4" |
| C3 | `19-source-shapes.md`, last section: gone addresses stand in a new `schema/gone.json` | `schema/former.json` on `main` has a list `gone` for the same thing, with one row, read by the check `addresses` |
| C4 | `19-source-shapes.md`, section 2: "the 1,080 lines of `thumb.wikimedia.org` are not used" | the same document, last section, point 5: the host is open |
| C5 | `19-source-shapes.md`, section 5: Natural Earth and al-Thurayya are "not used in version 1" until an answer | the same, last section, point 5: both are answered and used |
| C6 | `04-architecture.md`, sections 4e and 5: places are joined to the gazetteer and checked with geoBoundaries | D56, D63 and `19-source-shapes.md`, section 5: neither is used |
| C7 | `19-source-shapes.md`, section 2: "Phase B: the OCR batches into the index"; `plan.md`, set 6 | the last section, point 1, and `HARVEST-STATUS.md`: the ground work reads and keeps the index |
| C8 | `frames.md`, frame 3: flags `spanish-city` and `outside` | `schema/flags.json`: neither exists |
| C9 | D7: a place with a position has a page | `19-source-shapes.md`, section 2: a douar needs a position and a second fact |
| C10 | `plan.md`, section 4a: no open 3D data of Morocco was found | `datasets/zenodo/irhoud-11-mandible-3d/` is on the drive, CC BY-SA |
| C11 | `19-source-shapes.md`, section 2: the lists of protected sites have "about 600 rows" | `harvest-leads.md` counts 606; with merged cells opened 611 rows have a site |
| C12 | `19-source-shapes.md`, section 2: documents, laws and articles are work order 08 | the same, last section, point 5, and `README.md`: what arrived by request is work order 09 |
| C13 | `README.md`: the working clone "on the internal disk"; the handoff names the folder | `plan.md`, section 1 and 4: a clone in the build image |
| C14 | `plan.md`, targets: the checks `scripts`, `browser`, `images`, `deterministic`, `coverage`, `claims`, `floor` | `tools/check/run.ts` on `main` has no check of these names (`images` excepted) |
| C15 | `19-source-shapes.md`, section 2: "two that are link-only are a link in a source record" | section 1, rule 1, and D63: nothing comes from a closed host (08-4) |
