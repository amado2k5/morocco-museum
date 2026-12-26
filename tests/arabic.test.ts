// The list of places by Arabic name: every name is in it once, the common first words have lists of their own, and
// the order is that of the Arabic alphabet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arabicGroups, arabicIndex, arabicSortKey, FIRST_WORDS, GROUP_FROM, SPLIT_FROM } from '../site/templates/arabic.ts';
import { arabicName } from '../site/templates/parts.ts';
import { load, type R } from '../site/lib/store.ts';

const store = load();
const named = (store.byClass.get('place') ?? []).filter((p) => p.names?.some((n) => n.lang === 'ar'));
const place = (n: number, ar: string): R => ({ id: `place/p${n}`, cls: 'place', kind: 'village', label: `P${n}`, url: `/place/p${n}/`, names: [{ t: ar, lang: 'ar' }], src: [], inb: [], sort: `p${n}` }) as unknown as R;

test('the key of an Arabic name: no article, one form of alif, digits of both kinds', () => {
  assert.equal(arabicSortKey('الأقصر'), 'اقصر');
  assert.equal(arabicSortKey('عزبة ٦٤'), arabicSortKey('عزبة 64'));
  assert.equal(arabicSortKey('6 أكتوبر'), 'اكتوبر');
});

test('a word has a list of its own only when many names begin with it; "أبو" and "بن" never have one', () => {
  const many = Array.from({ length: GROUP_FROM }, (_x, i) => place(i, i % 2 ? `دوار ياسر ${i}` : `دوار البحر ${i}`));
  const g = arabicGroups([...many, place(900, 'كفر الدوار'), place(901, 'أبو تيج'), place(902, 'الدوار'), place(903, 'دوار 7')]);
  assert.deepEqual(g.words.map((w) => w.slug), ['douar']);
  // A hundred places are enough, and one fewer is not.
  assert.equal(arabicGroups(many).words.length, 1);
  assert.equal(arabicGroups(many.slice(1)).words.length, 0);
  const izba = g.words[0]!;
  // The next word gives the order, without its article: ب before ي. What has no second word stands at the end.
  assert.deepEqual([...izba.letters.keys()].sort(), ['ب', 'ي']);
  assert.match(arabicName(izba.items[0]!.r)!.replace('ال', ''), /بحر/);
  assert.deepEqual(izba.rest.map((x) => arabicName(x.r)), ['الدوار', 'دوار 7']);
  // Two names of a word are not enough for a list: they stand under their letter.
  assert.deepEqual(g.letters.get('ك')!.map((x) => x.r.id), ['place/p900']);
  assert.deepEqual(g.letters.get('ا')!.map((x) => x.r.id), ['place/p901']);
  for (const word of ['أبو', 'بن']) assert.ok(!FIRST_WORDS.some(([w]) => w === word), word);
  // Two spellings of one word are one list.
  assert.equal(arabicSortKey('آيت'), arabicSortKey('أيت'));
  assert.equal(arabicSortKey('أولاد'), arabicSortKey('اولاد'));
  assert.equal(new Set(FIRST_WORDS.map(([, slug]) => slug)).size, FIRST_WORDS.length);
  // An address of a word can never be the number of a page.
  for (const [, slug] of FIRST_WORDS) assert.match(slug, /^[a-z]+$/);
});

test('every place with an Arabic name is in the lists once, and no letter is crowded by one word', { skip: named.length === 0 && 'the museum has no places yet' }, () => {
  const g = arabicGroups(named);
  const ids = [...[...g.letters.values()].flat().map((x) => x.r.id), ...g.words.flatMap((w) => w.items.map((x) => x.r.id))];
  assert.equal(ids.length, g.total);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(g.total, named.filter((p) => arabicSortKey(arabicName(p) ?? '')).length);
  // Which words must have a list is a matter of fullness: the launch check names them (D47). A list that is
  // there is one of the words of the table.
  for (const w of g.words) assert.ok(FIRST_WORDS.some(([, slug]) => slug === w.slug), w.slug);
  for (const [l, list] of g.letters) assert.ok(list.length <= 1000, `${l}: ${list.length}`);
  for (const w of g.words) {
    assert.equal(w.items.length, [...w.letters.values()].reduce((n, x) => n + x.length, 0) + w.rest.length, w.slug);
    for (const list of w.letters.values()) for (let i = 1; i < list.length; i++) assert.ok(list[i - 1]!.k <= list[i]!.k);
  }
});

test('the pages: a letter leads to its common words, and to the names whose second word begins with it', () => {
  const items = [...Array.from({ length: SPLIT_FROM + 1 }, (_x, i) => place(i, `دوار بدر ${i}`)), place(900, 'دمنات'), place(901, 'بدر')];
  const files = new Map<string, string>();
  const out = { page: (url: string, html: string) => { assert.ok(!files.has(url), url); files.set(url, html); } } as never;
  const n = arabicIndex(store, out, { base: '/x/', title: 'T', items, crumbs: [] });
  assert.equal(n, files.size);
  assert.ok(files.has('/x/8/') && files.has('/x/2/') && files.has('/x/douar/') && files.has('/x/douar/2/') && files.has('/x/douar/2/4/'));
  // The letter د leads to the list of the word; the letter ب leads to the names with ب after the word.
  assert.match(files.get('/x/8/')!, /href="\/x\/douar\/"/);
  assert.match(files.get('/x/2/')!, /href="\/x\/douar\/2\/"/);
  assert.match(files.get('/x/8/')!, /href="\/place\/p900\/"/);
  assert.doesNotMatch(files.get('/x/8/')!, /href="\/place\/p0\/"/);
  assert.match(files.get('/x/douar/2/')!, /href="\/place\/p0\/"/);
});
