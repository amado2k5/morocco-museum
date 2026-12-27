// The tie of an object to the country of the museum (tools/ingest/lib/ties.ts, decision D71): the five rules, their
// order, the doubt of a source, and the names that are also common words. The records here are made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { country } from '../tools/ingest/lib/country.ts';
import { objectOut, objectTie, tiesFile, TieNames, type ObjectTies } from '../tools/ingest/lib/ties.ts';

const file: ObjectTies = {
  capital: [{ word: 'fez', why: 'a hat' }, { word: 'morocco', why: 'a leather' }],
  culture: [{ word: 'Moroccan', why: 'the word of the holder' }],
  never: [{ word: 'oriental', why: 'half of Asia' }],
  out: [{ key: 'met:7', label: 'An insect', why: 'the emperor is an insect' }],
};
const names = new TieNames([
  { id: 'place/fez', kind: 'city', label: 'Fez', names: [{ t: 'Fès', lang: 'fr' }, { t: 'فاس', lang: 'ar' }] },
  { id: 'place/fez-prefecture', kind: 'prefecture', label: 'Fez Prefecture' },
  { id: 'place/rabat-prefecture', kind: 'prefecture', label: 'Rabat Prefecture' },
  { id: 'place/oriental', kind: 'region', label: 'Oriental' },
  { id: 'place/msila', kind: 'commune', label: 'Msila' },
  { id: 'land/rif', kind: 'land', label: 'The Rif' },
  { id: 'state/marinid-sultanate', kind: 'sultanate', label: 'Marinid Sultanate', names: [{ t: 'Mérinides', lang: 'fr' }] },
  { id: 'person/a-painter', kind: 'person', label: 'A Painter', ext: { wikidata: 'Q1' } },
  { id: 'person/a-king', kind: 'person', label: 'A King', ext: { wikidata: 'Q315670' } },
  { id: 'state/a-sultanate', kind: 'sultanate', label: 'A Sultanate', ext: { wikidata: 'Q3' } },
], file);
const tie = (o: Parameters<typeof objectTie>[0]) => objectTie(o, names);

test('a power abroad ties no object: a book printed in Paris is no object of this museum because France has a record', () => {
  const more = new TieNames([{ id: 'state/france', kind: 'state', label: 'France', ext: { wikidata: 'Q142' } }, { id: 'state/kingdom-of-morocco', kind: 'kingdom', label: 'Kingdom of Morocco', ext: { wikidata: country().wikidata } }], file);
  assert.equal(objectTie({ placeType: 'Made in', city: 'Paris', country: 'France' }, more), undefined);
  // The state of today adds no second name of the country.
  assert.deepEqual(objectTie({ placeType: 'Made in', country: 'Morocco' }, more), { letter: 'a', tie: 'Made in Morocco', where: 'made in Morocco' });
});

test('a: a place field names the country, Western Sahara, a place or a land of the museum; the line is the statement of the holder', () => {
  assert.deepEqual(tie({ placeType: 'Made in', country: 'Morocco' }), { letter: 'a', tie: 'Made in Morocco', where: 'made in Morocco' });
  assert.equal(tie({ called: 'The Met', placeType: 'Country of Origin', country: 'Western Sahara' })?.tie, 'The Met gives its country of origin as Western Sahara');
  assert.deepEqual(tie({ placeType: 'Made in', city: 'Fez' }), { letter: 'a', tie: 'Made in Fez', where: 'made in Fez', edge: { p: 'made_in', id: 'place/fez' } });
  assert.equal(tie({ called: 'The Met', region: 'Rif' })?.tie, 'The Met gives its place as Rif');
  assert.deepEqual(tie({ placeType: 'Found', country: 'Morocco', city: 'Fez' })?.edge, { p: 'found_at', id: 'place/fez' });
  assert.equal(tie({ country: 'Morocco', excavation: 'Trench 4' })?.tie, 'Found at Trench 4, Morocco');
  // The town of a catalogue is no prefecture: the tie stands and makes no edge.
  assert.deepEqual(tie({ placeType: 'Made in', country: 'Morocco', city: 'Rabat' }), { letter: 'a', tie: 'Made in Rabat, Morocco', where: 'made in Rabat, Morocco' });
});

test('a: "From" and a bare place field are no findspot and no place of making', () => {
  assert.deepEqual(tie({ called: 'The Met', placeType: 'From', country: 'Morocco', city: 'Fez' }),
    { letter: 'a', tie: 'The Met gives its place as from Fez, Morocco', edge: { p: 'related_to', id: 'place/fez' } });
  assert.deepEqual(tie({ called: 'The Met', country: 'Morocco', city: 'Fez' }),
    { letter: 'a', tie: 'The Met gives its place as Fez, Morocco', edge: { p: 'related_to', id: 'place/fez' } });
  assert.equal(tie({ called: 'The Met', country: 'Morocco' })?.tie, 'The Met gives its country as Morocco');
});

test('a: the doubt of the source stays in the tie, at the word that it is about, and on the edge', () => {
  assert.deepEqual(tie({ placeType: 'Attributed to', country: 'Morocco', city: 'probably  Fez' }),
    { letter: 'a', tie: 'Attributed to Morocco, probably Fez', where: 'attributed to Morocco, probably Fez', edge: { p: 'made_in', id: 'place/fez', cert: 'probably, attributed' } });
  assert.equal(tie({ placeType: 'Attributed to', country: 'probably Morocco' })?.tie, 'Attributed, probably, to Morocco');
  assert.deepEqual(tie({ placeType: 'Attributed to', country: 'Morocco', city: 'Fez' })?.edge, { p: 'made_in', id: 'place/fez', cert: 'attributed' });
});

test('a: alternatives stand in full, and make no edge', () => {
  assert.deepEqual(tie({ placeType: 'Made in', country: 'Algeria or Morocco', city: 'Fez' }), { letter: 'a', tie: 'Made in Fez, Algeria or Morocco', where: 'made in Fez, Algeria or Morocco' });
  assert.equal(tie({ placeType: 'Made in', country: 'Algeria, Tunisia, or Morocco' })?.tie, 'Made in Algeria, Tunisia, or Morocco');
  assert.deepEqual(tie({ called: 'The Met', country: 'Algeria or Morocco', culture: 'Algerian or Moroccan' }), { letter: 'a', tie: 'The Met gives its country as Algeria or Morocco' });
});

test('a: a culture that disagrees with the country, or doubts it, is told, and nothing is "made in" the country', () => {
  const met = { called: 'The Met', placeType: 'Country of Origin', country: 'Morocco' };
  assert.deepEqual(tie({ ...met, culture: 'Algerian, Kabyle' }), { letter: 'a', tie: 'The Met gives its country as Morocco and its culture as Algerian, Kabyle' });
  assert.equal(tie({ ...met, placeType: '', culture: 'Possibly Moroccan' })?.tie, 'The Met gives its country as Morocco and its culture as possibly Moroccan');
  assert.equal(tie({ ...met, culture: 'Moroccan, of the south' })?.tie, 'The Met gives its country of origin as Morocco');
});

test('a: a joined place has the spelling of the museum', () => {
  const sale = new TieNames([{ id: 'place/sale', kind: 'city', label: 'Salé' }], file);
  assert.equal(objectTie({ placeType: 'Attributed to', country: 'Morocco', city: 'Sale' }, sale)?.tie, 'Attributed to Salé, Morocco');
});

test('a: whole words only, and a town of another country is no town of the museum', () => {
  assert.equal(tie({ country: 'Moroccoland' }), undefined);
  assert.equal(tie({ country: 'Algeria', city: 'Msila' }), undefined);
  assert.equal(tie({ region: 'Oriental' }), undefined);
});

test('b: the culture, the dynasty, the period or the reign names a listed state or its house', () => {
  assert.deepEqual(tie({ dynasty: 'Marinid dynasty (1244–1465)' }), { letter: 'b', tie: 'The holder gives its dynasty as Marinid dynasty (1244–1465)', of: 'state/marinid-sultanate' });
  assert.equal(tie({ period: 'époque mérinides' })?.letter, 'b');
});

test('c: the maker is a person of the museum, by the Wikidata id', () => {
  assert.deepEqual(tie({ makers: ['Q2', 'Q1'] }), { letter: 'c', tie: 'Made by A Painter', of: 'person/a-painter' });
  assert.equal(tie({ makers: ['Q2'] }), undefined);
});

test('c: the ruler or the state in whose name a coin was struck; the mint stands in the words of the holder and makes no edge', () => {
  // The fields of one coin of Berlin (images/berlin-muenzkabinett/18237794): the authority, the mint and its country.
  const coin = { called: 'The Münzkabinett', name: 'Coin', title: 'Mauretanien: Iuba II.', country: 'Algeria', region: 'Mauretania', issuers: [{ q: 'Q315670' }], mint: 'Caesarea (Iol)' };
  assert.deepEqual(tie(coin), { letter: 'c', tie: 'Issued by A King; struck at Caesarea (Iol)', of: 'person/a-king' });
  assert.deepEqual(tie({ issuers: [{ q: 'Q3' }] }), { letter: 'c', tie: 'Issued by the A Sultanate', of: 'state/a-sultanate' });
  assert.equal(tie({ issuers: [{ q: 'Q315670', doubt: 'Possibly' }] })?.tie, 'Issued, possibly, by A King');
  // A ruler without a record is no tie, and a state is no maker.
  assert.equal(tie({ ...coin, issuers: [{ q: 'Q4' }] }), undefined);
  assert.equal(tie({ makers: ['Q3'] }), undefined);
  // The maker comes first, and a place field that names the country before both.
  assert.equal(tie({ ...coin, makers: ['Q1'] })?.tie, 'Made by A Painter');
  assert.equal(tie({ ...coin, country: 'Morocco' })?.letter, 'a');
});

test('c: an issuer ties by its Wikidata id alone, and never by a name', () => {
  // Three records with the name of the issuer: two without an id of Wikidata, and one with another id.
  const same = new TieNames([
    { id: 'person/a-king', kind: 'person', label: 'A King', names: [{ t: 'Rex', lang: 'la' }] },
    { id: 'state/a-king', kind: 'sultanate', label: 'A King' },
    { id: 'person/a-king-2', kind: 'person', label: 'A King', ext: { wikidata: 'Q7' } },
  ], file);
  const coin = (q: string) => objectTie({ called: 'The Holder', name: 'Coin', country: 'Algeria', issuers: [{ q }], mint: 'A King' }, same);
  assert.equal(coin('Q315670'), undefined);
  // A holder that writes a name, or nothing, where the id should be.
  for (const q of ['A King', 'Rex', 'person/a-king', '', 'undefined']) assert.equal(coin(q), undefined, q);
  assert.equal(coin('Q7')?.of, 'person/a-king-2');
});

test('d: a picture whose title names the country or a place, and nothing but a picture', () => {
  assert.deepEqual(tie({ name: 'Print', title: 'A gate of Fez' }), { letter: 'd', tie: 'Its title names Fez', edge: { p: 'depicts', id: 'place/fez' } });
  assert.deepEqual(tie({ classification: 'Photographs', title: '[Man, Morocco]' }), { letter: 'd', tie: 'Its title names Morocco' });
  assert.equal(tie({ name: 'Bowl', title: 'Bowl with a view of Fez' }), undefined);
  assert.equal(tie({ name: 'Print', title: 'A Moroccan rider' }), undefined);
});

test('d: a name that is also a common word counts only with its capital', () => {
  assert.equal(tie({ name: 'Print', title: 'Actress wearing pink fez' }), undefined);
  assert.equal(tie({ name: 'Drawing', title: 'Sketches, bound in red morocco' }), undefined);
  assert.equal(tie({ name: 'Print', title: 'VIEW OF FEZ' })?.letter, 'd');
  assert.equal(tie({ name: 'Print', title: 'An Oriental scene' }), undefined);
});

test('d: the name of a commune or a quarter alone is no tie: it is also a word and a surname', () => {
  const small = new TieNames([{ id: 'place/tangier', kind: 'city', label: 'Tangier' }, { id: 'place/berger', kind: 'quarter', label: 'Berger' }, { id: 'place/saada', kind: 'commune', label: 'Saâda' }], file);
  const print = (title: string) => objectTie({ classification: 'Prints', title }, small);
  assert.equal(print('Le Berger Jouant de la Flute'), undefined);
  assert.equal(print('Saada, the Wife of a Merchant'), undefined);
  assert.equal(print('Saada, a Woman of Tangier')?.tie, 'Its title names Tangier');
  assert.equal(print('The quarter Berger, Morocco')?.edge?.id, 'place/berger');
});

test('the rules answer in their order', () => {
  const all = { country: 'Morocco', placeType: 'Made in', dynasty: 'Marinid', makers: ['Q1'], name: 'Print', title: 'Fez' };
  assert.equal(tie(all)?.letter, 'a');
  assert.equal(tie({ ...all, country: '' })?.letter, 'b');
  assert.equal(tie({ ...all, country: '', dynasty: '' })?.letter, 'c');
  assert.equal(tie({ ...all, country: '', dynasty: '', makers: [] })?.letter, 'd');
});

test('e: the culture alone, when the holder names no place; the tie says whose word it is, and there is no edge', () => {
  const holder = 'The Museum of a Town';
  assert.deepEqual(tie({ holder, culture: 'Moroccan', name: 'Necklace' }), { letter: 'e', tie: 'The Museum of a Town gives its culture as Moroccan' });
  // A doubt, another culture beside it, or a place of another country is no tie.
  for (const culture of ['possibly Moroccan', 'Spanish or Moroccan (?)', 'Moroccan (Turkoman)', '']) assert.equal(tie({ holder, culture }), undefined);
  assert.equal(tie({ holder, culture: 'Moroccan', country: 'Algeria' }), undefined);
  // The other rules come first.
  assert.equal(tie({ holder, culture: 'Moroccan', country: 'Morocco' })?.letter, 'a');
  assert.equal(tie({ holder, culture: 'Moroccan', name: 'Print', title: 'A gate of Fez' })?.letter, 'd');
});

test('an object that the list takes out, and a title that changed', () => {
  assert.equal(objectOut('met:7', 'An insect', file), 'the emperor is an insect');
  assert.equal(objectOut('met:8', 'An insect', file), undefined);
  assert.throws(() => objectOut('met:7', 'A bird', file), /expects the title "An insect"/);
});

test('the lists of the museum: every row says why', () => {
  const f = tiesFile().objects;
  for (const row of [...f.capital, ...f.culture, ...f.never, ...f.out]) assert.ok(row.why.length > 20, JSON.stringify(row));
});
