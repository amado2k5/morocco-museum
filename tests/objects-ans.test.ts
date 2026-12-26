// The coins of the American Numismatic Society: the reader of a NUDS document, the rules that link a coin to a
// state, a mint and a ruler, and the label and the sentence that the tool builds (tools/ingest/objects/ans.ts).
// The documents here are made up: no coin, state or place of them exists.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordLine } from '../tools/ingest/lib/jsonl.ts';
import {
  authorityProblems, coinLabel, coinSentence, denominationWords, geonamesId, mapAns, mintInTitle, rulerByYears, scriptTag, sideAlt,
  type Authority, type CoinWords, type Context, type Mapped,
} from '../tools/ingest/objects/ans.ts';
import { datesOf, descFor, labelFor, sharedEntities, tidyTitle, type ObjIn } from '../tools/ingest/objects/lib.ts';
import { parseXml, readNuds, standardYear, UNCERTAIN } from '../tools/ingest/objects/nuds.ts';
import { ansBase } from '../tools/media/lib/originals.ts';

const STATE = 'http://example.org/entity/testids';
type Parts = {
  accession?: string; type?: string; title?: string; dates?: string; denomination?: string; material?: string;
  authority?: string; geographic?: string; legends?: string; phys?: string; refs?: string;
};
/** A made-up NUDS document. Some elements carry the prefix `nuds:` and some do not, as in the stored records. */
function doc(p: Parts = {}): string {
  const accession = p.accession ?? '2099.1.5';
  return `<?xml version="1.0" encoding="UTF-8"?><nuds xmlns="http://nomisma.org/nuds" xmlns:mets="http://www.loc.gov/METS/" xmlns:tei="http://www.tei-c.org/ns/1.0" xmlns:xlink="http://www.w3.org/1999/xlink" recordType="physical">
  <control>
    <recordId>${accession}</recordId>
    <rightsStmt>
      <copyrightHolder>Test Coin Society</copyrightHolder>
      <license for="data" xlink:type="simple" xlink:href="http://example.org/licence/data">Records are open</license>
      <license for="images" xlink:type="simple" xlink:href="https://creativecommons.org/choose/mark/">Public Domain Mark</license>
      <rights xlink:type="simple" xlink:href="http://example.org/rights">No Copyright</rights>
    </rightsStmt>
  </control>
  <descMeta>
    <title xml:lang="en">${p.title ?? `Gold Dinar of Anonymous, Oldtown, nd H. ${accession}`}</title>
    <nuds:typeDesc>
      <objectType xlink:href="http://example.org/coin" xlink:type="simple">${p.type ?? 'Coin'}</objectType>
      ${p.dates ?? '<dateRange><nuds:fromDate standardDate="1244">1244</nuds:fromDate><nuds:toDate standardDate="1269">1269</nuds:toDate></dateRange>'}
      <dateOnObject calendar="Hijri"><date>nd</date></dateOnObject>
      <nuds:denomination xlink:type="simple">${p.denomination ?? 'Dinar'}</nuds:denomination>
      <material xlink:href="http://example.org/av" xlink:type="simple">${p.material ?? 'Gold'}</material>
      <authority>${p.authority ?? `
        <persname xlink:role="authority" xlink:href="http://nomisma.org/id/anonymous" xlink:type="simple">Anonymous</persname>
        <nuds:corpname xlink:role="state" xlink:href="${STATE}" xlink:type="simple">Testids</nuds:corpname>`}
      </authority>
      <geographic>${p.geographic ?? `
        <geogname xlink:role="region" xlink:href="http://sws.geonames.org/900/" xlink:type="simple">Far West</geogname>
        <nuds:geogname xlink:role="productionPlace" xlink:href="http://sws.geonames.org/111/" xlink:type="simple">Oldtown</nuds:geogname>`}
      </geographic>
      ${p.legends ?? ''}
    </nuds:typeDesc>
    <physDesc>${p.phys ?? `
      <axis>12</axis>
      <measurementsSet><weight units="g">4.423</weight><diameter units="mm">31</diameter></measurementsSet>`}
    </physDesc>
    <nuds:refDesc>${p.refs ?? `
      <reference><tei:title>T.682</tei:title></reference>
      <reference><tei:title>Smith &amp; Jones 5</tei:title></reference>
      <citation>T.682</citation>`}
    </nuds:refDesc>
    <adminDesc>
      <nuds:identifier>${accession}</nuds:identifier>
      <collection xlink:href="http://example.org/society" xlink:type="simple">Test Coin Society</collection>
      <provenance><chronList><chronItem><previousColl>acq. Oldtown</previousColl></chronItem></chronList></provenance>
    </adminDesc>
  </descMeta>
  <digRep>
    <mets:fileSec>
      <mets:fileGrp USE="obverse">
        <mets:file USE="iiif"><mets:FLocat LOCYPE="URL" xlink:href="https://example.org/iiif/${accession}.obv.jpg"/></mets:file>
        <mets:file USE="archive" MIMETYPE="image/jpeg"><mets:FLocat LOCYPE="URL" xlink:href="https://example.org/images/${accession}.obv.jpg"/></mets:file>
      </mets:fileGrp>
      <mets:fileGrp USE="reverse">
        <mets:file USE="archive" MIMETYPE="image/jpeg"><mets:FLocat LOCYPE="URL" xlink:href="https://example.org/images/${accession}.rev.jpg"/></mets:file>
      </mets:fileGrp>
    </mets:fileSec>
  </digRep>
</nuds>`;
}

const ROWS: Authority[] = [{ uri: STATE, name: 'Testids', state: 'state/testid-sultanate' }];
const PLACES: Record<string, { id: string; label: string }> = { '111': { id: 'place/oldtown', label: 'Old Town' } };
function context(more: Partial<Context> = {}): Context {
  return {
    authorities: ROWS, states: new Set(['state/testid-sultanate']),
    placeByGeonames: (id) => PLACES[id],
    rulersOf: () => [],
    photos: () => [],
    ...more,
  };
}
const kept = (m: Mapped): ObjIn => {
  if ('out' in m) throw new Error(`left out: ${m.out}`);
  return m.obj;
};
const map = (p: Parts = {}, more: Partial<Context> = {}) => mapAns({ url: 'https://example.org/collection/2099.1.5', xml: doc(p) }, context(more));

test('the reader gives the statements of a NUDS document, with and without the prefix of an element', () => {
  const n = readNuds(doc());
  assert.equal(n.recordId, '2099.1.5');
  assert.equal(n.accession, '2099.1.5');
  assert.equal(n.title, 'Gold Dinar of Anonymous, Oldtown, nd H. 2099.1.5');
  assert.equal(n.lang, 'en');
  assert.equal(n.objectType, 'Coin');
  assert.equal(n.denomination, 'Dinar');
  assert.equal(n.material, 'Gold');
  assert.deepEqual([n.from, n.to], [1244, 1269]);
  assert.deepEqual(n.dateOnObject, { text: 'nd', calendar: 'Hijri' });
  assert.deepEqual(n.persons, [{ name: 'Anonymous', uri: 'http://nomisma.org/id/anonymous', role: 'authority' }]);
  assert.deepEqual(n.bodies, [{ name: 'Testids', uri: STATE, role: 'state' }]);
  assert.deepEqual(n.places, [
    { name: 'Far West', uri: 'http://sws.geonames.org/900/', role: 'region' },
    { name: 'Oldtown', uri: 'http://sws.geonames.org/111/', role: 'productionPlace' },
  ]);
  assert.deepEqual(n.weight, { v: 4.423, u: 'g' });
  assert.deepEqual(n.diameter, { v: 31, u: 'mm' });
  assert.equal(n.axis, 12);
  // A character reference of the source is read as its character. The citation is not a reference of its own.
  assert.deepEqual(n.references, ['T.682', 'Smith & Jones 5']);
  assert.deepEqual(n.provenance, ['acq. Oldtown']);
  assert.deepEqual(n.collection, { name: 'Test Coin Society', uri: 'http://example.org/society' });
  assert.deepEqual(n.rights, {
    holder: 'Test Coin Society',
    data: { text: 'Records are open', url: 'http://example.org/licence/data' },
    images: { text: 'Public Domain Mark', url: 'https://creativecommons.org/choose/mark/' },
    rights: { text: 'No Copyright', url: 'http://example.org/rights' },
  });
  // Of the files of a side, the full picture is taken, not the tiles.
  assert.deepEqual(n.images, [
    { side: 'obverse', url: 'https://example.org/images/2099.1.5.obv.jpg' },
    { side: 'reverse', url: 'https://example.org/images/2099.1.5.rev.jpg' },
  ]);
});

test('the reader keeps a doubt of the source, a single date, lengths and legends as they stand', () => {
  const n = readNuds(doc({
    dates: '<date standardDate="1030">1030</date>',
    authority: `<persname xlink:role="authority" certainty="${UNCERTAIN}">Yusuf b. Ya\`qub</persname>
      <corpname xlink:role="state" xlink:href="${STATE}" certainty="${UNCERTAIN}">Testids</corpname>`,
    geographic: `<geogname xlink:role="productionPlace" xlink:href="${UNCERTAIN}">Uncertain</geogname>`,
    legends: `<obverse><legend>
        <tei:div type="edition"><tei:ab>la ilah / illa Allah</tei:ab></tei:div>
        <tei:div type="transliteration"><tei:ab>first line / second line</tei:ab></tei:div>
        <tei:div type="translation"><tei:ab>words of the cataloguer</tei:ab></tei:div>
      </legend></obverse>
      <nuds:reverse><legend>ΣΑΛΗΝΩΝ</legend><type><description xml:lang="en">A figure</description></type></nuds:reverse>`,
    phys: '<measurementsSet><length units="mm">15</length><length units="mm">16</length><weight units="g">about four</weight></measurementsSet>',
    refs: '',
  }));
  assert.deepEqual([n.from, n.to], [1030, 1030]);
  assert.deepEqual(n.persons, [{ name: 'Yusuf b. Ya`qub', role: 'authority', uncertain: true }]);
  assert.deepEqual(n.bodies, [{ name: 'Testids', uri: STATE, role: 'state', uncertain: true }]);
  assert.deepEqual(n.places, [{ name: 'Uncertain', uri: UNCERTAIN, role: 'productionPlace' }]);
  assert.deepEqual(n.legends, [
    { side: 'obverse', type: 'edition', t: 'la ilah / illa Allah' },
    { side: 'obverse', type: 'transliteration', t: 'first line / second line' },
    { side: 'obverse', type: 'translation', t: 'words of the cataloguer' },
    { side: 'reverse', type: 'edition', t: 'ΣΑΛΗΝΩΝ' },
  ]);
  assert.deepEqual(n.lengths, [{ v: 15, u: 'mm' }, { v: 16, u: 'mm' }]);
  // A weight that is no number is not a weight; an axis that the source leaves out is absent.
  assert.equal(n.weight, undefined);
  assert.equal(n.axis, undefined);
  assert.deepEqual(n.references, []);
});

test('the reader refuses a text that is no NUDS document', () => {
  assert.throws(() => readNuds('<nuds><control></nuds>'), /closes <control>/);
  assert.throws(() => readNuds('<nuds><control>'), /is not closed/);
  assert.throws(() => readNuds('<record><title>x</title></record>'), /root element is <record>/);
  assert.throws(() => readNuds(''), /one root element/);
  assert.throws(() => parseXml('<a>text</a><b/>'), /one root element/);
  const tree = parseXml('<a x="1 &lt; 2"><!-- note --><b:c>one <![CDATA[<two>]]></b:c><d/></a>');
  assert.equal(tree.attrs.x, '1 < 2');
  assert.deepEqual(tree.kids.map((k) => [k.name, k.text]), [['c', 'one <two>'], ['d', '']]);
  assert.equal(standardYear('1244'), 1244);
  assert.equal(standardYear('-0027'), -27);
  assert.equal(standardYear('1943-08-01'), 1943);
  assert.equal(standardYear('0000'), undefined);
  assert.equal(standardYear('nd'), undefined);
});

test('a coin is kept only when its state has a row in the list and a state record', () => {
  assert.equal(kept(map()).sid, '2099.1.5');
  // Another state: no row for its address. The name alone links nothing, also when it is the name of a row.
  const other = map({ authority: '<corpname xlink:role="state" xlink:href="http://example.org/entity/otherids">Otherids</corpname>' });
  assert.deepEqual(other, { out: 'the state of the coin has no state record in this museum', state: 'Otherids' });
  const sameName = map({ authority: '<corpname xlink:role="state" xlink:href="http://example.org/entity/elsewhere">Testids</corpname>' });
  assert.ok('out' in sameName);
  const noAddress = map({ authority: '<corpname xlink:role="state">Testids</corpname>' });
  assert.ok('out' in noAddress);
  // A row whose state record is not written yet.
  const early = map({}, { states: new Set() });
  assert.deepEqual(early, { out: 'the state of the coin is in the list, and its state record is not written yet', state: 'Testids' });
  assert.deepEqual(map({ authority: '<persname xlink:role="authority">Someone</persname>' }), { out: 'the source names no state' });
  assert.deepEqual(map({ type: 'Medal' }), { out: 'the object is not a coin' });
  assert.deepEqual(mapAns({ xml: '<nuds><broken>' }, context()), { out: 'the stored record cannot be read' });
  // The state edge says how it was decided, and carries the doubt of the source.
  assert.deepEqual(kept(map()).states, [{ id: 'state/testid-sultanate', by: 'identifier' }]);
  const doubted = kept(map({ authority: `<corpname xlink:role="state" xlink:href="${STATE}/" certainty="${UNCERTAIN}">Testids</corpname>` }));
  assert.deepEqual(doubted.states, [{ id: 'state/testid-sultanate', by: 'identifier', cert: 'uncertain' }]);
});

test('the list of states is refused when a row cannot be right', () => {
  const states = new Map([['state/testid-sultanate', { wikidata: 'Q1' }]]);
  assert.deepEqual(authorityProblems([{ uri: 'http://www.wikidata.org/entity/Q1', name: 'Testids', state: 'state/testid-sultanate' }], states), []);
  assert.match(authorityProblems([{ uri: 'http://www.wikidata.org/entity/Q2', name: 'Testids', state: 'state/testid-sultanate' }], states)[0]!, /names Q2, and state\/testid-sultanate is Q1/);
  assert.match(authorityProblems([{ uri: 'Q1', name: 'Testids', state: 'state/testid-sultanate' }], states)[0]!, /is no address/);
  assert.match(authorityProblems([{ uri: STATE, name: 'Testids', state: 'testid-sultanate' }], states)[0]!, /not the id of a state record/);
  assert.match(authorityProblems([ROWS[0]!, ROWS[0]!], states)[0]!, /in the list twice/);
  // A row for a state that has no record yet is in order: its coins wait.
  assert.deepEqual(authorityProblems([{ uri: 'http://www.wikidata.org/entity/Q9', name: 'Otherids', state: 'state/otherid-emirate' }], states), []);
});

test('the mint is linked by its GeoNames id and never by its name', () => {
  assert.equal(geonamesId('http://sws.geonames.org/2548885/'), '2548885');
  assert.equal(geonamesId('https://sws.geonames.org/2589581/'), '2589581');
  assert.equal(geonamesId('http://nomisma.org/id/uncertain_value'), undefined);
  // The place record has another spelling than the source: the id links it, and the label takes the name of the record.
  const linked = kept(map());
  assert.deepEqual(linked.mint, { id: 'place/oldtown', by: 'geonames' });
  assert.equal(linked.title, 'Gold dinar of the Testids, mint of Old Town');
  assert.deepEqual(linked.moreFacts?.filter((f) => f.k === 'mint'), [{ k: 'mint', v: 'Oldtown' }]);
  // The same name as a place record, and another GeoNames id: no link. The mint stays a fact and a word of the label.
  const byName = kept(map({ geographic: '<geogname xlink:role="productionPlace" xlink:href="http://sws.geonames.org/222/">Old Town</geogname>' }));
  assert.deepEqual(byName.mint, {});
  assert.equal(byName.title, 'Gold dinar of the Testids, mint of Old Town');
  // A name without any address: no link.
  assert.deepEqual(kept(map({ geographic: '<geogname xlink:role="productionPlace">Old Town</geogname>' })).mint, {});
  // A region with the id of a place record is no mint.
  assert.equal(kept(map({ geographic: '<geogname xlink:role="region" xlink:href="http://sws.geonames.org/111/">Oldtown</geogname>', title: 'Gold Dinar 2099.1.5' })).mint, undefined);
  // "Uncertain" in the place of a mint: the source does not know it. No link, and no mint in the label.
  const unknown = kept(map({ geographic: `<geogname xlink:role="productionPlace" xlink:href="${UNCERTAIN}">Uncertain</geogname>` }));
  assert.equal(unknown.mint, undefined);
  assert.equal(unknown.title, 'Gold dinar of the Testids');
  assert.deepEqual(unknown.moreFacts?.filter((f) => f.k === 'mint'), [{ k: 'mint', v: 'Uncertain' }]);
  // A mint that the source doubts keeps the doubt on the edge and in the label.
  const perhaps = kept(map({ geographic: `<geogname xlink:role="productionPlace" xlink:href="http://sws.geonames.org/111/" certainty="${UNCERTAIN}">Oldtown</geogname>` }));
  assert.deepEqual(perhaps.mint, { id: 'place/oldtown', by: 'geonames', cert: 'uncertain' });
  assert.equal(perhaps.title, 'Gold dinar of the Testids, mint of Old Town (uncertain)');
});

test('a mint that stands only in the title of the source is a fact and no link', () => {
  assert.equal(mintInTitle('Gold Dinar of Testid, Farport, nd H. 2099.1.5', '2099.1.5'), 'Farport');
  assert.equal(mintInTitle('Silver 1/2 Dirham of Anonymous, Old Town, 710 H. 2099.1.5', '2099.1.5'), 'Old Town');
  assert.equal(mintInTitle('Gold Dinar of Someone, Uncertain, nd H. 2099.1.5', '2099.1.5'), undefined);
  assert.equal(mintInTitle('Bronze Coin, Farport. 2099.1.5', '2099.1.5'), undefined);
  assert.equal(mintInTitle('Gold Dinar of Testid, Farport, nd H. 2099.1.5', '2099.1.6'), undefined);
  assert.equal(mintInTitle(undefined, '2099.1.5'), undefined);
  const o = kept(map({ title: 'Gold Dinar of Testid, Farport, nd H. 2099.1.5', geographic: '<geogname xlink:role="region" xlink:href="http://sws.geonames.org/900/">Far West</geogname>' }));
  assert.deepEqual(o.mint, {});
  assert.equal(o.title, 'Gold dinar of the Testids, mint of Farport');
  assert.deepEqual(o.moreFacts?.filter((f) => f.k === 'mint'), [{ k: 'mint', v: 'Farport' }]);
  // Where the source names a place of production, the title is not read.
  assert.equal(kept(map({ title: 'Gold Dinar of Testid, Farport, nd H. 2099.1.5' })).title, 'Gold dinar of the Testids, mint of Old Town');
});

test('the ruler is linked only when exactly one ruler of the state has the years of the coin', () => {
  const rulers = [
    { id: 'person/first', from: 1244, to: 1258 }, { id: 'person/second', from: 1269, to: 1286 }, { id: 'person/second', from: 1259 },
    { id: 'person/third', from: 1286, to: 1307 }, { id: 'person/twin-a', from: 1386, to: 1386 }, { id: 'person/twin-b', from: 1386, to: 1386 },
  ];
  assert.equal(rulerByYears(rulers, 1286, 1307), 'person/third');
  assert.equal(rulerByYears(rulers, 1386, 1386), undefined);
  assert.equal(rulerByYears(rulers, 1244, 1269), undefined);
  assert.equal(rulerByYears(rulers, 1259, undefined), undefined);
  assert.equal(rulerByYears(rulers, undefined, 1286), undefined);
  // The same ruler with the same years twice is one ruler.
  assert.equal(rulerByYears([...rulers, { id: 'person/third', from: 1286, to: 1307 }], 1286, 1307), 'person/third');

  const named = (name: string, dates: [number, number], more = '') => map({
    authority: `<persname xlink:role="authority"${more}>${name}</persname><corpname xlink:role="state" xlink:href="${STATE}">Testids</corpname>`,
    dates: `<dateRange><fromDate standardDate="${dates[0]}">${dates[0]}</fromDate><toDate standardDate="${dates[1]}">${dates[1]}</toDate></dateRange>`,
  }, { rulersOf: (state) => (state === 'state/testid-sultanate' ? rulers : []) });
  // The name is not read: a name that fits no record links by the years, and a name that fits one does not link without them.
  assert.deepEqual(kept(named('A Name Of No Record', [1286, 1307])).rulers, [{ id: 'person/third', by: 'years' }]);
  assert.equal(kept(named('third', [1287, 1307])).rulers, undefined);
  assert.equal(kept(named('Twin A', [1386, 1386])).rulers, undefined);
  // The doubt of the source goes on the edge.
  assert.deepEqual(kept(named('A Name', [1286, 1307], ` certainty="${UNCERTAIN}"`)).rulers, [{ id: 'person/third', by: 'years', cert: 'uncertain' }]);
  // An anonymous coin names no ruler, also when its years are the years of one.
  const anonymous = map({ dates: '<dateRange><fromDate standardDate="1286">1286</fromDate><toDate standardDate="1307">1307</toDate></dateRange>' },
    { rulersOf: () => rulers });
  assert.equal(kept(anonymous).rulers, undefined);
  // Two authorities: the years cannot say which of the two is meant.
  const two = map({
    authority: `<persname xlink:role="authority">One</persname><persname xlink:role="authority">Two</persname><corpname xlink:role="state" xlink:href="${STATE}">Testids</corpname>`,
    dates: '<dateRange><fromDate standardDate="1286">1286</fromDate><toDate standardDate="1307">1307</toDate></dateRange>',
  }, { rulersOf: () => rulers });
  assert.equal(kept(two).rulers, undefined);
  assert.equal(kept(two).title, 'Gold dinar of One and Two of the Testids, mint of Old Town');
});

const W: CoinWords = { material: 'Gold', denomination: 'Dinar', rulers: [], state: 'Testids', mint: 'Old Town', from: 1244, to: 1269 };

test('the label is built by rule and has the form of a label', () => {
  assert.equal(coinLabel(W), 'Gold dinar of the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, stateDoubt: true }), 'Gold dinar attributed to the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, mint: undefined }), 'Gold dinar of the Testids');
  assert.equal(coinLabel({ ...W, rulers: ['Yusuf b. Ya`qub'], mint: undefined }), 'Gold dinar of Yusuf b. Ya`qub of the Testids');
  assert.equal(coinLabel({ ...W, rulers: ['Yusuf b. Ya`qub'], rulerDoubt: true, stateDoubt: true, mint: undefined }), 'Gold dinar attributed to Yusuf b. Ya`qub of the Testids');
  assert.equal(coinLabel({ ...W, rulers: ['Yusuf'], stateDoubt: true }), 'Gold dinar of Yusuf, attributed to the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, rulers: ['Yusuf'], rulerDoubt: true }), 'Gold dinar of the Testids, attributed to Yusuf, mint of Old Town');
  assert.equal(coinLabel({ ...W, material: 'Silver', denomination: '1/2 Dirham', stateDoubt: true }), 'Silver half dirham attributed to the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, material: 'Copper Alloy', denomination: '3 Fulus' }), 'Copper alloy 3 fulus of the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, material: undefined }), 'Dinar of the Testids, mint of Old Town');
  assert.equal(coinLabel({ ...W, denomination: undefined }), 'Gold coin of the Testids, mint of Old Town');
  assert.equal(denominationWords('1/4 Dinar'), 'quarter dinar');
  assert.equal(denominationWords('2 1/2 Darahim'), '2 1/2 darahim');
  // A label begins with a capital and has no full stop at its end. The record keeps it as the tool built it.
  for (const w of [W, { ...W, stateDoubt: true }, { ...W, rulers: ['Yusuf b. Ya`qub'], rulerDoubt: true, stateDoubt: true, mint: undefined }]) {
    const label = coinLabel(w);
    assert.match(label, /^[A-Z]/);
    assert.doesNotMatch(label, /[.\s]$/);
    assert.equal(tidyTitle(label), label);
    assert.equal(labelFor({ title: label, name: 'Coin', dateText: '1244–1269' }, 'coin'), label);
    const line = JSON.parse(recordLine({ id: 'object/test-1', kind: 'coin', label, desc: coinSentence(w), src: [{ id: 'source/test' }], prov: { by: 'ingest/test', v: 1 } }));
    assert.equal(line.label, label);
    assert.equal(line.desc, coinSentence(w));
  }
});

test('the description is one sentence built by rule, with a capital at its start and a full stop at its end', () => {
  assert.equal(coinSentence(W), 'Gold dinar struck at Old Town under the Testids, between 1244 and 1269.');
  assert.equal(coinSentence({ ...W, stateDoubt: true }), 'Gold dinar struck at Old Town between 1244 and 1269; the holder attributes it to the Testids and marks this as uncertain.');
  assert.equal(coinSentence({ ...W, mint: undefined, rulers: ['Yusuf b. Ya`qub'], rulerDoubt: true, stateDoubt: true, from: 1286, to: 1307 }),
    'Gold dinar struck between 1286 and 1307; the holder attributes it to Yusuf b. Ya`qub of the Testids and marks this as uncertain.');
  assert.equal(coinSentence({ ...W, rulers: ['Yusuf'] }), 'Gold dinar struck at Old Town under Yusuf of the Testids, between 1244 and 1269.');
  assert.equal(coinSentence({ ...W, rulers: ['Yusuf'], stateDoubt: true }), 'Gold dinar struck at Old Town under Yusuf, between 1244 and 1269; the holder attributes it to the Testids and marks this as uncertain.');
  assert.equal(coinSentence({ ...W, mintDoubt: true }), 'Gold dinar struck under the Testids, between 1244 and 1269; the holder names Old Town as its mint and marks this as uncertain.');
  assert.equal(coinSentence({ ...W, mintDoubt: true, stateDoubt: true }),
    'Gold dinar struck between 1244 and 1269; the holder attributes it to the Testids and names Old Town as its mint and marks both as uncertain.');
  assert.equal(coinSentence({ ...W, from: 1030, to: 1030 }), 'Gold dinar struck at Old Town under the Testids, in 1030.');
  assert.equal(coinSentence({ ...W, from: undefined, to: undefined }), 'Gold dinar struck at Old Town under the Testids.');
  for (const w of [W, { ...W, stateDoubt: true }, { ...W, mintDoubt: true, stateDoubt: true }, { ...W, from: undefined, to: undefined }]) {
    const s = coinSentence(w);
    assert.match(s, /^[A-Z][^.]*\.$/, s);
    // The shared part takes the sentence of the tool as the description, unchanged.
    assert.equal(descFor({ sid: '1', url: 'https://example.org/1', name: 'Coin', descText: s }, 'coin'), s);
  }
  // The alternative text of a photograph says which side it shows.
  assert.equal(sideAlt('obverse', W), 'Obverse of a gold dinar of the Testids, struck at Old Town.');
  assert.equal(sideAlt('reverse', { ...W, stateDoubt: true, mint: undefined }), 'Reverse of a gold dinar attributed to the Testids.');
  assert.equal(sideAlt('obverse', { ...W, material: 'Electrum', denomination: 'Stater' }), 'Obverse of an electrum stater of the Testids, struck at Old Town.');
});

test('a coin becomes an object with the statements of the source as facts', () => {
  const o = kept(map({
    authority: `<persname xlink:role="authority" xlink:href="http://nomisma.org/id/anonymous">Anonymous</persname>
      <corpname xlink:role="state" xlink:href="${STATE}" certainty="${UNCERTAIN}">Testids</corpname>`,
  }, { photos: (accession) => (accession === '2099.1.5' ? ['obv', 'rev'] : []) }));
  assert.equal(o.sid, '2099.1.5');
  assert.equal(o.slug, '2099-1-5');
  assert.equal(o.url, 'https://example.org/collection/2099.1.5');
  assert.equal(o.accession, '2099.1.5');
  assert.equal(o.title, 'Gold dinar attributed to the Testids, mint of Old Town');
  assert.equal(o.descText, 'Gold dinar struck at Old Town between 1244 and 1269; the holder attributes it to the Testids and marks this as uncertain.');
  assert.deepEqual(o.span, { start: { y: 1244, p: 'year' }, end: { y: 1269, p: 'year' } });
  assert.equal(o.dateText, '1244–1269');
  assert.equal(o.provenance, 'acq. Oldtown');
  assert.deepEqual(o.moreFacts, [
    { k: 'denomination', v: 'Dinar' }, { k: 'material', v: 'Gold' }, { k: 'authority', v: 'Anonymous' },
    { k: 'state', v: 'Testids (uncertain)' }, { k: 'mint', v: 'Oldtown' }, { k: 'region', v: 'Far West' },
    { k: 'date on the coin', v: 'not dated' }, { k: 'weight', v: 4.423, u: 'g' }, { k: 'diameter', v: 31, u: 'mm' },
    { k: 'die axis', v: 12, u: "o'clock" }, { k: 'reference', v: 'T.682' }, { k: 'reference', v: 'Smith & Jones 5' },
  ]);
  assert.deepEqual(o.x, { title: 'Gold Dinar of Anonymous, Oldtown, nd H. 2099.1.5' });
  // The dates that the tool read are the dates of the object; the fact keeps them as a text.
  const when = datesOf(o);
  assert.deepEqual(when.span, { start: { y: 1244, p: 'year' }, end: { y: 1269, p: 'year' } });
  assert.equal(when.fact, '1244–1269');
  // One picture for each stored photograph, with the licence in the words of the source.
  assert.deepEqual(o.images, [
    {
      base: 'ans/2099-1-5-obv', url: 'https://example.org/images/2099.1.5.obv.jpg', licence: 'Public Domain Mark', credit: 'American Numismatic Society',
      stated: { name: 'Public Domain Mark', url: 'https://creativecommons.org/choose/mark/' },
      label: 'Obverse: Gold dinar attributed to the Testids, mint of Old Town', alt: 'Obverse of a gold dinar attributed to the Testids, struck at Old Town.',
    },
    {
      base: 'ans/2099-1-5-rev', url: 'https://example.org/images/2099.1.5.rev.jpg', licence: 'Public Domain Mark', credit: 'American Numismatic Society',
      stated: { name: 'Public Domain Mark', url: 'https://creativecommons.org/choose/mark/' },
      label: 'Reverse: Gold dinar attributed to the Testids, mint of Old Town', alt: 'Reverse of a gold dinar attributed to the Testids, struck at Old Town.',
    },
  ]);
  assert.equal(ansBase('2099.1.5', 'OBV'), 'ans/2099-1-5-obv');
  // No stored photograph: no picture.
  assert.deepEqual(kept(map()).images, []);
});

test('a legend is copied as the source writes it, and not at all when the guard refuses it', () => {
  const legends = `<obverse><legend><tei:div type="edition"><tei:ab>first / second (note)</tei:ab></tei:div>
      <tei:div type="translation"><tei:ab>words of the cataloguer</tei:ab></tei:div></legend></obverse>
    <reverse><legend><tei:div type="edition"><tei:ab>refused words</tei:ab></tei:div></legend></reverse>`;
  const all = map({ legends, phys: '<measurementsSet><length units="mm">15</length><length units="mm">16</length></measurementsSet>' });
  assert.ok(!('out' in all) && all.legendsRefused === 0);
  const o = kept(all);
  assert.deepEqual(o.moreFacts?.filter((f) => /legend/.test(f.k)), [
    { k: 'obverse legend', v: 'first / second (note)' }, { k: 'obverse legend, translation', v: 'words of the cataloguer' },
    { k: 'reverse legend', v: 'refused words' },
  ]);
  assert.deepEqual((o.x as { legends: unknown }).legends, [
    { side: 'obverse', type: 'edition', t: 'first / second (note)', lang: 'und-Latn' },
    { side: 'obverse', type: 'translation', t: 'words of the cataloguer', lang: 'en' },
    { side: 'reverse', type: 'edition', t: 'refused words', lang: 'und-Latn' },
  ]);
  // Two lengths of a coin that is not round are its dimensions.
  assert.equal(o.dimensions, '15 × 16 mm');
  const guarded = map({ legends }, { refuse: (text) => (text.includes('refused') ? 'the test says so' : undefined) });
  assert.ok(!('out' in guarded) && guarded.legendsRefused === 1);
  assert.deepEqual(kept(guarded).moreFacts?.filter((f) => /^reverse legend/.test(f.k)), []);
  assert.equal(JSON.stringify(kept(guarded)).includes('refused words'), false);
  assert.equal(scriptTag('la ilah'), 'und-Latn');
  assert.equal(scriptTag('ΣΑΛΗΝΩΝ'), 'und-Grek');
  assert.equal(scriptTag('\u0641\u0627\u0633'), 'und-Arab');
  assert.equal(scriptTag('12 / 3'), 'und');
});

test('the chapter of a coin follows the name of its state, with the doubt of the source where the years alone would not give it', () => {
  // The name of a state of this museum, read by the chapter rules: the Marinids and the Almohads overlap in time.
  const row: Authority = { uri: STATE, name: 'Marinids', state: 'state/testid-sultanate' };
  const coin = (dates: [number, number], more = '') => kept(map({
    authority: `<corpname xlink:role="state" xlink:href="${STATE}"${more}>Marinids</corpname>`,
    dates: `<dateRange><fromDate standardDate="${dates[0]}">${dates[0]}</fromDate><toDate standardDate="${dates[1]}">${dates[1]}</toDate></dateRange>`,
  }, { authorities: [row] }));
  assert.equal(coin([1244, 1269]).periodWords, 'Marinids');
  assert.equal(coin([1244, 1269]).periodCert, undefined);
  assert.equal(coin([1244, 1269], ` certainty="${UNCERTAIN}"`).periodCert, 'uncertain');
  // From 1286 to 1307 the years alone give the same chapter, so the doubt about the state does not touch it.
  assert.equal(coin([1286, 1307], ` certainty="${UNCERTAIN}"`).periodCert, undefined);
  assert.deepEqual(datesOf(coin([1244, 1269])).words, ['period/marinids']);
});

test('objects of one holder that share a Wikidata id are found', () => {
  const rec = (id: string, q?: string) => ({ id, kind: 'coin', label: id, ...(q ? { ext: { wikidata: q } } : {}), src: [{ id: 'source/test' }], prov: { by: 'ingest/test', v: 1 } });
  assert.deepEqual(sharedEntities([rec('object/a', 'Q1'), rec('object/b', 'Q1'), rec('object/c', 'Q2'), rec('object/d')]).map((r) => r.id), ['object/a', 'object/b']);
});
