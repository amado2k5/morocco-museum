"""American Numismatic Society (MANTIS, numismatics.org/collection): Islamic coins struck at Moroccan mints or under
Moroccan dynasties, through the OpenSearch API (numismatics.org/search/apis/search) and each coin's NUDS XML record.

  python3 scripts/ans.py morocco

Kept when the NUDS record ties the coin to Morocco: a region or mint geogname that is Moroccan (Morocco, Fas, Sijilmasa,
Marrakush, Aghmat, Sabta, Sala, Miknas, Tanja, Rabat...) or a Moroccan dynasty (Idrisids, Almoravids, Almohads, Marinids,
Wattasids, Sa'dids, Alawis / Filali). Tilimsan is kept only when the record also names Morocco or such a dynasty.
Images (obverse and reverse) only when the record's own image licence is Public Domain Mark or CC0; metadata is ODbL.
  museums/ans/metadata/<accession>.json, museums/ans/images/<accession>.obv.jpg / .rev.jpg
"""
import json, os, re, sys, urllib.parse
import xml.etree.ElementTree as ET
sys.path.insert(0, os.path.dirname(__file__))
from openmuseum import polite, morocco_terms, screen, Saver, MAX_IMAGES

API = "https://numismatics.org/search/apis/search"
LICENSE = "ANS MANTIS: metadata ODbL 1.0; images Public Domain Mark (per record rightsStmt)"
QUERIES = ['region_facet:"Morocco"', "Morocco", "Sijilmasa", "Fas", "Marrakush", "Aghmat", "Sabta", "Ceuta", "Miknas", "Sala",
           "Tanja", "Rabat", "Tilimsan", "Nul Lamta", "Almoravids", "Almohads", "Muwahhids", "Marinids", "Wattasids", "Idrisids",
           "Sa'dids", "Sadids", "Filali", "Alawi"]
MOROCCAN_PLACES = re.compile(r"\b(morocco|f[aā]s|fez|sijilm[aā]s+a|marr[aā]kush|marrakesh|aghm[aā]t|sabta|ceuta|miknas|mekn[eè]s|sal[aāé]|"
                             r"tanja|tangier|rib[aā]t al-fat[hḥ]|rabat|n[uū]l lamta|t[aā]rud[aā]nt|dar[ʿ']?a|tetuan|titw[aā]n|"
                             r"m[aā]r[aā]kush|al-?[ʿ']?ud[ue]yya|tazza|taza|wadi l-?saksawa)\b", re.I)
MOROCCAN_STATES = re.compile(r"idrisid|almoravid|murabit|almohad|muwahhid|marinid|wattasid|sa['ʿ]?d(ian|id)|alawi|filali|morocco", re.I)
NS = {"n": "http://nomisma.org/nuds", "x": "http://www.w3.org/1999/xlink", "mets": "http://www.loc.gov/METS/"}
XL = "{http://www.w3.org/1999/xlink}"


def search_all(q):
    out, start = [], 0
    while True:
        data, _, _ = polite(f"{API}?{urllib.parse.urlencode({'q': q, 'start': start})}")
        feed = ET.fromstring(data)
        a = "{http://www.w3.org/2005/Atom}"
        entries = feed.findall(f"{a}entry")
        for e in entries:
            out.append((e.findtext(f"{a}id"), e.findtext(f"{a}title"), e.findtext(".//begin") or ""))
        total = int(feed.findtext("{http://a9.com/-/spec/opensearch/1.1/}totalResults") or 0)
        start += 100
        if not entries or start >= total: return out, total


def parse(xml_bytes):
    root = ET.fromstring(xml_bytes)
    def all_text(tag):
        return [(el.get(f"{XL}role") or "", (el.text or "").strip(), el.get(f"{XL}href") or "") for el in root.iter(f"{{{NS['n']}}}{tag}")]
    geo = all_text("geogname"); corp = all_text("corpname"); pers = all_text("persname")
    lic = {el.get("for"): (el.text or "", el.get(f"{XL}href")) for el in root.iter(f"{{{NS['n']}}}license")}
    imgs = [el.get(f"{XL}href") for el in root.iter("{http://www.loc.gov/METS/}FLocat")]
    title = next((el.text for el in root.iter(f"{{{NS['n']}}}title")), "")
    date = " ".join(f"{el.tag.split('}')[1]}={el.text}" for el in root.iter() if el.tag.endswith(("}date", "}fromDate", "}toDate")) and el.text)
    dept = next((el.text for el in root.iter(f"{{{NS['n']}}}department")), "")
    return {"title": title, "geognames": geo, "corpnames": corp, "persnames": pers, "license": lic, "image_files": imgs,
            "date": date, "department": dept}


def main():
    if (sys.argv[1:] or ["morocco"])[0] != "morocco": sys.exit("only 'morocco' is configured")
    sv = Saver("ans", LICENSE)
    cands = {}
    for q in QUERIES:
        rows, total = search_all(q)
        for cid, title, begin in rows: cands.setdefault(cid, (title, begin))
        print(f"{q}: {total}", flush=True)
    print("candidates", len(cands), flush=True)
    skipped = {"no-morocco-tie": 0, "tilimsan-only": 0, "blocked-organisation": 0, "fetch-error": 0, "image-not-open": 0}
    keep = []
    for cid, (title, begin) in cands.items():
        try:
            url = f"https://numismatics.org/collection/{cid}.xml"
            data, _, _ = polite(url)
            p = parse(data)
        except Exception as e:
            skipped["fetch-error"] += 1; sv.errors.append(f"{cid}: {str(e)[:120]}"); continue
        places = " | ".join(t for _, t, _ in p["geognames"])
        states = " | ".join(t for _, t, _ in p["corpnames"])
        place_hit = [t for _, t, _ in p["geognames"] if MOROCCAN_PLACES.search(t)]
        state_hit = [t for _, t, _ in p["corpnames"] if MOROCCAN_STATES.search(t)]
        title_terms = morocco_terms(p["title"] or title)
        if not (place_hit or state_hit or title_terms):
            if re.search(r"tilims[aā]n|tlemcen", places, re.I): skipped["tilimsan-only"] += 1
            else: skipped["no-morocco-tie"] += 1
            continue
        ok, why, extra = screen(p["title"] or title, f"{places} {states}")
        if not ok: skipped[why] += 1; continue
        img_lic = (p["license"].get("images") or ("", ""))
        open_img = bool(re.search(r"public domain|publicdomain|/mark|cc0|zero", f"{img_lic[0]} {img_lic[1]}", re.I))
        harvest = {"title": p["title"] or title, "date": p["date"] or begin, "object_type": "coin", "department": p["department"],
                   "matched_terms": place_hit + state_hit + title_terms, "mint_and_region": p["geognames"], "state": p["corpnames"],
                   "url": f"https://numismatics.org/collection/{cid}", "image_license": img_lic[0], "image_license_url": img_lic[1],
                   "data_license": (p["license"].get("data") or ("", ""))[0], "image_open": open_img,
                   "license": "metadata ODbL 1.0 (Open Database License)", **extra}
        sv.meta(cid, {"nuds_xml": data.decode("utf8", "replace"), "parsed": p}, harvest, url)
        if not open_img: skipped["image-not-open"] += 1; continue
        try: y = int(begin)
        except ValueError: y = 9999
        sides = [u for u in p["image_files"] if u.startswith("https://images.numismatics.org/") and u.endswith("noscale.jpg")]
        if sides: keep.append((y, cid, sides, img_lic))
    if not skipped["fetch-error"]: sv.prune()
    keep.sort()
    n = 0
    for y, cid, sides, img_lic in keep:
        for u in sides:
            if n >= MAX_IMAGES: break
            side = "obv" if ".obv." in u else "rev" if ".rev." in u else f"img{n}"
            sv.image(f"{cid}.{side}", f"{u}/full/!1500,1500/0/default.jpg", license_=f"ANS image: {img_lic[0]} ({img_lic[1]})",
                     ext=".jpg", extra={"accession": cid, "side": side})
            n += 1
    sv.report(candidates=len(cands), coins_with_open_images=len(keep), skipped=skipped)


if __name__ == "__main__":
    main()
