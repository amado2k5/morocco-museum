# Unowned catalogue rows: harvest report (25 December 2026)

Ten rows from `catalogue/web-sources.jsonl` that no other harvester owned. Every file kept went through
`scripts/common.py` `record()` and is in `manifests/harvest_manifest.jsonl` with its source, URL, licence text and
licence class. All figures below were re-counted from the manifest after the last run, and every manifest line was
checked against the file on disk (same size).

**Totals: 492 files, 842.7 MB.** Six rows harvested in full or in part. Four rows (tafra-data, megillat-sebastiano,
nli-moroccan-jewish-archives, af-airlift-morocco) got nothing, each for the reason given below.

New scripts (one per source family, built on `common.py`): `scripts/sefaria.py`, `scripts/esa.py`, `scripts/nasa.py`
(`images` and `captions` modes), `scripts/dvids.py`. Run from the working folder, e.g. `python3 scripts/esa.py morocco`.
They skip work already done (`already_have`). Skip reasons are logged in `logs/esa-images.jsonl`,
`logs/nasa-library-images.jsonl` and `logs/dvids-images.jsonl`.

User agent on every request: `islam.museum research (https://islam.museum)`. At most one request per second per
host; the ESA search API ran at one request every 4 seconds after it answered 429 at about one a second.

## robots.txt, host by host

| Host | robots.txt | Effect |
|---|---|---|
| tafra.ma | unreachable: TLS certificate expired 7 Dec 2026 | not harvested |
| opensiddur.org | `Allow: /`, Content-Signal `search=yes, ai-train=no, use=reference` | allowed, but every page is a Cloudflare challenge |
| www.nli.org.il, iiif.nli.org.il | "Security Check — nli.org.il" challenge page (403), even for robots.txt | not harvested |
| api.nli.org.il | none (404) | answers `API_KEY_MISSING`; a key needs registration |
| www.sefaria.org | disallows only /activity/, login and register | used (versions and index API) |
| storage.googleapis.com (sefaria-export bucket) | none (404) | used |
| www.dvidshub.net | disallows /search/, /download/, /tags/, /ajax/ and others | image pages only; no search, no /download/ |
| api.dvidshub.net | `Disallow: /api/` | not used (the API also needs a key) |
| d1ldvf68ux039x.cloudfront.net (DVIDS images) | none (404) | used |
| www.af.mil, media.defense.gov | "Access Denied" (Akamai 403) for robots.txt and the home page | not harvested |
| www.esa.int | `Disallow:` (empty) | used (search API and media pages) |
| media.esa.int | none (404) | used |
| science.nasa.gov | `Allow: /` | used (WordPress API, captions) |
| svs.gsfc.nasa.gov, earthobservatory.nasa.gov | redirect to science.nasa.gov | as science.nasa.gov |
| **assets.science.nasa.gov** | **`User-agent: * Disallow: /`** | **no Earth Observatory, Landsat or SVS media downloaded** |
| images-api.nasa.gov | none (404) | used |
| images-assets.nasa.gov | S3 AccessDenied (no file) | used (robots.txt unavailable, RFC 9309 4xx) |

## Row by row

### tafra-data (Tafra, CC BY 4.0): not harvested
- The TLS certificate of `https://tafra.ma` (Let's Encrypt, CN=tafra.ma) expired on 7 December 2026, and plain HTTP
  redirects to HTTPS. Neither robots.txt nor the data pages can be read over a verified connection. I did not turn
  off certificate checks, because a file from an unverified host has no trustworthy provenance.
- No mirror by Tafra was found. The open.africa dataset "Elections communales par circonscription Maroc 2015" comes
  from elections.ma, not from Tafra, so it is not a substitute for this row.
- To do: retry once the certificate is renewed (`curl -I https://tafra.ma/donnees/`).

### megillat-sebastiano (Open Siddur, CC BY-SA 4.0): not harvested
- robots.txt allows crawling. But both `https://opensiddur.org/?p=57706` and the WordPress API
  (`/wp-json/wp/v2/posts/57706`) return a Cloudflare "Just a moment… Enable JavaScript and cookies" challenge
  (HTTP 403). The rules forbid getting around a bot challenge, so the source was skipped.
- I did not use third-party copies such as the Wayback Machine, because that would also get around the challenge.
- Note for later: the site's Content-Signal says `ai-train=no`, so a future copy must not be used for AI training.

### nli-moroccan-jewish-archives (National Library of Israel): not harvested, no metadata either
- `www.nli.org.il` and `iiif.nli.org.il` answer every request, robots.txt included, with a "Security Check" bot
  challenge (403). The catalogue's example item `NNL_CAHJP990043512910205171` was refused the same way.
- The Open Library API (`api.nli.org.il/openlibrary/search`) answers `API_KEY_MISSING`. A key needs registration,
  which would mean creating an account, so it was not requested.
- Open item: the founder could request an NLI API key. Then the public-domain Morocco items (MA-P-25 and others) can be
  listed by rights statement and downloaded.

### sefaria-or-hachaim (Sefaria): harvested, 6 files, 4.3 MB
- Folder: `texts/sefaria/Or HaChaim on Genesis/`. Classes: cc0 3, cc-by 2, pd 1.
- Source: one version-specific JSON per version from Sefaria's public export bucket
  (`storage.googleapis.com/sefaria-export/json/Tanakh/Acharonim on Tanakh/Or HaChaim/Torah/Or HaChaim on Genesis/…`).
  Each version's licence was read from the Sefaria versions API.
- Kept (5 texts):
  - Hebrew "Sefaria Vocalized Edition" (CC0)
  - Hebrew "On Your Way" (Public Domain)
  - English "Sefaria Community Translation" (CC0)
  - English "Or Hachayim, trans. Eliyahu Munk" (CC-BY)
  - English "Yalkut, Sifsei Chachomim Chumash, Metsudah Publications, 2009" (CC-BY)
- `_versions.json` (cc0, facts only) lists all 8 versions with their licence and whether each was kept.
- Skipped, licence "unknown":
  - "Rabbi Mike Feuer, Jerusalem Anthology"
  - "On Your Way " (the duplicate with a trailing space)
  - the Portuguese "Publicado em 5784, Saymon Pires da Silva"
- The `merged.json` files were not taken, because they mix editions with different licences.

### dvids-amazigh (DVIDS): harvested, 98 files (49 images + 49 JSON), 36.2 MB, us-gov
- Folder: `images/dvids/`. Each image has a JSON with title, credit, licence, date, location, VIRIN, original
  resolution, description, source page and catalogue row.
- What was kept:
  - 41 images from African Lion 2021 in Tafraoute (6–7 June 2021, MSgt/Tech. Sgt. Colton Elliott, U.S. Army
    Southern European Task Force, Africa). They show Berber folk dancers at the welcome ceremony, including the
    catalogue's example 6683733, and the Military Medical Surgical Field Hospital treating Moroccan patients (eye,
    dental, general care).
  - 8 images from African Lion 2010 (Maj. Paul Greenberg, Marine Corps Forces Europe): a Fes el Bali medina and
    Volubilis tour, a tannery and tea in a medina restaurant.
- Rules applied:
  - The page shows PUBLIC DOMAIN.
  - The Location is Morocco.
  - The caption is about culture, health, education or community. Pictures of exercises and weapons were excluded.
  - The credit is a US service member or a US agency. Courtesy photos and other credits were excluded.
  - The hard-block word list found no matches.
- Skipped: 3 African Lion 2021 pictures (6683740–6683742) that are not about a cultural or humanitarian subject.
- Limits:
  - The **2000-px rendition** (`thumbs/…/2000w_q95.jpg`) was saved, not the original. The originals (for example
    5567×3711) are only behind `/download/`, which robots.txt disallows.
  - Discovery was limited to the galleries and related-image links on the seed pages. `/search/` is disallowed, the
    API needs a key, and the RSS feed carries only the latest items.
- Caution, written into every JSON: identifiable people, including patients, appear in these pictures. Review
  likeness rules before publication, and do not imply endorsement.

### dvids-fnideq-school (DVIDS, USAID/Morocco): harvested, 38 files (19 images + 19 JSON), 15.1 MB, us-gov
- Folder: `images/dvids/` (the JSON field `catalogue_row` says which row each image belongs to).
- Kept: 19 USAID Bureau for the Middle East photographs from 2022:
  - "Chaima's First School Year in Morocco" (Fnideq, credit USAID/Morocco)
  - Visit to the Lalla Asmaa Foundation (5 images)
  - Inclusive Socio-Economic Development launch in Beni Mellal-Khenifra
  - H2O Maghreb closing ceremonies and trainer
  - women's cooperatives (Wardat al Atlas in Ouaouizeght, Ennour Tanougha, Ahilal Boutout in El Ksiba)
  - artisan Abderrahim Assim in Marrakech (2 images)
  - the civic-education Citizen Lab
  - youth cultural-club training (2 images)
  - a State Department visit to USAID partners
- Credits are "Photo by …, USAID" or "Credit: USAID/Morocco".
- Skipped:
  - 7506715 and 7506716 ("USAID Visit to National Program for Reading School"): no credit line on the page, so they
    are not attributed to USAID/Morocco.
  - 7347081: the location is Yemen.
- Same 2000-px limit as above. The JSON carries a child-protection caution.

### af-airlift-morocco (af.mil): not harvested
- `www.af.mil` and `media.defense.gov` answer our user agent with "Access Denied" (Akamai, HTTP 403) on robots.txt
  and on the home page. That is a block, and I did not try another user agent or route.
- The 2004 Al Hoceima relief photographs were therefore not downloaded.
- Possible later route: the same photos may be on DVIDS, but finding them needs DVIDS search, which robots.txt
  disallows, or an API key.

### esa-ouarzazate (ESA): harvested, 24 files (12 images + 12 JSON), 526.1 MB, cc-by-sa
- Folder: `images/esa/`. Discovery used `www.esa.int/api/search` (multimedia, images) for 21 Moroccan place words.
- An image was kept only when:
  - its media page states "CC BY-SA 3.0 IGO or ESA Standard Licence" (we use the CC BY-SA 3.0 IGO option), and
  - its title names a Moroccan place, or its description names Morocco.
- The original file was saved from `media.esa.int`: a TIFF where the API offered one, otherwise a JPEG.
- Kept:
  - "Earth from Space: Ouarzazate, Morocco" (2026, TIFF 43.9 MB; Noor solar plant, El Mansour Eddahbi reservoir)
  - "Marrakesh, Morocco" (2016)
  - "Ouarkziz crater" (2016)
  - "Africa's Atlas Mountains" (2009)
  - "Sahara's end" (2012, central Morocco)
  - "Sahara whips up a dust storm over Canary islands" (2026, over southern and central Morocco)
  - "Strait of Gibraltar" (2021, TIFF 344.5 MB), "The Strait of Gibraltar" (2010) and two "Spain, Strait of
    Gibraltar – ASAR" (2002)
  - "Zooming into EarthCARE's broadband radiometer first results" (2024, Atlas Mountains)
  - "Volcanic Canaries" (2011, Moroccan coast visible)
- Credits are "ESA" or "contains modified Copernicus Sentinel data (year), processed by ESA".
- Skipped on licence (metadata in `logs/esa-images.jsonl` only):
  - 22 marked "ESA Standard Licence" only, among them Morocco facility, Proba-V Atlas mountains, Discovery over
    southern Morocco and several Strait of Gibraltar views
  - 9 marked "ESA Standard Licence and Additional permission may be required", including the 2023 Morocco
    earthquake fringes, deformation and damage map, and "Fez, Morocco – CHRIS image – 15 March 2002"
  - 1 marked "No ESA licences available"
- Dropped on review, because they only name Morocco in passing: 7 items (Rio de Janeiro, Dakhla in Egypt, central
  Algeria, snow on the Saharan Atlas, an eclipse map, Western Europe temperatures, Atlantic ship tracks). These ids
  are listed in `OFF_TOPIC` in `esa.py`.

### nasa-landsat-morocco (NASA): images blocked by robots.txt on the asset host; captions and an open substitute harvested
- **Earth Observatory, Landsat multimedia and Photojournal images were not downloaded.** Since NASA's move to
  science.nasa.gov, every one of them is served from `assets.science.nasa.gov`, whose robots.txt is
  `User-agent: * / Disallow: /`.
- **Caption page data: 60 JSON files** in `images/nasa/captions/` (us-gov), from the science.nasa.gov WordPress API.
  Each holds the title, date, link, full caption text, credit lines found, and the image URLs listed but not
  downloaded. Examples:
  - Earth Observatory: "Sunny Days in Morocco's Ouarzazate Basin", "Drought Parches Morocco", "Devastation in
    Morocco", "Sandy Sculptures in Morocco's Erg Chebbi", "Ancient Waterways in Morocco", "Morocco's High Atlas
    Mountains" and "Ouarkziz Impact Crater, Algeria" (Djebel Ouarkziz, the catalogue's example)
  - Photojournal: "Star Dunes, Morocco", "Space Radar Image of Eastern Morocco" and "Strait of Gibraltar,
    Perspective with Landsat Image Overlay"
- Kept when the title names a Moroccan place, or the caption names Morocco at least twice. 50 weaker matches were
  dropped.
- **Open substitute: 88 images from the NASA Image and Video Library** (`images-api.nasa.gov`, files from
  `images-assets.nasa.gov`), in `images/nasa/library/<nasa_id>/`. That is 264 files (full-size `~orig` image, the
  library's `metadata.json` and our JSON), 260.7 MB, us-gov.
  - Content: mostly ISS crew Earth observations (66), plus Gemini, Apollo, Skylab and Shuttle photographs and 3 JPL
    images. Subjects include the Moroccan coast, Casablanca, Safi, the Atlas and Anti-Atlas, the Idriss I dam,
    Errachidia, Guercif, Ceuta and the Strait of Gibraltar.
  - These are NASA public-domain Earth images of Morocco, but **not Landsat products**. No Landsat-derived image file
    could be downloaded.
- Skipped on credit (12):
  - 5 ASTER images co-credited to METI/AIST/Japan Space Systems or ERSDAC/JAROS, among them Star Dunes, both
    Anti-Atlas images and two Gibraltar images
  - 1 image credited to Cadi Ayyad University
  - 6 ISS photographs credited to partner astronauts (Alexander Gerst, ESA, ×4; David Saint-Jacques, CSA; Sultan
    Alneyadi, UAE)
- Photographs credited to NASA astronauts were kept.
- Dropped on review: 22 items that only name Morocco in passing, about Algeria, Libya, Spain, the Canary Islands,
  Mars, the Atlas-1 Spacelab module or a NASA social event. These ids are listed in `OFF_TOPIC` in `nasa.py`.

### nasa-svs-north-africa (NASA SVS 14982): caption data only, 2 files, us-gov
- `svs.gsfc.nasa.gov/14982` now redirects to `science.nasa.gov/svs/deserts-of-africa-and-the-middle-east/`. All of
  its media (1080p and 6K MP4/WebM, PRINT and thumbnail JPGs) are on `assets.science.nasa.gov`, which robots.txt
  disallows. **No video or image was downloaded.**
- Saved:
  - `images/nasa/captions/1449215-deserts-of-africa-and-the-middle-east.json` (title, date, producer credit, caption
    text, and the URLs of all 9 media files)
  - the SVS caption page "Dust Plume off the Coast of Morocco, Africa"

## Things the coordinator should know
- **Shared manifest edited:** I removed only lines my own runs had written. That was 58 DVIDS lines from a first run
  whose caption parser was wrong, plus 50 NASA caption, 14 ESA and 66 NASA library lines for items dropped as off
  topic. The files were deleted with them, and those runs were redone or the items were excluded.
  - Each removal was an atomic rewrite that checked the file size had not changed between reading and replacing, so
    no other harvester's line was lost.
  - The check afterwards found 492 manifest lines for these folders and 492 files on disk, with no mismatches.
- No commits, pushes or deploys. No processes other than mine were touched.
- AppleDouble files (`._*`) were deleted inside `texts/sefaria`, `images/esa`, `images/nasa` and `images/dvids`, and
  for the new folders and scripts I created. `datasets/tafra/`, `texts/opensiddur/`, `images/nli/` and
  `images/af-mil/` were not created, because nothing was harvested for them.
- Hard block: the DVIDS pages were screened against the list of armed groups, and nothing matched. No other source
  touched the subject.
- Open items:
  - retry tafra.ma when its certificate is renewed
  - an NLI API key (founder's decision)
  - an Open Siddur copy only if the Cloudflare challenge is lifted for research user agents
  - full-size DVIDS originals and DVIDS search would need a DVIDS API key
  - NASA Earth Observatory, Landsat and SVS media need permission or a host that robots.txt allows
