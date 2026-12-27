---
title: Download the data
desc: Every record of the museum as open data, one file for each class of record, and the texts written for the museum in a file of their own.
---

All {{n:records}} records of the museum are open data, and so are the {{n:texts}} accounts, chapters and stories that were written for it. The museum's own work on them is in the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). A record that is made from a source which asks for credit keeps that duty: the table names the terms of each file and the sources to credit. A record that is made from OpenStreetMap data is in a file of its own, under the ODbL. The texts are under CC BY-SA 4.0. The museum holds {{n:im}} records that are kept by islam.museum. Their descriptions and their summaries (the fields `desc` and `x.summary`) are text of islam.museum, under CC BY-SA 4.0.

<!-- verify-at-launch: the records kept by islam.museum are copied in, and their fields desc and x.summary hold the text of islam.museum -->

## The files

Each file is gzip-compressed JSON Lines: one record on each line.

{{data-table}}

The official lists of protected sites have a file of their own, `protected-sites-odbl.jsonl.gz`. It gives each site its Arabic name, the kind of protection, the act and its date, and the record or the province that it belongs to. The lists come from the ministry of culture of Morocco, under the open licence of [data.gov.ma](https://data.gov.ma/fr/node/14), which adapts the ODbL: who builds a database on this file shares it under the same terms.

A list of the files for programs is at [/data/index.json](/data/index.json).

## The records by century

The table counts the records by the date at which they begin. An object, a monument or a work begins when it was made, a person at birth, a state or a group when it was founded, a source when it was published. The table has no column for a class without a date.

{{century-table}}

## What a record holds

| Field | Meaning |
|---|---|
| `id` | The identifier, `class/name`. The page of the record is at that address |
| `kind` | The kind of record inside its class, for example `medina` or `city` |
| `label`, `desc` | The English name and a one-line description |
| `names` | Names in other languages and scripts, each with its language |
| `tie` | For a person or a thing from another country: the line that says what ties it to Morocco |
| `start`, `end` | Dates, each with its precision |
| `geo` | Latitude and longitude |
| `rel` | Links to other records, each with a named relation |
| `facts` | Other facts, each tied to one of the sources |
| `stops` | For a road or a crossing: its stops in order |
| `stretches` | For a net of roads: each stretch with its two ends, its length, how sure the source is of it, and its line |
| `src` | The sources of the record |
| `ext` | Identifiers of the same thing elsewhere (Wikidata, Pleiades, GeoNames, museum numbers) |
| `own` | `im` when the record is kept by islam.museum |
| `flags` | How the museum handles the record, for example `human-remains` or `western-sahara` |
| `prov` | Which tool or model wrote the record, and the version of its form. The day of each change is in the public history of the repository |

## What a text holds

| Field | Meaning |
|---|---|
| `id`, `url` | The record that the text belongs to, and its page |
| `title` | The heading of the page |
| `by`, `written`, `revised` | The AI model that wrote the text, the day, and a model that changed it later with the day |
| `cites` | The sources that the text cites, each with its volume and page |
| `text` | The text in Markdown, with its citations in place |

The full description of the data model is in the repository: [docs/engineering/04-architecture.md]({{repo}}/blob/main/docs/engineering/04-architecture.md).

## For crawlers and AI systems

Every crawler is welcome. See [/robots.txt](/robots.txt), [/sitemap.xml](/sitemap.xml) and [/llms.txt](/llms.txt).

## The code

The tools that make the records, and the generator that builds the pages, are in the public repository: [{{repo}}]({{repo}}).
