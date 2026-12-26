// The Neo4j projection: the shape of a row, the Free-tier order and its cut, and what is left out.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CLASS_ORDER, FINDSPOT_BY, FREE_TIER, HUB_PREDICATES, LOAD_LIMIT, NODE_STEPS, NOT_LOADED, REL_GROUPS, UPPER_PLACE_KINDS, classLabel, nodeOf, predicateOrder, project, relOf, relType, reportLines,
  revisionOf, schemaPredicates,
} from '../tools/graph/project.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { CLASSES } from '../tools/ingest/lib/types.ts';
import { foldLabel } from '../workers/graph/src/fold.js';
import { PREDICATES, fixture } from './graph-fixture.ts';

const opts = { predicates: PREDICATES };
const rec = (id: string, kind: string, label: string, extra: Partial<Rec> = {}): Rec =>
  ({ id, kind, label, src: [{ id: 'source/x' }], prov: { by: 'test', v: 1 }, imp: 3, ...extra });

test('a node has the listed properties, a class label and a short hash', () => {
  const node = nodeOf(rec('place/reedtown', 'city', 'Reedtown', { geo: [26.2, 32.8], start: { y: -2600, p: 'circa' }, end: { y: 640 }, own: 'im', imp: 2, desc: 'not projected' }));
  assert.equal(node.label, 'Place');
  assert.deepEqual(Object.keys(node.props).sort(), ['cls', 'end', 'h', 'id', 'imp', 'key', 'kind', 'label', 'lat', 'lon', 'own', 'start']);
  assert.deepEqual({ ...node.props, h: '' }, { id: 'place/reedtown', cls: 'place', kind: 'city', label: 'Reedtown', key: 'reedtown', imp: 2, start: -2600, end: 640, lat: 26.2, lon: 32.8, own: 'im', h: '' });
  assert.match(node.props.h, /^[0-9a-f]{12}$/);
  // A property that the record does not have is absent, not null; importance falls back to 3.
  const bare = nodeOf({ id: 'topic/x', kind: 'term', label: 'X', src: [], prov: { by: 't', v: 1 } });
  assert.deepEqual(Object.keys(bare.props).sort(), ['cls', 'h', 'id', 'imp', 'key', 'kind', 'label']);
  assert.equal(bare.props.imp, 3);
});

test('the hash of a node changes when a projected property changes, and only then', () => {
  const base = rec('person/a', 'person', 'A', { start: { y: 10 } });
  const h = nodeOf(base).props.h;
  assert.equal(nodeOf({ ...base, desc: 'another sentence', names: [{ t: 'ا', lang: 'ar' }] }).props.h, h, 'a field that is not projected');
  for (const change of [{ label: 'B' }, { kind: 'ruler' }, { imp: 1 as const }, { start: { y: 11 } }, { end: { y: 12 } }, { geo: [1, 2] as [number, number] }, { own: 'im' }]) {
    assert.notEqual(nodeOf({ ...base, ...change }).props.h, h, JSON.stringify(change));
  }
});

test('a relationship carries from, to and role, and its key names its ends, type and hash', () => {
  const r = relOf('person/a', 'ruler_of', 'state/s', { from: -1880, to: -1850, role: ' regent ', s: 0, by: 'date', ordinal: '2' });
  assert.equal(r.type, 'RULER_OF');
  assert.deepEqual(r.props, { h: r.props.h, from: -1880, to: -1850, role: 'regent' });
  assert.equal(r.key, `person/a|RULER_OF|state/s|${r.props.h}`);
  assert.deepEqual(Object.keys(relOf('person/a', 'child_of', 'person/b', undefined).props), ['h']);
  assert.notEqual(relOf('person/a', 'ruler_of', 'state/s', { from: -1880 }).props.h, r.props.h);
  assert.equal(relOf('person/a', 'ruler_of', 'state/s', { to: -1850, from: -1880, role: 'regent' }).props.h, r.props.h, 'the order of the qualifiers does not matter');
});

test('a label or a type that could change a statement is refused', () => {
  assert.equal(classLabel('person'), 'Person');
  assert.equal(relType('located_in'), 'LOCATED_IN');
  for (const bad of ['', 'Person', 'per son', 'a:b', 'x`y']) assert.throws(() => classLabel(bad), bad);
  for (const bad of ['', 'LOCATED_IN', 'located in', 'a|b', 'x]-(y)', '1st']) assert.throws(() => relType(bad), bad);
  assert.throws(() => project([rec('person/a', 'person', 'A', { rel: [['knows', 'person/b']] }), rec('person/b', 'person', 'B')], opts), /not in schema\/predicates\.json/);
});

test('the label is folded for the search: lower case, no diacritics, signs as single spaces', () => {
  assert.equal(foldLabel('Ḥor-Aḥa the Elder'), 'hor aha the elder');
  assert.equal(foldLabel('Al-ʿAzīz  (the Scribe)'), 'al aziz the scribe');
  assert.equal(foldLabel("Oued N'Fīs"), 'oued nfis');
  assert.equal(foldLabel('Ibn Baṭṭūṭa'), 'ibn battuta');
  assert.equal(foldLabel('  Idris II '), 'idris ii');
  assert.equal(foldLabel('مسجد'), 'مسجد');
  assert.equal(foldLabel(undefined), '');
  assert.equal(nodeOf(rec('person/h', 'person', 'Ḥor-Aḥa')).props.key, 'hor aha');
});

test('media and source records are not loaded, and edges to them are counted as left out', () => {
  assert.deepEqual([...NOT_LOADED], ['media', 'source']);
  const p = project(fixture(), opts);
  assert.deepEqual(p.report.left.classNotLoaded, { media: 1, source: 1 });
  assert.ok(p.nodes.every((n) => !(NOT_LOADED as readonly string[]).includes(n.props.cls)));
  assert.deepEqual(p.report.left.relEndNotLoaded, { FEATURES: 1 });
  assert.equal(p.report.records, fixture().length);
  assert.equal(p.report.nodes, fixture().length - 2);
  assert.equal(p.nodes.length, p.report.nodes);
  assert.equal(Object.values(p.report.nodesByClass).reduce((a, b) => a + b, 0), p.report.nodes);
  assert.equal(Object.values(p.report.relsByType).reduce((a, b) => a + b, 0), p.report.rels);
});

test('the output is sorted and does not depend on the order of the input', () => {
  const a = project(fixture(), opts);
  const b = project(fixture().reverse(), opts);
  assert.deepEqual(a, b);
  assert.deepEqual(a.nodes.map((n) => n.id), a.nodes.map((n) => n.id).sort());
  assert.deepEqual(a.rels.map((r) => r.key), a.rels.map((r) => r.key).sort());
  assert.match(a.rev, /^[0-9a-f]{16}$/);
  assert.equal(a.rev, revisionOf(a.nodes, a.rels));
  // The revision is a hash of the rows: one changed label changes it.
  const changed = fixture().map((r) => (r.id === 'person/meret' ? { ...r, label: 'Meret the Younger' } : r));
  assert.notEqual(project(changed, opts).rev, a.rev);
});

test('two terms of one office are two relationships; an edge written twice is one', () => {
  const p = project(fixture(), opts);
  const offices = p.rels.filter((r) => r.type === 'HELD_OFFICE');
  assert.equal(offices.length, 2);
  assert.notEqual(offices[0].props.h, offices[1].props.h);
  const twice = fixture().map((r) => (r.id === 'person/meret' ? { ...r, rel: [...(r.rel ?? []), ['spouse_of', 'person/hor-aha'] as [string, string]] } : r));
  const q = project(twice, opts);
  assert.equal(q.report.left.relRepeated, 1);
  assert.equal(q.rels.length, p.rels.length);
});

test('nodes are cut in the order of the plan: importance, named classes, placed objects, cities, other objects, villages', () => {
  // The steps of the fixture: importance 1 and 2 (10 records); the named classes (6); the stela, which has a
  // findspot (1); the commune, the city and the village where the stela was made (3); the bead (1); the other
  // village (1).
  assert.equal(project(fixture(), opts).nodes.length, 22);
  const ids = (max: number) => new Set(project(fixture(), { ...opts, maxNodes: max }).nodes.map((n) => n.id));
  // Importance 1 comes before importance 2 inside the first step.
  assert.deepEqual([...ids(5)].sort(), ['land/upper-plain', 'period/first-age', 'period/second-age', 'period/third-age', 'person/hor-aha']);
  const kept10 = ids(10);
  for (const id of ['holder/reed-museum', 'person/meret', 'person/sened', 'place/reed-province', 'state/house-of-reeds']) assert.ok(kept10.has(id), id);
  assert.ok(!kept10.has('person/teti-ankh'), 'importance 3 comes after importance 1 and 2');
  // The second step takes people first, then monuments, then the other classes.
  const kept12 = ids(12);
  assert.ok(kept12.has('person/al-aziz-scribe') && kept12.has('person/teti-ankh') && !kept12.has('monument/reed-necropolis'));
  // The object with a findspot comes before any place of importance 3, and before the object without one.
  const kept17 = ids(17);
  assert.ok(kept17.has('object/stela-of-sened') && !kept17.has('place/reed-commune') && !kept17.has('object/loose-bead'));
  // Cities and communes, and the village that a findspot edge names, come before the other objects.
  const kept20 = ids(20);
  assert.ok(kept20.has('place/reed-commune') && kept20.has('place/reedtown') && kept20.has('place/kom-al-ahmar-east'));
  assert.ok(!kept20.has('object/loose-bead') && !kept20.has('place/kom-al-ahmar-west'));
  // Villages and douars are last.
  const kept21 = ids(21);
  assert.ok(kept21.has('object/loose-bead') && !kept21.has('place/kom-al-ahmar-west'));
  assert.equal(ids(0).size, 0);
});

test('the report says what the node limit left out, by class and by step', () => {
  const p = project(fixture(), { ...opts, maxNodes: 17 });
  assert.equal(p.report.nodes, 17);
  assert.deepEqual(p.report.left.nodeLimit, { object: 1, place: 4 });
  assert.deepEqual(p.report.left.nodeLimitByStep, { 'cities and communes': 3, 'the remaining objects': 1, 'villages and douars': 1 });
  assert.deepEqual(p.report.limits, { nodes: 17, rels: LOAD_LIMIT.rels });
  // Relationships are loaded between loaded nodes only.
  const loaded = new Set(p.nodes.map((n) => n.id));
  assert.ok(p.rels.every((r) => loaded.has(r.a) && loaded.has(r.b)));
  assert.deepEqual(p.report.left.relEndNotLoaded, { FEATURES: 1, LOCATED_IN: 2, MADE_IN: 1 });
  const lines = reportLines(p).join('\n');
  assert.match(lines, /left out, over the node limit: 5 \(object 1, place 4\)/);
  assert.match(lines, /left out, class not loaded: 2 \(media 1, source 1\)/);
});

test('the kinds of place of the step of cities are kinds of the schema, and the small kinds are in the last step', () => {
  const kinds = JSON.parse(readFileSync(new URL('../schema/kinds.json', import.meta.url), 'utf8')).kinds.place as Record<string, unknown>;
  for (const kind of UPPER_PLACE_KINDS) assert.ok(kind in kinds, `${kind} is not a kind of place in schema/kinds.json`);
  for (const kind of ['village', 'douar', 'hamlet']) {
    assert.ok(kind in kinds, kind);
    assert.ok(!(UPPER_PLACE_KINDS as readonly string[]).includes(kind), kind);
  }
  assert.equal(NODE_STEPS.at(-1), 'villages and douars');
  // A douar is cut with the villages: with room for all but two, the two that go are the village and the douar.
  const more = [...fixture(), rec('place/douar-of-reeds', 'douar', 'Douar of Reeds', { rel: [['located_in', 'place/reed-commune']] })];
  const p = project(more, { ...opts, maxNodes: 21 });
  assert.deepEqual(p.report.left.nodeLimit, { place: 2 });
  assert.deepEqual(p.report.left.nodeLimitByStep, { 'villages and douars': 2 });
  // A douar where a coin was struck is the start of a provenance chain: it is loaded with the cities.
  assert.ok((FINDSPOT_BY as readonly string[]).includes('minted_at'));
  const struck = [...more, rec('object/reed-dinar', 'coin', 'Reed dinar', { rel: [['minted_at', 'place/douar-of-reeds']] })];
  const q = project(struck, { predicates: [...PREDICATES, 'minted_at'], maxNodes: 21 });
  assert.ok(q.nodes.some((n) => n.id === 'place/douar-of-reeds'));
  assert.deepEqual(q.report.left.nodeLimitByStep, { 'the remaining objects': 2, 'villages and douars': 1 });
});

test('the load stops below the limits of the free instance, and an option gives other limits', () => {
  assert.deepEqual({ ...FREE_TIER }, { nodes: 200_000, rels: 400_000 });
  assert.deepEqual({ ...LOAD_LIMIT }, { nodes: 170_000, rels: 340_000 });
  // 85% of each limit; the relationships run out first (decision D16).
  assert.equal(LOAD_LIMIT.rels, FREE_TIER.rels * 0.85);
  assert.equal(LOAD_LIMIT.nodes, FREE_TIER.nodes * 0.85);
  assert.deepEqual(project(fixture(), opts).report.limits, { ...LOAD_LIMIT });
  assert.deepEqual(project(fixture(), { ...opts, maxNodes: 7, maxRels: 3 }).report.limits, { nodes: 7, rels: 3 });
});

/** The ids of the fixture in the order of the plan: the order in which a limit keeps them. */
const PLAN_ORDER = [
  // importance 1, then importance 2
  'land/upper-plain', 'period/first-age', 'period/second-age', 'period/third-age', 'person/hor-aha',
  'holder/reed-museum', 'person/meret', 'person/sened', 'place/reed-province', 'state/house-of-reeds',
  // people, monuments, works, topics
  'person/al-aziz-scribe', 'person/teti-ankh', 'monument/reed-necropolis', 'monument/tomb-of-sened', 'work/book-of-reeds', 'topic/keeper-of-the-seal',
  // the object with a findspot; the cities and communes, with the village of the findspot edge
  'object/stela-of-sened', 'place/kom-al-ahmar-east', 'place/reed-commune', 'place/reedtown',
  // the other object; the other village
  'object/loose-bead', 'place/kom-al-ahmar-west',
];

test('with ample limits every record that can be loaded is loaded, with every relationship: 22 nodes and 34 relationships', () => {
  const full = project(fixture(), opts);
  assert.deepEqual([full.nodes.length, full.rels.length], [22, 34]);
  assert.deepEqual([full.report.nodes, full.report.rels], [22, 34]);
  assert.deepEqual(full.nodes.map((n) => n.id), [...PLAN_ORDER].sort());
  assert.deepEqual(full.report.relsByType, {
    ABOUT: 1, CHILD_OF: 3, COMMISSIONED_BY: 1, DEPICTS: 1, FOLLOWS: 2, FOUND_AT: 1, HELD_BY: 1, HELD_OFFICE: 2, IN_LAND: 1, IN_PERIOD: 8,
    LOCATED_IN: 6, MADE_IN: 1, PART_OF: 1, RULER_OF: 2, SPOUSE_OF: 1, SUCCESSOR_OF: 2,
  });
  // No limit binds: nothing is left out for one.
  assert.deepEqual(full.report.left.nodeLimit, {});
  assert.deepEqual(full.report.left.nodeLimitByStep, {});
  assert.deepEqual(full.report.left.nodeRelLimit, {});
  assert.deepEqual(full.report.left.nodeRelLimitByStep, {});
  assert.deepEqual(full.report.left.relLimit, {});
  assert.deepEqual(full.report.left.relEndNotLoaded, { FEATURES: 1 });
  // A limit that is exactly the size of the graph changes nothing, and neither does a larger one.
  for (const limits of [{ maxNodes: 22, maxRels: 34 }, { maxNodes: 23, maxRels: 35 }, { maxNodes: 1_000_000, maxRels: 1_000_000 }]) {
    const same = project(fixture(), { ...opts, ...limits });
    assert.equal(same.rev, full.rev);
    assert.deepEqual(same.nodes, full.nodes);
    assert.deepEqual(same.rels, full.rels);
    assert.deepEqual(same.report.left, full.report.left);
  }
  // The order of the plan, which every cut below follows: with room for n nodes, the first n of this list are loaded.
  for (let n = 0; n <= 22; n++) {
    assert.deepEqual(project(fixture(), { ...opts, maxNodes: n }).nodes.map((node) => node.id), PLAN_ORDER.slice(0, n).sort(), `${n} nodes`);
  }
});

test('one relationship too many: the last node of the plan is left out with all its relationships, and no other relationship goes', () => {
  const full = project(fixture(), opts);
  const cut = project(fixture(), { ...opts, maxRels: full.rels.length - 1 });
  // The last node of the plan is the village that no findspot edge names. It has one relationship.
  const last = PLAN_ORDER.at(-1)!;
  assert.equal(last, 'place/kom-al-ahmar-west');
  assert.deepEqual(cut.nodes.map((n) => n.id), PLAN_ORDER.slice(0, 21).sort());
  assert.ok(!cut.nodes.some((n) => n.id === last));
  assert.ok(!cut.rels.some((r) => r.a === last || r.b === last), 'a relationship of the node that was left out is loaded');
  // Every loaded node has every relationship to another loaded node.
  const loaded = new Set(cut.nodes.map((n) => n.id));
  assert.deepEqual(cut.rels, full.rels.filter((r) => loaded.has(r.a) && loaded.has(r.b)));
  assert.equal(cut.rels.length, 33);
  // The report names the node under its own counter. No single relationship is counted as cut.
  assert.deepEqual(cut.report.left.nodeRelLimit, { place: 1 });
  assert.deepEqual(cut.report.left.nodeRelLimitByStep, { 'villages and douars': 1 });
  assert.deepEqual(cut.report.left.nodeLimit, {});
  assert.deepEqual(cut.report.left.nodeLimitByStep, {});
  assert.deepEqual(cut.report.left.relLimit, {});
  assert.deepEqual(cut.report.left.relEndNotLoaded, full.report.left.relEndNotLoaded);
  assert.deepEqual(cut.report.limits, { nodes: LOAD_LIMIT.nodes, rels: 33 });
  const lines = reportLines(cut).join('\n');
  assert.match(lines, /left out with all their relationships, to stay under the relationship limit: 1 records \(place 1\)/);
  assert.match(lines, /left out to stay under the relationship limit, by step: villages and douars 1/);
  assert.match(lines, /left out, single edges between two loaded records: 0 /);
});

test('a relationship limit removes whole nodes from the end of the plan, never one relationship of a node that stays', () => {
  const full = project(fixture(), opts);
  const within = (n: number): number => {
    const first = new Set(PLAN_ORDER.slice(0, n));
    return full.rels.filter((r) => first.has(r.a) && first.has(r.b)).length;
  };
  assert.deepEqual([within(22), within(21), within(20), within(19)], [34, 33, 32, 30]);
  // The city carries one relationship and is the end of another. With room for 31 relationships both go with it,
  // and the load holds 30: the limit is not filled with a single relationship of a node that would not be whole.
  const deep = project(fixture(), { ...opts, maxRels: 31 });
  assert.deepEqual([deep.nodes.length, deep.rels.length], [19, 30]);
  assert.deepEqual(deep.report.left.nodeRelLimit, { object: 1, place: 2 });
  assert.deepEqual(deep.report.left.nodeRelLimitByStep, { 'cities and communes': 1, 'the remaining objects': 1, 'villages and douars': 1 });
  // The museum stays and its city does not: its edge to the city has an end that is not loaded.
  assert.deepEqual(deep.report.left.relEndNotLoaded, { FEATURES: 1, LOCATED_IN: 1 });
  assert.ok(deep.nodes.some((n) => n.id === 'holder/reed-museum') && !deep.nodes.some((n) => n.id === 'place/reedtown'));

  // Every pair of limits. The load is the longest start of the plan that fits both, with every relationship in it.
  for (let maxNodes = 0; maxNodes <= 23; maxNodes++) {
    for (let maxRels = 0; maxRels <= 35; maxRels++) {
      const where = `${maxNodes} nodes, ${maxRels} relationships`;
      const p = project(fixture(), { ...opts, maxNodes, maxRels });
      const n = p.nodes.length;
      assert.deepEqual(p.nodes.map((node) => node.id), PLAN_ORDER.slice(0, n).sort(), where);
      const loaded = new Set(p.nodes.map((node) => node.id));
      assert.deepEqual(p.rels, full.rels.filter((r) => loaded.has(r.a) && loaded.has(r.b)), `${where}: a loaded node lost a relationship to a loaded node`);
      assert.ok(n <= maxNodes && p.rels.length <= maxRels, where);
      assert.equal(p.rels.length, within(n), where);
      // It is the largest such load: one node more would pass a limit.
      if (n < 22) assert.ok(n + 1 > maxNodes || within(n + 1) > maxRels, `${where}: the node ${PLAN_ORDER[n]} had room`);
      // The report: every record that can be loaded is loaded or counted once, under the limit that left it out.
      const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
      const { nodeLimit, nodeLimitByStep, nodeRelLimit, nodeRelLimitByStep, relLimit } = p.report.left;
      assert.equal(sum(nodeLimit), Math.max(0, 22 - maxNodes), where);
      assert.equal(sum(nodeRelLimit), Math.min(22, maxNodes) - n, where);
      assert.deepEqual([sum(nodeLimitByStep), sum(nodeRelLimitByStep)], [sum(nodeLimit), sum(nodeRelLimit)], where);
      assert.deepEqual(relLimit, {}, `${where}: a single relationship was counted as cut`);
      assert.deepEqual([p.report.nodes, p.report.rels], [n, p.rels.length], where);
      assert.equal(sum(p.report.relsByType), p.rels.length, where);
      // The same records in another order give the same load.
      assert.equal(project(fixture().reverse(), { ...opts, maxNodes, maxRels }).rev, p.rev, where);
    }
  }
  // With no room for a relationship, the nodes before the first relationship are loaded: the land and the first chapter.
  const none = project(fixture(), { ...opts, maxRels: 0 });
  assert.deepEqual(none.nodes.map((n) => n.id), ['land/upper-plain', 'period/first-age']);
  assert.deepEqual(none.rels, []);
});

test('an edge written twice, an edge to the record itself and an edge to a record that is not loaded are counted for loaded records only', () => {
  const more = [
    ...fixture(),
    // The last record of the plan: a village with an edge to itself, the same edge twice, and an edge to no record.
    rec('place/zz-last-village', 'village', 'Last village', { rel: [['located_in', 'place/zz-last-village'], ['located_in', 'place/reed-commune'], ['located_in', 'place/reed-commune'], ['part_of', 'place/nowhere']] }),
  ];
  const full = project(more, opts);
  assert.deepEqual([full.nodes.length, full.rels.length], [23, 35]);
  assert.deepEqual([full.report.left.relToSelf, full.report.left.relRepeated, full.report.left.relEndNotLoaded], [1, 1, { FEATURES: 1, PART_OF: 1 }]);
  // One relationship less: the village goes, and what it carried is not counted, as for a record over the node limit.
  for (const cut of [project(more, { ...opts, maxRels: 34 }), project(more, { ...opts, maxNodes: 22 })]) {
    assert.deepEqual([cut.nodes.length, cut.rels.length], [22, 34]);
    assert.deepEqual([cut.report.left.relToSelf, cut.report.left.relRepeated, cut.report.left.relEndNotLoaded], [0, 0, { FEATURES: 1 }]);
    assert.deepEqual(cut.report.left.relLimit, {});
  }
  // An edge written twice between two loaded records is still one relationship, and counts once against the limit.
  const twice = fixture();
  twice.find((r) => r.id === 'person/meret')!.rel!.push(['spouse_of', 'person/hor-aha']);
  const p = project(twice, { ...opts, maxRels: 34 });
  assert.deepEqual([p.nodes.length, p.rels.length, p.report.left.relRepeated], [22, 34, 1]);
  assert.deepEqual(p.report.left.nodeRelLimit, {});
});

test('the order of predicates holds every predicate of the schema once, the hub predicates last', () => {
  const schema = schemaPredicates();
  const ordered = predicateOrder(schema);
  assert.deepEqual([...ordered].sort(), [...schema].sort());
  assert.equal(new Set(ordered).size, ordered.length);
  assert.deepEqual(ordered.slice(-2), [...HUB_PREDICATES]);
  assert.deepEqual([...HUB_PREDICATES], ['in_period', 'in_land']);
  // The order decides nothing about the load: the same records give the same rows, whatever the order of the list.
  assert.equal(project(fixture(), { predicates: [...PREDICATES].reverse(), maxRels: 31 }).rev, project(fixture(), { ...opts, maxRels: 31 }).rev);
  assert.deepEqual(ordered.slice(0, 3), ['ruler_of', 'successor_of', 'follows']);
  // Every predicate that the plan names is a predicate of the schema.
  for (const g of REL_GROUPS) for (const predicate of g.predicates) assert.ok(schema.includes(predicate), predicate);
  // Every class is either in the class order, cut by its own step, or never loaded.
  for (const cls of CLASSES) {
    assert.ok((CLASS_ORDER as readonly string[]).includes(cls) || ['object', 'place'].includes(cls) || (NOT_LOADED as readonly string[]).includes(cls), cls);
  }
});

test('an edge to a former id goes to the record that carries the alias', () => {
  const p = project([
    rec('person/new-name', 'person', 'New', { aliases: ['person/old-name'] }),
    rec('person/child', 'person', 'Child', { rel: [['child_of', 'person/old-name'], ['child_of', 'person/nobody']] }),
  ], opts);
  assert.deepEqual(p.rels.map((r) => [r.a, r.type, r.b]), [['person/child', 'CHILD_OF', 'person/new-name']]);
  assert.deepEqual(p.report.left.relEndNotLoaded, { CHILD_OF: 1 });
});
