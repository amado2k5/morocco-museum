"""Minneapolis Institute of Art (Mia): Moroccan objects from its open search API (search.artsmia.org, the same
records as the CC0 artsmia/collection dump on GitHub), images for public-domain works only.

  python3 scripts/mia.py morocco

Queries: country:Morocco plus Moroccan words in any field. A record is kept only when its own fields tie it to
Morocco (country, culture, title, text...). The image is saved only when rights_type is "Public Domain", image is
"valid" and restricted is not 1; from the IIIF server (iiif.dx.artsmia.org, max 3000 px), else the 800 px rendition.
"""
import json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import open_url
from openmuseum import polite, get_json, morocco_terms, screen, Saver, year_of, MAX_IMAGES

SEARCH = "https://search.artsmia.org/"
LICENSE = "Mia: metadata CC0 1.0 (artsmia/collection); images of public-domain works 'freely with no restrictions' (collections.artsmia.org/info/open-access)"
QUERIES = ["country:Morocco", "morocco", "moroccan", "berber", "amazigh", "fez", "fes", "tangier", "marrakesh", "marrakech",
           "tetouan", "rabat", "mogador", "essaouira", "meknes", "sale", "atlas", "rif", "almohad", "marinid", "saadian", "alaouite"]
FIELDS = ("title", "country", "culture", "nationality", "continent", "description", "text", "dated", "artist", "object_name",
          "classification", "medium", "inscription", "provenance", "creditline", "style")


def reachable(url):
    import urllib.request
    try:
        open_url(urllib.request.Request(url, method="HEAD", headers={"User-Agent": "islam.museum research (https://islam.museum)"}), timeout=20)
        return True
    except PermissionError as e:
        print(e, flush=True)
        return False
    except urllib.error.HTTPError:
        return True
    except Exception:
        return False


def main():
    if (sys.argv[1:] or ["morocco"])[0] != "morocco": sys.exit("only 'morocco' is configured")
    sv = Saver("mia", LICENSE)
    recs = {}
    for q in QUERIES:
        d = get_json(f"{SEARCH}{urllib.parse.quote(q)}?size=1000")
        hits = d["hits"]["hits"]
        for h in hits: recs.setdefault(str(h["_source"].get("id") or h["_id"]), h["_source"])
        print(f"{q}: {len(hits)} of {d['hits']['total']}", flush=True)
    skipped = {"no-morocco-tie": 0, "blocked-organisation": 0, "prophet-depiction": 0, "not-public-domain-image": 0}
    imgs = []
    for rid, r in recs.items():
        vals = [str(r.get(f) or "") for f in FIELDS]
        terms = morocco_terms(*vals)
        worn = re.search(r"accessories|textile|costume|headwear|hat|cap", f"{r.get('classification')} {r.get('object_name')}", re.I)
        if worn and (r.get("country") or "") != "Morocco":   # the felt hat called a fez (Turkey, Indonesia, US textiles)
            terms = [t for t in terms if t.lower() not in ("fez", "fes")]
        if not terms: skipped["no-morocco-tie"] += 1; continue
        ok, why, extra = screen(r.get("title") or "", " ".join(vals), r.get("classification") or "")
        if not ok: skipped[why] += 1; continue
        pd = (r.get("rights_type") or "") == "Public Domain" and r.get("image") == "valid" and str(r.get("restricted") or "0") != "1"
        harvest = {"title": r.get("title"), "date": r.get("dated"), "object_type": r.get("classification"), "matched_terms": terms,
                   "url": f"https://collections.artsmia.org/art/{rid}", "rights_type": r.get("rights_type"), "image_open": pd,
                   "license": "metadata CC0 1.0" + ("; image public domain" if pd else "; image not saved (not public domain)"), **extra}
        sv.meta(rid, r, harvest, f"https://collections.artsmia.org/art/{rid}")
        if pd: imgs.append((year_of(r.get("dated")), rid))
        elif r.get("image") == "valid": skipped["not-public-domain-image"] += 1
    sv.prune()
    imgs.sort()
    iiif_up = reachable("https://iiif.dx.artsmia.org/")
    api_up = reachable("https://api.artsmia.org/images/1/large.jpg")
    print("iiif.dx.artsmia.org reachable:", iiif_up, "api.artsmia.org reachable:", api_up, flush=True)
    for _, rid in imgs[:MAX_IMAGES]:
        if iiif_up: url = f"https://iiif.dx.artsmia.org/{rid}.jpg/full/!3000,3000/0/default.jpg"
        elif api_up: url = f"https://api.artsmia.org/images/{rid}/large.jpg"
        else: break
        sv.image(rid, url, license_="Mia image of a public-domain work (rights_type: Public Domain)", ext=".jpg")
    sv.report(candidates=len(recs), images_public_domain=len(imgs), image_hosts_reachable={"iiif": iiif_up, "api": api_up}, skipped=skipped)


if __name__ == "__main__":
    main()
