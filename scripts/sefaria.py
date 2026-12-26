"""Sefaria texts by Moroccan authors, version by version, only where the version's own licence is open.

  python3 scripts/sefaria.py morocco

For each index title: the version list from the Sefaria API (www.sefaria.org/api/texts/versions/<title>), then each
version whose licence is Public Domain, CC0, CC-BY or CC-BY-SA from Sefaria's public bulk export bucket
(storage.googleapis.com/sefaria-export, json/<categories>/<title>/<Language>/<versionTitle>.json). The 'merged'
files are never taken (they mix differently licensed editions). Versions marked 'unknown' or NC/ND are listed in
_versions.json only. Files: texts/sefaria/<title>/<Language>/<versionTitle>.json and texts/sefaria/<title>/_versions.json.
"""
import json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import RateLimiter, fetch, load_manifest, already_have, write_file, record

L_SEF, L_GCS = RateLimiter(1.0), RateLimiter(1.0)
TITLES = {"morocco": [("Or HaChaim on Genesis", "Hayyim ibn Attar (1696-1743), born in Salé, Morocco")]}
OPEN = {"public domain": "Public Domain", "cc0": "CC0 1.0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA"}


def main():
    done = load_manifest()
    for title, why in TITLES[sys.argv[1]]:
        slug = title.replace(" ", "_")
        index = json.loads(fetch(f"https://www.sefaria.org/api/v2/raw/index/{slug}", L_SEF)[0])
        vurl = f"https://www.sefaria.org/api/texts/versions/{slug}"
        versions = json.loads(fetch(vurl, L_SEF)[0])
        prefix = "json/" + "/".join(index["categories"]) + "/" + title + "/"
        lst = f"https://storage.googleapis.com/storage/v1/b/sefaria-export/o?prefix={urllib.parse.quote(prefix)}&fields=items(name,size)"
        objects = {o["name"]: int(o["size"]) for o in json.loads(fetch(lst, L_GCS)[0]).get("items", [])}
        base = f"texts/sefaria/{title}"
        listing = []
        for v in versions:
            lang = "Hebrew" if v["language"] == "he" else "English"
            name = f"{prefix}{lang}/{v['versionTitle']}.json"
            lic = (v.get("license") or "unknown").strip()
            key = lic.lower()
            entry = {"versionTitle": v["versionTitle"], "language": v["language"], "actualLanguage": v.get("actualLanguage"),
                     "license": lic, "versionSource": v.get("versionSource"), "export_object": name if name in objects else None}
            if key not in OPEN:
                entry["kept"] = False; entry["reason"] = f"licence '{lic}' is not open (only Public Domain, CC0, CC-BY, CC-BY-SA are kept)"
            elif name not in objects:
                entry["kept"] = False; entry["reason"] = "no per-version file in the export bucket"
            else:
                rel = f"{base}/{lang}/{v['versionTitle'].strip()}.json"
                entry["kept"] = True; entry["local_path"] = rel
                if not already_have(done, rel):
                    url = "https://storage.googleapis.com/sefaria-export/" + urllib.parse.quote(name)
                    data = fetch(url, L_GCS, timeout=300)[0]
                    json.loads(data)  # must parse
                    write_file(rel, data)
                    licence = (f"{OPEN[key]} (Sefaria version licence for '{v['versionTitle']}', "
                               f"https://www.sefaria.org/{slug}?tab=versions; version source {v.get('versionSource')})")
                    record("sefaria", f"{title}|{v['language']}|{v['versionTitle']}", rel, url, licence,
                           {"kind": "text", "title": title, "author": ", ".join(index.get("authors") or []),
                            "language": v["language"], "versionTitle": v["versionTitle"], "why_morocco": why})
                    print("saved", rel, len(data), flush=True)
            listing.append(entry)
        meta = {"title": title, "why_morocco": why, "categories": index["categories"], "authors": index.get("authors"),
                "heTitle": index.get("heTitle"), "versions_api": vurl, "versions": listing,
                "note": "Facts about the versions, compiled from the Sefaria versions API; only versions with kept=true were downloaded."}
        rel = f"{base}/_versions.json"
        if already_have(done, rel): continue
        write_file(rel, json.dumps(meta, ensure_ascii=False, indent=1).encode("utf8"))
        record("sefaria", f"{title}|versions", rel, vurl,
               "CC0 1.0 (bibliographic facts compiled by islam.museum from the Sefaria versions API; no text reproduced)",
               {"kind": "metadata", "title": title})
        print(title, sum(e["kept"] for e in listing), "of", len(listing), "versions kept", flush=True)


if __name__ == "__main__":
    main()
