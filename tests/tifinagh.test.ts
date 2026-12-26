import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isIrcam, tifinaghToLatin } from '../tools/ingest/lib/tifinagh.ts';

// The labels are those of the stored copy of Wikidata: Q1028 has "ⵍⵎⵖⵔⵉⴱ" in Tifinagh (zgh) and "Lmɣrib" in Latin letters (shi).
test('a name in Tifinagh gets the Latin form of the IRCAM alphabet', () => {
  assert.equal(tifinaghToLatin('ⵍⵎⵖⵔⵉⴱ'), 'Lmɣrib');
  assert.equal(tifinaghToLatin('ⴰⵎⵓⵔ ⵏ ⵡⴰⴽⵓⵛ'), 'Amur n wakuc');
});

test('a letter outside the IRCAM alphabet gives no Latin form', () => {
  assert.equal(isIrcam('ⵍⵎⵖⵔⵉⴱ'), true);
  // U+2D36 is a Tuareg letter (YADJ).
  assert.equal(tifinaghToLatin('ⴰⴶ'), undefined);
  assert.equal(tifinaghToLatin('Fes'), undefined);
});
