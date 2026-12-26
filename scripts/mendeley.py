"""Mendeley Data datasets (public API, no key): every file of each listed dataset whose licence is open.

  python3 scripts/mendeley.py morocco     # datasets in scripts/countries/<country>-mendeley.txt ("<id> <version> <folder name>")

datasets/mendeley/<folder>/<subfolders>/<file> plus _dataset.json (title, DOI, contributors, licence, file list).
Licences accepted: CC0, CC BY, CC BY-SA. A dataset over 2 GB in all is reported and skipped.
robots.txt disallows /api/ (not used); /public-api/ and /public-files/ are allowed.
"""
import json, os, re, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, open_url, load_manifest, already_have, write_file, record, IMAGE_EXT, MAGIC, NotAnImage

L = RateLimiter(1.0)
API = "https://data.mendeley.com/public-api/datasets"
MAX = 2 * 1024 ** 3
OK = re.compile(r"^CC (0|BY|BY-SA)\b", re.I)


def get(url):
    return json.loads(fetch(url, L, accept="application/json")[0])


def stream(url, rel, tries=4):
    path = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    for t in range(tries):
        try:
            L.wait()
            with open_url(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=900) as r, open(path + ".part", "wb") as out:
                while True:
                    b = r.read(8 << 20)
                    if not b: break
                    out.write(b)
            if rel.lower().endswith(IMAGE_EXT):
                with open(path + ".part", "rb") as f:
                    if not f.read(16).startswith(MAGIC): os.remove(path + ".part"); raise NotAnImage("not an image: " + rel)
            os.replace(path + ".part", path); return
        except NotAnImage: raise
        except PermissionError: raise
        except Exception as e:
            print("retry", rel, str(e)[:80], flush=True); time.sleep(20 * (t + 1))
    raise RuntimeError("gave up " + url)


def safe(name):
    return re.sub(r'[<>:"|?*\\/\x00-\x1f]', "_", name).strip(" .") or "_"


def main():
    done = load_manifest()
    lst = os.path.join(os.path.dirname(__file__), "countries", f"{sys.argv[1]}-mendeley.txt")
    for line in open(lst):
        if not line.strip() or line.startswith("#"): continue
        did, ver, name = line.split()[:3]
        try:
            ds = get(f"{API}/{did}?version={ver}")
        except Exception as e:
            print("ERROR dataset", did, str(e)[:100], flush=True); continue
        lic = (ds.get("data_licence") or {}); short = lic.get("short_name", "")
        if not OK.match(short):
            print("SKIP licence", did, name, short, flush=True); continue
        folders = {}
        try: folders = {f["id"]: f for f in get(f"{API}/{did}/folders/{ver}")}
        except Exception: pass
        def path_of(fid):
            parts = []
            while fid in folders:
                parts.append(safe(folders[fid]["name"])); fid = folders[fid].get("parent_id")
            return "/".join(reversed(parts))
        files = []
        for fid in ["root"] + list(folders):
            try: lst_ = get(f"{API}/{did}/files?folder_id={fid}&version={ver}")
            except Exception as e: print("ERROR files", did, fid, str(e)[:80], flush=True); continue
            for f in lst_:
                files.append(dict(folder=("" if fid == "root" else path_of(fid)), filename=f["filename"], size=f.get("size", 0),
                                  sha256=(f.get("content_details") or {}).get("sha256_hash"),
                                  url=(f.get("content_details") or {}).get("download_url")))
        total = sum(f["size"] or 0 for f in files)
        base = f"datasets/mendeley/{name}"
        meta = {"id": did, "version": ver, "doi": (ds.get("doi") or {}).get("id"), "title": ds.get("name"),
                "contributors": [f"{c.get('first_name', '')} {c.get('last_name', '')}".strip() for c in ds.get("contributors", [])],
                "institutions": [i.get("name") for i in ds.get("institutions", [])], "publish_date": ds.get("publish_date"),
                "licence": {"short_name": short, "url": lic.get("url"), "full_name": lic.get("full_name")},
                "url": f"https://data.mendeley.com/datasets/{did}/{ver}", "description": ds.get("description"),
                "related_links": ds.get("related_links"), "total_bytes": total, "files": files}
        if total > MAX:
            print(f"SKIP size {did} {name}: {total / 1e9:.2f} GB over the 2 GB limit", flush=True)
            meta["skipped"] = f"{total} bytes, over the 2 GB limit"
            write_file(base + "/_dataset.json", json.dumps(meta, ensure_ascii=False, indent=1).encode())
            continue
        write_file(base + "/_dataset.json", json.dumps(meta, ensure_ascii=False, indent=1).encode())
        licence = f"{short} ({lic.get('url')}; Mendeley Data {did} v{ver}, DOI {meta['doi']})"
        if not already_have(done, base + "/_dataset.json"):
            record("mendeley", did, base + "/_dataset.json", meta["url"], licence, {"kind": "metadata", "title": (ds.get("name") or "")[:200]})
        n = 0
        for f in files:
            if not f["url"]: continue
            rel = "/".join(x for x in (base, f["folder"], safe(f["filename"])) if x)
            if already_have(done, rel): continue
            try: stream(f["url"], rel)
            except Exception as e: print("ERROR file", did, f["filename"], str(e)[:80], flush=True); continue
            record("mendeley", f"{did}/{f['folder']}/{f['filename']}".replace("//", "/"), rel, f["url"], licence,
                   {"kind": "dataset-file", "title": (ds.get("name") or "")[:200]})
            n += 1
        print(f"{name}: {n} files, {total / 1e6:.1f} MB ({short})", flush=True)


if __name__ == "__main__":
    main()
