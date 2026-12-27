#!/usr/bin/env python3
"""In the library: the pages of the open books that name a record.

For each record in scope the tool looks for the exact name in the full-text index of the library and writes the
best pages to derived/library/<class>-<nn>.jsonl, one line per record that has a match:

    {"id":"person/ibn-battuta","hits":[{"s":"source/<slug>","v":1,"p":123,"n":3}]}

`s` is the source record of the book, `v` the volume label of the source record (a number when the label is a
number), `p` the page as the index counts it (docs/engineering/10-library-and-citations.md, "What a page number means")
and `n` the number of pages of that book that name the record. A record has at most 8 hits: one per book, the best page
of the book, the books with the best pages first; of two scans or editions of one work only one is kept. No text of a
book is stored. The site generator reads these files; it does not need the index.

Run (Python standard library only; the index is the file that `bookIndex` of schema/imports.json names):

    python3 -I tools/ingest/library-matches.py                          every record in scope
    python3 -I tools/ingest/library-matches.py --explain person/leo-africanus

What keeps a page or a book out of a list:

- A book cannot name what is younger than itself. A record that begins after the text was written gets no hit from it (a
  person counts from the age of 15). A person, an event or a work without a first date counts from its last date or its chapter.
- schema/library-books.json names the books that are not offered as reading on a subject, with the reason for each.
- A leaf that the reader of the Internet Archive does not show, and a page that is a list (an index, a table of contents):
  such a page names everything and tells nothing. A title, a plate and the card of a library are left out too.
- A word before the name makes it another thing on the whole page: "Djebel Nador" is a mountain and "Ain Smara" a spring.
- A person read the page and it means another: a row of `another` in schema/library-books.json (record, book, reason).

A name says which record is meant only when one record carries it: a name that several records of one class carry is not
used (`Carriers`). A record of a place is an exception when the page also names its province or its region close to the name, and
when no other place of the name lies there. A town and the commune, the prefecture or the province around it are one place: the name is the
town's. Where one of the carriers alone has `imp` 1, a book means that one. A place is not looked for by a common word, by
the name of a person, by a first name, or by a date; and a village with a name of one word, or a name such as Sidi Ali, needs its
province or region too. An Arabic name of one word is used for the best-known places only.

Scope: every record with `imp` 1 or 2, and every record of the classes in --classes. Sources, pictures, chapters, lands, doors and holders are
left out. The run can be stopped and started again: every search is kept in $MUSEUM_WORK/library/search-cache.jsonl, and
the file is thrown away only when the index or the set of open books changed. A change of the rules below needs no
new search.
"""
from __future__ import annotations

import argparse
import bisect
import hashlib
import json
import math
import re
import sqlite3
import sys
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'cite'))
from citelib import index_path, volume_row, volume_spans, work_path  # noqa: E402

DATA = ROOT / 'data'
OUT = ROOT / 'derived' / 'library'

# The rules. A change here makes every record run again.
RULES = {
    'v': 1,
    # A name of one word needs at least this number of letters.
    'min_letters_one_word': 5,
    # A name that is on more pages than this is too common to say anything.
    'max_pages': 3000,
    # Hits kept for one record: the best page of each of the best books.
    'max_hits': 8,
    # Only books that anyone may read in full.
    'licences': [k for k, v in json.loads((ROOT / 'schema' / 'licences.json').read_text(encoding='utf-8'))['classes'].items() if v.get('copy')],
    # A person can be named in a book from this age on.
    'age_named': 15,
    # Two places of one name that lie nearer to each other than this are one place with two records.
    'same_place_km': 4,
    # Where several places carry the name, the page must name the province or the region within this number of words.
    'near_words': 40,
    # A word with which the names of at least this number of people begin is a first name.
    'first_name_of': 2,
    # A page on which more than this part of the words are numbers is an index, a bibliography or a table.
    'list_page': 0.12,
    # A page with fewer words is a title, a plate or the card of a library.
    'min_page_words': 60,
    # The words at the head of a page in which the title of a list is looked for.
    'head_words': 14,
    # The latest year of print of a book with the class `pd` whose year is not known (decisions D54 and D66).
    'pd_until': 1930,
}
BOOKS = ROOT / 'schema' / 'library-books.json'
MAX_FILE = 6 * 1024 * 1024
# Searches with more matching pages than this keep only the count: such a name is never used.
KEEP_ROWS = 20000
DEFAULT_CLASSES = 'monument,state,event,group,work,topic'
SKIP_CLASSES = {'source', 'media', 'period', 'land', 'door', 'holder'}
# The titles of films and songs are common words (Destiny, The Land, The Square), and the library has no books on them.
SKIP_KINDS = {'film', 'short-film', 'television-series', 'television-film', 'music', 'song', 'album', 'play'}


def fold(text: str) -> str:
    """Lower case without diacritics: the form in which the index compares Latin words."""
    decomposed = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in decomposed if not unicodedata.combining(c)).casefold()


def tokens(name: str) -> list[str]:
    """The words of a name as the index sees them: letters and digits, everything else separates."""
    out, word = [], []
    for ch in fold(name):
        if ch.isalnum():
            word.append(ch)
        elif word:
            out.append(''.join(word))
            word = []
    if word:
        out.append(''.join(word))
    return out


def script_ok(name: str) -> bool:
    """True when every letter of the name is Latin or Arabic: the scripts of the books."""
    letters = [c for c in name if c.isalpha()]
    return bool(letters) and all(unicodedata.name(c, '').startswith(('LATIN', 'ARABIC')) for c in letters)


def too_short(words: list[str], rules: dict = RULES) -> bool:
    """A name of one short word (Ali, Taza, Safi) matches too many other things."""
    return len(words) == 1 and sum(c.isalpha() for c in words[0]) < rules['min_letters_one_word']


# The kinds of names by which a book can call the record. A kunya or a regnal name alone ("Abu Abd Allah", "al-Mansur") is that of many.
NAME_TYPES = {'variant', 'official', 'latinized', 'pen'}
NAME_LANGS = {'ar', 'en', 'fr', 'es'}


def names_of(rec: dict) -> list[str]:
    """The names to look for: the label, and the names in the languages of the books. One entry per spelling."""
    raw = [rec.get('label', '')]
    for n in rec.get('names', []):
        kind, lang = n.get('type'), n.get('lang', '')
        if kind in NAME_TYPES or (kind is None and lang in NAME_LANGS):
            raw.append(n.get('t', ''))
    seen, out = set(), []
    for name in raw:
        if not name or not script_ok(name):
            continue
        key = ' '.join(tokens(re.sub(r'\s*\(.*?\)', '', name)))
        if key and key not in seen:
            seen.add(key)
            out.append(key)
    return out


# Words that say what kind of place a record is, and are no part of its name.
KIND_WORDS = {'province', 'prefecture', 'region', 'commune', 'city', 'ville', 'cercle', 'اقليم', 'عمالة', 'عماله', 'جهة', 'جهه', 'جماعة', 'جماعه', 'مدينة', 'مدينه'}
MONTHS = {'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november',
          'december', 'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
          'ramadan', 'يناير', 'فبراير', 'مارس', 'ابريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'اكتوبر', 'نونبر', 'دجنبر', 'رمضان'}
# The units that hold a town: they name the ground, and the name is the town's first.
UNITS = {'commune', 'arrondissement', 'prefecture', 'province', 'region'}
WIDE = {'prefecture', 'province', 'region'}
# The kinds of places of which few books speak: such a name alone is no proof.
SMALL = {'douar', 'commune', 'settlement', 'former-settlement', 'quarter', 'arrondissement', 'mellah'}
# The first words of the names of people, families and tribes.
KIN = {'abu', 'abou', 'bou', 'bani', 'beni', 'bni', 'banu', 'oum', 'umm', 'ibn', 'ben', 'ait', 'ayt', 'oulad', 'ouled', 'awlad', 'sidi', 'moulay', 'mawlay',
       'lalla', 'ida', 'idaou', 'cheikh', 'sheikh', 'ابو', 'بو', 'بنى', 'بني', 'ام', 'اولاد', 'ولاد', 'سيدى', 'سيدي', 'مولاي', 'لالة', 'لاله', 'ايت', 'الشيخ'}
# A title makes no name of its own: many men are "Pasha Thami" or "Qa'id Ali".
TITLES = {'باشا', 'قائد', 'القائد', 'بك', 'افندي'}
# What makes a ruler's name of two words his own: "al-Mustansir bi-llah", "Muhammad the Third".
RULER = {'بالله', 'لله', 'الله', 'الاول', 'الثانى', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'}
# "Ali ibn Umar" and "Mohammed ben Abdallah" are many men: a given name, "son of", and a second given name.
SON = {'ibn', 'ben', 'b', 'bin', 'بن', 'ابن'}
GIVEN = {'ali', 'umar', 'omar', 'muhammad', 'mohammed', 'mohamed', 'mouhammad', 'mohammad', 'ahmad', 'ahmed', 'yahya', 'idris', 'driss', 'hasan', 'hassan',
         'husayn', 'hussein', 'yusuf', 'youssef', 'yaqub', 'uthman', 'othman', 'ibrahim', 'ismail', 'musa', 'tashfin', 'abdallah', 'abdullah', 'sulayman', 'slimane', 'said',
         'qasim', 'qassim', 'kacem', 'isa', 'dawud', 'علي', 'على', 'عمر', 'محمد', 'احمد', 'يحيى', 'يحيي', 'ادريس', 'الحسن', 'الحسين', 'يوسف', 'يعقوب', 'عثمان', 'ابراهيم',
         'اسماعيل', 'موسى', 'تاشفين', 'سليمان', 'سعيد', 'القاسم', 'قاسم', 'عيسى', 'داود', 'عبد الله', 'abd allah'}
# What happened to a town more than once: the page must give the year too.
AGAIN = {'siege', 'bombardment', 'bombardement', 'conquest', 'conquete', 'capture', 'prise', 'fall', 'expedition', 'treaty', 'traite', 'حصار', 'فتح', 'سقوط', 'معاهدة', 'معاهده', 'قصف'}
# A word before the name that makes it the name of another thing: "Djebel Nador" is a mountain, "Ain Smara" a spring, "Ait Abd el Krim" a clan.
BEFORE = {'person': {'ait', 'ayt', 'oulad', 'ouled', 'awlad', 'beni', 'bni', 'ksar', 'qsar', 'qcar', 'اولاد', 'ايت'}}
BEFORE['place'] = BEFORE['person'] | {'ain', 'oued', 'ouad', 'wad', 'wadi', 'djebel', 'jebel', 'dj', 'bou', 'bu', 'hassi', 'bir', 'gober', 'sidi', 'عين', 'وادي', 'وادى', 'جبل', 'سيدي', 'سيدى'}
# The head of a page that names everything and tells nothing.
LISTS = ('table des matieres', 'table methodique', 'table alphabetique', 'table premiere partie', 'contents', 'list of illustrations', 'illustrations', 'list of plates', 'index', 'bibliographie',
         'bibliography', 'a bibliography', 'indice', 'table des planches', 'table des gravures', 'errata', 'فهرس', 'فهرست')
ARTICLES = {'al', 'el', 'the', 'at', 'as', 'ash', 'ad', 'ar', 'az', 'an', 'le', 'la', 'les'}


def bare(key: str) -> str:
    """A name without its article: "al qasr" and "القصر" are "qasr" and "قصر"."""
    words = key.split(' ')
    if len(words) > 1 and words[0] in ARTICLES:
        words = words[1:]
    if len(words) == 1 and words[0].startswith('ال') and len(words[0]) > 4:
        words = [words[0][2:]]
    return ' '.join(words)


def arabic(key: str) -> bool:
    return '\u0600' <= key[0] <= '\u06ff'


def a_word(cls: str, rec: dict, key: str) -> bool:
    """
    True for an Arabic name that says something else on most pages. Nearly each Arabic name of one word is a word of the
    language too: al-Dakhla is "the one inside", al-Ribat "the ribat". Only the best-known records keep such a name, and only
    one without the article. A person's name of two words belongs to many people (Ahmad al-Fasi) unless it is
    a son's, a ruler's, or that of one of the best-known people without a title.
    """
    if not arabic(key):
        return False
    words = [w for w in key.split(' ') if w not in ('دوار', 'مدينة', 'مدينه')]
    if len(words) <= 1:
        spellings = set(names_of(rec))
        return (rec.get('imp') != 1 or rec.get('kind') in WIDE or not words or words[0].startswith('ال')
                or 'ال' + words[0] in spellings)
    if cls == 'monument' and len(words) == 2 and words[0] in ('جامع', 'مسجد', 'زاوية', 'زاويه'):      # each town has a Great Mosque
        return rec.get('imp') != 1
    if cls == 'person' and len(words) == 2 and words[0] != 'ابن' and words[1] not in RULER:
        return rec.get('imp') != 1 or words[1] in TITLES
    return False


def two_given_names(key: str) -> bool:
    """True for "Ali ibn Umar": a given name, "son of", and one more given name, with nothing that tells which man is meant."""
    words = [w for w in key.split(' ') if w not in ('al', 'el')]
    at = next((i for i, w in enumerate(words) if w in SON), None)
    return at is not None and ' '.join(words[:at]) in GIVEN and ' '.join(words[at + 1:]) in GIVEN


def years_of(cls: str, rec: dict, key: str) -> set[str] | None:
    """
    The years, one of which a page must give beside the name of an event that a town saw more than once ("Siege of Ceuta"):
    its years AD and AH, each with the year before and after. None when the name needs no year; an empty set when no year is known.
    """
    if cls != 'event' or not AGAIN & set(key.split(' ')) or any(w.isdigit() for w in key.split(' ')):
        return None
    out: set[str] = set()
    for at in ('start', 'end'):
        y = (rec.get(at) or {}).get('y')
        if isinstance(y, int):
            hijri = round((y - 622) * 33 / 32)
            out |= {str(n) for n in range(y - 1, y + 2)} | {str(n) for n in range(hijri - 1, hijri + 2) if n > 0}
    return out


def carrier_key(cls: str, key: str) -> str:
    """The form in which two records of a class are compared: a mosque is called masjid or jami, with one meaning."""
    return 'جامع ' + key.removeprefix('مسجد ') if cls == 'monument' and key.startswith('مسجد ') else key


class Carriers:
    """
    Which records carry a name. `keys(cls, rec)` gives the names of a record that point to it alone, and
    the names that it shares with other places, each with the words that a page must have near the name.
    """

    def __init__(self, records, common: set[str] = frozenset(), rules: dict = RULES):
        self.rules, self.common = rules, common
        self.of: dict[str, dict[str, set[str]]] = {}
        self.known: set[str] = set()
        self.label: dict[str, str] = {}
        self.places: dict[str, dict] = {}
        firsts: dict[str, set[str]] = {}
        for cls, rec in records:
            table = self.of.setdefault(cls, {})
            for key in names_of(rec):
                table.setdefault(carrier_key(cls, key), set()).add(rec['id'])
            if rec.get('imp') == 1:
                self.known.add(rec['id'])
                self.label[rec['id']] = ' '.join(tokens(rec.get('label', '')))
            if cls == 'place':
                self.places[rec['id']] = rec
            if cls == 'person':
                firsts.setdefault((tokens(rec.get('label', '')) or [''])[0], set()).add(rec['id'])
                for n in rec.get('names', []):
                    if n.get('lang') == 'ar':
                        firsts.setdefault((tokens(n.get('t', '')) or [''])[0], set()).add(rec['id'])
        self.first_names = {w for w, ids in firsts.items() if len(ids) >= rules['first_name_of']}

    def holders(self, pid: str) -> list[str]:
        """The places that hold a place, the nearest first."""
        out, queue = [], [pid]
        while queue:
            for r in self.places.get(queue.pop(0), {}).get('rel', []):
                if r[0] == 'located_in' and r[1] in self.places and r[1] not in out and r[1] != pid:
                    out.append(r[1])
                    queue.append(r[1])
        return out

    def one_place(self, a: str, b: str) -> bool:
        """True for a town and the unit around it, and for two records that lie at the same point."""
        up, vp = self.holders(a), self.holders(b)
        if a in vp or b in up:
            return True
        wide = [self.places[x].get('kind') in UNITS for x in (a, b)]
        if wide[0] != wide[1] and any(self.places[h].get('kind') in ('prefecture', 'province') for h in set(up) & set(vp)):
            return True
        p, q = self.places[a].get('geo'), self.places[b].get('geo')
        if not p or not q:
            return False
        km = 111.2 * math.hypot(p[0] - q[0], (p[1] - q[1]) * math.cos(math.radians(p[0])))
        return km < self.rules['same_place_km']

    def rank(self, pid: str):
        """Of the records of one place the name is the town's before the unit's."""
        rec = self.places[pid]
        return (rec.get('kind') in UNITS or rec.get('kind') == 'former-settlement', rec.get('imp') or 9, pid)

    def no_name(self, key: str) -> bool:
        """A word that names no place on a page of a book: a common word, a person, a first name, a date."""
        words = key.split(' ')
        return (bare(key) in self.common or key in self.common or words[0][0].isdigit() or bool(MONTHS & set(words))
                or (len(bare(key).split(' ')) == 1 and (bare(key) in self.first_names or key in self.first_names))
                or key in self.of.get('person', {}))

    def not_it(self, cls: str, rec: dict, key: str) -> bool:
        """A second name of a building, an event or a person that says something else on a page of a book."""
        if cls in ('monument', 'work', 'topic') and (bare(key) in self.common or key in self.common):
            return True
        if key == ' '.join(tokens(rec.get('label', ''))) and not (cls == 'person' and two_given_names(key)):
            return False
        if cls == 'monument':             # "Ifrane" for its airport
            return (key in self.of.get('place', {})
                    or (rec.get('kind') == 'airport' and not {'airport', 'aeroport', 'مطار'} & set(key.split(' '))))
        if cls in ('event', 'group', 'state', 'work'):                # "Annual" for the battle there
            return key in self.of.get('place', {}) or key in self.of.get('person', {})
        if cls == 'person' and two_given_names(key):
            return rec.get('imp') != 1
        # "Moulay Bousselham" is a man and a town; "Abu al-Hasan" is many men.
        return cls == 'person' and (key in self.of.get('place', {}) or (key.split(' ')[0] in ('ابو', 'abu', 'abou') and len([w for w in key.split(' ') if w not in ARTICLES]) == 2))

    def near(self, pid: str, key: str, others: list[str]) -> list[str]:
        """The names of the units that hold a place where no other place of the name lies."""
        out = []
        taken = {h for o in others for h in self.holders(o)} | set(others)
        for h in self.holders(pid):
            if h in taken or self.places[h].get('kind') not in WIDE | {'city', 'town'}:
                continue
            for name in names_of(self.places[h]):
                name = ' '.join(w for w in name.split(' ') if w not in KIND_WORDS)
                if not name or name in out or bare(name) in self.common or bare(name) == bare(key) or bare(key) in name or bare(name) in key:
                    continue
                if len(bare(name).replace(' ', '')) >= 4:
                    out.append(name)
        return out

    def keys(self, cls: str, rec: dict) -> tuple[list[str], dict[str, list[str]], list[str]]:
        """The names of its own, the shared names with the words that must stand near them, and those left out."""
        own, shared, out = [], {}, []
        for key in names_of(rec):
            if (self.no_name(key) if cls == 'place' else self.not_it(cls, rec, key)):
                out.append(key)
                continue
            others = sorted(self.of.get(cls, {}).get(carrier_key(cls, key), set()) - {rec['id']})
            if cls == 'place':
                same = [o for o in others if self.one_place(rec['id'], o)]
                if any(self.rank(o) < self.rank(rec['id']) for o in same):
                    out.append(key)
                    continue
                others = [o for o in others if o not in same]
            known = [i for i in (rec['id'], *others) if i in self.known]
            if len(known) > 1:            # two well-known people of one name: only the one whose label it is
                known = [i for i in known if self.label.get(i) == key]
            if known == [rec['id']]:
                others = []
            elif known:
                out.append(key)
                continue
            if a_word(cls, rec, key):
                out.append(key)
                continue
            # A village of one short name is a word of other languages, people and other countries. "Sidi Ali", "Beni Mansour" and "Salah al-Din"
            # are first of all a man, a tribe and a sultan.
            parts = key.split(' ')
            # A town of the name of a saint shares it with each tomb of his: "Sidi Slimane" lies in Algeria too.
            saint = cls == 'place' and rec.get('imp') != 1 and parts[0] in KIN and len(parts) == 2
            word = saint or cls == 'place' and rec.get('imp') != 1 and rec.get('kind') in SMALL and (
                len(bare(key).split(' ')) == 1 or len(bare(key).replace(' ', '')) < 8
                or (parts[0] in KIN and len([w for w in parts if w not in ARTICLES]) == 2) or parts[-1] in ('din', 'الدين')
                or (arabic(key) and len(parts) == 2))
            if not others and not word:
                own.append(key)
                continue
            near = self.near(rec['id'], key, others) if cls == 'place' else []
            if near:
                shared[key] = near
            else:
                out.append(key)
        return own, shared, out


def volume_label(label: str) -> int | str:
    return int(label) if re.fullmatch(r'[1-9][0-9]{0,5}', label) else label


def work_key(label: str, author: str = '') -> str:
    """
    One key for the scans and editions of one work: the family name of the first author and the first four words
    of the title. Without an author the whole title is the key.
    """
    first = author.split(';')[0]
    family = first.split(',')[0] if ',' in first else (first.split() or [''])[-1]
    title = [w for w in tokens(label) if w != 'microform']
    while title and title[0] in ('the', 'a', 'an'):
        title = title[1:]
    family = ' '.join(tokens(family))
    return f'{family}|{" ".join(title[:4] if family else title)}'


def pick(pages: dict[int, float], where, works: dict[str, str] | None = None, rules: dict = RULES, can_open=lambda rowid: True) -> list[dict]:
    """
    From the matching pages (row id -> score; a higher score is better) to the hits of a record: one hit per
    book, the best page of the book that `can_open` lets pass, the books with the best pages first. `where(rowid)` gives (source id,
    volume order). `works` gives the work of a book: of two scans or editions of one work only the better counts.
    """
    books: dict[str, list] = {}
    for rowid, score in pages.items():
        sid, order = where(rowid)
        books.setdefault(sid, []).append((-score, order, rowid))
    # The page that is offered decides the rank of its book, not a better page that is a list.
    best = [(f, sid) for sid, found in books.items() if (f := next((x for x in sorted(found) if can_open(x[2])), None))]
    hits: list[dict] = []
    taken: set[str] = set()
    for (_, _, rowid), sid in sorted(best, key=lambda b: (b[0][0], b[1])):
        work = (works or {}).get(sid, sid)
        if work in taken:
            continue
        taken.add(work)
        hits.append({'s': sid, 'row': rowid, 'n': len(books[sid])})
        if len(hits) == rules['max_hits']:
            break
    return hits


DIED = re.compile(r'-\s*(?:approximately\s+|ca\.?\s*)?(\d{4})(?:\s+or\s+(\d{4}))?\??$')


def written_by(author: str, languages: str, printed: int | None) -> int | None:
    """
    The last year that the text of a book can know of. A translation or an edition in a language of Europe has the words and the notes of
    its editor, so the last possible year of print counts. A book in Arabic alone has the text of its author: where the catalogue gives the year of
    the death, that year counts when it is earlier. None when nothing is known.
    """
    died = None
    names = [a.strip() for a in author.split(';') if a.strip()]
    if languages == 'ar' and names:
        ends = [DIED.search(a) for a in names]
        if all(ends):
            died = max(int(m.group(2) or m.group(1)) for m in ends)
    known = [y for y in (printed, died) if y is not None]
    return min(known) if known else None


def last_print(rec: dict, rules: dict = RULES) -> int | None:
    """The last year in which the book can have been printed. A book of the class `pd` without a year was judged to be of 1930 or earlier."""
    end, start = rec.get('end') or {}, rec.get('start') or {}
    year = end.get('y') or start.get('y')
    return year if isinstance(year, int) else rules['pd_until'] if rec.get('lic') == 'pd' else None


def load_written() -> dict[str, int]:
    """Source id -> the last year that its text can know of, for every source record that lets us say it."""
    out: dict[str, int] = {}
    for rec in source_records():
        facts = {f.get('k'): f.get('v') for f in rec.get('facts', [])}
        year = written_by(str(facts.get('author') or ''), str(facts.get('language') or ''), last_print(rec))
        if year is not None:
            out[rec['id']] = year
    for sid, year, _ in json.loads(BOOKS.read_text(encoding='utf-8'))['written']:
        out[sid] = year
    return out


def named_from(cls: str, rec: dict, chapters: dict[str, int], rules: dict = RULES) -> int | None:
    """
    The first year in which a book could name the record. Without a first date it is the last date (a person: 65 years before it, and the age),
    then the first year of its chapter. None for a place or a subject, and when nothing is known.
    """
    age = rules['age_named'] if cls == 'person' else 0
    year = (rec.get('start') or {}).get('y')
    if isinstance(year, int):
        return year + age
    if cls not in ('person', 'event', 'work'):
        return None
    end = (rec.get('end') or {}).get('y')
    if isinstance(end, int):
        return end - 65 + age if cls == 'person' else end
    first = [chapters[r[1]] for r in rec.get('rel', []) if r[0] == 'in_period' and r[1] in chapters]
    return min(first) if first else None


def load_chapters() -> dict[str, int]:
    """Chapter -> its first year."""
    return {p['id']: p['start'] for p in json.loads((ROOT / 'schema' / 'periods.json').read_text(encoding='utf-8'))['chapters']}


def source_records():
    for file in sorted((DATA / 'source').glob('*.jsonl')):
        for line in file.read_text(encoding='utf-8').splitlines():
            if line.strip():
                yield json.loads(line)


def load_books(rules: dict = RULES) -> dict[str, tuple[str, int, str, tuple[int, ...]]]:
    """Index folder -> (source id, order of the volume, volume label, the leaves that the reader does not show)."""
    out: dict[str, tuple[str, int, str, tuple[int, ...]]] = {}
    left_out = {row[0] for row in json.loads(BOOKS.read_text(encoding='utf-8'))['leave_out']}
    for rec in source_records():
        x = rec.get('x', {})
        if x.get('shelf') == 'documents':  # an official document has an index of its own and is no reading on a subject
            continue
        if rec.get('lic') not in rules['licences'] or not x.get('indexed') or rec['id'] in left_out:
            continue
        for order, vol in enumerate(x.get('vols', [])):
            if vol.get('f'):
                out[vol['f']] = (rec['id'], order, vol['v'], tuple(vol.get('skip', [])))
    return out


def load_works() -> dict[str, str]:
    """Source id -> the key of its work, for every source record that names an author or a title."""
    out: dict[str, str] = {}
    for rec in source_records():
        author = next((str(f.get('v', '')) for f in rec.get('facts', []) if f.get('k') == 'author'), '')
        # The label of a list book begins with its author: "Budgett Meakin, The Moorish Empire".
        out[rec['id']] = work_key(rec.get('label', '').removeprefix(f'{author}, '), author)
    # The editions, translations and scans of one work whose labels do not show it, named by a person.
    out.update({sid: f'={name}' for name, sids in json.loads(BOOKS.read_text(encoding='utf-8'))['one_work'] for sid in sids})
    return out


def load_all():
    """Every record of every class but `source`, for the question who carries a name."""
    for folder in sorted(p for p in DATA.iterdir() if p.is_dir() and p.name not in SKIP_CLASSES):
        for file in sorted(folder.glob('*.jsonl')):
            with file.open(encoding='utf-8') as fh:
                for line in fh:
                    if '"label"' in line:         # the counts of the villages are lines without a record
                        yield folder.name, json.loads(line)


def load_carriers() -> Carriers:
    words = json.loads(BOOKS.read_text(encoding='utf-8'))['common_words']
    return Carriers(load_all(), {' '.join(tokens(w)) for w in words})


def load_records(classes: set[str]):
    not_searched = {row[0] for row in json.loads(BOOKS.read_text(encoding='utf-8'))['not_searched']}
    for folder in sorted(p for p in DATA.iterdir() if p.is_dir()):
        cls = folder.name
        if cls in SKIP_CLASSES:
            continue
        for file in sorted(folder.glob('*.jsonl')):
            with file.open(encoding='utf-8') as fh:
                for line in fh:
                    if '"label"' not in line:
                        continue
                    rec = json.loads(line)
                    if rec.get('kind') in SKIP_KINDS or rec['id'] in not_searched:
                        continue
                    # The twelve regions are of 2015, younger than the open books: "Fes Meknes" on a page there is a list of towns.
                    if cls == 'place' and rec.get('kind') == 'region':
                        continue
                    # "Bowl" and "Tile" are kinds of things and not names: an object is searched when an encyclopedia has an article on it.
                    if cls == 'object' and not {'enwiki', 'arwiki', 'frwiki'} & set(rec.get('ext', {})):
                        continue
                    if cls in classes or rec.get('imp') in (1, 2):
                        yield cls, rec


def stands_alone(words: list[str], keys: list[str], cls: str) -> bool:
    """True when one of the names stands on the page at least once without a word before it that makes it the name of another thing."""
    before = BEFORE.get(cls)
    if not before:
        return True
    text = f' {" ".join(words)} '
    for key in keys:
        for m in re.finditer(f'(?= {re.escape(key)} )', text):
            head = text[:m.start()].split(' ')[-1]
            if head not in before:
                return True
    return False


DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')


def tells_something(words: list[str], rules: dict = RULES) -> bool:
    """False for a title, a plate, the card of a library, a list of contents, an index, a bibliography and a table."""
    if len(words) < rules['min_page_words'] or sum(w.isdigit() for w in words) / len(words) > rules['list_page']:
        return False
    head = f' {" ".join(words[:rules["head_words"]])} '
    return not any(f' {name} ' in head for name in LISTS) and 'please do not remove' not in ' '.join(words)


class Library:
    """The index, opened read-only, limited to the volumes of the open books. Searches are kept in a file."""

    def __init__(self, index: Path, books: dict[str, tuple[str, int, str, tuple[int, ...]]], cache_file: Path | None = None,
                 fresh: bool = False):
        self.db = sqlite3.connect(f'file:{index}?mode=ro', uri=True)
        self.stamp = [self.db.execute(q).fetchone()[0] for q in (
            'select count(*) from books', 'select count(*) from volumes', 'select max(rowid) from pages')]
        self.rows = self.db.execute('select count(*) from pages_fts_docsize').fetchone()[0]
        rows = {folder: volume_row(self.db, folder) for folder in books}
        where = volume_spans(self.db, sorted(row[0] for row in rows.values() if row), index)
        spans = [(*where[rows[folder][0]], info) for folder, info in books.items() if rows[folder] and where[rows[folder][0]][1] >= where[rows[folder][0]][0]]
        self.missing = sorted(folder for folder, row in rows.items() if not row)
        spans.sort()
        for a, b in zip(spans, spans[1:]):
            if a[1] >= b[0]:
                raise SystemExit(f'the pages of two volumes overlap in the index: {a[2]} and {b[2]}')
        self.starts = [s[0] for s in spans]
        self.spans = spans
        self.queries = 0
        # A search depends on the index and on the set of open books, and on nothing else.
        self.setup = hashlib.sha256(dump([self.stamp, self.rows, spans]).encode()).hexdigest()[:16]
        self.cache: dict[str, dict] = {}
        self.cache_out = None
        if cache_file is not None:
            cache_file.parent.mkdir(parents=True, exist_ok=True)
            keep = False
            if cache_file.exists() and not fresh:
                with cache_file.open(encoding='utf-8') as fh:
                    for i, line in enumerate(fh):
                        try:
                            entry = json.loads(line)
                        except ValueError:
                            continue  # a line cut short when an earlier run stopped
                        if i == 0:
                            keep = entry.get('setup') == self.setup
                            if not keep:
                                break
                        elif 'q' in entry:
                            self.cache[entry['q']] = entry
            self.cache_out = cache_file.open('a' if keep else 'w', encoding='utf-8')
            if not keep:
                self.cache_out.write(dump({'setup': self.setup}) + '\n')

    def where(self, rowid: int):
        i = bisect.bisect_right(self.starts, rowid) - 1
        if i < 0 or rowid > self.spans[i][1]:
            return None
        return self.spans[i][2]

    def search(self, key: str) -> dict:
        """
        Pages of the open books that hold the exact phrase: {'n': pages, 'rows': [[row id, score], ...]}.
        The score is the rank of the index (BM25) without its weight for rare words, so that the scores of two
        spellings of one name can be compared: it says how often the name is on the page for the length of the
        page. A higher score is better. `rows` is left out when the name is on more than KEEP_ROWS pages.
        """
        if key in self.cache:
            return self.cache[key]
        self.queries += 1
        found, total = [], 0
        for rowid, rank in self.db.execute('select rowid, rank from pages_fts where pages_fts match ?',
                                           (f'"{key}"',)):
            total += 1
            if self.where(rowid) is not None:
                found.append((rowid, rank))
        idf = math.log((self.rows - total + 0.5) / (total + 0.5)) if total else 1.0
        if idf <= 0:
            idf = 1e-6  # the index does the same for a phrase that is on more than half of the pages
        entry: dict = {'q': key, 'n': len(found)}
        if len(found) <= KEEP_ROWS:
            entry['rows'] = [[rowid, round(-rank / idf, 4)] for rowid, rank in found]
        self.cache[key] = entry
        if self.cache_out is not None:
            self.cache_out.write(dump(entry) + '\n')
            if self.queries % 50 == 0:
                self.cache_out.flush()
        return entry

    def pages_near(self, key: str, near: list[str], words: int) -> set[int]:
        """The pages on which the name stands with one of the other names not more than `words` words away."""
        query = ' OR '.join(f'NEAR("{key}" "{n}", {words})' for n in sorted(near))
        if query not in self.cache:
            self.queries += 1
            rows = [r for r, in self.db.execute('select rowid from pages_fts where pages_fts match ?', (query,)) if self.where(r)]
            self.cache[query] = {'q': query, 'n': len(rows), 'at': rows}
            if self.cache_out is not None:
                self.cache_out.write(dump(self.cache[query]) + '\n')
        return set(self.cache[query]['at'])

    def page(self, rowid: int) -> int:
        return self.db.execute('select page from pages where rowid = ?', (rowid,)).fetchone()[0]

    def can_open(self, rowid: int, rules: dict = RULES, keys: list[str] = (), cls: str = '') -> bool:
        """True for a page that a reader can open, that is no list of names and numbers, and that names the record and not another thing."""
        page, text = self.db.execute('select page, text from pages where rowid = ?', (rowid,)).fetchone()
        if page in self.where(rowid)[3]:
            return False
        words = tokens(text or '')
        return tells_something(words, rules) and (not keys or stands_alone(words, keys, cls))

    def gives_year(self, rowid: int, years: set[str]) -> bool:
        """True when one of the years stands on the page."""
        text, = self.db.execute('select text from pages where rowid = ?', (rowid,)).fetchone()
        return bool(years & {re.sub(r'\D', '', unicodedata.normalize('NFKD', w).translate(DIGITS)) for w in tokens(text or '')})

    def close(self) -> None:
        if self.cache_out is not None:
            self.cache_out.close()


def match_record(lib: Library, keys: list[str], works: dict[str, str] | None = None, rules: dict = RULES,
                 since: int | None = None, written: dict[str, int] | None = None,
                 shared: dict[str, list[str]] | None = None, known: bool = False,
                 years: dict[str, set[str]] | None = None, wrong: frozenset[str] | set[str] = frozenset(), cls: str = '') -> dict:
    """
    The hits of one record and what happened to each of its names. `shared` has the names that other places carry too,
    each with the names of the units that hold it: only a page that has one of these near the name counts. With `since`, the first year in which a book
    could name the record, a book whose text is older, or of unknown age, gives no hit. `known`: one of the best-known records,
    whose name may be on any number of pages, and may be short (Fez). `years`: the names that count only on a page that gives one of
    these years. `wrong`: the books in which a person saw that the name means another.
    """
    pages: dict[int, float] = {}
    used, short, common = [], [], []
    for key in [*keys, *(shared or {})]:
        if too_short(key.split(' '), rules) and not (known and len(key) > 2):
            short.append(key)
            continue
        found = lib.search(key)
        if found['n'] > (KEEP_ROWS if known else rules['max_pages']):
            common.append(key)
            continue
        rows = found['rows']
        if key in (shared or {}):
            at = lib.pages_near(key, shared[key], rules['near_words']) if rows else set()
            rows = [r for r in rows if r[0] in at]
        if key in (years or {}):
            rows = [r for r in rows if lib.gives_year(r[0], years[key])]
        rows = [r for r in rows if lib.where(r[0])[0] not in wrong]
        if rows:
            used.append(key)
        for rowid, score in rows:
            if since is not None and (written or {}).get(lib.where(rowid)[0], since - 1) < since:
                continue
            if rowid not in pages or score > pages[rowid]:
                pages[rowid] = score
    hits = []
    for h in pick(pages, lambda rowid: lib.where(rowid)[:2], works, rules, lambda rowid: lib.can_open(rowid, rules, used, cls)):
        sid, _, label, _ = lib.where(h['row'])
        hits.append({'s': sid, 'v': volume_label(label), 'p': lib.page(h['row']), 'n': h['n']})
    return {'hits': hits, 'used': used, 'short': short, 'common': common}


def write_shards(cls: str, lines: list[str]) -> list[str]:
    """Writes derived/library/<class>-<nn>.jsonl, at most 6 MB a file, and removes older files of the class."""
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob(f'{cls}-[0-9][0-9].jsonl'):
        old.unlink()
    written, part, size, n = [], [], 0, 0
    for line in lines + [None]:  # type: ignore[list-item]
        length = 0 if line is None else len(line.encode('utf-8')) + 1
        if part and (line is None or size + length > MAX_FILE):
            name = f'{cls}-{n:02d}.jsonl'
            (OUT / name).write_text('\n'.join(part) + '\n', encoding='utf-8')
            written.append(name)
            part, size, n = [], 0, n + 1
        if line is not None:
            part.append(line)
            size += length
    return written


def dump(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--classes', default=DEFAULT_CLASSES, help='classes of which every record is in scope')
    ap.add_argument('--explain', metavar='ID', nargs='+', help='show the names and the hits of records; write nothing')
    ap.add_argument('--fresh', action='store_true', help='do not use the searches of earlier runs')
    args = ap.parse_args()
    classes = {c for c in args.classes.split(',') if c}

    books, works, written, carriers, chapters = load_books(), load_works(), load_written(), load_carriers(), load_chapters()
    index = index_path()
    if not index.exists():
        print(f'The index is not at {index}. Set MUSEUM_INDEX or MUSEUM_RAW.', file=sys.stderr)
        return 2
    t0 = time.time()
    lib = Library(index, books, work_path() / 'library' / 'search-cache.jsonl', args.fresh)
    sources = sorted({s[2][0] for s in lib.spans})
    print(f'index: {index.name}, {lib.stamp[0]} books, {lib.stamp[1]} volumes, {lib.rows} pages with text; open books in the '
          f'index: {len(sources)} ({len(lib.spans)} volumes); searches kept from earlier runs: {len(lib.cache)} '
          f'[{time.time() - t0:.1f} s]', flush=True)
    if lib.missing:
        print(f'volumes of open books that the index does not hold: {", ".join(lib.missing)}', file=sys.stderr)
        return 1

    wrong: dict[str, set[str]] = {}
    for rid, sid, _ in json.loads(BOOKS.read_text(encoding='utf-8'))['another']:
        wrong.setdefault(rid, set()).add(sid)

    def result_of(cls: str, rec: dict):
        own, shared, out = carriers.keys(cls, rec)
        years = {key: y for key in own if (y := years_of(cls, rec, key)) is not None}
        return own, shared, out, match_record(lib, own, works, since=named_from(cls, rec, chapters), written=written, shared=shared, known=rec.get('imp') == 1,
                                              years=years, wrong=wrong.get(rec['id'], set()), cls=cls)

    if args.explain:
        wanted = set(args.explain)
        for cls, rec in load_records(classes | {i.split('/')[0] for i in wanted}):
            if rec['id'] in wanted:
                wanted.discard(rec['id'])
                own, shared, out, result = result_of(cls, rec)
                print(dump({'id': rec['id'], 'since': named_from(cls, rec, chapters), 'shared': shared, 'left_out': out, **result}))
        lib.close()
        if wanted:
            print(f'no record in scope: {", ".join(sorted(wanted))}', file=sys.stderr)
        return 1 if wanted else 0

    out_lines: dict[str, list[tuple[str, str]]] = {}
    stats: dict[str, dict[str, int]] = {}
    records, t1 = 0, time.time()
    for cls, rec in load_records(classes):
        own, shared, out, result = result_of(cls, rec)
        records += 1
        if records % 250 == 0:
            print(f'  {records} records, {lib.queries} new searches, {time.time() - t1:.0f} s', flush=True)
        s = stats.setdefault(cls, {'records': 0, 'with_hits': 0, 'hits': 0, 'no_usable_name': 0, 'name_not_its_own': 0})
        s['records'] += 1
        if result['hits']:
            s['with_hits'] += 1
            s['hits'] += len(result['hits'])
            out_lines.setdefault(cls, []).append((rec['id'], dump({'id': rec['id'], 'hits': result['hits']})))
        elif out and not own and not shared:
            s['name_not_its_own'] += 1
        elif len(result['short']) + len(result['common']) == len(own) + len(shared):
            s['no_usable_name'] += 1
    lib.close()
    files = []
    for cls in sorted({p.name.split('-')[0] for p in OUT.glob('*-[0-9][0-9].jsonl')} | set(stats)):
        files += write_shards(cls, [line for _, line in sorted(out_lines.get(cls, []))])
    report = {
        'by': 'ingest/library-matches', 'rules': RULES,
        'index': {'file': index.name, 'books': lib.stamp[0], 'volumes': lib.stamp[1], 'pages': lib.rows},
        'open_books_in_index': len(sources), 'classes': {cls: stats[cls] for cls in sorted(stats)}, 'files': files,
    }
    (OUT / 'matches-report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{records} records in scope, {sum(s["with_hits"] for s in stats.values())} with a match; {lib.queries} new searches; {time.time() - t1:.1f} s')
    for cls in sorted(stats):
        s = stats[cls]
        print(f'  {cls:<9} {s["with_hits"]:>5} of {s["records"]:>5} records have a match, {s["hits"]} hits '
              f'({s["no_usable_name"]} have no usable name, {s["name_not_its_own"]} a name that is not theirs alone)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
