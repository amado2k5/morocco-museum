// The events, the groups and the table of votes of work order 06, read from the records themselves.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { kindAbove } from '../tools/ingest/lib/wd-slice.ts';

const all = [...allRecords(['event', 'group', 'work'])];
const byId = new Map(all.map((r) => [r.id, r]));
const byQ = new Map(all.map((r) => [r.ext?.wikidata, r]));
const votes = JSON.parse(readFileSync(join(ROOT, 'derived/elections.json'), 'utf8')) as { rows: { date: string; vote: string; source: string; loc: string; says: string }[] };

test('the events of the register are records, and an army is one only by its row', () => {
  for (const id of ['event/rif-war', 'event/sand-war', 'event/treaty-of-fes', 'event/dahir-of-16-may-1930', 'event/moroccan-expedition-to-songhay', 'event/rif-uprising-1958', 'group/abid-al-bukhari']) assert.ok(byId.has(id), id);
  assert.deepEqual(all.filter((r) => r.id.startsWith('group/') && r.kind === 'army').map((r) => r.id), ['group/abid-al-bukhari']);
});

test('a treaty of Morocco is an event; a trade agreement of our time that was signed there among other places is none', () => {
  assert.equal(byId.get('event/treaty-of-fes')?.kind, 'treaty');
  assert.equal(byQ.get('Q192135'), undefined);
});

test('a vote makes no record and stands in the table, each with the words of its source', () => {
  assert.ok(!all.some((r) => /^(?:election|referendum)$/.test(r.kind)));
  assert.ok(votes.rows.length > 0);
  const sources = new Set([...allRecords(['source'])].map((r) => r.id));
  for (const r of votes.rows) {
    assert.match(r.date, /^\d{4}(?:-\d\d){0,2}$/);
    assert.ok(r.vote && r.loc && r.says && sources.has(r.source), `${r.date}: ${r.source}`);
  }
  assert.deepEqual(votes.rows.map((r) => r.date), votes.rows.map((r) => r.date).toSorted(), 'the rows stand in the order of time');
});

test('no sports club is a group, and a club is not read as another kind through the types above it', () => {
  assert.ok(!all.some((r) => r.id.startsWith('group/') && /club|team/.test(r.kind)));
  const up: Record<string, string[]> = { Q1: ['Q2'], Q2: ['Q3'] };
  assert.equal(kindAbove(['Q1'], (q) => up[q] ?? [], () => undefined), undefined);
});

test('a revolt reads as a rising, and never as a riot in the voice of the museum', () => {
  const kinds = JSON.parse(readFileSync(join(ROOT, 'schema/kinds.json'), 'utf8')).kinds.event as Record<string, [string, string]>;
  assert.match(kinds.revolt![0], /rising/i);
  for (const r of all) if (r.kind === 'revolt') assert.doesNotMatch(`${r.label} ${r.desc}`, /\briots?\b/i, r.id);
});

test('every event, group and work of Wikidata has a tie: a place, a party, an author, a subject or a line', () => {
  for (const r of all) assert.ok(r.tie || (r.rel ?? []).some(([p]) => p !== 'in_period' && p !== 'same_as'), r.id);
});
