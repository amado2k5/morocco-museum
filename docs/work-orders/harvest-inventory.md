# Inventory of the Morocco research harvest (`/Volumes/LaCie/morocco-museum-raw`)

Made 26 December 2026, read-only. Paths are relative to the harvest folder.

**Sources: 62** (blocks 1–62). `docs/` (kickoff, making-of, groundwork log), `making-of/live/`, `scripts/` and `manifests/` hold no harvested source and have no block.

**Where numbers come from**
- Manifest numbers: one copy of `manifests/harvest_manifest.jsonl` taken about 08:17 EST (13:17 UTC): **37,358 lines**, 0 unreadable. `groundwork-summary.json` (written 01:32 UTC) and START-HERE say 24,845; most of the difference is likely Commons (12,479 lines then, 24,992 in my copy).
- "summary" = `groundwork-summary.json`; "ls" = a directory listing of one folder, `._*` files left out; "counted" = read from the file.
- "Robots state" follows `closed-sites.json`, then `audit.json` (no new requests were made). "not known (host not in audit.json)" = the audit has no entry.
- "Unique paths" matter: a manifest line can repeat a path (ICGC, Rijksmuseum, Mia).
- Shape examples are cut to 80 characters and come from one sample record; they do not say every record has the field.

## 1. existing-museum records
**1. What:** records of islam.museum (origin/main) that touch Morocco
**2. Paths and counts:** `existing-museum/morocco-records.jsonl`: 4,059 records (line count; GROUNDWORK agrees)
**3. Hosts:** no download; local query of the islam.museum repository (`data/`, `content/`) on 24 Dec 2026 (GROUNDWORK.md)
**4. Robots state:** not applicable (the museum's own data)
**5. Licence** (no manifest lines): the museum's own (GROUNDWORK.md)
GROUNDWORK.md states: licence "the museum's own"; made by a one-off query.
**6. Shape:**
- Sample record: line 1. No date, place, image, licence, credit or link keys
- Top-level keys (8): `id`, `class`, `label_en`, `label_ar`, `strong`, `status`, `has_prose_ar`, `has_prose_en`
  - id: `id` = building/abdelhafid-palace
  - class: `class` = building
  - title (en): `label_en` = Abdelhafid Palace, Morocco
  - title (ar): `label_ar` = قصر عبد الحفيظ
  - strong: `strong` = true
  - status: `status` = draft
  - has Arabic prose: `has_prose_ar` = true
  - has English prose: `has_prose_en` = true
**7. Pictures:** none.
**8. Use (groundwork):** "Link to islam.museum, don't duplicate it. Persons and events here already have Arabic and cited prose."

## 2. Wikidata entities, first pass
**1. What:** full Wikidata JSON for Morocco and its historical states (`scripts/wikidata.py`)
**2. Paths and counts:** `wikidata/entities/`: 349 `part-*.jsonl.gz` files (manifest lines; summary agrees); `wikidata/ids.txt`; `wikidata/queries/` 12 files (ls)
**3. Hosts** (manifest lines by host and folder): `www.wikidata.org` → `wikidata/entities`: 349
- also queried, no manifest lines: `query.wikidata.org` (SPARQL, `scripts/wikidata.py`); `query.wikidata.org`: not known (host not in audit.json)
**4. Robots state:**
- `www.wikidata.org`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (manifest, distinct values with line counts):
- 349 × CC0 1.0 (Wikidata)
- `license_class`: cc0: 349
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: `wikidata/entities/part-00000.jsonl.gz` line 1
- Top-level keys (12): `pageid`, `ns`, `title`, `lastrevid`, `modified`, `type`, `id`, `labels`, `descriptions`, `aliases`, `claims`, `sitelinks`
  - id: `id` = Q150
  - title (en): `labels.en.value` = French
  - title (ar): `labels.ar.value` = الفرنسية
  - type claim: `claims.P31.0.mainsnak.datavalue.value.id` = Q1288568
  - image claim: `claims.P18.0.mainsnak.datavalue.value` = JO199411392.png
  - coordinates: `claims.P625.0.mainsnak.datavalue.value` = {"latitude": 48.85, "longitude": 2.35, "altitude": null, "precision": 0.01666666
  - description (en): `descriptions.en.value` = Romance language
  - last modified: `modified` = 2026-12-20T00:33:59Z
**7. Pictures:** none.
**8. Use (groundwork):** "Don't read these raw: use `index/wikidata/compact.jsonl.gz`."

## 3. Wikidata entities, second pass
**1. What:** wider pass: ancient and early-Islamic items, office holders, one hop out from rulers and top people (`scripts/wikidata_extra.py`)
**2. Paths and counts:** `wikidata/entities-extra/`: 5 `part-*.jsonl.gz` (ls); `wikidata/queries-extra/` 16 files (summary); `wikidata/ids-extra.txt`
**3. Hosts** (manifest lines by host and folder): `www.wikidata.org` → `wikidata/entities-extra`: 5
- also queried, no manifest lines: `query.wikidata.org` (SPARQL, `scripts/wikidata_extra.py`); `query.wikidata.org`: not known (host not in audit.json)
**4. Robots state:**
- `www.wikidata.org`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (manifest, distinct values with line counts):
- 5 × CC0 1.0 (Wikidata)
- `license_class`: cc0: 5
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: `wikidata/entities-extra/part-00000.jsonl.gz` line 1
- Top-level keys (12): `pageid`, `ns`, `title`, `lastrevid`, `modified`, `type`, `id`, `labels`, `descriptions`, `aliases`, `claims`, `sitelinks`
  - id: `id` = Q43
  - title (en): `labels.en.value` = Turkey
  - title (ar): `labels.ar.value` = تركيا
  - type claim: `claims.P31.0.mainsnak.datavalue.value.id` = Q3624078
  - image claim: `claims.P18.0.mainsnak.datavalue.value` = Historical peninsula and modern skyline of Istanbul.jpg
  - coordinates: `claims.P625.0.mainsnak.datavalue.value` = {"latitude": 39, "longitude": 36, "altitude": null, "precision": 1, "globe": "ht
  - description (en): `descriptions.en.value` = country in West Asia and Southeast Europe
  - last modified: `modified` = 2026-12-25T11:27:44Z
**7. Pictures:** none.
**8. Use (groundwork):** "Don't read these raw: use `index/wikidata/compact.jsonl.gz`."
**Numbers that differ / notes:** `logs/wikidata-extra.log`: 2,463 extra items fetched.

## 4. Wikidata compact index
**1. What:** one line per item: labels, statements, dates, coordinates, ids, sitelinks (`scripts/wikidata_compact.py`)
**2. Paths and counts:** `index/wikidata/compact.jsonl.gz` (9,620,290 bytes): 176,504 items (`compact-summary.json`; line count in table B)
**3. Hosts:** derived from the two Wikidata entity folders (`www.wikidata.org`)
**4. Robots state:** upstream `www.wikidata.org`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (no manifest lines): CC0 (compact-summary.json)
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: line 1. Dates, maker, material and dimensions are not present in this line (it is a language item)
- Top-level keys (15): `id`, `modified`, `label`, `description`, `aliases`, `instance_of`, `subclass_of`, `country`, `follows`, `part_of`, `coord`, `official_or_native_name`, `ids`, `sitelinks`, `wiki`
  - id: `id` = Q150
  - title (en): `label.en` = French
  - title (ar): `label.ar` = الفرنسية
  - type: `instance_of.0` = Q1288568
  - coordinates: `coord` = {"lat": 48.85, "lon": 2.35}
  - Commons image name: `ids.image` = JO199411392.png
  - sitelinks: `sitelinks` = 355
  - country: `country.0` = Q142
**7. Pictures:** none (only Commons file names in `ids.image`).
**8. Use (groundwork):** "The entity backbone. Wikidata is a source for facts (dates, places, ids), never for prose."
**Numbers that differ / notes:** `logs/wikidata-compact.log` (first build) says 174,041 items; `compact-summary.json` says 176,504.

## 5. Must-not-miss lists
**1. What:** ranked coverage lists of states, rulers, people, places, buildings, events, works; three Wikipedia ruler lists; Gemini checklist (`scripts/must_not_miss.py`, `wikidata_extra.py`)
**2. Paths and counts:** `index/must-not-miss/`: 17 files (summary). Counts from `summary.json`: 123 states and dynasties; 1,331 ruler rows under 48 keys; 1,500 people; 1,000 places; 800 buildings/sites; 523 events; 361 works; checklist 335
**3. Hosts:** Wikidata (`query.wikidata.org` / entity files); `ar.`, `en.`, `fr.wikipedia.org` (the ruler lists, URLs in the `.wikitext.json` side files)
**4. Robots state:** `query.wikidata.org`: not known (host not in audit.json); `www.wikidata.org`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai); `ar.wikipedia.org`: not known (host not in audit.json); `en.wikipedia.org`: not known (host not in audit.json); `fr.wikipedia.org`: not known (host not in audit.json)
**5. Licence** (no manifest lines): Wikipedia lists: "CC BY-SA 4.0 text; use only as a fact check list (names, dates), never for prose" (side files); Wikidata CC0
GROUNDWORK.md states: CC0 / CC BY-SA (lists for fact checks only).
**6. Shape:**
- Sample record: `people-top-1500.json` first item (other lists: see table B)
- Top-level keys (11): `id`, `en`, `ar`, `fr`, `zgh`, `desc`, `sitelinks`, `wiki_en`, `born`, `died`, `occupation`
  - id: `id` = Q868
  - title (en): `en` = Aristotle
  - title (ar): `ar` = أرسطو
  - born: `born` = -384
  - died: `died` = -322
  - occupation: `occupation.0` = Q864503
  - sitelinks: `sitelinks` = 321
  - link: `wiki_en` = Aristotle
**7. Pictures:** none.
**8. Use (groundwork):** "Coverage tests: every item on these lists gets a record or a written reason why not … dedupe by qid after each run."
**Numbers that differ / notes:** Names in `places-top-1000.json` and `buildings-and-sites-top-800.json` samples are not Moroccan (first items: Paris; Imperial College London).

## 6. Gazetteer
**1. What:** every settlement and admin unit of Morocco joined from Wikidata, GeoNames and OSM (`scripts/gazetteer.py`)
**2. Paths and counts:** `index/gazetteer/morocco-places.jsonl`: 118,916 places (line count and `morocco-summary.json`); Wikidata 59,181, GeoNames 48,712, OSM 19,442, Arabic name 62,527, coordinates 65,016
**3. Hosts:** derived: `query.wikidata.org` (fetched by the script), `places/geonames/MA.zip` (`download.geonames.org`), `places/osm/morocco-latest.osm.pbf` (`download.geofabrik.de`)
**4. Robots state:** `query.wikidata.org`: not known (host not in audit.json); `download.geonames.org`: CLOSED (row download.geonames.org: "Closed to all robots. The host of the data files of GeoNames", 2026-12-26); `download.geofabrik.de`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (no manifest lines): per `morocco-summary.json`: Wikidata CC0; GeoNames CC BY 4.0; OSM ODbL 1.0; divisions CC BY 4.0 (openadmindata.org)
GROUNDWORK.md states: CC0 / CC BY / ODbL.
**6. Shape:**
- Sample record: line 1
- Top-level keys (10): `id`, `en`, `ar`, `coord`, `population`, `sources`, `wikidata_types`, `wikidata_parents`, `lat`, `lon`
  - id: `id` = wd:Q42915930
  - title (en): `en` = Bousbir
  - title (ar): `ar` = بوسبير
  - place: `coord` = [33.57504, -7.6027507]
  - latitude: `lat` = 33.57504
  - longitude: `lon` = -7.6027507
  - population: `population` = (empty in this record: null)
  - source ids: `sources` = {"wikidata": "Q42915930"}
  - type: `wikidata_types.0` = Q272888
**7. Pictures:** none.
**8. Use (groundwork):** "Every region, province, commune, town and village. The admin divisions are not joined yet (`divisions` is empty): join them from `places/admin-divisions/`."
**Numbers that differ / notes:** Contains data from a closed host (GeoNames: 48,712 places carry a GeoNames id). GeoNames P/A rows read by the script: 49,618 (`logs/gazetteer.log`).

## 7. Pleiades
**1. What:** ancient places gazetteer, full dump
**2. Paths and counts:** `places/pleiades/` 4 files (manifest): places 42,573 rows, names 44,810, locations 45,493 (CSV reader count), plus places JSON.gz
**3. Hosts** (manifest lines by host and folder): `atlantides.org` → `places/pleiades`: 4
**4. Robots state:**
- `atlantides.org`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 4 × CC BY 3.0 (Pleiades)
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: row `Volubilis` of `pleiades-places-latest.csv.gz` (no licence or image column)
- Top-level keys (26): `authors`, `bbox`, `connectsWith`, `created`, `creators`, `currentVersion`, `description`, `extent`, `featureTypes`, `geoContext`, `hasConnectionsWith`, `id`, `locationPrecision`, `maxDate`, `minDate`, `modified`, `path`, `reprLat`, `reprLatLong`, `reprLong`, `tags`, `timePeriods`, `timePeriodsKeys`, `timePeriodsRange`, `title`, `uid`
  - id: `id` = 275740
  - title: `title` = Volubilis
  - description: `description` = A town of Mauretania Tingitana and a Roman colony.
  - date from: `minDate` = -330
  - date to: `maxDate` = 640
  - latitude: `reprLat` = 34.0728746739
  - longitude: `reprLong` = -5.55486856497
  - link: `path` = /places/275740
**7. Pictures:** none.
**8. Use (groundwork):** "`places/`" row: no how-to-use beyond the GeoNames warning.

## 8. Ancient World Mapping Center layers
**1. What:** GIS layers (cultural and physical data)
**2. Paths and counts:** `places/awmc/`: 1 archive (manifest)
**3. Hosts** (manifest lines by host and folder): `codeload.github.com` → `places/awmc`: 1
**4. Robots state:**
- `codeload.github.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1 × ODbL 1.0 (Ancient World Mapping Center)
GROUNDWORK.md states: CC BY (for this layer, by position in the list "CC BY / CC BY / CC BY / PD / CC BY / ODbL").
**6. Shape:**
- Archive `places/awmc/awmc-geodata-master.tar.gz`: 114 files (tar listing), 38 `.geojson`; first GeoJSON `Cultural-Data/aqueducts/aqueducts.geojson` has 323 features.
- Feature property keys: `OBJECTID`, `SHAPE_Leng`, `Name`, `Archaic`, `Classical`, `Hellenisti`, `Roman`, `Late_Antiq`, `Multi_peri`, `Source`, `en_name`, `pid`, `lat`, `lon`, `featurtyp`, `timeperiod`, `awmc_mod`, `awmc_imp`, `awmc_class`, `creators`, `notes`
  - example: `OBJECTID` = 1; `Roman` = "1"; `Source` = BAtlas_56; `Name` = null
**7. Pictures:** none.
**8. Use (groundwork):** no separate note (row `places/`).
**Numbers that differ / notes:** The manifest says ODbL 1.0; the GROUNDWORK list, read in the order of its sources, says CC BY for AWMC.

## 9. al-Thurayya
**1. What:** early Islamic places and routes
**2. Paths and counts:** `places/al-thurayya/althurayya-master.tar.gz`: 1 archive, 27,397 members (tar listing); places.geojson 2,527 features
**3. Hosts** (manifest lines by host and folder): `codeload.github.com` → `places/al-thurayya`: 1
**4. Robots state:**
- `codeload.github.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC BY 4.0 (al-Thurayya, Masoumeh Seydi and Maxim Romanov)
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: first of 2,527 features of `experimental/Data/places.geojson` inside the archive (routes are in other files)
- Top-level keys (3): `geometry`, `properties`, `type`
  - id: `properties.cornuData.cornu_URI` = WASHQA_003W421N_R_ANDA
  - title (ar): `properties.cornuData.toponym_arabic` = وشقة
  - title (translit): `properties.cornuData.toponym_translit` = Wašqaŧ
  - region: `properties.cornuData.region_spelled` = Andalus
  - type: `properties.cornuData.top_type_hom` = regions
  - coordinates: `geometry.coordinates` = [-0.35371, 42.16109]
  - certainty: `properties.cornuData.coord_certainty` = certain
**7. Pictures:** none.
**8. Use (groundwork):** no separate note (row `places/`).

## 10. Natural Earth
**1. What:** world base vectors (1:10m)
**2. Paths and counts:** `places/natural-earth/` 6 zips (manifest)
**3. Hosts** (manifest lines by host and folder): `naciscdn.org` → `places/natural-earth`: 6
**4. Robots state:**
- `naciscdn.org`: not known (status 403)
**5. Licence** (manifest, distinct values with line counts):
- 6 × Public domain (Natural Earth)
GROUNDWORK.md states: PD.
**6. Shape:**
- Six shapefile zips; dbf record counts and field counts read from each:
  - `ne_10m_admin_0_countries.zip`: 258 records, 168 fields; first fields: featurecla, scalerank, LABELRANK, SOVEREIGNT, SOV_A3, ADM0_DIF, LEVEL, TYPE, TLC, ADMIN
  - `ne_10m_admin_0_disputed_areas.zip`: 99 records, 168 fields; first fields: featurecla, scalerank, LABELRANK, SOVEREIGNT, SOV_A3, ADM0_DIF, LEVEL, TYPE, TLC, ADMIN
  - `ne_10m_admin_1_states_provinces.zip`: 4596 records, 121 fields; first fields: featurecla, scalerank, adm1_code, diss_me, iso_3166_2, wikipedia, iso_a2, adm0_sr, name, name_alt
  - `ne_10m_coastline.zip`: 4133 records, 3 fields; first fields: featurecla, scalerank, min_zoom
  - `ne_10m_populated_places.zip`: 7342 records, 137 fields; first fields: SCALERANK, NATSCALE, LABELRANK, FEATURECLA, NAME, NAMEPAR, NAMEALT, NAMEASCII, ADM0CAP, CAPIN
  - example row (Rabat): `NAME` = Rabat; `ADM0NAME` = Morocco; `FEATURECLA` = Admin-0 capital; `LATITUDE` = 34.025307; `LONGITUDE` = -6.836408; `POP_MAX` = 1705000; `ne_id` = ; `wikidataid` = 
  - `ne_10m_rivers_lake_centerlines.zip`: 1473 records, 38 fields; first fields: dissolve, scalerank, featurecla, name, name_alt, rivernum, note, min_zoom, name_en, min_label
**7. Pictures:** none.
**8. Use (groundwork):** no separate note (row `places/`).

## 11. GeoNames dumps MA, EH, alternate names
**1. What:** GeoNames country dumps
**2. Paths and counts:** `places/geonames/` 3 zips (manifest): MA.txt 153,873 rows, EH.txt 2,286, alternatenames MA 102,130 (line counts)
**3. Hosts** (manifest lines by host and folder): `download.geonames.org` → `places/geonames`: 3
**4. Robots state:**
- `download.geonames.org`: CLOSED (row download.geonames.org: "Closed to all robots. The host of the data files of GeoNames", 2026-12-26)
**5. Licence** (manifest, distinct values with line counts):
- 3 × CC BY 4.0 (GeoNames)
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: row 1 of `MA.txt` in `MA.zip` (tab-separated, no header; column names are the GeoNames standard order, supplied by this inventory)
- Top-level keys (19): `geonameid`, `name`, `asciiname`, `alternatenames`, `latitude`, `longitude`, `feature_class`, `feature_code`, `country_code`, `cc2`, `admin1`, `admin2`, `admin3`, `admin4`, `population`, `elevation`, `dem`, `timezone`, `modification_date`
  - id: `geonameid` = 2375946
  - title: `name` = Afṭoûṭ Tmeïmîchât
  - other names: `alternatenames` = Aftout Temimichate,Aftout Tmeimichat,Aftout Tmeïmichat,Aftoût Tmeïmîchât,Afṭoûṭ 
  - latitude: `latitude` = 21.21497
  - longitude: `longitude` = -14.4164
  - type: `feature_code` = DPR
  - country: `country_code` = MA
  - date: `modification_date` = 2021-08-05
**7. Pictures:** none.
**8. Use (groundwork):** "GeoNames' download host disallows robots in `robots.txt`; its three files were fetched in the first pass before that was read. Fetch nothing more from it."

## 12. OpenStreetMap Morocco extract
**1. What:** Geofabrik extract
**2. Paths and counts:** `places/osm/morocco-latest.osm.pbf`: 1 file
**3. Hosts** (manifest lines by host and folder): `download.geofabrik.de` → `places/osm`: 1
**4. Robots state:**
- `download.geofabrik.de`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (manifest, distinct values with line counts):
- 1 × ODbL 1.0 (OpenStreetMap contributors)
GROUNDWORK.md states: ODbL.
**6. Shape:**
- Binary `.pbf` (245,412,412 bytes), not opened (needs `osmium`). `scripts/gazetteer.py` reads nodes with a `place` tag (`name`, …) from it; 19,533 OSM places read (`logs/gazetteer.log`).
**7. Pictures:** none.
**8. Use (groundwork):** no separate note (row `places/`).

## 13. geoBoundaries admin boundaries
**1. What:** Morocco ADM1 and ADM2 boundaries
**2. Paths and counts:** `places/admin-divisions/` 2 zips (manifest)
**3. Hosts** (manifest lines by host and folder): `github.com` → `places/admin-divisions`: 2
**4. Robots state:**
- `github.com`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (manifest, distinct values with line counts):
- 2 × CC BY 4.0 (geoBoundaries)
GROUNDWORK.md states: "admin boundaries" (no separate licence named for them).
**6. Shape:**
- Sample record: first feature of ADM1 (12 features; ADM2 has 75)
- Top-level keys (3): `type`, `properties`, `geometry`
  - id: `properties.shapeID` = 70788906B89532291078161
  - title: `properties.shapeName` = Laâyoune-Sakia El Hamra
  - ISO code: `properties.shapeISO` = MA-11
  - country: `properties.shapeGroup` = MAR
  - level: `properties.shapeType` = ADM1
  - geometry type: `geometry.type` = Polygon
**7. Pictures:** none.
**8. Use (groundwork):** join them into the gazetteer (row `index/gazetteer/`).

## 14. PeriodO
**1. What:** period definitions dataset (whole world)
**2. Paths and counts:** `periods/periodo/periodo-dataset.json`: 508 authorities, 9,537 periods (counted)
**3. Hosts** (manifest lines by host and folder): `data.perio.do` → `periods/periodo`: 1
**4. Robots state:**
- `data.perio.do`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC0 1.0 (PeriodO)
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: first period with spatialCoverageDescription "Morocco"; file has 508 authorities, 9537 periods (top keys type, id, @context, authorities, primaryTopicOf)
- Top-level keys (11): `start`, `type`, `language`, `id`, `url`, `localizedLabels`, `label`, `spatialCoverage`, `spatialCoverageDescription`, `stop`, `languageTag`
  - id: `id` = p06v8w46crt
  - title: `label` = Romaine
  - date from: `start.in.year` = -0001
  - date to: `stop.in.year` = 0400
  - place: `spatialCoverage.0.label` = Morocco
  - language: `languageTag` = fr
  - type: `type` = Period
  - link: `url` = http://www.fastionline.org/cgi-bin/mapserv?map=/var/www/html/fasti-vhost-docroot
**7. Pictures:** none.
**8. Use (groundwork):** "Period definitions with their sources."

## 15. Internet Archive books
**1. What:** books from the first and second-round lists (`scripts/books.py`)
**2. Paths and counts:** `books-public-domain/archive-org/`: 434 items; 1,381 files (manifest: 498 PDF, 449 OCR text, 434 metadata)
**3. Hosts** (manifest lines by host and folder): `archive.org` → `books-public-domain/archive-org`: 1381
**4. Robots state:**
- `archive.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 1052 × Public domain (published before 1931; US)
- 294 × Edition may be in copyright: read and cite only, never republish
- 35 × Public domain in Morocco by the author's death (Law 2-00 as amended by Law 34-05); US status not checked: read and cite, republish only after checking
- `license_class`: pd: 1052; read-only: 329
- `rights`: None: 463; http://creativecommons.org/publicdomain/mark/1.0/: 14; Domaine public: 10; https://creativecommons.org/licenses/by-nc-nd/4.0/: 4; https://creativecommons.org/publicdomain/mark/1.0/: 3; <a href="http://creativecommons.org/publicdomain/mark/1.0/" rel="ugc nofollow">This work i: 2; http://creativecommons.org/licenses/by-nc-nd/3.0/: 1; Digital version available with no restrictions. Unrestricted online access: 1
GROUNDWORK.md states: PD; titles marked `read-only` are copyrighted and are read and cited, never reproduced. Fifteen lending-library books not downloaded.
**6. Shape:**
- Sample record: `archive-org/AAlexandrina-051995/_meta.json` (no licence key in the sample; licence is in the manifest)
- Top-level keys (13): `alternate_locations`, `created`, `d1`, `d2`, `dir`, `files`, `files_count`, `item_last_updated`, `item_size`, `metadata`, `server`, `uniq`, `workable_servers`
  - id: `metadata.identifier` = AAlexandrina-051995
  - title: `metadata.title` = 051995_كتاب_الاستقصا_لاخبار_دول_المغرب_الاقصى
  - author: `metadata.creator` = "السلاوي، أحمد بن خالد"
  - date: `metadata.date` = 1312 [1895]
  - publisher: `metadata.publisher` = المطبعة البهية المصرية
  - language: `metadata.language` = Arabic
  - subject: `metadata.subject.0` = المغرب--تاريخ--العصر الاسلامى 647-1912 م.
  - link: `metadata.identifier-access` = http://archive.org/details/AAlexandrina-051995
**7. Pictures:** PDF page scans only; no separate picture files (summary: images 0). Served by `archive.org`.
**8. Use (groundwork):** "Search them through `index/books.sqlite`."

## 16. NYU Arabic Collections Online volumes
**1. What:** 567 Arabic volumes on the Maghrib and al-Andalus with MARC records (`scripts/aco.py`)
**2. Paths and counts:** `books-public-domain/aco/`: 567 volumes (`_selection.jsonl` lines); 1,697 manifest lines (567 PDF, 567 record JSON, 563 MARCXML); 96.0 GB (summary)
**3. Hosts** (manifest lines by host and folder): `aco.dlib.nyu.edu` → `books-public-domain/aco`: 567; `github.com` → `books-public-domain/aco`: 563; `mc.dlib.nyu.edu` → `books-public-domain/aco`: 567
**4. Robots state:**
- `aco.dlib.nyu.edu`: allowed
- `github.com`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
- `mc.dlib.nyu.edu`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 1134 × Public domain (Arabic Collections Online statement, https://aco.dlib.nyu.edu/about: 'NYU has researched copyright requirements and restrictions for each of the countries of publication and believes the materials displayed on this 
- 563 × Public domain (NYULibraries/aco-karms repository, The Unlicense: released into the public domain)
- `license_class`: pd: 1697
GROUNDWORK.md states: PD (ACO's statement).
**6. Shape:**
- Sample record: `aco/aub_aco000086/_record.json`; each volume also has a MARCXML file (tags 001, 040, 050, 082, 100, 245, 264, 300, 600, 650, 651, 856, 880 …) and `_selection.jsonl` (567 lines)
- Top-level keys (20): `bsn`, `volumes`, `title`, `authors`, `subjects`, `place`, `publisher`, `date`, `date_statement`, `arabic`, `handle`, `contributed`, `why`, `id`, `volume`, `aco_url`, `license`, `terms_url`, `ocr`, `pdf`
  - id: `id` = aub_aco000086
  - title: `title` = Ṣaqr Quraysh : dirāsah li-ḥayāt al-Amīr ʻAbd al-Raḥmān al-Awwal al-mulaqq
  - author: `authors.0` = Adʹham, ʻAlī,
  - date: `date` = 1938
  - place: `place` = al-Qāhirah :
  - subject: `subjects.0` = ʻAbd al-Raḥmān I, Caliph of Cordova, 731-787 or 788.
  - licence: `license` = Public domain (Arabic Collections Online statement, https://aco.dlib.nyu.edu/abo
  - link: `aco_url` = https://aco.dlib.nyu.edu/book/aub_aco000086/1
**7. Pictures:** PDF scans only; no picture files. PDFs served by `mc.dlib.nyu.edu`.
**8. Use (groundwork):** "Arabic primary and secondary sources. OCR'd by the queue."
**Numbers that differ / notes:** 383 of the 567 are "about Morocco itself" (GROUNDWORK). MARCXML came from `github.com` (the repository NYULibraries/aco-karms).

## 17. Full-text book index
**1. What:** page-level full-text search (`scripts/index_ia_books.py`, `index_ocr.py`)
**2. Paths and counts:** `index/books.sqlite` (827,392,000 bytes): 444 books, 478 volumes, 190,834 pages (SQL counts; GROUNDWORK agrees)
**3. Hosts:** built from `books-public-domain/` and `ocr/` (archive.org, NYU ACO)
**4. Robots state:** upstream `archive.org`: allowed; `mc.dlib.nyu.edu`: allowed
**5. Licence** (no manifest lines): as the books
GROUNDWORK.md states: built here.
**6. Shape:**
- SQLite tables: `books`(book_id, category, title, author, ocr_engine, year, language, status, source_url) 444 rows; `volumes`(vol_id, book_id, folder, source_pdf, pages, stamp) 478; `pages`(rowid, vol_id, page, printed_page, text) 190,834; `pages_fts` (FTS5 over text).
  - example `books` row: book_id = kitabelistiqali01salgoog; title = al-Nasiri, Kitab el-Istiqca, tr. E. Fumey, Chronique de la dynastie alaouie du M; ocr_engine = internet-archive-ocr; language = fr; status = pd; source_url = https://archive.org/details/kitabelistiqali01salgoog; author = None; year = (empty)
  - `books.status`: pd 329, read-only 74, aco 30, morocco-pd 11; `ocr_engine`: internet-archive-ocr 384, apple-vision 60 (SQL, read-only, immutable)
**7. Pictures:** none.
**8. Use (groundwork):** Query `pages_fts` joined to `pages` and `volumes`; page is the scan leaf from 1; for an Arabic book with both, use the Vision volume.
**Numbers that differ / notes:** `logs/index-books-3.log` ends `{'indexed': 120, 'failed': 20}`. Volumes loaded from `ocr/` folders: 64; OCR outputs on disk are more (table C).

## 18. Egypt-index books relevant to Morocco
**1. What:** list of books in the Egypt library index with 10 or more hits on Moroccan place names (one-off query)
**2. Paths and counts:** `index/egypt-books-morocco-relevant.json` (29,656 bytes): 154 items; points into `/Volumes/LaCie/egypt-museum-raw/index/books.sqlite` (1,294 books, 1.2 M pages per GROUNDWORK; not opened)
**3. Hosts:** no download for this list
**4. Robots state:** not assessed here: the Egypt index's source hosts are not in the Morocco manifest
**5. Licence** (no manifest lines): as in the Egypt index (GROUNDWORK.md)
GROUNDWORK.md states: as in the Egypt index.
**6. Shape:**
- Sample record: first of 154 items (no date, place, image, licence or link keys)
- Top-level keys (5): `book_id`, `category`, `title`, `author`, `pages_hit`
  - id: `book_id` = tarikh-ibn-khaldun
  - category: `category` = tareekh
  - title: `title` = كتاب العبر وديوان المبتدأ والخبر
  - author: `author` = Abd al-Rahman Ibn Khaldun
  - pages with hits: `pages_hit` = 1567
**7. Pictures:** none.
**8. Use (groundwork):** "Read-only: open the Egypt index, don't copy it."

## 19. Apple Vision OCR
**1. What:** OCR of the Arabic PDFs, one folder per book (`scripts/ocr_queue2.sh`, `ocr_queue_build.py`)
**2. Paths and counts:** `ocr/`: 202 book folders, 200 with `pages.json` (os.listdir, today; summary at 01:32 UTC had 232 files); `ocr/queue2.tsv` 449 lines
**3. Hosts:** local processing of `books-public-domain/`
**4. Robots state:** upstream `archive.org`: allowed; `mc.dlib.nyu.edu`: allowed
**5. Licence** (no manifest lines): as the books
GROUNDWORK.md states: from PD books.
**6. Shape:**
- `pages.json` is a list of pages; first item keys: `page`, `text`, `source`
  - example: `page` = 1; `source` = ocr; `text` = كتا احبار المهدي ابرتومرت وابتداء دولة الأوابي لاي بكر الصنهات المكثر البيزى اعت
- Also `book.txt` (page marks `===== [pN] =====`), `meta.json`, `vision.done` for forced re-OCR, `pages-layer.json` / `book-layer.txt` (the old text layer).
**7. Pictures:** `pages-png/` folders may exist (one seen: `AkhbarAlMahdi`); summary counts 1 image in `ocr/`.
**8. Use (groundwork):** "Resumable … Check a page against its scan before you quote it."
**Numbers that differ / notes:** Still running (table C).

## 20. Wikimedia Commons sets
**1. What:** openly licensed media of Morocco categories, each with a JSON side file (`scripts/commons.py morocco`)
**2. Paths and counts:** `images/commons/<set>/`: 24,992 media files in manifest lines, 80 sets with lines (of 125 in `scripts/countries/morocco-commons.json`). By extension: jpg 22554, png 999, tif 977, svg 219, jpeg 160, pdf 28, webp 17, gif 16, webm 10, ogv 3, ogg 2, tiff 2, djvu 2, wav 2, opus 1. Largest sets: morocco-1910s 2042, morocco-1920s 1843, historical-images-of-morocco 1650, medina-of-fes 1399, albert-kahn-algerie-maroc-1929-gadmer 1196, morocco-1930s 911, cities-of-morocco-in-art 850, volubilis 817, old-maps-of-morocco 735, maps-of-the-history-of-morocco 548
**3. Hosts** (manifest lines by host and folder): `thumb.wikimedia.org` → `images/commons`: 1080; `upload.wikimedia.org` → `images/commons`: 23912
**4. Robots state:**
- `thumb.wikimedia.org`: refused by robots.txt (false: ua_sample, star_sample)
- `upload.wikimedia.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 11490 × CC BY-SA 4.0
- 7372 × Public domain
- 1297 × CC BY-SA 3.0
- 1279 × CC0
- 1023 × CC BY 2.0
- 982 × CC BY-SA 2.0
- 413 × CC BY 3.0
- 329 × Licence Ouverte
- 308 × No restrictions
- 297 × CC BY 4.0
- 41 × CC BY 2.5
- 31 × CC BY 3.0 de
- 25 × CC BY-SA 2.5
- 25 × CC BY-SA 3.0 pl
- 24 × CC BY 3.0 pl
- 23 × CC BY-SA 3.0 igo
- 14 × CC BY 1.0
- 12 × CC BY-SA 3.0 de
- 3 × CC BY-SA 1.0
- 1 × CC BY 2.5 es
- 1 × CC BY-SA 3.0 es
- 1 × CC BY-SA 3.0 rs
- 1 × CC BY-SA 3.0 nl
- `license_class`: cc-by-sa: 13860; pd: 7372; cc-by: 2173; cc0: 1279; unknown: 308
GROUNDWORK.md states: open licences only (PD, CC0, CC BY, CC BY-SA). "About 12,500 images (35 of 125 sets)".
**6. Shape:**
- Sample record: `images/commons/volubilis/104483460.json` (also `license_url`, `description_url` = the link; no material or dimensions)
- Top-level keys (13): `title`, `pageid`, `file_url`, `downloaded_url`, `description_url`, `license`, `license_url`, `artist`, `credit`, `date`, `description`, `categories`, `set`
  - id: `pageid` = 104483460
  - title: `title` = File:Volubilis - Triumphal Arch 2007.jpg
  - date: `date` = 2007-01
  - maker: `artist` = Radosław Botev
  - description: `description` = Triumphal Arch in Volubilis, Morocco in 2007
  - image: `file_url` = https://upload.wikimedia.org/wikipedia/commons/a/a3/Volubilis_-_Triumphal_Arch_2
  - licence: `license` = CC BY 3.0 pl
  - credit: `credit` = own archive
**7. Pictures:** yes: 24,992 media files (mostly images; also pdf, video, audio) in `images/commons/`; 23,912 from `upload.wikimedia.org`, 1,080 from `thumb.wikimedia.org` (manifest).
**8. Use (groundwork):** "Media for pages. Credit as the JSON says."
**Numbers that differ / notes:** `groundwork-summary.json` (01:32 UTC): 12,479 manifest lines, 12,366 images. Now 24,992 lines; `logs/commons.log` reported 79 sets finished when the block was written and 80 at 08:37 EST (table C). Manifest values also include `Licence Ouverte` and `No restrictions` (class `unknown`: 308).

## 21. The Met Open Access
**1. What:** public-domain Met objects with images (`scripts/met.py`)
**2. Paths and counts:** `met-open-access/metadata/` 625 JSON, `images/` 625 JPG (ls and manifest); `not-public-domain.txt` 689 lines; `search-objectIDs.json`
**3. Hosts** (manifest lines by host and folder): `collectionapi.metmuseum.org` → `met-open-access/metadata`: 625; `images.metmuseum.org` → `met-open-access/images`: 625
**4. Robots state:**
- `collectionapi.metmuseum.org`: no robots.txt
- `images.metmuseum.org`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1250 × CC0 1.0 (The Met Open Access, isPublicDomain=true)
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: `metadata/444429.json` (a record with country Morocco)
- Top-level keys (57): `objectID`, `isHighlight`, `accessionNumber`, `accessionYear`, `isPublicDomain`, `primaryImage`, `primaryImageSmall`, `additionalImages`, `constituents`, `department`, `objectName`, `title`, `culture`, `period`, `dynasty`, `reign`, `portfolio`, `artistRole`, `artistPrefix`, `artistDisplayName`, `artistDisplayBio`, `artistSuffix`, `artistAlphaSort`, `artistNationality`, `artistBeginDate`, `artistEndDate`, `artistGender`, `artistWikidata_URL`, `artistULAN_URL`, `objectDate`, `objectBeginDate`, `objectEndDate`, `medium`, `dimensions`, `measurements`, `creditLine`, `geographyType`, `city`, `state`, `county`, `country`, `region`, `subregion`, `locale`, `locus`, `excavation`, `river`, `classification`, `rightsAndReproduction`, `linkResource`, `metadataDate`, `repository`, `objectURL`, `tags`, `objectWikidata_URL`, `isTimelineWork`, `GalleryNumber`
  - id: `objectID` = 444429
  - title: `title` = Scarf End
  - date: `objectDate` = late 18th century
  - place: `country` = Morocco
  - maker: `artistDisplayName` = (empty in this record: "")
  - material: `medium` = Wool
  - dimensions: `dimensions` = H. 9 1/2 in. (24.1 cm)  W. 30 in. (76.2 cm)
  - image: `primaryImage` = https://images.metmuseum.org/CRDImages/is/original/DP-34032-001.jpg
  - licence: `isPublicDomain` = true
  - credit: `creditLine` = Edward C. Moore Collection, Bequest of Edward C. Moore, 1891
  - link: `objectURL` = https://www.metmuseum.org/art/collection/search/444429
**7. Pictures:** yes: `met-open-access/images/`, 625 files; unique image paths in manifest 625, by host {'images.metmuseum.org': 625}.
**8. Use (groundwork):** "Objects."
**Numbers that differ / notes:** `country` field across the 625 records: empty 457, Morocco 75, France 25, Spain 9, United States 7, Germany 7, Côte d’Ivoire 5, Iran 5, Algeria 4, Italy 4, … (all 625 files read). The first ID in the search list (209) is an American armchair.

## 22. Cleveland Museum of Art Open Access
**1. What:** CC0 objects with images (`scripts/cleveland.py`)
**2. Paths and counts:** `cleveland-open-access/metadata/` 52, `images/` 52 (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `openaccess-api.clevelandart.org` → `cleveland-open-access/metadata`: 52; `openaccess-cdn.clevelandart.org` → `cleveland-open-access/images`: 52
**4. Robots state:**
- `openaccess-api.clevelandart.org`: allowed
- `openaccess-cdn.clevelandart.org`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 104 × CC0 1.0 (Cleveland Museum of Art Open Access)
GROUNDWORK.md states: CC0.
**6. Shape:**
- Sample record: `metadata/95510.json`
- Top-level keys (71): `id`, `accession_number`, `share_license_status`, `tombstone`, `current_location`, `title`, `creation_date`, `creation_date_earliest`, `creation_date_latest`, `artists_tags`, `culture`, `technique`, `support_materials`, `department`, `collection`, `type`, `measurements`, `dimensions`, `state_of_the_work`, `edition_of_the_work`, `copyright`, `inscriptions`, `exhibitions`, `provenance`, `find_spot`, `related_works`, `former_accession_numbers`, `did_you_know`, `early_education_description`, `artlens_description`, `description`, `external_resources`, `citations`, `url`, `images`, `alternate_images`, `creditline`, `image_credit`, `sketchfab_id`, `sketchfab_url`, `models`, `gallery_donor_text`, `athena_id`, `creators`, `legal_status`, `accession_date`, `sortable_date`, `date_added_to_oa`, `date_text`, `collapse_artists`, `on_loan`, `recently_acquired`, `record_type`, `conservation_statement`, `has_conservation_images`, `cover_accession_number`, `is_nazi_era_provenance`, `impression`, `alternate_titles`, `current_loan`, `dimensions_searchable`, `is_highlight`, `is_book_viewer`, `book_viewer_type`, `visually_similar_data`, `inseparable_parts`, `part_visible`, `last_updated_in_athena`, `updated_at`, `collection_mapped`, `medium_mapped`
  - id: `id` = 95510
  - title: `title` = Fragment of a furnishing textile
  - date: `creation_date` = possibly 1700s or 1800s
  - place: `culture.0` = Africa, North Africa, Morocco, Azemmour, Moroccan embroiderer
  - material: `technique` = Linen, silk, and dye
  - dimensions: `measurements` = Overall: 27.9 x 80.6 cm (11 x 31 3/4 in.)
  - image: `images.web.url` = https://openaccess-cdn.clevelandart.org/1916.1244/1916.1244_web.jpg
  - licence: `share_license_status` = CC0
  - credit: `creditline` = Gift of Mr. and Mrs. J. H. Wade
  - link: `url` = https://clevelandart.org/art/1916.1244
**7. Pictures:** yes: `cleveland-open-access/images/`; unique image paths in manifest 52, by host {'openaccess-cdn.clevelandart.org': 52}.
**8. Use (groundwork):** "Objects."

## 23. Rijksmuseum
**1. What:** objects and coins with a Morocco term (`scripts/rijksmuseum.py`)
**2. Paths and counts:** `museums/rijksmuseum/`: 503 metadata JSON, 321 images (ls; last manifest line per path agrees), `candidates.json`, `harvest-summary.json`
**3. Hosts** (manifest lines by host and folder): `(empty source_url: withdrawn lines)` → `museums/rijksmuseum`: 689; `id.rijksmuseum.nl` → `museums/rijksmuseum`: 989; `iiif.micr.io` → `museums/rijksmuseum`: 668
**4. Robots state:**
- `id.rijksmuseum.nl`: not known (status 400)
- `iiif.micr.io`: CLOSED (row iiif.micr.io: "Names ClaudeBot, Claude-Web and anthropic-ai. The host of the pictures of the Rijksmuseum", 2026-12-26)
**5. Licence** (manifest, distinct values with line counts):
- 689 × (empty string)
- 668 × Rijksmuseum image: Public Domain Mark 1.0 (https://creativecommons.org/publicdomain/mark/1.0/)
- 626 × metadata CC0 1.0; image https://creativecommons.org/publicdomain/mark/1.0/
- 306 × metadata CC0 1.0; image https://rightsstatements.org/vocab/InC/1.0/
- 57 × metadata CC0 1.0; image none
- `license_class`: cc0: 989; withdrawn: 689; pdm: 668
GROUNDWORK.md states: per record: CC0, PD, PDM.
**6. Shape:**
- Sample record: `metadata/KOG-MP-1-5086.json`; `record` is linked.art JSON-LD (material, maker, place are vocabulary ids/nested `identified_by`); no credit key seen
- Top-level keys (2): `_harvest`, `record`
  - id: `_harvest.id` = KOG-MP-1-5086
  - title: `_harvest.title` = Dirhem uit Marokko van Abd el Mumin van de Almohaden, 524-558 [=1145-1163]
  - date: `_harvest.date` = 1145-01-01T00:00:00Z
  - type: `_harvest.object_type` = coin munt
  - material (linked.art id): `record.made_of.0.id` = https://id.rijksmuseum.nl/22028
  - dimension: `record.dimension.0.value` = 1.4
  - image: `_harvest.image_url` = https://iiif.micr.io/KhLlS/full/max/0/default.jpg
  - licence: `_harvest.license` = metadata CC0 1.0; image https://creativecommons.org/publicdomain/mark/1.0/
  - link: `_harvest.uri` = https://id.rijksmuseum.nl/200100204
**7. Pictures:** yes: 321 files in `museums/rijksmuseum/images/`, served by `iiif.micr.io` (closed host).
**8. Use (groundwork):** "Objects, coins and photographs, harvested by the object's place."
**Numbers that differ / notes:** `harvest-summary.json`: records_kept 519, images_saved 334; disk and GROUNDWORK: 503 and 321. 689 manifest lines are withdrawals (empty source_url). 306 lines say image rights In Copyright.

## 24. American Numismatic Society
**1. What:** coins: NUDS records and photographs (`scripts/ans.py`)
**2. Paths and counts:** `museums/ans/metadata/` 1,743 JSON, `images/` 307 (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `images.numismatics.org` → `museums/ans`: 4; `numismatics.org` → `museums/ans`: 2046
**4. Robots state:**
- `images.numismatics.org`: CLOSED (row numismatics.org: "Names ClaudeBot for the whole site. The host of the American Numismatic Society: its catalogue, its data and its photographs", 2026-12-26)
- `numismatics.org`: CLOSED (row numismatics.org: "Names ClaudeBot for the whole site. The host of the American Numismatic Society: its catalogue, its data and its photographs", 2026-12-26)
**5. Licence** (manifest, distinct values with line counts):
- 1743 × metadata ODbL 1.0 (Open Database License)
- 307 × ANS image: Public Domain Mark (https://creativecommons.org/choose/mark/)
- `license_class`: odbl: 1743; pdm: 307
GROUNDWORK.md states: metadata ODbL; images PDM.
**6. Shape:**
- Sample record: `metadata/1960.157.1.json`; `record` = `nuds_xml` (NUDS XML) + `parsed`
- Top-level keys (2): `_harvest`, `record`
  - id: `_harvest.id` = 1960.157.1
  - title: `_harvest.title` = Gold Dinar of Ibrahim b. Abi Bakr, Sijilmasa, 465 H. 1960.157.1
  - date: `_harvest.date` = fromDate=1072 toDate=1073 date=465
  - place (mint/region): `_harvest.mint_and_region.0` = ["region", "Maghrib", "http://sws.geonames.org/2219875/"]
  - image: `record.parsed.image_files.0` = https://images.numismatics.org/collectionimages%2F19501999%2F1960%2F1960.157.1.o
  - licence: `_harvest.license` = metadata ODbL 1.0 (Open Database License)
  - image licence: `_harvest.image_license` = Public Domain Mark
  - link: `_harvest.url` = https://numismatics.org/collection/1960.157.1
  - in `record.nuds_xml`, element `material` = Gold
  - in `record.nuds_xml`, element `weight` = 3.94
  - in `record.nuds_xml`, element `diameter` = 23
  - in `record.nuds_xml`, element `authority` =          
  - in `record.nuds_xml`, element `persname` = Ibrahim b. Abi Bakr
**7. Pictures:** yes: 307 files (154 coins, `harvest-summary.json`) in `museums/ans/images/`; hosts in manifest {'images.numismatics.org': 4, 'numismatics.org': 303}.
**8. Use (groundwork):** "154 coins with open photographs of both sides; modern CC BY-NC coins as metadata only."

## 25. Minneapolis Institute of Art (Mia)
**1. What:** object records (`scripts/mia.py`)
**2. Paths and counts:** `museums/mia/metadata/` 239 JSON (ls)
**3. Hosts** (manifest lines by host and folder): `(empty source_url: withdrawn lines)` → `museums/mia`: 12; `collections.artsmia.org` → `museums/mia`: 251
**4. Robots state:**
- `collections.artsmia.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 131 × metadata CC0 1.0; image public domain
- 120 × metadata CC0 1.0; image not saved (not public domain)
- 12 × (empty string)
- `license_class`: cc0: 251; withdrawn: 12
GROUNDWORK.md states: CC0, PD.
**6. Shape:**
- Sample record: `metadata/4172.json`
- Top-level keys (2): `_harvest`, `record`
  - id: `record.id` = 4172
  - title: `record.title` = Ear pendants (tiboukaria)
  - date: `record.dated` = 1880–1901
  - place: `record.country` = Morocco
  - maker: `record.artist` = Amazigh (Berber) artist
  - material: `record.medium` = Silver, enamel, coral, amber, glass, shell, coins, seed, plant fiber
  - dimensions: `record.dimension` = 17 x 5 in. (43.18 x 12.7 cm)
  - image: `record.image` = valid
  - licence: `_harvest.license` = metadata CC0 1.0; image public domain
  - credit: `record.creditline` = The Christina N. and Swan J. Turnblad Memorial Fund
  - link: `_harvest.url` = https://collections.artsmia.org/art/4172
**7. Pictures:** none on the drive (GROUNDWORK: 129 public-domain images not yet saved; `harvest-summary.json` image hosts reachable: iiif false, api false).
**8. Use (groundwork):** "Objects …"
**Numbers that differ / notes:** `harvest-summary.json`: records_kept 245, withdrawn_files 6; 239 files on disk; 12 withdrawn manifest lines.

## 26. Princeton University Art Museum
**1. What:** object records (`scripts/princeton.py`)
**2. Paths and counts:** `museums/princeton/metadata/` 68, `images/` 8 (ls)
**3. Hosts** (manifest lines by host and folder): `data.artmuseum.princeton.edu` → `museums/princeton`: 68; `media.artmuseum.princeton.edu` → `museums/princeton`: 8
**4. Robots state:**
- `data.artmuseum.princeton.edu`: no robots.txt
- `media.artmuseum.princeton.edu`: not known (status 500)
**5. Licence** (manifest, distinct values with line counts):
- 60 × metadata: Princeton University Art Museum open API (facts); image: not saved
- 8 × metadata: Princeton University Art Museum open API (facts); image: public domain (work made before 1900)
- 8 × Public domain (work made before 1900; Princeton University Art Museum, freely downloadable without approval)
- `license_class`: unknown: 60; pd: 16
GROUNDWORK.md states: per record (PD / facts).
**6. Shape:**
- Sample record: `metadata/49431.json`
- Top-level keys (2): `_harvest`, `record`
  - id: `_harvest.id` = 49431
  - title: `_harvest.title` = South Morocco
  - date: `_harvest.date` = 1975
  - place: `record.geography.0.country` = Morocco
  - maker/caption: `record.caption` = Bernard Plossu (French, born 1945), South Morocco, 1975. Gelatin silver print; 1
  - material: `record.medium` = Gelatin silver print
  - dimensions: `record.dimensions` = image: 19.9 x 30 cm. (7 13/16 x 11 13/16 in.)  sheet: 27.7 x 35.4 cm. (10 7/8 x 
  - image: `_harvest.image_url` = https://media.artmuseum.princeton.edu/iiif/3/collection/2006-433
  - licence: `_harvest.license` = metadata: Princeton University Art Museum open API (facts); image: not saved
  - credit: `record.creditline` = Gift of James Kraft, Class of 1957
  - link: `_harvest.url` = https://artmuseum.princeton.edu/art/collection/object/49431
**7. Pictures:** yes: `museums/princeton/images/`; unique image paths in manifest 8, by host {'media.artmuseum.princeton.edu': 8}.
**8. Use (groundwork):** "Objects …"

## 27. Art Institute of Chicago
**1. What:** object metadata (`scripts/museums.py morocco aic`)
**2. Paths and counts:** `museums/aic/metadata/` 42 (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `api.artic.edu` → `museums/aic`: 42
**4. Robots state:**
- `api.artic.edu`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 42 × CC0 1.0 (Art Institute of Chicago, is_public_domain=true)
GROUNDWORK.md states: CC0 / per record.
**6. Shape:**
- Sample record: `metadata/180974.json`
- Top-level keys (103): `_score`, `category_titles`, `classification_titles`, `alt_style_ids`, `publication_history`, `alt_technique_ids`, `copyright_notice`, `fiscal_year`, `section_ids`, `date_qualifier_id`, `term_titles`, `id`, `main_reference_number`, `material_titles`, `classification_title`, `section_titles`, `alt_classification_ids`, `is_boosted`, `alt_artist_ids`, `artist_display`, `date_end`, `artist_id`, `subject_ids`, `publishing_verification_level`, `fiscal_year_deaccession`, `dimensions_detail`, `short_description`, `is_public_domain`, `source_updated_at`, `latitude`, `on_loan_display`, `provenance_text`, `material_ids`, `exhibition_history`, `place_of_origin`, `artist_ids`, `style_titles`, `updated_at`, `has_not_been_viewed_much`, `api_link`, `technique_titles`, `gallery_id`, `timestamp`, `pageviews_recent`, `department_id`, `inscriptions`, `image_embedding`, `has_educational_resources`, `alt_titles`, `gallery_title`, `catalogue_display`, `boost_rank`, `artwork_type_title`, `sound_ids`, `max_zoom_window_size`, `material_id`, `style_id`, `dimensions`, `subject_titles`, `site_ids`, `nomisma_id`, `suggest_autocomplete_all`, `video_ids`, `classification_ids`, `credit_line`, `text_ids`, `latlon`, `is_on_view`, `alt_image_ids`, `classification_id`, `category_ids`, `alt_subject_ids`, `longitude`, `internal_department_id`, `document_ids`, `text_embedding`, `thumbnail`, `alt_material_ids`, `style_title`, `date_start`, `artist_titles`, `style_ids`, `date_display`, `has_multimedia_resources`, `image_id`, `subject_id`, `medium_display`, `colorfulness`, `color`, `is_zoomable` …
  - id: `id` = 180974
  - title: `title` = Akhnif (Man's Cape)
  - date: `date_display` = Mid–19th century
  - place: `place_of_origin` = Morocco
  - maker: `artist_display` = Ait Ouaouzguite Confederation Siroua Mountains, Morocco
  - material: `medium_display` = Wool and cotton: wedge and slit tapestry weave; embroidered with wool and cotton
  - dimensions: `dimensions` = 147.3 × 270.3 cm (58 × 106 1/2 in.)
  - image: `image_id` = 44628934-bbdc-720a-3403-bcf68e0ae6c2
  - licence: `is_public_domain` = true
  - credit: `credit_line` = Pauline S. Armstrong Endowment
  - link: `api_link` = https://api.artic.edu/api/v1/artworks/180974
**7. Pictures:** none (metadata only).
**8. Use (groundwork):** "(metadata)".

## 28. Penn Museum
**1. What:** whole-collection CSV dump (`scripts/museums.py morocco penn`)
**2. Paths and counts:** `museums/penn/Penn_Museum_Collections_Data.csv` (151,544,251 bytes): 430,908 rows, 931 containing "Morocco" (CSV reader)
**3. Hosts** (manifest lines by host and folder): `collections.penn.museum` → `museums/penn`: 1
**4. Robots state:**
- `collections.penn.museum`: CLOSED (row penn.museum: "Names ClaudeBot, Claude-Web and anthropic-ai", 2026-12-24)
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC BY 4.0 (Penn Museum)
GROUNDWORK.md states: CC BY (manifest: CC BY 4.0).
**6. Shape:**
- Sample record: first row with placeName "Morocco" (no image or licence column)
- Top-level keys (32): `Record URL`, `identifier`, `curatorialSection`, `onDisplay`, `objectName`, `nativeName`, `title`, `creditLine`, `description`, `placeName`, `siteName`, `culture`, `cultureArea`, `locus`, `period`, `material`, `technique`, `creator`, `iconography`, `iconographySubject`, `inscriptionMarkLanguage`, `dateMade`, `earlyDate`, `lateDate`, `depth`, `length`, `width`, `height`, `thickness`, `weight`, `outsideDiameter`, `measurementUnit`
  - id: `identifier` = 29-201-246
  - title: `title` = (empty in this record: "")
  - object name: `objectName` = Pottery,Jar
  - date: `dateMade` = (empty in this record: "")
  - place: `placeName` = Morocco
  - material: `material` = Ceramic
  - dimensions: `height` = 48
  - credit: `creditLine` = Williams Moroccan Expedition; Talcott Williams and Sophia Wells Royce Williams, 
  - link: `Record URL` = https://collections.penn.museum/collections/object/290366
**7. Pictures:** none.
**8. Use (groundwork):** listed in the `museums/` row; no separate note.
**Numbers that differ / notes:** One manifest line for the whole CSV.

## 29. Smithsonian Open Access
**1. What:** records from 9 Smithsonian units (`scripts/smithsonian.py`)
**2. Paths and counts:** `museums/smithsonian/<unit>/records.jsonl` (line counts, logs): nmnhanthro 628, nmah 286, chndm 24, sil 2,146, nmafa 1, fsg 0, eepa 0, naa 0, sia 0
**3. Hosts** (manifest lines by host and folder): `ids.si.edu` → `museums/smithsonian`: 41; `smithsonian-open-access.s3-us-west-2.amazonaws.com` → `museums/smithsonian`: 9
**4. Robots state:**
- `ids.si.edu`: CLOSED (row ids.si.edu: "Allows only the search engines that it names; closed to all other robots. The host of the pictures of the Smithsonian", 2026-12-26)
- `smithsonian-open-access.s3-us-west-2.amazonaws.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 50 × CC0 1.0 (Smithsonian Open Access, metadata_usage.access=CC0)
- `license_class`: cc0: 50
GROUNDWORK.md states: per record: CC0.
**6. Shape:**
- Sample record: `chndm/records.jsonl` line 1 (material and dimensions, when present, are in `content.freetext.physicalDescription`)
- Top-level keys (12): `id`, `version`, `unitCode`, `linkedId`, `type`, `content`, `url`, `hash`, `docSignature`, `timestamp`, `lastTimeUpdated`, `title`
  - id: `id` = ld1-1643399887910-1643399919850-0
  - title: `title` = Panel
  - date: `content.freetext.date.0.content` = 19th century
  - place: `content.freetext.place.0.content` = Morocco
  - maker/collector: `content.freetext.name.0.content` = (not present in this record)
  - material: `content.freetext.physicalDescription.0.content` = Medium: cotton, silk Technique: cross stitch embroidery
  - image: `content.descriptiveNonRepeating.online_media.media.0.content` = https://ids.si.edu/ids/deliveryService?id=CHSDM-635ADC44D0382-000001
  - licence: `content.descriptiveNonRepeating.metadata_usage.access` = CC0
  - credit: `content.freetext.creditLine.0.content` = Given by Mrs. L. V. Solon
  - link: `content.descriptiveNonRepeating.record_link` = https://collection.cooperhewitt.org/view/objects/asitem/id/99726
**7. Pictures:** yes: 41 files (`chndm/images` 32, `nmah/images` 6, `nmafa/images` 3; ls), served by `ids.si.edu` (closed host).
**8. Use (groundwork):** "Objects, coins and photographs, harvested by the object's place."
**Numbers that differ / notes:** GROUNDWORK names "Freer, Sackler, American art"; the `fsg` records file is empty (`logs/smithsonian.log`: fsg kept 0; no unit nmaa). The kept units are those above.

## 30. Walters Art Museum
**1. What:** open-data CSV dumps and the extracted records (`scripts/museums.py morocco walters`)
**2. Paths and counts:** `museums/walters/art.csv` 22,193 rows, `media.csv` 48,394 rows (whole collection, CSV reader); `metadata/` 2 JSON (ls)
**3. Hosts** (manifest lines by host and folder): `purl.thewalters.org` → `museums/walters`: 2; `raw.githubusercontent.com` → `museums/walters`: 2
**4. Robots state:**
- `purl.thewalters.org`: allowed
- `raw.githubusercontent.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 4 × CC0 1.0 (The Walters Art Museum open data)
GROUNDWORK.md states: per record: CC0.
**6. Shape:**
- Sample record: `metadata/13354.json` (no licence key; licence is in the manifest)
- Top-level keys (2): `object`, `media`
  - id: `object.ObjectID` = 13354
  - title: `object.Title` = Gun
  - date: `object.DateText` = (empty in this record: "")
  - place: `object.Culture` = Kabyle
  - maker: `object.Creators` = 6768
  - material: `object.Medium` = Steel,silver and wood
  - dimensions: `object.Dimensions` = L: 72 3/4 in. (184.79 cm)
  - image: `media.0.ImageURL` = https://art.thewalters.org/images/raw/PL7_51.1357-1358_Fnt_BW_H48.jpg
  - credit: `object.CreditLine` = (empty in this record: "")
  - link: `object.ResourceURL` = https://purl.thewalters.org/art/51.1358
**7. Pictures:** none on the drive (image URLs only, host `art.thewalters.org`).
**8. Use (groundwork):** listed in the `museums/` row; no separate note.

## 31. Wellcome Collection
**1. What:** image records and images (`scripts/wellcome.py`)
**2. Paths and counts:** `museums/wellcome/metadata/` 283, `images/` 283 (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `api.wellcomecollection.org` → `museums/wellcome`: 283; `iiif.wellcomecollection.org` → `museums/wellcome`: 283
**4. Robots state:**
- `api.wellcomecollection.org`: CLOSED (row wellcomecollection.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24)
- `iiif.wellcomecollection.org`: CLOSED (row wellcomecollection.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24)
**5. Licence** (manifest, distinct values with line counts):
- 283 × CC0 1.0 (Wellcome catalogue data)
- 187 × Attribution 4.0 International (CC BY 4.0)
- 96 × Public Domain Mark
GROUNDWORK.md states: per record: CC0, PD, PDM.
**6. Shape:**
- Sample record: `metadata/gjj44wt9.json` (images-API record: no material or dimensions keys)
- Top-level keys (7): `locations`, `source`, `aspectRatio`, `thumbnail`, `averageColor`, `id`, `type`
  - id: `id` = gjj44wt9
  - title: `source.title` = An Enlightened Policy in Morocco
  - date: `source.date` = (not present in this record)
  - place: `source.subjects.0.label` = (not present in this record)
  - maker: `source.contributors.0.agent.label` = (not present in this record)
  - image: `thumbnail.url` = https://iiif.wellcomecollection.org/image/L0047040/info.json
  - licence: `locations.0.license.label` = Public Domain Mark
  - credit: `locations.0.credit` = Wellcome Collection
  - link: `source.id` = fsbh35ey
**7. Pictures:** yes: `museums/wellcome/images/`, 283 files; unique image paths in manifest 283, by host {'iiif.wellcomecollection.org': 283}.
**8. Use (groundwork):** listed in the `museums/` row.

## 32. Perry-Castañeda Library maps
**1. What:** maps of Africa, Army Map Service sheets, historical maps (`scripts/files.py`)
**2. Paths and counts:** `maps/pcl/{africa,ams,historical}/`: 271 files (manifest): africa 6, historical 2, ams 263 (ls)
**3. Hosts** (manifest lines by host and folder): `maps.lib.utexas.edu` → `maps/pcl`: 271
**4. Robots state:**
- `maps.lib.utexas.edu`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 271 × US government work (Army Map Service) or published before 1931; University of Texas Libraries, Perry-Castañeda Library Map Collection
GROUNDWORK.md states: PD.
**6. Shape:**
- Sample record: no record file; the manifest line is the only record
- Top-level keys (9): `source`, `source_id`, `local_path`, `source_url`, `license`, `sha256`, `file_size_bytes`, `timestamp_utc`, `kind`
  - id: `source_id` = marokko_1865.jpg
  - file: `local_path` = maps/pcl/historical/marokko_1865.jpg
  - link: `source_url` = https://maps.lib.utexas.edu/maps/historical/marokko_1865.jpg
  - licence: `license` = US government work (Army Map Service) or published before 1931; University of Te
  - size: `file_size_bytes` = 636043
  - checksum: `sha256` = f2981414dfeb6db0ca7670f1aed850d70be9c043bf8b427626569394f643affd
  - kind: `kind` = file
  - fetched: `timestamp_utc` = 2026-12-25T17:49:22Z
**7. Pictures:** yes: 270 image files (+1 PDF) in `maps/pcl/`, host {'maps.lib.utexas.edu': 270}.
**8. Use (groundwork):** "Base maps and old maps."
**Numbers that differ / notes:** No title/date metadata; names carry it (e.g. `morocco_1830.jpg`).

## 33. ICGC old maps
**1. What:** maps of Morocco from the Cartoteca of the Institut Cartogràfic i Geològic de Catalunya (`scripts/icgc.py`)
**2. Paths and counts:** `maps/icgc/africa-*/`: 32 maps (ls), 32 IIIF manifests and 44 image files (manifest, unique paths); 150 manifest lines (lines repeated by a second run)
**3. Hosts** (manifest lines by host and folder): `cdm21055.contentdm.oclc.org` → `maps/icgc`: 150
**4. Robots state:**
- `cdm21055.contentdm.oclc.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 55 × https://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RM.*)
- 55 × Public Domain Mark 1.0 (https://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RM.*))
- 10 × http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RM.*)
- 10 × Public Domain Mark 1.0 (http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RM.*))
- 7 × http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; )
- 7 × Public Domain Mark 1.0 (http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; ))
- 2 × http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RL.28186-131R)
- 2 × Public Domain Mark 1.0 (https://creativecommons.org/publicdomain/mark/1.0/; ICGC Cartoteca digital, field Drets; RM.*)
- 2 × Public Domain Mark 1.0 (http://creativecommons.org/publicdomain/mark/1.0/ (ICGC Cartoteca digital, field Drets; RL.28186-131R))
- (the shelfmark `RM.nnnnn` in each ICGC value is replaced by `RM.*` to group them)
- `license_class`: pdm: 76; unknown: 74
GROUNDWORK.md states: Public Domain Mark (10 in copyright skipped).
**6. Shape:**
- Sample record: `maps/icgc/africa-472/manifest.json` (IIIF 2; metadata field labels: Area geogràfica, Autoria, Any original, Descripció, Dimensions, Disponible des de, Drets, Escala, Format, Registre, in, Editor digital, Resolució, Matèria, Titol, Tipus de recurs, Repository, Source)
- Top-level keys (9): `@context`, `@type`, `@id`, `label`, `metadata`, `seeAlso`, `within`, `sequences`, `structures`
  - id: `@id` = https://cdm21055.contentdm.oclc.org/iiif/africa:472/manifest.json
  - title: `label` = Nieuwe Pascaert van de Kust van Maroca en Zanhaga beginnend van C. Cantin tot C.
  - place (field name): `metadata.0.label` = Area geogràfica
  - place (value): `metadata.0.value` = Marroc; Algèria
  - image: `sequences.0.canvases.0.images.0.resource.@id` = https://cdm21055.contentdm.oclc.org/iiif/2/africa:472/full/full/0/default.jpg
  - width: `sequences.0.canvases.0.width` = 7642
  - height: `sequences.0.canvases.0.height` = 6711
  - link: `seeAlso.@id` = https://cdm21055.contentdm.oclc.org/oai/oai.php?verb=GetRecord&identifier=oai:cd
**7. Pictures:** yes: 44 JPG in `maps/icgc/`, host `cdm21055.contentdm.oclc.org`.
**8. Use (groundwork):** "Old maps of the protectorate and earlier."
**Numbers that differ / notes:** summary: 44 images, 108 files.

## 34. DVIDS photographs
**1. What:** US government photographs (`scripts/dvids.py`)
**2. Paths and counts:** `images/dvids/`: 68 images + 68 JSON (ls 136)
**3. Hosts** (manifest lines by host and folder): `d1ldvf68ux039x.cloudfront.net` → `images/dvids`: 68; `www.dvidshub.net` → `images/dvids`: 68
**4. Robots state:**
- `d1ldvf68ux039x.cloudfront.net`: no robots.txt
- `www.dvidshub.net`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 136 × Public domain (US government work; DVIDS marks the image PUBLIC DOMAIN; DVIDS terms: https://www.dvidshub.net/about/copyright, https://api.dvidshub.net/docs/copyright)
- `license_class`: us-gov: 136
GROUNDWORK.md states: us-gov.
**6. Shape:**
- Sample record: `images/dvids/6683733.json`
- Top-level keys (19): `title`, `credit`, `author`, `unit`, `licence`, `licence_as_stated`, `terms_url`, `date`, `date_posted`, `location`, `virin`, `original_resolution`, `saved_rendition`, `description`, `source_page`, `image_url`, `photo_id`, `catalogue_row`, `caution`
  - id: `photo_id` = 6683733
  - title: `title` = African Lion 2021
  - date: `date` = 06.06.2021
  - place: `location` = MA
  - maker: `author` = MSgt Colton Elliott
  - image: `image_url` = https://d1ldvf68ux039x.cloudfront.net/thumbs/photos/2106/6683733/2000w_q95.jpg
  - licence: `licence` = Public domain (US government work)
  - credit: `credit` = photo by Tech. Sgt. Colton Elliott) (via DVIDS)
  - link: `source_page` = https://www.dvidshub.net/image/6683733/african-lion-2021
  - caution: `caution` = Identifiable people, including children: review likeness and child-protection ru
**7. Pictures:** yes: `images/dvids/`; unique image paths in manifest 68, by host {'d1ldvf68ux039x.cloudfront.net': 68}. Image files from `d1ldvf68ux039x.cloudfront.net`.
**8. Use (groundwork):** "DVIDS JSONs carry a caution about identifiable people and children."

## 35. ESA satellite images
**1. What:** (`scripts/esa.py`)
**2. Paths and counts:** `images/esa/`: 12 images + 12 JSON (ls 24)
**3. Hosts** (manifest lines by host and folder): `media.esa.int` → `images/esa`: 12; `www.esa.int` → `images/esa`: 12
**4. Robots state:**
- `media.esa.int`: no robots.txt
- `www.esa.int`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 14 × CC BY-SA 3.0 IGO (ESA page states 'CC BY-SA 3.0 IGO or ESA Standard Licence'; the CC BY-SA 3.0 IGO option is used). Credit: ESA
- 4 × CC BY-SA 3.0 IGO (ESA page states 'CC BY-SA 3.0 IGO or ESA Standard Licence'; the CC BY-SA 3.0 IGO option is used). Credit: Contains modified Copernicus Sentinel data (2016), processed by ESA
- 4 × CC BY-SA 3.0 IGO (ESA page states 'CC BY-SA 3.0 IGO or ESA Standard Licence'; the CC BY-SA 3.0 IGO option is used). Credit: contains modified Copernicus Sentinel data (2026), processed by ESA
- 2 × CC BY-SA 3.0 IGO (ESA page states 'CC BY-SA 3.0 IGO or ESA Standard Licence'; the CC BY-SA 3.0 IGO option is used). Credit: contains modified Copernicus Sentinel missions (2020), processed by ESA
- `license_class`: cc-by-sa: 24
GROUNDWORK.md states: CC BY-SA 3.0 IGO.
**6. Shape:**
- Sample record: `images/esa/192076-marrakesh-morocco.json`
- Top-level keys (12): `title`, `credit`, `licence`, `licence_as_stated`, `licence_url`, `terms_url`, `date`, `description`, `kicker`, `source_page`, `image_url`, `mediaId`
  - id: `mediaId` = 192076
  - title: `title` = Marrakesh, Morocco
  - date: `date` = 07 Nov. 2016
  - description: `description` = Marrakesh, Morocco captured by Sentinel-2. See full image of Morocco with Micrio
  - image: `image_url` = https://media.esa.int/legacy/web/images/esa_multimedia/images/2016/11/marrakesh_
  - licence: `licence` = CC BY-SA 3.0 IGO
  - credit: `credit` = Contains modified Copernicus Sentinel data (2016), processed by ESA
  - link: `source_page` = https://www.esa.int/media/marrakesh-morocco
**7. Pictures:** yes: `images/esa/`; unique image paths in manifest 12, by host {'media.esa.int': 12}.
**8. Use (groundwork):** "Pictures of the land and modern life."
**Numbers that differ / notes:** `logs/esa-images.jsonl` has 19 lines with `"kept": true`; `images/esa/` holds 12 pictures (ls) and the manifest has 12 image lines.

## 36. NASA Image Library and Earth Observatory captions
**1. What:** (`scripts/nasa.py`)
**2. Paths and counts:** `images/nasa/library/` 88 folders (ls), `captions/` 62 JSON (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `images-assets.nasa.gov` → `images/nasa`: 176; `images.nasa.gov` → `images/nasa`: 88; `science.nasa.gov` → `images/nasa`: 62
**4. Robots state:**
- `images-assets.nasa.gov`: not known (status 403)
- `images.nasa.gov`: refused by robots.txt (false: ua_sample, star_sample)
- `science.nasa.gov`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 326 × Public domain (US government work: NASA material is not protected by copyright unless noted; https://www.nasa.gov/nasa-brand-center/images-and-media/)
- `license_class`: us-gov: 326
GROUNDWORK.md states: us-gov.
**6. Shape:**
- Sample record: `images/nasa/library/PIA01863/metadata.json` (EXIF-style; no licence or link key)
- Top-level keys (62): `EXIF:CreateDate`, `File:FilePermissions`, `File:FileName`, `AVAIL:Album`, `XMP:DateCreated`, `EXIF:ComponentsConfiguration`, `JFIF:YResolution`, `AVAIL:DateCreated`, `File:BitsPerSample`, `JFIF:ResolutionUnit`, `EXIF:ResolutionUnit`, `EXIF:ImageDescription`, `File:YCbCrSubSampling`, `AVAIL:Keywords`, `EXIF:ColorSpace`, `IPTC:ApplicationRecordVersion`, `XMP:Source`, `ExifTool:ExifToolVersion`, `XMP:XMPToolkit`, `File:EncodingProcess`, `AVAIL:Location`, `AVAIL:Owner`, `EXIF:FlashpixVersion`, `XMP:Createdate`, `AVAIL:NASAID`, `EXIF:ExifVersion`, `EXIF:YCbCrPositioning`, `File:CurrentIPTCDigest`, `File:FileTypeExtension`, `File:FileSize`, `File:ImageWidth`, `EXIF:YResolution`, `AVAIL:Description`, `AVAIL:MediaType`, `Composite:Megapixels`, `File:ExifByteOrder`, `File:Directory`, `XMP:Title`, `JFIF:XResolution`, `AVAIL:Description508`, `AVAIL:Center`, `XMP:ImageDescription`, `File:FileModifyDate`, `File:MIMEType`, `XMP:Description`, `AVAIL:SecondaryCreator`, `JFIF:JFIFVersion`, `File:FileInodeChangeDate`, `XMP:Center`, `SourceFile`, `File:ImageHeight`, `XMP:Nasa_id`, `XMP:CreateDate`, `AVAIL:Title`, `File:ColorComponents`, `AVAIL:Photographer`, `IPTC:Keywords`, `XMP:Credit`, `File:FileAccessDate`, `EXIF:XResolution`, `File:FileType`, `Composite:ImageSize`
  - id: `AVAIL:NASAID` = PIA01863
  - title: `AVAIL:Title` = Space Radar Image of Eastern Morocco
  - date: `AVAIL:DateCreated` = 1999:04:15 17:25:02
  - description: `AVAIL:Description` = This spaceborne radar image shows how the Atlas Mountains in northwestern Africa
  - centre: `AVAIL:Center` = JPL
  - photographer: `AVAIL:Photographer` = (empty in this record: "")
  - width: `File:ImageWidth` = 3537
  - credit: `XMP:Credit` = NASA/JPL
- Sample record: `images/nasa/captions/1209901-march-of-the-harmattan.json` (second record type)
- Top-level keys (10): `title`, `date`, `modified`, `link`, `api`, `credit`, `licence`, `caption_text`, `image_urls_not_downloaded`, `why_not_downloaded`
  - title: `title` = March of the Harmattan
  - date: `date` = 2026-04-01T00:00:00
  - link: `link` = https://science.nasa.gov/earth/earth-observatory/march-of-the-harmattan/
  - licence: `licence` = Public domain (US government work: NASA material is not protected by copyright u
  - credit: `credit.0` = NASA Earth Observatory images by Lauren Dauphin, using MODIS and VIIRS data from
  - caption: `caption_text` = Earth Observatory Science Earth Observatory March of the Harmattan Earth Earth O
  - images not downloaded: `image_urls_not_downloaded.0` = https://assets.science.nasa.gov/content/dam/science/esd/eo/images/iotd/2026/marc
  - why: `why_not_downloaded` = assets.science.nasa.gov robots.txt: 'User-agent: * Disallow: /'
**7. Pictures:** yes: `images/nasa/library/`; unique image paths in manifest 88, by host {'images-assets.nasa.gov': 88}. Served by `images-assets.nasa.gov`.
**8. Use (groundwork):** "Pictures of the land and modern life." Captions kept without images from `assets.science.nasa.gov`.
**Numbers that differ / notes:** GROUNDWORK: 60 captions; manifest and ls: 62.

## 37. US National Gallery of Art
**1. What:** filtered rows of NGA open data and images (`scripts/nga.py`)
**2. Paths and counts:** `datasets/nga/` 5 CSV: objects 123 rows, published_images 114; `images/nga/<objectid>/` 37 JPG (manifest; 28 folders)
**3. Hosts** (manifest lines by host and folder): `api.nga.gov` → `images/nga`: 37; `raw.githubusercontent.com` → `datasets/nga`: 5
**4. Robots state:**
- `api.nga.gov`: allowed
- `raw.githubusercontent.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 42 × CC0 1.0 (National Gallery of Art open data and open-access images, https://www.nga.gov/open-access-images.html)
- `license_class`: cc0: 42
GROUNDWORK.md states: PD.
**6. Shape:**
- Sample record: row 1 of `datasets/nga/objects.csv`; image and licence are in `published_images.csv` (`iiifurl`, `openaccess`) and the manifest. Row 1 is "Madonna and Child…", an Italian painting
- Top-level keys (31): `objectid`, `uuid`, `accessioned`, `accessionnum`, `locationid`, `title`, `displaydate`, `beginyear`, `endyear`, `visualbrowsertimespan`, `medium`, `dimensions`, `inscription`, `markings`, `attributioninverted`, `attribution`, `provenancetext`, `creditline`, `classification`, `subclassification`, `visualbrowserclassification`, `parentid`, `isvirtual`, `departmentabbr`, `portfolio`, `series`, `volume`, `watermarks`, `lastdetectedmodification`, `wikidataid`, `customprinturl`
  - id: `objectid` = 40
  - title: `title` = Madonna and Child with Saint Jerome and Saint John the Baptist
  - date: `displaydate` = c. 1492/1495
  - maker: `attribution` = Cima da Conegliano
  - material: `medium` = oil on poplar panel
  - dimensions: `dimensions` = painted surface: 102 x 144 cm (40 3/16 x 56 11/16 in.)  overall: 104 x 146 cm (4
  - credit: `creditline` = Andrew W. Mellon Collection
  - classification: `classification` = Painting
**7. Pictures:** yes: 37 JPG in `images/nga/`, host `api.nga.gov`.
**8. Use (groundwork):** "Pictures of the land and modern life."

## 38. Berlin Münzkabinett
**1. What:** 8 Mauretanian coins (`scripts/ikmk.py`)
**2. Paths and counts:** `images/berlin-muenzkabinett/<id>/`: 8 folders (ls), 16 images, 16 metadata files (manifest)
**3. Hosts** (manifest lines by host and folder): `ikmk.smb.museum` → `images/berlin-muenzkabinett`: 32
**4. Robots state:**
- `ikmk.smb.museum`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 16 × CC BY-SA 4.0 (Münzkabinett der Staatlichen Museen zu Berlin, catalogue texts and data)
- 16 × Public Domain Mark 1.0 (Münzkabinett der Staatlichen Museen zu Berlin, image files; https://creativecommons.org/publicdomain/mark/1.0/)
- `license_class`: cc-by-sa: 16; pdm: 16
GROUNDWORK.md states: CC BY-SA / PDM.
**6. Shape:**
- Sample record: `18237794/18237794.json` (also a `.jsonld` linked.art file)
- Top-level keys (49): `ikmk_mds_id`, `ikmk_id`, `eLearning_completed`, `primary_source_id`, `title`, `inventory_number`, `activated`, `item`, `permalink`, `permalink_source`, `publisher`, `owner`, `ikmk_status_id`, `status`, `nominal`, `date_last`, `coin_status`, `mint`, `material`, `diameter`, `die_axis`, `weight`, `accession`, `access_year`, `access_type`, `findspot`, `provenienz_extern`, `acquisition_date`, `avers`, `revers`, `division`, `sub_division`, `literatur`, `comment`, `period`, `year_start`, `year_end`, `date_verbal`, `year_islam`, `references`, `type_references`, `manufacturing`, `linked_persons_corporations`, `keywords`, `text_right`, `lod_right`, `image_restriction_id`, `image_restriction`, `image_right`
  - id: `ikmk_mds_id` = 18237794
  - title: `title` = Mauretanien: Iuba II.
  - date: `date_verbal` = 7/8 n. Chr.
  - place (mint): `mint` = [{"ikmk_country_id": "4", "country_ndp_url": "https://ikmk.smb.museum/ndp/countr
  - material: `material` = {"ikmk_material_id": "1", "material_name_de": "Silber", "material_name_en": "Sil
  - diameter: `diameter` = 18 mm
  - weight: `weight` = 3.51 g
  - link: `permalink` = https://ikmk.smb.museum/object?id=18237794
  - image rights: `image_right` = {"short": "PDM 1.0", "icon": "https://licensebuttons.net/p/zero/1.0/80x15.png", 
**7. Pictures:** yes: 8 coin folders; unique image paths in manifest 16, by host {'ikmk.smb.museum': 16}.
**8. Use (groundwork):** "Pictures of the land and modern life."

## 39. Epigraphic Database Heidelberg
**1. What:** Latin inscriptions of Mauretania Tingitana (`scripts/edh.py`)
**2. Paths and counts:** `datasets/edh/`: text CSV 293 rows, geo 48, pers 85, biblio 365; `epidoc/` 293 XML (ls)
**3. Hosts** (manifest lines by host and folder): `edh.ub.uni-heidelberg.de` → `datasets/edh`: 299
**4. Robots state:**
- `edh.ub.uni-heidelberg.de`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 299 × CC BY-SA 4.0 (Epigraphic Database Heidelberg open data: 'All data can be reused under the CC BY_SA 4.0 licence')
- `license_class`: cc-by-sa: 299
GROUNDWORK.md states: CC BY-SA.
**6. Shape:**
- Sample record: row 1 of `edh_data_text.csv` (75 columns; image = `foto_nr`)
- Top-level keys (75): `hd_nr`, `provinz`, `land`, `land_sort_de`, `land_sort_en`, `fo_antik`, `fo_modern`, `verw_bezirk`, `fundstelle`, `pl_ancient_loc1`, `koordinaten1`, `pl_ancient_loc2`, `koordinaten2`, `geo_id1`, `geo_id2`, `fundjahr`, `aufbewahrung`, `erhaltung`, `i_gattung`, `i_gattung_sort_de`, `i_gattung_sort_en`, `denkmaltyp`, `felder`, `material`, `hoehe`, `breite`, `tiefe`, `if_h`, `if_b`, `bh`, `ligatur`, `metrik`, `nl_text`, `dat_tag`, `dat_monat`, `dat_jahr_a`, `dat_jahr_e`, `datierung`, `soziales`, `religion`, `verbaende`, `geographie`, `dekor`, `gemeinden`, `militaer`, `bearbeiter`, `datum`, `beleg`, `tm_nr`, `gdb_id`, `atext`, `btext`, `literatur`, `beziehung`, `kommentar`, `pal_schreibtechnik`, `pal_interpunktion`, `people_uris`, `godot_uris`, `foto_nr`, `foto_extern`, `name`, `praenomen`, `nomen`, `cognomen`, `supernomen`, `tribus`, `origo`, `geschlecht`, `status`, `beruf`, `l_jahre`, `l_monate`, `l_tage`, `l_stunden`
  - id: `hd_nr` = HD000793
  - title/type: `i_gattung` = tithon
  - date from: `dat_jahr_a` = 131
  - date to: `dat_jahr_e` = 170
  - place: `fo_modern` = Chellah
  - material: `material` = Kalkstein
  - height: `hoehe` = -99.0
  - text: `atext` = Q(uinto) Ant(onio) C(ai) f(ilio) Cl(audia) Tran/quillo / Saturnino / annor(um) q
- EpiDoc XML (`epidoc/HD000793.xml`): `title` = "Honorific inscription from Sala – Chellah (Mauretania Tingitana)"; `licence` target = http://creativecommons.org/licenses/by-sa/4.0/
**7. Pictures:** none (CSV carries photo references only).
**8. Use (groundwork):** "Roman Morocco."

## 40. Itiner-e Roman roads
**1. What:** (`scripts/itinere.py`)
**2. Paths and counts:** `datasets/itiner-e/`: 109 segments (line count), ndjson + geojson + `_filter.json`
**3. Hosts** (manifest lines by host and folder): `itiner-e.org` → `datasets/itiner-e`: 3
**4. Robots state:**
- `itiner-e.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 3 × CC BY 4.0 (Itiner-e: the digital atlas of ancient roads, (c) 2024 Brughmans, Pazout, de Soto and Bjerregaard Vahlstrup, https://itiner-e.org/about)
- `license_class`: cc-by: 3
GROUNDWORK.md states: CC BY-SA.
**6. Shape:**
- Sample record: line 1 of `route-segments-morocco.ndjson`
- Top-level keys (5): `id`, `type`, `properties`, `geometry`, `pleiadesPlaces`
  - id: `id` = 963
  - title: `properties.name` = Tingi-Tamuda
  - type: `properties.type` = Secondary Road
  - certainty: `properties.segmentCertainty` = Conjectured
  - maker: `properties.author` = Mathias H. Johansen
  - bibliography: `properties.bibliography` = BAtlas 28
  - length km: `properties._lengthInKm` = 0.28425331188399183
  - place: `pleiadesPlaces.0.properties.name` = Tamuda
**7. Pictures:** none.
**8. Use (groundwork):** "Roman Morocco."
**Numbers that differ / notes:** Manifest says CC BY 4.0; GROUNDWORK groups it under CC BY-SA.

## 41. CLDF language datasets (WALS, Grambank, PHOIBLE, Glottolog, ASJP)
**1. What:** language data for Morocco (`scripts/cldf.py`)
**2. Paths and counts:** `datasets/cldf/{wals,grambank,phoible,glottolog,asjp}/`: 48 files (manifest)
**3. Hosts** (manifest lines by host and folder): `github.com` → `datasets/cldf`: 5; `raw.githubusercontent.com` → `datasets/cldf`: 43
**4. Robots state:**
- `github.com`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
- `raw.githubusercontent.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 14 × CC BY 4.0 (WALS Online, cldf-datasets/wals)
- 10 × CC BY 4.0 (Grambank)
- 9 × CC BY-SA 3.0 (PHOIBLE 2.0 data; repository cldf-datasets/phoible lists CC BY 4.0)
- 8 × CC BY 4.0 (Glottolog catalogue and classification; references not covered)
- 7 × CC BY 4.0 (ASJP Database, lexibank/asjp)
- `license_class`: cc-by: 39; cc-by-sa: 9
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: row 1 of `wals/languages.csv`
- Top-level keys (17): `ID`, `Name`, `Macroarea`, `Latitude`, `Longitude`, `Glottocode`, `ISO639P3code`, `Family`, `Subfamily`, `Genus`, `GenusIcon`, `ISO_codes`, `Samples_100`, `Samples_200`, `Country_ID`, `Source`, `Parent_ID`
  - id: `ID` = ahs
  - title: `Name` = Arabic (Bani-Hassan)
  - latitude: `Latitude` = 20
  - longitude: `Longitude` = -10
  - glottocode: `Glottocode` = hass1238
  - ISO code: `ISO639P3code` = mey
  - family: `Family` = Afro-Asiatic
  - source: `Source` = Irshied-and-Kenstowicz-1984
- `wals/languages.csv`: 9 rows
- `grambank/languages.csv`: 4 rows
- `phoible/languages.csv`: 5 rows
- `glottolog/languages.csv`: 66 rows
- `asjp/languages.csv`: 25 rows
**7. Pictures:** none.
**8. Use (groundwork):** "Languages: Arabic varieties, Amazigh languages." (17 languages, 66 languoids)
**Numbers that differ / notes:** The scripts also call `api.github.com` (not in audit.json: not known).

## 42. Zenodo records
**1. What:** 5 research datasets (`scripts/zenodo.py`)
**2. Paths and counts:** `datasets/zenodo/` 5 folders (ls), 10 files (manifest)
**3. Hosts** (manifest lines by host and folder): `zenodo.org` → `datasets/zenodo`: 10
**4. Robots state:**
- `zenodo.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 2 × cc-by-4.0 (Zenodo record 3689716, DOI 10.5281/zenodo.3689716)
- 2 × cc-by-sa-4.0 (Zenodo record 1053765, DOI 10.5281/zenodo.1053765)
- 2 × cc-by-4.0 (Zenodo record 1299215, DOI 10.5281/zenodo.1299215)
- 2 × cc-by-4.0 (Zenodo record 3757894, DOI 10.5281/zenodo.3757894)
- 2 × cc-by-4.0 (Zenodo record 15755570, DOI 10.5281/zenodo.15755570)
- `license_class`: cc-by: 8; cc-by-sa: 2
GROUNDWORK.md states: CC BY, CC BY-SA.
**6. Shape:**
- Sample record: `zenodo/medafricarbon/_record.json`
- Top-level keys (8): `record`, `doi`, `title`, `creators`, `publication_date`, `license`, `url`, `files`
  - id: `record` = 3689716
  - title: `title` = The MedAfriCarbon radiocarbon database and web application. Archaeological dynam
  - date: `publication_date` = 2020-01-29
  - maker: `creators.0` = Lucarini, Giulio
  - licence: `license` = cc-by-4.0
  - link: `url` = https://zenodo.org/records/3689716
  - DOI: `doi` = 10.5281/zenodo.3689716
  - file: `files.0.key` = data_v1.0.3.zip
**7. Pictures:** none as picture files (summary: 0 images).
**8. Use (groundwork):** "Lists in `scripts/countries/morocco-*.txt`."

## 43. Mendeley Data
**1. What:** research datasets (`scripts/mendeley.py`)
**2. Paths and counts:** `datasets/mendeley/`: 15 folders (ls), 88 manifest lines (15 metadata, 73 files), 0.888 GB (summary)
**3. Hosts** (manifest lines by host and folder): `data.mendeley.com` → `datasets/mendeley`: 88
**4. Robots state:**
- `data.mendeley.com`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 48 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data 5jcg5vfx58 v3, DOI 10.17632/5jcg5vfx58.3)
- 10 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data rg4yb8m5sf v1, DOI 10.17632/rg4yb8m5sf.1)
- 6 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data tmrdgf6hb4 v1, DOI 10.17632/tmrdgf6hb4.1)
- 3 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data ngc8cc2hgn v1, DOI 10.17632/ngc8cc2hgn.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data pc9n5j9h6f v1, DOI 10.17632/pc9n5j9h6f.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data 2y42v4nbv5 v1, DOI 10.17632/2y42v4nbv5.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data 8hj76bpzpv v1, DOI 10.17632/8hj76bpzpv.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data btgv7xsfz8 v1, DOI 10.17632/btgv7xsfz8.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data rmfgc8gmf6 v1, DOI 10.17632/rmfgc8gmf6.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data j3htgdk4pn v3, DOI 10.17632/j3htgdk4pn.3)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data kms75dhc2c v1, DOI 10.17632/kms75dhc2c.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data xgk2p5ttzn v1, DOI 10.17632/xgk2p5ttzn.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data j84ssttmp8 v1, DOI 10.17632/j84ssttmp8.1)
- 2 × CC BY 4.0 (http://creativecommons.org/licenses/by/4.0; Mendeley Data zpfy9f5yg3 v1, DOI 10.17632/zpfy9f5yg3.1)
- 1 × CC BY 4.0 (metadata of a dataset skipped for size)
- `license_class`: cc-by: 88
GROUNDWORK.md states: CC BY (14 datasets).
**6. Shape:**
- Sample record: `mendeley/hassani-folktale-asmaimee-enda/_dataset.json`
- Top-level keys (13): `id`, `version`, `doi`, `title`, `contributors`, `institutions`, `publish_date`, `licence`, `url`, `description`, `related_links`, `total_bytes`, `files`
  - id: `id` = pc9n5j9h6f
  - title: `title` = Asmaimee Enda: A Tale from the Hassani Popular Literature - Written by Laghla Bo
  - date: `publish_date` = 2024-03-18T15:16:42.099Z
  - maker: `contributors.0` = Erragab Eljanhaoui
  - place: `institutions.0` = Universite Ibn Zohr
  - licence: `licence.short_name` = CC BY 4.0
  - link: `url` = https://data.mendeley.com/datasets/pc9n5j9h6f/1
  - file: `files.0.filename` = SSRN-id4728078 (1).pdf
**7. Pictures:** some dataset files are images (6 by extension: png/jpg/tif), host {'data.mendeley.com': 6}; also video (.avi).
**8. Use (groundwork):** "Lists in `scripts/countries/morocco-*.txt`."
**Numbers that differ / notes:** GROUNDWORK: 14 datasets; 15 folders (one is metadata of a dataset skipped for size).

## 44. Hugging Face datasets
**1. What:** 4 dataset repositories (`scripts/huggingface.py`)
**2. Paths and counts:** `datasets/huggingface/` 4 folders, 14 files (manifest)
**3. Hosts** (manifest lines by host and folder): `huggingface.co` → `datasets/huggingface`: 14
**4. Robots state:**
- `huggingface.co`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 4 × cc-by-4.0 (Hugging Face dataset card of Morocco-MITNRA-Labs/DarijaCS-asr-eval, revision e2f4d96bbf1009101534d48e7c05bd28f19c0506)
- 4 × cc-by-2.0 (Hugging Face dataset card of abdelhaqueidali/Tashelhit-Tifinagh-Latin-Parallel-Tatoeba-Dataset, revision 1402608566a85a4e8561758f3518aa90ee265f1a)
- 3 × cc-by-4.0 (Hugging Face dataset card of prothmane/amawal-dataset, revision c85e0b9aee5d020462344c98e8f8a4c69c1367a3)
- 3 × cc0-1.0 (Hugging Face dataset card of MathematicianNLPer/commonvoice-tamazight, revision 6a508602f285f6f2026f91a3a94643458298d009)
- `license_class`: cc-by: 11; cc0: 3
GROUNDWORK.md states: CC BY, CC0.
**6. Shape:**
- Sample record: `huggingface/amawal/_dataset.json`
- Top-level keys (8): `repo`, `url`, `sha`, `license`, `lastModified`, `cardData`, `total_bytes`, `files`
  - id: `repo` = prothmane/amawal-dataset
  - title: `cardData.pretty_name` = amawal
  - date: `lastModified` = 2025-12-17T14:42:28.000Z
  - licence: `license` = cc-by-4.0
  - link: `url` = https://huggingface.co/datasets/prothmane/amawal-dataset
  - revision: `sha` = c85e0b9aee5d020462344c98e8f8a4c69c1367a3
  - language: `cardData.language.0` = ber
  - file: `files.1.path` = amawal_data.json
- data file `amawal_data.json`: 15655 items, keys amazigh, french, pronunciation; example `amazigh` = ⵙⵙⵓⵎⵓ, `french` = faire participer
**7. Pictures:** none.
**8. Use (groundwork):** "Lists in `scripts/countries/morocco-*.txt`."

## 45. Open Admin Data: Morocco administrative divisions
**1. What:** GitHub repository of regions and provinces (`scripts/github_files.py`)
**2. Paths and counts:** `datasets/github/morocco-administrative-divisions/`: 12 files (manifest); `all-flat.ndjson` 79 lines
**3. Hosts** (manifest lines by host and folder): `github.com` → `datasets/github`: 1; `raw.githubusercontent.com` → `datasets/github`: 11
**4. Robots state:**
- `github.com`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
- `raw.githubusercontent.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 12 × CC BY 4.0 (data; LICENSE file of open-admin-data/morocco-administrative-divisions; build code MIT)
- `license_class`: cc-by: 12
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: line 1 of `data/all-flat.ndjson` (79 lines)
- Top-level keys (12): `id`, `level`, `level_name`, `name`, `code`, `parent`, `ancestors`, `children_count`, `zip_codes`, `geo`, `metadata`, `source`
  - id: `id` = MA001
  - title (ar): `name.local` = بني ملال - خنيفرة
  - title (en): `name.en` = Beni Mellal Khenifra
  - level: `level_name.en` = Region
  - latitude: `geo.lat` = 32.406
  - longitude: `geo.lon` = -6.281
  - code: `code.id` = MA001
  - link: `source.url` = https://openadmindata.org/ma/regions/beni-mellal-khenifra-ma001/
**7. Pictures:** none.
**8. Use (groundwork):** "open admin data"; join into the gazetteer.

## 46. Copernicus DEM GLO-30
**1. What:** elevation tiles 20°–35° N, 1°–18° W (`scripts/files.py morocco-r3`)
**2. Paths and counts:** `datasets/elevation/copernicus-dem-glo30/`: 221 `.tif` (ls, manifest), 7.68 GB (summary)
**3. Hosts** (manifest lines by host and folder): `copernicus-dem-30m.s3.amazonaws.com` → `datasets/elevation`: 221
**4. Robots state:**
- `copernicus-dem-30m.s3.amazonaws.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 221 × Copernicus DEM GLO-30 licence (free, attribution: produced using Copernicus WorldDEM-30, DLR e.V. 2010-2014 and Airbus 2017-2018, ESA)
- `license_class`: cc-by: 221
GROUNDWORK.md states: Copernicus DEM licence (free, with attribution).
**6. Shape:**
- Sample record: no record file; the manifest line is the only record
- Top-level keys (10): `source`, `source_id`, `local_path`, `source_url`, `license`, `license_class`, `sha256`, `file_size_bytes`, `timestamp_utc`, `kind`
  - id: `source_id` = N20_00_W001_00
  - file: `local_path` = datasets/elevation/copernicus-dem-glo30/Copernicus_DSM_COG_10_N20_00_W001_00_DEM
  - link: `source_url` = https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N20_00_W001_00
  - licence: `license` = Copernicus DEM GLO-30 licence (free, attribution: produced using Copernicus Worl
  - size: `file_size_bytes` = 38410541
  - checksum: `sha256` = 31f32bb9d39682bc920e48d0e7eeac190dad0263837cb48d987385c6b352049b
  - kind: `kind` = file
  - fetched: `timestamp_utc` = 2026-12-25T21:47:02Z
**7. Pictures:** raster data, not pictures: 221 GeoTIFF, host `copernicus-dem-30m.s3.amazonaws.com`.
**8. Use (groundwork):** "Terrain for the map. Western Sahara is in the box."

## 47. ESA WorldCover 2021
**1. What:** land cover tiles (`scripts/files.py morocco-r3`)
**2. Paths and counts:** `datasets/landcover/esa-worldcover-2021/`: 33 `.tif` (manifest), 0.53 GB (summary)
**3. Hosts** (manifest lines by host and folder): `esa-worldcover.s3.eu-central-1.amazonaws.com` → `datasets/landcover`: 33
**4. Robots state:**
- `esa-worldcover.s3.eu-central-1.amazonaws.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 33 × CC BY 4.0 (ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium)
- `license_class`: cc-by: 33
GROUNDWORK.md states: CC BY 4.0.
**6. Shape:**
- Sample record: no record file; the manifest line is the only record
- Top-level keys (10): `source`, `source_id`, `local_path`, `source_url`, `license`, `license_class`, `sha256`, `file_size_bytes`, `timestamp_utc`, `kind`
  - id: `source_id` = N18W018
  - file: `local_path` = datasets/landcover/esa-worldcover-2021/ESA_WorldCover_10m_2021_v200_N18W018_Map.
  - link: `source_url` = https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCove
  - licence: `license` = CC BY 4.0 (ESA WorldCover project 2021 / Contains modified Copernicus Sentinel d
  - size: `file_size_bytes` = 3549994
  - checksum: `sha256` = 9b0e8cfa6e4e80ff9643369d52ee7b386c0b5125e135a5c529d23261da9dad58
  - kind: `kind` = file
  - fetched: `timestamp_utc` = 2026-12-25T22:04:50Z
**7. Pictures:** raster data: 33 GeoTIFF.
**8. Use (groundwork):** "Terrain for the map."

## 48. NOAA GHCN daily
**1. What:** daily weather of 21 stations in Morocco and Western Sahara (`scripts/files.py morocco-r4`)
**2. Paths and counts:** `datasets/noaa-ghcn/`: 21 station CSV + station list (22 manifest lines)
**3. Hosts** (manifest lines by host and folder): `noaa-ghcn-pds.s3.amazonaws.com` → `datasets/noaa-ghcn`: 22
**4. Robots state:**
- `noaa-ghcn-pds.s3.amazonaws.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 22 × CC0
- `license_class`: cc0: 22
GROUNDWORK.md states: CC0 (NOAA).
**6. Shape:**
- Sample record: row 1 of `ghcn-mo000060156.csv` (76,125 rows); `ghcnd-stations.txt` is fixed-width (whole world)
- Top-level keys (8): `ID`, `DATE`, `ELEMENT`, `DATA_VALUE`, `M_FLAG`, `Q_FLAG`, `S_FLAG`, `OBS_TIME`
  - station: `ID` = MO000060156
  - date: `DATE` = 19421121
  - element: `ELEMENT` = TAVG
  - value: `DATA_VALUE` = 173
  - measurement flag: `M_FLAG` = H
  - quality flag: `Q_FLAG` = (empty in this record: "")
  - source flag: `S_FLAG` = S
  - time: `OBS_TIME` = (empty in this record: "")
**7. Pictures:** none.
**8. Use (groundwork):** "Climate for places and for the land's story."

## 49. PMC open-access articles
**1. What:** 20 research articles (PDF, XML, JSON) (`scripts/articles.py`)
**2. Paths and counts:** `articles/pmc/PMC*/` 20 folders + `_link_only.json` (2 NC-ND articles); 61 manifest lines
**3. Hosts** (manifest lines by host and folder): `europepmc.org` → `articles/pmc`: 1; `pmc-oa-opendata.s3.amazonaws.com` → `articles/pmc`: 60
**4. Robots state:**
- `europepmc.org`: CLOSED (row europepmc.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24)
- `pmc-oa-opendata.s3.amazonaws.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 3 × CC BY (PMC Open Access dataset, PMC10806055.1; Sci Rep. 2024 Jan 23;14:1962. doi: 10.1038/s41598-024-52344-5)
- 3 × CC BY (PMC Open Access dataset, PMC11090808.1; Nat Ecol Evol. 2024 Apr 29;8(5):1035–45. doi: 10.1038/s41559-024-02382-z)
- 3 × CC BY (PMC Open Access dataset, PMC11845900.1; Am J Biol Anthropol. 2025 Feb 22;186(2):e70015. doi: 10.1002/ajpa.70015)
- 3 × CC BY (PMC Open Access dataset, PMC12043513.1; Nature. 2025 Apr 2;641(8061):144–50. doi: 10.1038/s41586-025-08793-7)
- 3 × CC BY (PMC Open Access dataset, PMC12161528.1; PLoS One. 2025 Jun 12;20(6):e0325691. doi: 10.1371/journal.pone.0325691)
- 3 × CC BY (PMC Open Access dataset, PMC12585012.1; PLoS One. 2025 Nov 4;20(11):e0336238. doi: 10.1371/journal.pone.0336238)
- 3 × CC BY (PMC Open Access dataset, PMC12823423.1; Nature. 2026 Jan 7;649(8098):902–8. doi: 10.1038/s41586-025-09914-y)
- 3 × CC BY (PMC Open Access dataset, PMC13016355.1; PLoS One. 2026 Mar 25;21(3):e0338785. doi: 10.1371/journal.pone.0338785)
- 3 × CC BY (PMC Open Access dataset, PMC3016289.1; BMC Evol Biol. 2010 Dec 21;10:390. doi: 10.1186/1471-2148-10-390)
- 3 × CC BY (PMC Open Access dataset, PMC4574309.1; PLoS One. 2015 Sep 16;10(9):e0137162. doi: 10.1371/journal.pone.0137162)
- 3 × CC BY (PMC Open Access dataset, PMC4847923.1; PLoS One. 2016 Apr 27;11(4):e0152284. doi: 10.1371/journal.pone.0152284)
- 3 × CC BY (PMC Open Access dataset, PMC5031315.1; PLoS One. 2016 Sep 21;11(9):e0162280. doi: 10.1371/journal.pone.0162280)
- 3 × CC BY (PMC Open Access dataset, PMC6169849.1; PLoS One. 2018 Oct 3;13(10):e0202021. doi: 10.1371/journal.pone.0202021)
- 3 × CC BY (PMC Open Access dataset, PMC7075909.1; Sci Rep. 2020 Mar 16;10:4761. doi: 10.1038/s41598-020-61580-4)
- 3 × CC BY (PMC Open Access dataset, PMC7105130.1; PLoS One. 2020 Mar 30;15(3):e0230642. doi: 10.1371/journal.pone.0230642)
- 3 × CC BY (PMC Open Access dataset, PMC7280310.1; Sci Rep. 2020 Jun 8;10:9225. doi: 10.1038/s41598-020-65903-3)
- 3 × CC BY (PMC Open Access dataset, PMC7507649.1; BMC Genet. 2020 Sep 21;21:111. doi: 10.1186/s12863-020-00917-4)
- 3 × CC BY (PMC Open Access dataset, PMC8319413.1; Sci Rep. 2021 Jul 28;11:15340. doi: 10.1038/s41598-021-94695-3)
- 3 × CC BY (PMC Open Access dataset, PMC8836329.1; PLoS One. 2022 Feb 11;17(2):e0261282. doi: 10.1371/journal.pone.0261282)
- 3 × CC BY (PMC Open Access dataset, PMC9133045.1; Sci Rep. 2022 May 25;12:8841. doi: 10.1038/s41598-022-12607-5)
- 1 × CC BY 4.0 (list of article identifiers compiled for this harvest; facts only)
- `license_class`: cc-by: 61
GROUNDWORK.md states: CC BY.
**6. Shape:**
- Sample record: `articles/pmc/PMC10806055/PMC10806055.1.json`
- Top-level keys (16): `pmcid`, `version`, `pmid`, `doi`, `mid`, `title`, `citation`, `is_pmc_openaccess`, `is_manuscript`, `is_historical_ocr`, `is_retracted`, `license_code`, `pdf_url`, `text_url`, `xml_url`, `media_urls`
  - id: `pmcid` = PMC10806055
  - title: `title` = A Late Pleistocene hominin footprint site on the North African coast of Morocco
  - citation: `citation` = Sci Rep. 2024 Jan 23;14:1962. doi: 10.1038/s41598-024-52344-5
  - DOI: `doi` = 10.1038/s41598-024-52344-5
  - licence: `license_code` = CC BY
  - PDF: `pdf_url` = s3://pmc-oa-opendata/PMC10806055.1/PMC10806055.1.pdf?md5=0db4dae144275fc80ad1f5e
  - XML: `xml_url` = s3://pmc-oa-opendata/PMC10806055.1/PMC10806055.1.xml?md5=d5172d7c27cb6489a7dcc56
  - open access: `is_pmc_openaccess` = true
**7. Pictures:** none as files (figures not saved; summary images 0).
**8. Use (groundwork):** "Recent research to read and cite."
**Numbers that differ / notes:** The one `europepmc.org` manifest line is the `_link_only.json` list (host closed).

## 50. Sefaria: Or HaChaim on Genesis
**1. What:** five open versions (`scripts/sefaria.py`)
**2. Paths and counts:** `texts/sefaria/Or HaChaim on Genesis/`: 5 text files + `_versions.json` (manifest)
**3. Hosts** (manifest lines by host and folder): `storage.googleapis.com` → `texts/sefaria`: 5; `www.sefaria.org` → `texts/sefaria`: 1
**4. Robots state:**
- `storage.googleapis.com`: no robots.txt
- `www.sefaria.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC0 1.0 (Sefaria version licence for 'Sefaria Vocalized Edition', https://www.sefaria.org/Or_HaChaim_on_Genesis?tab=versions; version source https://www.sefaria.org/)
- 1 × CC0 1.0 (Sefaria version licence for 'Sefaria Community Translation', https://www.sefaria.org/Or_HaChaim_on_Genesis?tab=versions; version source https://www.sefaria.org)
- 1 × CC BY (Sefaria version licence for 'Or Hachayim, trans. Eliyahu Munk', https://www.sefaria.org/Or_HaChaim_on_Genesis?tab=versions; version source http://www.urimpublications.com/Merchant2/merchant.mv?Screen=PROD&Store_Code=UP&Prod
- 1 × CC BY (Sefaria version licence for 'Yalkut, Sifsei Chachomim Chumash, Metsudah Publications, 2009', https://www.sefaria.org/Or_HaChaim_on_Genesis?tab=versions; version source https://www.nli.org.il/he/books/NNL_ALEPH002691623)
- 1 × Public Domain (Sefaria version licence for 'On Your Way', https://www.sefaria.org/Or_HaChaim_on_Genesis?tab=versions; version source http://mobile.tora.ws/)
- 1 × CC0 1.0 (bibliographic facts compiled by islam.museum from the Sefaria versions API; no text reproduced)
- `license_class`: cc0: 3; cc-by: 2; pd: 1
GROUNDWORK.md states: CC0, CC BY, PD.
**6. Shape:**
- Sample record: `Or HaChaim on Genesis/Hebrew/Sefaria Vocalized Edition.json`
- Top-level keys (17): `language`, `title`, `versionSource`, `versionTitle`, `actualLanguage`, `languageFamilyName`, `isSource`, `isPrimary`, `direction`, `status`, `priority`, `license`, `versionNotes`, `heTitle`, `categories`, `text`, `schema`
  - title: `title` = Or HaChaim on Genesis
  - title (he): `heTitle` = אור החיים על בראשית
  - version: `versionTitle` = Sefaria Vocalized Edition
  - language: `language` = he
  - licence: `license` = CC0
  - source link: `versionSource` = https://www.sefaria.org/
  - category: `categories.0` = Tanakh
  - text: `text..0.0.0` = בְּעֵזֶר יוֹצֵר אוֹרָה. אֲבָאֵר פֵּירוּשׁ הַתּוֹרָה. לְיַחֵד שְׁמוֹ הַנּוֹרָא. א
**7. Pictures:** none.
**8. Use (groundwork):** "Moroccan Jewish scholarship."

## 51. Constitutions and treaties
**1. What:** Morocco's constitutions 1908–2011, treaties and founding texts (`scripts/files.py morocco-r2`; hosts MJP, Constitute Project, Wikimedia Commons)
**2. Paths and counts:** `modern/law/constitutions/` 9 files, `treaties/` 11 files (ls); 20 manifest lines
**3. Hosts** (manifest lines by host and folder): `mjp.univ-perp.fr` → `modern/law`: 15; `upload.wikimedia.org` → `modern/law`: 3; `www.constituteproject.org` → `modern/law`: 2
**4. Robots state:**
- `mjp.univ-perp.fr`: allowed
- `upload.wikimedia.org`: allowed
- `www.constituteproject.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 6 × Official text, excluded from protection by Moroccan Law 2-00 Art. 8; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself 
- 5 × Pre-1931 treaty, public domain; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself is official
- 2 × Official intergovernmental text; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself is official
- 1 × Official text, excluded from protection by Moroccan Law 2-00 Art. 8; PDF prepared by the Constitute Project (its terms not checked)
- 1 × English translation by the Constitute Project; terms not checked: read and cite only
- 1 × Pre-1931 text, public domain; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself is official
- 1 × Public domain (treaty of 1912; Wikimedia Commons tags PD and PD-1923); scan from the French Foreign Ministry's treaty base, TRA19120019
- 1 × Public domain (convention of 1880; Wikimedia Commons tags PD and PD-1923); scan from the French Foreign Ministry's treaty base, TRA18800012
- 1 × Public domain (US government work): Bevans, Treaties and other international agreements of the United States, vol. 1 (multilateral 1776-1917), with the Madrid convention of 1880 and the Algeciras act of 1906 in English
- 1 × Political document of 1944, signatories' rights not cleared: read and cite only; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the 
- `license_class`: read-only: 17; pd: 2; us-gov: 1
GROUNDWORK.md states: official texts (Law 2-00, article 8) or PD.
**6. Shape:**
- Sample record: no record file; the manifest line is the only record (files are HTML pages and PDFs; no metadata record)
- Top-level keys (10): `source`, `source_id`, `local_path`, `source_url`, `license`, `license_class`, `sha256`, `file_size_bytes`, `timestamp_utc`, `kind`
  - id: `source_id` = ma1908
  - file: `local_path` = modern/law/constitutions/constitution-1908-fr-mjp.htm
  - link: `source_url` = https://mjp.univ-perp.fr/constit/ma1908.htm
  - licence: `license` = Pre-1931 text, public domain; transcription by the Digithèque MJP (Jean-Pierre M
  - size: `file_size_bytes` = 33429
  - checksum: `sha256` = 01cc6b61c516d1b3462e98f945f3004caf72afcbda38a4af8462b02c813a0ec4
  - kind: `kind` = file
  - fetched: `timestamp_utc` = 2026-12-25T21:35:11Z
- `constitution-1908-fr-mjp.htm`: HTML, charset iso-8859-1; `<title>` = Maroc, Constitution de 1908, MJP
**7. Pictures:** 3 PDF scans from `upload.wikimedia.org` (treaty scans and Bevans vol. 1); no image files.
**8. Use (groundwork):** "Modern history, quoted with the source."
**Numbers that differ / notes:** 17 lines are class `read-only`.

## 52. HCP census
**1. What:** Haut-Commissariat au Plan census results (RGPH 2014 and 2024) (`scripts/files.py morocco-r2`)
**2. Paths and counts:** `modern/census/hcp/`: 16 files (manifest, ls)
**3. Hosts** (manifest lines by host and folder): `www.hcp.ma` → `modern/census`: 16
**4. Robots state:**
- `www.hcp.ma`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 16 × Haut-Commissariat au Plan: its Conditions générales d'utilisation allow free download and reuse of the indicators of hcp.ma 'conformément aux dispositions de la licence CC BY 4.0', but forbid other reproduction without prior writt
- `license_class`: cc-by: 16
GROUNDWORK.md states: HCP indicators CC BY 4.0, HCP documents read and cite.
**6. Shape:**
- PDF, XLSX, DOCX files. `rgph-2024-population-legale.xlsx`, sheet `Population_légale`, 2328 rows; header row 6: A=Collectivités territoriales; B=المغاربة; C=الأجانب; D=السكان; E=الأسر; F=الجماعات الترابية; G=الرمز الجغرافي
  - row 8: Collectivités territoriales = Ensemble du territoire national; المغاربة = 36680178; الأجانب = 148152; السكان = 36828330; الأسر = 9275038; الجماعات الترابية = مجموع التراب الوطني
**7. Pictures:** none.
**8. Use (groundwork):** "Figures with their source and year."

## 53. data.gov.ma open data
**1. What:** museums and heritage-site documents (`scripts/files.py morocco-r2`)
**2. Paths and counts:** `modern/data/data-gov-ma/`: 12 files (manifest, ls)
**3. Hosts** (manifest lines by host and folder): `data.gov.ma` → `modern/data`: 12
**4. Robots state:**
- `data.gov.ma`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 10 × data.gov.ma open licence adapted from the ODbL (attribution, share-alike, keep open; https://data.gov.ma/fr/node/14); producer: MJCC
- 2 × data.gov.ma open licence adapted from the ODbL (attribution, share-alike, keep open; https://data.gov.ma/fr/node/14); producer: Fondation Nationale des Musées
- `license_class`: cc-by: 12
GROUNDWORK.md states: ODbL (adapted).
**6. Shape:**
- 12 files: `.doc` (site lists by region), `.docx`, `.xlsx`. `cartographie-des-musees-au-maroc.xlsx`: 24 rows; columns VILLE, NOM DU MUSEE, ADRESSE, CONTACT, HORAIRES, TARIFS D'ENTREE
  - row 2: VILLE = Tanger; NOM DU MUSEE = Musée la Kasbah des cultures méditerranéennes; ADRESSE = Place de la Kasbah, 90030; CONTACT = 05 39 33 44 81 @museelakasbah; HORAIRES = 10h - 18h (Fermé Mar); TARIFS D'ENTREE = Jumelé: 30 DH 12-18 ans: 15 DH &lt;12 ans: 5 DH
**7. Pictures:** none.
**8. Use (groundwork):** "Figures with their source and year."

## 54. FRUS volumes
**1. What:** 23 volumes of Foreign Relations of the United States, TEI (`scripts/files.py`)
**2. Paths and counts:** `modern/frus/`: 23 XML (ls, manifest)
**3. Hosts** (manifest lines by host and folder): `raw.githubusercontent.com` → `modern/frus`: 23
**4. Robots state:**
- `raw.githubusercontent.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 23 × Public domain (US government work, Office of the Historian)
GROUNDWORK.md states: PD (US government).
**6. Shape:**
- TEI XML; a record is `div type="document"`. `frus1904.xml`: 949 documents, 8 mention Morocco (counted).
- attributes: `n`, `type`, `subtype`, `xml:id`, `frus:doc-dateTime-min/max`; children `head`, `opener`, `p`
  - `xml:id` = d318; `doc-dateTime-min` = 1904-05-31T00:00:00-05:00; `head` = Mr. Hay to Mr. Choate.
**7. Pictures:** none.
**8. Use (groundwork):** "Diplomatic history."
**Numbers that differ / notes:** The files are whole volumes, not only the Morocco documents.

## 55. State Department visits and travels
**1. What:** (`scripts/files.py`)
**2. Paths and counts:** `modern/historyatstate/`: 2 archives (manifest)
**3. Hosts** (manifest lines by host and folder): `codeload.github.com` → `modern/historyatstate`: 2
**4. Robots state:**
- `codeload.github.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 2 × CC0 1.0 (Office of the Historian)
GROUNDWORK.md states: PD (US government); manifest says CC0.
**6. Shape:**
- `visits-master.tar.gz`: XML, record `<visit>`; 16 data XML files. Keys: id, start-date, end-date, visitor, from, description, created-by …
- `travels-master.tar.gz`: XML, record `<trip>`; 56 data XML files. Keys: id, role, name, start-date, end-date, country, locale, remarks …
  - example visit: `id` = 2991; `start-date` = 2020-01-07; `visitor` = Prime Minister Kyriakos Mitsotakis; `from` = Greece (not a Morocco row)
**7. Pictures:** none.
**8. Use (groundwork):** "the State Department's visits and travels data."

## 56. USGS earthquakes (Agadir 1960, Al Haouz 2023)
**1. What:** event records and products: ShakeMap, DYFI, PAGER etc. (`scripts/usgs.py`)
**2. Paths and counts:** `modern/usgs/{agadir-1960-02-29,al-haouz-2023-09-08}/`: 285 files (manifest, summary)
**3. Hosts** (manifest lines by host and folder): `earthquake.usgs.gov` → `modern/usgs`: 285
**4. Robots state:**
- `earthquake.usgs.gov`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 285 × Public domain (U.S. Geological Survey: 'USGS-authored or produced data and information are considered to be in the U.S. Public Domain', https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)
- `license_class`: pd: 285
GROUNDWORK.md states: nothing (folder not in GROUNDWORK.md).
**6. Shape:**
- Sample record: `al-haouz-2023-09-08/event.geojson`
- Top-level keys (4): `type`, `properties`, `geometry`, `id`
  - id: `id` = us7000kufc
  - title: `properties.title` = M 6.8 - Al Haouz, Morocco
  - date (epoch ms): `properties.time` = 1694211061405
  - place: `properties.place` = Al Haouz, Morocco
  - coordinates: `geometry.coordinates` = [-8.3847, 31.058, 19]
  - magnitude: `properties.mag` = 6.8
  - link: `properties.url` = https://earthquake.usgs.gov/earthquakes/eventpage/us7000kufc
  - products: `properties.types` = ,dyfi,earthquake-name,finite-fault,general-text,ground-failure,impact-text,inter
**7. Pictures:** yes: 76 map images (png/jpg/tif) among the products, host {'earthquake.usgs.gov': 76}.
**8. Use (groundwork):** none: GROUNDWORK.md has no row for `modern/usgs/`.

## 57. World Bank indicators
**1. What:** all WDI indicators for Morocco (`scripts/files.py`)
**2. Paths and counts:** `modern/world-bank/wdi-morocco-all-indicators.zip`: 1 zip, 3 CSV inside
**3. Hosts** (manifest lines by host and folder): `api.worldbank.org` → `modern/world-bank`: 1
**4. Robots state:**
- `api.worldbank.org`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC BY 4.0 (World Bank)
GROUNDWORK.md states: CC BY 4.0.
**6. Shape:**
- Sample record: the `SP.POP.TOTL` row of `API_MAR_DS2_en_csv_v2_19621.csv` in the zip (1502 lines; header on line 5; columns: 4 + years 1960–2025)
- Top-level keys (71): `Country Name`, `Country Code`, `Indicator Name`, `Indicator Code`, `1960`, `1961`, `1962`, `1963` …
  - country: `Country Name` = Morocco
  - code: `Country Code` = MAR
  - indicator: `Indicator Name` = Population, total
  - indicator id: `Indicator Code` = SP.POP.TOTL
  - value 1960: `1960` = 11624933
  - value 2000: `2000` = 28423435
  - value 2024: `2024` = 38081173
**7. Pictures:** none.
**8. Use (groundwork):** "Today's Morocco."

## 58. openfootball
**1. What:** football results repository (`scripts/files.py`)
**2. Paths and counts:** `modern/sport/openfootball-world-master.tar.gz`: 1 archive, 818 members
**3. Hosts** (manifest lines by host and folder): `codeload.github.com` → `modern/sport`: 1
**4. Robots state:**
- `codeload.github.com`: no robots.txt
**5. Licence** (manifest, distinct values with line counts):
- 1 × CC0 1.0 (openfootball)
GROUNDWORK.md states: CC0.
**6. Shape:**
- Plain-text football files; 28 Morocco `.txt` files under `world-master/africa/morocco/` (tar listing). Header keys: `Date`, `Teams`, `Matches`, `Source`; rows are matches.
  - example: `= Morocco \| Botola Pro 2003/2004`; match `Sporting Club Chabab Mohammedia v Olympique Club de Khouribga 0-1`
**7. Pictures:** none.
**8. Use (groundwork):** "Today's Morocco."

## 59. Unicode Tifinagh and Arabic charts
**1. What:** (`scripts/files.py`)
**2. Paths and counts:** `scripts-and-languages/unicode/`: `UnicodeData.txt`, `ScriptExtensions.txt`, `U2D30-tifinagh.pdf`
**3. Hosts** (manifest lines by host and folder): `www.unicode.org` → `scripts-and-languages/unicode`: 3
**4. Robots state:**
- `www.unicode.org`: allowed
**5. Licence** (manifest, distinct values with line counts):
- 3 × Unicode Terms of Use
GROUNDWORK.md states: Unicode licence.
**6. Shape:**
- `UnicodeData.txt`: semicolon-separated, no header; line 1 = `0000;<control>;Cc;0;BN;;;;;N;NULL;;;;`
**7. Pictures:** none.
**8. Use (groundwork):** "Type and script support."
**Numbers that differ / notes:** GROUNDWORK says "Tifinagh and Arabic charts"; the folder listing shows a Tifinagh chart PDF only.

## 60. Noto fonts
**1. What:** Noto Sans Tifinagh (`scripts/files.py`)
**2. Paths and counts:** `scripts-and-languages/fonts/`: `NotoSansTifinagh-Regular.ttf`, `OFL-NotoSansTifinagh.txt`
**3. Hosts** (manifest lines by host and folder): `github.com` → `scripts-and-languages/fonts`: 2
**4. Robots state:**
- `github.com`: refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai)
**5. Licence** (manifest, distinct values with line counts):
- 2 × SIL Open Font License 1.1
GROUNDWORK.md states: OFL.
**6. Shape:**
- Binary font and licence text; no record.
**7. Pictures:** none.
**8. Use (groundwork):** "Type and script support."
**Numbers that differ / notes:** GROUNDWORK also names Noto Naskh Arabic; the folder holds only the Tifinagh font and its licence.

## 61. Catalogue of web sources
**1. What:** sources found by ChatGPT and Gemini (`scripts/catalogue_build.py`)
**2. Paths and counts:** `catalogue/web-sources.jsonl`: 289 lines (wc): use harvest 234, read-and-cite 55; origin chatgpt-1 155, gemini-3 54, gemini-2 48, gemini-1 32; `license` null 134, PD 50, CC-BY 36, CC-BY-SA 24, official 18, mixed-per-item 16, CC0 6, NC-or-ND 5
**3. Hosts:** none downloaded (a list of links)
**4. Robots state:** not assessed: the catalogue links are not harvest hosts
**5. Licence** (no manifest lines): per entry (counts above)
GROUNDWORK.md states: facts about sources.
**6. Shape:**
- Sample record: line 1
- Top-level keys (14): `id`, `name`, `institution`, `url`, `endpoint`, `category`, `use`, `license`, `terms_url`, `terms_quote`, `morocco_filter`, `verified_by_chatbot`, `origin`, `notes`
  - id: `id` = morocco-bulletin-officiel
  - title: `name` = Bulletin officiel du Royaume du Maroc
  - institution: `institution` = Secrétariat général du gouvernement
  - link: `url` = https://www.sgg.gov.ma/Bulletinofficiel.aspx
  - use: `use` = harvest
  - licence: `license` = official
  - terms: `terms_url` = https://adala.justice.gov.ma/api/uploads/2024/12/13/Droits%20d%27auteur%20et%20d
  - Morocco filter: `morocco_filter` = Select edition, year, date and issue number. Search dahir, patrimoine, habous, a
**7. Pictures:** none.
**8. Use (groundwork):** "What exists and what you may take. Gemini's rows came from memory and are unverified."

## 62. Raw research answers and reports
**1. What:** chatbot answers, Gemini resolution, HathiTrust candidates, reports, decisions
**2. Paths and counts:** `sources-raw/` 13 files (summary; line counts): hathitrust-candidates.jsonl 831, chatgpt-1-morocco.jsonl 155, gemini-1 32, gemini-2 48, gemini-3 54, decisions.md 72, plus reports
**3. Hosts:** no downloaded source files; HathiTrust is a link list only
**4. Robots state:** HathiTrust: "behind a bot challenge; not bypassed" (GROUNDWORK); `babel.hathitrust.org`: not known (host not in audit.json)
**5. Licence** (no manifest lines): per candidate `rights` / `museum_status`
GROUNDWORK.md states: — (none stated).
**6. Shape:**
- Sample record: line 1 of `hathitrust-candidates.jsonl`
- Top-level keys (13): `htid`, `title`, `enumcron`, `date`, `date_from`, `rights`, `museum_status`, `note`, `record`, `series`, `fills_gap`, `holder`, `url`
  - id: `htid` = mdp.39015039799625
  - title: `title` = Archives marocaines
  - date: `date` = 1905
  - holder: `holder` = University of Michigan
  - rights: `rights` = pdus
  - museum status: `museum_status` = pd
  - series: `series` = archives-marocaines
  - link: `url` = https://babel.hathitrust.org/cgi/pt?id=mdp.39015039799625
**7. Pictures:** none.
**8. Use (groundwork):** "Background. Read `decisions.md`."

# Table A. Sources by robots state

A source with several hosts appears in every row that one of its hosts falls in. State is as of `closed-sites.json` and `audit.json` (the audit tested one sample URL per host; for `images.nasa.gov` the answer to the robots.txt request was an HTML page, `html: true`). "Derived / upstream" = no manifest lines of its own.

## closed
Downloaded sources (manifest lines):
- GeoNames dumps MA, EH, alternate names (11): download.geonames.org
- Rijksmuseum (23): iiif.micr.io
- American Numismatic Society (24): images.numismatics.org, numismatics.org
- Penn Museum (28): collections.penn.museum
- Smithsonian Open Access (29): ids.si.edu
- Wellcome Collection (31): api.wellcomecollection.org, iiif.wellcomecollection.org
- PMC open-access articles (49): europepmc.org
Derived / upstream (no manifest lines of their own):
- Gazetteer (6): download.geonames.org

## refused by robots.txt
Downloaded sources (manifest lines):
- Wikidata entities, first pass (2): www.wikidata.org
- Wikidata entities, second pass (3): www.wikidata.org
- OpenStreetMap Morocco extract (12): download.geofabrik.de
- geoBoundaries admin boundaries (13): github.com
- NYU Arabic Collections Online volumes (16): github.com
- Wikimedia Commons sets (20): thumb.wikimedia.org
- NASA Image Library and Earth Observatory captions (36): images.nasa.gov
- CLDF language datasets (WALS, Grambank, PHOIBLE, Glottolog, ASJP) (41): github.com
- Open Admin Data: Morocco administrative divisions (45): github.com
- Noto fonts (60): github.com
Derived / upstream (no manifest lines of their own):
- Wikidata compact index (4): www.wikidata.org
- Must-not-miss lists (5): www.wikidata.org
- Gazetteer (6): download.geofabrik.de

## not known
Downloaded sources (manifest lines):
- Natural Earth (10): naciscdn.org
- Rijksmuseum (23): id.rijksmuseum.nl
- Princeton University Art Museum (26): media.artmuseum.princeton.edu
- NASA Image Library and Earth Observatory captions (36): images-assets.nasa.gov
Derived / upstream (no manifest lines of their own):
- Must-not-miss lists (5): ar.wikipedia.org, en.wikipedia.org, fr.wikipedia.org, query.wikidata.org
- Gazetteer (6): query.wikidata.org
- Raw research answers and reports (62): babel.hathitrust.org

## allowed or no robots.txt (all hosts)
Downloaded sources (manifest lines):
- Pleiades (7)
- Ancient World Mapping Center layers (8)
- al-Thurayya (9)
- PeriodO (14)
- Internet Archive books (15)
- The Met Open Access (21)
- Cleveland Museum of Art Open Access (22)
- Minneapolis Institute of Art (Mia) (25)
- Art Institute of Chicago (27)
- Walters Art Museum (30)
- Perry-Castañeda Library maps (32)
- ICGC old maps (33)
- DVIDS photographs (34)
- ESA satellite images (35)
- US National Gallery of Art (37)
- Berlin Münzkabinett (38)
- Epigraphic Database Heidelberg (39)
- Itiner-e Roman roads (40)
- Zenodo records (42)
- Mendeley Data (43)
- Hugging Face datasets (44)
- Copernicus DEM GLO-30 (46)
- ESA WorldCover 2021 (47)
- NOAA GHCN daily (48)
- Sefaria: Or HaChaim on Genesis (50)
- Constitutions and treaties (51)
- HCP census (52)
- data.gov.ma open data (53)
- FRUS volumes (54)
- State Department visits and travels (55)
- USGS earthquakes (Agadir 1960, Al Haouz 2023) (56)
- World Bank indicators (57)
- openfootball (58)
- Unicode Tifinagh and Arabic charts (59)
Derived / upstream (no manifest lines of their own):
- Full-text book index (17)
- Apple Vision OCR (19)

## no download host to assess
- existing-museum records (1)
- Egypt-index books relevant to Morocco (18)
- Catalogue of web sources (61)

Hosts that are not allowed / no robots.txt, with manifest line counts (from my copy of the manifest):

| host | lines | state |
|---|---|---|
| numismatics.org | 2046 | CLOSED (row numismatics.org: "Names ClaudeBot for the whole site. The host of the American Numismatic Society: its catalogue, its data and its photographs", 2026-12-26) |
| thumb.wikimedia.org | 1080 | refused by robots.txt (false: ua_sample, star_sample) |
| id.rijksmuseum.nl | 989 | not known (status 400) |
| iiif.micr.io | 668 | CLOSED (row iiif.micr.io: "Names ClaudeBot, Claude-Web and anthropic-ai. The host of the pictures of the Rijksmuseum", 2026-12-26) |
| github.com | 573 | refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai) |
| www.wikidata.org | 354 | refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai) |
| api.wellcomecollection.org | 283 | CLOSED (row wellcomecollection.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24) |
| iiif.wellcomecollection.org | 283 | CLOSED (row wellcomecollection.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24) |
| images-assets.nasa.gov | 176 | not known (status 403) |
| images.nasa.gov | 88 | refused by robots.txt (false: ua_sample, star_sample) |
| ids.si.edu | 41 | CLOSED (row ids.si.edu: "Allows only the search engines that it names; closed to all other robots. The host of the pictures of the Smithsonian", 2026-12-26) |
| media.artmuseum.princeton.edu | 8 | not known (status 500) |
| naciscdn.org | 6 | not known (status 403) |
| images.numismatics.org | 4 | CLOSED (row numismatics.org: "Names ClaudeBot for the whole site. The host of the American Numismatic Society: its catalogue, its data and its photographs", 2026-12-26) |
| download.geonames.org | 3 | CLOSED (row download.geonames.org: "Closed to all robots. The host of the data files of GeoNames", 2026-12-26) |
| download.geofabrik.de | 1 | refused by robots.txt (false: ua_sample, star_sample, claude.ClaudeBot, claude.Claude-Web, claude.Claude-User, claude.Claude-SearchBot, claude.anthropic-ai) |
| collections.penn.museum | 1 | CLOSED (row penn.museum: "Names ClaudeBot, Claude-Web and anthropic-ai", 2026-12-24) |
| europepmc.org | 1 | CLOSED (row europepmc.org: "Names anthropic-ai, ClaudeBot and Claude-Web", 2026-12-24) |

All manifest lines: 37358; with an empty `source_url` (withdrawals): 701.

# Table B. The folder `index/`

Sizes from `ls -l`; counts from reading the file (JSON length, line count, SQL count). `groundwork-summary.json` counts 24 files in `index/`.

| file (under `index/`) | bytes | records | top-level keys | one example |
|---|---|---|---|---|
| `books.sqlite` | 827392000 | books 444; volumes 478; pages 190,834 | tables books, volumes, pages, pages_fts | books row: kitabelistiqali01salgoog · al-Nasiri, Kitab el-Istiqca, tr. E. Fumey · fr · pd |
| `egypt-books-morocco-relevant.json` | 29656 | 154 | book_id, category, title, author, pages_hit | {"book_id": "tarikh-ibn-khaldun", "category": "tareekh", "title": "كتاب العبر وديوان المبتدأ والخبر", "author": "Abd al-Rahman Ibn Khaldun", "pages_hit": 1567} |
| `gazetteer/morocco-places.jsonl` | 26765751 | 118916 | id, en, ar, coord, population, sources, wikidata_types, wikidata_parents, lat, lon | {"id": "wd:Q42915930", "en": "Bousbir", "ar": "بوسبير", "coord": [33.57504, -7.6027507], "population": null, "sources": {"wikidata": "Q42915930"}, "wikidata_types": ["Q272888"], "wikidata_parents": [" |
| `gazetteer/morocco-summary.json` | 644 | 1 object | places, divisions, with_wikidata, with_geonames, with_osm, with_arabic_name, with_coordinates, coord_order, osm_place_kinds, built, licences | {"places": 118916, "divisions": {}, "with_wikidata": 59181, "with_geonames": 48712, "with_osm": 19442, "with_arabic_name": 62527, "with_coordinates": 65016, "coord_order": "lat, lon", "osm_place_kinds |
| `gazetteer/morocco-divisions.json` | 2 | 0 (empty `{}`) | — | {} |
| `must-not-miss/buildings-and-sites-top-800.json` | 179765 | 800 | id, en, ar, fr, desc, sitelinks, wiki_en, kind, coord | {"id": "Q189022", "en": "Imperial College London", "ar": "كلية لندن الإمبراطورية", "fr": "Imperial College London", "desc": "public research university located in London, United Kingdom", "sitelinks": |
| `must-not-miss/events-top-800.json` | 128991 | 523 | id, en, ar, fr, desc, sitelinks, wiki_en, kind, coord | {"id": "Q1747689", "en": "Ancient Rome", "ar": "روما القديمة", "fr": "Rome antique", "desc": "country that began growing on the Italian Peninsula from the 8th century BC", "sitelinks": 166, "wiki_en": |
| `must-not-miss/gemini-coverage-checklist-matched.json` | 127854 | 335 | period, kind, name_en, name_ar, name_fr, name_zgh, date, why, wikidata, matched_qid | {"period": "prehistory", "kind": "site", "name_en": "Jebel Irhoud", "name_ar": "جبل إيغود", "name_fr": "Djebel Irhoud", "name_zgh": "ⴰⴷⵔⴰⵔ ⵏ ⵉⵖⵓⴷ", "date": "~315,000 BP", "why": "Oldest known Homo sap |
| `must-not-miss/gemini-coverage-checklist-resolved.json` | 158419 | 335 | period, kind, name_en, name_ar, name_fr, name_zgh, date, why, wikidata, qid, how, needs_check, hit_label, hit_description | {"period": "prehistory", "kind": "site", "name_en": "Jebel Irhoud", "name_ar": "جبل إيغود", "name_fr": "Djebel Irhoud", "name_zgh": "ⴰⴷⵔⴰⵔ ⵏ ⵉⵖⵓⴷ", "date": "~315,000 BP", "why": "Oldest known Homo sap |
| `must-not-miss/gemini-coverage-checklist.jsonl` | 105548 | 335 | period, kind, name_en, name_ar, name_fr, name_zgh, date, why, wikidata | {"period":"prehistory","kind":"site","name_en":"Jebel Irhoud","name_ar":"جبل إيغود","name_fr":"Djebel Irhoud","name_zgh":"ⴰⴷⵔⴰⵔ ⵏ ⵉⵖⵓⴷ","date":"~315,000 BP","why":"Oldest known Homo sapiens fossils, r |
| `must-not-miss/people-top-1500.json` | 431752 | 1500 | id, en, ar, fr, zgh, desc, sitelinks, wiki_en, born, died, occupation | {"id": "Q868", "en": "Aristotle", "ar": "أرسطو", "fr": "Aristote", "zgh": "ⴰⵔⵉⵚⵟⵓ", "desc": "Greek philosopher", "sitelinks": 321, "wiki_en": "Aristotle", "born": -384, "died": -322, "occupation": ["Q |
| `must-not-miss/places-top-1000.json` | 240939 | 1000 | id, en, ar, fr, zgh, desc, sitelinks, wiki_en, kind, coord | {"id": "Q90", "en": "Paris", "ar": "باريس", "fr": "Paris", "zgh": "ⴱⴰⵔⵉⵣ", "desc": "capital and most populous city in France", "sitelinks": 367, "wiki_en": "Paris", "kind": ["Q484170", "Q22923920", "Q |
| `must-not-miss/rulers-by-state.json` | 472479 | 48 keys, 1331 ruler rows | state ids → {state, rulers[]}; ruler row: id, en, fr, desc, sitelinks, position, position_id, start, end, born, died | {"Q142": {"state": "France", "rulers[0]": {"id": "Q115913192", "en": "Daniel Saurin", "fr": "Daniel Saurin", "desc": "French lawyer, politician and journalist", "sitelinks": 2, "position": "member of  |
| `must-not-miss/states-and-dynasties.json` | 31228 | 123 | id, en, ar, fr, desc, sitelinks, wiki_en, kind, from, to, capital, rulers_found | {"id": "Q1747689", "en": "Ancient Rome", "ar": "روما القديمة", "fr": "Rome antique", "desc": "country that began growing on the Italian Peninsula from the 8th century BC", "sitelinks": 166, "wiki_en": |
| `must-not-miss/summary.json` | 245 | 1 object | states_and_dynasties, state_keys_with_rulers, ruler_rows, people-top-1500.json, places-top-1000.json, buildings-and-sites-top-800.json, events-top-800.json, works-top-500.json | {"states_and_dynasties": 123, "state_keys_with_rulers": 48, "ruler_rows": 1331, "people-top-1500.json": 1500, "places-top-1000.json": 1000, "buildings-and-sites-top-800.json": 800, "events-top-800.jso |
| `must-not-miss/wikipedia-ruler-lists/ar-قائمة-حكام-المغرب.wikitext` | 21322 | 357 lines | wikitext (no keys) | هذه '''قائمة الحكام في المغرب''' منذ [[فتوحات إسلامية\|الفتح الإسلامي]] حتى الدولة الحديثة. وتفاديا لتكرار نفس الاسم لشخصين مختلفين، اعتمدت الفترة الزمنية للحياة وللحاكم مما يمكن. وكان المغاربة يطلقون |
| `must-not-miss/wikipedia-ruler-lists/ar-قائمة-حكام-المغرب.wikitext.json` | 338 | 1 object | lang, title, revid, url, licence, file | {"lang": "ar", "title": "قائمة حكام المغرب", "revid": 78591442, "url": "https://ar.wikipedia.org/w/index.php?title=قائمة_حكام_المغرب&oldid=78591442", "licence": "CC BY-SA 4.0 text; use only as a fact  |
| `must-not-miss/wikipedia-ruler-lists/en-List-of-rulers-of-Morocco.wikitext` | 55008 | 1450 lines | wikitext (no keys) | {{Short description\|None}} |
| `must-not-miss/wikipedia-ruler-lists/en-List-of-rulers-of-Morocco.wikitext.json` | 321 | 1 object | lang, title, revid, url, licence, file | {"lang": "en", "title": "List of rulers of Morocco", "revid": 1380770037, "url": "https://en.wikipedia.org/w/index.php?title=List_of_rulers_of_Morocco&oldid=1380770037", "licence": "CC BY-SA 4.0 text; |
| `must-not-miss/wikipedia-ruler-lists/fr-Liste-des-dirigeants-ayant-régné-sur-le-Maroc.wikitext` | 24920 | 473 lines | wikitext (no keys) | {{Article général\|roi du Maroc}} |
| `must-not-miss/wikipedia-ruler-lists/fr-Liste-des-dirigeants-ayant-régné-sur-le-Maroc.wikitext.json` | 385 | 1 object | lang, title, revid, url, licence, file | {"lang": "fr", "title": "Liste des dirigeants ayant régné sur le Maroc", "revid": 240156298, "url": "https://fr.wikipedia.org/w/index.php?title=Liste_des_dirigeants_ayant_régné_sur_le_Maroc&oldid=2401 |
| `must-not-miss/works-top-500.json` | 64215 | 361 | id, en, ar, fr, desc, sitelinks, wiki_en, kind | {"id": "Q3296813", "en": "Hayy ibn Yaqdhan", "ar": "حي بن يقظان", "fr": "Hayy ibn Yaqdhan", "desc": "novel by Ibn Tufail", "sitelinks": 23, "wiki_en": "Hayy ibn Yaqdhan", "kind": ["Q7725634"]} |
| `wikidata/compact.jsonl.gz` | 9620290 | 176504 | id, modified, label, description, aliases, instance_of, subclass_of, country, follows, part_of, coord, official_or_native_name, ids, sitelinks, wiki | {"id": "Q150", "modified": "2026-12-20T00:33:59Z", "label": {"en": "French", "ar": "الفرنسية", "fr": "français", "es": "francés", "ary": "لفرانساوية", "zgh": "ⵜⵓⵜⵍⴰⵢⵜ ⵜⴰⴼⵕⴰⵏⵚⵉⵚⵜ", "shi": "Tutlayt Tafr |
| `wikidata/compact-summary.json` | 471 | 1 object (says items 176504) | items, labels_by_language, source, file, dates | {"items": 176504, "labels_by_language": {"ar": 112935, "en": 111757, "fr": 67652, "es": 20532, "de": 14881, "ary": 10300, "id": 6850, "tr": 3598, "he": 3099, "shi": 2893, "zgh": 2836, "ur": 2596, "kab |

# Table C. Jobs still running or queued

From `ps` and the logs at about 08:37 EST (13:37 UTC) on 26 December.

| job (script) | process | still to do | done so far |
|---|---|---|---|
| Commons sets: `scripts/commons.py morocco` (`logs/run-e.sh` → `logs/commons.log`) | PID 1752 (parent 1750), since 25 Dec 13:54 | 45 of 125 sets not yet reported finished: medina-of-rabat, medina-of-sale, medina-of-tangier, medina-of-chefchaouen, taroudant, ait-benhaddou, kasbah-taourirt, kasbah-of-telouet, kasbahs-in-morocco, ksour-in-morocco, mellahs, synagogues-in-morocco, jewish-cemeteries-in-morocco, former-portuguese-possessions-in-morocco, portuguese-forts-in-morocco, mazagan-el-jadida, maghrebi-script-manuscripts, coins-of-morocco, jewellery-of-morocco, pottery-in-morocco, textiles-of-morocco, metalwork-in-morocco, woodworking-in-morocco, leatherwork-in-morocco, stamps-french-post-in-morocco, stamps-of-morocco-1940s, postal-museum-rabat, amazigh-culture-of-morocco, tifinagh, tifinagh-inscriptions, atlas-mountains-in-morocco, high-atlas, middle-atlas, anti-atlas, rif, draa-valley, tafilalt-sijilmasa, oases-of-morocco, erg-chebbi, merzouga-desert, wiki-loves-monuments-morocco, agadir-earthquake-1960, marrakesh-safi-earthquake-2023, morocco-national-football-team, named-files. `named-files` already has 39 manifest lines. | 80 sets reported finished (`commons.log` "N files" lines); 24,992 media files in manifest lines at my copy (about 08:17 EST). The log shows `ERROR … Stale NFS file handle` for `medina-of-marrakech` and `medina-of-meknes`. GROUNDWORK/START-HERE (older) say 35 of 125. |
| Apple Vision OCR, 2 workers: `scripts/ocr_queue2.sh 1` / `2` calling `ocr_book.py` | PIDs 77985, 77986, since 25 Dec 17:52; now on `auc_aco000720` and `auc_aco000870` | `ocr/queue2.tsv`: 274 of 438 `ocr` lines have no `pages.json` (the 2 in progress included). START-HERE (01:30 UTC): "about 18 hours of ACO volumes left". | 164 `ocr` lines have `pages.json`; 11 of 11 `force` lines have `vision.done`; `end` lines in the worker logs: 110 and 101. |
| Load OCR into the index: `scripts/index_ocr.py` | not running | OCR output not yet loaded (175 queue items have finished output; 64 volumes from `ocr/` are in `books.sqlite`; the two counts are not matched item by item) | 64 volumes from `ocr/` folders (SQL) |
| Queued, other country: `turkey-museum-raw/logs/run-ocr-after-morocco.sh` | PID 4231 | starts Turkey's OCR workers once PIDs 77985 and 77986 end | waiting |

Other harvest processes seen in `ps` belong to other countries' folders (Indonesia, Syria, Turkey, Iraq) on the same drive. No other Morocco harvest script was in `ps`.

Last two lines of the newest logs:

| log (`logs/`) | last two lines |
|---|---|
| `ocr-worker-1.log` | 125/322 547s ⏎ 150/322 619s |
| `ocr-worker-2.log` | 100/824 465s ⏎ 125/824 557s |
| `commons.log` | {"set": "medina-of-tetouan", "saved": 566, "kept": 0, "skipped_licence": 0} ⏎ medina-of-essaouira: 854 files in 33 categories |
| `index-books-3.log` | indexed hesperis-tamuda-1959: 301 pages ⏎ {'indexed': 120, 'failed': 20} |
| `books-r2.log` | saved books-public-domain/archive-org/hesperis-tamuda-1959/Hespéris Tamuda 1959.pdf (17,007,932 bytes) ⏎ done |

Named as unfinished in GROUNDWORK.md or the logs but with no running job: Mia, 129 public-domain images not saved; `divisions` not joined into the gazetteer; tafra.ma "retry it"; `albert_kahn.py` stopped on robots.txt (`logs/albert-kahn.log`: RobotsDisallowed, `opendata.hauts-de-seine.fr`), nothing taken.
