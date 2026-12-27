// The relations of a chapter that come from its Turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { turnRelations } from '../tools/ingest/lib/turn-relations.ts';

const s = (loc: string) => ({ id: 'source/a-book', loc });

test('a Turn gives the edges of its rise, its seats and what it reached, each with its page; one page is one source', () => {
  const own = [{ id: 'source/morocco-museum' }];
  const { rel, src } = turnRelations(own, {
    chapter: 'period/x', rose: [{ land: 'land/draa', s: s('p.1') }], sat: [{ place: 'place/fez', from: 1200, to: 1300, s: s('p.2') }],
    reached: [{ place: 'place/taza', s: s('p.1') }], partly: [{ land: 'land/rif', s: s('p.9') }],
  });
  assert.deepEqual(rel, [['rose_in', 'land/draa', { s: 1 }], ['seat_at', 'place/fez', { s: 2, from: 1200, to: 1300 }], ['reached', 'place/taza', { s: 1 }]]);
  assert.deepEqual(src, [...own, s('p.1'), s('p.2')]);
});

test('a chapter without a Turn, or with places alone, gets no edge and keeps its sources', () => {
  const own = [{ id: 'source/morocco-museum' }];
  assert.deepEqual(turnRelations(own, undefined), { rel: [], src: own });
  assert.deepEqual(turnRelations(own, { chapter: 'period/x', sites: [{ place: 'place/lixus', s: s('p.1') }] }), { rel: [], src: own });
});
