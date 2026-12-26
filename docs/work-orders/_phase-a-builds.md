# What phase A still builds for the first nine work orders

Written on 26 December 2026 from the builder's answers to `OPEN.md`. This list is for the builder of phase A. Nothing in it was
changed in code, in `schema/` or in `data/` by the drafter. The last column says what `main` holds, or which branch is at work. The rows stay, because
orders name them.

## Lists in `schema/`

| No. | File | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 1 | `schema/imports.json` (new, with `phase-a-imports`) | `"order": ["base", "places", "wikidata", "islam-museum", "wikidata", "islam-museum", "ancient", "lists", "objects", "commons", "roads", "library", "documents"]`. The second `wikidata` and the second `islam-museum` are the pass that makes the joins. `import:new` runs this list and nothing else. A second field, `"bookIndex": "index/books-2026-12-26.sqlite"`: `tools/ingest/library_export.py` and `tools/cite/citelib.py` read the path from it (both have `index/books.sqlite` as their default today; `MUSEUM_INDEX` still wins) | 00, all | built: `schema/imports.json`. The order has grown since (atlas, a third wikidata, measures); the file is the rule |
| 2 | `schema/flags.json` | Two new flags. `outside`: the record lies outside Morocco and Western Sahara and is kept because a source ties it to them (frame 3 of `frames.md` has the words); classes `place` and `monument` at least. `spanish-city`: the record is, or lies in, Ceuta, Melilla or one of the smaller Spanish places (frame 3); classes as frame 3 needs them | 07; frame 3 | built: `schema/flags.json` |
| 3 | `schema/flags.json`, `below-floor` | The text in brackets, "(no account, no open picture, fewer than two connections or no tie to Morocco)", becomes "(no English label, with the one exception of row 24, or no line of its own; no tie to Morocco; or no account, no picture and fewer than three sourced facts or links of different kinds)". The last sentence becomes "The floor is in docs/engineering/18-page-types.md, section 2." The flag stays off the class `place` | 01, 04, 05 | built: `schema/flags.json` |
| 4 | `schema/flags.json`, `romanised` | Not used for places (D59). Take it out, or say so in its text | 01 | built: `schema/flags.json`, "Not used (decision D59)" |
| 5 | `schema/library-books.json` | A new list `"seen": []`, and in `about`: "seen: one row for each scan whose title page was looked at: [record, volume, day, what the page says]." | 08, 23 | built: `schema/library-books.json`; the list is empty |
| 6 | `schema/topics.json` (new) | The list of subjects (`19-source-shapes.md`, section 3, "Topic"). Order 02 needs the file, even with few lines | 02, 06 | built: `schema/topics.json` |
| 7 | `schema/former.json` | No new file `schema/gone.json`. The list `gone` takes the withdrawn addresses. The Worker answers them with 410 and a plain page: test it for one address of the list | 00 | built: `schema/former.json`, `workers/site/src/route.js`, `tests/workers/site-worker.test.js` |

## Tools

| No. | File | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 8 | `tools/ingest/lib/licence.ts`, `normaliseLicence`, and `tests/licence.test.ts` | "Licence Ouverte" gives `open-attribution` (first asked as `cc-by`), and the licence's own name stays on the record (329 live lines of Commons on 26 December gave `unknown`). "Official document, read and cited" and "Official page, read and cited" give `official-cite`; today the words "read and cite" make both `read-only` | 00, 09, 11 | built: `tools/ingest/lib/licence.ts`, `schema/licence-statements.json`, `tests/licence.test.ts` |
| 9 | `tools/ingest/lib/licence.ts` or `lib/manifest.ts`, a new function for one manifest line | The sentence gives no class: the line's `license_class`, if `schema/licences.json` has it. Both give one and only one forbids copying: that one. Both forbid: the line's. Both allow: the sentence's. Each difference goes into the report | 00 | built: `lineLicence` in `tools/ingest/lib/licence.ts` |
| 10 | `import:plan` | The line "no tool" for each new file that no row of document 19 names | 00 | built: `tools/ingest/import-plan.ts`; it goes by the rows of `schema/imports.json` |
| 11 | `tools/library/documents.py` | A second root. The original is read where its manifest line says; the constant `SHELF` and the test of `file` allow only `documents/official/<slug>/original.*` today. The page texts are looked for on the drive first, then in `$MUSEUM_WORK/documents-pages/<slug>/pages/NNNN.txt`; the texts that the museum makes are written there and never on the drive (`--store` writes on the drive today) | 08, 09 | built: `tools/library/documents.py` |
| 12 | `schema/documents.json` (`about`), `tools/ingest/lib/official-documents.ts`, `tools/ingest/documents.ts`, the check `sources` | Files outside `documents/official/`; the kind `article` of a record beside `document`; forms of file beside PDF and web page: wikitext, the HTML of Wikisource with several pages, and XML; a web page may have more than one page. The class: `official-cite` for an official text, `pd` or `us-gov` where the line has it, an article's own licence | 08, 09 | built: `schema/documents.json`, `tools/ingest/lib/official-documents.ts` |
| 13 | `tools/ingest/islam-museum.ts`, with the lists of `tools/check/voice.ts` (`phase-a-cards`) | A report of what `voice` would have said about the texts with `own: "im"`. The check itself reads `content/en/` and the strings only, so it passes by these records already; a test should hold that | 02 | built: `npm run voice:im`, `tools/ingest/lib/im-voice.ts`, `tests/im-voice.test.ts` |
| 14 | the guard for hosts, and its list | One row for `thumb.wikimedia.org`: "no robots.txt of its own; the addresses came from the API of Commons" | 09, 11 | built: `schema/api-roads.json` |

## Pages

| No. | Page | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 15 | The rulers of a state | Three sentences by a field of the state (compared or not, first and last printed page, the source with its scan page): "Compared with the list of S. Lane-Poole (1894), pp. N–N." with a citation; for a state with rulers after 1893 also "The rulers after 1893 have not been compared with a printed list."; else "This list has not yet been compared with a printed list of rulers." | 03 | built: `site/strings/en.json`, `tests/checks-of-the-pages.test.ts` |
| 16 | The list of states | One line about Western Sahara with a link to `/story/western-sahara-perspectives/`. The words, and no others: "The status of Western Sahara is disputed, and this list names no state for the territory after the end of Spain's rule. The story 'Western Sahara: the positions, side by side' gives each position with its dates and sources." | 03 | built: `site/build.ts`, `site/strings/en.json` |
| 17 | A province | The part "Protected sites of this province, from the official list", from `derived/protected/<province>.json`: Arabic name, kind in English with the Arabic word at its first use, act, date, source | 05 | built: `protectedSection` in `site/templates/place-parts.ts`, `site/lib/derived.ts`; no file of `derived/protected/` yet |
| 18 | The method page | In the list of words: "classified" for الترتيب and "listed" for التقييد are the museum's translation | 05 | built: `content/en/pages/method.md` |
| 19 | A door | The slide show stands only when the door has three examples with a picture | 05 | built: `SHOW_FROM` in `site/templates/doors.ts`; no door has three examples with a picture yet |

## Checks

| No. | Check | What it holds | For | State on 26 December 2026 |
|---|---|---|---|---|
| 20 | `floor`, `coverage`, `claims`, `scripts`, `deterministic` (new in `tools/check/run.ts`) | The targets T6, T3 to T5, T19, T13 and T17 of `plan.md`. Built before the checkpoint | all | built: `tools/check/run.ts`, each with a test |
| 21 | `browser` | No new check: the command `npm run check:browser` | all | built: `package.json` |
| 22 | `tools/check/launch.ts` | Two points: each door with fewer than three examples with a picture, by name; the number of library records without a row in `seen` | 05, 08, 23 | built: `tools/check/launch.ts` |
| 23 | `tools/check/launch.ts` | One point: the texts of the Security Council resolutions 2654, 2703, 2756 and 2797 are not on the shelf | 09, 18 | built: `tools/check/launch.ts`, `schema/standing.json` |

## Added after the second answers

| No. | Where | The exact change | For | State on 26 December 2026 |
|---|---|---|---|---|
| 24 | The generator's floor and the check `floor` | The one exception of `18-page-types.md`, section 2: a monument whose only Latin-letter name in a source is French passes the condition of the label, with that name tagged `fr` | 05 | built: `site/lib/floor.ts`, `tests/floor.test.ts` |
| 25 | The method page | One sentence: "The museum marks a commune by the position of its seat; it holds no outlines of communes, so a commune whose ground crosses the parallel of 27°40′ north is marked by its seat alone." | 01 | built: `content/en/pages/method.md` |

## Notes of the builder that lie outside the repository

`briefs/pages.md`, point 10, builds the rows of a commune's page also from records with the flag `below-floor`. That is not done: the
rows come from `derived/villages/` only.
