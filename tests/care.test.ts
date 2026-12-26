// The care notice and the check `care` (docs/editorial/frames.md, frame 4). The places are invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { CARE_KINDS, careFaults, careNotice } from '../site/lib/care.ts';
import { underCaution } from '../tools/media/lib/published.ts';
import type { Out } from '../site/lib/out.ts';
import type { R, Store } from '../site/lib/store.ts';
import { parseStory, storyRecord } from '../site/lib/story.ts';
import { recordPage } from '../site/templates/record.ts';
import { storyPages } from '../site/templates/story.ts';
import { careCheck, carePageProblems, triggerProblems } from '../tools/check/care.ts';
import { flagProblems } from '../tools/check/records.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const FILE = 'content/en/event/the-siege-of-tarn.md';
const LINES: Record<string, string> = {
  violence: 'This page tells of violence against people.', slavery: 'This page tells of slavery.', famine: 'This page tells of a famine.',
  epidemic: 'This page tells of an epidemic.', earthquake: 'This page tells of an earthquake and its dead.',
};
const text = (x: unknown): string => (x === '' ? '' : (x as { s: string }).s);

test('each kind has its line, and a page can have more than one', () => {
  assert.deepEqual(CARE_KINDS, Object.keys(LINES));
  for (const k of CARE_KINDS) assert.match(text(careNotice({ flags: ['care'], x: { care: [k] } })), new RegExp(`<p>${LINES[k]}</p>`));
  assert.equal(text(careNotice({ flags: ['care'], x: { care: ['famine', 'violence'] } })).match(/<p>/g)?.length, 2);
  assert.equal(careNotice({ flags: ['contested'] }), '');
  assert.equal(careNotice(undefined), '');
});

test('the flag and its kinds stand together', () => {
  assert.deepEqual(careFaults({ flags: ['care'], x: { care: ['famine'] } }), []);
  assert.deepEqual(careFaults({}), []);
  assert.match(careFaults({ flags: ['care'] })[0]!, /no list of its kinds/);
  assert.match(careFaults({ flags: ['care'], x: { care: ['sadness'] } })[0]!, /unknown kind "sadness"/);
  assert.match(careFaults({ x: { care: ['famine'] } })[0]!, /without the flag/);
  assert.throws(() => careNotice({ flags: ['care'] }), /no list of its kinds/);
  const flags = JSON.parse(readFileSync(join(ROOT, 'schema', 'flags.json'), 'utf8')).flags;
  assert.deepEqual(flagProblems({ id: 'event/a', flags: ['care'] }, 'event', flags), []);
});

test('an account with a trigger word needs the flag', () => {
  const hits = (s: string, rec: { flags?: string[] } | undefined = {}) => triggerProblems(FILE, s, rec);
  for (const s of ['A massacre.', 'Enslaved people.', 'The slavery of the time.', 'A slave.', 'Torture.', 'He was executed.', 'An execution.', 'The three were beheaded.', 'A famine.', 'The plague.', 'An epidemic.',
    'Poison gas.', 'A forced conversion.', 'A pogrom.', 'A mass grave.', 'The earthquake of 1770 killed 300 people.', 'About three hundred people died when the earthquake came.', 'An earthquake struck. It left 40 dead.']) assert.equal(hits(s).length, 1, s);
  assert.deepEqual(hits('An earthquake broke the wall in 1770. The well stayed.'), []);
  assert.deepEqual(hits('The well. {cite:the-plague p.3 "famine"} See [it](/event/the-famine/).'), [], 'a marker and an address are not the text');
  // The page tells of it, also in the words of another.
  assert.equal(hits('They called it a “massacre”.').length, 1);
  assert.deepEqual([hits('One.\n\nA famine.')[0]!.line, hits('A famine.')[0]!.file], [3, FILE]);
  assert.match(hits('A famine.')[0]!.message, /the kind is "famine"/);
  assert.deepEqual(hits('A famine.', { flags: ['care'] }), []);
  assert.match(triggerProblems(FILE, 'A famine.', undefined)[0]!.message, /has no record/);
});

test('the built page of a flagged record is read', () => {
  const account = '<section class="account">';
  const notice = text(careNotice({ flags: ['care'], x: { care: ['famine'] } }));
  assert.deepEqual(carePageProblems('event/a/', notice + account, ['famine']), []);
  assert.match(carePageProblems('event/a/', account, ['famine'])[0]!.message, /does not say so/);
  assert.match(carePageProblems('event/a/', account + notice, ['famine'])[0]!.message, /stands after the account/);
  assert.match(carePageProblems('event/a/', `<meta property="og:image" content="https://a.org/media/share/x/1.jpg">${notice}`, ['famine'])[0]!.message, /preview card/);
});

const readJson = (...parts: string[]) => JSON.parse(readFileSync(join(ROOT, ...parts), 'utf8'));
const asRecord = (x: Partial<R>): R => {
  const cls = x.id!.slice(0, x.id!.indexOf('/'));
  return { kind: cls, src: [], prov: { by: 'test', v: 1 }, ...x, cls, slug: x.id!.slice(cls.length + 1), url: `/${x.id}/`, sort: '', inb: [] } as R;
};
const PICTURE: Partial<R> = { id: 'media/commons-7', kind: 'image', label: 'A wall', lic: 'pd', credit: 'A painter', page: 'https://example.org/', file: { base: 'commons/7', w: [400, 960], ow: 1200, oh: 900, fmt: 'avif' } };
function storeOf(...recs: Partial<R>[]): Store {
  const byId = new Map(recs.map((x) => [x.id!, asRecord(x)]));
  const byClass = new Map<string, R[]>();
  for (const r of byId.values()) byClass.set(r.cls, [...(byClass.get(r.cls) ?? []), r]);
  return {
    byId, byClass, chapters: CHAPTERS, lands: [], quarters: [], doors: [], inChapter: new Map(), inLand: new Map(), inCrossing: new Map(), inDoor: new Map(),
    schema: { classes: readJson('schema', 'classes.json').classes, kinds: readJson('schema', 'kinds.json').kinds, predicates: readJson('schema', 'predicates.json').predicates, licences: readJson('schema', 'licences.json').classes },
    site: readJson('site', 'config', 'site.json'), stories: new Map(), texts: [], library: new Map(),
  };
}

test('a record page with the flag shows the notice and has the card of the museum, not of its picture', () => {
  const siege = { id: 'event/the-siege-of-tarn', label: 'The siege of Tarn', img: ['media/commons-7'] };
  const page = (x: Partial<R>) => { const store = storeOf(PICTURE, x); return recordPage(store, store.byId.get(siege.id)!).html; };
  assert.match(page(siege), /og:image" content="[^"]*\/media\/share\/commons\/7\.jpg"/);
  const html = page({ ...siege, flags: ['care'], x: { care: ['violence', 'famine'] } });
  assert.deepEqual(carePageProblems('event/the-siege-of-tarn/', html, ['violence', 'famine']), []);
  assert.match(html, /og:image" content="[^"]*\/share\.jpg"/);
  assert.doesNotMatch(html, /media\/share/);
  assert.match(html, /<figure class="fig lead">/, 'the picture itself stays on the page');
});

test('a record under a caution has the card of the museum, whatever the flags of its picture say', () => {
  const page = (id: string, flags: string[]) => { const x = { id, label: 'A record', img: ['media/commons-7'], flags }; const store = storeOf(PICTURE, x); return recordPage(store, store.byId.get(id)!).html; };
  assert.match(page('event/a-treaty', []), /\/media\/share\/commons\/7\.jpg/);
  for (const flag of ['contested', 'western-sahara']) {
    const html = page('event/a-treaty', [flag]);
    assert.match(html, /og:image" content="[^"]*\/share\.jpg"/, flag);
    assert.doesNotMatch(html, /media\/share/, `${flag}: neither the card nor the data for search engines`);
    assert.match(html, /<figure class="fig lead">/, 'the picture itself stays on the page');
  }
  for (const flag of ['prophet-depiction', 'no-depiction', 'human-remains', 'contested', 'care', 'western-sahara', 'spanish-city']) assert.equal(underCaution({ flags: ['snapped', flag] }), true, flag);
  for (const flags of [undefined, [], ['snapped', 'outside', 'off-map']]) assert.equal(underCaution({ flags }), false);
});

test('a story names the kinds in its front part, and both its pages show the notice before the opening', () => {
  const source = (care: string) => `---\ntitle: The siege\nkind: exhibit\nline: One line.\n${care}by: a model\nwritten: 2026-12-26\n---\n\nThe town had a famine.\n\n## Part\n\n:: picture media/commons-7\n\nText.\n`;
  assert.throws(() => parseStory(source('care: sadness\n'), 'x.md', 'x'), /unknown kind "sadness"/);
  const s = parseStory(source('care: famine\n'), 'x.md', 'x');
  const rec = storyRecord(s, () => true);
  assert.deepEqual([rec.flags, rec.x?.care], [['care'], ['famine']]);
  assert.equal(storyRecord(parseStory(source(''), 'x.md', 'x'), () => true).flags, undefined);
  const store = storeOf(PICTURE, rec as Partial<R>);
  store.stories.set('x', s);
  const pages = new Map<string, string>();
  storyPages(store, { page: (url: string, html: string) => pages.set(url, html) } as unknown as Out);
  assert.equal(pages.size, 2);
  for (const [url, html] of pages) {
    assert.deepEqual(carePageProblems(url.slice(1), html, ['famine']), []);
    assert.ok(html.indexOf(LINES.famine!) < html.indexOf('The town had a famine.'), url);
  }
});

test('the accounts of the museum pass the check', async () => {
  assert.deepEqual(await careCheck.run(), []);
});
