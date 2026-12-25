#!/usr/bin/env python3
"""Build ocr/queue2.tsv, in priority order, for scripts/ocr_queue2.sh (resumable; rebuilt on every pass).

1. "force": books already OCR'd where most pages kept the PDF's old text layer (ocr_pages < half the pages) and no
   ocr/<id>/vision.done yet. Internet Archive's layer turns Arabic script into noise, so the Arabic-text editions
   (Tornberg's Rawd al-Qirtas, al-Bakri, Ibn Idhari, Akhbar al-Mahdi, Nuzhat al-hadi ...) are OCR'd again with Vision.
2. "ocr": every PDF of an Arabic (ar) item in scripts/countries/morocco-books.json and morocco-r2-books.json.
3. "ocr": every ACO PDF (books-public-domain/aco), including volumes still downloading when the pass starts.
A PDF is skipped when ocr/<id>/pages.json exists (and, for force, when vision.done exists).
"""
import glob, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
oid = lambda pdf: os.path.basename(os.path.dirname(pdf)) + "__" + os.path.basename(pdf)[:-4]
rows, seen = [], set()
for meta in sorted(glob.glob("ocr/*/meta.json")):
    d = os.path.dirname(meta)
    if os.path.exists(f"{d}/vision.done"):
        continue
    try:
        m = json.load(open(meta))
    except Exception:
        continue
    if m.get("pages") and (m.get("ocr_pages") or 0) < m["pages"] / 2 and os.path.exists(m.get("pdf", "")):
        rows.append(("force", os.path.relpath(m["pdf"], ROOT))); seen.add(oid(m["pdf"]))
for f in ("morocco-books.json", "morocco-r2-books.json"):
    items = json.load(open(f"scripts/countries/{f}"))
    items = items["items"] if isinstance(items, dict) else items
    for it in items:
        iid, lang = (it[0], it[3] if len(it) > 3 else "") if isinstance(it, list) else (it.get("id"), it.get("language"))
        if lang != "ar":
            continue
        for pdf in sorted(glob.glob(f"books-public-domain/archive-org/{iid}/*.pdf")):
            if oid(pdf) not in seen and not os.path.exists(f"ocr/{oid(pdf)}/pages.json"):
                rows.append(("ocr", pdf)); seen.add(oid(pdf))
for pdf in sorted(glob.glob("books-public-domain/aco/*/*.pdf")):
    if oid(pdf) not in seen and not os.path.exists(f"ocr/{oid(pdf)}/pages.json"):
        rows.append(("ocr", pdf)); seen.add(oid(pdf))
open("ocr/queue2.tsv", "w").write("".join(f"{k}\t{p}\n" for k, p in rows))
print(len(rows), "to do:", sum(k == "force" for k, _ in rows), "force,", sum(k == "ocr" for k, _ in rows), "new")
