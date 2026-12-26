// The objects of the Metropolitan Museum of Art (tools/ingest/objects/met.ts) and the part that every holder shares
// (tools/ingest/objects/lib.ts): the label, the sentence, the kind, the date, the picture. The records are made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Importance, importanceByRule, importanceProblems } from '../tools/ingest/lib/object-importance.ts';
import { objectKind } from '../tools/ingest/lib/object-kind.ts';
import { parseDateText, titleAgainstDate } from '../tools/ingest/lib/object-date.ts';
import { ancientOrModern, datesOf, descFor, isGenericTitle, labelDate, labelFor, nameHead, plain, sharedEntities, spotText, tidyTitle } from '../tools/ingest/objects/lib.ts';
import { address, dateClause, isMinor, isModernMet, isPlaceholder, kindWords, makersClause, makersOf, mapMet, sentenceOf, tieFields, type Met } from '../tools/ingest/objects/met.ts';
import { SOURCES } from '../tools/ingest/objects/run.ts';
import { slugsOf } from '../tools/ingest/lib/wd-slice.ts';

const made = { letter: 'a' as const, tie: 'Made in Morocco' };
const shows = { letter: 'd' as const, tie: 'Shows Morocco, by its title' };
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
  assert.equal(tidyTitle('[Man, Morocco]'), 'Man, Morocco');
});

test('the slug comes from the label, then from its date, and never holds the number of the holder', () => {
  assert.deepEqual(slugsOf('Dagger (Jambiya) with Sheath', ['19th century']), ['dagger-jambiya-with-sheath', 'dagger-jambiya-with-sheath-19th-century']);
  assert.deepEqual(slugsOf('Tile, 14th century', ['14th century']), ['tile-14th-century']);
});

test('the sentence is built from the fields: material, thing, time, maker, place, holder', () => {
  assert.equal(sentenceOf(met({ objectName: 'Scarf end', medium: 'Wool', objectDate: 'late 18th century' }), made),
    'Wool scarf end of the late eighteenth century, made in Morocco; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Dagger (Jambiya) with sheath', medium: 'Steel, silver, horn (goat)', objectDate: '18th–19th century' }), made),
    'Dagger with sheath (steel, silver, horn) of the eighteenth to nineteenth century, made in Morocco; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Painting', medium: 'Oil on wood', objectDate: '1879–80', artistDisplayName: 'A Painter' }), shows),
    'Painting (oil on wood) of 1879–80 by A Painter; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Agwel', medium: 'Clay', department: 'Musical Instruments' }), { letter: 'a', tie: 'From Morocco' }),
    'Agwel, a musical instrument (clay), from Morocco; in the Metropolitan Museum of Art, New York.');
  // The culture alone names no place: the sentence does not say one.
  assert.equal(sentenceOf(met({ objectName: 'Necklace', medium: 'Silver', culture: 'Moroccan' }), { letter: 'e', tie: 'The Metropolitan Museum of Art gives its culture as Moroccan' }),
    'Silver necklace; in the Metropolitan Museum of Art, New York.');
  assert.equal(sentenceOf(met({ objectName: 'Saddle, bridle, bit, and trappings', medium: 'Warp: wool. Weft: silk.' }), made),
    'Saddle, bridle, bit, and trappings, made in Morocco; in the Metropolitan Museum of Art, New York.');
});

test('the date inside a sentence keeps every doubt of the source', () => {
  for (const [from, to] of [['19th century', 'of the nineteenth century'], ['14th–early 15th century', 'of the fourteenth to early fifteenth century'],
    ['probably 15th century', 'probably of the fifteenth century'], ['ca. 1800', 'of about 1800'], ['ca. 1855–56', 'of about 1855–56'], ['1850s–80s', 'of the 1850s–80s'],
    ['January 1842', 'of January 1842'], ['March 16, 1860', 'of 16 March 1860'], ['1887', 'of 1887'], ['Marinid', '(Marinid)'], ['', '']] as const) assert.equal(dateClause(from), to);
});

test('desc of the shared part: one sentence from the fields, with no word said twice', () => {
  const o = { sid: '1', url: 'https://example.org/1' };
  assert.equal(descFor({ ...o, name: 'Bowl, lustre', medium: 'Earthenware', period: 'Marinid period', dateText: '14th century', spot: { type: 'From', country: 'Morocco', region: 'Fez' } }, 'vessel'),
    'Bowl (earthenware), Marinid period, 14th century, from Morocco, Fez.');
  assert.equal(descFor({ ...o, name: 'textile', period: 'Marinid period', dateText: 'Marinid period (1244–1465), 14th century' }, 'textile'), 'Textile, Marinid period (1244–1465), 14th century.');
  assert.equal(descFor({ ...o, name: 'Band', medium: 'Warp: S-spun linen. Wefts: S-spun wool.' }, 'textile'), 'Band.');
  assert.equal(spotText({ type: 'Made in', country: 'Morocco', sites: ['Fez'] }), 'Made in Morocco, Fez');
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

test('the Met: every maker of the record with the part that they had, and their Wikidata ids for the tie', () => {
  const two = [{ role: 'Artist', name: 'A Painter', constituentWikidata_URL: 'https://www.wikidata.org/wiki/Q1' }, { role: 'Printer', name: 'A Press', constituentWikidata_URL: '' }];
  assert.equal(makersOf(met({ constituents: two, artistDisplayName: 'A Painter' })), 'A Painter (Artist); A Press (Printer)');
  assert.equal(makersOf(met({ artistDisplayName: 'A Scribe', artistRole: 'Calligrapher' })), 'A Scribe (Calligrapher)');
  assert.equal(makersOf(met({ constituents: [{ role: 'Artist', name: 'Unknown' }] })), undefined);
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

test('run.ts knows the tools that there are', () => {
  assert.deepEqual(SOURCES, ['met']);
});

test('the makers in the sentence: the words of the Met for the part of a maker stay, a plain name gets "by"', () => {
  assert.equal(makersClause([]), '');
  assert.equal(makersClause(['A Painter']), ' by A Painter');
  assert.equal(makersClause(['A Painter', 'A Printer']), ' by A Painter and A Printer');
  assert.equal(makersClause(['Probably by A. Chauffy']), ' probably by A. Chauffy');
  assert.equal(makersClause(['Issued by Allen & Ginter']), ' issued by Allen & Ginter');
  assert.equal(makersClause(['After Eugène Delacroix', 'A Printer']), ' after Eugène Delacroix and by A Printer');
  assert.equal(makersClause(['Workshop of A Weaver']), ' by the workshop of A Weaver');
  assert.equal(makersClause(['Plates used from original issue by A', 'Issued by B']), ' from plates used from original issue by A and issued by B');
});
