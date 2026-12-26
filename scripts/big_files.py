"""Large files (over ~500 MB, such as 3D-scan archives) listed in scripts/countries/<list>.json as
[source, source_id, url, local path, licence]: fetched with curl straight to disk, resumable, then recorded in the
manifest. files.py holds a whole file in memory, which is fine for small files only.

  python3 scripts/big_files.py egypt-r6-big
"""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, allowed, load_manifest, already_have, record

AGENT = "islam.museum research (https://islam.museum)"


def download(url, part):
    """curl into `part`, resumable. Asks the guard before every hop; curl itself follows no redirect."""
    for _ in range(10):
        no = allowed(url, ua=AGENT)
        if no: raise PermissionError(f"{no}: {url}")
        hop = subprocess.run(["curl", "-s", "-r", "0-0", "-o", os.devnull, "-w", "%{redirect_url}", "-A", AGENT, url],
                             capture_output=True, text=True).stdout.strip()
        if not hop: break
        url = hop
    else:
        raise PermissionError(f"too many redirects: {url}")
    return subprocess.run(["curl", "-sfL", "--max-redirs", "0", "-C", "-", "--retry", "3", "-A", AGENT, "-o", part, url])

done = load_manifest()
for source, sid, url, rel, lic in json.load(open(os.path.join(os.path.dirname(__file__), "countries", f"{sys.argv[1]}.json"))):
    if already_have(done, rel):
        print("kept", rel); continue
    path = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    part = path + ".part"
    ok, why = False, ""
    for attempt in range(4):
        try: r = download(url, part)
        except PermissionError as e: why = str(e); break
        if r.returncode == 0: ok = True; break
        why = f"curl exit {r.returncode}"; time.sleep(30)
    if not ok:
        print(f"ERROR {rel}: {why}", flush=True); continue
    os.replace(part, path)
    record(source, sid, rel, url, lic, {"kind": "file"})
    print(f"saved {rel} ({os.path.getsize(path):,} bytes)", flush=True)
    time.sleep(1)
