"""The documents shelf (tools/library/documents.py) and the citation tools on it. Run:
python3 tests/library/test_documents_shelf.py

No drive is needed: the tests put two small documents of their own on a shelf in a temporary folder.
"""
from __future__ import annotations

import contextlib
import hashlib
import io
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'cite'))
sys.path.insert(0, str(ROOT / 'tools' / 'library'))
import citelib  # noqa: E402
import documents  # noqa: E402
import find  # noqa: E402
import page as page_tool  # noqa: E402
import verify  # noqa: E402

PDF = b'%PDF-1.4 not a real one: the page texts below stand for it'
PAGES = ['Council                S/2001/1\n        3 May 2001\n\nReport on the harbour of Example town.\n',
         'The engineers counted forty lighthouses and a breakwater.\n']
HTML = '''<html><head><title>x</title></head><body><nav>Menu of the site</nav><main id="page">
<div>Closure notice: the office ceased its work.</div><main><article><h1>Overview</h1><p>The court gave an&nbsp;opinion
on the granary.</p><script>var x = "scripted";</script><article><p>Another story about whales.</p></article></article></main></main>
<footer>Contact the webmaster</footer></body></html>'''


def entry(slug: str, kind: str, content: bytes, pages: int, **more) -> dict:
    return {'slug': slug, 'label': f'The {slug}', 'body': 'Council of Example', 'symbol': None, 'date': None, 'read': '2026-12-26', 'kind': kind,
            'url': f'https://example.org/{slug}', 'file': f'{slug}/{documents.ORIGINAL[kind]}', 'sha256': hashlib.sha256(content).hexdigest(),
            'pages': pages, 'lic': 'official-cite', **more}


REPORT = entry('a-report', 'pdf', PDF, 2, type='report', symbol='S/2001/1', date='2001-05-03')
OVERVIEW = entry('an-overview', 'web-page', HTML.encode(), 1)
SOURCES = {
    'source/a-report': {'label': 'The a-report', 'authors': set(), 'vols': [{'v': '1', 'f': 'documents/official/a-report', 'pdf': True}],
                        'indexed': True, 'page': REPORT['url'], 'shelf': 'documents'},
    'source/an-overview': {'label': 'The an-overview', 'authors': set(), 'vols': [{'v': '1', 'f': 'documents/official/an-overview'}],
                           'indexed': True, 'page': OVERVIEW['url'], 'shelf': 'documents'},
    'source/a-book': {'label': 'A book', 'authors': set(), 'vols': [{'v': '1', 'ia': 'item', 'f': 'books/item'}],
                      'indexed': True, 'page': 'https://archive.org/details/item', 'shelf': 'library'},
}


class Shelf(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.raw, self.work = self.tmp / 'raw', self.tmp / 'work'
        self.docs = self.work / 'index' / 'documents.sqlite'
        # Every tool takes the usual places from the environment: no test may reach the real shelf.
        env = mock.patch.dict(os.environ, {'MUSEUM_WORK': str(self.work)})
        env.start()
        self.addCleanup(env.stop)
        os.environ.pop('MUSEUM_DOCS_INDEX', None)
        os.environ.pop('MUSEUM_INDEX', None)
        for name, content in (('r.pdf', PDF), ('o.html', HTML.encode())):
            (self.tmp / name).write_bytes(content)
        with mock.patch.object(documents, 'pdf_pages', lambda path: PAGES):
            documents.store(REPORT, self.tmp / 'r.pdf', '2026-12-26T10:00:00Z', self.raw, self.work)
        documents.store(OVERVIEW, self.tmp / 'o.html', '2026-12-26T10:00:05Z', self.raw, self.work)
        documents.build([REPORT, OVERVIEW], self.raw, self.docs)
        # The library index beside it, with one book.
        self.library = self.tmp / 'books.sqlite'
        db = sqlite3.connect(self.library)
        db.executescript(documents.TABLES)
        db.execute("INSERT INTO books(book_id, category, title) VALUES ('item', 'books', 'A book')")
        db.execute("INSERT INTO volumes(vol_id, book_id, folder, pages) VALUES (1, 'item', 'books/item', 1)")
        db.execute("INSERT INTO pages(vol_id, page, text) VALUES (1, 1, 'A book also names lighthouses.')")
        db.commit()
        db.close()

    def check(self, prose: str) -> dict:
        books = verify.Books(self.library, self.docs)
        entry, _ = verify.verify_marker(citelib.find_markers(prose)[0], SOURCES, books, {})
        for reader in (books, books.documents):
            if reader and reader.db:
                reader.db.close()
        return entry

    def run_tool(self, module, *args: str) -> tuple[int, str, str]:
        out, err = io.StringIO(), io.StringIO()
        with mock.patch.object(citelib, 'load_sources', lambda: SOURCES), mock.patch.object(sys, 'argv', ['tool', *args]), \
                contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = module.main()
        return code, out.getvalue(), err.getvalue()

    # The checker

    def test_a_hint_on_the_page_of_a_document_verifies(self):
        entry = self.check('There were many lights. {cite:a-report p.2 "lighthouses|breakwater"}')
        self.assertEqual((entry['status'], entry['by'], entry['leaf']), ('verified', 'hint', 'https://example.org/a-report#page=2'))

    def test_a_wrong_page_of_a_document_fails(self):
        entry = self.check('There were many lights. {cite:a-report p.1 "lighthouses|breakwater"}')
        self.assertEqual(entry['status'], 'neighbour-page')
        self.assertIn(entry['status'], verify.BAD)
        self.assertEqual(self.check('Lights. {cite:a-report p.3 "lighthouses|breakwater"}')['status'], 'page-missing')
        self.assertEqual(self.check('Lights. {cite:a-report p.2 "harbour|Example"}')['status'], 'neighbour-page')

    def test_a_web_page_is_page_one_and_has_a_plain_address(self):
        entry = self.check('The court spoke. {cite:an-overview p.1 "opinion|granary"}')
        self.assertEqual((entry['status'], entry['leaf']), ('verified', 'https://example.org/an-overview'))
        self.assertEqual(self.check('Whales. {cite:an-overview p.1 "whales|story"}')['status'], 'terms-missing')

    def test_a_book_is_still_read_in_the_library_index(self):
        self.assertEqual(self.check('Lights. {cite:a-book p.1 "book|lighthouses"}')['status'], 'verified')

    def test_a_document_does_not_need_the_library_index(self):
        books = verify.Books(self.tmp / 'none.sqlite', self.docs)
        marker = citelib.find_markers('Lights. {cite:a-report p.2 "lighthouses|breakwater"}')[0]
        self.assertEqual(verify.verify_marker(marker, SOURCES, books, {})[0]['status'], 'verified')
        books.documents.db.close()

    # The search and the reader of a page

    def test_the_search_looks_on_both_shelves_and_names_them(self):
        code, out, _ = self.run_tool(find, 'lighthouses', '--index', str(self.library))
        self.assertEqual(code, 0)
        self.assertRegex(out, r'1\. A book\n   a-book  p\.1  shelf: library\n')
        self.assertRegex(out, r'2\. The a-report\n   a-report  p\.2  shelf: documents\n')
        self.assertIn('{cite:a-report p.2}  https://example.org/a-report#page=2', out)

    def test_the_search_in_one_document(self):
        code, out, _ = self.run_tool(find, 'lighthouses', '--book', 'a-report', '--index', str(self.tmp / 'none.sqlite'))
        self.assertEqual(code, 0)
        self.assertNotIn('shelf: library', out)
        self.assertEqual(self.run_tool(find, 'granary', '--book', 'a-report')[0], 1)

    def test_a_shelf_that_is_not_there_is_an_error(self):
        self.docs.unlink()
        code, _, err = self.run_tool(find, 'lighthouses', '--index', str(self.library))
        self.assertEqual(code, 2)
        self.assertIn('documents.py', err)

    def test_a_document_that_the_index_does_not_hold_shows_no_other_document(self):
        documents.build([OVERVIEW], self.raw, self.docs)
        code, out, err = self.run_tool(find, 'opinion', '--book', 'a-report')
        self.assertEqual((code, out), (1, ''))
        self.assertIn('does not hold source/a-report', err)

    def test_the_text_of_a_page(self):
        code, out, _ = self.run_tool(page_tool, 'a-report', 'p.2')
        self.assertEqual(code, 0)
        self.assertIn('forty lighthouses', out)
        self.assertIn('https://example.org/a-report#page=2', out)

    # The shelf itself

    def test_a_second_build_gives_the_same_bytes(self):
        first = self.docs.read_bytes()
        documents.build([OVERVIEW, REPORT], self.raw, self.docs)
        self.assertEqual(self.docs.read_bytes(), first)
        other = self.tmp / 'other.sqlite'
        documents.build([REPORT, OVERVIEW], self.raw, other)
        self.assertEqual(other.read_bytes(), first)

    def test_a_file_that_differs_from_the_list_stops_the_build(self):
        first = self.docs.read_bytes()
        cases = [({'sha256': '0' * 64}, 'sha256'), ({'pages': 3}, '3 pages'), ({'symbol': 'S/2001/2'}, 'does not print'),
                 ({'date': '2001-05-04'}, 'does not print'), ({'file': 'a-report/other.pdf'}, '`file` is')]
        for change, says in cases:
            with self.assertRaisesRegex(documents.Fault, says):
                documents.build([{**REPORT, **change}], self.raw, self.docs)
        with self.assertRaisesRegex(documents.Fault, 'one slug'):
            documents.build([REPORT, REPORT], self.raw, self.docs)
        self.assertEqual(self.docs.read_bytes(), first, 'a build that stops leaves the old index')

    def test_the_text_of_a_web_page_is_its_main_part(self):
        text = documents.web_text(HTML)
        self.assertEqual(text, 'Closure notice: the office ceased its work.\nOverview\nThe court gave an opinion on the granary.\n')
        with self.assertRaisesRegex(documents.Fault, 'no <main>'):
            documents.web_text('<html><body><p>Words</p></body></html>')

    def test_every_stored_file_has_one_line_in_the_manifest(self):
        manifest = self.work / 'pending-manifest.jsonl'
        documents.store(OVERVIEW, self.tmp / 'o.html', '2026-12-26T10:00:05Z', self.raw, self.work)
        lines = [json.loads(line) for line in manifest.read_text(encoding='utf-8').splitlines()]
        stored = sorted(p.relative_to(self.raw).as_posix() for p in self.raw.rglob('*') if p.is_file())
        self.assertEqual(sorted(line['local_path'] for line in lines), stored)
        for line in lines:
            self.assertEqual(hashlib.sha256((self.raw / line['local_path']).read_bytes()).hexdigest(), line['sha256'])
            self.assertEqual((line['root'], line['license_class']), ('MUSEUM_RAW', 'official-cite'))

    def test_the_file_and_the_day_of_the_fetch_are_checked_before_anything_is_stored(self):
        with self.assertRaisesRegex(documents.Fault, 'sha256'):
            documents.store(OVERVIEW, self.tmp / 'r.pdf', '2026-12-26T10:00:05Z', self.raw, self.work)
        with self.assertRaisesRegex(documents.Fault, 'UTC time'):
            documents.store(OVERVIEW, self.tmp / 'o.html', '2026-12-25T10:00:05Z', self.raw, self.work)


if __name__ == '__main__':
    unittest.main()
