# Resolution of Gemini target lists 1 and 2 (morocco.islam.museum)

Checked on 25 December 2026 using the Internet Archive advancedsearch and metadata APIs, the HathiTrust Bib API, the Online Books Page, NYU Arabic Collections Online (ACO), and the official hosts named below. Every request used the user agent `islam.museum research (https://islam.museum)`, with at most one request per second per host (five seconds on the Online Books Page, as its robots.txt asks). Nothing large was downloaded: only metadata, HEAD requests, robots.txt files, and one 158 KB OCR index (the general table of contents of *Revue africaine*).

Outputs:
- `scripts/countries/morocco-r2-books.json`: 128 new IA items (60 `pd`, 1 `morocco-pd`, 67 `read-only`). None of them repeats an identifier of `morocco-books.json`. Run with `python3 scripts/books.py morocco-r2`.
- `scripts/countries/morocco-r2-files.json`: 49 direct files (21 law, 16 census, 12 data). Run with `python3 scripts/files.py morocco-r2`.
- `sources-raw/hathitrust-candidates.jsonl`: 831 full-view HathiTrust volumes from 283 records.
  - Rights: 676 `pdus`, 155 `pd`.
  - Museum status: 631 `pd`, 139 `unknown-date`, 61 `read-only`.
  - 161 volumes fill gaps in the series held so far (`fills_gap: true`, sorted first).

Status key: "found" means a real copy was identified and listed; "held" means it was already in `morocco-books.json`; "not found" means it was searched and no usable copy turned up. `pd` is given only when the edition was published before 1931.

## Gemini 1: Arabic chronicles (32 targets)

| Gemini id | Result |
|---|---|
| nasiri-istiqsa-cairo-1894 | **Held**: two Cairo 1312 volumes (AAlexandrina-051995, -070421). **Found**: AAlexandrina-134740, vol. 1 (IA date "19--]", so `morocco-pd`, al-Nasiri d. 1897). The other Cairo volumes were not found. |
| ibn-khaldun-ibar-bulaq-1867 | **Found**: `5-1865` (7 vols., colour scan, "مطبعة بولاق 1865"). Vols. 2–6 are fetched by regex because 1 and 7 are already held. The AAlexandrina-149857 group are duplicates and were skipped. |
| ibn-idhari-bayan-dozy-1848 | **Held**. |
| ibn-abi-zar-rawd-tornberg-1843 | **Held**. |
| ibn-abi-zar-rawd-fez-litho | **Not found** (the Fez lithograph). Listed instead: `rawdolkirtas` (Dar al-Mansur 1972, `read-only`). `merrakechful_gmail` is the same 1972 edition and was skipped. Penn's Fez Lithographs Collection (digitalcollections.library.upenn.edu) has an *al-Anis al-mutrib* record. Its robots.txt allows item pages with `Crawl-delay: 5`, but no direct file was confirmed. |
| marrakushi-mujib-dozy-1847 | **Held**. |
| marrakushi-mujib-dozy-1881 | **Found**: `historyofalmohad00abda` (Brill 1881, `pd`). It had been rejected earlier as a duplicate, but it is a distinct edition. |
| ifrani-nuzhat-houdas-1888 | **Held**. |
| zayyani-turjuman-houdas-1886 | **Not found** on IA, HathiTrust or the Online Books Page. Penn's catalogue lists an online reproduction of the British Library copy; its host was not checked. |
| kattani-salwat-fez-litho-1898 | **Not found** (the lithograph). Listed `read-only`: `slwt-anfs-1` (2004 edition) and `SalwatAlAnfas_797` (edition not identified). |
| wansharisi-miyar-fez-litho-1896 | **Not found** (the lithograph). **Found**: `MS.ARA.1943`, a partial BULAC manuscript (tome 2 dated 1200/1786; BULAC "Domaine public"; `pd`). The Rabat 1981 edition (AAlexandrina-0194xx) was not listed. |
| ibn-battuta-rihla-defremery-1853 | **Held**. |
| maqqari-nafh-leiden-1855 | **Held** (the Analectes). |
| maqqari-nafh-bulaq-1862 | **Found**: AAlexandrina-155545, -084632, -150224 (Bulaq, al-Matba'a al-Miriyya, IA date [185-], `pd`). The volume numbers must be read from the title pages. |
| maqqari-azhar-cairo-1904 | **Not found** (the 1904 edition). Listed: AAlexandrina-142331 (Cairo 1939–42, `read-only`). |
| baydhaq-levi-provencal-1928 | **Held**. |
| hulal-mawshiyya-tunis-1911 | **Held**. |
| ahmad-baba-nayl-fez-litho-1899 | **Not found** (the lithograph). Listed `read-only`: `Neilu_AlIbtihaj_Bi_Tatriz_Dibaj` (Tripoli 1989) and `NeilIbtihajTinbukti` (edition not identified). |
| ahmad-baba-nayl-cairo-1911 | **Not found** (the 1911 Cairo edition). Listed: AAlexandrina-142241, Ibn Farhun's *al-Dibaj* (Cairo, Matba'at al-Ma'ahid, 1932, `read-only`); *Nayl* may be printed in its margin. ACO also has the same 1932 edition (columbia_aco004030, princeton_aco001938). |
| ibn-al-qadi-jadhwat-fez-litho-1899 | **Not found** (the lithograph). Listed: `red122-ch_live_20171014_1832` (edition not identified, `read-only`). ACO has Ibn al-Qadi's *Durrat al-hijal* (Rabat 1934–36, columbia_aco001710), which is a different work. |
| ibn-sahib-al-salat-mann | **Found**: `p.d.f-5155-2` (Tazi's modern edition, `read-only`). |
| tadili-tashawwuf-1958 | **Found** `read-only`: `Attachawof_866` and `ar117myst13` (modern editions). The Faure 1958 Rabat edition was not identified. |
| ibn-marzuq-musnad | **Found**: `al-musnad-by-ibn-marzuq-al-tilimsani.` (Viguera, 1981, `read-only`). |
| ibn-zaydan-ithaf-1929 | **Found**: `03-89798_202511` (edition not identified, `read-only`). The 1929 Rabat first printing was not identified. |
| nasiri-istiqsa-casablanca-1954 | **Found**: `Alisti9saNasiry0` (Dar al-Kitab 1954–56, 9 vols., `read-only`). The BBib-Alex-0492x items are duplicates. ACO has the same edition (nyu_aco001797–1799, columbia_aco002659–2664, princeton_aco002469/2470/2591). |
| ibn-khaldun-berberes-slane-1852 | **Held**. |
| ibn-khaldun-berberes-slane-ar-1847 | **Held**. ACO also has it (columbia_aco003555/3556). |
| ifrani-safwat-fez-litho-1891 | **Found on ACO only**: princeton_aco002485, *Kitab Safwat man intashar*, a Moroccan lithograph, n.d., under ACO's public-domain statement. It is not in the lists, because ACO's file host (sites.dlib.nyu.edu) returned HTTP 503 "Down for maintenance" for both the viewer and robots.txt. Listed on IA: `safwa_202409` (Khayali's modern edition, `read-only`). |
| qadiri-nashr-fez-litho-1892 | **Held**. |
| akansus-jaysh-fez-litho-1918 | **Not found** (the 1918 lithograph). Listed: `j-3-khms-1` (Marrakesh edition, ed. Ahmad b. Yusuf al-Kansusi, undated, `read-only`). |
| idrisi-nuzhat-dozy-1866 | **Held**. |
| bakri-masalik-slane-1857 | **Held**. |

Other pre-1931 Arabic items found while searching are listed `pd`:
- `BULAC.RES.MON.8.7199`: *Mumti' al-asma'* (1896). ACO has another copy, princeton_aco000864.
- `BULAC.RES.MON.8.6212`: *Sariyyat al-haqq* (1901).
- `BIULO.AF.II.177`: *al-Dhakhira al-saniyya* (1921). This fills a gap recorded in `books-curation-notes.md`.
- `MS_051_1`: *al-Rihla al-'Ayyashiyya*, manuscript.
- `MS.ARA.410`: *Tuhfat al-ikhwan*, on the shurafa of Wazzan, manuscript.

ACO also lists about 120 Moroccan imprints, held in `scratchpad/w/aco-mor.txt` in this session's scratchpad (not on LaCie). Many are pre-1931 Fez lithographs, for example:
- *Fawasil al-juman* (1927; nyu_aco000589, columbia_aco001149).
- al-Kattani, *al-Azhar al-'atira* (1896; cornell_aco000560).
- Ibn Nasir's *Rihla* (1902; aub_aco000605/606).
- *al-Sirr al-zahir* (princeton_aco002494).

They are worth a later pass once sites.dlib.nyu.edu is back. aco.dlib.nyu.edu/robots.txt allows everything.

## Gemini 2: colonial and official sources (48 targets)

| Gemini id | Result |
|---|---|
| archives-marocaines-1904-1936 (+ 9 volume targets v01 … v26-v28) | **Held on IA**: vols. 1, 2, 3 (fasc. 1 and 3), 4, 6–12, 14–16, 19–21, 26, 27, 30. Vols. 13 and 33, and a 22/23/31/32/34 bundle, are held only `read-only`. **HathiTrust** (records 009367657, 000502074, 100321569, 008884848, 100730839) fills these: v.3 no.2 (mdp.39015039799625), v.5 (uva.x030530161, 1905), v.13 (coo.31924082446752, a `pd` copy, 1908), v.17 (uc1.l0098657679), v.18 (uva.x030530167, 1912), v.22 (osu.32435060814571, 1914), v.23 (uc1.l0079055315), v.24 (umn.31951000744286c, njp.32101017156017, 1917), v.26–27 (umn.319510007442888) and v.32 (osu.32435060814811, 1927). Vols. 28–29 are in copyright (`ic`) on HathiTrust; v.25 was not found. |
| hesperis-1921-1930 | Vols. 1–9 **held**. **Found**: vols. 10–11 (1930), from the IA `Hesperis` bundle with the regex `Hesperis1[01]-1930`. HathiTrust 000061464 also has v.1–11 as `pdus` (e.g. mdp.39015039492452, v.10–11). The 1930 volume is also on hesperis-tamuda.com (HEAD 200, 20,741,145 bytes). |
| hesperis-1931-1959 | **Found**: 29 IA items, `hesperis-tamuda-1931` … `-1959`, all `read-only`. The same volumes are on `https://www.hesperis-tamuda.com/Downloads/<decade>/Hespéris Tamuda <year>.pdf` (30 links, 1930–1959; robots.txt allows everything; the site states no licence). They were left out of the files list as `read-only` duplicates. HathiTrust marks 1931 onward `ic`. |
| revue-monde-musulman-1906-1926 | **Held**: vols. 1, 5, 6, 12–16, 38–52. **Found on IA**: nine `pd` issues of v.2, 4, 8, 9, 10 and 11 (`n5revuedumondemu02miss` …). **HathiTrust** 000521273 and 102050386 have v.1–66, all `pdus`; they fill v.2–4, 7–11, 17–37 and 53–66 (113 gap volumes in the candidates file). Gallica (ark cb328592223) has the full run, but gallica.bnf.fr answered our requests with a Cloudflare "Sorry, you have been blocked" page, robots.txt included, so it is left out. |
| bsgm-maroc-1916-1930 | **Not found**. The only copy found is one issue at Qatar National Library, marked "Copyright Not Evaluated". |
| bsgm-maroc-1931-1940s | **Not found**. |
| sihm-france-1st-series | t.1–3 and the index **held**. HathiTrust 001609121 has all three volumes plus the 1926 index (mdp.39015069559964), all `pdus`. |
| sihm-pays-bas-1st-series | t.1–6 **held**. HathiTrust has extra copies (pt.2 v.2, 5, 6). |
| sihm-angleterre-1st-series | t.1–2 **held**. **HathiTrust fills t.3** (mdp.39015054466217). Its year is not given in the item data, so it is marked `unknown-date`. |
| sihm-espagne-1st-series | t.1 **held**. **HathiTrust fills t.2–3** (mdp.39015054469641, 39015054469500). nyp.33433100908692 is dated 1961, so it is `read-only`. |
| sihm-portugal-1st-series | **HathiTrust fills t.1–5**: ufl.31262030875958, plus mdp.39015054469526, 534, 542, 658 and 666. They are `unknown-date`: read each title page before marking any `pd`. |
| sihm-france-2nd-series-filali | **HathiTrust fills** ser.2 t.1–6 (mdp.39015054469674, 807, 815, 823, 682 and 831) and the 1954 index (`read-only`). They are `unknown-date`, as above. |
| villes-et-tribus-casablanca-1915 | **Held**: vols. 1–2. |
| villes-et-tribus-rabat-1918-1920 | **Not found**: vols. 3–6 are not on IA and were not seen on HathiTrust. |
| villes-et-tribus-tanger-1921 | **Held**: vol. 7. |
| villes-et-tribus-doukkala-1932 | **Held**: vols. 10–11. Vols. 8–9 were not found. |
| mission-scientifique-maroc-general | Covered by the *Archives marocaines* and *RMM* lines above. HathiTrust records from the Mission scientifique are in the candidates file. |
| pub-ihem-1915-1930 | **HathiTrust** 006099347 has v.1–19 (1918–1928) as `pdus`: uc1.$b638388–$b638399, $c197139 and $c197140. **Found on IA**: `BulletinIHEM11920` (Bulletin no. 1, 1920) and `actesdu6congrs00raba` (6th Congress, 1928). HathiTrust 000064480 has the Congress Actes for 1926 and 1928, and 009019182 has the Bulletin (njp.32101073813063, msu.31293020536003). |
| pub-ihem-1931-1959 | **Not listed**: HathiTrust marks v.20 onward `ic` or `und`. |
| tamuda-tetouan-1953-1959 | **Not found** on IA. It would be `read-only` in any case. |
| mauritania-tangier-1928-1962 | **Not found**. |
| africa-espana-spanish-africa | **Not found**. |
| instituto-general-franco-pub | **Not found**. |
| bam-archeologie-marocaine-1956 | **Not found** on IA. It would be `read-only` (1956 onward). |
| revue-africaine-1856-1930 | **Found**: the full run `fr301afrique01`–`106` (1856–1962), plus the general index `fr301afrique107`. Listed are the 53 volumes whose index has an article on Morocco: 32 `pd` (vols. 1–68, before 1931 by the year in their IA titles) and 21 `read-only` (vols. 72–106), plus the index (`read-only`, undated). |
| bulletin-officiel-ar-1912 / bulletin-officiel-fr-1912 | **Not resolved**. www.sgg.gov.ma, which serves the 2011 French constitution PDF, stopped answering on 25 December 2026, so no Bulletin officiel PDF could be checked. The 1962 constitution appeared in BO no. 2616 bis of 19 December 1962. |
| constitution-morocco-1962, -1970, -1972, -1992, -1996 | French text of each in the files list, from the Digithèque MJP (`mjp.univ-perp.fr/constit/ma<year>.htm`; robots.txt allows `/constit/`). The Ministry of Justice portal adala.justice.gov.ma has official Arabic and French PDFs of all of them (paths found by web search, e.g. `/api/uploads/2024/03/11/Constitution 1962f-1710154411694.pdf`). That host timed out on every attempt, so its robots.txt could not be checked and it is **left out**. Arabic texts of 1962–1996 are therefore **not yet listed**. |
| constitution-morocco-2011 | Listed: the French PDF from sgg.gov.ma (2,498,898 bytes), the Arabic and English PDFs from the Constitute Project (1,112,061 and 436,361 bytes), and the MJP French HTML. |
| treaty-madrid-1880 | Listed: Commons `Treaty_of_Madrid.pdf` (from French Foreign Ministry treaty TRA18800012; 986,598 bytes) and Bevans vol. 1 (English, a US government work). |
| treaty-algeciras-1906 | Listed: the MJP French text (ma1906.htm) and Bevans vol. 1 (English). FRUS 1906 is already held. The UK Treaty Series 1907 no. 4 at treaties.fcdo.gov.uk returned HTTP 504 and was left out. |
| treaty-fez-1912 | Listed: the Commons PDF of TRA19120019, with French and Arabic texts (602,764 bytes), and the MJP French text. Also from MJP: Lalla Maghnia 1845, the Franco-Spanish accords of 1904, the Tangier statute of 1923, the 1944 independence manifesto (`read-only`), 1956 and 1975. |
| hcp-census-1960-2024 | Listed: 16 HCP files for RGPH 2014 and 2024 (`https://www.hcp.ma/file/<id>/`). The provincial atlas (file 245184, 458,651,892 bytes) was left out for size. No downloadable publications of the 1960–2004 censuses were found on hcp.ma or IA. rgph2024.hcp.ma was unreachable. |
| bank-al-maghrib-stats | **Not enumerated**. bkam.ma's robots.txt disallows only `/switch/`. data.gov.ma carries Bank Al-Maghrib series (e.g. "Compte de patrimoine de Bank Al-Maghrib", Dec 2001–), which are financial and were not listed. |
| data-gov-ma-portal | Listed: 12 heritage datasets. Ten are the Ministry of Culture's regional lists, "Sites archéologiques et bâtiments historiques" (December 2021). The other two come from the Fondation nationale des musées: "Liste des musées au Maroc" (xlsx) and "Guide des musées du Maroc" (docx). The CKAN API returned no census datasets: searches for `recensement` and `recensement general` both returned 0. |

## Licences, as stated by the hosts

**data.gov.ma.** The licence page is https://data.gov.ma/fr/node/14 ("Licence de réutilisation des données"). It says the portal adopted a model licence "adaptée de la licence ODbL (Open Database Licence) de l'Open Knowledge Foundation". Users may share, create and adapt, provided they credit the source ("Vous devez mentionnez la source de la base de données"). They must also share alike ("vous devez aussi offrir cette base de données adaptée selon les termes de la licence ODbL") and keep the data open. Every dataset in the CKAN API carries `license_id: odc-odbl`. The terms of use are at https://data.gov.ma/fr/node/13 (data "mises à disposition en téléchargement libre et gratuit"; "Toute connexion au portail implique l'entière acceptation des présentes conditions"). In short, the licence is ODbL-style with attribution and share-alike. It is not CC0 or CC BY, so derived databases must stay open.

**HCP.** The terms are at https://www.hcp.ma/Conditions-generales-d-utilisation-Version-1-0_a2194.html. They allow reuse of the indicators: "conformément aux … dispositions de la licence CC BY 4.0, vous êtes autorisés à télécharger les indicateurs du site hcp.ma et bds.hcp.ma librement … et à les réutiliser, y compris à des fins commerciales". They also say "Toute reproduction … est interdite, sauf autorisation écrite préalable … ou conformément aux principes 'Open Access'." The files list therefore records: cite HCP, reuse figures, do not republish the documents.

**Moroccan official texts** (constitutions, BO) are marked `official-ma`, meaning excluded from protection by Law 2-00 Art. 8.

**Treaties before 1931** are public domain. The two Commons scans carry the PD and PD-1923 tags.

**Constitute Project.** The terms of its English translation were not checked, so it is read and cite only.

**Digithèque MJP** gives no terms of use. Its texts are official, and the transcriptions are cited to MJP.

**HathiTrust.** `pdus` means public domain in the US only. The museum status follows the 1931 rule. Volumes of a serial without a year on the item are marked `unknown-date`, except *RMM* (the review ran 1906–1926) and *Archives marocaines* up to v.32 (v.32 is dated 1927).

## Hosts: robots.txt and reachability

| Host | Finding |
|---|---|
| archive.org | Used. |
| catalog.hathitrust.org | Search and catalogue pages, and robots.txt, sit behind a Cloudflare JS challenge, which was not bypassed. The JSON Bib API answered normally and was the only HathiTrust access used. |
| babel.hathitrust.org | Behind the same JS challenge. Downloading the candidate volumes will need HathiTrust's own sanctioned route (a dataset request, or the Data API with a key). Do not scrape the page viewer. |
| onlinebooks.library.upenn.edu | robots.txt allows everything, with `Crawl-delay: 5`. |
| query.wikidata.org | `/sparql` disallowed; not used. |
| openlibrary.org | `/search` and `/api` disallowed; not used. |
| commons.wikimedia.org | `/w/`, `/api/` and `Special:` disallowed. Files were taken from upload.wikimedia.org, whose robots.txt disallows only `/wikipedia/commons/archive/`. |
| sgg.gov.ma | No robots.txt (404). The host answered at first and timed out later in the day. |
| hcp.ma | `/docs/` and `/download/` disallowed; `/file/<id>/` allowed. |
| data.gov.ma | Only `/core/` and `/profiles/` disallowed. |
| bkam.ma | `/switch/` disallowed. |
| cour-constitutionnelle.ma | Allows everything; nothing taken from it. |
| mjp.univ-perp.fr | Allows `/constit/`. |
| constituteproject.org | robots.txt (gzip) disallows `*.json`, `*.xml`, `/login` and keyed queries; the PDFs are allowed. |
| basedoc.diplomatie.gouv.fr | `/explore/download` and `/api/` disallowed, so the Commons copies were used instead. |
| hesperis-tamuda.com | Allows everything. |
| aco.dlib.nyu.edu | Allows everything. |
| digitalcollections.library.upenn.edu | `Crawl-delay: 5`; query strings disallowed. |
| dlib.nyu.edu | Disallows NYU Press PDFs only. |
| chambredesrepresentants.ma | **Excluded**: its robots.txt disallows ClaudeBot, anthropic-ai and GPTBot by name. |
| gallica.bnf.fr | **Excluded**: we were blocked by Cloudflare. |
| adala.justice.gov.ma | **Excluded**: unreachable (timeouts), so robots.txt was never checked. |
| treaties.fcdo.gov.uk | **Excluded**: HTTP 504. |
| rgph2024.hcp.ma | **Excluded**: unreachable. |
| sites.dlib.nyu.edu | **Excluded**: HTTP 503, under maintenance. |

## Counts

Gemini 1 (32 targets): 13 already held. 5 gained a new pre-1931 copy: the Bulaq *'Ibar*, the 1881 *Mu'jib*, the Bulaq *Nafh*, *Istiqsa* vol. 1 and the *Mi'yar* manuscript. 3 modern-edition targets were found as asked: *al-Mann*, *al-Musnad* and the Casablanca *Istiqsa*. 10 have only modern or unidentified editions, listed `read-only`: *Rawd al-qirtas*, *Salwat*, *Azhar*, both *Nayl*s, *Jadhwat*, *Tashawwuf*, *Ithaf*, *Jaysh* and *Safwat*; *Safwat* also exists as an early lithograph on ACO, not listed. 1 was not found at all: al-Zayyani tr. Houdas.

Gemini 2 (48 targets):
- Found or gap-filled: *Archives marocaines* (10 targets), *Hespéris* 1921–30 and 1931–59, *RMM*, the six *Sources inédites* series, IHEM 1915–30, *Revue africaine*, the six constitutions (French for every year; Arabic for 2011 only), the three treaties, HCP and data.gov.ma.
- Already held: *Villes et tribus* Casablanca, Tanger and Doukkala.
- Covered by other lines: Mission scientifique (general).
- Not found: BSGM (2 targets), *Villes et tribus* Rabat (vols. 3–6), IHEM 1931–59 (in copyright), *Tamuda*, *Mauritania*, *África*, Instituto General Franco and BAM.
- Unresolved: the Bulletin officiel, Arabic and French (sgg.gov.ma down), and Bank Al-Maghrib (not enumerated).

*Revue africaine* in the books list: 54 items, of which 32 are `pd` (vols. 1–68) and 22 `read-only` (vols. 72–106 and the index).
