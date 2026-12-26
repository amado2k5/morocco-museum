"""Step 1 of the library ingest. Joins everything the harvested material states about the scanned books and writes
one JSON line for each scan (one PDF file) into the work folder. Step 2 is tools/ingest/library.ts.

  python3 -I tools/ingest/library_export.py [out.jsonl]

The default output is $MUSEUM_WORK/library/scans.jsonl. A name without a folder is a file of that folder; any
other path must lie under $MUSEUM_WORK. E-mail addresses are removed from every string of every line. Only the
standard library is used. Nothing on the drive is changed. The drive is slow: start this in the background.

What is read (all read-only):
  - the full-text index under $MUSEUM_RAW that `bookIndex` of schema/imports.json names, or $MUSEUM_INDEX  (tables
    books, volumes; the page count of each volume)
  - the harvest lists  $MUSEUM_RAW/scripts/countries/morocco-books.json and morocco-r*-books.json  (label, status, language)
  - the live lines of the harvest manifests  (the files of each item, licence, rights; lib/manifest.py). A file of
    an item is opened only when it has a live line, and the lines that were taken go to data/_imports/ (decision D75)
  - $MUSEUM_RAW/books-public-domain/archive-org/<identifier>/_meta.json  (the Internet Archive's own metadata, its
    list of files and, where the harvest kept it, the list of the leaves that its reader shows)
  - $MUSEUM_RAW/books-public-domain/aco/_selection.jsonl and <id>/<id>_marcxml.xml  (Arabic Collections Online:
    the library catalogue record of each volume)
  - the list of documents on the modern country  tools/library/modern-documents.json  (empty until Set 6)

Only the fields named in META_KEYS are copied from `_meta.json`. That file also holds the e-mail addresses of
uploaders and scanning staff: they are never read into the output, and any e-mail address found in a copied string
is removed.

One line stands for one PDF file of the harvest. `readings` lists the texts that the index holds for that file:
  r = "ia"      the Internet Archive's own text. `how` says where the index took it from: "hocr" counts every leaf
                of the scan, also the few that the PDF and the reader leave out (`skip`, as page numbers of the
                index); "djvu" counts the pages of the PDF.
  r = "vision"  the text that the museum's own OCR read from the PDF. Its pages are the pages of the PDF.
The Internet Archive's text of an item with several files is the text of ONE file (the first in its list). When
the harvest holds that file the reading goes to its line; when it does not, the reading is `unplaced` and no
volume may cite it.
"""
import glob, json, os, re, sqlite3, sys, unicodedata
import xml.etree.ElementTree as ET
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools", "ingest", "lib"))
import manifest as harvest

RAW = os.environ.get("MUSEUM_RAW", "/Volumes/LaCie/morocco-museum-raw")
WORK = os.environ.get("MUSEUM_WORK", "/Volumes/morocco-build/work")
INDEX = harvest.book_index()
IA_DIR = "books-public-domain/archive-org"
ACO_DIR = "books-public-domain/aco"
LISTS = os.path.join(RAW, "scripts", "countries")
# The documents on the modern country: the category of the index that will hold their text, and the list that names them.
DOC_CATEGORY = "modern"
DOC_LIST = os.path.join(ROOT, "tools", "library", "modern-documents.json")
DOC_KEYS = ("label", "name_ar", "kind", "year", "year_end", "body", "author", "lang", "covers", "slug", "how")
META_KEYS = ("title", "creator", "date", "publisher", "language", "volume", "imagecount",
             "possible-copyright_status", "licenseurl", "rights")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
# Other forms of the same scan that the Internet Archive makes from one upload: they are not other books.
VARIANT = re.compile(r"_(?:bw|jpg|text)$")
MARC = "{http://www.loc.gov/MARC21/slim}"


def nfc(text):
    return unicodedata.normalize("NFC", text)


def clean(v):
    """A string, a list of strings joined with '; ', or None. E-mail addresses are removed."""
    if v is None:
        return None
    if isinstance(v, list):
        v = "; ".join(str(x) for x in v if x is not None)
    v = scrub(str(v))
    return v or None


def scrub(v):
    """
    The same value without e-mail addresses: in a string, in every item of a list and in every value of a dict, at
    every depth. An uploader or a cataloguer sometimes writes an address into a title, a rights statement or a
    name. The address of a person does not belong in the records of the museum. `main` calls this on every line
    before it is written, so no field can be forgotten. An item of a list that held nothing but an address is
    dropped: a string, or a dict whose values are all empty after the removal.
    """
    if isinstance(v, str):
        if not EMAIL.search(v):
            return v
        v = EMAIL.sub("", v).replace("mailto:", "")
        v = re.sub(r"<\s*>|\(\s*\)|\[\s*\]", "", v)
        return re.sub(r"\s{2,}", " ", v).strip()
    if isinstance(v, list):
        out = []
        for item in v:
            x = scrub(item)
            emptied = x != item and (x == "" or (isinstance(x, dict) and not any(x.values())))
            if not emptied:
                out.append(x)
        return out
    if isinstance(v, dict):
        return {k: scrub(x) for k, x in v.items()}
    return v


def out_path_of(arg, work=None):
    """
    The file to write. No argument: $MUSEUM_WORK/library/scans.jsonl. A name without a folder is a file of
    $MUSEUM_WORK/library. Any other path must lie under $MUSEUM_WORK, links followed: the file holds catalogue data
    of the harvest, and a slip must not write it into the repository or onto another drive.
    """
    work = work or WORK
    base = os.path.join(work, "library")
    if not arg:
        return os.path.join(base, "scans.jsonl")
    path = os.path.join(base, arg) if not os.path.dirname(arg) else os.path.abspath(arg)
    real, root = os.path.realpath(path), os.path.realpath(work)
    if os.path.commonpath([real, root]) != root:
        raise SystemExit(f"{arg}: the output must lie under $MUSEUM_WORK ({work}). Nothing was written.")
    return path


def jsonl(path):
    if not os.path.exists(path):
        return
    for line in open(path, encoding="utf8"):
        line = line.strip()
        if not line:
            continue
        try:
            yield json.loads(line)
        except ValueError:
            continue  # a line that is still being written


def stem_of(name):
    """The name of a PDF file without its folder and its ending, in NFC."""
    base = nfc(os.path.basename(name))
    return base[:-4] if base.lower().endswith(".pdf") else base


def ia_meta(ident, live):
    """
    What `_meta.json` says about an item: the catalogue fields of META_KEYS, the file whose text the index took
    (`text_of`, `how`) and the leaves that the reader shows (`leaves`), when the harvest kept that list.
    The index tool took the first `_hocr_searchtext.txt.gz` of the list of files, else the first `_djvu.xml`
    (scripts/index_ia_books.py). The same choice is made here from the same list.
    """
    p = os.path.join(RAW, IA_DIR, ident, "_meta.json")
    if f"{IA_DIR}/{ident}/_meta.json" not in live or not os.path.exists(p):
        return None
    try:
        doc = json.load(open(p, encoding="utf8"))
    except ValueError:
        return None
    md = doc.get("metadata") or {}
    out = {k: clean(md.get(k)) for k in META_KEYS}
    if out.get("rights"):
        out["rights"] = re.sub(r"<[^>]+>", " ", out["rights"]).strip()
    meta = {"md": {k: v for k, v in out.items() if v}}
    names = [f.get("name", "") for f in doc.get("files") or [] if isinstance(f, dict)]
    st = next((n for n in names if n.endswith("_hocr_searchtext.txt.gz")), None)
    pi = next((n for n in names if n.endswith("_hocr_pageindex.json.gz")), None)
    dx = next((n for n in names if n.endswith("_djvu.xml")), None)
    # A file in a folder of the item is on the drive under one name: the downloader wrote "_" for "/".
    if st and pi:
        meta["text_of"], meta["how"] = nfc(st[: -len("_hocr_searchtext.txt.gz")]).replace("/", "_"), "hocr"
    elif dx:
        meta["text_of"], meta["how"] = nfc(dx[: -len("_djvu.xml")]).replace("/", "_"), "djvu"
    pages = (doc.get("page_numbers") or {}).get("pages") if isinstance(doc.get("page_numbers"), dict) else None
    if isinstance(pages, list) and pages:
        meta["leaves"] = sorted({p["leafNum"] for p in pages if isinstance(p, dict) and isinstance(p.get("leafNum"), int)})
    return meta


def marc_record(ident, live):
    """
    The catalogue record of one volume of Arabic Collections Online: the main author (field 100 or 110), the people
    of the added entries with their roles (700), the title (245 a and b), the same title in Arabic script (the
    field 880 that is linked to 245) and the language (008). The library that holds the copy (710) is no author.
    """
    p = os.path.join(RAW, ACO_DIR, ident, f"{ident}_marcxml.xml")
    if f"{ACO_DIR}/{ident}/{ident}_marcxml.xml" not in live or not os.path.exists(p):
        return None
    try:
        root = ET.parse(p).getroot()
    except ET.ParseError:
        return None
    out = {"added": []}

    def subs(field, codes):
        return " ".join((s.text or "").strip() for s in field if s.get("code") in codes and (s.text or "").strip())

    for f in root.iter(MARC + "controlfield"):
        if f.get("tag") == "008" and f.text and len(f.text) >= 38:
            out["language"] = f.text[35:38].strip()
    for f in root.iter(MARC + "datafield"):
        tag = f.get("tag")
        if tag in ("100", "110") and "author" not in out:
            out["author"] = subs(f, "ad" if tag == "100" else "ab")
            out["author_kind"] = "person" if tag == "100" else "body"
        elif tag == "245" and "title" not in out:
            out["title"], out["subtitle"] = subs(f, "a"), subs(f, "b")
        elif tag == "700":
            out["added"].append({"name": subs(f, "ad"), "role": subs(f, "e")})
        elif tag == "880" and subs(f, "6").startswith("245") and "title_ar" not in out:
            out["title_ar"] = subs(f, "ab")
    return {k: clean(v) if isinstance(v, str) else v for k, v in out.items() if v}


def document_scans(by_folder, taken):
    """
    One line for each document of the list that has a label. The public address and the licence sentence come from
    the manifest line of the file; a file that the manifest does not name takes them from the harvest list that the
    downloader used. `address_from` in the list names another file whose address is the public address (the page of
    the document, not the download link of its PDF). The list is empty until Set 6: then nothing is read. `taken` gets
    the lines that were used.
    """
    if not os.path.exists(DOC_LIST):
        return []
    documents = json.load(open(DOC_LIST, encoding="utf8"))["documents"]
    if not documents:
        return []
    lines = harvest.live_lines(["modern/"])
    listed = {}
    for name in sorted(os.path.basename(p) for p in glob.glob(os.path.join(LISTS, "morocco*-files.json"))):
        data = json.load(open(os.path.join(LISTS, name), encoding="utf8"))
        for it in (data["items"] if isinstance(data, dict) else data):
            if isinstance(it, list) and len(it) >= 5 and str(it[3]).startswith("modern/"):
                listed.setdefault(it[3], {"url": it[2], "licence": str(it[4]).split("|")[0].strip(), "list": name})
    out = []
    for d in documents:
        if not d.get("label"):
            continue
        s = {"doc": d["key"], "cat": DOC_CATEGORY, "indexed": False}
        for k in DOC_KEYS:
            if d.get(k) not in (None, ""):
                s[k] = d[k]
        own, own_list = lines.get(d["path"]), listed.get(d["path"])
        if own:
            taken.append(own)
        where = d.get("address_from") or d["path"]
        url = (lines.get(where) or {}).get("source_url") or (listed.get(where) or {}).get("url")
        if url:
            s["url"] = url
        if own and own.get("license"):
            s["licence"], s["licence_from"] = own["license"], "harvest manifest"
            if own.get("license_class"):
                s["licence_class"] = own["license_class"]
        elif own_list and own_list.get("licence"):
            s["licence"], s["licence_from"] = own_list["licence"], "harvest list " + own_list["list"]
        folder = DOC_CATEGORY + "/" + d["key"]
        if folder in by_folder:
            pages, text_pages = by_folder[folder]
            s.update({"indexed": True, "folder": folder, "pages": pages, "text_pages": text_pages})
        out.append(s)
    return out


def main():
    out_path = out_path_of(sys.argv[1] if len(sys.argv) > 1 else None)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    # The harvest lists of the ground work. The first list that names an item wins (morocco-books.json).
    lists = {}
    names = ["morocco-books.json"] + sorted(os.path.basename(p) for p in glob.glob(os.path.join(LISTS, "morocco-r*-books.json")))
    for name in names:
        for it in json.load(open(os.path.join(LISTS, name), encoding="utf8"))["items"]:
            lists.setdefault(it[0], {"label": it[1], "lic": it[2], "lang": it[3], "list": name})

    # The harvest manifest: the PDF files, the licence and the rights of each item on the drive.
    manifest = defaultdict(lambda: {"license": set(), "rights": set(), "pdfs": {}})
    live = harvest.live_lines([IA_DIR + "/", ACO_DIR + "/"])
    if not live:
        raise SystemExit(f"the manifests in {RAW}/manifests have no live line for a scanned book: set MUSEUM_RAW. Nothing was written.")
    for r in live.values():
        if r.get("source") not in ("archive-org", "aco"):
            continue
        m = manifest[(r["source"], r["source_id"])]
        # The catalogue file of a volume has its own licence (of the catalogue data): it says nothing about the book.
        if r.get("license") and r.get("kind") != "marcxml":
            m["license"].add(r["license"])
        if r.get("rights"):
            m["rights"].add(re.sub(r"<[^>]+>", " ", str(r["rights"])).strip())
        if r.get("kind") in ("pdf", "book-pdf"):
            m["pdfs"][stem_of(r.get("local_path") or "")] = int(r.get("file_size_bytes") or 0)

    db = sqlite3.connect(f"file:{INDEX}?mode=ro", uri=True)
    in_index = {b for (b,) in db.execute("SELECT book_id FROM books")}
    text_pages = dict(db.execute("SELECT vol_id, count(*) FROM pages GROUP BY vol_id"))
    volumes = defaultdict(list)
    by_folder = {}
    for vol_id, book_id, folder, pdf, pages, stamp in db.execute(
            "SELECT vol_id, book_id, folder, source_pdf, pages, stamp FROM volumes ORDER BY folder"):
        volumes[book_id].append({"f": folder, "pdf": pdf or "", "pages": pages, "text_pages": text_pages.get(vol_id, 0),
                                 "r": "vision" if str(stamp).startswith("vision") else "ia"})
        by_folder[folder] = (pages, text_pages.get(vol_id, 0))

    def manifest_of(key):
        m = manifest.get(key)
        if not m:
            return None
        return {"license": sorted(m["license"]), "rights": sorted(m["rights"]), "pdfs": len(m["pdfs"]),
                "bytes": sum(m["pdfs"].values())}

    scans = []
    notes = defaultdict(list)

    # The items of the Internet Archive: one line for each PDF file of the harvest, or one line for an item whose
    # PDF the harvest could not take (a book of the lending library).
    for ident in sorted(lists):
        base = {"ia": ident, "list": lists[ident]}
        man = manifest_of(("archive-org", ident))
        if man:
            base["manifest"] = man
        meta = ia_meta(ident, live)
        if meta and meta["md"]:
            base["ia_meta"] = meta["md"]
        if meta is None and man:
            notes["no _meta.json"].append(ident)
        stems = sorted(manifest.get(("archive-org", ident), {"pdfs": {}})["pdfs"])
        stems = [s for s in stems if not (VARIANT.search(s) and VARIANT.sub("", s) in stems)]
        ia_vol = next((v for v in volumes.get(ident, []) if v["r"] == "ia"), None)
        vision = {stem_of(v["pdf"]): v for v in volumes.get(ident, []) if v["r"] == "vision"}
        ia_reading = None
        if ia_vol:
            ia_reading = {"r": "ia", "f": ia_vol["f"], "pages": ia_vol["pages"], "text_pages": ia_vol["text_pages"]}
            if meta and meta.get("how"):
                ia_reading["how"] = meta["how"]
            if meta and meta.get("how") == "hocr" and meta.get("leaves") and (meta.get("text_of") or ident) == ident:
                shown = set(meta["leaves"])
                skip = [n + 1 for n in range(ia_vol["pages"] or 0) if n not in shown]
                if skip:
                    ia_reading["skip"] = skip
        placed = False
        lines = []
        for stem in stems or [None]:
            s = dict(base)
            readings = []
            if stem is not None:
                s["pdf"] = stem + ".pdf"
                if len(stems) > 1:
                    s["files"], s["part"] = len(stems), stem
                if stem in vision:
                    v = vision[stem]
                    readings.append({"r": "vision", "f": v["f"], "pages": v["pages"], "text_pages": v["text_pages"]})
                if ia_reading and meta and meta.get("text_of") == stem:
                    readings.append(ia_reading)
                    placed = True
            if readings:
                s["readings"] = readings
            s["indexed"] = bool(readings)
            lines.append(s)
        if ia_reading and not placed:
            # The text is of a file that the harvest does not hold, or the file of the text is not known.
            of = meta.get("text_of") if meta else None
            for s in lines:
                s["unplaced"] = {"f": ia_reading["f"], "pages": ia_reading["pages"], **({"of": of} if of else {})}
            notes["Internet Archive text of a file that the harvest does not hold"].append(f"{ident} ({of})")
        for stem in vision:
            if stem not in stems:
                notes["Vision text of a file that the manifest does not name"].append(f"{ident} ({stem})")
        if ident in in_index and not volumes.get(ident):
            notes["index book without a volume"].append(ident)
        scans.extend(lines)

    # Arabic Collections Online: one line for each volume of the selection.
    selection = list(jsonl(os.path.join(RAW, ACO_DIR, "_selection.jsonl")))
    for row in selection:
        ident = row["id"]
        s = {"aco": ident, "pdf": f"{ident}_hi.pdf"}
        man = manifest_of(("aco", ident))
        if man:
            s["manifest"] = man
        marc = {k: clean(row.get(k)) for k in ("bsn", "title", "place", "publisher", "date", "date_statement", "handle",
                                                "volume", "contributed", "provider")}
        marc["volumes"] = [v for v in row.get("volumes") or [] if isinstance(v, str)]
        marc["authors"] = [a for a in (clean(a) for a in row.get("authors") or []) if a]
        marc["why"] = [w for w in row.get("why") or [] if isinstance(w, str)]
        # The page of the volume in the reader of the collection, as the harvest tool builds it (scripts/aco.py).
        marc["url"] = f"https://aco.dlib.nyu.edu/book/{ident}/1"
        rec = marc_record(ident, live)
        if rec:
            marc["record"] = rec
        elif row.get("bsn"):
            notes["no catalogue file"].append(ident)
        s["marc"] = {k: v for k, v in marc.items() if v}
        readings = [{"r": v["r"], "f": v["f"], "pages": v["pages"], "text_pages": v["text_pages"]}
                    for v in volumes.get(ident, []) if v["r"] == "vision"]
        if readings:
            s["readings"] = readings
        s["indexed"] = bool(readings)
        scans.append(s)

    listed = set(lists) | {row["id"] for row in selection}
    for book in sorted(in_index - listed):
        notes["index book that no list names"].append(book)

    # The lines of the items that became scans. A line of an item that no list names stays new in the import plan.
    taken = [r for r in live.values() if r.get("source_id") in (lists if r.get("source") == "archive-org" else listed)]
    docs = document_scans(by_folder, taken)
    scans.extend(docs)

    def key(s):
        return (s.get("cat") or "", s.get("doc") or "", s.get("ia") or "", s.get("aco") or "", s.get("pdf") or "")

    scans.sort(key=key)
    with open(out_path, "w", encoding="utf8") as f:
        for s in scans:
            f.write(json.dumps(scrub(s), ensure_ascii=False, sort_keys=True) + "\n")
    ia = [s for s in scans if s.get("ia")]
    aco = [s for s in scans if s.get("aco")]
    print(f"written {len(scans)} scans to {out_path}: {len(ia)} files of {len(lists)} Internet Archive items "
          f"({sum(1 for s in ia if s['indexed'])} with text in the index); {len(aco)} volumes of Arabic Collections Online "
          f"({sum(1 for s in aco if s['indexed'])} with text in the index); {len(docs)} documents on the modern country")
    for what, which in sorted(notes.items()):
        print(f"  {what}: {len(which)}: {'; '.join(which[:12])}{' …' if len(which) > 12 else ''}")
    harvest.write_imports("library_export", taken)


if __name__ == "__main__":
    main()
