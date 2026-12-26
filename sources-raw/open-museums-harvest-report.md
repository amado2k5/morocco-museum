# Open museum collections: Morocco harvest report (25–26 December 2026)

Harvest of openly licensed Moroccan objects and photographs from ten open collections the groundwork had not yet
covered (the Met, Cleveland, Art Institute of Chicago, Walters, Wellcome, Smithsonian, Wikimedia Commons and Internet
Archive books were skipped as already done).

- Scripts: `scripts/openmuseum.py` (shared: robots.txt check, at most 1 request per second per host or the host's
  Crawl-delay, the Morocco test, the content screens, saving and withdrawal), and one script per source, each taking
  `morocco`: `scripts/rijksmuseum.py`, `scripts/mia.py`, `scripts/ans.py`, `scripts/princeton.py`. No script was written for a source that could
  not be reached by an allowed route (see below).
- Layout: `museums/<source>/metadata/<id>.json` (`_harvest` block: title, date, matched Morocco terms, licence,
  image licence, `image_open`, `sensitive`; then the source's own record unchanged) and
  `museums/<source>/images/<id>.jpg`. Every file has a line in `manifests/harvest_manifest.jsonl` with a
  `license_class`; files removed on re-check have a `"withdrawn": true` line.
- Morocco test (`openmuseum.morocco_terms`): a record is kept only when its own fields name Morocco or a Moroccan place,
  people or dynasty (Morocco/Maroc/Marokko, Fez/Fès, Marrakesh, Meknes, Tangier/Tanger, Tetouan, Mogador/Essaouira,
  Salé, Rabat, Casablanca, Safi, Larache, Ceuta, Melilla, Chefchaouen, Tafilalt, Sijilmasa, Volubilis, the Rif, the High
  and Middle Atlas, Berber/Amazigh, Almoravid, Almohad, Marinid, Saadian, Alaouite, Idrisid, Moulay...). "Maghreb",
  "Barbary" and "Moorish" alone do not count. False friends removed after review: the fez hat, the Dutch "rabat"
  (a lace collar), "Sale" (English sale), the "Rif" of Curaçao, crêpe marocain (a fabric), "Grand Atlas" (a book atlas).
- Screens: nothing naming a designated terrorist organisation (none found); figurative pictures titled as the Prophet
  dropped (none found); human remains flagged `"sensitive": "human-remains"` (none found in the kept records).
- Ordering: images oldest first; the 3,000-image cap per source was never reached.

## Totals

| Source | Records kept | Images saved | Status |
|---|---|---|---|
| Library of Congress | 0 | 0 | blocked by a bot check |
| SMK Denmark | 0 | 0 | host unreachable |
| Rijksmuseum | 503 | 321 | done |
| Minneapolis Institute of Art | 239 | 0 | metadata done; image servers unreachable |
| Yale (LUX, YCBA, YUAG) | 0 | 0 | blocked by bot checks |
| Paris Musées | 0 | 0 | needs an account (API token) |
| American Numismatic Society | 1,743 | 307 | done (154 coins have open photographs) |
| Albert-Kahn, Archives de la Planète | 0 | 0 | robots.txt disallows the API; downloads need an account |
| NYPL Digital Collections | 0 | 0 | API needs a token |
| ETH e-pics | 0 | 0 | only an authenticated API; holdings already on Commons |
| Princeton University Art Museum (added) | 68 | 8 | done |
| Te Papa (added) | 0 | 0 | API needs a key, and it timed out |
| Museums Victoria (added) | 0 | 0 | blocked by a bot check |
| MFAH Houston (added) | 0 | 0 | no open licence found |
| Finna (added) | 0 | 0 | blocked by a bot check |
| Science Museum Group (added) | 0 | 0 | robots.txt disallows the API |
| **Total** | **2,553** | **636** | |

## 1. Library of Congress (loc.gov JSON API)

- Kept: 0. Images: 0.
- Every request to `www.loc.gov` with `fo=json` (`/photos/?q=morocco&fo=json`, `/item/<id>/?fo=json`,
  `/collections/?fo=json`) was answered HTTP 403 with a Cloudflare challenge page ("Just a moment..."), tested three
  times over the session (at its start, in the middle and at the end, 25–26 December). That is a bot check, so the source was stopped. robots.txt also disallows `/search`
  and sets `Crawl-Delay: 5` (https://www.loc.gov/robots.txt); the photos, maps and manuscripts paths are allowed.
- Licence (not checked today): items carry their own Rights Advisory, such as "No known restrictions on publication".
- Not harvested for the same reason: the Arabic, Hebrew and Islamic manuscripts collections.
- For the founder: ask the Library for an allowance or a bulk export, or try again from another network.

## 2. SMK Denmark (api.smk.dk)

- Kept: 0. Images: 0.
- `api.smk.dk` (185.153.153.33) and `www.smk.dk` did not answer on port 443 from this machine, tested six times over
  the session (TCP connect timeout). Nothing was harvested and no script was written.
- Licence (Gemini's lead, not verified): CC0 for public-domain works, filtered with `public_domain=true`.

## 3. Rijksmuseum (data.rijksmuseum.nl, Linked Art search API)

- No key needed: the 2025 Linked Art API (`https://data.rijksmuseum.nl/search/collection`) is open. 82 title and
  description searches (Dutch, English and French Moroccan words) gave 639 candidate objects.
- Kept: 503 records (120 had no tie to Morocco in their own text; 16 more were withdrawn on re-check: lace collars,
  "Sale", the Curaçao "Rif", fashion plates naming the fabric). Images: 321, every one marked Public Domain in its own
  record. 182 kept records have no open image (modern photographs and drawings in copyright), so metadata only.
- What it holds: 17th-century Dutch prints of Salé, Tangier and the sultan's court (Moulay Ismail, the embassies),
  19th-century photographs of Tangier and Fez, coins of Mohammed III, 1920s photographs of Fez and Rabat, drawings.
- Licence: metadata CC0 1.0, from the record's `subject_to` Right
  "https://creativecommons.org/publicdomain/zero/1.0/". Images: each record's digital object says "Public Domain",
  with the content "https://creativecommons.org/publicdomain/mark/1.0/". No image was CC0-only.
- Images come from `iiif.micr.io` at no more than 3000 px. Its robots.txt allows all agents and sets
  `Content-Signal: search=yes,ai-train=no,use=reference` (https://iiif.micr.io/robots.txt). The museum's use (display
  in a museum) is not AI training.

## 4. Minneapolis Institute of Art (search.artsmia.org, the same records as the artsmia/collection dump)

- Kept: 239 records out of 1,327 candidates from 22 searches. 1,082 had no tie to Morocco, and 6 more (Laotian ikat
  textiles whose text names Morocco only as a place where the designer worked) were withdrawn by hand. 174 of the 239
  give Morocco as the country. Should be checked:
  - Amazigh pieces whose record names Algeria (2) or no country (4), and a Fulani net from Mali whose text mentions
    Berbers. They pass the Amazigh/Berber rule and are kept.
  - A few records are tied to Morocco only through the curator's text: a Dala'il al-Khayrat manuscript from Niger, a
    Fortuny painting, a Japanese print of foreign peoples, and an Israeli artist born in Morocco.
- Images: 0. 129 kept records (before the ikat withdrawal) are public domain with a valid image, but both Mia image servers were unreachable on
  25–26 December: `iiif.dx.artsmia.org` had no DNS answer and `api.artsmia.org` timed out. The script checks both
  hosts first and saves the images when it is run again. 52 kept records have an image that is not public domain.
- Licence: the metadata is CC0, quoting the GitHub README: "we've published metadata for our artworks as `JSON` under
  a CC0 license" (https://github.com/artsmia/collection). For images the README says: "Images aren't included under
  the same license as this metadata" and "limited non-commercial and educational purposes". Mia's newer open-access
  page (https://collections.artsmia.org/info/open-access) reportedly lets public-domain images be used "freely with no
  restrictions", but that page loads by JavaScript and I could not read it myself. The two texts disagree, so the
  founder should confirm the image terms before the images are used.

## 5. Yale (LUX, Yale Center for British Art, Yale University Art Gallery)

- Kept: 0. Images: 0.
- LUX (`lux.collections.yale.edu/api/search/item`) answered HTTP 202 with `x-amzn-waf-action: challenge`, an AWS WAF
  bot check. YCBA (`collections.britishart.yale.edu`) showed a Cloudflare challenge page. YUAG
  (`artgallery.yale.edu/collections`) answered HTTP 403. Stopped, as the rules require.

## 6. Paris Musées

- Kept: 0. Images: 0.
- The GraphQL API (`apicollections.parismusees.paris.fr/graphql`) answered HTTP 403 "Accès refusé" without an auth
  token, and a token needs an account. The public search page also answered 403. Stopped; the founder decides whether
  to open an account.

## 7. American Numismatic Society (MANTIS, numismatics.org)

- 24 OpenSearch queries (region Morocco; the mints Sijilmasa, Fas, Marrakush, Aghmat, Sabta/Ceuta, Sala, Tanja,
  Rabat, Tilimsan; the Almoravid, Almohad (Muwahhid), Marinid, Idrisid and Alawi/Filali dynasties) gave 1,813
  candidates. Each coin's NUDS XML record was read.
- Kept: 1,743 coins, tied to Morocco by a Moroccan region or mint geogname, a Moroccan dynasty, or the title.
  `matched_terms` and `mint_and_region` show which. Some Almohad coins carry no mint, or a mint outside today's
  Morocco: they are kept as dynasty-tied. Tilimsan is kept only when the record also names Morocco or a Moroccan
  dynasty. The other 70 candidates were dropped.
- Images: 307 (obverse and reverse of all 154 kept coins that have Public Domain photographs; 4 at 1500 px from the IIIF
  server, 303 as the original JPEG). The other open-licence records state an image licence but have no photograph.
  The ANS server answered in 7 to 25 seconds per request on 25–26 December, so images were fetched with a time budget
  and every one was finished. `python3 scripts/ans.py morocco --images-only
  <minutes>` resumes and skips finished files.
- Licence, quoted from each record's `rightsStmt` (for example https://numismatics.org/collection/1960.157.1.xml):
  "Metadata are openly licensed with a Open Data Commons Open Database License (OdbL)". Images: "Public Domain Mark"
  (https://creativecommons.org/choose/mark/), with "No Copyright - United States". Images of modern Moroccan coins
  (20th–21st century) are marked "Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)" and were not saved:
  119 kept coins are metadata only.

## 8. Albert-Kahn, Archives de la Planète

- Kept: 0. Images: 0.
- `opale.hauts-de-seine.fr` no longer resolves. The data is now on the Hauts-de-Seine open data portal (dataset
  `archives-de-la-planete`, 54,998 records, 859 with `pays = Maroc`) and on the portal
  https://collections.albert-kahn.hauts-de-seine.fr.
- The real licence:
  - The dataset's licence field says "Licence Ouverte (Etalab) pour l'index documentaire et soumis à CGU pour les
    images" (https://opendata.hauts-de-seine.fr/explore/dataset/archives-de-la-planete/).
  - Each record has its own image licence. For Morocco: 314 "Librement réutilisable (CC-00) - Domaine Public" and 545
    "Librement réutilisable (CC-BY-4.0)".
  - The terms of use (https://collections.albert-kahn.hauts-de-seine.fr/cgu_media) explain CC0 and CC BY 4.0, then
    say: "Le téléchargement des images est possible après l'acceptation des Conditions Générales d'Utilisation et la
    création d'un compte".
- Why nothing was saved:
  - The portal's robots.txt has `Disallow: /api/` for all agents (https://opendata.hauts-de-seine.fr/robots.txt), and
    every export, including those linked from data.gouv.fr, sits under `/api/`.
  - The portal's search page answered HTTP 403 (Akamai "Access Denied").
  - Image downloads need an account.
  - The images are not under the Licence Ouverte. The brief allowed images only under that licence and otherwise
    metadata and links, and no allowed route to the metadata was left either.
- Disclosure: before I read the full robots.txt, I made 3 probe requests to the `/api/` (dataset metadata, 2 sample
  records, a licence facet). I kept none of that data.
- For the founder: open an account and accept the terms of use, or ask the museum (collection-musee-albert-kahn@hauts-de-seine.fr) for the
  Morocco export. The licences (CC0 and CC BY 4.0) would allow the museum to use the images.

## 9. NYPL Digital Collections

- Kept: 0. Images: 0. `api.repo.nypl.org/api/v2/items/search` answered HTTP 401 "HTTP Token: Access denied." The API
  needs a token (a free account), so the source was stopped as the brief says.

## 10. ETH-Bibliothek e-pics

- Kept: 0. Images: 0.
- The terms allow reuse (https://www.e-pics.ethz.ch/en/ba_use/). Public-domain images "can be freely used for
  private, scientific, non-commercial and commercial purposes" and the others are "licensed under Creative Commons
  BY-SA 4.0". Each image must be credited "at least ETH-Bibliothek Zurich, Image Archive".
- Not harvested: the only programmatic route is the Sharedien API (`api.ethz.sharedien.com`, OAuth, bearer token)
  behind the web app at ba.e-pics.ethz.ch. It is not a documented public API, and using the web app's guest token
  from a script would get past a key wall. The e-pics site also sets `Crawl-delay: 10`.
- ETH has uploaded its public-domain and CC BY-SA images to Wikimedia Commons since 2016
  (https://commons.wikimedia.org/wiki/Category:Media_contributed_by_the_ETH-Bibliothek), which the Commons harvest
  can cover.

## Added at the coordinator's request (26 December): six more sources

### 11. Princeton University Art Museum (data.artmuseum.princeton.edu, open API, no key)

- 19 searches gave 173 candidates. Kept: 68 records (105 had no tie to Morocco). Script: `scripts/princeton.py`.
- Images: 8. The API has no per-record licence field, so an image was saved only when the work was made before 1900,
  has no image or web-use restriction, and has an IIIF image. 60 kept records are metadata only, most of them
  20th-century photographs and drawings.
- Licence: the Image Use page says high-resolution images of works in the Public Domain can be "freely downloaded ...
  for use without seeking approvals" (https://artmuseum.princeton.edu/collections/image-use-and-access). I read that
  wording through a search summary; the page itself was not opened. The Terms and Conditions
  (https://artmuseum.princeton.edu/terms-and-conditions) say the site's text, images and data are protected by
  copyright, so the metadata is kept for its facts only. No robots.txt on data.artmuseum.princeton.edu.

### 12. Te Papa (api.tepapa.govt.nz)

- Kept: 0. The collections API is documented as needing a registered API key (`x-api-key`); I did not verify this
  today, because the request without one timed out.
  `collections.tepapa.govt.nz` robots.txt disallows `/api/` and `/search/` (`Crawl-delay: 5`). Stopped; the founder
  decides whether to register for a key.

### 13. Museums Victoria (collections.museumsvictoria.com.au/api)

- Kept: 0. robots.txt allows `/api/` (it disallows only `/search` and the old PHP pages), but
  `/api/search?query=morocco` answered with a Cloudflare challenge page ("Just a moment..."). That is a bot check, so
  the source was stopped.

### 14. Museum of Fine Arts, Houston

- Kept: 0. No open-access or CC0 statement was found. Its images are licensed commercially through Bridgeman Images,
  and there is no public API. robots.txt on www.mfah.org and emuseum.mfah.org is Cloudflare's managed file (all
  agents allowed, with `Content-Signal: search=yes,ai-train=no,use=reference`). Without an open licence there was
  nothing to harvest.

### 15. Finna (api.finna.fi)

- Kept: 0. `api.finna.fi`, even its robots.txt, answered with a Cloudflare challenge page (HTTP 403). Stopped. Finna's
  usage-rights filter (`usage_rights_str_mv`) would make an open-only harvest easy if the founder obtains access.

### 16. Science Museum Group (collection.sciencemuseumgroup.org.uk)

- Kept: 0. robots.txt for all agents: `Disallow: /api/`, `Disallow: /iiif/`, `Disallow: /*?*`, `Crawl-Delay: 1`. That
  rules out both the JSON API and searches. Stopped. Most of its images are CC BY-NC-SA by its published policy
  (not rechecked today), which would not have qualified anyway.

## Not covered and left open

- Library of Congress, SMK, Yale, Paris Musées, NYPL, Albert-Kahn and ETH, for the reasons above. Each needs a founder
  decision (an account or key) or another try later.
- Mia images (up to 129) are waiting on Mia's image servers; `python3 scripts/mia.py morocco` resumes.
- Te Papa, Museums Victoria, Finna and the Science Museum Group need a key, an allowance or another network.
