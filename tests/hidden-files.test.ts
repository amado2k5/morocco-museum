// What is hidden is one list (`hiddenRule`, tools/media/lib/withheld.ts). Three tools read it: the upload, the list of the files
// in the work folder, and the list of the files in the bucket.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { readHiddenRule } from '../tools/deploy/lib/uploadable.ts';
import { MediaReview } from '../tools/ingest/lib/media-review.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { hiddenFiles, removeHidden } from '../tools/media/hidden-files.ts';
import { hiddenRule, uploadRule } from '../tools/media/lib/withheld.ts';

const pic = (id: string, base: string, more: object = {}) => ({ id: `media/${id}`, kind: 'image', label: id, lic: 'cc0', file: { base, w: [400], fmt: 'avif' }, src: [], prov: { by: 'test', v: 1 }, ...more }) as unknown as Rec;
const RECS = [
  pic('commons-1', 'commons/1', { flags: ['prophet-depiction'], file: undefined, x: { base: 'commons/1' } }), pic('commons-3', 'commons/3'),
  pic('met-4', 'met/4', { flags: ['prophet-depiction'], file: undefined, x: { base: 'met/4' } }), pic('met-5', 'met/5'),
  pic('berlin-6', 'berlin/6', { rel: [['depicts', 'object/dropped']] }), pic('nga-7', 'nga/7'), pic('met-8', 'met/8', { flags: ['human-remains'] }),
  { id: 'person/never', kind: 'x', label: 'x', flags: ['no-depiction'], img: ['media/nga-7'], src: [], prov: { by: 'test', v: 1 } } as unknown as Rec,
  pic('test-film', 'test/still', { kind: 'film', flags: ['prophet-depiction'], play: { key: 'film/a.mp4', n: 5 } }),
];
const say = (id: string, s: 'ok' | 'veil' | 'hide' = 'ok') => ({ id: `media/${id}`, shows: 'A picture made up for the test.', say: s, ...(s === 'ok' ? {} : { why: 'a reason' }) });
const review = new MediaReview({
  'commons.json': { about: 'a', looked: [], clear: [], flag: [{ id: 'media/commons-10', flag: 'prophet-depiction', why: 'a reason' }], drop: [{ id: 'media/commons-9', why: 'a reason' }], pictures: [say('commons-3')] },
  'met.json': { about: 'a', looked: [], clear: [], flag: [], drop: [{ id: 'object/dropped', why: 'a reason' }], pictures: [say('met-5'), say('met-8', 'veil'), say('met-11', 'hide'), say('berlin-6'), say('nga-7')] },
});
const HIDDEN = ['berlin/6-400.avif', 'commons/1-400.avif', 'commons/10-veil.avif', 'commons/9-960.avif', 'film/a.mp4', 'met/11-400.avif', 'met/4-400.avif', 'nga/7-400.avif',
  'share/commons/9.jpg', 'share/met/11.jpg', 'share/met/8.jpg', 'share/nga/7.jpg', 'test/still-400.avif'];
// A shown picture, the notice of human remains, a file without a record (a set that waits for its look), and what is no picture at all.
const SHOWN = ['commons/3-400.avif', 'met/5-400.avif', 'met/8-400.avif', 'met/8-veil.avif', 'share/met/5.jpg', 'walters/77-400.avif', '.DS_Store'];

function folder(t: { after(f: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'museum-hidden-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('the files of hidden pictures are found for every source, pictures and cards, and nothing else is removed', (t) => {
  const dir = folder(t);
  for (const k of [...HIDDEN, ...SHOWN]) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), 'x'); }
  const found = hiddenFiles(dir, hiddenRule(RECS, review));
  assert.deepEqual(found.map((f) => f.k), HIDDEN);
  for (const f of found) assert.match(f.why, /^media\/[a-z]+-[a-z0-9]+: ./, f.k);
  assert.ok(existsSync(join(dir, HIDDEN[0]!)), 'the list alone removes nothing');
  removeHidden(dir, found);
  assert.deepEqual([...HIDDEN, ...SHOWN].filter((k) => existsSync(join(dir, k))), SHOWN);
  assert.deepEqual(hiddenFiles(join(dir, 'none'), hiddenRule(RECS, review)), []);
});

// The third reader, the list of the bucket, is held in tests/deploy/hidden-media.test.js.
test('the upload and the list of what is hidden agree, with the same reason', () => {
  const hidden = hiddenRule(RECS, review);
  const may = uploadRule(RECS, { cc0: { copy: true } }, review);
  for (const k of HIDDEN) assert.equal(may(k), hidden(k), k);
  for (const k of SHOWN.slice(0, 5)) assert.deepEqual([hidden(k), may(k)], [undefined, undefined], k);
});

test('the museum itself: every picture that the review hides is on the list, of every source of the review', () => {
  const why = readHiddenRule();
  const all = MediaReview.load();
  const gone = all.lined().filter((id) => all.lineOf(id)!.say === 'hide');
  assert.ok(gone.length > 0);
  for (const id of gone) for (const k of [`${id.slice(6).replace('-', '/')}-400.avif`, `share/${id.slice(6).replace('-', '/')}.jpg`]) assert.match(why(k) ?? 'shown', new RegExp(`^${id}: the list of looks leaves it out`), k);
  for (const id of all.lined().filter((i) => all.lineOf(i)!.say === 'ok')) assert.equal(why(`${id.slice(6).replace('-', '/')}-400.avif`), undefined, id);
});
