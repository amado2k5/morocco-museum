"""Epigraphic Database Heidelberg: the inscriptions of one country's Roman provinces, with their EpiDoc XML.

  python3 scripts/edh.py morocco

From the EDH open-data downloads (https://edh.ub.uni-heidelberg.de/data/download, the same daily export as GitHub
epigraphic-database-heidelberg/data), rows whose province code or modern country matches (Morocco: provinz MaT,
Mauretania Tingitana, or land ma): edh_data_text.csv, edh_data_pers.csv and edh_data_geo.csv cut to those rows,
edh_data_biblio.csv cut to the works they cite, the province outline, and the EpiDoc XML of each inscription (taken
out of the EpiDoc zip dumps). Photographs are not downloaded: EDH says photographs need separate clearance.
Files: datasets/edh/. Licence CC BY-SA 4.0.
"""
import csv, io, json, os, re, sys, tempfile, urllib.request, zipfile
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, write_file, record

csv.field_size_limit(1 << 30)
L = RateLimiter(1.0)
BASE = "https://edh.ub.uni-heidelberg.de/data/download/"
LIC = "CC BY-SA 4.0 (Epigraphic Database Heidelberg open data: 'All data can be reused under the CC BY_SA 4.0 licence')"
COUNTRIES = {"morocco": dict(provinces={"MaT"}, lands={"ma"}, province_names=["Mauretania Tingitana"])}
DUMPS = ["HD000001-HD010000", "HD010001-HD020000", "HD020001-HD030000", "HD030001-HD040000", "HD040001-HD050000",
         "HD050001-HD060000", "HD060001-HD070000", "HD070001-HD080000", "HD080001-HD082828"]


def to_temp(url, suffix):
    L.wait()
    t = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=900) as r:
        while True:
            b = r.read(8 << 20)
            if not b: break
            t.write(b)
    t.close(); return t.name


def cut(path, keep):
    out = io.StringIO(); n = 0
    with open(path, newline="", encoding="utf8", errors="replace") as f:
        rd = csv.DictReader(f); w = csv.DictWriter(out, fieldnames=rd.fieldnames, lineterminator="\n"); w.writeheader()
        for row in rd:
            if keep(row): w.writerow(row); n += 1
    return out.getvalue().encode("utf8"), n


def main():
    country = sys.argv[1]; C = COUNTRIES[country]; base = "datasets/edh"; counts = {}
    p = to_temp(BASE + "edh_data_text.csv", ".csv")
    keep = lambda r: r.get("provinz") in C["provinces"] or (r.get("land") or "").lower() in C["lands"]
    data, n = cut(p, keep); os.remove(p)
    rows = list(csv.DictReader(io.StringIO(data.decode("utf8"))))
    hd = {r["hd_nr"] for r in rows}
    geo_ids = {g for r in rows for g in (r.get("geo_id1"), r.get("geo_id2")) if g}
    lit = " ".join(r.get("literatur") or "" for r in rows)
    write_file(f"{base}/edh_data_text.csv", data); counts["edh_data_text.csv"] = n
    record("edh", "edh_data_text.csv", f"{base}/edh_data_text.csv", BASE + "edh_data_text.csv", LIC, {"kind": "dataset-file", "filtered": f"{n} inscriptions"})
    for name, k in (("edh_data_pers.csv", lambda r: r.get("hd_nr") in hd),
                    ("edh_data_geo.csv", lambda r: r.get("id") in geo_ids or r.get("provinz") in C["provinces"] or (r.get("land") or "").lower() in C["lands"])):
        p = to_temp(BASE + name, ".csv"); data, n = cut(p, k); os.remove(p)
        write_file(f"{base}/{name}", data); counts[name] = n
        record("edh", name, f"{base}/{name}", BASE + name, LIC, {"kind": "dataset-file", "filtered": f"{n} rows"})
    # bibliography: works whose short reference appears in the kept inscriptions' literature field
    p = to_temp(BASE + "edh_data_biblio.csv", ".csv")
    def bib_keep(r):
        pub, band, jahr = r.get("publikation") or "", r.get("band") or "", r.get("jahr") or ""
        ae = r.get("ae") or ""
        if ae and any(a.strip() and ("AE " + a.strip().split(";")[0].strip()) in lit for a in ae.split(";")[:3]): return True
        return bool(pub) and len(pub) > 2 and f"{pub} {band}" in lit and jahr in lit
    data, n = cut(p, bib_keep); os.remove(p)
    write_file(f"{base}/edh_data_biblio.csv", data); counts["edh_data_biblio.csv"] = n
    record("edh", "edh_data_biblio.csv", f"{base}/edh_data_biblio.csv", BASE + "edh_data_biblio.csv", LIC, {"kind": "dataset-file", "filtered": f"{n} works cited"})
    # province outline
    try:
        gj = json.loads(fetch(BASE + "roman_province_boundaries.json", L, timeout=300)[0])
        feats = [f for f in gj.get("features", []) if any(nm.lower() in json.dumps(f.get("properties", {}), ensure_ascii=False).lower()
                                                          for nm in C["province_names"])]
        write_file(f"{base}/roman_province_boundaries.json", json.dumps(dict(gj, features=feats), ensure_ascii=False).encode())
        record("edh", "roman_province_boundaries.json", f"{base}/roman_province_boundaries.json", BASE + "roman_province_boundaries.json", LIC,
               {"kind": "dataset-file", "filtered": f"{len(feats)} features"})
        counts["roman_province_boundaries.json"] = len(feats)
    except Exception as e:
        print("province outline:", str(e)[:100], flush=True)
    # EpiDoc XML of each kept inscription
    nx = 0
    for rng in DUMPS:
        lo, hi = [int(x[2:]) for x in rng.split("-")]
        if not any(lo <= int(h[2:]) <= hi for h in hd): continue
        url = BASE + f"edhEpidocDump_{rng}.zip"; zp = to_temp(url, ".zip")
        with zipfile.ZipFile(zp) as z:
            for info in z.infolist():
                m = re.search(r"(HD\d{6})\.xml$", info.filename)
                if m and m.group(1) in hd:
                    rel = f"{base}/epidoc/{m.group(1)}.xml"
                    write_file(rel, z.read(info))
                    record("edh", m.group(1), rel, f"https://edh.ub.uni-heidelberg.de/edh/inschrift/{m.group(1)}", LIC,
                           {"kind": "epidoc-xml", "from": url}); nx += 1
        os.remove(zp)
    counts["epidoc"] = nx
    write_file(f"{base}/_filter.json", json.dumps({"rule": f"provinz in {sorted(C['provinces'])} or land in {sorted(C['lands'])}",
                                                   "source": BASE, "licence": LIC, "counts": counts,
                                                   "photographs": "not downloaded (separate clearance)"}, indent=1).encode())
    record("edh", "_filter", f"{base}/_filter.json", BASE, LIC, {"kind": "metadata"})
    print(counts, flush=True)


if __name__ == "__main__":
    main()
