# 16 · The Connections explorer

The page `/connections/`: the 1 page of the museum that asks the graph service. This document says what the code
does today. The service is in [09-graph-service.md](09-graph-service.md).

## Status

**In the repository now** (Set 2 of [the plan](plan.md), the engine): the template, the script, the stylesheet, the
words, the tests, and 2 addresses in the browser check. The build writes the page
(`connectionsPage()` is called in [`site/build.ts`](../../site/build.ts)).

**Not done yet.**

- The 2 lists of records to start with (`ONE` and `TWO` in the template) name ids that this museum does not hold.
  The template leaves out an id that the store does not have, so the 2 sections "Start with one record" and "Or
  find the way between two" are not on the page today. The 2 placeholders of the boxes (`cx.tryA`, `cx.tryB`) wait
  for names of this museum too. Work order 20, rule 7, fills the lists (`start.connections` in
  `schema/search-guides.json`).
- No graph Worker is deployed and no sync has run. Until both are done, the page says that the service is resting
  (section 7). On a developer's machine it can be tried with
  [`graph-local.mjs`](../../tools/dev/graph-local.mjs) ([09-graph-service.md](09-graph-service.md), section 10).
- Set 12 of the plan is the set of search, connections and the graph service.

## 1. What the page is for

It answers 2 questions:

- **1 record**: everything that it is linked to, its lines of descent and of succession, and for an object where it
  was found and where it is now.
- **2 records**: the shortest way from the first to the second.

Every record page already lists the connections of its record, from the same records. The explorer adds what a
static page cannot hold: the way between any 2 records, and whole chains.

Links to the page:

- the home page ([`site/templates/home.ts`](../../site/templates/home.ts));
- every record page that has a section "Connections" and whose record is in the graph: `exploreLink()` adds a line
  at the end of that section ([`site/templates/record.ts`](../../site/templates/record.ts)). `inGraph()` says which
  records those are: every class but `media` and `source` (`NOT_LOADED` of the projection) and `story`.

## 2. The files

| File | Role |
|---|---|
| [`site/templates/connections.ts`](../../site/templates/connections.ts) | builds the page; `connectionsUrl()`, `exploreLink()`, `inGraph()`, `scriptStrings()` |
| [`site/scripts/connections.js`](../../site/scripts/connections.js) | asks the service and writes the views; served as `/assets/connections.js` |
| [`site/styles/connections.css`](../../site/styles/connections.css) | served alone, as `/assets/connections.css`, to this page only (`OWN_FILES` in [`site/lib/assets.ts`](../../site/lib/assets.ts)) |
| [`site/strings/en.json`](../../site/strings/en.json) | the words: the keys `cx.*` |
| [`site/scripts/theme.js`](../../site/scripts/theme.js) | sets `data-js`, `data-broken` and `data-asked` on the root, before the first paint |
| [`tests/connections.test.js`](../../tests/connections.test.js) | the tests of section 9 |

## 3. What the build writes

The page holds, in this order:

1. the heading and the lede;
2. the form `#cx-form` with the attribute `hidden`. It has 2 search boxes, `#cx-a` and `#cx-b`. Each box has a
   hidden field beside it: `id` and `to`;
3. `<p id="cx-status" role="status">`: the place for messages;
4. `<div id="cx">`: the place for the view. It carries 3 data attributes;
5. a `<noscript>` note;
6. the 2 sections of start links, when the store holds their records;
7. the section "What this page does", with a link to `/about/data/`.

The 3 data attributes of `#cx`:

| Attribute | Holds |
|---|---|
| `data-strings` | every word that the script says (`scriptStrings()`) |
| `data-predicates` | for each predicate of the schema, its 2 names: read from the subject, and read from the other end |
| `data-kinds` | the names of the kinds whose name is not the slug with spaces |

**The words are in the page, not in the script.** The script holds no text of the interface, so all interface text
stays in the strings file (decision D18 in [decisions.md](decisions.md)). A test fails when the script reads a word
that the page does not give, or the page gives a word that the script does not read.

## 4. The address is the state

| Address | View |
|---|---|
| `/connections/` | the first view: the form and the start links |
| `/connections/?id=<id>` | 1 record |
| `/connections/?id=<id>&to=<id>` | the way between 2 records |

- A submit does not draw anything. The script finds the id of each box and goes to the address of the view
  (`location.assign(viewOf(…))`). So a view can be shared, and the Back button works.
- The id of a box is the record that the visitor chose from the list. If the visitor only typed, it is the first
  record that a search for the text finds.
- Every name in a view is a link to the view of that record. A second small link, "page", opens the record's page.
- An id must match `^[a-z]+\/[a-z0-9-]{1,96}$`. The pattern is the Worker's own, and a test holds the 2 together. An
  address with another id gets the sentence `cx.bad`, and no question about it is sent.
- When `to` is the same record as `id`, the view is that of 1 record.
- A view writes the names of its records into the boxes and into the title of the document.

## 5. How the script asks the graph service

`ask(endpoint, params)` sends a GET to `/api/graph/<endpoint>` on the same host, with `accept: application/json`.
The site Worker passes it to the graph Worker.

| When | Request |
|---|---|
| on every load | `health` |
| the visitor types 2 letters or more in a box, after 180 ms | `search?q=…`; the first 12 results are shown |
| a submit with typed text and no chosen record | `search?q=…`; the first result is taken |
| the view of 1 record | `neighbours?id=…&limit=24` and `lineage?id=…&dir=both`; for an id that starts with `object/` also `provenance?id=…`. The requests go out together |
| the view of 2 records | `path?from=…&to=…` |

The script asks these 6 names and no other, and it uses every endpoint of the Worker. A test holds both.

What an answer becomes:

| The answer | The page says |
|---|---|
| 200 with JSON | the view |
| 404 with JSON | `cx.missing`: the graph has no record with that address |
| 400 | `cx.bad`: the address does not name a record |
| 429 | `cx.busy`: wait 1 minute |
| no answer; any other status; a 404 that is not JSON; a 200 that is not JSON | `cx.away`: the service is resting |

The form has 2 sentences of its own. With no text in either box, or with 1 letter only, it says `cx.none`: type 2
letters or more. When the search finds no record for the text, it says `cx.noneFound`.

## 6. The views

### 1 record (`showOne()`)

- **The head**: the label, the kind and the years, and a link to the record's page.
- **The drawing**: an SVG of 720 by 460 with the record in the middle and up to 16 neighbours around it, 1 of each
  group in turn. It is not drawn for fewer than 2 neighbours. It is `aria-hidden`, and its links are out of the tab
  order: the lists below say the same in words.
- **The groups**: named as the record page names them. 2 groups with the same name become 1. When a group has more
  records than the answer holds, a line says how many are shown and that the record's page lists more.
- **The lines** of descent and of succession, by depth: 1 step, 2 steps, and so on. A note says when a line is
  longer than the answer.
- **For an object**: the section "Where it was found and where it is now". It lists each link that `provenance`
  gives, with the words of the link, and then "in" and the larger places around the target.

The view needs the answer of `neighbours`. When `lineage` or `provenance` gives no answer, that part is left out and
the rest is shown.

### 2 records (`showWay()`)

- The title "From A to B", and the number of links of the shortest way.
- Each way is a chain: a record, the words of the link, the next record. 2 ways through the same records become 1
  way with both statements. With more than 1 way, each gets a heading.
- When the answer says `"via": "shared"`, a note says that the link is weak: the 2 records meet only through a
  chapter, a land or a museum.
- When no way is found, the page says that the records give no chain of 6 links or fewer.
- 2 links lead to the views of all links of each record.

### The line below the view

When `health` answers and names a sync, a line says how many records and links the graph holds and on which day it
was made.

## 7. How the page degrades

### When the service is away

The sentence `cx.away` appears in `#cx-status`: "The graph service is resting and does not answer now. Nothing is
lost: every record page lists the connections of its record."

- On the first view it comes from the `health` request. With an id in the address it comes from the request of the
  view.
- A service with an empty database answers `health` and names no sync. The page says the same sentence.
- The rest of the page stays: the form, the start links and "What this page does".
- The place for the view stays empty. The script then sets `data-empty` on the root and holds the height of
  `<main>`, so that the foot of the page does not jump (decision D28).

A deploy can be green while the database rests: the smoke test prints a warning
([06-hosting-and-deploy.md](06-hosting-and-deploy.md), section 6e).

### Without JavaScript

- The form keeps its attribute `hidden`. The stylesheet shows the form only when the root has `data-js` and has no
  `data-broken`.
- The `<noscript>` note says that the explorer needs a script, and that every record page lists the connections of
  its record from the same data.
- `#cx` and `#cx-status` are empty, and an empty one is not displayed.
- The start links and "What this page does" stay.
- The note ends with "The lists below lead to those pages." In the code a start link leads to an address of the
  explorer, not to a record page. Without a script that address shows this same page again.

### When the script does not load

`theme.js` sets `data-broken` on the root when a script fails to load. The form then stays hidden, and the room
that the page kept for an answer is given back.

### Room for the answer

`theme.js` runs before the first paint. When the address has an `id`, it sets `data-asked`. The stylesheet then
gives `#cx` a least height of 70vh and hides the sections below it until the script sets `data-answered`. So nothing
moves when the answer comes. At the end the script sets `data-ready` on `#cx`; the browser check waits for it.

### Narrow screens and print

Up to 40em of width the drawing is hidden: its names cannot be read there, and the lists carry everything. From
62em the form and the groups have 2 columns. In print the form, the drawing and the status are hidden.

## 8. What the script does for a keyboard and a screen reader

- Messages go to an element with `role="status"`.
- Each box is a `combobox` with a `listbox` of options (`aria-expanded`, `aria-controls`, `aria-activedescendant`,
  `aria-selected`). The arrow keys move, Enter chooses, Escape closes.
- The link "page" beside a name has the label "The page of …".

## 9. Tests and checks

[`tests/connections.test.js`](../../tests/connections.test.js) has 6 tests:

1. a record page links to the explorer only when the graph holds the record;
2. the address of a view names 1 record, or 2;
3. the page gives the script every word that the script says, and no other;
4. the script asks only questions that the Worker answers, with ids of the Worker's form;
5. while the service is away, or its database is empty, the page says that the service rests;
6. the lines that the explorer names are the lines that the Worker follows.

They read the source of the script; they do not run it. The browser check
([`tools/check/browser.ts`](../../tools/check/browser.ts)) opens `/connections/` and
`/connections/?id=period/almohads`. Its server has no graph service, so the second page is measured as a visitor
sees it when the service is away. No test in the repository runs the page against a service that answers.

## 10. Decisions

Entries in [decisions.md](decisions.md): **D18** (all interface text in the strings file) and **D28** (an empty
answer keeps the page as long as it was).

Reasons that the code gives. Decision **D41** keeps them; **D38** is why the records to start with are data:

- **The address is the state**: a view can be shared and the Back button works.
- **The form is hidden until a script shows it**: without a script it would send the visitor to the same page.
- **The drawing is an extra**: the lists say the same in words, so it can be hidden from a screen reader and on a
  narrow screen.
- **The page says "resting", not "error"**: nothing is lost, because every record page lists the same connections.
