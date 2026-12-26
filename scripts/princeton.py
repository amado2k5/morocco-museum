"""Princeton University Art Museum: Moroccan objects through its open API (data.artmuseum.princeton.edu, no key).

  python3 scripts/princeton.py morocco

Searches Moroccan words, reads each object record (/objects/<id>), keeps it only when its own fields tie it to Morocco
(openmuseum.morocco_terms over title, culture, geography, depicted, maker, period, terms, caption).
The museum's Image Use page: high-resolution images of works in the Public Domain "can be freely downloaded ... for
use without seeking approvals" (https://artmuseum.princeton.edu/collections/image-use-and-access). The API carries no
per-record licence flag, so an image is saved only when the work is public domain by age (made before 1900), has no
image or web-use restriction, and has an IIIF image; everything else is metadata only.
  museums/princeton/metadata/<objectid>.json, museums/princeton/images/<objectid>.jpg (max 3000 px)
"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from openmuseum import get_json, morocco_terms, screen, Saver, MAX_IMAGES

API = "https://data.artmuseum.princeton.edu"
LICENSE = ("Princeton University Art Museum open API; images of public-domain works (made before 1900) 'freely downloaded "
           "... for use without seeking approvals' (public domain); metadata as published by the museum, facts only")
QUERIES = ["morocco", "moroccan", "maroc", "fez", "tangier", "tanger", "marrakesh", "marrakech", "tetouan", "rabat", "mogador",
           "meknes", "berber", "amazigh", "atlas mountains", "rif", "almohad", "marinid", "maghreb"]


def flat(x):
    if isinstance(x, dict): return " ".join(flat(v) for v in x.values())
    if isinstance(x, list): return " ".join(flat(v) for v in x)
    return "" if x is None else str(x)


def main():
    if (sys.argv[1:] or ["morocco"])[0] != "morocco": sys.exit("only 'morocco' is configured")
    sv = Saver("princeton", LICENSE)
    ids = {}
    for q in QUERIES:
        d = get_json(f"{API}/search?{urllib.parse.urlencode({'q': q, 'size': 500})}")
        hits = d["hits"]["hits"]
        for h in hits:
            if h.get("_type") == "artobjects": ids.setdefault(str(h["_source"].get("objectid") or h["_id"]), q)
        print(f"{q}: {len(hits)}", flush=True)
    skipped = {"no-morocco-tie": 0, "blocked-organisation": 0, "prophet-depiction": 0, "fetch-error": 0, "not-public-domain-by-age": 0}
    imgs = []
    for oid in ids:
        try:
            r = get_json(f"{API}/objects/{oid}")
        except Exception as e:
            skipped["fetch-error"] += 1; sv.errors.append(f"{oid}: {str(e)[:120]}"); continue
        fields = [r.get("displaytitle"), flat(r.get("titles")), r.get("displayculture"), flat(r.get("cultures")), flat(r.get("cultureterms")),
                  flat(r.get("geography")), flat(r.get("depicted")), r.get("displayperiod"), flat(r.get("periods")), flat(r.get("terms")),
                  r.get("caption"), r.get("displaymaker") if "morocc" in (r.get("displaytitle") or "").lower() else None]
        terms = morocco_terms(*[f for f in fields if f])
        if not terms: skipped["no-morocco-tie"] += 1; continue
        title = r.get("displaytitle") or oid
        ok, why, extra = screen(title, " ".join(f for f in fields if f), r.get("classification") or "")
        if not ok: skipped[why] += 1; continue
        img = (r.get("primaryimage") or [None])[0]
        media_restr = any((m or {}).get("restrictions") for m in r.get("media") or [])
        end = r.get("dateend") or r.get("datecomputed") or 9999
        try: end = int(end)
        except (TypeError, ValueError): end = 9999
        pd = bool(img) and end < 1900 and not r.get("restrictions") and not media_restr and str(r.get("nowebuse") or "").lower() not in ("1", "true", "yes")
        harvest = {"title": title, "date": r.get("displaydate"), "object_type": r.get("classification"), "matched_terms": terms,
                   "url": f"https://artmuseum.princeton.edu/art/collection/object/{oid}", "image_url": img, "image_open": pd,
                   "license": "metadata: Princeton University Art Museum open API (facts); image: " +
                              ("public domain (work made before 1900)" if pd else "not saved"), **extra}
        sv.meta(oid, r, harvest, f"{API}/objects/{oid}")
        if pd: imgs.append((r.get("datebegin") or end, oid, img))
        elif img: skipped["not-public-domain-by-age"] += 1
    if not skipped["fetch-error"]: sv.prune()
    imgs.sort(key=lambda t: (int(t[0]) if str(t[0]).lstrip("-").isdigit() else 9999))
    for _, oid, img in imgs[:MAX_IMAGES]:
        sv.image(oid, f"{img}/full/!3000,3000/0/default.jpg", license_="Public domain (work made before 1900; Princeton University Art Museum, freely downloadable without approval)", ext=".jpg")
    sv.report(candidates=len(ids), images_public_domain=len(imgs), skipped=skipped)


if __name__ == "__main__":
    main()
