// The documents shelf (decision D70): the list, its records, the check that holds the two together, and the page.
// tests/library/test_documents_shelf.py holds the files, the index and the citation tools.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { NO_ADDRESS, listProblems, officialRecord, pairProblems, sentenceOf, type OfficialDocument } from '../tools/ingest/lib/official-documents.ts';
import { load } from '../site/lib/store.ts';
import { esc } from '../site/lib/html.ts';
import { Notes, prose } from '../site/lib/prose.ts';
import { recordPage } from '../site/templates/record.ts';

const ROOT = resolve(import.meta.dirname, '..');
const schema = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));
const list = schema('documents.json').documents as OfficialDocument[];
const licences = schema('licences.json').classes as Record<string, { label: string; copy: boolean; note?: string }>;
const by = (slug: string): OfficialDocument => list.find((d) => d.slug === slug)!;

test('the sentence of a document is built from its parts', () => {
  assert.equal(sentenceOf(by('un-s-2024-707')), 'Report of the Secretary-General of the United Nations, S/2024/707, dated 1 October 2024.');
  assert.equal(sentenceOf(by('icj-western-sahara-overview')), 'Web page of the International Court of Justice, read on 26 December 2026.');
  assert.equal(sentenceOf(by('un-webtv-sc-10260')), 'Web page of UN Web TV, dated 30 October 2026, read on 26 December 2026.');
  assert.match(sentenceOf(by('minurso-mandate')), /, last updated on 22 January 2026, read on 26 December 2026\.$/);
});

test('a page that prints only the day of its last change has no date of its own', () => {
  assert.equal(officialRecord(by('minurso-mandate'), 'x').start, undefined);
  assert.deepEqual(officialRecord(by('un-s-2024-707'), 'x').start, { y: 2024, m: 10, d: 1, p: 'day' });
});

test('the list has no fault, and each fault is found', () => {
  assert.deepEqual(listProblems(list, licences), []);
  const good = by('un-s-2024-707');
  const cases: [Partial<OfficialDocument>, RegExp][] = [
    [{ url: good.url.replace('https:', 'http:') }, /not an https address/], [{ url: 'x' }, /not an https address/],
    [{ sha256: good.sha256.slice(1) }, /64 hex/], [{ sha256: good.sha256.toUpperCase() }, /64 hex/],
    [{ lic: 'no-such-class' }, /licence class/], [{ lic: 'toString' }, /licence class/],
    [{ date: '2024-02-30' }, /is not a day/], [{ date: null, date_is: 'last updated' }, /date_is/], [{ read: '' }, /"read"/],
    [{ pages: 0 }, /"pages"/], [{ file: 'documents/official/x/original.pdf' }, /in a folder with the slug/], [{ file: 'original.pdf' }, /path of the harvest/], [{ file: '../original.pdf' }, /path of the harvest/], [{ file: 'a/x.html' }, /ends as a pdf does/], [{ type: undefined }, /needs a type/], [{ slug: 'A b' }, /slug is not legal/],
    [{ printed_on: 1 }, /printed_on/], [{ printed_on: 18 }, /printed_on/], [{ printed_on: 2, date: null, symbol: null }, /printed_on/], [{ ends: 'the end' }, /`ends`/],
  ];
  for (const [change, says] of cases) assert.match(listProblems([{ ...good, ...change }], licences).join('\n'), says, JSON.stringify(change));
  assert.deepEqual(listProblems([{ ...good, printed_on: 2 }], licences), []);
  const page = by('un-webtv-sc-10260');
  assert.deepEqual(listProblems([{ ...page, ends: 'the end' }], licences), []);
  assert.match(listProblems([{ ...page, ends: 'the end', cut: 'wikisource' }], licences).join(), /`ends`/);
  // A document that is more than cited gives the statement of its holder; without an address the record says that there is none.
  assert.match(listProblems([{ ...good, lic: 'read-only' }], licences).join(), /no basis/);
  assert.match(listProblems([{ ...good, lic: 'read-only', basis: 'x', licence_url: 'the terms' }], licences).join(), /is not an address/);
  assert.deepEqual(listProblems([{ ...good, lic: 'read-only', basis: 'x' }], licences), []);
  // An open class needs a sentence that is open: the class of the manifest line alone opens nothing.
  for (const basis of ['CC BY sauf images', 'some unknown terms', 'CC BY-NC 4.0']) assert.match(listProblems([{ ...good, lic: 'cc-by', basis }], licences).join(), /the class cc-by allows copying, and the sentence of the manifest line does not/, basis);
  assert.deepEqual(listProblems([{ ...good, lic: 'cc-by', basis: 'CC BY 4.0' }], licences), []);
  assert.equal(officialRecord({ ...good, lic: 'read-only', basis: 'x' }, 'test').x!.basis, `harvest manifest: x${NO_ADDRESS}`);
  assert.equal(officialRecord({ ...good, lic: 'pd', basis: 'x', licence_url: 'https://example.org/t' }, 'test').x!.basis, 'harvest manifest: x');
  assert.match(listProblems([good, good], licences).join('\n'), /two entries/);
});

test('an entry without a record and a record without an entry are both faults', () => {
  const rec = { id: 'source/a', kind: 'document' };
  assert.deepEqual(pairProblems([{ slug: 'a' }], [rec, { id: 'source/b', kind: 'book' }, { id: 'object/c', kind: 'document' }]), []);
  assert.match(pairProblems([{ slug: 'a' }], []).join(), /source\/a is in the list and has no record/);
  assert.match(pairProblems([{ slug: 'a' }], [{ id: 'source/a', kind: 'book' }]).join(), /source\/a is in the list and has no record/);
  assert.match(pairProblems([], [rec]).join(), /not in schema\/documents\.json/);
  // A document that islam.museum owns is none of this shelf, unless the shelf's own tool marked it.
  assert.deepEqual(pairProblems([], [{ ...rec, own: 'im' }]), []);
  assert.match(pairProblems([], [{ ...rec, own: 'im', x: { shelf: 'documents' } }]).join(), /not in schema\/documents\.json/);
});

test('two runs of the ingest tool write the same bytes, and they are the bytes in git', () => {
  // The tool writes under its own folder, so it runs in a copy: other tests read data/ at the same time.
  const copy = mkdtempSync(join(tmpdir(), 'documents-'));
  try {
    for (const part of ['package.json', 'schema', 'site/config', 'site/lib', 'tools/ingest', 'tools/safety']) cpSync(join(ROOT, part), join(copy, part), { recursive: true });
    mkdirSync(join(copy, 'data'));
    const run = (): string => {
      const r = spawnSync(process.execPath, [join(copy, 'tools/ingest/documents.ts')], { encoding: 'utf8', env: { ...process.env, MUSEUM_RAW: '/nonexistent', MUSEUM_WORK: '/nonexistent' } });
      assert.equal(r.status, 0, r.stderr);
      return readFileSync(join(copy, 'data/source/documents-00.jsonl'), 'utf8');
    };
    const first = run();
    assert.equal(run(), first);
    assert.equal(first, readFileSync(join(ROOT, 'data/source/documents-00.jsonl'), 'utf8'), 'run node tools/ingest/documents.ts');
  } finally { rmSync(copy, { recursive: true, force: true }); }
});

test('the faults of an article, a dataset and a text that is cut', () => {
  const article = list.find((d) => d.record === 'article')!;
  const table = list.find((d) => d.record === 'dataset')!;
  const cut = list.find((d) => d.parts)!;
  const cases: [OfficialDocument, Partial<OfficialDocument>, RegExp][] = [
    [article, { doi: 'x' }, /not a DOI/], [article, { date: null }, /has a date/], [by('un-s-2024-707'), { doi: '10.1000/x' }, /are for an article/],
    [table, { record: undefined }, /a table is a dataset/], [table, { pages: 1 }, /"pages"/], [article, { record: 'dataset' }, /a dataset is a table/],
    [cut, { pages: cut.pages + 1 }, /names of pages/], [article, { cut: 'wikisource' }, /for a web page/],
  ];
  for (const [d, change, says] of cases) assert.match(listProblems([{ ...d, ...change } as OfficialDocument], licences).join('\n'), says, JSON.stringify(change));
});

test('the page of a document shows the rule of its class, its own note and the link to its publisher', () => {
  const store = load();
  assert.equal(licences['official-cite']!.copy, false);
  const days = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  for (const d of list) {
    const rule = licences[d.lic]!;
    const html = recordPage(store, store.byId.get(`source/${d.slug}`)!).html;
    // A class with a rule of its own shows it; for the others the museum says whether it copies.
    const says = rule.note ?? (rule.copy ? 'The museum may copy from it, and names it as the source.' : 'The museum reads it and cites it, and copies nothing from it.');
    assert.ok(html.includes(`<dt>Rights</dt><dd>${esc(`${rule.label}. ${says}`)}</dd>`), d.slug);
    assert.ok(html.includes(`<a href="${esc(d.url)}" rel="external">See it at the source</a>`), d.slug);
    assert.ok(html.includes(`(read on ${days(d.read)})`), d.slug);
    assert.equal((html.match(/<dt>Date(?:d)?<\/dt>/g) ?? []).length, d.date && !d.date_is ? 1 : 0, `${d.slug}: the day stands once`);
    if (d.note) assert.ok(html.includes('<dt>Note</dt>'), d.slug);
  }
  assert.match(recordPage(store, store.byId.get('source/icj-western-sahara-overview')!).html, /for information only and in no way involves the responsibility of the Court/);
});

test('a citation of a document names the page of the PDF, and no page of a web page', () => {
  const notes = new Notes();
  prose('One. {cite:un-s-2024-707 p.3 "a word|another"} Two. {cite:un-webtv-sc-10260 p.1} Three. {cite:a-book p.4}', notes, 0,
    new Map([['source/un-s-2024-707|p.3', 'https://example.org/x.pdf#page=3']]));
  assert.deepEqual(notes.list, [{ id: 'source/un-s-2024-707', loc: 'page 3 of the PDF', url: 'https://example.org/x.pdf#page=3' },
    { id: 'source/un-webtv-sc-10260' }, { id: 'source/a-book', loc: 'page 4 of the scan' }]);
});
