// The ancient places of Pleiades and the inscriptions of the Epigraphic Database Heidelberg (work order 07).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { becomes, corpusNumber, csvRows, datesOf, EAST_READ, erased, isRomanCity, kmWords, labelOf, leftOut, literatureOf, modernPlace, NEAR_KM, NORTH_LIMIT, oldNames, peopleOf, roughKm, sizeOf, word, type TypeRow } from '../tools/ingest/lib/ancient.ts';
import { readJsonl } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { joinedChapter, pleiadesOf } from '../tools/ingest/lib/pleiades.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const TABLE = (JSON.parse(readFileSync(join(ROOT, 'schema', 'ancient.json'), 'utf8')) as { types: Record<string, TypeRow> }).types;
const objects = [...readJsonl<Rec>(join(ROOT, 'data', 'object', 'edh-00.jsonl'))], places = [...readJsonl<Rec>(join(ROOT, 'data', 'place', 'ancient-00.jsonl'))];
const foundAt = (r: Rec) => r.rel?.find((x) => x[0] === 'found_at');
const fact = (r: Rec, k: string) => r.facts?.find((f) => f.k === k);

test('a river, a road and a people make no place, and a type that nobody read stops the tool', () => {
  for (const t of ['river', 'road', 'people']) assert.ok(TABLE[t] && !('word' in Object(becomes([t], TABLE))), t);
  assert.deepEqual(becomes(['fort', 'settlement'], TABLE), { word: 'settlement', fact: 'settlement, fort' });
  assert.throws(() => becomes(['spaceport'], TABLE), /read what it is/);
});

test('a place more than 40 km from every commune is left out, and so is one north of the strait, however close', () => {
  const read = new Map([['7', 'It is a town of Algeria.']]);
  assert.match(leftOut([34, -5], 41, '1', read)!, /40 km/);
  assert.equal(leftOut([34, -5], NEAR_KM, '1', read), undefined);
  assert.equal(leftOut([NORTH_LIMIT + 0.01, -5.6], 2, '1', read), 'north of the strait');
  assert.equal(leftOut([34.8, EAST_READ + 0.1], 5, '7', read), 'It is a town of Algeria.');
  assert.equal(leftOut([34.8, EAST_READ - 0.1], 5, '1', read), undefined, 'a place that no reader left out stays');
});

test('a name keeps its first form, a doubt is told, and a place without a name says what is known of it', () => {
  assert.deepEqual(labelOf({ title: 'Zilil/Zilis', details: '' }, 'settlement'), { label: 'Zilil', doubt: false });
  assert.deepEqual(labelOf({ title: '(Vo)pisciana?', details: '' }, 'settlement'), { label: 'Vopisciana', doubt: true });
  const note = 'An ancient place. The Barrington Atlas Directory notes: ';
  assert.equal(labelOf({ title: 'Untitled', details: `${note}in Djouima vicinity` }, 'villa').label, 'Unnamed villa near Djouima');
  assert.equal(labelOf({ title: 'Untitled', details: `${note}E Volubilis` }, 'quarry').label, 'Unnamed quarry east of Volubilis');
  assert.equal(modernPlace({ title: 'Ad Mercuri', details: `${note}Bled Mers` }), 'Bled Mers');
  assert.equal(modernPlace({ title: 'Lemnis?', details: `${note}E Cap Milonia` }), 'east of Cap Milonia');
  assert.equal(modernPlace({ title: 'Ain Dalia', details: `${note}Ain Dalia` }), undefined);
});

test('a colony is a city, and only a Latin or a Greek form is an old name', () => {
  const names = [{ romanized: 'Col. Iulia Constantia Zilil', attested: '', lang: '', type: '' }, { romanized: 'Piskiana', attested: '\u03a0\u03b9\u03c3\u03ba\u03b9\u03ac\u03bd\u03b1', lang: 'grc', type: '' }, { romanized: 'Dchar Jedid', attested: '', lang: 'ar', type: '' }];
  assert.ok(isRomanCity({ types: ['settlement'], names }));
  assert.deepEqual(oldNames({ names }, 'Zilil').map((n) => n.lang), ['la', 'grc']);
});

test('a distance is no closer than its point', () => {
  assert.deepEqual([kmWords(0.4), kmWords(2.6), roughKm(0.4), roughKm(5.2)], ['less than 1 km', '3 km', 'about 1 km', 'about 5 km']);
});

test('the German words become English, a doubt stays, and an unknown word stops the tool', () => {
  const words = { type: { Grabinschrift: 'epitaph' }, support: {}, material: {}, spot: {}, kept: {} };
  assert.deepEqual(word(words, 'type', 'Grabinschrift?'), { word: 'epitaph', doubt: true });
  assert.equal(word(words, 'type', ''), undefined);
  assert.throws(() => word(words, 'type', 'Meilenstein'), /does not know "Meilenstein"/);
});

test('the date, the size, the people and the literature of an inscription', () => {
  assert.deepEqual(datesOf({ dat_jahr_a: '140', dat_jahr_e: '149' }), { start: { y: 140, p: 'year' }, end: { y: 149, p: 'year' } });
  assert.deepEqual(datesOf({ dat_jahr_a: '', dat_jahr_e: '' }), {});
  assert.equal(sizeOf({ hoehe: '-67', breite: '55', tiefe: '' }), 'height (67) cm, width 55 cm; a size in brackets is that of the part that is left');
  assert.deepEqual(literatureOf('AE 1983, 0996. (C)#IAM 0002, 00311.'), ['AE 1983, 996', 'IAM 2, 311']);
  assert.equal(corpusNumber(['AE 1983, 996', 'IAM 2, 311']), 'IAM 2, 311');
  assert.deepEqual(peopleOf({ name: 'C. Flavi. Pud. | [---] | C. Flavi. Pud.' }), ['C. Flavi. Pud.']);
  assert.deepEqual(csvRows('a,b\n"x, ""y""",2\n'), [{ a: 'x, "y"', b: '2' }]);
  assert.throws(() => csvRows('a,b\n1\n'), /1 cells/);
});

test('the literature keeps its pages, and a page is no number of a corpus', () => {
  assert.deepEqual(literatureOf('AE 1924, p. 37 s. n. 130. # IAM 2, 391. #'), ['AE 1924, p. 37, under no. 130', 'IAM 2, 391']);
  assert.deepEqual(literatureOf('AE 1919, p. 9 s. n. 22. # AE 1919, p. 21 s. n. 50. #').length, 2);
  assert.deepEqual(literatureOf('IAM 2, 315bis. # AE 1924, 0034a-d. # IAM 2, 857 add. p. 121-122. #'), ['IAM 2, 315bis', 'AE 1924, 34a-d', 'IAM 2, 857, addendum p. 121-122']);
  assert.deepEqual(literatureOf('AE 1983, 0995. (BC) # IAM 2, 311. (B) #'), ['AE 1983, 995', 'IAM 2, 311']);
  assert.equal(corpusNumber(['AE 1924, p. 37, under no. 130', 'AE 1949, 73']), 'AE 1949, 73');
  assert.equal(corpusNumber(['IAM 2, 857, addendum p. 121-122']), 'IAM 2, 857');
  for (const r of objects) assert.ok(!/(?:^|; )AE \d{4}(?:;|$)|\bu\. \d|Hrsg|Taf\./.test(String(fact(r, 'literature')?.v)), `${r.id}: ${fact(r, 'literature')?.v}`);
});

test('a name that was chiselled out is marked as erased, and a full date keeps its day', () => {
  assert.equal(erased('AVR [[PROBI]] / [[[ ]]]'), 'AVR ⟦PROBI⟧ / ⟦[ ]⟧');
  assert.ok(objects.filter((r) => /⟦.+⟧/s.test(String(fact(r, 'reading')?.v))).length >= 20);
  assert.deepEqual(datesOf({ dat_jahr_a: '144', dat_monat: '10', dat_tag: '28' }).start, { y: 144, m: 10, d: 28, p: 'day' });
  assert.deepEqual(datesOf({ dat_jahr_a: '171', dat_jahr_e: '300', dat_monat: '8', dat_tag: '21' }), { start: { y: 171, p: 'year' }, end: { y: 300, p: 'year' } });
});

test('a place on the coast between the border river and 1.95 degrees west is Algeria\'s when a reader found it so', () => {
  assert.equal(leftOut([35.07, -2.1], 12, '1', new Map([['1', 'It lies in Algeria.']])), 'It lies in Algeria.');
  assert.equal(leftOut([35.07, -2.1], 12, '2', new Map()), undefined);
  assert.ok(!places.some((r) => r.label === 'Lemnis'));
  assert.ok(objects.every((r) => !/^Found (?!at |in |near )/.test(String(r.tie))));
});

test('a record that the museum had carries its Pleiades id, and no second record stands for it', () => {
  assert.deepEqual(pleiadesOf('Q1', [['275740', 'Q1', 'place/x']]), { pleiades: '275740' });
  assert.deepEqual(pleiadesOf('Q2', [['275740', 'Q1', 'place/x']]), {});
  const joined = new Set((JSON.parse(readFileSync(join(ROOT, 'schema', 'ancient.json'), 'utf8')) as { joined: string[][] }).joined.map((r) => r[0]));
  for (const r of places) assert.ok(!joined.has(r.ext!.pleiades as string), r.id);
});

test('the files of the museum: Sala of Morocco, Lixus the town, and near without same_as', () => {
  assert.equal(objects.length, 293);
  const at = (id: string) => objects.filter((r) => foundAt(r)?.[1] === id);
  assert.ok(at('monument/chellah').length > 0 && at('monument/chellah').every((r) => /Sala/.test(String(fact(r, 'ancient place')?.v ?? 'Sala'))));
  assert.ok(at('place/lixus').every((r) => fact(r, 'ancient place')?.v === 'Lixus') && at('place/lixus').length > 0);
  assert.ok(objects.filter((r) => /Lixus/.test(String(fact(r, 'ancient place')?.v))).every((r) => foundAt(r)?.[1] === 'place/lixus'), 'no row of Lixus stands at the amphitheatre');
  for (const r of places) {
    assert.ok(r.rel!.some((x) => x[0] === 'near'), `${r.id} says what it is near`);
    assert.ok(!r.rel!.some((x) => x[0] === 'same_as'), r.id);
  }
});

test('the text of an inscription keeps the marks of its editors and says its language', () => {
  const texts = objects.flatMap((r) => fact(r, 'text') ?? []);
  // The tool leaves the text and its reading out together, and on two inscriptions only.
  const bare = objects.filter((r) => !fact(r, 'text'));
  assert.equal(bare.length, 2);
  assert.ok(bare.every((r) => !fact(r, 'reading')));
  assert.ok(texts.every((f) => f.lang === 'la' || f.lang === 'grc'));
  for (const mark of ['/', '[', ']']) assert.ok(texts.some((f) => String(f.v).includes(mark)), mark);
  assert.ok(objects.every((r) => bare.includes(r) || fact(r, 'reading')?.v));
});

test('a joined site takes a chapter only when the ancient source supports it', () => {
  const rows = [['594703044', 'period/herders-farmers-rock-art', '4th millennium BCE, 3rd millennium BCE']];
  assert.equal(joinedChapter('594703044', rows), 'period/herders-farmers-rock-art');
  assert.equal(joinedChapter('275740', rows), undefined);
});
