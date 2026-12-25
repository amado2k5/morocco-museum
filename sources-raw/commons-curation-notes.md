# Wikimedia Commons sets for morocco.islam.museum: curation notes

Written 25 December 2026 for `scripts/countries/morocco-commons.json` (read by `scripts/commons.py morocco`). Nothing has been downloaded yet.

## How the list was built

- Every category was checked against the Commons API (`categoryinfo`, `categorymembers`), at most 2 requests a second, with the user agent `islam-museum-groundwork/1.0 (https://islam.museum; open-access research archive)`.
- Before choosing depth 2 or 3, I listed the subcategories at each level and read samples of their names; where a tree drifted into modern or off-topic material (date categories, people biographies, insect genera, a bombing), I lowered the depth or chose a narrower category.
- The counts below come from a dry run that walks each tree the way `commons.py` does (breadth first, files and subcategories, stopping at `max_files`), recording page ids without downloading. Each file's `LicenseShortName` was then read and tested with the same `OK` and `BAD` patterns as `commons.py`.
- **Totals: 124 sets; 40,581 files listed (33,322 distinct files, because the same file often sits in more than one set); 40,195 of them pass the licence filter (32,981 distinct).** `commons.py` saves a file once per set, so it will write about 40,195 images plus their JSON files.
- Files the licence filter will skip: 341 distinct, mostly `Licence Ouverte` (304; the French government open licence, compatible with CC BY, which `commons.py` does not recognise), then `Attribution` (19), FAL, Copyrighted free use, OGL, GFDL. Adding `licence ouverte|etalab` to `OK` in `commons.py` would keep the first group; I did not change the script.
- Counts move as Commons grows. `max_files` is about 10% above today's count for sets that fit; the sets marked *capped* are cut on purpose to keep the total near 40,000.

## The sets, in download order

Columns: depth; `max_files`; files the walk lists today; of those, files not already in an earlier set; files that pass the licence filter; categories walked.

| # | set | category | depth | max | listed | new | licence ok | cats |
|---|---|---|---|---|---|---|---|---|
| 1 | `historical-images-of-morocco` | Historical images of Morocco | 2 | 2000 | 1650 | 1650 | 1647 | 72 |
| 2 | `morocco-1910s` | Morocco in the 1910s | 3 | 3800 | 2043 | 1546 | 2042 | 253 |
| 3 | `morocco-1920s` | Morocco in the 1920s | 3 | 2300 | 1843 | 1546 | 1651 | 165 |
| 4 | `morocco-1900s` | Morocco in the 1900s | 3 | 610 | 500 | 469 | 499 | 98 |
| 5 | `morocco-1930s` | Morocco in the 1930s | 3 | 1280 | 912 | 748 | 818 | 128 |
| 6 | `morocco-1890s` | Morocco in the 1890s | 2 | 360 | 279 | 229 | 279 | 30 |
| 7 | `morocco-1880s` | Morocco in the 1880s | 2 | 90 | 77 | 66 | 77 | 29 |
| 8 | `morocco-1940s` | Morocco in the 1940s | 2 | 250 | 202 | 178 | 202 | 77 |
| 9 | `morocco-1950s` | Morocco in the 1950s | 2 | 90 | 73 | 65 | 73 | 58 |
| 10 | `gallica-laribe-maroc-pittoresque-fes` | Le Maroc pittoresque. Tome II et tome III. Fès. Album de photgraphies. Documents du commandant Laribe. Préface et notices par Alfred Bel. Paris, G. Bertrand, s.d. (1916-1917). 2 albums et 80 phot. Don... - btv1b7702410z | 0 | 180 | 155 | 155 | 155 | 1 |
| 11 | `gallica-thomson-morocco-1888` | 58 phot. de sites et types ethniques, juifs notamment, du Maroc en 1888, par Joseph Thomson, donateur en 1889 - btv1b77021209 | 0 | 70 | 58 | 58 | 58 | 1 |
| 12 | `gallica-la-martiniere-morocco-1887` | Album de 34 phot. du Maroc en 1887, par H.M.P. de La Martinière, donateur en 1888 - btv1b7702100j | 0 | 40 | 35 | 35 | 35 | 1 |
| 13 | `gallica-meslier-morocco-postcards` | 48 cartes postales et 7 phot. du Maroc, don de Madame Meslier en 1922 - btv1b77022034 | 0 | 50 | 45 | 45 | 45 | 1 |
| 14 | `rijksmuseum-morocco-photo-albums` | Photograph albums of Morocco in the Rijksmuseum Amsterdam | 1 | 200 | 181 | 172 | 181 | 4 |
| 15 | `albert-kahn-algerie-maroc-1929-gadmer` | Collections of the musée départemental Albert-Kahn, mission "1929 - Algérie, Maroc - Frédéric Gadmer - (16 mars-25 août)" | 0 | 1320 | 1196 | 1194 | 1196 | 1 |
| 16 | `french-protectorate-of-morocco` | French Protectorate of Morocco | 1 | 500 | 432 | 154 | 431 | 19 |
| 17 | `spanish-protectorate-of-morocco` | Spanish Protectorate of Morocco | 1 | 250 | 223 | 126 | 222 | 7 |
| 18 | `spanish-morocco` | Spanish Morocco | 1 | 220 | 191 | 125 | 190 | 13 |
| 19 | `rif-republic-abd-el-krim` | Rif Republic | 1 | 160 | 137 | 41 | 137 | 5 |
| 20 | `french-conquest-of-morocco` | French conquest of Morocco | 2 | 360 | 318 | 173 | 318 | 9 |
| 21 | `tirailleurs-marocains` | Tirailleurs marocains | 1 | 150 | 118 | 98 | 115 | 9 |
| 22 | `moroccan-black-guard` | Moroccan Black Guard | 1 | 60 | 47 | 29 | 47 | 2 |
| 23 | `hispano-moroccan-war-1859-60` | Hispano-Moroccan War (1859–60) | 2 | 90 | 76 | 75 | 76 | 9 |
| 24 | `battle-of-tetuan-fortuny` | Battle of Tetuan | 1 | 50 | 44 | 23 | 44 | 2 |
| 25 | `franco-moroccan-war-1844` | Franco-Moroccan War | 1 | 20 | 16 | 16 | 15 | 3 |
| 26 | `bombardement-de-mogador-1844` | Bombardement de Mogador | 0 | 20 | 1 | 1 | 1 | 1 |
| 27 | `battle-of-alcacer-quibir-1578` | Battle of Alcácer Quibir | 0 | 20 | 9 | 9 | 9 | 1 |
| 28 | `operation-torch` | Operation Torch | 1 | 270 | 240 | 225 | 240 | 3 |
| 29 | `casablanca-conference-1943` | Casablanca Conference | 1 | 560 | 180 | 148 | 180 | 19 |
| 30 | `morocco-in-world-war-ii` | Morocco in World War II | 2 | 50 | 44 | 38 | 42 | 11 |
| 31 | `moroccan-national-movement` | Moroccan national movement | 1 | 120 | 89 | 56 | 87 | 15 |
| 32 | `mohammed-v-of-morocco` | Mohammed V of Morocco | 1 | 250 | 222 | 188 | 215 | 5 |
| 33 | `sultans-of-morocco` | Sultans of Morocco | 1 | 360 | 324 | 145 | 320 | 13 |
| 34 | `hubert-lyautey` | Hubert Lyautey | 1 | 350 | 316 | 188 | 315 | 27 |
| 35 | `thami-el-glaoui` | Thami El Glaoui | 0 | 30 | 20 | 13 | 20 | 1 |
| 36 | `paintings-of-morocco` | Paintings of Morocco | 2 | 500 | 404 | 364 | 404 | 24 |
| 37 | `cities-of-morocco-in-art` | Cities of Morocco in art | 2 | 980 | 850 | 483 | 850 | 37 |
| 38 | `drawings-of-morocco` | Drawings of Morocco | 1 | 50 | 45 | 32 | 43 | 2 |
| 39 | `lithographs-of-morocco` | Lithographs of Morocco | 0 | 30 | 20 | 16 | 20 | 1 |
| 40 | `dehodencq-drawings` | Drawings by Alfred Dehodencq | 0 | 390 | 346 | 343 | 346 | 1 |
| 41 | `dehodencq-paintings` | Paintings by Alfred Dehodencq | 0 | 60 | 48 | 30 | 48 | 1 |
| 42 | `old-maps-of-morocco` | Old maps of Morocco | 2 | 890 | 735 | 560 | 735 | 50 |
| 43 | `maps-of-the-history-of-morocco` | Maps of the history of Morocco | 1 | 650 | 549 | 332 | 548 | 21 |
| 44 | `volubilis` | Volubilis | 3 | 1160 | 818 | 774 | 817 | 136 |
| 45 | `lixus-ancient-city` | Lixus (ancient city) | 2 | 470 | 409 | 407 | 409 | 21 |
| 46 | `chellah-sala-colonia` | Chellah | 1 | 570 | 456 | 449 | 453 | 9 |
| 47 | `archaeological-sites-in-morocco` | Archaeological sites in Morocco | 1 | 430 | 380 | 137 | 379 | 21 |
| 48 | `archaeological-museum-of-rabat` | Archaeological Museum of Rabat | 1 | 80 | 65 | 16 | 65 | 5 |
| 49 | `stone-age-in-morocco` | Stone Age in Morocco | 2 | 100 | 85 | 82 | 85 | 13 |
| 50 | `rock-art-in-morocco` | Rock art in Morocco | 2 | 50 | 42 | 19 | 42 | 4 |
| 51 | `libyc-script` | Libyc script | 1 | 190 | 103 | 99 | 103 | 4 |
| 52 | `mogador-island` | Mogador Island | 0 | 20 | 15 | 11 | 15 | 1 |
| 53 | `koutoubia-mosque` | Koutoubia Mosque | 2 | 690 | 507 | 489 | 505 | 9 |
| 54 | `al-qarawiyyin` | Al-Qarawiyyin | 2 | 370 | 279 | 268 | 275 | 17 |
| 55 | `bou-inania-madrasa-fes` | Bou Inania Madrasa, Fes | 1 | 310 | 232 | 223 | 230 | 14 |
| 56 | `bou-inania-madrasa-meknes` | Bou Inania Madrasa, Meknes | 0 | 70 | 57 | 55 | 57 | 1 |
| 57 | `al-attarine-madrasa` | Al-Attarine Madrasa | 1 | 250 | 223 | 218 | 223 | 3 |
| 58 | `ben-youssef-madrasa` | Ben Youssef Madrasa | 2 | 470 | 403 | 398 | 402 | 11 |
| 59 | `saadian-tombs` | Saadian Tombs | 1 | 450 | 283 | 280 | 282 | 5 |
| 60 | `el-badi-palace` | El Badi Palace | 1 | 290 | 252 | 249 | 250 | 5 |
| 61 | `bahia-palace` | Bahia Palace | 1 | 650 | 528 | 517 | 524 | 10 |
| 62 | `hassan-tower` | Hassan Tower | 1 | 280 | 251 | 218 | 251 | 3 |
| 63 | `kasbah-of-the-udayas` | Kasbah of the Udayas | 1 | 500 | 421 | 323 | 419 | 6 |
| 64 | `bab-mansour-meknes` | Bab Mansour in Meknes | 0 | 90 | 77 | 72 | 76 | 1 |
| 65 | `mausoleum-of-moulay-ismail` | Mausoleum of Moulay Ismail | 1 | 130 | 114 | 114 | 114 | 5 |
| 66 | `moulay-idriss-zerhoun` | Moulay Idriss | 0 | 150 | 133 | 102 | 129 | 1 |
| 67 | `tinmel-mosque` | Tinmel | 2 | 120 | 105 | 105 | 105 | 5 |
| 68 | `mausoleum-of-mohammed-v` | Mausoleum of Mohammed V | 1 | 120 | 105 | 38 | 104 | 2 |
| 69 | `hassan-ii-mosque` | Hassan II Mosque | 1 | 40 | 33 | 33 | 33 | 3 |
| 70 | `bab-agnaou` | Bab Agnaou | 0 | 60 | 48 | 46 | 48 | 1 |
| 71 | `almoravid-koubba` | Almoravid Koubba | 1 | 70 | 60 | 60 | 60 | 2 |
| 72 | `zellij-in-morocco` | Zellij in Morocco | 1 | 430 | 378 | 248 | 374 | 7 |
| 73 | `minbars-in-morocco` | Minbars in Morocco | 1 | 100 | 82 | 48 | 82 | 6 |
| 74 | `zawiyas-in-morocco` | Zawiyas in Morocco | 1 | 390 | 346 | 236 | 344 | 23 |
| 75 | `dar-si-said-museum` | Dar Si Said Museum | 1 | 70 | 57 | 55 | 57 | 1 |
| 76 | `medina-of-fes` | Medina of Fes | 2 | 1400 (capped) | 1400 | 987 | 1395 | 57 |
| 77 | `medina-of-marrakech` | Medina of Marrakech | 1 | 800 (capped) | 800 | 549 | 793 | 18 |
| 78 | `medina-of-meknes` | Medina of Meknes | 2 | 990 | 649 | 443 | 646 | 34 |
| 79 | `medina-of-tetouan` | Medina of Tetouan | 2 | 640 | 566 | 558 | 566 | 38 |
| 80 | `medina-of-essaouira` | Medina of Essaouira | 2 | 1080 | 854 | 846 | 854 | 33 |
| 81 | `medina-of-rabat` | Medina of Rabat | 2 | 600 (capped) | 600 | 476 | 600 | 26 |
| 82 | `medina-of-sale` | Medina of Salé | 2 | 660 | 452 | 423 | 452 | 47 |
| 83 | `medina-of-tangier` | Medina of Tangier | 2 | 500 | 427 | 388 | 427 | 10 |
| 84 | `medina-of-chefchaouen` | Medina of Chefchaouen | 1 | 500 (capped) | 500 | 500 | 500 | 6 |
| 85 | `taroudant` | Taroudant | 2 | 210 | 181 | 157 | 181 | 15 |
| 86 | `ait-benhaddou` | Aït Benhaddou | 1 | 610 | 547 | 545 | 545 | 4 |
| 87 | `kasbah-taourirt` | Kasbah Taourirt | 1 | 280 | 249 | 249 | 249 | 2 |
| 88 | `kasbah-of-telouet` | Kasbah of Telouet | 1 | 140 | 123 | 99 | 123 | 2 |
| 89 | `kasbahs-in-morocco` | Kasbahs in Morocco | 1 | 400 (capped) | 400 | 238 | 400 | 20 |
| 90 | `ksour-in-morocco` | Ksour in Morocco | 1 | 700 (capped) | 700 | 570 | 699 | 14 |
| 91 | `mellahs` | Mellahs | 1 | 400 | 324 | 102 | 323 | 15 |
| 92 | `synagogues-in-morocco` | Synagogues in Morocco | 2 | 150 | 123 | 89 | 123 | 19 |
| 93 | `jewish-cemeteries-in-morocco` | Jewish cemeteries in Morocco | 1 | 530 | 473 | 425 | 473 | 12 |
| 94 | `former-portuguese-possessions-in-morocco` | Former Portuguese possessions in Morocco | 1 | 640 | 573 | 512 | 573 | 8 |
| 95 | `portuguese-forts-in-morocco` | Portuguese forts in Morocco | 1 | 340 | 308 | 77 | 308 | 10 |
| 96 | `mazagan-el-jadida` | Mazagan | 1 | 270 | 191 | 74 | 191 | 8 |
| 97 | `maghrebi-script-manuscripts` | Maghrebi script | 1 | 1300 | 1172 | 1156 | 1172 | 14 |
| 98 | `coins-of-morocco` | Coins of Morocco | 2 | 250 | 217 | 214 | 217 | 24 |
| 99 | `jewellery-of-morocco` | Jewellery of Morocco | 2 | 510 | 386 | 348 | 386 | 18 |
| 100 | `pottery-in-morocco` | Pottery in Morocco | 2 | 240 | 190 | 164 | 189 | 12 |
| 101 | `textiles-of-morocco` | Textiles of Morocco | 2 | 230 | 191 | 159 | 191 | 16 |
| 102 | `metalwork-in-morocco` | Metalwork in Morocco | 2 | 150 | 133 | 73 | 133 | 11 |
| 103 | `woodworking-in-morocco` | Woodworking in Morocco | 2 | 310 | 262 | 106 | 261 | 12 |
| 104 | `leatherwork-in-morocco` | Leatherwork in Morocco | 1 | 50 | 42 | 40 | 42 | 3 |
| 105 | `stamps-french-post-in-morocco` | Stamps of French Post in Morocco | 2 | 210 | 181 | 172 | 181 | 23 |
| 106 | `stamps-of-morocco-1940s` | 1940s stamps of Morocco | 1 | 50 | 33 | 23 | 33 | 8 |
| 107 | `postal-museum-rabat` | Musée national de la Poste | 0 | 130 | 118 | 98 | 118 | 1 |
| 108 | `amazigh-culture-of-morocco` | Amazigh (Berber) culture of Morocco | 1 | 600 (capped) | 600 | 451 | 600 | 26 |
| 109 | `tifinagh` | Tifinagh | 1 | 110 | 92 | 90 | 92 | 8 |
| 110 | `tifinagh-inscriptions` | Inscriptions in Tifinagh characters | 1 | 90 | 69 | 47 | 69 | 9 |
| 111 | `atlas-mountains-in-morocco` | Atlas Mountains in Morocco | 1 | 420 | 371 | 362 | 371 | 5 |
| 112 | `high-atlas` | High Atlas | 1 | 300 (capped) | 300 | 263 | 300 | 13 |
| 113 | `middle-atlas` | Middle Atlas | 1 | 300 (capped) | 300 | 277 | 300 | 19 |
| 114 | `anti-atlas` | Anti-Atlas | 1 | 350 (capped) | 350 | 317 | 347 | 19 |
| 115 | `rif` | Rif | 1 | 300 (capped) | 300 | 267 | 300 | 20 |
| 116 | `draa-valley` | Draa Valley | 2 | 600 | 516 | 437 | 513 | 14 |
| 117 | `tafilalt-sijilmasa` | Tafilalt | 1 | 240 | 196 | 185 | 196 | 6 |
| 118 | `oases-of-morocco` | Oases of Morocco | 1 | 300 (capped) | 300 | 264 | 298 | 19 |
| 119 | `erg-chebbi` | Erg Chebbi | 1 | 180 | 162 | 162 | 162 | 4 |
| 120 | `merzouga-desert` | Merzouga Desert | 0 | 170 | 152 | 106 | 152 | 1 |
| 121 | `wiki-loves-monuments-morocco` | Wiki Loves Monuments in Morocco | 2 | 600 (capped) | 600 | 432 | 600 | 26 |
| 122 | `agadir-earthquake-1960` | 1960 Agadir earthquake | 1 | 40 | 28 | 15 | 28 | 3 |
| 123 | `marrakesh-safi-earthquake-2023` | 2023 Marrakesh-Safi earthquake | 2 | 470 | 230 | 201 | 226 | 16 |
| 124 | `morocco-national-football-team` | Morocco men's national association football team | 1 | 20 | 10 | 10 | 9 | 1 |

## Why each set was chosen

1. **`historical-images-of-morocco`** (~1650 files, depth 2): Commons' umbrella for old images: ETH-BIB Leo Wehrli photographs (CC BY-SA), postcards by city and publisher, Rijksmuseum photo files, Médiathèque de l'architecture et du patrimoine (WWI-era photographs), Annemarie Schwarzenbach, historical images of Agadir, Casablanca, Rabat, Tangier, Braun & Hogenberg views, Travels in the Atlas (1889). Depth 2 reaches 'Photographs of Morocco by date' but not its ~3,600 date subcategories of modern photographs, which depth 3 would add.
2. **`morocco-1910s`** (~2043 files, depth 3): Largest historical tree (Treaty of Fes 1912, protectorate's first years, Fes 1912–13, Kert campaign, WWI in Morocco). Contains the 317 Albert-Kahn autochromes of Morocco by Stéphane Passet (Dec 1912–Jan 1913), the earliest colour photographs of the country, so they are not listed again as a set of their own.
3. **`morocco-1920s`** (~1843 files, depth 3): Decade tree: the Rif War tree in full (Annual, Monte Arruit, Alhucemas, the armies, cartoons), 1920s Casablanca, Fes, Marrakech, Volubilis excavations. Contains the 466 Albert-Kahn autochromes by Georges Chevalier (June–July 1926).
4. **`morocco-1900s`** (~500 files, depth 3): Decade tree: Algeciras Conference, bombardment of Casablanca 1907, Hafidiya, Baedeker plates.
5. **`morocco-1930s`** (~912 files, depth 3): Decade tree: Willem van de Poll photographs (1935), 1930s cities, Volubilis 1930s.
6. **`morocco-1890s`** (~279 files, depth 2): Decade tree: von Hallwyl albums (1895), Margallo War, 1890s Tangier, earliest Sherifian post.
7. **`morocco-1880s`** (~77 files, depth 2): Decade tree: Trotter's 1880 mission to the court, Treaty of Madrid 1880, La Martinière photographs.
8. **`morocco-1940s`** (~202 files, depth 2): Decade tree: WWII, Casablanca Conference, independence movement (Manifesto of 1944).
9. **`morocco-1950s`** (~73 files, depth 2): Decade tree: independence 1956, Ifni War; small on Commons.
10. **`gallica-laribe-maroc-pittoresque-fes`** (~155 files, depth 0): BnF/Gallica photograph album of Fes, 1916–17 (public domain).
11. **`gallica-thomson-morocco-1888`** (~58 files, depth 0): BnF: Joseph Thomson's 1888 photographs of Morocco, including Jewish communities.
12. **`gallica-la-martiniere-morocco-1887`** (~35 files, depth 0): BnF: La Martinière's 1887 album (he excavated at Volubilis).
13. **`gallica-meslier-morocco-postcards`** (~45 files, depth 0): BnF: early postcards and photographs of Morocco, before 1922.
14. **`rijksmuseum-morocco-photo-albums`** (~181 files, depth 1): 19th-century photo albums of Morocco (Amicis 'Morocco, its People and Places' etc.); CC0.
15. **`albert-kahn-algerie-maroc-1929-gadmer`** (~1196 files, depth 0): Frédéric Gadmer's 1929 autochromes for the Archives de la Planète (CC BY-SA 4.0). The mission covered Algeria and Morocco; captions name the place, so the Algerian part can be set aside after download.
16. **`french-protectorate-of-morocco`** (~432 files, depth 1): Protectorate 1912–56: Résidence générale, maps of French Morocco, Agadir Crisis, conquest, flags. Depth 1, so the deeper Lyautey, conquest and national-movement trees come through their own sets and the Rif War through `morocco-1920s`.
17. **`spanish-protectorate-of-morocco`** (~223 files, depth 1): Spanish zone: Bertuchi stamps, Beyt ha-Tefutsoth exhibit on Spanish-Moroccan Jewry, flags.
18. **`spanish-morocco`** (~191 files, depth 1): Spanish Morocco: khalifas, Ceuta–Tetuan railway, maps, newspapers. Depth 1 (depth 2 drifts into the modern city trees of Larache, Asilah, Tetouan).
19. **`rif-republic-abd-el-krim`** (~137 files, depth 1): Republic of the Rif and Abd el-Krim portraits (neutral historical).
20. **`french-conquest-of-morocco`** (~318 files, depth 2): Chaouia campaign, Mangin's campaigns (Gallica album), French Army 1907–18.
21. **`tirailleurs-marocains`** (~118 files, depth 1): Moroccan regiments in the French army.
22. **`moroccan-black-guard`** (~47 files, depth 1): The sultan's guard ('Abid al-Bukhari); includes Delacroix's Sultan of Morocco.
23. **`hispano-moroccan-war-1859-60`** (~76 files, depth 2): War of Africa: Álbum de la guerra de África (1860), Diario de un testigo, battles of Castillejos, Tetuan, Wad-Ras.
24. **`battle-of-tetuan-fortuny`** (~44 files, depth 1): Fortuny's La Batalla de Tetuán and studies.
25. **`franco-moroccan-war-1844`** (~16 files, depth 1): 1844: Battle of Isly and bombardment of Tangier (bombardment of Mogador has 1 file, same war).
26. **`bombardement-de-mogador-1844`** (~1 files, depth 0): Bombardment of Mogador, 1844.
27. **`battle-of-alcacer-quibir-1578`** (~9 files, depth 0): Battle of the Three Kings / Wadi al-Makhazin, 1578.
28. **`operation-torch`** (~240 files, depth 1): Allied landings in Morocco and Algeria, Nov 1942 (US public domain photographs).
29. **`casablanca-conference-1943`** (~180 files, depth 1): Anfa conference, January 1943; includes the sultan Mohammed ben Youssef's meeting with Roosevelt.
30. **`morocco-in-world-war-ii`** (~44 files, depth 2): Moroccan divisions and forces in WWII.
31. **`moroccan-national-movement`** (~89 files, depth 1): Neutral portraits of nationalists: Allal al-Fassi, Torres, Bekkaï, Bouabid etc.
32. **`mohammed-v-of-morocco`** (~222 files, depth 1): Sultan then king Mohammed V: portraits, 1939 Strasbourg visit, mausoleum.
33. **`sultans-of-morocco`** (~324 files, depth 1): Alaouite sultans: Moulay Ismail, Mohammed ben Abdallah, Hassan I, Abdelaziz, Abdelhafid, Yusef (93 photographs), Mohammed V.
34. **`hubert-lyautey`** (~316 files, depth 1): Resident-general 1912–25, photographs by year.
35. **`thami-el-glaoui`** (~20 files, depth 0): Pasha of Marrakech, portraits.
36. **`paintings-of-morocco`** (~404 files, depth 2): Delacroix (Sultan of Morocco, Jewish Wedding, Meknes interior), Benjamin-Constant, Edwin Lord Weeks, Matisse's Moroccan works 1912–13 (public domain), Sargent.
37. **`cities-of-morocco-in-art`** (~850 files, depth 2): Tangier, Fes, Meknes, Rabat, Salé, Tetouan, Essaouira in art: Delacroix, Sargent, Hollar's views of Tangier, Braun & Hogenberg, Pastrana tapestries (Portuguese Asilah).
38. **`drawings-of-morocco`** (~45 files, depth 1): Includes Delacroix's Moroccan sketchbooks (Carnets de voyage au Maroc).
39. **`lithographs-of-morocco`** (~20 files, depth 0): Lithographs.
40. **`dehodencq-drawings`** (~346 files, depth 0): Dehodencq lived in Tangier and Spain 1850s–60s; many drawings are Moroccan and Jewish-Moroccan scenes (filter downstream).
41. **`dehodencq-paintings`** (~48 files, depth 0): Includes the execution of Sol Hachuel and Moroccan scenes.
42. **`old-maps-of-morocco`** (~735 files, depth 2): 16th–20th-century maps of Morocco and its cities (Fes, Meknes, Salé, Tangier, Rabat), Ptolemy's African maps, US Army Map Service sheets.
43. **`maps-of-the-history-of-morocco`** (~549 files, depth 1): Dynasty maps: Idrisid, Almoravid, Almohad, Marinid, Wattasid, Saadi, Alaouite; French and Spanish Morocco.
44. **`volubilis`** (~818 files, depth 3): Roman Volubilis: houses, mosaics, inscriptions, arch, basilica, finds; depth 3 adds the by-year photo categories, all of the site.
45. **`lixus-ancient-city`** (~409 files, depth 2): Phoenician/Mauretanian/Roman Lixus. NB 'Category:Lixus' is a weevil genus.
46. **`chellah-sala-colonia`** (~456 files, depth 1): Chellah: Roman Sala Colonia, Marinid necropolis, steles, Punic coins of Sala.
47. **`archaeological-sites-in-morocco`** (~380 files, depth 1): Banasa, Thamusida, Tamuda, Aghmat, Taforalt, megaliths, Madinat al-Gharbia.
48. **`archaeological-museum-of-rabat`** (~65 files, depth 1): Rabat museum: Volubilis bronzes, Tabula Banasitana.
49. **`stone-age-in-morocco`** (~85 files, depth 2): Jebel Irhoud (earliest Homo sapiens), Aterian, Neolithic, Venus of Tan-Tan.
50. **`rock-art-in-morocco`** (~42 files, depth 2): Petroglyphs of the Draa and Oukaïmeden.
51. **`libyc-script`** (~103 files, depth 1): Libyco-Berber inscriptions and characters (North Africa-wide).
52. **`mogador-island`** (~15 files, depth 0): Phoenician and Roman Mogador.
53. **`koutoubia-mosque`** (~507 files, depth 2): Almohad Koutoubia: minaret, interior, archaeological remains, the Almoravid minbar.
54. **`al-qarawiyyin`** (~279 files, depth 2): Qarawiyyin mosque and library, water clock, Dar al-Muwaqqit, historical images.
55. **`bou-inania-madrasa-fes`** (~232 files, depth 1): Marinid madrasa, each part in its own subcategory.
56. **`bou-inania-madrasa-meknes`** (~57 files, depth 0): Marinid madrasa of Meknes.
57. **`al-attarine-madrasa`** (~223 files, depth 1): Marinid madrasa, Fes.
58. **`ben-youssef-madrasa`** (~403 files, depth 2): Saadian madrasa, Marrakech, with historical images.
59. **`saadian-tombs`** (~283 files, depth 1): Saadian necropolis, Marrakech.
60. **`el-badi-palace`** (~252 files, depth 1): Ahmad al-Mansur's palace; exhibits incl. the Koutoubia minbar.
61. **`bahia-palace`** (~528 files, depth 1): 19th-century palace, Marrakech.
62. **`hassan-tower`** (~251 files, depth 1): Almohad Hassan mosque minaret, Rabat.
63. **`kasbah-of-the-udayas`** (~421 files, depth 1): Almohad kasbah, Rabat, with historical images.
64. **`bab-mansour-meknes`** (~77 files, depth 0): Moulay Ismail's monumental gate.
65. **`mausoleum-of-moulay-ismail`** (~114 files, depth 1): Meknes.
66. **`moulay-idriss-zerhoun`** (~133 files, depth 0): Town of Moulay Idriss Zerhoun (depth 0: depth 1 pulls in all of Volubilis again).
67. **`tinmel-mosque`** (~105 files, depth 2): Almohad Great Mosque of Tinmel, incl. its 2023 earthquake damage.
68. **`mausoleum-of-mohammed-v`** (~105 files, depth 1): Rabat.
69. **`hassan-ii-mosque`** (~33 files, depth 1): Casablanca (small category on Commons).
70. **`bab-agnaou`** (~48 files, depth 0): Almohad gate, Marrakech.
71. **`almoravid-koubba`** (~60 files, depth 1): Only standing Almoravid monument in Marrakech.
72. **`zellij-in-morocco`** (~378 files, depth 1): Zellige tilework: artisans, fountains, by city.
73. **`minbars-in-morocco`** (~82 files, depth 1): Koutoubia, Bou Inania, Andalusians and Kasbah mosque minbars.
74. **`zawiyas-in-morocco`** (~346 files, depth 1): Zawiyas and saints' mausoleums incl. Idris I, Idris II, al-Jazuli, Tijani.
75. **`dar-si-said-museum`** (~57 files, depth 1): Marrakech museum of woodwork and crafts.
76. **`medina-of-fes`** (~1400 files, depth 2): Fes el Bali and Fes el Jdid: mosques, madrasas, funduqs, gates, Marinid tombs, tanneries (overlaps Qarawiyyin/Bou Inania/Attarine).
77. **`medina-of-marrakech`** (~800 files, depth 1): Depth 1 on purpose: at depth 2 the walk enters the subcategory on the 2011 bomb attack in Jamaa el-Fna, which is kept out as a precaution under `docs/agents/content-safety.md`. The monument sets above cover the deeper trees; the cap stops the walk after 18 of its 25 subcategories (Mouassine, the Seven Saints, Rahba Kedima and the tanneries may not be reached).
78. **`medina-of-meknes`** (~649 files, depth 2): Meknes: gates, Heri es-Souani, mellah, Bou Inania.
79. **`medina-of-tetouan`** (~566 files, depth 2): Andalusian medina of Tetouan: mosques, zawiyas, gates, mellah.
80. **`medina-of-essaouira`** (~854 files, depth 2): Mogador: ramparts, skalas, mellah, synagogues, Portuguese church.
81. **`medina-of-rabat`** (~600 files, depth 2): Rabat medina, Andalusian wall, zawiyas, mellah (overlaps the Udayas set).
82. **`medina-of-sale`** (~452 files, depth 2): Salé: Great Mosque, Marinid madrasa, maristan, gates, houses.
83. **`medina-of-tangier`** (~427 files, depth 2): Kasbah of Tangier and museum, American Legation, Grand Mosque.
84. **`medina-of-chefchaouen`** (~500 files, depth 1): Chefchaouen kasbah, Grand Mosque, Outa Hammam.
85. **`taroudant`** (~181 files, depth 2): Saadian walls and medina of Taroudant.
86. **`ait-benhaddou`** (~547 files, depth 1): UNESCO ksar.
87. **`kasbah-taourirt`** (~249 files, depth 1): Glaoui kasbah, Ouarzazate.
88. **`kasbah-of-telouet`** (~123 files, depth 1): Glaoui kasbah, Telouet.
89. **`kasbahs-in-morocco`** (~400 files, depth 1): 31 kasbahs: Moulay Ismail, Tamdaght, Agadir Oufella, Boulaouane, Mehdia...
90. **`ksour-in-morocco`** (~700 files, depth 1): 30 ksour of the south: Tamnougalt, Tamegroute, Assa, Akka, Tissint...
91. **`mellahs`** (~324 files, depth 1): Jewish quarters of 14 cities.
92. **`synagogues-in-morocco`** (~123 files, depth 2): Synagogues by city.
93. **`jewish-cemeteries-in-morocco`** (~473 files, depth 1): Jewish cemeteries and saints' tombs (hiloula).
94. **`former-portuguese-possessions-in-morocco`** (~573 files, depth 1): Asilah, Mazagan, Safi, Ksar el-Kebir, Souira Guedima.
95. **`portuguese-forts-in-morocco`** (~308 files, depth 1): Castelo do Mar (Safi), Azemmour, La Mamora, walls of Asilah, Essaouira walls.
96. **`mazagan-el-jadida`** (~191 files, depth 1): UNESCO Portuguese city of El Jadida incl. the cistern.
97. **`maghrebi-script-manuscripts`** (~1172 files, depth 1): Page images of manuscripts in Maghribi script: two BnF Qur'ans, a Dala'il al-Khayrat, Abu Ya'qub Yusuf's Qur'an (1306), Walters MS 556, the Purple Qur'an. Images only, never transcribed.
98. **`coins-of-morocco`** (~217 files, depth 2): Mauretanian kings, Idrisid, Almoravid, Almohad, Marinid, Alaouite coins, Moroccan franc.
99. **`jewellery-of-morocco`** (~386 files, depth 2): Berber jewellery, fibulae, khamsa, Oudaya Museum.
100. **`pottery-in-morocco`** (~190 files, depth 2): Fes, Safi, Tamegroute, Riffian pottery, Roman amphoras.
101. **`textiles-of-morocco`** (~191 files, depth 2): Embroidery (Fes, Salé, Azemmour, Chefchaouen), carpets, weaving, dyeing.
102. **`metalwork-in-morocco`** (~133 files, depth 2): Ironwork, brass doors, metalware.
103. **`woodworking-in-morocco`** (~262 files, depth 2): Carved cedar: minbars, doors, fountains, Dar al-Magana.
104. **`leatherwork-in-morocco`** (~42 files, depth 1): Saddles, tanneries.
105. **`stamps-french-post-in-morocco`** (~181 files, depth 2): French post offices 1891–1911 and French Protectorate stamps 1914–39.
106. **`stamps-of-morocco-1940s`** (~33 files, depth 1): 1941–49.
107. **`postal-museum-rabat`** (~118 files, depth 0): Rabat postal museum (photographs of its exhibits).
108. **`amazigh-culture-of-morocco`** (~600 files, depth 1): Ahidous, Ahwash, Imilchil moussem, dress, tattoos, Agadir Amazigh museum, Shilha, Jebala.
109. **`tifinagh`** (~92 files, depth 1): Tifinagh alphabet charts and texts (depth 1: depth 2 is mostly single-glyph PNG/SVG files).
110. **`tifinagh-inscriptions`** (~69 files, depth 1): Tifinagh inscriptions in Morocco and North Africa.
111. **`atlas-mountains-in-morocco`** (~371 files, depth 1): Toubkal, Ourika.
112. **`high-atlas`** (~300 files, depth 1): High Atlas valleys and villages, Tizi n'Tichka, Imilchil, Todgha.
113. **`middle-atlas`** (~300 files, depth 1): Middle Atlas cedar country and lakes.
114. **`anti-atlas`** (~350 files, depth 1): Tafraout, Saghro, Dades gorge, Tazerwalt.
115. **`rif`** (~300 files, depth 1): Rif mountains, Ajdir, Talassemtane.
116. **`draa-valley`** (~516 files, depth 2): Draa river, Agdz, Tamnougalt, Draa petroglyphs.
117. **`tafilalt-sijilmasa`** (~196 files, depth 1): Rissani, Merzouga, Sijilmasa, Harris's Tafilet (1895).
118. **`oases-of-morocco`** (~300 files, depth 1): Figuig, Skoura, Tinghir, Goulmima, Ziz.
119. **`erg-chebbi`** (~162 files, depth 1): Sahara dunes.
120. **`merzouga-desert`** (~152 files, depth 0): Sahara in Morocco.
121. **`wiki-loves-monuments-morocco`** (~600 files, depth 2): Contest photographs of listed monuments by province and year (2016–2026); largest monument pool, partly overlapping the sets above. Includes a small 'ineligible submissions' category.
122. **`agadir-earthquake-1960`** (~28 files, depth 1): 1960 earthquake and memorials (historic images of Agadir are inside set historical-images-of-morocco).
123. **`marrakesh-safi-earthquake-2023`** (~230 files, depth 2): 2023 Al Haouz earthquake: damage, Tinmel, rehousing, maps.
124. **`morocco-national-football-team`** (~10 files, depth 1): National team (tiny).

## Considered and rejected

**Do not exist on Commons under these names** (checked; the set uses the real name where there is one): Old photographs of Morocco, Old postcards of Morocco (→ `Postcards of Morocco`, inside `historical-images-of-morocco`), Photographs by / of Morocco by Lehnert & Landrock, French/Spanish protectorate in Morocco (→ `French Protectorate of Morocco`, `Spanish Protectorate of Morocco`), Hispano-Moroccan War (1859–1860) (→ `(1859–60)`), Bombardment of Tangier/Mogador (→ `Bombardment of Tangiers`, `Bombardement de Mogador`), Battle of Ksar El Kebir (→ `Battle of Alcácer Quibir`), Paintings of Morocco by Delacroix, Orientalist paintings of Morocco, Engravings of Morocco, Maps of Fez (→ `Maps of Fes`), Roman mosaics in Morocco (→ `Ancient Roman mosaics in Morocco`), Punic inscriptions in Morocco, Libyco-Berber inscriptions (→ `Libyc script`), Kutubiyya minbar (→ `Koutoubia Minbar`, inside `koutoubia-mosque`), University of al-Qarawiyyin (→ `Al-Qarawiyyin`), Bou Inania Madrasa (Fes) (→ `Bou Inania Madrasa, Fes`), Tinmel Mosque (→ `Tinmel`), Zellige (→ `Zellij in Morocco`), Medina of Fez / Marrakesh (→ `Medina of Fes`, `Medina of Marrakech`), Moroccan manuscripts, Moroccan carpets (→ `Rugs and carpets of Morocco`, inside `textiles-of-morocco`), Coins of the Idrisid/Almohad/Marinid/Alaouite dynasty (→ `Idrisid dirham`, `Almohad coins`, `Marinid coins`, `Alaouite coins`, all inside `coins-of-morocco`), Saadi coins (none), Stamps of Morocco, Amazigh people (→ `Amazigh (Berber) culture of Morocco`), 2023 Al Haouz earthquake (→ `2023 Marrakesh-Safi earthquake`), Morocco national football team (empty; → `Morocco men's national association football team`).

**Traps found while checking names:** `Category:Lixus` is a weevil genus (the site is `Lixus (ancient city)`); `Category:Banasa` is a bug genus (the site is `Iulia Valentia Banasa`, reached through `archaeological-sites-in-morocco`); `Category:Fez`, `Marrakesh`, `Bou Inania Madrasa`, `Kasbah des Oudaias` and `Zellige` are empty redirects or disambiguations.

**Rejected because the tree drifts or is mostly modern:**
- `Historical photographs of Morocco` at depth 2 (≈24,700 files): through `Photographs of Morocco by date` it walks ~3,600 "Morocco photographs taken on <date>" categories, nearly all 2000s–2020s. Its useful part is reached at depth 1 from `historical-images-of-morocco`.
- `Photographs of Morocco by decade` (≈1,000): the pre-1960 decades are inside the `morocco-18x0s`–`morocco-1950s` sets; the rest is 1960s–2020s.
- `History of Morocco` at depth 2 and `Morocco by year` (175 subcategories): run to the present day.
- City umbrellas `Essaouira` (1,023 files directly), `Rabat` (774), `Tangier` (417), `Chefchaouen` at depth 1 (1,040), `Fes el Bali` at depth 1: mostly modern tourist photographs or the same files as the medina sets.
- `Berber people`, `Berber men`, `Berber women`: North-Africa-wide biographies (Algerian politicians, footballers, Augustine, Édith Piaf); replaced by `Amazigh (Berber) culture of Morocco`.
- `Almohad architecture` at depth 1: dominated by Seville and the Giralda; the Moroccan Almohad monuments have their own sets (Koutoubia, Hassan Tower, Udayas, Tinmel, Bab Agnaou).
- `Mosques in Morocco`, `Madrasas in Morocco`: thin index categories whose by-city and by-date trees duplicate the monument and medina sets.
- `Tifinagh` at depth 2 (524): mostly single-glyph PNG and SVG files and keyboard layouts; kept at depth 1 plus `Inscriptions in Tifinagh characters`.
- `Riffian culture` at depth 2: reaches `Hirak Rif` (2016–17 protests), out of scope for this archive; the Rif is covered by `rif` at depth 1.
- `Cultural heritage monuments in Morocco` (1,392 direct files) and `Unidentified cultural heritage monuments in Morocco` (1,105): largely the same contest photographs as `wiki-loves-monuments-morocco`, the second without identification.
- `Morocco at the FIFA World Cup` (676 at depth 3): 2018–2026 match photographs only. Commons holds almost no historic photographs of the national team (the brief asked for historic ones); only the 10-file team category is kept.
- `Prehistoric life of Morocco`: fossils, not the museum's subject.

**Rejected because another set already holds the same files** (the dry run showed few or no new files): `Rif War` (all 581 inside `morocco-1920s`), `Battle of Annual`, `Bombardment of Casablanca (1907)` (inside `morocco-1900s`), `Independence of Morocco`, `Morocco in Médiathèque de l'architecture et du patrimoine` (1,089 files, only 25 new), the two Albert-Kahn missions of 1912–13 and 1926 (all 783 inside the 1910s and 1920s sets), `ETH-BIB Leo Wehrli - Morocco` and `Postcards of Morocco` (inside `historical-images-of-morocco`), `Ancient Roman art in Morocco` (673 files, 19 new), `Ancient Roman mosaics in Morocco` (0 new), `Jamaa El Fna` (0 new), `Exhibit on Spanish-Moroccan Jewry in Beyt ha-Tefutsoth` and `Stamps by Mariano Bertuchi` (inside `spanish-protectorate-of-morocco`), `Agadir Amazigh Culture Museum` (inside `amazigh-culture-of-morocco`), `Collections of the Dar Batha Museum` (4 new), `Illustrations of Morocco` (15 new), `People of Morocco in art`, `Traditional clothing of Morocco in art`, `Handicrafts of Morocco`, `French army in Morocco 1919-1939`, `Fes in the 1910s`, `Historical images of <city>`, `Travels in the Atlas and Southern Morocco (1889)`, `Maps of Fes / Marrakech / Tangier / Spanish Morocco`, the 1890s, 1910s and 1930s Sherifian stamp categories and the stamps of the German, British and Spanish post offices.

**Rejected on subject or content grounds:**
- `Postcards of women in Morocco` and its subcategories `Postcards of nude women in Morocco` and `Postcards of topless women in Morocco`; `Postcards of nude women published by Lehnert & Landrock` (198). No set reaches them: the dry run confirms none of the walked categories is a women's-postcard category (`historical-images-of-morocco` stops two levels above them).
- `Lehnert & Landrock` as a whole: their Commons holdings are Tunisia, Egypt and Palestine, plus the nude postcards; no Moroccan subset.
- `Gabriel Veyre`: about 44 files on Commons, all Indochina, Japan and Lumière film stills from Asia; his Moroccan photographs and autochromes are not on Commons. No Lumière films of Morocco were found.
- `Paintings by John Lavery` (109) and `Paintings by Marià Fortuny` (142): mostly not Moroccan; Fortuny's *La Batalla de Tetuán* is kept as `battle-of-tetuan-fortuny`. Lavery has no Tangier category.
- `Orientalist paintings by Benjamin-Constant`: mostly odalisques; his Moroccan canvases (*Le caïd Tahamy*, *Le jour des funérailles*) come through `paintings-of-morocco`.
- `Matisse`: only `Paintings of Morocco by Henri Matisse` (1912–13 works, in the public domain in France since 2025 and published before 1931), reached through `paintings-of-morocco`; nothing else of his.
- `Moroccan Goumiers` at depth 1: reaches the film *La Ciociara* (wartime violence); not included.
- `Jamaa El Fna` at depth 1 and `Medina of Marrakech` at depth 2: reach `2011 Marrakech bombing`; kept out as a precaution under the content-safety rule.
- `Hassan II of Morocco`, `Mohammed VI of Morocco`: modern royal photographs; outside the historical brief.

**Content-safety check.** I searched every category name the dry run walked (2,197) for the blocked organisations and media of `docs/agents/content-safety.md` and for words such as *bomb*, *attentat*, *terror*, *jihad*, *nude*, *prophet*. The only hits were historical events (the 1844 and 1907 bombardments, the Agadir and Moroccan crises), a sultan's name, a Sufi saint's name, and a Wiki Loves Monuments category of "obviously ineligible submissions" inside `wiki-loves-monuments-morocco`, which `commons.py` cannot exclude (a few files; delete after download if wanted). None of the sets is about figurative images of prophets; `maghrebi-script-manuscripts` holds manuscript page images only, which are never to be transcribed.

**Possible additions if room allows:** the BnF album `9 phot. de Tanger et de Tetouan par L. Lemuet, donateur en 1881 - btv1b77020021` (9 files, one level below `historical-images-of-morocco`'s reach); `Photographs by Willem van de Poll in Morocco (1935)` is already inside `morocco-1930s`; the remaining 7 subcategories of `Medina of Marrakech` could be listed as their own sets.
