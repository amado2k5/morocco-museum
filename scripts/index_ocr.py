#!/usr/bin/env python3
"""Load the Apple Vision OCR output (ocr/<id>/pages.json) into index/books.sqlite, page by page, beside the Internet
Archive OCR loaded by index_ia_books.py. One volume per OCR folder (volumes.folder = "ocr/<id>", stamp = "vision:" +
pages.json mtime); a volume is rebuilt when its pages.json changes. For an Archive.org book OCR'd by Vision, search
the Vision volume first: IA's OCR of Arabic script is noise. Run after the OCR workers, or between passes:
  python3 scripts/index_ocr.py
books.ocr_engine is "apple-vision" for ACO volumes and for Archive.org books that have a Vision volume.
"""
import glob, json, os, sqlite3
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
titles = {}
for f in ("morocco-books.json", "morocco-r2-books.json"):
    items = json.load(open(f"scripts/countries/{f}"))
    for it in (items["items"] if isinstance(items, dict) else items):
        if isinstance(it, list):
            titles[it[0]] = {"title": it[1] if len(it) > 1 else "", "status": it[2] if len(it) > 2 else "",
                             "language": it[3] if len(it) > 3 else "", "source_url": f"https://archive.org/details/{it[0]}"}
for line in open("books-public-domain/aco/_selection.jsonl"):
    r = json.loads(line)
    for v in r.get("volumes", []):
        titles[v] = {"title": r.get("title", ""), "author": "; ".join(r.get("authors", [])), "year": r.get("date", ""),
                     "language": "ar", "status": "aco", "source_url": r.get("handle", ""), "category": ",".join(r.get("why", []))}
db = sqlite3.connect("index/books.sqlite")
db.executescript("""
PRAGMA journal_mode=DELETE; PRAGMA synchronous=OFF;
CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN INSERT INTO pages_fts(pages_fts, rowid, text) VALUES('delete', old.rowid, old.text); END;
""")
have = {f: (vid, st) for vid, f, st in db.execute("select vol_id, folder, stamp from volumes where folder like 'ocr/%'")}
new = same = 0
for pj in sorted(glob.glob("ocr/*/pages.json")):
    d = os.path.dirname(pj); oid = os.path.basename(d)
    stamp = f"vision:{int(os.path.getmtime(pj))}"
    if have.get(d, (None, None))[1] == stamp:
        same += 1; continue
    if d in have:
        db.execute("delete from pages where vol_id=?", (have[d][0],)); db.execute("delete from volumes where vol_id=?", (have[d][0],))
    book = oid.split("__")[0]
    t = titles.get(book, {})
    db.execute("insert or replace into books values (?,?,?,?,?,?,?,?,?)",
               (book, t.get("category", ""), t.get("title", ""), t.get("author", ""), "apple-vision", str(t.get("year", "")),
                t.get("language", "ar"), t.get("status", ""), t.get("source_url", "")))
    pages = json.load(open(pj))
    pdf = json.load(open(f"{d}/meta.json")).get("pdf", "") if os.path.exists(f"{d}/meta.json") else ""
    vid = db.execute("insert into volumes(book_id, folder, source_pdf, pages, stamp) values (?,?,?,?,?)",
                     (book, d, os.path.relpath(pdf, ROOT) if pdf else "", len(pages), stamp)).lastrowid
    db.executemany("insert into pages(vol_id, page, printed_page, text) values (?,?,?,?)",
                   [(vid, p["page"], None, p["text"].strip()) for p in pages if (p.get("text") or "").strip()])
    db.commit(); new += 1
print({"loaded": new, "unchanged": same, "vision_volumes": db.execute("select count(*) from volumes where folder like 'ocr/%'").fetchone()[0]})
