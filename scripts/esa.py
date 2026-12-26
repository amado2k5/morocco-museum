"""ESA multimedia images of a country, only those whose page states CC BY-SA 3.0 IGO.

  python3 scripts/esa.py morocco

Discovery through the site's own search API (www.esa.int/api/search, category=multimedia, contentType=image) for the
country's words; an image is kept only when its title or description names the country or one of its places. For each:
the media page (www.esa.int/media/<slug>) gives the credit line and the licence; the image is kept only when the
licence names CC BY-SA 3.0 IGO (ESA offers 'CC BY-SA 3.0 IGO or ESA Standard Licence': we take the CC option) and
the credit does not name a third party's copyright. The original JPEG (the page's ?dl link on media.esa.int) is saved,
with a JSON of title, credit, licence, date, description and source page. Files: images/esa/<mediaId>-<slug>.jpg/.json.
"""
import html, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

L_WWW, L_MEDIA = RateLimiter(1 / 4), RateLimiter(1.0)  # the search API answers 429 at about 1 request a second
QUERIES = {"morocco": ["Morocco", "Moroccan", "Maroc", "Ouarzazate", "Marrakesh", "Marrakech", "Atlas Mountains", "Rabat",
                       "Casablanca", "Tangier", "Fez", "Agadir", "Strait of Gibraltar", "Draa", "Noor", "Essaouira",
                       "Erg Chebbi", "Al Haouz", "Anti-Atlas", "Sebou", "Oum Er-Rbia"]}
PLACES = {"morocco": r"\bmorocc|\bmaroc|ouarzazate|marrak|atlas mountains|anti-atlas|high atlas|\brabat\b|casablanca|tangier|"
                     r"\btanger|\bfez\b|\bfès|\bagadir|strait of gibraltar|\bdr[aâ]a\b|essaouira|erg chebbi|al haouz|sebou|"
                     r"oum er|meknes|tetouan|nador|laayoune|souss|merzouga|ifrane|toubkal"}
MAX_QUERY_PAGES = 6
# dropped on review (25 Dec 2026): the country is only named in passing (Rio de Janeiro, Dakhla in Egypt, central
# Algeria, Saharan Atlas snow, eclipse map, Western Europe temperatures, Atlantic ship tracks)
OFF_TOPIC = {"morocco": ("164849", "263502", "177935", "206978", "297694", "402634", "207707")}
BAD_CREDIT = r"©|copyright|courtesy|getty|reuters|afp\b|shutterstock"


def text(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()


def page_fields(s):
    out = {}
    for m in re.finditer(r'credits-label">([^<]+)</p>\s*<p class="interactive-media-modal__credits-text[^"]*">(.*?)</p>', s, re.S):
        out[text(m.group(1)).lower()] = text(m.group(2))
    m = re.search(r'class="interactive-media-modal__article-text">(.*?)</div>', s, re.S)
    if m: out["article_text"] = text(m.group(1))
    return out


def main():
    country = sys.argv[1]; pat = re.compile(PLACES[country], re.I); done = load_manifest()
    seen, hits = set(), []
    for q in QUERIES[country]:
        page = 1
        while True:
            url = f"https://www.esa.int/api/search?q={urllib.parse.quote(q)}&category=multimedia&contentType=image&page={page}&pageSize=50"
            d = json.loads(fetch(url, L_WWW)[0])["hits"].get("images") or {}
            for r in d.get("results", []):
                mid = r.get("mediaId")
                if not mid or mid in seen: continue
                seen.add(mid)
                if mid in OFF_TOPIC.get(country, ()): continue
                if not (pat.search(r.get("title", "")) or re.search(r"morocc|\bmaroc", text(r.get("description")), re.I)): continue
                hits.append(r)
            pg = d.get("pagination") or {}
            print("query", q, "page", page, pg.get("results"), "results", flush=True)
            # results are ranked by relevance and loose words ('Atlas', 'solar') match thousands of items: read at most 6 pages
            if page >= min(pg.get("totalPages") or 0, MAX_QUERY_PAGES): break
            page += 1
    print(len(seen), "images found,", len(hits), "name the country", flush=True)
    n = skipped = 0; log = []
    for r in hits:
        mid = r["mediaId"]; ctas = r.get("cta") or []
        dl = next((c["url"] for c in ctas if "media.esa.int" in (c.get("url") or "")), None)
        open_url = next((c["url"] for c in ctas if (c.get("url") or "").startswith("/media/")), None)
        if not dl or not open_url:
            log.append({"mediaId": mid, "title": r["title"], "kept": False, "reason": "no download or page link"}); continue
        slug = open_url.rsplit("/", 1)[-1]; base = f"images/esa/{mid}-{slug}"
        ext = os.path.splitext(urllib.parse.urlparse(dl).path)[1].lower() or ".jpg"
        rel = base + ext
        if already_have(done, rel): continue
        page_url = "https://www.esa.int" + open_url
        f = page_fields(fetch(page_url, L_WWW)[0].decode("utf8", "replace"))
        lic, credit = f.get("licence", ""), f.get("credits", "")
        if "CC BY-SA 3.0 IGO" not in lic:
            log.append({"mediaId": mid, "title": r["title"], "kept": False, "reason": f"licence on page: {lic or 'none'}"}); skipped += 1; continue
        if re.search(BAD_CREDIT, credit, re.I) and "ESA" not in credit:
            log.append({"mediaId": mid, "title": r["title"], "kept": False, "reason": f"third-party credit: {credit}"}); skipped += 1; continue
        try:
            data = fetch(dl, L_MEDIA, timeout=600)[0]
            write_file(rel, data)
        except NotAnImage:
            log.append({"mediaId": mid, "title": r["title"], "kept": False, "reason": "download was not an image"}); continue
        licence = f"CC BY-SA 3.0 IGO (ESA page states '{lic}'; the CC BY-SA 3.0 IGO option is used). Credit: {credit or 'ESA'}"
        meta = {"title": r["title"], "credit": credit, "licence": "CC BY-SA 3.0 IGO", "licence_as_stated": lic,
                "licence_url": "https://creativecommons.org/licenses/by-sa/3.0/igo/",
                "terms_url": "https://www.esa.int/terms-and-conditions/terms-and-conditions-for-images-and-videos",
                "date": r.get("date"), "description": text(r.get("description")) or f.get("article_text", ""),
                "kicker": (r.get("kicker") or {}).get("label"), "source_page": page_url, "image_url": dl, "mediaId": mid}
        record("esa", mid, rel, dl, licence, {"kind": "image", "title": r["title"][:200], "page": page_url})
        jrel = base + ".json"
        write_file(jrel, json.dumps(meta, ensure_ascii=False, indent=1).encode("utf8"))
        record("esa", mid, jrel, page_url, licence, {"kind": "image-metadata"})
        log.append({"mediaId": mid, "title": r["title"], "kept": True, "local_path": rel, "bytes": len(data)}); n += 1
        print("saved", rel, len(data), flush=True)
    os.makedirs("logs", exist_ok=True)
    with open("logs/esa-images.jsonl", "a", encoding="utf8") as fh:
        for e in log: fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(f"{n} saved, {skipped} skipped for licence or credit", flush=True)


if __name__ == "__main__":
    main()
