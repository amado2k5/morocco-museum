# 04 · Architecture

Written 26 December 2026, before the build. It follows `01-pitfalls.md` (what went wrong before) and
`02-concept-and-journeys.md` (what is being built). The short form of every decision is in `decisions.md`.

## 1. The shape in one paragraph

The museum is a **graph of records kept in git** and a **site built from it ahead of time**. Ingest tools on the Mac
read the harvested material on the LaCie and write records into `data/` as JSON Lines. A generator turns the records
and the prose in `content/` into static pages. A deploy workflow, started by the founder, uploads only the files that
changed to the folder `morocco/` of islam.museum's R2 bucket. One Worker answers `morocco.islam.museum` by reading
that folder. A second Worker answers graph questions from this museum's own Neo4j AuraDB instance, which a sync tool
fills from git. Nothing a visitor does runs a model or per-visitor code.

**The engine is Egypt's, proved in production on 25 December 2026** (`amado2k5/egypt-museum` at `a4127757`): the
record store, the generator core, the prose and citation code, the search index, the checks, the publisher, the smoke
test, the two Workers, the graph sync and the workflows. It is copied and adapted with the country as a parameter.
**What is new is everything a visitor sees**: the templates, the styles, the lands, the Turns, the doors, the three
scripts, and the ingest rules for Morocco's material.

## 2. Repository layout

```
scripts/  catalogue/  manifests/  sources-raw/     the groundwork (harvesters, source lists, manifest)
docs/kickoff/                                      the research and the kickoff prompt
docs/engineering/                                  design, architecture, decisions, lessons
docs/making-of/                                    the build journal and the live board page
schema/                                            classes, kinds, predicates, licences, periods, lands, doors, sources (JSON)
data/<class>/<source>-<nn>.jsonl                   the graph: one record a line
derived/<name>/…                                   data computed by a tool on the Mac (library matches, media pack lists,
                                                   coverage); never edited by hand
derived/villages/<commune>.json, protected/<province>.json, elections.json, thurayya.json
                                                   rows without a record that a page prints; the form: site/lib/derived.ts.
                                                   elections.json alone is written by hand, each row with its evidence
content/en/<class>/<slug>.md                       prose with citations (CC BY-SA 4.0)
content/en/list/<name>.md                          the introduction of a hall or of the list of a class: 60 to 120 words, cited
                                                   (<name>: the address with "-" for "/", as people.md, library-sources.md)
content/en/pages/*.md                              the legal and method pages
site/                                              the generator: templates, components, styles, scripts, fonts, strings
tools/ingest/                                      harvested material → records (run on the Mac, not in CI)
tools/media/  tools/maps/  tools/cite/  tools/library/   pictures, map tiles, citation checks, the book index (on the Mac)
tools/check/                                       every check that CI runs
tools/deploy/                                      the publisher, the smoke test, IndexNow
tools/graph/                                       the Neo4j projection and sync
tools/safety/                                      the content-safety library, the list of islam.museum in the form of the shared engine
workers/site/  workers/graph/                      the host of morocco.islam.museum; the graph query service
tests/                                             unit tests (Node's test runner)
changelog.d/                                       one file a change
```

`.gitignore` admits only listed paths. Build output (`dist/`), `node_modules/` and caches live only in the build
image. **The country is a parameter**: everything specific to Morocco is in `schema/`, `scripts/countries/morocco*.json`,
`site/config/site.json` and `site/strings/en.json`. The check `residue` fails if a word of another country's museum is
left in the code or on a page.

## 3. Language and dependencies

- **TypeScript run directly by Node 24** (type stripping) for the generator, the ingest tools and the checks.
  `tsc --noEmit` checks types in CI. No framework: at this size a framework's build time and memory were
  islam.museum's main engineering cost.
- **Plain JavaScript modules for the two Workers**, with pure routing functions that are tested without a runtime, and
  one run in the local Workers runtime before each Worker's pull request.
- **Python through `uv`** only where the groundwork uses it: harvesters, OCR with Apple Vision, the book index, font
  subsetting, map tiles.
- **Runtime dependencies of the site: none.** One library is loaded on the one page that needs it: Leaflet with the
  PMTiles reader (the atlas).

## 4. The data model

### 4a. A record

One JSON object a line, with short keys (the shape is Egypt's, so the engine reads it unchanged).

```json
{"id":"place/sijilmasa","kind":"ancient-city","label":"Sijilmasa",
 "names":[{"t":"سجلماسة","lang":"ar","s":0},{"t":"ⵙⵉⵊⵉⵍⵎⴰⵙⴰ","lang":"zgh","s":0},{"t":"Sidjilmassa","lang":"fr","type":"variant","by":"French scholarship","s":1}],
 "desc":"Caravan city at the northern edge of the Sahara, in the Tafilalt.",
 "start":{"y":757,"p":"year","cal":"julian"},"geo":[31.28,-4.28],"geop":"approx",
 "rel":[["located_in","place/rissani",{"s":0}],["in_land","land/tafilalt",{"s":2}]],
 "facts":[{"k":"founded","v":"140 AH","at":"757","s":1}],
 "ext":{"wikidata":"Q…","pleiades":"…"},"img":["media/commons-…"],
 "src":[{"id":"source/wikidata","loc":"Q…","at":"2026-12-25"},{"id":"source/al-bakri-masalik","loc":"p. …"},{"id":"source/morocco-museum-atlas"}],
 "prov":{"by":"ingest/places","v":1},"imp":1}
```

The identifiers in this example are left open on purpose: an identifier is never written from memory
(lesson `identifiers-from-tools`).

| Key | Meaning |
|---|---|
| `id` | `<class>/<slug>`, permanent. `aliases` lists former ids |
| `kind` | A kind from `schema/kinds.json` for the class |
| `label` | The English name shown as the title |
| `names[]` | Other forms: `t` text; `lang` a BCP 47 tag (`ar`, `ary` Darija, `zgh` Standard Moroccan Tamazight in Tifinagh, `shi`, `tzm`, `rif`, `ber-Latn`, `he`, `fr`, `es`, `pt`, `la`, `grc`, `xpu` Punic); `type` (official, ancient, old, variant, romanised, throne, kunya, nisba); `tr` the Latin form where a source gives one; `by` who used it; `s` source index |
| `desc` | One plain sentence written or edited by the museum (never a raw Wikidata description: target T7) |
| `tie` | For a person or thing from elsewhere: the line that says what ties it to Morocco |
| `start`, `end` | Dates: `y` (negative is BCE, no year 0), optional `m`, `d`; `p` precision (`day`, `month`, `year`, `circa`, `decade`, `century`, `millennium`, `ka` for thousands of years ago); `cal` (`gregorian`, which is also meant where it is left out, or `julian`, and no other); `note`; `s` source index. Stored as the source gives them, but for a date in the Hijri calendar: section 4d. In a record with two sources or more, every name, fact, edge, stop and date has its `s` (check `sources`); the ingest writes it only where it knows the source |
| `geo` | `[latitude, longitude]`, with `geop` (`exact`, `approx`, `centroid`) |
| `rel[]` | Edges `[predicate, target id, qualifiers]`, written once; inverses are computed at build |
| `facts[]` | Literal facts that are not edges: key, value, unit, date, source index |
| `stops[]` | For a route: ordered stops, each a record id or a named point, with the source that names it |
| `stretches[]` | For a route that is a net of roads: each stretch with its two ends as words (`from`, `to`: `t`, and `id` where a record is joined), its length or lengths in kilometres as the source gives them (`km[]`), the source's word for how sure it is (`cert`), its source (`s`, required) and its lines (`line[][]`, points as `[latitude, longitude]`). A crossing keeps `stops[]` |
| `ext` | Identifiers in other systems |
| `img[]` | Media record ids; the first is the lead picture |
| `src[]` | The sources of the record. Every fact, name and edge points to one by index. At least one is required |
| `x` | Further fields of a class. `x.ds`: the index in `src` of the source that `desc` is copied from. `x.dh`: the SHA-256 of the trimmed English description of the entity of Wikidata that the record is made from (the hash of the empty text where it has none); the check `ledes` compares it with `desc`. The ingest writes it; `tools/ingest/description-hash.ts` writes it into the records that are there |
| `prov` | Which tool or model wrote the record, and its version |
| `own` | `"im"` when islam.museum owns the record; such a record is never edited here |
| `imp` | Importance: 1 cornerstone, 2 major, 3 the rest |
| `flags[]` | Handling flags from `schema/flags.json`: `human-remains`, `prophet-depiction`, `no-depiction`, `contested`, `care`, `western-sahara`, `rough-position`, `romanised`, `below-floor` (reserved; the build works the floor out, and the check `floor` refuses the flag in `data/`) |

**JSON Lines in shards, not one file a record.** A shard is a text file of about 8 MB at most, sorted by id, named by
the source that owns it, and a record's shard is fixed by a hash of its id. More than 100,000 small files would be
slow to check out and build, and impossible on exFAT.

### 4b. Classes

`period`, `state`, `land`, `place`, `monument`, `person`, `group`, `object`, `event`, `work`, `topic`, `route`,
`holder`, `source`, `story`, `door`, and `media` (one image, sound or film with its licence, credit and source
address; no page of its own).

Reused from islam.museum and Egypt with the same meaning: `person`, `place`, `object`, `event`, `work`, `group`,
`source`, `period`, `media`; `monument` (islam.museum's `building`), `state` (`polity`), `topic` (`concept`), `story`
(`exhibit`), `holder`. New here: `land`, `route`, `door`. Egypt's `deity`, `sign` and `reach` are not used.

Kinds that matter for the doors (class `monument` or `place`): `medina`, `kasbah`, `mellah`, `zawiya`, `ksar`,
`souk`, `agadir`, `harbour`, and also `mosque`, `madrasa`, `funduq`, `gate`, `wall`, `palace`, `synagogue`, `church`,
`necropolis`, `archaeological-site`, `cave`, `rock-art-site`, `fort`, `granary`, `dam`, `bridge`, `lighthouse`.

### 4c. Predicates

`schema/predicates.json` lists each predicate with its inverse label, domain and range. It keeps islam.museum's and
Egypt's names where the meaning is the same (`located_in`, `part_of`, `ruler_of`, `held_office`, `successor_of`,
`capital_of`, `built`, `commissioned`, `held_by`, `made_in`, `found_at`, `depicts`, `occurred_at`, `author_of`,
`member_of`, `parent_of`, `spouse_of`, `teacher_of`, `born_in`, `died_in`, `buried_in`, `in_period`, `under_state`,
`about`, `same_as`, `example_of`, `made_of`) and adds what Morocco needs: `in_land` (place → land), `rose_in`,
`seat_at`, `reached` (state or period → land or place: the three marks of the Turns), `passes` (route → place: the edge stands in the record of the road, because the records of the places belong to other tools),
`minted_at` (coin → place), `of_people` (person or place → group: tribe, confederation, community), `of_order`
(person or zawiya → Sufi order), `signed_at`, `party_to` (state → treaty).

### 4d. Time

- **Twenty-one chapters** (`schema/periods.json`), each a `period` record with start and end, the quarter where its
  power rose, its seats and its reach. The dates come from PeriodO and from the Wikidata entities of the states;
  each identifier is read back with its label before it is kept.
- **Deep time** is not put on one line with the centuries. A date before 10,000 BCE is stored in thousands of years
  ago (`p: "ka"`) with its method and its error where the source gives them.
- **Dates are stored as the source gives them**, with calendar and precision. Version 1 stores a date in the Gregorian or the Julian calendar
  only. A date that a source gives in the Hijri calendar is stored converted, and the source's own words for it stay in the `note` of the date
  ("AH 750"); they are never dropped, and the page shows them in place of the computed year. The check `schema` refuses any other `cal`, because
  everything that sorts, compares and prints a year reads it as a year of the common era. To store a Hijri date as such is a change of the design and
  comes back to the architect (section 7 of the handoff). A Hijri year is shown beside every date
  from 622 CE on, by the tabular Islamic calendar, labelled as computed. Wikidata's values keep their calendar
  (Julian or Gregorian).
- **States and dynasties** are `state` records; a ruler links to the office by `held_office` with the years as
  qualifiers, and to the one before by `successor_of`. An office dated outside a person's life is dropped (Egypt D354).
  Adoption and words of doubt in kinship are read (Egypt D355).

### 4e. Place

- **The administrative tree**: region → province or prefecture → commune (with cercles and caïdats as facts, not
  levels) → town, village, douar. The list comes from the Wikidata items of the administrative units, checked against
  the polygons of geoBoundaries (ADM1, ADM2) and the census files of the Haut-Commissariat au Plan.
- **The gazetteer** (118,916 entries of Wikidata, GeoNames and OpenStreetMap) is joined to the tree by the parent
  that the source states first, and by point-in-polygon only where no source states one (Egypt's lesson: prefer the
  unit the source states). OpenStreetMap names stay out of the records' own names where the licence rule asks it.
- **Fourteen lands** (`schema/lands.json`): each province belongs to one land; each land to one of six quarters.
- **Ancient and medieval layers**: Pleiades, the Ancient World Mapping Center, al-Thurayya, Itiner-e. A modern place
  and an ancient place are linked by `same_as` only where a source records the identity; otherwise the page says
  "near", with the distance.
- **Positions.** `geo` is `[latitude, longitude]`; GeoJSON is longitude, latitude. The order is named at every place
  where the two meet, and a test asks two known places in each direction (Tangier lies north of Dakhla; Oujda lies
  east of Essaouira). A cluster of unrelated records on one identical point fails the check `positions`.
- **Western Sahara.** A place there carries the flag `western-sahara`, which brings the territory note. No tool
  writes a country into such a record; the note carries the three positions with their sources.

### 4f. Sources and citations

- A `source` record describes a book, a journal volume, a dataset or a collection, with its licence class.
- Prose cites with `{cite:<source-slug> p.<n>}`. The generator turns the marker into a numbered note with a link to
  the scanned page where the scan is open.
- **A citation is never typed from memory.** `tools/cite/verify.py` looks up each marker in the full-text index
  (the book index that `bookIndex` of `schema/imports.json` names, and the Egypt index for the 154 books that are relevant to Morocco) and confirms that the
  page exists and holds the words the sentence relies on. The result is committed beside the text
  (`<slug>.cites.json`); CI checks that every marker has a verified entry. The page number is the leaf of the scan.
- **For a book that has both, the Apple Vision volume is searched**, never the Internet Archive text layer of an
  Arabic scan.
- An official document (a report, a resolution, a page of a court) is a source with pages too. Its text is in an index
  of its own, and the same tools read it (decision D70; `10-library-and-citations.md`, "The documents shelf").
- `tools/cite/hard-facts.py` lists the texts that are silent where their cited page names killing, slavery, plunder
  or persecution. It runs after each set of texts, and its list is read.
- Automatic "In the library" matches are labelled as automatic and kept apart from the museum's own citations.

## 5. Ingest

Each tool in `tools/ingest/` reads one family of material and writes shards under `data/`. It is deterministic. It
asks the id registry for ids, so a re-run never changes a slug; an id that disappears becomes an alias or stops the
run. The order of the **first** run decides who gets the plain slug:

| Order | Tool | Input | Output |
|---|---|---|---|
| 1 | `base` | `schema/periods.json`, `lands.json`, `doors.json`, `sources.json`, `holders.json` | chapters, lands, doors, sources, holders |
| 2 | `places` | the Wikidata administrative items, geoBoundaries, the census, the gazetteer, Pleiades | every `place` |
| 3 | `islam-museum` | an export of islam.museum's `origin/main` at a recorded commit | read-only records with `own: "im"` and a link back |
| 4 | `wikidata` | `index/wikidata/compact.jsonl.gz` | people, states, monuments, events, works, groups, topics, holders |
| 5 | `objects-*` | the Met, Cleveland, the Rijksmuseum, Princeton, the Walters, the Art Institute, Berlin; the Smithsonian's open data without its pictures. Not the American Numismatic Society, the Wellcome Collection and the Penn Museum: their hosts are closed (`schema/closed-sites.json`, decision D63). Each host is read again before its tool is written | objects, coins and their media |
| 6 | `commons` | the Commons sets, each picture with its JSON | media, linked to places and monuments |
| 7 | `roads` | Itiner-e, al-Thurayya, `schema/routes.json` | routes with their stops |
| 8 | `library` | the book index and the harvest lists | source records; "In the library" matches |

Rules that every tool keeps:

- **A tie to Morocco** (`tools/ingest/lib/belong.ts`): a person, event, work, group or topic gets a record only with a
  reason, and the reason is kept as data.
- **The floor** (T6) is worked out at each build (`site/lib/floor.ts`) and never written into `data/`: a record below it keeps its line there, is a
  row on the page of its parent, is found by the search and stands in the lists and the open data, and gets no page.
- **The name guard**: every alias and description from Wikidata passes the guard before it reaches a record; an
  Arabic alias that shares no word with the name is read by eye.
- **The licence**: the class comes from `manifests/harvest_manifest.classified.jsonl` through `schema/licences.json`.
  A file whose class is `withdrawn`, `nkcr`, `read-only`, `nc-nd`, `unknown` or `unclassified` is never copied.
- **Every image file is checked again** before it becomes a media record: its type by its first bytes, its size, and
  that it decodes.
- **After every change of a rule**: read the well-known records, the longest ones and a random draw; print every
  distinct pair of a join with its count; compare the ids with `origin/main`.

## 6. The generator

`site/build.ts` runs in stages, each timed in the build report: load every shard into maps (by id, class, predicate,
land, chapter, external id) and compute the inverse edges; derive (land of every place, chapter of every record,
neighbours in time and on the map, crossings, counts, the floor); render each page family and write it at once; emit
data (search indexes, atlas point files, redirect table, sitemaps, `robots.txt`, `llms.txt`, bulk downloads,
`_meta/build.json`); index the texts; write the manifest (SHA-256 and size of every file).

A build is a function of the commit: no clock, no random number, sorted output. **Nothing that changes often stands
inside a page**: stylesheets and scripts are separate files with stable names, and the shared parts of a page carry
no version, date, commit or count (check `shell`), so a change of a style rewrites one object and not every page
(decision D14). Flags for work on the Mac: `--out`, `--only <class,…>`, `--sample <n>`,
`--assets`.

## 7. Hosting

Details, guards and the founder's runbook are in `06-hosting-and-deploy.md`. In short:

```
morocco/site/…                    the built pages, styles, scripts, fonts and data (keys mirror dist/)
morocco/media/…                   image derivatives, preview cards, sound (immutable names)
morocco/tiles/…                   map tile archives (PMTiles)
morocco/_meta/manifest.json       what is live: key → SHA-256 (written last in a deploy)
morocco/_meta/media-manifest.json the same for media
morocco/_meta/deploys/<id>.json   the record of each deploy
```

- **The site Worker** (`workers/site/`): one Worker with a Custom Domain (`morocco.islam.museum`; UAT
  `uat-morocco.islam.museum`), `workers_dev = false`, `preview_urls = false`, no logs, no cookies. A path becomes one
  R2 key by pure functions. It stamps each edge copy with the time it was made and judges the age itself (Egypt
  H26, D358), because the zone's edge keeps copies longer than `max-age` says.
- **The publisher** (`tools/deploy/publish.mjs`): reads the live manifest, compares, prints the plan, stops on a guard
  (`max_writes`, `min_pages`, the 2% delete limit) or in plan-only mode, uploads assets → data → pages, saves progress,
  writes the manifest last. It never reads or writes a key outside `morocco/`.
- **Media** travel as packs attached to a GitHub release; the `media` workflow uploads them. The release must be
  public before the workflow can read it (runbook).
- **The graph**: this museum's own AuraDB Free instance. Relationships run out before nodes: the projection is sized
  against 400,000 relationships first, with a ceiling of 85% of each limit, and prints what it left out. Sources and
  media are never loaded; villages and douars are loaded last and cut first. The Worker answers fixed, parameterised questions; a daily trigger keeps the
  instance awake; every page is complete without the service.
- **islam.museum's records** are copied read-only at a recorded commit, keep their ids, carry `own: "im"` and link
  back. Where both museums could describe one entity, islam.museum's record wins and this museum adds only its edges.

## 8. Search

1. **Names index** of every record, above or below the floor: small JSON shards keyed by the first letters of each
   normalised name. Normalisation folds the spellings a Moroccan name really has: Arabic (no diacritics, unified
   alef, ya and ta marbuta), Tifinagh (to its Latin letters), and Latin in French, Spanish and English habits
   (`ou`/`u`/`w`, `ch`/`sh`, `dj`/`j`, `gh`/`g`, `kh`, `ç`, doubled letters, `aït`/`ait`, `el`/`al`, hyphens and
   apostrophes). Every answer for a place shows its province, because names repeat.
2. **Texts**: an index of the passages of every page with prose, shown below the names.
3. **Without scripts**: A–Z lists for every class, and region → province → commune → village.

## 9. Maps

- **Locator** on every record with a position: an inline SVG of the coast, the relief and the main rivers with one
  point, in a fixed frame of north-west Africa. No script, no political line, one shared drawing file.
- **The atlas**: Leaflet over a raster basemap drawn for this museum in both themes and stored as PMTiles: hill
  shading from the Copernicus 30 m model, land cover and the coast from ESA WorldCover (bare ground and sand, scrub, cropped land,
  forest, built land, water). Points load by land, so a phone never loads every place at once. Boundaries are
  overlays, off by default, each with its source and date; version 1 has none (D68, `07-maps.md`).
- **The Turns**: small static SVG maps built from `schema/periods.json`.
- Without scripts the atlas page is the list of lands and regions with their static maps.

## 10. Checks

All run by `npm run check` and in CI. None is ever weakened to pass; the cause is fixed, usually in the ingest.
Egypt's checks are kept (`hygiene`, `encoding`, `schema`, `ids`, `addresses`, `gaps`, `sources`, `values`, `rawtext`,
`lives`, `licences`, `safety`, `honorifics`, `quran`, `cites`, `accounts`, `textlinks`, `doclinks`, `contrast`, then
on the built site `html`, `links`, `images`, `weight`, `shell`, `sitemaps`, `manifest`, `search`, `texts`, and the
browser check with axe, 14 sizes, both themes, Room view, scripts on and off, and layout shift on a slow network).
New here, one for each promise of the plan (`plan.md`, section 2): `places-complete`, `coverage`, `floor`, `ledes`,
`positions`, `scripts`, `residue`, `claims`, and `perspectives`, `voice` and `care` (`17-perspectives.md`). The check `ids` also refuses a repeated word, a Wikidata number and a
cut-off slug. On the built site, `links` also refuses a link to a place inside a page (`/land/#h-regions`) when the
page has no element with that id, and `empty` refuses a `<nav>` without a link and a list without an item: a
template that has nothing to list says so in a sentence.

The checks of decision D77, one line each:

| Check | Holds | File |
|---|---|---|
| `floor` | a page exists exactly for each record at or above the floor; a record below it is a row with an anchor, a search entry and a line of the data, its address leads to its parent, and it is no node of the graph (T6); no page links to a record without a page | `tools/check/floor.ts`, the rule in `site/lib/floor.ts` |
| `ties` | a person, object, monument, event, work or group that lies in no place of the museum says what ties it to Morocco (D72) | `tools/check/ties.ts` |
| `coverage` | `derived/coverage.json` is the measure of the records of today; every text meets the floor of its kind, or a row of `schema/gaps.json` says why not, in 12 words or more of its own and with three known places that were searched (T3 to T5); `npm run coverage` writes the figures | `tools/check/coverage.ts` |
| `claims` | every figure about the museum is printed by its key from the data, and the counts of a page's own lists are those that the build recorded; no number in digits or above twelve is typed beside a noun of the stock: in a string, in a template, on any built page (T19), and in a string, a page about the museum or the change log no number word from four on; the number of the chapters, lands, quarters and doors is that of the schema; `llms.txt` and the index of the open data say what the records say; the fixed facts stand in `schema/claims.json` | `tools/check/claims.ts`, the finder in `tools/check/counts.ts` |
| `scripts` | Arabic, Tifinagh and Hebrew name their language and direction, are isolated from the words beside them, keep their brackets, and are in the subset typeface (T13) | `tools/check/scripts.ts` |
| `locked` | every page that is no record (a landing page, a list, a crossing, a year) has its address in `site/addresses.lock`, and each address there is a page or leads to one; `npm run addresses:lock` adds new pages after a build, `"pages"` in `schema/former.json` names the page that took the place of an old one, and `addresses` refuses a published line that left the file | `tools/check/addresses.ts`, `tools/check/built.ts` |
| `sitemaps` | every page is in one sitemap; the one exception is a day of the calendar without a record | `tools/check/built.ts` |
| `territory` | also: the page of a chapter since 1956 carries the standing note on Western Sahara | `tools/check/territory.ts` |
| `deterministic` | a second build writes the bytes of `dist/`, and the generator reads no clock and no chance (T17); the last check of `npm run check` | `tools/check/deterministic.ts` |
| `npm run check:deterministic` | two builds give the same bytes (T17); a command of its own and a step of `validate` | `tools/check/deterministic.ts` |
| `npm run check:launch` | what is not yet full, by name: accounts, doors, title pages by volume, resolutions (`schema/standing.json`), records without the hash of their stored description, sources of people without a date of death, first words, `MIN_NODES` | `tools/check/launch.ts` |

## 11. Workflows

| Workflow | Starts | Does |
|---|---|---|
| `validate.yml` | every pull request and push to main | type check, checks of the records, tests, the full build, checks of the built site, two builds compared; a second job runs the browser check |
| `deploy.yml` | by hand, owner or admin only, from main | build, publish the difference to R2 (plan-only mode, write budget), deploy the graph Worker then the site Worker, smoke test, deploy record, IndexNow (`announce_all` input) |
| `deploy-preview.yml` | by hand, owner or admin only, from main | the production deploy while the museum is being built: the launch check only lists, the host is closed to search engines, nothing is announced (D78) |
| `deploy-uat.yml` | by hand, owner or admin only | the same against the UAT bucket and host, never indexed, never announced |
| `media.yml` | by hand, owner or admin only | upload missing media packs and the tile archives to R2 |
| `neo4j-sync.yml` | by hand, owner or admin only | load the graph from git into AuraDB |
| `neo4j-awake.yml` | by hand, owner or admin only | write the heartbeat |
| `neo4j-check.yml`, `cloudflare-check.yml` | by hand | the two read-only checks of the secrets |

Actions are pinned to full commit hashes, each workflow asks only for the permissions it uses, and no step prints a
secret. Production does not depend on UAT.
