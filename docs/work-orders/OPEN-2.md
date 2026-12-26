# What is open in the work orders 06 and 10 to 15

Written on 26 December 2026 by the drafter, for the builder of phase A. Each point can be answered in one line ("06-1: a").
The numbers were read from the files on that day. A point whose answer is "as it leans" needs no more words. Paths of sources
are below `/Volumes/LaCie/morocco-museum-raw/`.

## 06 · Events, works, groups and subjects

- **06-1 · Kinds of event beyond the list.** Document 19 names elections and the brief for the classes does not; neither
  names protests, summits, censuses, accidents, epidemics or famines. Of the 465 events with the country Morocco or a tie,
  216 are elections (the largest kind), 12 protests, 7 summits, 7 censuses, 6 accidents, 4 epidemics and 1 famine.
  - a. Only the list of document 19 without elections; epidemics and famines are added; all others are counted.
  - b. Elections too, as rows of one table on `period/morocco-today` and the chapter before it, without pages.
  - c. Everything with a tie. Cost: nearly half of the hall of events could be elections.
  - Leans to b: the floor of `18-page-types.md` gives most of them no page anyway.
- **06-2 · Is "country: Morocco" a tie for an event?** 389 mapped events name the country, 187 a place or a participant of
  the museum.
  - a. No: the event is counted and left out. b. Yes, with the tie "in Morocco" and no edge to a place; the floor decides the
    page.
  - Leans to a: document 19 asks for a place or a state as a party.
- **06-3 · Groups of the present.** 201 football clubs, 68 government bodies, 64 parties, 54 universities, 28 institutes, 23
  sports clubs have the country Morocco or a tie. Document 19 names none of them except parties before 1956.
  - a. None. b. Universities and institutes only (they hold books and objects). c. All with a seat in a place of the museum.
  - Leans to a, with one exception that needs a word: a university that is a monument already (al-Qarawiyyin) stays one
    there.
- **06-4 · New lines of `schema/topics.json`.** Phase A writes seven. Order 06 finds more leads (the 19 items `practice` of
  the checked list, the concepts of islam.museum).
  - a. The worker writes none; the list of leads comes back to the builder once. b. The worker adds those that two sources
    name.
  - Leans to a: "only a line of the list" is the rule.
- **06-5 · The dahir of 16 May 1930.** The register of the frames wants `event/dahir-of-16-may-1930`. Wikidata types Q932968
  as a legal text, which our map turns into a `work`, and `schema/kinds.json` has the kind `dahir` under `work`.
  - a. An event (its promulgation and what followed), with the id in the list of fixes; no work. b. Both, linked. c. A work,
    and the register changes.
  - Leans to a: the register and its cards name that address.
- **06-6 · The map of shaking of an earthquake.** The two folders hold several products of the USGS, with pictures among
  them.
  - a. The intensity picture of the product `shakemap`, reviewed in order 12. b. None; the epicentre stands on the museum's
    own map.
  - Leans to a (document 19 says "the shaking map as media"). Such a picture draws borders: the builder should see the two
    before.
- **06-7 · Income per person: which series.** The file has four that fit: `NY.GDP.PCAP.CD` (1960 to 2025), `NY.GNP.PCAP.CD`
  (1968 to 2025), `NY.GDP.PCAP.KD` (1966 to 2025), `NY.GDP.PCAP.PP.CD` (1990 to 2025).
  - a. `NY.GDP.PCAP.KD`, constant dollars of 2015: the first and the newest year can be compared. b. `NY.GNP.PCAP.CD`, the
    World Bank's own measure of income.
  - Leans to a: two values side by side invite a comparison, and current dollars mislead.

## 10 · Objects

- **10-1 · Cleveland's place stands in `culture`.** Example: "Africa, North Africa, Morocco, Fes, Moroccan embroiderer". The
  tie rule finds 1 of 52.
  - a. The tool splits `culture` at the commas and reads the parts as a place field, for this holder only, by names of the
    list; "Moroccan" as an adjective stays culture. b. The rule stays, and 51 objects are left out.
  - Leans to a: the words are the holder's and name the place.
- **10-2 · Princeton's 8 pictures.** Document 19 says that Princeton comes without pictures. The manifest has 8 live lines of
  the class `pd` from media.artmuseum.princeton.edu; 3 belong to tied objects (140545, 45564, 47786). 60 metadata lines have
  the class `unknown` ("open API (facts)").
  - a. Use the 3, and the facts of all under the name of the museum. b. Facts only. c. Ask the ground work first whether the
    host's robots.txt was read.
  - Leans to c, then a.
- **10-3 · The 8 coins of Berlin.** All are denarii of Juba II struck at Caesarea, in today's Algeria. No place ties them.
  The licence and the pictures are open. `plan.md` 4b asks that the robots.txt of ikmk.smb.museum be read.
  - a. In, by the ruler, when Juba II is a person record of order 03 (tie `c` widened from "maker" to "issuer"). b. Out.
  - Leans to a: the kingdom of Mauretania is a chapter of the museum, and the coins of the closed holder went out with D63.
- **10-4 · The Walters.** The rule ties 0 of 22,193 rows. By reading I found four of Morocco: 19983 "Poultry Market,
  Tangiers" and three maps of the coast (79857, 79858, 79859). No picture is on the drive.
  - a. No tool; the holder is a row of `gaps.json`. b. A tool for four objects without a picture.
  - Leans to a: a page would hold little to see. This makes the order one holder shorter.
- **10-5 · Works in copyright.** Of the 62 tied works at the National Gallery most are modern photographs without an open
  picture, and so are many of the 29 title ties in Minneapolis.
  - a. A record with facts and a link; below the floor it is a row at its holder. b. Only objects that are free or older than
    1900.
  - Leans to a: facts are free, and the floor already protects the visitor.
- **10-6 · "Tangiers".** The list of names has Tangier only, so "A Street in Tangiers" (184172) and "Market in Tangiers"
  (161148) are tied to nothing by that word.
  - a. The older English forms are added to the names of the place, tagged as old forms, from a holder's title as their
    source. b. A list for the tie rule only.
  - Leans to a: the concept's "Who used this name?" wants them.

## 11 · Pictures from Commons

- **11-1 · The linker does not exist here.** The tools and the lists name `tools/ingest/pictures.ts`. Only its libraries are
  in this repository; the reference clone of the sister museum has it.
  - a. Phase A brings it back before the checkpoint, with its rule for the sets. b. Order 11 brings it back.
  - Leans to a: it decides which picture leads a page. **Order 11 cannot end without it.**
- **11-2 · Which file says what a set shows.** Document 19 names `schema/commons-places.json` for "this set is this place".
  That file holds words for places at home and abroad, and no sets.
  - a. A new list `sets` in the same file: `[set, record id]`, written by the builder for the sets that name one thing
    (`volubilis`, `bahia-palace`, `koutoubia-mosque`, `chellah-sala-colonia`). b. No tie by set at all; P18 and P373 only.
  - Leans to a. On that day only 42 of the 672 picture statements had their file on the drive, so the sets carry most of the
    pictures.
- **11-3 · The size of the first round.** 21,765 files cannot all be looked at one by one before the launch.
  - a. At most 3 for each record, records of importance 1 and the doors' examples first, 3,000 in all. b. 12 for each record.
    c. Another number.
  - Leans to a. At six on a sheet, 3,000 are 500 sheets; 21,765 are 3,628.
- **11-4 · Maps of history made by users of Commons** (548 lines in one set).
  - a. None. b. Only scans of printed old maps, as sources with their year. c. All, with a word on the borders.
  - Leans to b: no page draws a border without its source and date.
- **11-5 · The class of the Perry-Castañeda maps.** The manifest lines carry no class; their sentence says "US government
  work (Army Map Service) or published before 1931", without saying which file is which.
  - a. The 263 sheets as `us-gov`; of the other 8, those printed before 1931 as `pd`; the rest is cited and linked. b. All
    cited only.
  - Leans to a.

## 12 · The picture review

- **12-1 · Who looks at every picture.** D71 asks for every one. With 11-3 a that is about 3,000 pictures.
  - a. Phase B's worker looks in rounds of 300, and a fresh helper sees again what section 8 lists. b. The builder looks at
    the sensitive sets, the worker at the rest.
  - Leans to b: nine of the 14 hidden pictures of the Met needed a judgment on how a person is shown.
- **12-2 · Nobody here reads Arabic for the museum.** Six pictures wait for a reader already, and mosques, coins, tiles and
  manuscripts will bring many more. A gate or a minaret with a band of writing is hidden too, if the rule is taken by its
  word.
  - a. The rule holds for objects, coins, tiles and manuscripts; writing on a building seen from outside is `ok` when the
    alternative text says "a band of Arabic writing" and no more. b. The rule holds for everything. c. The founder names a
    reader.
  - Leans to a, and c for the rest. **Without an answer most monuments have no picture.**
- **12-3 · Who deletes the hidden files in the work folder.** 40 files of hidden pictures and 10 cards of the withdrawn coins
  lie there. The rule says: delete nothing that you did not create.
  - a. The worker deletes, after the list stands in `picture-review.md`, only files that the museum's own tools made. b. The
    founder.
  - Leans to a: they are derivatives and can be made again.
- **12-4 · `hidden-files.ts` lists Commons only.**
  - a. Phase A widens it to every source, so that one tool prints "Files to delete". b. The list is made from the check
    `reviewed`, by hand.
  - Leans to a: the list goes to the founder, and a hand-made list has gaps.

## 13 · The terrain tiles

- **13-1 · "One archive at a time".** The brief for this order asks for it. The tool draws both themes together, block by
  block, in one process and one store, with 1.6 GB at its peak.
  - a. One run for both, as built. b. An option for one theme. Cost: the sources are read twice, so nearly twice the hours.
  - Leans to a; the order is written so.
- **13-2 · The licence of the height model.** The harvest line has the class `cc-by`. Its own terms are only linked from the
  page that the drive holds (`07-maps.md`, section 5).
  - a. The build goes on, and the upload waits until the notice is read. b. The build waits too.
  - Leans to a: the notice changes the credit line, and the credit is inside the archive, so a change after the build means
    **edition 2 and 6.7 hours again**. Read the notice before if possible.

## 14 · Roads and crossings

- **14-1 · What is one Roman road.** Document 19 says: segments with one name are one route, and the stops are the Pleiades
  places at the ends. In the data a name is a pair of neighbours ("Tingi-Tamuda"), so 57 segments give 30 short routes; only
  17 segments have a listed place near both ends; no segment is without a name.
  - a. Two or three roads, whose order of stops the builder fixes from the Antonine Itinerary in a book of the library; each
    pair is a stretch. b. 30 small routes. c. One route, "Roman roads of Tingitana", with all stretches as a list.
  - Leans to a, on the model of the road that phase A builds. Document 19's row then changes.
- **14-2 · The 25 sea lanes.** They have no date, and many run to Ostia or Carthage.
  - a. Left out and counted. b. Kept when one end is a port of Morocco, as `sea-route`.
  - Leans to a: they are drawn by a model, not named by an ancient source, as far as their fields say.
- **14-3 · The gazetteer gives no source for a route.** The rule is "a road has a source for each stretch". al-Thurayya's
  route has two ends and a length, no book.
  - a. The gazetteer counts as the source of the stretch, with the words "drawn by al-Thurayya after the Arab geographers",
    if its readme says so. b. A stretch is used only when a book names it too.
  - Leans to b for a page, and a for a row at the place.
- **14-4 · The books for the crossings.** The concept names the caravan roads, the Atlas passes, the Taza corridor and the
  Strait; no document names a source with pages.
  - a. The builder names one book for each. b. The worker searches the index and brings a list of pages back before writing.
  - Leans to b, as one question for all.

## 15 · Time and the Turns

- **15-1 · The books of the Turns, and order 08.** Every statement needs a page, and the list of orders lets 15 start after
  03 and 06 only.
  - a. 15 also waits for 08, and the builder names one general history for all chapters and one work for each chapter that it
    does not serve. b. The worker chooses from the index.
  - Leans to a: 19 chapters from one voice are comparable; the choice of the voice is no worker's matter.
- **15-2 · Chapters without one leading power.** Phoenician and Punic shores, After Rome, the conquest and the great revolt,
  the Zenata emirates, the Wattasids and the Portuguese coast, zawiyas and corsairs. `who` takes several states, but the
  marks do not say whose they are, and the launch check wants a line for all 19.
  - a. The marks are those of the power that sat in Fez or Marrakesh, or else of the state that the chapter is named after;
    the others are named under `beyond` or in the account. b. A mark gets a field `of`. That is a change of the design. c.
    Such a chapter shows places without a power (`sites`), as deep time does.
  - Leans to c for the chapters before 788 and to a for the others.
- **15-3 · The Sahara tile since 1956.** Marking the land "reached" says who holds it.
  - a. In the chapters since 1956 no tile is marked `reached` or `partly` for any land of Western Sahara; the page has the
    standing note and the link to the story. b. `partly`, with the note.
  - Leans to a: the frames forbid a verdict. The land also holds ground north of 27°40′, so a has a cost: Oued Noun stays
    empty too.
- **15-4 · Days without a record.** On that day the records held 30 dates to the day, for 366 pages.
  - a. All 366 stay, with their sentence and the links to the nearest days; the empty ones stay out of the sitemap. b. Only
    days with a record have a page.
  - Leans to a: "Today" must open on every day.
- **15-5 · `14-calendar.md`.** `calendar.ts` cites it and `plan.md` counts it among the documents to write.
  - a. Phase A writes it before the checkpoint. b. Order 15 writes it from the code. c. The citation goes.
  - Leans to a: the rules on calendars are decisions.
