"""DVIDS (Defense Visual Information Distribution Service) photographs of a country: cultural and humanitarian
pictures that are US government works, marked PUBLIC DOMAIN.

  python3 scripts/dvids.py morocco

DVIDS's search pages (/search/) and download links (/download/) are disallowed by www.dvidshub.net/robots.txt, and
its API (api.dvidshub.net) needs a registered key, so discovery starts from known image pages (the catalogue's
examples and pages found by a web search) and follows the gallery and related-image links printed on each page,
only from pages whose Location is in the country, up to MAX_PAGES pages. An image is kept when the page shows
PUBLIC DOMAIN, the location is in the country, the caption or title is about culture, education, community or
humanitarian work (not exercises or weapons), and the credit is a US service member, a US unit or a US agency
(USAID): courtesy photos and pictures credited to anyone else are skipped. The largest picture the page itself
links (the 2000-px rendition on DVIDS's image host, d1ldvf68ux039x.cloudfront.net) is saved; the original is only
behind /download/, which robots.txt disallows. Files: images/dvids/<photo id>.jpg and .json.
"""
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

L_WWW, L_IMG = RateLimiter(1.0), RateLimiter(1.0)
SEEDS = {"morocco": [("6683733", "dvids-amazigh"), ("7506710", "dvids-fnideq-school"), ("7506715", "dvids-fnideq-school"),
                     ("7506716", "dvids-fnideq-school"), ("7129495", "dvids-fnideq-school"), ("7347081", "dvids-fnideq-school"),
                     ("7129488", "dvids-fnideq-school"),
                     ("285193", "dvids-amazigh"), ("285191", "dvids-amazigh"), ("285192", "dvids-amazigh"), ("285195", "dvids-amazigh")]}
LOC = {"morocco": r"(,\s*|^)MA$|morocc"}
TOPIC = (r"berber|amazigh|tradition|folk|danc|music|cultur|heritage|medina|mosque|kasbah|souk|market|school|student|teacher|"
         r"educat|child|USAID|humanitarian|medical|clinic|patient|dental|veterinar|civic|communit|village|artisan|craft|"
         r"festival|women|farm|agricult|youth|reading|library|museum|histor|earthquake|relief|entrepreneur|universit|"
         r"literacy|water|health|donat|orphan|hospital")
NOT_TOPIC = r"live[- ]fire|weapon|rifle|howitzer|artillery|missile|tank\b|tanks\b|airborne jump|parachut|bomb|ordnance|machine gun|sniper|mortar"
BLOCK = (r"\bISIS\b|\bISIL\b|daesh|islamic state|al[- ]qa'?ida|al[- ]qaeda|\bAQIM\b|\bJNIM\b|murabitoun|\bMUJAO\b|hamas|"
         r"hezbollah|hizbollah|taliban|polisario|terroris")
MAX_PAGES = 250
LIC = ("Public domain (US government work; DVIDS marks the image PUBLIC DOMAIN; DVIDS terms: "
       "https://www.dvidshub.net/about/copyright, https://api.dvidshub.net/docs/copyright)")


def text(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<br\s*/?>", "\n", h or "")).replace("\n", " ")).strip() if h else ""


def strip(h):
    return re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<br\s*/?>", "\n", h or "")))).strip()


def parse(s):
    m = lambda p: (re.search(p, s, re.S) or [None, None])[1]
    rows = {a.strip(): strip(b) for a, b in re.findall(r"<td>([^<]+):</td>\s*<td>(.*?)</td>", s, re.S)}
    cap = None
    g = re.search(r'<div class="uk-grid">\s*<div[^>]*image_details', s)
    if g:
        a = s.rfind("<p>", 0, g.start()); b = s.rfind("</p>", 0, g.start())
        if 0 <= a < b: cap = s[a + 3:b]
    author = m(r'rel="dct:creator"><span property="dct:title">([^<]+)</span>')
    unit = re.findall(r'href="/unit/([^"#?]+)"', s)
    return {"title": html.unescape(m(r'<meta property="og:title" content="([^"]*)"') or ""),
            "caption": strip(cap) if cap else html.unescape(m(r'<meta property="og:description" content="([^"]*)"') or ""),
            "image": m(r'<meta name="twitter:image" content="([^"]+)"') or m(r'<meta property="og:image" content="([^"]+)"'),
            "url": m(r'<meta property="og:url" content="([^"]+)"'),
            "public_domain": 'class="public-domain"' in s, "author": html.unescape(author) if author else None,
            "unit": unit[0] if unit else None, "info": rows,
            "links": sorted(set(re.findall(r'href="/image/(\d+)/', s)))}


def credit_ok(p):
    cap = p["caption"]; credit_lines = re.findall(r"(?:Photo by|Credit:|Courtesy)[^\n]{0,160}", cap, re.I)
    blob = " ".join(credit_lines + [p["author"] or ""])
    if re.search(r"courtesy", blob, re.I) and not re.search(r"USAID|U\.S\.|US Army|US Navy|U\.S\. Embassy", blob): return False, "courtesy photo"
    if re.search(r"royal moroccan|(?-i:\bFAR\b)|forces arm[ée]es|getty|reuters|AFP|©|copyright", blob, re.I): return False, f"credited to a non-US party: {blob[:150]}"
    if not (p["author"] or credit_lines): return False, "no credit line"
    return True, blob


def main():
    country = sys.argv[1]; done = load_manifest(); loc = re.compile(LOC[country], re.I)
    queue = [(i, row) for i, row in SEEDS[country]]; seen = set(i for i, _ in queue); fetched = 0; log = []; n = 0
    while queue and fetched < MAX_PAGES:
        pid, row = queue.pop(0)
        rel = f"images/dvids/{pid}.jpg"
        try:
            s = fetch(f"https://www.dvidshub.net/image/{pid}", L_WWW)[0].decode("utf8", "replace"); fetched += 1
        except Exception as e:
            log.append({"id": pid, "kept": False, "reason": f"page failed: {str(e)[:80]}"}); continue
        p = parse(s); where = p["info"].get("Location", "")
        in_country = bool(loc.search(where))
        if in_country:
            for l in p["links"]:
                if l not in seen: seen.add(l); queue.append((l, row))
        hay = p["title"] + " " + p["caption"]
        reason = None
        if not in_country: reason = f"location '{where}' not in the country"
        elif re.search(BLOCK, hay, re.I): reason = "hard block: mentions an armed group"
        elif not p["public_domain"]: reason = "not marked PUBLIC DOMAIN"
        elif not re.search(TOPIC, hay, re.I) or re.search(NOT_TOPIC, hay, re.I): reason = "not a cultural or humanitarian subject"
        if not reason:
            ok, why = credit_ok(p)
            if not ok: reason = why
        if reason:
            log.append({"id": pid, "title": p["title"], "location": where, "kept": False, "reason": reason}); continue
        if already_have(done, rel): continue
        try:
            data = fetch(p["image"], L_IMG, timeout=300)[0]; write_file(rel, data)
        except NotAnImage:
            log.append({"id": pid, "title": p["title"], "kept": False, "reason": "image host returned no image"}); continue
        page = p["url"] or f"https://www.dvidshub.net/image/{pid}"
        credit = (p["author"] + ", " if p["author"] else "") + (p["unit"] or "") + " via DVIDS"
        cl = re.findall(r"(?:Photo by|Credit:)[^\n]{0,160}", p["caption"], re.I)
        if cl: credit = cl[-1].strip() + " (via DVIDS)"
        meta = {"title": p["title"], "credit": credit, "author": p["author"], "unit": p["unit"], "licence": "Public domain (US government work)",
                "licence_as_stated": "PUBLIC DOMAIN (DVIDS)", "terms_url": "https://www.dvidshub.net/about/copyright",
                "date": p["info"].get("Date Taken"), "date_posted": p["info"].get("Date Posted"), "location": where,
                "virin": p["info"].get("VIRIN"), "original_resolution": p["info"].get("Resolution"),
                "saved_rendition": "2000 px wide (DVIDS thumbs/2000w_q95); the original is behind /download/, disallowed by robots.txt",
                "description": p["caption"], "source_page": page, "image_url": p["image"], "photo_id": pid, "catalogue_row": row,
                "caution": "Identifiable people, including children: review likeness and child-protection rules before publication; do not imply endorsement."}
        record("dvids", pid, rel, p["image"], LIC, {"kind": "image", "title": p["title"][:200], "page": page, "catalogue_row": row})
        jrel = f"images/dvids/{pid}.json"
        write_file(jrel, json.dumps(meta, ensure_ascii=False, indent=1).encode("utf8"))
        record("dvids", pid, jrel, page, LIC, {"kind": "image-metadata", "catalogue_row": row})
        log.append({"id": pid, "title": p["title"], "kept": True, "local_path": rel, "bytes": len(data)}); n += 1
        print("saved", rel, p["title"][:60], flush=True)
    with open("logs/dvids-images.jsonl", "a", encoding="utf8") as fh:
        for e in log: fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(f"{fetched} pages read, {n} saved, {sum(1 for e in log if not e['kept'])} skipped, {len(queue)} left in queue", flush=True)


if __name__ == "__main__":
    main()
