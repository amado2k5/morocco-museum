#!/usr/bin/env python3
"""The documents shelf: official documents whose pages the citation checker reads like the pages of a book.

    python3 -I tools/library/documents.py                                   build the index of the shelf
    python3 -I tools/library/documents.py --store <slug> <file> --fetched <UTC time>
                                                                            put a fetched file on the shelf

`schema/documents.json` lists the documents. The files are on the harvest drive and never in git:

    $MUSEUM_RAW/documents/official/<slug>/original.pdf or original.html     the file as it was fetched
    $MUSEUM_RAW/documents/official/<slug>/pages/0001.txt, 0002.txt, …       the text, one file for each page

`--store` copies the file, makes the page texts and adds one line for each stored file to
$MUSEUM_WORK/pending-manifest.jsonl. The document must be in the list first, with the sha256 of the file. A PDF is
read with `pdftotext -layout`, page by page. A web page is one page: the text of its main part (`web_text`).

The build checks every file against the list (sha256, number of pages, and that the first page prints the symbol and
the day that the list gives) and writes $MUSEUM_WORK/index/documents.sqlite ($MUSEUM_DOCS_INDEX names another place)
with the tables of the library index, so that tools/cite reads both in one way. A fault stops the build and the old
index stays. The same list and files give the same bytes.

This tool makes no network request. Python standard library only; `--store` of a PDF needs poppler.
See docs/engineering/10-library-and-citations.md, "The documents shelf".
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'cite'))
import citelib  # noqa: E402

LIST = ROOT / 'schema' / 'documents.json'
SHELF = 'documents/official'   # under $MUSEUM_RAW; also the start of the folder names in the index and in `x.vols`
ORIGINAL = {'pdf': 'original.pdf', 'web-page': 'original.html'}
READ_BY = {'pdf': 'pdftotext', 'web-page': 'web_text'}
MONTHS = ('January February March April May June July August September October November December').split()

# The tables and columns of the library index (scripts/build_index.py), without the triggers for a change: this
# index is always built anew.
TABLES = '''
CREATE TABLE books(book_id TEXT PRIMARY KEY, category TEXT, title TEXT, author TEXT, ocr_engine TEXT,
                   year TEXT, language TEXT, status TEXT, source_url TEXT);
CREATE TABLE volumes(vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT UNIQUE, source_pdf TEXT, pages INT, stamp TEXT);
CREATE TABLE pages(rowid INTEGER PRIMARY KEY, vol_id INT, page INT, printed_page TEXT, text TEXT);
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


def poppler(tool: str) -> str:
    found = shutil.which(tool) or shutil.which(tool, path='/opt/homebrew/bin:/usr/local/bin')
    if not found:
        raise Fault(f'{tool} (poppler) is not on this machine')
    return found


def pdf_pages(path: Path) -> list[str]:
    info = subprocess.run([poppler('pdfinfo'), str(path)], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
    count = int(re.search(r'^Pages:\s+(\d+)', info, re.M).group(1))
    out = []
    for n in range(1, count + 1):
        run = subprocess.run([poppler('pdftotext'), '-f', str(n), '-l', str(n), '-layout', '-enc', 'UTF-8', str(path), '-'],
                             capture_output=True, check=True)
        out.append(run.stdout.decode('utf-8').replace('\f', ''))
    return out


def read_list(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding='utf-8'))['documents']


def shelf_of(raw: Path) -> Path:
    return raw / SHELF


def pages_of(entry: dict, raw: Path) -> list[str]:
    """The page texts of one document, after every check against the list."""
    slug = entry['slug']
    original = shelf_of(raw) / entry['file']
    if entry['file'] != f'{slug}/{ORIGINAL[entry["kind"]]}':
        raise Fault(f'{slug}: `file` is {slug}/{ORIGINAL[entry["kind"]]}, not {entry["file"]}')
    if not original.is_file():
        raise Fault(f'{slug}: there is no file {original}')
    if sha256(original) != entry['sha256']:
        raise Fault(f'{slug}: the sha256 of {original} is not the one of the list')
    # The names are checked and not only counted; the drive adds files of its own that begin with a dot.
    names = sorted(p.name for p in (original.parent / 'pages').glob('*.txt') if not p.name.startswith('.'))
    if names != [f'{n:04d}.txt' for n in range(1, entry['pages'] + 1)]:
        raise Fault(f'{slug}: the list says {entry["pages"]} pages, and the folder pages/ holds {len(names)} files')
    texts = [(original.parent / 'pages' / name).read_text(encoding='utf-8') for name in names]
    # The list was read from the document: its first page prints the symbol and the day. The text layer of a PDF can
    # put a space inside a word, so spaces do not count.
    first = re.sub(r'\s+', '', texts[0])
    for what in (entry['symbol'], day_words(entry['date']) if entry['date'] else None):
        if what and re.sub(r'\s+', '', what) not in first:
            raise Fault(f'{slug}: page 1 does not print "{what}"')
    return texts


def build(entries: list[dict], raw: Path, target: Path) -> int:
    """Writes the index of the shelf. Returns the number of pages."""
    slugs = [e['slug'] for e in entries]
    if len(set(slugs)) != len(slugs):
        raise Fault('two documents of the list have one slug')
    texts = {e['slug']: pages_of(e, raw) for e in entries}
    target.parent.mkdir(parents=True, exist_ok=True)
    new = target.with_name(target.name + '.new')
    new.unlink(missing_ok=True)
    db = sqlite3.connect(new)
    db.executescript(TABLES)
    for vol_id, e in enumerate(sorted(entries, key=lambda e: e['slug']), start=1):
        db.execute('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                   (e['slug'], 'official', e['label'], e['body'], READ_BY[e['kind']], (e['date'] or '')[:4] or None, None, e['lic'], e['url']))
        db.execute('INSERT INTO volumes VALUES (?, ?, ?, ?, ?, ?)',
                   (vol_id, e['slug'], f'{SHELF}/{e["slug"]}', e['file'], e['pages'], e['sha256']))
        db.executemany('INSERT INTO pages(vol_id, page, text) VALUES (?, ?, ?)',
                       [(vol_id, n, text) for n, text in enumerate(texts[e['slug']], start=1)])
    db.commit()
    db.close()
    # An index that did not change keeps its file, and with it the time that the tools remember it by.
    if target.exists() and target.read_bytes() == new.read_bytes():
        new.unlink()
    else:
        os.replace(new, target)
    return sum(map(len, texts.values()))


def store(entry: dict, source: Path, fetched: str, raw: Path, work: Path) -> int:
    """Puts one fetched file on the shelf, with its page texts and its lines of the manifest. Returns the number of pages."""
    slug = entry['slug']
    if not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', fetched) or fetched[:10] != entry['read']:
        raise Fault(f'{slug}: --fetched is a UTC time of the day {entry["read"]}, for example {entry["read"]}T09:30:00Z')
    if sha256(source) != entry['sha256']:
        raise Fault(f'{slug}: the sha256 of {source} is not the one of the list')
    texts = pdf_pages(source) if entry['kind'] == 'pdf' else [web_text(source.read_text(encoding='utf-8'))]
    if len(texts) != entry['pages']:
        raise Fault(f'{slug}: the file has {len(texts)} pages and the list says {entry["pages"]}')
    folder = shelf_of(raw) / slug
    original = shelf_of(raw) / entry['file']
    (folder / 'pages').mkdir(parents=True, exist_ok=True)
    if not original.exists() or sha256(original) != entry['sha256']:
        shutil.copyfile(source, original)
    files = [original]
    for n, text in enumerate(texts, start=1):
        page = folder / 'pages' / f'{n:04d}.txt'
        page.write_text(text, encoding='utf-8')
        files.append(page)

    licence = json.loads((ROOT / 'schema' / 'licences.json').read_text(encoding='utf-8'))['classes'][entry['lic']]
    manifest = work / 'pending-manifest.jsonl'
    old = manifest.read_text(encoding='utf-8') if manifest.exists() else ''
    known = {(d.get('local_path'), d.get('sha256')) for d in map(json.loads, filter(str.strip, old.splitlines()))}
    lines = []
    for file in files:
        line = {'source': 'official-documents', 'source_id': slug, 'local_path': file.relative_to(raw).as_posix(), 'root': 'MUSEUM_RAW',
                'source_url': entry['url'], 'license': f'{licence["label"]}. {licence["note"]}', 'license_class': entry['lic'],
                'sha256': sha256(file), 'file_size_bytes': file.stat().st_size, 'timestamp_utc': fetched}
        if file != original:
            line['made_from'] = original.relative_to(raw).as_posix()
        if (line['local_path'], line['sha256']) not in known:
            lines.append(json.dumps(line, ensure_ascii=False) + '\n')
    if lines:
        manifest.parent.mkdir(parents=True, exist_ok=True)
        with manifest.open('a', encoding='utf-8') as fh:
            fh.write(('\n' if old and not old.endswith('\n') else '') + ''.join(lines))
    return len(texts)


def main() -> int:
    ap = argparse.ArgumentParser(description='The documents shelf: store a document, or build the index.')
    ap.add_argument('--list', type=Path, default=LIST, help='the list of the documents (default: schema/documents.json)')
    ap.add_argument('--store', nargs=2, metavar=('SLUG', 'FILE'), help='put this fetched file on the shelf')
    ap.add_argument('--fetched', help='with --store: the UTC time of the fetch, for example 2026-12-26T13:24:11Z')
    args = ap.parse_args()
    raw, work = citelib.RAW, citelib.work_path()
    entries = read_list(args.list)
    try:
        if not raw.is_dir():
            raise Fault(f'there is no folder {raw}: set MUSEUM_RAW')
        if args.store:
            slug, file = args.store
            entry = next((e for e in entries if e['slug'] == slug), None)
            if entry is None:
                raise Fault(f'{slug} is not in {args.list}: write its entry first')
            if not args.fetched:
                raise Fault('--store needs --fetched')
            print(f'{slug}: {store(entry, Path(file), args.fetched, raw, work)} pages stored in {shelf_of(raw) / slug}')
        else:
            target = citelib.docs_index_path()
            pages = build(entries, raw, target)
            print(f'{len(entries)} documents, {pages} pages: {target}')
    except Fault as err:
        print(err, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
