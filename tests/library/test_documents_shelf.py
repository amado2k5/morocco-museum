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


class ScanDetection(unittest.TestCase):
    def test_a_repeated_download_notice_is_not_the_text_of_a_scan(self):
        notice = 'Downloaded from the archive. This copy is for consultation only.'
        pages = [f'{n}\n{notice:>80} ' if n == 1 else f'{n}\n{notice}' for n in range(1, 5)]
        self.assertLess(documents.letters_on_a_page(pages), documents.SCAN)
        pages[1] += '\n' + 'The original contains a full page of text. ' * 5
        self.assertGreater(documents.letters_on_a_page(pages), documents.SCAN)
        self.assertGreater(documents.letters_on_a_page([notice]), documents.SCAN)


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

    def test_a_signed_post_ends_at_the_signature_and_checks_the_publication_date(self):
        page = self.work / 'post.html'
        page.write_text(
            '<meta property="article:published_time" content="2020-06-09T17:53:15+00:00">'
            '<article id="the-post"><p>Report</p><p>Association</p><p>Related news</p></article>',
            encoding='utf-8',
        )
        entry = {'kind': 'web-page', 'cut': 'signed-post', 'date': '2020-06-09', 'ends': '\nAssociation\n'}
        texts, _ = documents.texts_of(entry, page, self.raw)
        self.assertEqual(texts[0].strip().splitlines(), ['Report', 'Association'])
        with self.assertRaises(documents.Fault):
            documents.texts_of({**entry, 'date': '2020-06-10'}, page, self.raw)
        with self.assertRaises(documents.Fault):
            documents.texts_of({**entry, 'ends': '\nOther\n'}, page, self.raw)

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

    def test_an_official_text_is_cited_and_not_copied(self):
        self.assertEqual(documents.class_of({'license': 'Official text: excluded from protection', 'license_class': 'official'}), 'official-cite')
        self.assertEqual(documents.class_of({'license': 'UN document, no open licence stated: read and cite only', 'license_class': 'read-only'}), 'read-only')

    def test_a_day_is_found_as_a_document_prints_it(self):
        found = lambda iso, text: documents.prints_day(text, iso)
        self.assertTrue(found('1977-12-16', 'Washington, December 16, 1977'))
        self.assertFalse(found('1977-12-06', 'Washington, December 16, 1977'))
        for iso, text in (('2005-09-07', '7 de septiembre de 2005'), ('2007-02-14', '14 de febrero de 2007'), ('2024-10-01', 'Distr.: General 1 October 2024'), ('2005-10-01', 'du 1er octobre 2005'), ('2011-03-09', 'mercredi 09 mars 2011'),
                          ('2016-02-18', '9 Joumada I 1437 (18-2-2016)'), ('2015-11-06', 'vendredi 06/11/2015'), ('2015-11-06', '06 نونبر 2015'),
                          ('2022-03-14', '11شعبان 14( 1443مارس )2022'), ('2011-07-30', '28 شعبان 1432 (30 يوليو 2011)'), ('2020-03', 'ﻣﺎرس 2020'), ('2004-04', 'Avril 2004'), ('2011', 'EDITION 2011')):
            self.assertTrue(found(iso, text), (iso, text))
        for iso, text in (('2024-10-01', '2 October 2024'), ('2016-02-18', '19-2-2016'), ('2015-11-06', '6/12/2015'), ('2015-01-06', '16/01/2015'), ('2022-03-14', '14( 1443أبريل )2022'), ('2020-03', 'مارس 2021')):
            self.assertFalse(found(iso, text), (iso, text))

    def test_the_page_that_prints_the_date_can_be_named(self):
        texts = ['A cover.\n', PAGES[0], PAGES[1]]
        with mock.patch.object(documents, 'made_texts', lambda *_: (texts, None)):
            for name in ('0001.txt', '0002.txt'):
                del self.lines[f'{SHELF}/a-report/pages/{name}']
            self.manifest()
            with self.assertRaisesRegex(documents.Fault, 'page 1 does not print "S/2001/1"'):
                self.build([{**REPORT, 'pages': 3}])
            self.build([{**REPORT, 'pages': 3, 'printed_on': 2}])
            with self.assertRaisesRegex(documents.Fault, 'page 3 does not print'):
                self.build([{**REPORT, 'pages': 3, 'printed_on': 3}])

    def test_a_scan_takes_the_reading_of_the_ground_work_and_a_text_of_its_own_stays(self):
        original = self.tmp / 'raw' / 'laws' / 'a-law.pdf'
        reading = documents.reading_of(original, self.raw)
        self.assertEqual(reading, self.raw / 'ocr' / 'laws__a-law' / 'pages.json')
        scan, own = ['7\n', ''], ['The harbour law has nine articles.\n', 'The council signed it.\n']
        read = lambda: documents.texts_of({'kind': 'pdf'}, original, self.raw)[0]
        with mock.patch.object(documents, 'pdf_pages', lambda *_: scan):
            with self.assertRaisesRegex(documents.Fault, 'has not read it'):
                read()
            reading.parent.mkdir(parents=True)
            reading.write_text(json.dumps([{'page': 1, 'text': 'Article one.\n\n'}]), encoding='utf-8')
            with self.assertRaisesRegex(documents.Fault, 'does not have the 2 pages'):
                read()
            reading.write_text(json.dumps([{'page': 1, 'text': 'Article one.\n\n'}, {'page': 2, 'text': 'Article two.'}]), encoding='utf-8')
            self.assertEqual(read(), ['Article one.\n', 'Article two.\n'])
        with mock.patch.object(documents, 'pdf_pages', lambda *_: own):
            self.assertEqual(read(), own)

    def test_a_new_reading_of_a_scan_is_read_anew(self):
        original = self.tmp / 'raw' / 'laws' / 'a-law.pdf'
        reading = documents.reading_of(original, self.raw)
        reading.parent.mkdir(parents=True)
        law = {'slug': 'a-law', 'kind': 'pdf', 'sha256': 'ab' * 32}
        with mock.patch.object(documents, 'pdf_pages', lambda *_: ['']):
            for words in ('First reading.\n', 'Better reading.\n'):
                reading.write_text(json.dumps([{'page': 1, 'text': words}]), encoding='utf-8')
                self.assertEqual(documents.made_texts(law, original, self.raw, self.work)[0], [words])

    def test_the_shapes_of_arabic_letters_become_the_letters(self):
        with mock.patch.object(documents, 'pdf_pages', lambda *_: ['ﻣﺎرس \ufdfa ' + 'word ' * 9]):
            self.assertTrue(documents.texts_of({'kind': 'pdf'}, self.tmp / 'x.pdf', self.raw)[0][0].startswith('مارس \ufdfa word'))

    def test_a_web_page_ends_where_its_document_ends(self):
        page = self.tmp / 'speech.html'
        page.write_text('<main><p>The speech. Peace be with you.</p><p>Latest news: a match.</p></main>', encoding='utf-8')
        self.assertEqual(documents.texts_of({'kind': 'web-page', 'ends': 'Peace be with you.'}, page, self.raw)[0], ['The speech. Peace be with you.\n'])
        with self.assertRaisesRegex(documents.Fault, '0 times'):
            documents.texts_of({'kind': 'web-page', 'ends': 'Farewell.'}, page, self.raw)

    def test_the_code_of_a_licence_stands_for_its_address(self):
        said, by4 = 'cc-by-4.0 (Zenodo record 1)', 'https://creativecommons.org/licenses/by/4.0/'
        self.assertTrue(documents.names_licence(said, by4))
        self.assertTrue(documents.names_licence(f'CC BY 4.0, {by4}', by4))
        for other in ('https://creativecommons.org/licenses/by/3.0/', 'https://creativecommons.org/licenses/by-sa/4.0/', 'https://example.org/'):
            self.assertFalse(documents.names_licence(said, other))
        self.assertFalse(documents.names_licence('cc-by-sa-4.0', by4))
        self.assertFalse(documents.names_licence('cc-by-4.0-igo', by4))

    def test_an_article_without_xml_prints_its_volume_and_its_day(self):
        entry = {'slug': 'a-dig', 'label': 'A dig', 'body': 'Journal of Digs', 'authors': ['Ana Ruiz'], 'volume': '45, 55-63', 'date': '2020-04-21', 'doi': '10.1/x'}
        line = {'source_url': 'https://example.org/x.pdf', 'doi': '10.1/x'}
        page = 'JOURNAL OF DIGS 45 (2020): 55-63. A dig. Ana Ruiz. Aceptado: 14-4-2020. Publicado: 21-4-2020.'
        self.assertEqual(documents.check_printed(entry, [page], line), [])
        self.assertEqual(documents.check_printed({**entry, 'date': '2020'}, [page.replace('45 (2020): 55', '45, 55')], line), [])
        self.assertEqual(documents.doi_of({'license': 'cc-by-4.0 (Zenodo record 1, DOI 10.5281/zenodo.1)'}), '10.5281/zenodo.1')
        self.assertIsNone(documents.doi_of({'license': 'CC BY 4.0'}))
        for wrong in ({'volume': '46, 55-63'}, {'volume': '45, 55-64'}, {'date': '2020-04-22'}, {'date': '2021'}, {'doi': '10.1/y'}, {'authors': ['Ana Diaz']}):
            with self.assertRaises(documents.Fault):
                documents.check_printed({**entry, **wrong}, [page], line)

    def test_article_with_a_citation_on_the_last_page(self):
        entry = {'slug': 'a-dig', 'label': 'A dig', 'body': 'Journal of Digs', 'authors': ['Ana Ruiz'],
                 'date': '2020-04', 'doi': '10.1/x', 'printed_on': 4}
        line = {'source_url': 'https://example.org/x.pdf', 'doi': '10.1/x'}
        pages = ['A dig. Ana Ruiz.', '', '', 'Journal of Digs, April 2020']
        self.assertEqual(documents.check_printed(entry, pages, line), [])
        for wrong in ({'printed_on': 3}, {'date': '2020-05'}, {'authors': ['Ana Diaz']}):
            with self.assertRaises(documents.Fault):
                documents.check_printed({**entry, **wrong}, pages, line)

    def test_the_resolutions_of_wikisource_have_their_pages_and_no_marks(self):
        rows = {e['slug']: e for e in json.loads((ROOT / 'schema' / 'documents.json').read_text(encoding='utf-8'))['documents']}
        self.assertEqual([rows[s]['pages'] for s in ('un-ga-res-1514-1960', 'un-s-res-380-1975', 'un-s-res-1754-2007')], [7, 1, 1])
        self.assertEqual(rows['un-s-res-1754-2007']['ends'], 'to remain seized of the matter.')
        page = self.tmp / 'resolution.wikitext'
        page.write_text("{{header|title=Resolution}}\n1. Reaffirms the [[Charter|words of the Charter]];\n\n2. Decides \'\'to remain seized of the matter\'\'.\n\n==Report==\nA note of the site.\n", encoding='utf-8')
        [text] = documents.texts_of({'kind': 'wikitext', 'ends': 'to remain seized of the matter.'}, page, self.raw)[0]
        self.assertIn('words of the Charter', text)
        self.assertNotRegex(text, r"\{\{|\}\}|\[\[|\]\]|\'\'|A note of the site")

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

    def test_the_pages_of_an_older_law_page_are_its_parts(self):
        foot = '<hr width="100%"><p>Pour obtenir\n davantage d&rsquo;informations</p><hr>'
        def page(body: str) -> str:
            return f'<h1>Land</h1><h3></h3><h3>Law of 3 May 1901.</h3><hr WIDTH="100%"><blockquote>Contents</blockquote><blockquote>The sultan gave it.</blockquote><hr WIDTH="100%">{body}{foot}'
        law = page('<blockquote><h4>Préambule</h4><p>The land is one.</p></blockquote><h3>Titre premier. Of the land.</h3><h4>Article 1.</h4><p>It is wide.</p><hr>'
                   '<h3>Titre II. Of the sea.</h3><p>It is deep.</p><h3>II.</h3><p>And salt.</p>')
        texts, names = documents.mjp_heads(law)
        self.assertEqual(names, ['Préambule', 'Titre premier: Of the land', 'Titre II: Of the sea', 'the introduction of the transcriber'])
        flat = [' '.join(t.split()) for t in texts]
        self.assertEqual(flat[0], 'Préambule The land is one.')
        self.assertEqual(flat[2], 'Titre II. Of the sea. It is deep. II. And salt.', 'a number alone is no part of its own')
        self.assertEqual(flat[3], 'Law of 3 May 1901. Contents The sultan gave it.')
        self.assertNotIn('Pour obtenir', ' '.join(flat))
        self.assertEqual(documents.mjp_heads(page('<p>One treaty.</p>'))[1], ['the text', 'the introduction of the transcriber'])
        self.assertEqual(documents.mjp_heads(page('<h4>Article 1.</h4><p>A.</p><h3>Of the council</h3><p>B.</p>'))[1][0], 'the articles before the first heading')
        for broken in (law.replace('Pour obtenir', 'Pour avoir'), law.replace('<hr WIDTH="100%">', '')):
            with self.assertRaisesRegex(documents.Fault, 'not where they are expected'):
                documents.mjp_heads(broken)

    def test_the_licence_of_an_article_is_its_statement_for_machines(self):
        def xml(licence: str) -> Path:
            path = self.tmp / 'a.xml'
            path.write_text('<article><front><journal-meta><journal-title>J</journal-title></journal-meta><article-meta><article-id pub-id-type="doi">10.1/x</article-id>'
                            '<title-group><article-title>T</article-title></title-group><contrib-group><contrib contrib-type="author"><name><surname>B</surname>'
                            '<given-names>A</given-names></name></contrib></contrib-group><pub-date pub-type="epub"><day>1</day><month>2</month><year>2020</year></pub-date>'
                            f'<permissions><license>{licence}</license></permissions></article-meta></front></article>', encoding='utf-8')
            return path
        words = '<p>http://creativecommons.org/licenses/by/4.0/</p><p>For the data: http://creativecommons.org/publicdomain/zero/1.0/</p>'
        stated = '<ref xmlns="http://www.niso.org/schemas/ali/1.0/">https://creativecommons.org/licenses/by/4.0/</ref>'.replace('ref', 'license_ref')
        self.assertEqual(documents.article_of(xml(stated + words))['lic'], 'cc-by')
        with self.assertRaisesRegex(documents.Fault, 'names 2 licences'):
            documents.article_of(xml(words))


if __name__ == '__main__':
    unittest.main()
