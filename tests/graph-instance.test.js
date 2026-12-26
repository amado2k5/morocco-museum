// The two small tools for the AuraDB instance: `check` reads and never writes, `awake` writes the one heartbeat that
// the graph Worker writes too. Both say in plain words what to do when the instance does not answer, and no line of
// them holds a connection value. Both refuse an instance that is not this museum's: by its address, and by the stamp
// of the last sync.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { main } from '../tools/graph/instance.mjs';
import * as S from '../workers/graph/src/statements.js';
import { FakeNeo4j } from './graph-fake.ts';

/** The stand-in for the id of an instance, and the stamp of the museum of these tests. */
const INSTANCE = '0a1b2c3d';
const STAMP = 'test-museum';
const env = { NEO4J_URI: `neo4j+s://${INSTANCE}.hidden-host.databases.example`, NEO4J_USERNAME: 'reader', NEO4J_PASSWORD: 'not-a-real-password', NEO4J_DATABASE: 'testdb' };
const fake = () => new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
const squeeze = (text) => text.replace(/\s+/g, ' ').trim();
const WRITES = /\b(MERGE|CREATE|SET|DELETE|REMOVE)\b/;
async function run(argv, db, over = {}, expected = { instance: INSTANCE, stamp: STAMP }) {
  const lines = [];
  const code = await main(argv, { env: { ...env, ...over }, log: (line) => lines.push(line), fetch: db.fetch, sleep: async () => {}, ...expected });
  const out = lines.join('\n');
  for (const secret of ['hidden-host', INSTANCE, env.NEO4J_PASSWORD, env.NEO4J_DATABASE, db.authorization, db.authorization.slice(6)]) assert.ok(!out.includes(secret), `a connection value is printed: ${secret}`);
  return { code, out };
}

test('check reads an empty database, says what is missing, and writes nothing', async () => {
  const db = fake();
  const { code, out } = await run(['check'], db);
  assert.equal(code, 0, out);
  assert.match(out, /^Connected: the instance answers, and its address names this museum's instance\. No sync has stamped the database yet\.$/m);
  assert.match(out, /Nodes: 0 \(0\.0 % of the Free limit\)\. Relationships: 0 \(0\.0 %\)\./);
  assert.match(out, /Last sync: none\. The database is empty: start the workflow "Neo4j sync" on main with "Dry run" off\./);
  assert.match(out, /Last heartbeat: none yet\./);
  // Two questions: whose database it is, and what it holds. Neither writes.
  assert.deepEqual(db.calls.map((c) => c.statement), [squeeze(S.STAMP), squeeze(S.HEALTH)]);
  assert.equal(db.writes, 0);
  for (const call of db.calls) assert.doesNotMatch(call.statement, WRITES);
});

test('check tells a load that is at work or broke off from an empty database', async () => {
  const db = fake();
  db.meta.set('sync', { id: 'sync', stamp: STAMP, loading: 'f'.repeat(16) });
  const first = await run(['check'], db);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /A load is at work, or one broke off\. If no run of the workflow "Neo4j sync" is at work, start it again on main with "Dry run" off\./);
  assert.match(first.out, /Last sync: none that ended\./);
  assert.doesNotMatch(first.out, /The database is empty/);
  db.meta.set('sync', { id: 'sync', stamp: STAMP, commit: 'c0ffee0123456789', rev: 'r1', at: '2026-12-24T06:00:00Z', nodes: 2, rels: 1, loading: 'f'.repeat(16) });
  const later = await run(['check'], db);
  assert.match(later.out, /A load is at work, or one broke off/);
  assert.match(later.out, /Last sync: 2026-12-24T06:00:00Z/);
});

test('awake writes the heartbeat of the graph Worker, and check then shows it', async () => {
  const db = fake();
  const { code, out } = await run(['awake'], db);
  assert.equal(code, 0, out);
  assert.match(out, /^The heartbeat is written: \d{4}-\d\d-\d\dT[\d:.]+Z\. The 72 hours/);
  assert.equal(db.writes, 1);
  // It asks whose database it is, then it writes the mark. Nothing else is sent.
  assert.deepEqual(db.calls.map((c) => c.statement), [squeeze(S.STAMP), squeeze(S.HEARTBEAT)]);
  // A second day changes the same node: the database does not grow.
  await run(['awake'], db);
  assert.deepEqual([...db.meta.keys()], ['heartbeat']);
  assert.equal(db.nodes.size, 0);
  assert.match((await run(['check'], db)).out, /Last heartbeat: \d{4}-/);
});

test('an address of another instance is refused before any request, and the message holds no part of it', async () => {
  const others = ['neo4j+s://ffff0000.hidden-host.databases.example', `neo4j+s://x${INSTANCE}.hidden-host.databases.example`, `neo4j+s://${INSTANCE}`,
    `neo4j+s://${INSTANCE}.x:pw@ffff0000.hidden-host.databases.example`, 'http://127.0.0.1:7474'];
  for (const command of ['check', 'awake']) {
    for (const uri of others) {
      const db = fake();
      const { code, out } = await run([command], db, { NEO4J_URI: uri });
      assert.equal(code, 1, `${command} ${uri}`);
      assert.equal(out, "::error::neo4j: the NEO4J_URI secret does not name this museum's instance", 'one line, and not the advice for a paused instance');
      for (const part of [uri, 'ffff0000', 'databases.example', '127.0.0.1', '7474', 'neo4j+s']) assert.ok(!out.includes(part), `${uri}: the message holds "${part}"`);
      assert.equal(db.calls.length, 0, 'no request was sent');
      assert.equal(db.writes, 0);
    }
  }
  // Without an id from the test, the tool expects the instance of site/config/site.json: the stand-in is refused.
  const db = fake();
  const real = await run(['awake'], db, {}, { stamp: STAMP });
  assert.equal(real.code, 1);
  assert.match(real.out, /does not name this museum's instance$/);
  assert.equal(db.calls.length, 0);
});

test('a database that carries the stamp of another museum is refused: check says so, and awake writes nothing', async () => {
  for (const stamp of ['another-museum', 'Test-Museum', undefined]) {
    for (const command of ['check', 'awake']) {
      const db = fake();
      db.meta.set('sync', { id: 'sync', commit: 'abc', rev: 'r1', ...(stamp === undefined ? {} : { stamp }) });
      const { code, out } = await run([command], db);
      assert.equal(code, 1, `${command} ${stamp}`);
      assert.equal(out, '::error::neo4j: the database carries the stamp of another museum. The four NEO4J_ secrets point to an instance that this museum does not own. Nothing was written.');
      assert.ok(!out.includes('another-museum'), 'the stamp of the other museum is not printed');
      assert.deepEqual(db.calls.map((c) => c.statement), [squeeze(S.STAMP)], 'only the stamp was read');
      assert.equal(db.writes, 0);
      assert.equal(db.meta.has('heartbeat'), false);
    }
  }
  // The stamp of this museum passes, and check names it.
  const own = fake();
  own.meta.set('sync', { id: 'sync', stamp: STAMP, commit: 'c0ffee0123456789', rev: 'r1', at: '2026-12-24T06:00:00Z', nodes: 3, rels: 2 });
  assert.equal((await run(['awake'], own)).code, 0);
  assert.equal(own.writes, 1);
  const checked = await run(['check'], own);
  assert.equal(checked.code, 0, checked.out);
  assert.match(checked.out, /^Connected: the instance answers, and its address names this museum's instance\. The database carries this museum's stamp\.$/m);
  assert.match(checked.out, /Last sync: 2026-12-24T06:00:00Z, commit c0ffee012345, 3 records and 2 links\./);
});

test('an instance that does not answer makes the run red, and the message says how to wake it', async () => {
  for (const command of ['check', 'awake']) {
    const db = fake();
    for (let i = 0; i < 4; i++) db.failures.push({ kind: 'network', code: 'ENOTFOUND' });
    const { code, out } = await run([command], db);
    assert.equal(code, 1);
    assert.match(out, /^::error::neo4j: the instance did not answer \(ENOTFOUND\), after 4 tries\. .*open the Aura console \(console\.neo4j\.io\)/);
    assert.equal(out.split('\n').length, 1, 'one line, so GitHub shows all of it');
    assert.equal(db.writes, 0);
  }
});

test('a refused login and a missing secret are not called a pause', async () => {
  const refused = await run(['awake'], fake(), { NEO4J_USERNAME: 'another' });
  assert.equal(refused.code, 1);
  assert.match(refused.out, /^::error::neo4j: the instance refused the credentials$/);
  const missing = await run(['check'], fake(), { NEO4J_DATABASE: '' });
  assert.equal(missing.code, 1);
  assert.match(missing.out, /^::error::neo4j: not set: NEO4J_DATABASE\./);
  assert.doesNotMatch(missing.out, /paused/);
});

test('the summary of the run holds the same lines, and a wrong command is refused', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-instance-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'summary.md');
  await run(['check', '--summary', file], fake());
  assert.match(readFileSync(file, 'utf8'), /^### Neo4j: check\n\n- Connected: /);
  await assert.rejects(run(['delete'], fake()), /the command is "check" or "awake"/);
  await assert.rejects(run([], fake()), /the command is/);
  await assert.rejects(run(['check', '--force'], fake()), /unknown option --force/);
});
