"""Reads the administrative units of the OpenStreetMap extract that carry the geographic code of the census, and
writes them as JSON lines into the work folder. tools/ingest/places.ts reads the result: the code is a third witness
for a unit of the census, beside its name and its count, and the unit's seat is a position for it.

  uv run --with osmium==4.4.0 python -I tools/ingest/osm_admin_export.py

What is read (read-only): $MUSEUM_RAW/places/osm/morocco-latest.osm.pbf, the extract of Geofabrik that the manifest
of the harvest records. Rights: OpenStreetMap contributors, ODbL 1.0; a record that takes a position from it names
OpenStreetMap as the source of that position.

What is written ($MUSEUM_WORK/osm/):
  - admin-units.jsonl   one line for each boundary relation with the tag `ref:MA:HCP`
  - report.json         the counts by level, and how many relations have no code

A line: `code` (the digits of the tag, without the leading zero of the region: "01.051.01.05." is "1510105"),
`ref` (the tag as written), `relation` (its id), `level` (admin_level: 4 region, 5 province or prefecture, 6 cercle,
8 commune, 9 prefecture of arrondissements, 10 arrondissement), `name`, `fr`, `ar`, `en`, `tifinagh` (name:zgh, else
name:ber, when it is written in Tifinagh letters), `wikidata`, `population` and `population_date` as the tags give
them, and `seat`: the node that the relation names as its administrative centre (role admin_centre; else the node
with the role label), with its id, its position, its name and its kind of place.

The extract is read two times: first the relations, then the nodes that they name. No geometry is built.
"""
import json, os, re, sys

import osmium

RAW = os.environ.get("MUSEUM_RAW", "/Volumes/LaCie/morocco-museum-raw")
WORK = os.environ.get("MUSEUM_WORK", "/Volumes/morocco-build/work")
EXTRACT = "places/osm/morocco-latest.osm.pbf"
TIFINAGH = re.compile(r"[\u2d30-\u2d7f]")


class Relations(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.rows, self.nodes, self.without_code = [], set(), {}

    def relation(self, r):
        tags = {tag.k: tag.v for tag in r.tags}
        if tags.get("boundary") != "administrative":
            return
        level = tags.get("admin_level", "")
        ref = tags.get("ref:MA:HCP")
        if not ref:
            self.without_code[level] = self.without_code.get(level, 0) + 1
            return
        seats = [(m.ref, m.role) for m in r.members if m.type == "n" and m.role in ("admin_centre", "label")]
        seats.sort(key=lambda s: s[1] != "admin_centre")
        self.rows.append((r.id, level, ref, tags, seats[0] if seats else None))
        if seats:
            self.nodes.add(seats[0][0])


class Nodes(osmium.SimpleHandler):
    def __init__(self, wanted):
        super().__init__()
        self.wanted, self.at = wanted, {}

    def node(self, n):
        if n.id in self.wanted:
            self.at[n.id] = (round(n.location.lat, 6), round(n.location.lon, 6), {tag.k: tag.v for tag in n.tags})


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
    src = os.path.join(RAW, EXTRACT)
    if not os.path.exists(src):
        raise SystemExit(f"osm: {src} is not there (is the harvest drive mounted, and MUSEUM_RAW set?)")
    relations = Relations()
    relations.apply_file(src)
    nodes = Nodes(relations.nodes)
    nodes.apply_file(src)
    out = os.path.join(WORK, "osm")
    os.makedirs(out, exist_ok=True)
    lines = [line(*row, nodes.at) for row in relations.rows]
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
              "without_code_by_level": dict(sorted(relations.without_code.items()))}
    with open(os.path.join(out, "report.json"), "w", encoding="utf8") as f:
        json.dump(report, f, indent=1, sort_keys=True)
        f.write("\n")
    print("osm:", json.dumps(report, sort_keys=True))


if __name__ == "__main__":
    sys.exit(main())
