I am building a free, non-commercial digital museum of the whole history of Morocco (morocco.islam.museum, part of
islam.museum), from prehistory to today. Its first version will be written in English, but it must stand on Moroccan,
Arabic, French, Spanish, Hebrew and Amazigh sources. Please search the web, Google Books and Arabic, French and Spanish
library sites for sources we can download and reuse.

## What I need most

1. **Arabic chronicles and biographical works of the Maghrib, in public-domain printed editions or scans**: al-Nasiri,
   *al-Istiqsa* (Cairo 1894 and later); Ibn Abi Zar', *Rawd al-Qirtas* (Tornberg 1843–46; the Fez lithographs);
   Ibn Idhari, *al-Bayan al-Mughrib* (Dozy 1848–51); al-Marrakushi, *al-Mu'jib* (Dozy); al-Baydhaq; Ibn Sahib al-Salat;
   *al-Hulal al-Mawshiyya*; al-Ifrani, *Nuzhat al-Hadi*; al-Zayyani; Ibn Zaydan, *Ithaf A'lam al-Nas*; al-Kattani,
   *Salwat al-Anfas*; Ibn al-Qadi, *Jadhwat al-Iqtibas*; Ahmad Baba; al-Tadili, *al-Tashawwuf*; Ibn Marzuq; al-Maqqari,
   *Nafh al-Tib* and *Azhar al-Riyad*; Ibn Battuta's *Rihla*; al-Wansharisi, *al-Mi'yar*. For each, the edition, its
   date, where a scan can be downloaded, and whether it is free.
2. **French and Spanish colonial-era scholarship and periodicals** (many are public domain): *Archives marocaines*
   (1904–1936), *Hespéris* (1921–1959), *Revue du monde musulman*, *Bulletin de la Société de géographie du Maroc*,
   *Les Sources inédites de l'histoire du Maroc*, *Villes et tribus du Maroc*, *Mission scientifique du Maroc*, the
   publications of the Institut des Hautes Études Marocaines, *Tamuda*, *Mauritania* (Tangier), Spanish *África*
   and the publications of the Instituto General Franco de Estudios e Investigación Hispano-Árabe. Which runs are free
   to download (Gallica, Internet Archive, HathiTrust, Biblioteca Digital Hispánica, Biblioteca Virtual de Defensa,
   Persée), on what terms, and which items are public domain? Give the author's death year where it matters.
3. **Moroccan official sources.** Moroccan Law 2-00 on copyright (as amended by Law 34-05) excludes official texts from
   protection. Find where these can be downloaded, with their terms: the Bulletin Officiel (Arabic and French, since
   1912), the constitutions (1962, 1970, 1972, 1992, 1996, 2011), dahirs, the treaties (Fez 1912, Algeciras 1906, Madrid
   1880), parliamentary records, the HCP census results (1960, 1971, 1982, 1994, 2004, 2014, 2024), Bank Al-Maghrib
   statistics, and data.gov.ma.
4. **Moroccan libraries and archives online**: the Bibliothèque nationale du Royaume du Maroc, Archives du Maroc, the
   Royal Library (al-Khizana al-Hassaniyya), the Qarawiyyin library, the Fondation du Roi Abdul-Aziz in Casablanca, the
   Fondation Nationale des Musées, IRCAM (Amazigh), and university repositories (toubkal.imist.ma, Mohammed V University,
   Sidi Mohamed Ben Abdellah University). What can be downloaded, and on what terms?
5. **Moroccan Jewish history**: digital collections of the National Library of Israel (Ktiv, newspapers), the Ben-Zvi
   Institute, the Diarna archive, the Museum of Moroccan Judaism in Casablanca, ketubbot, piyyutim, community records,
   the Alliance Israélite Universelle archives; what is open?
6. **Amazigh languages and Tifinagh**: corpora, dictionaries, grammars and fonts with open licences (IRCAM, Universal
   Dependencies, Tatoeba, Wiktionary, Laoust, Destaing), and Hassaniya and Darija corpora.
7. **Photographs, postcards and film before 1930**, and open photographic archives of Moroccan medinas, kasbahs,
   mosques and madrasas: for example the Gertrude Bell archive, Gallica photographs, the Archives nationales d'outre-mer,
   the ETH Library, the Library of Congress, Europeana, the Lumière films of Morocco, and Moroccan institutions.
8. **Archaeology**: open reports and data for Volubilis, Lixus, Mogador, Sijilmasa, Rirha, Thamusida, Jebel Irhoud,
   Taforalt, the rock art of the High Atlas and the Sahara; INSAP's publications (Bulletin d'archéologie marocaine).

## How to answer

**Return the answer as a JSONL file**: one JSON object per line, in a code block, or as a downloadable file named
`morocco-gemini-1.jsonl`. Every object has these fields (null when not known):

`id, name, institution, home_url, category, periods, themes, content_types, languages, approx_volume, access_method,
endpoint, morocco_filter, example_request, auth, rate_limit, robots_or_terms_on_crawling, reuse_class, license,
pd_basis, license_detail, attribution_required, terms_url, terms_quote, verified, priority, notes`

- `reuse_class` is `reuse` (we may republish it: public domain, CC0, CC BY, CC BY-SA, official texts),
  `read-and-cite` (we may read and cite it but not republish it) or `link-only`.
- For an Internet Archive item, put its identifier in `endpoint` and its `date` and `possible-copyright-status` in
  `notes`. For a HathiTrust item, give its full-view record URL and its rights code (for example `pd` or `pdus`). For a
  Gallica item, give its ark identifier.
- Only give an item you actually found today. Mark `verified: true` only for what you opened.
- Leave out pirated copies and shadow libraries, and anything produced by, about or sympathetic to extremist or
  designated terrorist organisations.
- Aim for at least 100 items, most valuable first.
