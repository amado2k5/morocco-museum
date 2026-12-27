// The floor of a page (target T6, decision D77): the rule, its one exception, and the check that finds a fault.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyFloor, hasEnglishLabel, hasLine, hasTie, kindsOf, lacks, parentOf, rowAnchor, stepOver } from '../site/lib/floor.ts';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Out } from '../site/lib/out.ts';
import { load, rowsOf, type R, type Store } from '../site/lib/store.ts';
import { officeWords } from '../site/templates/calendar.ts';
import { anchor, card, faces, link, rowsSection } from '../site/templates/parts.ts';
import { floorProblems, lowLinks, type Built, type Low } from '../tools/check/floor.ts';
import { tieProblems } from '../tools/check/ties.ts';
import { country } from '../tools/ingest/lib/country.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const SRC = [{ id: 'source/a-book' }];
const rec = (id: string, more: Partial<R> = {}): R => ({
  id, cls: id.slice(0, id.indexOf('/')), slug: id.slice(id.indexOf('/') + 1), url: `/${id}/`, kind: id.slice(0, id.indexOf('/')), label: 'A name', sort: 'a name',
  desc: 'A line of the museum.', src: SRC, inb: [], prov: { by: 'test', v: 1 }, ...more,
} as unknown as R);
const storeOf = (...list: R[]) => {
  const byId = new Map(list.map((r) => [r.id, r]));
  for (const r of list) for (const e of r.rel ?? []) byId.get(e[1])?.inb.push([e[0], r.id, e[2]]);
  const page = (hall: string) => ({ label: '', plural: '', hall, page: true });
  const schema = { classes: { place: page('land'), monument: page('doors'), person: page('people'), source: page('library'), media: { ...page('collection'), page: false } }, predicates: { located_in: {}, born_in: {}, child_of: {} }, kinds: {}, licences: {} };
  return { byId, schema } as unknown as Store;
};
const no = () => false;
const fez = () => rec('place/a-town', { geo: [34, -5] });

test('a road has a page when a source names two places with a record on it, and else none', () => {
  const town = rec('place/b-town', { geo: [34, -5] });
  const road = (rel: unknown[]) => { const r = rec('route/a-road', { desc: 'A road.', rel } as unknown as Partial<R>); return lacks(storeOf(fez(), town, r), r, no); };
  assert.deepEqual(road([['passes', 'place/a-town', { s: 0 }], ['passes', 'place/b-town', { s: 0 }]]), []);
  assert.deepEqual(road([['passes', 'place/a-town', { s: 0 }]]), ['more']);
  assert.deepEqual(road([['passes', 'place/a-town', { s: 0 }], ['passes', 'place/a-town', { s: 0 }]]), ['more']);
  assert.deepEqual(road([['passes', 'place/a-town', { s: 0 }], ['passes', 'place/b-town']]), ['more']);
  assert.deepEqual(road([['passes', 'place/a-town', { s: 0 }], ['passes', 'place/no-record', { s: 0 }]]), ['more']);
});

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
  // Nor is one that a rule gave from a founder, a state or a name. One that a source names is a fact like any other.
  for (const by of ['founder', 'state', 'name']) assert.deepEqual(lacks(s, { ...two, rel: [...two.rel!, ['in_period', 'period/x', { s: 0, by }]] } as R, no), ['more'], by);
  assert.deepEqual(lacks(s, { ...two, rel: [...two.rel!, ['in_period', 'period/x', { s: 0, by: 'source' }]] } as R, no), []);
  // A fact without a source, or with one that is not there, does not count.
  assert.deepEqual(lacks(s, { ...two, facts: [{ k: 'material', v: 'stone' }] } as R, no), ['more']);
  assert.deepEqual(lacks(s, { ...two, facts: [{ k: 'material', v: 'stone', s: 7 }] } as R, no), ['more']);
  // A position is enough for a place, and for a place alone.
  assert.deepEqual(lacks(s, fez(), no), []);
  assert.deepEqual(lacks(s, { ...two, geo: [34, -5] } as R, no), ['more']);
});

test('a tie counts once, whichever side states it, and only with its source', () => {
  const a = rec('person/a', { rel: [['sibling_of', 'person/b', { s: 0 }], ['born_in', 'place/a-town', { s: 0 }]] } as Partial<R>);
  const b = rec('person/b', { rel: [['sibling_of', 'person/a', { s: 0 }], ['child_of', 'person/a', {}]] } as Partial<R>);
  const s = storeOf(fez(), a, b);
  assert.deepEqual([...kindsOf(s, a)].sort(), ['link:born_in', 'link:sibling_of'], 'the same tie from both sides is one, and one without a source is none');
  assert.deepEqual(lacks(s, a, no), ['more']);
  // The number of a source in a tie that comes in is one of the other record.
  const c = rec('person/c', { src: [...SRC, { id: 'source/b-book' }], rel: [['child_of', 'person/a', { s: 1 }]] } as unknown as Partial<R>);
  assert.ok(kindsOf(storeOf(a, c), a).has('link:child_of'));
  // A date is that of the one source; with two sources and no statement that names one, it is in doubt.
  assert.ok(kindsOf(s, { ...a, start: { y: 1300, p: 'year' } } as R).has('date'));
  assert.ok(!kindsOf(s, { ...a, src: [...SRC, ...SRC], start: { y: 1300, p: 'year' } } as R).has('date'));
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

test('the line: a line of its own that is not the text of a source, or the clause of the tie, an account, a text of islam.museum', () => {
  const line = (desc: string | undefined, ds?: number, id = 'source/a-book', more: object = {}) => ({ id: 'event/a', desc, src: [{ id }], x: ds === undefined ? {} : { ds }, ...more }) as unknown as R;
  assert.ok(hasLine(line('A line.'), no));
  assert.ok(!hasLine(line(undefined), no), 'a page needs a line of its own (target T6)');
  assert.ok(!hasLine(line('A line.', 0), no));
  assert.ok(hasLine(line('A line.', 0, 'source/islam-museum'), no), 'islam.museum writes its lines itself');
  assert.ok(hasLine(line(undefined, undefined, 'source/a-book', { tie: 'The A Sultanate took part.' }), no));
  assert.ok(hasLine(line(undefined), () => true), 'an account');
  assert.ok(hasLine(line(undefined, undefined, 'source/a-book', { own: 'im', x: { summary: 'A text.' } }), no));
  assert.ok(!hasLine(line('A line.', 0), () => true), 'a raw description is a fault beside an account too');
});

test('a record without a line has no page', () => {
  const bare = rec('person/no-line', { desc: undefined, start: { y: 1300, p: 'year' }, facts: [{ k: 'occupation', v: 'poet', s: 0 }], rel: [['born_in', 'place/a-town', { s: 0 }]] } as Partial<R>);
  const s = storeOf(fez(), bare);
  assert.deepEqual(lacks(s, bare, no), ['line'], 'three kinds are no line');
  assert.deepEqual(lacks(s, { ...bare, desc: 'A poet.' } as R, no), []);
  assert.deepEqual(lacks(s, bare, () => true), [], 'an account opens the page itself');
  assert.deepEqual(lacks(s, { ...bare, rel: [] } as R, () => true), ['tie'], 'the tie is still asked for');
  assert.deepEqual(lacks(s, { ...bare, desc: 'human settlement', x: { ds: 0 } } as unknown as R, () => true), ['line']);
});

test('a state is outside the floor (decision D72, item 4)', () => {
  const sahara = rec('state/spanish-sahara', { desc: undefined, src: [{ id: 'source/wikidata' }] } as Partial<R>);
  assert.deepEqual(lacks(storeOf(sahara), sahara, no), []);
  assert.equal(load().byId.get('state/spanish-sahara')?.below, undefined);
});

test('a date counts when one statement with a source gives it', () => {
  // The Battle of Larache as the data has it: two sources, a date that names neither, and a chapter worked out from the date of the first.
  const src = [{ id: 'source/wikidata' }, { id: 'source/islam-museum' }];
  const battle = (chapter?: object) => rec('event/battle-of-larache', { src, start: { y: 1631, m: 2, d: 7, p: 'day' }, facts: [{ k: 'participant', v: 'A party', s: 0 }],
    rel: [['occurred_at', 'place/a-town', { s: 1 }], ...(chapter ? [['in_period', 'period/p', chapter]] : [])] } as unknown as Partial<R>);
  const say = (r: R) => lacks(storeOf(fez(), r), r, no);
  assert.deepEqual(say(battle({ s: 0, by: 'date' })), []);
  assert.deepEqual(say(battle()), ['more'], 'no statement says which source gives the date');
  assert.deepEqual(say(battle({ s: 9, by: 'date' })), ['more'], 'a source that is not there');
  assert.deepEqual(say(battle({ s: 0, by: 'state' })), ['more'], 'a chapter from a state says nothing of the date');
  const own = battle({ s: 2, by: 'date' });
  own.src = [...src, { id: 'source/morocco-museum' }] as R['src'];
  assert.deepEqual(say(own), ['more'], "the museum's own cut of the chapters gives no date");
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
  const lost = rec('person/lost');
  const s = storeOf(fez(), gate, lost, rec('source/a-book', { desc: undefined } as Partial<R>));
  applyFloor(s, no);
  assert.deepEqual([gate.below, gate.url], [['more'], '/place/a-town/']);
  assert.equal(lost.url, '/people/all/', 'without a parent, the list of the class');
  assert.equal(s.byId.get('source/a-book')!.below, undefined, 'a source has a page always: a citation leads to it');
  assert.equal(String(link(gate)), '<span class="nopage" data-record="monument/a-gate">A name</span>');
  assert.equal(String(anchor(gate, 'x')), '<span class="nopage" data-record="monument/a-gate">x</span>');
  assert.ok(!/<a /.test(String(faces(s, [gate]))) && /<a href="\/place\/a-town\/">/.test(String(faces(s, [s.byId.get('place/a-town')!]))), 'the wall of pictures');
  const reign = { person: 'person/x', officeId: 'monument/a-gate', house: 'monument/a-gate', via: 'ruler_of', kind: 'dated' } as unknown as Parameters<typeof officeWords>[1];
  const words = String(officeWords({ ...s, schema: { predicates: { ruler_of: { out: 'Ruler of' } } } } as unknown as Store, reign));
  assert.ok(!words.includes('<a ') && words.split('class="nopage"').length === 3, words);
  assert.match(String(card(s, gate)), /^<li class="card"><span class="nopage" data-record="monument\/a-gate">/);
});

test('the step to the next record passes over one without a page', () => {
  const low = { below: ['more' as const] };
  const byId = new Map<string, Pick<R, 'below' | 'nb'>>([['a', { nb: { l: 'b' } }], ['b', { ...low, nb: { e: 'a', l: 'c' } }], ['c', { ...low, nb: { e: 'b', l: 'd' } }], ['d', { nb: { e: 'c', l: 'z' } }], ['z', { ...low, nb: { e: 'd' } }]]);
  stepOver(byId);
  assert.deepEqual([byId.get('a')!.nb, byId.get('d')!.nb], [{ l: 'd' }, { e: 'a' }]);
});

test('a link to a record without a page is a fault: to its address, or with its name to its parent', () => {
  const low = new Map([['/place/a-town/', [{ id: 'monument/a-gate', label: 'A gate' }]]]);
  const said = (html: string) => lowLinks('dist/x/index.html', html, { '/monument/a-gate/': '/place/a-town/' }, low).map((p) => p.message);
  assert.match(said('<a class="t" href="/monument/a-gate/#h">a gate</a>')[0]!, /has no page and redirects to \/place\/a-town\//);
  assert.match(said('<a href="/place/a-town/"><span>Picture</span> <span class="t">A gate</span></a>')[0]!, /is a link to \/place\/a-town\//);
  assert.deepEqual(said('<a href="/place/a-town/">A town</a> <span class="nopage" data-record="monument/a-gate">A gate</span>'), []);
});

test('the check finds each fault of a built site', () => {
  const low: Low = { id: 'monument/a-gate', cls: 'monument', label: 'A gate', url: '/place/a-town/', lack: ['more'] };
  const good: Built = { page: (u) => u === '/place/a-town/', rows: () => new Set(['monument/a-gate']), search: new Set(['/monument/a-gate/|A gate']), data: new Set(['monument/a-gate']),
    anchored: (u, id) => u === '/place/a-town/' && id === 'row-monument-a-gate', moved: { '/monument/a-gate/': '/place/a-town/' }, nodes: new Set() };
  const faults = (built: Partial<Built>, high = ['place/a-town']) => floorProblems(high, [low], { ...good, ...built }).map((p) => p.message);
  assert.deepEqual(faults({}), []);
  assert.match(faults({ page: () => true })[0]!, /below the floor and has a page/);
  assert.match(faults({}, ['place/a-town', 'place/other'])[0]!, /at or above the floor and has no page/);
  assert.match(faults({ rows: () => new Set() })[0]!, /no row of \/place\/a-town\//);
  assert.match(faults({ search: new Set() })[0]!, /no entry of the search/);
  assert.match(faults({ data: new Set() })[0]!, /no line of the open data/);
  assert.match(faults({ anchored: () => false })[0]!, /no element with the id "row-monument-a-gate"/);
  assert.match(faults({ moved: {} })[0]!, /does not lead to \/place\/a-town\//);
  assert.match(faults({ nodes: new Set(['monument/a-gate']) })[0]!, /is a node of the graph/);
});

test('a label in another language, a note, a land, and the country of a subject', () => {
  const named = (cls: string, x: object, names: object[] = []) => ({ cls, label: 'Mosqu\u00e9e A', names, x }) as unknown as R;
  assert.ok(!hasEnglishLabel(named('event', { labelLang: 'fr' })));
  assert.ok(hasEnglishLabel(named('monument', { labelLang: 'fr' }, [{ t: 'Mosqu\u00e9e A', lang: 'fr' }])));
  assert.ok(!hasEnglishLabel(named('monument', { labelLang: 'fr' })), 'the name has no tag of its language');
  const g = rec('group/g', { rel: [['located_in', 'place/a-town', { s: 0 }], ['in_land', 'land/l', { s: 0 }]], facts: [{ k: 'note', v: 'x', s: 0 }] } as Partial<R>);
  assert.deepEqual([...kindsOf(storeOf(fez(), g), g)], ['link:located_in']);
  const home = { k: 'country', v: country().name, s: 0 };
  const topic = rec('topic/t', { facts: [home] } as Partial<R>), event = rec('event/e', { facts: [home] } as Partial<R>);
  assert.ok(hasTie(storeOf(topic), topic), 'a subject is chosen by hand');
  assert.ok(!hasTie(storeOf(event), event), 'the country alone is no tie of an event');
  const war = rec('event/war', { rel: [['occurred_at', 'place/a-town', { s: 0 }]] } as Partial<R>), battle = rec('event/b', { rel: [['part_of', 'event/war', { s: 0 }]] } as Partial<R>);
  assert.ok(hasTie(storeOf(fez(), war, battle), battle), 'the tie of the war is a tie of its battle');
});

test('the parent: the place, then the state or the person, then the chapter, and never a record without a page', () => {
  const r = rec('event/a', { rel: [['had_participant', 'state/s', {}], ['occurred_at', 'place/a-town', {}], ['in_period', 'period/p', {}]] } as Partial<R>);
  const town = fez(), state = rec('state/s');
  const s = storeOf(r, town, state, rec('period/p'));
  const known = { occurred_at: {}, had_participant: {}, in_period: {} };
  const parent = () => parentOf(s, r, known)?.id;
  assert.equal(parent(), 'place/a-town');
  town.below = ['more'];
  assert.equal(parent(), 'state/s');
  state.below = ['more'];
  assert.equal(parent(), 'period/p');
  assert.equal(parentOf(s, { ...r, rel: r.rel!.slice(0, 2) } as R, known), undefined);
  assert.equal(rowAnchor('event/a-siege'), 'row-event-a-siege');
});

test('the museum of today: every record below the floor is one row, on the page of its parent or on the list of its class', () => {
  const store = load();
  for (const r of store.byId.values()) {
    if (!r.below) continue;
    const key = r.parent ?? r.url;
    assert.ok(rowsOf(store, key).includes(r), r.id);
    assert.ok(String(rowsSection(store, key)).includes(` id="${rowAnchor(r.id)}" data-record="${r.id}"`), r.id);
    if (r.parent) assert.equal(store.byId.get(r.parent)?.below, undefined, `${r.parent} has a page`);
  }
});

test('a name in a text that would lead to a record without a page stands without the link', () => {
  const dir = mkdtempSync(join(tmpdir(), 'museum-out-'));
  try {
    const out = new Out(dir);
    out.moved = new Set(['/event/a/']);
    out.page('/x/', '<a href="/event/a/">A</a> <a href="/event/b/">B</a> <a class="t" href="/event/a/#h-account"><i>A</i></a>');
    assert.equal(readFileSync(join(dir, 'x', 'index.html'), 'utf8'), '<span class="nopage">A</span> <a href="/event/b/">B</a> <span class="nopage"><i>A</i></span>');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the check `ties` asks a clause of a record that lies in no place of the museum', () => {
  const say = (r: Partial<Rec> & { id: string }) => tieProblems([r as Rec]).map((p) => p.message).join();
  for (const cls of ['person', 'object', 'monument', 'event', 'work', 'group']) assert.match(say({ id: `${cls}/a` }), /does not say what ties it/, cls);
  assert.equal(say({ id: 'event/a', tie: 'The A Sultanate took part.' }), '');
  assert.equal(say({ id: 'event/a', rel: [['occurred_at', 'place/town', {}]] }), '');
  assert.match(say({ id: 'person/a', rel: [['located_in', 'place/town', {}]] }), /does not say/, 'a person lies nowhere');
  assert.match(say({ id: 'event/a', tie: ' ' }), /the clause of the tie is/);
  assert.equal(say({ id: 'place/a' }), '');
});
