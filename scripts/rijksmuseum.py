"""Rijksmuseum, Amsterdam: Moroccan objects through the open Linked Art search API (data.rijksmuseum.nl, no key).

  python3 scripts/rijksmuseum.py morocco

Searches title and description for Moroccan words (Dutch, English, French), fetches each object's Linked Art record
(id.rijksmuseum.nl), keeps it only when its own title or descriptions tie it to Morocco (openmuseum.morocco_terms),
and saves the image only when the record's image rights are Public Domain Mark or CC0. Metadata is CC0.
  museums/rijksmuseum/metadata/<objectnumber>.json, museums/rijksmuseum/images/<objectnumber>.jpg (max 3000 px).
"""
import json, sys, os, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from openmuseum import polite, get_json, morocco_terms, screen, Saver, year_of, MAX_IMAGES

SEARCH = "https://data.rijksmuseum.nl/search/collection"
LICENSE = "Rijksmuseum open data: metadata CC0 1.0; image Public Domain Mark 1.0 / CC0 (per record)"
TERMS = ["Marokko", "Marokkaans", "Marokkaanse", "Morocco", "Moroccan", "Maroc", "Marocain", "Tanger", "Tangier", "Fez", "Fès",
         "Mogador", "Salé", "Sale", "Tetuan", "Tetouan", "Meknes", "Mequinez", "Marrakech", "Marrakesh", "Marokkanen", "Rabat",
         "Casablanca", "Agadir", "Safi", "Saffi", "Larache", "Ceuta", "Melilla", "Mamora", "Berber", "Berbers", "Rif",
         "Muley", "Moulay", "Mulay", "Essaouira", "Mazagan", "Volubilis", "Atlasgebergte", "Sijilmasa"]


def first(x):
    return (x[0] if x else {}) if isinstance(x, list) else (x or {})


def object_number(obj):
    """The Identifier classified as an accession number (AAT 300312355), e.g. KOG-MP-1-5093; never a bare sequence number."""
    for i in obj.get("identified_by") or []:
        if not isinstance(i, dict) or i.get("type") != "Identifier": continue
        cls = json.dumps(i.get("classified_as") or [])
        if "300312355" in cls or "object number" in cls: return i.get("content")
    return None


def texts(obj):
    names, notes = [], []
    for i in obj.get("identified_by") or []:
        if isinstance(i, dict) and i.get("type") == "Name" and i.get("content"): names.append(i["content"])
    for r in obj.get("referred_to_by") or []:
        if isinstance(r, dict) and r.get("content"): notes.append(r["content"])
    return names, notes


def image_and_rights(obj):
    for s in obj.get("subject_of") or []:
        for d in s.get("digitally_carried_by") or []:
            aps = [a.get("id", "") for a in d.get("access_point") or []]
            iiif = [a for a in aps if "iiif" in a]
            if not iiif: continue
            lic = " ".join(r.get("content", "") for r in d.get("referred_to_by") or [])
            return iiif[0], lic
    return None, ""


def recheck(sv):
    """Offline: re-run the Morocco test and the screens on every saved record, and withdraw the ones that now fail."""
    from openmuseum import ROOT
    d = os.path.join(ROOT, "museums", "rijksmuseum", "metadata"); out = {"kept": 0, "withdrawn_records": 0}
    for name in sorted(os.listdir(d)):
        if name.startswith("._") or not name.endswith(".json"): continue
        body = json.load(open(os.path.join(d, name))); obj = body["record"]
        names, notes = texts(obj)
        kind = body["_harvest"].get("object_type") or ""
        ok = bool(morocco_terms(*names, *notes)) and screen(" ".join(names), " ".join(notes), kind)[0]
        if ok: sv.kept.add(name[:-5]); out["kept"] += 1
        else: out["withdrawn_records"] += 1
    sv.prune()
    print(json.dumps({**out, "withdrawn_files": sv.counts["withdrawn_files"]}))


def main():
    if (sys.argv[1:] or ["morocco"])[0] != "morocco": sys.exit("only 'morocco' is configured")
    sv = Saver("rijksmuseum", LICENSE)
    if "--recheck" in sys.argv: return recheck(sv)
    cache = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "museums", "rijksmuseum", "candidates.json")
    ids = json.load(open(cache)) if os.path.exists(cache) else {}
    for field in (() if ids else ("title", "description")):
        for t in TERMS:
            url = f"{SEARCH}?{urllib.parse.urlencode({field: t})}"
            n = 0
            while url:
                page = get_json(url, accept="application/ld+json")
                for it in page.get("orderedItems") or []:
                    ids.setdefault(it["id"], t); n += 1
                url = (page.get("next") or {}).get("id")
            print(f"{field}={t}: {n}", flush=True)
    os.makedirs(os.path.dirname(cache), exist_ok=True); json.dump(ids, open(cache, "w"))
    print("candidates", len(ids), flush=True)
    kept, skipped = [], {"no-morocco-tie": 0, "blocked-organisation": 0, "prophet-depiction": 0, "fetch-error": 0}
    for uri in ids:
        try:
            one(uri, sv, kept, skipped)
        except Exception as e:
            skipped["fetch-error"] += 1; sv.errors.append(f"{uri}: {type(e).__name__} {str(e)[:120]}")
    finish(sv, ids, kept, skipped)


def one(uri, sv, kept, skipped):
    if True:
        obj = get_json(uri, accept="application/ld+json")
        names, notes = texts(obj)
        terms = morocco_terms(*names, *notes)
        if not terms: skipped["no-morocco-tie"] += 1; return
        objnum = object_number(obj) or uri.rsplit("/", 1)[-1]
        kind = " ".join((n.get("@value", "") if isinstance(n, dict) else str(n)) for c in obj.get("classified_as") or []
                        if isinstance(c, dict) for n in (c.get("notation") or []))
        title = names[0] if names else objnum
        ok, why, extra = screen(" ".join(names), " ".join(notes), kind)
        if not ok: skipped[why] += 1; return
        ts = first(first(obj.get("produced_by")).get("timespan"))
        date = str(first(ts.get("begin_of_the_begin")) or "") if isinstance(ts, dict) else ""
        img, lic = image_and_rights(obj)
        open_img = bool(img) and ("publicdomain/mark" in lic or "publicdomain/zero" in lic)
        harvest = {"title": title, "date": date, "object_type": kind, "matched_terms": terms, "uri": uri,
                   "image_url": img, "image_license": lic, "image_open": open_img,
                   "license": f"metadata CC0 1.0; image {lic or 'none'}", **extra}
        sv.meta(objnum, obj, harvest, uri)
        if open_img: kept.append((year_of(date[:4]), objnum, img, lic))


def finish(sv, ids, kept, skipped):
    if not skipped["fetch-error"]: sv.prune()
    kept.sort()
    for _, objnum, img, lic in kept[:MAX_IMAGES]:
        url = img.replace("/full/max/", "/full/!3000,3000/")
        name = "CC0 1.0" if "publicdomain/zero" in lic else "Public Domain Mark 1.0"
        sv.image(objnum, url, license_=f"Rijksmuseum image: {name} ({lic})", ext=".jpg", extra={"iiif": img})
    sv.report(candidates=len(ids), images_open=len(kept), skipped=skipped)


if __name__ == "__main__":
    main()
