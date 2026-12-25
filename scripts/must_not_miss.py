#!/usr/bin/env python3
"""Lists the build must not miss, from index/wikidata/compact.jsonl.gz:
states and dynasties tied to Morocco, their rulers (in order where Wikidata has it), and
the most-linked people, places, events, buildings and works. Writes index/must-not-miss/*.json and a README.
"""
import gzip, json, os
from collections import defaultdict

ROOT = os.environ.get("MUSEUM_RAW") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "index", "must-not-miss")
STATE_CLASSES = {"Q3024240", "Q417175", "Q1250464", "Q28171280", "Q164950", "Q48349", "Q7275", "Q6256",
                 "Q1307214", "Q133311", "Q3624078", "Q12759805", "Q20181813", "Q107390", "Q1763527",
                 "Q50068795", "Q2577883", "Q7270", "Q11514315", "Q112099", "Q2101636"}
DYNASTY = {"Q164950", "Q171541", "Q13417114", "Q8436"}
HUMAN = "Q5"
PLACE = {"Q515", "Q486972", "Q532", "Q1549591", "Q3957", "Q15284", "Q839954", "Q123705", "Q174782", "Q5084",
         "Q2154459", "Q1637706", "Q15640612", "Q20202352", "Q17305746", "Q8502", "Q4022", "Q23397", "Q34763"}
BUILDING = {"Q32815", "Q44613", "Q1081138", "Q16970", "Q23413", "Q57821", "Q33506", "Q41176", "Q13226383",
            "Q1497364", "Q160742", "Q12518", "Q839954", "Q1195942", "Q2087181", "Q11303"}
EVENT = {"Q178561", "Q188055", "Q645883", "Q124734", "Q180684", "Q1190554", "Q8465", "Q198", "Q467011",
         "Q350604", "Q3024240", "Q175331", "Q2223653", "Q13418847", "Q831663", "Q1656682", "Q131569"}
WORK = {"Q7725634", "Q571", "Q47461344", "Q87167", "Q1371849", "Q5185279", "Q3331189", "Q838948"}


def year(t):
    try:
        s = t[0]["time"]
        return int(s[:5].replace("+", "")) if s[0] == "+" else -int(s[1:5])
    except Exception:
        return None


def main():
    items = {}
    for line in gzip.open(os.path.join(ROOT, "index", "wikidata", "compact.jsonl.gz"), "rt", encoding="utf-8"):
        e = json.loads(line)
        items[e["id"]] = e
    def ids(e, k):
        return [v["id"] if isinstance(v, dict) else v for v in e.get(k, [])]
    def label(q):
        e = items.get(q)
        return (e or {}).get("label", {}).get("en") or (e or {}).get("label", {}).get("ar") or (e or {}).get("label", {}).get("fr") or q
    def row(e, extra=None):
        r = {"id": e["id"], "en": e["label"].get("en"), "ar": e["label"].get("ar"), "fr": e["label"].get("fr"),
             "zgh": e["label"].get("zgh"), "desc": e.get("description", {}).get("en"), "sitelinks": e.get("sitelinks", 0),
             "wiki_en": e.get("wiki", {}).get("en")}
        if extra:
            r.update(extra)
        return {k: v for k, v in r.items() if v not in (None, "", [])}

    states = [e for e in items.values() if set(ids(e, "instance_of")) & STATE_CLASSES and not (set(ids(e, "instance_of")) & {HUMAN})]
    dynasties = [e for e in items.values() if set(ids(e, "instance_of")) & DYNASTY]
    state_ids = {e["id"] for e in states} | {e["id"] for e in dynasties}
    # Rulers: anyone whose position has a jurisdiction in the state set, whose family is a dynasty in the set,
    # or who holds a position whose own jurisdiction or 'part of' is in the set.
    pos_of_state = defaultdict(set)
    for e in items.values():
        for j in ids(e, "jurisdiction") + ids(e, "country"):
            if j in state_ids and set(ids(e, "instance_of")) & {"Q4164871", "Q294414", "Q48352", "Q2285706", "Q83493", "Q12097", "Q116"}:
                pos_of_state[e["id"]].add(j)
    rulers = defaultdict(list)
    for e in items.values():
        if HUMAN not in ids(e, "instance_of"):
            continue
        for p in e.get("position", []):
            pid = p["id"] if isinstance(p, dict) else p
            juris = (p.get("jurisdiction") if isinstance(p, dict) else None)
            targets = set(pos_of_state.get(pid, set()))
            if juris in state_ids:
                targets.add(juris)
            if pid in ("Q14566713", "Q14566719"):
                targets.add("Q1028" if pid == "Q14566719" else "sultan-of-morocco")
            for t in targets:
                rulers[t].append(row(e, {"position": label(pid), "position_id": pid,
                                         "start": (p.get("start") or {}).get("time") if isinstance(p, dict) else None,
                                         "end": (p.get("end") or {}).get("time") if isinstance(p, dict) else None,
                                         "born": year(e.get("born", [])), "died": year(e.get("died", []))}))
        for f in ids(e, "family"):
            if f in state_ids:
                rulers["family:" + f].append(row(e, {"born": year(e.get("born", [])), "died": year(e.get("died", []))}))
    def sort_key(r):
        s = r.get("start") or ""
        return (s[0:1] != "+", s.replace("+", "").replace("-", "") if s else str(r.get("born") or 9999))
    out_states = []
    for e in sorted(states + dynasties, key=lambda e: (year(e.get("inception", [])) or year(e.get("start", [])) or 9999)):
        out_states.append(row(e, {"kind": [label(c) for c in ids(e, "instance_of")][:4],
                                  "from": year(e.get("inception", [])) or year(e.get("start", [])),
                                  "to": year(e.get("dissolved", [])) or year(e.get("end", [])),
                                  "capital": [label(c) for c in ids(e, "capital")][:4],
                                  "rulers_found": len(rulers.get(e["id"], [])) + len(rulers.get("family:" + e["id"], []))}))
    os.makedirs(OUT, exist_ok=True)
    json.dump(out_states, open(os.path.join(OUT, "states-and-dynasties.json"), "w"), ensure_ascii=False, indent=1)
    rul = {}
    for k, v in rulers.items():
        seen = {}
        for r in v:
            seen.setdefault((r["id"], r.get("position_id")), r)
        name = k if k.startswith(("family:", "sultan")) else k
        rul[name] = {"state": label(k.split(":")[-1]) if not k.startswith("sultan") else "Sultan of Morocco (position)",
                     "rulers": sorted(seen.values(), key=sort_key)}
    json.dump(rul, open(os.path.join(OUT, "rulers-by-state.json"), "w"), ensure_ascii=False, indent=1)

    def top(classes, n, extra_filter=None):
        sel = [e for e in items.values() if set(ids(e, "instance_of")) & classes and (not extra_filter or extra_filter(e))]
        sel.sort(key=lambda e: -e.get("sitelinks", 0))
        return [row(e, {"kind": [label(c) for c in ids(e, "instance_of")][:3], "coord": e.get("coord")}) for e in sel[:n]]
    people = [e for e in items.values() if HUMAN in ids(e, "instance_of")]
    people.sort(key=lambda e: -e.get("sitelinks", 0))
    lists = {
        "people-top-1500.json": [row(e, {"born": year(e.get("born", [])), "died": year(e.get("died", [])),
                                         "occupation": [label(c) for c in ids(e, "occupation")][:4]}) for e in people[:1500]],
        "places-top-1000.json": top(PLACE, 1000),
        "buildings-and-sites-top-800.json": top(BUILDING, 800),
        "events-top-800.json": top(EVENT, 800),
        "works-top-500.json": top(WORK, 500),
    }
    for f, v in lists.items():
        json.dump(v, open(os.path.join(OUT, f), "w"), ensure_ascii=False, indent=1)
    summ = {"states_and_dynasties": len(out_states), "state_keys_with_rulers": len(rul),
            "ruler_rows": sum(len(v["rulers"]) for v in rul.values()), **{f: len(v) for f, v in lists.items()}}
    json.dump(summ, open(os.path.join(OUT, "summary.json"), "w"), indent=1)
    print(summ)


if __name__ == "__main__":
    main()
