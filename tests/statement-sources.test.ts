// A record with two sources or more says of every name, fact, edge, stop and date which source gave it (the check `sources`), and
// the ingest writes the number only where it knows the source.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourceFaults } from '../tools/check/records.ts';
import { chapterRecords } from '../tools/ingest/lib/chapters.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { datesOfEntity } from '../tools/ingest/lib/date-source.ts';
import { IM_SOURCE, baseRecord, type Context, type Im } from '../tools/ingest/lib/im.ts';
import type { Rec, Src } from '../tools/ingest/lib/types.ts';

const known = new Set(['source/a', 'source/b']);
const rec = (more: Partial<Rec> = {}): Rec => ({ id: 'event/x', kind: 'event', label: 'X', src: [{ id: 'source/a' }, { id: 'source/b' }], prov: { by: 'test', v: 1 }, ...more });

test('with two sources, a name, a fact, an edge, a stop or a date without its source is refused', () => {
  const parts: [Partial<Rec>, RegExp][] = [
    [{ names: [{ t: 'Y', lang: 'en' }] }, /^event\/x: names\[0\] names no source, and the record has 2/], [{ facts: [{ k: 'length', v: 1 }] }, / facts\[0\] /],
    [{ rel: [['follows', 'event/y']] }, / rel\[0\] /], [{ rel: [['follows', 'event/y', { by: 'date' }]] }, / rel\[0\] /],
    [{ stops: [{ t: 'A well' }] as Rec['stops'] }, / stops\[0\] /], [{ start: { y: 1300 } }, / start /], [{ end: { y: 1300 } }, / end /],
  ];
  for (const [more, says] of parts) {
    const faults = sourceFaults(rec(more), known);
    assert.equal(faults.length, 1);
    assert.match(faults[0]!, says);
    // The message goes to a public log: no word of the record is in it.
    assert.doesNotMatch(faults[0]!, /"|Y|length|follows|A well/);
    // One source leaves nothing to tell apart.
    assert.deepEqual(sourceFaults(rec({ ...more, src: [{ id: 'source/a' }] }), known), []);
  }
  assert.deepEqual(sourceFaults(rec({ names: [{ t: 'Y', lang: 'en', s: 1 }], facts: [{ k: 'length', v: 1, s: 0 }], rel: [['follows', 'event/y', { s: 1 }]], start: { y: 1300, s: 0 }, end: { y: 1301, s: 1 } }), known), []);
});

test('a number that leads to no source is refused, also on a date, and so is a source that is no record', () => {
  assert.match(sourceFaults(rec({ start: { y: 1300, s: 2 } }), known).join(), /points to source 2, and the record has 2/);
  assert.match(sourceFaults(rec({ src: [{ id: 'source/c' }] }), known).join(), /src\[0\] is no source of the museum/);
  assert.deepEqual(sourceFaults(rec({ src: [] }), known), ['event/x: no source']);
});

test('a date of an entity has the row of that entity, wherever it stands; a date of a book keeps its own', () => {
  const src: Src[] = [{ id: 'source/a' }, { id: 'source/wikidata', loc: 'Q2' }, { id: 'source/wikidata', loc: 'Q1' }];
  assert.deepEqual(datesOfEntity(src, 'Q1', { y: 1300, p: 'year' }, { y: 1310, s: 0 }), { start: { y: 1300, p: 'year', s: 2 }, end: { y: 1310, s: 0 } });
  assert.deepEqual(datesOfEntity(src, 'Q1', undefined, undefined), {});
  assert.deepEqual(datesOfEntity(src.slice(2), 'Q1', { y: 1300 }, undefined), { start: { y: 1300 } }, 'one source needs no number');
  assert.throws(() => datesOfEntity(src.slice(0, 2), 'Q1', { y: 1300 }, undefined), /no row for Q1/);
});

test('a date of islam.museum has the first source that the date itself names, and the record of islam.museum itself where it names none', () => {
  const context: Context = { commit: 'd61cb85f13d', targets: new Map(), kinds: { person: {} }, hasSource: (id) => id !== 'source/none', resolve: () => undefined };
  const make = (born: object, died: object) => baseRecord({ id: 'person/x', class: 'person', label: { en: 'X' }, sources: ['source/none', 'source/one', 'source/two'], born: { edtf: '1300', ...born }, died: { edtf: '1350', ...died } } as unknown as Im, 'person/x', context);
  const r = make({ sources: ['source/none', 'source/two', 'source/one'] }, {});
  assert.equal(r.src[r.start!.s!]!.id, 'source/two');
  assert.equal(r.src[r.end!.s!]!.id, IM_SOURCE);
  assert.equal(r.src[r.end!.s!]!.loc, 'person/x');
  assert.deepEqual(sourceFaults(r, new Set(r.src.map((s) => s.id))), []);
  const lost = make({ sources: ['source/none'] }, {});
  assert.equal(lost.src[lost.start!.s!]!.id, IM_SOURCE, 'a source that the museum has not is not named');
});

test('each year of a chapter has the source that schema/periods.json names for it, and the cut itself is the museum\'s', () => {
  const chapters = chapterRecords();
  assert.equal(chapters.length, CHAPTERS.length);
  chapters.forEach((r, i) => {
    const from = CHAPTERS[i]!.src;
    for (const k of ['start', 'end'] as const) {
      if (!r[k]) continue;
      const row = r.src[r[k]!.s!]!, b = from[k]!;
      assert.equal(row.id, b.periodo ? 'source/periodo' : 'source/wikidata', `${r.id} ${k}`);
      assert.equal(row.loc, b.periodo ?? b.wikidata, `${r.id} ${k}`);
    }
    for (const [pred, , q] of r.rel ?? []) assert.equal(r.src[q!.s as number]!.id, 'source/morocco-museum', `${r.id} ${pred}`);
  });
  // A year for which the file names no source has none: the check then says so.
  const { end, ...start } = CHAPTERS[3]!.src;
  const bare = chapterRecords(CHAPTERS.map((c, i) => (i === 3 ? { ...c, src: start } : c)))[3]!;
  assert.ok(end && bare.end && !('s' in bare.end) && bare.start!.s === 1);
});
