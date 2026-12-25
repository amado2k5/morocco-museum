# Internet Archive books for morocco.islam.museum: curation notes

Companion to `scripts/countries/morocco-books.json` (306 items, read by `scripts/books.py morocco`). Compiled 25 December 2026
from the IA advancedsearch and metadata APIs (1 request per second, user agent "islam.museum research"), with
title pages read from the items' `_djvu.txt` OCR where the IA metadata was wrong or blank. Nothing was downloaded.

Counts: 270 `pd`, 26 `read-only`, 10 `morocco-pd`. By language: 174 fr, 83 en, 23 ar, 15 es, 5 de, 4 pt, 1 la, 1 it.

## Status rules applied

- `pd` only when the IA metadata dates the item before 1931: the `date` field, or a date stated in the item's own
  title or description. Three items have a blank `date` field but say the date in their description, and are `pd` on
  that basis: `HistoireDeLafriqueEtDeLespagneIntituleacuteeAl-bayanol-mogrib` (Fagnan, Bayan vol. 2, "published in
  1904"), `Afrique_marmol_tome2` ("Published by T. Jolly, 1667"), `NotesDeLexicographieBerbre` ("Extrait du Journal
  asiatique, 1885").
- Where the `date` field holds the first year of a series rather than the volume's year (Gsell, all "1913"; RMM, all
  "1907"; Villes et tribus, all "1915"; Hesperis uoft scans, all "1921"; Castries, "1905"), a volume was kept as `pd`
  only when its own title page is also before 1931. Two are not: see Villes et tribus 10-11 below.
- A blank IA date with a pre-1931 title page found only in the OCR was **not** made `pd`. If the author's death year
  puts the work in the Moroccan public domain, it is `morocco-pd`; otherwise `read-only`. A human check of the title
  page can move these to `pd`.
- `morocco-pd`: Law 2-00, as amended by Law 34-05 (2006), protects for life + 70 years (50 before the amendment).
- Lending-library items (IA `access-restricted-item`) are all `read-only`. Their PDFs are encrypted, so `books.py` may
  fail on them (it logs the error and goes on). They are listed so that they can be borrowed and read on archive.org.

## Items not pd although old, and why

| Item | Status | Reason |
|---|---|---|
| `32882019293599-archivesmarocai` (AM 13, Amar's Wansharisi t.2) | read-only | IA date blank; title page 1909; translator's death year not established |
| `32882019293607-…` (AM 14), `32882019293565-…` (AM 15 fasc. 2), `32882019290850-…` (AM 15 fasc. 3) | read-only | IA date blank (MEI/GWU scans); title pages not read |
| `ARCHIVESMAROCAINESVOL341917` (AM 22, 23, 31, 32, 34) | read-only | IA date blank; vol. 23 is a scan of a 1970s Kraus reprint; vol. 34 probably 1936; vol. 32 is Hamet's Istiqsa t.3 (1927). Regex leaves out vol. 6 and vol. 26, which are listed as separate items |
| `ARCHIVESMAROCAINES1934` (AM 33, Istiqsa t.4, tr. Ismael Hamet) | read-only | published 1934; the translator's death year is not established |
| `SourcesIneditesHistoireDuMaroc` (Castries, Angleterre t.2, 1925; France index, 1926) | morocco-pd | IA date blank, Gallica scans; Castries died 1927. Regex fetches only these two of the 14 PDFs |
| `villesettribusd10missuoft`, `villesettribusdu11missuoft` (Doukkala t.1-2) | morocco-pd | IA date 1915 (series), title pages 1932. Attributed to E. Michaux-Bellaire (d. 1930); verify the authorship before republishing |
| `L_Afrique_de_marmol` (Marmol t.1) | morocco-pd | IA metadata blank; title page "M.DC.LXVII" (1667) |
| `fr103andalus05` (al-Bakri, tr. de Slane) | morocco-pd | IA date blank; title page: revised reprint, Algiers 1913; de Slane d. 1878 |
| `le-maroc-inconnu-exploration-des-djebalas` (Moulieras vol. 2) | morocco-pd | IA date blank, Gallica scan (1895-1899 series); Moulieras d. 1931 |
| `les-berberes-et-le-makhzen-dans-le-sud-du-maroc-…` (Montagne) | morocco-pd | IA date blank; first edition 1930; Montagne d. 1954 (PD in Morocco from 2025) |
| `dli.csl.6155` (Westermarck, Pagan Survivals) | morocco-pd | published 1933; Westermarck d. 1939 |
| `cours-de-berbere-marocain-e.-laoust` | morocco-pd | one PDF holds the 1921 and the 1939 volumes; Laoust d. 1952 |
| `textes-arabes-en-parler-des-…-destaing-…` | morocco-pd | IA date 1920, but the printed edition of *Textes arabes en parler des Chleuhs du Sous* is 1937; Destaing d. 1940. Regex fetches only that Gallica PDF; the other 8 PDFs in the item are articles of mixed origin |
| `TheHistoryOfTheMaghribAnInterpretiveEssay` (Laroui, 1977) | read-only | modern; openly viewable upload of uncertain rights |

## Volume identifications (IA metadata wrong or blank; read from OCR title pages)

- Archives marocaines, Google scans: `archivesmarocai01marogoog` = vol. 7 (1906); `05` = vol. 8 (1906); `06` = vol. 12
  (1908); `03` = vol. 3 fasc. 1 (1905, 164 pp.); `02` = vol. 3 fasc. 3 (136 pp.). **Uncertain:** `04` probably vol. 11
  (Michaux-Bellaire and Salmon, northern Morocco); `00unkngoog` probably vol. 4 (Loukkos tribes); `00marogoog` probably
  vol. 1 (opens with *Les Fahcya*; IA date 1904). `kitabelistiqali01salgoog` / `00salgoog` are AM 9 and 10 (Fumey's
  French Istiqsa, 1906-07); IA marks them Arabic, they are French.
- Castries, first series: the uoft/Ottawa `volume` fields are wrong; the mapping in the JSON follows the title pages
  (France t.1-3: 1905, 1909, 1911; Pays-Bas t.1-6: 1906, 1907, 1912, 1913, 1920, 1923; Angleterre t.1: 1918;
  Espagne t.1: 1921).
- `AAlexandrina-070421` (Istiqsa, Cairo 1312): its opening is about the Marinids' entry into the Maghrib and the end of
  the Almohads, so probably vol. 2; `AAlexandrina-051995` is vol. 4.
- `AAlexandrina-161346` and `AAlexandrina-054602` (Ihata, Cairo 1319) open with the same publisher's preface. Only
  161346 is kept ("probably vol. 1"); the second volume of that edition was not found as a separate item.
- Leo Africanus, Hakluyt edition: `historyanddescr03porygoog` = vol. 1, `historydescripti93leoa` = vol. 2,
  `historyanddescr01porygoog` = vol. 3 ("3; v. 94").
- Revue du monde musulman: every volume carries IA date 1907 (the start of the series; RMM ran 1906-1926). Whether
  each chosen volume has Moroccan material was not checked; vols. 1, 5-6, 12-16 and 38-52 were the open, text-layer
  copies found.

## Duplicates rejected (one copy kept per volume)

- Castries: `lessourcesindit01castgoog` (France t.1), `lessourcesindit02castgoog` (Pays-Bas t.1),
  `lessourcesindit00castgoog` (Pays-Bas t.2), `lessourcesinedit21cast`, `le-sources-inedites-…-tome-11` (holds France
  t.2). `SourcesIneditesDeLhistoireDuMaroc.T.II` is Espagne t.2 of 1956: left out.
- Archives marocaines: `ARCHIVESMAROCAINESVOL091906` (= Fumey vol. 9), `ARCHIVESMAROCAINESVOL201913` (probably = vol.
  XX Le Gharb), `32882019289126-archivesmarocai` (v.10 = Fumey vol. 2); vols. 6 and 26 inside the combined item.
- Hesperis: `hesperis-tamuda_1922_2`, `_1923_3` (uoft copies kept); 1921-1925 PDFs of the 1921-1929 bundle excluded by regex.
- Arabic texts: Rawd al-Qirtas `AAlexandrina-146387`, `160726`, `095078` (= Tornberg); `bub_gb_4NYOAAAAQAAJ` (= Beaumier);
  Bayan `histoiredelafri00dgoog`, `bub_gb_gKtnjmeA8DsC` (second 1851 copy), `HistoireDe…-mogrib_380` (= Fagnan vol. 1,
  dated copy `bub_gb_MiyHAAAAMAAJ` kept); al-Mu'jib `historyofalmohad00abda` (1881 2nd ed.), `AAlexandrina-150356`
  (1881), `AAlexandrina-144929` (Cairo, <1905>); al-Bakri `AAlexandrina-224006` (= de Slane 1857); al-Idrisi
  `AAlexandrina-160453` (1864, probably the same Dozy-de Goeje text); 'Ibar `AAlexandrina-051865` (= de Slane Arabic
  vol. 2), `AAlexandrina-140747`, `150055` (1893), `206599` (1904); Hulal `AAlexandrina-144909` (<1911 ?>); Gayangos
  `10218801bsb` (second copy of vol. 2); Ibn Khaldun de Slane, the Google `bub_gb_*` and `histoiredesberb00khalgoog`
  copies; Ibn Battuta `ldpd_5998008_*`, `voyagesdibnbato0*sanggoog` (incomplete 1853 set; the complete 1874 set kept);
  Maqqari `bub_gb_jF_-Sp5SrAcC` (no PDF).
- Travellers: second copies of Meakin, Harris, Wharton, Loti (1900 reprint), Aubin, Lempriere (1794, 1808), Jackson
  (1811), Hooker (`journalatourinm00mawgoog`), Lenz (French tr. 1886), Montbard, Thomson, Cunninghame Graham, Pellow
  (1890 ed.), Mouette (English 1710), Macnab (`rideinmoroccoamo000921mbp`), Segonzac Voyages (Google copy), Drummond Hay
  (1861 reprint), De Amicis (second copy), Alarcon (`diariodeuntestig00alaruoft`, 340 pp. only), Torrijos
  (`elimperiodemarr00torrgoog`, 308 pp. only), Castellanos (`descripcionhist00castgoog`), Mercier (Google copies),
  Gsell (`histoireancienn01gsel`), Slouschz (`travelsinnorthaf0000slou`, `gri_33125009737251`), Westermarck
  (`in.ernet.dli.2015.174945`, `in.ernet.dli.2015.39254`, `witwisdominmoroc0000west`; the 1968 reprints of *Ritual and
  Belief* are not pd), Foucauld (`ReconnaissanceAuMaroc`), Moulieras (`le-maroc-inconnu`, `LeMarocInconnu`,
  `…-exploration-du-rif`: vol. 1 kept from the dated Google scan), Georges Marcais (`fr201theses14`), Henri Basset
  (`EssaiSurLaLittratureDesBerbres`), Montagne (`les-berberes-et-le-makhzen`).

## Searched for and not found (or found unusable)

- Not on IA as a usable copy: Castries second series (Filalienne) and Portugal series, Angleterre t.3; Hesperis 1930;
  Kitab al-Istibsar (Fagnan 1900); al-Zayyani, tr. Houdas (1886); Diego de Torres; Salwat al-anfas; Jadhwat
  al-iqtibas and al-Dhakhira al-saniyya in old printings; the Bulaq 'Ibar vol. 6 and the remaining Cairo Istiqsa
  volumes as separate items; Doutte, *Magie et religion* and *Merveilles*; Lyautey, *Paroles d'action*; Terrasse
  before 1931; Hoisington; Becker's *Historia de Marruecos* (only *Espana y Marruecos*, 1903); Urquhart vol. 2;
  Melanges Rene Basset t.1; Doutte, Laoust and Destaing items beyond those listed.
- `descripciongener0000unse` (a *Descripcion general del Africa*, IA date 1839): left out, edition unclear.
- `in.ernet.dli.2015.358176` (*L'Islam et la politique contemporaine*, 1927): left out, little on Morocco.
- `mysteriousmorocc00warduoft` (H. J. B. Ward): left out, date "[19--]".
- `histoire-de-lafrique-du-nord-tunisie-algerie-maroc` (Julien, 1931) and `tailandier-187` (Saint-Rene Taillandier,
  1930): no PDF and no text layer.
- Maps before 1931 (`FOLLAROQ1519NOR`, the David Rumsey `dr_*` items for Andriveau-Goujon c. 1850, Lapie 1829/1833 and
  Flotte de Roquevaire 1908): image-only items with no PDF, so `books.py` cannot fetch them. Left out of this list;
  they belong to an image harvest, after their licences are checked against the media whitelist.
- Extremist material and Qur'an-only items: none were in the candidate sets; nothing left out on those grounds.

## Not checked

- No PDF was opened. Page counts and text layers are taken from the IA metadata (`imagecount`, presence of `_djvu.txt`).
- Death years in the `morocco-pd` rows come from IA creator fields and general reference, not from an authority file;
  check them before republishing.
- The Asteroide uploads of Archives marocaines (`ArchivesMarocaines.Vol…`, `ARCHIVESMAROCAINES…`) were matched to
  volume numbers by their item titles, not by title pages.
