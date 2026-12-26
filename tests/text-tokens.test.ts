// The parts that later work orders fill: the fact in an account, the care notice of lands and doors, the table by century, and the
// drawing for the door on islam.museum (decision D74).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { begun } from '../site/lib/claims.ts';
import { accountSection, fillFacts, Notes } from '../site/lib/prose.ts';
import { load } from '../site/lib/store.ts';
import { agreeProblems } from '../tools/check/care.ts';
import { withCareOfSchema } from '../tools/ingest/lib/fixes.ts';

const store = load();
const ROOT = resolve(import.meta.dirname, '..');
const FRONT = '---\nby: A Test Model\nwritten: 2026-12-26\n---\n\n';

test('a token of an account is filled with the number of the record, its day and its source', () => {
  const r = store.byId.get('place/fez-prefecture')!;
  const f = r.facts!.find((x) => x.k === 'population')!;
  const notes = new Notes();
  const html = String(accountSection(`${FRONT}The census counts a population of {{fact:population}}, and {{fact:urban-population}} of it in towns.\n`, 'x.md', notes, null, undefined, r));
  assert.ok(html.includes(`a population of ${Number(f.v).toLocaleString('en-US')} (${f.at})<sup class="cite">`), html);
  assert.equal(notes.list.length, 1, 'one source, named once');
  assert.deepEqual([notes.list[0]!.id, notes.list[0]!.loc, notes.list[0]!.url], [r.src[f.s!]!.id, r.src[f.s!]!.loc, r.src[f.s!]!.url]);
  assert.doesNotMatch(html, /\{\{/);
});

test('a token that the record cannot fill stops the build', () => {
  const r = { id: 'place/x', src: [{ id: 'source/a' }], facts: [{ k: 'population', v: 5, s: 0 }] };
  assert.throws(() => fillFacts('{{fact:population}}', 'x.md', r), /has no "population" with its day/);
  assert.throws(() => fillFacts('{{fact:households}}', 'x.md', r), /has no "households"/);
  assert.throws(() => fillFacts('{{fact:mayor}}', 'x.md', r), /unknown token/);
  assert.throws(() => fillFacts('{{n:records}}', 'x.md', r), /unknown token/);
  assert.throws(() => fillFacts('{{fact:population}}', 'x.md', undefined), /the page has no/);
});

test('a land and a door take the care notice from a row that names them, and the check compares the front line', () => {
  const recs = ['period/marinids', 'land/fez-meknes-sais', 'door/mellah'].map((id) => { const { id: i, label, ext, src, prov } = store.byId.get(id)!; return { id: i, label, ext, src, prov, kind: 'x' }; }) as never[];
  const rows = [['land/fez-meknes-sais', store.byId.get('land/fez-meknes-sais')!.label, 'famine', 'why'], [store.byId.get('door/mellah')!.ext!.wikidata!, store.byId.get('door/mellah')!.label, 'violence', 'why']];
  const [period, land, door] = withCareOfSchema(recs, rows);
  assert.equal(period!.flags, undefined);
  assert.deepEqual([land!.flags, land!.x!.care, door!.x!.care], [['care'], ['famine'], ['violence']]);
  const text = (care: string) => `---\nby: A\nwritten: 2026-12-26\n${care}---\n\nText.\n`;
  assert.deepEqual(agreeProblems('content/en/door/mellah.md', text('care: violence\n'), door), []);
  assert.match(agreeProblems('content/en/door/mellah.md', text('care: violence\n'), period)[0]!.message, /the record has not this kind/);
  assert.match(agreeProblems('content/en/land/fez-meknes-sais.md', text(''), land)[0]!.message, /does not say "care: famine"/);
});

test('the table by century counts each record of a class once', () => {
  for (const [cls, by] of begun(store)) assert.equal([...by.values()].reduce((a, n) => a + n, 0), store.byClass.get(cls)!.length, cls);
  assert.equal(begun(store).get('period')!.get('early'), store.chapters.filter((c) => c.start < -3000).length);
});

test('the drawing for the door on islam.museum has three tones of the tokens on their ground, and no word, line or number', () => {
  const file = join(ROOT, 'docs/engineering/art/door-banner.svg');
  assert.ok(existsSync(file));
  const svg = readFileSync(file, 'utf8');
  const tokens = readFileSync(join(ROOT, 'site/styles/tokens.css'), 'utf8').split('}')[0]!;
  const fills = [...svg.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]!);
  assert.equal(new Set(fills).size, 4, 'the ground and three tones');
  for (const c of fills) assert.ok(tokens.includes(`: ${c};`), `${c} is a token of Limewash`);
  assert.doesNotMatch(svg, /<text|<title|<desc|stroke|<image|href|<style|class=/);
  assert.match(svg, /aria-hidden="true"/);
});

test('a fact with its number and its day, but without a source of the record, stops the build', () => {
  const fact = { k: 'population', v: 5, at: '2024' };
  assert.equal(fillFacts('{{fact:population}}', 'x.md', { id: 'place/x', src: [{ id: 'source/a' }], facts: [{ ...fact, s: 0 }] }), '5 (2024){cite:a}');
  for (const f of [fact, { ...fact, s: 3 }]) assert.throws(() => fillFacts('{{fact:population}}', 'x.md', { id: 'place/x', src: [{ id: 'source/a' }], facts: [f] }), /has no "population" with its day and its source/);
});
