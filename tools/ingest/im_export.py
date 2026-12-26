"""Step 1 of the islam.museum ingest: a compact copy of the records that touch Morocco, for later runs without the drive.

  MUSEUM_RAW=... MUSEUM_WORK=... python3 -I tools/ingest/im_export.py [--clone <path>] [--commit <id>]

Reads the list `existing-museum/morocco-records.jsonl` of the harvest, and each record of the list from the local
clone of islam.museum at one commit, as git holds it (`git cat-file`). The working tree of the clone is not read, and
nothing is written there and nothing is fetched. The commit must be a row of tools/ingest/lib/im-version.ts.

The list has labels, a status and marks for text, and nothing else: no text, no link, and no reason why a record
touches Morocco. So the list only says which records to read.

Writes into $MUSEUM_WORK/im/:
  records.jsonl  every record of the list, and every source that one of them cites, in English and Arabic
  targets.jsonl  what a link of such a record leads to: its id, label, status and outward identifiers
  meta.json      the commit, the day and the SHA-256 of the list, the counts

Needs PyYAML, the one module here that is not in the standard library: the records are YAML. No other tool, no check
and no test needs it, because they read the copy.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
import manifest

CLONE = os.environ.get("IM_REPO", "/Users/ahmedabdelaal/islam-museum")
LANGUAGES = {"ar", "en", "fr", "es", "ur", "tr", "id"}
KEEP = ("en", "ar")
# Notes on how a record was made and what a child reads: no part of the record that a visitor of this museum sees.
WORKING = {"provenance", "wings", "kids", "tour", "embedding"}


def slim(value):
    """A map of languages keeps English and Arabic. A day becomes text."""
    if isinstance(value, dict):
        keys = set(value)
        if keys and keys <= LANGUAGES and keys & set(KEEP):
            return {k: value[k] for k in KEEP if k in value}
        return {k: slim(v) for k, v in value.items()}
    if isinstance(value, list):
        return [slim(v) for v in value]
    return value.isoformat() if hasattr(value, "isoformat") else value


def compact(record):
    return {k: slim(v) for k, v in record.items() if k not in WORKING}


def cited(value):
    """The ids of the sources that a record cites, wherever they stand, also as {cite:...} in a text."""
    if isinstance(value, str):
        return {"source/" + s for s in re.findall(r"\{cite:([a-z0-9-]+)", value) if s != "quran"}
    if isinstance(value, list):
        return {s for v in value for s in cited(v)}
    if isinstance(value, dict):
        own = {s for s in value.get("sources") or [] if isinstance(s, str) and s.startswith("source/")}
        return own | {s for k, v in value.items() if k != "sources" for s in cited(v)}
    return set()


def linked(record):
    """The ids that the links of a record lead to: its relations, its place, its makers, and [[class/slug|words]] in a text."""
    out = {str(x.get("target")) for x in record.get("relations") or [] if isinstance(x, dict)}
    for key in ("patron", "location"):
        if isinstance(record.get(key), str):
            out.add(record[key])
    out |= {a if isinstance(a, str) else str(a.get("id")) for a in record.get("authors") or [] if isinstance(a, (str, dict))}
    text = json.dumps(record.get("summary") or {}, ensure_ascii=False)
    out |= set(re.findall(r"\[\[([a-z]+/[a-z0-9-]+)[|\]]", text))
    return {t for t in out if re.fullmatch(r"[a-z]+/[a-z0-9-]+", t)}


def target(rid, record):
    label = record.get("label") or {}
    ext = {k: str(v) for k, v in (record.get("external_ids") or {}).items() if isinstance(v, (str, int))}
    return {"id": rid, "label": {k: label[k] for k in KEEP if label.get(k)}, "status": (record.get("status") or {}).get("review"),
            **({"ext": ext} if ext else {})}


def read_blobs(clone, commit, ids):
    """The text of each record at the commit, or None where the commit has no such record."""
    ids = sorted(ids)
    asked = "".join(f"{commit}:data/{i}.yaml\n" for i in ids).encode()
    got = subprocess.run(["git", "-C", clone, "cat-file", "--batch"], input=asked, stdout=subprocess.PIPE, check=True,
                         env={**os.environ, "GIT_OPTIONAL_LOCKS": "0", "GIT_NO_LAZY_FETCH": "1"}).stdout
    out, at = {}, 0
    for i in ids:
        end = got.index(b"\n", at)
        head, at = got[at:end].decode(), end + 1
        if head.endswith(" missing"):
            out[i] = None
            continue
        size = int(head.split()[2])
        out[i] = got[at:at + size].decode("utf8")
        at += size + 1
    return out


def known_commit():
    """The last row of the table of versions, which the pages print too."""
    text = open(os.path.join(HERE, "lib", "im-version.ts"), encoding="utf8").read()
    return re.findall(r"\b([0-9a-f]{11}): '(\d{4}-\d\d-\d\d)'", text)[-1]


def main():
    import yaml
    args = dict(zip(sys.argv[1::2], sys.argv[2::2]))
    commit, day = known_commit()
    clone = args.get("--clone", CLONE)
    if args.get("--commit", commit) != commit:
        sys.exit(f"{args['--commit']} is not the version of tools/ingest/lib/im-version.ts ({commit}). Add its row first.")
    full, date = subprocess.run(["git", "-C", clone, "log", "-1", "--format=%H %cs", commit], capture_output=True, text=True, check=True).stdout.split()
    if date != day:
        sys.exit(f"the commit {commit} is of {date}; tools/ingest/lib/im-version.ts says {day}")
    listing = manifest.raw_file("existing-museum/morocco-records.jsonl")  # `noManifest` of schema/imports.json
    raw = open(listing, "rb").read()
    rows = [json.loads(line) for line in raw.decode("utf8").splitlines() if line.strip()]
    load = lambda text: yaml.load(text, Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))

    def read(ids):
        return {i: load(t) if t is not None else None for i, t in read_blobs(clone, commit, ids).items()}

    listed = read({r["id"] for r in rows})
    # The list must be a list of this commit: every record is there with the label and the status that the list gives.
    other = [r["id"] for r in rows if not listed[r["id"]] or (listed[r["id"]].get("label") or {}).get("en") != r["label_en"]
             or (listed[r["id"]].get("status") or {}).get("review") != r["status"]]
    if other:
        sys.exit(f"{len(other)} records of the list are not the records of {commit}, for example {other[0]}")
    records = {i: compact(r) for i, r in listed.items()}
    sources = read({s for r in records.values() for s in cited(r)} - set(records))
    missing = sorted(s for s, r in sources.items() if r is None)
    copy = {**records, **{s: compact(r) for s, r in sources.items() if r}}
    targets = read({t for r in records.values() for t in linked(r)})

    out = os.path.join(os.environ["MUSEUM_WORK"], "im")
    os.makedirs(out, exist_ok=True)

    def write(name, lines):
        with open(os.path.join(out, name), "w", encoding="utf8") as f:
            f.writelines(json.dumps(x, ensure_ascii=False, sort_keys=True) + "\n" for x in lines)

    write("records.jsonl", [{**copy[i], "_listed": i in records} for i in sorted(copy)])
    write("targets.jsonl", [target(i, targets[i]) for i in sorted(targets) if targets[i]])
    meta = {"commit": commit, "commit_full": full, "commit_day": day,
            "commit_note": "The list names no commit. GROUNDWORK.md of the harvest says: origin/main, 24 December 2026. This is the commit that "
                           "origin/main of the local clone had on that day, and every id, label and status of the list is the one of this commit.",
            "list_day": time.strftime("%Y-%m-%d", time.gmtime(os.path.getmtime(listing))), "list_sha256": hashlib.sha256(raw).hexdigest(),
            "listed": len(rows), "sources_added": len(copy) - len(records), "sources_not_there": missing,
            "targets": sum(1 for t in targets.values() if t), "targets_not_there": sorted(t for t, r in targets.items() if not r)}
    with open(os.path.join(out, "meta.json"), "w", encoding="utf8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(f"{len(rows)} records of the list, {meta['sources_added']} sources that they cite, {meta['targets']} records that they link to; "
          f"not there: {len(missing)} sources, {len(meta['targets_not_there'])} link targets; commit {commit} of {day}")


if __name__ == "__main__":
    main()
