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
| 13 | A name in an ancient language written in Latin letters is a variant, not a native name (`values.ts`) | 5 | The same for Punic, Libyco-Berber and Latin names: a variant, with its language |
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
| `schema/source-parts.json`, `tools/library/modern-documents.json` | empty | 6 |
| `schema/library-books.json` | filled by work order 08: what the title pages say, the volumes looked at, the books that the matcher judges by hand | done |
| `tools/cite/variants.json` | 7 rows that both libraries share, and 59 of Morocco (work order 08); each older form is on 5 pages or more of this index | done |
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
- **Set 5.** `leftout.ts`: a person needs an English, Arabic or Moroccan Arabic article. Decided: a French
  article counts too, because much of the scholarship on Morocco is French. The rule of the tie still applies. Built: `hasArticle` in
  `tools/ingest/lib/leftout.ts`.
- **Sets 4 and 5.** Frequent types with no row in `schema/wikidata-types.json`. Decided: they get rows, and a type that makes no
  record is a row that is skipped with its reason. Built on 26 December 2026, in `map` and `skip`: Q123945716 "public primary school
  in Morocco" (7,823 items), Q28912853 "fraction of Morocco" (3,447), Q121614922 "Moroccan public institution",
  Q28716292 "former region of Morocco", Q23925390 "centre", Q1331767 "Mellah" (a place and a door of this museum).
  Caravanserai is `monument/funduq`, port is `monument/harbour`, fortification and citadel are `monument/fortress`.
- **Set 4.** `placenames.ts`, `namesAUnit`: the unit words must come from the labels of Morocco's unit types.
- **Set 7.** Settled: the strict reader returns `us-gov` and never copies "No known copyright restrictions" (`tools/ingest/lib/licence.ts`, D75,
  item 6). Open: `plain-caption.ts` and `site/lib/pictext.ts`
  hold collection marks of the sister museum's pictures; add the marks of Morocco's.
- **Set 6.** The museum runs no OCR: `tools/library/ocr-queue.py` and `ocr-vision.py` are not run (`19-source-shapes.md`, section 6,
  point 1). `library.ts`, `PERIODICALS`, still lists journals of the sister museum's field.
- **Floors behind a wait** (D22, D24): `steps > 250` (rulers), `living > 1000`, `titles.length > 250`,
  `readLeads().length > 0`. Each is set again from Morocco's measured data when its test turns on.
- **Lines that keep a word of the sister museum, each with `residue-ok` and its reason:** five patterns in
  `flags.ts` (scenes of a prophet in art; taking them out would change what the depiction rule finds), the list
  `LOCAL_PD` in `commons-media.ts` (countries whose law alone is no ground for a copy), the salt of the hashes in
  `names-guard.ts` (another salt needs every word again, and no file holds the words).

## 6. The tools of the thin slice, and the order to run them

The order of all tools is the list `order` of `schema/imports.json`. The steps below are those of the thin slice.

Each tool reads the work folder and writes shards under `data/`. Only steps 1, 3a, 4a, 6a, 6b, 7 and 9
need the harvest drive. Only the fetch of step 3b needs the network. A second run writes the same bytes.

| Order | Command | Reads | Writes |
|---|---|---|---|
| 1 | `node tools/ingest/wikidata-compact.ts` | `wikidata/entities`, `wikidata/entities-extra` of the harvest | `$MUSEUM_WORK/wd/compact.jsonl` and three small lists |
| 2 | `node tools/ingest/base.ts` | `schema/periods.json`, `lands.json`, `doors.json` | chapters, lands, doors, the first sources |
| 3a | `python3 -I tools/ingest/census_export.py` | the two lists of the census on the harvest drive | `$MUSEUM_WORK/census/units-2024.jsonl`, `douars-2024.jsonl` |
| 3b | `python3 -I tools/ingest/osm_admin_fetch.py --fetch`, once; then `python3 -I tools/ingest/osm_admin_export.py` | the Overpass API of OpenStreetMap, one query (D64); then the stored answer | `$MUSEUM_WORK/osm/overpass-admin.json` with its `.meta.json`; then `$MUSEUM_WORK/osm/admin-units.jsonl` |
| 3c | `node tools/ingest/places.ts` | the compact file, the two files above, `schema/lands.json` | `data/place/census-units-NN.jsonl`, `data/place/wikidata-places-NN.jsonl` |
| 4a | `python3 -I tools/ingest/im_export.py` | `existing-museum/morocco-records.jsonl` of the harvest, the local clone of islam.museum (read only) | `$MUSEUM_WORK/im/`: `records.jsonl`, `targets.jsonl`, `meta.json` |
| 4b | `node tools/ingest/islam-museum.ts` | that copy, the records that the other steps wrote, `$MUSEUM_WORK/im/joins/`, the compact file | `data/<class>/im-NN.jsonl`, `$MUSEUM_WORK/im/report.json` |
| 5 | `node tools/ingest/wikidata.ts` | the compact file, the place records, `schema/states.json`, `rulers.json` | states, people, monuments |
| 6 | step 4b, then step 5, once more, on a first build | the same | the record that another tool made of a thing of islam.museum leaves `data/` |
| 6a | `node tools/ingest/objects/run.ts` (one holder: `… run.ts met`; `node tools/ingest/objects/met.ts --list` prints each kept object with its rule) | `met-open-access/` of the harvest and its lines in the manifest, the place records, `schema/ties.json`, `holders.json`, `media-review/met.json` | `data/object/met-NN.jsonl`, `data/media/met-NN.jsonl` |
| 6b | `node tools/ingest/commons-media.ts`, then step 5 again | the pictures of Wikimedia Commons that a list names | `data/media/commons-NN.jsonl` |
| 6c | `node tools/ingest/pictures.ts --most 3 --total 3000` (a trial: `--trial <set>`; `13-media.md`, section 9) | the media records, the records with their statements P18 and P373, `sets` of `schema/commons-places.json`, `schema/picture-links.json`, the compact file | `derived/pictures/<class>.jsonl`, `$MUSEUM_WORK/pictures/links.json` |
| 7 | `node tools/ingest/library.ts` (after `tools/ingest/library_export.py`, see `10-library-and-citations.md`) | the export of the library | `data/source/library-NN.jsonl` |
| 8 | `node tools/ingest/documents.ts` (after `tools/library/documents.py`) | `schema/documents.json` | `data/source/documents-00.jsonl` |
| 9 | `uv run tools/maps/build_locator.py --raw … --work …` | Natural Earth, the heights | `site/static/map-land.svg` |
| 10 | `node tools/ingest/must.ts` (the first time with `MUSEUM_RAW` on the harvest) | the seven lists of `index/must-not-miss/`, then their copies in `$MUSEUM_WORK/must/`; the compact file; the records | `schema/must.json`, rows of `schema/gaps.json` |
| 11 | `npm run coverage` | the records, the pictures, the accounts | `derived/coverage.json` (not in git; the build writes it too), the figures of the rows `texts` and `chapters` of `schema/gaps.json` |

The compact file (step 1) keeps the property ids (`P31`, `P131`), the labels in eleven more languages (`l`), the
links to five wikis and the day of the last change. On 26 December 2026 it held 176,493 entities; the hard block
dropped 11.

**What `places.ts` did in rule set 1 (the thin slice).** Section 7 says what rule set 2 does; what is not named there still holds.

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

**Open after rule set 1, and where each point went.** 58,255 places of the compact file reach no province through
their parents: still open, see section 7. The douars and the cercles: section 7. Three settlements and one commune
have no English name: a commune now has the name of the census list. Volubilis lies "in Oualili", which is the
commune of the same ancient name: the page should say so in words (Set 11).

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

**What `wikidata.ts` does (rule set 2, D72).** Events, groups, works and topics.

- A type that the table does not hold is read through the types above it (`kindAbove`, four steps).
- Written: 152 events, 12 groups, 2 works, 5 topics, and three states with their rulers (13 persons more).
- Left out, by the count of the run: 965 works with no author and no subject among the records; 312 events with no place and no
  state; 298 government bodies; 216 elections; 201 football clubs; 174 universities; 108 military operations; 81 groups with no place;
  65 parties; 34 musical groups; 30 institutes; 24 sports clubs; 21 conquests; 18 accidents; 15 protests; 12 raids; 12 cabinets; 9
  gatherings; 7 censuses; 7 summits; 7 armies; 6 events with no nearer kind; 3 with a tie and no English name.
- A book of the library is an edition of a work when its title names the author and the work, or a spelling of the work that a person read
  (`schema/works.json`). Rawd al-Qirtas has four.

**Read after the first run (26 December 2026).** Every record of the four classes was read: 150 events, 12 groups, 2 works, 5 topics.
Put right after the read: a region named beside its own province; a date with a doubt in the line; "the" before a state; words of the
source that the museum does not use (`schema/record-fixes.json`, `words`). The types earthquake (Q7944) and Sufi order (Q816321) have
no entity in the stored copy: their labels were read at Wikidata on 26 December 2026 and stand in `words`. The source
calls some conquests "Battle of …"; the label stays that of the source.

**The rules after a second reader (26 December 2026).** The reader compared all 150 events with their entities. The rules are in
`tools/ingest/lib/event-rules.ts`, each with a test (`tests/event-rules.test.ts`).

- *Both sides or none.* An event of the matter of Western Sahara, by its flag or by the war that it is a part of, names both sides or no
  party. The check `territory` holds it. The sides of the war come from the page of the United Nations (`parties` in `record-fixes.json`).
  The Sahrawi Arab Democratic Republic is a party in the words of the source, never a state record, and each battle that names it links to
  `group/polisario-front`.
- *The war gives its flag to its parts.* `event/western-sahara-war` has a record, and a battle in Akka, Tan-Tan or Zag has the standing note.
- *A part lies in the years of its whole.* Two ties went: El Biutz (1916) and the Rif War, Oujda (1248) and the wars that the source begins in 1250.
- *Dates.* A date of a part of the event (P518), or a span that the point in time lies outside, does not stand for the event. A day that the
  description contradicts is left out. No mark of doubt (P1480) is lost: "about", or the word of the source in the note. The last rule
  reaches the rulers too, and two of them have an "about" now.
- *Places.* An event with no place of the museum says where it took place, and the state of today where the source gives one. Three have no
  named place in the copy (Getares, Guadalmesi, the dahir of 1930), and three wars name none. Jerez, Miliana and Djidioua have no state in it.
- *Ceuta.* Its six events name the town and no state, and have not the flag `spanish-city`: the statutes, the constitution and the two
  declarations are on the drive and not on the documents shelf of this branch. When `spanish_city` in `schema/frames.json` has its three
  sources, the next run sets the flag (`spanish_places`).
- *Care.* An earthquake with dead in the source (P1120), a famine, an epidemic and a massacre have the notice by their kind.
- *Names from islam.museum.* A party or a place that the copy does not name has the name of its record there, with that source. 20 events
  still count parties with no name. A row in `words` names a party everywhere.
- *A person with a name is a party.* A leader can stand for a side (Bou Hmara at El Aioun Sidi Mellouk and El Heberja): a link where the museum
  has the record, else plain text, after the hard block. Where the list holds people, a participant with no name and no type is left out and
  is not counted: 57 in the two sieges of Ceuta of 1419, whose pages say that the source names more participants than the museum shows.
- *The hard block reaches further than words, and never into history.* `wikidata-compact.ts` writes `$MUSEUM_WORK/wd/blocked.json`: the
  entities that the block drops, and those that a statement ties to one of them (member, allegiance, branch, party, employer, founder, leader),
  each with its reason and its year. No record, list or row names them, and no file of the repository marks an id as left out: whom a
  reader leaves out goes to the ground work for its private list.
  A third part is the private list of the ground work (`lib/private-ids.ts`): people whose tie stands only in words, so that neither a
  pattern nor a statement finds them. The list is on the drive and in no repository. `blockedIds` reads it into memory; without it, or with a
  file of fewer than 400 ids, none of the tools that make a record or a list row of an entity runs (`wikidata.ts`, `islam-museum.ts`,
  `must.ts`), and the reader's tool `left-out.ts` counts these entities and shows none; no tool writes or prints an id of it. `places.ts` takes places only. The check `safety` holds the tracked lists and
  records against it where the list is. It does not find everybody: the opening of a person's article is read before the person has a page.
  The list is about organisations of today: nothing dated before 1900 is dropped or blocks anybody, and the run stops if it would be. The words
  are read in the languages of the museum only (English, Arabic, French, Tifinagh). The first form of this rule had read every
  language, and a Catalan spelling of the battle of 1086 took Sagrajas out of the museum. It has its record, by a row of `schema/ties.json`.
- *Between.* The word needs two sides, and the source gives them for the war of 1975 to 1991 alone (`parties`). Elsewhere the line says who took
  part. `oneSide` names two parties that stood together.
- *Two names of Tlemcen.* "Kingdom of Tlemcen" (Q17030701) and "Abd al-Wadid (Zayyanid) kingdom of Tlemcen" (Q307697) both stand: the
  stored copy has no entity of either, so nothing in it says that the two are one.
  The rows went from the tracked lists of `index/must-not-miss/` too (its `summary.json` keeps the counts of the ground work), and the check
  `safety` fails when one comes back: on the Mac of the ingest, where the work folder and the private list are, it knows every id and name of the block.
- *Open: the proclaimed republic* stands by its label only, until the story on Western Sahara has a cited clause on who proclaimed it and when.
- *Open: `group/polisario-front`* is below the floor of a page and is a row until its account is written (it is in the first round of accounts).

**Below the floor after the run:** 46 events, 11 groups, 5 topics and 10 places. They are rows until an account, a picture or a link lifts them.

**What `must.ts` does (D72).** It copies the seven lists of `index/must-not-miss/` into `$MUSEUM_WORK/must/` once (with `MUSEUM_RAW` on the
harvest), and then needs no drive. 5,633 rows, 4,982 items: 373 have a record, 3,370 are due and have none, 1,238 have no tie and a reason in
`schema/gaps.json`, and one has a tie and a row by hand that kept it out from the start. A row by hand in `schema/gaps.json`
takes no item off the list: the Draa, the Tensift, the Ziz and the Loukkos have such a row, because the atlas cannot draw their
lines yet, and stay due. (The Bou Regreg has a row too, and stands in none of the seven lists.) An item that would leave
`schema/must.json` with no record and no row stops the tool: it names the item and writes nothing. An item that the
content-safety rules take out is counted only. Run it after each ingest of `wikidata.ts`, and `coverage.ts` after it, as
`import:new` does. `--open` prints the due items.

**What `objects/met.ts` does (rule set 1, D71).** The Metropolitan Museum of Art, Open Access, CC0. The code of the tie
is `lib/ties.ts` and its words are in `schema/ties.json`; the tests are `tests/object-ties.test.ts` and
`tests/objects-met.test.ts`.

- An object is kept by the first rule that holds: (a) a field of its place names Morocco, Western Sahara, a land or a
  place of the museum; (b) its culture, dynasty, period or reign names a listed state; (c) its maker is a person of the
  museum; (d) it is a picture and its title names one of these; (e) the Met names no place at all and gives the culture
  as "Moroccan", and that word is the whole field. The page prints the tie in words.
- The line of a tie is the statement of the Met in its own words, with its doubt; the museum adds no certainty. "Attributed
  to Fez, Morocco"; "Attributed to Morocco, probably Fez"; "The Met gives its place as from the Mosque of Mulai Idris, Fez,
  Morocco"; "The Met gives its country as Morocco and its culture as Algerian, Kabyle" where the two disagree or the culture
  is doubted. "Algeria or Morocco" stands in full and makes no edge.
- The begin and end years of the Met decide, and its words are the date that the page prints: "early 19th century" is 1800
  to 1825. Where the years are those of the whole centuries that the words name (1800 to 1899), the date is
  stored as 1801–1900, the convention of the museum for a whole century. An open bound ("by 1673") is read from the words, because the numbers of the Met make it an exact year.
- Each person and house of a record keeps the role that the Met gives (the table `ROLE` in `met.ts`): "printed by",
  "published by". Only an artist or a maker follows "by" and stands in the fact `maker`. An unknown role keeps its word.
- The label is the title as the Met gives it, with its square brackets (the sign for a title that the Met supplied). A title
  with a word of the list `never` of `schema/voice.json` stands in curly quotation marks; the address has the bare words.
  The check `voice` reads the labels.
- The line of tie (d) is "Its title names Tangier": the title says no more than that. The place is printed as the Met gives
  it; where the Met has no word before it, the tool adds none.
- The page says whose title it prints (`x.titled`), and why a picture is held back (`x.held_back`, from the review).
- The line of tie (e) is "The Metropolitan Museum of Art gives its culture as Moroccan". The fact `culture` holds the word
  with its source. No place is named, so there is no `made_in` edge and none of the fourteen lands; the object stands in
  the lists of the collection, of its holder and of its chapter, like every object whose place is "Morocco" and no more.
  A culture with a doubt or a second name ("possibly Moroccan", "Spanish or Moroccan (?)") is no tie.
- "Fez" and "Morocco" count only with a capital: a fez is a hat and morocco is a leather. "Oriental" never counts.
- In a title, the name of a commune or a quarter alone is no tie: "Berger" is a quarter, a word and a surname. A city, a
  town or an ancient city is enough.
- An edge to a place is written only when the source says what the place is to the object: `made_in` ("Made in",
  "Attributed to"), `found_at` ("Found", "Excavated"), `depicts` (a title). For "From", or a town with no word before it, the edge is `related_to`. The doubt of the source is the certainty.
- The label is the title; a title that only names the thing gets the date ("Band, 18th century"). The number of the
  holder is never in the address. The line under the name is built from the fields.
- A kind that `schema/kinds.json` does not have is `artefact`, and the tool counts it.
- A joined place prints the label of the museum ("Salé"). "Chechaouen" (450569, 450570) and "Mogador" (337389) join no place:
  no name of the place records has that spelling.
- `out` in `schema/ties.json` holds single objects whose tie is wrong or doubted, with the reason. One without a Wikidata id
  stands in `schema/gaps.json` by the number of its holder (`met:141587`).

**Read after the first run (26 December 2026).** 625 records read, 130 kept: 81 by (a), none by (b) or (c), 41 by (d), 8 by
(e). 493 have no tie and 2 are in the list `out`. All 130 were read. Put right after the read: "by Probably by A. Chauffy" (the
words of the Met for the part of a maker now stay); with the places of the census the first run took "Le Berger" and
"Lulu Berger" for a quarter of a town (the rule on small places). The five objects of no kind are spurs, stirrups and a
bridle band.

**Repaired after a fresh reader compared all records with the stored files (26 December 2026).** 128 kept: 81 by (a), 41 by
(d), 6 by (e); 493 have no tie and 4 are in the list `out`. The faults: "early" and "late" lost, "1850s–80s" read as ten years,
"From" read as a findspot, printers and publishers called makers, a country printed as sure where the culture spoke against it.

**A monument by name.** `schema/listed-monuments.json` lets `wikidata.ts` take a monument that its rules do not reach.
The first is Jebel Irhoud: the source gives it no province and no date, so its chapter comes from the file page of its
picture.

## 7. The places: the census list is the spine (rule set 2, Set 4)

**The list.** The Haut-Commissariat au Plan (HCP) published the legal population of the census of 1 September 2024
as a spreadsheet: every region, province, prefecture, cercle, commune, arrondissement and urban centre, with its
name in French and in Arabic, its geographic code, its Moroccans, its foreigners and its households. A second
spreadsheet lists the douars of the rural communes. The terms of hcp.ma allow the reuse of its figures under
CC BY 4.0 (the manifest of the harvest holds the statement); the museum takes names and counts and copies no
document. The source record is `source/hcp-census-2024`.

`census_export.py` reads both spreadsheets with the standard library and stops unless the list has 12 regions, 62
provinces, 13 prefectures and 1,503 communes, and unless every sum holds (regions give the whole list, 36,828,330;
provinces their region; communes their province; arrondissements their city). It also wrote 213 cercles, 164 urban
centres, 8 prefectures of arrondissements, 41 arrondissements and 33,189 douars, each douar with the commune of the
list that it stands in.

**The code.** `R` is the number of the region (1 to 12): `R ppp` a province or prefecture; `R ppp cc` a cercle;
`R ppp cc nn` a commune (`cc` = 01: the commune stands in no cercle, and its parent is the province. The code does not
say that the commune is urban: 21 of the 242 communes in no cercle are rural); `R ppp 010` a commune that is divided into arrondissements; `R ppp 01 nn` an arrondissement.

**A record because the list names it.** Every region, province, prefecture, commune and arrondissement has a place
record (1,631 records, shards `census-units`). Source 0 of such a record is the list. Its code is `ext.hcp`. A
cercle and an urban centre are facts on the commune, not records. The address of the record (`place/…`) stays what
rule set 1 gave: the tool keeps `prov.by = ingest/places`, so the registry gives every entity its old id again.

**The join to the stored Wikidata needs two witnesses** (`lib/census.ts`, `joinUnit`; tests `tests/census.test.ts`).
The first witness is the unit above: the entity lies in the province that is already joined. The second is the
name (French or Arabic, without accents and without the word that says what the unit is) or the count of 2024,
which the source states for most communes with the year. A name alone joins nothing, and a count alone joins
nothing. Result of 26 December 2026:

| Unit | Joined by name and count | By name | By count | Other | No entity |
|---|---|---|---|---|---|
| 12 regions | 12 | | | | |
| 75 provinces and prefectures | 75 | | | | |
| 1,503 communes | 1,487 | 11 | 3 | 1 (code and name) | 1 (Mijik) |
| 41 arrondissements | 40 | | | 1 (name and count, in the region) | |

"In the region": the source puts one arrondissement (the Médina of Tangier) straight into its region. An entity
that lies in the region and in no province is taken only when both the name and the count agree. "Code and name":
see the third witness. Two entities of the type "commune" that the census does not join are left out.

**The third witness: the code in OpenStreetMap.** The boundary relations of OpenStreetMap carry the tag
`ref:MA:HCP`. `osm_admin_fetch.py` asks the Overpass API for them with one query, which selects by the tag and names
no area, and stores the answer with its query, its time and its hash (decision D64). The data are of 26 December
2026, 13:08 UTC. `osm_admin_export.py` reads the stored answer (1,656 relations with a code; 1,637 name a seat, the
node with the role `admin_centre`). Every one of the 1,631 units of the museum has exactly one relation of its level with its
code. The code alone joins nothing: the name, the count, the entity that the relation names, or the place must
agree as well (for "Sahel" the name of the relation is "Khemis Sahel": a name inside a longer name counts beside
a code, and nowhere else). The code does three things:

1. *It finds an entity that has no unit above in the source.* La Güera has no parent in the stored Wikidata. The
   relation with the code of the commune Lagouira names that entity, and the entity has the Arabic name of the
   commune.
2. *It checks the point* (`communePoint` in `lib/unit-rules.ts`). When the entity has several points (310 units), the
   one nearest to the seat is taken. The point of a commune's entity is kept when it lies within 10 km of the seat
   (`SEAT_NEAR_KM`) and not nearer to the seat of another commune. For 40 communes it lies farther away, up to 529 km
   (Oulad Khallouf of Kelaat Sraghna stood near Oujda), and for 19 it lies nearer to the seat of another commune: the
   seat was taken, with OpenStreetMap as the source of the position. Six communes had no point at all.
   An arrondissement takes its own centre in OpenStreetMap first (29 of 41): the source gives one point to two
   arrondissements of Casablanca.
3. *It says where the seat is.* Nine communes have their seat in the commune beside them: eight rural communes
   in a town or a city (Bni Mathar in Ain Bni Mathar), and Ameur in Bouknadel. The record says so with the edge
   `seat_at`, with OpenStreetMap as its source, and the check `positions` accepts a shared point because the two
   records are tied. When several communes name one seat, the urban one is its commune; when two are urban, the
   one that has the name of the seat.

A region, a province and a prefecture stand at their seat (`widePoint`), with OpenStreetMap as the source. They are wide,
and the point of the entity may be anywhere in them: that of Aousserd Province lay at its far corner beside La Güera,
347 km from Aousserd. 86 of the 87 have a known seat. Al Haouz has none and keeps the point of its entity, which must lie
within 30 km of one of its communes. The precision `geop` stays `approx`: the list has no word for a seat, and `centroid`
is shown to the reader as "the centre of the unit", which a seat is not.

The seats and the points that the choice was made from are in `schema/unit-points.json`, which the tool writes. The
check `positions` makes the choice again from that file, without the work folder. The seats stand beside the records
and not in them, because they are OpenStreetMap data under the ODbL.

**The standing note.** A place with its point south of the parallel of 27°40′ north gets the flag `western-sahara`
(decision D53). A unit is not its point: a place that holds a flagged place takes the flag too, to any depth
(`flagHolders`; decision D60). Today that adds Assa-Zag Province, Tarfaya Province and the region of
Guelmim-Oued Noun. The page of such a unit names the part that lies south of the parallel
(`territoryParts` in `site/templates/territory.ts`), and the check `territory` compares each unit with its parts.

**Names.** The label is the English label of the joined entity, cleaned as in rule set 1, when it agrees with the French
or the Arabic name of the list (`unitLabel`); the words of the source for the unit or for the unit above ("Imlil,
Tadla-Azilal") are taken off. When it does not agree, the label is the French name of the list: the source calls Bni
Chiker "Tangier". Eight labels that agree with neither name are other names in use (Roches Noires, Ras Kebdana); each
has a row in `schema/record-fixes.json`. The first name is the Arabic name of the list. The French name of the list
stands beside it as its Latin form only when it reads the Arabic (`readsAs`: the consonants agree, but for one, or for
one in four). Five units fail, and rightly: "Casablanca" is another name of الدار البيضاء, "Oriental" a translation of
الشرق. The French name is also listed as the official French name when it differs from the label.

**Tifinagh.** Two sources in the entity, and each keeps the language that the source gives: the label `zgh`, and the
statements P1705 and P1448 (`zgh`, or `tzm` for most). A form is shown when every letter is in the IRCAM alphabet,
its consonants agree with a name of the place (`tifinaghOf`), it does not begin with a word for a kind of unit, and no
other place has the same form with another Arabic name. True names that agree with nothing (Mugadur for Essaouira)
have a row in `schema/record-fixes.json`. Result: 1,012 units (215 in `zgh`, 797 in `tzm`) and 6 places below them.
Not shown: 83 with a word for a unit, 50 that agree with no name, 8 with other signs, 3 that are the name of another
place. The comparison is loose: it shows that a form is another name, and never proves that it is the right one.

**Counts.** Population and households of 2024 from the list, one of each. The counts of earlier censuses that the
entity gives are not carried: some are exchanged between two communes or are wrong by a factor of ten. They wait for the
official files (`schema/gaps.json`). Regions and provinces also carry the urban and the rural population. Four communes
of the south are marked with a star in the list ("Données recueillies auprès de l'Administration locale"); the
record carries that as a note.

**Urban or rural.** The list says it through its douars: a commune with douars in the list of the douars of the rural
communes is rural, and so is a commune in a cercle. Every other commune is urban. The proof is a sum that the list
states: for each of the 75 provinces and prefectures, the people of its urban communes and of the urban centres of its
rural communes give the urban population of the province. The tool stops, and the check `places-complete` fails, when
one sum does not hold.

**Kinds (the museum's own words).** A city: an urban commune with 50,000 people or more in 2024, or a commune
divided into arrondissements (81). A town: another urban commune (139). Every other commune: commune (1,283; 1,282 are
rural, and La Güera is urban and starred). The types of the source are not asked; they call places of a thousand people
cities. A starred commune stays a commune.

**The line of a unit** (`unitLine`) names the owner and the year of the division on every unit: "Rural commune of
Morocco's administrative division of 2015, in the cercle of Y, X Province." The line stands in search results and in
shared cards, where no standing note stands beside it (D43).

**Below the commune.** The tool still writes the places that only the stored Wikidata describes and whose parents
reach a province (95: old cities, quarters, settlements), now for every land. Seven rules hold for them:

- *It is no city and no town.* These are words of the census. The kind comes from the other types of the entity
  (`lowerKind`): settlement, quarter, ancient city; an entity with the type "archaeological site" that is no ancient city
  is an archaeological site (Sijilmasa, Mazagan).
- *It is no second record of a unit.* Within 1 km of a unit, with every one of its names in agreement with a name of
  the unit, it is the unit, and its names join the names of the unit (`sameUnit`): Edchera, Foum el Oued, Maârif,
  Ouaouizert. An ancient city keeps its own record: Volubilis lies in the commune Oualili and has its Arabic name.
- *It has not the words of a unit.* A label with the same words as the label of one unit of its province is the unit,
  wherever its point lies. Case, accents, apostrophes and order do not count, nor do "el", "al" and "l" (`sameWords`):
  Hay El Hassani is Hay Hassani, Oulad Hriz Sahel is Sahel Oulad H'Riz.
- *It lies near its province.* Farther than 25 km from every commune of the province that it names, its point or its
  province is wrong, and nobody knows which. It has no position, its line names no province, and the tool lists it:
  Angarf. This also covers a place whose nearest commune is in another province while none of its own lies within 25 km.
  Karia is not caught: Sidi Bennour is 2.4 km away, but three communes of El Jadida lie within 25 km (19.4, 22.4, 24.1).
- *Its holder is near.* When the commune that the source states lies more than 25 km away, the province of that commune
  holds the place (Sijilmasa, 74 km from Errachidia; Douar Aghroud, 28 km from Agadir).
- *Its Arabic name is its own.* A name that is also the Arabic name of a unit with another label is not shown on the place
  (Taznakht, Amtoudi). Volubilis keeps وليلي by a row in `schema/record-fixes.json` (`arabic`): it is the name of both.
- *Its line* names the unit it lies in, and in Western Sahara also the owner of the division.

**Read after the run.** Samples of every kind, and the special cases: Casablanca, Fez, La Güera, Mijik, the Médina
of Tangier, Sahel, Oulad Khallouf, Bni Mathar, a region. Faults found and put right while reading: a "city" of
1,019 people (the kind now comes from the census); "Casablanca" as the reading of the Arabic name; eleven counts
for Casablanca, with estimates among them; a rule that wrote a reason into a note which the list does not give
(the star means only that the local administration gave the figures); a town and a commune on one point. The fresh
review before the merge found more; `plan.md`, section 4b, and the build journal name it.

**The check.** `places-complete` (target T2): the counts of the list; both names; a position in the frame; the unit
above, of the right kind; a land for every unit below the region; the sums of the list, added up from the records, the
urban population of each province among them; one count of people on a unit; a label and a Tifinagh form that agree with
the names of the list; and no "city" or "town" outside the list. `positions` holds the rules of the points and of the
second records, and `territory` the flag, the note and the line of a place in Western Sahara. It keeps no second copy of the list. Page side: `tests/place-page.test.ts`.

**Open after this rule set.**

- 58,254 places of the stored Wikidata reach no province through their parents; 31,472 of them are douars. The douars of
  the census came with rule set 3 (section 7b).
- OpenStreetMap gives a Tifinagh name (`name:zgh`, `name:ber`) for 462 units with a code. Many read like a letter
  by letter copy of the Arabic or the French name. They are not taken until a sample is read against a source
  that IRCAM made.
- The type "prefecture of arrondissement" (Q23925379, 7 entities) has no row in `schema/wikidata-types.json`; the
  eight units of the list are a fact on their arrondissements.
- The line "This record is made from OpenStreetMap data" stands on a record that takes only its position or its
  seat from there. The line should say which part (Set 13, with the open data page).
- `schema/place-notes.json` is still empty: no unit needed a rule written by hand.

## 7b. The douars: rule set 3 (work order 01)

**Every line of the list is a row.** The census lists 33,189 douars in 1,279 communes. `places.ts` writes them to
`derived/villages/<commune>.json`, one file for each commune, and the page of the commune prints them. The name is that of the
census, in Arabic: the museum makes no Latin form of it. A line whose douar has a record is a row too: it has `id`, the label of the
record as `name` and the name of the census as `ar`. Where two lines of one commune share a name, each says its fraction (`in`). A bracket without its partner is taken out (one line). Rows of one name
are not put together and not added up: the list gives some douars in parts.

**Every row is found by the search.** `site/lib/villages.ts` gives each row an anchor and an entry in the names index. The result
leads to the line itself and says the commune and the province, because many douars share a name.

**A record needs more than the list.** A douar has a page when all of this holds (`lib/douars.ts`, tests `tests/douars.test.ts`):

1. One entity of the type "douar in Morocco" is joined to its line. The witnesses are the commune and the Arabic name. The source puts
   most douars into a *fraction*, and the fraction into the commune, so the commune is looked for in two steps.
2. Where two lines of one commune share the name, the fraction decides, else the count of people. When neither does, nothing is
   joined. A line that two entities claim is joined to neither. An entity that gives another count for the year of the census is joined to
   nothing.
3. The entity has a position inside the frame, at most 25 km from the seat of the commune (`HOLDER_NEAR_KM`).
4. The entity has an English label, and the label is the name of the census, whole or some words of it (`douarLabelAgrees`). The
   consonants must be the same: most names of villages have two or three, so one that differs is another name. Two first words such as
   "Sidi" and أيت are two names. "Aït Aazimène" for بني عزيمان is another name: the douar stays a row.
5. Where that rule judges a pair wrongly, a reader's judgment stands in `schema/douar-names.json` (the entity, the label, the name of
   the census, one name or not). The tool stops when a row no longer fits, and the check `places-complete` reads the same rows: it
   accepts a row for just that label and that name.

The result of 27 December 2026, as the tool printed it:

| What became of the entities and the lines | Count |
|---|---|
| Records | 1,181 |
| Entities that reach no commune of the census | 24,905 |
| Entities whose commune has no line of their name | 13,233 |
| Entities whose name stands on several lines: joined to none | 88 |
| Entities that give another count for 2024: joined to none | 83 |
| Joined, and no position: a row | 16,219 |
| Joined, with a position and no English label: a row | 242 |
| Joined, and the label is another name than that of the census: a row | 84 |
| Joined, and the point lies more than 25 km from the seat: a row (71 and 196 km) | 2 |

**Open after this rule set.** Meski, Sidi R'bat and Tifoultoute are settlements with a page, which their source puts into a province
and no commune; each is also a line of the census, and stands among the rows of its commune. The name alone may not tie them:
the only line with just the Arabic name of Merzouga is another place, of 78 people. Banasa carries the Arabic name of a modern village
(`plan.md`, section 4b); the census prints that name only inside a longer one, so no rule takes it away.

**The records are uneven, and the source is the reason.** 1,051 of the 1,241 lie in the region Tangier-Tetouan-Al Hoceima and 170 in
Oriental: there the stored Wikidata has positions for the douars. No douar south of the parallel of the standing note has a record. The
rows cover every region.

**An old address is taken for good.** A village is called Ajdir, as the town was whose old address leads to Aknoul
(`schema/former.json`). The registry now treats every address of that list as taken, for every tool.

**The checks.** `places-complete` compares the code of each douar with the code of its commune, and asks for both counts, the
position, the second source and the agreement of the names. `positions` asks how far the douar lies from its commune. A douar
may have the name of its commune: it is a line of its own in the list, and no second record of one place.

## 8. The records of islam.museum

Decision D73 has the rules; `lib/im.ts` has the code, and `tests/im.test.ts` holds each rule.

**The copy.** `im_export.py` reads the 4,059 records of the list from the local clone at the commit `d61cb85f13d` of 23
December 2026, as git holds it. It writes nothing there and fetches nothing. The list names no commit: the groundwork
says "origin/main, 24 December 2026", which was this commit in the clone, and the tool stops unless every id, label and
status of the list is the one of the commit. It needs PyYAML, because the records are YAML. No other tool, check or test does.

**Which records.** The list does not say why a record touches Morocco: it has labels, a status and marks for text. So a
record is imported only when one of its own links names a place, a state or a person of this museum. Person, place,
object, event, work, group and source keep their class; building is `monument`, polity `state`, concept `topic`. A source comes
with the record that cites it. Since work order 02 the rule stands for the whole list (`reasonsOf`):

- The person of this museum is one that another tool made. A record of islam.museum brings no further one, or the family of one
  scholar would bring the world.
- A record that another tool made of the same thing is a reason too.
- A link that islam.museum itself marks "low confidence" ties nothing: most of those were read out of a name like al-Fasi, which can be
  the name of the teacher. 39 people wait for that reason.
- A published record whose own text calls it a draft waits (`saysDraft`): one, the Battle of the Nobles.
- A record that a reader leaves out has a row with the reason in `schema/im-out.json`: three. The tool stops when a row is not needed.
- A concept comes only with a row in `schema/topics.json`; the others are leads in the report. No published one is linked today.

**Doubt.** islam.museum marks a link "medium" (most often "pending a second source") or "low". The page says both words beside the link. A link of
medium confidence ties a record to the country; one of low confidence does not. A link that is said twice stands without the doubt when one of the two has none.

**What a person decided.** The tie, the chapter and the flags are this museum's additions, and a rule makes them from the links. Where the rule reads them
wrongly, a row of `schema/record-fixes.json` gives the right one with its reason: `ties` ("Died in Marrakech" for a man who was killed outside
the town), `chapters`, and `flags` (the standing note for a text that names the territory; the check `territory` asks for that row).

**The source of a date.** A date that names sources at islam.museum has as its `s` the first of them that this museum has;
a date that names none has the record of islam.museum itself, because that is where the museum has the value from.

**The join.** The writer of the shards (`writeShards`) puts the record that another tool made of a thing of islam.museum
into `$MUSEUM_WORK/im/joins/` and not into `data/`. `islam-museum.ts` takes from there what it adds. That is why steps 4b
and 5 run twice on a first build. When the id of the joined record was another, the tool stops and prints the row for
`former` in `schema/record-fixes.json`, so that the old address still leads to the page.

**The line under the name** is the first sentence of the text, when it is whole and has at most 300 letters. Else there
is no line, and the text stands alone. A locator in the text ("p. 285") is shown as islam.museum wrote it.

**The counts (27 December 2026, the first run of work order 02), whole list.** The first five rows and "Written" without its
sources add up to the list.

| | Records | By class |
|---|---|---|
| In the list | 4,059 | published 1,516, draft 2,543 |
| Of a class that is not imported | 1,032 | passage 794, exhibit 40, question 37, invention 32, job 29, course 23, media 20, quote 16, screen 14, journey 8, practice 8, listing 7, figure 4 |
| Sources | 450 | imported when an imported record cites them |
| Names no place, state or person of this museum | 2,296 | person 821, event 504, concept 423, work 225, place 127, building 80, group 64, polity 40, object 12 |
| Names one, and a draft at islam.museum | 206 | person 99, event 55, place 29, building 19, group 2, polity 2 |
| Names one, and left out | 9 | no English label: person 5; a row of `schema/im-out.json`: person 2, work 1; its text calls it a draft: event 1 |
| Written | 249 | person 63, event 2, building 1, and 183 sources |

Phase A had written 87: person 23, event 2, building 1, and 61 sources. Seven people are one record with a record of Wikidata. One pair looks alike and
is two people: Ibn Qatral and Abu Yahya ibn Abd al-Haqq. No record has words of the Qur'an as typed text. Two
are people who are never shown: Idris I and Idris II, by hand and in doubt (`QUESTIONS.md`, entry 7).

**Read after the run.** All 67 records that were no source were read, and a fresh reader read them again; one of them left (a living person whose text tells of a trial).

**Open for phase B.**

- 2,296 records name nothing of this museum, or only through a link that islam.museum doubts (39 people). Nobody has read yet which of them name a state, a person or a place that a
  later set brings, and which only mention Morocco. The work order runs again after the states, the people and the monuments.
- To tell islam.museum, and not to change here: Hassan I dies in both Marrakesh and Tadla; al-Khushani dies in both Fez and Béjaïa; two
  records are one caliph Abd al-Wahid; the Battle of the Nobles is published with the text of a draft; five people have no English label.
- islam.museum gives Idris I a death in Meknes. This museum does not change it; islam.museum should look at it.
- The chapter of a person without an office is the one ten years before the death, or thirty years after the birth. Where that is wrong for the
  person that the text describes, a row of `schema/record-fixes.json` (`chapters`) gives it.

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
| download.geofabrik.de | 1 | Allows `pyosmium`; for all others `Disallow: *.osm.pbf` | The extract of OpenStreetMap is such a file. It is not read. Set 4 takes the units for the third witness of the places through the Overpass API (D64), see below |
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
  them. Set 4 first read the administrative units of OpenStreetMap from the Geofabrik extract. It now takes them
  through the Overpass API, and no tool of the ingest opens the extract (decision D64). A file of a GitHub repository comes from
  `raw.githubusercontent.com` (no robots.txt) or with `git clone`.

### The harvest helper asks first

The museum's own three tools ask `tools/lib/guard.py`; the scripts of the ground work ask `scripts/common.py`, which it
was copied from (decision D75). `tests/harvest-closed.test.ts` asks both the same questions. `fetch` of
`scripts/common.py` and `open_url` of both ask `allowed` before every request and every redirect. A refusal raises
`PermissionError` with the reason. The rules, in this order:

- **a. A closed host is refused** (`schema/closed-sites.json`). Nothing changes that. So is an address that is not
  http or https or has no host, and one whose host holds `%` or whose path holds `.` or `..` segments.
- **b. A published API may be asked.** A row of `schema/api-roads.json` passes one host and one path prefix.
  A row of its list `hosts` passes a host that has no robots.txt of its own; it states the reason.
- **c. Else the robots.txt of the host decides.** It is read once per host and run, over https. No file (404, 410):
  the request may go. Another status, no answer, or a web page in its place: refused. A file: `*`, the name that
  the script sends and the five agents of Claude may all fetch the address, or it is refused.
- **d. A page that is only cited counts too.** Ask before you open it:
  `python3 -I tools/lib/guard.py --may-fetch <url>` prints `yes` or `no: <reason>` and ends with 0 or 1.

`fetch-text.py` and `osm_admin_fetch.py` ask the network only when they are started with `--fetch`; without it they say what
is there and end. With it, `fetch-text.py` asks for the files that are missing or have another hash, and `osm_admin_fetch.py`
asks when no answer is stored (`--fetch --again`: also when one is), with up to three tries of its one query. `fetch-cited.py`
has no such switch: it asks as soon as it has its `--out` folder, and `--plan` is the way to ask nobody.

Every request of a script in `scripts/`, of `tools/cite/fetch-cited.py`, of `tools/fonts/fetch-text.py` and of
`tools/ingest/osm_admin_fetch.py` passes a guard (`fetch`, `open_url`, `allowed` or `--may-fetch`), and `tests/harvest-guard.test.ts` fails on one that
does not.

## 11. The import by manifest

Decision D75. The ground work writes one line for each file that it has finished. The museum takes a file only through
such a line, and writes down which lines it took.

    MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw npm run import:plan             # what is new; `-- --json` names every path. Ends with 1 when something imported is gone
    MUSEUM_RAW=… MUSEUM_WORK=/Volumes/morocco-build/work npm run import:new      # runs what has something new, and all after it
    … npm run import:new -- --from library                                       # after a change of a rule; `--dry-run` only prints

- **`schema/imports.json`** holds the order of the steps, the commands of each step, and one row for each folder of the
  harvest: the tool that takes it, or the work order that it waits for, or why the museum does not need it. The longest
  path that fits a file counts. `bookIndex` names the book index; `$MUSEUM_INDEX` names another one for one run.
- **The readers.** `liveLines`, `liveLine` and `rawFile` in `tools/ingest/lib/manifest.ts`; `live_lines`, `live_line` and
  `raw_file` in `tools/ingest/lib/manifest.py`. `tests/imports.test.ts` gives both the same lines.
- **When two lines name one file** the later time counts, in whatever file it stands. A withdrawal without a time, or with
  the same time, counts. A file that was made from another (`derived_from`, `cut_from`, `made_from`, `copied_from`) is live
  only while that one is, over any number of steps. A copy from the folder of another museum asks
  the manifests of that folder; when they cannot be read the line is unfinished.
- **A list line** holds the path, 16 signs of the sha256, the licence with the rights, the class, the status and the time.
  A change of any but the time is "changed", and the tool runs again. An e-mail address in a licence is left out.
- **`data/_imports/_state.json`** is what the last plan saw: the hash of each manifest, and per tool the hash of its list
  and the number of new, changed and gone lines. `import:plan` writes it, and `import:new` ends with a plan.
  `check:launch` holds a point for each tool whose list is not the one compared, or has a line open.
- **The check `imports`** needs no drive. It reads the records of every class: a file that a record names, the file or folder
  of a source that it names (`origins` in `schema/imports.json`), or the sha256 of a picture must stand in a list. It also
  fails when the class of a source allows copying and the licence of its manifest line does not, and when a record of a class
  that allows copying stands on no line at all. `library.ts` asks the same before it writes. A record that names
  no file, such as that of a dataset, has a row in `records` of `schema/imports.json`: the path that it describes, or the reason why it has
  none. Its class must be the one that the reader gives the lines under that path. The plan writes their sentences into
  `links` of `_state.json`. Where there is no line, `says` names a file of the repository and its sentence on the licence.
- **A new tool** asks for its lines, gives those that it took to `writeImports` (`write_imports`) at the end of its run, and
  gets its rows and its step in `schema/imports.json`.
- **A trial.** `MUSEUM_IMPORTS=<folder>` sends the lists elsewhere, so that a run on a private work folder leaves git alone.
- **A harvested JSON file is read once.** `loadJsonFiles` keeps the fields with the hash of the manifest line, and reads the
  file again when the line has another hash.
- **The media tools** (`tools/media/`) open an original through its live line too. They write no list: their index
  `derived/media/` says already what they made and from which bytes.
- **An input without a line** stands in `noManifest`: the book index and the lists of what must not be missed beside it, the harvest lists `scripts/countries/`, two lists
  that the ground work made by hand, and two answers of an API in the work folder.
- **What stays "new" in the plan.** A tool may own a folder and take only a part of it. A file that it does not take
  stays "new", so that nobody forgets it. The Met's tool takes every
  record and picture of its two folders, because it decides on each. Of Wikimedia Commons one picture is taken, by a row
  of its own; the other sets wait for a look at every picture (D71).
