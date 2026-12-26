# The library and citations

## What the library is

The library is the set of scanned books that the museum can cite. Each book is one record `source/<slug>` in
`data/source/library-NN.jsonl`. A written account cites a page with `{cite:<slug> p.<leaf>}`, and
`tools/cite/verify.py` reads that page in the full-text index. The harvest of 26 December 2026 holds 1,037 scans:
470 PDF files of 434 Internet Archive items and 567 volumes of Arabic Collections Online. They make 832 books and volumes; 831 are records, and one is held back (see "Statuses and licence classes").
The index (`$MUSEUM_RAW/index/books.sqlite`) holds text for 444 of the 1,011 cited volumes.

## The two steps

    MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw python3 -I tools/ingest/library_export.py   # slow: reads the drive
    node tools/ingest/library.ts                                                             # needs no drive

1. `library_export.py` (standard library only) writes `$MUSEUM_WORK/library/scans.jsonl`: one line for each PDF
   file. A line holds what the material states: the row of the harvest list, the licence and rights of the harvest
   manifest, the catalogue fields of the Internet Archive (`META_KEYS` only; an e-mail address is removed from every
   string), the catalogue record of Arabic Collections Online, and the readings that the index holds for the file.
2. `library.ts` groups the scans into books and writes the records. It also writes
   `$MUSEUM_WORK/library/report.json` (counts, and one row for each record). The rules are in
   `tools/ingest/lib/library.ts`; the tests are `tests/library-morocco.test.ts` and `tests/library.test.ts`.

Step 2 reads its own earlier output first. A scan keeps the id of its book, the label of its volume and the reading
that its page numbers mean. Two runs on the same input give the same bytes.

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
  wrote the list ("IA date blank", "colour scan", "vols. 1 and 7 already held"). Joined volumes take the fullest label
  without the volume. A catalogue book is `<family name>, <title>` in plain letters, with `, vol. N` for one volume.
- **Names.** The title of the Internet Archive is a name in the language of the book. A title in two scripts is two
  names. A title in capitals only, or one that repeats the identifier, is no name. A catalogue book has its title in the scholar's
  letters (`ar-Latn`) and in Arabic script (`ar`). The museum translates no title.
- **Year.** A list label states a year in its last bracket: `(1856)`, `(1843-46)`, `(1310/1892)`, `(c. 1740)`,
  `(title page 1909; IA date blank)`. `(IA date 1925)` alone states none. A label that gives a year to each volume
  states none for the whole. A catalogue year is read from the date as the book prints it ("1375 H. = 1955 M.");
  "[19--]" gives none; a question mark gives "about".
- **Sentence (`desc`).** One sentence, built from the facts: "French translation by W. M. de Slane of a work by Ibn
  Khaldun, in 4 volumes, printed from 1852 to 1856." A book without a stated language has no sentence. A journal
  volume says "Journal in French, volume 13, printed in 1909." and names no author.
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
- **Copies in Arabic Collections Online.** The volumes of one catalogue record are one book. Two records of one
  edition (same title, author, year and town, same volumes) are one book: the scan with text is cited, the other is
  kept in `x.alt`. The same edition at the Internet Archive stays a second record.
- **Id.** `source/<author>-<short title>` in ASCII, with the volume for a single volume of a set and for every volume
  of a journal. No identifier of a holder, no repeated word, never cut inside a word. When two books offer the same
  slug, neither takes it: each adds the editor or translator, a further part of the label, the town or the year.
- **Hand list** (`schema/library-books.json`). `volumes`: the label of a file whose name does not state it (5 rows,
  each says where it was read). `readings`: the reading to cite where it is not the one the rule gives (empty).

## What a record holds

`id`, `kind`, `label`, `names`, `desc`, `start` and `end` (year of print), `facts` (author, issued by, editor,
translator, year, series, publisher, language, volumes or files, pages), `ext` (`ia` or `aco`), `lic`, `page`,
`src`, `prov: {by: 'ingest/library', v: 1}` and `x`: `x.vols` (one row for each volume: `v` its label, `ia` or
`aco`, `file` for one of several files, and for a volume with text `f` the folder in the index, `n` the pages with
text, `r` the reading, `skip` the hidden leaves), `x.indexed`, `x.pages`, `x.alt` (other scans of the same volume),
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
| `aco`, printed in or before 1930 | A volume of Arabic Collections Online: the collection states that its books are in the public domain, and the year of print confirms it | `scripts/aco.py` lines 24-26; `scripts/index_ocr.py` line 23 | `pd` | yes |
| `aco`, printed after 1930 or with no year | The same statement of the collection, which the year of print does not confirm | the same lines; decision D54 | `stated-pd` | no |

The classes are those of `schema/licences.json`. `licenceOf` (`tools/ingest/lib/library.ts`) maps a list book by
its status and a catalogue volume by the sentence of the manifest. A rights statement of the scan that is stricter
wins: two `pd` items carry a non-commercial licence and are `nc`. A book takes the strictest class of its volumes.

`withOwnCheck` (same file) holds decision D54: "public domain" on the word of the holder alone is not enough to copy
text. Of the 447 records of Arabic Collections Online, 166 were printed in or before 1930 and are `pd`; 281 (242
printed later, 39 with no year) are `stated-pd`: the museum reads and cites them, shows the holder's statement in
`x.basis`, and copies nothing. A book that a harvest list names was judged by a person and keeps its status.
The records by class: `pd` 445, `stated-pd` 281, `read-only` 92, `morocco-pd` 11, `nc` 2 (831 records).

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
`skip` entries below `n` (`citelib.leaf_address`). Checked in a browser on 26 December 2026: index page 120 of
`histoiredelafriq01merc_0` is printed page 79, and `/page/n116` opens it. A reading never changes under a record:
when a new reading arrives, the old one stays cited, unless a person moves the book in the hand list.

## How a writer cites and checks

    python3 tools/cite/find.py "Tarifa Safer" --book ibn-khaldun-histoire-des-berberes   # which page says it
    python3 tools/cite/page.py ibn-khaldun-histoire-des-berberes v.4 p.85                # read the leaf
    python3 tools/cite/verify.py --verbose content/<file>.md                             # check the markers

- One volume: `{cite:al-nasiri-kitab-el-istiqca-tome-4 p.181}`. Several volumes need `v.<label>`:
  `{cite:ibn-khaldun-histoire-des-berberes v.4 p.64}`.
- The checker takes the names (words with a capital, not the author's name) and the numbers of two digits or more
  from the sentence. Half of them must be on the page, or on the page before or after it.
- A French page seldom shows English names. Numbers pass as they are. Close spellings pass by rule (Yaqub and
  Yacoub). Other forms need a row in `tools/cite/variants.json` (Marinid and Mérinide, Tangier and Tanger); a form
  goes in when it is on 5 pages or more of the index.
- Where the page uses another word, the marker gives words of the page as a hint, and then the hint decides:
  `{cite:ibn-khaldun-histoire-des-berberes v.4 p.64 "Maroc|668|septembre 1269"}`. De Slane writes "Maroc" for the
  town of Marrakesh: that belongs in a hint, not in the list of forms.
- Statuses: `verified`, `unverifiable-by-index` (the volume has no text: a person must open the leaf),
  `page-missing`, `terms-missing`, `source-missing`. The last three fail the run.

## Open for Set 6

- **"In the library" matcher.** No record of a person or a work points to its book yet.
  The file `index/*-books-morocco-relevant.json` is no input for it: it lists 154 books of the sister museum's index
  that name Moroccan places, none of them a scan of this harvest. It is a reading list.
- **Modern documents.** `tools/library/modern-documents.json` is empty. The path through `lib/documents.ts` works
  with an empty list and writes no record. The reader of those documents is not built.
- **OCR still running.** 30 of the 567 volumes of Arabic Collections Online have text. After new text is indexed,
  run both steps again: `x.indexed` and `f` change, ids and labels stay.
- **Texts without a file.** For 5 items with several files the Internet Archive's text belongs to a file that the
  harvest does not hold. It is kept in `x.other` and no volume cites it. 19 lending items have no PDF at all.
- **Folder names.** 7 folders of the index have letter and mark apart; records write composed letters.
  `tools/cite` looks up both forms. The site's reader and `scripts/index_ocr.py` do not yet.
- **Not joined, for lack of a statement.** al-Maqqari, Analectes, tomes 1 and 2; al-Nasiri, Cairo printing,
  volumes 1 and 4; an edition held by both the Internet Archive and Arabic Collections Online.
- **Holders.** `schema/sources.json` needs rows for the Internet Archive and Arabic Collections Online.
