"""National Gallery of Art (Washington) open data, cut to one country, with its open-access images.

  python3 scripts/nga.py morocco

From GitHub NationalGalleryOfArt/opendata (pinned commit): objects whose title, inscription, provenance or keyword
terms match the country's words (objects.csv rows, their objects_terms.csv and objects_text_entries.csv rows, and their
published_images.csv rows). Then each image marked openaccess=1 (CC0) through the NGA IIIF server at up to 3,000 px
on the long side. Files: datasets/nga/*.csv and images/nga/<objectid>/<uuid>.jpg. Data CC0; open-access images CC0.
"""
import csv, io, json, os, re, sys, tempfile, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

csv.field_size_limit(1 << 30)
L, L_IMG = RateLimiter(1.0), RateLimiter(1.0)
WORDS = {"morocco": r"\bmorocc|\bmaroc|marocain|marruecos|marokko|tanger|tangier|t[aá]nger|fez\b|\bf[eè]s\b|marrakech|marrakesh|mequinez|meknes|"
                    r"tetuan|tétouan|tetouan|rabat\b|mogador|essaouira|moulay|riff?ian|\bmoors? of morocco"}
LIC = "CC0 1.0 (National Gallery of Art open data and open-access images, https://www.nga.gov/open-access-images.html)"


def to_temp(url):
    L.wait(); t = tempfile.NamedTemporaryFile(delete=False, suffix=".csv")
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=900) as r:
        while True:
            b = r.read(8 << 20)
            if not b: break
            t.write(b)
    t.close(); return t.name


def cut(path, keep):
    out = io.StringIO(); rows = []
    with open(path, newline="", encoding="utf8") as f:
        rd = csv.DictReader(f); w = csv.DictWriter(out, fieldnames=rd.fieldnames, lineterminator="\n"); w.writeheader()
        for row in rd:
            if keep(row): w.writerow(row); rows.append(row)
    return out.getvalue().encode("utf8"), rows


def main():
    country = sys.argv[1]; pat = re.compile(WORDS[country], re.I); done = load_manifest()
    sha = json.loads(fetch("https://api.github.com/repos/NationalGalleryOfArt/opendata/commits/HEAD", L, accept="application/vnd.github+json")[0])["sha"]
    raw = f"https://raw.githubusercontent.com/NationalGalleryOfArt/opendata/{sha}/data/"
    base = "datasets/nga"
    # objects matched by keyword terms
    p = to_temp(raw + "objects_terms.csv")
    term_ids = set()
    with open(p, newline="", encoding="utf8") as f:
        for r in csv.DictReader(f):
            if pat.search(r.get("term") or ""): term_ids.add(r["objectid"])
    p2 = to_temp(raw + "objects.csv")
    data, objs = cut(p2, lambda r: r["objectid"] in term_ids or pat.search(" ".join(r.get(k) or "" for k in ("title", "inscription", "provenancetext"))))
    os.remove(p2)
    ids = {r["objectid"] for r in objs}
    write_file(f"{base}/objects.csv", data)
    record("nga", f"opendata@{sha}/objects.csv", f"{base}/objects.csv", raw + "objects.csv", LIC, {"kind": "dataset-file", "filtered": f"{len(ids)} objects"})
    tdata, _ = cut(p, lambda r: r["objectid"] in ids); os.remove(p)
    write_file(f"{base}/objects_terms.csv", tdata)
    record("nga", f"opendata@{sha}/objects_terms.csv", f"{base}/objects_terms.csv", raw + "objects_terms.csv", LIC, {"kind": "dataset-file"})
    for name in ("objects_text_entries.csv", "objects_constituents.csv"):
        p = to_temp(raw + name); d, _ = cut(p, lambda r: r.get("objectid") in ids); os.remove(p)
        write_file(f"{base}/{name}", d)
        record("nga", f"opendata@{sha}/{name}", f"{base}/{name}", raw + name, LIC, {"kind": "dataset-file"})
    p = to_temp(raw + "published_images.csv"); idata, imgs = cut(p, lambda r: r.get("depictstmsobjectid") in ids); os.remove(p)
    write_file(f"{base}/published_images.csv", idata)
    record("nga", f"opendata@{sha}/published_images.csv", f"{base}/published_images.csv", raw + "published_images.csv", LIC, {"kind": "dataset-file"})
    titles = {r["objectid"]: r["title"] for r in objs}
    n = skipped = 0
    for im in imgs:
        if im.get("openaccess") != "1": skipped += 1; continue
        rel = f"images/nga/{im['depictstmsobjectid']}/{im['uuid']}.jpg"
        if already_have(done, rel): continue
        url = f"{im['iiifurl']}/full/!3000,3000/0/default.jpg"
        try:
            write_file(rel, fetch(url, L_IMG, timeout=300)[0])
        except NotAnImage as e:
            print("not an image", url, flush=True); continue
        except Exception as e:
            print("ERROR", url, str(e)[:80], flush=True); continue
        record("nga", im["uuid"], rel, url, LIC, {"kind": "image", "objectid": im["depictstmsobjectid"],
                                                  "title": titles.get(im["depictstmsobjectid"], "")[:200]}); n += 1
    print(f"{len(ids)} objects, {len(imgs)} images listed, {n} open-access images saved, {skipped} not open access", flush=True)


if __name__ == "__main__":
    main()
