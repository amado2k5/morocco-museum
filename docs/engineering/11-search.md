# 11 · The search

The page `/search/`. This document says what the code does today. The search runs in the browser of the visitor, over small files
that the build writes. Nothing is sent but the requests for those files.

## 1. The files

| File | Role |
|---|---|
| [`site/scripts/search-keys.js`](../../site/scripts/search-keys.js) | cuts a name into keys, rates an answer, looks a query up. The build and the page both use it, so a name is cut in one way only |
| [`site/lib/search.ts`](../../site/lib/search.ts) | writes the names index |
| [`site/scripts/search-text.js`](../../site/scripts/search-text.js), [`site/lib/texts.ts`](../../site/lib/texts.ts) | the same two parts for the texts |
| [`site/lib/guides.ts`](../../site/lib/guides.ts), `schema/search-guides.json` | the guides, the famous names, the people to start with |
| [`site/scripts/search.js`](../../site/scripts/search.js) | the page: it asks for the files and writes the results |
| [`site/templates/halls.ts`](../../site/templates/halls.ts), [`site/templates/arabic.ts`](../../site/templates/arabic.ts) | the A–Z lists and the lists of places by Arabic name |
| [`tools/check/search.ts`](../../tools/check/search.ts) | the checks of section 10 |

## 2. What a visitor can type

A name in English, in Arabic or in Tifinagh, with or without accents, vowel marks and spaces; a name with its province behind it; the
number that a holder gave to an object; a number of Wikidata, Pleiades, GeoNames or VIAF, or the web address of an entry of Wikidata;
or words of a text. A query of one letter finds nothing (`MIN` is 2).

## 3. The names index

- Every record with a name is in it, by its label and by every one of its names. A record below the floor of a page keeps an address
  of its own there, which leads to the page of its parent (`entryUrl`).
- A douar without a record is in it too, by the name of the census (`site/lib/villages.ts`). Its entry leads to its line on the page of the
  commune, `#row-place-list-<number>`. `/search/index.json` counts these entries apart (`rows`).
- `norm` gives the plain form: lower case, no accents, no vowel marks, one form for the letters that writers of Arabic exchange. The
  words of `STOP` and the Arabic article are no keys.
- One file stands for each beginning of a key: `/search/idx/<beginning>.json`. A file with more than 1,500 entries is split by one
  more letter (`SPLIT_ABOVE`), to ten letters at most. A word that cannot be split keeps its 500 best-known names (`COMMON_ABOVE`),
  and a split file keeps the 60 best-known names below it (`TOP`). `/search/index.json` names the split and the common words.
- A name longer than 120 signs is held by its first words (`NAME_MAX`). A name that more than 50 objects share is one entry, which
  leads to a list of them (`GROUP_ABOVE`).
- `/search/id/<last two digits>.json` holds the numbers of the other lists.

## 4. The order of the results

| Points | The answer |
|---|---|
| 100 | the same name |
| 95, 94 | the same number of an object without its letters |
| 90 | every word of the query is a whole word of the name, in the same order |
| 80 | the name begins with the query |
| 70 | whole words in another order |
| 60, 50 | the words begin words of the name, in the same order or in another |
| 30, 20 | another spelling (section 5) |

- A record of the first rank with exactly this name stands first. A person, an event or a monument of the first rank whose name holds
  every word of the query comes before a less known record with exactly this name.
- Of equal answers the better-known record comes first, then the label before another name.
- A title before a name ("Sultan …") or the kind of a place is dropped when no record has the name with it.
- A province, prefecture or region at the end of a query keeps only the places that lie in it.
- `in=place` in the address limits the search to places. The form of the home page sends it.

## 5. Other spellings

When fewer than eight names answer (`LOOSE_BELOW`), the query is also looked up by its skeleton: the consonants in wide classes
(`skeleton`), in `/search/sk/`. These results stand apart, as similar names.

**Not built:** the French forms dj, the soft c, the final -er and the article es-. Work order 20, rule 9, asks for them.

## 6. The page without the script

It shows the A–Z lists, and `/search/subjects/` shows every guide as plain links.

## 7. The texts

- Every passage of prose is indexed: chapters, stories, accounts and the pages about the museum. A text is cut at its headings.
- `/search/text/index.json` names the passages; `/search/text/w/` holds the words, one file for each two first letters;
  `/search/text/p/` holds the passages, 16 in a file (`PASSAGES_PER_FILE`).
- An English plural is filed under its singular, and an Arabic word without its article. Nothing else is cut. From four letters on,
  the beginning of a word finds the word too, and counts less than the word itself.
- The order is BM25: a word that few passages have counts more, and a long passage does not win by its length. A page shows two
  passages first; its others stand at the end of the list.
- When no passage holds every word, the passages with the most words of the query stand there, at least half of them.
- A result shows a piece of 34 words with the words of the query marked. The formulas of honour are shown and are not looked up.

## 8. What each result says

The label, the kind, the place or the holder (for a douar the commune and the province), the years, and "islam.museum" for a record that comes from there (`hintOf`). One short
line above the list says what the answer is; a screen reader reads that line and not the list.

## 9. The guides

`schema/search-guides.json` holds five lists. They are written by hand, in work order 20.

| List | What it is |
|---|---|
| `guides` | for a subject that visitors search, the pages to begin with. It stands above the results |
| `first` | a famous name as a visitor types it, and the records that stand before all others |
| `start.people` | the people that the search page offers, each with a year in which the person lived |
| `start.connections` | the records and pairs that the Connections explorer offers |
| `typed` | queries with the page that must come first; the check asks each one |

The build stops when a guide names a page that the museum does not have, when two guides claim one word, or when a person of the list
lived at another time than the list says. All five are empty on 26 December 2026. `npm run check:launch` asks for 50 guides,
40 people, 12 typed queries and records for the explorer.

## 10. Checks and tests

- The check `search` asks the built index for every record by every one of its names, with the code of the page. The check `texts`
  asks for every passage by its own words, and looks whether its address leads to a place on a page.
- Tests: `tests/search.test.ts`, `search-text.test.ts`, `guides.test.ts`, `arabic.test.ts`.
