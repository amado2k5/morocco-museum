# egypt.islam.museum: audit of the live site

Audited on 25 December 2026, 17:37–18:15 UTC, by a read-only crawl with curl and Python (user agent
`islam.museum research (https://islam.museum)`, at most 2 requests a second, about 2,000 requests in all; no browser).
The site was deployed by run "Deploy production" of 25 December 2026 06:48 UTC (repository `amado2k5/egypt-museum`,
`main` at `a4127757`, PR #42). The aim: learn what the one-prompt build delivered, so that the prompt for
morocco.islam.museum asks for the right things.

**Method.** The 4 sitemaps list 140,967 addresses. From them I took a random sample stratified by section (1,238
pages, seed 20261225), then checked with HEAD 557 internal links found on those pages and 155 images, and probed about
90 fixed addresses (API, data, legal pages, 404). Statistics below are from that sample unless a URL says otherwise.
What needs a browser (the search results, the moving map, the theme switch, Room mode, hieroglyph shaping, contrast,
screen sizes) was **not** tested by eye; for those I report only that the files and code are in place.

---

## Key findings

1. **The site is live, large and technically clean.** 140,967 pages in the sitemap
   (https://egypt.islam.museum/sitemap.xml). Every sampled page returned 200; **0 broken** internal links in 557
   checked and **0 missing** images in 155 checked. Every one of 1,199 sampled HTML pages has `lang="en"`, exactly one
   `<h1>`, a "Skip to content" link, a canonical link and a meta description. Median page: 16 KB of HTML, 4.7 KB on the
   wire, served in 146 ms (90th percentile 240 ms). Strict security headers (section 3c).
2. **The written core is good; the bulk is thin catalogue cards.** 30 chapters (for example
   https://egypt.islam.museum/period/republic-nasser/: about 1,300 words, 59 cited sources), 46 stories of 800–1,850
   words (https://egypt.islam.museum/story/walk-the-river/), and short accounts of 100–200 words with numbered
   citations on events and deities. But in the sample only **1% of object pages and 12% of person pages have an
   account**, **26% of object pages show a picture**, and **88% of person pages have neither an account nor a picture**
   (they are Wikidata stubs, for example https://egypt.islam.museum/person/norhan-amed/, "Egyptian basketball player",
   with no connections). Half of all object pages (41,870 of 84,709) are Penn Museum records, and none of the 92 sampled
   had a picture (https://egypt.islam.museum/object/penn-2003-34-120/, "Bone Fragment").
3. **The weight is on ancient Egypt, against the prompt's "each period given its full weight".** The Time hall
   (https://egypt.islam.museum/time/) counts 14,444 records for the New Kingdom, but 149 for the Arab conquest, 145 for
   the Tulunids, 61 for the French expedition; chapters 13–22 (639–1798) hold about 5,720 records together. The
   museum objects (mostly ancient) drive the counts. The chapters themselves exist with equal space.
4. **Visible data errors.** Theban tombs share one rounded point (25.7333° N, 32.6000° E) and are placed "In Qena
   Governorate", although the museum has a Luxor Governorate page (https://egypt.islam.museum/monument/tt87/,
   /monument/tt137/, /monument/tt250/, /monument/tt325/, /monument/qv75/). As a result the "Nearby" list of TT87 shows
   QV1 to QV16, all "50 m north". 24 addresses repeat a word (https://egypt.islam.museum/monument/champollion-street-street/,
   /monument/luxor-obelisk-obelisk/, /event/battle-of-heliopolis-battle/), 236 addresses carry a Wikidata number
   (/event/siege-of-alexandria-q12208293/), and a state is called "Dynasty 00" (on /time/).
5. **Raw Wikidata descriptions are used as the first line of a page,** unedited: on the home page "Mamluk Sultana
   d.1257" (Shajar al-Durr), "5th Pharaoh of the Eighteenth Dynasty of Egypt (c. 1479 BCE - 1458 BCE)" (Hatshepsut);
   elsewhere "Egyptian Singer", "Lebanese born Egyptian actress". Some people have a weak tie to Egypt:
   https://egypt.islam.museum/person/mahmoud-hassab-alla/ ("Qatari handball player"), Howard Dearstyne, "American
   architect", on https://egypt.islam.museum/day/08-02/.
6. **The graph API works, close to its free limit.** https://egypt.islam.museum/api/graph/health reports 123,270
   nodes (61.6% of the AuraDB Free limit) and 341,516 relationships (**85.4%** of 400,000). A Morocco graph of the same
   shape would not fit beside it on one free instance; plan what to load.
7. **Caching and stale files.** HTML is `no-cache` with no ETag or Last-Modified, so every view downloads the whole
   page again from the Worker and R2. `/assets/site.css`, `site.js` and `theme.js` have fixed names (not fingerprinted)
   and are `no-cache`; PR #42 of the repository was "The deploy went red: old stylesheets and scripts at the edge".
   Fonts and pictures are fingerprinted and `immutable` (right).
8. **A third-party script on every page.** The Cloudflare zone injects `/.webmcp/bridge.js` (41 KB) into every page;
   it points at `/v1/graph/mcp`, which returns 404 on this host. The privacy page says so
   (https://egypt.islam.museum/about/privacy/), and the repository lists it as an open question for the founder
   (`docs/engineering/18-open-points.md` §1.2). For Morocco: decide this before launch.
9. **Against the prompt: mostly delivered.** Every page family, search, timeline, atlas, hieroglyphs as text, two
   themes, Room mode, slide shows, the legal pages, open data, the graph service, the owner-only deploy with smoke
   test and IndexNow, and the link from islam.museum (PR #11990, merged and live: https://islam.museum/en/ links to it
   3 times). Partial: depth of records (2, 3), AI illustrations not used (decision D6), the sign list holds only the
   basic hieroglyph block, the modern scholarship is thin (the Joseph–Moses exhibit says its Egyptological sources
   "wrote between 1878 and 1924"). Section 6 goes through every requirement.

---

## 1. Sections and page types

Counts are addresses in the sitemaps; one example each.

| Section | Pages | What it is | Example |
|---|---:|---|---|
| object | 84,709 | One museum object (Met 20,157; Penn 41,870; Fitzwilliam 12,505; Smithsonian 4,392; others) | https://egypt.islam.museum/object/met-544067/ |
| place | 17,893 | Town, village, district, governorate (17,013 records + sub-pages) | https://egypt.islam.museum/place/absum-al-sharqiya/ |
| person | 14,564 | Person (14,322 records + sub-pages) | https://egypt.islam.museum/person/hatshepsut/ |
| collection | 3,956 | Lists of objects by kind, holder, period; early pictures | https://egypt.islam.museum/collection/all/kind/mummy/ |
| source | 2,791 | One source (book, dataset, web page) | https://egypt.islam.museum/source/met-open-access/ |
| monument | 2,599 | Monument or site (2,358 records + sub-pages) | https://egypt.islam.museum/monument/great-pyramid-of-giza/ |
| work | 2,416 | Book, film, song, newspaper | https://egypt.islam.museum/work/1000-mabrouk/ |
| year / century / day | 1,859 / 530 / 367 | Calendar pages | https://egypt.islam.museum/year/10-bce/, /century/1-bce/objects/, /day/08-02/ |
| sign | 1,134 | Hieroglyphic sign (1,072 signs) | https://egypt.islam.museum/sign/a10/ |
| holder | 1,127 | Museum or library that holds objects (271) | https://egypt.islam.museum/holder/abdeen-palace-museum/ |
| reach / at | 867 / 829 | One of 11 reaches of the Nile; one reach in one chapter | https://egypt.islam.museum/reach/thebes/, /at/abydos-asyut/arab-conquest-rashidun/ |
| group | 846 | Group, institution, cabinet | https://egypt.islam.museum/group/1st-abd-al-khaliq-tharwat-ministry/ |
| period | 792 | The 30 chapters and their lists | https://egypt.islam.museum/period/fatimid/ |
| places / people | 696 / 640 | A–Z lists, Arabic-name lists, atlas | https://egypt.islam.museum/places/atlas/ |
| topic | 683 | Subject, office, term (466) | https://egypt.islam.museum/topic/nilometer/ |
| event | 626 | Event (614) | https://egypt.islam.museum/event/1919-egyptian-revolution/ |
| state | 420 | State or dynasty (121) | https://egypt.islam.museum/state/abbasid-caliphate/ |
| writing | 169 | Library, works, signs, royal names | https://egypt.islam.museum/writing/royal-names/ |
| deity | 169 | Deity (166) | https://egypt.islam.museum/deity/geb/ |
| time | 96 | Rulers, states, events, centuries, today | https://egypt.islam.museum/time/rulers/ |
| story | 92 | 46 stories (exhibits, tours, walks) and their slide shows | https://egypt.islam.museum/story/a-cup-of-coffee/show/ |
| life | 78 | Subjects and deities by kind | https://egypt.islam.museum/life/subjects/kind/music/ |
| about | 13 | Legal and method pages | https://egypt.islam.museum/about/method/ |
| other | 6 | Home, search (2), stories, connections, surprise | https://egypt.islam.museum/connections/ |

The top menu has seven halls: Time, Places, Collection, People, Writing, Life, Stories, plus Search, a theme switch
and Room mode. Every page also shows the "Ribbon" (30 chapters) and the "River" (11 reaches).

## 2. Features: what works, what is missing

| Feature | State | Evidence |
|---|---|---|
| Search | Works without a server: the page loads small JSON index files (`/search/index.json`, `/search/guides.json`, `/search/text/index.json`, all 200) and searches in the browser; without a script it shows A–Z lists of every class. Results **not tested in a browser**. | https://egypt.islam.museum/search/, https://egypt.islam.museum/search/subjects/ (112 subjects) |
| Timeline | 30 chapter pages, rulers in order with gaps, 1,859 year pages, centuries, 366 day pages, Today, Surprise me | https://egypt.islam.museum/time/, /time/rulers/, /day/08-02/ |
| Maps | A static SVG locator map on each record (no script needed) and a moving atlas (Leaflet with the museum's own PMTiles basemaps, 30 MB dark and 55 MB light, range requests work, immutable cache). Atlas rendering **not tested in a browser**. | https://egypt.islam.museum/places/atlas/, `/tiles/black-land.pmtiles`, `/atlas/index.json` (18,320 points) |
| Hieroglyphs | Unicode text with per-sign font files, Manuel de Codage codes, transliteration and English readings; 1,072 sign pages (basic block U+13000 only; Extended-A signs appear in names but have no list) | https://egypt.islam.museum/person/hatshepsut/ ("Names in hieroglyphs"), https://egypt.islam.museum/sign/ |
| Objects and images | 84,709 object pages; pictures AVIF in 400/960/1920 widths, fingerprinted, with credit, licence and links to the holder and the file on every captioned picture. Only 26% of sampled object pages have a picture. 42 objects have 3D models (Petrie scans). | https://egypt.islam.museum/object/met-544067/ |
| Human remains | Blurred preview inside `<details>` with a notice; opens by choice | https://egypt.islam.museum/object/met-590748/ |
| People | 14,322; 12% of sampled pages have an account | https://egypt.islam.museum/person/hatshepsut/ |
| Places | 17,013 places in 27 governorates; Ramzi's village history on 17% and census figures on 15% of sampled place pages | https://egypt.islam.museum/place/absum-al-sharqiya/ |
| Periods | 30 chapters with long cited texts | https://egypt.islam.museum/period/republic-nasser/ |
| Sources and citations | Numbered citations in text and in "At a glance"; a Sources list on 92–100% of record pages; scan links to page level on archive.org; "How to cite this page" on every record | https://egypt.islam.museum/object/met-544067/ |
| Records from islam.museum | Marked "Kept by islam.museum", with a link back | https://egypt.islam.museum/event/al-sakhawi-hajj-892/ |
| Connections explorer | Needs a script and the graph API; without a script it says so and lists starting records | https://egypt.islam.museum/connections/?id=person/hatshepsut |
| Graph API | Works: `health`, `search`, `neighbours`, `lineage`, `provenance`, `path` (needs `from`/`to`); clear JSON errors (400, 404); answers in 0.7–0.9 s uncached | https://egypt.islam.museum/api/graph/, /api/graph/search?q=hatshepsut |
| Open data | 17 gzip JSON Lines files with licence terms per file | https://egypt.islam.museum/about/data/, /data/index.json |
| Light and dark | Two full themes by CSS `light-dark()` tokens (dark: gold `#d4af37` headings on `#0c0a07`), following the device, with a switch | `/assets/site.css`, `/assets/theme.js` |
| Room mode (TV, projector) | Switch in the header on every page, `?room=1`, arrow keys; 14 sampled pages offer "Show it on a big screen" slide shows | https://egypt.islam.museum/story/walk-the-river/show/ |
| Mobile meta tags | `viewport`, `color-scheme`, apple-touch-icon, Open Graph and Twitter card with a 1200×630 share image. No `theme-color`, no web manifest (`/manifest.webmanifest` 404) | home page `<head>` |
| 404 page | Real 404 status, a page in the museum's design with links to search and the A–Z lists | https://egypt.islam.museum/this-page-does-not-exist-xyz/ |
| Crawlers | `robots.txt` allows all, sitemap index, `llms.txt`, `X-Robots-Tag: all`, no `noindex` in any sampled page | https://egypt.islam.museum/robots.txt, /llms.txt |
| UAT copy | https://uat-egypt.islam.museum/ returns 404 | — |
| Not present (and not asked for) | RSS feed, `security.txt`, `/api/v1/` | 404 |

## 3. Quality

### 3a. Links and images
- 557 internal links (random from 26,481 found on the sample) by HEAD: all 200.
- 155 images by HEAD: all 200, median 10 KB at 400 px; the largest 404 KB.
- `http://` redirects to `https://` (301); an address without the closing slash redirects to the one with it (301).
- Most-linked outside sites: archive.org (1,398 links in the sample), Wikidata, islam.museum, GitHub, Creative
  Commons, OpenStreetMap, Wikipedia, Commons, the Met, GeoNames.

### 3b. Page weight
| Page | HTML | On the wire |
|---|---:|---:|
| Typical record (median of the sample) | 16 KB | 4.7 KB |
| Home https://egypt.islam.museum/ | 37 KB | — |
| Person with account https://egypt.islam.museum/person/hatshepsut/ | 40 KB | — |
| Largest: https://egypt.islam.museum/surprise/ | 171 KB (416 thumbnails listed) | 35 KB |
| https://egypt.islam.museum/sign/ | 152 KB | — |
| https://egypt.islam.museum/story/walk-the-river/ | 113 KB | — |

Shared files: `site.css` 59 KB (12 KB gzipped), `hiero.css` 7 KB, two preloaded text fonts 25 KB and 28 KB, small
scripts (theme 0.7 KB, site 1.5 KB, search 3.8 KB), the injected `bridge.js` 41 KB. A lead picture at 960 px is about
150 KB (Hatshepsut). A typical record page is therefore about 100–300 KB in all, mostly fonts and the picture.

### 3c. HTTP headers
- HTML: `cache-control: no-cache`, **no ETag, no Last-Modified** (1,758 of 1,758 HTML answers).
- CSS, JS, icons, JSON: `no-cache` with ETag; names not fingerprinted.
- Pictures, fonts, tiles: `public, max-age=31536000, immutable`, fingerprinted names.
- Security: `content-security-policy: default-src 'none'; script-src 'self'; style-src 'self'; … frame-ancestors
  'none'`, `strict-transport-security: max-age=2592000` (30 days, no `includeSubDomains`), `x-content-type-options:
  nosniff`, `referrer-policy: strict-origin-when-cross-origin`, a full `permissions-policy` that turns everything off,
  `x-robots-tag: all`. The Worker sends no logs (stated in `workers/site/wrangler.production.toml`).

### 3d. Accessibility signs
- `lang="en"` on every page; Arabic names carry `lang="ar"` (861 of 1,199 pages) and `dir="rtl"`.
- One `<h1>` on every sampled page; "Skip to content" is the first link.
- Every `<img>` has an `alt` attribute. Card thumbnails beside a text link have `alt=""` (decorative, correct); lead
  pictures have descriptive alt text, often the holder's catalogue text.
- CSS has `prefers-reduced-motion`, `forced-colors` and print rules, and breakpoints from phone to 120em, with
  height queries for landscape phones.
- The accessibility statement is specific and honest about limits
  (https://egypt.islam.museum/about/accessibility/).
- Small fault: the "Show the picture" link of the human-remains notice carries an `alt` attribute, which is not valid
  on `<a>` (https://egypt.islam.museum/object/met-590748/).

## 4. Content depth

From the sample ("account" = a written, cited text under "The account"; "picture" = a captioned picture with a licence).

| Class | Sampled | With account | With picture | With neither | Median distinct sources |
|---|---:|---:|---:|---:|---:|
| object | 200 | 1% | 26% | 26% (rest have only a locator map) | 1 |
| person | 150 | 12% | 4% | 88% | 1 |
| place | 150 | 4% | 2% | (all have a locator map) | 2 |
| monument | 80 | 8% | 13% | 18% | 1 |
| event | 40 | 67% | 30% | 22% | 4 |
| deity | 20 | 65% | 55% | 30% | 5 |
| topic | 40 | 32% | 22% | 67% | 1 |
| state | 20 | 25% | 15% | 75% | 0 |
| work / source / group / holder | 60 / 60 / 25 / 25 | 0–4% | 0–1% | 80–100% | 0–1 |
| story | 25 | (all are long texts) | 100% | 0% | 30 |

- Objects by source in the sample: Met 48 of 50 with a picture; Penn 0 of 92; Fitzwilliam 0 of 29; Smithsonian 0 of
  16. So pictures exist almost only for the Met, Cleveland and Wellcome.
- Accounts are 100–200 words with 2–8 sources and a line naming the model and day
  ("written by an AI model (Claude Opus 5.6) on 24 December 2026"). The method page states that agents built
  everything and that no human historian reviewed the texts (https://egypt.islam.museum/about/method/).
- Sources are cited everywhere: 92–100% of record pages have a Sources list; stub pages cite their one dataset
  (Wikidata, Penn, the Met).
- Licence and credit lines: every captioned picture in the sample names the photographer or holder, the licence with
  a link, the page at the holder and the file at the source. The licences page lists every collection with its
  licence and record count (https://egypt.islam.museum/about/licences/).
- The museum counts itself three ways: 158,963 records on https://egypt.islam.museum/about/data/ (31,832 of them are
  picture records), 123,268 records in the graph (/api/graph/health), about 127,000 record pages in the sitemap. Each
  is explainable, but the difference is not explained on the site.

## 5. What looks wrong or embarrassing

1. Theban tombs at one point and in the wrong governorate (Key finding 4). Fix in Morocco: never place a record by a
   rounded coordinate shared by many records; prefer the administrative unit the source states; flag clusters of
   identical points in a check.
2. Repeated words and Wikidata numbers in addresses: 24 and 236 addresses (Key finding 4). Addresses are permanent,
   so this cannot be cleaned later without redirects.
3. Unedited Wikidata descriptions as page ledes, with Wikidata's casing and abbreviations (Key finding 5).
4. Person records with no visible tie to Egypt and no connections (https://egypt.islam.museum/person/norhan-amed/,
   https://egypt.islam.museum/person/mahmoud-hassab-alla/). The day pages pull such people in
   (https://egypt.islam.museum/day/08-02/: Howard Dearstyne, "American architect").
5. Pages that are only a catalogue line: half the object pages are Penn records with no picture and no text ("Bone
   Fragment", https://egypt.islam.museum/object/penn-2003-34-120/), and banknotes of the Museum of American History
   (https://egypt.islam.museum/object/si-nmah-986590/, ID "NU.79.112 [dup10386]", with the source's internal
   "[dup…]" note shown).
6. "Dynasty 00" as a state name (https://egypt.islam.museum/time/).
7. The injected WebMCP script calls an address that answers 404 (Key finding 8).
8. Egyptological scholarship is old: the Joseph–Moses exhibit says its scholars "wrote between 1878 and 1924"
   (https://egypt.islam.museum/story/joseph-moses-and-pharaoh/); the repository's open points list many modern texts
   resting on Wikidata or one web page (`docs/engineering/18-open-points.md` §2).

No placeholder text (TODO, lorem, "coming soon", `undefined`, `NaN`) was found in any of the 1,199 sampled pages.
No `noindex` was found. No error page other than the intended 404s.

## 6. The prompt's requirements against the live site

Prompt: `docs/kickoff/fable-kickoff-draft.md` (draft 3) in `amado2k5/egypt-museum`. D = delivered, P = partial,
M = missing.

| § | Requirement | State | Evidence |
|---|---|---|---|
| 1 | New, magnificent design, not islam.museum's | D (by HTML; not seen by eye) | River/Ribbon navigation on every page, 7 halls, gold-on-black theme: https://egypt.islam.museum/ |
| 2 | Every place, 27 governorates, every village with Arabic name and history | P | 27 governorate pages, 17,013 places (gazetteer had 18,849); Ramzi history on 17% of sampled places: https://egypt.islam.museum/place/absum-al-sharqiya/ |
| 2 | Every period with full weight, past Cleopatra | P | 30 equal chapters with long texts, but record counts 14,444 (New Kingdom) vs 61–495 for most Islamic and early-modern chapters: https://egypt.islam.museum/time/ |
| 2 | Every subject (daily life, science, law, music, cinema, food…) | D | 46 stories on these themes: https://egypt.islam.museum/stories/; subjects by kind: /life/subjects/ |
| 2 | English only; Arabic inside English where it belongs | D | `lang="en"` everywhere; Arabic names tagged `lang="ar"` |
| 3 | Use the harvested material and the books with page citations | D | Scan links to page level on archive.org on records and chapters |
| 3e | Facebook photo line used as leads only, photos never published | Not checkable from the site | — |
| 4 | Every fact cites a source; provenance on model text | D | Numbered citations and the "written by an AI model…" line: https://egypt.islam.museum/person/hatshepsut/ |
| 4 | Licences: only reusable material, credit kept | D | Captions with licence and source on every picture; https://egypt.islam.museum/about/licences/ |
| 4 | Qur'an only from a frozen source; no typed honorifics | D (as far as seen) | Joseph–Moses exhibit gives summaries with sura and verse and links to islam.museum |
| 4 | No depictions of prophets | D (as far as seen) | Joseph and Moses exhibit has no figurative picture of a prophet |
| 4 | AI illustrations allowed, labelled | Not used | Decision D6 in `docs/engineering/decisions.md`; policy stated on https://egypt.islam.museum/about/sources/ |
| 4 | Human remains behind notice and blurred preview | D | https://egypt.islam.museum/object/met-590748/ |
| 4 | Perspectives where the Qur'an and Egyptology meet, no verdict | D | https://egypt.islam.museum/story/joseph-moses-and-pharaoh/ ("the museum gives no verdict") |
| 4 | Hard block on terrorist organisations | D (by the repository's check `safety`; not crawled exhaustively) | Open points §1.6–1.7 raise two questions for the founder |
| 4 | WCAG 2.2 AA; readable without JS; alt text | D (signs; not audited by eye) | Section 3d; https://egypt.islam.museum/about/accessibility/ |
| 4 | No AI at runtime | D | Static pages; the graph Worker runs fixed queries |
| 4 | Truth in public claims; method page says AI built it | D | https://egypt.islam.museum/about/method/ |
| 5 | Complete museum, every page type, nothing a placeholder | P | All page types exist and none shows placeholder text, but most records are stubs (section 4) |
| 5 | Design and architecture written first | D | PR #7 "Set 1: design and architecture, written before the build"; 19 engineering docs |
| 5 | Ship in sets: commit, PR, CI, merge | D | 42 merged PRs, 41 sets; Validate ran 100 times (83 success, 2 failure, 13 cancelled) |
| 5 | Own checks (links, accessibility, contrast, weight, licences, sources, hieroglyphs, screen sizes) | D | 25 checks in `tools/check/` (contrast, hiero-render, cites, media, browser at 13 sizes…) |
| 5 | Fresh-subagent reviews | D (by PR titles) | PR #26 "the reviewers' points closed", PR #29 "the museum read against itself" |
| 5a | Pitfalls of islam.museum written down | D | `docs/engineering/01-lessons-from-islam-museum.md` |
| 5b | Every screen, phone to projector; TV/kiosk mode | D (code; not seen) | Room mode on every page; slide shows: https://egypt.islam.museum/story/walk-the-river/show/ |
| 5c | Hieroglyphs as Unicode text, MdC and reading; image fallback | P | Text, codes and readings present; sign list only the basic block; fallback images not seen |
| 5c | Dark and light themes, both complete, AA contrast | D (tokens; not seen) | `light-dark()` tokens in `/assets/site.css`; check `contrast.ts` |
| 5d | Engineering folder, decisions, lessons folder | D | `docs/engineering/decisions.md` (84 headed entries), `docs/engineering/lessons/` (71 files) |
| 5e | Footer legal family, true for this museum | D | 13 about pages (privacy, disclaimer, licences, cite, method, sources, accessibility, changelog, report/takedown, press, help, data) |
| 6 | Subdomain via its own Worker; R2 folder `egypt/` in the shared bucket | D | Worker `egypt-museum-site`, custom domain, bucket folder `egypt/` (`workers/site/wrangler.production.toml`) |
| 6 | Graph service: AuraDB Free behind read-only Worker | D | https://egypt.islam.museum/api/graph/health (85.4% of the relationship limit) |
| 6 | Validate workflow on every PR | D | `.github/workflows/validate.yml` |
| 6 | Owner-only production deploy, changed files only, smoke test, deploy record, IndexNow | D | `.github/workflows/deploy.yml` steps; 7 successful and 4 failed production runs on 24–25 December |
| 6 | UAT deploy (optional) | P | Workflow exists (6 successes); https://uat-egypt.islam.museum/ answers 404 |
| 6 | Neo4j sync by hand and at least weekly | D | `neo4j-sync.yml` cron `17 5 * * 1`; daily heartbeat cron in the graph Worker |
| 6 | Crawlers: allow all, sitemaps, llms.txt, X-Robots-Tag, no bot challenge | D | https://egypt.islam.museum/robots.txt, /llms.txt, headers |
| 6 | Upload only what changed (R2 Class A costs) | D (by design; not measured) | "Publish the changed files to R2" step in `deploy.yml` |
| 7 | Live board, build journal, progress updates | D (journal) | `docs/making-of/build-journal.md` (912 lines); board not checkable from the site |
| 10 | Link from islam.museum: banner, nav, footer, 7 languages | D | PR #11990 merged 25 Dec 2026 with label `rewrites-all-pages`; https://islam.museum/en/ links to egypt.islam.museum 3 times |
| 12 | Final report to the founder | Not checkable from the site | — |

## 7. Lessons for the Morocco prompt

1. **Ask for depth, not only breadth.** Set a floor for every record page that is published: a picture or a written
   account, and a stated tie to the country. Keep catalogue-only objects (no picture, no text) in the data download
   and the lists, not as 40,000 separate pages; or require a picture for an object page.
2. **Filter Wikidata people by relevance** (born, died, ruled, worked or is buried in Morocco, with a stated basis),
   and never use a Wikidata description as the lede without editing it.
3. **Weight the periods by records, not only by chapters.** Ask for a minimum of written accounts per chapter, so the
   Islamic and modern chapters are not dwarfed by museum objects.
4. **Addresses are permanent: check them before the first deploy** (no repeated words, no Wikidata numbers, no
   truncated slugs), and add a check for it.
5. **Check places geometrically:** flag many records on one identical point; prefer the source's stated
   administrative unit over a point-in-polygon result; test against the current governorate or province list.
6. **Fingerprint CSS and JS** and give HTML an ETag, so a deploy cannot leave old stylesheets at the edge and repeat
   visits are cheap.
7. **Size the graph to the free tier** (Egypt uses 85% of the relationship limit): plan which classes and edges go
   into Neo4j, or ask the founder for a decision on the tier.
8. **Decide the zone-injected WebMCP script before launch** (it loads on every page and calls a 404).
9. **Ask for modern scholarship** read and rewritten with citations (the prompt allowed it), not only public-domain
   books before 1930 and web pages.
10. Keep what worked: page-level scan citations, the model-and-day line under every account, the human-remains veil,
    the two-axis River/Ribbon navigation, static locator maps that need no script, the owner-only deploy with smoke
    test and IndexNow, the open data with per-file terms, and the honest method and accessibility pages.
