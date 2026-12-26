// The launch check: it names what stands between the museum and its launch, and it never passes on an empty museum.
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { DEPLOY_FAMILIES, DEPLOY_MEDIA, FIRST_WORD_LISTS, MEDIA_ENDINGS, MEDIA_PACKS, mediaKinds, pictureFamilies, PEOPLE_FLOORS, SMOKE_WORD, STATE_OF_TODAY, TERRITORY_NOTE, TERRITORY_STORY, TILES_LIST, count, fullness, hasRecord, launchPoints, textsHold } from '../tools/check/launch.ts';
import { PERSPECTIVES } from '../site/templates/territory.ts';
import { stateProblems } from '../tools/ingest/lib/imports.ts';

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
  // The point about the file itself; the points about what the index lists have a test of their own below.
  const media = (points: { file: string; message: string }[]) => points.filter((p) => p.file === MEDIA_PACKS && !p.message.startsWith('the index of the media lists no '));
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
  // A story is made from its text, so it is written when its record is there or when its text and its cards are.
  const storyFile = (file: string) => file.startsWith(`content/en/${TERRITORY_STORY}.`);
  // Both absent: two points. Each alone: one point. Both there: none.
  assert.equal(about(launchPoints(null, (file) => file !== TERRITORY_NOTE && !storyFile(file), () => false)).length, 2);
  const noNote = about(launchPoints(null, (file) => file !== TERRITORY_NOTE, () => true));
  assert.deepEqual(noNote.map((p) => p.file), [TERRITORY_NOTE]);
  const noStory = about(launchPoints(null, (file) => !storyFile(file), (id) => id !== TERRITORY_STORY));
  assert.deepEqual(noStory.map((p) => p.file), ['content/en/story/']);
  // The text and the cards alone are enough; the text without the cards is not.
  assert.deepEqual(about(launchPoints(null, () => true, (id) => id !== TERRITORY_STORY)), []);
  assert.equal(about(launchPoints(null, (file) => !file.endsWith('.views.json'), (id) => id !== TERRITORY_STORY)).length, 1);
  assert.deepEqual(about(launchPoints(null, () => true, () => true)), []);
  // A record is found by its whole id, not by a part of it.
  assert.equal(hasRecord('period/marinids'), true);
  assert.equal(hasRecord('period/marinid'), false);
  // The repository as it is: the points stand exactly while the two are not there.
  const written = hasRecord(TERRITORY_STORY) || ['md', 'views.json'].every((x) => existsSync(join(ROOT, `content/en/${TERRITORY_STORY}.${x}`)));
  assert.equal(about(launchPoints(null)).length, (existsSync(join(ROOT, TERRITORY_NOTE)) ? 0 : 1) + (written ? 0 : 1));
});

test('a list of imported files that is older than the newest manifests is a point', () => {
  const about = (imports: () => string[]) => launchPoints(null, () => true, () => true, undefined, undefined, imports).filter((p) => p.file === 'data/_imports/');
  assert.deepEqual(about(() => []), []);
  assert.deepEqual(about(() => ['the list of met is older than the newest manifests: 2 gone']).map((p) => p.message), ['the list of met is older than the newest manifests: 2 gone']);
  // The repository as it is.
  assert.deepEqual(launchPoints(null).filter((p) => p.file === 'data/_imports/').map((p) => p.message), stateProblems());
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
  const empty = about(launchPoints(null, () => true, () => true, { rulerSteps: 0, living: 0, today: false, words: new Set(), pictures: 0, leads: 0, media: new Set(), families: new Set<string>() }));
  assert.equal(empty.length, 3 + FIRST_WORD_LISTS.length);
  assert.ok(empty.some((p) => p.message === `0 rulers have a ruler after them on the page of the rulers; the floor is ${PEOPLE_FLOORS.rulerSteps}`));
  assert.ok(empty.some((p) => p.message.includes(`Wikidata ${STATE_OF_TODAY}`)));
  // At the floors, with the state and every list, nothing of this is open; one under a floor is a point again.
  const full = { rulerSteps: PEOPLE_FLOORS.rulerSteps, living: PEOPLE_FLOORS.living, today: true, words: new Set(FIRST_WORD_LISTS), pictures: 0, leads: 0, media: new Set(Object.keys(DEPLOY_MEDIA)), families: new Set(Object.keys(DEPLOY_FAMILIES)) };
  assert.deepEqual(about(launchPoints(null, () => true, () => true, full)), []);
  assert.equal(about(launchPoints(null, () => true, () => true, { ...full, living: PEOPLE_FLOORS.living - 1 })).length, 1);
  assert.equal(about(launchPoints(null, () => true, () => true, { ...full, words: new Set(FIRST_WORD_LISTS.slice(1)) })).length, 1);
  // The museum itself is counted from its records, and the count is what the check reports.
  const now = fullness();
  assert.equal(about(launchPoints(null)).length,
    Number(now.rulerSteps < PEOPLE_FLOORS.rulerSteps) + Number(now.living < PEOPLE_FLOORS.living) + Number(!now.today) + FIRST_WORD_LISTS.filter((w) => !now.words.has(w)).length);
});

test('a museum without the list of its tile archives, or without the word of the smoke test in its texts, is not ready', async () => {
  // The names are those that a deploy uses.
  const parts: string = '../tools/deploy/smoke-parts.mjs';
  const { TEXTS_WORD } = await import(parts) as { TEXTS_WORD: string };
  assert.equal(SMOKE_WORD, TEXTS_WORD);
  const asked = partFiles({ parts: PARTS, tilesList: TILES_LIST, mediaIndex: 'derived/media' }).find((f) => f.part === 'atlas')!;
  assert.deepEqual([asked.file, asked.tool], [TILES_LIST, 'tools/maps/tile-list.mjs']);
  const tiles = (points: { file: string }[]) => points.filter((p) => p.file === TILES_LIST);
  assert.equal(tiles(launchPoints(null, (file) => file !== TILES_LIST)).length, 1);
  assert.equal(tiles(launchPoints(null, () => true)).length, 0);
  // The texts: the word is found by its stem in the file of its first two letters, as the search page finds it.
  const dist = mkdtempSync(join(tmpdir(), 'launch-texts-'));
  assert.equal(textsHold(dist, SMOKE_WORD), false);
  mkdirSync(join(dist, 'search', 'text', 'w'), { recursive: true });
  writeFileSync(join(dist, 'search', 'text', 'w', 'at.json'), JSON.stringify({ v: 1, w: { atlantic: [0, 1] } }));
  assert.equal(textsHold(dist, SMOKE_WORD), false);
  // The files hold the stems of the words, as the search page asks for them.
  const { stem } = await import('../site/scripts/search-text.js');
  writeFileSync(join(dist, 'search', 'text', 'w', 'at.json'), JSON.stringify({ v: 1, w: { atlantic: [0, 1], [stem('atlas')]: [3, 2] } }));
  assert.equal(textsHold(dist, SMOKE_WORD), true);
});

test('the media: a kind that a deploy asks for and the index does not list, and pictures without a review, are points', async () => {
  const parts: string = '../tools/deploy/smoke-parts.mjs';
  const { MEDIA_KINDS } = await import(parts) as { MEDIA_KINDS: string[] };
  assert.deepEqual(Object.keys(DEPLOY_MEDIA).sort(), [...MEDIA_KINDS].sort());
  assert.deepEqual(DEPLOY_MEDIA, {}, 'the museum holds pictures only (decision D71)');
  // The rule itself, for a museum that has all three kinds and a family of their stills.
  const asks = { media: MEDIA_ENDINGS, families: { av: 'the stills', ...DEPLOY_FAMILIES } };
  const whole = { rulerSteps: PEOPLE_FLOORS.rulerSteps, living: PEOPLE_FLOORS.living, today: true, words: new Set(FIRST_WORD_LISTS), pictures: 0, leads: 0, media: new Set(Object.keys(MEDIA_ENDINGS)), families: new Set(Object.keys(asks.families)) };
  const media = (points: { file: string; message: string }[]) => points.filter((p) => p.file === MEDIA_PACKS).map((p) => p.message);
  assert.deepEqual(media(launchPoints(null, () => true, () => true, whole, asks)), []);
  assert.deepEqual(media(launchPoints(null, () => true, () => true, { ...whole, media: new Set() })), [], 'a kind that the museum does not hold is no point');
  const few = media(launchPoints(null, () => true, () => true, { ...whole, media: new Set(['film']) }, asks));
  assert.equal(few.length, 2);
  assert.match(few[0]!, /^the index of the media lists no model \(a file that ends in \.glb\)/);
  assert.match(few[1]!, /^the index of the media lists no sound \(a file that ends in \.m4a\)/);
  // Without the index the one point is that the index is absent.
  assert.equal(media(launchPoints(null, (file) => file !== MEDIA_PACKS, () => true, { ...whole, media: new Set() }, asks)).length, 1);
  // Pictures that nobody has looked at.
  const review = (full: typeof whole) => launchPoints(null, () => true, () => true, full).filter((p) => p.file === 'schema/picture-links.json');
  assert.equal(review({ ...whole, pictures: 12, leads: 0 }).length, 1);
  assert.equal(review({ ...whole, pictures: 12, leads: 3 }).length, 0);
  assert.equal(review({ ...whole, pictures: 0, leads: 0 }).length, 0);
  // The reader of the index finds a kind by the ending of a key.
  const dir = mkdtempSync(join(tmpdir(), 'launch-media-'));
  assert.deepEqual([...mediaKinds(dir)], []);
  writeFileSync(join(dir, 'files-00.jsonl'), `${JSON.stringify({ k: 'ans/1-960.avif', h: 'a'.repeat(64), n: 1, p: 'pack-0001.tar' })}\n`);
  writeFileSync(join(dir, 'files-av00.jsonl'), `${JSON.stringify({ k: 'film/a-walk.mp4', h: 'b'.repeat(64), n: 9, p: 'av-0001.tar' })}\n`);
  assert.deepEqual([...mediaKinds(dir)], ['film']);
  // A family of pictures that the index lacks is a point too; a film is no picture of its family.
  assert.deepEqual([...pictureFamilies(dir)], ['pack']);
  writeFileSync(join(dir, 'files-share00.jsonl'), `${JSON.stringify({ k: 'share/1.jpg', h: 'c'.repeat(64), n: 3, p: 'share-0001.tar' })}\n`);
  assert.deepEqual([...pictureFamilies(dir)].sort(), ['pack', 'share']);
  const lacks = media(launchPoints(null, () => true, () => true, { ...whole, families: new Set(['pack', 'share']) }, asks));
  assert.equal(lacks.length, 1);
  assert.match(lacks[0]!, /^the index of the media lists no picture of the family "av" \(/);
  assert.equal(media(launchPoints(null, (file) => file !== MEDIA_PACKS, () => true, { ...whole, families: new Set() }, asks)).length, 1);
});
