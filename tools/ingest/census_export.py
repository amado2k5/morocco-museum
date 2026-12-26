"""Step 1 of the ingest of the administrative units. Reads the two lists that the Haut-Commissariat au Plan (HCP)
published from the census of 1 September 2024 and writes them as JSON lines into the work folder. Step 2 is
tools/ingest/places.ts, which joins them to the stored Wikidata and to the gazetteer.

  python3 -I tools/ingest/census_export.py

Only the standard library is used. Nothing on the drive is changed.

What is read (read-only, from $MUSEUM_RAW/modern/census/hcp/):
  - rgph-2024-population-legale.xlsx             the legal population of every region, province, prefecture,
                                                  cercle, commune, arrondissement and urban centre, with its
                                                  name in French and in Arabic and its geographic code
  - rgph-2024-population-menages-par-douars.xlsx  the douars of the rural communes, with their names in Arabic,
                                                  their households and their population

What is written ($MUSEUM_WORK/census/):
  - units-2024.jsonl    one line for each unit, in the order of the list
  - douars-2024.jsonl   one line for each douar
  - report.json         the counts, and the files with their SHA-256

The tool stops when the list does not have the shape that it expects: 12 regions, 75 provinces and prefectures,
1,503 communes, and sums that agree (the regions give the sum of the whole list; the communes of a province give the province).
A number of the list is never changed here.

Rights: the manifest of the harvest records the terms of hcp.ma. The figures and the names may be used again with
the credit of the HCP (CC BY 4.0); the documents themselves are not copied into the repository.

The geographic code. `R` is the number of the region (1 to 12), so a code begins with one or two digits:
  R                      a region
  R ppp                  a province or a prefecture
  R ppp cc               a cercle (cc is not 01)
  R ppp cc nn            a commune; cc = 01 for a commune that belongs to no cercle (an urban commune); the
                         parent of such a commune is its province, the parent of the others is their cercle
  R ppp 010              a commune that is divided into arrondissements (six cities)
  R ppp 01 nn            an arrondissement of such a commune, or, in Casablanca, a prefecture of arrondissements
  <commune> d            an urban centre inside a rural commune ("dont le centre urbain de ...")
"""
import hashlib, html, json, os, re, sys, zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import manifest

WORK = os.environ.get("MUSEUM_WORK", "/Volumes/morocco-build/work")
HCP = "modern/census/hcp"
LEGAL = f"{HCP}/rgph-2024-population-legale.xlsx"
DOUARS = f"{HCP}/rgph-2024-population-menages-par-douars.xlsx"

EXPECT = {"region": 12, "province": 62, "prefecture": 13, "commune": 1503}

# The words that say what a unit is, in the order in which they are tried. The French word is followed by
# "de", "d'" or "de l'"; the Arabic word is followed by a space.
KINDS = [
    ("region", "Région", "جهة"),
    ("prefecture-of-arrondissements", "Préfecture d'arrondissements", "عمالة مقاطعات"),
    ("prefecture-of-arrondissements", "Préfecture d'arrondissement", "عمالة مقاطعة"),
    ("prefecture", "Préfecture", "عمالة"),
    ("province", "Province", "إقليم"),
    ("cercle", "Cercle", "دائرة"),
    ("commune", "Commune", "جماعة"),
    ("arrondissement", "Arrondissement", "مقاطعة"),
    ("centre", "dont le centre urbain", "تضم المركز الحضري"),
]
MILIEU = re.compile(r"\s*\(milieu (urbain|rural)\)\s*$")
ARTICLE = re.compile(r"^(?:de l'|de l’|de |d'|d’|du |des )")
NOTE = "* Données recueillies auprès de l'Administration locale"
# The population of a region and of a province in its towns and outside them, as the first tables give it.
SPLIT = {"urbain": "population_urban", "rural": "population_rural"}


def sheet_rows(path, sheet_no):
    """The rows of one sheet, each a dict from the column letter to the text of the cell."""
    z = zipfile.ZipFile(path)
    strings = []
    if "xl/sharedStrings.xml" in z.namelist():
        x = z.read("xl/sharedStrings.xml").decode("utf8")
        for si in re.findall(r"<si>(.*?)</si>", x, re.S):
            strings.append(html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", si, re.S))))
    x = z.read(f"xl/worksheets/sheet{sheet_no}.xml").decode("utf8")
    for row in re.findall(r"<row [^>]*>(.*?)</row>", x, re.S):
        cells = {}
        for attrs, body in re.findall(r"<c ([^>]*?)(?:/>|>(.*?)</c>)", row, re.S):
            ref = re.search(r'r="([A-Z]+)\d+"', attrs).group(1)
            kind = re.search(r't="(\w+)"', attrs)
            value = re.search(r"<v>(.*?)</v>", body or "", re.S)
            if value:
                cells[ref] = strings[int(value.group(1))] if kind and kind.group(1) == "s" else html.unescape(value.group(1))
        yield cells


def clean(text):
    return re.sub(r"\s+", " ", (text or "").replace("\u00a0", " ")).strip()


def split_name(fr, ar):
    """(kind, French name, Arabic name, starred) of a line of the list, or None when the line names no unit."""
    fr, ar = clean(fr), clean(ar)
    for kind, word_fr, word_ar in KINDS:
        if fr.startswith(word_fr + " "):
            name = ARTICLE.sub("", fr[len(word_fr) + 1:], count=1)
            if not ar.startswith(word_ar + " "):
                raise SystemExit(f'census: "{fr}" is a {kind}, and its Arabic name "{ar}" does not begin with "{word_ar}"')
            arabic = ar[len(word_ar) + 1:]
            starred = name.endswith("*")
            if starred != arabic.endswith("*"):
                raise SystemExit(f'census: the star of "{fr}" is not on "{ar}"')
            return kind, name.rstrip("*").strip(), arabic.rstrip("*").strip(), starred
    return None


def number(text, what):
    if text is None or not re.fullmatch(r"\d+", text):
        raise SystemExit(f"census: {what}: \"{text}\" is not a whole number")
    return int(text)


def read_units(path):
    units, by_code, order = [], {}, []
    splits = {}  # code -> {"urban": n, "rural": n}
    national = region = None
    rows = list(sheet_rows(path, 1))
    head = [clean(r.get("A")) for r in rows[:7]]
    if not any("Population légale du Royaume du Maroc" in h for h in head):
        raise SystemExit("census: the sheet is not the list of the legal population")
    for r in rows[7:]:
        fr, code = clean(r.get("A")), clean(r.get("G"))
        if not fr or fr.startswith(NOTE):
            continue
        milieu = MILIEU.search(fr)
        if fr.startswith("Ensemble du territoire national"):
            if not milieu and national is None:
                national = {k: number(r.get(c), f"{fr} {k}") for k, c in (("moroccans", "B"), ("foreigners", "C"), ("population", "D"), ("households", "E"))}
            elif milieu:
                splits.setdefault("", {})[SPLIT[milieu.group(1)]] = number(r.get("D"), fr)
            continue
        if not re.fullmatch(r"\d{1,10}", code):
            raise SystemExit(f'census: the line "{fr}" has no geographic code')
        if milieu:
            splits.setdefault(code, {})[SPLIT[milieu.group(1)]] = number(r.get("D"), fr)
            continue
        got = split_name(fr, r.get("F"))
        if got is None:
            raise SystemExit(f'census: the line "{fr}" names no kind of unit that the tool knows')
        kind, name_fr, name_ar, starred = got
        unit = {
            "code": code, "kind": kind, "fr": name_fr, "ar": name_ar,
            "moroccans": number(r.get("B"), fr), "foreigners": number(r.get("C"), fr),
            "population": number(r.get("D"), fr), "households": number(r.get("E"), fr),
        }
        if starred:
            unit["note"] = "local-administration"
        if kind == "region":
            region = code  # the provinces that follow belong to this region
        if code in by_code:
            # The list repeats the regions and the provinces in its first tables. The lines must agree.
            first = by_code[code]
            if any(first[k] != unit[k] for k in ("kind", "fr", "ar", "population")):
                raise SystemExit(f"census: the code {code} stands for two different lines: {first} and {unit}")
            continue
        if kind in ("province", "prefecture"):
            # The first table names each province under its region: the region says how the code is cut.
            if region is None or not code.startswith(region) or len(code) != len(region) + 3:
                raise SystemExit(f"census: {fr} ({code}) does not stand under its region ({region})")
            unit["parent"] = region
        by_code[code] = unit
        units.append(unit)
    if national is None:
        raise SystemExit("census: the line of the whole list is missing")

    # The parent of each unit, from the code and from the order of the list. A code begins with the code of its
    # province, which has four or five digits.
    provinces = {u["code"] for u in units if u["kind"] in ("province", "prefecture")}
    def province_of(code, name):
        found = [code[:k] for k in (4, 5) if code[:k] in provinces]
        if len(found) != 1:
            raise SystemExit(f"census: the code of {name} ({code}) begins with the code of {len(found)} provinces")
        return found[0]
    city = group = None  # the commune with arrondissements, and the prefecture of arrondissements, that the list is in
    for u in units:
        code, kind = u["code"], u["kind"]
        if kind == "region":
            u["parent"] = None
            continue
        if kind in ("province", "prefecture"):
            city = group = None
            continue
        province = province_of(code, u["fr"])
        n = len(province) - 3
        if kind == "cercle":
            if len(code) != n + 5:
                raise SystemExit(f"census: the code of the cercle {u['fr']} ({code}) has a wrong length")
            u["parent"] = province
            city = group = None
        elif kind == "commune":
            if len(code) == n + 6:  # a city with arrondissements
                if not code.endswith("010"):
                    raise SystemExit(f"census: the code of {u['fr']} ({code}) is not the code of a commune with arrondissements")
                u["parent"], u["divided"] = province, True
                city, group = code, None
            elif len(code) == n + 7:
                cercle = code[: n + 5]
                u["parent"] = cercle if by_code.get(cercle, {}).get("kind") == "cercle" else province
                if u["parent"] == province and code[n + 3: n + 5] != "01":
                    raise SystemExit(f"census: the commune {u['fr']} ({code}) names a cercle that the list does not have")
                city = group = None
            else:
                raise SystemExit(f"census: the code of the commune {u['fr']} ({code}) has a wrong length")
        elif kind == "prefecture-of-arrondissements":
            if city is None or not code.startswith(city[:-1]):
                raise SystemExit(f"census: {u['fr']} ({code}) stands under no commune with arrondissements")
            u["parent"] = city
            group = code
        elif kind == "arrondissement":
            if city is None or not code.startswith(city[:-1]):
                raise SystemExit(f"census: the arrondissement {u['fr']} ({code}) stands under no commune with arrondissements")
            u["parent"] = group or city
        elif kind == "centre":
            commune = code[:-1]
            if by_code.get(commune, {}).get("kind") != "commune":
                raise SystemExit(f"census: the urban centre {u['fr']} ({code}) stands in no commune")
            u["parent"] = commune
        if u["parent"] not in by_code:
            raise SystemExit(f"census: the parent {u['parent']} of {u['fr']} ({code}) is not in the list")
    for code, split in splits.items():
        if code and code in by_code:
            by_code[code].update(split)
    return units, by_code, national, splits.get("", {})


def check_units(units, by_code, national):
    counts = {}
    for u in units:
        counts[u["kind"]] = counts.get(u["kind"], 0) + 1
    for kind, n in EXPECT.items():
        if counts.get(kind) != n:
            raise SystemExit(f"census: the list has {counts.get(kind, 0)} units of the kind {kind}; {n} are expected")
    regions = [u for u in units if u["kind"] == "region"]
    for key in ("moroccans", "foreigners", "population", "households"):
        total = sum(u[key] for u in regions)
        if total != national[key]:
            raise SystemExit(f"census: the regions give {total} for {key}; the line of the whole list says {national[key]}")
    # The provinces of a region give the region; the communes of a province give the province. An arrondissement,
    # a prefecture of arrondissements and an urban centre are parts of a commune and are not counted again.
    def province_of(u):
        while u["kind"] not in ("province", "prefecture"):
            u = by_code[u["parent"]]
        return u["code"]
    by_region, by_province = {}, {}
    for u in units:
        if u["kind"] in ("province", "prefecture"):
            by_region[u["parent"]] = by_region.get(u["parent"], 0) + u["population"]
        if u["kind"] == "commune":
            p = province_of(u)
            by_province[p] = by_province.get(p, 0) + u["population"]
    for u in units:
        if u["kind"] == "region" and by_region.get(u["code"]) != u["population"]:
            raise SystemExit(f"census: the provinces of {u['fr']} give {by_region.get(u['code'])}; the region has {u['population']}")
        if u["kind"] in ("province", "prefecture") and by_province.get(u["code"]) != u["population"]:
            raise SystemExit(f"census: the communes of {u['fr']} give {by_province.get(u['code'])}; the list says {u['population']}")
    # The arrondissements of a commune give the commune.
    parts = {}
    for u in units:
        if u["kind"] == "arrondissement":
            top = by_code[u["parent"]]
            top = by_code[top["parent"]] if top["kind"] == "prefecture-of-arrondissements" else top
            parts[top["code"]] = parts.get(top["code"], 0) + u["population"]
    for code, total in parts.items():
        if total != by_code[code]["population"]:
            raise SystemExit(f"census: the arrondissements of {by_code[code]['fr']} give {total}; the commune has {by_code[code]['population']}")
    return counts


DOUAR_KINDS = {"دوار مجمع": "grouped", "دوار مجزأ": "split", "دوار مشتت": "scattered"}
# The head of the legend under the list ("the signs used"). The sign "X" stands in the columns that this tool does
# not read: the HCP removes the characteristics of a douar with fewer than 30 households.
LEGEND = "الرموز المستعملة:"


def read_douars(path, by_code):
    """The douars of the first sheet (the people). The second sheet has the same douars with their dwellings."""
    provinces = {u["code"][-3:]: u["code"] for u in by_code.values() if u["kind"] in ("province", "prefecture")}
    if len(provinces) != 75:
        raise SystemExit("census: two provinces share the last three digits of their code")
    out, seen, unknown = [], set(), {}
    rows = list(sheet_rows(path, 1))
    if "الرمز الجغرافي للدوار" not in (rows[1].get("A") or ""):
        raise SystemExit("census: the first sheet of the douars is not the list of the douars")
    for r in rows[4:]:
        code = clean(r.get("A"))
        if not code:
            continue
        if code == LEGEND:
            break  # the lines after it explain the sign "X" of the other columns
        if not re.fullmatch(r"\d{11,13}", code):
            raise SystemExit(f'census: "{code}" is not the code of a douar')
        code = code.zfill(13)  # ppp cc nn m ff ddd, written without its first zeros
        if code in seen:
            raise SystemExit(f"census: the douar {code} is in the list twice")
        seen.add(code)
        province = provinces.get(code[:3])
        commune = f"{province}{code[3:7]}" if province else None
        if commune not in by_code or by_code[commune]["kind"] != "commune":
            unknown[code[:7]] = unknown.get(code[:7], 0) + 1
            commune = None
        kind = clean(r.get("H"))
        if kind not in DOUAR_KINDS:
            raise SystemExit(f'census: the douar {code} has the kind "{kind}", which the tool does not know')
        out.append({
            "code": code, "commune": commune, "kind": DOUAR_KINDS[kind],
            "ar": clean(r.get("G")), "fraction_ar": clean(r.get("F")), "commune_ar": clean(r.get("E")),
            "cercle_ar": clean(r.get("D")), "province_ar": clean(r.get("C")), "region_ar": clean(r.get("B")),
            "households": number(clean(r.get("I")), f"households of {code}"), "population": number(clean(r.get("J")), f"population of {code}"),
        })
    return out, unknown


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def write_lines(path, rows):
    with open(path, "w", encoding="utf8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")


def main():
    # Both files need a live line in the manifests of the harvest (decision D75).
    taken = [manifest.live_line(p) for p in (LEGAL, DOUARS)]
    legal, douars = manifest.raw_file(LEGAL), manifest.raw_file(DOUARS)
    for path in (legal, douars):
        if not os.path.exists(path):
            raise SystemExit(f"census: {path} is not there (is the harvest drive mounted, and MUSEUM_RAW set?)")
    units, by_code, national, split = read_units(legal)
    counts = check_units(units, by_code, national)
    rows, unknown = read_douars(douars, by_code)
    out = os.path.join(WORK, "census")
    os.makedirs(out, exist_ok=True)
    write_lines(os.path.join(out, "units-2024.jsonl"), units)
    write_lines(os.path.join(out, "douars-2024.jsonl"), rows)
    report = {
        "census": "Recensement général de la population et de l'habitat 2024 (1 September 2024), Haut-Commissariat au Plan",
        "files": {LEGAL: sha256(legal), DOUARS: sha256(douars)},
        "country": {**national, **split},
        "units": counts,
        "douars": len(rows),
        "douars_with_commune": sum(1 for r in rows if r["commune"]),
        "douar_codes_without_commune": dict(sorted(unknown.items())),
    }
    with open(os.path.join(out, "report.json"), "w", encoding="utf8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    print(json.dumps({k: report[k] for k in ("units", "douars", "douars_with_commune")}, ensure_ascii=False))
    print(f"{len(unknown)} commune codes of the douar list are not communes of the legal list" if unknown else "every douar stands in a commune of the legal list")
    manifest.write_imports("census_export", taken)


if __name__ == "__main__":
    sys.exit(main())
