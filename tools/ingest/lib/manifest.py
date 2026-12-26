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
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OLD_COPY = "harvest_manifest.classified.jsonl"
WHY = {
    "withdrawn": "its line is withdrawn",
    "unfinished": "its line has no sha256 or no size, so the file may still be arriving",
    "closed": "its host is closed (schema/closed-sites.json)",
    "parent": "it was made from a file that is not live",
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
    """The host of the list that an address belongs to, or None. A host stands for its subdomains."""
    try:
        host = (urlsplit(url).hostname or "").lower()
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


def parent_of(line, known):
    """What a line says it was made from: a path of the harvest or an address, or None."""
    named = line.get("derived_from") if line.get("derived_from") is not None else line.get("made_from")
    if isinstance(named, str) and named:
        return named
    if not isinstance(line.get("note"), str):
        return None
    for word in re.split(r"[\s\"'()<>,;]+", line["note"]):
        word = re.sub(r"[.:]+$", "", word)
        if "/" in word and word != line["local_path"] and known(word):
            return word
    return None


def _size(line):
    try:
        return float(line.get("file_size_bytes") or 0)
    except (TypeError, ValueError):
        return 0


_read = {}


def ledger(raw=None):
    """
    Two dicts: the live lines by local path, and the reason for every path that is not live. A second call reads the
    files again only when one of them changed.
    """
    listed = os.path.join(raw_root(raw), "manifests", "withdrawn.jsonl")
    files = manifest_files(raw)
    stamp = [(f, os.stat(f).st_size, os.stat(f).st_mtime_ns) for f in [*files, listed] if os.path.exists(f)]
    if _read.get(raw_root(raw), (None,))[0] != stamp:
        _read[raw_root(raw)] = (stamp, _ledger(files, listed))
    return _read[raw_root(raw)][1]


def _ledger(files, listed):
    last = {}
    for path in files:
        for line in _lines(path):
            last.pop(line["local_path"], None)
            last[line["local_path"]] = line
    barred = {line["local_path"] for line in _lines(listed)} if os.path.exists(listed) else set()
    hosts = [row[0] for row in _schema("closed-sites.json")["sites"]]

    def own(line):
        if (line["local_path"] in barred or line.get("withdrawn") is True or line.get("license_class") == "withdrawn"
                or line.get("status") == "withdrawn"):
            return "withdrawn"
        if not line.get("sha256") or not _size(line) > 0:
            return "unfinished"
        return "closed" if line.get("source_url") and closed_host(line["source_url"], hosts) else None

    def parent_gone(line):
        parent = parent_of(line, lambda p: p in last or p in barred)
        if not parent:
            return False
        if re.match(r"https?://", parent):
            return closed_host(parent, hosts) is not None
        return parent not in last or own(last[parent]) is not None

    live, out = {}, {}
    for path, line in last.items():
        why = own(line) or ("parent" if parent_gone(line) else None)
        if why:
            out[path] = why
        else:
            live[path] = line
    for path in barred:
        if path not in last:
            out[path] = "withdrawn"
    return live, out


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
            row = {"p": path, "h": (line.get("sha256") or "")[:16], "t": line.get("timestamp_utc") or ""}
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"imports: {tool} took {len(taken)} line(s) of the harvest manifests")
    return len(taken)
