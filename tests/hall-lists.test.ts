// The ways through the People hall and the Library hall (decision D74).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { load, type R, type Store } from '../site/lib/store.ts';
import { rulersByState, rulersOfState, scriptExamples, scriptsPage, sourceGroups, families, faiths } from '../site/templates/hall-lists.ts';
import { langName } from '../site/templates/parts.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const store = load();

test('the rulers of a state stand in the order of their rule, and one without years at the end', () => {
  const people = ['a', 'b', 'c', 'd'].map((x) => [`person/${x}`, { id: `person/${x}`, label: x, url: `/person/${x}/` }] as const);
  const inb = [['ruler_of', 'person/a', {}], ['ruler_of', 'person/b', { from: 1300, to: 1310 }], ['ruler_of', 'person/c', { from: 1290, to: 1300 }], ['ruler_of', 'person/d', { to: 1250 }], ['member_of', 'person/a']];
  const rows = rulersOfState({ byId: new Map(people) } as unknown as Store, { inb } as unknown as R);
  assert.deepEqual(rows.map((x) => x.r.label), ['d', 'c', 'b', 'a']);
  assert.equal(rows.at(-1)!.words, '');
});

test('"Rulers by dynasty" names each state that has a ruler, with all its rulers', () => {
  const html = String(rulersByState(store));
  for (const s of store.byClass.get('state')!) {
    const n = s.inb.filter((e) => e[0] === 'ruler_of').length;
    assert.equal(html.includes(`<h3><a href="${s.url}">`), n > 0, s.id);
  }
  assert.ok(html.indexOf('/state/idrisid-dynasty/') < html.indexOf('/state/marinid-sultanate/'), 'in the order of time');
});

test('a part of the People hall stands only when the museum has such a group', () => {
  assert.match(String(families(store)), /Families and houses[\s\S]*Marin/);
  assert.match(String(faiths(store)), /Faiths and orders[\s\S]*asiri/);
  const none = { ...store, byClass: new Map() } as Store;
  assert.equal(String(families(none)) + String(faiths(none)) + String(rulersByState(none)), '');
});

test('the word "occupation" stands in no string and in no address of the site', () => {
  assert.doesNotMatch(readFileSync(join(ROOT, 'site/strings/en.json'), 'utf8'), /\boccupation\b/);
  assert.doesNotMatch(readFileSync(join(ROOT, 'site/templates/halls.ts'), 'utf8'), /\/occupation\//);
});

test('the sources by language and by century of print: a web page has no century of print, and one language has one row', () => {
  const { languages, centuries } = sourceGroups(store);
  assert.equal(new Set(languages.map(([c]) => c)).size, languages.length);
  assert.ok(languages.every(([c]) => /^[a-z]{2,3}$/.test(c)));
  assert.deepEqual(centuries.map(([c]) => c), centuries.map(([c]) => c).sort((a, b) => a - b));
  assert.ok(centuries.every(([, l]) => l.every((r) => r.start && r.kind !== 'web-page' && r.kind !== 'dataset')));
});

test('"Three scripts" shows names of the records, each in its script with its Latin form, and says nothing of a script without one', () => {
  let html = '';
  scriptsPage(store, { page: (_url: string, body: string) => { html = body; } });
  const ex = scriptExamples(store);
  assert.ok(ex.ar.length && ex.tf.length);
  assert.match(html, /<bdi lang="ar" dir="rtl">[\s\S]*<bdi lang="zgh" dir="ltr">/);
  for (const e of [...ex.ar, ...ex.tf]) assert.ok(html.includes(`<a href="${e.r.url}">`));
  assert.equal(html.match(/<table class="scripts">/g)!.length, Object.values(ex).filter((l) => l.length).length);
  assert.doesNotMatch(html, /in this script yet/);
});

test('every language code of a record has a name, and a code without one stops the build', () => {
  for (const r of store.byId.values()) {
    for (const n of r.names ?? []) assert.notEqual(langName(n.lang), n.lang, r.id);
    for (const f of r.facts ?? []) if (f.k === 'language') for (const c of String(f.v).split(/,\s*/)) if (/^[a-z]{2,3}(?:-|$)/.test(c)) assert.notEqual(langName(c), c, r.id);
  }
  assert.equal(langName('ur'), 'Urdu');
  assert.equal(langName('ar-Latn'), 'Arabic');
  assert.throws(() => langName('qqq'), /the language code "qqq" has no string rec\.lang\.qqq/);
});
