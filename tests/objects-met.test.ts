// The objects of the Metropolitan Museum of Art (tools/ingest/objects/met.ts) and the part that every holder shares
// (tools/ingest/objects/lib.ts): the label, the sentence, the kind, the date, the picture. The records are made up.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { Importance, importanceByRule, importanceProblems } from '../tools/ingest/lib/object-importance.ts';
import { objectKind } from '../tools/ingest/lib/object-kind.ts';
import { parseDateText, titleAgainstDate } from '../tools/ingest/lib/object-date.ts';
import { ancientOrModern, datesOf, descFor, isGenericTitle, labelDate, labelFor, makerIds, makersClause, makersOf, nameHead, othersOf, plain, sharedEntities, spotText, tidyTitle, voicedLabel } from '../tools/ingest/objects/lib.ts';
import { address, isMinor, isModernMet, isPlaceholder, kindWords, mapMet, peopleOf, sentenceOf, tieFields, type Met } from '../tools/ingest/objects/met.ts';
import { SOURCES } from '../tools/ingest/objects/run.ts';
import { slugsOf } from '../tools/ingest/lib/wd-slice.ts';

const made = { letter: 'a' as const, tie: 'Made in Morocco', where: 'made in Morocco' };
const shows = { letter: 'd' as const, tie: 'Its title names Morocco' };
const met = (m: Partial<Met>): Met => ({ objectID: 1, isPublicDomain: true, ...m });

test('label: the title, or the object name with the date when the title is empty or generic', () => {
  assert.equal(labelFor({ title: 'Panel with Cusped Arches', name: 'Panel', dateText: '14th century' }, 'woodwork'), 'Panel with Cusped Arches');
  // A second word with a capital reads as a name, so the title stays as it is.
  assert.equal(labelFor({ title: 'Scarf End', name: 'Scarf end', dateText: 'late 18th century' }, 'textile'), 'Scarf End');
  assert.equal(labelFor({ title: 'Tile', name: 'Tile', dateText: '14th century' }, 'tile'), 'Tile, 14th century');
  assert.equal(labelFor({ title: '', name: 'Lamp', dateText: 'ca. 100–50 B.C.' }, 'lamp'), 'Lamp, ca. 100–50 BCE');
  assert.equal(labelDate('30 B.C.–A.D. 364'), '30 BCE–364 CE');
  assert.equal(labelFor({ title: '', name: 'Weight (uncertain)', dateText: '' }, 'weight'), 'Weight (uncertain)');
  assert.equal(labelFor({ title: '', name: 'razor, perhaps', dateText: '' }, 'tool'), 'Razor, perhaps');
  assert.equal(nameHead('Bowl, lustre, fragment'), 'Bowl');
  assert.equal(plain('Wood (<em>Cedrus atlantica</em>?)'), 'Wood (Cedrus atlantica?)');
  assert.equal(labelFor({ name: undefined, title: undefined }, 'artefact'), 'Artefact');
  assert.ok(isGenericTitle('Textile fragment'));
  assert.equal(tidyTitle('[Man, Morocco]'), '[Man, Morocco]');
});

test('a title with a word that the museum does not use stands in quotation marks, and its slug does not change', () => {
  assert.equal(voicedLabel('Moorish, Woman of a Town'), '“Moorish, Woman of a Town”');
  assert.equal(voicedLabel('Native bowl, 14th century', 'Native bowl'), '“Native bowl”, 14th century');
  assert.equal(voicedLabel('The “Rebel”, a Moorish print'), '“The ‘Rebel’, a Moorish print”');
  assert.equal(voicedLabel('Bowl, 14th century', 'Bowl'), 'Bowl, 14th century');
  assert.deepEqual(slugsOf('[Man, Morocco]'), ['man-morocco']);
});

test('the slug comes from the label, then from its date, and never holds the number of the holder', () => {
  assert.deepEqual(slugsOf('Dagger (Jambiya) with Sheath', ['19th century']), ['dagger-jambiya-with-sheath', 'dagger-jambiya-with-sheath-19th-century']);
  assert.deepEqual(slugsOf('Tile, 14th century', ['14th century']), ['tile-14th-century']);
});

test('the sentence is built from the fields: material, thing, makers, place, holder; the date stands at the head of the page and not here', () => {
  assert.equal(sentenceOf(met({ objectName: 'Scarf end', medium: 'Wool', objectDate: 'late 18th century' }), made),
    'Wool scarf end, made in Morocco; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Dagger (Jambiya) with sheath', medium: 'Steel, silver, horn (goat)', objectDate: '18th–19th century' }), made),
    'Dagger with sheath (steel, silver, horn), made in Morocco; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Painting', medium: 'Oil on wood', objectDate: '1879–80', artistDisplayName: 'A Painter' }), {}),
    'Painting (oil on wood) by A Painter; in the Metropolitan Museum of Art, New York.');
  // The Met does not say what the place is to the thing: the tie line says it in the words of the Met, and the sentence is silent.
  assert.equal(sentenceOf(met({ objectName: 'Agwel', medium: 'Clay', department: 'Musical Instruments' }), {}),
    'Agwel, a musical instrument (clay); in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Saddle, bridle, bit, and trappings', medium: 'Warp: wool. Weft: silk.' }), made),
    'Saddle, bridle, bit, and trappings, made in Morocco; in the Metropolitan Museum of Art, New York.');
});

test('the begin and end years of the Met decide, and its words are the printed date', () => {
  const of = (objectDate: string, objectBeginDate: number, objectEndDate: number) => datesOf(mapMet(met({ objectDate, objectBeginDate, objectEndDate }), made));
  const early = of('early 19th century', 1800, 1825);
  assert.deepEqual(early.span, { start: { y: 1800, p: 'circa' }, end: { y: 1825, p: 'circa' } });
  assert.equal(early.fact, 'early 19th century');
  assert.deepEqual(of('1850s–80s', 1850, 1889).span, { start: { y: 1850, p: 'decade' }, end: { y: 1889, p: 'decade' } });
  assert.deepEqual(of('late 19th century', 1850, 1900).span, { start: { y: 1850, p: 'circa' }, end: { y: 1900, p: 'circa' } });
  // A whole century is the century that the words name, by either way of counting.
  for (const [b, e] of [[1800, 1899], [1801, 1900]] as const) assert.deepEqual(of('19th century', b, e).span, { start: { y: 1801, p: 'century' }, end: { y: 1900, p: 'century' } });
  // An open bound is only in the words.
  assert.deepEqual(of('by 1673', 1673, 1673).span, { end: { y: 1673, p: 'circa', note: 'or earlier' } });
});

test('desc of the shared part: one sentence from the fields, with no word said twice', () => {
  const o = { sid: '1', url: 'https://example.org/1' };
  assert.equal(descFor({ ...o, name: 'Bowl, lustre', medium: 'Earthenware', period: 'Marinid period', dateText: '14th century', spot: { type: 'From', country: 'Morocco', region: 'Fez' } }, 'vessel'),
    'Bowl (earthenware), Marinid period, 14th century, from Morocco, Fez.');
  assert.equal(descFor({ ...o, name: 'textile', period: 'Marinid period', dateText: 'Marinid period (1244–1465), 14th century' }, 'textile'), 'Textile, Marinid period (1244–1465), 14th century.');
  assert.equal(descFor({ ...o, name: 'Band', medium: 'Warp: S-spun linen. Wefts: S-spun wool.' }, 'textile'), 'Band.');
  assert.equal(spotText({ type: 'Made in', country: 'Morocco', sites: ['Fez'] }), 'Made in Morocco, Fez');
  // The holder gives no word for what the place is: the tool adds none.
  assert.equal(spotText({ country: 'Morocco', sites: ['Tangier'] }), 'Morocco, Tangier');
  assert.equal(spotText({}), '');
});

test('the Met: placeholder cards and modern replicas', () => {
  assert.ok(isPlaceholder('https://images.metmuseum.org/CRDImages/is/original/image-number-only.jpg'));
  assert.ok(isPlaceholder('https://images.metmuseum.org/CRDImages/is/original/Images-Restricted.jpg'));
  assert.ok(!isPlaceholder('https://images.metmuseum.org/CRDImages/is/original/DP112589.jpg'));
  assert.ok(isModernMet(met({ objectName: 'Astrolabe (replica)' })));
  assert.ok(isModernMet(met({ period: 'Modern' })));
  assert.ok(!isModernMet(met({ period: 'Marinid and Modern' })));
});

test('the Met: a picture needs its line in the manifest and the mark of the public domain; its address can be followed', () => {
  assert.equal(address('https://images.metmuseum.org/a/16.10.400  1.jpg'), 'https://images.metmuseum.org/a/16.10.400%20%201.jpg');
  assert.equal(address(undefined), undefined);
  const line = { source: 'met', local_path: 'met-open-access/images/1.jpg', source_url: 'https://images.metmuseum.org/a  b.jpg', license: 'CC0 1.0', sha256: 'ab', timestamp_utc: '2026-12-25T17:43:04Z' };
  const m = met({ title: 'Fragment of a hanging', tags: ['Christ', 'Virgin Mary'], primaryImage: 'https://images.metmuseum.org/a  b.jpg' });
  const o = mapMet(m, made, line, { ...line, timestamp_utc: '2026-12-24T01:00:00Z' });
  assert.deepEqual(o.subjects, ['Christ', 'Virgin Mary']);
  assert.deepEqual(o.images, [{ base: 'met/1', url: 'https://images.metmuseum.org/a%20%20b.jpg', licence: 'CC0 1.0', sha256: 'ab', at: '2026-12-25' }]);
  assert.equal(o.at, '2026-12-24');
  assert.deepEqual(mapMet(m, made).images, []);
  assert.deepEqual(mapMet({ ...m, isPublicDomain: false }, made, line).images, []);
  assert.deepEqual(mapMet({ ...m, isPublicDomain: undefined }, made, line).images, []);
});

test('the Met: a printer and a publisher are no makers; each is a fact under its own role', () => {
  const two = [{ role: 'Artist', name: 'A Painter', constituentWikidata_URL: 'https://www.wikidata.org/wiki/Q1' }, { role: 'Printer', name: 'A Press', constituentWikidata_URL: 'https://www.wikidata.org/wiki/Q2' }];
  assert.equal(makersOf(peopleOf(met({ constituents: two, artistDisplayName: 'A Painter' }))), 'A Painter (Artist)');
  assert.deepEqual(othersOf(peopleOf(met({ constituents: two }))), [{ k: 'printer', v: 'A Press' }]);
  assert.equal(makersOf(peopleOf(met({ artistDisplayName: 'A House', artistRole: 'Publisher' }))), undefined);
  assert.deepEqual(othersOf(peopleOf(met({ artistDisplayName: 'A Scribe', artistRole: 'Calligrapher' }))), [{ k: 'calligrapher', v: 'A Scribe' }]);
  assert.equal(makersOf(peopleOf(met({ constituents: [{ role: 'Artist', name: 'Unknown' }] }))), undefined);
  // Only a maker can tie a thing to the country by the rule "Made by".
  assert.deepEqual(tieFields(met({ constituents: two })).makers, ['Q1']);
});

test('the kind of a thing that the museum names by its shape comes from its class', () => {
  const kind = (objectName: string, classification: string, department = 'Islamic Art') => objectKind(kindWords({ objectName, classification, department, title: objectName })!);
  assert.equal(kind('Panel', 'Textiles-Embroidered'), 'textile');
  assert.equal(kind('Panel', 'Wood'), 'woodwork');
  assert.equal(kind('Belt or sash', 'Textiles-Woven'), 'clothing');
  assert.equal(kind('Burnus', 'Outerwear'), 'clothing');
  assert.equal(kind('Agwel', 'Membranophone-single-headed / goblet drum', 'Musical Instruments'), 'musical-instrument');
  assert.equal(kind('Section from a non-illustrated manuscript', 'Codices'), 'manuscript');
  assert.equal(kind('Saddle, bridle, bit, and trappings', 'Equestrian Equipment-Saddles', 'Arms and Armor'), 'saddle');
  // No kind of the schema fits a stirrup: it is an artefact, and the run counts it.
  assert.equal(kind('Stirrups', 'Equestrian Equipment-Stirrups', 'Arms and Armor'), 'artefact');
});

test('a scrap and a bead are not pieces for a hall', () => {
  assert.ok(isMinor(met({ objectName: 'Textile fragment' })));
  assert.ok(!isMinor(met({ objectName: 'Scarf', title: 'Scarf' })));
  assert.equal(importanceByRule({ picture: true, spot: true }), 2);
  assert.equal(importanceByRule({ picture: true, spot: true, minor: true }), 3);
  assert.equal(importanceByRule({ picture: false, spot: false, minor: true, highlight: true }), 1);
});

test('the importance by hand: one entry for each object, with a reason, and none that no run has met', () => {
  const list = new Importance([{ id: 'object/met-1', imp: 1, why: 'A reason.' }, { id: 'object/burnus', imp: 2, why: 'A reason.', source: 'met' }, { id: 'object/other-2', imp: 2, why: 'A reason.' }]);
  assert.equal(list.of('object/met-1'), 1);
  assert.deepEqual(list.unused('met'), ['object/burnus']);
  assert.equal(list.of('object/burnus'), 2);
  assert.deepEqual(list.unused('met'), []);
  assert.deepEqual(list.unused('other'), ['object/other-2']);
  assert.equal(importanceProblems([{ id: 'object/met-1', imp: 1, why: 'x' }, { id: 'object/met-1', imp: 2, why: ' ' }]).length, 2);
});

test('a date that was refused stands in no label and no sentence', () => {
  for (const [text, b, e] of [['1292 - 1910 BCE', -1292, -1910], ['1292 - 11890 BCE', undefined, undefined], ['2500', 2500, 2500]] as const) {
    const d = datesOf({ sid: '1', url: 'u', dateText: text, begin: b, end: e });
    assert.equal(d.shown, undefined, text);
    assert.equal(d.fact, text);
  }
});

test('a piece that is ancient or modern gets no year and no chapter; its words stay', () => {
  assert.ok(ancientOrModern('ca. 100 BCE (?); 20th century (?)'));
  assert.ok(!ancientOrModern('early 20th century; original ca. 100 BCE'));
  const when = datesOf({ sid: '1', url: '', title: 'Signet ring', dateText: 'ca. 100 BCE (?); 20th century (?)', begin: 1901, end: 2000 });
  assert.deepEqual(when.span, {});
  assert.equal(when.refused, 'ancient-or-modern');
});

test('the year of a gift does not date a coin whose title gives its time, and a month before a year is no day', () => {
  assert.equal(parseDateText('April 1924 CE')?.b, 1924);
  assert.equal(titleAgainstDate('Tetradrachm, 305-283 BCE', { start: { y: 1966, p: 'year' } }, false), '305-283 BCE');
  // A picture is as young as it says, and a title without an era proves nothing.
  assert.equal(titleAgainstDate('Ruins of a temple, 100 BCE', { start: { y: 1856, p: 'year' } }, true), undefined);
  assert.equal(titleAgainstDate('Tomb 1479', { start: { y: 1966, p: 'year' } }, false), undefined);
});

test('one Wikidata id on two objects of a museum belongs to neither', () => {
  const r = (id: string, q?: string) => ({ id, ext: { met: id, ...(q ? { wikidata: q } : {}) } }) as never;
  assert.deepEqual(sharedEntities([r('object/a', 'Q1'), r('object/b', 'Q2'), r('object/c', 'Q1'), r('object/d')]).map((x) => x.id), ['object/a', 'object/c']);
});

test('the rules hold for every holder: the years decide, an open bound is in the words, and a role is printed as given', () => {
  // What a tool of another holder hands over, with no word about which date leads.
  const of = (dateText: string, begin: number, end: number) => datesOf({ sid: '1', url: 'u', dateText, begin, end });
  assert.deepEqual(of('early 19th century', 1800, 1825).span, { start: { y: 1800, p: 'circa' }, end: { y: 1825, p: 'circa' } });
  assert.equal(of('early 19th century', 1800, 1825).fact, 'early 19th century');
  assert.deepEqual(of('by 1673', 1673, 1673).span, { end: { y: 1673, p: 'circa', note: 'or earlier' } });
  assert.deepEqual(datesOf({ sid: '1', url: 'u', dateText: 'early 19th century', begin: 1800, end: 1825, trustDates: 'text' }).span.start?.p, 'century');
  const people = [{ name: 'A Painter', role: 'artist', wikidata: 'http://www.wikidata.org/entity/Q1' }, { name: 'A Press', role: 'Printer', wikidata: 'http://www.wikidata.org/entity/Q2' }, { name: 'Unknown' }];
  assert.equal(makersOf(people), 'A Painter (artist)');
  assert.deepEqual(othersOf(people), [{ k: 'printer', v: 'A Press' }]);
  assert.deepEqual(makerIds(people), ['Q1']);
  assert.equal(descFor({ sid: '1', url: 'u', name: 'Print', people }, 'print'), 'Print by A Painter and printed by A Press.');
});

test('run.ts knows the tools that there are', () => {
  assert.deepEqual(SOURCES, ['met', 'aic', 'cleveland', 'mia', 'princeton', 'nga', 'berlin', 'walters']);
  for (const s of SOURCES) assert.ok(existsSync(join(ROOT, 'tools', 'ingest', 'objects', `${s}.ts`)), s);
});

test('everybody in the sentence has the role that the Met gives; only a maker gets the bare "by"', () => {
  const c = (...l: [string, string?][]) => makersClause(l.map(([name, role]) => ({ name, role })));
  assert.equal(c(), '');
  assert.equal(c(['A Painter']), ' by A Painter');
  assert.equal(c(['A Painter', 'Artist'], ['A Press', 'Printer'], ['A House', 'Publisher']), ' by A Painter, printed by A Press and published by A House');
  assert.equal(c(['A House', 'Publisher']), ' published by A House');
  assert.equal(c(['A', 'Artist'], ['B', 'Artist'], ['C', 'Artist']), ' by A, B and C');
  // The words that the Met writes before a name come first.
  assert.equal(c(['Probably by A. Chauffy', 'Artist']), ' probably by A. Chauffy');
  assert.equal(c(['Issued by Allen & Ginter', 'Publisher']), ' issued by Allen & Ginter');
  assert.equal(c(['After Eugène Delacroix', 'Artist'], ['A Cutter', 'Engraver']), ' after Eugène Delacroix and engraved by A Cutter');
  assert.equal(c(['Workshop of A Weaver', 'Maker']), ' by the workshop of A Weaver');
  assert.equal(c(['Plates used from original issue by A', 'Publisher'], ['Issued by B', 'Publisher']), ' from plates used from original issue by A and issued by B');
  // A role that the table does not know keeps the word of the Met.
  assert.equal(c(['A Friend', 'Dedicatee']), ' A Friend (Dedicatee)');
});
