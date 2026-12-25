"""USGS earthquake event pages and products (public domain) for chosen events.

  python3 scripts/usgs.py morocco

For each event: the event GeoJSON (with every product version listed) from the FDSN event service, then every file
of every public product (ShakeMap, PAGER, DYFI, finite fault, moment tensor, ground failure, origin, phase data,
impact text). 'internal-*' and 'trump-*' products and files over 500 MB are skipped.
Files: modern/usgs/<event folder>/<product type>/<source>-<code>-<update time>/<path>.
Licence: USGS-authored data and products are U.S. public domain.
"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

L = RateLimiter(1.0)
EVENTS = {"morocco": [("iscgem878424", "agadir-1960-02-29"), ("us7000kufc", "al-haouz-2023-09-08")]}
LIC = ("Public domain (U.S. Geological Survey: 'USGS-authored or produced data and information are considered to be in "
       "the U.S. Public Domain', https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)")
SKIP_TYPES = ("internal-", "trump-")
MAX = 500 * 1024 * 1024


def main():
    done = load_manifest()
    for eid, folder in EVENTS[sys.argv[1]]:
        base = f"modern/usgs/{folder}"
        url = f"https://earthquake.usgs.gov/fdsnws/event/1/query?eventid={eid}&format=geojson&includesuperseded=false"
        ev = fetch(url, L)[0]; write_file(f"{base}/event.geojson", ev)
        record("usgs", eid, f"{base}/event.geojson", url, LIC, {"kind": "event"})
        d = json.loads(ev); p = d["properties"]; n = size = 0
        for ptype, prods in p.get("products", {}).items():
            if ptype.startswith(SKIP_TYPES): continue
            for pr in prods:
                contents = pr.get("contents") or {}
                if not isinstance(contents, dict): continue
                pdir = f"{base}/{ptype}/{pr.get('source')}-{pr.get('code')}-{pr.get('updateTime')}"
                for path, c in contents.items():
                    if not c.get("url") or (c.get("length") or 0) > MAX: continue
                    rel = f"{pdir}/{path.lstrip('/')}"
                    if already_have(done, rel): continue
                    try:
                        data = fetch(c["url"], L, timeout=600)[0]; write_file(rel, data)
                    except NotAnImage:
                        print("not an image", c["url"], flush=True); continue
                    except Exception as e:
                        print("ERROR", c["url"], str(e)[:80], flush=True); continue
                    record("usgs", f"{eid}/{ptype}/{pr.get('code')}/{path}", rel, c["url"], LIC,
                           {"kind": f"product:{ptype}", "event": p.get("title")}); n += 1; size += len(data)
        print(f"{folder}: {n} files, {size / 1e6:.1f} MB", flush=True)


if __name__ == "__main__":
    main()
