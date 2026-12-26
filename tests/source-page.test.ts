// The page of a book of the library: what a visitor reads about its rights, its date, its language and its source.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { recordPage } from '../site/templates/record.ts';

const store = load();
// A volume that its holder calls public domain and that was printed in 1953, and a book printed in the 1850s.
const stated = store.byId.get('source/abbadi-suwar-wa-buhuth-min-al-tarikh-al-islami');
const old = store.byId.get('source/ibn-khaldun-histoire-des-berberes');
const wait = { skip: !(stated && old) && 'the library has no records yet' };
const head = (html: string): string => /<p class="kicker">(.*?)<\/p>/s.exec(html)?.[1] ?? '';

test('the page of a book says what the museum may do with it', wait, () => {
  const late = recordPage(store, stated!).html;
  assert.equal(stated!.lic, 'stated-pd');
  assert.match(late, /<dt>Rights<\/dt><dd>Public domain, as its holder states\. The museum reads it and cites it, and copies nothing from it\.<\/dd>/);
  const early = recordPage(store, old!).html;
  assert.equal(old!.lic, 'pd');
  assert.match(early, /<dt>Rights<\/dt><dd>Public domain\. The museum may copy from it, and names it as the source\.<\/dd>/);
  // Every class that a source can have says one of the two sentences, and the class decides which.
  for (const r of store.byClass.get('source') ?? []) {
    if (!r.lic) continue;
    assert.ok(store.schema.licences[r.lic], `${r.id}: the class ${r.lic} is not in schema/licences.json`);
  }
});

test('the year stands once and without a separator, and the language has its name', wait, () => {
  const html = recordPage(store, stated!).html;
  assert.match(html, /<dt>Dated<\/dt><dd>1953/);
  assert.doesNotMatch(html, /<dt>Year<\/dt>/);
  assert.doesNotMatch(html, /1,953/);
  assert.match(html, /<dt>Language<\/dt><dd>Arabic/);
  assert.doesNotMatch(html, /<dt>Language<\/dt><dd>ar\b/);
});

test('the head line of a book names no chapter: the year of print is not the time that the book tells of', wait, () => {
  assert.doesNotMatch(head(recordPage(store, stated!).html), /href="\/period\//);
  assert.doesNotMatch(head(recordPage(store, old!).html), /href="\/period\//);
  // A record of another class keeps its chapter.
  const state = store.byId.get('state/marinid-sultanate');
  if (state) assert.match(head(recordPage(store, state).html), /href="\/period\/marinids\/"/);
});

test('a book names the holder of its scan as its source, not itself', wait, () => {
  for (const r of [stated!, old!]) {
    assert.notEqual(r.src[0]!.id, r.id);
    assert.ok(['source/internet-archive', 'source/arabic-collections-online'].includes(r.src[0]!.id), r.src[0]!.id);
  }
  assert.match(recordPage(store, stated!).html, /Arabic Collections Online/);
});
