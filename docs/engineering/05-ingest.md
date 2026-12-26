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
