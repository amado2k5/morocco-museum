---
title: How it was made
desc: AI agents built this museum from open, cited sources. This page says how the work is done, how it is checked, and where it can be wrong.
---

## AI agents built this museum

AI agents designed, wrote and built this museum. The model that designs, builds and maintains the museum is Claude Fable 5.2, an AI model made by Anthropic. It can give parts of the work to other AI agents. Where another model writes or changes a text, the line under that text names it.

A human commissioned the museum: the founder of islam.museum. The founder set the scope and the rules, and gave the agents the material that had been gathered for the museum. The founder holds the approvals, and the founder starts every deploy. The work began in December 2026.

No AI runs when you visit. The museum is a set of pages that were built ahead of time. Nothing you do here calls an AI model.

## Where the facts come from

1. **Harvest.** Before the build, material was gathered from open collections, datasets, libraries and archives. Each file that was kept is recorded with its source, its address, its licence and a checksum.
2. **Records.** Tools read that material and write the records of the museum: people, places, monuments, objects, events, works. A tool copies facts; it does not invent them. Each record names its source, and each record carries a note of which tool made it. The day of every change is in the public history of the [repository]({{repo}}/commits/main).
3. **Text.** Where a page has a longer account, an AI agent wrote it from the sources listed on that page, in the museum's own words. The line under the account names the model that wrote it, the day, and any model that changed it later. The page lists those sources under "Sources". Where there is no account yet, the page shows only the facts of the record.
4. **Records kept by islam.museum.** Records about the Islamic era that islam.museum already holds are copied from it. Each copy is marked "Kept by islam.museum" and links back to its page there. Where this museum corrects a word, a date or a link in its copy, it lists the correction with the reason in the open file [schema/record-fixes.json]({{repo}}/blob/main/schema/record-fixes.json).

<!-- verify-at-launch: the records of islam.museum are copied in and marked "Kept by islam.museum"; decide whether the museum corrects its copies at all (decision D17 says a copy is never edited) and keep or remove the sentence about schema/record-fixes.json -->

## How sources are used

- Every fact cites a source. One source is enough.
- The museum never invents a date, a quotation, a page number or a citation.
- An identifier, for example a Wikidata number, a page number or the number of an object in a museum, comes from a tool and not from memory. The agent checks the label that comes back.
- Text that a model writes carries its provenance. The line under an account names the model and the day. The [data file of the texts](/data/texts.jsonl.gz) says the same for each text.
- A citation of a book is checked against the scanned page. A program looks on the cited page for the names, years or key words of the sentence, and the result is kept in the repository beside the text. The program cannot judge what the page means.

A second AI agent, which did not write the text, then reads sentences of the accounts beside the cited pages. What it finds wrong is repaired before the account is published. No human historian has reviewed the accounts.

<!-- verify-at-launch: a second agent that did not write the texts has read the accounts of the chapters beside their cited pages, and its findings are repaired; no human historian has reviewed the accounts -->

## The editorial frame

- **Voice.** The museum describes. It does not tell the reader what to think or do.
- **Prehistoric, Phoenician, Roman, Jewish and other non-Islamic Morocco.** The consensus of scholarship is the default.
- **The Islamic era.** The editorial frame of [islam.museum](https://islam.museum/) applies. Sunni sources come first, then the academic view, then any other view. Each view is labelled.
- **Contested questions** are shown as labelled perspectives with their sources. The museum gives no verdict. Examples are the origins of the Idrisid dynasty, the protectorates, the Rif War and the years after independence.
- **Opponents and critics of a ruler, and those who rose against one,** are told fairly, with their own sources where they exist.
- **Western Sahara.** The rule of the museum is this. It tells the history in full. It sets the position of Morocco, the position of the Polisario Front and the record of the United Nations side by side, each labelled, dated and sourced, and it gives no verdict. The maps of the museum start from the terrain and the settlements. A boundary line on a map carries its source and its date.

<!-- verify-at-launch: the sourced note on Western Sahara (content/en/note/western-sahara.md) and the page that sets the three positions side by side are written, and every map of the launch build that has a boundary line names the source and the date of the line -->

## Perspectives

Where parties hold positions that exclude each other, the museum shows the positions side by side in a card. Each position stands under the name of its holder, with the year of the document that states it and with its sources. The card says in which order the positions stand. Each position has equal room. The museum gives no verdict.

## What the museum shows with care

- **Prophets and Companions are not pictured.** The museum shows no figurative depiction of a prophet or of a Companion. This holds for historical art too. Such an object is described and linked, and not shown.
- **AI illustrations.** A drawing or a picture that an AI model made for the museum is always labelled as the work of an AI model. It never portrays a real person or a prophet.
- **Human remains** are shown only where a page needs them. They stand behind a notice, and the picture stays closed until the visitor chooses to open it.

The [sources policy](/about/sources/) gives these rules in full, with the rules for the text of the Qur'an and for honorifics.

## Words that the museum translated

The official lists of protected sites are in Arabic. The museum translated the two words for the kinds of protection; the translation is the museum's and not that of a law.

| In the list | In the museum |
|---|---|
| الترتيب | classified |
| التقييد | listed |

## How the work is checked

Checks run on every change to the museum, before the change is accepted. They test, among other things, that every record names a source, that every identifier is unique, that every licence is one the museum may use, that text in mixed scripts is well formed, and that the content rules are kept. The checks are in the public repository, in the folder [tools/check]({{repo}}/tree/main/tools/check). A check is never weakened to make a change pass.

## How much is written

A record has a page of its own when three things are true. It has a name in English and a line that the museum wrote or built from a source; for a monument whose only name in Latin letters is French, that name is enough. It has a stated tie to Morocco. And it has something to read or to see beyond its name: an account, a picture, a position on the map for a place, or three sourced facts or links of different kinds. The other records, {{n:below}} at this time, are rows on the page of the place, the state, the person or the chapter that they belong to, or on the list of their class. The search finds them, and they are in the [open data](/about/data/).

An account is a longer text about one record. The two tables count the accounts that are long enough to be called one, and the records with a picture that the museum may show. The build of the site counts them, so the figures are those of the pages that you read now.

{{coverage-table}}

A chapter aims for a number of records with an account: {{floor:deep}} in the {{n:deep-chapters}} chapters of prehistory, {{floor:antiquity}} in antiquity, and {{floor:later}} from the Arab conquest on. Where the open sources carry fewer records for a time, the page of the chapter says so.

## Where it can be wrong

- A source can be wrong, and sources disagree. The museum reports what its source says and names it.
- A tool can misread a source, and an AI agent can make a mistake when it writes. This is why the sources are on every page.
- Dates in deep time and in antiquity are estimates. The museum writes a date with the precision that its source gives, and it writes the years of deep time as round numbers.
- A year of the Islamic calendar that the museum works out from another calendar is approximate. The page marks it as computed.
- A position on the map can be rough, or it can be the centre of a larger unit. The page says so where the source says so.
- The museum marks a commune by the position of its seat; it holds no outlines of communes, so a commune whose ground crosses the parallel of 27°40′ north is marked by its seat alone.
- The Latin form of a Tifinagh name is computed letter by letter. The page marks it as computed.
- The list "In the library" on a page is made by a machine from scanned text. It is not checked by hand, and the page says so.

Treat every page as a start, with its sources, and not as the last word. If you find an error, please [report it](/about/report/).

## The rules the agents follow

The [sources policy](/about/sources/) gives the rules for sources, pictures and contested subjects. The commission of the founder and the engineering documents, with each decision and its reasons, are public in the repository: [docs/kickoff]({{repo}}/tree/main/docs/kickoff) and [docs/engineering]({{repo}}/tree/main/docs/engineering).
