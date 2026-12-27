import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { test } from 'node:test';

// The Python side of the library has unit tests of its own. `npm test` runs only the files that end in .test.ts
// or .test.js, so each Python file is started from here: a test that nothing starts holds no rule.
// They need Python 3 and nothing else: each builds its own small harvest and index in a temporary folder.
const ROOT = resolve(import.meta.dirname, '..');

function python(file: string): void {
  const run = spawnSync('python3', ['-I', file], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.error, undefined, 'python3 must be on the path');
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  // A file that runs no test must not pass: unittest prints "Ran N tests".
  const ran = /Ran (\d+) tests? in/.exec(run.stderr);
  assert.ok(ran && Number(ran[1]) > 0, `${file} ran no test:\n${run.stderr}`);
}

// A folder of the index is found in both Unicode forms, and the address of a leaf leaves out the leaves that the
// reader of the Internet Archive does not show.
test('the citation tools pass their unit tests on the records of the library', () => {
  python('tests/library/test_cite_library.py');
});

// The documents shelf: the build checks every file, and find, page and verify read a document like a book.
test('the documents shelf passes its unit tests', () => {
  python('tests/library/test_documents_shelf.py');
});

// Step 1 of the library ingest: no e-mail address reaches the output, and the output stays under $MUSEUM_WORK.
test('the export of the library passes its unit tests', () => {
  python('tests/library/test_library_export.py');
});

// The section In the library: which name points to which record, and which page of which open book is offered. The tests build a small index.
test('the library matcher passes its unit tests', () => {
  python('tests/library/test_matches.py');
});
