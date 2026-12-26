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
graph and a part of the new. A second run on the same commit writes no node and no relationship.

A value travels only as a parameter. Only a class label or a relationship type is written into a statement text,
after `ident()` has checked it. The run summary holds counts only: no record text, no address, no credential.

### The guards

| Guard | The rule | The result |
|---|---|---|
| Too few nodes | the projection has fewer nodes than `--min-nodes` | refused, before anything is read |
| Above the Free limits | more than 200,000 nodes or 400,000 relationships | refused |
| The address | the host name of `NEO4J_URI` does not begin with the id of this museum's instance (section 2) | refused, before any request |
| The stamp | the database has a `Meta` node whose `stamp` is not the stamp of this museum | refused: the 4 secrets point to an instance that this sync does not own |
| Foreign nodes | the database holds a node that is neither `:Record` nor `:Meta` | refused |
| No first load | `--no-first-load` in a run that writes, and the database has never been synced | skipped; exit code 0 |
| A large delete | the plan removes more than 500 nodes, or more than 2% of the stored nodes | refused, unless `--allow-large-delete` |
| The count | after the writes the counts differ from the projection | the run fails |

A refusal writes nothing and ends with exit code 1. The stamp is the name of the package in
[`package.json`](../../package.json), `morocco-museum`, unless `--stamp` gives another.

**The least number of nodes.** `--min-nodes` is 10,000 when the option is not given
(`parseArgs()` in `sync.ts`). The workflow gives `MIN_NODES: '15000'`. The guard stops a checkout that is not whole
from emptying the database. Both numbers came with the engine; the comment in the workflow says to raise the floor as
the museum grows. The records of today give far fewer nodes (see Status), so:

- a run of the workflow is refused, a dry run included, because this guard comes before the database is read;
- [`tools/check/launch.ts`](../../tools/check/launch.ts) lists the point until the projection reaches the floor.

### The workflow

[`neo4j-sync.yml`](../../.github/workflows/neo4j-sync.yml), "Neo4j sync":

| | |
|---|---|
| Starts | by hand only. `workflow_dispatch` is its only trigger |
| Who | the repository owner or an admin (the guard of 06, section 8). The guard is the first step of every run, and no condition skips it |
| Inputs | `dry_run` (default true); `allow_large_delete` (default false) |
| Writes when | started by hand with `dry_run` cleared. Every other run is a dry run |
| Only on `main` | a run that writes on another branch stops with an error |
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
the workflow is a dry run unless the box `dry_run` is cleared.

## 6. How the founder starts the first sync

Only the founder starts the workflow "Neo4j sync", dry runs included (decision D20). Every sync is a person's
decision: nothing starts the workflow by itself.

Conditions that the code sets: the person is the owner or an admin; a run that writes is on `main`; the projection
has at least `MIN_NODES` nodes; the address in `NEO4J_URI` names this museum's instance; the database is empty or
carries this museum's stamp.

1. **Check the connection.** Start "Neo4j connection check". For a new instance it says "Last sync: none. The
   database is empty".
2. **Dry run.** Start "Neo4j sync" on `main` and leave `dry_run` set. The run reads the database and prints the plan.
   The summary shows the projection, the load limit, the Free limit and what would be written.
