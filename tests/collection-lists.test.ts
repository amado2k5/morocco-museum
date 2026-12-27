// The lists of the collection, the page of the holders and the introductions of the lists (decision D74).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { INTRO_PAGES, introName, introOf } from '../site/lib/intros.ts';
import type { Out } from '../site/lib/out.ts';
import { load, type R } from '../site/lib/store.ts';
import { holderLicence, holderLists, objectCard, objectLists, OBJECTS_A_PAGE } from '../site/templates/collection.ts';
import { recordPage } from '../site/templates/record.ts';
import { accountsWithoutRecord } from '../tools/check/accounts.ts';

const store = load();
const pages = new Map<string, string>();
const out = { page: (url: string, html: string) => { pages.set(url, html); } } as unknown as Out;
objectLists(store, out);
holderLists(store, out);
const objects = store.byClass.get('object')!;
const cardsIn = (html: string) => [...html.matchAll(/<li class="card obj[^"]*">[\s\S]*?<\/li>/g)].map((m) => m[0]);

test('every object stands once in the list, 48 to a page at most, and once in the list of its chapter and of its kind', () => {
  const links = (re: RegExp) => [...pages].filter(([u]) => re.test(u)).flatMap(([, html]) => { const c = cardsIn(html); assert.ok(c.length <= OBJECTS_A_PAGE); return c.map((x) => /href="([^"]+)"|data-record="([^"]+)"/.exec(x)![0]); });
  for (const re of [/^\/collection\/all\/(\d+\/)?$/, /^\/collection\/all\/kind\//, /^\/collection\/all\/([a-z]|0-9)\//]) {
    const found = links(re);
    assert.equal(found.length, objects.length, String(re));
    assert.equal(new Set(found).size, objects.length, String(re));
  }
  assert.equal(links(/^\/collection\/all\/chapter\//).length, objects.filter((r) => r.chapter).length);
});

test('a card has the title and the date of the holder, the holder, and the smallest picture', () => {
  const r = objects.find((x) => x.img?.length && store.byId.get(x.img[0]!)?.file)!;
  const file = store.byId.get(r.img![0]!)!.file!;
  const html = String(objectCard(store, r));
  assert.ok(html.includes(`/media/${file.base}-${file.w[0]}.${file.fmt}`));
  assert.ok(html.includes(String(r.facts!.find((f) => f.k === 'date')!.v).replace(/'/g, '&#39;')));
  assert.match(html, /The Metropolitan Museum of Art/);
});

test('an object whose picture is held back has a plain card', () => {
  const r = objects.find((x) => x.img?.length)!;
  const html = String(objectCard(store, { ...r, flags: ['no-depiction'] } as R));
  assert.doesNotMatch(html, /<img|has-pic/);
});

test('the page of the holders gives each its place, its objects and its licence in plain words', () => {
  const html = pages.get('/collection/holders/')!;
  for (const r of store.byClass.get('holder')!) {
    // A museum that has no page yet is a row with its name.
    if (r.below) assert.ok(html.includes(`data-record="${r.id}"`), r.id);
    else assert.ok(html.includes(`<a href="${r.url}">`), r.id);
    assert.notEqual(String(holderLicence(store, r)), '', `${r.id} has a licence`);
  }
  assert.match(html, /New York[\s\S]*objects of the collection[\s\S]*free for any use/);
  assert.match(html, /class="az"/, 'holders of several letters have their letters');
});

test('a monument shows its period when its record has one, and nothing when it has none', () => {
  const m = store.byClass.get('monument')!.find((x) => !x.below)!;
  const { start: _s, end: _e, ...bare } = m;
  assert.doesNotMatch(recordPage(store, bare as R).html, /<p class="when">/);
  assert.match(recordPage(store, { ...bare, start: { y: -300000, p: 'ka' }, end: { y: -300000, p: 'ka' } } as unknown as R).html, /<p class="when">[^<]*300,000/);
});

test('the introduction of a list is one cited text; a list without a file has none; a file without a list is a problem', () => {
  const root = mkdtempSync(join(tmpdir(), 'intro-'));
  try {
    mkdirSync(join(root, 'content/en/list'), { recursive: true });
    const write = (name: string, body: string) => writeFileSync(join(root, 'content/en/list', `${name}.md`), `---\nby: a model\nwritten: 2026-12-26\n---\n\n${body}\n`);
    write('people-all', 'Trial text of a list. {cite:met-open-access p.1}');
    write('land', 'No source here.');
    const intro = introOf('/people/all/', root)!;
    assert.match(String(intro.text), /^<div class="list-intro"><p>Trial text of a list\. ?<sup class="cite">/);
    assert.match(String(intro.sources((n) => n.list.map((s) => s.id as never))), /id="h-sources"[\s\S]*source\/met-open-access[\s\S]*a model/);
    assert.throws(() => introOf('/land/', root), /cites none/);
    assert.equal(introOf('/time/', root), undefined);
    assert.equal(introOf('/people/all/a/', root), undefined);
  } finally { rmSync(root, { recursive: true }); }
  assert.equal(INTRO_PAGES.get(introName('/library/sources/')), '/library/sources/');
  assert.deepEqual(accountsWithoutRecord(['content/en/list/people.md', 'content/en/list/nothing.md'], new Set(), new Map()).map((p) => p.file), ['content/en/list/nothing.md']);
});
