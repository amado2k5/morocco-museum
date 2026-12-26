// The comparison of two builds (target T17, decision D77). The builds themselves are run by `npm run check:deterministic`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { differences, firstDifference, hashes } from '../tools/check/deterministic.ts';

test('two folders: a file that differs in one byte, and a file that one build alone made, are found', () => {
  const dir = mkdtempSync(join(tmpdir(), 'two-builds-'));
  try {
    for (const name of ['a', 'b']) {
      mkdirSync(join(dir, name, 'place', 'fez'), { recursive: true });
      writeFileSync(join(dir, name, 'index.html'), 'the same');
      writeFileSync(join(dir, name, 'place', 'fez', 'index.html'), 'one page');
    }
    const of = () => differences(hashes(join(dir, 'a')), hashes(join(dir, 'b')));
    assert.equal(hashes(join(dir, 'a')).size, 2);
    assert.deepEqual(of(), []);
    writeFileSync(join(dir, 'b', 'place', 'fez', 'index.html'), 'one pagE');
    writeFileSync(join(dir, 'b', 'robots.txt'), 'x');
    writeFileSync(join(dir, 'a', 'llms.txt'), 'x');
    assert.deepEqual(of(), ['llms.txt: only the first build made it', 'place/fez/index.html: the bytes differ', 'robots.txt: only the second build made it']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the first difference is named by its line, with the words of both', () => {
  assert.equal(firstDifference('a\nmade at 10:00\nc', 'a\nmade at 11:00\nc'), 'line 2: "made at 10:00" and "made at 11:00"');
  assert.equal(firstDifference('a', 'a\nb'), 'line 2: "" and "b"');
});
