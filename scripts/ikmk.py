"""Münzkabinett der Staatlichen Museen zu Berlin (ikmk.smb.museum): one country's coins with reusable images.

  python3 scripts/ikmk.py morocco

robots.txt forbids the site's search pages (/*_search), so objects are found through Nomisma.org's SPARQL endpoint,
which carries the Berlin records (titles matching the country's rulers, mints and regions). For each object: the
JSON-LD and JSON-IKMK records, and the obverse and reverse images when the object page marks the images with the
Public Domain Mark 1.0 (catalogue texts are CC BY-SA 4.0). Files: images/berlin-muenzkabinett/<object id>/.
Only coins Nomisma knows are found: mostly ancient (Mauretania); Islamic Moroccan coins are not in Nomisma.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

L_NM, L_IK = RateLimiter(0.5), RateLimiter(1.0)
TITLES = {"morocco": r"Mauret|Iuba|Juba|Bocchus|Bogud|Tingi|Lixus|Banasa|Volubilis|Marokko|Zilil|Tamuda|Rusadir|Semes|Shemesh"}
Q = """PREFIX nmo: <http://nomisma.org/ontology#>
PREFIX dcterms: <http://purl.org/dc/terms/>
SELECT DISTINCT ?coin ?title WHERE { ?coin a nmo:NumismaticObject ; dcterms:title ?title .
 FILTER(CONTAINS(STR(?coin), "ikmk.smb.museum")) FILTER(REGEX(?title, "%s", "i")) } LIMIT 2000"""
PDM = "Public Domain Mark 1.0 (Münzkabinett der Staatlichen Museen zu Berlin, image files; https://creativecommons.org/publicdomain/mark/1.0/)"
TXT = "CC BY-SA 4.0 (Münzkabinett der Staatlichen Museen zu Berlin, catalogue texts and data)"


def main():
    country = sys.argv[1]; done = load_manifest()
    import urllib.parse
    url = "https://nomisma.org/query?" + urllib.parse.urlencode({"query": Q % TITLES[country]})
    res = json.loads(fetch(url, L_NM, accept="application/sparql-results+json", timeout=300)[0])
    objs = {}
    for b in res["results"]["bindings"]:
        m = re.search(r"id=(\d+)", b["coin"]["value"])
        if m: objs[m.group(1)] = b["title"]["value"]
    print(len(objs), "objects from Nomisma", flush=True)
    n_img = n_obj = no_pdm = 0
    for oid, title in sorted(objs.items()):
        base = f"images/berlin-muenzkabinett/{oid}"; page = f"https://ikmk.smb.museum/object?id={oid}&lang=en"
        try: html = fetch(page, L_IK)[0].decode("utf8", "replace")
        except Exception as e: print("ERROR page", oid, str(e)[:80], flush=True); continue
        for kind, ext in (("json_ld", "jsonld"), ("json_ext", "json")):
            rel = f"{base}/{oid}.{ext}"
            if already_have(done, rel): continue
            u = f"https://ikmk.smb.museum/object?id={oid}&download={kind}"
            try: write_file(rel, fetch(u, L_IK)[0])
            except Exception as e: print("ERROR", u, str(e)[:80], flush=True); continue
            record("berlin-muenzkabinett", oid, rel, u, TXT, {"kind": "metadata", "title": title})
        n_obj += 1
        if "publicdomain/mark/1.0" not in html:
            no_pdm += 1; continue
        for side in ("vs", "rs"):
            rel = f"{base}/{oid}_{side}.jpg"
            if already_have(done, rel): continue
            u = f"https://ikmk.smb.museum/image/{oid}/{side}_org.jpg"
            try: write_file(rel, fetch(u, L_IK, timeout=300)[0])
            except NotAnImage: print("not an image", u, flush=True); continue
            except Exception as e: print("ERROR", u, str(e)[:80], flush=True); continue
            record("berlin-muenzkabinett", f"{oid}/{side}", rel, u, PDM, {"kind": "image", "title": title,
                                                                         "side": "obverse" if side == "vs" else "reverse"})
            n_img += 1
    print(f"{n_obj} objects, {n_img} images, {no_pdm} without the Public Domain Mark", flush=True)


if __name__ == "__main__":
    main()
