"""Hugging Face datasets (no token): every file of each listed public, ungated dataset whose card licence is open.

  python3 scripts/huggingface.py morocco   # repos in scripts/countries/<country>-huggingface.txt ("<owner/name> <folder name>")

datasets/huggingface/<folder>/<file> plus _dataset.json (the API record: card data, licence, files, commit sha).
Licences accepted: cc0-1.0, cc-by-*, cc-by-sa-*. Gated or private repositories are skipped (they need an account).
A dataset over 2 GB in all is reported and skipped.
"""
import json, os, re, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, open_url, load_manifest, already_have, write_file, record

L = RateLimiter(1.0)
OK = re.compile(r"^(cc0-1\.0|cc-by-[0-9.]+|cc-by-sa-[0-9.]+)$")
MAX = 2 * 1024 ** 3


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
            os.replace(path + ".part", path); return
        except PermissionError: raise
        except Exception as e:
            print("retry", rel, str(e)[:80], flush=True); time.sleep(20 * (t + 1))
    raise RuntimeError("gave up " + url)


def main():
    done = load_manifest()
    for line in open(os.path.join(os.path.dirname(__file__), "countries", f"{sys.argv[1]}-huggingface.txt")):
        if not line.strip() or line.startswith("#"): continue
        repo, name = line.split()[:2]
        try: d = json.loads(fetch(f"https://huggingface.co/api/datasets/{repo}?blobs=true", L)[0])
        except Exception as e: print("ERROR", repo, str(e)[:100], flush=True); continue
        lic = str((d.get("cardData") or {}).get("license") or "")
        if d.get("gated") or d.get("private"):
            print("SKIP needs an account", repo, flush=True); continue
        if not OK.match(lic):
            print("SKIP licence", repo, lic, flush=True); continue
        files = [s for s in d.get("siblings", []) if s["rfilename"] != ".gitattributes"]
        total = sum(s.get("size") or 0 for s in files); base = f"datasets/huggingface/{name}"
        meta = {"repo": repo, "url": f"https://huggingface.co/datasets/{repo}", "sha": d.get("sha"), "license": lic,
                "lastModified": d.get("lastModified"), "cardData": d.get("cardData"), "total_bytes": total,
                "files": [{"path": s["rfilename"], "size": s.get("size")} for s in files]}
        if total > MAX:
            meta["skipped"] = "over the 2 GB limit"; write_file(base + "/_dataset.json", json.dumps(meta, ensure_ascii=False, indent=1).encode())
            print("SKIP size", repo, total, flush=True); continue
        write_file(base + "/_dataset.json", json.dumps(meta, ensure_ascii=False, indent=1).encode())
        licence = f"{lic} (Hugging Face dataset card of {repo}, revision {d.get('sha')})"
        if not already_have(done, base + "/_dataset.json"):
            record("huggingface", repo, base + "/_dataset.json", meta["url"], licence, {"kind": "metadata"})
        n = 0
        for s in files:
            rel = f"{base}/{s['rfilename']}"
            if already_have(done, rel): continue
            url = f"https://huggingface.co/datasets/{repo}/resolve/{d.get('sha')}/{urllib.parse.quote(s['rfilename'])}"
            try: stream(url, rel)
            except Exception as e: print("ERROR file", repo, s["rfilename"], str(e)[:80], flush=True); continue
            record("huggingface", f"{repo}/{s['rfilename']}", rel, url, licence, {"kind": "dataset-file"})
            n += 1
        print(f"{name}: {n} files, {total / 1e6:.1f} MB ({lic})", flush=True)


if __name__ == "__main__":
    main()
