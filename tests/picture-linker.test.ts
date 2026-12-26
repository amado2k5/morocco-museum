// The command of the picture linker (tools/ingest/pictures.ts) and what it asks of the rules: ties by a set, the limits, the reasons.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readUploadRule } from '../tools/deploy/lib/uploadable.ts';
import { placesProblems, tiedSets, type Places } from '../tools/ingest/lib/commons-places.ts';
import { importsFile } from '../tools/ingest/lib/imports.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { MediaReview } from '../tools/ingest/lib/media-review.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { linkPictures, linkProblems, namesPerson, type LinkOptions, type Picture, type Target } from '../tools/ingest/lib/pictures.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { candidateOf, parseArgs, pictureOf, refusalOf, writeLinks, type Candidate } from '../tools/ingest/pictures.ts';

const pic = (n: number, x: Partial<Picture> = {}): Picture => ({ id: `media/commons-${n}`, titles: [`File:Picture ${n}.jpg`], categories: [], flags: [], pixels: 1000 - n, ...x });
const target = (id: string, x: Partial<Target> = {}): Target => ({ id, cls: id.slice(0, id.indexOf('/')), label: id, flags: [], p18: [], ...x });
const link = (pictures: Picture[], targets: Target[], o: LinkOptions = {}) => linkPictures(pictures, targets, [], [], [], [], [], { strict: true, ...o });
const FEZ = target('place/fez', { commonscat: 'Fez' });

test('a set ties its pictures to the one record of its row; a set of a decade ties nothing', () => {
  const pictures = [pic(1, { sets: ['old-town'], categories: ['Old town'] }), pic(2, { sets: ['morocco-1910s', 'old-town'] }), pic(3, { sets: ['morocco-1910s'] })];
  const { links } = link(pictures, [target('place/old-town', { commonscat: 'Old town' }), FEZ], { sets: [['old-town', 'place/old-town']] });
  assert.deepEqual(links, [{ id: 'place/old-town', img: ['media/commons-1', 'media/commons-2'], by: ['category', 'set'] }]);
  assert.deepEqual(link(pictures, [target('place/old-town')]).links, [], 'without the row nothing is tied');
  assert.deepEqual(link(pictures, [target('person/a')], { sets: [['old-town', 'person/a']] }).links, [], 'a person gets nothing from a set');
  // The check of the link files asks for the row.
  const line = { ...links[0]!, file: 'derived/pictures/place.jsonl', line: 1 };
  const faults = (sets: [string, string][], inSets = ['morocco-1910s', 'old-town']) => linkProblems([line], () => [], () => [], [], [], { sets, setsOf: (m) => (m === 'media/commons-2' ? inSets : []) }).map((p) => p.message);
  assert.deepEqual(faults([['old-town', 'place/old-town']]), []);
  assert.match(faults([]).join('|'), /^place\/old-town: has a picture by its set[^|]*\|[^|]*$/);
  // And the picture lies in that set, not in another one.
  assert.match(faults([['old-town', 'place/old-town']], ['morocco-1910s']).join('|'), /^place\/old-town: media\/commons-2 is given by a set of the harvest, and it is in no set[^|]*$/);
});

test('a name of a category that is only a part of another name does not match', () => {
  assert.deepEqual(link([pic(1, { categories: ['Fez el-Jdid', 'Mosques in Fez', 'fez'] }), pic(2, { categories: ['Old Fez'] })], [FEZ]).links, [{ id: 'place/fez', img: ['media/commons-1'], by: ['category'] }]);
  assert.deepEqual(link([pic(1, { categories: ['Fez el-Jdid', 'Mosques in Fez'] })], [FEZ]).links, []);
});

test('at most so many pictures for a record, and in all: the most important records first, each refusal with its reason', () => {
  const pictures = ['A', 'B', 'C', 'D'].flatMap((c, i) => [1, 2, 3, 4].map((n) => pic(i * 10 + n, { titles: [`File:${c}${'abcd'[n - 1]}.jpg`], categories: [c] })));
  const targets = [target('place/a', { commonscat: 'A', imp: 3 }), target('place/b', { commonscat: 'B', imp: 1 }), target('place/c', { commonscat: 'C', imp: 3 }), target('place/d', { commonscat: 'D', imp: 2 })];
  const three = link(pictures, targets, { most: 3 });
  assert.deepEqual(three.links.map((l) => l.img.length), [3, 3, 3, 3]);
  assert.deepEqual(three.refused.filter((r) => r.id === 'place/a'), [{ id: 'place/a', img: 'media/commons-4', why: 'beyond the 3 pictures of a record' }]);
  const all = link(pictures, targets, { most: 3, total: 8, first: new Set(['place/c']) });
  assert.deepEqual(all.links.map((l) => [l.id, l.img.length]), [['place/b', 3], ['place/c', 3], ['place/d', 2]]);
  assert.equal(all.refused.filter((r) => r.why === 'beyond the 8 links of the run').length, 4);
  // The limit of the page itself stays, whatever the run asks.
  assert.equal(link(Array.from({ length: 20 }, (_, i) => pic(i + 1, { titles: [`File:${String.fromCharCode(97 + i)}.jpg`], categories: ['Fez'] })), [FEZ], { most: 50 }).links[0]!.img.length, 12);
});

test('a map gets no link but by hand, a plan does; a flag or a coat of arms is no first picture of a place', () => {
  const map = pic(1, { titles: ['File:Map of the Rif.png'], categories: ['Fez'] }), flag = pic(2, { titles: ['File:Flag of Fez.svg'], categories: ['Fez'] }), view = pic(3, { titles: ['File:A gate.jpg'], categories: ['Fez'] });
  const plan = pic(4, { titles: ['File:Plan of a mosque.jpg'], categories: ['Fez'] });
  const got = link([map, flag, view, plan], [FEZ]);
  assert.deepEqual(got.links[0]!.img, ['media/commons-3', 'media/commons-4', 'media/commons-2']);
  assert.match(got.refused.find((r) => r.img === map.id)!.why, /^a map: no page draws a border/);
  const alone = link([flag], [FEZ]);
  assert.deepEqual([alone.links, alone.refused.length], [[], 1]);
  assert.deepEqual(link([map], [target('place/fez', { p18: ['Map of the Rif.png'] })]).links, []);
  assert.equal(linkPictures([map], [FEZ], [], [], [], [{ id: 'place/fez', img: map.id, why: 'x' }], [], { strict: true }).links[0]!.by[0], 'hand');
});

test('a person is tied by the picture statement only, and the title or the words name the person', () => {
  const who = target('person/hassan-ii', { label: 'Hassan II', names: ['الحسن الثاني'], p18: ['Portrait 1.jpg', 'Hassan II in 1960.jpg'], commonscat: 'Hassan II' });
  const portrait = pic(1, { titles: ['File:Portrait 1.jpg'], desc: 'A man in a hall' }), named = pic(2, { titles: ['File:Hassan II in 1960.jpg'] }), other = pic(3, { categories: ['Hassan II'] });
  const got = link([portrait, named, other], [who]);
  assert.deepEqual(got.links, [{ id: who.id, img: [named.id], by: ['p18'] }]);
  assert.deepEqual(got.refused, [{ id: who.id, img: portrait.id, why: 'neither its title nor its words name the person' }]);
  assert.ok(namesPerson({ titles: ['File:X.jpg'], desc: 'الملك الحسن الثاني' }, who.names!));
  assert.ok(!namesPerson({ titles: ['File:Hassan I.jpg'] }, ['Hassan II']) && !namesPerson({ titles: ['File:Mosque of Hassan.jpg'] }, ['Hassan II']) && !namesPerson({ titles: ['File:X.jpg'] }, ['']));
});

const media = (x: object = {}): Rec => ({
  id: 'media/commons-5', kind: 'image', label: 'A gate', lic: 'cc-by', page: 'https://commons.wikimedia.org/wiki/File:A_gate.jpg', file: { base: 'commons/5', w: [400], ow: 500, oh: 400, fmt: 'avif' },
  facts: [{ k: 'author', v: 'A. Person', s: 0 }], src: [{ id: 'source/wikimedia-commons', loc: 'File:A gate.jpg' }], prov: { by: 'test', v: 1 }, x: { set: 'one', sets: ['two'], categories: ['Fez'], also: ['File:Old name.jpg'] }, ...x,
}) as unknown as Rec;
const reviewOf = (say?: 'ok' | 'hide') => new MediaReview({ 'commons.json': { about: 'a', looked: [], flag: [], clear: [], drop: [], pictures: say ? [{ id: 'media/commons-5', shows: 'A gate.', say, ...(say === 'ok' ? {} : { why: 'a reason' }) }] : [] } });
const why = (rec: Rec, say: 'ok' | 'hide' | undefined = 'ok') => refusalOf(rec, readUploadRule({ records: [rec], links: [], licences: { 'cc-by': { copy: true }, pd: { copy: true }, unknown: {} }, review: reviewOf(say) }));

test('the rule of the upload decides which picture may be linked, and a licence that asks for a name needs one', () => {
  assert.equal(why(media()), undefined);
  assert.match(refusalOf(media(), readUploadRule({ records: [media()], links: [], licences: { 'cc-by': { copy: true } }, review: reviewOf() }))!, /no person has looked at it/);
  assert.match(why(media(), 'hide')!, /the list of looks leaves it out/);
  assert.match(why(media({ lic: 'unknown' }))!, /does not allow copying/);
  assert.match(why(media({ flags: ['prophet-depiction'] }))!, /it is hidden/);
  const closed = (JSON.parse(readFileSync(join(ROOT, 'schema', 'closed-sites.json'), 'utf8')) as { sites: string[][] }).sites[0]![0];
  assert.match(why(media({ page: `https://${closed}/1` }))!, /its host is closed/);
  for (const x of [{ credit: 'American Numismatic Society' }, { x: { said: 'Smithsonian Institution' } }, { src: [{ id: 'source/wikimedia-commons', url: 'https://africa.si.edu/1' }] }]) assert.match(why(media(x))!, /closed holder/);
  const nobody = { facts: [{ k: 'author', v: 'Unknown author', s: 0 }] };
  assert.match(why(media(nobody))!, /names none/);
  assert.match(refusalOf(media({ ...nobody, lic: 'open-attribution' }), () => undefined)!, /names none/);
  assert.equal(why(media({ ...nobody, lic: 'pd' })), undefined, 'the public domain asks for no name');
  assert.deepEqual(pictureOf(media()), { id: 'media/commons-5', titles: ['File:A gate.jpg', 'File:Old name.jpg'], categories: ['Fez'], sets: ['one', 'two'], desc: '', flags: [], pixels: 200000, size: '500x400' });
});

test('a trial takes the pictures that wait for a look, by the same rules', () => {
  const c: Candidate = { id: 'media/commons-7', set: 'one', sets: ['one'], title: 'A gate', names: ['File:A gate.jpg'], cats: ['Fez'], desc: '', place: 'home', flags: [], lic: 'cc-by-sa', author: 'A. Person', ow: 10, oh: 20 };
  assert.deepEqual(candidateOf(c), { id: c.id, titles: ['File:A gate.jpg'], categories: ['Fez'], sets: ['one'], desc: '', flags: [], pixels: 200, size: '10x20' });
  for (const [x, says] of [[{ drop: 'a reason' }, /after a look: a reason/], [{ flags: ['prophet-depiction'] }, /hidden/], [{ place: 'elsewhere', elsewhere: 'spain' }, /elsewhere \("spain"\)/], [{ author: 'Unknown author' }, /names none/], [{ desc: 'Courtesy of the American Numismatic\nSociety' }, /closed holder/], [{ author: undefined }, /names none/]] as const) {
    const got = candidateOf({ ...c, ...x } as Candidate);
    assert.match('why' in got ? got.why : 'taken', says);
  }
  assert.deepEqual(parseArgs(['--trial', 'one', 'two', '--most', '3', '--total', '3000', '--first', 'place/a', '--first', 'place/b']), { trial: ['one', 'two'], most: 3, total: 3000, first: ['place/a', 'place/b'] });
  assert.deepEqual(parseArgs([]), { trial: null, most: 3, total: 3000, first: [] }, 'the numbers of order 11; a larger one is for the caller to name');
  for (const bad of [['--most'], ['--most', '0'], ['--most', '13'], ['--total', 'x'], ['--trail'], ['one'], ['--trial', '../x']]) assert.throws(() => parseArgs(bad), Error, bad.join(' '));
});

test('the link files: one for each class, sorted; a second run changes nothing, and a class without a link loses its file', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'museum-links-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const links = [{ id: 'place/b', img: ['media/commons-2'], by: ['p18' as const] }, { id: 'place/a', img: ['media/commons-1'], by: ['set' as const] }, { id: 'work/a', img: ['media/commons-3'], by: ['hand' as const] }];
  assert.deepEqual(writeLinks(links, join(dir, 'pictures')), ['place.jsonl', 'work.jsonl']);
  assert.equal(readFileSync(join(dir, 'pictures', 'place.jsonl'), 'utf8'), '{"id":"place/a","img":["media/commons-1"],"by":["set"]}\n{"id":"place/b","img":["media/commons-2"],"by":["p18"]}\n');
  assert.deepEqual(writeLinks(links, join(dir, 'pictures')), []);
  assert.deepEqual(writeLinks(links.slice(0, 2), join(dir, 'pictures')), ['work.jsonl']);
  assert.deepEqual(readdirSync(join(dir, 'pictures')), ['place.jsonl']);
  // A museum without a link has no folder.
  assert.deepEqual(writeLinks([], join(dir, 'none')), []);
  assert.ok(!existsSync(join(dir, 'none')));
});

test('the rows of the sets: a set names one place or monument, and never a time, a subject or a sensitive matter', () => {
  const real = JSON.parse(readFileSync(join(ROOT, 'schema', 'commons-places.json'), 'utf8')) as Places;
  assert.deepEqual(placesProblems(real), []);
  assert.ok(real.sets!.some(([set, id]) => set === 'volubilis' && id === 'place/volubilis'));
  const ids = new Set([...allRecords(['place', 'monument'])].map((r) => r.id));
  for (const [set, id] of real.sets!) assert.ok(ids.has(id), `${set}: ${id} is a record`);
  const faults = (sets: unknown) => placesProblems({ home: ['tangier'], elsewhere: ['lisbon'], sets });
  assert.deepEqual(faults([['bahia-palace', 'monument/bahia-palace']]), []);
  for (const set of ['morocco-1910s', 'historical-images-of-morocco', 'cities-of-morocco-in-art', 'maps-of-the-history-of-morocco', 'synagogues-in-morocco', 'rif-republic', 'hubert-lyautey']) assert.match(faults([[set, 'place/fez']]).join(), /ties nothing/, set);
  assert.match(faults([['a-b', 'place/a'], ['a-b', 'place/b']]).join(), /there twice/);
  for (const bad of [['a-b'], ['a-b', 'person/a'], ['A b', 'place/a'], 'a-b']) assert.match(faults([bad]).join(), /is not a set and the id/);
  assert.match(faults({}).join(), /not a list/);
  // The rows of the categories and files that several records state.
  const rows = (owners: unknown) => placesProblems({ home: ['tangier'], elsewhere: ['lisbon'], owners });
  const row = { cat: 'Imlil', id: 'place/imlil', read: 'a reader', at: '2026-12-26' };
  assert.deepEqual(rows([row, { ...row, cat: undefined, file: 'Imlil.jpg' }].map((r) => JSON.parse(JSON.stringify(r)))), []);
  assert.match(rows([row, { ...row, cat: 'Category:Imlil', id: 'place/b' }]).join(), /is there twice/);
  for (const bad of [{ ...row, read: ' ' }, { ...row, at: 'today' }, { ...row, id: 'imlil' }, { ...row, file: 'x' }, { cat: 'Imlil', id: 'place/imlil' }, null]) assert.match(rows([bad]).join(), /is not a category/);
  assert.match(rows({}).join(), /"owners" is not a list/);
});

test('a picture in two sets is one picture, and keeps the sets that tie', () => {
  const paths = ['images/commons/morocco-1910s/1.jpg', 'images/commons/volubilis/1.jpg', 'images/commons/volubilis/1.json', 'images/commons/volubilis/2.jpg', 'images/esa/volubilis/3.jpg'];
  assert.deepEqual([...tiedSets(paths, ['volubilis'])], [['1', ['volubilis']], ['2', ['volubilis']]]);
});

test('the linker runs after the pictures and after the records that they stand with', () => {
  const { order, steps } = importsFile();
  const at = order.lastIndexOf('pictures');
  assert.ok(at > order.lastIndexOf('commons') && at > order.lastIndexOf('wikidata'));
  assert.deepEqual(steps.pictures!.run, ['node tools/ingest/pictures.ts --most 3 --total 3000']);
  assert.deepEqual(parseArgs(steps.pictures!.run[0]!.split(' ').slice(2)), { trial: null, most: 3, total: 3000, first: [] });
});

test('the picture statement of a person who may be living needs the line of a reader on every record, by whatever tie it comes', () => {
  const alive = target('person/zz', { living: true, p18: ['File:Face.jpg'], commonscat: 'Zz' });
  const face = pic(1, { titles: ['File:Face.jpg'], categories: ['Fez'], sets: ['old-town'], sha: 'a'.repeat(64) });
  const plain = pic(2, { categories: ['Fez', 'Zz'] });
  const run = (pictures: Picture[], o: LinkOptions = {}, added: { id: string; img: string; why: string }[] = [], t: Target[] = [alive, FEZ]) => {
    const r = linkPictures(pictures, t, [], [], [], added, [], { strict: true, ...o });
    return { links: r.links.map((l) => [l.id, l.img]), why: r.refused.filter((x) => x.id !== 'person/zz').map((x) => [x.id, x.img, x.why]), living: Object.fromEntries(r.living) };
  };
  const says = 'it is the picture statement (P18) of person/zz, who may be living, and no line of the review says that a reader judged this picture (`living` in schema/media-review/)';
  const no = [['place/fez', 'media/commons-1', says]];
  // By a category; the other picture of the category is linked.
  assert.deepEqual(run([face, plain]), { links: [['place/fez', ['media/commons-2']]], why: no, living: { 'media/commons-1': ['person/zz'] } });
  // By a set, by the image statement of the place, and by hand.
  assert.deepEqual(run([{ ...face, categories: [] }], { sets: [['old-town', 'place/fez']] }).why, no);
  assert.deepEqual(run([{ ...face, categories: [] }], { owners: [{ file: 'File:Face.jpg', id: 'place/fez', read: 'A Reader', at: '2026-12-26' }] }, [], [alive, { ...FEZ, p18: ['File:Face.jpg'] }]).why, no);
  assert.deepEqual(run([{ ...face, categories: [] }], {}, [{ id: 'place/fez', img: face.id, why: 'x' }]).why, no);
  // Under an older name, and as a second upload of the same bytes: also when only the lists know the file of the statement.
  assert.deepEqual(run([{ ...face, titles: ['File:New name.jpg', 'File:Face.jpg'] }]).why, no);
  assert.deepEqual(run([{ ...face, titles: ['File:Other upload.jpg'] }], { files: [{ id: 'media/commons-9', titles: ['File:Face.jpg'], sha: face.sha }, { id: face.id, titles: ['File:Other upload.jpg'], sha: face.sha }] }).why, no);
  // The line of the reader names the person and the picture.
  assert.deepEqual(run([face], { judged: (person, img) => person === 'person/zz' && img === face.id }).why.filter(([, , w]) => w === says), []);
  assert.deepEqual(run([{ ...face }], { judged: (person) => person === 'person/other' }).why, no);
  // A person who is dead asks for nothing.
  assert.deepEqual(run([face], {}, [], [{ ...alive, living: undefined, p18: ['File:Gone.jpg'] }, FEZ]).links, [['place/fez', ['media/commons-1']]]);
});
