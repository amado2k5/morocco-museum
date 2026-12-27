"""Unit tests of tools/ingest/library-matches.py. Run by tests/library-python.test.ts, or:
python3 -I tests/library/test_matches.py

The index of the library is not needed: the tests build a small index of their own in a temporary folder.
"""
from __future__ import annotations

import importlib.util
import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('library_matches', ROOT / 'tools' / 'ingest' / 'library-matches.py')
lm = importlib.util.module_from_spec(spec)
sys.modules['library_matches'] = lm
spec.loader.exec_module(lm)


class Names(unittest.TestCase):
    def test_words_as_the_index_sees_them(self):
        self.assertEqual(lm.tokens("Bab d'El-Khémis"), ['bab', 'd', 'el', 'khemis'])
        self.assertEqual(lm.tokens('Mawlāy Ismāʿīl'), ['mawlay', 'ismaʿil'])
        self.assertEqual(lm.tokens('جامع الأندلس'), ['جامع', 'الاندلس'])
        self.assertEqual(lm.tokens('—'), [])

    def test_names_of_a_record(self):
        rec = {'label': 'Fez', 'names': [
            {'t': 'فاس', 'lang': 'ar'}, {'t': 'Fès', 'lang': 'fr'}, {'t': 'fez', 'lang': 'en', 'type': 'variant'},
            {'t': 'ⴼⴰⵙ', 'lang': 'zgh'}, {'t': 'أبو عبد الله', 'lang': 'ar', 'type': 'kunya'}, {'t': 'Fas', 'lang': 'tzm'}]}
        self.assertEqual(lm.names_of(rec), ['fez', 'فاس', 'fes'], 'no Tifinagh, no kunya, no Tamazight in Latin letters')

    def test_short_names(self):
        self.assertTrue(lm.too_short(['safi']))
        self.assertTrue(lm.too_short(['n16']))
        self.assertFalse(lm.too_short(['tetouan']))
        self.assertFalse(lm.too_short(['sidi', 'ifni']))

    def test_volume_labels(self):
        self.assertEqual(lm.volume_label('2'), 2)
        self.assertEqual(lm.volume_label('35-n4-6'), '35-n4-6')
        self.assertEqual(lm.volume_label('02'), '02')

    def test_one_key_for_the_editions_of_a_work(self):
        a = lm.work_key('Reconnaissance au Maroc', 'Foucauld, Charles de, 1858-1916')
        b = lm.work_key('Reconnaissance au Maroc [microform]', 'Foucauld, Charles de')
        self.assertEqual(a, b)
        self.assertNotEqual(a, lm.work_key('Reconnaissance au Maroc', 'Segonzac, marquis de'))
        self.assertNotEqual(lm.work_key('Histoire du Maroc'), lm.work_key('Histoire du Maroc, tome second'))

    def test_the_named_editions_of_a_work_have_one_key(self):
        books, works = json.loads(lm.BOOKS.read_text(encoding='utf-8')), lm.load_works()
        named = [sid for _, sids in books['one_work'] for sid in sids]
        self.assertEqual(len(named), len(set(named)))
        for name, sids in books['one_work']:
            self.assertEqual({works.get(sid) for sid in sids}, {f'={name}'})
        self.assertLessEqual(set(named), {rec['id'] for rec in lm.source_records()})
        # A volume of a journal that is one book, and that book.
        self.assertEqual(works['source/archives-marocaines-vol-14'], works['source/nahum-slouschz-hebraeo-pheniciens-et-judeo-berberes'])


def place(slug: str, kind: str, label: str, holder: str | None = None, geo=None, imp: int = 2, *names) -> tuple[str, dict]:
    return 'place', {'id': f'place/{slug}', 'kind': kind, 'label': label, 'imp': imp, **({'geo': geo} if geo else {}),
                     'names': [{'t': t, 'lang': 'ar' if ord(t[0]) > 1500 else 'en', **({'type': 'variant'} if ord(t[0]) < 1500 else {})} for t in names],
                     'rel': [['located_in', f'place/{holder}', {}]] if holder else []}


class WhoCarriesAName(unittest.TestCase):
    """A name says which record is meant only when one record carries it."""
    RECORDS = [
        place('fes-meknes', 'region', 'Fès-Meknès'), place('souss-massa', 'region', 'Souss-Massa'),
        place('sefrou-province', 'province', 'Sefrou Province', 'fes-meknes'), place('tiznit-province', 'province', 'Tiznit Province', 'souss-massa'),
        place('sefrou', 'city', 'Sefrou', 'sefrou-province', [33.83, -4.83], 1), place('sefrou-commune', 'commune', 'Commune of Sefrou', 'sefrou-province', [33.9, -4.9], 2, 'Sefrou'),
        place('ighrem-1', 'commune', 'Ighrem Nougdal', 'sefrou-province'), place('ighrem-2', 'commune', 'Ighrem Nougdal', 'tiznit-province'),
        place('taroudant', 'city', 'Taroudant', 'souss-massa', None, 1), place('taroudant-douar', 'douar', 'Taroudant', 'sefrou-province', None, 3),
        place('al-qasr', 'douar', 'Al-Qasr', 'tiznit-province', None, 2, 'القصر'), place('may', 'quarter', '18 November', None, None, 2),
        place('driss', 'douar', 'Driss', 'tiznit-province'), place('sidi-ali', 'commune', 'Sidi Ali', 'tiznit-province'), place('tafraout', 'commune', 'Tafraout', 'tiznit-province'),
        ('person', {'id': 'person/driss-a', 'label': 'Driss Chraibi', 'imp': 2, 'names': [{'t': 'Driss', 'lang': 'en', 'type': 'variant'}]}),
        ('person', {'id': 'person/mohammed-a', 'label': 'Mohammed the First', 'imp': 1}),
        ('person', {'id': 'person/mohammed-b', 'label': 'Mohammed Echcheikh', 'imp': 1, 'names': [{'t': 'Mohammed the First', 'lang': 'en', 'type': 'variant'}]}),
        ('person', {'id': 'person/two-1', 'label': 'Ahmed Alaoui', 'imp': 2}), ('person', {'id': 'person/two-2', 'label': 'Ahmed Alaoui', 'imp': 2}),
        ('person', {'id': 'person/hassan', 'label': 'Hassan I', 'imp': 2, 'names': [{'t': 'أبو الحسن', 'lang': 'ar', 'type': 'variant'}]}),
        ('monument', {'id': 'monument/airport', 'kind': 'airport', 'label': 'Sefrou Airport', 'imp': 2, 'names': [{'t': 'Sefrou', 'lang': 'fr'}, {'t': 'Aérodrome de Fès', 'lang': 'fr'}]}),
        ('monument', {'id': 'monument/great-1', 'label': 'Mosque of the Andalusians', 'imp': 1, 'names': [{'t': 'مسجد حي الأندلس', 'lang': 'ar'}]}),
        ('monument', {'id': 'monument/great-2', 'label': 'Mosque of the Andalusians in Chefchaouen', 'imp': 3, 'names': [{'t': 'جامع حي الأندلس', 'lang': 'ar'}]}),
        ('work', {'id': 'work/africa', 'label': 'Description of Africa', 'imp': 1, 'names': [{'t': "Description de l'Afrique", 'lang': 'fr'}]}),
        ('topic', {'id': 'topic/language', 'label': 'Tamazight', 'imp': 1, 'names': [{'t': 'Berber', 'lang': 'en', 'type': 'variant'}]}),
        ('event', {'id': 'event/siege', 'label': 'Siege of Taroudant', 'imp': 2, 'names': [{'t': 'Taroudant', 'lang': 'en', 'type': 'variant'}]}),
    ]

    def setUp(self):
        self.carriers = lm.Carriers(self.RECORDS, {'qasr', 'قصر', 'berber', 'description de l afrique'})

    def keys(self, rid):
        return self.carriers.keys(*next((c, r) for c, r in self.RECORDS if r['id'] == rid))

    def test_a_name_of_several_places_needs_the_province_near_it(self):
        self.assertEqual(sorted(self.keys('place/ighrem-1')[1]['ighrem nougdal']), ['fes meknes', 'sefrou'])
        self.assertEqual(sorted(self.keys('place/ighrem-2')[1]['ighrem nougdal']), ['souss massa', 'tiznit'])

    def test_a_town_and_its_commune_are_one_place(self):
        self.assertEqual(self.keys('place/sefrou')[0], ['sefrou'])
        self.assertEqual(self.keys('place/sefrou-commune')[2], ['sefrou'])

    def test_the_best_known_record_keeps_its_name(self):
        self.assertEqual(self.keys('place/taroudant')[0], ['taroudant'])
        self.assertEqual(self.keys('place/taroudant-douar'), ([], {}, ['taroudant']))
        self.assertEqual(self.keys('person/mohammed-a')[0], ['mohammed the first'])
        self.assertEqual(self.keys('person/mohammed-b')[2], ['mohammed the first'])

    def test_two_people_of_one_name_have_no_list_by_it(self):
        self.assertEqual(self.keys('person/two-1'), ([], {}, ['ahmed alaoui']))

    def test_a_common_word_a_person_or_a_date_is_no_place(self):
        for rid in ('place/al-qasr', 'place/may', 'place/driss'):
            self.assertEqual(self.keys(rid)[:2], ([], {}), rid)

    def test_a_title_or_a_subject_is_not_looked_for_by_a_common_word(self):
        self.assertEqual(self.keys('work/africa'), (['description of africa'], {}, ['description de l afrique']))
        self.assertEqual(self.keys('topic/language'), (['tamazight'], {}, ['berber']))

    def test_a_second_name_that_says_something_else(self):
        self.assertEqual(self.keys('monument/airport'), (['sefrou airport'], {}, ['sefrou', 'aerodrome de fes']))
        self.assertEqual(self.keys('person/hassan'), (['hassan i'], {}, ['ابو الحسن']))
        self.assertEqual(self.keys('event/siege'), (['siege of taroudant'], {}, ['taroudant']))

    def test_a_mosque_is_masjid_or_jami(self):
        self.assertEqual(self.keys('monument/great-1')[0], ['mosque of the andalusians', 'مسجد حي الاندلس'])
        self.assertEqual(self.keys('monument/great-2')[2], ['جامع حي الاندلس'])

    def test_a_village_with_a_short_name_needs_its_province(self):
        self.assertEqual(self.keys('place/tafraout')[1], {'tafraout': ['tiznit', 'souss massa']})
        self.assertEqual(self.keys('place/sidi-ali')[1], {'sidi ali': ['tiznit', 'souss massa']})

    def test_an_arabic_name_of_one_word_is_a_word(self):
        def word(key, imp=2, *names):
            return lm.a_word('place', {'label': 'X', 'imp': imp, 'names': [{'t': n, 'lang': 'ar'} for n in names]}, key)
        self.assertTrue(word('الداخله', 1), 'al-Dakhla is "the one inside"')
        self.assertTrue(word('رباط', 1, 'الرباط', 'رباط'))
        self.assertTrue(word('دوار تلمست'))
        self.assertFalse(word('تطوان', 1))
        self.assertFalse(word('سيدي افني'))

    def test_an_arabic_name_of_two_words_belongs_to_many_people(self):
        def word(key, imp=2):
            return lm.a_word('person', {'label': 'X', 'imp': imp}, key)
        self.assertTrue(word('احمد الفاسي'))
        self.assertTrue(word('التهامي باشا', 1), 'a title makes no name')
        for key in ('ابن بطوطة', 'المستنصر بالله', 'محمد الثالث', 'علي بن يوسف بن تاشفين'):
            self.assertFalse(word(key), key)
        self.assertFalse(word('يوسف تاشفين', 1))
        self.assertTrue(lm.a_word('monument', {'label': 'X', 'imp': 3}, 'الجامع الكبير') is False)
        self.assertTrue(lm.a_word('monument', {'label': 'X', 'imp': 3}, 'زاوية سيدي'), 'each town has one')


class WhatAPageMustSay(unittest.TestCase):
    def test_two_given_names_are_many_men(self):
        for key in ('ali ibn umar', 'mohammed ben abdallah', 'يحيى بن محمد', 'ادريس بن عبد الله', 'yahya ibn al qassim'):
            self.assertTrue(lm.two_given_names(key), key)
        for key in ('al hasan ibn kannun', 'ibn rushd', 'يحيى بن ادريس بن عمر', 'ali ibn yusuf ibn tashfin', 'yusuf ibn tashfin al lamtuni'):
            self.assertFalse(lm.two_given_names(key), key)
        carriers = lm.Carriers([])
        self.assertTrue(carriers.not_it('person', {'label': 'Ali ibn Umar', 'imp': 2}, 'ali ibn umar'), 'the label too')

    def test_a_siege_needs_its_year(self):
        rec = {'start': {'y': 1309}}
        self.assertTrue({'1308', '1309', '1310'} <= lm.years_of('event', rec, 'siege of ceuta'))
        self.assertIn('709', lm.years_of('event', rec, 'حصار سبتة'))
        self.assertIsNone(lm.years_of('event', rec, 'bataille des trois rois'))
        self.assertIsNone(lm.years_of('event', rec, 'treaty of 1856'))
        self.assertEqual(lm.years_of('event', {}, 'siege of ceuta'), set())

    def test_a_word_before_the_name_makes_it_another_thing(self):
        self.assertFalse(lm.stands_alone('the village of ain smara lies'.split(), ['smara'], 'place'))
        self.assertTrue(lm.stands_alone('ain smara is not smara of the south'.split(), ['smara'], 'place'))
        self.assertTrue(lm.stands_alone('smara smara'.split(), ['smara'], 'place'))
        self.assertTrue(lm.stands_alone('the oued tifnout'.split(), ['tifnout'], 'group'), 'a rule for places and people')
        self.assertFalse(lm.stands_alone('the ait abd el krim'.split(), ['abd el krim'], 'person'))
        self.assertFalse(lm.stands_alone('smarana'.split(), ['smara'], 'place'))

    def test_a_list_a_plate_and_a_card_tell_nothing(self):
        text = ['word'] * 100
        self.assertTrue(lm.tells_something(text))
        self.assertFalse(lm.tells_something(text[:30]))
        self.assertFalse(lm.tells_something(['table', 'des', 'matieres', *text]))
        self.assertFalse(lm.tells_something(['12'] * 20 + text))
        self.assertFalse(lm.tells_something([*text, 'please', 'do', 'not', 'remove']))
        self.assertTrue(lm.tells_something([*text, 'contents']), 'the word far down is a word')


class Picking(unittest.TestCase):
    WHERE = {1: ('source/a', 0), 2: ('source/a', 0), 3: ('source/a', 1), 4: ('source/b', 0), 5: ('source/c', 0)}

    def test_one_hit_per_book_best_pages_first(self):
        pages = {1: 0.5, 2: 1.9, 3: 1.2, 4: 2.0, 5: 0.1}
        hits = lm.pick(pages, self.WHERE.get)
        self.assertEqual(hits, [{'s': 'source/b', 'row': 4, 'n': 1}, {'s': 'source/a', 'row': 2, 'n': 3},
                                {'s': 'source/c', 'row': 5, 'n': 1}])

    def test_equal_scores_give_a_fixed_order(self):
        pages = {1: 1.0, 3: 1.0, 4: 1.0, 5: 1.0}
        hits = lm.pick(pages, self.WHERE.get)
        self.assertEqual([(h['s'], h['row']) for h in hits], [('source/a', 1), ('source/b', 4), ('source/c', 5)])

    def test_only_one_edition_of_a_work(self):
        pages = {1: 0.5, 4: 2.0, 5: 1.0}
        works = {'source/a': 'foucauld|maroc', 'source/b': 'foucauld|maroc', 'source/c': 'meakin|empire'}
        hits = lm.pick(pages, self.WHERE.get, works)
        self.assertEqual([h['s'] for h in hits], ['source/b', 'source/c'])

    def test_a_page_that_cannot_be_opened_gives_way_to_the_next_page(self):
        pages = {1: 0.5, 2: 1.9, 3: 1.2, 4: 2.0}
        hits = lm.pick(pages, self.WHERE.get, can_open=lambda row: row not in (2, 4))
        self.assertEqual(hits, [{'s': 'source/a', 'row': 3, 'n': 3}])

    def test_at_most_eight_hits(self):
        pages = {i: float(i) for i in range(1, 21)}
        hits = lm.pick(pages, lambda rowid: (f'source/book-{rowid:02d}', 0))
        self.assertEqual(len(hits), 8)
        self.assertEqual(hits[0]['s'], 'source/book-20')


class Shards(unittest.TestCase):
    def test_files_stay_under_the_limit_and_old_files_go(self):
        with tempfile.TemporaryDirectory() as tmp:
            old_out, old_max = lm.OUT, lm.MAX_FILE
            lm.OUT, lm.MAX_FILE = Path(tmp), 100
            try:
                (Path(tmp) / 'person-07.jsonl').write_text('old\n', encoding='utf-8')
                (Path(tmp) / 'other.jsonl').write_text('keep\n', encoding='utf-8')
                lines = [json.dumps({'id': f'person/p{i:02d}', 'hits': []}) for i in range(10)]
                files = lm.write_shards('person', lines)
                self.assertGreater(len(files), 1)
                self.assertFalse((Path(tmp) / 'person-07.jsonl').exists())
                self.assertTrue((Path(tmp) / 'other.jsonl').exists())
                read = []
                for name in files:
                    data = (Path(tmp) / name).read_bytes()
                    self.assertLessEqual(len(data), 100)
                    read += data.decode('utf-8').splitlines()
                self.assertEqual(read, lines)
                self.assertEqual(lm.write_shards('topic', []), [])
            finally:
                lm.OUT, lm.MAX_FILE = old_out, old_max


def build_index(folder: Path) -> Path:
    index = folder / 'books.sqlite'
    db = sqlite3.connect(index)
    db.executescript('''
        CREATE TABLE books(book_id TEXT PRIMARY KEY, category TEXT, title TEXT, author TEXT, ocr_engine TEXT);
        CREATE TABLE volumes(vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT UNIQUE, source_pdf TEXT,
                             pages INT, stamp TEXT);
        CREATE TABLE pages(rowid INTEGER PRIMARY KEY, vol_id INT, page INT, text TEXT);
        CREATE INDEX pages_vol ON pages(vol_id);
        CREATE VIRTUAL TABLE pages_fts USING fts5(text, content='pages', content_rowid='rowid',
                                                  tokenize='unicode61 remove_diacritics 2');
        CREATE TRIGGER pages_ai AFTER INSERT ON pages BEGIN
            INSERT INTO pages_fts(rowid, text) VALUES (new.rowid, new.text); END;
    ''')
    filler = 'the river and the fields and the people of the land ' * 6
    volumes = [
        ('books/open-1/open-1', {1: 'Title page', 5: 'Tachfin. Tachfin. Tachfin fought here.',
                                      9: 'A long page. ' + filler + ' Tachfin is named once, in ١١٤٧.'}),
        ('books/open-2/open-2', {2: 'The amir Tashufin and the walls of Tinmel.', 3: 'Tinmel again.'}),
        ('books/closed/closed', {4: 'Tachfin in a book that is in copyright.'}),
        ('books/open-3/open-3', {1: 'Contents. Tachfin. Tachfin. Tachfin.', 2: 'Tachfin in the tables of a third book.', 3: 'Tachfin. Tachfin.'}),
    ]
    words = ' and the men of the mountain and the men of the plain came down to the sea' * 5
    for vol_id, (path, pages) in enumerate(volumes, start=1):
        pages = {page: text + words for page, text in pages.items()}
        db.execute('INSERT INTO books VALUES (?, ?, ?, ?, ?)', (f'b{vol_id}', 'books', '', '', 'test'))
        db.execute('INSERT INTO volumes VALUES (?, ?, ?, ?, ?, ?)', (vol_id, f'b{vol_id}', path, '', 10, ''))
        for page, text in pages.items():
            db.execute('INSERT INTO pages(vol_id, page, text) VALUES (?, ?, ?)', (vol_id, page, text))
    db.commit()
    db.close()
    return index


class TheAgeOfABook(unittest.TestCase):
    def test_the_last_year_that_a_text_can_know_of(self):
        self.assertEqual(lm.written_by('Ibn al-Abbār, Muḥammad ibn ʻAbd Allāh, 1199-1260', 'ar', 1919), 1260, 'the text of its author')
        self.assertEqual(lm.written_by('Ibn al-Abbār, 1199-1260', 'fr', 1919), 1919, 'a translation has the notes of its editor')
        self.assertEqual(lm.written_by('Zakī, ʻAbd al-Qādir', 'ar', 1903), 1903, 'the year of the death is not known')
        self.assertEqual(lm.written_by('Biqāʻī, Ibrāhīm ibn ʻUmar, 1406 or 1407-1480', 'ar', None), 1480)
        self.assertIsNone(lm.written_by('', '', None))

    def test_the_last_year_of_print(self):
        self.assertEqual(lm.last_print({'start': {'y': 1852}, 'end': {'y': 1856}, 'lic': 'pd'}), 1856)
        self.assertEqual(lm.last_print({'lic': 'pd'}), 1930)
        self.assertIsNone(lm.last_print({'lic': 'cc-by'}))

    def test_the_first_year_in_which_a_record_can_be_named(self):
        chapters = {'period/marinids': 1215}
        self.assertEqual(lm.named_from('person', {'start': {'y': 1874}}, chapters), 1889)
        self.assertEqual(lm.named_from('person', {'end': {'y': 1361}}, chapters), 1311)
        self.assertEqual(lm.named_from('person', {'rel': [['in_period', 'period/marinids', {}]]}, chapters), 1215)
        self.assertEqual(lm.named_from('monument', {'start': {'y': 1997}}, chapters), 1997)
        self.assertIsNone(lm.named_from('place', {'end': {'y': 1100}}, chapters))

    def test_the_list_of_books_names_records_that_are_there(self):
        ids = {rec['id'] for rec in lm.source_records()}
        books = json.loads(lm.BOOKS.read_text(encoding='utf-8'))
        for sid, *rest in books['leave_out'] + books['written']:
            self.assertIn(sid, ids)
            self.assertGreater(len(rest[-1]), 20, f'{sid} has a reason')
        everything = {rec['id'] for _, rec in lm.load_all()}
        searched = {rec['id'] for _, rec in lm.load_records({'work'})}
        for rid, sid, reason in books['another']:
            self.assertIn(rid, everything)
            self.assertIn(sid, ids)
            self.assertGreater(len(reason), 20, f'{rid}, {sid} has a reason')
        for rid, reason in books['not_searched']:
            self.assertIn(rid, everything)
            self.assertNotIn(rid, searched)
            self.assertGreater(len(reason), 20, f'{rid} has a reason')
        listed = {info[0] for info in lm.load_books().values()}
        self.assertTrue(listed)
        self.assertFalse(listed & {row[0] for row in books['leave_out']})
        written = lm.load_written()
        self.assertTrue(all(written[sid] == year for sid, year, _ in books['written']))


class WithIndex(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        folder = Path(cls.tmp.name)
        cls.index = build_index(folder)
        # Folder -> (source id, order of the volume, volume label, leaves that cannot be opened). The closed book is not listed.
        cls.books = {
            'books/open-1/open-1': ('source/open-one', 0, '1', ()),
            'books/open-2/open-2': ('source/open-two', 1, '2', ()),
            'books/open-3/open-3': ('source/open-three', 0, '1', (3,)),
        }
        cls.cache = folder / 'work' / 'search-cache.jsonl'
        cls.lib = lm.Library(cls.index, cls.books, cls.cache)

    @classmethod
    def tearDownClass(cls):
        cls.lib.close()
        cls.lib.db.close()
        cls.tmp.cleanup()

    def test_a_search_sees_only_the_open_books(self):
        found = self.lib.search('tachfin')
        self.assertEqual(found['n'], 5, 'two pages of the first open book and three of the third')
        scores = {row: score for row, score in found['rows'] if self.lib.where(row)[0] == 'source/open-one'}
        dense, thin = [r for r in scores if self.lib.page(r) == 5][0], [r for r in scores if self.lib.page(r) == 9][0]
        self.assertGreater(scores[dense], scores[thin], 'a page that names him three times is better')
        self.assertTrue(all(0 < s <= 2.2 for s in scores.values()))
        self.assertEqual(self.lib.search('no such name')['n'], 0)

    def test_the_hits_of_a_record(self):
        result = lm.match_record(self.lib, ['tachfin', 'tashufin', 'safi', 'tinmel'])
        self.assertEqual(result['short'], ['safi'])
        self.assertEqual(result['used'], ['tachfin', 'tashufin', 'tinmel'])
        self.assertEqual(result['hits'][0], {'s': 'source/open-one', 'v': 1, 'p': 5, 'n': 2})
        by_source = {h['s']: h for h in result['hits']}
        self.assertEqual(by_source['source/open-two'], {'s': 'source/open-two', 'v': 2, 'p': 3, 'n': 2})
        self.assertEqual(by_source['source/open-three'], {'s': 'source/open-three', 'v': 1, 'p': 2, 'n': 3}, 'not the list on page 1, and not page 3, which the reader does not show')

    def test_a_shared_name_counts_only_near_the_other_name(self):
        everywhere = lm.match_record(self.lib, ['tachfin'])
        near = lm.match_record(self.lib, [], shared={'tachfin': ['tinmel']})
        self.assertLess(sum(h['n'] for h in near['hits']), sum(h['n'] for h in everywhere['hits']))
        self.assertEqual(lm.match_record(self.lib, [], shared={'tachfin': ['nowhere']})['hits'], [])

    def test_a_book_cannot_name_what_is_younger_than_itself(self):
        written = {'source/open-one': 1902, 'source/open-two': 1852}
        def books(since):
            return {h['s'] for h in lm.match_record(self.lib, ['tachfin', 'tinmel'], since=since, written=written)['hits']}
        self.assertEqual(books(None), {'source/open-one', 'source/open-two', 'source/open-three'}, 'a record without a beginning')
        self.assertEqual(books(1100), {'source/open-one', 'source/open-two'}, 'a text of unknown age proves nothing')
        self.assertEqual(books(1889), {'source/open-one'})
        self.assertEqual(books(1997), set())

    def test_a_well_known_record_keeps_a_short_or_frequent_name(self):
        rules = dict(lm.RULES, max_pages=1, min_letters_one_word=9)
        self.assertEqual(lm.match_record(self.lib, ['tachfin'], None, rules)['hits'], [])
        self.assertTrue(lm.match_record(self.lib, ['tachfin'], None, rules, known=True)['hits'])

    def test_a_name_that_needs_a_year_and_a_book_that_means_another(self):
        hits = lm.match_record(self.lib, ['tachfin'], years={'tachfin': {'1147'}})['hits']
        self.assertEqual([(h['s'], h['p'], h['n']) for h in hits], [('source/open-one', 9, 1)])
        hits = lm.match_record(self.lib, ['tachfin'], wrong={'source/open-one'})['hits']
        self.assertEqual([h['s'] for h in hits], ['source/open-three'])

    def test_a_name_on_too_many_pages_is_left_out(self):
        rules = dict(lm.RULES, max_pages=1)
        result = lm.match_record(self.lib, ['tachfin', 'tashufin'], None, rules)
        self.assertEqual((result['common'], result['used']), (['tachfin'], ['tashufin']))
        self.assertEqual([h['s'] for h in result['hits']], ['source/open-two'])

    def test_searches_are_kept_for_the_next_run(self):
        self.lib.search('tinmel')
        self.lib.cache_out.flush()
        again = lm.Library(self.index, self.books, self.cache)
        try:
            self.assertIn('tinmel', again.cache)
            before = again.queries
            self.assertEqual(again.search('tinmel')['n'], 2)
            self.assertEqual(again.queries, before, 'no new search')
        finally:
            again.close()
            again.db.close()
        # Another set of open books makes the kept searches void.
        fewer = dict(list(self.books.items())[:1])
        other = lm.Library(self.index, fewer, Path(self.tmp.name) / 'work' / 'other-cache.jsonl')
        try:
            self.assertNotEqual(other.setup, self.lib.setup)
        finally:
            other.close()
            other.db.close()


if __name__ == '__main__':
    unittest.main()
