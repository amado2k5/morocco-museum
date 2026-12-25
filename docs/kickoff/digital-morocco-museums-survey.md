# Digital museums of Morocco: a survey for morocco.islam.museum

Checked 25 December 2026. For each project I read the home page and one or two inner pages, called public APIs where there are any, and ran web searches where a site refused automated reading. Nothing was downloaded beyond single HTML pages and API counts; I did not log in or fill in any form. It follows the shape of `/Volumes/LaCie/egypt-museum-raw/docs/kickoff/digital-egypt-museums-survey.md`.

**Status labels:** *live* means I read it today. *bot-refused* means the site answered 403 or 429 to a polite request, so it is probably up, but the details come from search results until someone checks in a browser. *did not answer* means DNS or connection failure today. *unverified* marks any claim I could not confirm on the source itself.

## Key findings

1. **No one tells Morocco's whole story online.** The national museum body (FNM) lists 24 museums, each with a short page of description and photographs. None of them has an online catalogue of objects ([fnm.ma](https://fnm.ma/), [fnm.ma/museums/27](https://fnm.ma/museums/27)). No Moroccan site runs one timeline from prehistory to today. English Wikipedia's "Timeline of Moroccan history" now redirects to a bare list of year links from 1570, most of them red links ([en.wikipedia.org/wiki/Timeline_of_Moroccan_history](https://en.wikipedia.org/wiki/Timeline_of_Moroccan_history)).
2. **The best Moroccan record online is foreign and old.** Museum With No Frontiers' *Discover Islamic Art* has 35 Moroccan monuments (I counted them today). Each record gives a Hijri and Gregorian date, a named Moroccan author, a citation line, translator credits and related trails ([Qarawiyyin record](https://islamicart.museumwnf.org/database_item.php?id=monument;ISL;ma;Mon01;1;en)). It covers monuments only: no prehistory, Roman, Jewish or modern Morocco.
3. **Moroccan state content is closed.** FNM: *"Aucune licence ni aucun droit autre que celui de consulter le site n'est conféré à l'utilisateur"* ([fnm.ma/mentions-legales](https://fnm.ma/mentions-legales)). Archives du Maroc, Bank Al-Maghrib, the Hassan II Mosque foundation, the Ministry and IRCAM all print "all rights reserved".
4. **Big scanned libraries exist but are hard to reach.** The national library (BNRM) reports 6,110,502 digitised pages up to 1 January 2024, about 5.2 million of them from roughly 15,708 manuscript volumes, in its "bibliothèque numérique Marocaine (BNM)". The page gives no public address or reuse terms for it ([bnrm.ma, Fonds numérisés](https://bnrm.ma/bnrm/fr/bibliotheque/nos-collections/collections-numérisées/fonds-numerises.html)).
5. **The open material is abroad.** I found these with Morocco content and open or partly open terms: Europeana, with 93,072 results for "Morocco OR Maroc OR Marokko", 29,006 of them openly reusable (API, today); the Met's CC0 API, with 255 objects that have images and geoLocation=Morocco (our own harvest log, `/Volumes/LaCie/morocco-museum-raw/met-open-access/search-objectIDs.json`); Gallica's protectorate-era journals such as *Hespéris*, free for non-commercial use; and *Hespéris-Tamuda*, CC BY according to DOAJ.
6. **Jewish Morocco is well served on one axis only.** Diarna maps 517 Moroccan Jewish sites, more than any other country it covers ([diarna.org](https://diarna.org/)), but its content is © with all rights reserved. The Casablanca museum's site is French-only, and its "virtual visit" points to a *-dev* domain ([jewishmuseumcasa.com](https://www.jewishmuseumcasa.com/)). I found no website for Bayt Dakira.
7. **Amazigh heritage is split between language and objects.** IRCAM's site defaults to Tifinagh and offers a dictionary, a MOOC and a library catalogue. The Berber objects sit at the Musée Pierre Bergé, which has 600+ objects and no online collection, and abroad at the Quai Branly and Smarthistory. Nothing links the language, the objects and the history.
8. **3D and virtual tours are thin.** FNM has 8 virtual tours, 5 of them of one modern-art museum. There is no official Volubilis, Qarawiyyin or Hassan II tour. Open Heritage 3D lists no Moroccan dataset today ([openheritage3d.org/data](https://openheritage3d.org/data)). The best Qarawiyyin walkthrough is a university research demo.
9. **The sites are fragile.** Three Moroccan heritage addresses did not answer today: museemohammed6.ma, heritagemaps.ma and culture.ma. The Archives du Maroc home page contains injected Thai slot-gambling text (see §2).
10. **The gap to fill:** one free, cited, open, multilingual museum of all Moroccan history. It would join the objects held abroad to their places in Morocco, give Amazigh, Jewish, Andalusian, Saharan and modern Morocco full rooms, and last longer than the portals it links to.

## 1. The projects at a glance

| # | Project | URL | Owner | Periods | Languages | Licence | Status |
|---|---|---|---|---|---|---|---|
| 1 | Fondation Nationale des Musées (FNM) | fnm.ma | Moroccan state foundation (2011) | All, by museum | FR/EN/AR | © all rights reserved | live |
| 2 | Musée Mohammed VI (MMVI), Rabat | museemohammed6.ma; FNM page /museums/31 | FNM | 20th–21st c. art | — | — | own domain did not answer |
| 3 | Musée de l'Histoire et des Civilisations, Rabat | fnm.ma/museums/27 | FNM | Prehistory to the Alaouites | FR (EN/AR menu) | © FNM | live |
| 4 | Musée Al Batha, Fez | fnm.ma/museums/44 | FNM | Pre-Islamic to modern | FR | © FNM | live |
| 5 | Dar El Bacha, Marrakesh | fnm.ma/museums/26 | FNM | Decorative arts | FR | © FNM | live |
| 6 | Dar Si Saïd, Marrakesh | fnm.ma/museums/30 | FNM | Carpets, 10 tribes | FR | © FNM | live (reopened 30 Nov 2026) |
| 7 | Kasbah museum, Tangier | fnm.ma/museums/28 | FNM | Portuguese, English, Alaouite | FR | © FNM | live |
| 8 | Bank Al-Maghrib Museum | bkam.ma/musee | Central bank | Antiquity to today (money) | FR/EN/AR | © Bank Al-Maghrib | live |
| 9 | Museum of Moroccan Judaism, Casablanca | jewishmuseumcasa.com | Museum (founded 1997) | Jewish Morocco | FR | © 2021 | live, dated |
| 10 | Bayt Dakira, Essaouira | none found | — | Jewish Essaouira | — | — | no website found |
| 11 | Jardin Majorelle / Musée Pierre Bergé des arts berbères | jardinmajorelle.com | Fondation Jardin Majorelle | Amazigh | FR/EN | © all rights reserved | live |
| 12 | Musée Yves Saint Laurent Marrakech | museeyslmarrakech.com | Fondation Jardin Majorelle | Fashion; library | FR/EN | © 2017 | live |
| 13 | Google Arts & Culture | artsandculture.google.com | Google | Mixed | Many | Platform terms | live |
| 14 | Discover Islamic Art | islamicart.museumwnf.org | Museum With No Frontiers | Idrisid to Alaouite monuments | EN/FR/ES/AR | © MWNF | live |
| 15 | Qantara | qantara-med.org | Institut du monde arabe, Euromed Heritage | Mediterranean Islamic | FR/EN/ES/AR | © 2008 | live, dated |
| 16 | World Digital Library at the LoC | loc.gov/collections/world-digital-library | Library of Congress | Maps, books | EN | Per item | bot-refused |
| 17 | Gallica | gallica.bnf.fr | BnF | Protectorate-era scholarship | FR | Free non-commercial | bot-refused |
| 18 | BNRM | bnrm.ma | National library | Manuscripts, press | FR/AR/EN | © 2019 | live |
| 19 | Archives du Maroc | archivesdumaroc.ma | State archive | 20th c. fonds | AR/FR | © 2024 | live, compromised page |
| 20 | IRCAM | ircam.ma | Royal Institute of Amazigh Culture | Amazigh language | Tifinagh default | © 2023 | live (certificate error) |
| 21 | Diarna | diarna.org | Digital Heritage Mapping | Jewish sites | EN | © all rights reserved | live |
| 22 | UNESCO World Heritage | whc.unesco.org/en/statesparties/ma | UNESCO | 9 properties | EN/FR+ | CC BY-SA 3.0 IGO for © UNESCO items; photos need permission | bot-refused |
| 23 | UNESCO Intangible Heritage | ich.unesco.org/en/state/morocco-MA | UNESCO | Living culture | EN/FR+ | — | second-hand |
| 24 | Europeana | europeana.eu | Europeana Foundation | All | 24+ | Metadata CC0; items per rights statement | API live, site bot-refused |
| 25 | Musée du quai Branly | collections.quaibranly.fr | French state | Ethnographic Maghreb | FR/EN | © images | live, page loaded by script |
| 26 | MUCEM | mucem.org, lescollections.mucem.org | French state | Mediterranean | FR/EN | No reuse without consent | live |
| 27 | V&A | collections.vam.ac.uk, api.vam.ac.uk | V&A | All | EN | Non-commercial at 768 px; API caching ≤ 4 weeks | live |
| 28 | British Museum | britishmuseum.org/collection | British Museum | All | EN | Mostly CC BY-NC-SA 4.0 | second-hand |
| 29 | The Met | metmuseum.org, collectionapi.metmuseum.org | The Met | Islamic Art, essays | EN (+ essays in many languages) | CC0 open-access works | API refused curl today; our harvest exists |
| 30 | Smarthistory / Khan Academy | smarthistory.org | Smarthistory | Volubilis, Islamic West, Amazigh, modern | EN | Mixed | bot-refused |
| 31 | Wikipedia timelines | en.wikipedia.org | Wikimedia | 1570 onward, year links only | Many | CC BY-SA 4.0 | live |
| 32 | Virtual tours: Volubilis, Qarawiyyin, Hassan II, Fez | various | Universities, CyArk, US State Department | Single sites | EN/FR | © / research | partly live |
| 33 | Ministry and national portals | mjcs.gov.ma, heritagemaps.ma, culture.ma, visitmorocco.com | Ministry, ONMT | All | AR/FR/Tifinagh; 11 (ONMT) | © | mixed; two did not answer |
| 34 | Hespéris-Tamuda | hesperis-tamuda.com | Université Mohammed V | Scholarship since 1921 | FR/AR/EN/ES | CC BY (DOAJ) | second-hand |
| 35 | Academic digital-humanities projects | WPI Fez map, ISPRS HBIM, KHOYA, MEAP Casablanca, Spanish protectorate photos | Universities | Single topics | EN/FR/ES | Mixed | mixed |

## 2. Project notes

Each note gives: what it is and how big; what it does well; its weaknesses; its licence; an idea worth borrowing.

### Moroccan national museums

**1. Fondation Nationale des Musées (FNM): [fnm.ma](https://fnm.ma/).** The state foundation, created in 2011 ([Wikipedia](https://en.wikipedia.org/wiki/National_Foundation_of_Museums_of_Morocco)), lists 24 museums in 11 cities, from Agadir to Tétouan. They include the Oudayas jewellery museum, the Safi ceramics museum, Villa Carl Ficke (memory of Casablanca), the Museum of Moroccan Jewish Culture in Fez and the football museum in Salé ([fnm.ma/museums](https://fnm.ma/)). The site is in FR/EN/AR and has a press archive of PDFs and a page of 8 virtual tours: 5 of MMVI, plus the Jewish Culture museum in Fez, Dar Si Saïd and the photography museum. The tours are described only as "visites virtuelles immersives" ([fnm.ma/decouvrir/visites-virtuelles](https://fnm.ma/decouvrir/visites-virtuelles)).
- **Strengths:** one network page for the national museums, clear visitor information and ticket prices.
- **Weaknesses:** no collection search and no object records; descriptions are French-first, and whether the EN and AR versions carry the same text is unverified; no timeline joining the museums.
- **Licence:** *"Toute reproduction ou utilisation, totale ou partielle, sans autorisation expresse, est strictement interdite"* ([fnm.ma/mentions-legales](https://fnm.ma/mentions-legales)). Nothing is reusable. We may link to it and state facts in our own words.
- **Borrow:** the network idea. Give every Moroccan museum a "venue" record and link our objects and periods to it.

**2. Musée Mohammed VI d'art moderne et contemporain (MMVI), Rabat.** Opened in October 2014 as the first Moroccan museum devoted entirely to modern and contemporary art ([Wikipedia](https://en.wikipedia.org/wiki/Mohammed_VI_Museum_of_Modern_and_Contemporary_Art)). The address given by guides, `www.museemohammed6.ma`, did not resolve today (DNS failure). The museum's live presence is its FNM page (/museums/31) and its 5 FNM virtual tours.
- **Weaknesses:** no collection online; its own domain did not answer.
- **Licence:** © FNM.
- **Borrow:** modern art belongs in a history museum. Give the 20th century its own rooms (Gharbaoui, Chaïbia, the Casablanca School), with metadata and links only.

**3. Musée de l'Histoire et des Civilisations, Rabat: [fnm.ma/museums/27](https://fnm.ma/museums/27).** The national archaeology museum, renovated and reopened in 2017 ([Medias24](https://medias24.com/2017/04/11/le-musee-de-larcheologie-de-rabat-fait-peau-neuve/)). The page covers prehistory and the metal ages; the Phoenician, Mauretanian and Roman periods (the Volubilis bronzes, Juba II); late-antique Jewish and Christian traces; and the Idrisids to the Alaouites. It has nine photographs and no object list. In 2021 the FNM handed about 50,000 documents from the museum's archive to Archives du Maroc. A dedicated website was promised; I found none ([SNRT News](https://snrtnews.com/fr/article/la-fnm-remet-aux-archives-du-maroc-plus-de-50-ans-de-documents-historiques)).
- **Strengths:** the closest thing to a national chronology on one page.
- **Weaknesses:** French only, highlights only, no inventory numbers.
- **Borrow:** its period sequence is a ready-made spine for our timeline, and its stelae courtyard (Libyan and Latin inscriptions) suggests a "scripts of Morocco" room.

**4–7. Other FNM museums.**
- **Al Batha, Fez** ([/museums/44](https://fnm.ma/museums/44)) reopened in February 2025 as the "Musée des Arts de l'Islam". It holds Qur'an manuscripts, textiles, ceramics and metalwork; its page gives no object count. Qatar's 2024 "Splendours of the Atlas" exhibition borrowed from it and from the Qarawiyyin ([MIA Qatar](https://mia.org.qa/en/calendar/splendours-of-the-atlas/about-the-galleries/)).
- **Dar El Bacha, Marrakesh** ([/museums/26](https://fnm.ma/museums/26)) is the "Musée des Confluences", with decorative arts in an 18th-century palace.
- **Dar Si Saïd, Marrakesh** ([/museums/30](https://fnm.ma/museums/30)) closed after the 2023 Al Haouz earthquake and reopened on 30 November 2026. Its carpet exhibition names ten tribes of the Middle Atlas, the High Atlas and the Haouz, with a location map for each room.
- **The Kasbah museum, Tangier** ([/museums/28](https://fnm.ma/museums/28)) tells its building's history through the Portuguese period (1471–1661), the English period (1662–1684) and the Alaouite palace, dated by its foundation inscription to 1151 AH.

All four share the same weaknesses (no catalogue, French pages) and the same licence (© FNM).
- **Borrow:** Dar Si Saïd's tribe-by-tribe map, and the Kasbah's dated foundation inscription. A building's own history is an exhibit too.

**8. Bank Al-Maghrib Museum: [bkam.ma/musee](https://www.bkam.ma/musee/Decouvrir-le-musee).** The central bank's museum opened on 19 June 2002 and was refitted in 2009. Its "Parcours Histoire de la Monnaie" covers 30,000+ coins, instruments and banknotes from antiquity to today, and it has an art gallery of 800+ works. The site is in FR/EN/AR and has a 360° virtual tour and a children's space ("Le petit explorateur").
- **Weaknesses:** no online coin catalogue found.
- **Licence:** "Copyright © Bank Al-Maghrib 2026".
- **Borrow:** money as a chronology. A coin room can date every dynasty, and the children's space is a model for our *kids* line.

### Jewish, Amazigh and private museums

**9. Museum of Moroccan Judaism, Casablanca: [jewishmuseumcasa.com](https://www.jewishmuseumcasa.com/).** Founded in 1997 and often called the first Jewish museum in the Arab world ([Wikipedia](https://en.wikipedia.org/wiki/Museum_of_Moroccan_Judaism)). The site has French image galleries: ritual objects, jewellery, costume, and synagogue interiors from Meknès, Bel Walid and Larache.
- **Weaknesses:** French only; "© 2021"; the virtual-visit link points to a "virtualconnect-dev.com" address, so it is unverified and probably a development server.
- **Borrow:** the reconstructed synagogue interiors. A place record can carry "what it looked like" galleries.

**10. Bayt Dakira, Essaouira.** A "house of memory" in the Mellah of Essaouira. It includes the Slat Attia synagogue and the Haim and Célia Zafrani research centre ([Wikipedia](https://en.wikipedia.org/wiki/Bayt_Dakira); royal visit reported by [diplomatie.ma](https://diplomatie.ma/en/his-majesty-king-visits-bayt-dakira-spiritual-and-patrimonial-space-preservation-and-enhancement-judeo-moroccan-memory)). **I found no official website**; only travel listings.
- **Gap:** a major memory institution with no digital presence. Our museum can give it a place record with sourced facts.

**11–12. Jardin Majorelle, Musée Pierre Bergé des arts berbères, and Musée Yves Saint Laurent: [jardinmajorelle.com](https://www.jardinmajorelle.com/), [museeyslmarrakech.com](https://www.museeyslmarrakech.com/).** The Berber museum opened in 2011 in Majorelle's former studio. It holds 600+ objects "from the Rif to the Sahara", in four themed spaces, with a map of the main tribes. Its brochures are in French, English, Arabic and **Tifinagh**, and it publishes the *Cahiers du Musée Berbère* (vols 1–4) as PDFs ([museum page](https://www.jardinmajorelle.com/musee-pierre-berge-des-arts-berberes/)). The YSL museum has a library with an online catalogue.
- **Weaknesses:** no object database; site in FR/EN only; "Copyright © Jardin Majorelle 2024. Tous droits réservés."
- **Borrow:** publishing visitor material in Tifinagh. Amazigh names in Tifinagh script should be a field in our data.

### Platforms and virtual museums

**13. Google Arts & Culture: [search "Morocco"](https://artsandculture.google.com/search?q=Morocco).** Today it shows 7,090 items and 158 stories for "Morocco". No Moroccan institution appears as a partner in the results. The Moroccan stories come from foreign partners. One example is "Echoes of an Empire" on Volubilis, by the US State Department's Cultural Heritage Center with CyArk, about a 2022 mosaic-conservation project with the US Embassy in Rabat ([story](https://artsandculture.google.com/story/9QXRHiS9iajasA)).
- **Strengths:** high-quality images and story format.
- **Weaknesses:** no data, scattered stories, foreign voices.
- **Licence:** platform terms; images are not reusable.
- **Borrow:** the scroll-story format for exhibitions. Build ours as plain pages over the graph.

**14. Discover Islamic Art (Museum With No Frontiers): [islamicart.museumwnf.org](https://islamicart.museumwnf.org/).** A database of 1,850 objects and 385 monuments (its own meta description), in EN/FR/ES/AR. I counted **35 Moroccan monument records** (ids `monument;ISL;ma;Mon01;1–35`): the Qarawiyyin, the Almoravid Koubba, the Kutubiyya, Tinmel, Chellah, the Hassan Mosque, the Saadian tombs, the Badi Palace, Bab Mansur, the Danan synagogue, St Andrew's Church in Tangier, and others. The Qarawiyyin record gives "Hegira 3rd–4th centuries / AD 9th–10th centuries", the dynasty and the patron. It is written by a named Fez historian (Mohamed Mezzine) and credits its copyeditor and translator. It prints a citation line with a stable URL, related exhibitions and the "Andalusian Morocco" trail, and offers PDF or Word export ([record](https://islamicart.museumwnf.org/database_item.php?id=monument;ISL;ma;Mon01;1;en)). I did not find Moroccan object records under the id patterns I tried.
- **Weaknesses:** an older layout; some pages need JavaScript ("Islamic Dynasties"); the keyword search did not filter by country.
- **Licence:** "© Museum With No Frontiers (MWNF) 2004 – 2026"; the legal-notice page ([museumwnf.org/about/legal-notice](https://www.museumwnf.org/about/legal-notice)) would not render for me, so reuse terms are unverified. Treat it as all rights reserved.
- **Borrow:** the whole record shape. Hijri and Gregorian dates, named author, citation line, translator credit, related trails.

**15. Qantara: [qantara-med.org](https://www.qantara-med.org/).** Run by the Institut du monde arabe under Euromed Heritage, with Morocco's antiquities directorate among nine partner countries. It holds "more than a thousand" objects and monuments with scholarly notices ([Mediaterranee](https://mediaterranee.com/France/Culture/Inauguration-de-Qantara-la-premiere-bibliotheque-numerique-des-civilisations-de-la-Mediterranee.html)). It is still online in FR/EN/ES/AR, but it shows PHP error notices and a Flash download button. The record URL I tried returned 404.
- **Licence:** "Copyright Qantara 2008 © tous droits réservés".
- **Borrow:** its "Histoire et territoires" map. Also take it as a warning: a project frozen since 2008 shows why a museum must be built to last.

### Libraries and archives

**16. World Digital Library at the Library of Congress: [loc.gov/collections/world-digital-library](https://www.loc.gov/collections/world-digital-library/about-this-collection/).** The WDL was built by the LoC with UNESCO's support and is now an LoC collection. Its Moroccan items include the Hondius 1606 map *Fessae et Marocchi regna*, whose original is held by the Qatar National Library ([item](https://www.loc.gov/resource/gdcwdl.wdl_17566/)). The site and API refused automated requests today (403), so I have no count.
- **Licence:** per item. The LoC says it "does not own rights to material in its collections" and users must check rights themselves ([LoC rights guide](https://www.loc.gov/research-centers/prints-and-photographs/researcher-resources/copyright-and-rights-and-restrictions-information/)). Old maps are generally public domain; check each item.
- **Borrow:** the map collection. Old maps of Fez and Marrakesh can sit on place pages as linked layers.

**17. Gallica (BnF): [gallica.bnf.fr](https://gallica.bnf.fr/).** Bot-refused today. Search results show 25 years of *Hespéris: Archives berbères et Bulletin de l'Institut des hautes études marocaines* ([Gallica](https://gallica.bnf.fr/ark:/12148/cb34381706b/date)) and the *Archives marocaines* of the Mission scientifique du Maroc (1908 volume marked public domain, [Gallica](https://gallica.bnf.fr/ark:/12148/bpt6k1065796.texte.langFR.r=archives%20marocaines)). The BNRM joined the BnF's francophone digital network in 2016 ([Medias24](https://medias24.com/2016/01/08/la-bibliotheque-nationale-numerise-ses-tresors-et-les-met-a-la-disposition-du-grand-public/)).
- **Licence:** non-commercial reuse is free with the credit "Source gallica.bnf.fr / BnF"; commercial reuse needs a paid licence; partner-library items follow the partner's terms; metadata is under the Etalab licence ([conditions d'utilisation](https://gallica.bnf.fr/accueil/fr/html/conditions-dutilisation-de-gallica)). This is second-hand from search, because the page was refused. NC images conflict with CC BY-SA, so for images we link and do not copy; text facts can be cited.
- **Borrow:** treat the protectorate scholarship as a **source with a viewpoint**. Cite it, and label colonial framing.

**18. Bibliothèque nationale du Royaume du Maroc (BNRM): [bnrm.ma](https://bnrm.ma/bnrm/).** Its manuscript holdings are 34,000+ titles in 13,486 volumes ([Manuscrits page](https://bnrm.ma/bnrm/fr/bibliotheque/nos-collections.html)). Its "bibliothèque numérique Marocaine (BNM)" has been running since 2009 and reported 6,110,502 digitised pages on 1 January 2024. The largest groups are manuscripts (about 15,708 volumes, 5,245,508 pages), monographs (1,320) and periodicals (95), plus lithographs and reports ([Fonds numérisés](https://bnrm.ma/bnrm/fr/bibliotheque/nos-collections/collections-numérisées/fonds-numerises.html)). The site is in FR/AR/EN and has an online catalogue (/catalogues-en-ligne).
- **Weaknesses:** the pages give no public address for the BNM, so whether readers outside the library can reach it is unverified. No reuse terms are stated. "© Copyright 2019 BNRM".
- **Borrow:** its own counts show the corpus is there. Our book and manuscript records can carry BNRM shelf marks as identifiers. **Next step:** find the BNM access address in a browser.

**19. Archives du Maroc: [archivesdumaroc.ma](https://www.archivesdumaroc.ma/).** The state archive in Rabat (AR/FR). It lists search tools for four fonds, among them the Fine Arts, Antiquities and Historic Monuments Service and the Francis Coon fonds. It holds the 50,000 museum documents mentioned under no. 3, and it has an agreement with the École des chartes to map collections on urban and territorial history ([search summary](https://www.cambridge.org/core/journals/history-in-africa/article/born-digital-digitization-and-the-birth-of-the-moroccan-national-archives/3A94E6BF008E89F7E1BFCA4D685E5600/share/19f4e8ede7e9499fbccba4e5839c9ccfb80dffae)).
- **Weaknesses:** no digitised documents or item counts on the home page. **Today the page contained injected Thai slot-gambling text** (I found it with both a browser and a bot user-agent), which suggests a compromised site. Do not link to it from our pages until it is clean.
- **Licence:** "أرشيف المغرب © 2024 جميع الحقوق محفوظة" ("all rights reserved").
- **Borrow:** list "fonds" as a kind of source record. Also add an automated outbound-link health check (see lesson 9).

**20. IRCAM, Institut Royal de la Culture Amazighe: [ircam.ma](https://www.ircam.ma/).** The home page defaults to Tifinagh. It links to the *Dictionnaire Général de la Langue Amazighe Informatisé* ([tal.ircam.ma/dglai](https://tal.ircam.ma/dglai/); 18,420 entries according to a third-party dataset, [Hugging Face](https://huggingface.co/datasets/hbouqssi/ircam-dglai), unverified on the source), to language tools ([tal.ircam.ma/talam](https://tal.ircam.ma/talam/)), to a MOOC ([mooc.ircam.ma](https://mooc.ircam.ma/)) and to a library catalogue ([biblio.ircam.ma](https://biblio.ircam.ma/catalogue/)). IRCAM standardised Tifinagh-IRCAM, the official script from 2003 ([INALCO](https://inalco.fr/en/tifinagh/berber-alphabet-history-and-current-status)).
- **Weaknesses:** the TLS certificate chain failed verification today; the history content is not organised as a museum.
- **Licence:** "©2023 … all rights reserved", written in Tifinagh.
- **Borrow:** use IRCAM's standard Tifinagh spelling for Amazigh place and person names, and its dictionary as a cited lookup, not copied.

**21. Diarna: [diarna.org](https://diarna.org/).** "Since 2010 we have documented more than 2811 sites" across North Africa and the Middle East, **517 of them in Morocco**. It has an interactive map, photographs and oral-history interviews; its Facebook name is the "Diarna Geo-Museum of North African and Middle Eastern Jewish Life".
- **Weaknesses:** English only; no open data; the country search URL I tried returned 404.
- **Licence:** "Copyright © 2020 Digital Heritage Mapping. All Rights Reserved."
- **Borrow:** the **geo-museum**, where the map is the front door, and oral history attached to a place. Link out to Diarna from our Mellah and synagogue records; do not copy it.

### International heritage bodies

**22. UNESCO World Heritage: [whc.unesco.org/en/statesparties/ma](https://whc.unesco.org/en/statesparties/ma/).** Bot-refused; details from search. **Nine inscribed properties:**
- Medina of Fez, 1981
- Medina of Marrakesh, 1985
- Ksar of Ait-Ben-Haddou, 1987
- Historic City of Meknes, 1996
- Volubilis, 1997
- Medina of Tétouan, 1997
- Medina of Essaouira, 2001
- Portuguese City of Mazagan, 2004
- Rabat, Modern Capital and Historic City, 2012

Search results report 14 sites on the tentative list (unverified). Each property page carries maps, documents and state-of-conservation reports.
- **Licence:** content marked "© UNESCO" is CC BY-SA 3.0 IGO, but some licence pages show the NC variant, and photographs need permission from their holders ([licences](https://whc.unesco.org/en/licenses), second-hand). Check each item.
- **Borrow:** state-of-conservation reports as dated events on a place's timeline. Use UNESCO ids as identifiers.

**23. UNESCO Intangible Cultural Heritage: [ich.unesco.org/en/state/morocco-MA](https://ich.unesco.org/en/state/morocco-MA).** From search, not verified on the page:
- Jemaa el-Fna, 2008, first proclaimed in 2001
- Moussem of Tan-Tan, 2008
- the Mediterranean diet, 2013
- argan know-how, 2014
- Taskiwin, 2017, on the Urgent Safeguarding List
- Gnawa, 2019 ([decision](https://ich.unesco.org/en/decisions/14.COM/10.B.26))
- couscous, 2020, shared with three countries
- Tbourida, 2021
- the Moroccan caftan, 2025

Re-check the list in a browser before citing.
- **Borrow:** living culture deserves rooms beside the monuments, as "practice" records with UNESCO ids.

**24. Europeana: [europeana.eu](https://www.europeana.eu/).** The site was bot-refused, but the API answered today: **93,072 results** for "Morocco OR Maroc OR Marokko" and **29,006 with open reusability** (`api.europeana.eu/record/v2/search.json`, demo key). It has filters by reusability, type and provider.
- **Licence:** "All metadata submitted to Europeana will be published as open data under the terms of the Creative Commons Zero" ([Data Exchange Agreement](https://pro.europeana.eu/page/the-data-exchange-agreement)). Each item carries its own rights statement in `edm:rights`, and previews fall outside CC0.
- **Borrow:** filter on `reusability=open` and reuse rights statements as data. This is the largest legal image source for Moroccan postcards, photographs and prints.

### Museums abroad

**25. Musée du quai Branly – Jacques Chirac: [collections.quaibranly.fr](https://collections.quaibranly.fr/).** The page loads by script, so the content comes from search. It holds about 370,000 works in all ([culture.gouv.fr](https://www.culture.gouv.fr/rechercher-une-publication-du-ministere-de-la-culture/repertoire-des-informations-publiques/Musees-d-arts-extra-europeen/musee-du-quai-branly-jacques-chirac-mqb-jc)). An undated article counts **5,650 Moroccan pieces** and 7,089 iconography documents ([Bladi](https://www.bladi.net/maroc-quai-branly.html); old, unverified). Records use a geographic hierarchy (Afrique › Afrique septentrionale › Maghreb › Maroc) and give collecting history, such as "Musée de l'Homme" ([example](https://m.quaibranly.fr/en/explore-collections/base/Work/action/show/notice/1086664-marocain)).
- **Licence:** images are ©; I found no open licence.
- **Borrow:** the place hierarchy and the field for **how the object left Morocco**. A "where is it now, and how did it get there" line on every object.

**26. MUCEM, Marseille: [mucem.org](https://mucem.org/en/mucems-collections/).** Holds 250,000+ objects, 350,000 photographs and 80,000 sound recordings, searchable on lescollections.mucem.org. Its Amazigh exhibition drew on the Musée Pierre Bergé's archives ([maroc.ma](https://www.maroc.ma/index%2Ephp/fr/actualites/la-culture-amazighe-marocaine-sinvite-au-musee-des-civilisations-de-leurope-et-de-la-mediterranee-de)).
- **Weaknesses:** I found no Morocco count. The museum itself warns that information "may still be incomplete or inaccurate".
- **Licence:** "any representation or reproduction, in whole or in part, made without the consent of the author… is unlawful", and transferring data to third parties needs prior authorisation ([terms of use](https://mucem.org/en/terms-of-use/)). Link only.
- **Borrow:** sound recordings as collection objects (see KHOYA under no. 35).

**27. Victoria and Albert Museum: [collections.vam.ac.uk](https://collections.vam.ac.uk/search/?q=morocco).** The API answered today: 10,381 records for the keyword "Morocco" and 225 with place of origin "Morocco", 201 of them with images (`api.vam.ac.uk/v2/objects/search`). It offers CSV and JSON exports.
- **Licence:** non-commercial images "at a maximum 768 pixels along the longest side", credited "© Victoria and Albert Museum, London". API content may not be cached "for more than four weeks" ([terms](https://www.vam.ac.uk/info/va-websites-terms-conditions)). That rules out storing V&A data in git. Link and cite facts only.
- **Borrow:** the place-of-origin field and the CSV export.

**28. British Museum: [britishmuseum.org/collection](https://www.britishmuseum.org/collection).** Bot-refused. Search shows Moroccan production-place records, among them 1886–90 musical instruments, Safi ceramics and Bank Al-Maghrib notes ([example term page](https://www.britishmuseum.org/collection/term/BIOG203726)). No count.
- **Licence:** most images and data carrying the credit "© The Trustees of the British Museum" are CC BY-NC-SA 4.0. That is non-commercial, which conflicts with our CC BY-SA ([copyright and permissions](https://www.britishmuseum.org/terms-use/copyright-and-permissions)). Link only.

**29. The Met: [metmuseum.org](https://www.metmuseum.org/).** The essay "The Art of the Almoravid and Almohad Periods (ca. 1062–1269)" is available in many languages ([essay](https://www.metmuseum.org/essays/the-art-of-the-almoravid-and-almohad-periods-ca-1062-1269)). The public API refused a plain curl today (bot wall). Our harvest log `/Volumes/LaCie/morocco-museum-raw/met-open-access/search-objectIDs.json` records 255 objects with images for `geoLocation=Morocco`, plus keyword queries such as Berber (573) and Fez (222). Those are keyword hits, not all Moroccan.
- **Licence:** open-access works are CC0 ([Met open access](https://www.metmuseum.org/hubs/open-access)). This is the one museum source abroad we can copy from freely. Local harvests from the AIC, Penn, Walters, Wellcome, Smithsonian and Cleveland are also in `/Volumes/LaCie/morocco-museum-raw/museums/` and `cleveland-open-access/`.
- **Borrow:** the dynasty-essay format, with object links inside the text.

### Teaching and reference sites

**30. Smarthistory (and Khan Academy): [smarthistory.org](https://smarthistory.org/).** Bot-refused; titles from search. It has pages on Volubilis ([page](https://smarthistory.org/volubilis/)), "The vibrant visual cultures of the Islamic West" ([page](https://smarthistory.org/islamic-west-introduction/)), Kasbah Taourirt and earthen conservation with the Getty Conservation Institute and CERKAS ([page](https://smarthistory.org/kasbah-taourirt-conserving-earthen-heritage-in-morocco/)), an Amazigh *akhnif* cloak ([page](https://smarthistory.org/amazigh-akhnif-hooded-cloak/)) and Yto Barrada's Tangier photographs ([page](https://smarthistory.org/yto-barrada-ceuta-border-illegally-crossing-the-border-into-the-spanish-enclave-of-ceuta-tangier/)). I found **no Khan Academy page** for Morocco in search (unverified; Khan's art history largely mirrors Smarthistory).
- **Licence:** not checked today. The Egypt survey recorded Smarthistory's book as CC BY-NC-SA, with mixed image licences; NC is not compatible with our CC BY-SA.
- **Borrow:** short, readable essays by named scholars, and **conservation as a story** (Taourirt).

**31. Wikipedia timelines.** "Timeline of Moroccan history" redirects to "List of years in Morocco". It lists about 390 year links from 1570 to 2029, with no text, no citations and no Hijri dates, and the 1600s–1640s are missing ([page](https://en.wikipedia.org/wiki/Timeline_of_Moroccan_history)).
- **Licence:** CC BY-SA 4.0. Under the islam.museum rules, Wikipedia can source entity facts but never prose.
- **Gap:** proof that no good Moroccan timeline exists online.

### Virtual tours and 3D

**32. Virtual tours of Volubilis, the Qarawiyyin, the Hassan II Mosque and Fez.**
- **Volubilis:** there is no official tour. The Google Arts & Culture and CyArk story (no. 13) is photographs, and Open Heritage 3D lists **no Moroccan dataset** today ([openheritage3d.org/data](https://openheritage3d.org/data)). A 2016 Springer paper covers digital work at the site ([DOI](https://dx.doi.org/10.1007/978-3-319-48974-2_18)).
- **Qarawiyyin:** a research demo by e-cathédrale (University of Picardie) builds a "spatio-temporal virtual tour" from spherical video ([page](https://home.mis.u-picardie.fr/~ecathedrale/alqarawiyyin/); "© 2026 e-cathédrale", no licence). An HBIM 3D model was published in 2024 ([ISPRS](https://isprs-archives.copernicus.org/articles/XLVIII-2-W8-2024/139/2024/isprs-archives-XLVIII-2-W8-2024-139-2024.pdf)). Neither is public in the visitor sense.
- **Hassan II Mosque:** the foundation's site ([fmh2.ma/en](https://www.fmh2.ma/en)) is in EN/AR/FR/ES. It has history and building pages (a minaret of about 200 m, a prayer hall of 2 ha) but **no virtual tour**. "© All rights reserved. Fondation de la Mosquée Hassan II".
- **Fez medina:** WPI students' "Digital Preservation of Artisanal Culture in the Fez Medina" has a map and a downloadable location catalogue ([digital.wpi.edu](https://digital.wpi.edu/show/q524jr95p)).
- **Borrow:** link to tours and 3D, never re-host them. "Visit" sections can collect them on each place page.

### Moroccan government portals

**33. Ministry and national portals.**
- **The Ministry of Youth, Culture and Sports** ([mjcs.gov.ma](https://mjcs.gov.ma/)) is in FR/AR/Tifinagh. It has no heritage section, only links to Archives du Maroc, INSAP and culture.ma. "Tous droits réservés © 2026".
- **heritagemaps.ma**, the national geoportal of material heritage launched in October 2023 ([TelQuel](https://telquel.ma/instant-t/2023/10/27/lancement-du-premier-geoportail-dedie-au-patrimoine-materiel-marocain_1838187/)), **did not answer today**.
- **culture.ma** ([Le360](https://fr.le360.ma/culture/lancement-dune-plateforme-pour-promouvoir-le-patrimoine-marocain-les-livres-et-les-festivals_FQOWCWB46ZB7ZOK5AJZRSYPRBQ/)) **did not answer today**.
- **The Ministry's inventory** aimed to list 30,000 heritage properties ([Medias24, 2022](https://medias24.com/2022/07/12/patrimoine-materiel-un-objectif-de-30-000-biens-a-repertorier-par-le-ministere-de-la-culture/)). It also published an exhibition catalogue on "100 years of inventory" ([PDF](https://mjcc.gov.ma/wp-content/uploads/2022/02/catalogue-exposition-100-invntaire-au-maroc-.pdf)) and launched AI-assisted "predictive" archaeological maps with INSAP in 2024 ([AllAfrica](https://fr.allafrica.com/stories/202407180742.html)).
- **The tourism office's VisitMorocco** ([visitmorocco.com](https://www.visitmorocco.com/en)) is in 11 languages, with history and medina pages and a destination map. "Copyright © 2026, Moroccan National Tourism Office."
- **Borrow:** the state is building a geoportal and an inventory. Design our place records to hold a future national inventory id, and re-check heritagemaps.ma later.

### Scholarship and academic projects

**34. Hespéris-Tamuda: [hesperis-tamuda.com](https://hesperis-tamuda.com/).** The Université Mohammed V journal, founded in 1921 as *Hespéris* and merged with *Tamuda* (Tétouan) in 1960. It has PDFs of back issues by decade, and the whole run was digitised ([Medias24](https://medias24.com/2021/04/29/histoire-la-revue-hesperis-tamuda-fete-ses-100-ans-le-point-avec-driss-khrouz/)).
- **Licence:** DOAJ lists it as open access since 2016 under **CC BY** ([DOAJ](https://doaj.org/toc/0018-1005)). That covers newer issues only; older issues are unverified.
- **Borrow:** a Moroccan-edited, citable scholarly source for every period. Make it a registered source family.

**35. Other academic and digital-humanities projects.**
- **KHOYA: Jewish Morocco Sound Archive** (Vanessa Paloma Elbaz, Cambridge): repatriates and digitises Jewish Moroccan sound recordings. Its pilot is yalalla.org.uk ([Cambridge](https://www.mus.cam.ac.uk/news/khoya-jewish-morocco-sound-archive); [American Archivist](https://american-archivist.kglmeridian.com/view/journals/aarc/86/2/article-p346.xml)).
- **MEAP (UCLA):** "Building memory in Casablanca, 1917–1980", modern architectural records hosted by the Association Mémoire des Architectes Modernes Marocains (from search; the project URL I tried returned 404).
- **Spanish Protectorate photographs:** the Biblioteca General de Tetuán holds about 35,000 images, and there are BNE and AECID holdings ([BNE guide](https://www.bne.es/sites/default/files/repositorio-archivos/PROTECTORADO1.pdf); [IAPH](https://repositorio.iaph.es/bitstream/11532/326514/3/CDE_PROY_0059_RIMAR_2E_2_3_ENCUENTRO_MEMORIAS_COMPARTIDAS_PONENCIA_JLBARCELO.pdf)). Online access is unverified.
- **Fondation du Roi Abdul-Aziz Al Saoud, Casablanca:** a Maghreb studies library with a digital library of old publications, lithographs and postcards ([HCP note](https://cnd.hcp.ma/attachment/767508)). Its scope is unverified.
- **Harvard and MIT:** a public, georeferenced 1908 map of Morocco ([MIT GeoData](https://geodata.libraries.mit.edu/record/gisogm:edu.harvard:8bf736c062b9)).
- **The Louvre:** the 2014 "Medieval Morocco" exhibition page ([louvre.fr](https://www.louvre.fr/en/exhibitions-and-events/exhibitions/medieval-morocco)).
- **Archnet:** monument pages with bibliographies for the Qarawiyyin ([1730](https://archnet.org/sites/1730)), the Kutubiyya ([1741](https://archnet.org/sites/1741)) and the Bu'inaniya ([1725](https://archnet.org/sites/1725)). Rate-limited today (429); licence mixed and unverified.
- **Borrow:** each of these is a *source* for us, not a rival. Sound, architecture records, protectorate photographs and old maps are the media classes no Moroccan site brings together.

## 3. Patterns that work

- **A record you can cite** (Discover Islamic Art): Hijri and Gregorian dates, dynasty, patron, named local author, translator credit, citation line, stable URL, related trails.
- **The map as the front door** (Diarna's geo-museum; Dar Si Saïd's tribe maps).
- **Open data and an API** (Europeana's CC0 metadata and reusability filter; the Met's CC0; V&A CSV and JSON, with terms to respect).
- **Collecting history on each object** (Quai Branly's provenance field and place hierarchy).
- **Visitor material in Tifinagh** (Musée Pierre Bergé's brochures; IRCAM's Tifinagh-first site; the Ministry's Tifinagh menu).
- **Money as a chronology** (Bank Al-Maghrib).
- **Conservation told as a story** (Smarthistory on Taourirt; the Volubilis mosaics on Google Arts & Culture).
- **A building's own history as an exhibit** (the Kasbah museum in Tangier, dated by its foundation inscription).
- **A children's space** (Bank Al-Maghrib's "petit explorateur").
- **Sound as heritage** (KHOYA; MUCEM's 80,000 recordings).

## 4. Gaps morocco.islam.museum should fill

1. **One unbroken story, prehistory to today.** Jebel Irhoud and the Aterian; Phoenician and Punic trading posts; Mauretania and Juba II; Roman Volubilis; the Byzantine and Vandal fringe; the conquest; the Idrisids; the Maghrawa and Barghawata; the Almoravids; the Almohads; the Marinids and Wattasids; the Saadians; the Alaouites; the protectorates; independence (1956); and the kingdom today. Nothing online does this. The FNM's archaeology page comes closest, in French, with nine photographs.
2. **Objects without places.** Thousands of Moroccan objects sit in Paris, Marseille, London and New York. Nobody links them back to their town, tribe, dynasty and workshop. The Quai Branly count alone is about 5,650, unverified.
3. **Amazigh history as history,** not only crafts or language: Tifinagh, the inscriptions, the tribes and confederations, the Barghawata, and the Amazigh dynasties (Almoravids, Almohads, Marinids), joined to IRCAM's names.
4. **Jewish Morocco in the main story,** not a separate site: the mellahs, synagogues, rabbis, Bayt Dakira (no website), and the Fez and Casablanca museums, linked to Diarna.
5. **Andalusian and Saharan Morocco:** the refugees of 1609, Rabat-Salé, Tétouan; the Saharan trade routes, Sijilmasa and Tamegroute. These appear only in scattered records.
6. **Modern memory:** the Treaty of Fez (1912), the Rif War, Spanish and French zones, Tangier's international zone, independence, Casablanca's modern architecture (MEAP), cinema, music and Gnawa. Today it is locked in archives with no public front.
7. **Citations everywhere.** No Moroccan portal cites a source on its pages.
8. **Open licences.** Every Moroccan site I checked says all rights reserved. Our CC0 data and CC BY-SA prose would be a first.
9. **Seven languages, with Arabic first,** and Tifinagh names as data. Most sites are French-first. The Casablanca Jewish museum, the FNM museum pages and Dar Si Saïd show French only; Diarna and Smarthistory show English only.
10. **Durability.** Three Moroccan addresses did not answer today, one portal carries injected spam, Qantara dates from 2008, and the MMVI domain is gone. A static museum in git outlives them.
11. **3D and tours, indexed.** No official tours of Volubilis, the Qarawiyyin or Hassan II, and no Moroccan open 3D data. We can at least gather and link what exists, place by place.
12. **Manuscripts made findable.** The BNRM has 5.2 million scanned manuscript pages and no public catalogue path I could find. Our book records can carry BNRM shelf marks and lead readers to the right holding.

## 5. Ten design lessons

1. **Copy Discover Islamic Art's record and make it open.** Hijri and Gregorian dates, how the date was established, a named author, a citation line, a stable address, translator credits; CC BY-SA prose, CC0 data.
2. **Make the map a way in, beside the timeline.** Diarna shows that a map draws people in; Dar Si Saïd shows that tribes and regions are how Moroccan crafts are understood. Do both: period × region, MapLibre over static pages.
3. **Use one place hierarchy with identifiers.** Region › province › town › quarter (medina, mellah, kasbah) › building, as at the Quai Branly. Carry UNESCO, Wikidata, Archnet, Diarna and future heritagemaps ids on each place, so the museum becomes the hub that joins the others.
4. **Give "where is it now" and "how did it get there" on every object.** The holding museum, the inventory number, and the collecting history (expedition, protectorate officer, purchase), stated neutrally and cited.
5. **Write names in four forms.** Arabic, Tifinagh (IRCAM standard), a standard transliteration, and French and Spanish colonial spellings as aliases (Fès, Fez, Fas, ⴼⴰⵙ; Ksar el-Kebir, Alcazarquivir). Search must find all of them.
6. **Take images only from open sources.** The Met (CC0), Europeana filtered to open reuse, public-domain Gallica and LoC maps. Never take images from the FNM, the V&A (four-week caching rule), the British Museum (NC), the MUCEM or Google Arts & Culture; link to those.
7. **Label colonial sources.** *Hespéris*, *Archives marocaines* and protectorate photographs are rich but come with a viewpoint. Cite them, mark the framing, and put Moroccan scholarship (*Hespéris-Tamuda*, Moroccan historians) beside them. Use tension cards where accounts conflict.
8. **Give the 20th and 21st centuries equal depth.** Protectorates, the Rif War, independence, Casablanca modernism, art (MMVI), cinema, Gnawa and football (the FNM's football museum) have as many rooms as the Almohads. Keep the islam.museum hard block in full on modern armed groups.
9. **Check every link and build to last.** Static pages readable without JavaScript, permanent addresses, and an automatic check of every outbound link on each build. It should flag a dead domain, a certificate error or injected spam before readers find it.
10. **Children, visitors and sound.** A children's line on each record (Bank Al-Maghrib's model), practical "visit" facts with the official address of each site, and sound as a first-class medium (Gnawa, Andalusian music, KHOYA): metadata and links, never re-hosted audio.

## 6. Things to avoid

- **Branding:** never use the FNM's, a museum's, the Royal Archives' or the state's name, logo or colours. Never imply a partnership or look like an official Moroccan site.
- **Images:** © everywhere in Morocco; NC at the BM and Smarthistory; a four-week cache limit at the V&A; consent required at the MUCEM; per-item terms at UNESCO and the LoC. Use only CC0, public-domain or whitelisted images, credited, and link to the rest.
- **Text:** our own words, cited to source and page, 40 words of quotation at most. Do not scrape the FNM, the BNRM or Archives du Maroc.
- **Compromised pages:** do not link to the Archives du Maroc home page while it carries injected gambling text. Link to a specific clean page, or to the Wikipedia entry, until it is fixed.
- **Development links:** the Casablanca museum's virtual visit points to a *-dev* host. Do not link to it.
- **Unverified figures:** the Quai Branly's 5,650 objects, the IRCAM dictionary's 18,420 entries, the UNESCO tentative list of 14 and the intangible-heritage list need checking in a browser before publication.
- **Modern politics:** the islam.museum hard block on designated organisations applies in full. Nothing in this survey names or links one, and none of the projects surveyed is by or sympathetic to one.

## 7. Open checks for a browser session

- BNRM: the public address and reuse terms of the BNM digital library.
- UNESCO WHC and ICH: the exact Moroccan lists (both refused automated reading today).
- heritagemaps.ma, culture.ma and museemohammed6.ma: are they back?
- The British Museum, Quai Branly, MUCEM and Diarna: counts of Moroccan records.
- Discover Islamic Art: Moroccan object records (the id pattern was not found) and the MWNF legal notice.
- Smarthistory and Khan Academy: the full list of Morocco pages and current licence.
- The Library of Congress and Gallica: Morocco counts (both refused today).
