#!/usr/bin/env python3
"""Widen the Wikidata set after a first pass (CC0). The first pass keys on the modern country, so ancient and
early-Islamic people and things that are not tagged with it are missing (Juba II, Kusayla, Dihya, the Barghawata).

Adds:
 A. items that point at any historical state or dynasty in index/must-not-miss/states-and-dynasties.json
    (citizenship, jurisdiction, part of, period, country, origin, participant in, conflict, family, owned by,
    position held whose jurisdiction is one of them);
 B. one hop out from every ruler and from the 1,500 most-linked people (parents, spouses, children, predecessors,
    successors, events, battles, teachers, students, works);
 C. the checklist items in index/must-not-miss/gemini-coverage-checklist.jsonl: their given Q-ids when the fetched
    label agrees with the name, otherwise a Wikidata name search (top hit, flagged "needs_check").
Writes wikidata/queries-extra/*.json, wikidata/ids-extra.txt and wikidata/entities-extra/part-NNNNN.jsonl.gz.
  python3 scripts/wikidata_extra.py morocco
"""
import gzip, io, json, os, re, sys, unicodedata, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, RateLimiter, fetch, load_manifest, already_have, write_file, record
from wikidata import sparql, qids, API, LICENSE, api_limiter

PROPS_A = ["P27", "P1001", "P361", "P2348", "P17", "P495", "P1344", "P607", "P53", "P127", "P749", "P1376", "P131", "P276", "P710"]
HOP = ["father", "mother", "spouse", "child", "replaces", "replaced_by", "follows", "followed_by", "significant_event",
       "participant_in", "conflict", "student_of", "student", "position", "family", "birth_place", "death_place",
       "influenced_by", "member_of", "educated_at"]


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9 ]", "", re.sub(r"\(.*?\)", "", s)).strip()


def main():
    country = sys.argv[1]
    have = set(open(os.path.join(ROOT, "wikidata", "ids.txt")).read().split())
    states = [r["id"] for r in json.load(open(os.path.join(ROOT, "index", "must-not-miss", "states-and-dynasties.json")))]
    states = [s for s in states if s not in ("Q1028",)]
    new = set()
    # A
    vals = " ".join("wd:" + s for s in states)
    for p in PROPS_A:
        rel = f"wikidata/queries-extra/{p}.json"
        path = os.path.join(ROOT, rel)
        if os.path.exists(path):
            ids = json.load(open(path))["ids"]
        else:
            q = f"SELECT DISTINCT ?i WHERE {{ VALUES ?s {{ {vals} }} ?i wdt:{p} ?s }}"
            try:
                ids = qids(sparql(q))
            except Exception as e:
                print(p, "FAILED", str(e)[:100], flush=True); continue
            write_file(rel, json.dumps({"query": q, "ids": ids}).encode())
        print("A", p, len(ids), "new", len(set(ids) - have), flush=True)
        new |= set(ids)
    rel = "wikidata/queries-extra/office_holders.json"
    if not os.path.exists(os.path.join(ROOT, rel)):
        q = f"SELECT DISTINCT ?i WHERE {{ VALUES ?s {{ {vals} }} ?pos wdt:P1001 ?s . ?i wdt:P39 ?pos }}"
        ids = qids(sparql(q)); write_file(rel, json.dumps({"query": q, "ids": ids}).encode())
    ids = json.load(open(os.path.join(ROOT, rel)))["ids"]; new |= set(ids); print("A office holders", len(ids), flush=True)
    # B
    comp = {}
    for line in gzip.open(os.path.join(ROOT, "index", "wikidata", "compact.jsonl.gz"), "rt", encoding="utf-8"):
        e = json.loads(line); comp[e["id"]] = e
    rul = json.load(open(os.path.join(ROOT, "index", "must-not-miss", "rulers-by-state.json")))
    seeds = {r["id"] for v in rul.values() for r in v["rulers"]}
    seeds |= {r["id"] for r in json.load(open(os.path.join(ROOT, "index", "must-not-miss", "people-top-1500.json")))}
    hop = set()
    for s in seeds:
        for k in HOP:
            for v in comp.get(s, {}).get(k, []):
                v = v["id"] if isinstance(v, dict) else v
                if isinstance(v, str) and v.startswith("Q"):
                    hop.add(v)
    print("B hop", len(hop), "new", len(hop - have), flush=True)
    new |= hop
    # C
    chk = [json.loads(l) for l in open(os.path.join(ROOT, "index", "must-not-miss", "gemini-coverage-checklist.jsonl")) if l.strip().startswith("{")]
    given = [r["wikidata"] for r in chk if r.get("wikidata")]
    labels = {}
    for m in range(0, len(given), 50):
        data, _, _ = fetch(API, api_limiter, timeout=120, data=urllib.parse.urlencode(
            {"action": "wbgetentities", "ids": "|".join(given[m:m + 50]), "props": "labels|aliases", "languages": "en|fr", "format": "json"}).encode())
        for q, e in json.loads(data).get("entities", {}).items():
            names = [x["value"] for x in e.get("labels", {}).values()] + [a["value"] for al in e.get("aliases", {}).values() for a in al]
            labels[q] = [norm(n) for n in names]
    resolved = []
    for r in chk:
        q = r.get("wikidata"); ok = False
        if q and q in labels:
            toks = set(norm(r.get("name_en")).split()) | set(norm(r.get("name_fr")).split())
            toks = {t for t in toks if len(t) > 3}
            ok = any(toks & set(n.split()) for n in labels[q])
        if ok:
            resolved.append({**r, "qid": q, "how": "given-and-label-agrees"}); new.add(q); continue
        name = re.sub(r"\(.*?\)", "", r.get("name_en") or "").strip()
        try:
            data, _, _ = fetch(API + "?" + urllib.parse.urlencode({"action": "wbsearchentities", "search": name, "language": "en", "limit": 3, "format": "json"}), api_limiter, timeout=60)
            hits = json.loads(data).get("search", [])
        except Exception:
            hits = []
        if hits:
            h = hits[0]
            resolved.append({**r, "qid": h["id"], "how": "name-search-top-hit", "needs_check": True, "hit_label": h.get("label"), "hit_description": h.get("description")})
            new.add(h["id"])
        else:
            resolved.append({**r, "qid": None, "how": "not-found"})
    json.dump(resolved, open(os.path.join(ROOT, "index", "must-not-miss", "gemini-coverage-checklist-resolved.json"), "w"), ensure_ascii=False, indent=1)
    print("C resolved", sum(1 for r in resolved if r["qid"]), "of", len(resolved), flush=True)
    ids = sorted(new - have, key=lambda q: int(q[1:]))
    write_file("wikidata/ids-extra.txt", ("\n".join(ids) + "\n").encode())
    print("extra items to fetch", len(ids), flush=True)
    done = load_manifest(); PART = 500
    for n in range(0, len(ids), PART):
        rel = f"wikidata/entities-extra/part-{n // PART:05d}.jsonl.gz"
        if already_have(done, rel): continue
        buf = io.BytesIO()
        with gzip.GzipFile(fileobj=buf, mode="wb") as gz:
            for m in range(n, min(n + PART, len(ids)), 50):
                data, _, _ = fetch(API, api_limiter, timeout=120, data=urllib.parse.urlencode(
                    {"action": "wbgetentities", "ids": "|".join(ids[m:m + 50]), "format": "json"}).encode())
                for e in json.loads(data).get("entities", {}).values():
                    if "missing" not in e:
                        gz.write((json.dumps(e, ensure_ascii=False) + "\n").encode())
        write_file(rel, buf.getvalue())
        record("wikidata", f"extra {ids[n]}..{ids[min(n + PART, len(ids)) - 1]}", rel, f"{API}?action=wbgetentities", LICENSE,
               {"kind": "entities-extra", "count": min(PART, len(ids) - n)})
        print(f"part {n // PART}: {min(n + PART, len(ids))}/{len(ids)}", flush=True)


if __name__ == "__main__":
    main()
