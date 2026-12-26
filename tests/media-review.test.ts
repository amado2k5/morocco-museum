// The picture review list: its shape, and how its entries change the flags that the words gave.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { cardOf, packKeys } from '../tools/media/lib/published.ts';
import { uploadRule } from '../tools/media/lib/withheld.ts';
import { printLines } from '../tools/media/review-prints.ts';
import { MediaReview, REVIEW_DIR, reviewShapeProblems, setOfMedia, sourceOfId, type PictureLine, type ReviewFile, type WaitEntry } from '../tools/ingest/lib/media-review.ts';

const file = (more: Record<string, unknown> = {}) => ({
  about: 'What the looking decided for the pictures of a test museum.',
  looked: [{ set: 'test', pictures: 3, how: 'every picture at 400 px', at: '2026-12-24' }],
  flag: [], clear: [], drop: [], ...more,
});

test('a file with exactly the five keys and well-formed entries has no problem', () => {
  assert.deepEqual(reviewShapeProblems('test.json', file({
    flag: [{ id: 'media/test-1', flag: 'prophet-depiction', why: 'two men with a staff before a king' }],
    clear: [{ id: 'object/test-2', flag: 'human-remains', why: 'a closed jar' }],
    drop: [{ id: 'object/test-3', why: 'not of Egypt: Cairo, Illinois' }],
  })), []);
});

test('a file with a wrong shape is refused, and the message says where', () => {
  assert.match(reviewShapeProblems('t.json', [])[0], /is not an object/);
  assert.match(reviewShapeProblems('t.json', { ...file(), extra: 1 })[0], /the keys must be about, looked, flag, clear and drop/);
  assert.match(reviewShapeProblems('t.json', file({ flag: {} }))[0], /"flag" must be a list/);
  assert.match(reviewShapeProblems('t.json', file({ flag: [{ id: 'media/test-1', flag: 'nudity', why: 'x' }] }))[0], /flag\[0\]: the flag must be one of/);
  assert.match(reviewShapeProblems('t.json', file({ flag: [{ id: 'test-1', flag: 'human-remains', why: 'x' }] }))[0], /is not the id of a picture or of an object/);
  assert.match(reviewShapeProblems('t.json', file({ clear: [{ id: 'media/test-1', flag: 'human-remains', why: ' ' }] }))[0], /"why" must give the reason/);
  assert.match(reviewShapeProblems('t.json', file({ drop: [{ id: 'place/test-1', why: 'x' }] }))[0], /is not the id of a picture or of an object/);
  assert.match(reviewShapeProblems('t.json', file({ drop: [{ id: 'object/test-1', why: 'x', flag: 'human-remains' }] }))[0], /the keys must be id and why/);
  assert.match(reviewShapeProblems('t.json', file({ looked: [{ set: 'test', pictures: '3', how: 'x', at: '2026-12-24' }] }))[0], /"pictures" must be a whole number/);
  assert.match(reviewShapeProblems('t.json', file({ looked: [{ set: 'test', pictures: 3, how: 'x', at: 'today' }] }))[0], /"at" must be a day/);
  assert.throws(() => new MediaReview({ 't.json': file({ flag: 1 }) }), /The picture review list is not usable/);
});

test('two entries that disagree, or the same entry twice, are refused', () => {
  const twice = { id: 'media/test-1', flag: 'human-remains', why: 'a skull' };
  assert.throws(() => new MediaReview({ 'a.json': file({ flag: [twice] }), 'b.json': file({ flag: [twice] }) }), /b\.json: media\/test-1 with human-remains is in the list twice/);
  assert.throws(() => new MediaReview({ 'a.json': file({ flag: [twice], clear: [twice] }) }), /is in the list twice/);
  assert.throws(() => new MediaReview({ 'a.json': file({ flag: [twice], drop: [{ id: 'media/test-1', why: 'x' }] }) }), /is dropped and has a flag entry/);
});

test('an entry adds a flag that the words did not give and takes away one that they gave wrongly', () => {
  const r = new MediaReview({ 'a.json': file({
    flag: [{ id: 'media/test-1', flag: 'prophet-depiction', why: 'a figure of Moses' }],
    clear: [{ id: 'media/test-2', flag: 'human-remains', why: 'a closed jar' }],
  }) });
  assert.deepEqual(r.apply('media/test-1', []), ['prophet-depiction']);
  assert.deepEqual(r.apply('media/test-1', ['human-remains']), ['human-remains', 'prophet-depiction']);
  assert.deepEqual(r.apply('media/test-2', ['human-remains', 'prophet-depiction']), ['prophet-depiction']);
  assert.deepEqual(r.apply('media/test-3', ['human-remains']), ['human-remains']);
});

test('one flagged picture of an object is hidden and the object keeps its other pictures', () => {
  const r = new MediaReview({ 'a.json': file({ flag: [{ id: 'media/test-b', flag: 'prophet-depiction', why: 'the Virgin with the Child' }] }) });
  const got = r.flagsOf('object/test-1', [], ['media/test-a', 'media/test-b']);
  assert.deepEqual(got.object, []);
  assert.deepEqual(got.media.get('media/test-a'), []);
  assert.deepEqual(got.media.get('media/test-b'), ['prophet-depiction']);
});

test('an object whose every picture is flagged carries the flag itself, so its page gives the notice', () => {
  const r = new MediaReview({ 'a.json': file({ flag: [
    { id: 'media/test-a', flag: 'prophet-depiction', why: 'a crucifix with the figure' },
    { id: 'media/test-b', flag: 'prophet-depiction', why: 'the same' },
  ] }) });
  assert.deepEqual(r.flagsOf('object/test-1', [], ['media/test-a', 'media/test-b']).object, ['prophet-depiction']);
});

test('an entry for an object holds for all its pictures; an entry for a picture is read after it', () => {
  const r = new MediaReview({ 'a.json': file({
    flag: [{ id: 'media/test-b', flag: 'prophet-depiction', why: 'this plate shows Joseph' }, { id: 'object/test-2', flag: 'human-remains', why: 'an open coffin with the body' }],
    clear: [{ id: 'object/test-1', flag: 'prophet-depiction', why: 'calligraphy; no figure' }],
  }) });
  const one = r.flagsOf('object/test-1', ['prophet-depiction'], ['media/test-a', 'media/test-b']);
  assert.deepEqual(one.object, []);
  assert.deepEqual(one.media.get('media/test-a'), []);
  assert.deepEqual(one.media.get('media/test-b'), ['prophet-depiction']);
  const two = r.flagsOf('object/test-2', [], ['media/test-c']);
  assert.deepEqual(two.object, ['human-remains']);
  assert.deepEqual(two.media.get('media/test-c'), ['human-remains']);
});

test('a flag of the words stays where the list says nothing, with and without pictures', () => {
  const r = new MediaReview({ 'a.json': file() });
  assert.deepEqual(r.flagsOf('object/test-1', ['prophet-depiction'], []).object, ['prophet-depiction']);
  const got = r.flagsOf('object/test-1', ['prophet-depiction', 'human-remains'], ['media/test-a']);
  assert.deepEqual(got.object, ['human-remains', 'prophet-depiction']);
  assert.deepEqual(got.media.get('media/test-a'), ['human-remains', 'prophet-depiction']);
});

test('a cleared picture of an object flagged by its words is shown, and the object no longer carries the flag', () => {
  const r = new MediaReview({ 'a.json': file({ clear: [{ id: 'media/test-a', flag: 'prophet-depiction', why: 'the title page; no figure' }] }) });
  const got = r.flagsOf('object/test-1', ['prophet-depiction'], ['media/test-a', 'media/test-b']);
  assert.deepEqual(got.object, []);
  assert.deepEqual(got.media.get('media/test-a'), []);
  assert.deepEqual(got.media.get('media/test-b'), ['prophet-depiction']);
});

test('a veil on a picture is also on its object; a cleared veil of one picture leaves the words of the object', () => {
  const r = new MediaReview({ 'a.json': file({
    flag: [{ id: 'media/test-a', flag: 'human-remains', why: 'an unwrapped body' }],
    clear: [{ id: 'media/test-c', flag: 'human-remains', why: 'a closed jar; nothing of what it holds is seen' }],
  }) });
  assert.deepEqual(r.flagsOf('object/test-1', [], ['media/test-a', 'media/test-b']).object, ['human-remains']);
  const jar = r.flagsOf('object/test-2', ['human-remains'], ['media/test-c']);
  assert.deepEqual(jar.object, ['human-remains']);
  assert.deepEqual(jar.media.get('media/test-c'), []);
});

test('a dropped record is named with its reason, and the list knows which entries no run has met', () => {
  const r = new MediaReview({ 'a.json': file({
    flag: [{ id: 'media/test-9', flag: 'human-remains', why: 'a skull' }],
    drop: [{ id: 'object/test-3', why: 'not of Egypt: Cairo, Illinois' }, { id: 'object/other-1', why: 'a tarot pack' }],
  }) });
  assert.equal(r.dropped('object/test-4'), undefined);
  assert.deepEqual(r.unused('test').map((e) => `${e.list} ${e.id}`), ['flag media/test-9', 'drop object/test-3']);
  assert.equal(r.dropped('object/test-3'), 'not of Egypt: Cairo, Illinois');
  r.flagsOf('object/test-8', [], ['media/test-9']);
  assert.deepEqual(r.unused('test'), []);
  assert.deepEqual(r.unused('other').map((e) => e.id), ['object/other-1']);
});

test('the set of a picture is its Commons set, or its source', () => {
  assert.equal(sourceOfId('media/wellcome-geu4yk68'), 'wellcome');
  assert.equal(sourceOfId('object/met-547758'), 'met');
  assert.equal(setOfMedia({ id: 'media/met-547758' }), 'met');
  assert.equal(setOfMedia({ id: 'media/commons-101245566', x: { set: 'prisse-d-avesnes' } }), 'prisse-d-avesnes');
  const r = new MediaReview({ 'a.json': file(), 'b.json': file({ looked: [{ set: 'test', pictures: 4, how: 'by its words only', at: '2026-12-24' }, { set: 'other', pictures: 1, how: 'x', at: '2026-12-24' }] }) });
  assert.deepEqual([...r.lookedSets()], [['test', 7], ['other', 1]]);
});

test('a line for each picture: ok, veil for human remains, hide for a picture that gets no record', () => {
  const file = (pictures: unknown[]) => ({ about: 'A test.', looked: [{ set: 'test', pictures: 3, how: 'at 960 px', at: '2026-12-26' }], flag: [], clear: [], drop: [], pictures });
  const r = new MediaReview({ 'test.json': file([
    { id: 'media/test-1', shows: 'A bowl.', say: 'ok' },
    { id: 'media/test-2', shows: 'A skull.', say: 'veil', why: 'a skull of a person' },
    { id: 'media/test-3', shows: 'A page of a manuscript.', say: 'hide', why: 'the text is not shown' },
  ]) });
  assert.equal(r.lineOf('media/test-1')?.say, 'ok');
  assert.equal(r.lineOf('media/test-9'), undefined);
  assert.deepEqual(r.apply('media/test-1', []), []);
  assert.deepEqual(r.apply('media/test-2', []), ['human-remains']);
  assert.equal(r.dropped('media/test-3'), 'the text is not shown');
  assert.ok(r.linedSets.has('test'));
  const wrong = (line: unknown) => reviewShapeProblems('test.json', file([line])).length;
  assert.equal(wrong({ id: 'media/test-1', shows: 'A bowl.', say: 'ok' }), 0);
  assert.equal(wrong({ id: 'media/test-1', shows: 'A bowl.', say: 'hide' }), 1);
  assert.equal(wrong({ id: 'media/test-1', shows: '', say: 'ok' }), 1);
  assert.equal(wrong({ id: 'object/test-1', shows: 'A bowl.', say: 'ok' }), 1);
  assert.equal(wrong({ id: 'media/test-1', shows: 'A bowl.', say: 'yes', why: 'x' }), 1);
  assert.throws(() => new MediaReview({ 'test.json': file([{ id: 'media/test-1', shows: 'A.', say: 'ok' }, { id: 'media/test-1', shows: 'B.', say: 'ok' }]) }), /twice/);
});

test('an object whose id does not name its source belongs to the file that names it', () => {
  const r = new MediaReview({ 'test.json': { about: 'A test.', looked: [], flag: [], clear: [], drop: [{ id: 'object/burnus', why: 'a reason' }] } });
  assert.deepEqual(r.unused('test').map((e) => e.id), ['object/burnus']);
  assert.deepEqual(r.unused('burnus').length, 1);
});

test('a line holds for the file that was looked at: other bytes are not reviewed, and a hidden picture stays hidden', () => {
  const [a, b] = ['a'.repeat(64), 'b'.repeat(64)];
  const lines = [{ id: 'media/test-1', shows: 'A bowl.', say: 'ok', sha256: a }, { id: 'media/test-2', shows: 'A page.', say: 'hide', why: 'x', sha256: a }, { id: 'media/test-3', shows: 'A skull.', say: 'veil', why: 'x', sha256: a }];
  const r = new MediaReview({ 'test.json': file({ pictures: lines }) });
  assert.deepEqual([r.lineOf('media/test-1', a)?.say, r.lineOf('media/test-1', b), r.lineOf('media/test-3', b), r.lineOf('media/test-2', b)?.say], ['ok', undefined, undefined, 'hide']);
  const rec = (sha256: string) => ({ id: 'media/test-1', file: { base: 'test/1', w: [400], ow: 500, oh: 400, fmt: 'avif' }, lic: 'pd', x: { sha256 } }) as never;
  assert.equal(packKeys(rec(a), r).length, 2);
  assert.deepEqual([packKeys(rec(b), r), cardOf(rec(b), r)], [[], 'no line']);
  assert.equal(uploadRule([rec(a)], { pd: { copy: true } }, r)('test/1-400.avif'), undefined);
  assert.match(uploadRule([rec(b)], { pd: { copy: true } }, r)('test/1-400.avif')!, /its file has changed since a person looked at it/);
  assert.match(reviewShapeProblems('test.json', file({ pictures: [{ ...lines[0], sha256: 'x' }] })).join(), /is not a fingerprint/);
});

test('the tool writes a fingerprint from the file, never over one that differs, and lists a file that is not there', () => {
  const [a, b] = ['a'.repeat(64), 'b'.repeat(64)];
  const f = file({ pictures: [1, 2, 3, 4, 5].map((n) => ({ id: `media/test-${n}`, shows: 'A.', say: 'ok', ...(n === 2 ? { sha256: a } : n === 3 ? { sha256: b } : {}) })) }) as unknown as ReviewFile;
  const got = printLines(f, (id) => (id === 'media/test-4' ? undefined : a), (id) => (id === 'media/test-5' ? b : undefined));
  assert.deepEqual([got.written, got.same, got.missing, got.changed.map((c) => c.id)], [['media/test-1'], ['media/test-2'], ['media/test-4'], ['media/test-3', 'media/test-5']]);
  assert.deepEqual(f.pictures!.map((l) => l.sha256), [a, a, b, undefined, undefined]);
  // After a new look the line takes the file of today.
  assert.deepEqual(printLines(f, () => a, () => undefined, new Set(['media/test-3'])).written, ['media/test-3', 'media/test-4', 'media/test-5']);
});

const LINE = { id: 'media/test-1', shows: 'A tile with writing.', say: 'hide', why: 'for a reader of Arabic: the holder does not say what the writing is' };
const WAIT = { id: 'media/test-1', since: '2026-12-26' };
const READ = { by: 'A Reader', at: '2027-01-02', says: 'the name of the maker' };

test('a picture that waits for a reader of Arabic is never shown until a line of the reader releases it', () => {
  const make = (waits: unknown[], lines: unknown[]) => new MediaReview({ 't.json': file({ waits, pictures: lines }) });
  const ok = { id: LINE.id, shows: LINE.shows, say: 'ok' };
  assert.equal(make([WAIT], [LINE]).dropped(LINE.id), LINE.why);
  assert.throws(() => make([WAIT], [ok]), /media\/test-1: waits for a reader of Arabic, so its line says "hide" until a reader has read it/);
  assert.throws(() => make([WAIT], [{ ...LINE, say: 'veil' }]), /waits for a reader of Arabic/);
  assert.throws(() => make([WAIT], []), /waits for a reader of Arabic/);
  // A line that says that it waits, and stands not under `waits`, would not be held.
  assert.throws(() => make([], [LINE]), /media\/test-1: its reason says that it waits for a reader of Arabic; it needs a row under "waits"/);
  // The reader releases it; without a name, a day and what was read there is no release.
  assert.equal(make([{ ...WAIT, read: READ }], [ok]).lineOf(LINE.id)?.say, 'ok');
  for (const k of ['by', 'at', 'says']) assert.throws(() => make([{ ...WAIT, read: { ...READ, [k]: '' } }], [ok]), /waits\[0\]/, k);
  // The reader is a person.
  assert.throws(() => make([{ ...WAIT, read: { ...READ, by: 'Claude Opus' } }], [ok]), /waits\[0\]: "by" names a person who reads Arabic/);
});

test('the four pictures of the Met that wait: `ok` in the list of today makes the whole list unusable, so no pack is made', () => {
  const met = (): ReviewFile => JSON.parse(readFileSync(join(REVIEW_DIR, 'met.json'), 'utf8'));
  for (const n of ['31753', '141592', '446880', '453659']) {
    const id = `media/met-${n}`, data = met();
    const row = data.waits?.find((w: WaitEntry) => w.id === id);
    assert.ok(row, `${id} stands under "waits"`);
    if (row.read) continue;
    data.pictures = data.pictures!.map((l): PictureLine => (l.id === id ? { id, shows: l.shows, say: 'ok' } : l));
    assert.throws(() => new MediaReview({ 'met.json': data }), new RegExp(`${id}: waits for a reader of Arabic`));
  }
});

test('the judgement of a reader on a picture of a person who may be living holds for that person and for those bytes', () => {
  const living = { id: 'person/a', by: 'A Reader', at: '2026-12-26', says: 'a singer on a stage' };
  const row = { id: 'media/test-1', shows: 'A singer.', say: 'ok', sha256: 'a'.repeat(64), living };
  const r = new MediaReview({ 't.json': file({ pictures: [row] }) });
  assert.deepEqual([r.judged('person/a', 'media/test-1', 'a'.repeat(64)), r.judged('person/b', 'media/test-1', 'a'.repeat(64)), r.judged('person/a', 'media/test-1', 'b'.repeat(64)), r.judged('person/a', 'media/test-2')], [true, false, false, false]);
  const faults = (x: object) => reviewShapeProblems('t.json', file({ pictures: [{ ...row, ...x }] })).join();
  assert.equal(faults({}), '');
  for (const bad of [{ ...living, by: ' ' }, { ...living, at: 'today' }, { ...living, says: '' }, { ...living, id: 'place/a' }, { id: 'person/a' }, null]) assert.match(faults({ living: bad }), /"living" must be/, JSON.stringify(bad));
  assert.match(faults({ say: 'hide', why: 'x' }), /a hidden picture is given to nobody/);
});
