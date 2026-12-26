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

**D13 · Two themes: Limewash (light) and Night (dark), written once with `light-dark()`.**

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
Reason: Egypt's instance reached 85.4% of the relationship limit at 61.6% of the node limit. Villages, sources and
media are not loaded; the projection prints what it left out.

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
