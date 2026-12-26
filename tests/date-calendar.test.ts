// Version 1 stores a date in the Gregorian or the Julian calendar. A date that a source gives in the Hijri calendar is stored converted, with the source's words in its note.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { recordPage } from '../site/templates/record.ts';
import { CALENDARS, dateProblem } from '../tools/check/records.ts';

test('a date is Gregorian or Julian; every other calendar is refused, the Hijri one too', () => {
  assert.deepEqual(CALENDARS, ['gregorian', 'julian']);
  for (const cal of [undefined, 'gregorian', 'julian']) assert.equal(dateProblem({ y: 1252, p: 'year', ...(cal ? { cal } : {}) }, 'start'), null);
  for (const cal of ['hijri', 'Hijri', 'islamic', 'persian', '', 1, null]) assert.equal(dateProblem({ y: 650, p: 'year', cal }, 'start'), 'start.cal is not gregorian or julian');
  // A message goes to a public log and repeats nothing of the record.
  assert.equal(dateProblem({ y: 650, p: 'some words' }, 'end'), 'end.p is not a precision');
});

test('the page of a record gives the words of the source beside the converted year, and no computed Hijri year', () => {
  const store = load();
  const r = [...store.byId.values()].find((x) => x.cls === 'person' && x.start && x.end && x.chapter && !x.flags?.length)!;
  const page = recordPage(store, { ...r, start: { y: 1252, p: 'year', note: 'AH 650', s: 0 } }).html;
  assert.match(page, /<dd>1252[^\n]*?<span class="derived">AH 650<\/span>/);
  assert.equal(page.match(/<dd>1252[^\n]*?<\/dd>/)![0].match(/AH|Hijri/g)!.length, 1);
});
