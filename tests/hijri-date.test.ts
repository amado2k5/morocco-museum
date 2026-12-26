// A date that a source gives in the Hijri calendar is kept and printed as the source gives it; nothing takes its year for one of the common era.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { centuriesOf, dateWords, isExact, knowsCentury, whenWords, yearsOf } from '../site/lib/calendar.ts';
import { date, middle, span } from '../site/lib/dates.ts';
import { recordPage } from '../site/templates/record.ts';
import { CALENDARS, dateProblem } from '../tools/check/records.ts';
import type { DateV } from '../tools/ingest/lib/types.ts';

const ah = (y: number, more: Partial<DateV> = {}): DateV => ({ y, p: 'year', cal: 'hijri', ...more });

test('a date names one of three calendars, or none', () => {
  assert.deepEqual(CALENDARS, ['gregorian', 'julian', 'hijri']);
  for (const cal of [undefined, ...CALENDARS]) assert.equal(dateProblem({ y: 650, p: 'year', ...(cal ? { cal } : {}) }, 'start'), null);
  for (const cal of ['persian', 'Hijri', '', 1, null]) assert.match(dateProblem({ y: 650, p: 'year', cal }, 'start')!, /^start\.cal ".*" is no calendar of the museum; they are gregorian, julian, hijri$/);
});

test('a Hijri date is printed as a Hijri date', () => {
  assert.equal(date(ah(650)), 'AH 650');
  assert.equal(date(ah(1250)), 'AH 1250');
  assert.equal(date(ah(650, { p: 'circa' })), 'about AH 650');
  assert.equal(date(ah(650, { p: 'month', m: 7 })), 'Rajab AH 650');
  assert.equal(date(ah(650, { p: 'day', m: 9, d: 3 })), '3 Ramadan AH 650');
  assert.equal(date(ah(650, { p: 'decade' })), 'the decade from AH 650');
  assert.equal(date(ah(650, { p: 'century' })), 'the 7th century AH');
  assert.equal(dateWords(ah(650)), 'AH 650');
  assert.equal(whenWords({ id: 'person/x', cls: 'person', start: ah(600), end: ah(650) } as never), 'born AH 600, died AH 650');
  assert.equal(span(ah(600), ah(650)), 'AH 600 – AH 650');
  assert.equal(span(undefined, ah(650), { until: 'died' }), 'died AH 650');
  assert.equal(span({ y: 1203, p: 'year' }, ah(650)), '1203 – AH 650');
  // Another date stays as it was.
  assert.equal(date({ y: 650, p: 'year' }), '650 CE');
});

test('the page of a record gives the Hijri date and works no second one out of it', () => {
  const store = load();
  const r = [...store.byId.values()].find((x) => x.cls === 'person' && x.start && x.end && x.chapter && !x.flags?.length)!;
  const page = recordPage(store, { ...r, start: ah(600), end: ah(650) }).html;
  assert.match(page, /<dd>AH 600/);
  assert.match(page, /<dd>AH 650/);
  assert.doesNotMatch(page, /<dd>AH 6\d0[^\n]*?\(computed\)/);
  assert.doesNotMatch(page, /\b6[05]0 CE\b|\/(?:year|century)\/(?:600|650|6|7)\//);
});

test('no page of a year or a century of the common era takes a Hijri date; the order of time knows when it was', () => {
  const r = { id: 'person/x', cls: 'person', start: ah(600), end: ah(650) } as never;
  assert.deepEqual([yearsOf(r), centuriesOf(r), isExact(ah(650)), knowsCentury(ah(650))], [[], [], false, false]);
  assert.equal(middle(ah(650)), 1252);
});
