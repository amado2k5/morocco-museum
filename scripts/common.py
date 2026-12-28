"""Shared pieces for a country museum's open-access harvest (first written for Egypt): paths, a polite HTTP client with retry and backoff,
the append-only provenance manifest, and the idempotency check.

Everything lives under ROOT: $MUSEUM_RAW, else the folder above scripts/. Run the scripts from ROOT.

Before a request, the helper asks whether the address may be fetched (allowed). A model or a person can ask it too:
    python3 -I scripts/common.py --may-fetch <url>
"""
import hashlib, json, os, random, sys, threading, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from datetime import datetime, timezone

# Default: the folder above scripts/ (the working tree), never another drive (an Egypt helper once wrote to the microSD).
ROOT = os.environ.get("MUSEUM_RAW") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "manifests", "harvest_manifest.jsonl")
UA = "islam.museum research (https://islam.museum)"
_lock = threading.Lock()


class RateLimiter:
    """At most `rate` requests per second across all threads."""
    def __init__(self, rate):
        self.interval, self.next, self.lock = 1.0 / rate, 0.0, threading.Lock()

    def wait(self):
        with self.lock:
            now = time.monotonic()
            if self.next > now:
                time.sleep(self.next - now)
            self.next = max(now, self.next) + self.interval


def safe_url(url):
    """Percent-encode spaces and non-ASCII characters in a URL; leaves existing escapes and URL syntax alone."""
    return urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")


SCHEMA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "schema")
# The agents of Claude. A site that closes an address to one of them has closed it to this harvest (decision D63).
CLAUDE_AGENTS = ("ClaudeBot", "Claude-Web", "Claude-User", "Claude-SearchBot", "anthropic-ai")


def _schema_rows(name, key):
    """The rows of one list of the schema. A copy of the scripts without the repository has none."""
    path = os.path.join(SCHEMA, name)
    if not os.path.exists(path): return []
    with open(path, encoding="utf8") as f: return json.load(f)[key]


_closed = None


def closed_host(url):
    """The row of schema/closed-sites.json for the host of a URL, or None. These hosts say no in their robots.txt, to
    all robots or to an agent of Claude by name; the museum takes nothing from them (decision D63). A host stands for
    its subdomains. The list is in the repository of the museum; a copy of the scripts without it closes no host."""
    global _closed
    if _closed is None: _closed = _schema_rows("closed-sites.json", "sites")
    host = (urllib.parse.urlsplit(url).hostname or "").lower().rstrip(".")
    for row in _closed:
        if host == row[0] or host.endswith("." + row[0]):
            return row
    return None


_roads = None


def api_road(url):
    """The row of schema/api-roads.json for the host and path of a URL, or None: an API that its operator publishes for programs."""
    global _roads
    if _roads is None: _roads = _schema_rows("api-roads.json", "roads")
    parts = urllib.parse.urlsplit(url)
    for row in _roads:
        if parts.hostname == row[0] and parts.path.startswith(row[1]):
            return row
    return None


def _decompress(body, headers):
    enc = (headers.get("Content-Encoding") or "").lower()
    if enc == "gzip": import gzip; return gzip.decompress(body)
    if enc == "zstd": from compression import zstd; return zstd.decompress(body)
    if enc == "br": import brotli; return brotli.decompress(body)
    return body


class _AskingRedirects(urllib.request.HTTPRedirectHandler):
    """A redirect is a request too: it asks before it goes. `ask` returns None or the reason against."""
    def __init__(self, ask):
        self.ask = ask

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        no = self.ask(newurl)
        if no: raise PermissionError(f"redirected to {newurl}: {no}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _closed_reason(url):
    row = closed_host(url)
    return f"{row[0]} says no in its robots.txt ({row[1]}; read {row[2]}). The museum takes nothing from this host." if row else None


def _get_robots(site):
    """(status, text) of https://<site>/robots.txt. Without an answer the status is None and the text says why.
    This is the only request that does not ask first; a redirect to a closed host is still refused."""
    req = urllib.request.Request(f"https://{site}/robots.txt", headers={"User-Agent": UA})
    try:
        with urllib.request.build_opener(_AskingRedirects(_closed_reason)).open(req, timeout=30) as r:
            return r.status, _decompress(r.read(), r.headers).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:
        return None, f"{type(e).__name__}: {e}"


_robots, _robots_locks = {}, {}


def _robots_of(site):
    """_get_robots, once per host and run."""
    with _lock: lock = _robots_locks.setdefault(site, threading.Lock())
    with lock:
        if site not in _robots: _robots[site] = _get_robots(site)
        return _robots[site]


def _rules_allow(lines, agent, target):
    """RFC 9309 for one agent: the longest rule that matches decides, Allow wins a tie, `*` stands for any text and
    `$` for the end. urllib.robotparser before the RFC (Python 3.14.3 and older, among others) reads no patterns, lets
    the first rule decide and loses a group at an empty line. So its yes alone is not enough."""
    groups, names, rules = [], [], []
    for line in lines:
        key, colon, value = line.split("#", 1)[0].partition(":")
        key, value = key.strip().lower(), value.strip()
        if not colon: continue
        if key == "user-agent":
            if rules: groups.append((names, rules)); names, rules = [], []
            names.append(value.split("/")[0].strip().lower())
        elif key in ("allow", "disallow", "crawl-delay", "request-rate") and names:
            rules.append((key, value))
    if names: groups.append((names, rules))
    token = agent.split("/")[0].strip().lower()
    mine = ([r for n, r in groups if token in n]
            or [r for n, r in groups if any(a and a != "*" and a in token for a in n)]
            or [r for n, r in groups if "*" in n])
    best = (-1, True)
    for key, pattern in (rule for group in mine for rule in group):
        if key in ("allow", "disallow") and pattern and _matches(pattern, target):
            best = max(best, (len(pattern), key == "allow"))
    return best[1]


def _matches(pattern, target):
    anchored = pattern.endswith("$")
    parts = [urllib.parse.unquote(x) for x in (pattern[:-1] if anchored else pattern).split("*")]
    target = urllib.parse.unquote(target)
    if not target.startswith(parts[0]): return False
    at = len(parts[0])
    if len(parts) == 1: return not anchored or at == len(target)
    for part in parts[1:-1] if anchored else parts[1:]:
        at = target.find(part, at)
        if at < 0: return False
        at += len(part)
    return not anchored or (target.endswith(parts[-1]) and len(target) - len(parts[-1]) >= at)


def _robots_reason(url, status, text, agents):
    """Why the robots.txt that answered with `status` and `text` does not let these agents fetch `url`, or None."""
    if status in (404, 410): return None
    if status is None: return f"the robots.txt could not be read ({text or 'no answer'})"
    if status != 200: return f"the robots.txt could not be read (status {status})"
    text = text.lstrip("\ufeff")   # a byte order mark would hide the first line from the parser
    if text.lstrip().lower().startswith(("<!doctype", "<html")): return "the robots.txt cannot be read (a web page stands in its place)"
    lines = text.splitlines()
    parser = urllib.robotparser.RobotFileParser()
    parser.parse(lines)
    parts = urllib.parse.urlsplit(url)
    target = (parts.path or "/") + ("?" + parts.query if parts.query else "")
    for agent in agents:
        if not parser.can_fetch(agent, url) or not _rules_allow(lines, agent, target):
            return f"the robots.txt of {parts.hostname} closes this address to {agent}"
    return None


def allowed(url, robots_text=None, status=None, ua=None):
    """None when the request may go, or a string that says why not. In this order: a closed host never; a published
    API of schema/api-roads.json may; else the robots.txt of the host decides, for all robots, for the harvest's name
    (and for `ua`, when a script sends another) and for the agents of Claude. Without `robots_text` and `status` the
    robots.txt is requested, once per host and run; a test gives them and no request is made."""
    try:
        url = safe_url(url)
        parts = urllib.parse.urlsplit(url)
        host, port = parts.hostname, parts.port
    except ValueError as e:
        return f"not an address that can be read ({e})"
    no = _closed_reason(url)
    if no: return no
    if parts.scheme not in ("http", "https") or not host: return "not an http or https address with a host"
    # Two spellings that would pass one name to the lists and another path or host to the server.
    if "%" in host: return "the host is written with % signs"
    if any(x in (".", "..") for x in urllib.parse.unquote(parts.path).split("/")): return "the path holds . or .. segments"
    if api_road(url): return None
    if robots_text is None and status is None:
        status, robots_text = _robots_of(f"[{host}]" if ":" in host else host + (f":{port}" if port not in (None, 80, 443) else ""))
    elif status is None:
        status = 200
    agents = ["*", UA] + ([ua] if ua and ua != UA else []) + list(CLAUDE_AGENTS)
    return _robots_reason(url, status, robots_text or "", agents)


def robots_txt(site):
    """(status, text) of the robots.txt of a host ("host" or "host:port"), for a script with rules of its own
    (crawl delay, words). The same single request per host that allowed() makes; a closed host is not asked."""
    no = _closed_reason(f"https://{site}/")
    return (None, no) if no else _robots_of(site.lower())


def open_url(request, timeout=60):
    """urllib.request.urlopen behind the guard, for a request that fetch() does not fit (a download to disk, a POST, a
    HEAD): asks allowed() before the request and before every redirect, and raises PermissionError with the reason."""
    ua = request.get_header("User-agent")
    no = allowed(request.full_url, ua=ua)
    if no: raise PermissionError(f"{no}: {request.full_url}")
    return urllib.request.build_opener(_AskingRedirects(lambda to: allowed(to, ua=ua))).open(request, timeout=timeout)


def fetch(url, limiter, timeout=60, tries=6, accept=None, data=None, content_type=None, ua=None):
    """GET with exponential backoff and jitter on 429, 5xx and network errors. Returns (bytes, final_url, headers).
    Asks allowed() before the request and before every redirect, and raises PermissionError with the reason."""
    url = safe_url(url)
    no = allowed(url, ua=ua)
    if no: raise PermissionError(no)
    opener = urllib.request.build_opener(_AskingRedirects(lambda to: allowed(to, ua=ua)))
    delay = 2.0
    for attempt in range(tries):
        limiter.wait()
        try:
            headers = {"User-Agent": ua or UA}
            if accept: headers["Accept"] = accept
            if content_type: headers["Content-Type"] = content_type
            with opener.open(urllib.request.Request(url, data=data, headers=headers), timeout=timeout) as r:
                return _decompress(r.read(), r.headers), r.geturl(), dict(r.headers)
        except urllib.error.HTTPError as e:
            if e.code == 404: raise
            if e.code not in (403, 429) and e.code < 500: raise
            retry_after = e.headers.get("Retry-After") if e.headers else None
            wait = float(retry_after) if retry_after and retry_after.isdigit() else delay
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            wait = delay
        if attempt == tries - 1: raise RuntimeError(f"gave up after {tries} tries: {url}")
        time.sleep(wait + random.uniform(0, 1)); delay = min(delay * 2, 120)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""): h.update(chunk)
    return h.hexdigest()


def load_manifest():
    """local_path -> entry, for every file already recorded (the idempotency check)."""
    done = {}
    if os.path.exists(MANIFEST):
        for line in open(MANIFEST, encoding="utf8"):
            if line.strip():
                e = json.loads(line); done[e["local_path"]] = e
    return done


def already_have(done, rel_path):
    """True when the manifest records rel_path and the file on disk still has that size."""
    e = done.get(rel_path); p = os.path.join(ROOT, rel_path)
    return bool(e) and os.path.exists(p) and os.path.getsize(p) == e["file_size_bytes"]


IMAGE_EXT = (".jpg", ".jpeg", ".png", ".tif", ".tiff", ".gif", ".webp", ".jp2")
MAGIC = (b"\xff\xd8\xff", b"\x89PNG", b"II*\x00", b"MM\x00*", b"GIF8", b"RIFF", b"\x00\x00\x00\x0cjP")


class NotAnImage(ValueError):
    """A server answered an image URL with a refusal page (the Egypt harvest kept 1,328 such 245-byte files)."""


def write_file(rel_path, data):
    if rel_path.lower().endswith(IMAGE_EXT) and not data.startswith(MAGIC):
        raise NotAnImage(f"not an image ({len(data)} bytes, starts {data[:20]!r}): {rel_path}")
    p = os.path.join(ROOT, rel_path); os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".part"
    with open(tmp, "wb") as f: f.write(data)
    os.replace(tmp, p)
    return p


LICENSE_CLASSES = [   # one vocabulary for every licence string (the Egypt manifest had about 200 free-text values)
    ("read-only", r"read and cite|read-only|never republish|in copyright|not checked"),
    ("nc-nd", r"\bNC\b|\bND\b|non-?commercial|no ?deriv"),
    ("cc0", r"\bCC0\b|cc-0|public domain dedication"),
    ("pdm", r"public domain mark|\bPDM\b|no known copyright"),
    ("us-gov", r"US government|U\.S\. government|federal|CIA|CRS|Army Map Service|Office of the Historian"),
    ("official", r"official (text|document)|excluded from protection|Law 2-00|Art\. ?8"),
    ("pd", r"public domain|\bPD\b|before 1931|pd-old|PD-"),
    ("cc-by-sa", r"CC[ -]BY[ -]SA|by-sa"),
    ("cc-by", r"CC[ -]BY|by-4|Attribution|Licence Ouverte|Etalab"),
    ("odbl", r"ODbL|Open Database License"),
    ("ofl", r"Open Font License|\bOFL\b"),
    ("unicode", r"Unicode Terms"),
]


def license_class(text):
    import re
    for k, pat in LICENSE_CLASSES:
        m = re.search(pat, text or "", re.I)
        if not m: continue
        # "CC BY-SA 4.0 for the transcription; underlying text public domain": a CC BY licence named first governs (27 Dec 2026).
        by = re.search(r"CC[ -]BY([ -]SA)?", text, re.I) if k in ("cc0", "pdm", "us-gov", "official", "pd") else None
        return ("cc-by-sa" if by.group(1) else "cc-by") if by and by.start() < m.start() else k
    return "unknown"


def record(source, source_id, rel_path, source_url, license_, extra=None):
    """Append one provenance line for a file just written. Never records macOS junk files."""
    name = os.path.basename(rel_path)
    if name.startswith("._") or name == ".DS_Store": return None
    p = os.path.join(ROOT, rel_path)
    e = {"source": source, "source_id": str(source_id), "local_path": rel_path, "source_url": source_url,
         "license": license_, "license_class": license_class(license_), "sha256": sha256_file(p), "file_size_bytes": os.path.getsize(p),
         "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
    if extra: e.update(extra)
    with _lock, open(MANIFEST, "a", encoding="utf8") as f:
        f.write(json.dumps(e, ensure_ascii=False) + "\n")
    return e


def main(args):
    if len(args) != 2 or args[0] != "--may-fetch":
        print("usage: python3 -I scripts/common.py --may-fetch <url>", file=sys.stderr)
        return 2
    no = allowed(args[1])
    print(f"no: {no}" if no else "yes")
    return 1 if no else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
