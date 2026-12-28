"""Wikisource texts listed in scripts/countries/<country>-wikisource.txt ("<lang>\t<page title>\t<subpage depth>").

robots.txt on every Wikisource disallows /w/ and /api/ (so the API is not used) but allows /wiki/<title>, so each page
is read twice from that path: the rendered page (texts built from scans by transclusion only show their text there)
and ?action=raw (the wikitext, which names the edition and its source). Subpages (<title>/...) linked from a page are
followed to the given depth. At most 1 request per second. Saved to texts/wikisource/<lang>/<title>.html and .wiki.

Licence: Wikisource's own terms (CC BY-SA 4.0 for the transcription and any Wikisource translation); the underlying
text is public domain or an official text, as the page's licence template says (kept in the .wiki file).

  HARVEST_MANIFEST=wikisource python3 scripts/wikisource.py turkey
"""
import os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import RateLimiter, fetch, load_manifest, already_have, write_file, record

L = RateLimiter(1)
MAX_SUB = 400
country = sys.argv[1]
done = load_manifest()
LIC = "CC BY-SA 4.0 (Wikisource terms of use for the transcription and any Wikisource translation); underlying text public domain or official, per the page's licence template"


def safe(title):
    s = re.sub(r"[^\w.\-]+", "_", title, flags=re.U).strip("._")
    return s[:150]


def get_page(lang, title, root, depth, seen):
    if title in seen or len(seen) > MAX_SUB: return
    seen.add(title)
    url = f"https://{lang}.wikisource.org/wiki/{urllib.parse.quote(title.replace(' ', '_'), safe='/()_,')}"
    base = f"texts/wikisource/{lang}/{safe(root)}/{safe(title)}"
    try:
        if not already_have(done, base + ".wiki"):
            raw, _, _ = fetch(url + "?action=raw", L)
            write_file(base + ".wiki", raw)
            record("wikisource", f"{lang}:{title}", base + ".wiki", url + "?action=raw", LIC, {"kind": "wikitext", "lang": lang, "title": title})
        html_rel = base + ".html"
        if already_have(done, html_rel):
            html = open(os.path.join(os.environ.get("MUSEUM_RAW", "."), html_rel), "rb").read()
        else:
            html, _, _ = fetch(url, L)
            write_file(html_rel, html)
            record("wikisource", f"{lang}:{title}", html_rel, url, LIC, {"kind": "html", "lang": lang, "title": title})
        print(f"saved {lang}:{title}", flush=True)
    except Exception as e:
        print(f"ERROR {lang}:{title}: {str(e)[:150]}", flush=True); return
    if depth <= 0: return
    prefix = "/wiki/" + urllib.parse.quote(title.replace(" ", "_"), safe="/()_,") + "/"
    subs = []
    # Parsoid pages write absolute links (https://<lang>.wikisource.org/wiki/...), the legacy parser relative ones
    for href in re.findall(r'href="(?:https://' + re.escape(lang) + r'\.wikisource\.org)?(/wiki/[^"#?]+)"', html.decode("utf8", "replace")):
        h = urllib.parse.unquote(href)
        if h.startswith(urllib.parse.unquote(prefix)):
            t = h[len("/wiki/"):].replace("_", " ")
            if t not in subs: subs.append(t)
    for t in subs:
        get_page(lang, t, root, depth - 1, seen)


for line in open(os.path.join(os.path.dirname(__file__), "countries", f"{country}-wikisource.txt"), encoding="utf8"):
    if not line.strip() or line.startswith("#"): continue
    lang, title, depth = (line.rstrip("\n").split("\t") + ["0"])[:3]
    get_page(lang, title.replace("_", " "), title.replace("_", " "), int(depth or 0), set())
print("done", flush=True)
