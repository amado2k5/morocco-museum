// The sync against a stand-in for Neo4j's Query API: the difference, the guards, the batches, the retries, and
// the rule that no connection value is ever printed. No test here uses a network.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { NOT_THIS_MUSEUM, Neo4jClient, Neo4jError, configFrom, museumInstance, museumStamp, namesInstance, networkCause, queryUrl, retryDelayMs, splitStatements } from '../tools/graph/neo4j.ts';
import { plannedNodes, project, recordsInCommit, type Projection } from '../tools/graph/project.ts';
import {
  SyncRefused, SyncSkipped, largeDelete, parseArgs, commitOf, plan, readStored, summary, sync, COUNT_RELS, MARK_LOADING, READ_PAGE, WRITE_META, type SyncOptions, type SyncResult,
} from '../tools/graph/sync.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { FakeNeo4j } from './graph-fake.ts';
import { PREDICATES, fixture } from './graph-fixture.ts';

const SCHEMA = splitStatements(readFileSync(join(ROOT, 'tools', 'graph', 'schema.cypher'), 'utf8'));
const HOST = 'abc12345.databases.example.test';
const want = (records: Rec[] = fixture(), limits: { maxNodes?: number; maxRels?: number } = {}): Projection =>
  project(records, { predicates: PREDICATES, ...limits });

function setup(fake = new FakeNeo4j()) {
  const waits: number[] = [];
  const client = new Neo4jClient(
    { uri: `neo4j+s://${HOST}`, username: fake.username, password: fake.password, database: fake.database },
    { fetch: fake.fetch, sleep: async (ms) => { waits.push(ms); } },
  );
  const log: string[] = [];
  let clock = 0;
  const options = (over: Partial<SyncOptions> = {}): SyncOptions => ({
    dryRun: false, allowLargeDelete: false, minNodes: 1, batch: 2000, page: 5000, commit: 'c0ffee0123456789c0ffee0123456789c0ffee01',
    at: () => { clock++; return '2026-12-24T06:00:00Z'; }, stamp: 'test-museum', schema: SCHEMA, log: (line) => log.push(line), ...over,
  });
  return { fake, client, log, waits, options, clockReads: () => clock };
}
const rejects = async (run: Promise<unknown>): Promise<Error> => {
  try { await run; } catch (e) { return e as Error; }
  throw new Error('the call did not fail');
};

test('the first sync writes every node and relationship, and the Meta node', async () => {
  const { fake, client, options } = setup();
  const p = want();
  const r = await sync(client, p, options());
  assert.equal(fake.nodes.size, p.nodes.length);
  assert.equal(fake.rels.length, p.rels.length);
  assert.deepEqual(r.plan, { nodeNew: 22, nodeChanged: 0, nodeRemove: 0, relAdd: 34, relRemove: 0, relWithNode: 0 });
  assert.deepEqual(r.written, { nodes: 22, rels: 34, nodesRemoved: 0, relsRemoved: 0, statements: r.written.statements });
  assert.deepEqual(r.after, { nodes: 23, rels: 34 });
  // Each node has the label of its class and exactly the projected properties.
  const sened = fake.nodes.get('person/sened')!;
  assert.deepEqual([...sened.labels].sort(), ['Person', 'Record']);
  assert.deepEqual(sened.props, p.nodes.find((n) => n.id === 'person/sened')!.props);
  assert.deepEqual(fake.meta.get('sync'), {
    id: 'sync', stamp: 'test-museum', commit: 'c0ffee0123456789c0ffee0123456789c0ffee01', rev: p.rev, at: '2026-12-24T06:00:00Z', nodes: 22, rels: 34, v: 1,
  });
  // The constraints and indexes come first, from schema.cypher.
  assert.equal(fake.schema.length, 4);
  assert.ok(fake.calls.findIndex((c) => c.statement.startsWith('CREATE CONSTRAINT')) < fake.calls.findIndex((c) => c.statement.startsWith('UNWIND')));
  assert.ok(SCHEMA.every((s) => /IF NOT EXISTS/.test(s)), 'every schema statement can run again');
  assert.match(SCHEMA[0], /^CREATE CONSTRAINT record_id IF NOT EXISTS FOR \(n:Record\) REQUIRE n\.id IS UNIQUE$/);
});

test('a second sync of the same graph writes no node and no relationship', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  const before = fake.calls.length;
  const r = await sync(client, want(), options());
  assert.deepEqual(r.plan, { nodeNew: 0, nodeChanged: 0, nodeRemove: 0, relAdd: 0, relRemove: 0, relWithNode: 0 });
  assert.deepEqual(r.stored, { nodes: 22, rels: 34 });
  const sent = fake.calls.slice(before).map((c) => c.statement);
  assert.ok(sent.every((s) => !s.startsWith('UNWIND $rows') && !s.startsWith('UNWIND $ids')), 'no row was written');
  assert.equal(sent.filter((s) => s === WRITE_META).length, 1);
});

test('only what is new, changed or removed is written', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  const next = fixture()
    .filter((r) => r.id !== 'object/loose-bead')                                                  // a record leaves git
    .map((r) => (r.id === 'person/meret' ? { ...r, label: 'Meret the Younger' } : r))               // a label changes
    .map((r) => (r.id === 'object/stela-of-sened' ? { ...r, rel: r.rel!.map((e) => (e[0] === 'held_by' ? ['held_by', e[1], { from: 1906 }] as typeof e : e)) } : r))
    .concat([{ id: 'person/new-scribe', kind: 'person', label: 'New Scribe', src: [{ id: 'source/test-notes' }], prov: { by: 'test', v: 1 }, imp: 3, rel: [['child_of', 'person/meret']] }]);
  const before = fake.calls.length;
  const p = want(next);
  const r = await sync(client, p, options({ allowLargeDelete: true }));
  // The bead's one edge leaves with its node. The held_by edge with a new year is one removal and one addition.
  assert.deepEqual(r.plan, { nodeNew: 1, nodeChanged: 1, nodeRemove: 1, relAdd: 2, relRemove: 1, relWithNode: 1 });
  assert.deepEqual(r.written, { nodes: 2, rels: 2, nodesRemoved: 1, relsRemoved: 1, statements: r.written.statements });
  const writes = fake.calls.slice(before).filter((c) => /^UNWIND/.test(c.statement));
  assert.deepEqual(writes.map((c) => (c.parameters.rows ?? c.parameters.ids).length), [1, 1, 2, 1, 1]);
  assert.match(writes[0].statement, /-\[r:HELD_BY\]->.* DELETE r$/);
  assert.match(writes[1].statement, /DETACH DELETE n$/);
  assert.deepEqual(writes[1].parameters.ids, ['object/loose-bead']);
  // The store now equals the new projection, row for row.
  assert.equal(fake.nodes.get('person/meret')!.props.label, 'Meret the Younger');
  assert.ok(!fake.nodes.has('object/loose-bead'));
  assert.deepEqual([...fake.nodes.keys()].sort(), p.nodes.map((n) => n.id));
  assert.deepEqual(fake.rels.map((x) => `${x.a}|${x.type}|${x.b}|${x.props.h}`).sort(), p.rels.map((x) => x.key));
  assert.equal(fake.rels.find((x) => x.type === 'HELD_BY')!.props.from, 1906);
  assert.equal(fake.meta.get('sync')!.rev, p.rev);
});

test('a run that stopped half way is finished by the next run', async () => {
  const { fake, client, options } = setup();
  // The third write statement fails for good: some nodes are stored, no relationship, and the Meta node says
  // that a load has begun: it carries the stamp, and no revision, for there is no whole graph to name.
  let writes = 0;
  const failing = new Neo4jClient({ uri: `neo4j+s://${HOST}`, username: fake.username, password: fake.password, database: fake.database }, {
    fetch: (url, init) => {
      if (/"statement":"UNWIND/.test(String(init.body)) && ++writes === 3) return Promise.resolve(new Response('{"errors":[{"code":"Neo.ClientError.General.Stop","message":"stop"}]}', { status: 400 }));
      return fake.fetch(url, init);
    },
  });
  await assert.rejects(sync(failing, want(), options({ batch: 3 })), /Neo\.ClientError\.General\.Stop/);
  assert.ok(fake.nodes.size > 0 && fake.nodes.size < 22);
  assert.deepEqual(fake.meta.get('sync'), { id: 'sync', stamp: 'test-museum', loading: want().rev });
  // A run that never does the first load does not finish one either.
  assert.ok(await rejects(sync(client, want(), options({ firstLoad: false }))) instanceof SyncSkipped);
  const r = await sync(client, want(), options());
  assert.equal(r.plan.nodeNew, 22 - r.stored.nodes);
  assert.equal(fake.nodes.size, 22);
  assert.equal(fake.rels.length, 34);
});

test('the database says that it is being loaded from before the first changed row until the counts agree', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  // The first load: the mark is the first write after the schema, and the revision comes after the last count.
  const order = fake.calls.map((c) => c.statement);
  const firstRow = order.findIndex((s) => s.startsWith('UNWIND'));
  assert.equal(order.indexOf(MARK_LOADING), firstRow - 1);
  assert.deepEqual(fake.calls[firstRow - 1].parameters, { stamp: 'test-museum', rev: want().rev });
  assert.equal(order.at(-1), WRITE_META);
  assert.ok(order.indexOf(COUNT_RELS) > firstRow);
  assert.equal('loading' in fake.meta.get('sync')!, false);
  // A run with nothing to change marks nothing: the graph answers all the time.
  const mark = fake.calls.length;
  await sync(client, want(), options());
  assert.ok(!fake.calls.slice(mark).some((c) => c.statement === MARK_LOADING));

  // A later sync stops after its rows and before its counts: the old revision stays, beside the mark.
  const next = want(fixture().map((r) => (r.id === 'person/meret' ? { ...r, label: 'Meret the Younger' } : r)));
  const failing = new Neo4jClient({ uri: `neo4j+s://${HOST}`, username: fake.username, password: fake.password, database: fake.database }, {
    fetch: (url, init) => (JSON.parse(String(init.body)).statement === COUNT_RELS
      ? Promise.resolve(new Response('{"errors":[{"code":"Neo.ClientError.General.Stop","message":"stop"}]}', { status: 400 })) : fake.fetch(url, init)),
  });
  await assert.rejects(sync(failing, next, options()), /General\.Stop/);
  assert.deepEqual([fake.meta.get('sync')!.rev, fake.meta.get('sync')!.loading], [want().rev, next.rev]);
  // Every row is there, so the next run has no difference to write. It finishes the load all the same.
  const r = await sync(client, next, options());
  assert.deepEqual([r.written.nodes, r.written.rels], [0, 0]);
  assert.deepEqual([fake.meta.get('sync')!.rev, 'loading' in fake.meta.get('sync')!], [next.rev, false]);

  // Counts that differ from the projection leave the mark: nobody reads a graph that is not whole.
  const short = new Neo4jClient({ uri: `neo4j+s://${HOST}`, username: fake.username, password: fake.password, database: fake.database }, {
    fetch: async (url, init) => { if (JSON.parse(String(init.body)).statement === COUNT_RELS) fake.rels.pop(); return fake.fetch(url, init); },
  });
  await assert.rejects(sync(short, want(), options()), /after the run the database holds 22 records and 33 relationships/);
  assert.deepEqual([fake.meta.get('sync')!.rev, fake.meta.get('sync')!.loading], [next.rev, want().rev]);
});

test('rows travel in batches, and the stored hashes are read in pages', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options({ batch: 4, page: 5 }));
  const rows = fake.calls.filter((c) => c.statement.startsWith('UNWIND $rows'));
  assert.ok(rows.every((c) => c.parameters.rows.length <= 4));
  assert.equal(rows.filter((c) => /SET n:Person$/.test(c.statement)).map((c) => c.parameters.rows.length).join(','), '4,1');
  // Reading back: 22 records in pages of 5 is five pages, each after the last id of the page before.
  const before = fake.calls.length;
  const stored = await readStored(client, 5);
  const pages = fake.calls.slice(before);
  assert.equal(pages.length, 5);
  assert.ok(pages.every((c) => c.statement === READ_PAGE && c.parameters.limit === 5));
  assert.equal(pages[0].parameters.after, '');
  assert.equal(pages[1].parameters.after, [...fake.nodes.keys()].sort()[4]);
  assert.equal(stored.nodes.size, 22);
  assert.equal(stored.rels.size, 34);
});

test('a value reaches a statement only as a parameter', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  const texts = [...new Set(fake.calls.map((c) => c.statement))];
  for (const text of texts) {
    assert.ok(!/person\/|place\/|Reed|Sened|c0ffee|test-museum|2026-12-24/.test(text), `a value is written into: ${text}`);
  }
  // The only names in a write statement are a class label or a relationship type.
  const written = texts.filter((t) => t.startsWith('UNWIND $rows'));
  assert.ok(written.every((t) => /SET n:[A-Z][a-z]+$/.test(t) || /-\[r:[A-Z_]+[ \]]/.test(t)));
});

test('a dry run reads and writes nothing; an offline dry run needs no database at all', async () => {
  const { fake, client, options, log, clockReads } = setup();
  const r = await sync(client, want(), options({ dryRun: true }));
  assert.equal(fake.writes, 0);
  assert.equal(fake.nodes.size, 0);
  assert.equal(fake.schema.length, 0);
  assert.equal(fake.meta.size, 0);
  assert.deepEqual(r.plan, { nodeNew: 22, nodeChanged: 0, nodeRemove: 0, relAdd: 34, relRemove: 0, relWithNode: 0 });
  assert.deepEqual(r.written, { nodes: 0, rels: 0, nodesRemoved: 0, relsRemoved: 0, statements: 0 });
  assert.equal(r.after, null);
  assert.ok(fake.calls.length > 0, 'a dry run with a database reads the stored hashes');
  assert.match(log.join('\n'), /plan: nodes 22 new, 0 changed, 0 to remove; relationships 34 to add, 0 to remove/);
  assert.match(log.join('\n'), /dry run: nothing was written/);

  const offline = await sync(null, want(), options({ dryRun: true }));
  assert.equal(offline.offline, true);
  assert.deepEqual(offline.plan, r.plan);
  assert.equal(clockReads(), 0, 'a dry run never asks for the time');
  await assert.rejects(sync(null, want(), options({ dryRun: false })), /needs a database/);
});

test('the sync refuses a large delete unless it is allowed', async () => {
  assert.equal(largeDelete(0, 0), false);
  assert.equal(largeDelete(20, 1000), false, '2% exactly is allowed');
  assert.equal(largeDelete(21, 1000), true, 'more than 2%');
  assert.equal(largeDelete(500, 180_000), false);
  assert.equal(largeDelete(501, 180_000), true, 'more than 500, though under 2%');

  const { fake, client, options } = setup();
  await sync(client, want(), options());
  const fewer = fixture().filter((r) => r.id !== 'object/loose-bead');
  const writes = fake.writes;
  const e = await rejects(sync(client, want(fewer), options()));
  assert.ok(e instanceof SyncRefused);
  assert.match(e.message, /removes 1 of 22 stored nodes/);
  assert.match(e.message, /--allow-large-delete/);
  assert.ok(!e.message.includes('loose-bead'), 'the message has counts only');
  assert.match(e.detail, /object\/loose-bead/);
  assert.equal(e.result?.plan.nodeRemove, 1);
  assert.equal(fake.writes, writes, 'a refused run writes nothing, not even the schema');
  assert.ok(fake.nodes.has('object/loose-bead'));
  // A dry run reports the same refusal.
  await assert.rejects(sync(client, want(fewer), options({ dryRun: true })), SyncRefused);
  // With the argument, the node goes.
  await sync(client, want(fewer), options({ allowLargeDelete: true }));
  assert.ok(!fake.nodes.has('object/loose-bead'));
});

test('the sync refuses a large delete of relationships too, those that leave with their node counted', async () => {
  assert.equal(largeDelete(1000, 60_000, 'rels'), false);
  assert.equal(largeDelete(1001, 60_000, 'rels'), true, 'more than 1,000, though under 2%');
  assert.equal(largeDelete(501, 60_000, 'rels'), false, 'the count of the nodes is not the count of the relationships');
  assert.equal(largeDelete(21, 1000, 'rels'), true, 'more than 2%');

  // Every node stays, and the records lose their links to the place where they were found: no guard on nodes sees that.
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  const bare = fixture().map((r) => (r.id === 'object/stela-of-sened' ? { ...r, rel: r.rel!.slice(0, 1) } : r));
  const lost = 34 - want(bare).rels.length;
  assert.ok(lost > 0 && want(bare).nodes.length === 22);
  const writes = fake.writes;
  const e = await rejects(sync(client, want(bare), options()));
  assert.ok(e instanceof SyncRefused);
  assert.match(e.message, new RegExp(`removes ${lost} of 34 stored relationships: more than 2% or more than 1000\\.`));
  assert.match(e.message, /--allow-large-delete/);
  assert.equal(e.result?.plan.nodeRemove, 0);
  assert.equal(fake.writes, writes, 'nothing is written, not even the mark of a load');
  await assert.rejects(sync(client, want(bare), options({ dryRun: true })), SyncRefused);
  await sync(client, want(bare), options({ allowLargeDelete: true }));
  assert.equal(fake.rels.length, 34 - lost);

  // A node takes its links with it. Both numbers are in one refusal, so nobody lifts the guard for the smaller one alone.
  const two = setup();
  await sync(two.client, want(), two.options());
  const less = want(fixture().filter((r) => r.id !== 'person/sened'));
  const both = await rejects(sync(two.client, less, two.options()));
  assert.match(both.message, new RegExp(`removes 1 of 22 stored nodes: .*; removes ${34 - less.rels.length} of 34 stored relationships`));
});

test('the sync refuses a projection that is too small, before it reads anything', async () => {
  const { fake, client, options } = setup();
  const e = await rejects(sync(client, want(), options({ minNodes: 23 })));
  assert.ok(e instanceof SyncRefused);
  assert.match(e.message, /22 nodes, fewer than --min-nodes 23/);
  assert.equal(fake.calls.length, 0);
  await sync(client, want(), options({ minNodes: 22 }));
});

test('a first load writes every record that the plan counts, or nothing; a later run has the guard on what it removes', async () => {
  const half = (): Projection => { const p = want(); return { ...p, nodes: p.nodes.slice(0, 11), rels: [] }; };
  const { fake, client, options } = setup();
  assert.equal(plannedNodes(want().report), 22);
  // The least number of nodes lets half of the graph through; the count of the plan does not.
  const e = await rejects(sync(client, half(), options()));
  assert.ok(e instanceof SyncRefused);
  assert.match(e.message, /first load.*11 nodes and 0 relationships.*22 and 34/);
  assert.equal(fake.nodes.size, 0);
  assert.ok(!fake.calls.some((c) => /UNWIND|MERGE|CREATE/.test(c.statement)), 'nothing was written');
  assert.ok(await rejects(sync(client, { ...want(), nodes: want().nodes.slice(1) }, options())) instanceof SyncRefused);
  // A lost relationship counts as much, and the dry run says the same before anybody starts the load.
  assert.ok(await rejects(sync(client, { ...want(), rels: want().rels.slice(1) }, options())) instanceof SyncRefused);
  assert.ok(await rejects(sync(null, half(), options({ dryRun: true }))) instanceof SyncRefused);
  // A checkout that lost records: the plan counts what it can read, so the commit is asked how many it holds.
  const lost = await rejects(sync(client, want(), options({ records: { read: 22, committed: 40 } })));
  assert.match(lost.message, /first load.*22 records.*40/);
  assert.equal(fake.nodes.size, 0);
  // A limit leaves records out and says so: the plan counts without them.
  const cut = want(fixture(), { maxNodes: 10 });
  assert.equal(plannedNodes(cut.report), 10);
  // A load that broke off is still a first load. Afterwards the guard on what a run removes holds, as before.
  fake.meta.set('sync', { id: 'sync', stamp: 'test-museum', loading: 'x' });
  assert.ok(await rejects(sync(client, half(), options())) instanceof SyncRefused);
  await sync(client, want(), options({ records: { read: 40, committed: 40 } }));
  assert.equal(fake.nodes.size, 22);
  assert.match((await rejects(sync(client, half(), options()))).message, /^the plan removes 11 of 22 stored nodes/);
});

test('the records of a commit are counted in git, and a checkout that lost a file has fewer', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'museum-commit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd: dir });
  for (const [file, text] of [['data/place/a.jsonl', '{"id":"place/a"}\n{"id":"place/b"}\n'], ['data/person/a.jsonl', '{"id":"person/a"}'], ['data/_imports/x.jsonl', '{"id":"no/record"}\n']] as const) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'x');
  rmSync(join(dir, 'data/place/a.jsonl'));
  assert.equal(recordsInCommit(dir), 3);
  assert.throws(() => recordsInCommit(join(dir, 'none')));
  // The museum itself: what the command reads is what the commit holds, unless the records are being changed right now.
  assert.ok(recordsInCommit() > 1000);
  assert.match(readFileSync(join(ROOT, 'tools', 'graph', 'sync.ts'), 'utf8'), /\n    records: \{ read: recordsOnDisk\(\), committed: recordsInCommit\(\) \},\n/);
});

test('the sync refuses a database that it does not own', async () => {
  // Another museum's database: nodes with labels that this sync never writes.
  const other = setup();
  other.fake.foreign = 97_000;
  const e = await rejects(sync(other.client, want(), other.options()));
  assert.ok(e instanceof SyncRefused);
  assert.match(e.message, /97000 nodes that this sync did not write/);
  assert.equal(other.fake.writes, 0);
  // A database with a sync record under another name.
  const stamped = setup();
  stamped.fake.meta.set('sync', { id: 'sync', commit: 'abc', rev: 'r1' });
  assert.match((await rejects(sync(stamped.client, want(), stamped.options()))).message, /carries the stamp of another museum/);
  stamped.fake.meta.set('sync', { id: 'sync', stamp: 'another-museum' });
  const refused = (await rejects(sync(stamped.client, want(), stamped.options({ dryRun: true })))).message;
  assert.match(refused, /carries the stamp of another museum\. The four NEO4J_ secrets point to an instance that this museum does not own\. Nothing was written\./);
  // The words name no value of the other database: the log of a run is public.
  assert.doesNotMatch(refused, /another-museum/);
  assert.equal(stamped.fake.writes, 0);
  // The heartbeat node of the Worker is not foreign: a first sync after a first deploy goes on.
  const fresh = setup();
  fresh.fake.meta.set('heartbeat', { id: 'heartbeat', at: '2026-12-24T04:23:00Z' });
  await sync(fresh.client, want(), fresh.options());
  assert.equal(fresh.fake.nodes.size, 22);
});

test('a run with --no-first-load keeps a synced database current and never does the first load', async () => {
  const { fake, client, options } = setup();
  // The heartbeat of the Worker may be there before any sync: the database is still not synced.
  fake.meta.set('heartbeat', { id: 'heartbeat', at: '2026-12-24T04:23:00Z' });
  const e = await rejects(sync(client, want(), options({ firstLoad: false })));
  // Not a refusal: nothing is wrong, the run only has nothing to keep current yet.
  assert.ok(e instanceof SyncSkipped && !(e instanceof SyncRefused));
  assert.match(e.message, /never been synced, and a run with --no-first-load does not do the first load/);
  assert.equal(fake.writes, 0);
  assert.equal(fake.nodes.size, 0);
  // The other guards still come first: a database that is another museum's is refused, not skipped.
  const other = setup();
  other.fake.foreign = 5;
  assert.ok(await rejects(sync(other.client, want(), other.options({ firstLoad: false }))) instanceof SyncRefused);
  // A dry run of the same shows the plan: it writes nothing anyway.
  assert.equal((await sync(client, want(), options({ firstLoad: false, dryRun: true }))).plan.nodeNew, 22);
  // After a first sync without the argument, the run with it does its work.
  await sync(client, want(), options());
  const next = fixture().map((r) => (r.id === 'person/meret' ? { ...r, label: 'Meret the Younger' } : r));
  const r = await sync(client, want(next), options({ firstLoad: false }));
  assert.equal(r.written.nodes, 1);
  assert.equal(fake.nodes.get('person/meret')!.props.label, 'Meret the Younger');
});

test('a relationship that the store holds without a hash is removed', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  fake.rels.push({ a: 'person/meret', type: 'CHILD_OF', b: 'person/hor-aha', props: {} });
  // One of 35 is more than 2%: in so small a graph the guard on large deletes has to be lifted.
  const r = await sync(client, want(), options({ allowLargeDelete: true }));
  assert.equal(r.plan.relRemove, 1);
  assert.equal(fake.rels.length, 34);
});

test('a request is tried again three times after a failure that may pass', async () => {
  for (const failure of [{ kind: 'status', status: 503 }, { kind: 'status', status: 429 }, { kind: 'network' }, { kind: 'timeout' },
    { kind: 'neo4j', code: 'Neo.TransientError.Transaction.DeadlockDetected', message: 'deadlock' }] as const) {
    const { fake, client, waits } = setup();
    fake.failures.push(failure, failure, failure);
    const result = await client.run('MATCH (n:Record) RETURN count(n) AS n');
    assert.deepEqual(result.rows, [{ n: 0 }], failure.kind);
    assert.equal(fake.calls.length, 4);
    assert.equal(client.requests, 4);
    assert.deepEqual(waits, [1000, 2000, 4000]);
  }
  assert.deepEqual([1, 2, 3].map(retryDelayMs), [1000, 2000, 4000]);
});

test('after the third retry the run fails, with a message that is safe to print', async () => {
  const { fake, client } = setup();
  fake.failures.push({ kind: 'network', code: 'ENOTFOUND' }, { kind: 'network', code: 'ENOTFOUND' }, { kind: 'network', code: 'ENOTFOUND' }, { kind: 'network', code: 'ENOTFOUND' });
  const e = await rejects(client.run('MATCH (n:Record) RETURN count(n) AS n'));
  assert.ok(e instanceof Neo4jError);
  assert.match(e.message, /did not answer \(ENOTFOUND\), after 4 tries/);
  assert.equal(fake.calls.length, 4);
  assert.equal(networkCause(new DOMException('timed out', 'TimeoutError')), 'TimeoutError');
});

test('a refused login and an error in a statement are not tried again', async () => {
  const wrong = new FakeNeo4j();
  const client = new Neo4jClient({ uri: `neo4j+s://${HOST}`, username: 'reader', password: 'another-password', database: wrong.database }, { fetch: wrong.fetch, sleep: async () => {} });
  const refused = await rejects(client.run('MATCH (n:Record) RETURN count(n) AS n'));
  assert.match(refused.message, /refused the credentials/);
  assert.equal(wrong.calls.length, 1);

  const { fake, client: good } = setup();
  const syntax = await rejects(good.run('MATCH (n) RETURN nonsense('));
  assert.ok(syntax instanceof Neo4jError);
  assert.equal(syntax.code, 'Neo.ClientError.Statement.SyntaxError');
  assert.equal(fake.calls.length, 1);
  fake.failures.push({ kind: 'status', status: 200, body: 'not json' });
  assert.match((await rejects(good.run('MATCH (n:Record) RETURN count(n) AS n'))).message, /HTTP 200 without a result/);
});

test('no log line and no error ever holds the password, the Authorization header, the user or the host', async () => {
  const secret = { username: 'aura-user-7f3a', password: 'S3cr3t-Pa55word!', database: 'instancedb' };
  const fake = new FakeNeo4j(secret);
  const lines: string[] = [];
  const uri = `neo4j+s://${secret.username}:${secret.password}@${HOST}:7687`;
  const client = new Neo4jClient({ uri, ...secret }, { fetch: fake.fetch, sleep: async () => {} });
  const options: SyncOptions = {
    dryRun: false, allowLargeDelete: false, minNodes: 1, batch: 2000, page: 5000, commit: 'c0ffee0', at: () => '2026-12-24T06:00:00Z', stamp: 'test-museum',
    schema: SCHEMA, log: (line) => lines.push(line),
  };
  const result = await sync(client, want(), options);
  lines.push(summary(want(), result, null));
  // The address that was called has no user part and no Bolt port.
  assert.ok(fake.calls.every((c) => c.url === `https://${HOST}/db/instancedb/query/v2`));
  // Failures of every kind, each with the server echoing the connection values in its own words.
  const auth = fake.authorization;
  const echo = `failed for ${secret.username} with ${secret.password} at ${HOST} using ${auth} on the database ${secret.database}`;
  const kinds = [
    [{ kind: 'neo4j', code: 'Neo.ClientError.Statement.SyntaxError', message: echo }],
    [{ kind: 'neo4j', code: 'Neo.ClientError.Security.Unauthorized', message: echo, status: 401 }],
    Array(4).fill({ kind: 'status', status: 503, body: echo }),
    Array(4).fill({ kind: 'network' }),
    Array(4).fill({ kind: 'neo4j', code: 'Neo.TransientError.General.OutOfMemory', message: echo }),
    [{ kind: 'status', status: 200, body: echo }],
  ] as const;
  for (const failures of kinds) {
    fake.failures.push(...failures);
    const e = await rejects(sync(client, want(), options));
    lines.push(e.message, String(e), e.stack ?? '');
  }
  const refusal = await rejects(sync(client, want(), { ...options, minNodes: 99 }));
  lines.push(refusal.message, summary(want(), null, refusal.message));
  const all = lines.join('\n');
  for (const hidden of [secret.password, secret.username, auth, auth.slice(6), HOST, 'instancedb/query', secret.database]) {
    assert.ok(!all.includes(hidden), `the output holds "${hidden}"`);
  }
  assert.match(all, /<hidden>/, "the server's words are kept, with the values taken out");
  assert.ok(all.length > 1000);
});

test('the Query API address comes from the Bolt address, and the database name is never guessed', () => {
  assert.equal(queryUrl('neo4j+s://0a1b2c3d.databases.neo4j.io', '0a1b2c3d'), 'https://0a1b2c3d.databases.neo4j.io/db/0a1b2c3d/query/v2');
  assert.equal(queryUrl(' neo4j+s://host.example:7687 ', 'db1'), 'https://host.example/db/db1/query/v2');
  assert.equal(queryUrl('bolt+s://user:pw@host.example', 'db1'), 'https://host.example/db/db1/query/v2');
  assert.equal(queryUrl('http://127.0.0.1:7474', 'neo4j'), 'http://127.0.0.1:7474/db/neo4j/query/v2');
  for (const bad of ['', 'host.example', 'neo4j+s://', 'neo4j+s://ho st']) assert.throws(() => queryUrl(bad, 'db1'), Neo4jError, bad);
  for (const bad of ['', 'a/b', 'a b', '../x', 'a?b']) assert.throws(() => queryUrl('neo4j+s://host.example', bad), /not a database name/, bad);
  // The stand-in id of an instance: the address must begin with the id that the caller expects.
  const env = { NEO4J_URI: 'neo4j+s://0a1b2c3d.h.example', NEO4J_USERNAME: 'u', NEO4J_PASSWORD: 'p', NEO4J_DATABASE: 'd' };
  assert.deepEqual(configFrom(env, '0a1b2c3d'), { uri: 'neo4j+s://0a1b2c3d.h.example', username: 'u', password: 'p', database: 'd' });
  for (const name of Object.keys(env)) {
    const e = (() => { try { configFrom({ ...env, [name]: '' }, '0a1b2c3d'); } catch (x) { return x as Error; } return null; })();
    assert.match(e?.message ?? '', new RegExp(`not set: ${name}`));
    assert.ok(!e!.message.includes('h.example'));
  }
});

test('the tools refuse an address that does not name the instance of this museum, and say no value', () => {
  const secret = { NEO4J_USERNAME: 'aura-user-7f3a', NEO4J_PASSWORD: 'S3cr3t-Pa55word!', NEO4J_DATABASE: 'instancedb' };
  const refusal = (uri: string, instance?: string): Error | null => {
    try { instance === undefined ? configFrom({ NEO4J_URI: uri, ...secret }) : configFrom({ NEO4J_URI: uri, ...secret }, instance); } catch (x) { return x as Error; }
    return null;
  };
  // The address of the expected instance passes, with a port, a user part or capital letters.
  for (const uri of ['neo4j+s://0a1b2c3d.h.example', 'neo4j+s://0a1b2c3d.h.example:7687', 'neo4j+s://u:p@0A1B2C3D.h.example', ' https://0a1b2c3d.h.example ']) {
    assert.equal(refusal(uri, '0a1b2c3d'), null, uri);
    assert.equal(namesInstance(uri, '0a1b2c3d'), true, uri);
  }
  // Another instance, and addresses that only look like the expected one.
  const others = ['neo4j+s://ffff0000.h.example', 'neo4j+s://x0a1b2c3d.h.example', 'neo4j+s://0a1b2c3d-2.h.example', 'neo4j+s://0a1b2c3d', 'neo4j+s://0a1b2c3d:7687',
    'neo4j+s://other.0a1b2c3d.h.example', 'neo4j+s://0a1b2c3d.x:pw@ffff0000.h.example', 'https://ffff0000.h.example/0a1b2c3d.', 'http://127.0.0.1:7474', 'http://[::1]:7474', '0a1b2c3d.h.example', 'not an address'];
  for (const uri of others) {
    const e = refusal(uri, '0a1b2c3d');
    assert.ok(e instanceof Neo4jError, uri);
    assert.equal(e.message, "neo4j: the NEO4J_URI secret does not name this museum's instance", uri);
    assert.equal(e.message, NOT_THIS_MUSEUM);
    // No part of the address, and none of the other three values.
    for (const part of [uri, 'ffff0000', 'h.example', '0a1b2c3d', '127.0.0.1', '7687', '7474', ...Object.values(secret)]) {
      assert.ok(!`${e.message}\n${String(e)}`.includes(part), `${uri}: the message holds "${part}"`);
    }
  }
  // An id that is not one part of a host name matches nothing.
  for (const id of ['', ' ', '.', '0a1b2c3d.h', '*']) assert.ok(refusal('neo4j+s://0a1b2c3d.h.example', id) instanceof Neo4jError, JSON.stringify(id));
  // Without a second argument the id is the one of site/config/site.json, so the stand-in of the tests is refused
  // and only an address of the museum's own instance would pass.
  const id = museumInstance();
  assert.match(id, /^[0-9a-f]{8}$/);
  assert.equal(JSON.parse(readFileSync(join(ROOT, 'site', 'config', 'site.json'), 'utf8')).graph.instance, id);
  assert.equal(refusal('neo4j+s://0a1b2c3d.h.example')?.message, NOT_THIS_MUSEUM);
  assert.equal(refusal(`neo4j+s://${id}.h.example`), null);
  // A missing secret is named before the address is read.
  assert.match((() => { try { configFrom({ NEO4J_URI: 'neo4j+s://ffff0000.h.example' }, '0a1b2c3d'); } catch (x) { return (x as Error).message; } return ''; })(), /^neo4j: not set: NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE\./);
  // The stamp of the sync is the name of the package.
  assert.equal(museumStamp(), JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).name);
});

test('the words of the server are printed without the name of the database, in any letter case', async () => {
  // An Aura database is named after its instance, and Neo4j writes the name in lower case in its own messages.
  const secret = { username: 'Aura-User-7F3A', password: 'S3cr3t-Pa55word!', database: 'InstanceDB' };
  const fake = new FakeNeo4j(secret);
  const client = new Neo4jClient({ uri: `neo4j+s://${HOST}`, ...secret }, { fetch: fake.fetch, sleep: async () => {} });
  const said = async (message: string): Promise<string> => {
    fake.failures.push({ kind: 'neo4j', code: 'Neo.ClientError.Database.DatabaseNotFound', message });
    const e = await rejects(client.run('MATCH (n:Record) RETURN count(n) AS n'));
    return `${e.message}\n${String(e)}\n${e.stack ?? ''}`;
  };
  const lower = await said('Unable to get a routing table for database \'instancedb\' because this database does not exist');
  assert.ok(!/instancedb/i.test(lower), lower.split('\n')[0]);
  assert.match(lower, /^neo4j: the statement failed with Neo\.ClientError\.Database\.DatabaseNotFound \(HTTP 400\): Unable to get a routing table for database '<hidden>' because this database does not exist$/m);
  // The name as the secret gives it, in capitals, and in the middle of other words.
  for (const form of ['InstanceDB', 'INSTANCEDB', 'instanceDb', 'db:instancedb;x']) assert.ok(!/instancedb/i.test(await said(`no database ${form} here`)), form);
  // The other values too, in a letter case that the secret does not have.
  const mixed = await said(`user AURA-USER-7f3a at ${HOST.toUpperCase()} with s3cr3t-pa55WORD! on https://${HOST.toUpperCase()}/DB/INSTANCEDB/QUERY/V2`);
  for (const part of [/aura-user-7f3a/i, /s3cr3t-pa55word!/i, new RegExp(HOST.replace(/\./g, '\\.'), 'i'), /instancedb/i]) assert.ok(!part.test(mixed), `${part}: ${mixed.split('\n')[0]}`);
  assert.match(mixed, /<hidden>/);
  // A value that is cut by the length limit of a message leaves no part behind: values are taken out first.
  const long = await said(`${'x'.repeat(290)} instancedb and more`);
  assert.ok(!/instanc/i.test(long), 'a part of the name is left at the cut');
});

test('the plan is a pure difference of the projection and the stored hashes', () => {
  const p = want();
  const empty = plan(p, { nodes: new Map(), rels: new Map() });
  assert.equal(empty.nodeNew.length, 22);
  assert.equal(empty.relAdd.length, 34);
  const same = plan(p, {
    nodes: new Map(p.nodes.map((n) => [n.id, n.props.h])),
    rels: new Map(p.rels.map((r) => [r.key, { a: r.a, type: r.type, b: r.b, h: r.props.h }])),
  });
  assert.deepEqual([same.nodeNew.length, same.nodeChanged.length, same.nodeRemove.length, same.relAdd.length, same.relRemove.length], [0, 0, 0, 0, 0]);
  const drift = plan(p, { nodes: new Map<string, string | null>([['person/sened', 'ffffffffffff'], ['person/meret', null], ['person/gone', 'aaaaaaaaaaaa']]), rels: new Map([
    ['person/gone|CHILD_OF|person/sened|x', { a: 'person/gone', type: 'CHILD_OF', b: 'person/sened', h: 'x' }],
    ['person/sened|CHILD_OF|person/meret|y', { a: 'person/sened', type: 'CHILD_OF', b: 'person/meret', h: 'y' }],
  ]) });
  assert.deepEqual(drift.nodeChanged.map((n) => n.id), ['person/meret', 'person/sened']);
  assert.deepEqual(drift.nodeRemove, ['person/gone']);
  assert.equal(drift.relWithNode, 1);
  assert.deepEqual(drift.relRemove, [{ a: 'person/sened', type: 'CHILD_OF', b: 'person/meret', h: 'y' }]);
});

test('a relationship limit of the projection removes whole nodes in the next sync, and every stored node keeps its relationships', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  // Room for 31 relationships: the last three records of the load order leave the store, each with all its relationships.
  const cut = want(fixture(), { maxRels: 31 });
  assert.deepEqual([cut.nodes.length, cut.rels.length], [19, 30]);
  const r = await sync(client, cut, options({ allowLargeDelete: true }));
  assert.equal(r.plan.nodeRemove, 3);
  assert.equal(r.plan.nodeNew + r.plan.nodeChanged + r.plan.relAdd, 0, 'nothing else changes');
  assert.deepEqual([...fake.nodes.keys()].sort(), cut.nodes.map((n) => n.id));
  // The store holds exactly the relationships of the full graph between the nodes that stay.
  const stay = new Set(cut.nodes.map((n) => n.id));
  const key = (rel: { a: string; type: string; b: string; props: { h?: unknown } }) => `${rel.a}|${rel.type}|${rel.b}|${String(rel.props.h)}`;
  assert.deepEqual(fake.rels.map(key).sort(), want().rels.filter((rel) => stay.has(rel.a) && stay.has(rel.b)).map(key).sort());
});

test('the node limit of the projection becomes removals in the next sync', async () => {
  const { fake, client, options } = setup();
  await sync(client, want(), options());
  // The same records under a lower limit: the last two of the load order leave the store.
  const cut = want(fixture(), { maxNodes: 20 });
  const r = await sync(client, cut, options({ allowLargeDelete: true }));
  assert.deepEqual(r.plan.nodeRemove, 2);
  assert.deepEqual([...fake.nodes.keys()].sort(), cut.nodes.map((n) => n.id));
  assert.equal(fake.rels.length, cut.rels.length);
  // A projection above the Free limits is never sent.
  const big = { ...cut, nodes: Array.from({ length: 200_001 }, () => cut.nodes[0]) };
  await assert.rejects(sync(client, big, options()), /above the Free limits/);
});

test('the job summary has counts only', async () => {
  const { client, options } = setup();
  const p = want();
  const r: SyncResult = await sync(client, p, options());
  const text = summary(p, r, null);
  assert.match(text, /^### Neo4j sync \(written\)/);
  assert.match(text, /\| In the projection \| 22 \| 34 \|/);
  assert.match(text, /\| New \| 22 \| 34 \|/);
  assert.match(text, /\| In the database after the run \(bookkeeping nodes included\) \| 23 \| 34 \|/);
  assert.match(text, /Commit `c0ffee012345`, projection revision `[0-9a-f]{16}`/);
  assert.ok(!/person\/|place\/|object\/|Reed|Sened/.test(text), 'no record id and no label');
  // What a limit left out is counted in records: a limit removes whole records, never one relationship of a record that stays.
  assert.match(text, /Left out of the projection: 2 records of classes that are not loaded, 0 records over the node limit, 0 records with all their relationships to stay under the relationship limit, 1 edges with an end that is not loaded\. Every loaded record has every relationship to another loaded record\./);
  const cut = want(fixture(), { maxRels: 33 });
  assert.match(summary(cut, null, null, 'c0ffee012345'), /\| In the projection \| 21 \| 33 \|[\s\S]*0 records over the node limit, 1 records with all their relationships to stay under the relationship limit, 1 edges with an end that is not loaded\./);
  assert.ok(!/over the relationship limit/.test(text), 'no single edge is ever counted as cut');
  assert.match(summary(p, await sync(null, p, options({ dryRun: true })), null), /^### Neo4j sync \(dry run, offline\)[\s\S]*Nothing was written\./);
  assert.match(summary(p, null, 'the plan removes 900 of 1000 stored nodes', 'c0ffee0123'), /\*\*Refused:\*\* the plan removes 900/);
});

test('the arguments are checked', () => {
  const a = parseArgs(['--dry-run', '--offline', '--min-nodes', '15000', '--batch', '500']);
  assert.deepEqual([a.dryRun, a.offline, a.allowLargeDelete, a.minNodes, a.batch, a.page], [true, true, false, 15000, 500, 5000]);
  assert.equal(a.firstLoad, true);
  assert.equal(parseArgs(['--no-first-load']).firstLoad, false);
  assert.equal(parseArgs([]).batch, 2000, '2,000 rows a statement unless told otherwise');
  assert.equal(parseArgs([]).minNodes, 10_000);
  assert.equal(parseArgs(['--allow-large-delete']).allowLargeDelete, true);
  for (const bad of [['--offline'], ['--force'], ['dry-run'], ['--batch', '0'], ['--batch', '20000'], ['--min-nodes', 'many'], ['--commit', 'HEAD; rm'],
    ['--at', 'yesterday'], ['--stamp', 'Not A Name'], ['--page', '0']]) {
    assert.throws(() => parseArgs(bad), /sync: |needs a whole number/, bad.join(' '));
  }
  assert.equal(commitOf(parseArgs(['--commit', 'abcdef1']), {}), 'abcdef1');
  assert.equal(commitOf(parseArgs([]), { GITHUB_SHA: 'a'.repeat(40) }), 'a'.repeat(40));
});
