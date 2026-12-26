// The checks `addresses` and `images`: no published address is lost; no picture that may not be shown is on a page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../tools/check/lib.ts';
import { idsOf, loadFormer, lockFaults, lockFormFaults, lockLeft, lockText, lostIds, ownAddresses, readLock, recordPages, writeLock, addressProblems, LOCK } from '../tools/check/addresses.ts';
import { BUILT, lockedCheck, pictureProblems, type PictureRules } from '../tools/check/built.ts';

test('the ids and the former ids are read from the lines of a shard', () => {
  const text = '{"id":"place/a","kind":"village"}\n{"id":"place/b","aliases":["place/c","place/d"],"kind":"village"}\n';
  assert.deepEqual(idsOf(text), { ids: ['place/a', 'place/b'], aliases: ['place/c', 'place/d'] });
});

test('an address is lost when it has no record, no heir that lives, and no reason', () => {
  const today = new Set(['object/met-1', 'place/a']);
  const list = { former: { 'object/old': 'object/met-1', 'object/older': 'object/met-2' }, gone: { 'place/x': 'It was no place.', 'place/y': ' ' } };
  assert.deepEqual(lostIds(['place/a', 'object/old', 'object/older', 'place/x', 'place/y', 'place/z', 'place/z'], today, list), ['object/older', 'place/y', 'place/z']);
});

test('the list of former addresses is well formed', () => {
  const { former, gone } = loadFormer();
  for (const [from, to] of Object.entries(former)) {
    assert.match(from, /^[a-z]+\/[a-z0-9-]+$/);
    assert.match(to, /^[a-z]+\/[a-z0-9-]+$/);
    assert.ok(!(to in former), `${from} leads to ${to}, which is itself a former address`);
    assert.ok(!(from in gone), `${from} is in both lists`);
  }
  for (const [id, why] of Object.entries(gone)) assert.ok(why.trim().length > 10, id);
});

test('the list of the pages that are no record: an address is a page or a redirect, and every such page is in it', () => {
  const pages = new Set(['/', '/time/']);
  assert.deepEqual(lockFaults(['/', '/old/', '/time/'], ['/', '/time/'], pages, { '/old/': '/time/' }), []);
  assert.match(lockFaults(['/', '/old/', '/time/'], ['/', '/time/'], pages, {}).join(), /^the address \/old\/ is not in the build and leads nowhere/);
  assert.match(lockFaults(['/', '/toString/'], ['/'], pages, {}).join(), /toString/);
  assert.match(lockFaults(['/'], ['/', '/time/'], pages, {}).join(), /^the page \/time\/ is not in the file/);
  assert.deepEqual(lockFormFaults(lockText(['/time/', '/', '/'])), []);
  for (const [text, said] of [[undefined, /no list/], ['\n', /no list/], ['/time/\n/\n', /not sorted/], ['/\n/\n', /twice/], ['/time\n', /is no address/], ['https://x.example/\n', /is no address/]] as const) assert.match(lockFormFaults(text).join(), said);
  // A line that the published version has does not leave the file by hand.
  assert.deepEqual(lockLeft('/\n/old/\n/time/\n', '/\n/time/\n'), ['/old/']);
  assert.deepEqual(lockLeft('', '/\n'), []);
  assert.deepEqual(lockFormFaults(readLock()), [], 'the list of the museum');
});

test('the pages of records and the later pages of a list are not in the list; a numbered page of its own is', () => {
  const pages = ['/', '/place/', '/place/atlas/', '/people/', '/people/2/', '/people/3/', '/century/', '/century/2/', '/place/x/', '/place/x/i-held/', '/year/2/', '/people/5/'];
  const { addresses, later } = ownAddresses(pages, new Set(['/place/x/']), (u) => u.startsWith('/people/'));
  assert.deepEqual(addresses, ['/', '/century/', '/century/2/', '/people/', '/people/5/', '/place/', '/place/atlas/', '/place/x/i-held/', '/year/2/']);
  assert.equal(later, 2);
});

test('a page under the word of a class that is no record is in the list of the museum', () => {
  const records = recordPages();
  assert.ok(records.has('/land/rif/') && records.has('/place/fez/'));
  const locked = readLock()!.split('\n');
  for (const a of ['/land/arabic/', '/land/atlas/', '/land/places/', '/land/routes/']) assert.deepEqual([records.has(a), locked.includes(a)], [false, true], a);
});

/** A small build: pages by their address, and the redirect table. */
function build(t: { after(f: () => void): void }, pages: Record<string, string>, map: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'museum-lock-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [url, html] of Object.entries(pages)) { mkdirSync(join(dir, url), { recursive: true }); writeFileSync(join(dir, url, 'index.html'), html); }
  mkdirSync(join(dir, '_meta'));
  writeFileSync(join(dir, '_meta', 'redirects.json'), JSON.stringify({ v: 1, map }));
  return dir;
}

test('the check "locked" reports what the list and the build do not share, and `npm run check` runs it', (t) => {
  const dist = build(t, { '/': '', '/time/': '', '/list/': '', '/list/2/': '<a rel="prev" href="/list/">' }, { '/old/': '/time/' });
  assert.deepEqual(lockedCheck.run(dist, '/\n/list/\n/old/\n/time/\n'), []);
  const said = lockedCheck.run(dist, '/\n/gone/\n/list/\n').map((p) => `${p.file}: ${p.message}`);
  assert.equal(said.length, 2);
  assert.match(said[0]!, /^site\/addresses\.lock: the address \/gone\/ is not in the build/);
  assert.match(said[1]!, /^site\/addresses\.lock: the page \/time\/ is not in the file/);
  assert.match(lockedCheck.run(join(dist, 'none'), '/\n')[0]!.message, /not built/);
  assert.ok(BUILT.includes(lockedCheck));
  // The runner itself knows the name, and the check of the built site asks for it.
  assert.match(spawnSync(process.execPath, [join(ROOT, 'tools', 'check', 'run.ts'), 'no-such-check'], { encoding: 'utf8' }).stderr, /Known: .*\blocked\b/);
  assert.match(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts['check:built'], / locked /);
});

test('the check "addresses" compares the list with the published one, and looks at its form', () => {
  // The published version is here the commit itself: only the text of today's list differs.
  const at = (text: string) => addressProblems('HEAD', text, '/\n/old/\n/time/\n').filter((p) => p.file === LOCK).map((p) => p.message);
  assert.deepEqual(at('/\n/new/\n/old/\n/time/\n'), []);
  assert.match(at('/\n/time/\n').join('|'), /^the address \/old\/ of the published version has left the file[^|]*$/);
  assert.match(at('/time/\n/old/\n/\n').join('|'), /^the addresses are not sorted[^|]*$/);
  assert.match(at('').join('|'), /there is no list/);
  // Without a text of its own it reads the published file.
  assert.equal(addressProblems('HEAD', '/\n').filter((p) => / has left the file/.test(p.message)).length > 1000, true);
});

test('the tool that writes the list keeps every line, and says which address leads nowhere', (t) => {
  const dist = build(t, { '/': '', '/new/': '', '/land/rif/': '' }, { '/old/': '/new/' });
  const file = join(dist, 'addresses.lock');
  const lines: string[] = [];
  writeFileSync(file, '/\n/lost/\n/old/\n');
  assert.equal(writeLock((line) => lines.push(line), dist, file), 1);
  assert.equal(readFileSync(file, 'utf8'), '/\n/lost/\n/new/\n/old/\n');
  assert.ok(lines.includes('+ /new/') && lines.some((l) => l.startsWith('/lost/ leads nowhere now and stays')), lines.join('\n'));
  writeFileSync(file, '/\n/old/\n');
  assert.equal(writeLock(() => {}, dist, file), 0);
  assert.equal(readFileSync(file, 'utf8'), '/\n/new/\n/old/\n');
  assert.equal(writeLock(() => {}, join(dist, 'none'), file), 2);
});

test('a hidden picture may stand nowhere, and human remains only inside their notice', () => {
  const rules: PictureRules = new Map([['met/1', 'hidden'], ['met/2', 'veiled']]);
  const veil = '<figure class="fig veil"><details><summary><img src="/media/met/2-veil.avif"></summary><img src="/media/met/2-960.avif"></details></figure>';
  assert.deepEqual(pictureProblems(`<img src="/media/met/3-960.avif">${veil}<img class="thumb" src="/media/met/2-veil.avif">`, rules), []);
  assert.equal(pictureProblems('<img src="/media/met/1-400.avif">', rules).length, 1);
  assert.equal(pictureProblems('<img src="/media/met/1-veil.avif">', rules).length, 1);
  assert.equal(pictureProblems('<meta property="og:image" content="https://morocco.islam.museum/media/met/2-960.avif">', rules).length, 1);
  assert.equal(pictureProblems('<meta property="og:image" content="https://morocco.islam.museum/media/share/met/2.jpg">', rules).length, 1);
  assert.equal(pictureProblems('<meta property="og:image" content="https://morocco.islam.museum/media/share/met/1.jpg">', rules).length, 1);
  assert.deepEqual(pictureProblems('<meta property="og:image" content="https://morocco.islam.museum/media/share/met/12.jpg">', rules), []);
  assert.equal(pictureProblems(`${veil}<img srcset="/media/met/2-400.avif 400w, /media/met/2-960.avif 960w">`, rules).length, 1);
  // The base must be the whole name: met/12 is another picture than met/1.
  assert.deepEqual(pictureProblems('<img src="/media/met/12-400.avif">', rules), []);
});
