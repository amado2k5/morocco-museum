# 09 · The graph service

A small service that answers fixed questions about how the records of the museum are connected. This document says
what the code does today. Hosting and deploy are in [06-hosting-and-deploy.md](06-hosting-and-deploy.md). The page
that uses the service is in [16-connections.md](16-connections.md).

## Status

**In the repository now** (Set 2 of [the plan](plan.md), the engine):

- the graph Worker ([`workers/graph/src/`](../../workers/graph/src/index.js)) and its 2 configuration files;
- the projection, the sync and the 2 small tools for the instance ([`tools/graph/`](../../tools/graph/project.ts));
- 3 workflows: "Neo4j sync", "Neo4j keep awake", "Neo4j connection check";
- a graph service for a developer's machine ([`tools/dev/graph-local.mjs`](../../tools/dev/graph-local.mjs));
- the tests of section 11. They use a stand-in database and invented records. No test needs the real instance.

**The state of the real instance.** The plan records that "Neo4j connection check" passed on 25 December. No sync
has been started, and no graph Worker is deployed. No agent may start a sync, a dry run included (decision D20 in
[decisions.md](decisions.md)).

**Not done yet.**

- `data/` holds 5 classes today (`door`, `holder`, `land`, `period`, `source`). Their projection is far smaller than
  the least number of nodes that the sync workflow accepts (`MIN_NODES`, section 4). So the workflow refuses the
  graph of today. This is known: the test of that point waits (decision D22), and the launch check holds it open
  (decision D24).
- Sets 4 to 9 of the plan bring the records. Set 12 is the set of the graph service and its sync tool. The comment
  in `tools/check/launch.ts` says that the floor is set from the measured graph in the set that fills it. Set 15
  asks the founder for the first sync.

## 1. Why a graph, and the 1 exception

The museum is built ahead of time. Every record page lists the connections of its record, and the build writes
those lists from the records in git (`connections()` in [`site/templates/record.ts`](../../site/templates/record.ts)).

Some questions cross many records and have no page of their own:

- What is the shortest way between 2 records?
- Who ruled before and after, along the whole chain?
- Where was an object found, where was it made, who holds it, and in which larger places do those lie?

The build cannot write an answer for every pair of records. A graph database can find the answer when it is asked.

**The exception.** [04-architecture.md](04-architecture.md), section 1, says that nothing a visitor does runs a
model or per-visitor code. The graph service is the 1 place where a visitor's request causes work at run time: a
query to a database. It stays inside narrow limits:

- It runs no model. It answers 5 fixed questions and a health question.
- Every statement is a constant text in [`statements.js`](../../workers/graph/src/statements.js). A visitor's input
  enters a statement only as a parameter, after [`params.js`](../../workers/graph/src/params.js) has checked it. The
  Worker never accepts a statement from outside.
- It only reads. Its 1 write is the daily heartbeat (section 9).
- It talks to 1 database: the instance of this museum (section 2, "Whose database it is").
- Every page of the museum is complete without it (section 8).

## 2. The parts

```
data/ in git ── project.ts ── sync.ts ───────────────► AuraDB Free (1 instance)
                                                            ▲
page ── /api/graph/* ── site Worker ── binding GRAPH ── graph Worker
```

| Part | File | What it does |
|---|---|---|
| Projection | [`tools/graph/project.ts`](../../tools/graph/project.ts) | turns the records into rows of nodes and relationships; pure functions |
| Schema | [`tools/graph/schema.cypher`](../../tools/graph/schema.cypher) | 2 constraints and 2 indexes |
| Sync | [`tools/graph/sync.ts`](../../tools/graph/sync.ts) | makes the database agree with the projection |
| Client of the tools | [`tools/graph/neo4j.ts`](../../tools/graph/neo4j.ts) | 1 HTTPS request for each statement; refuses an address of another instance; never prints a connection value |
| Instance tool | [`tools/graph/instance.mjs`](../../tools/graph/instance.mjs) | `check` reads; `awake` writes the heartbeat; both refuse a database of another museum |
| Worker | [`workers/graph/src/`](../../workers/graph/src/service.js) | answers the questions |
| Configuration | [`wrangler.production.toml`](../../workers/graph/wrangler.production.toml), [`wrangler.uat.toml`](../../workers/graph/wrangler.uat.toml) | names, cron, variables, rate limit |

Git is the only source. The database is a read copy, and only `sync.ts` writes records to it.

The tools and the Worker both use Neo4j's HTTP Query API: a POST to `https://<host>/db/<database>/query/v2` with
Basic authentication, and the parameters apart from the statement text. There is no driver and no dependency. The
reason is in the workflows: no package of another author is installed in a job that holds the database secrets.

### Whose database it is

The 4 `NEO4J_` secrets say where the database is. A wrong secret could point to the instance of another museum.
Two checks stand in the way, and every part that connects makes them.

**1. The address names this museum's instance.** The host name of an AuraDB instance begins with the id of the
instance. The id of this museum's instance is public (`docs/kickoff/founder-decisions.md`), and it is written in 3
places that a test holds equal (`tests/graph-worker.test.js`):

| Place | Read by |
|---|---|
| `graph.instance` in [`site/config/site.json`](../../site/config/site.json) | the tools: `museumInstance()` in `neo4j.ts` |
| `GRAPH_INSTANCE` in `wrangler.production.toml` | the production graph Worker |
| `GRAPH_INSTANCE` in `wrangler.uat.toml` | the UAT graph Worker |

`namesInstance(uri, id)` is true when the host name of `NEO4J_URI`, in lower case and without a user part or a
port, begins with the id and a dot. The tools and the Worker each have the function, and a test gives both the same
addresses.

- The tools: `configFrom()` in `neo4j.ts` reads the 4 values from the environment and refuses an address of another
  instance. The sync, `check` and `awake` all read their connection there, so none of them sends a request.
- The Worker: `connect()` in [`neo4j.js`](../../workers/graph/src/neo4j.js) refuses before any query and before the
  heartbeat. A Worker without `GRAPH_INSTANCE` refuses every connection.

The message is a fixed text: "the NEO4J_URI secret does not name this museum's instance". It holds no part of the
address, no user name, no password and no database name.

**2. The database carries this museum's stamp, or none.** The sync writes the stamp on the node
`Meta {id: 'sync'}`. It is the name of the package in [`package.json`](../../package.json), `morocco-museum`, and the
Worker knows it as `MUSEUM`.

- The sync refuses a database with another stamp (section 4).
- The heartbeat of the Worker reads the stamp first (`STAMP` in `statements.js`, the same text as `READ_META` in
  `sync.ts`). With another stamp it writes nothing.
- The Worker reads the stamp with the revision, before each question, and with the counts of `health`. With another
  stamp it answers 503, stores nothing, and forgets the revision it had in memory.
- `check` and `awake` read the stamp first too (`ownStamp()` in `instance.mjs`).
- A database that no sync has stamped yet is allowed: the heartbeat keeps a new instance awake before the first
  sync.

The 5 questions and `health` only read, so they make check 1 and not check 2.

## 3. The projection

`project(records)` reads every record once and returns nodes, relationships, a revision and a report.

- **A node**: `(:Record:<Class> {id, cls, kind, label, key, imp, start, end, lat, lon, own, h})`. `key` is the label
  folded by `foldLabel()` ([`fold.js`](../../workers/graph/src/fold.js)): lower case, no diacritics, every other
  sign as a space. `imp` is 3 when the record gives none. `h` is a hash of the row, 12 characters long.
- **A relationship**: `(a)-[:<PREDICATE> {from, to, role, h}]->(b)`. The type is the predicate in capitals. An edge
  is written once, in the direction that git gives it.
- An edge to a former id goes to the record of today (`aliases`). An edge from a record to itself, an edge written
  twice, and an edge with an end that is not loaded are left out and counted.
- A predicate that is not in `schema/predicates.json` stops the projection.
- **The revision** is a hash of all rows, 16 characters long. The same rows give the same revision.
- `PROJECTION_VERSION` is 1. Raise it when the shape of a row changes: every hash changes, and the next sync writes
  every row again.
- The functions read no database, no network and no clock. The output is sorted.

`node tools/graph/project.ts [--max-nodes n] [--max-rels n] [--json]` prints the report: counts only.

### The limits, and the order of the load

| | Nodes | Relationships |
|---|---|---|
| AuraDB Free (`FREE_TIER`) | 200,000 | 400,000 |
| The projection loads up to (`LOAD_LIMIT`) | 170,000 | 340,000 |

Relationships run out before nodes, so the graph is sized against them first (decision D16). Each load
limit is 85% of the Free limit. `--max-nodes` and `--max-rels` give other limits.

**Never loaded**: the classes `media` and `source` (`NOT_LOADED`).

**The order of nodes** (`NODE_STEPS`). The projection sorts all records by step. Both limits cut from the end of
this order, so the last step is cut first:

1. records of importance 1 and 2;
2. people, monuments, states, events, works, topics, then the other small classes (`CLASS_ORDER`);
3. objects with a findspot or a named owner (an edge `found_at` or `held_by`);
4. cities and communes: places of the kinds in `UPPER_PLACE_KINDS`, and every place where something was found, made
   or minted (`FINDSPOT_BY`);
5. the remaining objects;
6. villages and douars: every other place.

So a village is loaded only while there is room under both limits.

**The cut.** A limit removes whole nodes, never a single relationship of a node that stays:

1. The candidates are the first nodes of the order, up to the node limit.
2. For each relationship between 2 candidates, the projection notes the position of its later end in the order.
3. It finds the largest number `n` of candidates whose relationships among themselves are not above the
   relationship limit.
4. It loads the first `n` nodes, and every relationship between 2 of them.

So every loaded node has every relationship to another loaded node. A node that the relationship limit leaves out
goes with all its relationships. The result is the same for the same records, whatever their order in the files.
With room for all, nothing changes: the invented records of the tests give 22 nodes and 34 relationships.

The predicates have a fixed order too (`predicateOrder()`): the 5 groups of `REL_GROUPS`, then every other
predicate in the order of the schema, then the 2 hub predicates `in_period` and `in_land`. The order names the
predicates that the projection knows. It decides nothing about the load.

**The report** says what was left out, with counts:

| Counter | What it counts |
|---|---|
| `classNotLoaded` | records of a class that is not loaded |
| `nodeLimit`, `nodeLimitByStep` | records over the node limit, by class and by step |
| `nodeRelLimit`, `nodeRelLimitByStep` | records under the node limit that are left out, with all their relationships, to stay under the relationship limit |
| `relEndNotLoaded` | edges of a loaded record with an end that is not loaded |
| `relLimit` | always empty: no single relationship between 2 loaded nodes is left out. The key stays for a reader of an older report |
| `relRepeated`, `relToSelf` | repeated edges, and edges to the record itself |

## 4. The sync and its guards

`node tools/graph/sync.ts` makes the database agree with the projection:

1. It reads the id and the hash of every stored node and relationship, in pages (`--page`, 5,000 records).
2. `plan()` compares them with the projection: nodes that are new, changed or to remove; relationships to add or to
   remove.
3. It writes only that difference, 2,000 rows a statement (`--batch`), in this order: the statements of the schema;
   the mark `loading` on the node `Meta {id: 'sync'}`, when any row changes; removals of relationships; removals of
   nodes; nodes for each class label; relationships for each type.
4. It counts what the database holds. A count that differs from the projection fails the run, and the mark stays.
5. It writes the stamp, the commit, the revision, the time and the counts on `Meta {id: 'sync'}`, and takes the mark
   away.

Removals come first, so the database never holds the old rows and the new rows at once. A run that stops half way
leaves hashes that do not match and the mark `loading`, and the next run finishes the work. While the mark is there the
graph Worker answers 503, "The graph is being loaded.", and stores nothing: a visitor never gets a part of the old
graph and a part of the new. A second run on the same commit
writes no node and no relationship.

A value travels only as a parameter. Only a class label or a relationship type is written into a statement text,
after `ident()` has checked it. The run summary holds counts only: no record text, no address, no credential.

### The guards

| Guard | The rule | The result |
|---|---|---|
| Too few nodes | the projection has fewer nodes than `--min-nodes` | refused, before anything is read |
| Half a first load | the database has no revision, and the projection has not every node and relationship that the plan counts from the records, or the files hold fewer records than the commit | refused; the offline dry run says it too |
| Above the Free limits | more than 200,000 nodes or 400,000 relationships | refused |
| The address | the host name of `NEO4J_URI` does not begin with the id of this museum's instance (section 2) | refused, before any request |
| The stamp | the database has a `Meta` node whose `stamp` is not the stamp of this museum | refused: the 4 secrets point to an instance that this sync does not own |
| Foreign nodes | the database holds a node that is neither `:Record` nor `:Meta` | refused |
| No first load | `--no-first-load` in a run that writes, and the database has never been synced | skipped; exit code 0 |
| A large delete | the plan removes more than 500 nodes, more than 1,000 relationships, or more than 2% of the stored nodes or of the stored relationships; those that leave with their node count | refused, unless `--allow-large-delete` |
| The count | after the writes the counts differ from the projection | the run fails |

A refusal writes nothing and ends with exit code 1. The stamp is the name of the package in
[`package.json`](../../package.json), `morocco-museum`, unless `--stamp` gives another.

**The least number of nodes.** `--min-nodes` is 10,000 when the option is not given
(`parseArgs()` in `sync.ts`). The guard stops a checkout that is not whole from emptying the database. The workflow gives
`MIN_NODES`, twice: for the plan and for the run that writes. It is 80 percent of the measured nodes, rounded down to a
thousand, and never below 1,000 (decision D77): `npm run graph:min-nodes` prints it, and
[`tools/check/launch.ts`](../../tools/check/launch.ts) compares the two.

### The workflow

[`neo4j-sync.yml`](../../.github/workflows/neo4j-sync.yml), "Neo4j sync":

| | |
|---|---|
| Starts | by hand only. `workflow_dispatch` is its only trigger |
| Who | the repository owner or an admin (the guard of 06, section 8). The guard is the first step of every run, and no condition skips it |
| Inputs | `dry_run` (default true); `allow_large_delete` (default false) |
| Writes when | started by hand with `dry_run` cleared. Every other run is a dry run: the step "Sync", the only one with the 4 secrets, is skipped, and the plan is made against an empty store (section 5) |
| Before it writes | the checks of the records pass ([`records-only.ts`](../../tools/check/records-only.ts)): the hard block, the schema, the sources, the licences, the list of looks and others |
| Only on `main` | a run that writes on another branch stops with an error, before anything is fetched. A dry run runs the code of its branch, so it holds no secret |
| A timer | none. The file holds no recipe for one, and its script has no branch for one. A timer is a decision of the owner; it needs a change of the file and of its tests (`tests/graph-workflow.test.ts`, `tests/deploy/workflows.test.js`) |
| Queue | `neo4j-sync`; a run is never cancelled; time limit 30 minutes |
| Installs | nothing: no `npm ci` beside the secrets |

## 5. The dry run

| Command | What it does |
|---|---|
| `node tools/graph/sync.ts --dry-run --offline` | prints the plan against an empty store; needs no credentials |
| `node tools/graph/sync.ts --dry-run` | reads what is stored, prints the plan, writes nothing |
| `node tools/graph/sync.ts` | writes the difference |

A dry run applies the guards too: the least number of nodes always, and the stamp, the foreign nodes and the large
delete when it reads the database. On a small set of records, add `--min-nodes 1` to see the plan. Started by hand,
the workflow is a dry run unless the box `dry_run` is cleared. Its dry run is the first command of the table, with
`--min-nodes`: it does not read the database. The guards that need the database speak in the run that writes, before its
first write.

## 6. How the founder starts the first sync

Only the founder starts the workflow "Neo4j sync", dry runs included (decision D20). Every sync is a person's
decision: nothing starts the workflow by itself.

Conditions that the code sets: the person is the owner or an admin; a run that writes is on `main`; the projection
has at least `MIN_NODES` nodes; the address in `NEO4J_URI` names this museum's instance; the database is empty or
carries this museum's stamp.

1. **Check the connection.** Start "Neo4j connection check". For a new instance it says "Last sync: none. The
   database is empty".
2. **Dry run.** Start "Neo4j sync" on `main` and leave `dry_run` set. The run asks no database. The summary
   shows the projection, the load limit, the Free limit and what a first load would write.
3. **The real run.** Start "Neo4j sync" on `main` with `dry_run` cleared. The summary then shows what the database
   holds after the run.
4. **Look.** "Neo4j connection check" now names the last sync. Once a graph Worker is deployed, `/api/graph/health`
   on the host says `"status": "ok"` and gives the counts. No new deploy is needed: the Worker reads the new revision
   within 1 minute.

After that, the database stays current when the founder starts "Neo4j sync" again after the records changed. A
later run that would remove many nodes or relationships stops and asks for `allow_large_delete`.

The first sync does not depend on a deploy, and a deploy does not depend on it (section 8). Before a graph Worker is
deployed, nothing writes the daily heartbeat: see section 9.

## 7. The Worker

The entry [`index.js`](../../workers/graph/src/index.js) exports 2 handlers and nothing else: `fetch` and
`scheduled`. The Worker has no route, no `workers.dev` address and no preview address. The site Worker passes
`/api/graph/*` to it through the service binding `GRAPH`, so a visitor only ever talks to the host of the museum.
The same paths also answer without the prefix (`endpointOf()` in
[`route.js`](../../workers/graph/src/route.js)).

### 7a. The endpoints

All take GET and HEAD. A record id has the form `class/slug`: `^[a-z]+\/[a-z0-9-]{1,96}$` (`ID` in `params.js`).

| Endpoint | Parameters | Limits |
|---|---|---|
| `/api/graph/` | none | asks the database nothing |
| `/api/graph/health` | none | |
| `/api/graph/search` | `q`: text | at most 200 characters as sent; folded and cut to 80; at least 2 letters or digits; 20 results |
| `/api/graph/neighbours` | `id`; `limit` (optional) | `limit` from 1 to 100, default 25, for each group |
| `/api/graph/path` | `from`, `to`: 2 different ids | at most 6 steps; 3 paths |
| `/api/graph/lineage` | `id`; `dir`: `back`, `forward` or `both` (default) | at most 40 steps; 200 records for each type and direction |
| `/api/graph/provenance` | `id` | 50 links; the way upward: at most 8 steps, 200 rows for each link |

A text that fails its check is a 400 that names the parameter. A number outside its range is moved to the nearest
end of the range. A value that is not a whole number gives the default.

**The front door** lists the endpoints with an example of each.

**`health`** works on an empty database. It gives `status` (`ok` or `not-synced`), the counts of nodes and
relationships, the Free limits with the share that is used, what was synced (`rev`, `commit`, `synced`, `records`,
`edges`) and the time of the last heartbeat.

**`search`** finds records whose folded label starts with the text, or holds a word that starts with it. An exact
match comes first, then a label that starts with the text, then the more important record.

**`neighbours`** gives the record and its edges in groups, 1 group for each predicate and direction (`out` or `in`).
Each group has its total and its first `limit` records, the more important first.

**`path`** gives the shortest paths between 2 records. It asks in 2 rounds:

1. along the types that tie 2 records together. Left out are the hub types (`IN_PERIOD`, `IN_LAND`,
   `NAMESAKE_NEAR`, `EXAMPLE_OF`, `MADE_OF`) and `HELD_BY`: thousands of records share a chapter, a land or a museum,
   so such a path says little. `HELD_BY` is allowed when 1 of the 2 records is itself a holder;
2. only when round 1 finds nothing: along every type. The answer then says `"via": "shared"`; else `"direct"`.

The Worker asks the database for 12 paths, drops those that say the same thing, and returns the first 3. The answer
has `found`. When a path is found it also has `via`, `length`, and for each path its records and its steps.

**`lineage`** follows 3 types: `SUCCESSOR_OF`, `FOLLOWS`, `CHILD_OF`. `back` follows the edges as git writes them: to
the predecessor, to what came before, to the parent. `forward` goes the other way. Each chain lists its records with
their depth, and `truncated` is true when the chain reached 200 records.

**`provenance`** follows `FOUND_AT`, `MADE_IN`, `HELD_BY` and `LOCATED_IN` from the record. For each target it adds
the way upward through `LOCATED_IN` and `PART_OF`, each place once at its shortest distance. `truncated` is true when a limit was reached.

Every answer of the 5 questions also carries `endpoint`, `query` (the question in its fixed form), `graph` (`rev`,
`commit`, `at` of the last sync) and `licence` (the address of the licences page).

### 7b. Other answers

| Status | When | Notes |
|---|---|---|
| 400 | a parameter is missing or wrong | before any call to the database; `error.param` names it |
| 403 | the `Origin` is not allowed | before any call to the database |
| 404 | no such endpoint; or no record with that id in the graph | |
| 405 | a method other than GET, HEAD, OPTIONS | `allow: GET, HEAD, OPTIONS` |
| 429 | too many requests from 1 address | `retry-after: 60` |
| 500 | a failure the Worker does not know | the fixed text "The graph service failed." |
| 503 | the database is not configured, its address is not of this museum's instance, it refused the login, did not answer, is not available, reported an error, or is empty | `retry-after: 120` |
| 504 | the database cut the statement off | a statement may run 10 seconds |

Every failure is JSON, `{"error": {"status", "message"}}`, with `cache-control: no-store`. What the database said
never goes on to a visitor: each message is a fixed text (`SAYS` in
[`neo4j.js`](../../workers/graph/src/neo4j.js)).

Every JSON answer carries `x-content-type-options: nosniff`, `x-robots-tag: noindex`,
`referrer-policy: no-referrer` and `vary: Origin`.

### 7c. The order of work

`handleRequest()` in [`service.js`](../../workers/graph/src/service.js) goes in this order, and stops at the first
step that answers:

1. the origin (403);
2. the endpoint (404); OPTIONS (204); the method (405);
3. the front door; `health`;
4. check the question (400);
5. read the revision of the graph;
6. look in the cache;
7. count the request against the rate limit (429);
8. ask the database;
9. read the revision again. When a sync ended meanwhile, go back to step 5, once. When a sync is at work, 503;
10. store the answer and send it.

### 7d. The cache

- **The revision.** The Worker reads `rev` from the node `Meta {id: 'sync'}` at most once a minute in 1 running
  copy (`REVISION_MS`). If the database does not answer and an older value is known, the older value is used for 1
  more minute, so stored answers are still served.
- **The key** is `cacheKey()`: the museum, the environment, the revision, the endpoint and the question with its
  parameters in order. A sync changes the revision, so every stored answer of the old graph is left behind without a
  purge. The museum is in the key because Workers of more than 1 museum run in the same account and zone. The
  environment is in the key because UAT and production read the same instance.
- **The stored copy** may stay 86,400 seconds (`EDGE_SECONDS`). It carries no origin, so 1 copy serves every allowed
  origin.
- **The browser** is told `public, max-age=<CACHE_SECONDS>`. The configuration says 300. With 0 the answer is
  `no-store` and nothing is stored.
- The header `x-graph-cache` says `hit` or `miss`.
- `health` is never stored; a browser may keep it 60 seconds. The front door may be kept 3,600 seconds.

### 7e. Other origins

`ALLOWED_ORIGINS` holds the 2 hosts of the museum and the word `localhost` (`cors()` in `route.js`). The word allows
any port of the developer's own computer over http. A request with no `Origin` header is not a cross-origin request
and passes. Any other origin gets 403, "This service answers the pages of the museum only."

### 7f. The rate limit

The binding `RATE_LIMITER` allows 60 requests in 60 seconds for each address
(`simple = { limit = 60, period = 60 }`). Production and UAT have their own counters (`namespace_id` 7321 and 7322),
so they count apart.

- Only a request that reaches the database is counted. A stored answer is not counted, and it is still served to a
  visitor over the limit. A bad question is still a 400. `health` is always counted.
- The key is the header `cf-connecting-ip`. The Worker stores no address: Cloudflare keeps the count.
- Without the binding, or without that header, there is no limit. A limiter that fails does not stop the answer.

### 7g. What the Worker keeps

No log of a request, no cookie, no address. The configuration switches `logpush` and `observability` off. The 1 log
line is the heartbeat's, once a day, with no visitor data in it: a scheduled event has no request.

## 8. The deploy, and what the site shows when the service is away

**The deploy.** The 2 deploy workflows deploy the graph Worker before the site Worker, because the site Worker binds
it by name. Then they copy the 4 secrets `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE` to the
Worker with `wrangler secret bulk`, as JSON on standard input
([06-hosting-and-deploy.md](06-hosting-and-deploy.md), section 8). The database name is a secret too: the code never
guesses it. A deploy passes while the database is empty or paused; the smoke test prints a warning. A Worker whose
address names another instance makes the smoke test red. The museum has 1 instance, so UAT reads the same graph as
production.

**When the service is away.** Only 1 page asks the service: the Connections explorer. Every other page is complete
without it.

| State | What `/api/graph/…` answers | What the explorer says |
|---|---|---|
| The site Worker has no binding `GRAPH` (also: the local server without `--graph`) | 503, `{"error":"graph_unavailable", …}`, `retry-after: 300` ([`handler.js`](../../workers/site/src/handler.js)) | the service is resting |
| The graph Worker has no secrets | 503, "The graph database is not configured." | the service is resting |
| `NEO4J_URI` names another instance, or the Worker has no `GRAPH_INSTANCE` | 503, "The NEO4J_URI secret does not name this museum's instance." The database is asked nothing | the service is resting |
| The instance is paused or does not answer | 503 | the service is resting |
| The database is empty: no sync yet | `health`: 200 with `"status": "not-synced"`; a question: 503 | the service is resting |
| A sync changes the rows, or one broke off | 503, "The graph is being loaded." | the service is resting |
| Too many requests | 429 | wait 1 minute |
| The record is not in the graph | 404 as JSON | the graph has no such record |

The sentence for a resting service also says that nothing is lost: every record page lists the connections of its
record ([16-connections.md](16-connections.md), section 7). On a closed host the site Worker adds
`x-robots-tag: noindex, nofollow` to the answers of the graph service.

## 9. The limits of AuraDB Free: a full, a paused or a deleted instance

**Size.** 200,000 nodes and 400,000 relationships. The projection stops at 170,000 nodes and 340,000 relationships
(`LOAD_LIMIT`, section 3), and the sync refuses a projection above the Free limits. `health`, "Neo4j connection check" and the summary of a sync all
show how full the instance is.

**Pause.** The code states 2 rules of a Free instance: it pauses after 72 hours without activity, and it is deleted
when it stays paused for more than 30 days (`RESTING` in `instance.mjs`; the comment of the cron in
`wrangler.production.toml`).

### The keep-awake job

1 small write a day keeps the instance active: `MERGE (m:Meta {id: 'heartbeat'}) SET m.at = $at` (`HEARTBEAT` in
`statements.js`). It changes 1 property of 1 node, always the same node, so the database does not grow. Before the
write, the address and the stamp are checked (section 2): the heartbeat is never written into the database of
another museum.

| Who writes it | When |
|---|---|
| The production graph Worker (`scheduled()`, cron `23 4 * * *`) | once a day, when it is deployed |
| The UAT graph Worker (cron `53 4 * * *`) | once a day, half an hour later, when it is deployed |
| [`neo4j-awake.yml`](../../.github/workflows/neo4j-awake.yml), "Neo4j keep awake" | by hand only, by the owner or an admin |

- The workflow covers the time when no graph Worker is deployed, and a cron of Cloudflare that stops. It runs
  `node tools/graph/instance.mjs awake`.
- It has no timer, and the file holds no recipe for one. A timer is a decision of the owner; it needs a change of
  the file and of its tests (decision D37).
- A sync does not keep the instance awake: the founder starts one when the records changed, not every 72 hours.
- **So before the first deploy, the heartbeat is written only when the owner or an admin starts "Neo4j keep awake".
  Without a start in every 72 hours, the instance pauses.**
- The smoke test of a deploy warns when the last heartbeat is older than 48 hours (`HEARTBEAT_HOURS`).

### When the instance is paused

Signs: `/api/graph/health` answers 503; the explorer says that the service is resting; "Neo4j keep awake" or "Neo4j
connection check" fails. The failed run prints what to do:

1. Open the Aura console (`console.neo4j.io`) and look at the state of the instance.
2. Resume it when it is paused. Wait until it runs.
3. Start the workflow again.

No new deploy is needed. A refused login, a missing secret, a wrong database name, an address of another instance or
the stamp of another museum is not a pause, and the tool says so in other words.

### When the instance is deleted

The records are in git, so nothing is lost but the copy. No tool restores a deleted instance. What follows from the
code: a new instance is needed; the 4 `NEO4J_` secrets of the repository get its values; section 6 runs again (the
new database is empty, so the first load is by hand); and a deploy runs, because only the deploy workflows copy the
secrets to the graph Workers.

## 10. A graph service on a developer's machine

```
node tools/dev/graph-local.mjs [--port 8787] [--nodes 25000]
node tools/dev/serve.mjs --dist dist --graph http://127.0.0.1:8787
```

[`graph-local.mjs`](../../tools/dev/graph-local.mjs) runs the Worker's own code over the stand-in database of the
tests ([`tests/graph-fake.ts`](../../tests/graph-fake.ts)). The real sync loads it with the records of `data/`, the
most important first (`--nodes`, 25,000 when not given). Nothing there touches Cloudflare or the real instance. The
local server accepts only a loopback address for `--graph`.

## 11. Tests

| File | What it holds |
|---|---|
| [`tests/graph-projection.test.ts`](../../tests/graph-projection.test.ts) | rows, hashes, the order of the load, the limits and the cut of whole nodes, the report |
| [`tests/graph-sync.test.ts`](../../tests/graph-sync.test.ts) | first sync, second sync, a run that stopped half way, every guard, an address of another instance, retries, no secret in any line |
| [`tests/graph-worker.test.js`](../../tests/graph-worker.test.js) | every endpoint, every failure, the cache, other origins, the rate limit, the statements against the schema, an address of another instance, the stamp of another museum, the 3 places of the instance id |
| [`tests/graph-instance.test.js`](../../tests/graph-instance.test.js) | `check` and `awake`; a paused instance; another instance; another stamp; no connection value printed |
| [`tests/graph-workflow.test.ts`](../../tests/graph-workflow.test.ts) | the sync and the keep-awake workflow: by hand only, no timer and no recipe for one, who may start them, when the sync writes |
| [`tests/graph-live.test.js`](../../tests/graph-live.test.js) | the stand-in against a real Neo4j; skipped unless a Neo4j on the same machine is named |
| [`tests/workers/site-workerd.test.js`](../../tests/workers/site-workerd.test.js) | both Workers in the local Workers runtime: the binding with no connection, an empty, a loaded and a paused database; the heartbeat |
| [`tests/workers/site-worker.test.js`](../../tests/workers/site-worker.test.js) | the site Worker with and without the binding |
| [`tests/deploy/smoke-parts.test.js`](../../tests/deploy/smoke-parts.test.js) | the part `graph` of the smoke test |

The records of the tests are invented ([`tests/graph-fixture.ts`](../../tests/graph-fixture.ts)). The test "the
sync workflow accepts the projection of the records in git" waits while the projection is under `MIN_NODES`
(decision D22).

## 12. Decisions

Entries in [decisions.md](decisions.md):

- **D16**: the graph is sized against relationships first; a cut removes whole nodes with their relationships.
- **D20**: the builder does not start the sync workflow, a dry run included.
- **D22**, **D24**: a floor that came with the engine is not kept as this museum's own; the test waits and the launch
  check holds the point.

Reasons that the code gives. Decisions **D37** (no timer) and **D40** keep them:

- **Fixed, parameterised statements only**: a visitor can never send a statement.
- **The HTTP Query API and no driver**: no package of another author beside the secrets.
- **A Worker with no address of its own**, behind a service binding: a visitor only talks to the host of the museum.
- **The museum, the environment and the revision are in the cache key**: no answer of another museum or of an older
  graph is ever given.
- **The rate limit counts only requests that reach the database.**
- **1 instance for production and UAT.**
- **The id of the instance, the stamp and the foreign-node guard**: another museum's instance must never be read
  or written to by mistake. Every connection checks the id; every write and every answer checks the stamp.
- **Neither the sync nor the keep-awake workflow has a timer**, and neither holds a recipe for one (D37). A timer
  is a decision of the owner.
- **`--no-first-load`** stays an argument of `sync.ts`: a run with it keeps a synced database current and never
  fills an empty one. No workflow passes it.
- **Hub types and `HELD_BY` are tried last in a path search**: a path through a chapter, a land or a museum says
  little.
