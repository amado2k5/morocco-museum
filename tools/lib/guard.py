"""The guard of the museum's own requests: may this address be fetched? (decisions D63 and D69)

The ground work fetches the sources, and its scripts have a guard of their own (scripts/common.py in its folder). Three
tools of the museum ask the network too: tools/cite/fetch-cited.py, tools/fonts/fetch-text.py and
tools/ingest/osm_admin_fetch.py. They import this module, which is the same guard (decision D75), so that no tool of the
museum needs the scripts of the ground work. tests/harvest-closed.test.ts holds both to the same answers.

Every request of a tool goes through open_url, or asks allowed first. A model or a person can ask it too:
    python3 -I tools/lib/guard.py --may-fetch <url>
"""
import json, os, sys, threading, urllib.error, urllib.parse, urllib.request, urllib.robotparser

UA = "islam.museum research (https://islam.museum)"
_lock = threading.Lock()


def safe_url(url):
    """Percent-encode spaces and non-ASCII characters in a URL; leaves existing escapes and URL syntax alone."""
    return urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")


SCHEMA = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "schema")
# The agents of Claude. A site that closes an address to one of them has closed it to this harvest (decision D63).
CLAUDE_AGENTS = ("ClaudeBot", "Claude-Web", "Claude-User", "Claude-SearchBot", "anthropic-ai")


def _schema_rows(name, key):
    """The rows of one list of the schema."""
    with open(os.path.join(SCHEMA, name), encoding="utf8") as f: return json.load(f)[key]


_closed = None


def closed_host(url):
    """The row of schema/closed-sites.json for the host of a URL, or None. These hosts say no in their robots.txt, to
    all robots or to an agent of Claude by name; the museum takes nothing from them (decision D63). A host stands for
    its subdomains. The list is in the repository of the museum."""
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


_open_hosts = None


def open_host(url):
    """The row of schema/api-roads.json (`hosts`) for the host of a URL, or None: a host that has no robots.txt of its own
    and whose addresses the API of its operator gave. The row states the reason."""
    global _open_hosts
    if _open_hosts is None: _open_hosts = _schema_rows("api-roads.json", "hosts")
    host = urllib.parse.urlsplit(url).hostname
    return next((row for row in _open_hosts if host == row[0]), None)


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
    API of schema/api-roads.json may, and so may a host of its list `hosts`; else the robots.txt of the host decides, for all robots, for the harvest's name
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
    if api_road(url) or open_host(url): return None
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
    """urllib.request.urlopen behind the guard, for every request of a tool: asks allowed() before the request and before every redirect, and raises PermissionError with the reason."""
    ua = request.get_header("User-agent")
    no = allowed(request.full_url, ua=ua)
    if no: raise PermissionError(f"{no}: {request.full_url}")
    return urllib.request.build_opener(_AskingRedirects(lambda to: allowed(to, ua=ua))).open(request, timeout=timeout)


def main(args):
    if len(args) != 2 or args[0] != "--may-fetch":
        print("usage: python3 -I tools/lib/guard.py --may-fetch <url>", file=sys.stderr)
        return 2
    no = allowed(args[1])
    print(f"no: {no}" if no else "yes")
    return 1 if no else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
