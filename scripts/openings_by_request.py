"""Openings of Wikipedia articles that a session asked for: python3 scripts/openings_by_request.py <name of the part> Q1 Q2 ...
Writes index/wikipedia-openings/openings-<name>.jsonl in the form of openings.jsonl, plus "wiki" and "about" (the article's own title
when the person's title leads to an article on something wider). Languages: en, fr, ar; Simple English only if none of the three has one."""
import json, os, sys, urllib.parse
os.environ["HARVEST_MANIFEST"] = "wikidata-requests"; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common; common.MANIFEST = os.path.join(common.ROOT, "manifests", "harvest_manifest-wikidata-requests.jsonl")
from common import RateLimiter, fetch, record, write_file
L = RateLimiter(1)
def api(host, **p): return json.loads(fetch(f"https://{host}/w/api.php", L, timeout=60, data=urllib.parse.urlencode({**p, "format": "json"}).encode())[0])
name, ids = sys.argv[1], sys.argv[2:]; rel = f"index/wikipedia-openings/openings-{name}.jsonl"; out = []
if not ids or os.path.exists(os.path.join(common.ROOT, rel)): sys.exit("no ids, or the part exists")
E = api("www.wikidata.org", action="wbgetentities", ids="|".join(ids), props="sitelinks")["entities"]
for i in ids:
    sl = E[i].get("sitelinks", {}); wikis = [w for w in ("en", "fr", "ar") if w + "wiki" in sl] or [w for w in ("simple",) if w + "wiki" in sl]
    for w in wikis:
        t = sl[w + "wiki"]["title"]
        x = next(iter(api(w + ".wikipedia.org", action="query", prop="extracts|revisions", rvprop="ids", exintro=1, explaintext=1, redirects=1, titles=t)["query"]["pages"].values()))
        if not x.get("extract"): continue
        r = {"id": i, "lang": "en" if w == "simple" else w, "title": x["title"], "revision": x["revisions"][0]["revid"], "text": x["extract"].strip(), "wiki": w + "wiki"}
        if x["title"] != t: r["about"] = x["title"]
        out.append(r); print(i, w, x["title"], len(r["text"]))
write_file(rel, "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in out).encode())
record("wikipedia", f"openings-{name}", rel, "https://en.wikipedia.org/w/api.php?action=query&prop=extracts", "CC BY-SA 4.0 (Wikipedia contributors; the revision stands in each line)", {"kind": "openings", "count": len(out)})
