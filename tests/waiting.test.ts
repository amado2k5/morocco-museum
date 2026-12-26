// The tests that wait for records (tests/lib/records.ts): when a test waits, and when it runs.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { hasRecords, shardsOf, waitFor, waitForSource } from './lib/records.ts';

test('a class has records when one of its shards holds a line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'waiting-'));
  assert.deepEqual(shardsOf('media', dir), []);
  assert.equal(hasRecords('media', dir), false);
  mkdirSync(join(dir, 'media'));
  // An empty shard, a file of the drive ("._"), and a file that is no shard are no records.
  writeFileSync(join(dir, 'media', 'commons-00.jsonl'), '');
  writeFileSync(join(dir, 'media', '._commons-01.jsonl'), 'x');
  writeFileSync(join(dir, 'media', 'notes.txt'), 'x');
  assert.deepEqual(shardsOf('media', dir).map((f) => f.slice(f.lastIndexOf('/') + 1)), ['commons-00.jsonl']);
  assert.equal(hasRecords('media', dir), false);
  writeFileSync(join(dir, 'media', 'met-00.jsonl'), '{"id":"media/met-1"}\n');
  assert.equal(hasRecords('media', dir), true);
});

test('a test for the records of one source waits for that source, not for any record of the class', () => {
  const dir = mkdtempSync(join(tmpdir(), 'waiting-'));
  mkdirSync(join(dir, 'media'));
  writeFileSync(join(dir, 'media', 'met-00.jsonl'), '{"id":"media/met-1"}\n');
  writeFileSync(join(dir, 'media', 'commons-00.jsonl'), '');
  writeFileSync(join(dir, 'media', 'commons-plates-00.jsonl'), '{"id":"media/plate-1"}\n');
  assert.deepEqual(waitForSource('media', 'met', dir), {});
  // The shard of the source is empty, and the shard of another source whose name begins the same way does not count.
  assert.deepEqual(waitForSource('media', 'commons', dir), { skip: 'the museum has no records of the class media from the source commons yet' });
  assert.deepEqual(waitForSource('media', 'commons-plates', dir), {});
  assert.deepEqual(waitForSource('object', 'met', dir), { skip: 'the museum has no records of the class object from the source met yet' });
  writeFileSync(join(dir, 'media', 'commons-01.jsonl'), '{"id":"media/commons-1"}\n');
  assert.deepEqual(waitForSource('media', 'commons', dir), {});
});

test('a test that waits says which class it waits for, and a call without a class is a fault', () => {
  assert.deepEqual(waitFor('no-such-class'), { skip: 'the museum has no records of the class no-such-class yet' });
  assert.deepEqual(waitFor('no-such-class', 'nor-this-one'), { skip: 'the museum has no records of the class no-such-class, nor-this-one yet' });
  // The chapters are in every state of the museum.
  assert.deepEqual(waitFor('no-such-class', 'period'), {});
  assert.throws(() => waitFor(), /needs the name of a class/);
});
