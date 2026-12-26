"""ICGC Cartoteca digital (Institut Cartogràfic i Geològic de Catalunya): one country's maps, full size, through IIIF.

  python3 scripts/icgc.py morocco

The collection manifest of 'africa' lists every item (robots.txt forbids the site search, not IIIF). Each item
manifest is read; an item is kept when its 'Area geogràfica' (or, failing that, its title) names the country and its
'Drets' field is the Public Domain Mark, CC0, CC BY or CC BY-SA. Every canvas image is then saved at full size.
Files: maps/icgc/<item>/manifest.json, <nn>-<image id>.jpg and _item.json.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

L = RateLimiter(1.0)
COLL = "https://cartotecadigital.icgc.cat/iiif/2/{c}/manifest.json"
COUNTRIES = {"morocco": dict(collections=["africa"], area=r"Marroc|Marruecos|Maroc",
                             title=r"(?i)marr?o[cq]|marruec|maroca|fezz?ae?\b|\bfez\b|f[eè]s\b|tetu[aá]n|tanger|t[aá]nger|melilla|ceuta|larache|mogador|su[iï]rah|casablanca|imperi del marroc")}
OPEN = re.compile(r"publicdomain/mark|publicdomain/zero|licenses/by/|licenses/by-sa/", re.I)


def meta_of(m):
    return {x.get("label"): x.get("value") for x in m.get("metadata", [])}


def main():
    C = COUNTRIES[sys.argv[1]]; done = load_manifest(); kept = skipped = imgs = 0; size = 0
    for coll in C["collections"]:
        cm = json.loads(fetch(COLL.format(c=coll), L)[0])
        for it in cm.get("manifests", []):
            murl = it["@id"].replace("http://", "https://")
            try: man_bytes = fetch(murl, L)[0]; man = json.loads(man_bytes)
            except Exception as e: print("ERROR manifest", murl, str(e)[:80], flush=True); continue
            md = meta_of(man); area = str(md.get("Area geogràfica") or "")
            if not (re.search(C["area"], area) or (not area and re.search(C["title"], str(man.get("label"))))): continue
            rights = str(md.get("Drets") or "")
            iid = murl.rstrip("/").split("/")[-2].replace(":", "-")
            if not OPEN.search(rights):
                print("SKIP rights", iid, rights[:80], str(man.get("label"))[:60], flush=True); skipped += 1; continue
            base = f"maps/icgc/{iid}"
            name = ("Public Domain Mark 1.0" if "publicdomain/mark" in rights else "CC0 1.0" if "publicdomain/zero" in rights
                    else "CC BY-SA" if "by-sa" in rights else "CC BY")
            lic = f"{name} ({rights}; ICGC Cartoteca digital, field Drets; {md.get('Registre', '')})"
            write_file(f"{base}/manifest.json", man_bytes)
            if not already_have(done, f"{base}/manifest.json"):
                record("icgc", iid, f"{base}/manifest.json", murl, lic, {"kind": "iiif-manifest", "title": str(man.get("label"))[:200]})
            canv = man.get("sequences", [{}])[0].get("canvases", [])
            for i, c in enumerate(canv, 1):
                svc = c["images"][0]["resource"].get("service", {}).get("@id")
                if not svc: continue
                rel = f"{base}/{i:02d}-{svc.rsplit('/', 1)[-1].replace(':', '-')}.jpg"
                if already_have(done, rel): continue
                url = f"{svc}/full/full/0/default.jpg"
                try: data = fetch(url, L, timeout=900)[0]; write_file(rel, data)
                except NotAnImage: print("not an image", url, flush=True); continue
                except Exception as e: print("ERROR", url, str(e)[:80], flush=True); continue
                record("icgc", f"{iid}/{i}", rel, url, lic, {"kind": "map-image", "title": str(man.get("label"))[:200],
                                                           "width": c.get("width"), "height": c.get("height")})
                imgs += 1; size += len(data)
            write_file(f"{base}/_item.json", json.dumps({"label": man.get("label"), "manifest": murl, "metadata": md,
                                                         "canvases": len(canv)}, ensure_ascii=False, indent=1).encode())
            kept += 1
            print(f"kept {iid}: {str(man.get('label'))[:70]} ({len(canv)} images)", flush=True)
    print(f"{kept} maps kept, {skipped} skipped for rights, {imgs} images, {size / 1e9:.2f} GB", flush=True)


if __name__ == "__main__":
    main()
