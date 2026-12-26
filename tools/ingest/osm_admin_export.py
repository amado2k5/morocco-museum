"""Reads the administrative units of OpenStreetMap that carry the geographic code of the census, and writes them as
JSON lines into the work folder. tools/ingest/places.ts reads the result: the code is a third witness for a unit of
the census, beside its name and its count, and the unit's seat is a position for it.

  python3 -I tools/ingest/osm_admin_export.py

What is read: $MUSEUM_WORK/osm/overpass-admin.json, the answer of the Overpass API that tools/ingest/osm_admin_fetch.py
keeps there (decision D64). The tool needs no network. Rights: OpenStreetMap contributors, ODbL 1.0; a record that
takes a position from it names OpenStreetMap as the source of that position.

What is written ($MUSEUM_WORK/osm/):
  - admin-units.jsonl   one line for each boundary relation with the tag `ref:MA:HCP`
  - report.json         the counts by level, and the time of the OpenStreetMap data

A line: `code` (the digits of the tag, without the leading zero of the region: "01.051.01.05." is "10510105"),
`ref` (the tag as written), `relation` (its id), `level` (admin_level: 4 region, 5 province or prefecture, 6 cercle,
8 commune, 9 prefecture of arrondissements, 10 arrondissement), `name`, `fr`, `ar`, `en`, `tifinagh` (name:zgh, else
name:ber, when it is written in Tifinagh letters), `wikidata`, `population` and `population_date` as the tags give
them, and `seat`: the node that the relation names as its administrative centre (role admin_centre; else the node
with the role label), with its id, its position, its name and its kind of place.

No geometry is built.
"""
import json, os, re, sys

WORK = os.environ.get("MUSEUM_WORK", "/Volumes/morocco-build/work")
ANSWER = os.path.join(WORK, "osm", "overpass-admin.json")
TIFINAGH = re.compile(r"[\u2d30-\u2d7f]")


def read(elements):
    """The relations with a code, each with the node that it names as its seat; and the nodes, by their id."""
    rows, nodes = [], {}
    for e in elements:
        tags = e.get("tags", {})
        if e["type"] == "node":
            nodes[e["id"]] = (round(e["lat"], 6), round(e["lon"], 6), tags)
        elif e["type"] == "relation" and tags.get("boundary") == "administrative" and tags.get("ref:MA:HCP"):
            seats = [(m["ref"], m["role"]) for m in e.get("members", []) if m["type"] == "node" and m["role"] in ("admin_centre", "label")]
            seats.sort(key=lambda s: s[1] != "admin_centre")
            rows.append((e["id"], tags.get("admin_level", ""), tags["ref:MA:HCP"], tags, seats[0] if seats else None))
    return rows, nodes


def line(rel_id, level, ref, tags, seat, nodes):
    code = re.sub(r"[^0-9]", "", ref).lstrip("0")
    tifinagh = next((tags[k] for k in ("name:zgh", "name:ber") if TIFINAGH.search(tags.get(k, ""))), None)
    out = {"code": code, "ref": ref, "relation": rel_id, "level": level}
    for key, tag in (("name", "name"), ("fr", "name:fr"), ("ar", "name:ar"), ("en", "name:en"), ("wikidata", "wikidata"),
                     ("population", "population"), ("population_date", "population:date")):
        if tags.get(tag):
            out[key] = tags[tag]
    if tifinagh:
        out["tifinagh"] = tifinagh
    if seat and seat[0] in nodes:
        lat, lon, node_tags = nodes[seat[0]]
        out["seat"] = {"node": seat[0], "role": seat[1], "lat": lat, "lon": lon,
                       **{k: node_tags[t] for k, t in (("name", "name"), ("place", "place"), ("wikidata", "wikidata")) if node_tags.get(t)}}
    return out


def main():
    if not os.path.exists(ANSWER):
        raise SystemExit(f"osm: {ANSWER} is not there. Run `python3 -I tools/ingest/osm_admin_fetch.py --fetch` first.")
    with open(ANSWER, encoding="utf8") as f:
        answer = json.load(f)
    if answer.get("remark"):
        raise SystemExit(f'osm: the answer is not complete: {answer["remark"]}')
    rows, nodes = read(answer["elements"])
    if not rows:
        raise SystemExit(f"osm: {ANSWER} holds no unit with a code")
    out = os.path.join(WORK, "osm")
    lines = [line(*row, nodes) for row in rows]
    lines.sort(key=lambda r: (r["code"], r["level"], r["relation"]))
    with open(os.path.join(out, "admin-units.jsonl"), "w", encoding="utf8") as f:
        for r in lines:
            if not r["code"]:
                raise SystemExit(f'osm: relation {r["relation"]} has the code "{r["ref"]}", which has no digit')
            f.write(json.dumps(r, ensure_ascii=False, sort_keys=True) + "\n")
    by_level = {}
    for r in lines:
        by_level[r["level"]] = by_level.get(r["level"], 0) + 1
    report = {"with_code": len(lines), "by_level": dict(sorted(by_level.items())), "with_seat": sum(1 for r in lines if "seat" in r),
              "osm_base": answer.get("osm3s", {}).get("timestamp_osm_base")}
    with open(os.path.join(out, "report.json"), "w", encoding="utf8") as f:
        json.dump(report, f, indent=1, sort_keys=True)
        f.write("\n")
    print("osm:", json.dumps(report, sort_keys=True))


if __name__ == "__main__":
    sys.exit(main())
