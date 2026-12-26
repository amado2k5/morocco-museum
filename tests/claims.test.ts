// The figures that the site states about itself (target T19, decision D77).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claim, claims, claimsFile, claimValue, counts, here } from '../site/lib/claims.ts';
import { num } from '../site/lib/html.ts';
import { load } from '../site/lib/store.ts';
import { argumentProblems, countsIn, markProblems, pageCounts, typedProblems, type Fixed } from '../tools/check/claims.ts';
import { literalsOf, typedArguments, wordsOf } from '../tools/check/counts.ts';

test('a figure is found by its key, is marked with it, and is written to the file of the build', () => {
  const store = load();
  const people = num(store.byClass.get('person')?.length ?? 0);
  assert.equal(String(claim(store, 'n:person')), `<span data-claim="n:person">${people}</span>`);
  assert.equal(claimsFile(store).values['n:person'], people);
  assert.match(String(claims(store, 'home.hall.people', 'n:person', 'n:group')), new RegExp(`<span data-claim="n:person">${people}</span>`));
  assert.throws(() => claimValue(store, 'n:unicorn'), /no figure/);
  assert.throws(() => claimValue(store, 'coverage:person:unicorns'), /no figure/);
});

/** What a reviewer found that the check let pass: each is a typed count of the museum's own stock. */
const TYPED = ['The museum has two hundred records.', 'It shows three thousand pictures.', 'It covers 12 regions.', 'It covers 75 provinces.', 'It covers 41 cities.', 'It names over 300 rulers.',
  'It keeps 300 manuscripts.', 'Records: 1,726', 'There are 1.2 million records.', 'It opens a dozen doors.', 'Fez among the fourteen lands of the museum'];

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
  assert.deepEqual(countsIn('It shows 12 free pictures in six languages.'), ['12 free pictures', 'six languages']);
  assert.deepEqual(countsIn('The first two chapters, and one of the eight doors.'), ['two chapters', 'eight doors']);
  assert.deepEqual(countsIn('Of the records that it keeps, only forty have a picture.'), ['forty have a picture'], 'the number need not stand beside the noun');
  assert.deepEqual(countsIn('CC BY 4.0 sources. Some 9,000 years ago. In {0} places. In 1912 the state. One page.'), []);
});

test('a number that the code types into a string of the interface is a fault', () => {
  assert.deepEqual(typedArguments("t('cal.count', num(list.length)); t('x', 0); num(n); t('land.of', l.n, 14)"), ["t('land.of', l.n, 14)"]);
  assert.equal(argumentProblems('site/templates/x.ts', "t('cal.count', num(1726))").length > 0, true);
  assert.equal(argumentProblems('site/templates/x.ts', "t('cal.count', '1,726')").length, 1);
});

test('a fixed fact must be needed, have a reason, and be true', () => {
  const where = 'site/strings/en.json x';
  const texts: [string, string][] = [[where, 'One of the eight doors.']];
  const row: Fixed = { where, text: 'eight doors', reason: 'The line names the door in words.', claim: 'n:doors' };
  const said = (fixed: Fixed[], doors = '8') => typedProblems(texts, fixed, () => doors).map((p) => p.message);
  assert.match(said([])[0]!, /"eight doors" states a count with a typed number/);
  assert.deepEqual(said([row]), []);
  assert.match(said([row], '9')[0]!, /says 8, and the figure n:doors is 9/);
  assert.match(said([{ ...row, reason: '' }])[0]!, /no reason/);
  assert.match(said([row, { ...row, text: 'nine lands' }]).join('\n'), /not there any more/);
});

test('a page: a marked figure that is not the figure of the build, and an unknown key', () => {
  const file = { values: { 'n:person': '41' } };
  const said = (main: string) => markProblems('dist/index.html', `<nav>8 doors</nav><main>${main}</main>`, file).map((p) => p.message);
  assert.deepEqual(said('<p><span data-claim="n:person">41</span> people</p>'), []);
  assert.match(said('<p><span data-claim="n:person">42</span> people</p>')[0]!, /"42" on the page and "41"/);
  assert.match(said('<p><span data-claim="n:place">7</span> places</p>')[0]!, /does not have/);
  assert.match(said('<p><b data-claim="n:person">41</b></p>')[0]!, /do not come from the helper/);
  assert.deepEqual(said(`<p>${here(3)} records</p>`), []);
  assert.match(said('<p><span data-claim="page">many</span> records</p>')[0]!, /is no number/);
  assert.equal(String(counts('cal.count', 1726)), 'Records: <span data-claim="page">1,726</span>');
});

test('every page is asked for its counts; prose and records say what their sources say, a mark or a fixed fact stands', () => {
  const said = (html: string, printed: (w: string) => boolean = () => false, fixed: Fixed[] = []) => pageCounts('dist/place/fez/index.html', html, fixed, printed).map((p) => p.message);
  assert.match(said('<p>41 people</p>')[0]!, /count without a mark/);
  assert.match(said('<p><b>41</b> people</p>')[0]!, /count without a mark/);
  assert.match(said('<nav>8 doors</nav>')[0]!, /count without a mark/, 'the menus too');
  assert.deepEqual(said('<p><span data-claim="n:person">41</span> people</p>'), []);
  const prose = 'The dynasty had 13 rulers in all.';
  assert.deepEqual(said(`<p>${prose}</p>`, (w) => prose.includes(w)), []);
  assert.match(said('<p>The museum has 13 rulers now.</p>', (w) => prose.includes(w))[0]!, /13 rulers/, 'the same count in other words is no quotation');
  assert.deepEqual(said('<svg aria-label="Fez among the fourteen lands"></svg>', undefined, [{ text: 'fourteen lands', reason: 'x' }]), []);
  // An attribute takes no mark: it may repeat what the page prints with one.
  assert.deepEqual(said('<meta content="14 lands."><p><span data-claim="n:lands">14</span> lands.</p>'), []);
  assert.equal(said('<meta content="15 lands."><p><span data-claim="n:lands">14</span> lands.</p>').length, 1);
});
