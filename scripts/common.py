"""Shared pieces for a country museum's open-access harvest (first written for Egypt): paths, a polite HTTP client with retry and backoff,
the append-only provenance manifest, and the idempotency check.

Everything lives under ROOT: $MUSEUM_RAW, else the folder above scripts/. Run the scripts from ROOT.
"""
import hashlib, json, os, random, threading, time, urllib.error, urllib.request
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
    import urllib.parse
    return urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")


_closed = None


def closed_host(url):
    """The row of schema/closed-sites.json for the host of a URL, or None. These hosts say no in their robots.txt, to
    all robots or to an agent of Claude by name; the museum takes nothing from them (decision D63). A host stands for
    its subdomains. The list is in the repository of the museum; a copy of the scripts without it closes no host."""
    global _closed
    if _closed is None:
        path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "schema", "closed-sites.json")
        _closed = json.load(open(path, encoding="utf8"))["sites"] if os.path.exists(path) else []
    import urllib.parse
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    for row in _closed:
        if host == row[0] or host.endswith("." + row[0]):
            return row
    return None


def fetch(url, limiter, timeout=60, tries=6, accept=None, data=None, content_type=None, ua=None):
    """GET with exponential backoff and jitter on 429, 5xx and network errors. Returns (bytes, final_url, headers).
    Refuses a host whose robots.txt says no, before any request."""
    url = safe_url(url)
    row = closed_host(url)
    if row:
        raise PermissionError(f"{row[0]} says no in its robots.txt ({row[1]}; read {row[2]}). The museum takes nothing from this host.")
    delay = 2.0
    for attempt in range(tries):
        limiter.wait()
        try:
            headers = {"User-Agent": ua or UA}
            if accept: headers["Accept"] = accept
            if content_type: headers["Content-Type"] = content_type
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=timeout) as r:
                body, enc = r.read(), (r.headers.get("Content-Encoding") or "").lower()
                if enc == "gzip": import gzip; body = gzip.decompress(body)
                elif enc == "zstd": from compression import zstd; body = zstd.decompress(body)
                elif enc == "br": import brotli; body = brotli.decompress(body)
                return body, r.geturl(), dict(r.headers)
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
        if re.search(pat, text or "", re.I): return k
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
