// The repairs of single records (schema/record-fixes.json) and the rules of dates that go with them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedReader, betterLine, careRowsOf, fixesFile, formerTable, leftOutReader, pairReader, relReader, textReader, withCare, withCareById, withFormer } from '../tools/ingest/lib/fixes.ts';
import { activeText, CHAPTERS, chaptersOfSpan, signIsMissing, twoParents } from '../tools/ingest/lib/chronology.ts';
import type { Rec, Rel } from '../tools/ingest/lib/types.ts';

test('a statement that the table names is left out, and a row that finds nothing stops the run', () => {
  const rows = [['Q1', 'A book', 'P577', '+1372-00-00', 'why'], ['Q2', 'An old tomb', 'P625', '28.76662,29.23208', 'why'], ['Q3', 'A sultan', 'P27', 'Q90000001', 'why']];
  const reader = leftOutReader(rows);
  const a = { q: 'Q1', en: 'A book', c: { P577: [{ t: '+1372-00-00', p: 9 }], P50: ['Q9'] } };
  const b = { q: 'Q2', en: 'An old tomb', c: { P625: [[28.76662, 29.23208]] } };
  reader.apply(a); reader.apply(b);
  assert.deepEqual(a.c, { P50: ['Q9'] });
  assert.deepEqual(b.c, {});
  assert.throws(() => reader.done(), /Q3 "A sultan" has no P27/);
  // One of two values goes, with its qualifiers; the other stays.
  const c = { q: 'Q3', en: 'A sultan', c: { P27: [{ v: 'Q90000001', q: {} }, 'Q90000002'] } };
  reader.apply(c);
  assert.deepEqual(c.c, { P27: ['Q90000002'] });
  assert.doesNotThrow(() => reader.done());
  assert.throws(() => leftOutReader(rows).apply({ q: 'Q1', en: 'Another label', c: {} }), /expects the label/);
});

test('a row of leftOut can name one of several statements by a qualifier, or take one qualifier away', () => {
  const at = (t: string) => ({ t, p: 9, j: 1 });
  const e = { q: 'Q1', en: 'A Ruler', c: { P39: [{ v: 'Q9', q: { P580: at('+1362-00-00'), P1366: 'Q5' } }, { v: 'Q9', q: { P580: at('+1358-00-00') } }, 'Q9'] } };
  const reader = leftOutReader([['Q1', 'A Ruler', 'P39', 'Q9 P580=+1358-00-00', 'why'], ['Q1', 'A Ruler', 'P39/P1366', 'Q5', 'why']]);
  reader.apply(e); reader.done();
  assert.deepEqual(e.c.P39, [{ v: 'Q9', q: { P580: at('+1362-00-00') } }, 'Q9']);
  const other = leftOutReader([['Q1', 'A Ruler', 'P39/P1366', 'Q6', 'why']]);
  other.apply({ q: 'Q1', en: 'A Ruler', c: { P39: [{ v: 'Q9', q: { P1366: 'Q5' } }] } });
  assert.throws(() => other.done(), /has no P39\/P1366/);
});

test('a relation from a page of a book needs the label of its entity, and an entity', () => {
  const row = { wikidata: 'Q1', label: 'A State', pred: 'seat_at', target: 'place/a', targetLabel: 'A', src: { id: 'source/a-book', loc: 'p.1' }, says: 'the words of the page' };
  const reader = relReader([row]);
  assert.throws(() => reader.done(), /no record that takes a relation is Q1/);
  assert.deepEqual(reader.of({ q: 'Q2', en: 'Another' }), []);
  assert.throws(() => reader.of({ q: 'Q1', en: 'Another' }), /calls Q1 "A State"/);
  assert.deepEqual(reader.of({ q: 'Q1', en: 'A State' }), [row]);
  reader.done();
});

test('a row of the care notice gives its kinds to a record of any class, beside the flags and values that it has', () => {
  const rec = { id: 'place/tarn', kind: 'town', label: 'Tarn', flags: ['rough-position'], x: { prov: 'Q1' } } as unknown as Rec;
  const got = withCare(rec, ['Q2', 'Tarn', 'violence, famine', 'why']);
  assert.deepEqual([got.flags, got.x], [['rough-position', 'care'], { prov: 'Q1', care: ['violence', 'famine'] }]);
  assert.deepEqual(withCare(got, ['Q2', 'Tarn', 'famine', 'why']), got, 'a kind stands once');
  assert.equal(withCare(rec, undefined), rec);
  assert.equal(withCare(rec, ['Q2', 'Tarn', 'famine', 'why', 'group/tarn']), rec, 'the row is for the other record of the entity');
  assert.deepEqual(withCare(rec, ['Q2', 'Tarn', 'famine', 'why', 'place/tarn']).x?.care, ['famine']);
});

test('a row keyed by the id of a record gives the care notice to a record without a Wikidata id, and stops the run when it finds none', () => {
  const recs = [{ id: 'period/one', label: 'One', x: { n: 1 } }, { id: 'period/two', label: 'Two', x: { n: 2 } }, { id: 'door/three', label: 'Three', ext: { wikidata: 'Q3' } }] as unknown as Rec[];
  const got = withCareById(recs, [['Q3', 'Three', 'violence', 'why'], ['period/two', 'Two', 'earthquake', 'why']]);
  assert.deepEqual([got[1]!.flags, got[1]!.x], [['care'], { n: 2, care: ['earthquake'] }]);
  assert.deepEqual([got[0], got[2]], [recs[0], recs[2]], 'a row with a Wikidata id is for the other tools');
  assert.throws(() => withCareById(recs, [['period/four', 'Four', 'famine', 'why']]), /no record is period\/four/);
  assert.throws(() => withCareById(recs, [['period/two', 'Too', 'famine', 'why']]), /calls period\/two "Too"; the record is "Two"/);
  assert.throws(() => withCareById(recs, [['door/three', 'Three', 'famine', 'why']]), /has the Wikidata id Q3/);
  // The row of a group is for the tool that writes the groups.
  assert.deepEqual(careRowsOf(['group'], [['group/a', 'A', 'violence', 'why'], ['period/two', 'Two', 'famine', 'why'], ['Q3', 'Three', 'famine', 'why']]).map((r) => r[0]), ['group/a']);
});

test('words of islam.museum are changed, and words that no text has stop the run', () => {
  const texts = textReader([['*', 'Ubaydid', 'Fatimid', 'why'], ['person/x', 'routed and killed', 'defeated and killed', 'why']]);
  assert.equal(texts.apply('person/y', 'the sixth Ubaydid caliph, routed and killed'), 'the sixth Fatimid caliph, routed and killed');
  assert.throws(() => texts.done(), /person\/x/);
  assert.equal(texts.apply('person/x', 'routed and killed Faraj'), 'defeated and killed Faraj');
  assert.equal(texts.done().size, 2);
});

test('a former id leads to a record of today, once', () => {
  assert.throws(() => formerTable([['a/x', 'a/y'], ['a/x', 'a/z']]), /twice/);
  assert.throws(() => formerTable([['a/x', 'a/y'], ['a/y', 'a/z']]), /former id too/);
  assert.deepEqual(withFormer('a/y', ['a/w'], new Map([['a/x', 'a/y']])), ['a/w', 'a/x']);
  // A row that sends the address to another record takes it from the record that had it.
  assert.equal(withFormer('a/v', ['a/x'], new Map([['a/x', 'a/y']])), undefined);
  assert.deepEqual(withFormer('a/v', ['a/u', 'a/x'], new Map([['a/x', 'a/y']])), ['a/u']);
});

test('every row of the table has its evidence', () => {
  const f = fixesFile();
  for (const [name, at] of [['leftOut', 4], ['labels', 3], ['descs', 4], ['texts', 3], ['wikidataOf', 4], ['imSame', 3], ['onePerson', 3], ['pleiadesOf', 4], ['tifinagh', 3], ['arabic', 3]] as const) {
    for (const row of f[name] as string[][]) assert.ok((row[at] ?? '').length >= 10, `${name}: ${row[0]} has no evidence`);
  }
  for (const row of [...f.dates, ...f.rels]) assert.ok(row.src.loc && row.says.length > 10, `${row.wikidata}: no page or no words of the page`);
});

test('a state stands in the chapters that it lived in', () => {
  const y = (n: number) => ({ y: n, p: 'year' as const });
  // A state that began a few years before the end of a chapter is a state of the chapter after it.
  assert.deepEqual(chaptersOfSpan(y(1040), y(1147)), ['period/almoravids']);
  assert.deepEqual(chaptersOfSpan(y(1259), y(1465)), ['period/marinids']);
  // The first chapter in which it lived for 20 years or more is named too.
  assert.deepEqual(chaptersOfSpan(y(1215), y(1465)), ['period/marinids', 'period/almohads']);
  // And a chapter that it filled almost as long as its longest.
  assert.deepEqual(chaptersOfSpan(y(1672), y(1830)), ['period/moulay-ismail-successors', 'period/sidi-mohammed-to-isly']);
  assert.deepEqual(chaptersOfSpan(y(1899), y(1956)), ['period/protectorates']);
  assert.deepEqual(chaptersOfSpan(y(1899), undefined), []);
  assert.deepEqual(chaptersOfSpan(y(1956), y(1899)), []);
  // Every chapter that is named is a chapter of the model.
  const known = new Set(CHAPTERS.map((c) => c.id));
  for (const id of chaptersOfSpan(y(-1000), y(2000))) assert.ok(known.has(id), id);
});

test('a person of the ancient world who died in 1259 lost a minus', () => {
  const y = (n: number) => ({ y: n, p: 'year' as const });
  assert.equal(signIsMissing('Ancient Roman governor', undefined, y(1259)), true);
  assert.equal(signIsMissing('ancient Carthaginian general', y(1247), undefined), true);
  assert.equal(signIsMissing('Ancient Roman astrologer', y(380), y(500)), false);
  assert.equal(signIsMissing('Poet of ancient Roman studies', y(1935), undefined), false);
  assert.equal(signIsMissing(undefined, undefined, y(1259)), false);
});

test('a century in which a person was active is said in words', () => {
  assert.equal(activeText({ y: 300, p: 'century' }, { y: 300, p: 'century' }), '3rd century');
  assert.equal(activeText({ y: 400, p: 'century' }, { y: 500, p: 'century' }), '4th century to 5th century');
  assert.equal(activeText({ y: 1978, p: 'year' }, { y: 2008, p: 'year' }), '1978/2008');
});

test('two fathers of a person of the ancient world are uncertain; the second father of a Roman adopted him', () => {
  const two = (): Rel[] => [['child_of', 'person/one-father', { role: 'father' }], ['child_of', 'person/another-father', { role: 'father' }], ['child_of', 'person/x', { role: 'mother' }]];
  const old = two();
  assert.equal(twoParents(old, -1191), 2);
  assert.deepEqual(old.map((r) => r[2]!.cert), ['uncertain', 'uncertain', undefined]);
  assert.equal(twoParents(two(), 14), 0);
  assert.equal(twoParents(two(), undefined), 0);
});

test('a join keeps the line that says more', () => {
  const big = 'The larger of the two gates of the old town, built of cut stone under a sultan of the house. The gate was restored between 1964 and 1968.';
  assert.equal(betterLine(undefined, big), 'The larger of the two gates of the old town, built of cut stone under a sultan of the house.');
  assert.equal(betterLine('gate', big), betterLine(undefined, big));
  assert.equal(betterLine('gate of the old town of the time of a sultan', big), undefined);
  assert.equal(betterLine(undefined, 'An ancient place, cited: BAtlas 75 E1 Serapeum'), undefined);
  assert.equal(betterLine('gate', 'A gate.'), undefined);
});

test('a name of somebody else goes from the names of the entity, and a row that finds none stops the run', () => {
  const reader = leftOutReader([['Q1', 'Mary', 'name', 'مارية القبطية', 'why']]);
  const e = { q: 'Q1', en: 'Mary', ar: 'مارية القبطية', aar: ['مارية', 'مارية القبطية'], c: {} };
  reader.apply(e);
  assert.deepEqual([e.ar, e.aar], [undefined, ['مارية']]);
  reader.done();
  const unused = leftOutReader([['Q1', 'Mary', 'name', 'another', 'why']]);
  unused.apply({ q: 'Q1', en: 'Mary', aar: ['مارية'], c: {} });
  assert.throws(() => unused.done(), /has no name with the value "another"/);
});

test('the tie, the chapter and the flag that a person decided reach one record, and a row without a record stops the run', () => {
  const file = { ties: [['person/a', 'A', 'Sultan.', 'why']], chapters: [['person/a', 'A', 'period/x', 'why']], flags: [['person/b', 'B', 'western-sahara', 'why']] };
  const r = addedReader(file);
  assert.deepEqual(r.of('person/a', 'A'), { tie: 'Sultan.', chapter: 'period/x', flags: [] });
  assert.throws(() => r.done(), /flags.*person\/b/);
  assert.deepEqual(r.of('person/b', 'B'), { flags: ['western-sahara'] });
  r.done();
  assert.throws(() => addedReader(file).of('person/a', 'Another'), /calls person\/a "A"/);
});

test('a join by hand is read back from both sides, and a row that finds nothing stops the run', () => {
  const other = { id: 'person/idris-ii', label: 'Idris II', ext: { wikidata: 'Q2' } } as unknown as Rec;
  const rows = { wikidataOf: [['person/abu', 'Abu', 'Q2', 'Idris II', 'evidence']], onePerson: [] as string[][] };
  const pairs = pairReader(rows);
  assert.equal(pairs.of('person/abu'), 'Q2');
  assert.equal(pairs.partner({ id: 'person/else', label: 'Else' }, [other]), undefined);
  assert.throws(() => pairs.done(), /person\/abu is no record/);
  assert.throws(() => pairs.partner({ id: 'person/abu', label: 'Another' }, [other]), /at islam\.museum/);
  assert.throws(() => pairs.partner({ id: 'person/abu', label: 'Abu', wikidata: 'Q3' }, [other]), /look at it again/);
  assert.throws(() => pairs.partner({ id: 'person/abu', label: 'Abu' }, []), /Run tools\/ingest\/wikidata\.ts first/);
  assert.throws(() => pairs.partner({ id: 'person/abu', label: 'Abu' }, [{ ...other, label: 'Idris' } as Rec]), /the record of that id/);
  assert.equal(pairs.partner({ id: 'person/abu', label: 'Abu' }, [other])?.id, 'person/idris-ii');
  pairs.done();
  // `onePerson`: islam.museum names the entity itself.
  const one = pairReader({ wikidataOf: [], onePerson: [['person/abu', 'Q2', 'Idris II', 'evidence']] });
  assert.throws(() => one.partner({ id: 'person/abu', label: 'Abu', wikidata: 'Q3' }, [other]), /in the row/);
  assert.equal(one.partner({ id: 'person/abu', label: 'Abu', wikidata: 'Q2' }, [other])?.id, 'person/idris-ii');
  assert.throws(() => pairReader({ wikidataOf: rows.wikidataOf, onePerson: [['person/else', 'Q2', 'Idris II', 'evidence']] }), /one entity twice/);
});
