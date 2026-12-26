"""Asks the Overpass API of OpenStreetMap, with one query, for the administrative units that carry the geographic code
of the census (the tag `ref:MA:HCP`), and keeps the answer in the work folder. tools/ingest/osm_admin_export.py reads
the answer. Decision D64.

  python3 -I tools/ingest/osm_admin_fetch.py                    says whether an answer is there; asks nobody
  python3 -I tools/ingest/osm_admin_fetch.py --fetch            asks once; stops when an answer is already there
  python3 -I tools/ingest/osm_admin_fetch.py --fetch --again    asks for a newer state, and takes the place of the answer

The query selects by the tag alone. It names no area, so that no boundary of a country decides what is found. It asks
for the relations with their tags and members, and for the nodes that they name as seat (role admin_centre or label).

What is written:
  - $MUSEUM_WORK/osm/overpass-admin.json        the answer, byte for byte
  - $MUSEUM_WORK/osm/overpass-admin.meta.json   address, query, time, size, sha256, the time of the OSM data, licence
  - $MUSEUM_WORK/pending-manifest.jsonl         one more line with the same facts, for the manifest of the harvest

The usage policy of the API asks for few and small queries: at most three tries, with 60 seconds or more between them.
An answer that the server broke off (it says so in `remark`) is not kept.
"""
import argparse, hashlib, json, os, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import guard  # the name that the harvest sends, and the guard that every request passes

WORK = os.environ.get("MUSEUM_WORK", "/Volumes/morocco-build/work")
URL = "https://overpass-api.de/api/interpreter"
LICENCE = "ODbL 1.0, © OpenStreetMap contributors"
TRIES, WAIT = 3, 60
QUERY = """[out:json][timeout:180];
relation["boundary"="administrative"]["ref:MA:HCP"]->.units;
.units out body;
(
  node(r.units:"admin_centre");
  node(r.units:"label");
);
out body;
"""


def problem(body):
    """What is wrong with an answer, or None. A query that ran out of time still answers with the status 200."""
    try:
        answer = json.loads(body)
    except ValueError:
        return f"the answer is not JSON: {body[:200]!r}"
    if answer.get("remark"):
        return f'the server broke the query off: {answer["remark"]}'
    if not answer.get("osm3s", {}).get("timestamp_osm_base"):
        return "the answer does not state the time of its data"
    if not any(e.get("type") == "relation" for e in answer.get("elements", [])):
        return "the answer holds no relation"
    return None


def ask():
    request = urllib.request.Request(URL, data=urllib.parse.urlencode({"data": QUERY}).encode(), headers={"User-Agent": guard.UA})
    for attempt in range(1, TRIES + 1):
        wait = WAIT * attempt
        try:
            # The guard of the harvest: it refuses a closed host, and lets the row of schema/api-roads.json pass (D69).
            with guard.open_url(request, timeout=240) as r:
                body = r.read()
            wrong = problem(body)
            if not wrong:
                return body
        except urllib.error.HTTPError as e:
            wrong = f"HTTP {e.code} {e.reason}"
            if e.code != 429 and e.code < 500:
                raise SystemExit(f"osm: {URL} answers {wrong}")
            after = e.headers.get("Retry-After") or ""
            wait = max(wait, int(after) if after.isdigit() else 0)
        except PermissionError as e:
            raise SystemExit(f"osm: {e}")
        except OSError as e:
            wrong = str(e)
        print(f"osm: try {attempt} of {TRIES}: {wrong}", file=sys.stderr, flush=True)
        if attempt < TRIES:
            time.sleep(wait)
    raise SystemExit(f"osm: no answer from {URL} after {TRIES} tries")


def main():
    ap = argparse.ArgumentParser(description="The administrative units of OpenStreetMap: one query to the Overpass API, only with --fetch.")
    ap.add_argument("--fetch", action="store_true", help="ask the API")
    ap.add_argument("--again", action="store_true", help="with --fetch: ask for a newer state although an answer is there")
    args = ap.parse_args()
    if args.again and not args.fetch:
        ap.error("--again asks the API: add --fetch")
    out = os.path.join(WORK, "osm")
    path, meta_path = os.path.join(out, "overpass-admin.json"), os.path.join(out, "overpass-admin.meta.json")
    if os.path.exists(path) and not args.again:
        raise SystemExit(f"osm: {path} is there. Use --fetch --again to ask for a newer state.")
    if not args.fetch:
        raise SystemExit(f"osm: {path} is not there. Use --fetch to ask {URL} for it.")
    if not os.path.isdir(WORK):
        raise SystemExit(f"osm: the work folder {WORK} is not there (is MUSEUM_WORK set?)")
    body = ask()
    fetched = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    os.makedirs(out, exist_ok=True)
    with open(path + ".part", "wb") as f:
        f.write(body)
    os.replace(path + ".part", path)
    meta = {"url": URL, "query": QUERY, "fetched_utc": fetched, "file_size_bytes": len(body), "sha256": hashlib.sha256(body).hexdigest(),
            "osm_base": json.loads(body)["osm3s"]["timestamp_osm_base"], "license": LICENCE}
    with open(meta_path, "w", encoding="utf8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
        f.write("\n")
    # The keys of the harvest manifest. The path begins at the work folder, not at the folder of the harvest.
    line = {"source": "openstreetmap", "source_id": "overpass-admin", "local_path": "osm/overpass-admin.json", "root": "MUSEUM_WORK", "source_url": URL,
            "license": LICENCE, "license_class": "odbl", "sha256": meta["sha256"], "file_size_bytes": meta["file_size_bytes"],
            "timestamp_utc": fetched, "osm_base": meta["osm_base"], "query": QUERY}
    with open(os.path.join(WORK, "pending-manifest.jsonl"), "a", encoding="utf8") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")
    print("osm:", json.dumps({k: meta[k] for k in ("fetched_utc", "osm_base", "file_size_bytes", "sha256")}))


if __name__ == "__main__":
    sys.exit(main())
