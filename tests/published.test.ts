// An id that the published version has is permanent; where git cannot answer, the careful side is taken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wasPublished } from '../tools/ingest/lib/published.ts';

test('an id of the published version, one that no version has, and a version that git does not know', () => {
  assert.equal(wasPublished('state/marinid-sultanate', 'HEAD'), true);
  assert.equal(wasPublished('person/nobody-has-this-id-0', 'HEAD'), false);
  assert.equal(wasPublished('person/nobody-has-this-id-0', 'no-such-version'), true);
});
