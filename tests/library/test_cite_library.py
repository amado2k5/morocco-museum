"""The citation tools on the records of the library ingest (tools/ingest/library.ts). Run:
python3 tests/library/test_cite_library.py

Two things that the records of this museum's library need from tools/cite:
- a folder of the index whose name the drive gave with letter and mark apart is found from a record, which writes
  composed letters;
- the address of a leaf leaves out the leaves that the reader of the Internet Archive does not show (`skip`),
  and a page that is itself such a leaf is refused.

No drive is needed: the tests build a small index of their own in a temporary folder.
"""
from __future__ import annotations

import json
import sqlite3
import sys
import tempfile
import unicodedata
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'cite'))
import citelib  # noqa: E402
import verify  # noqa: E402

# "أيام": the drive writes alef and hamza apart, a record writes one letter.
COMPOSED = 'ocr/item__\u0623\u064a\u0627\u0645 6'
APART = unicodedata.normalize('NFD', COMPOSED)
PAGE = 'Abou-Youçof entra dans Maroc au commencement de l\'an 668 (septembre 1269).'


def build_index(folder: Path) -> Path:
    index = folder / 'books.sqlite'
    db = sqlite3.connect(index)
    db.executescript('''
        CREATE TABLE books(book_id TEXT PRIMARY KEY, category TEXT, title TEXT, author TEXT, ocr_engine TEXT);
        CREATE TABLE volumes(vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT UNIQUE, source_pdf TEXT,
                             pages INT, stamp TEXT);
        CREATE TABLE pages(rowid INTEGER PRIMARY KEY, vol_id INT, page INT, text TEXT);
    ''')
    db.execute("INSERT INTO volumes VALUES (1, 'item', ?, 'x.pdf', 3, 'vision-1')", (APART,))
    db.execute("INSERT INTO volumes VALUES (2, 'plain', 'books-public-domain/archive-org/plain', NULL, 5, 'ia-hocr')")
    db.executemany('INSERT INTO pages(vol_id, page, text) VALUES (?, ?, ?)',
                   [(1, 1, 'title'), (1, 2, PAGE), (1, 3, 'end'), (2, 4, PAGE)])
    db.commit()
    db.close()
    return index


class Folders(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.index = build_index(Path(self.tmp.name))

    def tearDown(self):
        self.tmp.cleanup()

    def test_the_two_forms_are_not_the_same_bytes(self):
        self.assertNotEqual(COMPOSED, APART)
        self.assertEqual(citelib.folder_forms(COMPOSED), [COMPOSED, APART])
        self.assertEqual(citelib.folder_forms('ocr/plain'), ['ocr/plain'])

    def test_a_folder_is_found_in_either_form(self):
        db = citelib.open_index(self.index)
        self.assertEqual(citelib.volume_row(db, COMPOSED), (1, 3))
        self.assertEqual(citelib.volume_row(db, APART), (1, 3))
        self.assertEqual(citelib.volume_row(db, 'books-public-domain/archive-org/plain'), (2, 5))
        self.assertIsNone(citelib.volume_row(db, 'ocr/nothing'))

    def test_the_checker_reads_a_page_of_such_a_folder(self):
        source = {'label': 'A Book', 'authors': frozenset(), 'indexed': True, 'page': None,
                  'vols': [{'v': '1', 'ia': 'item', 'f': COMPOSED, 'n': 3, 'r': 'vision'}]}
        sentence = 'The sultan entered Marrakesh at the beginning of 668, in September 1269. '
        marker = citelib.find_markers(sentence + '{cite:a-book p.2 "Maroc|668|septembre 1269"}')[0]
        entry, _ = verify.verify_marker(marker, {'source/a-book': source}, verify.Books(self.index), {})
        self.assertEqual((entry['status'], entry['hint']), ('verified', ['Maroc', '668', 'septembre 1269']))
        # The same page with the year of another sentence: the checker refuses it.
        marker = citelib.find_markers(sentence.replace('668', '670') + '{cite:a-book p.2 "Maroc|670"}')[0]
        entry, _ = verify.verify_marker(marker, {'source/a-book': source}, verify.Books(self.index), {})
        self.assertEqual((entry['status'], entry['hint_missing']), ('terms-missing', ['670']))


class Leaves(unittest.TestCase):
    def test_the_address_leaves_out_the_leaves_that_the_reader_hides(self):
        # Checked in a browser on 26 December 2026: page 120 of the index of histoiredelafriq01merc_0 is printed
        # page 79, and https://archive.org/details/histoiredelafriq01merc_0/page/n116 opens printed page 79. The
        # index counts every leaf of the scan; the reader does not show the leaves 1, 39 and 40 (and three more).
        vol = {'v': '1', 'ia': 'histoiredelafriq01merc_0', 'f': 'books-public-domain/archive-org/histoiredelafriq01merc_0',
               'r': 'ia', 'skip': [1, 39, 40, 437, 438, 498]}
        source = {'vols': [vol]}
        base = 'https://archive.org/details/histoiredelafriq01merc_0/page/'
        self.assertEqual(citelib.leaf_address(source, vol, 120), base + 'n116')
        self.assertEqual(citelib.leaf_address(source, vol, 2), base + 'n0')
        self.assertEqual(citelib.leaf_address(source, vol, 38), base + 'n36')
        self.assertEqual(citelib.leaf_address(source, vol, 41), base + 'n37')
        self.assertEqual(citelib.leaf_address(source, vol, 497), base + 'n491')

    def test_a_volume_without_hidden_leaves_is_as_before(self):
        vol = {'v': '1', 'ia': 'x', 'f': 'ocr/x__x', 'r': 'vision'}
        self.assertEqual(citelib.leaf_address({'vols': [vol]}, vol, 100), 'https://archive.org/details/x/page/n99')

    def test_a_page_that_is_a_hidden_leaf_is_refused(self):
        # Before, page 39 gave the address of page 41: the reader would open another page than the cited one.
        vol = {'v': '1', 'ia': 'histoiredelafriq01merc_0', 'r': 'ia', 'skip': [1, 39, 40, 437, 438, 498]}
        for page in vol['skip']:
            with self.assertRaises(ValueError, msg=page):
                citelib.leaf_address({'vols': [vol]}, vol, page)

    def test_the_shared_cases_of_the_address(self):
        # site/lib/scan.ts answers the same cases in tests/library-morocco-rules.test.ts.
        shared = json.loads((ROOT / 'tests' / 'library' / 'leaves.json').read_text(encoding='utf-8'))
        source = {'vols': shared['volumes']}
        for case in shared['cases']:
            vol = next(v for v in shared['volumes'] if v['v'] == case['v'])
            if case.get('refused'):
                with self.assertRaises(ValueError, msg=case):
                    citelib.leaf_address(source, vol, case['page'])
            else:
                self.assertEqual(citelib.leaf_address(source, vol, case['page']), case['want'], case)


if __name__ == '__main__':
    unittest.main()
