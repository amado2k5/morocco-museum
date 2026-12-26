#!/usr/bin/env python3
"""The citation checker: does the cited page say what the sentence says?

Prose carries markers at the end of a sentence:

    {cite:<source-slug> p.<page>}                 a page of a book of one volume
    {cite:<source-slug> v.<volume> p.<page>}      a page of one volume
    {cite:<source-slug>}                          the source as a whole
    {cite:<source-slug> <locator>}                a source that is not a book: an object number, a Wikidata id
    {cite:<source-slug> <series> <year>}          a figure of a table of the documents shelf: a number of the sentence is
                                                  the figure of that series and year, as far as the sentence prints it
    {cite:<source-slug> p.<page> "word|word"}     a hint: words that the page must show

For a book whose full text is in the library index, or an official document of the documents shelf, the tool reads
the page and looks for the distinctive terms of the sentence (proper names and numbers). The page must show half of them. A hint of two or more parts decides in
their place: the page must show every part, and the terms are not counted. A hint of one part adds proof: the page
must show it and also half of the terms (decision D65). The page before and the page after are read too, but only to
help the writer: a marker whose words are on a page beside the cited one gets the status neighbour-page, which fails.
The page number is the number that the index uses: the scan leaf, counted from 1. The result goes to
<file>.cites.json beside the prose file; `by` says whether the hint or the terms verified it.
A file of perspectives (<slug>.views.json) is read too: each text "says" is one paragraph, and the result goes to
<slug>.views.cites.json.

Run (Python standard library only):

    uv run python tools/cite/verify.py                     every prose file under content/
    uv run python tools/cite/verify.py content/en/person/<slug>.md
    uv run python tools/cite/verify.py content/en/event/<slug>.views.json
    uv run python tools/cite/verify.py --verbose FILE      also show the markers that pass
    uv run python tools/cite/verify.py --check             write nothing; fail when a stored result is out of date

Exit code 0: every marker is verified or cannot be checked in the index. 1: a marker failed (page-missing,
terms-missing, neighbour-page, source-missing). 2: a marker is malformed or the index is not there. See docs/engineering/10-library-and-citations.md.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import citelib  # noqa: E402

# neighbour-page: the cited page does not show the words, and the page before or after it does. The marker names
# the wrong page, so the status fails the run like the other three. tools/check/cites.ts holds the same lists.
BAD = ('page-missing', 'terms-missing', 'neighbour-page', 'source-missing')
STATUSES = ('verified', 'unverifiable-by-index') + BAD
# The page of the marker is read first, then the page after it, then the page before it.
OFFSETS = (0, 1, -1)


def hint_decides(hint: list[str]) -> bool:
    """A hint of two or more parts decides alone; a hint of one part only adds proof to the terms."""
    return len(hint) >= 2


def judge(terms: list[str], hint: list[str], page: citelib.Page, variants: dict) -> dict:
    """
    What one page shows of the hint and of the terms, and what verifies it (`by`; decision D65).
    A hint of two or more parts decides: the page shows every part, and the terms are not counted. The accounts are
    English and most sources are not, so the terms are often not on the page that supports the sentence. (A weak
    part never comes here: `citelib.weak_hint` refuses the marker.) A hint of one part adds proof: the page shows it
    and also the quota of the terms (`citelib.needed`), so a sentence without a term needs a second part. Without a
    hint the quota decides, and numbers of one or two digits alone prove nothing: a page number or the number of a
    line is on most pages.
    """
    found = [t for t in terms if page.has(t, variants)]
    hint_found = [h for h in hint if page.has(h, variants)]
    quota = bool(terms) and len(found) >= citelib.needed(len(terms))
    by = 'hint' if hint_decides(hint) else 'terms'
    if by == 'hint':
        ok = len(hint_found) == len(hint)
    elif hint:
        ok = len(hint_found) == len(hint) and quota
    else:
        ok = quota and any(not citelib.small_number(t) for t in found)
    return {'ok': ok, 'by': by, 'found': found, 'hint_found': hint_found, 'score': (len(hint_found), len(found))}


def leaf_of(source: dict, vol: dict, page: int | None) -> str | None:
    """The address of a page, or None for a leaf that the reader of the Internet Archive does not show."""
    try:
        return citelib.leaf_address(source, vol, page)
    except ValueError:
        return None


class Books:
    """Reads pages of the library index. `of` gives the reader of the index that holds a source."""

    def __init__(self, index: Path | None, docs_index: Path | None = None):
        self.path = index or citelib.index_path()
        self.docs_index = docs_index
        self.documents: Books | None = None
        self.db = None

    def of(self, source: dict) -> Books:
        if not citelib.on_documents_shelf(source):
            return self
        if self.documents is None:
            self.documents = Books(citelib.index_of(source, docs_index=self.docs_index))
        return self.documents

    def _open(self):
        if self.db is None:
            self.db = citelib.open_index(self.path)
        return self.db

    def figure(self, slug: str, series: str, year: str) -> str | None:
        row = self._open().execute('select value from figures where book_id = ? and series = ? and year = ?', (slug, series, int(year))).fetchone()
        return row[0] if row else None

    def volume(self, folder: str):
        """(volume id, number of pages of the scan) or None when the index does not hold the folder."""
        return citelib.volume_row(self._open(), folder)

    def pages(self, vol_id: int, first: int | None = None, last: int | None = None) -> dict[int, str]:
        if first is None:
            rows = self._open().execute('select page, text from pages where vol_id = ?', (vol_id,))
        else:
            rows = self._open().execute('select page, text from pages where vol_id = ? and page between ? and ?',
                                        (vol_id, first, last))
        return {page: text for page, text in rows}


def best_page(books: Books, vols: list[dict], terms: list[str], hint: list[str], variants: dict):
    """The page of the given volumes that shows most of the terms: (volume, page, judgement) or None."""
    best = None
    for vol in vols:
        row = books.volume(vol['f'])
        if not row:
            continue
        for number, text in sorted(books.pages(row[0]).items()):
            j = judge(terms, hint, citelib.Page(text), variants)
            if best is None or (j['ok'], j['score']) > (best[2]['ok'], best[2]['score']):
                best = (vol, number, j)
    return best


def where(vol: dict, page: int | None, many: bool) -> str:
    parts = ([f'v.{vol["v"]}'] if many else []) + ([f'p.{page}'] if page is not None and not vol.get('pg') else [])
    return ' '.join(parts) or 'the text'


def figure_of(marker: dict, sources: dict, books: Books) -> tuple[str, str] | None:
    """(the figure, its year) of a marker of a table, or None."""
    source, at = sources.get('source/' + marker['slug']), citelib.TABLE_LOC.match(marker['loc'])
    if not source or not source.get('table') or not at:
        return None
    value = books.of(source).figure(marker['slug'], at.group(1), at.group(2))
    return None if value is None else (value, at.group(2))


def page_of(marker: dict, sources: dict, books: Books, variants: dict) -> str | None:
    """The text of the page that verifies a marker, or None: a marker that no page verifies vouches for no number."""
    source = sources.get('source/' + marker['slug'])
    if not source or source.get('table') or marker['slug'] == 'quran':
        return None
    entry, _ = verify_marker(marker, sources, books, variants)
    if entry['status'] != 'verified':
        return None
    page = marker.get('page') or int((re.search(r'p\.(\d+)', entry.get('found', '')) or [0, 1])[1])
    label = marker.get('volume') or (re.search(r'v\.(\S+)', entry.get('found', '')) or [None, None])[1]
    vol = next((v for v in source['vols'] if v.get('f') and (label is None or v['v'] == label)), None)
    row = vol and books.of(source).volume(vol['f'])
    return books.of(source).pages(row[0], page, page).get(page) if row else None


def loose_numbers(marker: dict, sources: dict, books: Books, variants: dict) -> list[str]:
    """
    The numbers of the sentence of a figure that no marker of the sentence answers for. A number is a cited figure, or the
    year of one, or it stands on the page of another marker of the same sentence.
    """
    beside = marker.get('beside', [])
    figures = [f for f in (figure_of(m, sources, books) for m in [marker, *beside]) if f]
    years = {year for _, year in figures}
    left = [n for n in citelib.numbers_of(citelib.strip_markup(marker.get('whole', marker['sentence'])))
            if not (n[3] and n[0] in years) and not any(citelib.rounds_to(n, value) for value, _ in figures)]
    for other in beside if left else []:
        text = page_of(other, sources, books, variants)
        if text:
            said, page = citelib.numbers_of(text), citelib.Page(text)
            left = [n for n in left if not any(citelib.rounds_to(n, s[1]) for s in said) and not (n[3] and page.has(n[0], variants))]
    return [n[0] for n in left]


def verify_marker(marker: dict, sources: dict, books: Books, variants: dict) -> tuple[dict, str]:
    """The stored result of one marker and a line that says what happened."""
    sid = 'source/' + marker['slug']
    entry: dict = {'s': sid, 'loc': marker['loc'], 'hash': marker['hash']}

    def done(status: str, say: str, **more) -> tuple[dict, str]:
        entry['status'] = status
        entry.update({k: v for k, v in more.items() if v not in (None, [], '')})
        return entry, say

    if marker['slug'] == 'quran':
        # A verse is cited by its numbers. The museum prints no text of the Qur'an, so there is no text to compare:
        # the numbers must be those of a verse that exists, and the page links to the reader of islam.museum.
        ref = citelib.quran_ref(marker['loc'])
        if 'error' in ref:
            return done('page-missing', ref['error'])
        return done('unverifiable-by-index', 'a verse is cited by its numbers: read it in the reader before you cite it, ' + ref['url'], leaf=ref['url'])
    source = sources.get(sid)
    if source is None:
        return done('source-missing', f'there is no record {sid} in data/source/')
    books = books.of(source)
    if source.get('table'):
        at = citelib.TABLE_LOC.match(marker['loc'])
        if not at or 'page' in marker:
            return done('page-missing', f'a table is cited by the code of the series and the year: {{cite:{marker["slug"]} SP.POP.TOTL 2024}}')
        value = books.figure(marker['slug'], at.group(1), at.group(2))
        if value is None:
            return done('page-missing', f'the table has no figure for the series {at.group(1)} in {at.group(2)}')
        if citelib.says_figure(marker['sentence'], value, at.group(2)):
            loose = loose_numbers(marker, sources, books, variants)
            if loose:
                return done('terms-missing', f'the figure of the table is {value}; no marker of the sentence answers for: {", ".join(loose)}', missing=loose, leaf=source['page'])
            return done('verified', f'the figure of the table is {value}', by='table', leaf=source['page'])
        return done('terms-missing', f'the figure of the table is {value}, and no number of the sentence is that figure', leaf=source['page'])
    vols = source['vols']
    indexed = [v for v in vols if v.get('f')]
    page = marker.get('page')
    vol = None
    if 'volume' in marker:
        vol = next((v for v in vols if v['v'] == marker['volume']), None)
        if vol is None and vols:
            labels = ', '.join(v['v'] for v in vols)
            return done('page-missing', f'the book has no volume "{marker["volume"]}"; its volumes are: {labels}')
    elif len(vols) == 1:
        vol = vols[0]
    if vol is not None and page is not None and page in vol.get('skip', []):
        # The index counts this leaf and the reader does not show it: a visitor cannot open the cited page.
        return done('page-missing', f'page {page} of the index is a leaf that the reader of the Internet Archive '
                    'does not show: cite a page that a reader can open')
    if not source['indexed'] or not indexed or (vol is not None and not vol.get('f')):
        leaf = citelib.leaf_address(source, vol, page) if vol else None
        return done('unverifiable-by-index', 'the full text of this source is not in the index', leaf=leaf)
    terms = citelib.extract_terms(marker['sentence'], source['authors'])
    hint = marker.get('hint', [])
    many = len(vols) > 1
    if not terms and not hint:
        return done('terms-missing', 'the sentence has no name and no number to look for: add a hint, '
                    'for example {cite:' + marker['slug'] + (' ' + marker['loc'] if marker['loc'] else '')
                    + ' "word|word"}')
    if page is not None:
        if vol is None:
            labels = ', '.join(v['v'] for v in vols)
            return done('page-missing', f'the book has {len(vols)} volumes ({labels}): name the volume, v.<volume>')
        if vol.get('pg'):
            return done('page-missing', 'a Project Gutenberg text has no pages: cite it without a page')
        row = books.volume(vol['f'])
        if row is None:
            raise SystemExit(f'The index does not hold {vol["f"]}. Is this the index that the source records '
                             f'were made from? Run tools/ingest/library_export.py and library.ts again, or for '
                             'the documents shelf tools/library/documents.py.')
        vol_id, count = row
        if count is not None and page > count:  # a few books came without a page count
            name = f'volume {vol["v"]}' if many else 'the book'
            return done('page-missing', f'{name} has {count} pages in the index; there is no page {page}')
        texts = books.pages(vol_id, page - 1, page + 1)
        tried = []
        for offset in OFFSETS:
            if page + offset in texts:
                tried.append((offset, judge(terms, hint, citelib.Page(texts[page + offset]), variants)))
        # Only the cited page can verify. A page beside it that passes says where the words are.
        passed = next(((o, j) for o, j in tried if j['ok']), None)
        own = next(((o, j) for o, j in tried if o == 0), None)
        offset, j = passed or own or max(tried, key=lambda t: t[1]['score'], default=(0, None))
        if j is None:
            return done('terms-missing', f'page {page} and the pages beside it have no text in the index',
                        missing=terms, hint_missing=hint, leaf=citelib.leaf_address(source, vol, page))
        more = {
            'terms': j['found'], 'missing': [t for t in terms if t not in j['found']],
            'hint': j['hint_found'], 'hint_missing': [h for h in hint if h not in j['hint_found']],
            'offset': offset, 'leaf': leaf_of(source, vol, page + offset),
        }
        count = f'{len(j["found"])} of {len(terms)} terms'
        if passed and offset == 0:
            if hint:
                return done('verified', f'the hint is on page {page}' + (f'; {count} of the sentence' if terms else ''),
                            by=j['by'], **more)
            return done('verified', f'{count} on page {page}', by=j['by'], **more)
        if passed:
            return done('neighbour-page', f'page {page} does not show it; page {page + offset} shows '
                        + ('the hint and ' if hint else '') + f'{count}. Read page {page + offset}: if it is the page '
                        'of the sentence, put it in the marker', **more)
        say = (f'page {page + offset} shows {len(j["found"])} of {len(terms)} terms'
               + (f' and {len(j["hint_found"])} of {len(hint)} parts of the hint' if hint else '')
               + ('; every part of the hint is needed' if hint_decides(hint)
                  else f'; {citelib.needed(len(terms))} of the terms are needed'))
        if len(hint) == 1 and not terms:
            say += '. The sentence has no name and no number, and a hint of one part adds proof only: add a second part'
        if not hint and terms and all(citelib.small_number(t) for t in terms):
            say += '. A number of one or two digits alone proves nothing: add a hint'
        better = best_page(books, [vol], terms, hint, variants)
        if better and better[2]['ok']:
            say += f'. The {"hint is" if hint_decides(hint) else "terms are"} on {where(better[0], better[1], many)}: is that the page?'
        return done('terms-missing', say, **more)
    # No page: the whole volume, or the whole book.
    pool = [vol] if vol is not None else indexed
    best = best_page(books, pool, terms, hint, variants)
    if best is None:
        return done('terms-missing', 'the book has no text in the index', missing=terms, hint_missing=hint)
    found_vol, number, j = best
    paged = not found_vol.get('pg')
    more = {
        'terms': j['found'], 'missing': [t for t in terms if t not in j['found']],
        'hint': j['hint_found'], 'hint_missing': [h for h in hint if h not in j['hint_found']],
        'found': where(found_vol, number, many) if paged else None,
        'leaf': leaf_of(source, found_vol, number if paged else None),
    }
    if j['ok']:
        return done('verified', ('the hint and ' if hint else '')
                    + f'{len(j["found"])} of {len(terms)} terms on {where(found_vol, number, many)}'
                    + ('; put this page in the marker' if paged else ''), by=j['by'], **more)
    if hint_decides(hint):
        return done('terms-missing', f'no page of the book shows every part of the hint; the best page shows '
                    f'{len(j["hint_found"])} of {len(hint)}', **more)
    return done('terms-missing', f'no page of the book shows enough of the terms; the best page shows '
                f'{len(j["found"])} of {len(terms)}', **more)


ORDER = ('s', 'loc', 'hash', 'status', 'by', 'terms', 'missing', 'hint', 'hint_missing', 'offset', 'found', 'leaf')


def render(entries: list[dict]) -> str:
    """The file <slug>.cites.json: one result per line, sorted, the same bytes for the same results."""
    unique = {(e['s'], e['loc'], e['hash']): e for e in entries}
    lines = []
    for key in sorted(unique):
        e = unique[key]
        lines.append(json.dumps({k: e[k] for k in ORDER if k in e}, ensure_ascii=False, separators=(',', ':')))
    return '{"v":1,"cites":[\n' + ',\n'.join(lines) + '\n]}\n'


def cites_file(prose: Path) -> Path:
    return prose.with_name(prose.stem + '.cites.json')


def prose_files(args: list[str]) -> list[Path]:
    if args:
        return sorted(Path(a).resolve() for a in args)
    return sorted([*citelib.CONTENT.rglob('*.md'), *citelib.CONTENT.rglob('*.views.json')])


def main() -> int:
    ap = argparse.ArgumentParser(description='The citation checker.')
    ap.add_argument('files', nargs='*', help='prose files; default: every .md and .views.json file under content/')
    ap.add_argument('--check', action='store_true', help='write nothing; fail when a stored result would change')
    ap.add_argument('--verbose', action='store_true', help='also show the markers that pass')
    ap.add_argument('--index', type=Path, help='the library index (default: $MUSEUM_INDEX, then the LaCie)')
    ap.add_argument('--docs-index', type=Path, help='the index of the documents shelf (default: $MUSEUM_DOCS_INDEX, then the work folder)')
    args = ap.parse_args()

    sources = citelib.load_sources()
    variants = citelib.load_variants()
    books = Books(args.index, args.docs_index)
    counts = dict.fromkeys(STATUSES, 0)
    malformed = stale = 0
    for file in prose_files(args.files):
        try:
            shown = file.relative_to(citelib.ROOT)
        except ValueError:
            shown = file
        markers = citelib.markers_of(file)
        target = cites_file(file)
        entries = []
        for marker in markers:
            if 'error' in marker:
                malformed += 1
                print(f'{shown}:{marker["line"]}  malformed  {marker["raw"]}  {marker["error"]}')
                continue
            try:
                entry, say = verify_marker(marker, sources, books, variants)
            except FileNotFoundError as err:
                print(err, file=sys.stderr)
                return 2
            entries.append(entry)
            counts[entry['status']] += 1
            if args.verbose or entry['status'] in BAD:
                print(f'{shown}:{marker["line"]}  {entry["status"]}  {marker["raw"]}  {say}')
                if args.verbose:
                    for key in ('by', 'terms', 'missing', 'hint', 'hint_missing', 'leaf'):
                        if key in entry:
                            value = entry[key] if isinstance(entry[key], str) else ', '.join(entry[key])
                            print(f'    {key}: {value}')
        text = render(entries) if entries else None
        old = target.read_text(encoding='utf-8') if target.exists() else None
        if text != old:
            if args.check:
                stale += 1
                print(f'{shown}: the stored results are out of date; run tools/cite/verify.py')
            elif text is None:
                target.unlink()
            else:
                target.write_text(text, encoding='utf-8')
    total = sum(counts.values())
    print(f'{total} markers: ' + ', '.join(f'{counts[s]} {s}' for s in STATUSES if counts[s] or s == 'verified')
          + (f'; {malformed} malformed' if malformed else '') + (f'; {stale} files out of date' if stale else ''))
    if malformed:
        return 2
    return 1 if any(counts[s] for s in BAD) or stale else 0


if __name__ == '__main__':
    sys.exit(main())
