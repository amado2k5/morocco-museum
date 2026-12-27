// The terms of the open data follow from the data sources of the records (site/lib/licence.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataFiles, dataSources, dataTermsLine, odblSources, sourceNames, termsOf } from '../site/lib/licence.ts';
import type { R, Store } from '../site/lib/store.ts';

const licences = {
  cc0: { label: 'CC0 1.0', copy: true },
  'cc-by': { label: 'CC BY', copy: true, attribution: true },
  odbl: { label: 'ODbL 1.0', copy: false, attribution: true, share_alike: true },
  'cc-by-sa': { label: 'CC BY-SA', copy: true, attribution: true, share_alike: true },
  // A third share-alike licence, which no data file has a rule for.
  'art-libre': { label: 'Free Art Licence', copy: true, attribution: true, share_alike: true },
  'link-only': { label: 'Link only', copy: false },
};

function store(records: Partial<R>[]): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  for (const r of records) {
    const full = { names: [], rel: [], facts: [], src: [], prov: { by: 'test', v: 1 }, label: r.id, url: `/${r.id}/`, ...r } as unknown as R;
    byId.set(full.id, full);
    const cls = full.id.split('/')[0];
    byClass.set(cls, [...(byClass.get(cls) ?? []), full]);
  }
  return { byId, byClass, schema: { licences } } as unknown as Store;
}

const src = (...ids: string[]) => ids.map((id) => ({ id, loc: '', url: '', at: '2026-12-24' }));
const SOURCES: Partial<R>[] = [
  { id: 'source/open-list', kind: 'dataset', lic: 'cc0' },
  // The exact licence that the museum has read wins over the name of the class.
  { id: 'source/credit-list', kind: 'dataset', lic: 'cc-by', x: { terms: 'CC BY 3.0' }, src: src('source/credit-list') },
  { id: 'source/street-map', kind: 'dataset', lic: 'odbl', label: 'The Street Map' },
  { id: 'source/a-book', kind: 'book', lic: 'link-only' },
];

test('a record has the terms of the strictest data source that it names', () => {
  const s = store([...SOURCES,
    { id: 'place/a', kind: 'village', src: src('source/open-list') },
    { id: 'place/b', kind: 'village', src: src('source/open-list', 'source/credit-list') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') },
    { id: 'place/d', kind: 'village', src: src('source/credit-list', 'source/street-map') },
    { id: 'person/e', kind: 'person', src: src('source/a-book') },
  ]);
  const terms = (id: string) => termsOf(s, s.byId.get(id)!);
  assert.equal(terms('place/a'), 'cc0');
  assert.equal(terms('place/b'), 'by');
  assert.equal(terms('place/c'), 'odbl');
  assert.equal(terms('place/d'), 'odbl');
  // A book that a record cites is not a data source: the record of the museum stays CC0.
  assert.equal(terms('person/e'), 'cc0');
  assert.deepEqual(dataSources(s, s.byId.get('person/e')!), []);
  // The record that describes a source names itself as its source. It is the museum's own text.
  assert.equal(terms('source/credit-list'), 'cc0');
});

test('records from a source under CC BY-SA are in a file of their own, and no record keeps two share-alike licences', () => {
  const texts = { id: 'source/inscriptions', kind: 'dataset', lic: 'cc-by-sa', label: 'The Inscriptions', x: { terms: 'CC BY-SA 4.0' } };
  const s = store([...SOURCES, texts,
    { id: 'object/a', kind: 'inscription', src: src('source/inscriptions', 'source/credit-list') },
    { id: 'object/b', kind: 'vase', src: src('source/open-list') },
  ]);
  assert.equal(termsOf(s, s.byId.get('object/a')!), 'by-sa');
  const f = dataFiles(s).find((x) => x.name === 'object-by-sa.jsonl.gz')!;
  assert.deepEqual([[...f.ids], f.licence, f.terms], [['object/a'], 'CC BY-SA 4.0', 'by-sa']);
  assert.deepEqual([...dataFiles(s).find((x) => x.name === 'object.jsonl.gz')!.ids], ['object/b']);
  assert.match(dataTermsLine(s), /; records from The Inscriptions are CC BY-SA\.$/);
  const both = store([...SOURCES, texts, { id: 'object/c', kind: 'inscription', src: src('source/inscriptions', 'source/street-map') }]);
  assert.throws(() => termsOf(both, both.byId.get('object/c')!), /cannot keep both licences/);
});

test('records under the ODbL are in a file of their own, and a file names the sources to credit', () => {
  const s = store([...SOURCES,
    { id: 'place/a', kind: 'village', src: src('source/open-list') },
    { id: 'place/b', kind: 'village', src: src('source/open-list', 'source/credit-list') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') },
    { id: 'person/e', kind: 'person', src: src('source/a-book') },
  ]);
  const files = dataFiles(s);
  const of = (name: string) => files.find((f) => f.name === name)!;
  assert.deepEqual(files.map((f) => f.name), ['person.jsonl.gz', 'place.jsonl.gz', 'place-odbl.jsonl.gz', 'source.jsonl.gz']);
  assert.equal(of('person.jsonl.gz').licence, 'CC0 1.0');
  assert.deepEqual(of('person.jsonl.gz').credit, []);
  assert.equal(of('place.jsonl.gz').licence, 'CC BY 3.0');
  assert.deepEqual([...of('place.jsonl.gz').ids], ['place/a', 'place/b']);
  assert.deepEqual(of('place.jsonl.gz').credit.map((c) => [c.source.id, c.records]), [['source/credit-list', 1]]);
  assert.equal(of('place-odbl.jsonl.gz').licence, 'ODbL 1.0');
  assert.deepEqual([...of('place-odbl.jsonl.gz').ids], ['place/c']);
  assert.deepEqual(of('place-odbl.jsonl.gz').credit.map((c) => [c.source.id, c.records]), [['source/street-map', 1]]);
  // Every record is in exactly one file.
  const all = files.flatMap((f) => [...f.ids]);
  assert.equal(all.length, new Set(all).size);
  assert.equal(all.length, s.byId.size);
  assert.equal(dataTermsLine(s), 'Data: CC0; records from sources that ask for credit are CC BY; records from The Street Map are ODbL.');
});

test('the line names every database under the ODbL that the records come from, and none that it does not', () => {
  const coins: Partial<R> = { id: 'source/coin-cabinet', kind: 'museum-collection', lic: 'odbl', label: 'The Coin Cabinet' };
  const maps: Partial<R> = { id: 'source/third-map', kind: 'dataset', lic: 'odbl', label: 'A Third Map' };
  // One database, and it is not a street map: the line names it.
  const one = store([...SOURCES, coins, { id: 'object/a', kind: 'coin', src: src('source/coin-cabinet') }]);
  assert.equal(dataTermsLine(one), 'Data: CC0; records from The Coin Cabinet are ODbL.');
  // Two: the one with more records first.
  const two = store([...SOURCES, coins,
    { id: 'object/a', kind: 'coin', src: src('source/coin-cabinet') }, { id: 'object/b', kind: 'coin', src: src('source/coin-cabinet') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') },
  ]);
  assert.deepEqual(odblSources(two).map((x) => x.id), ['source/coin-cabinet', 'source/street-map']);
  assert.equal(dataTermsLine(two), 'Data: CC0; records from The Coin Cabinet and The Street Map are ODbL.');
  // A file names its own databases only.
  const places = dataFiles(two).find((f) => f.name === 'place-odbl.jsonl.gz')!;
  assert.equal(sourceNames(odblSources(two, [places])), 'The Street Map');
  // Three and more: the first by name, the others by number.
  const three = store([...SOURCES, coins, maps,
    { id: 'object/a', kind: 'coin', src: src('source/coin-cabinet') }, { id: 'object/b', kind: 'coin', src: src('source/coin-cabinet') },
    { id: 'place/c', kind: 'village', src: src('source/street-map') }, { id: 'place/d', kind: 'village', src: src('source/third-map') },
  ]);
  assert.equal(dataTermsLine(three), 'Data: CC0; records from The Coin Cabinet and 2 other sources are ODbL.');
});

test('with open sources only, the line says CC0 and nothing more', () => {
  const s = store([SOURCES[0], { id: 'place/a', kind: 'village', src: src('source/open-list') }]);
  assert.equal(dataTermsLine(s), 'Data: CC0.');
  assert.deepEqual(dataFiles(s).map((f) => [f.name, f.licence]), [['place.jsonl.gz', 'CC0 1.0'], ['source.jsonl.gz', 'CC0 1.0']]);
});

test('a data source under a share-alike licence that the data files have no rule for stops the build', () => {
  const s = store([...SOURCES,
    { id: 'source/share-list', kind: 'dataset', lic: 'art-libre' },
    { id: 'place/f', kind: 'village', src: src('source/share-list') },
  ]);
  assert.throws(() => termsOf(s, s.byId.get('place/f')!), /share-alike licence/);
});

test('the licence of a source links the address that the source itself gives, before the pages that the site knows', async () => {
  const { licenceOf } = await import('../site/lib/licence.ts');
  const s = store([
    { id: 'source/own-address', kind: 'museum-collection', lic: 'odbl', x: { terms: 'Open Database License, as the holder writes it', terms_url: 'http://licence.example/odbl/' } },
    { id: 'source/known-name', kind: 'dataset', lic: 'cc-by', x: { terms: 'CC BY 3.0' } },
    { id: 'source/unknown-name', kind: 'dataset', lic: 'cc-by', x: { terms: 'A licence of its own' } },
    { id: 'source/class-only', kind: 'dataset', lic: 'odbl' },
  ]);
  const of = (id: string) => licenceOf(s, s.byId.get(id)!);
  assert.deepEqual(of('source/own-address'), { label: 'Open Database License, as the holder writes it', url: 'http://licence.example/odbl/' });
  assert.deepEqual(of('source/known-name'), { label: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' });
  // A name that the site does not know, with no address from the source: no link, and never the page of another licence.
  assert.deepEqual(of('source/unknown-name'), { label: 'A licence of its own', url: undefined });
  assert.equal(of('source/class-only')?.label, 'ODbL 1.0');
});
