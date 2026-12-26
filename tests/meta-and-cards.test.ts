// What the build writes beside the pages (site/lib/meta.ts), and the preview card of a film (site/templates/av.ts).
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { emitMeta } from '../site/lib/meta.ts';
import { Out } from '../site/lib/out.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { AV_URL, avPages, pieceUrl } from '../site/templates/av.ts';

function folder(t: { after(f: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'museum-meta-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const INFO = { counts: {}, timings: [], pages: 1 };

test('an address under "pages" of the list of former addresses is a row of the redirect table', (t) => {
  const dir = folder(t);
  emitMeta(load(), new Out(dir), INFO, { former: {}, gone: { 'place/left-the-museum': 'A reason.' }, pages: { '/an-old-list/': '/land/' } });
  const table = JSON.parse(readFileSync(join(dir, '_meta', 'redirects.json'), 'utf8')) as { map: Record<string, string>; gone: string[] };
  assert.equal(table.map['/an-old-list/'], '/land/');
  assert.deepEqual(table.gone, ['/place/left-the-museum/']);
});

test('the files of the open data name no hidden picture', (t) => {
  const store = load();
  const lines = (dir: string, cls: string) => gunzipSync(readFileSync(join(dir, 'data', `${cls}.jsonl.gz`))).toString('utf8').split('\n').filter(Boolean);
  const shown = [...store.byId.values()].find((r) => r.cls === 'object' && r.img?.length === 1)!;
  const picture = shown.img![0]!;
  const before = folder(t);
  emitMeta(store, new Out(before), INFO);
  assert.ok(lines(before, 'object').some((l) => l.includes(picture)) && lines(before, 'media').some((l) => l.includes(`"${picture}"`)));
  // The same museum, where nobody may see a picture of this object: the lines on the disk still name it.
  shown.flags = [...(shown.flags ?? []), 'no-depiction'];
  const after = folder(t);
  emitMeta(store, new Out(after), INFO);
  for (const cls of ['object', 'media']) assert.deepEqual(lines(after, cls).filter((l) => l.includes(`"${picture}"`)), [], cls);
  const line = lines(after, 'object').find((l) => l.startsWith(`{"id":"${shown.id}"`))!;
  assert.equal((JSON.parse(line) as R).label.length > 0, true, 'the record itself stays');
  assert.equal(lines(after, 'object').length, lines(before, 'object').length);
});

/** The museum with two films that the test makes up: the older one carries `flags`. */
function withFilms(flags?: string[]): Store {
  const store = load();
  const film = (slug: string, y: number, more: object = {}) => ({
    id: `media/${slug}`, cls: 'media', slug, url: `/media/${slug}/`, sort: slug, inb: [], kind: 'film', label: slug, desc: 'A made-up film.', lic: 'cc0', credit: 'Nobody', page: 'https://example.org/',
    start: { y, p: 'year' }, src: [], file: { base: `test/${slug}`, w: [480, 960], fmt: 'avif' }, play: { key: `test/${slug}.mp4`, dur: 60, n: 1000, w: 960, h: 540 },
    x: { ground: 'A test.', written: { by: 'a test', on: { y: 2026, p: 'year' } } }, ...more,
  }) as unknown as R;
  const films = [film('film-one', 1910, flags ? { flags } : {}), film('film-two', 1920)];
  for (const m of films) store.byId.set(m.id, m);
  store.byClass.set('media', [...store.byClass.get('media')!, ...films]);
  return store;
}

test('a film under caution gives its picture to no preview card: not on its own page, and not on the page of all films', (t) => {
  const card = (dir: string, url: string) => /<meta property="og:image" content="([^"]*)"/.exec(readFileSync(join(dir, url, 'index.html'), 'utf8'))![1]!;
  const cards = (flags?: string[]) => {
    const store = withFilms(flags);
    const dir = folder(t);
    avPages(store, new Out(dir));
    return [card(dir, pieceUrl(store.byId.get('media/film-one')!)), card(dir, AV_URL)];
  };
  const [own, all] = cards();
  assert.match(own!, /film-one/);
  assert.match(all!, /film-one/);
  for (const flag of ['human-remains', 'care', 'contested']) {
    const [ownNow, allNow] = cards([flag]);
    assert.doesNotMatch(ownNow!, /film-one/, `${flag}: its own page`);
    assert.match(allNow!, /film-two/, `${flag}: the page of all films takes the next one`);
  }
});
