"""Musee Albert-Kahn, Archives de la Planete (1909-1931): Morocco autochromes, stereographs and film stills, from the
Hauts-de-Seine open data portal (Opendatasoft API v2.1, dataset archives-de-la-planete; opale.hauts-de-seine.fr no
longer resolves).

  python3 scripts/albert_kahn.py morocco

Licence, as the portal states it: "Licence Ouverte (Etalab) pour l'index documentaire et soumis a CGU pour les images";
every record carries its own image licence in licence_reutilisation_1 ("Librement reutilisable (CC-00) - Domaine Public"
or "Librement reutilisable (CC-BY-4.0)"). The image (the portal's 800 px JPEG) is saved only when that field says
"Librement reutilisable"; otherwise metadata and links only.
  museums/albert-kahn/metadata/<inventory>.json, museums/albert-kahn/images/<inventory>.jpg
"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from openmuseum import get_json, morocco_terms, screen, Saver, year_of, MAX_IMAGES

API = "https://opendata.hauts-de-seine.fr/api/explore/v2.1/catalog/datasets/archives-de-la-planete/records"
LICENSE = "Archives de la Planete: index Licence Ouverte (Etalab); images per record (CC0 / CC BY 4.0, Departement des Hauts-de-Seine, musee Albert-Kahn)"
WHERES = ['pays="Maroc"', '"Maroc"', '"Fès"', '"Fez"', '"Tanger"', '"Marrakech"', '"Rabat"', '"Meknès"', '"Salé"', '"Casablanca"']


def main():
    if (sys.argv[1:] or ["morocco"])[0] != "morocco": sys.exit("only 'morocco' is configured")
    sv = Saver("albert-kahn", LICENSE)
    recs = {}
    for w in WHERES:
        off, total = 0, None
        while total is None or off < min(total, 9900):
            d = get_json(f"{API}?{urllib.parse.urlencode({'where': w, 'limit': 100, 'offset': off})}")
            total = d.get("total_count", 0)
            for r in d.get("results") or []:
                recs.setdefault(r.get("identifiant_fakir") or r.get("numero_d_inventaire"), r)
            off += 100
            if not d.get("results"): break
        print(f"{w}: {total}", flush=True)
    skipped = {"no-morocco-tie": 0, "blocked-organisation": 0, "prophet-depiction": 0, "image-not-open": 0, "no-image": 0}
    imgs = []
    from collections import Counter
    inv_count = Counter(r.get("numero_d_inventaire") for r in recs.values())
    for fakir, r in recs.items():
        inv = r.get("numero_d_inventaire") if r.get("numero_d_inventaire") and inv_count[r.get("numero_d_inventaire")] == 1 else fakir
        fields = [r.get(k) for k in ("pays", "lieu", "lieu_actuel", "ville", "lieu_retraite", "legende_originale_titre", "legende_revisee", "mission_serie")]
        terms = morocco_terms(*[str(f) for f in fields if f])
        if not terms or (r.get("pays") and r.get("pays") != "Maroc" and "Maroc" not in str(r.get("lieu_actuel"))):
            skipped["no-morocco-tie"] += 1; continue
        title = r.get("legende_revisee") or r.get("legende_originale_titre") or inv
        ok, why, extra = screen(title, " ".join(str(f) for f in fields if f) + f" {r.get('sujets') or ''}", r.get("procede_technique") or "")
        if not ok: skipped[why] += 1; continue
        lic = r.get("licence_reutilisation_1") or ""
        open_img = lic.startswith("Librement réutilisable")
        photo = (r.get("photo_ftp") or {}).get("url")
        harvest = {"title": title, "original_caption": r.get("legende_originale_titre"), "date": r.get("date_de_prise_de_vue"),
                   "operator": r.get("operateur"), "process": r.get("procede_technique"), "matched_terms": terms,
                   "image_url": photo, "image_license": lic, "image_open": open_img,
                   "url": f"https://collections.albert-kahn.hauts-de-seine.fr/document/{r.get('identifiant_fakir')}",
                   "license": f"metadata Licence Ouverte (Etalab); image: {lic or 'not stated'}", **extra}
        sv.meta(inv, r, harvest, f"{API}?where=numero_d_inventaire%3D%22{urllib.parse.quote(str(inv))}%22")
        if not photo: skipped["no-image"] += 1; continue
        if not open_img: skipped["image-not-open"] += 1; continue
        imgs.append((year_of(r.get("date_de_prise_de_vue")), inv, photo, lic))
    sv.prune()
    imgs.sort()
    for _, inv, photo, lic in imgs[:MAX_IMAGES]:
        cc = "CC0 1.0 (Domaine public)" if "CC-00" in lic else "CC BY 4.0" if "CC-BY" in lic else lic
        sv.image(inv, photo, license_=f"{cc}; Departement des Hauts-de-Seine, musee Albert-Kahn, Archives de la Planete ({lic})", ext=".jpg")
    sv.report(candidates=len(recs), images_open=len(imgs), skipped=skipped)


if __name__ == "__main__":
    main()
