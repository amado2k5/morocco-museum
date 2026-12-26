# What phase A builds for the work orders 06 and 10 to 15

Written on 26 December 2026 from the builder's answers to `OPEN-2.md`. This list is for the builder of phase A. The drafter changed
nothing in code, in `schema/` or in `data/`. The last column says what `main` holds, or which branch is at work. The list for the first nine orders is
`_phase-a-builds.md`.

## Lists in `schema/`

| No. | File | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 1 | `schema/commons-places.json` | A new list `"sets": [[set, record id]]`, and in `about`: "sets: a set of the harvest whose category on Commons names one place or monument; the builder confirms each row". First row: `["volubilis", "place/volubilis"]`. The rows of `chellah-sala-colonia`, `koutoubia-mosque` and `bahia-palace` are confirmed and are written when work order 05 has made their records | 11 | built: `schema/commons-places.json`, `tools/ingest/lib/commons-places.ts`; read by `tools/ingest/pictures.ts` |
| 2 | `schema/record-fixes.json` | The entity Q932968 (Wikidata types it as a legal text) becomes `event/dahir-of-16-may-1930`, class `event`, and no work. The file has no list for a change of class today: add one, with the reason | 06 | built: a named row of `schema/wikidata-types.json`; the record is `event/dahir-of-16-may-1930` |
| 3 | `schema/wikidata-types.json`, or the class rules of D72 | Epidemic and famine are kinds of event that enter. Election, referendum, protest, summit, census and accident make no record. Groups: only tribe, confederation, people, religious community, order, family of a listed state, and a party founded before 1956 | 06 | built: `tools/ingest/lib/wd-slice.ts` (`keepGroup` for a party), `tests/wikidata-slice.test.ts` |
| 4 | `schema/gaps.json` | One row for the Walters Art Museum: no row is tied by a rule, and no picture is on the drive | 10 | built: `schema/gaps.json` (`holders`), `tools/ingest/objects/holder-gap.ts`, the check `gaps` |

## Tools

| No. | File | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 5 | `tools/ingest/pictures.ts` | Bring the linker back from the reference clone, before the checkpoint. Its rule for sets reads the list of row 1. An option for at most 3 pictures for a record beside `MAX_PICTURES` (12), a trial that writes no record, and the reason of each refusal | 11 | built: `tools/ingest/pictures.ts` (`--trial`, `--most`, `--total`, `--first`), `tools/ingest/lib/pictures.ts`, `tests/pictures-command.test.ts` |
| 6 | `tools/ingest/lib/ties.ts` (`objectTie`), `schema/ties.json`, D71 | Tie `c` covers the maker **and the issuer**: "issued by a ruler who has a record". The tie line has the words of the holder on the mint and makes no edge to a place. A test with one coin of Berlin | 10 | built: `issuers` and `mint` in `tools/ingest/lib/ties.ts`, `tests/object-ties.test.ts` |
| 7 | `tools/ingest/objects/lib.ts` | The rules for every holder, so that each tool gets them: the holder's first and last year decide the date and its words are printed; a role that is not artist or maker is printed as given; "From" gives no `found_at`; the tie line keeps "possibly", "probably", "attributed" and every alternative; culture and country that disagree give no `made_in`; the title is marked as the holder's | 10 | built: `tools/ingest/objects/lib.ts`; `met.ts` uses it |
| 8 | `tools/media/hidden-files.ts` | Lists the files of hidden pictures of every source of `schema/media-review/`, pictures and cards; `--remove` the same | 12 | built for every source: `tools/media/hidden-files.ts`, `tests/hidden-files.test.ts` |
| 9 | `tools/maps/build_basemap.py` | One place for the credit line of the height model, so that the worker changes one text when the notice is there. On 26 December the credit came from the provider's page | 13 | built: `RELIEF_CREDIT` in `tools/maps/build_basemap.py` |
| 10 | `schema/imports.json` | No change of the order: `roads` stands after `commons`. The new tool `tools/ingest/usgs.ts` needs its place in the list: after `lists` | 06 | not built, and nothing waits for it: order 06, step 6, writes the tool and its place in the order |

## Pages

| No. | Page | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 11 | A chapter | A part "Elections and referendums": one table with date, vote and source, from `derived/elections.json`; on `period/morocco-today` and `period/independence-hassan-ii` only | 06 | built: `electionsSection` in `site/templates/axes.ts`; `derived/elections.json` is written by order 06 |
| 12 | A route | Rows of stretches beside `stops[]`: two ends as words, each with an optional record id, length or lengths, certainty, source. The example of phase A becomes the one route "Roman roads of Tingitana" with 29 rows and its lines on the map. `04-architecture.md`, section on the record, gets the field. A crossing keeps `stops[]` | 14 | built: `site/templates/route.ts`, `stretches[]`. Not built: the route record; order 14 writes it |
| 13 | A place | A row for a medieval route that only al-Thurayya gives: "al-Thurayya joins this place to …" | 14 | built: `thurayyaLine` in `site/templates/place-parts.ts`; `derived/thurayya.json` is written by order 14 |
| 14 | The Turn of a chapter | `sites` for a chapter of history, not of deep time only: `site/lib/turns.ts` draws it already; the heading comes from `c.deep` (`turnTitle` in `site/templates/axes.ts`), and "Lands with known traces" (`turn.sites`) is a word of deep time. Words for "places without a leading power" | 15 | built: `site/lib/turns.ts`, `site/templates/axes.ts`, the heading and the words in `site/strings/en.json` |
| 15 | The Turns, and the check | A chapter since 1956 with `reached` or `partly` on a land of Western Sahara is a fault (`turnFaults`), with a test. The Turn of these chapters shows the standing note and the link to the story | 15 | built: `site/lib/turns.ts`, `tests/turns-and-sitemaps.test.ts` |
| 16 | A day without a record | The page stays with its sentence and the nearest days; it is left out of the sitemap | 15 | built: `tools/check/built.ts`, `tests/turns-and-sitemaps.test.ts` |
| 17 | The page of an earthquake | The epicentre on the museum's own map, with the USGS as source | 06 | built: `site/lib/locator.ts`, `site/templates/locator.ts`; the records are written by order 06 |

## Documents on other branches

| No. | File | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 18 | `docs/engineering/14-calendar.md` (new) | The rules on calendars that `site/lib/calendar.ts` cites; before the checkpoint | 15 | built: `docs/engineering/14-calendar.md` |
| 19 | `docs/engineering/13-media.md`, section 3, and D71, point 6 (`phase-a-objects`) | The rules on writing and on persons, as work order 12, rules 4 to 6, has them. The sentence "A drawn or printed figure in costume that demeans nobody is shown" goes: a costume study and a card of a series of nationalities are hidden | 12 | built: `docs/engineering/13-media.md`, section 3; D71, item 6 |
| 20 | `docs/engineering/picture-review.md` and `schema/media-review/met.json` (`phase-a-objects`) | Look again: the 6 pictures hidden for unread Arabic writing (31753, 141591, 141592, 423127, 446880, 453659) under the new rule on writing, 423127 staying hidden as a caricature; the pictures of section 4 (408413, 408469, 721990, 420411, 420529, 719986, 336668, 337389, 399798) under the rule on persons. A new part "For a reader of Arabic" | 12 | done: `docs/engineering/picture-review.md`; four pictures stand under `waits` in `schema/media-review/met.json` |
| 21 | `docs/HANDOFF-PHASE-B.md`, section 5, "Delete nothing that you did not create" | One exception: files of hidden pictures that the museum's own tools made, after their list stands in `picture-review.md` (work order 12, rule 13) | 12 | built: `docs/HANDOFF-PHASE-B.md`, section 5 |
| 22 | `docs/engineering/07-maps.md` (`phase-a-atlas`) | The rivers: the rule of work order 14, rule 15 | 14 | built: `docs/engineering/07-maps.md`: four rivers, and the other file is withdrawn. The nine rivers wait for the founder |
