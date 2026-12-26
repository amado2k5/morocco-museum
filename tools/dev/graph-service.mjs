// The graph service without a database: the real Worker code answers from the stand-in database of the tests
// (tests/graph-fake.ts), loaded by the real sync with the most important records of data/. It listens nowhere and asks
// nobody: a caller hands it a Request and gets the Response. tools/dev/graph-local.mjs puts it on a port, and the browser
// check asks it for the pages of the Connections.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Neo4jClient, splitStatements } from '../graph/neo4j.ts';
import { projectData } from '../graph/project.ts';
import { sync } from '../graph/sync.ts';
import { ROOT } from '../ingest/lib/paths.ts';
import { handleRequest } from '../../workers/graph/src/service.js';
import * as S from '../../workers/graph/src/statements.js';
import { FakeCache, FakeNeo4j } from '../../tests/graph-fake.ts';

// A made-up id of an instance and a host that begins with it, as the host of an instance does: the Worker refuses
// an address that does not begin with its GRAPH_INSTANCE.
const INSTANCE = 'local';
/** The name of the museum in the Worker, and the stamp that the sync below writes: the two are the same name. */
const MUSEUM = 'morocco-museum';
const HOST = `${INSTANCE}.graph.test`;

/**
 * A graph service with the `nodes` most important records; with `nodes` 0 its database is empty, as before the first sync.
 * `want` is what was loaded, and `answer` is the service.
 * @param {number} nodes
 */
export async function graphService(nodes) {
  const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
  const want = nodes > 0 ? projectData({ maxNodes: nodes }) : { nodes: [], rels: [] };
  if (nodes > 0) {
    const client = new Neo4jClient({ uri: `neo4j+s://${HOST}`, username: fake.username, password: fake.password, database: fake.database },
      { fetch: fake.fetch, sleep: async () => {} });
    const schema = splitStatements(readFileSync(join(ROOT, 'tools', 'graph', 'schema.cypher'), 'utf8'));
    await sync(client, want, {
      dryRun: false, allowLargeDelete: true, minNodes: 1, batch: 2000, page: 5000, commit: '0'.repeat(40), at: () => new Date().toISOString(),
      stamp: MUSEUM, schema, log: () => {},
    });
  }
  const env = {
    MUSEUM, ENVIRONMENT: 'local', GRAPH_INSTANCE: INSTANCE, ALLOWED_ORIGINS: 'localhost', CACHE_SECONDS: '0',
    NEO4J_URI: `neo4j+s://${HOST}`, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database,
  };
  const deps = { fetch: fake.fetch, cache: new FakeCache(), now: () => Date.now() };
  /** @param {Request} request */
  const answer = (request) => handleRequest(request, env, {}, deps);
  return { want, answer };
}
