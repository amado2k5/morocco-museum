# Decisions of morocco.islam.museum

Every design, implementation and coding decision, with its reasons, the options set aside and how to reverse it.
Newest at the end. A decision of the founder is marked **F**; it is recorded in `docs/kickoff/founder-decisions.md` and
is not the builder's to reverse. Egypt's decisions are cited as "Egypt D…" (`amado2k5/egypt-museum`,
`docs/engineering/decisions.md`).

## Set 1 · Design and architecture (26 December 2026)

**D1 · The engine is Egypt's, copied and adapted; the experience is new.**
Reason: the engine (record store, generator core, checks, publisher, smoke test, Workers, graph sync, workflows) was
proved in production on 25 December 2026, and the prompt asks for it. Set aside: a new generator (weeks of risk for
no gain to a visitor); a framework (islam.museum's main engineering cost). Reverse: none needed; each part can be
replaced alone.

**D2 · The concept: the island of three shores, where the land takes turns.**
Reason: it is true to Morocco's geography and to the way its dynasties rose, it is not Egypt's river, and it gives
"where" and "when" one picture (the Turns). Set aside: ChatGPT's *Unfinished Atlas* as the whole identity (a museum
of gaps serves the scholar before the Moroccan who looks for home); six equal entrances. Reverse: the concept lives
in the templates and `schema/periods.json`; the records do not depend on it.

**D3 · "Find your place" is the main entrance.**
Reason: the founder's first visitor is the Moroccan who looks for a city, village, tribe or valley; the gazetteer
has 118,916 places; no other site does this. Set aside: a question of the day as the hero (kept for the stories).

**D4 · Eight doors: medina, kasbah, mellah, zawiya, ksar, souk, agadir, harbour.**
Reason: the prompt names six kinds of place as ways into history. The agadir adds the Amazigh south, and the harbour
adds the sea (Phoenicians, corsairs, presidios, Essaouira), so no people and no shore is without a door. Eight is the
count of the star of the tilework, which gives the doors one drawing. Reverse: a door is a row of `schema/doors.json`.

**D5 · Fourteen lands in six quarters, each quarter with one glaze colour.**
Reason: Morocco is not one line like the Nile; natural and historical regions (the Rif, the Souss, the Tafilalt) are
how Moroccans and the sources name the land, and they do not depend on a political line. A province belongs to one
land, so every place gets its land by a rule. Set aside: the twelve administrative regions as the main division (they
date from 2015 and three of them raise the question of Western Sahara in every colour of the map); river basins
alone (true but unfamiliar). Reverse: `schema/lands.json`.

**D6 · Twenty-one chapters with equal room, and deep time apart.**
Reason: Egypt's audit: 14,444 records for one period and 149 for another. Equal room for each chapter and floors of
written accounts (T4, T5) keep the weight even. The 300,000 years before writing get a page with its own scale,
because one line cannot hold them with the last 3,000 years. Reverse: `schema/periods.json`.

**D7 · A floor for every page (T6), and every locatable place has a page.**
Reason: Egypt's audit: 88% of person pages had neither prose nor a picture. A person, object, monument, event, work
or group below the floor stays in the data, the lists and the search, and gets no page. A place with a position is
different: its page has a map, its chain of units, its land and the line of every chapter, and "a visitor from any
village should find it" (prompt, section 2). A village with no position is a row on its commune's page. Set aside:
a page for every record (thin pages); no village pages (breaks the brief). Reverse: the threshold is one function.

**D8 · No raw Wikidata description opens a page (T7).**
Reason: Egypt's audit, finding 5. The `desc` of a record is written by the museum or passes an editing rule; else the
line is absent.

**D9 · Maps show terrain and places; a political line is an overlay with source and date. The mark of the land is the
coast and the mountains, not a silhouette.** **F** (Western Sahara, 25 December 2026) for the rule; the builder's
part is the way: a fixed frame of north-west Africa for the locator map, and no border by default in the atlas.
Reason: a silhouette of a country is a statement about a boundary.

**D10 · A place in Western Sahara carries the flag `western-sahara` and a standing note with the three positions.**
No tool writes "country: Morocco" or any other country into such a record. Administrative units are named as units
of Morocco's administrative division of 2015.

**D11 · Three scripts: the name plate holds English, Arabic and Tifinagh once; all other forms go to the Names
table; a Tifinagh form is shown only when a source gives it.**
Reason: clutter (prompt, section 1) and honesty (only 2,836 of 176,504 Wikidata items have a label in Standard
Moroccan Tamazight). The Latin form of Tifinagh is computed by IRCAM's letter table and labelled as computed; the
Latin form of Arabic is the one a source gives, because vowels cannot be guessed. Set aside: transliterating
Arabic by rule; writing Tifinagh by rule from Arabic or Latin.

**D12 · Typefaces: Source Serif 4, Source Sans 3, Noto Naskh Arabic, Noto Sans Tifinagh, Noto Serif Hebrew, all
under the Open Font License, pending the coverage test.**
Reason: clear on phones, one family for Latin, wide coverage for transliteration. Egypt's faces (Gentium, Amiri) are
not used, so the sisters do not look alike. The fonts tool tests every character the museum uses; a face that fails
is replaced and this entry is updated.

**D13 · Two themes: Limewash (light) and Night (dark), each a plain set of colours.**
The colours of Limewash stand in the first rule of `site/styles/tokens.css`. The colours of Night stand twice: for
the visitor whose device asks for a dark page, and for the visitor who chose Night with the switch. No value is
written with `light-dark()`: a browser that does not know the function (Safari before 17.5, many television
browsers) loses the value, and the theme switch then changed its label and nothing else. The check `contrast`
refuses the function in every style sheet, and refuses two sets of Night that differ. Reverse: one file.

**D14 · Stylesheets and scripts keep stable names; the Worker judges the age of its edge copies itself.**
Reason: a fingerprint in a file name is a line baked into every page, so a change of one style would upload every
page again (islam.museum's pitfall A1 and A2: 112,061 of 112,127 pages rewritten for one number), and a page left
open would ask for a file that is gone (B4). Egypt's second deploy went red for the opposite fault: the zone's edge
served old files with stable names for more than 50 minutes. Its repair is kept as it stands in production: the site
Worker stamps each edge copy with the time it was made and refuses a copy that is too old (Egypt H26, D358), browsers
revalidate with an ETag, and the smoke test compares every stylesheet and script with the build and tells a stale
bucket from a stale edge. Set aside: fingerprinted names, which the audit of the live Egypt site proposed (the
builder first chose them on 26 December and withdrew the choice the same hour, after reading Egypt's first
engineering document). Reverse: the asset names are made in one function (`site/lib/assets.ts`).

**D15 · AI illustrations: drawings made by code from cited sources, labelled; no portraits.**
Reason: this session has no image model. A plan of a medina or the section of a khettara drawn from the sources is
useful and honest. Each carries "Drawn for this museum by an AI model, from the sources named".

**D16 · The graph is sized against relationships first, with a ceiling of 85% of each Free limit.**
Reason: Egypt's instance reached 85.4% of the relationship limit at 61.6% of the node limit. Sources and media are
never loaded. Villages and douars are loaded last and cut first, so they fill the room that is left and never push
out a record of more weight; the projection prints what it left out (`LOAD_LIMIT` and `NODE_STEPS` in
`tools/graph/project.ts`). Changed on 26 December: the first text said that villages are not loaded at all.
Added on 26 December: a cut removes whole nodes with their relationships, never single relationships of a kept
node. Both limits cut from the end of the node order, and the load is the longest start of that order that fits
both. So every loaded record has every relationship to another loaded record, and the report counts the records
that the relationship limit left out (`nodeRelLimit`). Reason: a record that lost some of its relationships to a
limit would show a visitor a part of its connections as if it were all of them.

**D17 · Records of islam.museum are copied read-only at a recorded commit and never edited.** **F** (25 December
2026).

**D18 · English only in version 1; all interface text in one strings file.** **F** (25 December 2026) for the
language; the strings file keeps the code able to take another language.

**D19 · The live board is written only by `tools/making-of/board.mjs`.**
Reason: Egypt's lesson `board-facts-from-tools`. The start time of the run is the creation time of the session
folder, read with `stat` (26 December 2026, 02:00:16 UTC).

**D20 · The builder does not start deploy, media or Neo4j sync workflows, plan-only runs included.** **F** (prompt,
section 9). The deploy path is proved locally instead: the publisher in plan-only mode against a local stand-in for
the bucket, the Worker in the local Workers runtime, and the smoke test against the local server (T20).

## Set 2 · The engine (26 December 2026)

**D21 · The fork: Egypt's code trees are copied whole, then each module takes one of three roads.**
The code of `site/`, `tools/`, `workers/`, `tests/` and `.github/` was copied from the Egypt repository at the commit
that is live. Modules that belong to Egypt alone were deleted (the river and its reaches, the hieroglyphs, the plates
of one book, the 3D tool). Modules that need Morocco's data were set aside and come back in the set that brings the
data (the atlas and the map modules in the maps set, the media tools in the media set). Every other module was
adapted. Reason: a copy keeps the proved behaviour and its tests; a rewrite loses both. Set aside: a shared package
for the two museums (two repositories would have to change together, and the Egypt repository is not the builder's
to change). Reverse: nothing to reverse; each module can be rewritten on its own.

**D22 · A test of the fork takes one of three roads, and never a fourth.**
*Adapt*: the same rule, on Morocco's model and with Morocco's fixtures. *Wait*: a test that needs records, tiles or
media that the museum does not hold yet is skipped with a plain reason, and the reason is a condition that the test
reads from the files, so the test turns itself on when the files arrive. *Set aside*: a test of a fact of Egypt is
removed, and what the Morocco version must assert is written in the plan. A test is never weakened to pass, and a
number that was Egypt's (at least 50 guides, at least 40 people, at least 20 stories, at least 15,000 nodes) is never
kept as if it were Morocco's: it moves to the launch check (D24). Reason: the founder's rule "never weaken a check",
and a skipped test with no condition is forgotten.

**D23 · The residue check: no word of the sister museum's model, and none of its places on the network.**
`tools/check/residue.ts` reads the tracked text files under `site/`, `workers/`, `tools/`, `schema/`, `.github/`,
`content/`, `changelog.d/`, `tests/` and `scripts/`, and `package.json` and `tsconfig.json`. It does not read
`docs/`, `data/` or any other file. In code, lists and workflows it refuses the words of the
other museum's model (its river, its script, its units of government, its numbered dynasties) and the word "Egypt"
itself. In every file that it reads, tests, texts and the harvest scripts included, it refuses the other museum's
repository, test host, bucket folder and secret names: a request or a write there is the worst error this fork can
make. The harvest scripts in `scripts/` are read for these places only. The host of the sister museum may
stand only where this museum links to it (`site/config/site.json`, the about pages, the strings). An account of a
record may tell of Egypt in any words, because Morocco's history does. A line that must use a word of the other
museum's model says why (`residue-ok: <reason>`). The mark excuses a word and never a place on the network: a guard
test that needs the folder of the sister museum builds its name from the site configuration.
`tools/safety/blocked.ts` is exempt because the content-safety list names what it
names. The check `safety` reads every tracked text file and exempts two exact paths, that file and its test; it prints how many
binary files and files over 32 MB it did not read, and names an entry by its number only. Reason: target T18, and Egypt's own lesson that a copied museum carries its parent's words into places nobody
reads. Set aside: a list of allowed files (it grows without thought). Reverse: remove the check from
`tools/check/run.ts`.

**D24 · Two kinds of check: rules run on every commit, fullness runs before a launch.**
`npm run check` holds rules ("no record without a source"); a rule is true of one record as of a million, so
`validate` is green on a small museum. `npm run check:launch` (`tools/check/launch.ts`) holds fullness: no hall
without records, no `verify-at-launch` note left in a page, the Turns statement of every chapter of history, the
floors of stories (20), subject guides (50), people to start with (40) and typed queries (12), a measured coverage
file, a graph that the sync workflow accepts, a page of chance with records. The deploy workflow of the public host
runs it and stops; a plan-only run prints the points and goes on; the test host may show an unfinished museum and
lists the points in its run summary, as `validate` does. Reason: the plan said that every target runs on every set,
which cannot be true of a target of fullness while the museum is being filled; a check that is red for weeks teaches
everyone to ignore red. The floors are the museum's own numbers, chosen on 26 December 2026; a change is a decision.
Reverse: move a point into `tools/check/run.ts`.

**D25 · The long view: at least twelve chapters, in time order, and no chapter with more than a quarter of the parts.**
`site/config/site.json` (`long_view`) holds the two numbers and `site/lib/story.ts` (`longViewFaults`) applies them.
Reason: Egypt's long views leaned on its famous chapters; this rule makes a story that claims the whole of time walk
through it. Every story, a long view too, lives in the Stories hall.

**D26 · Arabic first words and unit words come from a count of the gazetteer, not from memory.**
The first words that the Arabic index of places groups by (`site/templates/arabic.ts`) and the unit words that the
search drops from a query (`site/lib/search.ts`, `site/scripts/search-keys.js`) were counted in
`index/gazetteer/morocco-places.jsonl` (62,527 Arabic names) and in the Arabic labels of the stored Wikidata.
Reason: the founder's rule that identifiers and labels come from tools.

**D27 · Themes are "Night" and "Limewash"; scripts read the names from the page.**
The names stand once, in the strings; `theme.js` and the show read them from `data-dark` and `data-light`.

**D28 · An empty answer keeps the page as long as it was.**
When a search or a question to the graph finds nothing, the lists below come up to the visitor, and the script holds
the height of `<main>` so that the foot of the page does not jump under a visitor who scrolled while the page waited
(`site/scripts/search.js`, `connections.js`: `data-empty`). Reason: the browser check measured a layout shift of 0.15
on an empty answer at 1440 × 900; Egypt's list of test pages had no empty answer, so its check never saw it.

**D29 · In Room mode the right arrow on the home page starts the walk through the chapters.**
The page names its next page in `data-next` (`site/templates/shell.ts`, `PageOpts.next`). Egypt's walk went along
its river; Morocco's goes through time, because the chapters are the one line that every land shares.

**D30 · The names of the environment: `MUSEUM_RAW`, `MUSEUM_WORK`, `MUSEUM_INDEX`, `MUSEUM_JOINS`, `MUSEUM_FRESH`,
`MUSEUM_BASE_REF`.** No variable carries the name of a country, so the next museum needs no rename.

**D31 · `dist/` may be a link to a folder on the internal disk.**
The build image stands on a disk that other sessions load heavily; a build took 0.4 s on a quiet disk and 42 s on a
busy one. `dist` is ignored by git, so a link changes nothing for CI.

**D32 · The Latin form beside a Tifinagh word is computed letter for letter by the IRCAM alphabet, and the page says
so.** `tools/ingest/lib/tifinagh.ts` holds 32 letters. Each was checked against its name in the Unicode Character
Database and against the stored Wikidata: 2,337 entities carry a label in Tifinagh (`zgh`) and a label in Latin
letters (`shi`); 2,221 pairs have the same length; of their 36,574 letter pairs, 36,428 agree with the table
(counted again on 26 December 2026). The pairs that differ are labels that are not the same word, or a plain letter
written for an emphatic one. A word with a letter outside the table (a Tuareg letter) gets no Latin form: the
museum does not guess. The Latin form is marked `lang="ber-Latn"`. A Tifinagh form itself is shown only when a
source gives it (D11). Reverse: remove the computed form from the name plate.

**D33 · The tile map: fourteen squares in a grid of five by six, with no coast and no boundary.**
Each land is one square at a fixed place (`schema/lands.json`), coloured by its quarter. The map says which lands a
power held and nothing about their edges, so it can show the Sahara lands without drawing a line that would be a
verdict (D9, D10). It is small enough to stand twenty-one times on one screen (the Turns) and to be the locator on
every page of a land. Set aside: a silhouette of the country (it draws a boundary), a hexagon map (harder to read
at 20 pixels). Reverse: the places of the squares are data; the drawing is one function (`site/lib/turns.ts`).

**D34 · The line "where and when" replaces the sister museum's ribbon.**
Under the header every page has one line: the land of the page and the chapter of the page, each a `<details>` that
opens the list of all lands or all chapters, and the two steps earlier and later. It works without scripts. On a
phone the steps take a row of their own and name the chapters; on a phone held sideways the line is one row. No
heading stands in the panel, so the first heading of the page is its `h1`.

**D35 · Chapters 17 and 18 meet in 1844.**
Chapter 17 ("From Sidi Mohammed ben Abdallah to Isly") ends and chapter 18 ("The nineteenth-century crises") begins
in the year of the battle of Isly and the bombardment of Mogador (Wikidata Q348998 and Q4940505, read from the stored
copy). The first draft cut at the French landing in Algiers in 1830, an event outside the country; 1844 is the year
in which the war reached Morocco's own army and coast. The account of the chapter must cite the books for it.
Reverse: two numbers in
`schema/periods.json`; the check `addresses` keeps the addresses of the chapters.

**D36 · The card for link previews and the two icons are drawn by one tool from the running home page.**
`tools/dev/share-card.ts` reads the name, the scripts and the tile map from the home page and writes
`site/static/share.jpg` (1200 × 630, JPEG), `apple-touch-icon.png` and `favicon.ico`; `favicon.svg` is the star of
two squares. A record page without a picture of its own uses this card. Reason: the card cannot go out of step with
the page, and no image model is needed.

**D37 · The Neo4j sync has no timer until the founder's first load, and the keep-awake workflow has none until the
founder asks.** The engine came with a sync every Monday. On `main` it would start a sync workflow that only the
founder may start (D20), and it would end red every week while the projection is smaller than `MIN_NODES`. So
`neo4j-sync.yml` starts by hand only, and `neo4j-awake.yml` starts by hand only for the same reason. The cost:
before the first deploy nothing writes the heartbeat unless the founder starts "Neo4j keep awake", and a Free
instance pauses after 72 hours without activity. The runbook asks the founder once for both timers.
Changed on 26 December: the first text said that the head of `neo4j-sync.yml` tells how the timer is added, that
the script of its step already knows a scheduled run, and that the tests accept a Monday timer. A review found that
this was a self-starting sync, wired and waiting for one line. Now neither file holds a recipe for a timer, the
script of the sync has no branch for one, and the tests refuse any trigger but `workflow_dispatch` in both files;
the guard of the owner or an admin is the first step of every run, and no condition skips it
(`tests/graph-workflow.test.ts`, `tests/deploy/workflows.test.js`).
Reverse: a timer is a decision of the owner. It needs a change of the workflow file and of those tests, in one
commit that says so.

**D38 · Examples, hints and start lists are this museum's own, and a comment cites this museum's decisions.**
The copied code held the sister museum's records as start lists ("Try: …" in the Connections explorer), its names
as examples in comments, and its decision numbers. A visitor would have met the first; the next agent would have
looked up the last in the wrong file. So: a list of records to start with is data (`schema/search-guides.json`,
`start`), empty until the records exist, and the launch check holds the point; a hint in the page is made from that
list; an example in a comment is of this country and is computed where it claims a result; a comment cites a
decision of this file, or gives the reason in words. The check `residue` refuses names that belong to Egypt's
history alone and decision numbers that this file does not have. Names that both histories share (Cairo,
Alexandria, the Fatimids, Ptolemy of Mauretania) are allowed.

**D39 · The hosting rules that came with the engine are kept.** Each was read in the code and is described in
`06-hosting-and-deploy.md`:
- a second configuration file for UAT, not a Wrangler environment, so nothing is inherited by mistake;
- no `workers.dev` address and no preview address: they would be second hosts with the same pages;
- the manifest is the inventory: the tools never list the bucket, so they cannot see or touch another folder, and
  every key is checked against the prefix `morocco/` before a request leaves;
- marks are written first and the manifest last, so a run that is killed at any moment can be continued;
- a run deletes at most 2% of the live site files without `allow_deletes`, and stops before the first write when the
  plan is larger than the write budget;
- media and tiles are never deleted, and a name never means other bytes; this is why the pictures are reviewed
  before the first media upload;
- `ROBOTS` must be exactly `allow`: a mistake closes the host and never opens it;
- a failure of IndexNow, and an empty or resting graph database, are warnings in a deploy: the pages are live and
  complete either way.

**D40 · The graph service rules that came with the engine are kept.** Described in `09-graph-service.md`:
- the Worker holds fixed, parameterised statements only; a visitor can never send a statement (the one exception to
  "no AI and no database at runtime" that the commission allows);
- the HTTP Query API and no driver, so no package of another author runs beside the secrets;
- the graph Worker has no address of its own; the site Worker reaches it through a service binding;
- the museum, the environment and the synced revision are in the cache key;
- the rate limit counts only requests that reach the database, and the counters are this museum's own (7321, 7322);
- one instance serves production and UAT: the Free plan gives one;
- the sync stamps the database with the museum's name and refuses a database that holds another museum's nodes;
- a path search first leaves out the hub types (`IN_PERIOD`, `IN_LAND`, `NAMESAKE_NEAR`, `EXAMPLE_OF`, `MADE_OF`)
  and `HELD_BY`, and it tries every type only when it found no way without them: a way through a chapter, a land, a
  like name, a kind, a material or a museum says little. `HELD_BY` is allowed from the start when one of the two
  records is itself a holder (`HUB_TYPES`, `KEPT_TYPES`, `PATH_DIRECT`, `PATH_HOLDER` and `PATH_ANY` in
  `workers/graph/src/statements.js`).

**D41 · The Connections explorer rules that came with the engine are kept.** Described in `16-connections.md`: the
address is the state, so a view can be shared and the Back button works; the form is hidden until a script shows it;
the drawing is an extra and the lists say the same in words; a service that does not answer is "resting", not an
error, because every record page lists the same connections from the same data.

**D42 · A bare year from Wikidata is exact from 264 BCE on, and "about" before it.**
The engine made every Wikidata year before the first sure year of the chapters approximate. Here that year is 40 CE
(the Roman province), and the rule would have turned the day of a battle of the Roman civil wars into "about". A
chapter boundary is a convention; a battle is not. So events and lives have their own boundary, `FIRST_DATED_YEAR`
in `tools/ingest/lib/chronology.ts`: the year in which the first war between Rome and Carthage began. From then on
the Roman record dates the events of the western Mediterranean to the year. Before it, a year in Wikidata is a
tradition (the founding of Carthage, of Lixus) or a scholar's estimate, and the page says "about". A date from a
museum or a book is never changed by this rule. Set 5 reads samples of the dates on both sides of the boundary and
moves it if they show another line. Reverse: one number.

**D43 · The museum's own voice names no owner of the ground.**
The fourteen lands are the museum's own way to divide the ground that this history covers. They are for reading
history; their edges are not borders, and to put a place in a land says where its story happened, not which state
the place belongs to. So the interface says "All lands", not the name of a state, for the whole map; the page texts
say "the ground that this history covers", not "the country"; and a region, a province or a commune is named as a
unit "of Morocco's administrative division", with the year of the division where the text has room. Positions on
the status of Western Sahara stand only in the sourced note and in the story of the three positions, each with its
holder, its date and its source. The fresh review of Set 2 found the first wording in the strings and in five page
texts. Reverse: the strings `ww.allLands`, `land.own`, `home.lands.lede` and the page texts.

**D44 · The standing note says what is on the page today.**
The note on Western Sahara has two parts: the museum's rule (the history in full; the three positions side by
side, each with date and source; no verdict; a boundary line carries its source and date), and the sourced text.
While the sourced text is not written, the note says so, and it states no position at all. The built-site check
`territory` holds that every page of a flagged record, of the marked land and of that land in a chapter carries
the note. The launch check holds the deploy to the public host until the sourced text and the story exist.

**D45 · A map that is not drawn says so.**
A Turn (the tile map of one chapter) is drawn only when `schema/turns.json` has the lands of that chapter. Until
then the strip shows the map with dashed squares and the words "not drawn yet", and a line says how many maps are
drawn. An empty grid under the words "a filled square is a land that the state held" would state that nothing was
held. The two chapters of deep time have no states: their Turn has another heading ("Where traces are known").

**D46 · A name plate gives each script a line of its own.**
The name plate of the home page and of a record shows the Arabic form and the Tifinagh form, each with its Latin
form. Until 26 December the forms stood in one row that wrapped when it did not fit. Whether it fits depends on the
width of the letters, and the letters change when the web font takes the place of the font of the device. On a
phone of 390 pixels the row had 18 pixels to spare with the web fonts; with a wider font of the device it broke into
two lines, and when the web fonts arrived the page moved up by 46 pixels (a layout shift of 0.13; the limit of the
browser check is 0.1). The check on GitHub found it; the same check on the Mac did not, because the fonts of the two
systems differ. Now each form has its own line at every width, as on a road sign of the country, so the number of
lines is the same before and after the fonts arrive. `tests/name-plate.test.ts` holds the rule in the two style
sheets. Rejected: `font-display: optional` (a first visit on a slow network would show Tifinagh in a font of the
device, and many devices have none); a row above a chosen width (it broke again in the two-column head at 1024
pixels with a wide font).

<!-- D43 to D47 are kept for the review fixes of Set 2, which land first. -->

**D47 · How many rulers, living people and word lists there must be is asked at launch, not in a test.**
Four tests of the engine held a floor of the sister museum: more than 250 rulers with a ruler after them, more than
1,000 people who may be living, the state of today on the page of the states, and a list of its own for five first
words of the Arabic place names. A floor is fullness (D24), so the four moved to point 9 of
`tools/check/launch.ts`; the tests keep the rule for each record. The floors are this museum's own, each from a
count of the groundwork lists (`index/must-not-miss/`, read on 26 December 2026): 41 steps, because the list of
the sultans of Morocco alone has 42 names; 800 living people, because 919 people of the list of 1,500 have no
year of death and a year of birth from 1915, the first year of the guard, and the rules may leave some of them
out; the Kingdom of Morocco (Wikidata Q1028); the words `oulad`, `ait`, `sidi`, `douar` and `ksar`. The set that
gathers the rulers and the people (Set 5) raises the two numbers to what it measures.

The first pictures (ten photographs of five coins) switched on five more tests of the same sort, and the same
rule sorted them. Point 7 of the launch check now asks that the index of the media lists every kind that the
smoke test of a deploy asks for (a 3D model, a film, a sound: Set 7 decides which of them this museum has, and
takes the others out of `MEDIA_KINDS`), that the review of the pictures has chosen lead pictures, and that the
list of the tile archives is in git. Point 10 asks that a text of the built site holds the word that the smoke
test looks up ("Atlas"). Two tests about the pictures of Wikimedia Commons wait for a picture of that source
(`waitForSource`), not for any picture. The floor of 250 English titles went without a successor: the test
beside it finds a caption in Dutch, French, German, Latin, Spanish, Portuguese or Italian by the common words of
the language. That is a word list, not a reader of every language: a caption in another language, or one with none
of the listed words, is found only by the eye of the picture review (Sets 7 and 14).

**D48 · A place carries the key of its province and of its region, and a land lists its provinces by key.**
The key is the Wikidata id of the unit (`x.prov`, `x.region`). `schema/lands.json` names the 75 provinces and
prefectures of the 14 lands by the same id, each with the label that the id has in the stored Wikidata; the places
tool stops when a label differs. A place takes the land of its province. So no tool compares names of units, which
are written in three languages and in many spellings. A place that the source ties to no province through its
chain of parents waits for the boundary shapes (Set 4). Reverse: the keys are in one field of the record.

**D49 · A commune that is a city or a town has that kind, and says in `x.commune` that it is a commune.**
In the source a town is often one entity for the town and for its commune. A visitor looks for "the town of
Sefrou", so the kind is `city` or `town`, and the page of the province still lists it among its communes (the
templates ask `x.commune`). A rural commune has the kind `commune`. A place whose name says what it is ("Medina
of", "Mellah of", "Kasbah of") takes that kind where the source says only "settlement" or "neighborhood".

**D50 · French and Spanish letters stay in a name. Only a scholar's transliteration is made plain.**
The engine took a circumflex or an acute on a place name for a mark of transliteration and removed it. Morocco's
own lists write "Laâyoune", "Drâa-Tafilalet", "Tétouan" with them. They stay. The long vowels, the points below a
letter and the two breathings of a transliteration are still made plain, and the scholar's form stays among the
names. `tests/plain-names.test.ts` holds both.

**D51 · The line under the name of a place is built from statements.**
"City in Fez Prefecture." "Rural commune in Sefrou Province." "Province of Morocco's administrative division, in
the region of Fès-Meknès." Each word comes from a typed statement of the source: the kind and the unit that holds
the place. The description of Wikidata is never the line (target T7: no raw description as the opening of a page).
A written account replaces the line when a set writes one.

**D52 · The small map starts from the ground and has no boundary line.**
The locator on a record page is one drawing for the whole site (`site/static/map-land.svg`): all the land of the
frame as one shape, the ground above 500, 1,000, 2,000 and 3,000 metres, and the rivers. A page adds its own mark:
a dot for a point, a ring for a wide place. The drawing holds no line between states or units, the template adds
none, and `tests/locator.test.ts` fails when one appears. The words under the map name the province or prefecture.
On a page that carries the standing note on Western Sahara they say "a unit of Morocco's administrative division",
which is what the unit is, and they say no more. The heights are from the Copernicus DEM (mean of each minute of
arc); the land and four rivers are from Natural Earth. More rivers (Draa, Tensift, Ziz) need OpenStreetMap and
come with the atlas. The sister museum highlights the governorate as a shape; here the land of a place is said by
the tile and the name of the land at the top of the page, and no shape of a unit is drawn. Reverse: one template.

**D53 · The frame of the maps and the parallel of the standing note are tools, not borders.**
`tools/ingest/lib/frame.ts` holds a frame in degrees (17.6 to 0.6 west, 20.4 to 36.6 north). It is used to draw
and to find a position with latitude and longitude in the wrong order; a tool stops on such a position. The same
file holds one parallel, 27°40′ north. A place that the sources put south of it gets the flag `western-sahara`,
and the flag puts the standing note on its page. The flag is a switch for the note and states nothing about the
ground. The sourced note (Set 11) names the parallel with its source and its date.

**D54 · "Public domain" on the word of a holder alone is read and cited, not copied.**
Arabic Collections Online states that the books it shows are in the public domain in their countries of
publication. 281 of its 447 volumes in the library were printed after 1930 or have no known year, some as late as
the 1950s. The museum copies text only from a source whose status it can state itself (rule 4 of the commission),
and its own measure for a book is the year of print (before 1931, the rule of the harvest lists). So such a volume
gets the class `stated-pd`: read and cite, copy nothing; the holder's statement and the year stay in `x.basis`, and
the page says "Public domain, as its holder states". A volume printed in or before 1930 stays `pd`: two grounds
agree. A book that a harvest list names keeps the status that a person gave it. The class `morocco-pd` set the
example: it also is public domain by a statement that the museum has not checked for other countries, and it is not
copied either. `tests/library-morocco.test.ts` holds the rule.
(Since 26 December 2026 the rule is a promotion and not a demotion. The statement of a holder is read as `stated-pd`, by a
row of `schema/licence-statements.json`. A latest possible year of print of 1930 or earlier (D66) makes the book `pd`. After
1930, or without a known year, it stays `stated-pd`. So a book whose year nobody reads is closed. No record changed its class.)

**D55 · The working copy for the daily work is on the internal disk. The image on the drive keeps the main clone.**
The build image lies on the shared drive. On 26 December 2026 the test suite took 183 to 463 s on the image (five
runs) and 5 s in a working copy on the internal disk; a build of the thin slice took 165 to 586 s on the image, and
a build of nearly twice the pages 1.2 to 1.9 s on the internal disk. The checks did not change; only the place of
the files did. So a set is made in
a git worktree under the session's scratch folder, with its own `node_modules` (`npm ci`, 2 s) and `dist/` beside
it. The scratch folder can be cleared by a restart, so the branch is committed and pushed after every step that
passes. The main clone, the harvest, the work folder (`$MUSEUM_WORK`) and everything large stay on the drive. The
lesson `a-shared-disk-stalls-without-warning` holds the measurements.

**D56 · The list of the census is the spine of the places. An entity is joined to a unit by two witnesses.**
Target T2 asks for every region, province, prefecture and commune. The stored Wikidata has entities for most of
them, and also two entities for some, none for one, wrong parents and wrong points. The list of the census of 2024
is the official list, it is complete, it adds up, and its terms allow reuse. So a unit has a record because the
list names it, and Wikidata adds what it knows. An entity is joined only by the unit above and the name, or the
unit above and the count of 2024. Rejected: the dataset `morocco-administrative-divisions` on the drive as the
spine (its flat file has 10 regions and 69 provinces, not 12 and 75); the Wikidata types as the list (1,499
entities carry one or more of the three commune types, for 1,503 communes, and not one for each). `docs/engineering/05-ingest.md`, section 7.

**D57 · The census code in OpenStreetMap is a third witness, and the seat of a commune is its point when the entity disagrees.**
The boundary relations of OpenStreetMap carry the code of the census (`ref:MA:HCP`) and name the seat of the
unit. For 65 communes the point of the entity lay more than 10 km from the seat that has the commune's code, one
of them 529 km away; no check of the museum could see that, because each wrong point lay inside the frame and on
no other record. The rule: the point of the entity within 10 km of the seat (most points are the seat itself: the
median distance is 0), else the seat, with OpenStreetMap as the source of the position. The code alone joins
nothing; a second witness must agree. OpenStreetMap is under ODbL 1.0: a record that takes its position from it
names it, and the open data page (Set 13) must say which parts of the records are under that licence.
After the fresh review (26 December 2026): of several points of an entity the one nearest to the seat is taken, and a
point that lies nearer to the seat of another commune is not kept. The seat is now the position of 59 communes instead of
the 65 above: 40 with a point more than 10 km away, 19 with a point at another commune's seat. A region, a province and
a prefecture stand at their seat whenever a seat is known (86 of 87); the point of the entity is used only for Al Haouz,
which has no known seat. The point of Aousserd Province lay 347 km from Aousserd, beside La Güera.

**D58 · City, town and commune are the museum's words, and the census decides them.**
A city is an urban commune with 50,000 people or more in the census of 2024, or a commune divided into
arrondissements. A town is another urban commune. A rural commune is a commune. The number 50,000 is the museum's
own line; it is written here so that nobody takes it for a term of the census. The types of the source called a
commune of 1,019 people a city. A commune whose count the census did not collect itself (four in the south) stays
a commune.
After the fresh review (26 December 2026): "urban" was read from the code "in no cercle", and 21 rural communes were
called cities and towns. The list of the douars decides it now, and the urban population that the list states for each
province proves it, for all 75. The counts are 81 cities, 139 towns and 1,283 other communes (before: 94, 147 and
1,262). A place that is no unit of the census is called neither a city nor a town; the class
place has the kind "archaeological site" for one that its source types so.

**D59 · A Latin form stands beside an Arabic name only when it reads that name.**
The census gives each unit a French and an Arabic name. For 1,626 of 1,631 units the French name is the Arabic
name in Latin letters, and the name plate shows it as the Latin form (rule 5c of the commission: a transliteration
beside the Arabic). For five it is another name or a translation (Casablanca, Oriental). The tool compares the
consonants of the two names in wide classes and leaves the Latin form out when they do not agree. The museum
still does not make a transliteration of its own.
After the fresh review (26 December 2026): the same comparison holds for the label of a unit (7 labels were the name of
another place, or carried words of the source) and for its Tifinagh name. A Tifinagh form that agrees with no name of
the place is not shown, and a form keeps the language that its source gives. 1,012 units have one (before: 1,131).

**D60 · A unit that holds a place south of the parallel carries the standing note, and the note names the part.**
D53 decided the note by the point of a record. A wide unit is not its point: Assa-Zag Province has its point
north of 27°40′ and the commune of Mahbes south of it; Tarfaya Province has Daoura and El Hagounia south of it.
The fresh review of Set 3 asked about the first, and the communes of Set 4 showed both. So a place that holds a
place with the flag takes the flag too, to any depth (`flagHolders` in `tools/ingest/lib/frame.ts`): two
provinces and the region of Guelmim-Oued Noun. The note on such a page begins with a line that states the
museum's rule and no more: "This note stands on the page of every place south of the parallel of 27°40′ north. A
part of Assa-Zag Province lies there: Mahbes. The other part lies north of the parallel." The line gives no name
to the ground and no verdict; the sourced note of Set 11 names the parallel with its source and its date. The
check `territory` now also fails when a place holds a flagged place and has not the flag.
After the fresh review (26 December 2026): the check also looks in the other direction. A point south of the parallel
needs the flag, and a page without the flag carries no note. The line of a place with the flag names "Morocco's
administrative division of 2015", because the line travels without the note.

**D61 · A date that the source knows to the decade stays a decade, and a second value of the source stands in the note.**
(The numbers D55 to D60 are the decisions of Set 4, written on its branch on the same day.) The tool reads a
coarse date of Wikidata with the other values and the qualifiers of the same statement: one exact year inside the
range is the date; an earliest and a latest date make "about" with a note; else the date stays coarse. The page
writes "the 1380s", never "c. 1380". An exact date keeps a note "the source also gives …" when the source holds a
second value in another year, or in another month of the same year; the check of lives reads that note. The
museum does not choose between two values of one source: the preferred one is the date, the other is shown.

**D62 · The steps "Earlier" and "Later" between rulers follow the rules, not the persons.**
A person can rule twice. The line of a state is the list of its rules in their order; the step back from a ruler
is the person of the rule before his first rule, and the step on is the person of the rule after his last rule.
For a ruler with one rule the two steps lead back to each other; for a ruler with two they need not. A test holds
that no step contradicts a `successor_of` of the source.

**D63 · A host that says no in its robots.txt is closed for everything, and a host that names an agent of Claude has said no to this harvest.**
On 26 December 2026 the founder read two robots.txt files again and wrote to the builder. numismatics.org (the
American Numismatic Society) says `User-agent: ClaudeBot` and `Disallow: /` for the whole site. ids.si.edu (the
host of the Smithsonian's pictures) allows the search engines that it names and ends with `User-agent: *` and
`Disallow: /`. The builder read both files again on the same day and found the same. The groundwork had gathered
from both hosts under the harvest's own name. An AI agent runs this harvest, so a site that names ClaudeBot has
said no to it under any name. What follows from that:

1. The five coins of the Society, their ten photographs, the record of the holder, the source `source/ans-mantis`
   and the tool that read them were taken out of Set 3 before it merged. The museum has no object and no picture
   until Set 7 takes them from holders whose hosts allow it.
2. Both hosts are rows of `schema/closed-sites.json`. One module reads the list (`tools/ingest/lib/closed.ts`).
3. The reader of the harvest manifest leaves out every file whose line names a closed host (`manifestFor`,
   `closedPaths`). The list of pictures for the media tools does the same, and it no longer lists the folders of
   the Society, of the Smithsonian and of the Wellcome Collection (a row of the list since the sister museum).
4. The check `closed` reads every record, every source and holder, every list of the schema and every line of
   the picture index, and fails on the name of a closed host, as an address or as a bare name. The sister
   museum's exception for a data file with an open licence is gone: the site said no to the program that would
   fetch the file. Records copied from islam.museum stay outside the check, as before.
5. The open data of the Smithsonian on its Open Access bucket (another host) may be used, without pictures.
6. The harvest helper of this repository (`scripts/common.py`) refuses a request to a closed host before it
   sends anything, and the harvest script of the Society is gone from the repository.
7. The licences page and the method page name the Society, if at all, by a link only.

The manifest of the groundwork folder is not changed by this museum: the groundwork session marks those lines as
withdrawn there. The files stay on the drive and are not read.

**D64 · The units of OpenStreetMap come through the Overpass API, with one query by the census tag. The Geofabrik extract is not read.**
The third witness of the places (D57) needs the boundary relations of OpenStreetMap that carry the code of the
census. Set 4 first read them from the extract of Geofabrik on the harvest drive. The robots.txt of
download.geofabrik.de says `Disallow: *.osm.pbf` for all robots except `pyosmium`, and a file path that robots.txt
closes is closed (D63 and the table of hosts in `05-ingest.md`). The Overpass API gives the same relations. It is a
published API with a usage policy for programs, and the builder reads that as an invitation. Its robots.txt, read on
26 December 2026, names no agent of Claude; it says `Disallow: /api/` for all robots, and the query goes to a path
under `/api/`. What follows from that:

1. `tools/ingest/osm_admin_fetch.py` sends one query, under the harvest's own name. The query selects by the tag
   `ref:MA:HCP` and names no area, so no boundary of a country decides what is found. The tool tries three times at
   most, waits 60 seconds or more between two tries, and does not ask again when it has an answer.
2. The answer is stored in the work folder as it came, with its query, the time of the fetch, the time of the
   OpenStreetMap data, its size, its sha256 and the licence (ODbL 1.0). A line with the same facts waits for the
   manifest of the harvest.
3. `tools/ingest/osm_admin_export.py` reads the stored answer only. It does not open the extract, and it does not
   need osmium. The extract stays on the drive and is not read.
4. The units of the answer were compared with the units of the extract: 1,656 relations in both, and no line
   differs. No record of a place changed.
5. The founder was asked whether the letter of robots.txt binds a published API too (`plan.md`, section 5). If he
   decides that it does, this witness is taken out again, with every position and seat that came from it.

**D65 · A citation with a hint of two or more parts is checked by the hint, on the cited page alone.**
The accounts are English. Most sources are French or Arabic. A date of the Hijra in the source is a Gregorian
date in the sentence, and a name has another spelling there. So the terms of a sentence are often not on the page
that supports it. The writer gives a hint for that: words of the source itself, as they stand in the passage.
The fresh review of Set 3 found that a citation could pass on a neighbour page. The rule now:

1. Only the cited page verifies. A pass on the page before or after is the status `neighbour-page`, which fails.
2. A hint with two or more parts, each with a strong word, decides: every part is on the cited page. The result
   says `by: hint`.
3. A hint with one part adds proof: every part is on the cited page, and the quota of the terms holds.
4. Without a hint the quota of the terms decides (`by: terms`). Small numbers alone prove nothing.
5. The checker proves that the words are on the page. It does not prove that the page says what the sentence
   says. That is the work of a reader: before a set of accounts merges, a fresh reader reads a sample of its
   citations against the text of the pages. The method page says both things.

**D66 · D54 amended: the year that decides is the latest possible year of print.**
The catalogue of a library gives a date in many forms: one year, two years, a year with a question mark, an open
date ("1930-"), a year of the Hijra alone, or none. For the class of a book that is "public domain" on the word
of its holder (D54), the year that decides is the latest possible year of print of every cited volume. An open
date, a year with a question mark, a year of the Hijra alone and no date are not a known year, and the book is
`stated-pd`: it is read and cited and not copied. After the repairs of the review, 28 books moved from `pd` to
`stated-pd` by this rule. The rule errs to the careful side on purpose.

**D67 · Positions stand in a card under the names of their holders; three checks guard the museum's own voice.**
(The numbers D64 to D66 are on other branches.) On some matters the parties hold positions that exclude each other. An
account in one voice would have to choose, or would hide that there is a choice. So the museum shows the positions
side by side, and a program holds the rules that a tired writer forgets. The frames are in
`docs/editorial/frames.md`; the code is in `17-perspectives.md`.

1. A card has two or more views. Each has a label, a holder, a date, a text with citations, and its own terms.
2. The room is equal: the longest view has at most 1.5 times the words of the shortest. The order is stated: the
   alphabet of the holders, or the founder's order for matters of faith.
3. The museum gives no verdict and adds nothing after the card. What a body decided stands as the record, with its day.
4. A record with the flag `contested` has a card or a link to a story that has one (check `perspectives`).
5. The museum's own voice uses no word of the list `never` in `schema/voice.json` (check `voice`). The words may stand
   in quotation marks, in a title and in a view.
6. A page of painful history says so in one line before its account and has no picture as its preview card (check
   `care`).

Set aside: cards inside the Markdown of an account, because a program could not hold the rules of each field. To
reverse: take the files `*.views.json` away; no other page depends on them.

**D68 · The atlas draws terrain and the museum's points; an overlay needs a source and a date, and version 1 has none.**
The commission says that a map starts from the terrain and the settlements, and that a boundary carries its source and
its date. The atlas is where a visitor would look for a border first. What follows from that:

1. The page is `/land/atlas/`. Without scripts it is the list of the 14 lands and the 12 regions, each with a small
   still map. With scripts it is Leaflet over the museum's own picture of the land, read in parts from two PMTiles
   archives, one for each theme. Every file comes from this site.
2. The picture is drawn from two sources only: the heights of the Copernicus DEM GLO-30 and the land cover of ESA
   WorldCover 2021. It holds the shading of the hills, five kinds of ground, and water. The ground on both sides of
   every border in the frame is drawn in one way. The coast is the water of WorldCover, not a line of a data set.
3. The picture holds no name, no road and no line. The names are text over it, in the colour of the text of the page.
4. The rivers are a layer of their own, with their own file, source and credit, never a part of the picture of the
   land. Version 1 draws the named rivers of Natural Earth 1:10m (`data/_atlas/rivers.json`): the Moulouya, the Oum
   Er-Rbia, the Sebou and the Sous. The other five great rivers are rows of `schema/gaps.json` until an open source is
   found, and the page says that it shows some of the great rivers, not all. The file of OpenStreetMap rivers was cut
   from the Geofabrik extract (D64) and is withdrawn. No river is drawn by hand.
5. An overlay is a line that a visitor can switch on. `schema/map-overlays.json` lists them. Each needs a source with
   its address, and a date; without them the build stops. It is off when the page opens. The legend shows the source
   and the date beside the switch, with the sentence "The line is the source’s. The museum draws no border of its
   own." Version 1 has no overlay.
6. The points are the records with a position, in one file for each land. Below zoom 8 the page asks for the best-known
   points only, and for the land that the visitor chose. A place in Western Sahara opens with the line of the standing
   note that its page shows.
7. A name of an archive never means other bytes. The name ends with its edition: `limewash-proof-4.pmtiles` now, and
   another edition for the full build.
8. The box of the map has the shape of the frame of D53 in Web Mercator, computed in the code. The first view fills it, and
   no visitor moves or zooms out past it: a map with empty ground around it reads as a map that failed to load. North of
   36 degrees, where the sources of the picture end, the plain land of Natural Earth goes on under the tiles to the edge.
   Without scripts the same box shows a still picture of the whole frame.
9. The heights are under the programme's own licence, which has a class of its own, `copernicus-dem`. Its credit
   (Article 6(b)) and its notice (6(c)) are fixed words. They are copied from the file of the licence into
   `tests/fixtures/copernicus-dem-licence.json`, and a test holds every place that prints them to that copy.

**D69 · The harvest helper reads the robots.txt of every address before it asks for it.**
A list of closed hosts knows only the sites that someone has read. A model of phase B must not need judgment to
fetch. So `scripts/common.py` decides, before each request and each redirect:

1. A closed host is refused (D63).
2. An API that its operator publishes for programs may be asked, by one host and path prefix
   (`schema/api-roads.json`; the question of D63 to the founder stays open). The check `closed` reads the list.
3. Else the robots.txt of the host must let `*`, the name that the script sends and the agents of Claude fetch
   the address. A robots.txt that cannot be read closes the host for the run. A missing one (404, 410) closes
   nothing.

A single page opened only to be cited counts too: `python3 -I tools/lib/guard.py --may-fetch <url>` answers first.
No script has a road of its own around the guard, and no harvest list names a closed host.

**D70 · An official document is a source with pages: the documents shelf.**
(The numbers D67 to D69 are left free on this branch.) The accounts of the present time name the positions of
parties and the record of international bodies. Such a sentence must be cited to the document itself, and not to a
newspaper or an encyclopedia that speaks of it. The citation must be checked like a page of a book. So:

1. `schema/documents.json` lists the documents. Each is a record `source/<slug>` of the kind `document`.
   (D75 added the kinds `article`, `official-text` and `dataset`, each with the class of its own licence.)
2. The files and the text of their pages stay on the harvest drive. (Since D75 the museum writes nothing there: the
   page texts that it makes lie in `$MUSEUM_WORK/documents-pages/`.) An index of their own has the tables of the
   library index, so one checker reads both. The rules of D65 hold without a change.
3. The class `official-cite` lets the museum cite a document and quote one short phrase under the name of its author.
   The museum mirrors nothing: the link of a citation leads to the site of the publisher.
4. A document says what its author says. Where parties disagree, the account names the party or the body with the
   sentence, and the checker cannot judge that.

Set aside: a citation of the web address alone, which nobody can check when the page changes; and the documents in the
index of the library, which is built from the harvest of the books and would have to be built again for each report.
To reverse it: take out the list, the records and the class, and cite no document by its page.

**D73 · A record of islam.museum stands here unchanged, labelled and linked; this museum adds, and never edits.**
Two museums that change each other's words end with two versions of one life, and nobody knows which is right. So:

1. The label, the names, the dates, the text and the links of the record are what islam.museum has, at the commit that
   `$MUSEUM_WORK/im/meta.json` names. The record has `own: "im"`, its address there as the first source, and the page
   says "Kept by islam.museum" in its head. A mistake is put right at islam.museum, and the next copy brings it.
2. No tool edits the record: `recordLine` sets only the form of a line, and `retidy.ts`, `schema/record-fixes.json` and
   the name guard pass it by. The check `im` compares each record with the copy when the work folder is there.
3. One thing has one record. The same Wikidata id joins a state, a place or a building. A person is joined only when the
   years and the descriptions do not contradict each other either; without the id, both years of life must be the same
   and the names agree. Else there are two records, and the run names the pair.
4. This museum adds the chapter, the tie, names, links and dates that islam.museum does not have. An addition that would
   contradict (a second place of birth) is not made. Each addition has its own source, and `x.joined` lists it.
5. A link to a record that this museum does not have is a fact with the label of that record, and not a link.
6. Only a published record is copied. A draft of islam.museum is not finished, and a copy of it would publish it here
   as if it were. This follows the rule of `schema/im-more.json`. The run lists the drafts it left out.
7. The hard block reads the whole record first. A record whose text has words of the Qur'an typed out is left out.
8. A source that only people who may be living cite stands here with its label, its address and its date, and without the text and
   the line that islam.museum wrote about it (`quietSources` in `tools/ingest/lib/im.ts`). Those texts tell what the page says of
   the faith, the family and the quarrels of the person, and frame 7 leaves that out. This is the one place where a copy says less
   than its original; it never says anything else.
9. Point 6 is about the records that the museum tells of. A source that a published record cites comes with it, also when
   islam.museum has not published the page of that source: a fact without its source would be worse.

**D76 · The repairs of two pull requests of the sister museum, compared with this museum.**
(The numbers D71 to D75 are left free on this branch.) The founder asked whether this museum holds the repairs of
Egypt's pull requests 42 and 43 as a whole. Both were read beside the code of this museum.

1. **Old files at the edge (pull request 42).** This museum had the repair already (D14): the time in each edge copy,
   the age that the Worker judges by the kind of the file, the comparison of the stylesheets and scripts after a
   deploy, the `HEAD` that tells an old bucket from an old edge, and `announce_all`. One gap was found, and the sister
   museum has it too: the comparison read only `.css` and `.js` files under `assets/`. A script in another folder, or
   one with the ending `.mjs`, would have been left out without a word. The build of today has no such file. The
   smoke test now takes every stylesheet and script of the manifest, and a test makes five files old, one at a time.
2. **The ring of the focus (pull request 43).** This museum had the fault: the button covered the right side of the
   ring around the search field, in the header, on the search page and in "Find your place". The part with the focus
   is now lifted above its neighbour (`.find :focus-visible`). The browser check reads the ring from a picture of the
   screen, in both themes and in Room mode. It found the fault 16 times on the build without the rule.

Set aside: a check that compares only the stacking order of the two parts, because it cannot see another cause, such
as a parent that cuts the ring off. To reverse it: take out the rule and `lookAtRings` in `tools/check/browser.ts`.

**D71 · Objects come from open holders, one tool for each; a tie to Morocco decides; a picture is reviewed before any card.**
(The numbers D72 to D75 are left free on this branch.) The museum had no object and no picture since D63. They come
back with the first holder whose road is open, the Metropolitan Museum of Art. The rules hold for every holder:

1. One tool for each holder (`tools/ingest/objects/<holder>.ts`), over one library (`lib.ts`). `SOURCES` in `run.ts`
   names the holders. A holder is a row of `schema/holders.json`, with its licence statement as the manifest gives it.
2. An object enters by a tie to Morocco and by nothing else. Five rules, in this order: a field of the place of the
   object (`a`); its state or dynasty (`b`); its maker (`c`); the title of a picture (`d`); the culture, when the holder
   names no place and writes "Moroccan" and no more (`e`). Tie `e` says whose word it is ("The Metropolitan Museum of Art
   gives its culture as Moroccan") and makes no edge to a place. The words are data (`schema/ties.json`, `objects`).
   An object with no tie is counted and left out. The page prints the tie. A search word of the harvest is no tie.
3. A tie line is the statement of the holder in the words of the holder, with its doubt; the museum adds no certainty.
   "Possibly", "probably", "attributed" and "or" stay in the line, and the doubt is on the edge. "From" is no findspot: the
   line is "The Met gives its place as from …" and the edge is `related_to`. Alternatives stand in full and make no edge.
   Where the culture speaks against the country, the line gives both, and nothing is "made in" the country. An object whose
   only tie is a doubted culture leaves, with a row in `schema/gaps.json`. The years of the holder decide the date; its
   words are printed. A printer or a publisher is no maker.
4. A picture needs its line in the harvest manifest: the licence, the hash and the day. Without the line, no record.
5. A person looks at every picture, and one line for each says what it shows (`schema/media-review/<holder>.json`).
   The line says `ok`, `veil` (human remains: behind the notice) or `hide` (no record of the picture). It is the
   alternative text. A picture without a line gets no record and enters no pack, and no
   preview card is made without a line `ok`; the check `reviewed` is the second guard.
6. Arabic writing on an object that nobody of the museum has read is `hide`, because it may be the text of the Qur'an.
   A page of ornament at the front of a Qur'an shows no text and is `ok`; the alternative text describes the ornament and
   types no word of the text. A demeaning caricature, a staged "type" photograph of a person, a
   printed card of a series of "types", nations or "natives in costume", or a picture whose caption
   in the source uses a slur is `hide` until an account frames it. `picture-review.md` lists each hidden picture.
   Changed on 26 December 2026: work order 12, rules 4 to 6, is the rule on writing and on persons. Writing on a building, a gate, a
   tile panel in its place or a coin is shown and described as "Arabic writing". An object or a manuscript is shown when its holder
   says what the writing is. What stays `hide` is a leaf or an object whose whole subject is the writing, where the holder does not
   say what it is. A costume study and a studio photograph of an unnamed sitter are `hide` too.
7. The museum holds pictures only: `MEDIA_KINDS` is empty. The set that brings a film, a sound or a 3D model names it.
8. A monument that the rules do not reach can be taken by name (`schema/listed-monuments.json`), with its source. The
   first is Jebel Irhoud, whose picture proves the notice for human remains.

Item 2 extended on the same day (order 10, rule 14). The ruler or the state in whose name a coin was struck is a firm tie,
like a maker, and it is tie `c` too. The holder's field for the authority decides, never the person whom the coin shows, and the ruler
or the state must have a record, found by its Wikidata id. The line is "Issued by …; struck at …", with the mint in the
words of the holder and with the holder's doubt. The mint makes no edge to a place. No object gained a tie on that day: the only
coins of the harvest with such a field are the eight denarii of Juba II in Berlin, and Juba II has no record yet. With that record
all eight are tied. The holder also gives their findspot, Banasa in Morocco: a tool that reads that field ties them by rule
`a` already, which comes first.

Set aside: every object that the holder's search gives for "Morocco" or "Fez" (most of the 625: fezzes, shoes of
morocco leather, objects of other countries); a review by samples; cards for all pictures, looked at later.

**D72 · Events, groups, works and topics: what brings a record in, the tie, and the floor of a page.**

1. *What brings a record in.* An event of ten kinds (battle, siege, war, treaty, rising, congress, earthquake, epidemic, famine,
   law) with a place of the museum, a state of the museum that took part, or a row of `schema/ties.json`. A group of history (tribe,
   confederation, people, Sufi order, community, family) with a seat, an origin or a home in a place of the museum. A
   work whose author or subject is a record. A topic, a ruling house and a law only from a list (`schema/topics.json`,
   `groups.json`, `works.json`). "Country: Morocco" alone is no tie. Elections, protests, summits, censuses, accidents and the groups of
   the present are counted and left out. The rules are in `tools/ingest/lib/wd-slice.ts`, each with a test.
   Added on 26 December 2026: a political party founded before 1956 is a group of history and is admitted by its founding year
   in the source. This is the one exception that order 06, rule 10, names. A party without a founding year, or founded in 1956
   or later, stays out. A date is judged by the latest year that it can mean: a decade or a century by its last year, and
   "about 1955" by its decade. The sentence prints the date only as exactly as the source gives it. No party is left out by
   name.
2. *The line and the clause.* Both are built from statements. "Between A and B" is written only when the source puts the two
   on opposite sides; for two participants without sides the line says that both took part. A party without a name in the stored copy is a fact of the page: "one more party, for which the
   museum's copy of the source has no name". It is never guessed. On contested ground the page names both sides or none:
   the check `territory` fails for an event of Western Sahara that names one side alone, or that lacks the flag of its war.
3. *The tie.* A person, object, monument, event, work or group that lies in no place of the museum has the field `tie`. The check
   `ties` fails without it.
4. *The floor.* A page needs a name in English and a line; a stated tie, its own or that of a record that it links to; and an account, a picture,
   three facts or links of different kinds, or for a place its position. A clause of a tie or a text of islam.museum counts as the
   line. A chapter that was worked out from the date alone is no tie and no kind of link. The country of a topic is its tie, because the
   list of the topics is chosen by hand. A state is outside the floor for the same reason. The one function of the rule is
   `site/lib/floor.ts` (D77, item 1).
5. *The row.* Below the floor a record is a row in the part "Also recorded here" on the page of its parent, else on the list
   of its class, with its name, its line and its sources. The row has an anchor. A name in a text that would lead to such a record
   stands without a link. The check is `floor`. (An earlier form of this set linked to the row, and decided the floor in a second function.)
6. *The measure.* `derived/coverage.json` is the only place of the numbers. The check `coverage` compares it with the records. What is short
   of T4 and T5 is a point of the launch check, not a failure. The build writes the file, and git does not hold it (D77, item 2).
7. *What must not be missed.* `tools/ingest/must.ts` asks of each item of the seven lists whether its entity has a tie. The due items
   are in `schema/must.json`, the others in `schema/gaps.json` with a reason. A due item without a record is a point of the launch check.
   A row by hand takes no item off that list, and an item that would leave it with no record and no row stops the tool.
8. *The chapter of a person who held an office* is the chapter of the office. "Ten years before the death" had put the first
   Idrisid before the Idrisids; that rule stands for a person without an office.
9. *A year of the lists of the rulers is the year of the commit*, not that of the build (check `deterministic`).

Set aside: a flag `below-floor` in the data, which goes stale with the first account (the check `floor` refuses it); a page for every record; a tie by the country alone;
the due items as a failure of `npm run check`, which would be red until the museum is full.

**D75 · Every import is by manifest, and can be repeated.**
(It stands after D76 because it was written later; the number D74 is left free.) The
ground work finds, downloads and reads every source. The museum builds the records. Between the two stands one thing:
the line that the ground work writes for each file that it has finished. So:

1. **One reader.** `liveLines(prefixes)` of `tools/ingest/lib/manifest.ts`, and the same function in
   `tools/ingest/lib/manifest.py`, read every file `manifests/harvest_manifest*.jsonl` of `MUSEUM_RAW` in the order of
   their names, except `harvest_manifest.classified.jsonl`, which is an older copy of the big file. For one
   `local_path` the line with the latest `timestamp_utc` stands, in whatever file it is. No older line undoes a
   withdrawal; without a time, or with the same time, the withdrawal stands.
2. **A live line** has a `sha256` and a size above 0. It is not withdrawn: not by `"withdrawn": true`, not by the class
   or the status `withdrawn`, in any spelling, and its path does not stand in `manifests/withdrawn.jsonl`. Its host is not closed
   (`schema/closed-sites.json`). The file that it was made from (`derived_from`, `cut_from`, `made_from`, or a path
   in its note) is live by the same rules, over any number of steps; a circle is not live. A copy (`copied_from`) follows
   its original too. Where that stands in the folder of another museum, its own line there decides, and a manifest that
   cannot be read makes the copy unfinished.
3. **No tool reads a manifest in another way, and no tool takes a file of the drive that has no live line.** A file
   without a finished line may still be arriving. An input that has no line by its nature stands in the list
   `noManifest` of `schema/imports.json` with its reason, and a test holds that list to its exact names.
4. **The list of what was imported.** Each ingest tool writes `data/_imports/<tool>.jsonl` when it ends: one line for
   each manifest line that it took, `{"p": local_path, "h": the first 16 signs of the sha256, "l": licence and rights,
   "c": license_class, "s": status, "t": timestamp_utc}`, sorted by `p`. An e-mail address in a licence is left out. The list is in git. It holds no original, and the build does not read it.
5. **The plan.** `npm run import:plan` compares the live lines with the lists. For each tool it prints how many lines
   are new, changed, withdrawn or gone, and unchanged, and which steps must run. Another licence, class or status on
   the same bytes is a change. It ends with the code 1 when something that was imported is withdrawn or gone, and writes
   `data/_imports/_state.json`, from which `check:launch` says without the drive whether a list is older than the newest
   manifest that the museum knows. `npm run import:new` runs those steps
   and every step after them, in the order of `schema/imports.json` and in no other. A new file that no row names gets
   the line "no tool": the work goes on, and the line goes into the pull request and into
   `docs/work-orders/QUESTIONS.md`, because a new source is the builder's decision.
6. **The licence class of a line** comes from its sentence (`normaliseLicence`). Restricting words are read first. Then a
   sentence is open only when the whole of it is the name or the address of one open licence, with its version and its port: one
   word more, and it gives no class. An honest sentence with more words (a credit, a note) opens when it was read: its
   exact text is a row of `schema/licence-statements.json` with who read it and when. A row without both
   opens nothing, and says why it waits or is refused. The grammar is never widened for one sentence.

   A row may hold `{ref}` in the place of an item's reference, so that the next map of a series needs no new row. The field
   `ref` of the row gives the shape: a fixed prefix, digits, hyphens, and one letter at the end at most, so that no word fits.
   All slots of a row take the same reference. A series whose references are mixed letters (Mendeley Data) has a row for each item.
   A statement with a mark that the eye does not see (a control of the writing direction, a joiner, a soft hyphen) is not open.
   A row may also give a class that nobody copies: `stated-pd` for the statement of a holder. The year of print
   of the record then decides (D54): the check `imports` reads such a line as `pd` for a record printed in 1930 or earlier, and
   as `stated-pd` for every other.

   When a line has a sentence, the sentence decides. If it is open neither by the grammar nor by a signed row, the line is
   not open, whatever `license_class` it carries. (Before 26 December 2026 the class of the line stood in that case, so
   "CC BY sauf images" on a line of the class `cc-by` was open.) A restricting word in the sentence, or a doubt ("copyright
   status unknown", "public domain?", "may be CC BY"), wins over an open class on the line, and the record is `read-only` until a person
   settles it; a sentence that nobody can read is `unknown`. (On that day no line changed by this.) Where only one of the two forbids copying, that one stands. Where both forbid it, the
   class of the line; where both allow it, the stricter: the same licence before the credit, the credit before nothing, and
   the sentence where they ask for the same. The report of the tool prints every difference. A line with a class and no
   sentence keeps its class; on that day all 1,402 such lines had the class `withdrawn`. "Licence Ouverte" is
   `open-attribution` and keeps its own name (until later on 26 December 2026 it was `cc-by`).
   A sentence that forbids copying is `read-only`, also where it opens something else (the figures of the census
   authority are CC BY, its documents are not). Documents of the United Nations that the ground work marks "read and cited" are `official-cite`.
7. **A withdrawn line takes its record with it.** The tools build from the live lines only, so a record whose only
   origin was withdrawn is written no more. Its address goes to the list `gone` of `schema/former.json` and is answered
   with 410 and a plain page, never with a redirect. A record that keeps another origin loses only what came from the
   withdrawn line.
8. **The check `imports`** needs no drive. It fails when a record of any class stands on a file that no list holds, when a
   list holds a file of a source that the museum does not take, and when the class of a source allows copying while the
   licence of its manifest line does not. It also fails when a record of a class that allows copying stands on no line, unless
   `schema/imports.json` links or settles the record in `records`; the class must then be the one of what it is linked to.
9. **No words of a source are in git.** The check `hygiene` refuses a page text under `data/`, `derived/` and `content/`, and
   a `.txt`, `.html`, `.xml` or `.wikitext` that is not named with its reason in `TEXT_OK`.
10. **The guard of the museum's own requests** is `tools/lib/guard.py`. The three tools that ask the network use it. `fetch-text.py` and
   `osm_admin_fetch.py` ask only when started with `--fetch`; `fetch-cited.py` has no such switch and asks unless `--plan` is given. No tool needs a copy of a ground-work script. A host without a robots.txt of its own passes only by a row with its
   reason (`hosts` in `schema/api-roads.json`): today `thumb.wikimedia.org`.

The museum imports at the start of phase B, after each answer of the ground work, and once more when the ground work says
that the harvest of Morocco is final. The launch needs that state and a plan with nothing new.

Set aside: a time stamp of the last run, which cannot say what changed or left; a listing of the folders of the drive,
which shows half a file as a file; and a file `schema/gone.json`, because `schema/former.json` had the list already.
To reverse it: let the tools list the folders again, and take out the lists, the plan and the check.

**D77 · The checks that the work orders rest on: a rule stops a commit, and what is not yet full is a point with a name.**
Many hands fill the museum now. After every piece of work
they run `npm run check`, which passes on a museum that is still being filled and fails on a fault. What is only not
yet full is a point of `npm run check:launch`, by name.

1. **A page (T6).** One function, `site/lib/floor.ts`, decides whether a record has a page; the generator, the graph
   and the check `floor` ask it. The rule is that of D72, item 4, which stands whole: a state is outside the floor, and a page needs a
   line of its own. This item says how the conditions are read. A monument whose one Latin name is French passes with the tag `fr`. The name of
   a place or a person is the same word in both languages, so its tag says nothing. The clause of a tie, an account or a text of islam.museum counts as the line
   where there is none; the raw description of a source is a fault beside any of them. The fact `note` and the land of a record are no kinds, and a chapter that a tool gave
   by any rule (`by`: a date, a founder, a state, a name) is none. A tie counts once, whichever of the two records states it. A fact or a tie that names no source does not
   count; it counts when one of its statements names one. A date without `s` counts where the record has one source, or where its
   chapter was worked out from the date of a source that it names (`by: "date"`, with `s`). A record below the floor is a row of its
   parent's page (D72, item 5), an entry of the search and a line of the open
   data; its address leads to the parent with 302, never 301, because the record may rise above the floor; and it is no node of the
   graph. No page links to it: a name in a text that would lead to it is printed without the link, and the check `floor` reads every link. A source always has its page, because
   a citation leads to it; the chapters, lands, doors and stories are the museum's own.
2. **What is written (T3 to T5).** The build measures the museum and writes `derived/coverage.json`, and the check `coverage` compares the file
   with the records: a record that changed after the build is found. So the check stands among those of the built site. A text under the
   floor of its kind is a fault, unless a row of `schema/gaps.json` gives the reason (12 words or more, and not those of another row) and three
   different places that were searched (a source record, a harvest of the manifests, or an address). Only the prose counts:
   no heading, no text for a picture, no card of the perspectives; two markers for one page of a source are one citation. `npm run coverage` writes the figures of the rows, and nobody else does. A chapter with such a row says
   on its page that the open sources carry fewer records for its time. The shares of T4 and the chapters without a row
   are launch points. An account is a text of the museum, or a text of islam.museum with the words of such a text.
3. **Figures (T19).** A page prints a figure about the museum by its key (`site/lib/claims.ts`), which marks the element. The
   build writes the keys to `derived/claims.json`, with the counts that each page states of its own lists, and the check
   `claims` compares pages, file and data. No number is typed into a function that prints a figure. A number in digits, or a
   number word above twelve, beside a noun of the museum's stock (the names of the classes and of the kinds among them) is a
   fault in every string and template and on every built page, in its text and its attributes; in the strings and templates
   so is a share of the stock ("half the records"). In the strings, the pages about the museum and the change log
   a number word from four to twelve beside the plural of such a noun is a fault too: "twelve books" is a count of the museum and goes through the claim
   helper, and no row excuses it. "Two records" and "three doors" are plain speech: a rule that asked for a row for them would teach the workers to add rows. A row of `schema/claims.json` holds a true fixed fact: it names the string or
   the page, and gives the source or the decision. The fourteen lands are one: `schema/lands.json` fixes them by design. On a page,
   the words of the prose and of the records are what their sources say. A text may type the number of the chapters, the lands, the
   quarters and the doors, and it is the number of the schema, and the two files that state the numbers for machines (`llms.txt`, the index of the open data) say what the records say.
4. **Scripts (T13).** On the built pages every run of Arabic, Tifinagh and Hebrew names its language and direction (`dir="rtl"` or `dir="ltr"`, never `auto`),
   is isolated from the words beside it (`<bdi>`, or a block of its own), has both brackets of a pair or none, and is in the subset typeface.
5. **Two builds (T17).** The check `deterministic`, the last of `npm run check`, builds the site once more in another time zone and
   compares every byte with `dist/`; it also refuses a clock and chance in the code of the generator. `npm run check:deterministic`
   builds twice, compares the files of `derived/` too and says where two files part. It is a step of `validate`.
6. **People without a date of death.** There is no number of them to reach (this replaces a floor of D47). Each has a
   source whose `kind` is an official text (`document`, `official-journal`, `treaty-collection`) or an academic study
   (`book`, `journal`, `article`, `thesis`, `encyclopedia`).
7. **First words.** A list of its own is asked for a word with which the names of 100 records or more begin.
   Items 6 and 7 replace two launch points of D47 on purpose, and no rule was lost: the quota of 800 people who may be living, because frame 7 gives a
   living person a page only for a public office, a published work or a record in sport or the arts, and a number to reach pulls the other way; and the fixed list of
   five first words, because the count of the records decides which word needs a list.
8. **`MIN_NODES`** of the sync workflow is 80 percent of the measured nodes, rounded down to a thousand, and never
   below 1,000. `npm run graph:min-nodes` prints it, and the launch check compares the two.
   **A first load has a floor of its own** (`refuseHalf` in `tools/graph/sync.ts`), because an empty database has nothing to lose
   and the least number alone would let half a graph in: the load holds every node and relationship that the plan counts from the
   records, and the files hold every record that git counts in the commit, or nothing is written. After the load the counts of the
   database are compared with the plan. A database without a revision, also after a load that broke off, is a first load. Every
   later run keeps the guard on what it removes (2 percent). Added on 26 December 2026.
9. **The Turns.** Since 1956 no Turn marks a land or a place of Western Sahara in any way: not as reached, in whole or in part,
   and not as a seat, a rise or a site. The map draws such a land hatched, "not drawn", and says so in its key and in its words,
   because an empty square would say that it was not held. The
   Turn of such a chapter shows the standing note, which links to the positions side by side.
10. **The launch.** `schema/standing.json` lists the resolutions of the Security Council on Western Sahara, read from the
    mission's own list. One that is newer than the newest on the shelf of documents is a point, and so are a reading older than
    90 days, an empty list, and a document of the Council on the shelf that is dated after the last change of the list
    (`list_updated`): the list may be behind, and somebody looks for a resolution of that meeting. When the minutes record
    the defeat of every draft, the review in `meetings` names the minutes, the video of the same meeting and the votes.
    That review answers the question for those two documents. A later document needs its own check. An older resolution
    that the shelf lacks is no point. A scan is seen when a row names its record, its volume, a day and what the title page says. A record made
    from Wikidata carries the hash of the stored description (`x.dh`), so the check `ledes` finds a copied line in CI too; it
    computes the hash again where the descriptions are stored, and elsewhere refuses one that is no hash of a description: one repeated
    character, or one that more than 20 records share, unless `schema/shared-descriptions.json` has its text. A record without the hash is a point.
11. **Sitemaps.** The page of a day without a record stays, open to every crawler, and no sitemap names it. It is the
    one exception, and no page gets `noindex`.
12. **Two forms of one check.** `floor`, `coverage`, `claims`, `scripts` and `deterministic` were written twice, for D72 and here. The joined
    check holds every rule of both; where the two contradict, the stricter one stands, unless a decision says otherwise in words. It is stricter
    than the form of D72 (a), than the first form of this decision (b), or than both (c) in these places:
    - `floor` (a): a fact, a link or a date counts only with a source, and the country of a topic is a tie only with one.
    - `floor` (a): a tie that both records state is one kind, not two.
    - `floor` (a): a position is something to see for a place alone.
    - `floor` (a): a picture counts only when the museum may show it, and a text of islam.museum only when it says more than the line.
    - `floor` (a): a chapter from a founder, a state or a name is no kind of link, as one from a date is none.
    - `floor` (a): a link in an account is no tie.
    - `floor` (a): the raw description of a source is a fault beside a tie or an account too.
    - `floor` (a): a holder stands under the floor.
    - `floor` (a): no page links to a record without a page, and the record is in the search and in the open data.
    - `floor` (b): a page needs a line of its own.
    - `floor` (b): a note and a land are no kinds, and `x.labelLang` is honoured.
    - `floor` (b): a row has its anchor, its parent is a place, a state, a person, a monument or a chapter, and no record has the flag `below-floor`.
    - `coverage` (a): a text meets the floor of its kind or has a row with the reason, and a short text of islam.museum is no account.
    - `coverage` (b): `derived/coverage.json` is compared with the records.
    - `coverage` (c): a harvest that a row names as searched has a live line, read by the one reader of the manifests (D75, item 3).
    - `claims` (a): templates and built pages are read, a mark is compared with the data, and a typed share of the stock is a fault.
    - `claims` (b): number words from four to twelve, wrong numbers of the fixed parts, `llms.txt` and the index of the open data.
    - `claims` (c): the change log is read for counts by both readers, and the method page must print every figure of the measure.
    - `scripts` (a): titles and attributes are read, square brackets too, and the tag of a Latin form is no tag of the script.
    - `scripts` (b): a direction in words for each script, and a `<bdi>` or a block of its own round a right-to-left run.
    - `scripts` (c): a `<bdi>` without `dir`, or with `auto`, is a fault inside a right-to-left block too.
    - `deterministic` (a): the second build runs in another time zone and with another locale.
    - `deterministic` (b): it is a check of `npm run check`, and the code of the generator reads no clock and no chance.
    - `check:launch` (a): a scan is seen by volume, with a day and words, and the picture of a door must be one that may be shown.
    - `check:launch` (b): every source that lists volumes is a scan, whichever tool made it.

Set aside: a floor that `npm run check` asks of a chapter, because no first commit could pass it; `has` typed by the
writer, because a typed figure is wrong after the next edit; the two derived files in git, because every commit would
change them. To reverse it: each rule is one file named above, and its check is one line of `tools/check/run.ts`.

**D78 · A production preview: the founder may show the unfinished museum on its own host, closed to search engines.**
On 26 December 2026 the founder asked for a first deploy to production, to test and review the progress. The
production workflow stops at the launch check until the museum is whole (D20, T20), and an open host is announced to
search engines. Asked which host, the founder chose a production preview. So:

1. A second workflow, `deploy-preview.yml` ("Deploy production preview"), is the production deploy with three
   differences. The launch check lists its open points in the run summary and does not stop the run. The site Worker
   is deployed with `workers/site/wrangler.preview.toml`, which is the production file with `ROBOTS = "noindex"`:
   every answer carries `X-Robots-Tag: noindex, nofollow` and `/robots.txt` closes the whole site. No IndexNow key
   is set and no page is announced.
2. `deploy.yml` is unchanged. The launch check still stops an open deploy. The museum opens with one run of
   "Deploy production" with `announce_all`, since no page was announced before.
3. The preview is a file and a workflow of its own, not an input of `deploy.yml` and not a value on a command line:
   what is deployed can then be read, and a test holds the whole difference. `tests/deploy/workflows.test.js` lists
   every line in which the two workflows differ and fails on a new one; `tests/deploy/guard.test.js` holds the two
   configuration files together, one line apart.
4. The preview and the production deploy share one queue, start from `main` only, and are for the owner or an admin.
   The rule of who starts a deploy does not change: the founder's word for each run.
5. A visitor who knows the address can read the preview. It says nothing that the museum does not hold: the method
   page gives the coverage, and every text carries its sources. The door on islam.museum is added only at the launch.
6. After the launch the preview workflow and its configuration file are removed (work order 25).

Amendment, 28 December 2026: the founder directed the museum fully open before the launch check passes — first
"no i want crawlers open for morocco", then, verbatim: "allow morocco musuem to be open for public and for
crawlers and for ai agents / make sitemaps make everything / do not worry about verification of sources". So:
the preview configuration carries `ROBOTS = "allow"` as in production, `/robots.txt` is the build's own (every
crawler welcome, AI crawlers included, sitemap advertised), answers carry `X-Robots-Tag: all`, and the sitemap
index, its children and `llms.txt` are published with the site. The launch check still counts and prints every
open point on every run — source verification among them — but the points no longer stop a deploy
(`tools/check/launch.ts` records the direction as `FOUNDER_OPENING`); no unverified claim is marked verified,
and the verify notes stay in the texts until the work is done. The preview still sets no IndexNow key and
announces no page; `deploy.yml` with `announce_all` remains the announced opening. The guard tests hold the two
configuration files identical in every non-comment line.

Set aside: an input `preview` on `deploy.yml` (one file, but the open and the closed deploy would differ by a
condition that no test can read as a whole); `wrangler deploy --var` (the value would stand nowhere); a banner on
every page (it changes every page, and every page would be uploaded again to take it away).

**D74 · The page types of the concept are complete; the head is final.**
The concept names what each kind of page holds. On 26 December 2026 the parts that were missing were built, so that the
work orders that follow fill pages and change no template. `20-page-types-built.md` lists each part with its code and an example.

1. **A part without a record is left out.** No page prints an empty part or "coming soon". Where no record exists yet, the part
   is tested on a fixture, and the list says so.
2. **The name plate** of a record is final: the English name, the names in other scripts, the kind and the time. A long name takes a smaller
   size by its length, set at build time. A source title in Arabic of more than forty signs stands in the size of the text and
   keeps the room of the lines that it needs with a wide font (`lengthClass` in `site/lib/plate.ts`), so the page does not move. It
   begins at the right edge of a plate of the full width. An empty line can stand under it; that is accepted.
3. **Neighbours are towns and villages.** A region, a province or a prefecture is never a neighbour and has none: no source of the
   museum lists which units touch, and a distance between two centres would not say it.
4. **A distance is "as the crow flies"** and is computed from two positions. A stop of a road without a position has no distance,
   and the line on the map breaks there. Straight lines join the stops, and the caption says that they do not show the road.
5. **The stretches of a road** are a field of their own, `stretches[]`, beside `stops[]`. How sure a stretch is stands in the word
   of its source. An end that names a record which is not there stops the build.
6. **A door has a show** from three examples with a picture. It uses the frame of the show of a story.
7. **A walk is a story whose parts are stops.** Each stop names a place or a monument. Without a picture of its own it shows the lead picture
   of that record. The museum has no walk yet, and this decision writes none.
8. **Deep time has a page and one scale.** On the scale each step of the same height is the same number of times older. An even scale
   would press the later chapter into a thin line at the top. Only sites with a date are marks; the others stand in the list.
   A date in thousands of years is printed with "about" or "c.", never as an exact year.
9. **A chapter without one leading power** has its places on the tile map, under a heading of its own. "Traces" is a word of deep time.
10. **"What to see" prints alone** only through its own address, `#see`. The rest of the page can still be printed.
    The standing note of a place in Western Sahara is printed with the list.
11. **The opening of a story has slides of its own,** cut by the build at the end of a paragraph. The number of slides is the same at every size.
12. **The atlas has no filter by chapter** in the first version.
13. **A vote is written by hand with its evidence.** A row of `derived/elections.json` has the id of its source, the place in it and the
    source's own words. The check `sources` refuses a row without them, and the page prints the source beside the vote.

Set aside: a row for "nothing here yet" in each part (it fills pages with the museum's own gaps); neighbours of a province by the
distance of the centres (it would state a border that no source gives); an even scale for deep time; a show for a door with one or two pictures;
a drawn course between two stops (a claim about the ground without a source). To reverse it: each part is one function
named in `20-page-types-built.md`, called once by the template of its page.

**D79 · The founder's three decisions of 26 December 2026 on the safety check, and what follows from them.**

Asked in the conversation, answered by the founder in the founder's own words, on 26 December 2026.

1. *The list stays public* ("Keep it public"). `tools/safety/blocked.ts` and its test stay in this repository, as in the
   shared engine. The check reads every tracked text file and exempts those two exact paths and nothing else. A failure
   prints the number of an entry and never a name.
2. *The history is rewritten* ("Rewrite history"). Rows of the museum's own files once named six entities that the hard
   block excludes. The rows are gone from `main`; the rewrite takes them out of every earlier commit of every branch and
   of the tag `media-packs`, keeps for each id the row that says "hard block" and nothing else, and force-pushes. Every
   commit hash changes. What GitHub still holds under `refs/pull/*` stays: the founder
   accepts it and has closed the matter. No session raises it again. A hash named in a document written before the rewrite is the old one.
   *Done on 26 December 2026*, in one push of 35 branches and the tag, all or nothing: 468 commits, no author, date or
   title changed, the files of `main` the same byte for byte. Every stored file, file name and commit message was then
   read against the list, the six ids and the private list of ids: nothing is left but the list, its test and one test
   row with an id. The same scan of the old history found the rows, so it can see them. The plan, the orders and the
   state list now name the new hashes. The live preview keeps its name: it was built from the commit `4416d80`, which is
   `a1dbb9f` in the new history. A clone or a branch from before the
   rewrite is never pushed again: it would bring the old rows back.
   *A second, small rewrite the same night*, at the founder's word ("rewrite the five ids"): a table of the museum's own had marked five ids of
   Wikidata as left out by the hard block, and one line of a test named one of them. The five rows and that line are out of every commit. 483
   commits before and after; no author, date or title changed; the files of `main` the same byte for byte; 15 branches moved in one push, and
   the release tag did not. The documents name the hashes after the second rewrite. A clone from before it is not pushed either.
3. *One book is allowed* ("allow the book"). One scholarly title in the library's lists only looks like a match. It is an
   exact exception: the full string as the lists give it, with who decided and when. The same words in any other string
   are refused. No document, message or commit of this museum writes those words; it is "the look-alike title".

What follows for phase B: a new exception is the founder's decision and no agent's; a hit of the check is repaired by
taking the text out, never by an exemption; a source that names a listed organisation on some pages (six reports of
the United Nations among the files for "Morocco today" do) is cited only from its other pages, and those pages are
never quoted.

Set aside: moving the list to a private place (the engine keeps it public, and a check that CI cannot read is no
check); leaving the history as it was (the names would stay one click away in a public repository).
