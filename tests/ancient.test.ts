// The ancient places of Pleiades and the inscriptions of the Epigraphic Database Heidelberg (work order 07).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { becomes, corpusNumber, csvRows, datesOf, EAST_READ, isRomanCity, kmWords, labelOf, leftOut, literatureOf, modernPlace, NEAR_KM, NORTH_LIMIT, oldNames, peopleOf, roughKm, sizeOf, word, type TypeRow } from '../tools/ingest/lib/ancient.ts';
import { readJsonl } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { pleiadesOf } from '../tools/ingest/lib/pleiades.ts';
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
  assert.equal(leftOut([34.8, EAST_READ - 0.1], 5, '7', read), undefined, 'the reader read the east only');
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
