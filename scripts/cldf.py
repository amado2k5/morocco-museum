"""CLDF datasets (WALS, ASJP, Grambank, Glottolog, PHOIBLE) cut down to one country's languages and varieties.

  python3 scripts/cldf.py morocco

The country's languoids come from Glottolog (glottolog-cldf languages.csv, Countries contains the ISO code), with every
dialect below them; a few broad languages are left out or narrowed (COUNTRIES below). For each dataset, at the pinned
commit of its GitHub repository: the language rows of those languoids (and, for WALS, rows whose Country_ID is the
country), their value or form rows, and the small files needed to read them (metadata, parameters, codes, contributors,
README, sources). Files land in datasets/cldf/<dataset>/; _filter.json says what was kept and from which commit.
"""
import csv, io, json, os, sys, tempfile, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, write_file, record

csv.field_size_limit(1 << 30)
L = RateLimiter(1.0)
COUNTRIES = {"morocco": dict(iso="MA", drop={"stan1288"},          # Spanish (and its dialects): not a Moroccan variety here
                             narrow={"ladi1251": "haketia"})}     # Ladino: only the language node and Haketia
DATASETS = {   # name: (repo, licence, values file, extra small files)
    "glottolog": ("glottolog/glottolog-cldf", "CC BY 4.0 (Glottolog catalogue and classification; references not covered)",
                  ["values.csv", "names.csv"], ["cldf-metadata.json", "parameters.csv", "codes.csv", "README.md"]),
    "wals": ("cldf-datasets/wals", "CC BY 4.0 (WALS Online, cldf-datasets/wals)", ["values.csv", "examples.csv", "language_names.csv"],
             ["StructureDataset-metadata.json", "parameters.csv", "codes.csv", "chapters.csv", "contributors.csv", "countries.csv",
              "areas.csv", "sources.bib", "README.md"]),
    "grambank": ("grambank/grambank", "CC BY 4.0 (Grambank)", ["values.csv"],
                 ["StructureDataset-metadata.json", "parameters.csv", "codes.csv", "contributors.csv", "families.csv", "sources.bib", "README.md"]),
    "asjp": ("lexibank/asjp", "CC BY 4.0 (ASJP Database, lexibank/asjp)", ["forms.csv"],
             ["cldf-metadata.json", "parameters.csv", "sources.bib", "README.md"]),
    "phoible": ("cldf-datasets/phoible", "CC BY-SA 3.0 (PHOIBLE 2.0 data; repository cldf-datasets/phoible lists CC BY 4.0)",
                ["values.csv", "inventories.csv"],
                ["StructureDataset-metadata.json", "parameters.csv", "inventory_sources.csv", "sources.bib", "README.md"]),
}


def sha_of(repo):
    d = json.loads(fetch(f"https://api.github.com/repos/{repo}/commits/HEAD", L, accept="application/vnd.github+json")[0])
    return d["sha"]


def to_temp(url):
    """Stream a raw file to a temporary file (large CSVs never sit in memory)."""
    L.wait()
    t = tempfile.NamedTemporaryFile(delete=False, suffix=".csv")
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=900) as r:
        while True:
            b = r.read(8 << 20)
            if not b: break
            t.write(b)
    t.close(); return t.name


def filter_csv(path, keep):
    """Rows whose keep(row) is true, as CSV bytes with the original header."""
    out = io.StringIO(); n = 0
    with open(path, newline="", encoding="utf8") as f:
        rd = csv.DictReader(f); w = csv.DictWriter(out, fieldnames=rd.fieldnames, lineterminator="\n"); w.writeheader()
        for row in rd:
            if keep(row): w.writerow(row); n += 1
    return out.getvalue().encode("utf8"), n


def main():
    country = sys.argv[1]; C = COUNTRIES[country]
    shas = {k: sha_of(v[0]) for k, v in DATASETS.items()}
    # 1. the country's languoids
    gl = to_temp(f"https://raw.githubusercontent.com/glottolog/glottolog-cldf/{shas['glottolog']}/cldf/languages.csv")
    rows = list(csv.DictReader(open(gl, encoding="utf8")))
    top = {r["ID"] for r in rows if C["iso"] in (r["Countries"] or "").split(";") and r["ID"] not in C["drop"]}
    codes = set()
    for r in rows:
        anchor = r["ID"] if r["ID"] in top else (r["Language_ID"] if r["Language_ID"] in top else None)
        if not anchor: continue
        if anchor in C["narrow"] and r["ID"] != anchor and C["narrow"][anchor] not in r["Name"].lower(): continue
        codes.add(r["ID"])
    isos = {r["ISO639P3code"] for r in rows if r["ID"] in codes and r["ISO639P3code"]}
    names = {r["ID"]: r["Name"] for r in rows if r["ID"] in codes}
    os.remove(gl)
    print(len(top), "languages,", len(codes), "languoids with dialects", flush=True)
    for name, (repo, lic, value_files, extra) in DATASETS.items():
        base, raw = f"datasets/cldf/{name}", f"https://raw.githubusercontent.com/{repo}/{shas[name]}/cldf/"
        lp = to_temp(raw + "languages.csv")
        def lang_keep(r):
            return (r.get("Glottocode") in codes or r.get("ID") in codes or (r.get("Country_ID") or "") == C["iso"]
                    or (name == "glottolog" and r.get("ID") in codes))
        data, n = filter_csv(lp, lang_keep); os.remove(lp)
        ids = {row["ID"] for row in csv.DictReader(io.StringIO(data.decode("utf8")))}
        write_file(f"{base}/languages.csv", data)
        record(f"cldf-{name}", f"{repo}@{shas[name]}/languages.csv", f"{base}/languages.csv", raw + "languages.csv", lic,
               {"kind": "dataset-file", "filtered": f"{n} language rows of {country}"})
        counts = {"languages.csv": n}
        for vf in value_files:
            try: vp = to_temp(raw + vf)
            except Exception as e: print("missing", name, vf, str(e)[:60], flush=True); continue
            data, n = filter_csv(vp, lambda r: r.get("Language_ID") in ids); os.remove(vp)
            write_file(f"{base}/{vf}", data); counts[vf] = n
            record(f"cldf-{name}", f"{repo}@{shas[name]}/{vf}", f"{base}/{vf}", raw + vf, lic,
                   {"kind": "dataset-file", "filtered": f"{n} rows for the {len(ids)} languages kept"})
        for ef in extra:
            url = raw + ef if ef != "README.md" else f"https://raw.githubusercontent.com/{repo}/{shas[name]}/README.md"
            try: data = fetch(url, L, timeout=300)[0]
            except Exception as e: print("missing", name, ef, str(e)[:60], flush=True); continue
            write_file(f"{base}/{ef}", data)
            record(f"cldf-{name}", f"{repo}@{shas[name]}/{ef}", f"{base}/{ef}", url, lic, {"kind": "dataset-file"})
        meta = {"dataset": name, "repo": repo, "commit": shas[name], "licence": lic, "country": C["iso"],
                "languoids": sorted(codes), "languoid_names": names, "iso639_3": sorted(isos), "language_ids_kept": sorted(ids),
                "rows_kept": counts, "rule": "Glottolog Countries contains the country code, plus dialects below; WALS also Country_ID",
                "left_out": sorted(C["drop"]), "narrowed": C["narrow"]}
        write_file(f"{base}/_filter.json", json.dumps(meta, ensure_ascii=False, indent=1).encode())
        record(f"cldf-{name}", f"{repo}@{shas[name]}/_filter", f"{base}/_filter.json", f"https://github.com/{repo}/tree/{shas[name]}", lic,
               {"kind": "metadata"})
        print(name, counts, flush=True)


if __name__ == "__main__":
    main()
