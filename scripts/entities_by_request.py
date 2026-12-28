"""Wikidata entities that a session asked for by id.
  python3 scripts/entities_by_request.py <name of the part> Q1 Q2 ...      whole entities
  python3 scripts/entities_by_request.py <name of the part> --slim < ids    many ids: labels, descriptions and aliases in LANGS, and all claims
Writes wikidata/entities-extra/part-<name>.jsonl.gz and its line in manifests/harvest_manifest-wikidata-requests.jsonl.
Entities on the private block lists or naming a listed organisation are left out; only their count is printed."""
import os, sys
os.environ["HARVEST_MANIFEST"] = "wikidata-requests"; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gzip, io, json, re, urllib.parse
import common; common.MANIFEST = os.path.join(common.ROOT, "manifests", "harvest_manifest-wikidata-requests.jsonl")   # this folder's common.py does not read HARVEST_MANIFEST
from common import RateLimiter, fetch, record, write_file
LANGS = "en|fr|ar|es|he|zgh|mul"
PRIVATE = set(re.findall(r'"(Q\d+)"', open("/Volumes/LaCie/country-museums/private/hard-block-ids.json").read()))
sys.path.append("/Volumes/LaCie/sudan-museum-raw/scripts")
from openmuseum import BLOCKED, NOT_BLOCKED
name, ids = sys.argv[1], sys.argv[2:]; slim = "--slim" in ids
if slim: ids = sys.stdin.read().split()
if not ids: sys.exit("no ids given")
rel = f"wikidata/entities-extra/part-{name}.jsonl.gz"
if os.path.exists(os.path.join(common.ROOT, rel)): sys.exit("the part exists; choose another name")
L = RateLimiter(1); buf = io.BytesIO(); got, redirects, missing, blocked = {}, {}, [], 0
with gzip.GzipFile(fileobj=buf, mode="wb") as gz:
    for i in range(0, len(ids), 50):
        q = {"action": "wbgetentities", "ids": "|".join(ids[i:i + 50]), "format": "json", "maxlag": 5}
        if slim: q.update(props="info|labels|descriptions|aliases|claims", languages=LANGS)
        for t in range(8):
            d = json.loads(fetch("https://www.wikidata.org/w/api.php", L, timeout=120, data=urllib.parse.urlencode(q).encode())[0])
            if "entities" in d: break
            import time; time.sleep(10)
        else: sys.exit("no answer: " + str(d)[:200])
        for asked, e in d["entities"].items():
            if "missing" in e: missing.append(asked); continue
            src = (e.get("redirects") or {}).get("from")
            if src: redirects[src] = e["id"]
            words = " ".join(x["value"] for k in ("labels", "descriptions") for x in e.get(k, {}).values()) + " " + " ".join(a["value"] for v in e.get("aliases", {}).values() for a in v)
            if e["id"] in PRIVATE or asked in PRIVATE or BLOCKED.search(NOT_BLOCKED.sub(" ", words)): blocked += 1; continue
            if e["id"] in got: continue
            got[e["id"]] = (e["labels"].get("en") or e["labels"].get("mul") or {}).get("value"); gz.write((json.dumps(e, ensure_ascii=False) + "\n").encode())
write_file(rel, buf.getvalue())
record("wikidata", f"request-{name}" if slim else "|".join(got), rel, "https://www.wikidata.org/w/api.php?action=wbgetentities", "CC0 1.0 (Wikidata)", {"kind": "entities", "count": len(got)})
print(json.dumps({"asked": len(ids), "saved": len(got), "redirects": redirects, "missing": missing, "left_out": blocked, "without_english_label": sum(v is None for v in got.values())}))
