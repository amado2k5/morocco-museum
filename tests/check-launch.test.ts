// The launch check: it names what stands between the museum and its launch, and it never passes on an empty museum.
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { MEDIA_PACKS, count, launchPoints } from '../tools/check/launch.ts';

// The deploy tools are plain scripts without type declarations, so this one is loaded by its path.
const smokeParts: string = '../tools/deploy/smoke-parts.mjs';
const { PARTS, partFiles } = await import(smokeParts) as { PARTS: string[]; partFiles: (o: { parts: string[]; tilesList: string; mediaIndex: string }) => { part: string; file: string; tool: string }[] };

const ROOT = join(import.meta.dirname, '..');

test('the count of a class is the number of its records', () => {
  assert.equal(count('no-such-class'), 0);
  const dir = join(ROOT, 'data', 'period');
  assert.ok(existsSync(dir) && readdirSync(dir).length > 0);
  assert.equal(count('period'), 21);
});

test('a hall with no record, an empty list and a note to verify are each a point', () => {
  const points = launchPoints(null);
  const about = (re: RegExp) => points.filter((p) => re.test(p.message));
  // While the museum is built this test follows it: a class is a point exactly when it has no record.
  for (const cls of ['person', 'place', 'story', 'object']) {
    assert.equal(about(new RegExp(`no record of the class "${cls}"`)).length, count(cls) === 0 ? 1 : 0, cls);
  }
  for (const p of points) assert.ok(p.file && p.message, 'every point names a file and says what is open');
  // A note to verify is reported with the file and the line of the note.
  for (const p of about(/not yet verified/)) assert.ok(p.file.startsWith('content/') && p.line! > 0);
});

test('a museum without the index of its media packs is not ready: a deploy would stop before it publishes', () => {
  const media = (points: { file: string; message: string }[]) => points.filter((p) => p.file === MEDIA_PACKS);
  // The file is the one that a deploy looks for before it publishes, and the tool that the point names is there.
  assert.equal(MEDIA_PACKS, 'derived/media/packs.json');
  const asked = partFiles({ parts: PARTS, tilesList: 'derived/tiles/tiles.json', mediaIndex: 'derived/media' }).find((f) => f.part === 'media')!;
  assert.deepEqual([asked.file, asked.tool], [MEDIA_PACKS, 'tools/media/pack.ts']);
  assert.ok(existsSync(join(ROOT, asked.tool)));
  // Absent: one point, which names the file and the tool that writes it.
  const absent = media(launchPoints(null, (file) => file !== MEDIA_PACKS));
  assert.equal(absent.length, 1);
  assert.equal(absent[0]!.message, 'the index of the media packs is not in git, so a deploy stops before it publishes; tools/media/pack.ts writes it');
  // There: no point. No other point depends on the file.
  const there = launchPoints(null, () => true);
  assert.deepEqual(media(there), []);
  assert.deepEqual(launchPoints(null, (file) => file !== MEDIA_PACKS).filter((p) => p.file !== MEDIA_PACKS), there.filter((p) => p.file !== MEDIA_PACKS));
  // The repository as it is: the point stands exactly while the file is not in git.
  assert.equal(media(launchPoints(null)).length, existsSync(join(ROOT, MEDIA_PACKS)) ? 0 : 1);
});

test('the built site is asked only when a folder is given', () => {
  const without = launchPoints(null).filter((p) => p.file.startsWith('dist/'));
  assert.deepEqual(without, []);
  const missing = launchPoints(join(ROOT, 'no-such-dist')).filter((p) => p.file.startsWith('dist/'));
  assert.equal(missing.length, 1);
  assert.match(missing[0]!.message, /not built/);
});
