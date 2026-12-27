// Sites whose robots.txt says no (schema/closed-sites.json): the museum takes nothing from them (decision D63).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { closedCheck, closedFiles, closedProblems, closedRecords, closedSite, hostProblems, roadProblems } from '../tools/check/closed-sites.ts';
import { closedHolder, closedNamed, closedSites } from '../tools/ingest/lib/closed.ts';
import { ledger, liveLines } from '../tools/ingest/lib/manifest.ts';
import { SOURCES } from '../tools/media/lib/originals.ts';
import { HOLDER_FORMS } from './holder-fixture.ts';

const sites = [['example.com', 'Closed to all robots', '2026-12-24'], ['pictures.example.org', 'Names ClaudeBot', '2026-12-26']];

test('a host stands for its subdomains and for no other host', () => {
  assert.ok(closedSite('https://example.com/a', sites));
  assert.ok(closedSite('https://www.example.com/a', sites));
  assert.equal(closedSite('https://notexample.com/a', sites), undefined);
  assert.equal(closedSite('https://example.com.eg/a', sites), undefined);
  assert.equal(closedSite('https://example.org/a', sites), undefined, 'the row names the host of the pictures, not the site above it');
  assert.equal(closedSite('no address', sites), undefined);
});

test('a text names a closed host as an address, as a subdomain and as a bare name', () => {
  const named = (text: string): string[] => closedNamed(text, sites).map((r) => r[0]!);
  assert.deepEqual(named('see https://example.com/collection/1'), ['example.com']);
  assert.deepEqual(named('example.com/collection/1917.215.2692'), ['example.com']);
  assert.deepEqual(named('{"img":"https://iiif.Pictures.Example.org/x.jpg","page":"http://data.example.com"}'), ['example.com', 'pictures.example.org']);
  assert.deepEqual(named('The record is at example.com.'), ['example.com']);
  // Another name that only holds the letters of the host is not the host.
  assert.deepEqual(named('https://example.com.eg/a and https://notexample.com/b and my-example.com'), []);
  assert.deepEqual(named('a coin of the Marinids, with no address'), []);
});

test('a source on a closed site is a problem, and so is a faulty row of the list', () => {
  assert.match(closedProblems([{ id: 'source/x', url: 'https://www.example.com/a' }], sites).join(), /source\/x is a page of example\.com/);
  assert.deepEqual(closedProblems([{ id: 'source/y', url: 'https://other.org/' }, { id: 'source/book' }], sites), []);
  assert.match(closedProblems([], [['example.com', 'why', '']]).join(), /without a host, a reason or a day/);
  assert.match(closedProblems([], [...sites, ['example.com', 'again', '2026-12-26']]).join(), /the host example\.com has two rows/);
});

test('a host without a robots.txt of its own has a reason and a day, and no row opens a closed host', () => {
  const row = ['thumb.example.net', 'no robots.txt of its own', '2026-12-26'];
  assert.deepEqual(hostProblems([row], sites), []);
  assert.match(hostProblems([['www.example.com', ...row.slice(1)]], sites).join(), /is closed/);
  assert.match(hostProblems([[row[0]!, ' ', row[2]!]], sites).join(), /has no reason/);
  assert.match(hostProblems([[row[0]!, row[1]!, 'today']], sites).join(), /has no date/);
  assert.match(hostProblems([['https://x', row[1]!, row[2]!]], sites).join(), /no host name/);
});

test('a row of the API roads has four sound parts and never opens a closed host', () => {
  const road = ['api.example.net', '/api/', 'https://api.example.net/policy', '2026-12-26'];
  const found = (...rows: string[][]): string => roadProblems(rows, sites).join('\n');
  const with_ = (i: number, v: string): string[] => road.map((x, j) => (j === i ? v : x));
  assert.equal(found(road), '');
  assert.match(found(road.slice(0, 3)), /four parts/);
  assert.match(found([...road, 'more']), /four parts/);
  assert.match(found(with_(0, 'https://api.example.net')), /no host name/);
  assert.match(found(with_(0, 'www.example.com')), /never opens a closed host/);
  assert.match(found(with_(1, 'api/')), /does not start with \//);
  assert.match(found(with_(2, 'http://api.example.net/policy')), /no https address/);
  assert.match(found(with_(3, '26 December')), /no date/);
  assert.match(found(with_(3, '2026-13-01')), /no date/);
  assert.match(found(with_(3, '2026-02-30')), /no date/);
  assert.match(found(road, road), /has two rows/);
});

test('an open licence is no exception: the data file of a closed site is not taken', () => {
  // The sister museum kept such a file. Here the site has said no to the program that would fetch the file.
  const museum = { id: 'source/museum', url: 'https://www.example.com/data', kind: 'museum-collection', lic: 'cc-by' };
  assert.equal(closedProblems([museum], sites).length, 1);
  assert.equal(closedProblems([{ ...museum, lic: 'odbl' }], sites).length, 1);
});

test('a record, a picture or a holder that names a closed host is a problem; a record of islam.museum is not ours to judge', () => {
  const coin = { id: 'object/coin-1', label: 'Gold dinar', src: [{ id: 'source/s', loc: '1917.215.2692', url: 'http://example.com/collection/1917.215.2692' }] };
  const picture = { id: 'media/coin-1-obv', page: 'https://www.example.com/collection/1917.215.2692', x: { original: 'https://pictures.example.org/full/1.jpg' } };
  const holder = { id: 'holder/h', label: 'A society', facts: [{ k: 'website', v: 'example.com' }] };
  const fine = { id: 'place/fez', label: 'Fez', src: [{ id: 'source/wikidata', url: 'https://www.wikidata.org/wiki/Q1' }] };
  const found = closedRecords([coin, picture, holder, fine, { ...coin, id: 'object/of-im', own: 'im' }], sites);
  assert.deepEqual(found.map((m) => m.slice(0, m.indexOf(',')).replace(' names ', ' ')), ['object/coin-1 example.com', 'media/coin-1-obv example.com', 'media/coin-1-obv pictures.example.org', 'holder/h example.com']);
  assert.match(found[0]!, /whose robots\.txt says no \(Closed to all robots\)/);
});

test('a list of the schema or a line of the picture index that names a closed host is a problem', () => {
  const found = closedFiles([['schema/holders.json', '{"url":"https://example.com/"}'], ['derived/media/files-00.jsonl', '{"from":"https://ok.org/1.jpg"}']], sites);
  assert.deepEqual(found.map((p) => p.file), ['schema/holders.json']);
});

test('the reader of the manifest leaves out every file of a closed host, and counts it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'closed-'));
  mkdirSync(join(dir, 'manifests'));
  const file = join(dir, 'manifests', 'harvest_manifest.jsonl');
  const host = closedSites()[0]![0]!;
  writeFileSync(file, [
    { source: 'a', local_path: 'museums/a/images/1.jpg', source_url: `https://${host}/1.jpg` },
    { source: 'a', local_path: 'museums/a/images/2.jpg', source_url: `https://media.${host}/2.jpg` },
    { source: 'a', local_path: 'museums/a/images/3.jpg', source_url: 'https://open.example.net/3.jpg' },
    { source: 'a', local_path: 'museums/a/images/4.jpg' },
    { source: 'b', local_path: 'museums/b/records.jsonl', source_url: `https://${host}/data.jsonl` },
  ].map((l) => JSON.stringify({ ...l, sha256: 'ab'.repeat(32), file_size_bytes: 1 })).join('\n') + '\n');
  assert.deepEqual([...liveLines(['museums/a/'], dir).keys()], ['museums/a/images/3.jpg', 'museums/a/images/4.jpg']);
  const { out, closedHosts } = ledger(dir);
  assert.deepEqual([...closedHosts], [[host, 3]]);
  assert.deepEqual([...out].filter(([, why]) => why === 'closed').map(([path]) => path).sort(), ['museums/a/images/1.jpg', 'museums/a/images/2.jpg', 'museums/b/records.jsonl']);
});

test('the two hosts of 26 December are on the list, and no tool lists their pictures', () => {
  const real = closedSites();
  assert.ok(closedSite('https://numismatics.org/collection/1917.215.2692', real));
  assert.ok(closedSite('http://numismatics.org/collectionimages/19001949/1917/1917.215.2692.obv.width350.jpg', real));
  assert.ok(closedSite('https://ids.si.edu/ids/deliveryService?id=NMAH-1', real));
  // The open data of the Smithsonian comes from another host, and stays.
  assert.equal(closedSite('https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/nmah/00.txt', real), undefined);
  assert.deepEqual([...SOURCES], ['met', 'cleveland', 'walters', 'nga', 'berlin', 'commons', 'later', 'maps', 'esa']);
});

test('a text names a closed holder by a host or by its name, in any letters, in French and over two lines', () => {
  for (const [what, text] of HOLDER_FORMS) assert.ok(closedHolder({ credit: 'Own work', deep: [{ words: text }] }), what);
  for (const text of ['Own work', 'A numismatic society in America', 'Smithson Street', 'https://example.si.education/x', 'https://numismatics.org.example/x', 'Société française de numismatique', 'visi.edu', '100% wool', 'Smithson &amp; Sons', 'Soci&eacute;t&eacute; fran&ccedil;aise de numismatique', '&section; &#0; &#xffffff; %E9 & <', 'https://example.net/?a=1&num=2&si.education']) assert.equal(closedHolder(text), undefined, text);
  assert.equal(closedHolder({ title: 'American', credit: 'Numismatic Society' }), undefined, 'two fields are not one name');
});

test('the check stops a picture that names a closed holder without its host, and no record of another class', () => {
  const picture = { id: 'media/commons-1', credit: 'American Numismatic Society, CC BY 4.0, via Wikimedia Commons' };
  assert.match(closedRecords([picture], closedSites()).join(), /^media\/commons-1 names the American Numismatic Society, /);
  for (const [what, text] of HOLDER_FORMS) { const named = { ...picture, credit: text }; assert.ok(closedRecords([named], closedSites()).length, what); }
  assert.deepEqual(closedRecords([{ ...picture, id: 'source/a-book' }], closedSites()), [], 'a book may be about the society');
});

test('nothing of the museum of today comes from a closed site', async () => {
  assert.deepEqual(await closedCheck.run(), []);
});
