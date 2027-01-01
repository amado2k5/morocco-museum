#!/usr/bin/env python3
"""The documents shelf: documents and open articles whose pages the citation checker reads like the pages of a book.

    python3 -I tools/library/documents.py                     build the index of the shelf
    python3 -I tools/library/documents.py --entry <file>      print what the harvest and the file say of a document, as an
                                                              entry for schema/documents.json; an article gives every field

`schema/documents.json` lists the documents. The files are on the harvest drive and never in git. `file` of an entry is
the path below $MUSEUM_RAW, and the file is taken only when that path has a live line in the manifests (decision D75).
The museum writes nothing on the drive. The text of a document, one file for each page, is looked for in two places:

    $MUSEUM_RAW/<folder of the file>/pages/0001.txt, …                     for a file named original.* that has them, and
    $MUSEUM_WORK/documents-pages/<slug>/pages/0001.txt, …                  for every other. The tool makes these itself.

How a file becomes pages (`kind`, and `cut` where one kind has two ways):
    pdf          each page of the PDF, with pdftotext: with its layout, or in the order of reading for an article,
                 whose columns would else be mixed. A scan, which is a PDF without a text of its own, has the pages that the
                 ground work read by machine: $MUSEUM_RAW/ocr/<folder>__<file>/pages.json, page by page as in the PDF. The
                 museum reads none itself, and a file with a text of its own never takes them
    web-page     one page: the text of the main part (`web_text`), up to the words that `ends` gives where the site puts
                 other matter after the document
      wikisource   one page for each page of the scan that the transcription marks
      mjp-titles   a constitution on the site of the Digithèque MJP: the preamble, one page for each title, and at the
                   end the introduction of the transcriber
      mjp-heads    an older page of the same site, whose parts have headings and no marks: a constitution, a treaty or a group
                   of declarations. One page for each part that has a heading of its own, with the words before the first
                   heading as a page where there are any; the introduction of the transcriber comes last
      nature-sections  an article as the journal's page of 2017 gives it: the abstract, then one page for each section of the
                   first level, without the references, the thanks and the list of authors
    wikitext     one page: the text without links, templates and notes, up to the words that `ends` gives
    xml          the body of an article without a PDF: one page for each section of the first level
    geojson      one page: the facts of one earthquake in the catalogue of the USGS
    table        no page: the figures of a data file of the World Bank, by the code of the series and the year. A marker
                 {cite:<slug> <series> <year>} is held against the figure itself

The build checks every file against the list and against its manifest line, and the words that the list copies from the
document against its text. It writes $MUSEUM_WORK/index/documents.sqlite ($MUSEUM_DOCS_INDEX names another place) with
the tables of the library index, so that tools/cite reads both in one way. A fault stops the build and the old index
stays. The same list and files give the same bytes.

This tool makes no network request. Python standard library only; the page texts of a PDF need poppler.
See docs/engineering/10-library-and-citations.md, "The documents shelf".
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'cite'))
sys.path.insert(0, str(ROOT / 'tools' / 'ingest' / 'lib'))
import citelib  # noqa: E402
import manifest  # noqa: E402

LIST = ROOT / 'schema' / 'documents.json'
OPEN_CLASSES = {c for c, row in json.loads((ROOT / 'schema' / 'licences.json').read_text(encoding='utf-8'))['classes'].items() if row['copy']}
READ_BY = {'pdf': 'pdftotext', 'web-page': 'web_text', 'wikitext': 'wiki_text', 'xml': 'xml_sections', 'geojson': 'event_text', 'table': 'figures_of'}
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
MONTHS = ('January February March April May June July August September October November December').split()
MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
# The names of the months as Moroccan papers in Arabic print them; some months have two.
SHUHUR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي مايو', 'يونيو', 'يوليوز يوليو', 'غشت أغسطس', 'شتنبر سبتمبر', 'أكتوبر', 'نونبر نوفمبر', 'دجنبر ديسمبر']
# A PDF with fewer letters than this on a page, taken over all its pages, is a scan: what is there are stamps and page heads.
SCAN = 20

# The tables and columns of the library index (scripts/build_index.py), without the triggers for a change: this
# index is always built anew.
TABLES = '''
CREATE TABLE books(book_id TEXT PRIMARY KEY, category TEXT, title TEXT, author TEXT, ocr_engine TEXT,
                   year TEXT, language TEXT, status TEXT, source_url TEXT);
CREATE TABLE volumes(vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT UNIQUE, source_pdf TEXT, pages INT, stamp TEXT);
CREATE TABLE pages(rowid INTEGER PRIMARY KEY, vol_id INT, page INT, printed_page TEXT, text TEXT);
CREATE TABLE figures(book_id TEXT, series TEXT, name TEXT, year INT, value TEXT, PRIMARY KEY (book_id, series, year));
CREATE INDEX pages_vol ON pages(vol_id);
CREATE VIRTUAL TABLE pages_fts USING fts5(text, content='pages', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER pages_ai AFTER INSERT ON pages BEGIN INSERT INTO pages_fts(rowid, text) VALUES (new.rowid, new.text); END;
'''


class Fault(Exception):
    """What is wrong with the list or with a file of the shelf."""


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def day_words(iso: str) -> str:
    """2024-10-01 gives "1 October 2024", as the documents print it."""
    y, m, d = (int(n) for n in iso.split('-'))
    return f'{d} {MONTHS[m - 1]} {y}'


def bare(text: str) -> str:
    """Letters and digits alone, small, in their plain form: a text layer puts spaces, brackets and points where the page has none."""
    return ''.join(c for c in unicodedata.normalize('NFKC', text).casefold() if c.isalnum())


def prints_day(text: str, iso: str) -> bool:
    """
    Whether a text prints a day in one of the forms of the documents: English, French, Spanish, Arabic, 06/11/2015. A month
    without a day: "Décembre 2024"; a year alone. An Arabic date has the year of the Hijra beside it, and the two
    directions of the writing put that year between the day and the month: "14( 1443مارس )2022" is 14 March 2022.
    """
    if len(iso) == 4:
        return iso in bare(text)
    y, m, *d = (int(n) for n in iso.split('-'))
    names = [MONTHS[m - 1], MOIS[m - 1], MESES[m - 1], *SHUHUR[m - 1].split()]
    if not d:
        return bool(re.search(f'(?:{"|".join(map(bare, names))}){y}', bare(text)))
    english, french, spanish, *arabic = map(bare, names)
    in_words = f'{d[0]}de{spanish}de{y}|{d[0]}{english}{y}|{english}{d[0]}{y}|{d[0]}{"er" if d[0] == 1 else ""}{french}{y}|{d[0]}(?:1[34]\\d\\d)?(?:{"|".join(arabic)}){y}'
    return bool(re.search(in_words, bare(text)) or re.search(rf'(?<!\d)0?{d[0]}\s?([-/.])\s?0?{m}\s?\1\s?{y}(?!\d)', text))


class MainText(HTMLParser):
    """
    The text of the outermost <main> of a web page. Menus, forms, scripts and the rest of SKIP are left out, and so
    is an <article> inside an <article>: that is the card of another page ("Related news").
    """
    SKIP = {'script', 'style', 'noscript', 'template', 'svg', 'nav', 'form', 'button', 'footer'}
    BLOCK = {'p', 'br', 'li', 'div', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'article', 'section', 'main', 'dt', 'dd',
             'blockquote', 'ul', 'ol', 'table', 'figure', 'header'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.main = self.article = self.depth = 0
        self.skipped = ''
        self.seen = False
        self.out: list[str] = []

    def handle_starttag(self, tag, attrs):
        if self.skipped:
            self.depth += tag == self.skipped
            return
        if tag == 'main':
            self.main += 1
            self.seen = True
        if not self.main:
            return
        if tag in self.SKIP or (tag == 'article' and self.article):
            self.skipped, self.depth = tag, 1
            return
        self.article += tag == 'article'
        if tag in self.BLOCK:
            self.out.append('\n')

    def handle_endtag(self, tag):
        if self.skipped:
            self.depth -= tag == self.skipped
            if not self.depth:
                self.skipped = ''
            return
        if not self.main:
            return
        self.main -= tag == 'main'
        self.article -= tag == 'article' and self.article > 0
        if tag in self.BLOCK:
            self.out.append('\n')

    def handle_data(self, data):
        if self.main and not self.skipped:
            self.out.append(re.sub(r'\s+', ' ', data))


def web_text(page: str) -> str:
    reader = MainText()
    reader.feed(page)
    reader.close()
    if not reader.seen:
        raise Fault('the web page has no <main>: its text needs another way of reading')
    lines = (re.sub(r'\s+', ' ', line).strip() for line in ''.join(reader.out).split('\n'))
    return '\n'.join(line for line in lines if line) + '\n'


class PlainText(HTMLParser):
    """The text of a piece of a page, one line for each block. SKIP and the classes of NOT_TEXT are left out."""
    SKIP = MainText.SKIP
    # Wikisource marks what is not a part of the transcribed work: its own header, the numbers of the scan, the licence.
    NOT_TEXT = {'ws-noexport', 'licenseContainer', 'noprint'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skipped, self.depth = '', 0
        self.out: list[str] = []

    def handle_starttag(self, tag, attrs):
        if self.skipped:
            self.depth += tag == self.skipped
        elif tag in self.SKIP or self.NOT_TEXT & set((dict(attrs).get('class') or '').split()):
            self.skipped, self.depth = tag, 1
        elif tag in MainText.BLOCK or tag == 'hr':
            self.out.append('\n')

    def handle_endtag(self, tag):
        if self.skipped:
            self.depth -= tag == self.skipped
            if not self.depth:
                self.skipped = ''
        elif tag in MainText.BLOCK:
            self.out.append('\n')

    def handle_data(self, data):
        if not self.skipped:
            self.out.append(re.sub(r'\s+', ' ', data))


def tidy(text: str) -> str:
    lines = (re.sub(r'\s+', ' ', line.replace('\u200b', '')).strip() for line in text.split('\n'))
    return '\n'.join(line for line in lines if line) + '\n'


def plain(piece: str) -> str:
    reader = PlainText()
    reader.feed(piece)
    reader.close()
    return tidy(''.join(reader.out))


def wikisource_pages(page: str) -> list[str]:
    """The pages of a transcription on Wikisource, by the marks that it sets where a page of the scan begins."""
    marks = [(m.start(), int(m.group(1))) for m in re.finditer(r'<span class="pagenum ws-pagenum"[^>]*\bdata-page-index="(\d+)"', page)]
    if not marks or [n for _, n in marks] != list(range(1, len(marks) + 1)):
        raise Fault('the page marks of the transcription are not 1, 2, 3, …')
    ends = [at for at, _ in marks[1:]] + [len(page)]
    return [plain(page[at:end]) for (at, _), end in zip(marks, ends)]


def mjp_pages(page: str) -> tuple[list[str], list[str]]:
    """A constitution of the Digithèque MJP: its pages and their names. The introduction of the transcriber comes last."""
    at = {m.group(1): m.start() for m in re.finditer(r'<h[34][^>]*>\s*<a name="(pr|\d+)">', page)}
    count = len(at) - 1
    if set(at) != {'pr', *map(str, range(1, count + 1))} or count < 1:
        raise Fault('the preamble and the titles of the constitution are not marked as expected')
    starts = [at['pr'], *(at[str(n)] for n in range(1, count + 1))]
    end = page.rfind('</blockquote>\n<hr width="100%">\n<blockquote>')
    contents = page.rfind(f'<a href="#{count}">', 0, starts[0])
    if end < starts[-1] or contents < 0 or starts != sorted(starts):
        raise Fault('the end of the constitution or its list of titles is not where it is expected')
    texts = [plain(page[a:b]) for a, b in zip(starts, [*starts[1:], end])]
    names = []
    for text in texts:
        first, second = [*text.split('\n'), ''][:2]
        names.append(first.rstrip('.') if first.startswith('Préambule') else f'{first.rstrip(".")}: {second.rstrip(".")}')
    intro = page[page.index('</blockquote>', contents):starts[0]]
    return [*texts, plain(intro)], [*names, 'the introduction of the transcriber']


def mjp_heads(page: str) -> tuple[list[str], list[str]]:
    """
    An older page of the Digithèque MJP: its pages and their names. The text stands between the second rule of the page and the
    words of the site at its foot; before the second rule are the title that the site gives and the introduction of the transcriber, which come last. A heading
    that is a number alone ("II.") belongs to the part that it stands in.
    """
    rules = [m.start() for m in re.finditer(r'<hr\b', page, re.I)]
    foot = re.search(r"Pour\s+obtenir\s+davantage\s+d(?:'|&rsquo;|\x92)informations", page)
    before = [at for at in rules if foot and at < foot.start()]
    opening = re.search(r'<blockquote>', page, re.I)
    if len(before) < 3 or not opening or not before[0] < opening.start() < before[1]:
        raise Fault('the introduction, the text and the foot of the page are not where they are expected')
    begin, end = before[1], before[-1]
    heads = [(begin + m.start(), plain(m.group(0)).strip()) for m in re.finditer(r'<h3\b[^>]*>.*?</h3>', page[begin:end], re.S | re.I)]
    heads = [(at, ' '.join(name.split()).rstrip('.')) for at, name in heads if re.search(r'[^\W\dIVXLC.]', name)]
    texts, names = [], []
    first = plain(page[begin:heads[0][0] if heads else end]).strip()
    if first:
        texts.append(first)
        named = ' '.join(first.split('\n')[0].split()).rstrip('.')
        names.append('the text' if not heads else 'the articles before the first heading' if named.startswith('Article') else named)
    for (at, name), stop in zip(heads, [*(at for at, _ in heads[1:]), end]):
        texts.append(plain(page[at:stop]))
        names.append(re.sub(r'^((?:Titre|Chapitre) \w+)\. ', r'\1: ', name))
    title = next((m.start() for m in re.finditer(r'<h([23])\b[^>]*>(.*?)</h\1>', page[:begin], re.S | re.I) if plain(m.group(2)).strip()), opening.start())
    return [*texts, plain(page[title:begin])], [*names, 'the introduction of the transcriber']


# The sections of a journal's page that are not the text of the article.
NOT_THE_TEXT = {'references', 'acknowledgments', 'author-information', 'supplementary-information'}


def nature_pages(page: str) -> tuple[list[str], list[str]]:
    """An article on the page of the journal Nature: the abstract and the sections of the first level, and their names."""
    texts, names = [], []
    for piece in re.findall(r'<section><div class="section\b.*?</section>', page, re.S):
        head = re.match(r'<section><div class="section[^"]*" id="([^"]+)">\s*<h1[^>]*>(.*?)</h1>', piece, re.S)
        if head and head.group(1) in NOT_THE_TEXT:
            continue
        if not head and texts:
            raise Fault('a section after the abstract has no name')
        # After the abstract the same section shows the captions of all figures once more ("At a glance").
        texts.append(plain(piece if head else re.split(r'<div[^>]*>\s*<h\d class="at-a-glance-heading"|<h2>Subject terms', piece)[0]))
        names.append(plain(head.group(2)).strip() if head else 'the abstract')
    if names[:2] != ['the abstract', 'Main']:
        raise Fault('the page does not begin with the abstract and the main text')
    return texts, names


def nature_article(page: str) -> dict:
    """What the page of the journal says of the article in its head."""
    said: dict[str, list[str]] = {}
    for name, value in re.findall(r'<meta name="((?:citation|prism)[^"]*)" content="([^"]*)"', page):
        said.setdefault(name, []).append(unescape(value))
    one = lambda name: said[name][0]
    return {'label': one('citation_title'), 'authors': said['citation_author'], 'body': one('citation_journal_title'),
            'volume': f"{one('citation_volume')} ({one('citation_issue')}), pp. {one('prism.startingPage')}-{one('prism.endingPage')}",
            'doi': one('citation_doi').removeprefix('doi:'), 'date': one('citation_date')}


def wiki_text(text: str, ends: str | None) -> str:
    """Wikitext as plain text: the inside of links stays, templates, categories and marks of type go."""
    while (new := re.sub(r'\{\{[^{}]*\}\}', '', text)) != text:
        text = new
    text = re.sub(r'\[\[Category:[^\]]*\]\]', '', text)
    text = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', text)
    return up_to(tidy(unescape(re.sub(r'<[^>]+>', ' ', re.sub(r"'{2,}", '', text)))), ends)


def up_to(text: str, ends: str | None) -> str:
    """The text up to and with the words where the document ends. They must stand in it once."""
    if not ends:
        return text
    if text.count(ends) != 1:
        raise Fault(f'the text shows "{ends}" {text.count(ends)} times: it must end there')
    return text[:text.index(ends) + len(ends)] + '\n'


def words_of(element) -> str:
    return re.sub(r'\s+', ' ', ''.join(element.itertext())).strip() if element is not None else ''


def xml_sections(root) -> tuple[list[str], list[str]]:
    """The body of an article in the XML of PubMed Central: one page for each section of the first level, its title first."""
    body = root.find('body')
    if body is None:
        raise Fault('the XML has no body')
    texts, names = [], []
    blocks = {'p', 'title', 'label', 'list-item', 'tr', 'disp-formula'}

    def walk(e, out):
        out.append('\n' if e.tag in blocks else '')
        out.append(re.sub(r'\s+', ' ', e.text or ''))
        for child in e:
            walk(child, out)
            out.append(re.sub(r'\s+', ' ', child.tail or ''))
        out.append('\n' if e.tag in blocks else '')

    loose: list = []
    for part in body:
        out: list[str] = []
        walk(part, out)
        if part.tag != 'sec':
            loose += [*out, '\n']
            continue
        if ''.join(loose).strip():
            texts.append(tidy(''.join(loose)))
            names.append('the text before the first section')
        loose = []
        texts.append(tidy(''.join(out)))
        names.append(words_of(part.find('title')) or f'section {len(texts)}')
    if ''.join(loose).strip():
        texts.append(tidy(''.join(loose)))
        names.append('the text after the last section' if len(texts) > 1 else 'the text')
    return texts, names


def event_text(data: dict) -> str:
    """The facts of one earthquake, each copied from the file of the USGS, and the text of its product `impact-text`."""
    p = data['properties']
    lon, lat, depth = data['geometry']['coordinates']
    at = datetime.fromtimestamp(p['time'] / 1000, timezone.utc)
    lines = [p['title'], f'Time: {day_words(at.date().isoformat())}, {at:%H:%M:%S} UTC ({at:%Y-%m-%dT%H:%M:%S}Z)', f'Place: {p["place"]}',
             f'Position: latitude {lat}, longitude {lon}', f'Magnitude: {p["mag"]} ({p["magType"]})', f'Depth: {depth} km',
             f'Identifier of the event: {data["id"]}', f'State of the event in the catalogue: {p["status"]}']
    for product in p.get('products', {}).get('impact-text', []):
        when = datetime.fromtimestamp(product['updateTime'] / 1000, timezone.utc)
        lines.append(f'Impact text of the USGS, of {day_words(when.date().isoformat())}: {product["contents"][""]["bytes"].strip()}')
    return tidy('\n'.join(lines))


def poppler(tool: str) -> str:
    found = shutil.which(tool) or shutil.which(tool, path='/opt/homebrew/bin:/usr/local/bin')
    if not found:
        raise Fault(f'{tool} (poppler) is not on this machine')
    return found


def figures_of(path: Path) -> list[tuple[str, str, int, str]]:
    """The figures of a data file of the World Bank for one country: (series, name of the series, year, value as the file writes it)."""
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if n.startswith('API_') and n.endswith('.csv')]
        if len(names) != 1:
            raise Fault(f'{path.name} holds {len(names)} tables of figures')
        rows = list(csv.reader(io.StringIO(z.read(names[0]).decode('utf-8-sig'))))
    at = next((i for i, row in enumerate(rows) if row[:4] == ['Country Name', 'Country Code', 'Indicator Name', 'Indicator Code']), None)
    if at is None:
        raise Fault(f'{path.name} has no head of a table')
    years = rows[at][4:]
    return [(row[3], row[2], int(year), value) for row in rows[at + 1:] for year, value in zip(years, row[4:]) if year and value]


def pdf_pages(path: Path, layout: bool = True) -> list[str]:
    info = subprocess.run([poppler('pdfinfo'), str(path)], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
    count = int(re.search(r'^Pages:\s+(\d+)', info, re.M).group(1))

    def one(n: int) -> str:
        run = subprocess.run([poppler('pdftotext'), '-f', str(n), '-l', str(n), *(['-layout'] if layout else []), '-enc', 'UTF-8', str(path), '-'],
                             capture_output=True, check=True)
        return run.stdout.decode('utf-8').replace('\f', '')

    # Page by page, so that a page keeps its number; three at a time, because a report has hundreds.
    with ThreadPoolExecutor(3) as pool:
        return list(pool.map(one, range(1, count + 1)))


def letters_on_a_page(texts: list[str]) -> float:
    """Repeated watermarks and download notices can be the only text in a scanned PDF."""
    lines = [[line.strip() for line in text.splitlines()] for text in texts]
    repeated = set(lines[0]).intersection(*lines[1:]) if len(lines) > 1 else set()
    visible = (line for page in lines for line in page if line not in repeated)
    return sum(c.isalpha() for line in visible for c in line) / max(1, len(texts))


def reading_of(original: Path, raw: Path) -> Path:
    """Where the ground work puts the pages of a scan that it read by machine."""
    return raw / 'ocr' / f'{original.parent.name}__{original.stem}' / 'pages.json'


def scan_pages(original: Path, raw: Path, count: int) -> list[str]:
    """The pages of a scan, as the ground work read them. Page n is page n of the PDF."""
    path = reading_of(original, raw)
    if not path.is_file():
        raise Fault(f'{original.name} is a scan without a text of its own, and the ground work has not read it: ask for the reading')
    pages = json.loads(path.read_text(encoding='utf-8'))
    if [p['page'] for p in pages] != list(range(1, count + 1)):
        raise Fault(f'the reading of {original.name} does not have the {count} pages of the PDF')
    return [p['text'].rstrip() + '\n' for p in pages]


def read_list(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding='utf-8'))['documents']


def folder_of(entry: dict) -> str:
    """The name of the document in the index and in `x.vols` of its record (`folderOf` in tools/ingest/lib/official-documents.ts)."""
    folder, _, name = entry['file'].rpartition('/')
    return folder if name.startswith('original.') else entry['file']


def official_web_text(page: str, cut: str) -> str:
    """Read the official text of a BOE law or the published declarations of a UN treaty."""
    if cut == 'boe':
        parts = re.findall(r'<div class="bloque" id="[^"]+">(.*?)</div>', page, re.S)
    else:
        parts = re.findall(r'<div id="[^"]+_(?:dgDec_ctl[0-9]+_divText|dgNotesAll_ctl[0-9]+_divNotesAll)"[^>]*>(.*?)</div>', page, re.S)
    if not parts:
        raise Fault(f'{cut}: no document text found')
    if cut == 'boe':
        title = re.search(r'<title>(.*?)</title>', page, re.S)
        if title is None:
            raise Fault('boe: the law has no title')
        parts.insert(0, title[1])
    return plain('\n'.join(parts))


def texts_of(entry: dict, original: Path, raw: Path) -> tuple[list[str], list[str] | None]:
    """The page texts made from the file, and the names of the pages where they have names."""
    kind, cut = entry['kind'], entry.get('cut')
    if kind == 'pdf':
        # Soft hyphens and signs without a width, which a journal sets inside words, would hide the words from the checker.
        # An old Arabic font gives the shapes of the letters (U+FE70 to U+FEFC) and not the letters, which no search would find.
        texts = [re.sub('[\ufe70-\ufefc]+', lambda m: unicodedata.normalize('NFKC', m.group(0)), re.sub('[\u00ad\u200b]', '', t))
                 for t in pdf_pages(original, entry.get('record') != 'article')]
        return (scan_pages(original, raw, len(texts)) if letters_on_a_page(texts) < SCAN else texts), None
    if kind == 'xml':
        return xml_sections(ET.parse(original).getroot())
    if kind == 'geojson':
        return [event_text(json.loads(original.read_text(encoding='utf-8')))], None
    if kind == 'wikitext':
        return [wiki_text(original.read_text(encoding='utf-8'), entry.get('ends'))], None
    if cut == 'mjp-titles':
        return mjp_pages(original.read_text(encoding='latin-1').replace('\r\n', '\n'))
    if cut == 'mjp-heads':
        return mjp_heads(original.read_text(encoding='latin-1').replace('\r\n', '\n'))
    page = original.read_text(encoding='utf-8')
    if cut == 'signed-post':
        # This publisher puts the signed text in a single article, without a main element.
        posts = re.findall(r'<article id="the-post"[^>]*>(.*?)</article>', page, re.S)
        if len(posts) != 1 or '<article' in posts[0]:
            raise Fault('expected one signed article without embedded articles')
        dates = re.findall(r'<meta property="article:published_time" content="(\d{4}-\d{2}-\d{2})T', page)
        if dates != [entry['date']]:
            raise Fault('the publication date of the article does not match the shelf')
        return [up_to(plain(posts[0]), entry['ends'])], None
    if cut == 'nature-sections':
        return nature_pages(page)
    if cut == 'persee-page':
        # Persée includes empty containers for the other pages of the article.
        selected = re.search(r'[?&]pageId=T1_([0-9]+)(?:&|$)', entry['url'])
        pages = re.split(r'<div class="page" id="[^"]+_T1_([0-9]+)_0000"[^>]*>', page)
        bodies = [(number, body) for number, section in zip(pages[1::2], pages[2::2])
                  for body in re.findall(r'<div class="text" itemprop="articleBody">(.*?)</div>', section, re.S)]
        if selected is None or len(bodies) != 1 or int(bodies[0][0]) != int(selected[1]):
            raise Fault('persee-page: expected the text of the requested page only')
        return [plain(bodies[0][1])], None
    if cut == 'pmb-notice':
        # The catalogue puts the bibliographic description before the holdings table.
        notice = re.search(r'<div id="noticeNot" data-record-id="[0-9]+"[^>]*>(.*?)<div id="zone_exemplaires">', page, re.S)
        if notice is None or 'id="exempl_titleNot"' not in notice[1]:
            raise Fault('pmb-notice: no catalogue description found')
        return [plain(notice[1])], None
    if cut in ('boe', 'un-treaty'):
        return [official_web_text(page, cut)], None
    return (wikisource_pages(page) if cut == 'wikisource' else [up_to(web_text(page), entry.get('ends'))]), None


def article_of(xml: Path) -> dict:
    """What the XML of an article says of itself: title, journal, authors, day, identifier and licence."""
    root = ET.parse(xml).getroot()
    meta = root.find('front/article-meta')
    if meta is None:
        raise Fault(f'{xml.name} is not the XML of one article')
    dates = {d.get('pub-type') or d.get('date-type'): [int(words_of(d.find(k)) or 0) for k in ('year', 'month', 'day')] for d in meta.findall('pub-date')}
    y, m, d = dates.get('epub') or dates.get('pub') or [0, 0, 0]
    if not (y and m and d):
        raise Fault(f'{xml.name} states no day of publication')
    licence = meta.find('permissions/license')
    # The statement for machines (ali:license_ref) is the licence of the article. The words beside it may name a second one, for its data.
    own = [] if licence is None else [e.text or '' for e in licence.iter('{http://www.niso.org/schemas/ali/1.0/}license_ref')]
    links = own if own else [] if licence is None else [v for e in licence.iter() for v in [*e.attrib.values(), e.text or ''] if 'creativecommons.org' in v]
    kinds = {k.group(1) for link in links for k in [re.search(r'creativecommons\.org/(licenses/[a-z-]+/\d\.\d|publicdomain/zero/1\.0)', link)] if k}
    if len(kinds) != 1:
        raise Fault(f'{xml.name} names {len(kinds)} licences')
    path = kinds.pop()
    names = []
    for c in meta.findall("contrib-group/contrib[@contrib-type='author']"):
        name = c.find('name')
        names.append(' '.join(filter(None, [words_of(name.find('given-names')), words_of(name.find('surname'))])) if name is not None else words_of(c.find('collab')))
    surname = words_of(meta.find("contrib-group/contrib[@contrib-type='author']/name/surname")) or names[0]
    issue, first, last = (words_of(meta.find(k)) for k in ('issue', 'fpage', 'lpage'))
    where = words_of(meta.find('elocation-id')) or (f'{first}–{last}' if last and last != first else first)
    title = words_of(meta.find('title-group/article-title'))
    return {
        'label': title, 'body': words_of(root.find('front/journal-meta//journal-title')), 'authors': names, 'surname': surname,
        'volume': words_of(meta.find('volume')) + (f' ({issue})' if issue else '') + (f', {where}' if where else ''),
        'doi': next(words_of(i) for i in meta.findall('article-id') if i.get('pub-id-type') == 'doi'),
        'date': f'{y:04d}-{m:02d}-{d:02d}', 'licence_url': f'https://creativecommons.org/{path}/',
        'lic': {'licenses/by': 'cc-by', 'licenses/by-sa': 'cc-by-sa', 'publicdomain/zero': 'cc0'}.get(path.rpartition('/')[0], 'nc'),
    }


ARTICLE_KEYS = ('label', 'body', 'authors', 'volume', 'doi', 'date', 'licence_url', 'lic')


def checked_file(path: str, raw: Path) -> tuple[Path, dict]:
    """A file of the harvest with its live line. The bytes must be those of the line."""
    line = manifest.live_line(path, raw)
    if not (raw / path).is_file():
        raise Fault(f'there is no file {raw / path}')
    if sha256(raw / path) != line['sha256']:
        raise Fault(f'the sha256 of {path} is not the one of its manifest line')
    return raw / path, line


# The words of a holder that forbid the copying of a document, whatever else the sentence opens (FORBIDS_COPY in tools/ingest/lib/licence.ts).
FORBIDS_COPY = r'forbids? (?:any |all )?(?:other )?(?:reproduction|copying)|without (?:the )?prior (?:written )?permission|not the documents?\b'


def names_licence(said: str, address: str) -> bool:
    """True when the licence statement holds the address of the licence, or its code with the same kind and version ("cc-by-4.0")."""
    code = re.fullmatch(r'https?://creativecommons\.org/licenses/([a-z-]+)/(\d\.\d)/', address)
    return address in said or bool(code and re.search(rf'(?<![\w-])cc-{code[1]}-{re.escape(code[2])}(?![\w-])', said.lower()))


def doi_of(line: dict) -> str | None:
    """The DOI of a manifest line. A line of Zenodo gives it inside the licence statement: "(Zenodo record 1, DOI 10.5281/zenodo.1)"."""
    said = re.search(r'\bDOI (10\.\d{4,}/[^\s,)]+)', line.get('license') or '')
    return line.get('doi') or (said[1] if said else None)


def class_of(line: dict) -> str | None:
    """
    The licence class of a file by its manifest line: a sentence that forbids copying stands against an open class of the
    line. An official text is read and cited on the shelf, and never copied, though the law would allow it.
    """
    said = line.get('license') or ''
    own = line.get('license_class') or ('cc-by' if re.match(r'CC BY \d', said) else None)
    if own in OPEN_CLASSES and re.search(FORBIDS_COPY, said.lower()):
        return 'read-only'
    return 'official-cite' if own == 'official' else own


def pages_of(entry: dict, raw: Path, work: Path, taken: list[dict]) -> list[str]:
    """The page texts of one document, after every check against the list and the manifests. `taken` gets the lines that were read."""
    slug = entry['slug']
    try:
        original, line = checked_file(entry['file'], raw)
    except (Fault, manifest.NotLive) as err:
        raise Fault(f'{slug}: {err}') from err
    taken.append(line)
    if line['sha256'] != entry['sha256']:
        raise Fault(f'{slug}: the sha256 of {original} is not the one of the list')
    given = class_of(line)
    if given != entry['lic']:
        raise Fault(f'{slug}: the class is {entry["lic"]} in the list and {given} in the manifest')
    if entry.get('basis', line.get('license')) != line.get('license'):
        raise Fault(f'{slug}: "basis" is not the licence statement of the manifest line: {line.get("license")}')
    if entry.get('licence_url') and not entry.get('xml') and not names_licence(line.get('license') or '', entry['licence_url']):
        raise Fault(f'{slug}: the manifest line does not name the address {entry["licence_url"]}')
    if (line.get('timestamp_utc') or '')[:10] != entry['read']:
        raise Fault(f'{slug}: the list says that the file was fetched on {entry["read"]}, the manifest {line.get("timestamp_utc")}')
    if entry['url'] != line.get('source_url') and (entry['kind'] == 'pdf' or entry['url'] not in original.read_text(encoding='utf-8', errors='replace')):
        raise Fault(f'{slug}: the address is neither the one of the manifest nor one that the file names')

    if entry['kind'] == 'table':
        return []
    folder = original.parent / 'pages'
    on_drive = {p: l for p, l in manifest.live_lines([f'{folder.relative_to(raw).as_posix()}/'], raw).items() if p.endswith('.txt')}
    if original.name.startswith('original.') and on_drive:
        # The names are checked and not only counted.
        names = [f'{n:04d}.txt' for n in range(1, entry['pages'] + 1)]
        if sorted(p.rpartition('/')[2] for p in on_drive) != names:
            raise Fault(f'{slug}: the list says {entry["pages"]} pages, and the folder pages/ has {len(on_drive)} live files')
        for path in sorted(on_drive):
            taken.append(checked_file(path, raw)[1])
        texts, parts = [(folder / name).read_text(encoding='utf-8') for name in names], None
    else:
        texts, parts = made_texts(entry, original, raw, work)
        if len(texts) != entry['pages']:
            raise Fault(f'{slug}: the list says {entry["pages"]} pages, and the file gives {len(texts)}')
    if parts != entry.get('parts'):
        raise Fault(f'{slug}: the names of the pages (`parts`) are {json.dumps(parts, ensure_ascii=False)}')

    # The list was read from the document: its first page, or the page that `printed_on` names, prints the symbol and the
    # day. A document that is no PDF may print them on any page.
    at = entry.get('printed_on', 1)
    first = texts[at - 1] if entry['kind'] == 'pdf' else ' '.join(texts)
    if entry.get('record') == 'article':
        if entry.get('cut') == 'nature-sections':
            for key, value in nature_article(original.read_text(encoding='utf-8')).items():
                if value != entry.get(key):
                    raise Fault(f'{slug}: `{key}` is {json.dumps(value, ensure_ascii=False)} on the page and {json.dumps(entry.get(key), ensure_ascii=False)} in the list')
            if entry['doi'] != line.get('doi'):
                raise Fault(f'{slug}: the DOI is {entry["doi"]} in the list and {line.get("doi")} in the manifest')
        else:
            taken += check_article(entry, raw) if entry.get('xml') else check_printed(entry, texts, line)
    else:
        where = f'page {at}' if entry['kind'] == 'pdf' else 'the document'
        if entry['symbol'] and bare(entry['symbol']) not in bare(first):
            raise Fault(f'{slug}: {where} does not print "{entry["symbol"]}"')
        # A signed post has its publication date checked against the original metadata in texts_of.
        if entry['date'] and entry.get('cut') != 'signed-post' and not prints_day(first, entry['date']):
            raise Fault(f'{slug}: {where} does not print "{day_words(entry["date"]) if len(entry["date"]) == 10 else entry["date"]}"')
    return texts


def check_article(entry: dict, raw: Path) -> list[dict]:
    """The fields of an article against its XML and against the summary of PubMed Central beside it. Returns their lines."""
    xml, line = checked_file(entry['xml'], raw)
    said = article_of(xml)
    for key in ARTICLE_KEYS:
        if said[key] != entry.get(key):
            raise Fault(f'{entry["slug"]}: `{key}` is {json.dumps(said[key], ensure_ascii=False)} in the XML and {json.dumps(entry.get(key), ensure_ascii=False)} in the list')
    lines = [line] if entry['file'] != entry['xml'] else []
    summary = entry['xml'].removesuffix('.xml') + '.json'
    if summary in manifest.live_lines([summary], raw):
        path, line = checked_file(summary, raw)
        data = json.loads(path.read_text(encoding='utf-8'))
        if data.get('is_retracted') or data.get('doi') != entry['doi']:
            raise Fault(f'{entry["slug"]}: the summary {summary} says that the article was retracted, or names another article')
        lines.append(line)
    return lines


def check_printed(entry: dict, texts: list[str], line: dict) -> list[dict]:
    """
    An article without XML: its first three pages, the citation page named by printed_on, or the file address name the title, each author, the
    place of publication, the volume and the date. Signs and spaces do not count. A journal can print the year between the
    volume and the pages: "45 (2020): 55-63". A date with a day must be printed as a day. The identifier is the one of the manifest line.
    """
    letters = lambda t: ''.join(c for c in unicodedata.normalize('NFKD', t).casefold() if c.isalnum())
    pages = texts[:3]
    if 'printed_on' in entry:
        # A journal can put its citation details on the last page. Require the date on that specific page.
        date_text = texts[entry['printed_on'] - 1]
        pages = [*pages, date_text]
    else:
        date_text = ' '.join(pages)
    text = letters(' '.join(pages)) + ' ' + letters(unquote(line['source_url']))
    for what in (entry['label'], entry['body'], *entry['authors']):
        if what and letters(what) not in text:
            raise Fault(f'{entry["slug"]}: the first pages do not print "{what}"')
    volume, year = entry.get('volume'), entry['date'][:4]
    if volume and letters(volume) not in text and letters(volume.replace(',', year, 1)) not in text:
        raise Fault(f'{entry["slug"]}: the first pages do not print "{volume}"')
    if not (prints_day(date_text, entry['date']) if 'printed_on' in entry or len(entry['date']) > 4 else year in text):
        raise Fault(f'{entry["slug"]}: the first pages do not print "{entry["date"]}"')
    if entry['doi'] != doi_of(line):
        raise Fault(f'{entry["slug"]}: the DOI is {entry["doi"]} in the list and {doi_of(line)} in the manifest')
    return []


def made_texts(entry: dict, original: Path, raw: Path, work: Path) -> tuple[list[str], list[str] | None]:
    """The page texts that the museum makes, kept in the work folder until the file or the way of reading changes."""
    folder = work / 'documents-pages' / entry['slug']
    stamp = {'sha256': entry['sha256'], 'read_by': READ_BY[entry['kind']], 'cut': entry.get('cut'), 'ends': entry.get('ends'), 'record': entry.get('record'), 'v': 3}
    # A reading that the ground work made anew is read anew: the citations are then checked against it.
    reading = reading_of(original, raw)
    if entry['kind'] == 'pdf' and reading.is_file():
        stamp['v'] = 4
        stamp['reading'] = sha256(reading)
    note = folder / 'made.json'
    old = json.loads(note.read_text(encoding='utf-8')) if note.exists() else {}
    names = [f'{n:04d}.txt' for n in range(1, old.get('pages', 0) + 1)]
    if old.get('from') == stamp and names and all((folder / 'pages' / name).is_file() for name in names):
        return [(folder / 'pages' / name).read_text(encoding='utf-8') for name in names], old['parts']
    texts, parts = texts_of(entry, original, raw)
    shutil.rmtree(folder / 'pages', ignore_errors=True)
    (folder / 'pages').mkdir(parents=True)
    for n, text in enumerate(texts, start=1):
        (folder / 'pages' / f'{n:04d}.txt').write_text(text, encoding='utf-8')
    note.write_text(json.dumps({'from': stamp, 'pages': len(texts), 'parts': parts}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    return texts, parts


def build(entries: list[dict], raw: Path, target: Path, work: Path) -> tuple[int, list[dict]]:
    """Writes the index of the shelf. Returns the number of pages and the manifest lines that were read."""
    slugs = [e['slug'] for e in entries]
    if len(set(slugs)) != len(slugs):
        raise Fault('two documents of the list have one slug')
    # The drive answers slowly and the texts are thousands of small files: four documents are read at a time. The lines keep the
    # order of the list, and the first fault in that order stops the step, as if one document were read after another.
    def read(e: dict) -> tuple[list[str], list[dict]]:
        lines: list[dict] = []
        return pages_of(e, raw, work, lines), lines

    done = [read(e) for e in entries[:1]]             # the first one reads the manifests, which are then kept
    with ThreadPoolExecutor(4) as pool:
        done += pool.map(read, entries[1:])
    texts = {e['slug']: pages for e, (pages, _) in zip(entries, done)}
    taken = [line for _, lines in done for line in lines]
    target.parent.mkdir(parents=True, exist_ok=True)
    new = target.with_name(target.name + '.new')
    new.unlink(missing_ok=True)
    db = sqlite3.connect(new)
    db.executescript(TABLES)
    for vol_id, e in enumerate(sorted(entries, key=lambda e: e['slug']), start=1):
        db.execute('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                   (e['slug'], 'articles' if e.get('record') == 'article' else 'official', e['label'], e['body'], READ_BY[e['kind']], (e['date'] or '')[:4] or None, None, e['lic'], e['url']))
        db.execute('INSERT INTO volumes VALUES (?, ?, ?, ?, ?, ?)',
                   (vol_id, e['slug'], folder_of(e), e['file'], e['pages'], e['sha256']))
        db.executemany('INSERT INTO pages(vol_id, page, text) VALUES (?, ?, ?)',
                       [(vol_id, n, text) for n, text in enumerate(texts[e['slug']], start=1)])
        if e['kind'] == 'table':
            db.executemany('INSERT INTO figures VALUES (?, ?, ?, ?, ?)', [(e['slug'], *f) for f in figures_of(raw / e['file'])])
    db.commit()
    db.close()
    # An index that did not change keeps its file, and with it the time that the tools remember it by.
    if target.exists() and target.read_bytes() == new.read_bytes():
        new.unlink()
    else:
        os.replace(new, target)
    return sum(map(len, texts.values())), taken


def slug_of(said: dict) -> str:
    """The slug of an article: the surname of its first author, the year, and the first four words of its title that say something."""
    text = unicodedata.normalize('NFKD', said['label']).encode('ascii', 'ignore').decode().lower().replace("'", '')
    title = [w for w in re.findall(r'[a-z0-9]+', text) if w not in {'a', 'an', 'the', 'of', 'on', 'in', 'from', 'to', 'and', 'for', 'at'}][:4]
    surname = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', said['surname']).encode('ascii', 'ignore').decode().lower()).strip('-')
    return '-'.join([surname, said['date'][:4], *title])


def entry_of(path: str, raw: Path) -> dict:
    """
    What the harvest and the file say of a document, as an entry of the list. An article gives every field. For
    another document a person reads the fields that stay empty from the document itself.
    """
    original, line = checked_file(path, raw)
    base = {'read': line['timestamp_utc'][:10], 'url': line['source_url'], 'file': path, 'sha256': line['sha256']}
    xml = path.rpartition('.')[0] + '.xml'
    if xml in manifest.live_lines([xml], raw):
        said = article_of(checked_file(xml, raw)[0])
        kind = 'pdf' if path.endswith('.pdf') else 'xml'
        e = {'slug': slug_of(said), 'label': said['label'], 'record': 'article', 'type': 'article', 'body': said['body'], 'authors': said['authors'],
             'volume': said['volume'], 'doi': said['doi'], 'licence_url': said['licence_url'], 'symbol': None, 'date': said['date'], 'kind': kind, 'xml': xml, 'lic': said['lic']}
    else:
        kind = {'.zip': 'table', '.pdf': 'pdf', '.wikitext': 'wikitext', '.geojson': 'geojson'}.get(original.suffix, 'web-page')
        e = {'slug': '', 'label': '', 'body': '', 'symbol': None, 'date': None, 'kind': kind, 'lic': class_of(line)}
        page = original.read_text(encoding='utf-8', errors='replace')
        if 'data-page-index="1"' in page:
            e['cut'] = 'wikisource'
        elif kind == 'web-page' and '<meta name="citation_title"' in page:
            said = nature_article(page)
            e.update(said, cut='nature-sections', record='article', type='article', slug=slug_of({**said, 'surname': said['authors'][0].split()[-1]}))
        elif path.startswith('documents/official/ceuta-melilla/boe-') and kind == 'web-page':
            e['cut'] = 'boe'
        elif path.endswith('unclos-declarations.html'):
            e['cut'] = 'un-treaty'
        elif path.endswith('-mjp.htm'):
            e['cut'] = 'mjp-titles'
            try:
                texts_of(e, original, raw)
            except Fault:
                e['cut'] = 'mjp-heads'
    texts, parts = ([], None) if e['kind'] == 'table' else texts_of(e, original, raw)
    if e['lic'] != 'official-cite':
        address = re.search(r'https?://[^\s)\'",;]+', line.get('license') or '')
        e = {**e, 'basis': line.get('license'), **({'licence_url': address.group(0)} if address and 'licence_url' not in e else {})}
    return {**e, **base, 'pages': len(texts), **({'parts': parts} if parts else {})}


def main() -> int:
    ap = argparse.ArgumentParser(description='The documents shelf: build the index, or print the entry of a new document.')
    ap.add_argument('--list', type=Path, default=LIST, help='the list of the documents (default: schema/documents.json)')
    ap.add_argument('--entry', metavar='FILE', help='print an entry for this file of the harvest: its path below $MUSEUM_RAW')
    args = ap.parse_args()
    raw, work = citelib.RAW, citelib.work_path()
    try:
        if not raw.is_dir():
            raise Fault(f'there is no folder {raw}: set MUSEUM_RAW')
        if args.entry:
            print(json.dumps(entry_of(args.entry, raw), ensure_ascii=False, indent=1))
            return 0
        entries = read_list(args.list)
        target = citelib.docs_index_path()
        pages, taken = build(entries, raw, target, work)
        print(f'{len(entries)} documents, {pages} pages: {target}')
        if args.list == LIST:
            manifest.write_imports('documents', taken)
    except (Fault, manifest.NotLive) as err:
        print(err, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
