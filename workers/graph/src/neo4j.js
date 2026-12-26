// The Worker's only door to the database: Neo4j's Query API over HTTPS
// (https://neo4j.com/docs/query-api/current/query/). One POST for each statement to
// `https://<host>/db/<database>/query/v2`, Basic authentication, parameters always apart from the statement text.
// What the database answers on a failure never goes on to a visitor: every message here is a fixed text.

/**
 * Every message about the database that can leave the Worker. The smoke test of a deploy reads them too
 * (tools/deploy/smoke-parts.mjs): it must tell a database that rests from a Worker that has no connection.
 */
export const SAYS = Object.freeze({
  notConfigured: 'The graph database is not configured.',
  notThisMuseum: "The NEO4J_URI secret does not name this museum's instance.",
  otherStamp: 'The graph database carries the stamp of another museum.',
  refused: 'The graph database refused the connection.',
  silent: 'The graph database did not answer.',
  resting: 'The graph database is not available. It may be paused or starting.',
  error: 'The graph database reported an error.',
  loading: 'The graph is being loaded.',
  slow: 'The question took too long to answer.',
});

/** A failure of the database or of the road to it. `status` is what the Worker answers with. */
export class GraphUnavailable extends Error {
  constructor(message, status = 503) {
    super(message);
    this.status = status;
  }
}

/**
 * Refuses a database that the sync of another museum stamped. `row` is an answer to a statement that reads the node
 * `Meta {id: 'sync'}`: `found` says whether the node is there, `stamp` is the name that the sync wrote on it. The stamp
 * of this museum is its name, the variable MUSEUM. A Worker that does not know its name cannot tell, so it refuses too.
 * A database with no such node, before the first sync, is not refused here. The message holds no value.
 */
export function assertOwn(row, env) {
  if (row?.found === true && (!env.MUSEUM || row.stamp !== env.MUSEUM)) throw new GraphUnavailable(SAYS.otherStamp);
}

/**
 * The Query API address of an instance. Aura gives `neo4j+s://<host>`; the Query API is that host over HTTPS. A
 * user part in the address is dropped: credentials travel only in the Authorization header.
 */
export function queryUrl(uri, database) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(String(database ?? ''))) throw new GraphUnavailable(SAYS.notConfigured);
  const m = /^([a-z][a-z0-9+]*):\/\/([^/?#]+)/i.exec(String(uri ?? '').trim());
  if (!m) throw new GraphUnavailable(SAYS.notConfigured);
  const scheme = m[1].toLowerCase();
  const host = m[2].slice(m[2].lastIndexOf('@') + 1);
  if (!/^[A-Za-z0-9.\-[\]:]+$/.test(host)) throw new GraphUnavailable(SAYS.notConfigured);
  const base = scheme === 'http' || scheme === 'https' ? `${scheme}://${host}` : `https://${host.replace(/:\d+$/, '')}`;
  return `${base}/db/${database}/query/v2`;
}

/**
 * True when the host name of the address begins with the id of the instance and a dot (`<id>.databases…`). A user
 * part and a port are not part of the host name. An address that cannot be read, or an id that is not one part of a
 * host name, gives false. The tools have the same rule (tools/graph/neo4j.ts); a test holds the two together.
 */
export function namesInstance(uri, instance) {
  const id = String(instance ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(id)) return false;
  const m = /^[a-z][a-z0-9+]*:\/\/([^/?#]+)/i.exec(String(uri ?? '').trim());
  if (!m) return false;
  const host = m[1].slice(m[1].lastIndexOf('@') + 1).replace(/:\d+$/, '').toLowerCase();
  return host.startsWith(`${id}.`);
}

/**
 * The one way to the database. Every question and the heartbeat pass through here, so the rule below holds for all
 * of them: the address in the secret must name this museum's instance. The id of the instance is the variable
 * GRAPH_INSTANCE of the configuration file. It is public; the four secrets are not. If the secrets ever held the
 * values of another museum, the Worker would refuse here, before any request, and neither read nor write there.
 * @param {{GRAPH_INSTANCE?: string, NEO4J_URI?: string, NEO4J_USERNAME?: string, NEO4J_PASSWORD?: string, NEO4J_DATABASE?: string}} env
 * @param {typeof fetch} fetchImpl
 */
export function connect(env, fetchImpl) {
  // All four values are secrets of the Worker. The database name is never guessed.
  if (!env.NEO4J_URI || !env.NEO4J_USERNAME || !env.NEO4J_PASSWORD || !env.NEO4J_DATABASE) {
    throw new GraphUnavailable(SAYS.notConfigured);
  }
  // A Worker that does not know its instance cannot tell, so it refuses too. The message holds no value.
  if (!namesInstance(env.NEO4J_URI, env.GRAPH_INSTANCE)) throw new GraphUnavailable(SAYS.notThisMuseum);
  const url = queryUrl(env.NEO4J_URI, env.NEO4J_DATABASE);
  const bytes = new TextEncoder().encode(`${env.NEO4J_USERNAME}:${env.NEO4J_PASSWORD}`);
  const auth = 'Basic ' + btoa(String.fromCharCode(...bytes));
  return {
    /**
     * Runs one statement. `seconds` is the limit that the server puts on the transaction.
     * @returns {Promise<Record<string, any>[]>} one object for each row, keyed by the RETURN names
     */
    async run(statement, parameters = {}, seconds = 10) {
      let res;
      let json;
      try {
        res = await fetchImpl(url, {
          method: 'POST',
          headers: { authorization: auth, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ statement: statement.replace(/\s+/g, ' ').trim(), parameters, maxExecutionTime: seconds }),
          signal: AbortSignal.timeout((seconds + 5) * 1000),
        });
      } catch {
        throw new GraphUnavailable(SAYS.silent);
      }
      try { json = await res.json(); } catch { json = null; }
      if (res.status === 401 || res.status === 403) throw new GraphUnavailable(SAYS.refused);
      const err = json?.errors?.[0];
      if (err) {
        // A statement that its time limit cut off is the size of the question, not an outage.
        if (/TransactionTimedOut|TransactionTerminated|Terminated/i.test(`${err.code} ${err.message}`)) {
          throw new GraphUnavailable(SAYS.slow, 504);
        }
        throw new GraphUnavailable(SAYS.error);
      }
      if (!res.ok || !json?.data) throw new GraphUnavailable(SAYS.resting);
      const { fields = [], values = [] } = json.data;
      return values.map((v) => Object.fromEntries(fields.map((f, i) => [f, v[i]])));
    },
  };
}
