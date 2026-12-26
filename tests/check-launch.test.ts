// The launch check: it names what stands between the museum and its launch, and it never passes on an empty museum.
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { FIRST_WORD_LISTS, MEDIA_PACKS, PEOPLE_FLOORS, STATE_OF_TODAY, TERRITORY_NOTE, TERRITORY_STORY, count, fullness, hasRecord, launchPoints } from '../tools/check/launch.ts';
import { PERSPECTIVES } from '../site/templates/territory.ts';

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

test('the museum is not ready while the sourced note on Western Sahara or the story of the positions is not written', () => {
  // The check and the page ask for the same file and the same story.
  assert.equal(TERRITORY_STORY, PERSPECTIVES);
  assert.equal(TERRITORY_NOTE, 'content/en/note/western-sahara.md');
  // The two points of this rule. A note to verify in a page text may also name Western Sahara: it is another point.
  const about = (points: { file: string; message: string }[]) => points.filter((p) => p.file === TERRITORY_NOTE || p.message.includes(`"${TERRITORY_STORY}"`));
  // Both absent: two points. Each alone: one point. Both there: none.
  assert.equal(about(launchPoints(null, (file) => file !== TERRITORY_NOTE, () => false)).length, 2);
  const noNote = about(launchPoints(null, (file) => file !== TERRITORY_NOTE, () => true));
  assert.deepEqual(noNote.map((p) => p.file), [TERRITORY_NOTE]);
  const noStory = about(launchPoints(null, () => true, (id) => id !== TERRITORY_STORY));
  assert.deepEqual(noStory.map((p) => p.file), ['data/story/']);
  assert.deepEqual(about(launchPoints(null, () => true, () => true)), []);
  // A record is found by its whole id, not by a part of it.
  assert.equal(hasRecord('period/marinids'), true);
  assert.equal(hasRecord('period/marinid'), false);
  // The repository as it is: the points stand exactly while the two are not there.
  assert.equal(about(launchPoints(null)).length, (existsSync(join(ROOT, TERRITORY_NOTE)) ? 0 : 1) + (hasRecord(TERRITORY_STORY) ? 0 : 1));
});

test('the built site is asked only when a folder is given', () => {
  const without = launchPoints(null).filter((p) => p.file.startsWith('dist/'));
  assert.deepEqual(without, []);
  const missing = launchPoints(join(ROOT, 'no-such-dist')).filter((p) => p.file.startsWith('dist/'));
  assert.equal(missing.length, 1);
  assert.match(missing[0]!.message, /not built/);
});

test('too few rulers and living people, no state of today and a missing word list are each a point', () => {
  const about = (points: { file: string; message: string }[]) => points.filter((p) => /rulers have a ruler after them|who may be living|no state of today|no list of its own/.test(p.message));
  const empty = about(launchPoints(null, () => true, () => true, { rulerSteps: 0, living: 0, today: false, words: new Set() }));
  assert.equal(empty.length, 3 + FIRST_WORD_LISTS.length);
  assert.ok(empty.some((p) => p.message === `0 rulers have a ruler after them on the page of the rulers; the floor is ${PEOPLE_FLOORS.rulerSteps}`));
  assert.ok(empty.some((p) => p.message.includes(`Wikidata ${STATE_OF_TODAY}`)));
  // At the floors, with the state and every list, nothing of this is open; one under a floor is a point again.
  const full = { rulerSteps: PEOPLE_FLOORS.rulerSteps, living: PEOPLE_FLOORS.living, today: true, words: new Set(FIRST_WORD_LISTS) };
  assert.deepEqual(about(launchPoints(null, () => true, () => true, full)), []);
  assert.equal(about(launchPoints(null, () => true, () => true, { ...full, living: PEOPLE_FLOORS.living - 1 })).length, 1);
  assert.equal(about(launchPoints(null, () => true, () => true, { ...full, words: new Set(FIRST_WORD_LISTS.slice(1)) })).length, 1);
  // The museum itself is counted from its records, and the count is what the check reports.
  const now = fullness();
  assert.equal(about(launchPoints(null)).length,
    Number(now.rulerSteps < PEOPLE_FLOORS.rulerSteps) + Number(now.living < PEOPLE_FLOORS.living) + Number(!now.today) + FIRST_WORD_LISTS.filter((w) => !now.words.has(w)).length);
});
