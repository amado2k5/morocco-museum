// The floor of a page (target T6, decision D77): the rule, its one exception, and the check that finds a fault.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyFloor, hasEnglishLabel, hasNoRawLine, hasTie, lacks } from '../site/lib/floor.ts';
import type { R, Store } from '../site/lib/store.ts';
import { card, link } from '../site/templates/parts.ts';
import { floorProblems, type Built, type Low } from '../tools/check/floor.ts';

const SRC = [{ id: 'source/a-book' }];
const rec = (id: string, more: Partial<R> = {}): R => ({
  id, cls: id.slice(0, id.indexOf('/')), slug: id.slice(id.indexOf('/') + 1), url: `/${id}/`, kind: id.slice(0, id.indexOf('/')), label: 'A name', sort: 'a name',
  desc: 'A line of the museum.', src: SRC, inb: [], prov: { by: 'test', v: 1 }, ...more,
} as unknown as R);
const storeOf = (...list: R[]) => {
  const byId = new Map(list.map((r) => [r.id, r]));
  for (const r of list) for (const e of r.rel ?? []) byId.get(e[1])?.inb.push([e[0], r.id]);
  const page = (hall: string) => ({ label: '', plural: '', hall, page: true });
  const schema = { classes: { place: page('land'), monument: page('doors'), person: page('people'), source: page('library'), media: { ...page('collection'), page: false } }, predicates: { located_in: {}, born_in: {}, child_of: {} }, kinds: {}, licences: {} };
  return { byId, schema } as unknown as Store;
};
const no = () => false;
const fez = () => rec('place/a-town', { geo: [34, -5] });

test('a record has a page only when the label, the tie and something to read or see all hold', () => {
  const two = rec('monument/a-gate', { rel: [['located_in', 'place/a-town', { s: 0 }]], start: { y: 1300, p: 'year' } } as Partial<R>);
  const s = storeOf(fez(), two);
  assert.deepEqual(lacks(s, two, no), ['more'], 'a date and one link are two kinds');
  // Three kinds, or an account, or a picture that may be shown.
  assert.deepEqual(lacks(s, { ...two, facts: [{ k: 'material', v: 'stone', s: 0 }] } as R, no), []);
  assert.deepEqual(lacks(s, two, () => true), []);
  const pic = storeOf(fez(), two, rec('media/a', { file: { base: 'a', w: [400], fmt: 'avif' } } as unknown as Partial<R>));
  assert.deepEqual(lacks(pic, { ...two, img: ['media/a'] } as R, no), []);
  assert.deepEqual(lacks(pic, { ...two, img: ['media/a'], flags: ['no-depiction'] } as R, no), ['more']);
  // Two facts of one kind are one kind, and a chapter worked out from the date is no fact of its own.
  assert.deepEqual(lacks(s, { ...two, start: undefined, facts: [{ k: 'material', v: 'stone', s: 0 }, { k: 'material', v: 'clay', s: 0 }] } as R, no), ['more']);
  assert.deepEqual(lacks(s, { ...two, rel: [...two.rel!, ['in_period', 'period/x', { s: 0, by: 'date' }]] } as R, no), ['more']);
  // A fact whose source is not there does not count.
  assert.deepEqual(lacks(s, { ...two, facts: [{ k: 'material', v: 'stone', s: 7 }] } as R, no), ['more']);
  // A position is enough for a place, and for a place alone.
  assert.deepEqual(lacks(s, fez(), no), []);
  assert.deepEqual(lacks(s, { ...two, geo: [34, -5] } as R, no), ['more']);
});

test('the label: English, or for a monument a French name that is tagged as one', () => {
  const named = (cls: string, label: string, ...langs: string[]) => ({ cls, label, names: langs.map((lang) => ({ t: label, lang })) }) as unknown as R;
  assert.ok(hasEnglishLabel(named('monument', 'A gate')));
  assert.ok(hasEnglishLabel(named('monument', 'Fort des Rochers', 'fr')), 'the exception');
  assert.ok(!hasEnglishLabel(named('monument', 'Fuerte de las Rocas', 'es')), 'French alone is the exception');
  assert.ok(!hasEnglishLabel(named('work', 'Fort des Rochers', 'fr')), 'a monument alone has the exception');
  assert.ok(hasEnglishLabel(named('work', 'Fort des Rochers', 'fr', 'en')));
  assert.ok(hasEnglishLabel(named('place', 'Casablanca', 'fr')), 'the name of a place is the same in both languages');
  assert.ok(!hasEnglishLabel(named('monument', '\u0642\u0635\u0631', 'ar')));
});

test('the line: written by a museum, and not the text of a source', () => {
  const line = (desc: string | undefined, ds?: number, id = 'source/a-book') => ({ desc, src: [{ id }], x: ds === undefined ? {} : { ds } }) as unknown as R;
  assert.ok(hasNoRawLine(line('A line.')));
  assert.ok(hasNoRawLine(line(undefined)), 'a line may be left out (target T7)');
  assert.ok(!hasNoRawLine(line('A line.', 0)));
  assert.ok(hasNoRawLine(line('A line.', 0, 'source/islam-museum')), 'islam.museum writes its lines itself');
});

test('a record without a line has a page with an account or three kinds of facts, and none with neither', () => {
  const bare = rec('person/no-line', { desc: undefined, rel: [['born_in', 'place/a-town', { s: 0 }]] } as Partial<R>);
  const s = storeOf(fez(), bare);
  assert.deepEqual(lacks(s, bare, () => true), [], 'an account');
  assert.deepEqual(lacks(s, { ...bare, start: { y: 1300, p: 'year' }, facts: [{ k: 'occupation', v: 'poet', s: 0 }] } as R, no), [], 'three kinds');
  assert.deepEqual(lacks(s, bare, no), ['more'], 'neither');
  assert.deepEqual(lacks(s, { ...bare, rel: [] } as R, () => true), ['tie'], 'the tie is still asked for');
  // A raw description is no line of the museum, with an account or without one.
  assert.deepEqual(lacks(s, { ...bare, desc: 'human settlement', x: { ds: 0 } } as unknown as R, () => true), ['label']);
});

test('the tie: stated by the record, or by a record that it is linked to; a year alone is no tie', () => {
  const father = rec('person/father', { rel: [['born_in', 'place/a-town']] } as Partial<R>);
  const child = rec('person/child', { rel: [['child_of', 'person/father']] } as Partial<R>);
  const stranger = rec('person/stranger', { rel: [['in_period', 'period/x', { by: 'date' }]] } as Partial<R>);
  const s = storeOf(fez(), father, child, stranger, rec('period/x'));
  assert.ok(hasTie(s, father) && hasTie(s, child));
  assert.ok(!hasTie(s, stranger));
  assert.ok(hasTie(s, { ...stranger, rel: [['in_period', 'period/x', { by: 'state' }]] } as R));
  assert.ok(hasTie(s, { ...stranger, tie: 'Ruled from Fez.' } as R));
});

test('a record below the floor takes the address of its parent, and its name is no link', () => {
  const gate = rec('monument/a-gate', { rel: [['located_in', 'place/a-town', { s: 0 }]] } as Partial<R>);
  const lost = rec('person/lost', { desc: undefined } as Partial<R>);
  const s = storeOf(fez(), gate, lost, rec('source/a-book', { desc: undefined } as Partial<R>));
  applyFloor(s, no);
  assert.deepEqual([gate.below, gate.url], [['more'], '/place/a-town/']);
  assert.equal(lost.url, '/people/all/', 'without a parent, the list of the class');
  assert.equal(s.byId.get('source/a-book')!.below, undefined, 'a source has a page always: a citation leads to it');
  assert.equal(String(link(gate)), '<span class="nopage" data-record="monument/a-gate">A name</span>');
  assert.match(String(card(s, gate)), /^<li class="card"><span class="nopage" data-record="monument\/a-gate">/);
});

test('the check finds each fault of a built site', () => {
  const low: Low = { id: 'monument/a-gate', cls: 'monument', label: 'A gate', url: '/place/a-town/', lack: ['more'] };
  const good: Built = { page: (u) => u === '/place/a-town/', rows: () => new Set(['monument/a-gate']), search: new Set(['/monument/a-gate/|A gate']), data: new Set(['monument/a-gate']) };
  const faults = (built: Partial<Built>, high = ['place/a-town']) => floorProblems(high, [low], { ...good, ...built }).map((p) => p.message);
  assert.deepEqual(faults({}), []);
  assert.match(faults({ page: () => true })[0]!, /below the floor and has a page/);
  assert.match(faults({}, ['place/a-town', 'place/other'])[0]!, /at or above the floor and has no page/);
  assert.match(faults({ rows: () => new Set() })[0]!, /no row of \/place\/a-town\//);
  assert.match(faults({ search: new Set() })[0]!, /no entry of the search/);
  assert.match(faults({ data: new Set() })[0]!, /no line of the open data/);
});
