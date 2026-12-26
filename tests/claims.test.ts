// The figures that the site states about itself (target T19, decision D77).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claim, claims, claimsFile, claimValue } from '../site/lib/claims.ts';
import { num } from '../site/lib/html.ts';
import { load } from '../site/lib/store.ts';
import { countsIn, pageProblems, typedProblems, type Allowed } from '../tools/check/claims.ts';

test('a figure is found by its key, is marked with it, and is written to the file of the build', () => {
  const store = load();
  const people = num(store.byClass.get('person')?.length ?? 0);
  assert.equal(String(claim(store, 'n:person')), `<span data-claim="n:person">${people}</span>`);
  assert.equal(claimsFile(store).values['n:person'], people);
  assert.match(String(claims(store, 'home.hall.people', 'n:person', 'n:group')), new RegExp(`<span data-claim="n:person">${people}</span>`));
  assert.throws(() => claimValue(store, 'n:unicorn'), /no figure/);
  assert.throws(() => claimValue(store, 'coverage:person:unicorns'), /no figure/);
});

test('a count of the museum’s things is found in digits and in words; a date and a licence are none', () => {
  assert.deepEqual(countsIn('The museum has 1,726 places and forty-one people.'), ['1,726 places', 'forty-one people']);
  assert.deepEqual(countsIn('It shows 12 free pictures in six languages.'), ['12 free pictures', 'six languages']);
  assert.deepEqual(countsIn('The first two chapters, and one of the eight doors.'), ['two chapters', 'eight doors']);
  assert.deepEqual(countsIn('Choose two records. CC BY 4.0 sources. Some 9,000 years ago. In {0} places. In 1912 the state. One page.'), []);
});

test('a typed count is a fault without a row; a row must be needed, have a reason, and be true', () => {
  const where = 'site/strings/en.json x';
  const texts: [string, string][] = [[where, 'One of the eight doors.']];
  const row: Allowed = { where, text: 'eight doors', reason: 'The line names the door in words.', claim: 'n:doors' };
  const said = (allowed: Allowed[], doors = '8') => typedProblems(texts, allowed, () => doors).map((p) => p.message);
  assert.match(said([])[0]!, /"eight doors" states a count with a typed number/);
  assert.deepEqual(said([row]), []);
  assert.match(said([row], '9')[0]!, /says 8, and the figure n:doors is 9/);
  assert.match(said([{ ...row, reason: '' }])[0]!, /no reason/);
  assert.match(said([row, { ...row, text: 'nine lands' }]).join('\n'), /not there any more/);
});

test('a page: a marked figure that is not the figure of the build, an unknown key, and an unmarked count', () => {
  const file = { values: { 'n:person': '41' } };
  const said = (main: string, whole = true) => pageProblems('dist/index.html', `<nav>8 doors</nav><main>${main}</main>`, file, whole).map((p) => p.message);
  assert.deepEqual(said('<p><span data-claim="n:person">41</span> people</p>'), []);
  assert.match(said('<p><span data-claim="n:person">42</span> people</p>')[0]!, /"42" on the page and "41"/);
  assert.match(said('<p><span data-claim="n:place">7</span> places</p>')[0]!, /does not have/);
  assert.match(said('<p><b data-claim="n:person">41</b></p>')[0]!, /do not come from the helper/);
  assert.match(said('<p>41 people</p>')[0]!, /count without a mark/);
  assert.match(said('<p><b>41</b> people</p>')[0]!, /count without a mark/);
  assert.deepEqual(said('<p>41 people</p>', false), [], 'only the pages about the museum are asked for every count');
});
