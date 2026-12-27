// The figures that the site states about itself (target T19, decision D77).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { claim, claims, claimsFile, claimValue, counts, here, recordCounts } from '../site/lib/claims.ts';
import { num } from '../site/lib/html.ts';
import { Out } from '../site/lib/out.ts';
import { load } from '../site/lib/store.ts';
import { argumentProblems, countsIn, markProblems, pageCounts, typedProblems, yearNames, type Fixed } from '../tools/check/claims.ts';
import { literalsOf, typedArguments, wordsOf } from '../tools/check/counts.ts';

test('a figure is found by its key, is marked with it, and is written to the file of the build', () => {
  const store = load();
  const people = num(store.byClass.get('person')?.length ?? 0);
  assert.equal(String(claim(store, 'n:person')), `<span data-claim="n:person">${people}</span>`);
  assert.equal(claimsFile(store).values['n:person'], people);
  assert.match(String(claims(store, 'home.doors.lede', 'n:person')), new RegExp(`<span data-claim="n:person">${people}</span>`));
  assert.throws(() => claimValue(store, 'n:unicorn'), /no figure/);
  assert.throws(() => claimValue(store, 'coverage:person:unicorns'), /no figure/);
});

/** What a reviewer found that the check let pass: each is a typed count of the museum's own stock. */
const TYPED = ['The museum has two hundred records.', 'It shows three thousand pictures.', 'It covers 12 regions.', 'It covers 75 provinces.', 'It covers 41 cities.', 'It names over 300 rulers.',
  'It keeps 300 manuscripts.', 'Records: 1,726', 'There are 1.2 million records.', 'It opens a dozen doors.', 'Fez among the fourteen lands of the museum',
  // The names of the kinds are nouns of the stock too.
  'It shows 41 mosques.', 'It keeps seventy paintings.', 'Inscriptions: 214', 'It has 1,200 coins.'];
/** What is no count: a small number in words, the number of a title, a share that is no share of the stock. */
const FREE = ['The way between two records.', 'Type two letters or more, then choose a record.', 'Two sons became sultans.', 'One of the eight doors, in six languages.', 'The first two chapters.',
  '1 The first people', 'CC BY 4.0 sources. Some 9,000 years ago. In {0} places. In 1912 the state. One page.', 'Number in the census: 82010301', 'The most important records.', 'The first half of the year.'];

test('a count of the museum’s stock is found in digits and in words, in a string, in a template and on a page', () => {
  assert.deepEqual(TYPED.map((x) => countsIn(x).length), TYPED.map(() => 1), TYPED.map((x) => countsIn(x)).join(' / '));
  for (const text of TYPED) {
    assert.equal(typedProblems([['site/strings/en.json x', text]], [], () => '').length, 1, text);
    const code = `// ${text}\nconst x = h\`<p class="y">\${a}</p> ${text}\`;`;
    assert.equal(typedProblems(literalsOf(code).map((l) => ['site/templates/x.ts', wordsOf(l).text] as [string, string]), [], () => '').length, 1, text);
    assert.equal(pageCounts('dist/place/fez/index.html', `<main><p>${text}</p></main>`, [], () => false).length, 1, text);
    for (const name of ['aria-label', 'title', 'alt', 'content']) {
      assert.equal(pageCounts('dist/place/fez/index.html', `<main><p ${name}="${text}">Fez</p></main>`, [], () => false).length, 1, `${name}: ${text}`);
    }
  }
  assert.deepEqual(countsIn('The museum has 1,726 places and forty-one people.'), ['1,726 places', 'forty-one people']);
  assert.deepEqual(countsIn('It shows 12 free pictures in six languages.'), ['12 free pictures']);
  assert.deepEqual(FREE.map((x) => countsIn(x, true)), FREE.map(() => []));
  assert.deepEqual(countsIn('Of the records that it keeps, only forty have a picture.'), ['forty have a picture']);
  assert.deepEqual(countsIn('The records keep to one rule: ask about 40 again.'), [], 'the number stands beside no noun');
});

test('a share of the stock is a fault in a string and in a template, and none in prose or on a page', () => {
  for (const text of ['Half the records have a picture.', 'It shows most of the old mosques.', 'Most paintings are in museums.', 'A third of the objects are coins.', 'The majority of its sources are books.']) {
    assert.equal(typedProblems([['site/strings/en.json x', text]], [], () => '').length, 1, text);
    assert.equal(typedProblems([['content/en/pages/x.md', text, true]], [], () => '').length, 0, text);
    assert.equal(pageCounts('dist/place/fez/index.html', `<p>${text}</p>`, [], () => false).length, 0, text);
  }
});

test('a number that the code types into a string of the interface is a fault', () => {
  assert.deepEqual(typedArguments("t('cal.count', num(list.length)); t('x', 0); num(n); t('land.of', l.n, 14)"), ["t('land.of', l.n, 14)"]);
  assert.equal(argumentProblems('site/templates/x.ts', "t('cal.count', num(1726))").length > 0, true);
  assert.equal(argumentProblems('site/templates/x.ts', "t('cal.count', '1,726')").length, 1);
  // Every function that prints a figure, under any name that a file gives it.
  for (const call of ["counts('cal.rulers.many', 4100)", 'here(4100)', 'here(3)', 'here(4_000 + 100)', 'here(few ? 3 : list.length)', "counts('x', list.length, '4,100')", "claims(store, 'x', '41')",
    "countHead(2, t('x'), 41)", 'keepersWords(12)', 'numberWord(14)', "count(41, 'record', 'records')", "here(Number('41'))"]) {
    assert.deepEqual(typedArguments(`x = h\`<p>\${${call}}</p>\`;`), [call], call);
  }
  assert.deepEqual(typedArguments("import { here as counted } from './claims.ts'; counted(41)"), ['counted(41)']);
  assert.deepEqual(typedArguments("here(list.length); here(n + 1); countHead(2, t('x'), list.length); counts('x', list.slice(0, 40).length); claims(store, 'x', 'n:lands')"), []);
  assert.match(argumentProblems('site/templates/x.ts', 'h`<span data-claim="page">9,999</span>`')[0]!.message, /types a mark/);
});

test('a fixed fact must be needed, say where it stands, have a reason with its source, and be true', () => {
  const where = 'site/strings/en.json x';
  const texts: [string, string][] = [[where, 'One of the fourteen lands.']];
  const row: Fixed = { where, text: 'fourteen lands', reason: 'The lands are fixed by the design of the museum in schema/lands.json.', claim: 'n:lands' };
  const said = (fixed: Fixed[], lands = '14') => typedProblems(texts, fixed, () => lands).map((p) => p.message).join('\n');
  assert.match(said([]), /"fourteen lands" states a count with a typed number/);
  assert.equal(said([row]), '');
  assert.match(said([row], '15'), /says 14, and the figure n:lands is 15/);
  assert.match(said([{ ...row, where: undefined }]), /no `where`/);
  assert.match(said([{ ...row, where: 'site/lib/turns.ts' }]), /neither a string .* nor the address/);
  assert.match(said([{ ...row, reason: 'It is fixed in schema/lands.json.' }]), /no reason of eight words/);
  assert.match(said([{ ...row, reason: 'The lands are fixed by the design of the museum.' }]), /names neither a source/);
  assert.match(said([{ ...row, reason: 'The lands are fixed by the design in schema/no-such-file.json.' }]), /which is not there/);
  assert.match(said([row, { ...row, text: 'two lands' }]), /need no row/);
  assert.match(said([row, { ...row, text: 'forty lands' }]), /not there any more/);
});

test('a page: a marked figure that is not the figure of the build, and an unknown key', () => {
  const file = { values: { 'n:person': '41' }, pages: { 'index.html': ['3', '1,726'] } };
  const listed = `<p><span data-claim="page">3</span> <span data-claim="page">1,726</span></p>`;
  const said = (main: string) => markProblems('dist/index.html', `<nav>8 doors</nav><main>${main}${listed}</main>`, file).map((p) => p.message);
  assert.deepEqual(said('<p><span data-claim="n:person">41</span> people</p>'), []);
  assert.match(said('<p><span data-claim="n:person">42</span> people</p>')[0]!, /"42" on the page and "41"/);
  assert.match(said('<p><span data-claim="n:place">7</span> places</p>')[0]!, /does not have/);
  assert.match(said('<p><b data-claim="n:person">41</b></p>')[0]!, /do not come from the helper/);
  assert.match(said('<p><span data-claim="page:counted">3</span></p>')[0]!, /does not have/);
  // A count of the page's own list is the one that the build counted for this page.
  const page = (html: string, at = 'dist/index.html') => markProblems(at, html, file).map((p) => p.message);
  assert.deepEqual(page(listed), []);
  assert.match(page(listed.replace('1,726', '9,999'))[0]!, /count 2 of the page is "9,999", and the build counted "1,726"/);
  assert.match(page('<p><span data-claim="page">9,999</span></p>', 'dist/land/index.html')[0]!, /the build counted "nothing"/);
  assert.match(page('<p><span data-claim="page">3</span></p>')[0]!, /count 2 of the page is "not there"/);
});

test('the build records the counts that a page prints by the helper, and not a mark that was typed', () => {
  const html = `<p>${counts('cal.count', 1726)}, ${here(3)}, <span data-claim="page">9,999</span></p>`;
  const plain = '<p>Records: <span data-claim="page">1,726</span>, <span data-claim="page">3</span>, <span data-claim="page">9,999</span></p>';
  assert.deepEqual(recordCounts(html), { html: plain, counted: ['1,726', '3'] });
  const out = new Out(mkdtempSync(join(tmpdir(), 'counted-')));
  out.page('/x/', html);
  out.page('/y/', '<p>none</p>');
  assert.equal(readFileSync(join(out.dir, 'x', 'index.html'), 'utf8'), plain);
  const file = claimsFile(load(), out.counted);
  assert.deepEqual(file.pages, { 'x/index.html': ['1,726', '3'] });
  assert.match(markProblems('dist/x/index.html', plain, file)[0]!.message, /count 3 of the page is "9,999"/);
});

test('every page is asked for its counts; prose and records say what their sources say, a mark or a fixed fact stands', () => {
  const said = (html: string, printed: (w: string) => boolean = () => false, fixed: Fixed[] = []) => pageCounts('dist/place/fez/index.html', html, fixed, printed).map((p) => p.message);
  assert.match(said('<p>41 people</p>')[0]!, /count without a mark/);
  assert.match(said('<p><b>41</b> people</p>')[0]!, /count without a mark/);
  assert.match(said('<nav>41 mosques</nav>')[0]!, /count without a mark/, 'the menus too');
  assert.deepEqual(said('<p><span data-claim="n:person">41</span> people</p>'), []);
  const prose = 'The dynasty had 13 rulers in all.';
  assert.deepEqual(said(`<p>${prose}</p>`, (w) => prose.includes(w)), []);
  assert.match(said('<p>The museum has 13 rulers now.</p>', (w) => prose.includes(w))[0]!, /13 rulers/, 'the same count in other words is no quotation');
  // A row excuses the words of its own string, or on its own page, and nothing else.
  const row = (where: string): Fixed[] => [{ where, text: 'fourteen lands', reason: 'x' }];
  const strings = { tile: '{0} among the {1} lands of the museum' };
  const tile = (html: string, fixed: Fixed[]) => pageCounts('dist/place/fez/index.html', html, fixed, () => false, new Set(), strings).length;
  assert.equal(tile('<svg aria-label="Fez among the fourteen lands of the museum"></svg>', row('site/strings/en.json tile')), 0);
  assert.equal(tile('<p>It covers fourteen lands.</p>', row('site/strings/en.json tile')), 1);
  assert.equal(tile('<p>It covers fourteen lands.</p>', row('/place/fez/')), 0);
  assert.equal(tile('<p>It covers fourteen lands.</p>', row('/place/rabat/')), 1);
  // The number of a chapter before its name is no count.
  assert.deepEqual(pageCounts('dist/place/fez/index.html', '<li><span class="n">15</span> Zawiyas and paintings</li>', [], () => false, new Set(), {}, ['15 Zawiyas and paintings']), []);
  // An attribute takes no mark: it may repeat what the page prints with one.
  assert.deepEqual(said('<meta content="14 lands."><p><span data-claim="n:lands">14</span> lands.</p>'), []);
  assert.equal(said('<meta content="15 lands."><p><span data-claim="n:lands">14</span> lands.</p>').length, 1);
});

test('the year in the name of an event is no count, and a number that is not the year of the event stays one', () => {
  const names = yearNames([{ label: '1960 Agadir earthquake', start: { y: 1960, p: 'year' } }, { label: '24 provinces united', start: { y: 1912, p: 'year' } }, { label: 'Battle of 1912', start: { y: 1912, p: 'year' } }]);
  assert.deepEqual(names, ['1960 Agadir earthquake']);
  const page = (words: string) => pageCounts('dist/event/a/index.html', `<p>${words}</p>`, [], () => false, new Set(), {}, names);
  assert.deepEqual(page('Later 1960 Agadir earthquake'), []);
  assert.equal(page('The land had 1960 small earthquakes').length, 1);
});
