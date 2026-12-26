// Which files of the media index may go to the public bucket: the records and the list of looks decide (tools/media/lib/withheld.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { MediaReview } from '../tools/ingest/lib/media-review.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { dataFiles } from '../site/lib/licence.ts';
import type { R, Store } from '../site/lib/store.ts';
import { readUploadRule } from '../tools/deploy/lib/uploadable.ts';
import { readIndex } from '../tools/media/lib/pack-index.ts';
import { baseOf, mediaIdOfKey } from '../tools/media/lib/published.ts';
import { hiddenPictures, openRecords, uploadRule } from '../tools/media/lib/withheld.ts';

const LICENCES = { cc0: { copy: true }, nc: { copy: false } };
const rec = (id: string, more: Partial<Rec> = {}): Rec => ({ id, kind: 'thing', label: id, src: [{ id: 'source/test' }], prov: { by: 'test', v: 1 }, ...more });
const pic = (n: string, more: Partial<Rec> = {}) => rec(`media/test-${n}`, { kind: 'image', lic: 'cc0', file: { base: `test/${n}`, w: [400], ow: 400, oh: 300, fmt: 'avif' }, ...more });

const RECS = [
  pic('open'), pic('closed', { lic: 'nc' }), pic('bare', { lic: undefined }), pic('unseen'), pic('left'),
  pic('hidden', { flags: ['prophet-depiction'], file: undefined, x: { base: 'test/hidden' } }),
  pic('kept', { flags: ['prophet-depiction'] }),
  pic('remains', { flags: ['human-remains'] }), pic('bones'), pic('listed'),
  pic('named'), pic('depicts', { rel: [['depicts', 'person/figure']] }), pic('icon', { rel: [['depicts', 'object/icon']] }), pic('gone', { rel: [['depicts', 'object/gone']] }),
  pic('lamp', { rel: [['depicts', 'object/lamp']] }),
  rec('person/figure', { flags: ['no-depiction'], img: ['media/test-named'] }), rec('object/icon', { flags: ['prophet-depiction'] }),
  rec('object/lamp', { flags: ['contested'], img: ['media/test-lamp', 'media/test-open'] }),
  rec('media/test-film', { kind: 'film', lic: 'cc0', play: { key: 'film/a.mp4', n: 5 } }),
];
const line = (n: string, say: 'ok' | 'veil' | 'hide' = 'ok') => ({ id: `media/test-${n}`, shows: 'A picture made up for the test.', say, ...(say === 'ok' ? {} : { why: 'a reason' }) });
const review = new MediaReview({ 'test.json': {
  about: 'A list made up for the test.', looked: [], clear: [], drop: [{ id: 'object/gone', why: 'a reason' }],
  flag: [{ id: 'media/test-listed', flag: 'prophet-depiction', why: 'a reason' }],
  pictures: [...['open', 'closed', 'bare', 'kept', 'listed', 'named', 'depicts', 'icon', 'gone', 'lamp', 'film'].map((n) => line(n)), line('remains', 'veil'), line('bones', 'veil'), line('left', 'hide')],
} });
const why = uploadRule(RECS, LICENCES, review);

test('a file goes up when a record names it, its licence allows copying, a person looked at it and nothing withholds it', () => {
  for (const k of ['test/open-400.avif', 'share/test/open.jpg', 'test/lamp-400.avif', 'share/test/lamp.jpg', 'test/remains-400.avif', 'test/remains-veil.avif', 'film/a.mp4']) assert.equal(why(k), undefined, k);
});

test('every other file stays out, and the reason names the record', () => {
  for (const [k, says] of [
    ['test/hidden-400.avif', /^media\/test-hidden: .*prophet-depiction/], ['test/kept-400.avif', /^media\/test-kept: .*prophet-depiction/], ['share/test/kept.jpg', /prophet-depiction/],
    ['test/closed-400.avif', /^media\/test-closed: the licence class "nc" does not allow copying/], ['test/bare-400.avif', /the licence class "" does not allow copying/],
    ['test/unseen-400.avif', /no person has looked at it/], ['test/left-400.avif', /the list of looks leaves it out/], ['test/gone-400.avif', /the list of looks leaves out object\/gone/],
    // The record lost a flag that the list gives: it is run again before anything goes up.
    ['test/bones-400.avif', /gives it the flag human-remains and the record does not carry it/], ['test/listed-400.avif', /gives it the flag prophet-depiction/],
    // The picture carries no flag, and the record that it stands with does.
    ['test/named-400.avif', /it is a picture of person\/figure, which carries the flag no-depiction/], ['test/depicts-400.avif', /person\/figure/], ['test/icon-400.avif', /object\/icon, which carries the flag prophet-depiction/],
    ['share/test/remains.jpg', /^media\/test-remains: a picture of human remains has no preview card/], ['test/open-960.avif', /publishes no file of this name/],
    ['test/unknown-400.avif', /no media record names it/], ['share/test/unknown.jpg', /no media record names it/], ['constructor', /no media record names it/],
  ] as const) assert.match(why(k) ?? 'allowed', says, k);
});

test('a picture that the review hides has no record, and its files are withheld by the list of looks alone', () => {
  const none = uploadRule([], LICENCES, review);
  for (const k of ['test/left-400.avif', 'test/left-veil.avif', 'share/test/left.jpg']) assert.match(none(k) ?? 'allowed', /^media\/test-left: the list of looks leaves it out/, k);
  assert.match(none('test/listed-400.avif') ?? 'allowed', /^media\/test-listed: the list of looks gives it the flag prophet-depiction/);
  // A stray card of human remains, whose record is gone.
  assert.match(none('share/test/remains.jpg') ?? 'allowed', /^media\/test-remains: a picture of human remains has no preview card/);
  // A picture that was let through and left the museum is not withheld.
  assert.equal(none('test/open-400.avif'), 'no media record names it');
  assert.equal(none('test/remains-400.avif'), 'no media record names it');
});

test('the name of a file gives the id of its picture, for every picture of this museum', () => {
  let seen = 0;
  for (const m of allRecords()) {
    const base = baseOf(m);
    if (!m.id.startsWith('media/') || !base) continue;
    assert.equal(mediaIdOfKey(`${base}-960.avif`), m.id);
    assert.equal(mediaIdOfKey(`share/${base}.jpg`), m.id);
    seen++;
  }
  assert.ok(seen > 0);
  // Every picture that the review of this museum hides is withheld, whatever width a file of it has.
  const rule = readUploadRule();
  const review = MediaReview.load();
  const hidden = review.lined().filter((id) => review.lineOf(id)!.say === 'hide');
  assert.ok(hidden.length > 0);
  for (const id of hidden) {
    const base = id.slice('media/'.length).replace('-', '/');
    for (const k of [`${base}-400.avif`, `${base}-1500.webp`, `share/${base}.jpg`]) assert.match(rule(k) ?? 'allowed', new RegExp(`^${id}: `), k);
  }
});

test('where two records name one file, the one that withholds it wins, in either order', () => {
  const two = [pic('open'), { ...pic('open'), id: 'media/test-kept', flags: ['prophet-depiction'] }];
  for (const records of [two, [...two].reverse()]) assert.match(uploadRule(records, LICENCES, review)('test/open-400.avif') ?? 'allowed', /media\/test-kept/);
});

test('the rule counts the picture links beside the records: a flagged record withholds a picture that only a link gives it', () => {
  const of = (...img: string[]) => ({ id: 'person/linked', img, by: [], file: 'derived/pictures/person.jsonl', line: 1 });
  const rule = (links: ReturnType<typeof of>[], flags: string[]) => readUploadRule({ records: [pic('open'), pic('lamp'), rec('person/linked', { flags, img: ['media/test-lamp'] })], links, licences: LICENCES, review });
  // The record alone names the lamp. The other picture stands with it by a link only.
  assert.equal(rule([], ['no-depiction'])('test/open-400.avif'), undefined);
  assert.match(rule([of('media/test-open')], ['no-depiction'])('test/open-400.avif') ?? 'allowed', /it is a picture of person\/linked, which carries the flag no-depiction/);
  // The link does not take the place of the record's own pictures.
  assert.match(rule([of('media/test-open')], ['no-depiction'])('test/lamp-400.avif') ?? 'allowed', /person\/linked/);
  assert.equal(rule([of('media/test-open')], [])('test/open-400.avif'), undefined);
});

test('the rule on the records of this museum: every file of the index in git may go up, and an unknown one may not', () => {
  const rule = readUploadRule();
  const { lines } = readIndex();
  assert.ok(lines.length > 0);
  assert.deepEqual(lines.map((l) => [l.k, rule(l.k)]).filter(([, no]) => no), []);
  assert.equal(rule('test/open-400.avif'), 'no media record names it');
});

test('the open data: no line for a hidden picture, and no other line names it', () => {
  const rec = (id: string, more: object = {}) => ({ id, kind: 'thing', label: id, src: [{ id: 'source/a' }], prov: { by: 'test', v: 1 }, ...more });
  const pic = (n: string, more: object = {}) => rec(`media/test-${n}`, { lic: 'cc0', file: { base: `test/${n}`, w: [400], fmt: 'avif' }, ...more });
  const recs = [
    rec('person/figure', { flags: ['no-depiction'], img: ['media/test-named'], desc: 'A text that stays.' }),
    rec('object/page', { img: ['media/test-hidden', 'media/test-seen'], rel: [['made_in', 'place/a'], ['shown_in', 'media/test-hidden']], x: { still: '/media/test/hidden-400.avif', note: 'kept' },
      facts: [{ k: 'picture', v: 'File:A_made_up_scene.jpg', s: 0 }, { k: 'near', v: 'test/hidden-valley', s: 0 }] }),
    pic('named'), pic('seen'), pic('depicts', { rel: [['depicts', 'person/figure']] }), pic('remains', { flags: ['human-remains'] }),
    pic('hidden', { flags: ['prophet-depiction'], file: undefined, x: { base: 'test/hidden' }, src: [{ id: 'source/commons', loc: 'File:A made up scene.jpg' }] }),
  ] as unknown as Rec[];
  const hidden = hiddenPictures(recs);
  assert.deepEqual([...hidden.keys()].sort(), ['media/test-depicts', 'media/test-hidden', 'media/test-named']);
  const open = openRecords(recs);
  assert.equal(open(recs.find((r) => r.id === 'media/test-hidden')!), undefined);
  const page = open(recs[1]!)!;
  assert.deepEqual(page, { ...recs[1], img: ['media/test-seen'], rel: [['made_in', 'place/a']], x: { note: 'kept' }, facts: [{ k: 'near', v: 'test/hidden-valley', s: 0 }] });
  const figure = open(recs[0]!)!;
  assert.deepEqual([figure.desc, 'img' in figure], ['A text that stays.', false]);
  // A record that names none is the same object: its line is written as it stands in data/.
  const seen = recs.find((r) => r.id === 'media/test-seen')!;
  assert.equal(open(seen), seen);
  // The files of the open data: the ids, and so the numbers beside them.
  const byId = new Map(recs.map((r) => [r.id, r as unknown as R]));
  const store = { byId, byClass: new Map([['media', [...byId.values()].filter((r) => r.id.startsWith('media/'))]]), schema: { licences: {} } } as unknown as Store;
  assert.deepEqual([...dataFiles(store)[0]!.ids].sort(), ['media/test-remains', 'media/test-seen']);
});
