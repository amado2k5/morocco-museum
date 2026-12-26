# The library and citations

## What the library is

The library is the set of scanned books that the museum can cite. Each book is one record `source/<slug>` in
`data/source/library-NN.jsonl`. A written account cites a page with `{cite:<slug> p.<leaf>}`, and
`tools/cite/verify.py` reads that page in the full-text index. The harvest of 26 December 2026 holds 1,037 scans:
470 PDF files of 434 Internet Archive items and 567 volumes of Arabic Collections Online. They make 830 books and
volumes; 829 are records, and one is held back (see "Statuses and licence classes"). The records cite 1,004
volumes, and 32 more scans are kept as other scans of a cited volume. The index
(`$MUSEUM_RAW/index/books.sqlite`) holds text for 443 of the cited volumes.

## The two steps

    MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw python3 -I tools/ingest/library_export.py   # slow: reads the drive
    node tools/ingest/library.ts                                                             # needs no drive

1. `library_export.py` (standard library only) writes `$MUSEUM_WORK/library/scans.jsonl`: one line for each PDF
   file. A line holds what the material states: the row of the harvest list, the licence and rights of the harvest
   manifest, the catalogue fields of the Internet Archive (`META_KEYS` only), the catalogue record of Arabic
   Collections Online, and the readings that the index holds for the file. An e-mail address is removed from every
   string of a line at every depth (`scrub`), just before the line is written. The output lies under
   `$MUSEUM_WORK`: a name without a folder is a file of `$MUSEUM_WORK/library`, and any other path outside
   `$MUSEUM_WORK` is refused before anything is written.
2. `library.ts` groups the scans into books and writes the records. It also writes
   `$MUSEUM_WORK/library/report.json` (counts, and one row for each record). The rules are in
   `tools/ingest/lib/library.ts`; the tests are `tests/library-morocco.test.ts`, `tests/library.test.ts` and
   `tests/library-morocco-rules.test.ts`. The last one also reads the records themselves. The Python tests
   (`tests/library/test_library_export.py`, `tests/library/test_cite_library.py`) are started by
   `tests/library-python.test.ts`.

Step 2 reads its own earlier output first. A scan keeps the id of its book, the label of its volume and the reading
that its page numbers mean. Two runs on the same input give the same bytes. `prov.v` of a record is the version of
the rules that made it (`RULES_VERSION`). When a change of the rules must change ids or volume labels, the version
goes up: the next run then forgets the ids and the labels of the older records once, and keeps only the reading
that each scan cited. Do this only while no record of the library is published.

## Where each field comes from

- **A book of a harvest list** (`scripts/countries/morocco-books.json`, `morocco-r2-books.json`). The label of
  the list is the museum's own reading of the book. It gives the label, the author, the editor, the translator,
  the volume, the series and the year. The catalogue of the Internet Archive gives a name (its title) and the
  publisher. Its `creator` is never read: it is often the uploader. Its `date` is never the year of print.
- **A volume of Arabic Collections Online.** The catalogue record gives everything. The author is the main entry
  when it is a person (field 100). A body (field 110) is "issued by". The library that gave the copy is neither.
  A volume without a catalogue record (4 volumes) has a title, a place and a year, and no author.

What neither source states is left out. The editor and the translator are not authors.

## The rules

- **Label.** A list label loses its closing year, which goes to `start`, and the working notes of the person who
  wrote the list: "IA date blank", "colour scan", "vols. 1 and 7 already held", and the parts between commas that
  speak of the copy or the file ("MEI copy", "another modern copy", "another volume of the same printing", "edition
  not identified", "2 vols. in one file"). A volume that the list calls probable is said so: "vol. 1 (probable:
  opens with …)" becomes "probably vol. 1 (opens with …)", and the record names no volume in its id, its sentence
  or its volume label. Joined volumes take the fullest label without the volume. A catalogue book is
  `<family name>, <title>` in plain letters, with `, vol. N` for one volume ("vol. 1, pt. 1" for a part).
- **Names.** The title of the Internet Archive is a name in the language of the book. A title in two scripts is two
  names. A title in capitals only, or one that repeats the identifier, is no name. A title that holds an uploader's
  words about the copy is no name ("a complete and clear copy of the book …", "a rare printing", "in French":
  `uploaderWords`), and the number of a report before a title is cut off ("DTIC ADA169723: "). A catalogue book has
  its title in the scholar's letters and in Arabic script (`ar`). The title in Latin letters is `ar-Latn` only when
  the catalogue gives the same title in Arabic script; else it has the language of the record, or `und`. The museum
  translates no title.
- **Language.** A list book has the language of the list. A catalogue book states a language only when the two
  fields of its record agree (`marcLanguage`): the code "ara" with a title in Arabic script, or another code with
  a title in Latin letters only. 11 records have the code "ara" and a French title, or the code "urd" and an Arabic
  title: they state no language, and their sentence leaves it out.
- **Year.** A list label states a year in its last bracket: `(1856)`, `(1843-46)`, `(1310/1892)`, `(c. 1740)`,
  `(title page 1909; IA date blank)`. `(IA date 1925)` alone states none, and so does a year from the names that an
  uploader gave to the files. A label that gives a year to each volume states none for the whole. A catalogue year
  is read from the date as the book prints it (`marcYears`). Only the Gregorian years are read, and a Hijri range
  does not hide them: "1348-1352 [1930-1933 or 1934]" is 1930 to 1933 or 1934. The record keeps the doubt:

  | The catalogue writes | The record says | `start`, `end` |
  |---|---|---|
  | `1375 H. = 1955 M.` | printed in 1955 | `start` 1955, `p: year` |
  | `[between 1917 and 1930]` | printed between 1917 and 1930 | `start` 1917 "or later", `end` 1930 "or earlier" |
  | `1327 [1909 or 1910]` | printed in 1909 or 1910 | `start` 1909, `p: circa`, note "the catalogue gives 1909 or 1910" |
  | `1348-1352 [1930-1933 or 1934]` | printed from 1930 to 1933 or 1934 | `start` 1930; `end` 1934, `p: circa`, with the same kind of note |
  | `[1930]-` | printed from 1930 | `start` 1930 "or later", no `end` |
  | `197-?-1983.` | printed until 1983 | no `start`, `end` 1983 |
  | `1320 H., [1902? M.]` | printed about 1902 | `start` 1902, `p: circa` |
  | `1320 H.` alone, `[19--]` | no year | none |

  The fact `year` is a number only for one exact year. Else it is the same words ("1909 or 1910", "from 1930").
  The museum does not turn a Hijri year into a Gregorian one, and it does not read the coded date of the record
  where the record prints a date.
- **Sentence (`desc`).** One sentence, built from the facts: "French translation by W. M. de Slane of a work by Ibn
  Khaldun, in 4 volumes, printed from 1852 to 1856." A journal volume says "Journal in French, volume 13, printed in
  1909." and names no author. A part that the material does not decide is left out. So the language is left out for
  an edition with a translation when the material states one language only: "Book by al-Idrisi, edited and
  translated by R. Dozy and M. J. de Goeje, printed in 1866.", not "Book in French by al-Idrisi". Where the label
  names the language of the text, the sentence says both: "Book in Arabic by Ibn Battuta, edited and translated
  into French by …". A record without a language, an author, an editor and a translator has no sentence.
- **Kind.** `journal` for a volume of a journal, `manuscript` where the label says so, else `book`. A book that was
  printed as a number of a journal's series is a book of its author (al-Nasiri, tome 4, Archives marocaines 33).
- **Volumes of one book are one record** when the material itself joins them:
  - the labels name different volumes (`vol.`, `vols.`, `tome`, `t.`, `v.` before a number, outside brackets;
    "probably vol. 2" names none);
  - the author is the same, and the two labels do not name different editors or translators;
  - the titles agree: the same title, or the same first title with the same editor or translator, or a shorter
    title that the Internet Archive's catalogue confirms with the same title and author for both scans.
  Nothing is joined by a guess. Graulle's tome 1 and Hamet's tome 4 of the Istiqsa are two records.
- **A journal or a series is never joined.** Each volume of Archives marocaines, Archives berberes, Hesperis, Revue
  africaine, Revue du monde musulman and Villes et tribus du Maroc is a record of its own: its volumes are different
  works (`PERIODICALS`, `SERIES`, `standsApart`).
- **One item with several files is one record.** Each file is a volume. Its label comes from the earlier run, then
  from the hand list, then from the number in the file name, then from its place in the list. When the label names
  one volume, the files are its parts (`79-1`, `79-2`) and the record has a fact `files`, not `volumes`.
- **Items of a list with one name.** Two items of a list whose labels are the same after the notes are taken off,
  and that name no volume, are the files of one book (al-Maqqari, Nafh al-tib, Bulaq: 2 files). The list does not
  say which volume each file is, so the labels 1, 2 only order the files and the record says "in 2 files". Two
  items that the list calls the same volume of one journal are two scans of that volume: one is cited, the other
  is kept in `x.alt` (Archives marocaines, vol. 14). The record has the class of the cited scan. A scan in
  `x.alt` that the material gives a stricter class keeps it there (`lic`, written by `xAlt`).
- **Volumes of a catalogue set.** The label of a volume is the one that the catalogue states: "v.2", "juz 2",
  "nisf 1", "juz 28:qism 7/1" (`parseVolume`; a part inside a volume gives `28-qism7-1`). "2 v. in 1" is the number
  of volumes in one binding and names no volume. Several scans with the same stated volume are one volume: the
  better scan is cited, the others are kept in `x.alt`. Where the catalogue states no volume for the scans of a
  record, the scans are files in the order of their identifiers and the record says "in n files". `x.vols[].said`
  keeps the words of the catalogue, so a test can hold every label against them.
- **Copies in Arabic Collections Online.** The volumes of one catalogue record are one book. Two records of one
  edition (same title, author, year and town, same stated volumes) are one book: the scan with text is cited, the
  other is kept in `x.alt`. A heading of the author with and without the article "al-" is the same author. A copy
  that states "v.1" and a copy that states no volume are not joined. The same edition at the Internet Archive stays
  a second record.
- **Id.** `source/<author>-<short title>` in ASCII, with the volume for a single volume of a set and for every volume
  of a journal. No identifier of a holder, no repeated word, never cut inside a word. A long title gives way to the
  words that tell the book apart: the volume, the town and the year are never cut off. When two books offer the
  same slug, neither takes it. A list book then adds the editor or translator, a further part of the label, or the
  year. A catalogue book adds what its record states: the town, the year, the volumes that the record holds
  (`vols-1-6`), "no place" where the record names no town, or the printer. A book whose every slug is also the slug
  of another book stops the run (`idOf` throws): the tool makes up no id with a number at its end. A person then
  reads what tells the two apart and writes a word for the scan in the hand list. The tool writes no `aliases`: no
  record of the library is published yet, so an id that a rule changed has no former address to keep.
- **Hand list** (`schema/library-books.json`). `volumes`: the label of a file whose name does not state it (5 rows,
  each says where it was read). `readings`: the reading to cite where it is not the one the rule gives (empty).
  `ids`: a word for the id of a scan that the material does not tell apart from another book (1 row: the second
  scan of the Tashawwuf of Ibn al-Zayyat, until its title page is read).

## What a record holds

`id`, `kind`, `label`, `names`, `desc`, `start` and `end` (year of print), `facts` (author, issued by, editor,
translator, year, series, publisher, language, volumes or files, pages), `ext` (`ia` or `aco`), `lic`, `page`,
`src`, `prov: {by: 'ingest/library', v: 2}` and `x`: `x.vols` (one row for each volume: `v` its label, `ia` or
`aco`, `said` the volume in the words of the catalogue, `file` for one of several files, and for a volume with text
`f` the folder in the index, `n` the pages with text, `r` the reading, `skip` the hidden leaves), `x.indexed`,
`x.pages`, `x.alt` (other scans of the same volume, with `lic` where the scan has a stricter class than the record),
`x.other` (readings in the index that no volume cites) and `x.basis` (where the licence class comes from).
`src[0]` is the holder of the scan: `source/internet-archive` or `source/arabic-collections-online`, with the
identifier of the item and its address. `src[1]` of a list book is `source/morocco-museum`: the label is the
museum's reading. The page of a book shows a row "Rights" with the class in words and what the museum does.

## Statuses and licence classes

| Status | Meaning | Stated in | Class | Copy |
|---|---|---|---|---|
| `pd` | Printed before 1931 by the Internet Archive's metadata: public domain in the United States | `scripts/countries/morocco-books.json` `note`; `scripts/books.py` line 13 | `pd` | yes |
| `read-only` | A modern edition, translation or study, or a book that cannot be dated: read and cited, never republished | same note; `scripts/books.py` line 18 | `read-only` | no |
| `morocco-pd` | Public domain in Morocco by the author's death (Law 2-00 as amended by Law 34-05); status in the United States not checked | same note; `scripts/books.py` line 16 | `morocco-pd` | no |
| `aco`, every volume printed in or before 1930 for sure | A volume of Arabic Collections Online: the collection states that its books are in the public domain, and the year of print confirms it | `scripts/aco.py` lines 24-26; `scripts/index_ocr.py` line 23 | `pd` | yes |
| `aco`, printed after 1930, or the last year of print is not known | The same statement of the collection, which the year of print does not confirm | the same lines; decision D54 | `stated-pd` | no |

The classes are those of `schema/licences.json`. `licenceOf` (`tools/ingest/lib/library.ts`) maps a list book by
its status and a catalogue volume by the sentence of the manifest. A rights statement of the scan that is stricter
wins: the uploader's words, the address of a licence, and the Internet Archive's field `possible-copyright_status`
(empty for every item of this harvest). Two `pd` items carry a non-commercial licence and are `nc`. A book takes
the strictest class of its volumes (`licenceOfGroup`). `RANK` orders every class of the schema from the one that
allows most to the one that allows least: the classes that allow a copy, then `no-known-restrictions`,
`stated-pd`, `morocco-pd`, `official-cite`, `read-only`, `nc`, `link-only`, `unknown`, `withdrawn`. A test holds `RANK` against the
schema, so a new class cannot stay without a place.

`licenceOfBook` (same file) holds decision D54, as decision D66 amends it: "public domain" on the word of the
holder alone is not enough to copy text. The year that decides is the latest year in which a volume can have been printed (`lastPrintYear`,
`latestYear`). Every cited volume is read. For "1930 to 1933 or 1934" the year is 1934; for "between 1917 and
1930" it is 1930. An open date ("1930-"), a year with a question mark, a Hijri year alone and no date give no known
year. Of the 447 records of Arabic Collections Online, 138 are `pd`. 309 are `stated-pd`: 211 printed after 1930,
39 with no year, 35 with a question mark at the year, 24 with an open date. The museum reads and cites them, shows
the holder's statement and the reason in `x.basis`, and copies nothing. A book that a harvest list names was
judged by a person and keeps its status.
The records by class: `pd` 416, `stated-pd` 309, `read-only` 91, `morocco-pd` 11, `nc` 2 (829 records).

A record whose words match the content-safety list is not written (`heldForSafety`). The report of the run names
the scan (`held_for_content_safety`). One book is held today: its title uses, in the sense of a medieval state,
words that the list reads as the name of a listed group. Only the founder adds a phrase to the part of the list
for names that look alike (`plan.md`, section 5).

## What a page number means

`p.<n>` is page `n` of the cited reading of the volume (`x.vols[].r`). It is not the printed page number.

- `r: "vision"`: the museum's own OCR. Page `n` is page `n` of the PDF file. It is cited where the index has it.
- `r: "ia"`: the text of the Internet Archive. It counts every leaf of the scan from 1, also the leaves that the
  reader and the PDF do not show. `skip` lists those leaves. A text taken from the DjVu file counts the PDF pages.

The address of a leaf is `https://archive.org/details/<id>[/<file>]/page/n<k>`, with `k` = `n` − 1 − the number of
`skip` entries below `n`. `citelib.leaf_address` and `scanAddress` (`site/lib/scan.ts`) make the same address;
`tests/library/leaves.json` holds the cases for both. A page that is itself in `skip` has no address: both
functions refuse it with an error, and the checker gives `page-missing`. Checked in a browser on 26 December 2026:
index page 120 of `histoiredelafriq01merc_0` is printed page 79, and `/page/n116` opens it. A reading never changes
under a record:
when a new reading arrives, the old one stays cited, unless a person moves the book in the hand list.

## The front part of an account

An account `content/en/<class>/<slug>.md` begins with a front part between two lines of `---`. `splitFront`
(`site/lib/prose.ts`) reads it, and a line that is not in this table stops the build.

| Line | What it says |
|---|---|
| `by:` | Who wrote the text; for a model, the name of the model. Always there |
| `written:` | The day, as `2026-12-24`. Always there |
| `revised:` | Who changed the text later, and the day: `Claude Opus 5.6, 2026-12-24`. One line for each change |
| `care:` | The kinds of the care notice, with commas: `violence, famine`. Only where the account tells of painful history (`docs/editorial/frames.md`, frame 4). The record must have the same kinds: the check `care` compares them (`17-perspectives.md`, section 7) |

A story has the lines `title:`, `kind:` and `line:` too.

## How a writer cites and checks

    python3 tools/cite/find.py "Tarifa Safer" --book ibn-khaldun-histoire-des-berberes   # which page says it
    python3 tools/cite/page.py ibn-khaldun-histoire-des-berberes v.4 p.85                # read the leaf
    python3 tools/cite/verify.py --verbose content/<file>.md                             # check the markers

- One volume: `{cite:al-nasiri-kitab-el-istiqca-tome-4 p.181}`. Several volumes need `v.<label>`:
  `{cite:ibn-khaldun-histoire-des-berberes v.4 p.64}`.
- The checker takes the names (words with a capital, not the author's name) and the numbers of two digits or more
  from the sentence. Without a hint, half of them must be on the cited page (`citelib.needed`). Numbers of one or
  two digits alone prove nothing: a page number is on most pages.
- The page before and the page after are read too, to help the writer. Words that are only there give the status
  `neighbour-page`, and the run fails: read that page, and put it in the marker if it is the page of the sentence.
- A French page seldom shows English names. Numbers pass as they are. Close spellings pass by rule (Yaqub and
  Yacoub). Other forms need a row in `tools/cite/variants.json` (Marinid and Mérinide, Tangier and Tanger); a form
  goes in when it is on 5 pages or more of the index.
- Where the page uses another word, the marker gives words of the page as a hint:
  `{cite:ibn-khaldun-histoire-des-berberes v.4 p.64 "Maroc|668|septembre 1269"}`. De Slane writes "Maroc" for the
  town of Marrakesh: that belongs in a hint, not in the list of forms.
- A hint of two or more parts decides (decision D65): the cited page must show every part, and the terms of the
  sentence are not counted. The accounts are English and most sources are French or Arabic, so the terms are often
  not on the page that supports the sentence. A hint of one part adds proof only: the cited page must show it and
  also half of the terms. So a sentence without a name and without a number needs a hint of two parts.
- A part of a hint needs a word of three letters or digits that is not a word of grammar: "de", "de la" and "12"
  are refused as a fault of the marker (`weak_hint` in `citelib.py`, `weakHint` in `markers.ts`).
- Statuses: `verified`, `unverifiable-by-index` (the volume has no text: a person must open the leaf),
  `page-missing`, `terms-missing`, `neighbour-page`, `source-missing`. The last four fail the run and the check
  `cites`. A `verified` result says in `by` what verified it: `hint` or `terms`.
- The checker proves that the words are on the page. It does not prove that the page says what the sentence says.
  Before a set of accounts merges, a fresh reader reads a sample of its citations against the text of the pages.

## The documents shelf

Decision D70. An official document (a report or a resolution of the United Nations, a page of a court, a later treaty
or law) is a source with pages, like a book. The checker reads the cited page of the document itself.

- **The list** is `schema/documents.json`; its `about` explains each field. Every value is read from the document. A
  value that the document does not print is null. Where a web page prints only the day of its last change, `date_is`
  says "last updated", and the record has no date of its own.
- **The files** are on the harvest drive and never in git: `$MUSEUM_RAW/documents/official/<slug>/original.pdf` or
  `original.html`, as fetched, and `pages/0001.txt`, `0002.txt`, …
- **The text.** A PDF is read page by page with `pdftotext -layout`. This text layer sometimes puts a space inside a
  word ("Missio n"): a hint then needs another word. A web page is one page. Its text is what stands in the outermost
  `<main>`, without menus, forms and scripts, and without an article inside an article (the card of another page). A
  notice that the site puts above the text is kept, so read the page before you give its words to its author.
- **The index** is `$MUSEUM_WORK/index/documents.sqlite` (`MUSEUM_DOCS_INDEX` names another place). It has the tables
  of the library index. The build stops when a sha256, the number of pages, the symbol or the day on page 1 is not
  the one of the list. The same files give the same bytes.
- **The record** is `source/<slug>` in `data/source/documents-00.jsonl`, of the kind `document`, with
  `x.shelf: "documents"`. This word sends `find.py`, `page.py`, `verify.py` and `hard-facts.py` to the documents
  index; every other source is read in the library index. `find.py` searches both shelves and names the shelf of each
  hit. When one of the two indexes is not there, it stops.
- **`p.<n>`** is page `n` of the PDF, counted from 1. The link of a verified citation is the address of the publisher
  with `#page=<n>`. A web page is cited as `p.1`; its link is the plain address, and its note names no page.
- **The class** is `official-cite`: the museum cites the document and may quote one short phrase under the name of its
  author. It copies neither the file nor its text, and mirrors nothing. The page of the source says so.
- **The check `sources`** holds the list and the records together: each entry has a record, each record of the kind
  `document` has an entry, the address is https, the class is known, the sha256 is 64 hex digits.

To add a document that is fetched already:

    shasum -a 256 <file>                                  # then write the entry in schema/documents.json
    python3 -I tools/library/documents.py --store <slug> <file> --fetched 2026-12-26T13:24:11Z
    python3 -I tools/library/documents.py                 # checks every file and builds the index
    node tools/ingest/documents.ts                        # writes the records
    python3 -I tools/cite/page.py <slug> p.1              # read the page before you cite it

`--store` copies the file, makes the page texts and adds one line for each stored file to
`$MUSEUM_WORK/pending-manifest.jsonl`. The lines are moved to the manifest of the harvest by hand. No tool here makes a
network request. A host is asked only when its robots.txt allows it (decision D63).

The shelf holds 14 documents with 106 pages (26 December 2026): one resolution, five reports of the Secretary-General
and eight web pages, all on Western Sahara. Some of them were followed by newer documents that the museum could not
fetch: the reports S/2025/612 and S/2026/781.

## Open for Set 6

- **"In the library" matcher.** No record of a person or a work points to its book yet.
  The file `index/*-books-morocco-relevant.json` is no input for it: it lists 154 books of the sister museum's index
  that name Moroccan places, none of them a scan of this harvest. It is a reading list.
- **Modern documents.** `tools/library/modern-documents.json` is empty. The path through `lib/documents.ts` works
  with an empty list and writes no record. The reader of those documents is not built. The documents shelf (above) is
  the way for an official document. A row of this list would be a record of the kind `document` outside
  `schema/documents.json`, which the check `sources` refuses: decide which list such a document belongs to first.
- **OCR still running.** 30 of the 567 volumes of Arabic Collections Online have text. After new text is indexed,
  run both steps again: `x.indexed` and `f` change, ids and labels stay.
- **Texts without a file.** For 5 items with several files the Internet Archive's text belongs to a file that the
  harvest does not hold. It is kept in `x.other` and no volume cites it. 19 lending items have no PDF at all.
- **Folder names.** 7 folders of the index have letter and mark apart; records write composed letters.
  `tools/cite` looks up both forms. The site's reader and `scripts/index_ocr.py` do not yet.
- **Not joined, for lack of a statement.** al-Maqqari, Analectes, tomes 1 and 2; al-Nasiri, Cairo printing,
  volumes 1 and 4; an edition held by both the Internet Archive and Arabic Collections Online.
- **Holders.** `schema/sources.json` needs rows for the Internet Archive and Arabic Collections Online.
- **A year with a question mark.** 18 books printed before 1931 by a year with a question mark ("1320 H., [1902?
  M.]") are `stated-pd`, because the year is not known for sure. The same statement often gives the Hijri year.
  A rule that takes the Hijri year as a second witness would make most of them `pd` again. That is a decision for
  the founder (D54); the tool does not convert a Hijri year today.
- **The second scan of the Tashawwuf.** `schema/library-books.json` (`ids`) gives it the word "second scan". The
  list names no edition for it. When a person has read its title page, the word of the edition replaces it.
- **Names cut by a file name.** Three names of Bibliotheca Alexandrina scans end in the middle of a phrase: the
  title in the Internet Archive is a file name of limited length. They are kept as the catalogue gives them.
