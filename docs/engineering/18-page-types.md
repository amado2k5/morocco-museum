# 18 · The page types that phase A still owes

Written on 26 December 2026 from an inventory of the generator (57 page families, 41 built, 16 not built) laid
beside the concept (`02-concept-and-journeys.md`). Each line is a decision. "Phase A" means: built and checked
in phase A with one real example. What is built, with its code, is in `20-page-types-built.md` (since 26 December 2026); a part
without a record yet is tested on an invented one there. "Work order" means: the type exists after phase A and the work order fills it.

## 1. Classes without a record

One real record of each goes through ingest, page, search, map and graph in phase A. The record is chosen so
that it also serves an example page of the editorial frames.

| Class | The record of phase A | Source | Also serves |
|---|---|---|---|
| event | The Rif War | Wikidata | frame 4 (the care notice) and the card on poison gas |
| group | The Andalusis of Morocco, or the group of the stored Wikidata nearest to it | Wikidata | the Andalusi strand |
| work | The Rawd al-Qirtas of Ibn Abi Zar, tied to the scans of its editions in the library | Wikidata and the library | "a work and its sources" |
| topic | Tifinagh | Wikidata and the official texts | the Amazigh strand; the card on the script |
| route | "Roman roads of Tingitana", one route with every stretch as a row and as a line on the map | the Itiner-e data on the drive | the display of rows; ordered stops come with the crossings of work order 14. The page is built; `main` has no route record, and work order 14 writes it |
| object, media, holder | One object of the Marinid age at the Metropolitan Museum of Art, with its picture | the Met's open access files on the drive | the picture road: derive, card, pack, review |
| media with human remains | One open picture of the finds of Jebel Irhoud | Wikimedia Commons | frame 5 |
| story | The perspectives on Western Sahara | the documents of the United Nations | frame 2 |
| a record of islam.museum | One person of islam.museum who is tied to Fez | islam.museum's repository at a recorded commit | the notice "Kept by islam.museum" |

## 2. The floor of a page (target T6)

A record of a class that gets pages has a page only when all three hold. Below the floor it is a row on the
page of its parent and an entry of the search, and it is no node of the graph.

1. It has a label in English and one line "In one line" that is not a raw description of a source.
   One exception: a monument whose only Latin-letter name in a source is French. A proper name in Latin letters from a source
   counts as its label, tagged `fr`.
2. It has a stated tie to Morocco: a place of the museum, a state of the museum, a chapter, or a link to a
   record that has one (`schema/ties.json`).
3. It has something to read or to see beyond its name: an account; or a picture; or three or more sourced facts
   or links of different kinds; or, for a place, a position. For a road only one thing counts: two places with a record
   on it, each named by a source (work order 14, rule 17).

The generator applies the floor, the check `gaps` counts what lies below it by class and chapter, and the
method page states the numbers.

Decision D7 (every place with a position has a page) stands for places. A douar is the exception: it has a page only when it
has a position from a second source and a second fact, by `19-source-shapes.md`, section 2. The others are rows of the page of
their commune.

## 3. Parts and pages that the concept promises and the code does not have

| Promise | Decision | Where |
|---|---|---|
| Deep time on a page of its own, with its own scale | Phase A: `/time/deep/`, a vertical scale in thousands of years with the two first chapters and their sites; the Turns begin after it | time templates |
| A door page: every example on a map, the door's words in Tamazight, its people, objects and books, and a show | Phase A for one door (the mellah, with the account of the Jewish strand); a word in Tamazight only from a source | door template |
| The rows of the Roman route, and the ordered stops of a crossing | Phase A, with the route record | record template |
| The perspectives card | Phase A (`17-perspectives.md`) | record and story templates |
| "Walk the land": about 25 stops, one picture, three sentences and one question at each; "What you saw" as a map | Phase A: the story kind `walk` with three real stops from the slice; the 25 stops are a work order | story template |
| The neighbours of a place | Phase A: the six nearest places of the same kind or higher, by distance, with the distance in kilometres | record template |
| "How to cite this page" on a chapter | Phase A | chapter template |
| For the traveller: a land's monuments by chapter, a printable list for a province, a link to official visitor information | Phase A: the part "What to see" on a land and on a province; the print style; one link, read back first | land and place templates |
| The atlas at `/land/atlas/`, and the switch for a boundary | Phase A (`07-maps.md`): the switch exists and is tested; version 1 registers no boundary | atlas |
| The People hall by families and dynasties, faiths and orders, languages; the Library by kinds of source, and the page of the three scripts | Phase A for the hall pages, on the kinds of `schema/kinds.json`; they show a group only when it has a record | hall templates |
| A village without a position as a row on its commune's page; mosques listed on the page of their place | Phase A for the part; the rows come with the work orders of villages and of monuments | record template |
| The drawing of a khettara and of each door | The eight door drawings exist. The khettara is drawn with its topic's account in a work order, from the cited source |

## 4. What reads wrong today, and the repair (all in phase A)

- The column "Used by" of the table of names is empty on every page. It is hidden while it is empty. It is
  filled only from a source that says who used the name (the language tag of the form is not enough).
- A source page prints an internal file path of the harvest. No page prints a path of the builder's machine or
  of the harvest; a check on the built pages holds it.
- The home page counts "1 states and dynasties, 0 events". A count of nought is not shown, and one is singular.
- A hall or a search list without content says so in one sentence.
- Strings about stone vessels came with the engine and name nothing in this museum. They go.

## 5. The head of every page, final before the first deploy

A change to the head rewrites every page in the bucket (about one write for each page, from an allowance that
all museums share). So the head is settled in phase A: the preview card (JPEG, 1200 × 630, none for human
remains, hidden pictures or pages with a care notice), the font preloads for the Latin, Arabic and Tifinagh
faces with a layout that does not move when a font arrives, the theme colour, the links for the search and the
feeds. After phase A the head changes only by a decision. It is final since 26 December 2026 (D74): the table is in
`03-design-system.md`. The museum has no feed, so no line names one.
