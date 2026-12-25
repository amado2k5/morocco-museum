#!/usr/bin/env python3
"""Turn the full Wikidata entity dump (wikidata/entities/*.jsonl.gz) into one compact JSONL file.

One line per item: labels, descriptions and aliases in the museum's languages and in Amazigh,
the statements the build needs (with start and end qualifiers), sitelinks, Commons category,
image and the external identifiers that join to other sources. Usage: wikidata_compact.py
Writes index/wikidata/compact.jsonl.gz and index/wikidata/compact-summary.json.
"""
import glob, gzip, json, os, sys
from collections import Counter

ROOT = os.environ.get("MUSEUM_RAW") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ["en", "ar", "fr", "es", "ary", "zgh", "shi", "tzm", "kab", "rif", "ber", "he", "ur", "tr", "id", "de"]
ITEM_PROPS = {
    "P31": "instance_of", "P279": "subclass_of", "P17": "country", "P131": "located_in", "P276": "location",
    "P27": "citizenship", "P19": "birth_place", "P20": "death_place", "P106": "occupation", "P39": "position",
    "P53": "family", "P22": "father", "P25": "mother", "P26": "spouse", "P40": "child", "P1365": "replaces",
    "P1366": "replaced_by", "P155": "follows", "P156": "followed_by", "P361": "part_of", "P527": "has_part",
    "P140": "religion", "P1001": "jurisdiction", "P35": "head_of_state", "P6": "head_of_government",
    "P36": "capital", "P793": "significant_event", "P710": "participant", "P1344": "participant_in",
    "P607": "conflict", "P50": "author", "P170": "creator", "P84": "architect", "P149": "style",
    "P186": "material", "P195": "collection", "P1071": "made_at", "P495": "origin", "P737": "influenced_by",
    "P1066": "student_of", "P802": "student", "P69": "educated_at", "P108": "employer", "P463": "member_of",
    "P2348": "time_period", "P921": "main_subject", "P407": "language", "P103": "native_language",
    "P1412": "languages", "P172": "ethnic_group", "P97": "noble_title", "P1196": "manner_of_death",
}
TIME_PROPS = {"P569": "born", "P570": "died", "P571": "inception", "P576": "dissolved", "P580": "start",
              "P582": "end", "P585": "date", "P577": "published", "P1319": "earliest", "P1326": "latest"}
STRING_PROPS = {"P373": "commons_category", "P18": "image", "P242": "locator_map", "P94": "coat_of_arms",
                "P214": "viaf", "P244": "loc", "P268": "bnf", "P227": "gnd", "P1566": "geonames",
                "P1584": "pleiades", "P402": "osm_relation", "P1417": "britannica", "P1343_": None,
                "P2671": "google_kg", "P646": "freebase", "P8168": "factgrid", "P1006": "nta",
                "P3365": "treccani", "P10832": "wordnet", "P3911": "stw", "P2950": "nomisma",
                "P1667": "tgn", "P245": "ulan", "P1014": "aat", "P4212": "pactols", "P6766": "wof",
                "P1296": "gran_enciclopedia_catalana", "P8189": "nli_j9u", "P949": "nli_old",
                "P213": "isni", "P906": "selibr", "P691": "nkc", "P7859": "worldcat_entities"}


def tval(dv):
    v = dv.get("value", {})
    return {"time": v.get("time"), "precision": v.get("precision"),
            "calendar": "julian" if v.get("calendarmodel", "").endswith("Q1985786") else "gregorian"}


def snak_value(s):
    if s.get("snaktype") != "value":
        return None
    dv = s["datavalue"]
    t = dv["type"]
    if t == "wikibase-entityid":
        return dv["value"].get("id")
    if t == "time":
        return tval(dv)
    if t == "globecoordinate":
        return {"lat": dv["value"]["latitude"], "lon": dv["value"]["longitude"]}
    if t in ("string", "external-id"):
        return dv["value"]
    if t == "monolingualtext":
        return {"lang": dv["value"]["language"], "text": dv["value"]["text"]}
    if t == "quantity":
        return dv["value"].get("amount")
    return None


def quals(c):
    q = {}
    for p, name in (("P580", "start"), ("P582", "end"), ("P585", "date"), ("P1001", "jurisdiction"),
                    ("P1545", "ordinal"), ("P1365", "replaces"), ("P1366", "replaced_by")):
        for s in c.get("qualifiers", {}).get(p, []):
            v = snak_value(s)
            if v is not None:
                q[name] = v
    return q


def compact(e):
    out = {"id": e["id"], "modified": e.get("modified")}
    out["label"] = {l: e["labels"][l]["value"] for l in LANGS if l in e.get("labels", {})}
    out["description"] = {l: e["descriptions"][l]["value"] for l in ("en", "ar", "fr", "es") if l in e.get("descriptions", {})}
    al = {l: [a["value"] for a in e["aliases"][l]][:8] for l in ("en", "ar", "fr", "es", "zgh", "ary") if l in e.get("aliases", {})}
    if al:
        out["aliases"] = al
    cl = e.get("claims", {})
    for p, name in ITEM_PROPS.items():
        vals = []
        for c in cl.get(p, []):
            if c.get("rank") == "deprecated":
                continue
            v = snak_value(c["mainsnak"])
            if v is None:
                continue
            q = quals(c)
            vals.append({"id": v, **q} if q else v)
        if vals:
            out[name] = vals[:60]
    for p, name in TIME_PROPS.items():
        vals = [snak_value(c["mainsnak"]) for c in cl.get(p, []) if c.get("rank") != "deprecated"]
        vals = [v for v in vals if v]
        if vals:
            out[name] = vals[:3]
    co = [snak_value(c["mainsnak"]) for c in cl.get("P625", [])]
    co = [v for v in co if v]
    if co:
        out["coord"] = co[0]
    names = [snak_value(c["mainsnak"]) for p in ("P1448", "P1705", "P1559") for c in cl.get(p, [])]
    names = [v for v in names if v]
    if names:
        out["official_or_native_name"] = names[:10]
    ids = {}
    for p, name in STRING_PROPS.items():
        if not name:
            continue
        for c in cl.get(p, [])[:1]:
            v = snak_value(c["mainsnak"])
            if v is not None:
                ids[name] = v
    if ids:
        out["ids"] = ids
    sl = e.get("sitelinks", {})
    out["sitelinks"] = len(sl)
    out["wiki"] = {w[:-4]: sl[w]["title"] for w in ("enwiki", "arwiki", "frwiki", "eswiki", "arywiki", "zghwiki", "shiwiki", "kabwiki") if w in sl}
    return out


def main():
    files = sorted(glob.glob(os.path.join(ROOT, "wikidata", "entities", "*.jsonl.gz"))) + sorted(glob.glob(os.path.join(ROOT, "wikidata", "entities-extra", "*.jsonl.gz")))
    dest = os.path.join(ROOT, "index", "wikidata", "compact.jsonl.gz")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    n = 0
    lab = Counter()
    seen = set()
    with gzip.open(dest + ".part", "wt", encoding="utf-8") as w:
        for f in files:
            for line in gzip.open(f, "rt", encoding="utf-8"):
                try:
                    e = json.loads(line)
                except ValueError:
                    continue
                if e.get("id") in seen or "missing" in e:
                    continue
                seen.add(e["id"])
                c = compact(e)
                for l in c["label"]:
                    lab[l] += 1
                w.write(json.dumps(c, ensure_ascii=False) + "\n")
                n += 1
    os.replace(dest + ".part", dest)
    summ = {"items": n, "labels_by_language": dict(lab.most_common()), "source": "Wikidata (CC0), fetched by scripts/wikidata.py",
            "file": "index/wikidata/compact.jsonl.gz", "dates": "Wikidata time values kept as given, with precision and calendar (julian or gregorian)"}
    json.dump(summ, open(os.path.join(ROOT, "index", "wikidata", "compact-summary.json"), "w"), indent=1, ensure_ascii=False)
    print(json.dumps(summ, ensure_ascii=False)[:600])


if __name__ == "__main__":
    main()
