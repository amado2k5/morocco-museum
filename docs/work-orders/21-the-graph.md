# Work order 21 · The graph: its projection, its size, the dry run

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

The founder can start the first sync of the graph and knows before what it will write. The projection of the full museum fits the
free database with room to spare. The Connections explorer has been looked at in a browser in its three states: an answer, an
empty answer, and the service away.

## 2. Before you start

- Merged: work order 17. The offers of the explorer (`start.connections`) come from order 20; when it is not merged yet, the last
  look of step 8 waits for it.
- Read: `docs/engineering/09-graph-service.md`, whole; `docs/engineering/16-connections.md`; `docs/engineering/18-page-types.md`,
  section 2; `tools/graph/project.ts` and `sync.ts`; `.github/workflows/neo4j-sync.yml`; `tools/dev/graph-local.mjs`;
  `site/scripts/connections.js`; decision D20.
- Lessons: `the-list-of-test-pages-is-part-of-the-check.md`. In the sister museum's reference clone, read only
  (`/Volumes/morocco-build/ref/egypt-museum/`): the lesson `a-green-deploy-with-a-dead-part`.

## 3. Inputs

Printed on 26 December 2026 by `node tools/graph/project.ts` on `main` at `8a195c5`. The museum was nearly empty that day.

| What | Number |
|---|---|
| Records read | 3,117, of the 3,198 in `data/`: a record below the floor of a page is not read; left out: 1,046, of the classes `source` (935) and `media` (111) |
| Nodes | 2,071, which is 1.0% of the 200,000 of the free database; the load limit of the tool is 170,000 |
| Relationships | 2,635, which is 0.7% of 400,000; the load limit is 340,000 |
| Largest types | `LOCATED_IN` 1,715, `IN_PERIOD` 308 |
| The sister museum, for scale (read on its live site on 25 December) | 123,270 nodes; 341,516 relationships, 85.4% of the free limit |

The records in `data/` are the only input. The database is not one: this order never connects to it.

## 4. Output

- `MIN_NODES` in `.github/workflows/neo4j-sync.yml`, by rule 5.
- The three states of rule 6, run on the full museum. Phase A builds them; no file changes here.
- `docs/engineering/09-graph-service.md`, the section on the size: the numbers of the day in the form of the table above.
- **The plan for the founder**, in section 6 of `docs/engineering/09-graph-service.md`: the output of the dry run without a
  connection, as printed, with the commit it was made from and the day. The runbook links there. The last lines had this form on
  26 December, with `--min-nodes 1`:

```
plan: nodes 2071 new, 0 changed, 0 to remove; relationships 2635 to add, 0 to remove, 0 more leave with their node
dry run: nothing was written
```

- Built page: `/connections/`, and `/connections/?id=period/almohads`.

## 5. Rules

1. **You start no workflow,** a dry run included, create no instance, and never connect to the database. "Neo4j sync", "Neo4j
   connection check" and "Neo4j keep awake" are the founder's. The four secrets are named only: `NEO4J_URI`, `NEO4J_USERNAME`,
   `NEO4J_PASSWORD`, `NEO4J_DATABASE`. You never ask for a value.
2. Every run of `sync.ts` in this order has both options `--dry-run --offline`. A command without them is a fault, even when the
   secrets are not set.
3. **The size.** Relationships run out before nodes. Under 340,000 relationships and 170,000 nodes the graph is loaded whole.
   Above either, the tool leaves records out in the order of the projection: then stop and ask, because what a visitor loses is a
   decision.
4. A source is no node. A record below the floor of a page is no node either (`18-page-types.md`, section 2). If the projection
   holds one, that is a fault of the tool: write it into `QUESTIONS.md` with three ids.
5. **`MIN_NODES`** stops a sync from a checkout that lost its records. It is 80% of the measured nodes, rounded down to a thousand.
   It is never below 1,000 (D77, item 8). `npm run graph:min-nodes` measures it and prints it; nobody types it from a document, and the
   launch check compares the two. On 26 December the tool prints 1000, and the workflow says the same.
6. **The three states** are in `npm run check:browser` since 26 December 2026 (`lookAtConnections` in `tools/check/browser.ts`). The answers come
   from the real code of the graph Worker over the stand-in database (`tools/dev/graph-service.mjs`, `tests/graph-fake.ts`), loaded with
   the 2,000 most important records. You run them on the full museum and change nothing in the check. The test opens the page as
   a visitor does, waits for `#cx[data-ready]`, and reads the words on it.

| State | How it is made | What the page must say (`site/strings/en.json`) |
|---|---|---|
| An answer | the stand-in service of `tests/graph-fake.ts`, loaded from `data/` | the groups of links, and the line with the counts of the graph |
| An empty answer | a record without a link; and an id that the graph does not hold | `cx.noLinks`; `cx.missing` |
| The service away | 503, as the check does since Set 2; and a service whose database is empty | `cx.away` |

7. In each state the page keeps its length, has no error in the console, passes the check of contrast and axe, and its links to
   record pages work. In the state "away" the offers to start with are still there.
8. No test goes to a real address. The stand-in runs in the same process or on 127.0.0.1.
9. The stand-in grows slow with the number of relationships. Load at most 2,000 nodes for the browser check (`--nodes`), the most
   important first (the builder's number of 26 December 2026).
10. The database is shared by UAT and production, sleeps after 72 hours without a question, and is deleted after 30 days asleep
    (`09-graph-service.md`, section 9). The plan says so in one line, so that the founder starts the first sync near the first
    deploy.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-21 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-21-graph ../int-wo-21
   origin/main && cp -Rc node_modules ../int-wo-21/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. BUILD `node tools/graph/project.ts`. Keep the output. Compare each type with the table of `09-graph-service.md`: a type with 0
   relationships that the document promises is a question.
5. Count records by class against nodes by class. Each difference has its reason: `source`, or below the floor.
6. Set `MIN_NODES` to the number that the tool prints by rule 5. Then BUILD `node tools/graph/sync.ts --dry-run --offline
   --min-nodes <the same number>`. It must print the plan and "dry run: nothing was written". Run it once more with a number above
   the nodes: it must refuse.
7. The browser check, with the three states of rule 6, on the full museum. Then break each state once on purpose in your working
   copy (another word on the page), see the check fail, and put it back. Nothing of this is committed.
8. Look yourself: `node tools/dev/graph-local.mjs --port 8787 --nodes 2000`, and in a second shell `node tools/dev/serve.mjs
   --dist dist --graph http://127.0.0.1:8787`. Open `/connections/` at 390 and at 1440 pixels, follow every offer, then stop the
   graph service and load the page again. Stop both.
9. Put the plan into section 6 of `09-graph-service.md`, with the commit, the day and the command.
10. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `tests/graph-projection.test.ts`, `graph-sync.test.ts`, `graph-worker.test.js`, `graph-workflow.test.ts`,
  `graph-instance.test.js`, `connections.test.js`; `npm run check:browser`.
- `tests/graph-workflow.test.ts` holds `MIN_NODES` below the size of the projection: it must pass with the new number.
- New test: a record below the floor is no node. The tests of the three states come with phase A.
- Numbers to reach: nodes at or under 170,000 and relationships at or under 340,000; 0 relationships with an end that is no node;
  the launch check prints no line for `neo4j-sync.yml`.

## 8. Read what you made

- A fresh helper takes 40 records: 10 of importance 1, 10 with the most links, 10 at random, 10 with one link. For each it
  compares the relationships of the projection with the record line in `data/` and with the part "Connections" of the built page.
- It reads the 20 nodes with the most relationships (the builder's number of 26 December 2026) and says for each whether the number is
  plausible: a hub is often a wrong join.
- It follows the 6 or more pairs of `start.connections` and reads each step of the way against the record that states it.
- Look for: a relationship that runs the wrong way; two nodes for one person; a tie that the record calls "possibly" and the graph
  states as sure; a place of Western Sahara whose way leads through a line that the museum does not draw.

## 9. Done when

The pull request shows: nodes, relationships and types, each beside its limit in percent; records by class against nodes by class
with 0 unexplained differences; the plan as printed; the refusal as printed; `MIN_NODES` with its rule; the three states green,
and each seen failing once; 40 records and 20 hubs read, with 0 faults left; the plan in section 6 of `09-graph-service.md`. Both CI
jobs pass. The pull request says in words: "No sync was started."

## 10. Stop and ask

- The projection passes a load limit, or 85% of a free limit.
- The dry run refuses for another reason than `--min-nodes`.
- A state of the page cannot be made with the stand-in.
- A repair would need another `PROJECTION_VERSION`: the Worker and the database must then change together.
- Anything asks for a secret or a connection.
