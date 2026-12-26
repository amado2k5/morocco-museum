"""The documents shelf (tools/library/documents.py) and the citation tools on it. Run:
python3 tests/library/test_documents_shelf.py

No drive is needed: the tests make a small harvest with documents of their own, and its manifest, in a temporary folder.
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


ORIGINAL = {'pdf': 'original.pdf', 'web-page': 'original.html'}
SHELF = 'documents/official'


def line(path: str, content: bytes, **more) -> dict:
    """The line of the harvest manifest for a file."""
    return {'source': 'test', 'local_path': path, 'source_url': 'https://example.org/' + path.split('/')[2].partition('.')[0], 'license_class': 'official-cite',
            'sha256': hashlib.sha256(content).hexdigest(), 'file_size_bytes': len(content), 'timestamp_utc': '2026-12-26T10:00:00Z', **more}


def entry(slug: str, kind: str, content: bytes, pages: int, **more) -> dict:
    return {'slug': slug, 'label': f'The {slug}', 'body': 'Council of Example', 'symbol': None, 'date': None, 'read': '2026-12-26', 'kind': kind,
            'url': f'https://example.org/{slug}', 'file': f'{SHELF}/{slug}/{ORIGINAL[kind]}', 'sha256': hashlib.sha256(content).hexdigest(),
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
        # The report has its page texts on the drive, as the 14 first documents do; the text of the web page is made by the tool.
        self.lines: dict[str, dict] = {}
        self.put(REPORT['file'], PDF)
        for n, text in enumerate(PAGES, start=1):
            self.put(f'{SHELF}/a-report/pages/{n:04d}.txt', text.encode())
        self.put(OVERVIEW['file'], HTML.encode())
        self.build([REPORT, OVERVIEW])
        # The library index beside it, with one book.
        self.library = self.tmp / 'books.sqlite'
        db = sqlite3.connect(self.library)
        db.executescript(documents.TABLES)
        db.execute("INSERT INTO books(book_id, category, title) VALUES ('item', 'books', 'A book')")
        db.execute("INSERT INTO volumes(vol_id, book_id, folder, pages) VALUES (1, 'item', 'books/item', 1)")
        db.execute("INSERT INTO pages(vol_id, page, text) VALUES (1, 1, 'A book also names lighthouses.')")
        db.commit()
        db.close()

    def put(self, path: str, content: bytes, **more) -> None:
        """A file of the harvest with its line."""
        (self.raw / path).parent.mkdir(parents=True, exist_ok=True)
        (self.raw / path).write_bytes(content)
        self.lines[path] = line(path, content, **more)
        self.manifest()

    def manifest(self) -> None:
        (self.raw / 'manifests').mkdir(exist_ok=True)
        (self.raw / 'manifests' / 'harvest_manifest.jsonl').write_text(''.join(json.dumps(x) + '\n' for x in self.lines.values()), encoding='utf-8')

    def build(self, entries: list[dict], target: Path | None = None) -> tuple[int, list[dict]]:
        return documents.build(entries, self.raw, target or self.docs, self.work)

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
        self.build([OVERVIEW])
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
        self.build([OVERVIEW, REPORT])
        self.assertEqual(self.docs.read_bytes(), first)
        other = self.tmp / 'other.sqlite'
        self.build([REPORT, OVERVIEW], other)
        self.assertEqual(other.read_bytes(), first)

    def test_a_file_that_differs_from_the_list_stops_the_build(self):
        first = self.docs.read_bytes()
        cases = [({'sha256': '0' * 64}, 'sha256'), ({'pages': 3}, '3 pages'), ({'symbol': 'S/2001/2'}, 'does not print'),
                 ({'date': '2001-05-04'}, 'does not print'), ({'file': f'{SHELF}/a-report/other.pdf'}, 'no manifest .* has a line for it'),
                 ({'lic': 'official'}, 'the class is'), ({'basis': 'CC BY 4.0'}, 'is not the licence statement'), ({'licence_url': 'https://example.org/terms'}, 'does not name the address'), ({'read': '2026-12-25'}, 'was fetched on'), ({'url': 'https://example.org/x'}, 'the address')]
        for change, says in cases:
            with self.assertRaisesRegex(documents.Fault, says):
                self.build([{**REPORT, **change}])
        with self.assertRaisesRegex(documents.Fault, 'one slug'):
            self.build([REPORT, REPORT])
        self.assertEqual(self.docs.read_bytes(), first, 'a build that stops leaves the old index')

    def test_the_text_of_a_web_page_is_its_main_part(self):
        text = documents.web_text(HTML)
        self.assertEqual(text, 'Closure notice: the office ceased its work.\nOverview\nThe court gave an opinion on the granary.\n')
        with self.assertRaisesRegex(documents.Fault, 'no <main>'):
            documents.web_text('<html><body><p>Words</p></body></html>')

    def test_the_build_writes_nothing_on_the_drive_and_names_every_line_that_it_took(self):
        before = {p: p.read_bytes() for p in self.raw.rglob('*') if p.is_file()}
        pages, taken = self.build([REPORT, OVERVIEW])
        self.assertEqual({p: p.read_bytes() for p in self.raw.rglob('*') if p.is_file()}, before)
        self.assertEqual(pages, 3)
        self.assertEqual(sorted(x['local_path'] for x in taken), sorted(self.lines))
        # The text that the tool made lies in the work folder, one file for each page.
        self.assertEqual((self.work / 'documents-pages' / 'an-overview' / 'pages' / '0001.txt').read_text(encoding='utf-8'), documents.web_text(HTML))
        self.assertFalse((self.work / 'documents-pages' / 'a-report').exists())

    def test_a_file_without_a_live_line_or_with_other_bytes_is_not_taken(self):
        first = self.docs.read_bytes()
        own = dict(self.lines[OVERVIEW['file']])
        for change, says in (({'withdrawn': True}, 'withdrawn'), ({'sha256': ''}, 'still be arriving'), ({'sha256': 'ab' * 32}, 'is not the one of its manifest line')):
            self.lines[OVERVIEW['file']] = {**own, **change}
            self.manifest()
            with self.assertRaisesRegex(documents.Fault, says):
                self.build([OVERVIEW])
        # A page text that has no line is not read either: the pages of the report are then not complete.
        self.lines[OVERVIEW['file']] = own
        del self.lines[f'{SHELF}/a-report/pages/0002.txt']
        self.manifest()
        with self.assertRaisesRegex(documents.Fault, 'has 1 live files'):
            self.build([REPORT])
        self.assertEqual(self.docs.read_bytes(), first)

    def test_a_dataset_is_cited_by_series_and_year(self):
        db = sqlite3.connect(self.docs)
        db.execute("INSERT INTO books(book_id, category, title) VALUES ('a-table', 'documents', 'A table')")
        db.executemany('INSERT INTO figures VALUES (?, ?, ?, ?, ?)', [('a-table', 'SP.POP.TOTL', 'Population', 2024, '38081173'), ('a-table', 'SP.DYN.LE00.IN', 'Life', 2023, '75.313')])
        db.commit()
        db.close()
        table = {'source/a-table': {'label': 'A table', 'authors': set(), 'vols': [{'v': '1', 'f': 'modern/t.zip'}], 'indexed': True, 'page': 'https://example.org/t', 'shelf': 'documents', 'table': True}}
        with mock.patch.dict(SOURCES, table):
            for prose, status in (
                    ('In 2024 there were 38,081,173 people. {cite:a-table SP.POP.TOTL 2024}', 'verified'),
                    ('In 2024 there were about 38.1 million people. {cite:a-table SP.POP.TOTL 2024}', 'verified'),
                    ('A newborn could expect 75.3 years in 2023. {cite:a-table SP.DYN.LE00.IN 2023}', 'verified'),
                    ('In 2024 there were about 38.2 million people. {cite:a-table SP.POP.TOTL 2024}', 'terms-missing'),
                    ('In 2024 there were many people. {cite:a-table SP.POP.TOTL 2024}', 'terms-missing'),
                    ('In 2023 there were 38,081,173 people. {cite:a-table SP.POP.TOTL 2023}', 'page-missing')):
                self.assertEqual(self.check(prose)['status'], status, prose)
            # Every number of the sentence has a marker that answers for it, before the marker and after it.
            pop, life = '{cite:a-table SP.POP.TOTL 2024}', '{cite:a-table SP.DYN.LE00.IN 2023}'
            report = '{cite:a-report p.2 "lighthouses|breakwater"}'
            for prose, loose in (
                    (f'In 2024 there were 45 million people, and 38.1 million. {pop}', ['45 million']),
                    (f'In 2024 there were 38.1 million people {pop}, and 45 million a year later.', ['45 million']),
                    (f'In 2024 there were forty-five million people, and 38.1 million. {pop}', ['forty-five million']),
                    (f'In 2024 there were 38.1 million people, a rise of 12%. {pop}', ['12']),
                    (f'In 2024 there were 38.1 million people, ninety percent of them in towns. {pop}', ['ninety percent']),
                    (f'In 2014 there were fewer than the 38.1 million of 2024. {pop}', ['2014']),
                    # Another marker answers only for what its own page or its own series says.
                    (f'In 2024 there were 38.1 million people {pop}, and 77 lighthouses. {report}', ['77']),
                    (f'In 2024 there were 38.1 million people {pop}, who lived 80.1 years in 2023. {life}', ['80.1']),
                    # The words of a marker that fails prove nothing.
                    (f'In 2024 there were 38.1 million people {pop}, and 45 more. {{cite:a-report p.1 "lighthouses|breakwater"}}', ['45'])):
                entry = self.check(prose)
                self.assertEqual((entry['status'], entry.get('missing')), ('terms-missing', loose), prose)
            for prose in (f'In 2024 there were 38.1 million people {pop}, who lived 75.3 years in 2023. {life}',
                          f'In 2024 there were thirty-eight million people. {pop}',
                          f'There were 45 million visitors. In 2024 there were 38.1 million people. {pop} There were 12 towns.'):
                self.assertEqual(self.check(prose)['status'], 'verified', prose)

    def test_a_number_of_another_marker_is_looked_for_on_its_page(self):
        marker = {'slug': 'a-table', 'loc': 'SP.POP.TOTL 2024', 'sentence': 'x', 'whole': 'On 8 September 2023, 2,946 people of 38.1 million died, 7 percent.', 'beside': [{'slug': 'other', 'loc': 'p.1', 'sentence': 'x'}]}
        with mock.patch.object(verify, 'figure_of', lambda m, *_: ('38081173', '2024') if m['slug'] == 'a-table' else None):
            for text, loose in (('8 September 2023: 2,946 dead', ['7']), ('8 September 2023: 2,946 dead, 7 percent', []), (None, ['8', '2023', '2,946', '7'])):
                with mock.patch.object(verify, 'page_of', lambda *_, text=text: text):
                    self.assertEqual(verify.loose_numbers(marker, {}, None, {}), loose)

    def test_words_that_forbid_copying_stand_against_an_open_class(self):
        hcp = "allow reuse of the indicators under CC BY 4.0, but forbid other reproduction without prior written permission"
        for line_, cls in (({'license': hcp, 'license_class': 'cc-by'}, 'read-only'), ({'license': hcp, 'license_class': 'official-cite'}, 'official-cite'),
                           ({'license': 'CC BY 4.0 (World Bank)'}, 'cc-by'), ({'license': 'Public domain', 'license_class': 'pd'}, 'pd')):
            self.assertEqual(documents.class_of(line_), cls)
        # The tool in Python and the one in TypeScript look for the same words.
        ts = (ROOT / 'tools/ingest/lib/licence.ts').read_text(encoding='utf-8')
        self.assertIn(f'FORBIDS_COPY = /{documents.FORBIDS_COPY}/;', ts)

    def test_the_pages_of_an_article_are_its_sections(self):
        def section(head: str, words: str) -> str:
            return f'<section><div class="section{head}<nav>Menu</nav><div class="content"><p>{words}</p></div></div></section>'
        page = (section(' first">', 'A short account.</p><div><h1 class="at-a-glance-heading">At a glance</h1></div><p>Figure 1') + section(' x" id="main"><h1 class="t">Main</h1>', 'The dig.')
                + section(' x" id="references"><h1>References</h1>', 'A list.') + section(' x" id="methods"><h1>Methods</h1>', 'The clock.'))
        texts, names = documents.nature_pages(page)
        self.assertEqual(names, ['the abstract', 'Main', 'Methods'])
        self.assertEqual(texts, ['A short account.\n', 'Main\nThe dig.\n', 'Methods\nThe clock.\n'])
        with self.assertRaisesRegex(documents.Fault, 'does not begin'):
            documents.nature_pages(section(' x" id="methods"><h1>Methods</h1>', 'The clock.'))
        body = documents.ET.fromstring('<article><body><p>Loose words.</p><sec><title>Finds</title><p>A jar.</p><sec><title>Layer 2</title><p>A bowl.</p></sec></sec></body></article>')
        self.assertEqual(documents.xml_sections(body), (['Loose words.\n', 'Finds\nA jar.\nLayer 2\nA bowl.\n'], ['the text before the first section', 'Finds']))


if __name__ == '__main__':
    unittest.main()
