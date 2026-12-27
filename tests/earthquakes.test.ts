// The earthquakes of the USGS and the figures of the World Bank (work order 06, rules 15 and 16).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { quakeOf, withQuake } from '../tools/ingest/lib/usgs.ts';
import { figuresOf, fromZip, SERIES, worldBankFacts } from '../tools/ingest/lib/world-bank.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const FILE = { geometry: { coordinates: [-9.6, 30.4, 10] }, properties: { mag: 5.9, magType: 'mw', time: Date.UTC(1960, 1, 29, 23, 40, 19), url: 'https://example.org/quake' } };
const REC: Rec = { id: 'event/trial', kind: 'earthquake', label: 'Trial', start: { y: 1960, m: 2, d: 29, p: 'day' }, src: [{ id: 'source/one' }], prov: { by: 'test', v: 1 }, x: { care: ['earthquake'] } };

test('an earthquake has its point, strength with the scale, depth and universal time from the file of the catalogue', () => {
  const r = withQuake(REC, FILE, 'source/two');
  assert.deepEqual(r.geo, [30.4, -9.6]);
  assert.deepEqual(r.x, { care: ['earthquake'], epicentre: { s: 1 } });
  assert.deepEqual(r.src.at(-1), { id: 'source/two', url: 'https://example.org/quake' });
  assert.deepEqual(r.facts, [{ k: 'strength', v: '5.9 on the moment magnitude scale (Mw)', s: 1 }, { k: 'depth', v: 10, u: 'km', s: 1 }, { k: 'time', v: '29 February 1960, 23:40 universal time', s: 1 }]);
});

test('a file without a depth, or of another day, stops the tool', () => {
  assert.throws(() => quakeOf({ ...FILE, geometry: { coordinates: [-9.6, 30.4] } }, 'trial'), /no point, depth/);
  assert.throws(() => withQuake({ ...REC, start: { y: 1961, m: 2, d: 28, p: 'day' } }, FILE, 'source/two'), /1961-02-28.*1960-02-29/);
});

const csv = (drop = '') => ['"Data Source","Trial",', '', '"Country Name","Country Code","Indicator Name","Indicator Code","1960","1961","1962",',
  ...SERIES.filter(([c]) => c !== drop).map(([c], i) => `"Morocco","MAR","A name, with a comma","${c}","","${i + 1}0.26","${i + 2}0.31",`)].join('\r\n');

test('each series gives its first and its newest year with a value', () => {
  const f = figuresOf(csv());
  assert.equal(f.length, 5);
  assert.deepEqual(f[1], { code: 'SP.URB.TOTL.IN.ZS', words: 'people in towns', first: ['1961', '20.3%'], newest: ['1962', '30.3%'] });
  const { facts, src } = worldBankFacts(csv(), 3);
  assert.deepEqual(facts.map((x) => x.s), [3, 4, 5, 6, 7]);
  assert.deepEqual(src.map((x) => x.loc), SERIES.map(([c]) => c));
});

test('a table without one of the series stops the tool', () => {
  assert.throws(() => figuresOf(csv('SE.ADT.LITR.ZS')), /no value for the series SE\.ADT\.LITR\.ZS/);
});

test('a file is read from a zip archive by the start of its name', () => {
  const name = Buffer.from('API_trial.csv'), data = deflateRawSync(Buffer.from('words'));
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(name.length, 26);
  const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + data.length, 16);
  const zip = Buffer.concat([local, name, data, entry, name, end]);
  assert.equal(fromZip(zip, 'API_'), 'words');
  assert.throws(() => fromZip(zip, 'Metadata'), /no file Metadata/);
});
