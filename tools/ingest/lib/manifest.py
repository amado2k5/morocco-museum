"""The reader of the harvest manifests for the tools in Python (decision D75). The rules are those of
tools/ingest/lib/manifest.ts, which explains them; tests/imports.test.ts gives both the same lines and compares them.

A tool finds this module through its own place, because `python3 -I` does not look in the folder of the script:

    sys.path.insert(0, os.path.join(ROOT, "tools", "ingest", "lib"))
    import manifest

    live = manifest.live_lines(["modern/census/hcp/"])      {local_path: line}
    path = manifest.raw_file("modern/census/hcp/x.xlsx")    the full path; it stops when the file has no live line
    manifest.write_imports("census_export", lines)          at the end of the run

Only the standard library is used. Nothing on the drive is changed.
"""
import json
import os
import re
from datetime import datetime, timezone
from urllib.parse import unquote, urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OLD_COPY = "harvest_manifest.classified.jsonl"
WHY = {
    "withdrawn": "its line is withdrawn, or the line of the file that it was made from",
    "unfinished": "it has no sha256 or no size, or is a copy without a line at its origin, so the file may still be arriving",
    "closed": "its host, or the host of the file that it was made from, is closed (schema/closed-sites.json)",
    "parent": "it was made from a file that has no line, or from itself",
}


class NotLive(SystemExit):
    """A tool needs a file that has no live line. The tool stops with the reason."""


def raw_root(raw=None):
    return str(raw or os.environ.get("MUSEUM_RAW", "/Volumes/LaCie/morocco-museum-raw"))


def _schema(name):
    with open(os.path.join(ROOT, "schema", name), encoding="utf8") as f:
        return json.load(f)


def imports_file():
    return _schema("imports.json")


def book_index(raw=None):
    """The book index: MUSEUM_INDEX when it is set, else the file that `bookIndex` of schema/imports.json names."""
    return os.environ.get("MUSEUM_INDEX") or os.path.join(raw_root(raw), imports_file()["bookIndex"])


def closed_host(url, hosts):
    """The host of the list that an address belongs to, or None. A host stands for its subdomains; a dot at its end, large
    letters, escapes and a missing "https:" change nothing."""
    text = str(url).strip()
    if not re.match(r"[a-z][a-z0-9+.-]*://", text, re.I):
        text = "https://" + re.sub(r"^//", "", text)
    try:
        host = unquote(urlsplit(text).hostname or "").lower().rstrip(".")
    except ValueError:
        return None
    return next((h for h in hosts if host == h or host.endswith("." + h)), None)


def manifest_files(raw=None):
    """The manifest files of a harvest folder, in the order in which their lines count."""
    folder = os.path.join(raw_root(raw), "manifests")
    if not os.path.isdir(folder):
        return []
    return [os.path.join(folder, f) for f in sorted(os.listdir(folder))
            if re.fullmatch(r"harvest_manifest.*\.jsonl", f) and f != OLD_COPY]


def _lines(path):
    # `newline="\n"`: a line of a JSON Lines file ends with a line feed and with nothing else.
    with open(path, encoding="utf8", errors="replace", newline="\n") as f:
        for text in f:
            if not text.strip():
                continue
            try:
                line = json.loads(text)
            except ValueError:
                continue  # half a line: a job is still writing the file
            if isinstance(line, dict) and isinstance(line.get("local_path"), str) and line["local_path"]:
                yield line


def _flat(value):
    return ("true" if value is True else str(value if value is not None else "")).strip().lower()


def withdrawn_line(line):
    """True when a line says itself that its file is withdrawn."""
    return (_flat(line.get("withdrawn")) in ("true", "yes", "1") or _flat(line.get("license_class")) == "withdrawn"
            or _flat(line.get("status")) == "withdrawn")


def _time(line):
    try:
        at = datetime.fromisoformat(str(line.get("timestamp_utc") or "").replace("Z", "+00:00"))
    except ValueError:
        return None
    return at if at.tzinfo else at.replace(tzinfo=timezone.utc)


def newer(before, after):
    """The line of the two that stands: the newest by its time. Without an order in time, the one that withdraws; else the one read last."""
    a, b = _time(before), _time(after)
    if a is not None and b is not None and a != b:
        return before if a > b else after
    return before if withdrawn_line(before) and not withdrawn_line(after) else after


def _list(value):
    return [v.strip() for v in (value if isinstance(value, list) else [value]) if isinstance(v, str) and v.strip()]


def parents_of(line, known):
    """What a line says it was made from: paths of the harvest or addresses."""
    named = [v for key in ("derived_from", "made_from", "cut_from") for v in _list(line.get(key))]
    if named or not isinstance(line.get("note"), str):
        return named
    for word in re.split(r"[\s\"'()<>,;]+", line["note"]):
        word = re.sub(r"[.:]+$", "", word)
        if "/" in word and word != line["local_path"] and known(word):
            return [word]
    return []


def _size(line):
    try:
        return float(line.get("file_size_bytes") or 0)
    except (TypeError, ValueError):
        return 0


_tables = {}


def _table(raw):
    """(files, lines that stand by local path, withdrawn paths, stamp) of a harvest folder. The files are read again only when one changed."""
    raw = os.path.abspath(raw)
    listed = os.path.join(raw, "manifests", "withdrawn.jsonl")
    files = manifest_files(raw)
    stamp = [(f, os.stat(f).st_size, os.stat(f).st_mtime_ns) for f in [*files, listed] if os.path.exists(f)]
    if raw in _tables and _tables[raw][3] == stamp:
        return _tables[raw]
    lines = {}
    for path in files:
        for line in _lines(path):
            old = lines.get(line["local_path"])
            stands = newer(old, line) if old else line
            if stands is old:
                continue
            lines.pop(line["local_path"], None)
            lines[line["local_path"]] = stands
    barred = {line["local_path"] for line in _lines(listed)} if os.path.exists(listed) else set()
    _tables[raw] = (files, lines, barred, stamp)
    return _tables[raw]


def _reason(asked, raw, path, hosts, trail=frozenset()):
    """Why the file of a path is not live, or None. `asked`: the folders of this ledger, each read once. `trail`: the
    files on the way here; a chain that comes back is a circle."""
    if raw not in asked:
        asked[raw] = _table(raw)
    files, lines, barred, _ = asked[raw]
    line = lines.get(path)
    if path in barred or (line and withdrawn_line(line)):
        return "withdrawn"
    if not line:
        return "parent" if files else "unfinished"
    if not line.get("sha256") or not _size(line) > 0:
        return "unfinished"
    if line.get("source_url") and closed_host(line["source_url"], hosts):
        return "closed"
    if (raw, path) in trail:
        return "parent"
    way = trail | {(raw, path)}

    def known(p):
        return p in lines or p in barred

    def of(parent):
        if re.match(r"https?://", parent, re.I):
            return "closed" if closed_host(parent, hosts) else None
        return _reason(asked, raw, parent, hosts, way)

    for parent in parents_of(line, known):
        why = of(parent)
        if why:
            return why
    for source in _list(line.get("copied_from")):
        if re.match(r"https?://", source, re.I) or known(source):
            why = of(source)
            if why:
                return why
            continue
        # The folder of another museum, alone or with the path of the file in it.
        folder, *rest = [p for p in source.split("/") if p] or [".."]
        why = _reason(asked, os.path.join(os.path.dirname(raw), folder), "/".join(rest) or path, hosts, way) if folder not in (".", "..") else "unfinished"
        if why:
            return "unfinished" if why == "parent" else why
    return None


_read = {}


def ledger(raw=None):
    """
    Two dicts: the live lines by local path, and the reason for every path that is not live. A second call reads the
    files again only when one of them changed.
    """
    raw = raw_root(raw)
    of = _table(raw)
    if _read.get(raw, (None,))[0] is not of:
        hosts = [row[0] for row in _schema("closed-sites.json")["sites"]]
        at = os.path.abspath(raw)
        live, out, asked = {}, {}, {at: of}
        for path, line in of[1].items():
            why = _reason(asked, at, path, hosts)
            if why:
                out[path] = why
            else:
                live[path] = line
        for path in of[2]:
            if path not in of[1]:
                out[path] = "withdrawn"
        _read[raw] = (of, (live, out))
    return _read[raw][1]


def live_lines(prefixes=("",), raw=None):
    """The live lines by local path, for the paths that start with one of the prefixes."""
    live, _ = ledger(raw)
    return {p: line for p, line in live.items() if p.startswith(tuple(prefixes))}


def live_line(path, raw=None):
    """The line of a file that a tool needs. It stops the tool when the file has no live line."""
    live, out = ledger(raw)
    if path in live:
        return live[path]
    folder = os.path.join(raw_root(raw), "manifests")
    raise NotLive(f"{path} is not taken: {WHY[out[path]] if path in out else f'no manifest in {folder} has a line for it'} (decision D75)")


def raw_file(path, raw=None):
    """The full path of a file of the harvest that has a live line, or that schema/imports.json (`noManifest`) names."""
    if not any(no_line(path, name) for name, *_ in imports_file()["noManifest"]):
        live_line(path, raw)
    return os.path.join(raw_root(raw), path)


def no_line(path, name):
    """True when a name of `noManifest` stands for this path: a folder (a slash at its end), files of one type (`folder/*.json`), or one file."""
    head, star, tail = name.partition("*")
    if star:
        return path.startswith(head) and path.endswith(tail)
    return path.startswith(name) if name.endswith("/") else path == name


def row_of(path, rows):
    """The row of schema/imports.json for a file: the one with the longest path that the file's path starts with."""
    return max((r for r in rows if path.startswith(r["path"])), key=lambda r: len(r["path"]), default=None)


# An e-mail address in a sentence of a holder: the lists are in git, and an address of a person does not go there.
MAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def write_imports(tool, lines, folder=None):
    """Writes the list of a tool: the lines that it took in this run. Call it at the end of the run."""
    schema = imports_file()
    if tool not in schema["tools"]:
        raise SystemExit(f"schema/imports.json (tools) does not name the tool {tool}")
    taken = {line["local_path"]: line for line in lines}
    for path in taken:
        if (row_of(path, schema["rows"]) or {}).get("tool") != tool:
            raise SystemExit(f"{tool} took {path}, and schema/imports.json (rows) does not give it that file")
    folder = folder or os.environ.get("MUSEUM_IMPORTS") or os.path.join(ROOT, "data", "_imports")
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, f"{tool}.jsonl"), "w", encoding="utf8", newline="\n") as f:
        for path in sorted(taken):
            line = taken[path]
            row = {"p": path, "h": (line.get("sha256") or "")[:16],
                   "l": MAIL.sub("(e-mail)", " | ".join(x for x in (line.get("license"), line.get("rights")) if x)), "c": line.get("license_class") or "",
                   "s": line.get("status") or "", "t": line.get("timestamp_utc") or ""}
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"imports: {tool} took {len(taken)} line(s) of the harvest manifests")
    return len(taken)
