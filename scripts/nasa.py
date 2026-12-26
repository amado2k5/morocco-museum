"""NASA Earth images of a country (public domain US government works) and the caption pages of NASA Science.

  python3 scripts/nasa.py morocco images    # NASA Image and Video Library: images and their metadata
  python3 scripts/nasa.py morocco captions  # science.nasa.gov caption pages (Earth Observatory, Landsat, SVS, Photojournal)

images: the NASA Image and Video Library API (images-api.nasa.gov/search, media_type=image) for the country's words.
An item is kept when its title, description or keywords name the country or one of its places, and its credit
(photographer, secondary_creator and any 'credit' line in the description) names NASA or another US agency only:
items co-credited to METI/AIST/Japan Space Systems (ASTER), ESA, JAXA, universities, companies or a copyright holder
are skipped. The full-size '~orig' file is saved with the item's metadata.json from the library and a JSON of title,
credit, licence, date and description. Files: images/nasa/library/<nasa_id>/.

captions: science.nasa.gov's WordPress search (wp-json/wp/v2/search) for the same words; each post whose title or
text names the country is saved as a JSON of its title, date, link, caption text and the image URLs it shows. The
images themselves are not downloaded: they are served from assets.science.nasa.gov, whose robots.txt says
'Disallow: /'. Files: images/nasa/captions/<post id>-<slug>.json.

Licence: NASA material is not protected by copyright in the US unless noted (https://www.nasa.gov/nasa-brand-center/images-and-media/).
"""
import html, json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from common import RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage, IMAGE_EXT

L_API, L_ASSET, L_SCI = RateLimiter(1.0), RateLimiter(1.0), RateLimiter(1.0)
QUERIES = {"morocco": ["Morocco", "Moroccan", "Marrakesh", "Marrakech", "Casablanca", "Rabat", "Tangier", "Ouarzazate",
                       "Atlas Mountains", "Strait of Gibraltar", "Erg Chebbi", "Ouarkziz", "Agadir", "Fez Morocco",
                       "Draa", "Essaouira", "Landsat Morocco", "Sahara Morocco"]}
PLACES = {"morocco": r"\bmorocc|\bmaroc|marrak|casablanca|\brabat\b|tangier|\btanger|ouarzazate|atlas mountains|anti-atlas|"
                     r"high atlas|erg chebbi|ouarkziz|agadir|\bfez\b|\bf[eè]s\b|\bdr[aâ]a\b|essaouira|meknes|tetouan|nador|"
                     r"oujda|toubkal|souss|sebou|merzouga|al hoceima|ceuta|melilla|strait of gibraltar"}
OK_CREDIT = r"\b(NASA|JPL|Caltech|GSFC|Goddard|JSC|Johnson|KSC|MSFC|Marshall|Langley|Ames|USGS|NOAA|ISS|Expedition|crew|astronaut|Earth Observatory|Landsat)\b"
BAD_CREDIT = r"METI|AIST|Japan|JAXA|\bESA\b|European|DLR|\bASI\b|CNES|Universit|Inc\b|Inc\.|Ltd|AccuSoft|©|copyright|all rights|courtesy of (?!NASA)"
# ISS photographs credited by name are kept only for NASA astronauts (US government employees); photographs credited
# to ESA, CSA, JAXA, UAE or other partner astronauts are skipped.
NASA_ASTRONAUTS = r"Karen Nyberg|Chris Cassidy|Steve Swanson|Reid Wiseman|Tim Kopra|Scott Kelly|Jessica Meir|Christina Koch|Don Pettit|Jeff Williams|Peggy Whitson|Terry Virts|Mark Vande Hei|Kate Rubins"
# Library items dropped on review (25 Dec 2026): about Algeria, Libya, Spain, the Canary Islands, Mars, the Atlas-1
# Spacelab module or a NASA social event; the country is only named in passing.
OFF_TOPIC = {"morocco": tuple("200911150005HQ 200911150006HQ 9255134 PIA18510 iss018e014770 iss012e11144 iss013e23272 "
                              "GSFC_20171208_Archive_e000147 GSFC_20171208_Archive_e001276 GSFC_20171208_Archive_e001798 "
                              "GSFC_20171208_Archive_e001829 PIA01779 iss002e7710 iss006e13988 iss017e006820 iss034e009924 "
                              "iss034e009926 iss034e010180 iss034e010181 iss036e039525 iss067e014093 sts068-228-081".split())}
# Caption pages kept whatever their wording, because a catalogue row names them (post id on science.nasa.gov).
ALWAYS = {"morocco": {1449215: "nasa-svs-north-africa: SVS 14982, Deserts of Africa and the Middle East"}}
LIC = "Public domain (US government work: NASA material is not protected by copyright unless noted; https://www.nasa.gov/nasa-brand-center/images-and-media/)"


def text(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()


def credit_of(m):
    parts = [m.get("photographer") or "", m.get("secondary_creator") or ""]
    for c in re.findall(r"\b(?:image |photo |video )?credits?:\s*([^\n]{3,160})", m.get("description") or "", re.I):
        parts.append(c)
    return " | ".join(p.strip() for p in parts if p and p.strip())


def images(country):
    pat = re.compile(PLACES[country], re.I); done = load_manifest(); seen = {}
    for q in QUERIES[country]:
        url = f"https://images-api.nasa.gov/search?q={urllib.parse.quote(q)}&media_type=image&page_size=100"
        while url:
            c = json.loads(fetch(url, L_API)[0])["collection"]
            for it in c.get("items", []):
                m = it["data"][0]
                if m["nasa_id"] in seen: continue
                hay = " ".join([m.get("title", ""), m.get("description", ""), " ".join(m.get("keywords") or [])])
                if m["nasa_id"] in OFF_TOPIC.get(country, ()): continue
                if pat.search(hay): seen[m["nasa_id"]] = m
            url = next((l["href"] for l in c.get("links", []) if l.get("rel") == "next"), None)
    print(len(seen), "items name the country", flush=True)
    log = []; n = 0
    for nid, m in seen.items():
        credit = credit_of(m)
        if re.search(BAD_CREDIT, credit, re.I):
            log.append({"nasa_id": nid, "title": m.get("title"), "kept": False, "reason": f"credit not US-government only: {credit[:200]}"}); continue
        if credit and not (re.search(OK_CREDIT, credit, re.I) or re.search(NASA_ASTRONAUTS, credit, re.I)):
            log.append({"nasa_id": nid, "title": m.get("title"), "kept": False, "reason": f"credit not recognisably NASA: {credit[:200]}"}); continue
        base = f"images/nasa/library/{nid}"
        assets = [i["href"].replace("http://", "https://") for i in json.loads(fetch(f"https://images-api.nasa.gov/asset/{urllib.parse.quote(nid)}", L_API)[0])["collection"]["items"]]
        orig = next((a for a in assets if "~orig." in a and a.lower().endswith(IMAGE_EXT)), None) or next((a for a in assets if "~large." in a), None)
        if not orig:
            log.append({"nasa_id": nid, "title": m.get("title"), "kept": False, "reason": "no image asset"}); continue
        rel = f"{base}/{os.path.basename(urllib.parse.urlparse(orig).path)}"
        if already_have(done, rel): continue
        try:
            data = fetch(orig, L_ASSET, timeout=900)[0]; write_file(rel, data)
        except NotAnImage:
            log.append({"nasa_id": nid, "title": m.get("title"), "kept": False, "reason": "asset was not an image"}); continue
        except Exception as e:
            log.append({"nasa_id": nid, "title": m.get("title"), "kept": False, "reason": f"download failed: {str(e)[:100]}"}); continue
        page = f"https://images.nasa.gov/details/{nid}"
        record("nasa", nid, rel, orig, LIC, {"kind": "image", "title": (m.get("title") or "")[:200], "page": page})
        md = next((a for a in assets if a.endswith("/metadata.json")), None)
        if md:
            try:
                mrel = f"{base}/metadata.json"; write_file(mrel, fetch(md, L_ASSET)[0])
                record("nasa", nid, mrel, md, LIC, {"kind": "image-metadata"})
            except Exception as e:
                print("metadata failed", nid, str(e)[:80], flush=True)
        meta = {"title": m.get("title"), "credit": credit or f"NASA ({m.get('center')})", "licence": LIC,
                "date": m.get("date_created"), "description": m.get("description"), "description_508": m.get("description_508"),
                "keywords": m.get("keywords"), "center": m.get("center"), "location": m.get("location"),
                "source_page": page, "image_url": orig, "nasa_id": nid}
        jrel = f"{base}/{nid}.json"
        write_file(jrel, json.dumps(meta, ensure_ascii=False, indent=1).encode("utf8"))
        record("nasa", nid, jrel, page, LIC, {"kind": "image-metadata"})
        log.append({"nasa_id": nid, "title": m.get("title"), "kept": True, "local_path": rel, "bytes": len(data)}); n += 1
        print("saved", rel, len(data), flush=True)
    with open("logs/nasa-library-images.jsonl", "a", encoding="utf8") as fh:
        for e in log: fh.write(json.dumps(e, ensure_ascii=False) + "\n")
    print(n, "images saved,", sum(1 for e in log if not e["kept"]), "skipped", flush=True)


def captions(country):
    pat = re.compile(PLACES[country], re.I); done = load_manifest(); posts = {}
    for q in QUERIES[country]:
        page = 1
        while True:
            url = f"https://science.nasa.gov/wp-json/wp/v2/search?search={urllib.parse.quote(q)}&per_page=100&page={page}"
            try:
                body, _, hdr = fetch(url, L_SCI)
            except Exception:
                break
            for r in json.loads(body):
                href = ((r.get("_links") or {}).get("self") or [{}])[0].get("href")
                if href and r["id"] not in posts: posts[r["id"]] = (r, href)
            if page >= int(hdr.get("X-WP-TotalPages") or hdr.get("x-wp-totalpages") or 1): break
            page += 1
    keep_paths = re.compile(r"/earth/|/photojournal/|/svs/|/landsat/|/resource/")
    print(len(posts), "search results", flush=True)
    n = 0
    for pid, (r, href) in posts.items():
        if not keep_paths.search(r["url"]): continue
        slug = r["url"].rstrip("/").rsplit("/", 1)[-1][:120]
        rel = f"images/nasa/captions/{pid}-{slug}.json"
        if already_have(done, rel): continue
        try:
            p = json.loads(fetch(href, L_SCI)[0])
        except Exception as e:
            print("failed", href, str(e)[:80], flush=True); continue
        body = (p.get("content") or {}).get("rendered") or ""
        title = text((p.get("title") or {}).get("rendered"))
        caption = text(body)
        # kept when the title names the country or a place in it, or the caption names the country at least twice
        if pid in ALWAYS.get(country, {}): pass
        elif re.search(r"\bmars\b", title, re.I) or not (pat.search(title) or len(re.findall(r"morocc|maroc", caption, re.I)) >= 2): continue
        imgs = sorted(set(re.findall(r'https://assets\.science\.nasa\.gov/[^"\'\s?]+\.(?:jpe?g|png|tif|gif|mp4|webm)', body)))
        credits = re.findall(r"(NASA[^.]{0,40}(?:image|images|animation|visualization|video)[^.]{0,250}\.)", caption)
        meta = {"title": title, "date": p.get("date"), "modified": p.get("modified"), "link": p.get("link"), "api": href,
                "credit": credits[:5], "licence": LIC, "caption_text": caption,
                "image_urls_not_downloaded": imgs,
                "why_not_downloaded": "assets.science.nasa.gov robots.txt: 'User-agent: * Disallow: /'"}
        write_file(rel, json.dumps(meta, ensure_ascii=False, indent=1).encode("utf8"))
        record("nasa", f"science.nasa.gov/{pid}", rel, p.get("link") or r["url"], LIC, {"kind": "caption", "title": title[:200]})
        n += 1; print("saved", rel, flush=True)
    print(n, "caption pages saved", flush=True)


if __name__ == "__main__":
    {"images": images, "captions": captions}[sys.argv[2]](sys.argv[1])
