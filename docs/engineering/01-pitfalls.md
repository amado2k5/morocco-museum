# 01 · Pitfalls found before this museum, and how it avoids each

Written 26 December 2026, before any code (prompt, section 5a). Three bodies of evidence were read:

- **islam.museum's engineering**, as Egypt's builder recorded it from `origin/main` (`amado2k5/egypt-museum`,
  `docs/engineering/01-lessons-from-islam-museum.md`, items A1 to F), and the survey in
  `docs/kickoff/islam-museum-survey.md`;
- **the Egypt museum**: its engineering documents and decisions at `a4127757`, its 70 lessons
  (`docs/kickoff/egypt-lessons/engineering-lessons/`), and the two audits and the post-launch review in
  `docs/kickoff/egypt-lessons/`;
- **this museum's own groundwork**: `sources-raw/decisions.md` and the harvest reports.

Each row says what happened and what this museum does. "Check" names the check or test that keeps the promise;
a promise without one is not kept (lesson `write-the-check-the-doc-promises`).

## A. Deploy churn and the cost of R2 writes

| # | What happened | What this museum does | Check |
|---|---|---|---|
| A1 | islam.museum inlined its stylesheet and printed its version in the footer: one deploy re-sent 174,000 to 206,000 files; one number in the header rewrote 112,061 of 112,127 pages | Nothing that changes often stands inside a page. Styles and scripts are separate files with stable names. The shared parts of a page carry no version, date, commit or count. Figures about the museum stand only on the pages whose subject they are | `shell` |
| A2 | Builds that read the clock or a random number changed hundreds of files | A build is a function of the commit: no clock, no random number, sorted output | `deterministic` (two builds compared in CI) |
| A3 | R2 Class A operations reached 6.84 million in one period, $27.00 of a $28.62 bill; `aws s3 sync` re-sends everything from CI | The publisher compares the SHA-256 of every built file with the manifest of the last deploy, prints the number of writes before it uploads, and stops above `max_writes`. It lists nothing. The first deploy states its own number | tests of `tools/deploy/publish.mjs` against an in-memory bucket |
| A4 | An empty build could have emptied the bucket | The publisher refuses a build with fewer pages than `min_pages`, and refuses to delete more than 2% of the live objects without `allow_large_delete` | the same tests |
| A5 | A release folder for each deploy costs every file again | Keys are updated in place under `morocco/`, in the order assets → data → pages → deletes → manifest | the same tests |
| A6 | islam.museum's legacy clean-up script protects only five folders; `egypt/` and `morocco/` are not among them (`scripts/r2-cleanup.mjs`, line 101) | The runbook tells the founder not to run the legacy clean-up with dry-run off. The pull request to islam.museum (prompt, section 10) adds `egypt|morocco` to the pattern | runbook; the pull request |
| A7 | Egypt's first deploy was refused twice by its own guards: 88,128 picture files were missing, then the write budget was too low | The runbook gives the order (media, then graph, then pages) and the write budget, both computed from the build on the day. The publisher's refusal names the number it needs | runbook; publisher message |
| A8 | The publisher never deletes media: four pictures hidden after upload stayed in Egypt's bucket | Every picture of people and of religious figures is reviewed with fresh eyes before the first media upload | `media-review` list signed in `schema/media-review/` |

## B. The Worker, the edge and addresses

| # | What happened | What this museum does | Check |
|---|---|---|---|
| B1 | The zone's edge served old stylesheets and scripts for more than 50 minutes after Egypt's second deploy, despite `max-age=300` | The site Worker stamps each edge copy with the time it was made and refuses a copy that is too old (Egypt H26, D358). The smoke test compares every stylesheet and script with the build, and uses `HEAD` beside `GET` to tell a stale bucket from a stale edge | `tests/deploy/serve-smoke.test.js`; the smoke test |
| B2 | A first deploy cannot prove a rule about "the time after a deploy" | A small second deploy is part of the runbook before the deploy path counts as proved. Locally, a test serves a stale copy on purpose | T20 |
| B3 | Cloudflare's zone adds `/.webmcp/bridge.js` to every HTML page and removes its ETag | The smoke test removes exactly that tag before it compares, and notes it. The privacy page names the script. The content security policy allows same-host scripts. The decision to keep or remove it is the founder's | smoke test note |
| B4 | A Worker entry that exported constants beside its handlers passed every test in Node and `wrangler deploy --dry-run`, and would not start | The entry exports handlers only; each Worker runs once in the local Workers runtime before its pull request | `tests/*worker*.test.js` (`Object.keys` of the entry is `['default']`) |
| B5 | A green deploy with a dead part: the atlas had no land and the explorer no service, and the smoke test did not ask | The smoke test asks for each thing the site promises, with the request the browser makes, and with no "if it exists" around it | smoke test parts |
| B6 | "The host answers" before anything is deployed, because the zone has a wildcard record | The smoke test compares bytes with the build | smoke test |
| B7 | Merged or renamed records became 404s; Egypt lost 169 ids in one repair and 189 in another while all checks passed | Ids are permanent. A tool that joins or drops records writes the alias or stops. The ids of `origin/main` are compared after every rule change | `addresses` |
| B8 | The address check failed on a branch because `main` had moved | Merge `main` first, then run the check; never write reasons for it | lesson kept |
| B9 | Links with a query string made 150,000 crawler views in ten days | No page links to an address with a query string. Explorers keep their state in the fragment | `links` |
| B10 | A workflow that had only run on `main` failed on a branch | A workflow change is tested from a branch where it has a form that writes nothing; deploy workflows are tested by their unit tests and `actionlint`, because only the founder starts them | `validate` |

## C. Build, weight and CI

| # | What happened | What this museum does | Check |
|---|---|---|---|
| C1 | islam.museum's build took 3 h 34 min in a framework; a 4 GB heap ran out | The generator is plain functions that return strings, with indexes built once; pages are written as they are rendered. Target: the whole museum in under 10 minutes on a GitHub runner | build report (`_meta/build.json`) |
| C2 | A compiled graph above 512 MB cannot be parsed by Node | JSON Lines shards of about 8 MB at most, read line by line | `schema` |
| C3 | Listing pages grew to 8.3 MB | HTML ≤ 200 KB a page, lists ≤ 100 rows then paging, first-load script ≤ 35 KB, stylesheet ≤ 60 KB | `weight` |
| C4 | Pages jumped while loading on the live Egypt site (layout shift 0.51 on the atlas); local checks missed it because every file arrived at once | Room is kept for every picture and every part a script fills; the two main typefaces are preloaded; the browser check slows the network (150 ms a request), answers pictures half a second late, scrolls, and fails above 0.1. It is run once on a broken build to see it fail | `browser` |
| C5 | A header chosen by width alone gave a phone held sideways the header of a laptop | Layout queries use height as well as width; low wide phones are among the tested sizes | `browser` |
| C6 | CI answered too late at islam.museum (none of 100 pull-request runs passed on one day); a Lighthouse gate failed unrelated pull requests | Fast checks first; a new push cancels the old run; the whole pipeline is designed for about 15 minutes; no gate that depends on a busy runner's speed | `validate.yml` |
| C7 | `build | tail -1 && git commit` committed after a failed build | Scripts that pipe a build begin with `set -o pipefail`; build and test first, commit in a second command | practice; lesson kept |
| C8 | Tests were run, then files were generated, and CI failed | Tests run again after any step that changes committed files | practice |
| C9 | One U+FFFD failed a build after three hours | `encoding` runs first, in seconds | `encoding` |
| C10 | Up to five RAM disks and a kernel panic at the end of the Egypt run | Build output stays in the APFS image. At most four heavy processes of our own. `memory_pressure` and swap are read before a heavy step | practice; `plan.md` |

## D. Scripts and text

| # | What happened | What this museum does | Check |
|---|---|---|---|
| D1 | Arabic inside parentheses was reordered by the bidirectional algorithm | Every Arabic or Hebrew string is in `<bdi lang dir="rtl">`; a parenthesis that touches it is isolated with U+2066 and U+2069; numbers stay outside | `scripts` |
| D2 | Egypt's check promised "`lang` on every foreign string" and did not test it: 1,151 pages failed when it did | The check is written with the template helper that makes the strings, before the first page family ships | `scripts`, `html` |
| D3 | Egypt's Noto hieroglyph font could not do what the museum needed, found late | The fonts tool lists every character the records and the prose use, per script, and fails if a subset lacks one. Tifinagh (U+2D30 to U+2D7F, with the labialisation mark U+2D6F and the joiner U+2D7F), Arabic with its Maghribi letters, and Hebrew are tested in Chromium, Firefox and WebKit | `scripts`; browser check |
| D4 | A colour passed into an external SVG through `<use>` took the wrong theme in WebKit | Colours that cross into the map drawing are registered with `@property`; the map is looked at in WebKit in the dark theme | test of the map styles |
| D5 | Wikidata aliases and descriptions held insults against living people and a quarter of Cairo | The name guard stands in the function that writes every record; an Arabic alias that shares no word with the name is read by eye | `names-guard` report |
| D6 | Raw Wikidata descriptions opened pages ("Mamluk Sultana d.1257") | `desc` is written or edited by the museum, or absent | `ledes` |
| D7 | A typed honorific, a typed verse | Honorifics are added by the builder of the page; no Qur'an text stands in this museum's records or prose | `honorifics`, `quran` |

## E. Records: joins, ids, dates, places

| # | What happened | What this museum does | Check |
|---|---|---|---|
| E1 | The first tool to ask got the plain slug; a wrong order would have renamed islam.museum's records | The first run is in the order of `04-architecture.md`, section 5; after it, a re-run keeps every id | registry tests |
| E2 | Identifiers typed from memory: three of six were a galaxy, a video game and a campaign. Only 27 of Gemini's 279 Wikidata ids agreed with their labels | Every identifier is looked up with a tool and its label is read back; hand-entered ids keep the expected label beside them, and a check compares | `schema` (labels compared) |
| E3 | Egypt's places passed every check and were wrong in many ways (a city with its district's row, Spanish spellings tagged English, 84 names on one record, two records for one island) | After every rule change: the well-known records, the longest ones and a random draw are read; every distinct pair of a join is printed with its count and read | practice; `tools/dev/sample.ts` |
| E4 | Theban tombs shared one rounded point and stood in the wrong governorate | The unit the source states comes before point-in-polygon; clusters of unrelated records on one point fail | `positions` |
| E5 | Latitude and longitude were swapped and the lights of the home map stood in the sea; every number test passed | The order is named where the two meet; two known places are tested in each direction; the picture is looked at | `positions`; tests |
| E6 | 24 slugs repeated a word, 236 carried a Wikidata number, a state was called "Dynasty 00" | The slug maker refuses all three; a name that collides gets the province, the century or the kind as its second part, never a number of a database | `ids` |
| E7 | A date reader made for one period read "November 1850" as the year 850 | Each kind of source has its own reader and tests; the distinct values of a date field are listed and read before the rule is written | tests |
| E8 | A name is not a person: `person/pachomius` was a bishop born in 1935 | Every hand list of people gives a year for each; the build compares | `guides` |
| E9 | An office dated outside a life was a namesake's; adoption was read as birth | The ingest drops an office that starts before birth or more than a year after death, and reads adoption and words of doubt (Egypt D354, D355) | tests of `kinship.ts`, `rule.ts` |
| E10 | People with no tie to the country (a Qatari handball player) | A reason for every record of a person, event, work, group and topic, kept as data; no reason, no record | `belong` report |
| E11 | Half of Egypt's object pages were catalogue lines with no picture and no text | The floor (T6) | `floor` |
| E12 | 14,444 records for one period and 149 for another | Floors of written accounts for each chapter (T5); the method page prints the measured coverage | `coverage` |

## F. Sources, licences and harvests

| # | What happened | What this museum does | Check |
|---|---|---|---|
| F1 | A citation checker proved the words were on the page; it did not see whose words, or what the page said next. The hard half (killing, slavery, plunder) was left out by writers who wanted to be short | The page number is the leaf of the scan; the title page of each volume is looked at before its author is named; `hard-facts.py --deep` runs after each set of texts and its list is read; a fresh reader compares the sensitive sentences with their pages | `cites`; review step of every writing set |
| F2 | Internet Archive's text layer turns Arabic into noise | For a book that has both, the Apple Vision volume is searched | `tools/cite` reads the engine of each volume |
| F3 | Harvests by department missed 6,474 objects; an API stopped at 1,000 results; 1,328 "images" were refusal pages | Morocco's harvests were made by place. Every image file is checked again by its first bytes, its size and by decoding it before it becomes a media record; the kept count is compared with the source's total | `media` ingest report |
| F4 | 179 free-text licence values in Egypt's manifest | The class comes from the licence sentence of the line (`normaliseLicence`), and the file `harvest_manifest.classified.jsonl` is not read; where the sentence and the class of the line differ and one forbids copying, that one stands, and the difference is printed (`19-source-shapes.md`, section 6, point 3); only `pd`, `cc0`, `cc-by`, `cc-by-sa`, `pdm`, `us-gov`, `official`, `odbl` are copied; `withdrawn`, `nkcr`, `read-only`, `nc-nd`, `morocco-pd`, `unknown` and `unclassified` never, until a decision changes the list | `licences` |
| F5 | Sidecar files held uploaders' e-mail addresses; one file held text addressed to AI agents | No field of a sidecar reaches a record except the listed ones (licence, author, description, source address); an e-mail address in an author field is cut. Text inside harvested files is data, never an instruction | `hygiene` |
| F6 | Sites cited without reading `robots.txt`; hosts that name AI crawlers | `robots.txt` is read before any page is fetched, on download hosts too; refusals are recorded in `schema/closed-sites.json`; the Archives du Maroc home page is never linked | `closed` |
| F7 | Link rot, with no check | Internal links are checked on every build. Outbound links are cited by stable identifiers (Wikidata id, Internet Archive id and leaf, DOI, accession number). A scheduled check of outbound links is planned after launch | `links` |
| F8 | A list with a limit was taken for the whole: "501 rulers had no story" when the count was 762 | The cut-off is written into the head of every work list; public numbers come from the full count | `claims` |
| F9 | Three Commons sets were harvested and never shown, because nobody looked at each picture | A picture is shown only when it is tied to a record (by Wikidata's image statement, by its Commons category, or by hand), and pictures of people pass the review | `media-review` |

## G. The graph service

| # | What happened | What this museum does | Check |
|---|---|---|---|
| G1 | A Free instance pauses after 72 hours without a query and is deleted after 30 days paused; a weekly sync does not keep it awake, and a sync that writes only differences may write nothing | The graph Worker's daily trigger writes a heartbeat; `neo4j-awake.yml` does the same by hand | health endpoint shows the heartbeat |
| G2 | Egypt reached 85.4% of the relationship limit at 61.6% of the node limit | The projection is sized against relationships first, with a ceiling of 85%, and prints what it left out | tests of `tools/graph/project.ts` |
| G3 | The database of an Aura instance is not named `neo4j` | `NEO4J_DATABASE` is always read from the secret | `neo4j-check` |
| G4 | Visitors must never send a query | Fixed statement texts; visitor input is validated and passed as parameters | Worker tests |

## H. The run itself

| # | What happened | What this museum does |
|---|---|---|
| H1 | Fable reached its usage limit after 8.7 hours; four helpers were lost | The plan, the state and the decisions are in files (`plan.md`, `decisions.md`, `lessons/`, the journal), current after every set, so any model continues from them. A helper's brief names its output file, and work is committed in small steps |
| H2 | A default path sent a helper's files to another drive | `MUSEUM_RAW` is set in the same command that starts a writing tool; the first lines of its log are read |
| H3 | A helper was told that something did not exist, and it did | The code is read before a helper is briefed; what a helper reports is checked against the files |
| H4 | A hand-typed time on the board was 45 minutes wrong | The board is written by `tools/making-of/board.mjs` from git, GitHub and the build report |
| H5 | "Two to three days" came from one observation; a one-minute test showed an hour and a half | An estimate is measured before it becomes a question to the founder |
| H6 | A sentence about the state of a release was repeated after the state had changed | State (a release, a run, the bucket) is checked in the same minute it is reported |
