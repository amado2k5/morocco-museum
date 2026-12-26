"""Shared pieces for the open-museum harvest (Library of Congress, SMK, Rijksmuseum, Mia, Yale, Paris Musees, ANS,
Albert-Kahn, NYPL, ETH e-pics): the Morocco test, the content screens, per-host politeness and the save helpers.

Every source script imports this and common.py, so every file lands in manifests/harvest_manifest.jsonl with a
license_class. Layout: museums/<source>/metadata/<id>.json and museums/<source>/images/<id>.<ext>.

  - polite(): at most 1 request per second per host, slower when robots.txt asks for a Crawl-delay, and never a URL
    that robots.txt disallows for our user agent.
  - morocco_terms(): which words of a record tie it to Morocco (strong terms only; "Maghreb", "Barbary", "Moorish"
    alone are too broad and do not count).
  - screen(): drops anything naming a designated terrorist organisation and figurative pictures titled as the
    Prophet; flags human remains as {"sensitive": "human-remains"}.
"""
import json, os, re, sys, threading, time, urllib.parse, urllib.request, urllib.robotparser
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, UA, RateLimiter, fetch, load_manifest, already_have, write_file, record, NotAnImage

MAX_IMAGES = 3000

# --- politeness ------------------------------------------------------------------------------------------------
_limiters, _robots, _plock = {}, {}, threading.Lock()


class RobotsDisallowed(Exception):
    pass


def _robots_for(host_url):
    if host_url in _robots: return _robots[host_url]
    rp = urllib.robotparser.RobotFileParser()
    try:
        req = urllib.request.Request(host_url + "/robots.txt", headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=30) as r:
            rp.parse(r.read().decode("utf8", "replace").splitlines())
    except Exception:
        rp.parse([])   # no robots.txt (404 or unreachable): everything allowed
    _robots[host_url] = rp
    return rp


def polite(url, **kw):
    """fetch() with robots.txt respected and at most one request per second per host (or the host's Crawl-delay)."""
    p = urllib.parse.urlsplit(url); host_url = f"{p.scheme}://{p.netloc}"
    with _plock:
        rp = _robots_for(host_url)
        if host_url not in _limiters:
            delay = max(1.0, float(rp.crawl_delay(UA) or 0))
            _limiters[host_url] = RateLimiter(1.0 / delay)
    if not rp.can_fetch(UA, url):
        raise RobotsDisallowed(url)
    return fetch(url, _limiters[host_url], **kw)


def get_json(url, **kw):
    data, _, _ = polite(url, **kw)
    return json.loads(data)


# --- the Morocco test -------------------------------------------------------------------------------------------
STRONG = [
    (r"morocc\w*|maroc\w*|marokk\w*|marrueco\w*|marocc\w*|marocain\w*|marroqu\w*|fas\s+mint|المغرب الأقصى|مراكش", "i"),
    (r"\bFe[sz]\b|\bFès\b|\bFas\b(?=,|\s+mint|\s+\(|\s+el)|Fās|فاس", ""),
    (r"marrakech|marrakesh|marrakush|marrakesch|marrākush|maroqush|marraquex", "i"),
    (r"\bmekn[eè]s\b|\bmiknas\b|\bmequinez\b|مكناس", "i"),
    (r"\btangier\w*|\btanger\b|\btánger\b|\btanja\b|\btingis\b|طنجة", "i"),
    (r"\bt[eé]t[ou]u?[aá]n\b|\btetouan\b|\btetuan\b|\btittawin\b|تطوان", "i"),
    (r"\bmogador\b|\bessaouira\b|\bsouira\b|الصويرة", "i"),
    (r"\bSalé\b(?!\s+(?:de|des|du|of)\b)|\bSallee\b|\bSallé\b|\bSalee\b|سلا\b", ""),
    (r"(?<!Col )(?<!col )\bRabat\b(?! \(val\))(?!-vorm)|\bRABAT\b|الرباط", ""),
    (r"\bcasablanca\b|\bdar el beida\b|\bagadir\b|\btaroudan?n?t\b|\btiznit\b|\bfiguig\b|\boujda\b|\bguelmim\b", "i"),
    (r"\bSaf[fi]i\b|\bAsfi\b", ""),
    (r"\blarache\b|\bel[- ]?araish\b|\balcazarquivir\b|\bksar el[- ]kebir\b|\bazemmour\b|\bazamor\b|\bmazagan\b|\bel jadida\b", "i"),
    (r"\bceuta\b|\bsabta\b|\bmelilla\b|سبتة", "i"),
    (r"\bchefchaouen\b|\bchaouen\b|\bxauen\b|\bouarzazate\b|\btafil[a]?l[e]?t\b|\bsijil?m[aā]s+a\b|سجلماسة|\baghm[aā]t\b|أغمات|\btinm[ae]l\b", "i"),
    (r"\bvolubilis\b|\bwalili\b|\blixus\b|\bbanasa\b|\bthamusida\b|\bmauretania tingitana\b", "i"),
    (r"\bSouss?\b(?=[ -](?:valley|region|Massa)|,)|\bSouss\b|\bdr[aâ]a\b(?= valley| river|,)", ""),
    (r"\bRif(?= Mountains| War| region| Republic|kabyl|oorlog|-oorlog|krieg|gebergte)|\b(?:the|du|le|el|al-|of the) Rif\b|\bRiff(?:ian|s)?\b|\bRif(?:fi|ai)n\w*|\bRifi\b", ""),
    (r"\b(?:high|middle|anti|haut|moyen)[- ]atlas\b|\batlas mountains\b|\batlasgebergte\b|\batlasbjerg\w*", "i"),
    (r"\bberber\w*|\bamazigh\w*|\bimazighen\b|\btamazi[gɣ]ht\b|\btashelh?[ie]?y?t\b|\bchleuh\b|\bshilha\b|\bzayane\b|\bzaian\b", "i"),
    (r"\balmoravid\w*|\balmohad\w*|\bmarinid\w*|\bmerinid\w*|\bwattasid\w*|\bsa['ʿ’]?a?dian\w*|\bsaadien\w*|\balaouite\w*|\b[ʿ']?alawi dynasty|\bidrisid\w*|\bfilali\b", "i"),
    (r"\bMoulay\b|\bMulai\b|\bMuley\b|\bmellah\b", ""),
]
STRONG = [re.compile(p, re.I if f == "i" else 0) for p, f in STRONG]
HAT = re.compile(r"\b(?:a|the|red|his|her|their|wearing|with|in|and|black|felt|tall|turkish|ottoman|tasselled|tasseled|egyptian)\s+fez(?:zes|es)?\b|\bfez(?:\s+|-)(?:cap|hat|maker|makers)\b", re.I)
FABRIC = re.compile(r"cr[eê]pe[- ]?(?:de[- ]chine[- ])?marocain\w*|marocain[- ]?cr[eê]pe|\b(?:en|de|du|in) marocain\b", re.I)
FASHION = re.compile(r"\b(?:robe|toilette|manteau|costume tailleur|Feuillets de l'élégance|Très Parisien|Gazette du Bon Ton|Art - Goût - Beauté|Journal des Dames|modeplaat|modeprent)\b", re.I)
MALTA = re.compile(r"\bmalta\b|\bgozo\b|\bmdina\b", re.I)


def morocco_terms(*texts):
    """Strong Moroccan terms found in the texts (empty list: no tie to Morocco)."""
    text = " | ".join(t for t in texts if t)
    text = HAT.sub(" ", text)
    text = FABRIC.sub(" ", text)
    if FASHION.search(text): text = re.sub(r"\bmarocaine?s?\b|\bfez\b|\bcasablanca\b", " ", text, flags=re.I)
    text = re.sub(r"\b(?:jazz ?club|club|bar|café|cafe|bioscoop|cinema|film) Casablanca\b", " ", text, flags=re.I)
    if re.search(r"cura[cç]ao|antill", text, re.I): text = re.sub(r"\bRif\b", " ", text)
    found = []
    for rx in STRONG:
        for m in rx.finditer(text):
            w = m.group(0).strip()
            if rx.pattern.startswith(r"\brabat") and MALTA.search(text): continue
            if w.lower() not in [f.lower() for f in found]: found.append(w)
    return found


# --- content screens --------------------------------------------------------------------------------------------
BLOCKED = re.compile(r"\b(?:ISIS|ISIL|Daesh|Da'esh|Al[- ]Qa[e']?ida|Al[- ]Qaeda|AQIM|Hamas|Hezbollah|Hizbollah|Hizbullah|Taliban|Boko Haram|"
                     r"Lashkar|Jaish[- ]e|Al[- ]Shabaab|Jemaah Islamiyah|Ansar al[- ]Sharia|Ansar Dine|Hizb ut[- ]Tahrir|JNIM|MUJAO|"
                     r"Al[- ]Murabitoun|Houthi\w*|Ansarallah|IRGC|Dabiq|Rumiyah|Amaq|As[- ]Sahab|Inspire magazine)\b")
NOT_BLOCKED = re.compile(r"Marj Dabiq|Ibn Hamas|Tafsir al-Manar", re.I)
PROPHET = re.compile(r"\b(?:prophet|profeet|profet|propheten|prophète|profeta|mahomet|mahoma|mohammed the prophet)\b", re.I)
FIGURATIVE = re.compile(r"paint|print|drawing|photo|engrav|etching|lithograph|woodcut|miniature|illustrat|portrait|schilder|prent|tekening|maleri|tegning|grafik|kobberstik|gravure|dessin|peinture|estampe", re.I)
REMAINS = re.compile(r"human remains|\bskull\w*|\bskeleton\w*|\bmumm(?:y|ies|ified)\b|\bcrani(?:um|a)\b|\bcorpses?\b|\bcadavers?\b|\bdead bod(?:y|ies)\b|"
                     r"severed heads?|decapitat\w*|\bbeheaded\b|\bheads? (?:on|over) the (?:gate|wall)|\bbones? of\b|\blijk(?:en)?\b|\bschedel\w*|"
                     r"\bkranie\w*|\bskelet\w*|\bcadavre\w*|\bcrâne\w*|\bossements\b|\bmomie\w*", re.I)


def screen(title, text, kind=""):
    """(keep, reason, extra): keep=False for blocked organisations and figurative pictures titled as the Prophet."""
    if BLOCKED.search(NOT_BLOCKED.sub(" ", f"{title} {text}")): return False, "blocked-organisation", {}
    if PROPHET.search(title or "") and FIGURATIVE.search(f"{kind} {text}"): return False, "prophet-depiction", {}
    extra = {"sensitive": "human-remains"} if REMAINS.search(f"{title} {text}") else {}
    return True, "", extra


# --- saving -----------------------------------------------------------------------------------------------------
def safe_id(x):
    s = re.sub(r"[^A-Za-z0-9._-]+", "-", str(x)).strip("-.")
    return s[:120] or "x"


def year_of(text):
    """Earliest plausible year in a date string, for ordering (oldest first); 9999 when none."""
    ys = [int(y) for y in re.findall(r"(?<!\d)(\d{3,4})(?!\d)", str(text or "")) if 300 <= int(y) <= 2030]
    return min(ys) if ys else 9999


class Saver:
    def __init__(self, source, license_):
        self.source, self.license = source, license_
        self.done = load_manifest()
        self.counts = {"records_kept": 0, "metadata_saved": 0, "images_saved": 0, "images_already": 0,
                       "not_image": 0, "image_errors": 0, "sensitive": 0}
        self.errors = []
        self.kept = set()

    def meta(self, rid, raw, harvest, source_url):
        rid = safe_id(rid)
        self.kept.add(rid)
        rel = f"museums/{self.source}/metadata/{rid}.json"
        self.counts["records_kept"] += 1
        if harvest.get("sensitive"): self.counts["sensitive"] += 1
        if already_have(self.done, rel): return rel
        body = {"_harvest": {"source": self.source, "id": rid, "license": self.license, **harvest}, "record": raw}
        write_file(rel, json.dumps(body, ensure_ascii=False, indent=1).encode())
        record(self.source, rid, rel, source_url, harvest.get("license") or self.license,
               {"kind": "metadata", "title": (harvest.get("title") or "")[:300], **({"sensitive": harvest["sensitive"]} if harvest.get("sensitive") else {})})
        self.counts["metadata_saved"] += 1
        return rel

    def image(self, rid, url, license_=None, ext=None, extra=None, timeout=180, tries=6):
        rid = safe_id(rid)
        ext = ext or (os.path.splitext(urllib.parse.urlsplit(url).path)[1].lower() or ".jpg")
        if ext not in (".jpg", ".jpeg", ".png", ".tif", ".tiff", ".gif", ".jp2", ".webp"): ext = ".jpg"
        rel = f"museums/{self.source}/images/{rid}{ext}"
        if already_have(self.done, rel):
            self.counts["images_already"] += 1; return rel
        try:
            data, final, _ = polite(url, timeout=timeout, tries=tries)
            write_file(rel, data)
        except NotAnImage as e:
            self.counts["not_image"] += 1; self.errors.append(f"{rid}: {str(e)[:150]}"); return None
        except Exception as e:
            self.counts["image_errors"] += 1; self.errors.append(f"{rid}: {str(e)[:150]}"); return None
        record(self.source, rid, rel, url, license_ or self.license, {"kind": "image", **(extra or {})})
        self.counts["images_saved"] += 1
        return rel

    def prune(self):
        """After a complete run: withdraw files of records saved by an earlier run that no longer pass the screens."""
        from datetime import datetime, timezone
        from common import MANIFEST, _lock
        n = 0
        for sub in ("metadata", "images"):
            d = os.path.join(ROOT, "museums", self.source, sub)
            if not os.path.isdir(d): continue
            for name in os.listdir(d):
                if name.startswith("._") or name.endswith(".part"): continue
                rid = name[:-5] if sub == "metadata" else os.path.splitext(name)[0]
                base = rid.rsplit(".", 1)[0] if sub == "images" and (rid.endswith(".obv") or rid.endswith(".rev")) else rid
                if base in self.kept: continue
                rel = f"museums/{self.source}/{sub}/{name}"
                os.remove(os.path.join(d, name)); n += 1
                with _lock, open(MANIFEST, "a", encoding="utf8") as f:
                    f.write(json.dumps({"source": self.source, "source_id": base, "local_path": rel, "source_url": "", "license": "",
                                        "license_class": "withdrawn", "sha256": None, "file_size_bytes": 0, "withdrawn": True,
                                        "reason": "failed the Morocco or content screen on re-check; file deleted",
                                        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}) + "\n")
        self.counts["withdrawn_files"] = n

    def report(self, **more):
        out = {**self.counts, **more}
        p = os.path.join(ROOT, "museums", self.source, "harvest-summary.json")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w") as f: json.dump({**out, "errors": self.errors[:50], "license": self.license}, f, indent=1, ensure_ascii=False)
        print(json.dumps(out, indent=1, ensure_ascii=False))
        for e in self.errors[:15]: print("ERROR", e)
