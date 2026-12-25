#!/usr/bin/env python3
"""Page-level full-text index of the Internet Archive books, from IA's own OCR, so a fact can be cited by page.

For each item in scripts/countries/<country>-books.json (and -r2-books.json if present) that was downloaded, fetch
<id>_hocr_searchtext.txt.gz, <id>_hocr_pageindex.json.gz and <id>_page_numbers.json (small files), cut the text into
pages, and write them to index/books.sqlite in the same tables as the Egypt index (books, volumes, pages, pages_fts),
with pages.page = the leaf number (1-based) and the printed page number in printed_pages.
  python3 scripts/index_ia_books.py morocco
IA's OCR of Arabic script is weak: Arabic books should be OCR'd again with Apple Vision (ocr_book.py) and re-indexed.
"""
import gzip, io, json, os, sqlite3, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch

ia = RateLimiter(1.0)


def get(item, name):
    url = f"https://archive.org/download/{item}/{urllib.parse.quote(name)}"
    data, _, _ = fetch(url, ia, timeout=120)
    return data


def main():
    country = sys.argv[1]
    items = []
    for f in (f"{country}-books.json", f"{country}-r2-books.json"):
        p = os.path.join(ROOT, "scripts", "countries", f)
        if os.path.exists(p):
            d = json.load(open(p))
            items += d["items"] if isinstance(d, dict) else d
    db = sqlite3.connect(os.path.join(ROOT, "index", "books.sqlite"))
    db.executescript("""
    PRAGMA journal_mode=DELETE; PRAGMA synchronous=OFF;
    CREATE TABLE IF NOT EXISTS books(book_id TEXT PRIMARY KEY, category TEXT, title TEXT, author TEXT, ocr_engine TEXT,
        year TEXT, language TEXT, status TEXT, source_url TEXT);
    CREATE TABLE IF NOT EXISTS volumes(vol_id INTEGER PRIMARY KEY, book_id TEXT, folder TEXT UNIQUE, source_pdf TEXT, pages INT, stamp TEXT);
    CREATE TABLE IF NOT EXISTS pages(rowid INTEGER PRIMARY KEY, vol_id INT, page INT, printed_page TEXT, text TEXT);
    CREATE INDEX IF NOT EXISTS pages_vol ON pages(vol_id);
    CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(text, content='pages', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2');
    CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN INSERT INTO pages_fts(rowid, text) VALUES (new.rowid, new.text); END;
    """)
    done = {r[0] for r in db.execute("select folder from volumes")}
    ok = fail = 0
    for it in items:
        if isinstance(it, list):
            it = {"id": it[0], "title": it[1] if len(it) > 1 else None, "status": it[2] if len(it) > 2 else None,
                  "language": it[3] if len(it) > 3 else None}
        iid = it.get("id") or it.get("identifier")
        folder = f"books-public-domain/archive-org/{iid}"
        if not iid or folder in done or not os.path.isdir(os.path.join(ROOT, folder)):
            continue
        pages_text = None
        try:
            meta = json.loads(fetch(f"https://archive.org/metadata/{iid}/files", ia, timeout=60)[0]).get("result", [])
            names = [f["name"] for f in meta]
            st = next((n for n in names if n.endswith("_hocr_searchtext.txt.gz")), None)
            pi = next((n for n in names if n.endswith("_hocr_pageindex.json.gz")), None)
            dx = next((n for n in names if n.endswith("_djvu.xml")), None)
            if st and pi:
                text = gzip.decompress(get(iid, st)).decode("utf-8", "replace")
                index = json.loads(gzip.decompress(get(iid, pi)))
                pages_text = [text[a:b] for a, b, *_ in index]
            elif dx:
                import xml.etree.ElementTree as ET
                pages_text = []
                for ev, el in ET.iterparse(io.BytesIO(get(iid, dx)), events=("end",)):
                    if el.tag == "OBJECT":
                        pages_text.append(" ".join((w.text or "") for w in el.iter("WORD")))
                        el.clear()
        except Exception as e:
            print("NO PAGE TEXT", iid, str(e)[:80], flush=True); fail += 1; continue
        if not pages_text:
            print("NO PAGE TEXT", iid, "no searchtext or djvu.xml", flush=True); fail += 1; continue
        index = pages_text
        printed = {}
        try:
            pnn = next((n for n in names if n.endswith("_page_numbers.json")), None)
            pn = json.loads(get(iid, pnn)) if pnn else {}
            for p in pn.get("pages", []):
                if p.get("pageNumber"):
                    printed[p.get("leafNum")] = p["pageNumber"]
        except Exception:
            pass
        db.execute("insert or replace into books values (?,?,?,?,?,?,?,?,?)",
                   (iid, it.get("category") or it.get("kind"), it.get("title"), it.get("author") or it.get("creator"),
                    "internet-archive-ocr", str(it.get("year") or it.get("date") or ""), it.get("language") or it.get("lang"),
                    it.get("status"), f"https://archive.org/details/{iid}"))
        cur = db.execute("insert into volumes(book_id, folder, source_pdf, pages, stamp) values (?,?,?,?,?)",
                         (iid, folder, f"{iid}.pdf", len(index), "ia-hocr"))
        vid = cur.lastrowid
        rows = []
        for n, t in enumerate(index):
            t = t.strip()
            if t:
                rows.append((vid, n + 1, printed.get(n), t))
        db.executemany("insert into pages(vol_id, page, printed_page, text) values (?,?,?,?)", rows)
        db.commit(); ok += 1
        print(f"indexed {iid}: {len(rows)} pages", flush=True)
    print({"indexed": ok, "failed": fail}, flush=True)


if __name__ == "__main__":
    main()
