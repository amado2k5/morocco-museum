"""Small open-licence GitHub repositories: chosen files at a pinned commit.

  python3 scripts/github_files.py morocco

REPOS[country] lists (repo, path prefixes to keep, folder name, licence). Files land in datasets/github/<folder>/<path>,
with _repo.json (commit, licence, file list).
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch, load_manifest, already_have, write_file, record

L = RateLimiter(1.0)
REPOS = {"morocco": [
    ("open-admin-data/morocco-administrative-divisions", ["data/", "LICENSE", "README.md", "CITATION.cff"],
     "morocco-administrative-divisions", "CC BY 4.0 (data; LICENSE file of open-admin-data/morocco-administrative-divisions; build code MIT)"),
]}


def main():
    done = load_manifest()
    for repo, keep, name, lic in REPOS[sys.argv[1]]:
        sha = json.loads(fetch(f"https://api.github.com/repos/{repo}/commits/HEAD", L, accept="application/vnd.github+json")[0])["sha"]
        tree = json.loads(fetch(f"https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1", L, accept="application/vnd.github+json")[0])
        files = [t for t in tree["tree"] if t["type"] == "blob" and any(t["path"] == k or t["path"].startswith(k) for k in keep)]
        base = f"datasets/github/{name}"; n = 0
        for t in files:
            rel = f"{base}/{t['path']}"
            if already_have(done, rel): continue
            url = f"https://raw.githubusercontent.com/{repo}/{sha}/{t['path']}"
            write_file(rel, fetch(url, L, timeout=300)[0])
            record("github", f"{repo}@{sha}/{t['path']}", rel, url, lic, {"kind": "dataset-file"}); n += 1
        write_file(f"{base}/_repo.json", json.dumps({"repo": repo, "commit": sha, "licence": lic, "kept": keep,
                                                     "files": [{"path": t["path"], "size": t.get("size")} for t in files]}, indent=1).encode())
        record("github", f"{repo}@{sha}", f"{base}/_repo.json", f"https://github.com/{repo}/tree/{sha}", lic, {"kind": "metadata"})
        print(name, n, "files", flush=True)


if __name__ == "__main__":
    main()
