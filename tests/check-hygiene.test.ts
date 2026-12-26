// The check `hygiene`: the words of a source stay out of git (decisions D70 and D75).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hygiene, pageText, TEXT_OK, textFile } from '../tools/check/hygiene.ts';
import { trackedFiles } from '../tools/check/lib.ts';

const LONG = 'word '.repeat(60);

test('a page text of a source is refused under data/, derived/ and content/, by its name or by its form', () => {
  const says = (file: string, text = '') => pageText(file, () => text) ?? '';
  for (const f of ['data/source/a-report/pages/0001.txt', 'derived/documents-pages/a-report/pages/0002.txt', 'content/en/0001.txt', 'derived/ocr/a-book/0010.json', 'data/x/page/p-0001.md']) assert.match(says(f), /the name of a page text/, f);
  assert.match(says('content/en/note/a.md', 'One page.\fThe next page.'), /page breaks/);
  assert.match(says('data/source/x-00.jsonl', JSON.stringify({ vol_id: 3, page: 12, printed_page: null, text: LONG })), /pages of a source/);
  assert.match(says('derived/x.json', JSON.stringify({ text: LONG, page: 12 }, null, 1)), /pages of a source/);
  // Records, accounts and results of the citation checker are none of this, and another folder is not asked.
  assert.equal(says('data/source/library-00.jsonl', JSON.stringify({ id: 'source/a', x: { pages: 12 }, desc: LONG, page: 'https://example.org' })), '');
  assert.equal(says('content/en/state/a.cites.json', '{"s":"source/a","loc":"p.12","terms":["x"]}'), '');
  assert.equal(says('content/en/state/a.md', LONG), '');
  assert.equal(says('tests/fixtures/x.jsonl', JSON.stringify({ page: 1, text: LONG })), '');
});

test('a text, a web page, an XML or a wikitext is in git only by name, with a reason', () => {
  for (const f of ['data/a.txt', 'docs/a.html', 'x/A.HTM', 'schema/a.xml', 'index/b.wikitext', 'site/fonts/text/OFL-Other.txt']) assert.match(textFile(f) ?? '', /stay out of git/, f);
  for (const f of ['docs/a.md', 'data/a.jsonl', 'site/static/a.svg', ...Object.keys(TEXT_OK)]) assert.equal(textFile(f), undefined, f);
  const tracked = new Set(trackedFiles().map((f) => f.normalize('NFC')));
  for (const [f, why] of Object.entries(TEXT_OK)) { assert.ok(tracked.has(f), `${f} is not in git: take it off the list`); assert.ok(why.length > 20, f); }
});

test('the repository is clean', async () => {
  assert.deepEqual(await hygiene.run(), []);
});
