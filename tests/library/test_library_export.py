"""Step 1 of the library ingest (tools/ingest/library_export.py) on a small harvest of its own. Run:
python3 -I tests/library/test_library_export.py

Three rules are held here:
- no e-mail address reaches the output, in any string at any depth;
- the output lies under $MUSEUM_WORK, and a path outside it writes nothing;
- a name without a folder is a file of $MUSEUM_WORK/library.

No drive is needed: the tests build a harvest folder, an index and a work folder in a temporary folder. The
addresses in the fixture are made up (example.org).
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / 'tools' / 'ingest' / 'library_export.py'
sys.path.insert(0, str(TOOL.parent))
import library_export  # noqa: E402

ADDRESS = re.compile(r'[\w.+-]+@[\w-]+\.[\w-]+')
MARC = '''<?xml version="1.0" encoding="UTF-8"?>
<record xmlns="http://www.loc.gov/MARC21/slim">
  <controlfield tag="008">000000s1900    mr            000 0 ara d</controlfield>
  <datafield tag="100" ind1="1" ind2=" "><subfield code="a">Author, An,</subfield><subfield code="d">1800-1900.</subfield></datafield>
  <datafield tag="245" ind1="1" ind2="0"><subfield code="a">A title /</subfield></datafield>
  <datafield tag="700" ind1="1" ind2=" "><subfield code="a">Editor, An (editor@example.org),</subfield><subfield code="e">editor.</subfield></datafield>
  <datafield tag="700" ind1="1" ind2=" "><subfield code="a">second@example.org</subfield></datafield>
</record>
'''


def first_listed() -> str:
    """An identifier that the harvest list of the repository names: the tool makes a line for each of them."""
    items = json.loads((ROOT / 'scripts' / 'countries' / 'morocco-books.json').read_text(encoding='utf-8'))['items']
    return items[0][0]


def build(folder: Path) -> dict:
    """A harvest folder with one volume of Arabic Collections Online and one item of the Internet Archive."""
    raw, work = folder / 'raw', folder / 'work'
    ident = first_listed()
    (raw / 'manifests').mkdir(parents=True)
    rows = [
        {'source': 'aco', 'source_id': 'test_aco000001', 'kind': 'pdf', 'local_path': 'aco/test_aco000001_hi.pdf',
         'file_size_bytes': 10, 'license': 'Public domain (ask rights@example.org)',
         'rights': 'Contact <a href="mailto:desk@example.org">desk@example.org</a> for reuse'},
        {'source': 'archive-org', 'source_id': ident, 'kind': 'pdf', 'local_path': f'x/{ident}.pdf', 'file_size_bytes': 10,
         'license': 'Public domain (published before 1931; US)', 'rights': 'Scanned by scanner@example.org'},
    ]
    (raw / 'manifests' / 'harvest_manifest.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in rows), encoding='utf-8')
    aco = raw / 'books-public-domain' / 'aco'
    (aco / 'test_aco000001').mkdir(parents=True)
    (aco / 'test_aco000001' / 'test_aco000001_marcxml.xml').write_text(MARC, encoding='utf-8')
    selection = {'id': 'test_aco000001', 'bsn': '1', 'title': 'A title / by owner@example.org', 'date': '1900',
                 'authors': ['Author, An', 'cataloguer@example.org'], 'volumes': ['test_aco000001', 'held by keeper@example.org'],
                 'why': ['chosen by chooser@example.org: a history of Fez', 'printed in 1900']}
    (aco / '_selection.jsonl').write_text(json.dumps(selection) + '\n', encoding='utf-8')
    item = raw / 'books-public-domain' / 'archive-org' / ident
    item.mkdir(parents=True)
    meta = {'metadata': {'title': 'A book', 'creator': ['A Writer', 'uploader@example.org'], 'rights': 'Write to owner@example.org',
                         'uploader': 'uploader@example.org'}, 'files': []}
    (item / '_meta.json').write_text(json.dumps(meta), encoding='utf-8')
    (raw / 'index').mkdir()
    db = sqlite3.connect(raw / 'index' / 'books.sqlite')
    db.executescript('''
        CREATE TABLE books (book_id TEXT PRIMARY KEY);
        CREATE TABLE volumes (vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT, source_pdf TEXT, pages INTEGER, stamp TEXT);
        CREATE TABLE pages (vol_id INTEGER, page INTEGER, text TEXT);
    ''')
    db.commit()
    db.close()
    work.mkdir()
    return {'raw': raw, 'work': work, 'ident': ident}


def run(fx: dict, *args: str) -> subprocess.CompletedProcess:
    env = {**os.environ, 'MUSEUM_RAW': str(fx['raw']), 'MUSEUM_WORK': str(fx['work'])}
    env.pop('MUSEUM_INDEX', None)
    return subprocess.run([sys.executable, '-I', str(TOOL), *args], env=env, cwd=str(fx['work'].parent),
                          capture_output=True, text=True)


class Addresses(unittest.TestCase):
    def test_an_address_is_removed_from_a_string_a_list_and_a_dict_at_every_depth(self):
        got = library_export.scrub({
            'a': 'Name <name@example.org>', 'b': ['x@example.org', 'kept', {'c': ['mailto:y@example.org', 'also (z@example.org) kept']}],
            'n': 3, 'none': None, 'flag': True,
        })
        self.assertEqual(got, {'a': 'Name', 'b': ['kept', {'c': ['also kept']}], 'n': 3, 'none': None, 'flag': True})
        self.assertEqual(library_export.scrub('no address here:  two  spaces stay'), 'no address here:  two  spaces stay')
        self.assertIsNone(library_export.clean('only@example.org'))

    def test_no_address_reaches_the_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            fx = build(Path(tmp))
            done = run(fx)
            self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
            out = fx['work'] / 'library' / 'scans.jsonl'
            text = out.read_text(encoding='utf-8')
            self.assertIsNone(ADDRESS.search(text), ADDRESS.search(text))
            lines = [json.loads(line) for line in text.splitlines()]
            aco = next(s for s in lines if s.get('aco') == 'test_aco000001')
            # The fields that the review named: the added names of the catalogue record, the licence and the rights
            # of the manifest, `volumes` and `why`. The words beside an address stay.
            self.assertEqual(aco['marc']['record']['added'], [{'name': 'Editor, An ,', 'role': 'editor.'}])
            self.assertEqual(aco['manifest']['license'], ['Public domain (ask )'])
            self.assertEqual(aco['manifest']['rights'], ['Contact for reuse'])
            self.assertEqual(aco['marc']['volumes'], ['test_aco000001', 'held by'])
            self.assertEqual(aco['marc']['why'], ['chosen by : a history of Fez', 'printed in 1900'])
            self.assertEqual(aco['marc']['authors'], ['Author, An'])
            ia = next(s for s in lines if s.get('ia') == fx['ident'])
            self.assertEqual(ia['ia_meta'], {'title': 'A book', 'creator': 'A Writer;', 'rights': 'Write to'})
            self.assertEqual(ia['manifest']['rights'], ['Scanned by'])


class Output(unittest.TestCase):
    def test_a_name_without_a_folder_is_a_file_of_the_work_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            fx = build(Path(tmp))
            done = run(fx, 'other.jsonl')
            self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
            self.assertTrue((fx['work'] / 'library' / 'other.jsonl').exists())
            self.assertFalse((fx['work'].parent / 'other.jsonl').exists())

    def test_a_path_outside_the_work_folder_writes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            fx = build(Path(tmp))
            outside = fx['work'].parent / 'elsewhere' / 'scans.jsonl'
            for arg in (str(outside), '../elsewhere/scans.jsonl', str(fx['work'] / '..' / 'elsewhere' / 'scans.jsonl')):
                done = run(fx, arg)
                self.assertNotEqual(done.returncode, 0, arg)
                self.assertIn('must lie under $MUSEUM_WORK', done.stderr)
            self.assertFalse(outside.parent.exists())
            # A link inside the work folder that leads out of it is followed.
            (fx['work'].parent / 'elsewhere').mkdir()
            (fx['work'] / 'link').symlink_to(fx['work'].parent / 'elsewhere')
            done = run(fx, str(fx['work'] / 'link' / 'scans.jsonl'))
            self.assertNotEqual(done.returncode, 0)
            self.assertEqual(list((fx['work'].parent / 'elsewhere').iterdir()), [])

    def test_a_path_under_the_work_folder_is_taken(self):
        with tempfile.TemporaryDirectory() as tmp:
            fx = build(Path(tmp))
            inside = fx['work'] / 'library' / 'run-2' / 'scans.jsonl'
            done = run(fx, str(inside))
            self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
            self.assertTrue(inside.exists())


if __name__ == '__main__':
    unittest.main()
