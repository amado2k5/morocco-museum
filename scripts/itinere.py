"""Itiner-e (digital atlas of ancient roads): the route segments inside one country's bounding box.

  python3 scripts/itinere.py morocco

Streams the nightly NDJSON export (https://itiner-e.org/route-segments/download, one route segment per line) and keeps
every segment with at least one vertex inside the box. Files: datasets/itiner-e/route-segments-<country>.ndjson,
the same as a GeoJSON FeatureCollection, and _filter.json. Licence CC BY 4.0. Keep the certainty fields: the
research paper calls most Moroccan routes conjectural.
"""
import json, os, sys, tempfile, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, write_file, record

L = RateLimiter(1.0)
URL = "https://itiner-e.org/route-segments/download"
LIC = ("CC BY 4.0 (Itiner-e: the digital atlas of ancient roads, (c) 2024 Brughmans, Pazout, de Soto and Bjerregaard "
       "Vahlstrup, https://itiner-e.org/about)")
BOXES = {"morocco": (-17.2, 20.7, -0.9, 36.0)}   # west, south, east, north


def coords(g):
    if not g: return
    c = g.get("coordinates")
    def walk(x):
        if isinstance(x, (list, tuple)) and x and isinstance(x[0], (int, float)): yield x
        elif isinstance(x, (list, tuple)):
            for y in x: yield from walk(y)
    if g.get("type") == "GeometryCollection":
        for gg in g.get("geometries", []): yield from coords(gg)
    else: yield from walk(c)


def main():
    country = sys.argv[1]; w, s, e, n = BOXES[country]
    L.wait(); t = tempfile.NamedTemporaryFile(delete=False, suffix=".ndjson")
    with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": UA}), timeout=1800) as r:
        name = r.headers.get("Content-Disposition", "")
        while True:
            b = r.read(8 << 20)
            if not b: break
            t.write(b)
    t.close()
    kept, total = [], 0
    for line in open(t.name, encoding="utf8"):
        if not line.strip(): continue
        total += 1
        seg = json.loads(line)
        if any(w <= p[0] <= e and s <= p[1] <= n for p in coords(seg.get("geometry"))): kept.append(seg)
    os.remove(t.name)
    base = "datasets/itiner-e"
    rel = f"{base}/route-segments-{country}.ndjson"
    write_file(rel, "".join(json.dumps(k, ensure_ascii=False) + "\n" for k in kept).encode())
    record("itiner-e", f"route-segments-{country}", rel, URL, LIC, {"kind": "dataset-file", "filtered": f"{len(kept)} of {total} segments"})
    fc = {"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": k.get("geometry"),
                                                       "properties": {a: b for a, b in k.items() if a != "geometry"}} for k in kept]}
    rel = f"{base}/route-segments-{country}.geojson"
    write_file(rel, json.dumps(fc, ensure_ascii=False).encode())
    record("itiner-e", f"route-segments-{country}-geojson", rel, URL, LIC, {"kind": "dataset-file", "filtered": f"{len(kept)} segments"})
    write_file(f"{base}/_filter.json", json.dumps({"source": URL, "export": name, "bbox_wsen": [w, s, e, n], "segments_total": total,
                                                   "segments_kept": len(kept), "licence": LIC,
                                                   "static_release": "https://doi.org/10.5281/zenodo.17122148"}, indent=1).encode())
    record("itiner-e", "_filter", f"{base}/_filter.json", URL, LIC, {"kind": "metadata"})
    print(f"{len(kept)} of {total} segments kept", flush=True)


if __name__ == "__main__":
    main()
