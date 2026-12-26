#!/usr/bin/env node
// Asks the AuraDB instance how it is, and keeps it awake. Two commands, one small statement each:
//
//   node tools/graph/instance.mjs check [--summary <file>]   reads: how full it is, the last sync, the last heartbeat
//   node tools/graph/instance.mjs awake [--summary <file>]   writes the heartbeat, as the graph Worker does each day
//   Environment variables: NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE.
//
// `check` is the workflow "Neo4j connection check", started by hand. `awake` is the workflow "Neo4j keep awake", started
// by hand. A Free instance pauses after 72 hours without activity (docs/engineering/09-graph-service.md, section 9).
// The cron of a deployed graph Worker writes the heartbeat once a day; before the first deploy there is no such
// Worker, and the owner starts "Neo4j keep awake".
//
// Both use the museum's own client (neo4j.ts) and the statements of the graph Worker, so no package is installed beside
// the secrets, and a check that passes has asked exactly what the Worker asks. No connection value is ever printed.
//
// Both ask first whether the instance is this museum's. The address must begin with the id of this museum's instance
// (`configFrom` in neo4j.ts refuses any other before a request is sent). Then the stamp of the last sync is read: a
// database that the sync of another museum stamped is refused, and `awake` writes nothing into it. A database with no
// stamp yet, before the first sync, passes.
import { appendFileSync } from 'node:fs';
import { FREE_TIER } from '../../workers/graph/src/handlers.js';
import { HEALTH, HEARTBEAT, STAMP } from '../../workers/graph/src/statements.js';
import { isMain, parseArgs } from '../deploy/lib/args.mjs';
import { Neo4jClient, Neo4jError, OTHER_STAMP, configFrom, museumInstance, museumStamp } from './neo4j.ts';

const whole = (n) => Number(n ?? 0).toLocaleString('en-US');
const share = (n, max) => `${((Number(n ?? 0) / max) * 100).toFixed(1)} %`;

/**
 * Stops when the database carries the stamp of another museum. Returns true when it carries this museum's stamp, and
 * false when no sync has stamped it yet. It reads and never writes. The message of the refusal is a fixed text.
 */
export async function ownStamp(db, stamp) {
  const [meta] = (await db.run(STAMP)).rows;
  if (meta?.found !== true) return false;
  if (meta.stamp !== stamp) throw new Neo4jError(OTHER_STAMP);
  return true;
}

/** What the instance holds, as lines of text. It reads and never writes. */
export async function check(db, stamp) {
  const stamped = await ownStamp(db, stamp);
  const [row] = (await db.run(HEALTH)).rows;
  return [
    `Connected: the instance answers, and its address names this museum's instance. ${stamped ? "The database carries this museum's stamp." : 'No sync has stamped the database yet.'}`,
    `Nodes: ${whole(row?.nodes)} (${share(row?.nodes, FREE_TIER.nodes)} of the Free limit). Relationships: ${whole(row?.rels)} (${share(row?.rels, FREE_TIER.relationships)}).`,
    ...(row?.loading ? ['A load is at work, or one broke off. If no run of the workflow "Neo4j sync" is at work, start it again on main with "Dry run" off. Until a load ends, the graph Worker answers no question.'] : []),
    row?.rev ? `Last sync: ${row.synced}, commit ${String(row.commit).slice(0, 12)}, ${whole(row.records)} records and ${whole(row.edges)} links.` : row?.loading ? 'Last sync: none that ended.' : 'Last sync: none. The database is empty: start the workflow "Neo4j sync" on main with "Dry run" off.',
    row?.heartbeat ? `Last heartbeat: ${row.heartbeat}.` : 'Last heartbeat: none yet.',
  ];
}

/** Writes the heartbeat: one node, one property, the same one every day. Never into another museum's database. */
export async function awake(db, stamp, now = Date.now) {
  await ownStamp(db, stamp);
  const at = new Date(now()).toISOString();
  const [row] = (await db.run(HEARTBEAT, { at })).rows;
  if (row?.at !== at) throw new Error('neo4j: the heartbeat was sent and is not in the database');
  return [`The heartbeat is written: ${at}. The 72 hours of the Free instance begin again.`];
}

const COMMANDS = { check, awake };
const RESTING = 'A Free instance pauses after 72 hours without activity: open the Aura console (console.neo4j.io), look at the state of the instance, resume it when it is paused, wait until it runs, and start this workflow again. An instance that stays paused for more than 30 days is deleted. See docs/engineering/09-graph-service.md, section 9.';

/**
 * The command line. Returns the exit code. `fetch` and `sleep` are replaced in tests. `instance` is the id of the
 * instance that the address must name, and `stamp` is the stamp of this museum: site/config/site.json and the name
 * of the package give them, unless a test gives others.
 */
export async function main(argv, { env = process.env, log = console.log, fetch: send = undefined, sleep = undefined, instance = undefined, stamp = undefined } = {}) {
  const [command, ...rest] = argv;
  if (!Object.hasOwn(COMMANDS, command ?? '')) throw Object.assign(new Error('the command is "check" or "awake"'), { usage: true });
  const options = parseArgs(rest, { values: ['summary'] });
  const note = (lines) => { if (options.summary) appendFileSync(options.summary, `### Neo4j: ${command}\n\n${lines.map((line) => `- ${line}`).join('\n')}\n`); };
  try {
    const db = new Neo4jClient(configFrom(env, instance ?? museumInstance()), { timeoutMs: 30_000, ...(send ? { fetch: send } : {}), ...(sleep ? { sleep } : {}) });
    const lines = await COMMANDS[command](db, stamp ?? museumStamp());
    for (const line of lines) log(line);
    note(lines);
    return 0;
  } catch (error) {
    // The messages of neo4j.ts are free of every connection value. Any other error is named by its kind only.
    const said = /^neo4j: /.test(error.message) ? error.message : `the check failed (${error.name})`;
    // A refused login, a missing secret, an instance of another museum or a wrong name of the database (a ClientError)
    // is not a pause.
    const lines = /not set|refused the credentials|NEO4J_|Neo\.ClientError/.test(said) ? [said] : [said, RESTING];
    log(`::error::${lines.join(' ')}`);
    note([`**Failed.** ${lines.join(' ')}`]);
    return 1;
  }
}

if (isMain(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\nusage: node tools/graph/instance.mjs <check|awake> [--summary <file>]` : error.message);
    process.exitCode = 2;
  }
}
