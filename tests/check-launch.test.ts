// The launch check: it names what stands between the museum and its launch, and it never passes on an empty museum.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { DEPLOY_FAMILIES, DEPLOY_MEDIA, DOOR_EXAMPLES, filledPoints, filledToday, storyKinds, launchNotes, resolutionPoints, shelfNumbers, unseenScans, barePeople, doorPictures, LIST_DAYS, STANDING, type Standing, type Filled, MEDIA_ENDINGS, MEDIA_PACKS, mediaKinds, pictureFamilies, PEOPLE_FLOORS, SMOKE_WORD, STATE_OF_TODAY, TERRITORY_NOTE, TERRITORY_STORY, TILES_LIST, count, fullness, hasRecord, launchPoints, textsHold, FOUNDER_OPENING, blockingPoints } from '../tools/check/launch.ts';
import { minNodesFor, WORKFLOW } from '../tools/graph/min-nodes.ts';
import type { R } from '../site/lib/store.ts';
import { GROUP_FROM } from '../site/templates/arabic.ts';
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
  const about = (imports: () => string[]) => launchPoints(null, () => true, () => true, undefined, undefined, undefined, imports).filter((p) => p.file === 'data/_imports/');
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

test('too few rulers and no state of today are each a point; no number of living people is asked for', () => {
  const about = (points: { file: string; message: string }[]) => points.filter((p) => /rulers have a ruler after them|who may be living|no state of today/.test(p.message));
  const empty = about(launchPoints(null, () => true, () => true, { rulerSteps: 0, today: false, pictures: 0, leads: 0, media: new Set(), families: new Set<string>() }));
  assert.equal(empty.length, 2);
  assert.ok(empty.some((p) => p.message === `0 rulers have a ruler after them on the page of the rulers; the floor is ${PEOPLE_FLOORS.rulerSteps}`));
  assert.ok(empty.some((p) => p.message.includes(`Wikidata ${STATE_OF_TODAY}`)));
  // At the floor, with the state, nothing of this is open; one under a floor is a point again.
  const full = { rulerSteps: PEOPLE_FLOORS.rulerSteps, today: true, pictures: 0, leads: 0, media: new Set(Object.keys(DEPLOY_MEDIA)), families: new Set(Object.keys(DEPLOY_FAMILIES)) };
  assert.deepEqual(about(launchPoints(null, () => true, () => true, full)), []);
  assert.equal(about(launchPoints(null, () => true, () => true, { ...full, rulerSteps: PEOPLE_FLOORS.rulerSteps - 1 })).length, 1);
  // The museum itself is counted from its records, and the count is what the check reports.
  const now = fullness();
  assert.equal(about(launchPoints(null)).length,
    Number(now.rulerSteps < PEOPLE_FLOORS.rulerSteps) + Number(!now.today));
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
  const whole = { rulerSteps: PEOPLE_FLOORS.rulerSteps, today: true, pictures: 0, leads: 0, media: new Set(Object.keys(MEDIA_ENDINGS)), families: new Set(Object.keys(asks.families)) };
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

/** A museum in which every part of point 10 is full. */
const FULL: Filled = {
  shares: [{ name: 'lands', share: 1, all: ['land/a', 'land/b'], lack: [] }], chapters: [], doors: [{ label: 'The souk', pictures: DOOR_EXAMPLES }],
  scans: 2, unseen: [], resolutions: [], open: 3, bare: [], words: [{ slug: 'oulad', places: GROUP_FROM, list: true }, { slug: 'douar', places: 0, list: false }], nodes: 2000, floor: minNodesFor(2000), unhashed: [],
};
const said = (more: Partial<Filled>) => filledPoints({ ...FULL, ...more }).map((p) => p.message);

test('what a part of the museum lacks is a point with its name, its count and the first twenty ids', () => {
  assert.deepEqual(said({}), []);
  // T4: the share of a group.
  const ids = Array.from({ length: 25 }, (_, i) => `land/${String(i).padStart(2, '0')}`);
  const [share] = said({ shares: [{ name: 'lands', share: 1, all: ids, lack: ids }] });
  assert.match(share!, /^lands: 0 of 25 have an account; the target is 100 percent \(T4\)/);
  assert.ok(share!.includes('land/19 …') && !share!.includes('land/20'));
  assert.deepEqual(said({ shares: [{ name: 'major', share: 0.8, all: ids, lack: ids.slice(0, 5) }] }), []);
  // T5: a chapter under its floor.
  assert.match(said({ chapters: [{ label: 'After Rome', id: 'period/after-rome', has: 3, floor: 25 }] })[0]!, /"After Rome" has 3 records with an account; its floor is 25/);
  // Each door by its name.
  assert.deepEqual(said({ doors: [{ label: 'The souk', pictures: DOOR_EXAMPLES - 1 }, { label: 'The ksar', pictures: 9 }] }).map((m) => /the door "([^"]+)"/.exec(m)?.[1]), ['The souk']);
  // The scans whose title page nobody has looked at.
  assert.match(said({ unseen: ['source/a-book'] })[0]!, /title page of 1 of 2 scans .*source\/a-book/);
  assert.deepEqual(said({ resolutions: ['the shelf lacks 9999'] }), ['the shelf lacks 9999']);
  assert.match(said({ unhashed: ['place/x', 'place/y'] })[0]!, /^2 record\(s\) made from Wikidata have no hash .*place\/x, place\/y/);
  assert.match(said({ bare: ['person/x'] })[0]!, /^1 of 3 people without a date of death .*person\/x/);
});

test('a story is counted by its text, with or without a record, and once', () => {
  const record = (slug: string, kind: string) => JSON.stringify({ id: `story/${slug}`, kind });
  assert.equal(storyKinds([], []).size, 0);
  assert.equal(storyKinds([{ slug: 'a', kind: 'long-view' }], []).size, 1, 'a text without a record');
  assert.equal(storyKinds([{ slug: 'a', kind: 'long-view' }], [record('a', 'tour'), '']).size, 1, 'both are one story');
  assert.deepEqual([...storyKinds([{ slug: 'a', kind: 'long-view' }], [record('b', 'tour')])], [['story/b', 'tour'], ['story/a', 'long-view']]);
  // The museum: as many as there are texts, or more.
  const texts = readdirSync(join(ROOT, 'content', 'en', 'story')).filter((f) => f.endsWith('.md')).length;
  assert.ok(texts > 0 && count('story') >= texts);
  assert.ok(!launchPoints(null).some((p) => /no record of the class "story"|^0 stories/.test(p.message)));
});

test('a list of a first word is asked for only when the records of a hundred places or more begin with it', () => {
  const words = [{ slug: 'oulad', places: GROUP_FROM, list: false }, { slug: 'ait', places: GROUP_FROM - 1, list: false }, { slug: 'douar', places: 0, list: false }];
  assert.equal(GROUP_FROM, 100);
  const points = said({ words });
  assert.equal(points.length, 1);
  assert.match(points[0]!, /for the 100 places whose name begins with "oulad"/);
  // The words that no list is asked for are named.
  assert.match(launchNotes({ ...FULL, words }).join('\n'), /no list is asked: ait 99, douar 0/);
  assert.match(launchNotes({ ...FULL, bare: ['person/x'] })[0]!, /without a date of death: 3, 2 of them/);
});

test('the resolutions: one newer than the shelf, an old reading, and no list are points; a note says nothing', () => {
  const shelf = [{ type: 'resolution', symbol: 'S/RES/11 (2001)' }, { type: 'resolution', symbol: 'S/RES/13 (2003)' }, { type: 'report', symbol: 'S/2004/14' }, { symbol: null }];
  const row = (number: number, on_shelf: boolean) => ({ number, year: 2001, date: null, url: null, on_shelf });
  const list = (...listed: Standing['listed'] & object): Standing => ({ as_of: '2026-12-01', listed });
  const points = (s: Standing | undefined, today = '2026-12-26') => resolutionPoints(s, shelf, today);
  assert.deepEqual(points(list(row(11, true), row(13, true))), []);
  assert.deepEqual(points(list(row(9, false), row(11, true), row(12, false), row(13, true))), [], 'an old one that the shelf lacks is no point');
  assert.match(points(list(row(12, false), row(13, true), row(14, false), row(15, false)))[0]!, /names 2 resolution\(s\) .*newest one of the shelf of documents \(13\): 14, 15$/);
  assert.match(points(list(row(14, true)))[0]!, /\(13\): 14$/, 'the shelf itself is asked, not the word of the row');
  assert.match(points(undefined)[0]!, /there is no list/);
  assert.match(points({ as_of: '2026-12-26', listed: [] })[0]!, /there is no list/);
  const whole = list(row(11, true));
  assert.deepEqual(points(whole, '2027-03-01'), [], `${LIST_DAYS} days`);
  assert.match(points(whole, '2027-03-02')[0]!, /was read on 2026-12-01; a launch asks for a reading of the last 90 days/);
  assert.equal(points({ listed: whole.listed }).length, 1, 'a list without its day');
  assert.equal(points(whole, '2026-11-30').length, 1, 'a day that is still to come');
});

test('the list of the resolutions can be behind the shelf: a later document of the Council is a point by its name', () => {
  const listed = [{ number: 11, year: 2001, date: null, url: null, on_shelf: true }];
  const list: Standing = { as_of: '2026-12-01', list_updated: '2025-11-27', listed };
  const own = { type: 'resolution', symbol: 'S/RES/11 (2001)', label: 'Resolution 11', body: 'Security Council of the United Nations', date: '2001-01-01' };
  const meeting = (date: string) => ({ type: null, symbol: null, label: 'Western Sahara - Security Council, 99th meeting', body: 'UN Web TV', date });
  const points = (shelf: Parameters<typeof resolutionPoints>[1], s = list) => resolutionPoints(s, shelf, '2026-12-26');
  assert.deepEqual(points([own, meeting('2025-11-27')]), []);
  const said = points([own, meeting('2025-11-28')]);
  assert.equal(said.length, 1);
  assert.match(said[0]!, /last changed on 2025-11-27, .*"Western Sahara - Security Council, 99th meeting" of 2025-11-28: look for a resolution of that meeting/);
  assert.equal(points([own, { ...own, symbol: 'S/2026/1', type: 'letter', date: '2026-01-01' }]).length, 1, 'a paper of the Council itself');
  assert.deepEqual(points([own, { label: 'Statement attributable to the Spokesperson', body: 'Spokesperson for the Secretary-General of the United Nations', date: '2026-10-31' }]), [], 'the Secretary-General is not the Council');
  assert.equal(points([own, meeting('2026-12-02')], { as_of: '2026-12-01', listed }).length, 1, 'a list without its day is as old as its reading');
});

test('a review covers only the matching minutes and video when all drafts failed', () => {
  const { resolutions } = JSON.parse(readFileSync(join(ROOT, STANDING), 'utf8')) as { resolutions: Required<Standing> };
  const { documents } = JSON.parse(readFileSync(join(ROOT, 'schema', 'documents.json'), 'utf8')) as { documents: Parameters<typeof resolutionPoints>[1] };
  const review = resolutions.meetings[0]!;
  const points = (s: Standing, shelf = documents) => resolutionPoints(s, shelf, resolutions.as_of);
  assert.deepEqual(points(resolutions), []);
  assert.equal(points({ ...resolutions, meetings: [] }).length, 2);
  assert.equal(points({ ...resolutions, meetings: [{ ...review, votes: [] }] }).length, 2);
  assert.equal(points({ ...resolutions, meetings: [{ ...review, votes: review.votes.map((v) => ({ ...v, veto: false })) }] }).length, 2);
  assert.equal(points(resolutions, documents.filter((d) => d.slug !== review.record)).length, 1);
  assert.equal(points(resolutions, [...documents, { body: 'Security Council of the United Nations', date: review.date, symbol: 'S/2026/999' }]).length, 1);
  const citations = JSON.parse(readFileSync(join(ROOT, 'content/en/note/western-sahara.cites.json'), 'utf8')).cites;
  for (const vote of review.votes) {
    assert.ok(citations.some((c: { s: string; loc: string; status: string }) =>
      c.s === `source/${review.record}` && c.loc === `p.${vote.page}` && c.status === 'verified'), vote.draft);
  }
});

test('the list of the resolutions agrees with the shelf, and each resolution stands once with an address or none', () => {
  const { resolutions } = JSON.parse(readFileSync(join(ROOT, STANDING), 'utf8')) as { resolutions: Required<Standing> };
  const { documents } = JSON.parse(readFileSync(join(ROOT, 'schema', 'documents.json'), 'utf8'));
  const there = shelfNumbers(documents);
  assert.ok(there.size > 0);
  assert.match(resolutions.list_updated, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(resolutions.listed.filter((r) => r.on_shelf !== there.has(r.number)).map((r) => r.number), []);
  assert.deepEqual([...there].filter((n) => !resolutions.listed.some((r) => r.number === n)), []);
  assert.equal(new Set(resolutions.listed.map((r) => r.number)).size, resolutions.listed.length);
  for (const r of resolutions.listed) assert.ok((r.url === null || /^https?:\/\//.test(r.url)) && (r.date === null || r.date.startsWith(`${r.year}-`)), String(r.number));
});

test('a scan was seen when a row names its record and its volume, with a day and what the page says', () => {
  const scans = [{ id: 'source/a', x: { vols: [{ v: '1' }, { v: '2' }] } }, { id: 'source/b', x: { vols: [{ v: '1' }] } }] as unknown as R[];
  const good = ['source/a', '1', '2026-12-26', 'The title and the year are those of the record.'];
  assert.deepEqual(unseenScans(scans, []), { all: 3, unseen: ['source/a, volume 1', 'source/a, volume 2', 'source/b'] });
  assert.deepEqual(unseenScans(scans, [good]).unseen, ['source/a, volume 2', 'source/b'], 'one volume is not the other');
  assert.deepEqual(unseenScans(scans, [good, ['source/a', 2, '2026-12-26', 'Volume two.'], ['source/b', '1', '2026-12-26', 'As above.']]).unseen, []);
  for (const row of [['source/b'], ['source/b', '1'], ['source/b', '1', '2026-12-26'], ['source/b', '1', '2026-12-26', ''], ['source/b', '1', '2026-12-26', ' . '], ['source/b', '1', '', 'Seen by a person.']]) {
    assert.ok(unseenScans(scans, [row]).unseen.includes('source/b'), JSON.stringify(row));
  }
});

test('a person without a date of death needs an official text or a study; a door counts the records with a picture', () => {
  const kinds: Record<string, string> = { 'source/web': 'web-page', 'source/study': 'book', 'source/law': 'document' };
  const person = (id: string, sources: string[], end?: object) => ({ id, src: sources.map((s) => ({ id: s })), ...(end ? { end } : {}) }) as unknown as R;
  const people = [person('person/bare', ['source/web']), person('person/none', []), person('person/studied', ['source/web', 'source/study']), person('person/official', ['source/law']), person('person/dead', ['source/web'], { y: 1900 })];
  assert.deepEqual(barePeople(people, (id) => kinds[id] ?? ''), { open: 4, bare: ['person/bare', 'person/none'] });
  const r = (id: string) => ({ id }) as R;
  const doors = doorPictures([{ id: 'door/a', label: 'A' }, { id: 'door/b', label: 'B' }], new Map([['door/a', [r('x'), r('y')]]]), (x) => x.id === 'x');
  assert.deepEqual(doors, [{ label: 'A', pictures: 1 }, { label: 'B', pictures: 0 }]);
  assert.equal(said({ doors }).length, 2);
});

test('MIN_NODES is 80 percent of the measured nodes, rounded down to a thousand, and another value is a point', () => {
  assert.deepEqual([1249, 1250, 1940, 2500, 81_234].map(minNodesFor), [1000, 1000, 1000, 2000, 64_000]);
  const graph = (more: Partial<Filled>) => launchPoints(null, () => true, () => true, fullness(), undefined, { ...FULL, ...more }).filter((p) => p.file === WORKFLOW).map((p) => p.message);
  assert.deepEqual(graph({}), []);
  assert.match(graph({ nodes: 5000 })[0]!, /MIN_NODES is 1000; 80 percent of the 5000 measured nodes, rounded down to a thousand, is 4000/);
  assert.match(graph({ nodes: 500 })[0]!, /has 500 nodes; the sync workflow refuses fewer than 1000/, 'a small graph does not lower the floor');
  assert.match(graph({ floor: 0 })[0]!, /MIN_NODES is 0; .* is 1000/, 'a floor of nothing guards nothing');
});

test('the museum itself: each count of point 10 is a count of its records', () => {
  const f = filledToday();
  assert.equal(f.doors.length, 8);
  assert.ok(f.unseen.length <= f.scans && f.bare.length <= f.open);
  assert.ok(f.words.some((w) => w.slug === 'oulad' && w.places > 0));
  assert.ok(launchPoints(null).length >= filledPoints(f).length);
});

test('the founder opening of 28 December 2026: points are listed, none blocks a deploy', () => {
  assert.equal(FOUNDER_OPENING.date, '2026-12-28');
  assert.match(FOUNDER_OPENING.direction, /open for public and for crawlers and for ai agents/);
  // Even with points open, nothing blocks; the points themselves are still counted above.
  assert.deepEqual(blockingPoints([{ file: 'content/en/x.md', message: 'a claim is not yet verified' }]), []);
  assert.deepEqual(blockingPoints([]), []);
});
