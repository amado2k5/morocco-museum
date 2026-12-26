#!/usr/bin/env python3
"""nkcr = "no known copyright restrictions" without a licence (a founder decision, Egypt open point 1); withdrawn = a tombstone
for a file a harvester deleted after a re-check.
Write manifests/harvest_manifest.classified.jsonl: the manifest with every line given a license_class.
Lines that already have a known class keep it; the rest are classified from their licence text with common.license_class,
then from the source name. Run it again whenever the manifest grows; it never edits the manifest itself."""
import json, os, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import license_class, ROOT
BY_SOURCE = {"met": "cc0", "cleveland": "cc0", "smithsonian": "cc0", "aic": "cc0", "walters": "cc0", "wikidata": "cc0",
             "periodo": "cc0", "pleiades": "cc-by", "natural-earth": "pd", "osm": "odbl", "geonames": "cc-by", "frus": "us-gov",
             "pcl": "pd", "copernicus-dem": "cc-by", "esa-worldcover": "cc-by", "world-bank": "cc-by", "aco": "pd"}
src = os.path.join(ROOT, "manifests", "harvest_manifest.jsonl")
dst = os.path.join(ROOT, "manifests", "harvest_manifest.classified.jsonl")
c = collections.Counter(); how = collections.Counter()
with open(src, encoding="utf-8") as f, open(dst + ".part", "w", encoding="utf-8") as o:
    for line in f:
        try: r = json.loads(line)
        except ValueError: continue
        k = r.get("license_class")
        if k in (None, "", "unknown", "unclassified"):
            k = license_class(r.get("license") or ""); how["from-text"] += 1
            if (r.get("license") or "").strip().lower() in ("no restrictions", "no known copyright restrictions"): k = "nkcr"
            lt = (r.get("license") or "").lower()
            if k in ("unknown", None) and "publicdomain/mark" in lt: k = "pdm"
            if k in ("unknown", None) and "(facts)" in lt and "image: not saved" in lt: k = "read-only"   # facts from an API: usable as facts, the record is not copied
            if k in ("unknown", None):
                k = BY_SOURCE.get(str(r.get("source", "")).split("-")[0]) or BY_SOURCE.get(r.get("source", "")) or "unknown"; how["from-source"] += 1
            r["license_class"] = k; r["license_class_derived"] = True
        c[k] += 1; o.write(json.dumps(r, ensure_ascii=False) + "\n")
os.replace(dst + ".part", dst)
print(dict(c.most_common())); print(dict(how))
