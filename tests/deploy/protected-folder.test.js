// The cleanup of islam.museum must spare the folder of this museum. No test asks the network: `fetch` is replaced.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLEANUP, assertProtected, main, protectedFolders } from '../../tools/deploy/protected-folder.mjs';

/** A short copy of the form of the script. A folder in a comment or in another list protects nothing. */
const script = (first, more = '') => `// Folders of other publishers: never deleted here.
import { appendFileSync } from 'node:fs';
const MANIFEST_KEY = '_r2-sync/manifest.json';
const SEPARATE = new Set(['_r2-sync', 'games', // a comment, 'oman'
  ${first}'iraq', "syria"]);
const LANGS = ['ar', 'en'${more}];
const API = \`https://api.example.org/buckets\`;
`;
const WITH = script("'morocco', ");
const WITHOUT = script('', ", 'morocco'");
const serve = (text, status = 200) => {
  const asked = [];
  return { asked, pause: async () => {}, fetch: async (url, init) => { asked.push([url, init.headers['user-agent']]); return new Response(text, { status }); } };
};

test('the list is read from the script, without its comments', () => {
  assert.deepEqual(protectedFolders(WITH), ['_r2-sync', 'games', 'morocco', 'iraq', 'syria']);
  assert.deepEqual(protectedFolders(WITHOUT), ['_r2-sync', 'games', 'iraq', 'syria']);
});

test('the folder of the museum on the list passes; off it, in a comment or in another list, it does not', async () => {
  const good = serve(WITH);
  assert.equal(await assertProtected(good), 'morocco');
  assert.deepEqual(good.asked, [[CLEANUP, 'islam.museum research (https://islam.museum)']]);
  for (const text of [WITHOUT, script("/* 'morocco', */ "), script("'morocco-old', ")]) await assert.rejects(assertProtected(serve(text)), /the folder morocco\/ is not on the list SEPARATE/);
});

test('it fails closed: no answer, another answer, or a script without a plain list', async () => {
  const gone = serve('not found', 404);
  await assert.rejects(assertProtected(gone), /could not be read \(.*HTTP 404.*it is not known whether the folder morocco\/ is safe/);
  assert.equal(gone.asked.length, 3);
  await assert.rejects(assertProtected({ fetch: async () => { throw new TypeError('fetch failed'); }, pause: async () => {} }), /could not be read \(.*fetch failed/);
  for (const text of ['', '<html>', "const KEEP = new Set(['morocco']);", `${WITH}\n${WITH}`, "// const SEPARATE = new Set(['morocco']);"]) await assert.rejects(assertProtected(serve(text)), /was not found/, text.slice(0, 30));
  for (const text of ["const SEPARATE = new Set([...MORE, 'morocco']);", 'const SEPARATE = new Set([]);']) await assert.rejects(assertProtected(serve(text)), /cannot be read/, text);
});

test('the command says what it found, and takes no option', async () => {
  const lines = [];
  await main([], { ...serve(WITH), log: (line) => lines.push(line) });
  assert.deepEqual(lines, ['The cleanup of islam.museum spares the folder morocco/.']);
  await assert.rejects(main(['--force'], serve(WITH)), (error) => error.usage === true);
});
