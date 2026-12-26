# 05 · Ingest: the library, and what each later set must bring

State: 26 December 2026, Set 2. The ingest **library** (`tools/ingest/lib/`, 62 modules) is in the fork and adapted.
The ingest **tools** that read one source each (places, Wikidata, islam.museum, the objects of each collection, the
library, the pictures) were set aside with decision D21; Sets 3 to 7 write this museum's own on top of the library.
This document says what the library gives, what was taken out of it, which lists are empty, and what each set must
fill. Sets 3 to 7 extend it with the tools, the run order and the samples that were read.

A helper adapted the library on 26 December. Its hand-over, with one line for each test file, is kept outside git
at `/Volumes/morocco-build/notes/ingest-handover/` together with the lists of rows that were removed. The same
lists follow from a comparison with the reference clone (`/Volumes/morocco-build/ref/egypt-museum`, read only).

## 1. What the library gives

| Part | Modules | What it does |
|---|---|---|
| Records | `types`, `jsonl`, `slug`, `registry`, `formerids`, `textids`, `paths`, `rawcache`, `manifest`, `tar` | The shape of a record, the canonical line, ids and their history, where the harvest is, the manifest of kept files |
| The country | `country`, `belong`, `states`, `gaps`, `leftout`, `notable`, `rank` | What ties a person or a thing to Morocco; what is left out and why; the rank of a record |
| Time | `chronology`, `early-years`, `later-date`, `object-date`, `hijri-text`, `rule`, `resolve` (rulers) | Chapters, the first dated year (D42), dates of objects, statements of rule |
| Names | `placenames`, `plain-names`, `english-titles`, `house-style`, `sentence`, `tifinagh`, `tellapart`, `labelonly`, `names-guard` | Names in three scripts, one house style, records that share a label, names that are an insult |
| People | `living`, `kinship`, `ties`, `odd-facts`, `values`, `no-depiction`, `flags` | The guard of living persons, family ties with doubt, the words of an occupation, who is never shown |
| Things | `object-kind`, `object-importance`, `measures`, `example-of`, `holders`, `townfigures` | The kind of an object, sizes that a thing can have, the museum that holds it |
| Pictures | `commons-media`, `commons-places`, `pictures`, `picture-targets`, `plain-caption`, `media-review`, `licence` | Licences, captions, which record a picture belongs to, the review list |
| The library | `library`, `documents`, `book-authors`, `grams`, `formulas` | Source records of books and reports; the filter that keeps typed scripture out |
| Wikidata | `wd`, `im-version`, `fixes`, `geo` | Reading the stored entities; repairs of single records; coordinates |

The country comes from `site/config/site.json` through `country.ts`. No module names the country in its code.

## 2. Set aside, and the set that brings each back

Each row: what the sister museum's version asserted, and what this museum's version must assert.

| # | What | Comes back in | What it must do here |
|---|---|---|---|
| 1 | Named rulers that must and must not stand on the rulers page, and named neighbours on the steps (`tests/rulers.test.ts`) | 9 | The same for Morocco's rulers, once `schema/rulers.json` is filled |
| 2 | Facts of the tie rule: a union of two states with its years, an office with its years, the line of states (`schema/belong.json`, `schema/states.json`) | 5 | Morocco's unions, offices and line of states |
| 3 | The findspot resolver: site spellings, dig numbers, region boxes, the neighbour-country rule (`resolve.ts`, about 700 lines in the reference) | 7 | The closest statement wins; a village only when confirmed; two sites give no link; outside the country gives no link; a town is not its building |
| 4 | The hand table of rulers who are named on objects (`later-rulers.ts`, deleted) | 7, 9 | Rulers named on coins and objects, each with years |
| 5 | The list of gaps holds subjects that the museum once lacked (`tests/gaps.test.ts`) | 5 | `schema/gaps.json` covers `index/must-not-miss/` (target T1) |
| 6 | The reader of modern documents (`tools/library/modern-text.py`) and its rows | 6 | Port it; the index of the groundwork has no category for modern documents |
| 7 | Known cases of place words in picture titles (`schema/commons-places.json`) | 7 | Morocco's own cases |
| 8 | Rules of object kinds that this schema does not have | 7 | A rule when a kind is added to `schema/kinds.json` |
| 9 | Rows of the record-fixes table that forbid a picture | 7 | The same assertion on Morocco's rows |
| 10 | A citation of a page of a part names the part, through `prose` | 6 | The same when `schema/source-parts.json` has a row; `prose` must take a table |
| 11 | The matcher of "In the library" (`tools/ingest/library-matches.py`, its tests) | 6 | One hit for each book, at most 8 hits, one edition of a work, a book cannot name what is younger, a shared name counts only near its district |
| 12 | Statements of area that Wikidata has wrong, by entity id (`measures.ts`, `WRONG`) | 5 | Morocco's rows after a review of the records |
| 13 | A name in an ancient language written in Latin letters is a variant, not a native name (`values.ts`) | 5 | Decide the same for Punic, Libyco-Berber and Latin names |
| 14 | Subjects that an object is an example of (`example-of.ts`; `tiraz` stays) | 7 | A subject when the museum has its page and its objects |
| 15 | A journal whose title is also the title of books (`library.ts`, `isPeriodical`) | 6 | The same rule for a journal of this library |

Dropped, with no equal here: the assertion on a numbered dynasty; the land-survey unit of the sister country.

## 3. Lists that are empty or cut, and what fills them

| List | State | Filled in |
|---|---|---|
| `schema/belong.json` | `country` is Q1028 "Morocco"; `words` is one pattern; all hand rows empty | 5 |
| `schema/living.json` | movements and lines empty; the word lists kept, without the sister country's words | 5, after a review of the persons |
| `schema/commons-places.json` | `home` and `elsewhere` empty | 7 |
| `schema/wikidata-types.json` | `map` 233 rows, `skip` 38; `named`, `out`, `same` empty | 4, 5 |
| `schema/values.json` | the reading of the sister museum's harvest, without 53 values that named its field | 5 reads Morocco's values; a value that no list holds stops the ingest |
| `schema/no-depiction.json` | `entities` has ten persons by Wikidata id; `records` empty | 5 |
| `schema/caution.json`, `schema/names-guard.json` (`reviewed`, `wrong`) | empty: they named records of the sister museum; the guards are stricter for it | 5 |
| `schema/rulers.json` | every list empty; the mark of an approximate date is kept | 9 |
| `schema/start-objects.json` | no group | 7 |
| `schema/source-parts.json`, `schema/library-books.json`, `tools/library/modern-documents.json` | empty | 6 |
| `tools/cite/variants.json` | 7 rows that both libraries share; each older form is on 5 pages or more of this index | 6 adds Morocco's spellings by the same rule |
| `tools/cite/find.py`, `CATEGORIES` | empty: the search looks in the whole index | 6 |

## 4. Identifiers

Read back with the English label from `index/wikidata/compact.jsonl.gz` on 25 and 26 December: Q1028 "Morocco";
Q423772 "Uqba ibn Nafi"; the thirteen type rows that were added (Q845643 "region of Morocco", Q15629582 "province of
Morocco", Q15623950 "prefecture of Morocco", Q23019196 "circle of Morocco", Q2989400 "commune of Morocco", Q3327862
"urban commune of Morocco", Q17318027 "rural commune of Morocco", Q23925393 "douar in Morocco", Q389984 "agadir",
Q22342153 "Moroccan parliamentary election", Q25383554 "Population census of Morocco", Q20390905 "ministry of
Morocco", Q12208534 "Cabinet of Morocco").

Read back from the Wikidata API (`wbgetentities`, English label) on 26 December, because the stored copy has no
entity for them: Q5727902 "circa"; the values of the no-depiction statements (Q42857 "prophet", Q168827 "prophet of
Islam", Q188711 "companions of the Prophet", Q20643955 "human biblical figure", Q12405827 "biblical character"); the
units of `measures.ts` and `wd.ts` (Q11573 "metre", Q174728 "centimetre", Q174789 "millimetre", Q828224 "kilometre",
Q3710 "foot", Q218593 "inch", Q25343 "square metre", Q712226 "square kilometre", Q35852 "hectare", Q232291 "square
mile"); the nine persons added to the hand list of `schema/no-depiction.json`.

Not yet read back: the labels of the 233 kept rows of `schema/wikidata-types.json`. Each id is a value of
`instance_of` in the stored copy; the labels are the sister museum's. **Set 5 harvests the labels of every id that a
schema list names** into `wikidata/labels/` of the harvest, with a manifest line for each file; `wd.ts` reads that
folder, and the tests `leftout` and `calendar` then compare every label.

## 5. Open points for the sets

- **Set 5.** The stored copy names statements by words (`part_of`, `occupation`, `instance_of`); `wdMarks` in
  `no-depiction.ts` reads P-ids (P361, P106, P31). The Wikidata tool must map them, or no statement gives the flag.
  Review every person before 750 CE for the flag `no-depiction`; in doubt, flag.
- **Set 5.** `leftout.ts`: a person needs an English, Arabic or Moroccan Arabic article. Decide whether a French
  article counts; much of the scholarship on Morocco is French.
- **Sets 4 and 5.** Frequent types with no row in `schema/wikidata-types.json`: Q123945716 "public primary school
  in Morocco" (7,823 items), Q28912853 "fraction of Morocco" (3,447), Q121614922 "Moroccan public institution",
  Q28716292 "former region of Morocco", Q23925390 "centre", Q1331767 "Mellah" (a place and a door of this museum).
  Caravanserai is `monument/funduq`, port is `monument/harbour`, fortification and citadel are `monument/fortress`.
- **Set 4.** `placenames.ts`, `namesAUnit`: the unit words must come from the labels of Morocco's unit types.
- **Set 7.** `normaliseLicence` never returns `us-gov`, `no-known-restrictions` or `withdrawn`, which
  `schema/licences.json` has; the manifest has a class `pdm` of its own. `plain-caption.ts` and `site/lib/pictext.ts`
  hold collection marks of the sister museum's pictures; add the marks of Morocco's.
- **Set 6.** `tools/library/ocr-queue.py`: the default OCR script is the path that the groundwork uses; check that
  it takes `--lang`. `library.ts`, `PERIODICALS`, still lists journals of the sister museum's field.
- **Floors behind a wait** (D22, D24): `steps > 250` (rulers), `living > 1000`, `titles.length > 250`,
  `readLeads().length > 0`. Each is set again from Morocco's measured data when its test turns on.
- **Lines that keep a word of the sister museum, each with `residue-ok` and its reason:** five patterns in
  `flags.ts` (scenes of a prophet in art; taking them out would change what the depiction rule finds), the list
  `LOCAL_PD` in `commons-media.ts` (countries whose law alone is no ground for a copy), the salt of the hashes in
  `names-guard.ts` (another salt needs every word again, and no file holds the words).

## 6. The tools of the thin slice, and the order to run them

Each tool reads the work folder and writes shards under `data/`. No tool needs the harvest drive, except the first
one and the export of islam.museum (step 5). A second run writes the same bytes.

| Order | Command | Reads | Writes |
|---|---|---|---|
| 1 | `node tools/ingest/wikidata-compact.ts` | `wikidata/entities`, `wikidata/entities-extra` of the harvest | `$MUSEUM_WORK/wd/compact.jsonl` and three small lists |
| 2 | `node tools/ingest/base.ts` | `schema/periods.json`, `lands.json`, `doors.json` | chapters, lands, doors, the first sources |
| 3 | `node tools/ingest/places.ts --land fez-meknes-sais` | the compact file, `schema/lands.json` | `data/place/wikidata-places-NN.jsonl` |
| 4 | `node tools/ingest/wikidata.ts` | the compact file, the place records, `schema/states.json`, `rulers.json` | states, people, monuments |
| 5 | `python3 -I tools/ingest/im_export.py` | `existing-museum/morocco-records.jsonl` of the harvest, the local clone of islam.museum (read only) | `$MUSEUM_WORK/im/`: `records.jsonl`, `targets.jsonl`, `meta.json` |
| 6 | `node tools/ingest/islam-museum.ts` | that copy, the records of steps 2 to 4, `$MUSEUM_WORK/im/joins/`, the compact file | `data/<class>/im-NN.jsonl`, `$MUSEUM_WORK/im/report.json` |
| 7 | step 4, then step 6, once more | the same | the record that another tool made of a thing of islam.museum leaves `data/` |
| 8 | `node tools/ingest/library.ts` (after `tools/ingest/library_export.py`, see `10-library-and-citations.md`) | the export of the library | `data/source/library-NN.jsonl` |
| 9 | `node tools/ingest/documents.ts` | `schema/documents.json` | `data/source/documents-00.jsonl` |
| 10 | `uv run tools/maps/build_locator.py --raw … --work …` | Natural Earth, the heights | `site/static/map-land.svg` |

The compact file (step 1) keeps the property ids (`P31`, `P131`), the labels in eleven more languages (`l`), the
links to five wikis and the day of the last change. On 26 December 2026 it held 176,493 entities; the hard block
dropped 11.

**What `places.ts` does (rule set 1).**

- It writes all 12 regions and all 75 provinces and prefectures, whatever land is named. Below the province it
  reads only the lands named with `--land`. Set 4 reads all of them.
- The region of a province is its parent of today: a statement with an end date is not followed.
- A place belongs to the province that the chain of its parents reaches. A parent may be no place of the museum
  (a fraction, a cercle); the chain passes through it.
- Kinds: see D49. Kept below the province in this rule set: commune, city, town, ancient city, quarter, settlement,
  former settlement, oasis, medina, mellah, kasbah. A douar, a cercle, a mountain, a cave, a river, a reservoir
  and a protected area wait for the gazetteer (Set 4), which knows more of them and names them better.
- The label is the English label of the source without the words that only say where the place lies
  (`lib/place-label.ts`): "Ajdir Province de Taza" gives "Ajdir". Words after a comma or in brackets go only when
  they name a unit of the place.
- Names: Arabic; Tifinagh only when every letter is in the IRCAM alphabet; French when it differs from the label.
  An Arabic name that two communes of one province share is shown on neither: one of the two is wrong.
- Two entities for one commune (same label, same province): the one with more wiki links stays.
- The position is checked against the frame (`lib/frame.ts`, D53). The tool stops on a position with latitude and
  longitude in the wrong order.
- The population is a fact with its year. The line under the name is built from statements (D51).
- The tool ends with a count of every reason for which it left a place out.

**Read after the first run (26 December 2026).** 204 places: 12 regions, 62 provinces, 13 prefectures, 4 cities,
18 towns, 91 communes, 4 others. Samples read: a region, two provinces, Fez, Meknes, Volubilis, the Mellah of Fez,
the Medina of Meknes, a rural commune, Ajdir. Faults found and put right: the letters "â" and "é" were taken out
of "Laâyoune" and "Drâa-Tafilalet" (D50); a city had no line under its name; the mellah and the medina were
"quarter" and "settlement".

**Open for Set 4.** 58,255 places of the compact file reach no province through their parents, and need the
boundary shapes (geoBoundaries ADM2 is on the drive). 2,101 douars and 17 cercles of the slice land wait for the
gazetteer. Three settlements and one commune have no English name. Volubilis lies "in Oualili", which is the
commune of the same ancient name: the page should say so in words.

**What `wikidata.ts` does (rule set 1).** The code of the rules is `lib/wd-slice.ts`; the tests are
`tests/wikidata-slice.test.ts`.

- A state is written only when `schema/states.json` lists it (`line`: id, Wikidata id, label, kind). The label of
  the list wins over the label of the source ("Marinid dynasty" is the house; the record is the state, "Marinid
  Sultanate"), and `schema/record-fixes.json` holds the reason. The first run lists one state.
- A ruler is a person with a statement of office (P39) that names the state as its jurisdiction (P1001), or that
  names the seat of the state inside the years of the state (`schema/rulers.json`, `jurisdictions`). A member of
  the house with no such statement gets no record in this rule set.
- The years of a rule are the years of the statement (P580, P582), never the years of the life. A rule that begins
  outside the life that the source gives is left out. An open statement ("from 1259") and the next statement of
  the same office over the same state ("from 1269 to 1286") are one rule, "from 1259 to 1286" (`joinOpenRules`).
- A birth and a death that contradict each other: the sharper date stays, and the tool says which one went.
- The chapter of a ruler is the chapter of the state when every year of the rule lies in it; chapters overlap
  where two states did (the first Marinid amir ruled while the Almohads held Marrakesh).
- A monument of the land is kept when its date lies in the years of the state, or when a ruler of the state founded
  or commissioned it. A date wholly outside the years, beside a ruler as founder, is left out: nobody knows which
  of the two is wrong. A monument with no date takes the chapter of the ruler who founded it.
- The line under the name is built from the statements: "Marinid sultan from 1286 to 1307, after Abu Yusuf Yaqub."
  "Madrasa in Fez, commissioned by Abu Inan Faris." No description of the source is copied (target T7, check `ledes`).
- An Arabic name whose regnal number differs from the number of the English label is not shown.
- The hard block and the list of people who are never shown run on every entity before a record is made.

**Read after the first run (26 December 2026).** One state, 22 rulers, 13 monuments of the land of Fez and Meknes.
All 22 lines and all 13 lines were read. Put right after the read: a rule given as two statements read as two
rules; three monuments with a founder and no date had no chapter. Known to be missing: the first four leaders of
the Banu Marin (their office names no jurisdiction in the source), the Marinid Tombs (no date and no founder in the
source), 280 monuments of the land with no date. The entity "Muhammad ben Yaqub" has two rules, 1358 and 1362 to
1366: Set 5 compares every list of rulers with a printed list before it is shown as complete.

## 7. The records of islam.museum

Decision D73 has the rules; `lib/im.ts` has the code, and `tests/im.test.ts` holds each rule.

**The copy.** `im_export.py` reads the 4,059 records of the list from the local clone at the commit `d61cb85f13d` of 23
December 2026, as git holds it. It writes nothing there and fetches nothing. The list names no commit: the groundwork
says "origin/main, 24 December 2026", which was this commit in the clone, and the tool stops unless every id, label and
status of the list is the one of the commit. It needs PyYAML, because the records are YAML. No other tool, check or test does.

**Which records.** The list does not say why a record touches Morocco: it has labels, a status and marks for text. So a
record is imported only when one of its own links names a place, a state or a person of this museum. Person, place,
object, event, work, group and source keep their class; building is `monument`, polity `state`, concept `topic`. Phase A
writes what lies, took place, was born, died or was buried in Fez or Meknes, or ruled the Marinid state. A source comes
with the record that cites it.

**The join.** The writer of the shards (`writeShards`) puts the record that another tool made of a thing of islam.museum
into `$MUSEUM_WORK/im/joins/` and not into `data/`. `islam-museum.ts` takes from there what it adds. That is why steps 4 and
6 run twice on a first build. When the id of the joined record was another, the tool stops and prints the row for
`former` in `schema/record-fixes.json`, so that the old address still leads to the page.

**The line under the name** is the first sentence of the text, when it is whole and has at most 300 letters. Else there
is no line, and the text stands alone. A locator in the text ("p. 285") is shown as islam.museum wrote it.

**The counts of the first run (26 December 2026), whole list:**

| | Records | By class |
|---|---|---|
| In the list | 4,059 | published 1,516, draft 2,543 |
| Of a class that is not imported | 1,032 | passage 794, exhibit 40, question 37, invention 32, job 29, course 23, media 20, quote 16, screen 14, journey 8, practice 8, listing 7, figure 4 |
| Sources | 450 | |
| Names a place, a state or a person of this museum | 150 | person 109, event 21, building 14, place 4, polity 1, work 1 |
| Names none of them | 2,427 | person 881, event 541, concept 423, work 225, place 152, building 86, group 66, polity 41, object 12 |
| In the set of phase A | 95 | person 67, building 14, event 14 |
| of these, a draft at islam.museum | 68 | person 43, building 13, event 12 |
| of these, with no English label | 1 | `person/ibn-al-khatib` |
| Written | 87 | person 23, event 2, building 1, and 61 sources |

By reason (a record can have more than one): located in Fez 12, in Meknes 2; took place in Fez 13, in Meknes 1; born in Fez 26,
in Meknes 1; died in Fez 38, in Meknes 3; buried in Fez 6, in Meknes 1; ruled the Marinid state 19.

**Read after the first run.** All 26 records were read. Four rulers are one record with the ruler of Wikidata. No pair
looked like one person and was not. No record of the set has words of the Qur'an, and none is of a person who is never
shown. Put right after the read: a first sentence that was cut in the middle stood as the line under the name; a
page number of islam.museum was called "of the scan"; "Born in Fez; died in Fez; buried in Fez" is one phrase now.

**Open for phase B.**

- 2,427 records name nothing of this museum. Most name a place that has no record yet ("Marrakesh", "Rabat", "Sijilmasa").
  The gazetteer and the states must be complete before the whole list runs.
- islam.museum gives Idris I a death in Meknes. This museum does not change it; islam.museum should look at it.
- The chapter of a person with no other record is the one ten years before the death. Idris I, who died in 791, falls into the
  chapter before his dynasty's for that reason.

## The hosts of the harvest and their robots.txt (read on 26 December 2026)

Decision D63 closes a host that says no. After it, the builder read the robots.txt of all 62 hosts that the
harvest manifest names (36,234 lines with an address on that day; the Commons job still adds lines), with the
harvest's own user agent, and judged each for all robots, for the harvest's name and for the agents of Claude. A
set reads the file of a host again before its tool is written.

| Host | Lines | What its robots.txt says | What follows |
|---|---|---|---|
| numismatics.org, images.numismatics.org | 2,050 | Names ClaudeBot, `Disallow: /` | Closed. The coins left Set 3 |
| ids.si.edu | 41 | Names a few search engines; `Disallow: /` for all others | Closed. The Smithsonian's open data (its bucket on AWS, no robots.txt) stays, without pictures |
| iiif.micr.io | 668 | Names ClaudeBot, Claude-Web and anthropic-ai, `Disallow: /` | Closed. The pictures of the Rijksmuseum are not used |
| api.wellcomecollection.org, iiif.wellcomecollection.org | 566 | The site above them names ClaudeBot (a row of the list since 24 December) | Closed with the site |
| europepmc.org | 1 | Names ClaudeBot, Claude-Web and anthropic-ai (a row of the list since 24 December) | Closed |
| download.geonames.org | 3 | `Disallow: /` for all robots | Closed. No record took anything from these files; the source record of GeoNames is gone. An id of GeoNames that Wikidata states stays an outward link |
| download.geofabrik.de | 1 | Allows `pyosmium`; for all others `Disallow: *.osm.pbf` | The extract of OpenStreetMap is such a file. Set 4 read it for the third witness of the places. **Open, see below** |
| github.com | 573 | `Disallow: /*/raw/` and `/*/archive/` for all robots | The harvest took files by such addresses. The same bytes are at `raw.githubusercontent.com` (no robots.txt) or come with `git clone`. No record of today uses them; a set that does fetches them again by an allowed road |
| www.wikidata.org | 354 | `Disallow: /w/` for all robots; `Allow: /wiki/Special:EntityData/` | The whole stored Wikidata came through `/w/api.php`. **Open, see below** |
| naciscdn.org, images-assets.nasa.gov | 182 | The request for robots.txt was refused (403) | Not used yet. Read again in Set 8 (Natural Earth) and Set 7 (NASA); a host that refuses the request is treated as closed until it answers |
| id.rijksmuseum.nl, media.artmuseum.princeton.edu | 997 | The request failed (400 and 500) | Not used yet. Read again in Set 7 |
| thumb.wikimedia.org, images.nasa.gov | 1,164 | Answer with a web page where the robots.txt should be | Not used yet. Read again in Set 7 |
| the other 45 hosts | 29,634 | Allow the harvest for all three names, or have no robots.txt | Used as before |

**What the audit leaves open (asked of the founder once; `plan.md`, section 5).** A robots.txt speaks to
crawlers. Some services close a path to all robots there and offer the same path to programs on their own pages.
The groundwork used four of them. The builder draws the line like this, until the founder says otherwise:

- *A published API with a policy for programs is an invitation.* The Action API of Wikidata (`/w/api.php`; the
  Wikimedia user-agent policy and the API etiquette say how a bot uses it) and the Overpass API of OpenStreetMap
  (its usage policy) are of this kind. The stored Wikidata stays. If the founder reads the letter of robots.txt
  as binding here too, the same entities are fetched again through `Special:EntityData`, which the robots.txt of
  Wikidata allows by name; a work order of phase B holds the steps.
- *A file path that robots.txt closes is closed.* The extract of Geofabrik (`*.osm.pbf`), the dump files of
  GeoNames and the `/raw/` and `/archive/` addresses of github.com are of this kind. Nothing in Set 3 comes from
  them. Set 4 read the administrative units of OpenStreetMap from the Geofabrik extract; before Set 4 merges,
  the same relations are fetched through the Overpass API. A file of a GitHub repository comes from
  `raw.githubusercontent.com` (no robots.txt) or with `git clone`.

### The harvest helper asks first

`fetch` of `scripts/common.py` asks `allowed` before every request and every redirect. A refusal raises
`PermissionError` with the reason. The rules, in this order:

- **a. A closed host is refused** (`schema/closed-sites.json`). Nothing changes that. So is an address that is not
  http or https or has no host, and one whose host holds `%` or whose path holds `.` or `..` segments.
- **b. A published API may be asked.** A row of `schema/api-roads.json` passes one host and one path prefix.
- **c. Else the robots.txt of the host decides.** It is read once per host and run, over https. No file (404, 410):
  the request may go. Another status, no answer, or a web page in its place: refused. A file: `*`, the name that
  the script sends and the five agents of Claude may all fetch the address, or it is refused.
- **d. A page that is only cited counts too.** Ask before you open it:
  `python3 -I scripts/common.py --may-fetch <url>` prints `yes` or `no: <reason>` and ends with 0 or 1.

Every request of a script in `scripts/`, of `tools/cite/fetch-cited.py` and of `tools/fonts/fetch-text.py` passes
this guard (`fetch`, `open_url`, `allowed` or `--may-fetch`), and `tests/harvest-guard.test.ts` fails on one that
does not.
