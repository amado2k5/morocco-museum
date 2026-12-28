# Questions that came up in phase B

The form is in [the handoff](../HANDOFF-PHASE-B.md), section 7: the work order, what was found, the ways out, and the one that the
builder of phase B would take. The work goes on meanwhile with the pick, or without the thing, as each entry says.

## 1. Order 00: the class of a paper of the United Nations whose line says "read and cite only"

**Found.** The manifest lines of 51 papers of the United Nations that came on 26 December 2026 have the class `read-only` and the
sentence "UN document, no open licence stated: read and cite only". Order 00, rule 12, lets the class of the line stand when both the
sentence and the class forbid copying: `read-only`. Order 08, rule 14, gives an official text the class `official-cite` whatever
its line says. The older papers of the same series on the shelf are `official-cite`. The difference is one thing: from an `official-cite`
text the museum may quote one short phrase under the name of its author; from a `read-only` text it quotes nothing.

1. Keep `read-only`, as the line says. No resolution of these 51 is quoted; each is cited and told in the museum's own words.
2. Give every paper of the United Nations on the shelf `official-cite`, by a rule in `class_of` with a test.
3. Ask the ground work to change the sentence of the lines to "Official document, read and cited", which the reader of licences knows.

**Pick:** 1 until it is answered, because it is the stricter; then 2.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: cite and paraphrase, and quote nothing (it was not sure of the terms of each series).

## 2. Order 00: two files that no row of `schema/imports.json` names

**Found.** The plan prints "no tool" for `/Volumes/LaCie/country-museums/osm/extracts/morocco.osm.pbf` (an extract of OpenStreetMap) and
for `index/wikipedia-openings/openings.jsonl` (the openings of Wikipedia articles). Neither was imported.

1. The extract: a row for the tool of order 14 (roads and crossings), in the place of further requests to a public server. The
   openings: a row in `noTool`, as an index that helps a reader to find people and that no record is made from.
2. Leave both out for good.

**Pick:** 1, each in the pull request of the order that first uses it.

## 3. Order 00: fourteen files for "Morocco today" that the shelf cannot read

**Found.** They have live lines and no row in `schema/documents.json`, so the plan goes on showing them as new. Below
`documents/official/morocco-since-1999/`:

- `ier/`, the seven files in Arabic (`ier-vol1-ar.pdf` to `ier-vol6-ar.pdf`, `ier-summary-ar.pdf`): the text layer gives other signs
  than the page shows. The same seven texts are on the shelf in French.
- `regions-2015/bo-6380-ar.pdf`, the organic laws in Arabic: the same fault. The three laws are on the shelf in French.
- `cndh/rapport-annuel-2021-amz.pdf`: no text layer, and not read by machine (Tifinagh).
- `hcp-census/rgph2014-first-results-note-ar.pdf`: the text layer turns the figures round ("4102" for 2014).
- `hcp-census/`, one `.docx`, two `.doc` and one `.xlsx`: the shelf has no form for them, and they have no pages to cite.

1. Ask the ground work for a machine reading of the first ten, and for a PDF of the four files of the census authority if its site has one.
2. Teach the shelf to read `.docx` and `.xlsx`, with a paragraph or a cell in the place of a page. That is a new kind of locator.
3. Leave them out.

**Pick:** 1. The ground work has the request. Nothing waits for them: no order names one of the fourteen as its only source.

## 4. Order 02: two published records of islam.museum are one caliph

**Found.** `person/abd-al-wahid-al-makhlu-almohad` and `person/abd-al-wahid-ii-almohad` are both the son of Yusuf ibn Abd al-Mu'min who
ruled nine months and was strangled in 621 AH. The second also says that he followed al-Murtada, who died 42 years later.

1. islam.museum joins the two; the next import takes the one that stays.
2. Both stand here, and a visitor meets one man on two pages.

**Pick:** 1. Until then the first stands here and the second has a row in `schema/im-out.json`.

## 5. Order 02: people whose only link is one that islam.museum doubts

**Found.** 39 records of the list, drafts included, name a place, a state or a person of this museum only through links marked "low
confidence". Many were read out of a name: al-Siyuri of Kairouan is tied to Fez because his teacher was called al-Fasi. Others belong here without
doubt, such as al-Wansharisi, Ibn al-Banna al-Marrakushi and Ahmad al-Mansur.

1. They wait. The second run, after the states and the people, brings those with a second link. islam.museum gets the list.
2. They come, and the tie says "Perhaps lived in Fez".

**Pick:** 1. A tie that is wrong is a false statement about a person.

## 6. Order 02: a television programme about many lands

**Found.** `work/allamani-al-tarikh-program` has the Marinids as one of its 22 subjects.

1. It stays out, by a row in `schema/im-out.json`.
2. It stands here as a work about the Marinid Sultanate.

**Pick:** 1.

## 7. Order 02: how far down the line does the rule "never shown" go

**Found.** The rule names the prophets, the Companions and the household of the Prophet, and decides a doubt for the flag. islam.museum calls
Idris I a Hasanid. The Saadians and the 'Alawis state such a descent too, up to the kings of today, whose photographs are public.

1. Idris I and Idris II have the flag, and nobody after them by descent alone.
2. No flag by descent alone after the household itself.
3. The flag for every house that states the descent.

**Pick:** 1, built. It hides nothing that the museum has: no picture of either is linked today.

## 8. Order 08: volumes whose title page prints another number than their label

**Found.** The labels come from catalogues and file names, and rule 3 keeps them. The pages print: Archives marocaines "31" is volume XXVIII and "34" is
XXIV; Nafh al-tib (al-Miriyya) "1" and "2" are parts 2 and 3; The History of the Mohammedan Dynasties "1" and "2" are both volume II (a reprint of 1964 and
the print of 1843), so volume I is missing; Ansab al-ashraf (Baghdad) "1" and "2" are part 4, section 2, and part 5; al-Mughrib and Azhar al-riyad have
one scan each, of part 2; Archives berberes "3-fasc3" is fascicule 4; the second scan of Dozy's al-Bayan al-Mughrib prints "Premier volume"; both volumes
of the book of bin Abd Allah are part 2; volume "0" of a printing of al-Istiqsa is one leaf of part 1. No account cites any of them.

1. The labels stay, and the row of `seen` says what the page prints.
2. The labels are corrected now, once, while nothing cites them, and never again.

**Pick:** 2, in work order 23 with the second round of title pages. Until then 1 holds, as the rule says.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: keep the label and note the printed number, so that a reference still leads to the file. This differs from the pick.

## 9. Order 08: a book by an official body, and the word "author"

**Found.** The list called the U.S. Army the author of the handbook of 1986. The title page names Foreign Area Studies of The American University, with Harold D.
Nelson as editor; the Army is the publisher. Three accounts cite the book.
Two call it a study for the United States Army, which the back of the title page bears out; none names an author.

1. The record follows the title page.
2. The record keeps the name of the list.

**Pick:** 1, built.

## 10. Order 08: the class of the official texts that the Digithèque MJP transcribed

**Found.** Rule 14 of the order gives every official text the class `official-cite`, whatever its manifest line says. The lines of 15 papers of the shelf, and of the Arabic text from Constitute, say `read-only`: the text
is official, but the terms of the site that transcribed it are not stated. `10-library-and-citations.md` follows the line. `official-cite` lets the museum quote one short phrase; `read-only` lets it quote nothing.

1. The papers stay `read-only`, which is the stricter class. The official printings of the constitution of 2011 on the shelf are `official-cite` and can be quoted.
2. They become `official-cite`, as the rule says.

**Pick:** 1, built. No account loses a quotation by it.

## 11. Order 08: two title pages that name another text than their catalogue

**Found.** The scan that the catalogue calls Kitab al-Hikam by Ibn Ata Allah opens with the title page of a closing lesson on the Mukhtasar of Khalil, by Muhammad ibn Qasim al-Qadiri. The volume may
bind several texts. The commentary called al-Nur al-munir names the poet Abu Hafs Umar on its title page, and Abu Ja'far Umar in the catalogue. Neither book has text in the index, and no account cites one.

1. The records stay as the catalogue has them until somebody has read the whole volume.
2. The first record takes the title of its first leaf.

**Pick:** 1. Order 23 opens both volumes to the end.

## 12. Order 09: an article whose file prints another licence than its deposit

**Found.** The Spanish article on the medieval sites of the eastern Rif (Hernández Casas 2020) lies on Zenodo under CC BY 4.0. Its first page prints CC BY 3.0 ES.
Both open the text to every use with the name of the author.

1. The class is `cc-by`; the record names the licence of the deposit, and its note names the one on the page.
2. The article is cited and nothing of it is copied, until the journal says which one holds.

**Pick:** 1, built. The museum copies nothing of the article today, so no use rests on the difference.

## 13. Order 09: resolution 380 (1975) in two wordings

**Found.** The transcription of resolution 380 on Wikisource calls in paragraph 3 upon "Morocco and all other parties concerned and interested". The comments of
the Government of Morocco in a report of 2002 (S/2002/41, page 16) quote the resolution with the words "all parties concerned and interested". The transcription also has slips. The museum
holds no copy from the United Nations.

1. The transcription stays on the shelf, its record names the difference, and no page quotes paragraph 3 until a copy from the United Nations is there.
2. The transcription leaves the shelf, and resolution 380 is told from the papers that speak of it.

**Pick:** 1, built. A copy from the United Nations is a line for the ground work's list of requests.

## 14. Order 03: which entity is the state of the 'Alawi sultans before 1956

**Found.** Four entities of Wikidata stand for it, and rule 4 of the order does not sort them. Q1129036 is a dynasty, from 1666. Q131429368 ("Alawi Sultanate") is typed as a state, 1660s to 1912. Q12183875
("Sharifian Empire") is typed as a state, 1510 to 1912: its first year is the one of the Saadis. Q86613415 ("Sultanate of Morocco") is typed as a state, has no first year and ends on 7 April 1956.
Two of them carry the word "sultanate", with two different last years.

1. No state before 1956. The sultans stand under their office, "Sultan of Morocco", and the dynasty is a group of the Kingdom of Morocco.
2. Q131429368 gives a state that ends with the protectorate in 1912. The sultans of 1912 to 1956 then have no state.
3. Q86613415 gives a state to 1956, and its first year comes from the dynasty.

**Pick:** 1, built, as the order says until the answer. Then 3: the sultans ruled on under the protectorates.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: way 2, a state that ends in 1912, because a state should not borrow its first year from a dynasty. It said that it had not seen the entities. This differs from the pick.

## 15. Order 03: where islam.museum and the stored Wikidata do not agree about a ruler

**Found.** islam.museum has the Almohad caliph al-Rashid twice (`person/abd-al-wahid-ibn-idris-almohad` and `person/al-rashid-almohad`). It dates the deaths of al-Adil and of Yahya al-Mu'tadid "about 1224 (AH 621)", and
their rules go to 1227 and 1229. It lets Abu Bakr ibn Faris be born in 1340, and its own text calls him five years old in AH 759 (1358).

1. The museum shows one al-Rashid. The dates stay as each source gives them, with the source beside each.
2. Rows of `schema/record-fixes.json` take the three dates out.

**Pick:** 1, built. The three dates and the double record are faults for the builders of islam.museum to repair; this museum does not edit their records.

## 16. Order 03: the lists of S. Lane-Poole (1894) and the lists of the museum

**Found.** Six states were compared, each name and year against the page image. The museum's list is never corrected to the book. A difference of one year is not named here.

- Idrisids, p. 35: the book ends with Hasan (922, in the museum 925) and gives the dynasty until 985. The museum has three more rulers, to 974. The book begins Idris II in 793, the museum in 791, the year in which
  the source lets him be born and rule; the account of the state tells of the oath at eleven.
- Almoravids, pp. 41-43: the book begins with Abu Bakr in 1056 and gives Yusuf from 1087. The museum has two emirs before, from 1042, and Yusuf from 1061, beside Abu Bakr.
- Almohads, pp. 45-47: the book counts Abd al-Mu'min from 1130, the museum from 1147, the year of Marrakech. The thirteen caliphs are the same.
- Marinids, pp. 57-59: the book has rulers whom the museum has not: Abd al-Halim (1361), Abd al-Rahman beside Ahmad (1374), al-Muntasir (1384), Faris (no year), Sa'id and Ya'kub (1416). It gives Abu Sa'id from 1408, the museum
  from 1398; Abd Allah from 1424, where the museum has Abd al-Haqq II from 1420; and the sharif from 1470, the museum from 1465. The museum has Umar (1258 to 1259), whom the book has not.
- Wattasids, p. 58: the first is "Sa'id, Shaykh Wat'as" in the book and Muhammad al-Shaykh in the museum. The first three begin in 1470, 1500 and 1530 in the book, and in 1472, 1504 and 1526 in the museum. The last, Muhammad, begins in 1550 in the book and in 1545 in the museum. Ali Abu Hassun is not in the book.
- Saadis, p. 61: the book calls Shaykh, Abu Faris and Zaydan rivals from 1603, and gives Zaydan alone from 1608. The museum has the three from 1603, and the page of the rulers says that they began in one year.
  The book begins with Muhammad in 1544. The museum has his father and his brother before him, from the office "Sultan of Morocco".

- 'Alawis, p. 61 ("Filali Sharifs"): the book begins al-Rashid in 1664, the museum in 1666. It has Hisham in 1792, whom the museum has not, and Sulayman from 1795, the museum from 1792. These sultans have no state
  record, so no page says that they were compared.

1. The lists stay, each page says with which pages it was compared, and this entry holds the differences.
2. A second printed list is found, and the rulers whom only the book has are looked for there.

**Pick:** 1, built; then 2. The library has no Bosworth.

## 17. Order 03: a sultan between Abu Inan and Abu Bakr ibn Faris in 1358

**Found.** The stored Wikidata gives the sultan of 1362 to 1366 (Q953268) a second rule in 1358, and names him among the children of Abu Inan and of Abu al-Hasan. It has another entity for a son of Abu Inan called Muhammad (Q22684080), without a rule.
Lane-Poole (p. 57) and Meakin, *The Moorish Empire* (p. 104), let Abu Bakr al-Sa'id follow Abu Inan straight.

1. The rule of 1358 is left out, with its evidence in `schema/record-fixes.json`.
2. It goes to Q22684080.

**Pick:** 1, built. No source on the shelf gives that son a rule.

## 18. Order 03: a state at Fez without a name, and the powers that no source ties

**Found.** Two entities of the list have a seat at Fez and no name in any language: Q11919181 (an emirate, 980 to 1069) and Q135417848 (no years). Of the candidates of rule 3, no statement on a record of the museum and no page that was read
gave the years and the part for Carthage, the Vandal kingdom, the Byzantine empire, the Umayyad caliphate, the caliphate of Córdoba, the Fatimid caliphate and Castile.

1. Both have a row in `schema/gaps.json`, and the seven powers have no record, until a page is cited.
2. The names come from the shelf now, by a search for the rulers of Fez between 974 and 1069.

**Pick:** 1, built. The search belongs to order 16, which reads the books for the chapter of these years.

## 19. Order 03: words of the sources about rulers and parties, which a reader can misread

**Found** by the fresh reader. Four points rest on the words of a source, and no other page on the shelf was read against them.

- Abu Abdallah al-Qa'im (until 1517) and Ahmad al-A'raj (1517 to 1544) held the south. The stored Wikidata gives them the office "Sultan of Morocco", in the years of the Wattasid sultans at Fez. The Saadi state begins in 1549 in the same source.
- The sultan Zaydan stands under the heading "Abu al-Maali", which is the label of islam.museum. His page has "Zidan al-Nasir" among the names. islam.museum also says that he lived in Iran, with low confidence.
- islam.museum lets an agent of al-Mansur poison Idris I. The account of the Idrisids puts his flight after 786.
- The battles of the Western Sahara war name "the Sahrawi Arab Democratic Republic" where the source does, and the war names "the Polisario Front". `frames.md` has the first as a term of its holder.

1. The words stay as each source has them, with the source beside each.
2. A line of the museum's own says it: "ruled in the south" for the two Saadis, and "the Polisario Front" in every line of the war.

**Pick:** 1, built. Then 2, with a page of a book for the Saadis in order 16. The label and the two statements of islam.museum are for its builders.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: for the two Saadis, a line of the museum with a book cited: they ruled in the south.

## 20. Order 04: politicians of the Polisario Front and of the territory, tied by a birthplace

**Found.** 52 people carry the flag `western-sahara`. For some of them the only tie that the source states is a birth in a place that Morocco holds or claims. The page says "Born in …" and the standing
note on Western Sahara stands with it. A reader can take the tie as a claim that the person is Moroccan.

1. They stay, with the birthplace as the source has it, and with the note. No page calls them Moroccan.
2. People whose own office is one of the Polisario Front or of the Sahrawi Arab Democratic Republic have no page, only a row.
3. They stand on one page about the question, and have none of their own.

**Pick:** 1, built. The museum tells the three positions, and leaving out one party would take a side.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: way 1, with a neutral note.

## 21. Order 04: people whom the source text sets beside a crime or a trial

**Found.** The caution reads the line of the source for everybody, and the whole opening of the articles for a person who may be living. The two held back 110 people. Others were read by hand and stay, each with its reason in
`schema/caution.json`: 7 rows of `keep` and 19 of `living_keep`. They are known for an office, a book, a sport or their journalism.

1. The people of the rows stay, and the 110 have no page.
2. All of them wait for a person who reads them.

**Pick:** 1, built. The founder may strike any of the rows; the page then goes with the next run.

## 22. Order 04: people who may be living and have no official text or academic study

**Found.** Decision D77, item 6, asks for one of the two for each person who may be living. The launch check counts 3,413 people without a date of death, and none has such a text yet. Their only source is Wikidata,
and the second text that was read is an article of Wikipedia.

1. The pages stay in the preview, and the launch check keeps naming them until work order 23 finds the texts.
2. The pages of those people are held back now, and each comes with its text.
3. The rule is changed: a public office, a work or a sport record in Wikidata is enough.

**Pick:** 1, built. Which of the three holds at the launch is the founder's.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose: short pages with the office, the work, the sport or the art and the year of birth alone, and nothing of family, belief or health. It is near to way 3.

## 23. Order 05: a kasbah that the list has in one province and the map in another

**Found.** The list of the Oriental has the Kasba Saïdia under Oujda. The town of Saïdia belongs to the province of Berkane in the census of 2024. The act is of 1951, when the provinces were others.

1. The record says "in Saïdia", and the row of the list keeps the words of the list.
2. The row goes to the page of the prefecture of Oujda-Angad, and no record is made.

**Pick:** 1, built. The other rows of the list stay under the province that the list names.

## 24. Order 05: a waterfall, a natural bridge and a palm grove among the protected sites

**Found.** The lists protect land also: the falls of Ouzoud, the natural bridge of Imi n'Ifri and the palm grove of Marrakesh, whole oases and whole towns. They are no monuments.

1. They stand as rows on the page of their province, with the act and its date.
2. Each has a record of the class place, of a kind for landscapes, which `schema/kinds.json` does not have yet.

**Pick:** 1, built. Order 10 may make the records, because the land is its subject.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose 2: a record for each, so that each site can carry its own pages. Built stays 1 until `schema/kinds.json` has a kind for a landscape; the change belongs to the second pass of the places.

## 25. Order 05: rows of the lists that could be a record of the museum, and are not joined

**Found.** For some rows a record has nearly the same name, and nothing that was read says that the two are one: the minaret of Bourmada, the entrance of the Fondouk Tetouaniyine, the pavilion of the Menara, the madrasa of
Moulay Youssef, the bridge over the Nfis, the Kasbah Filala, the forts of Rabat, the fondouk of Askour, the walls of Basra and the zone of Banasa.

1. They stay as rows on the page of the province.
2. They are joined now, on the name alone.

**Pick:** 1, built. A joined row says "classified by a dahir", and a wrong join would say it of the wrong building. A person who knows the towns can settle most of them in an hour.

## 26. Order 05: the doors of the medina, the souk and the agadir are thin

**Found.** The door of the agadir has one example, that of the medina 11 and that of the souk 20. The stored Wikidata has few collective granaries and few weekly markets, and the lists of the Ministry name the
granaries by a village.

1. The doors say what they hold, and work order 23 fills them from the books of the shelf.
2. A door with fewer than five examples is not shown until then.

**Pick:** 1, built.

## 27. Order 06: the earthquakes have no tool of their own

**Found.** The order asks for `tools/ingest/usgs.ts`, which would write the same two records that `tools/ingest/wikidata.ts` writes. Two tools that write one record undo each other's work.

1. `wikidata.ts` puts the point, the strength, the depth and the time on the record, from the file of the USGS that `schema/earthquakes.json` names. The code is in `tools/ingest/lib/usgs.ts`.
2. A tool runs after it and changes its lines.

**Pick:** 1, built.

## 28. Order 06: votes of the whole country that no page of the shelf tells

**Found.** The table has 16 votes, each from a page that was read. Not in it: the referendums of 1980 and of 1995, the elections to parliament of 1993, 1997 and 2002, and the local elections after 1976 that were held apart from those to
parliament. The report of the human rights council for 2003 puts local elections on 12 September 2002. That day needs a second witness, so it has no row.

1. The table says what it has, and the ground work looks for the pages.
2. The rows come from Wikidata, with the entity as their page.

**Pick:** 1, built. The order calls Wikidata a lead for this table, and no page.

## 29. Order 06: tribes for which the source gives the country alone

**Found.** 43 tribes on the list of the states and dynasties have no home in the stored Wikidata but "Morocco". A group needs a home or an origin in a place of the museum.

1. They wait. The colonial surveys on the shelf name the land of most tribes, and order 23 can read them out, tribe by tribe.
2. The country counts as the home of a tribe, as it does for a party.

**Pick:** 1, built.

## 30. Order 06: the day of the battle of Tondibi

**Found.** Wikidata has 12 March 1591. A study in Hesperis of 1953 has 13 March (p. 194), and the French translation of al-Ifrani has 16 Jumada I 999 and turns it into 13 February (vol. 2, p. 165).

1. Each record keeps the day of its own source: the battle that of Wikidata, the expedition that of Hesperis.
2. The battle takes the day of the study.

**Pick:** 1, built, until the account of the expedition is written in order 16.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose 1: the day of each source, with a note.

## 31. Order 07: two sites have the name Sidi Said

**Found.** Wikidata has a Sidi Said beside Volubilis and gives it the id 275721 of Pleiades. Pleiades puts that id 20 km further south, at Meknes. The two are two sites of one name.

1. The museum has the site of Pleiades alone, and does not take the entity.
2. Both sites are records, each with the commune that it lies near.

**Pick:** 1, built. No other source on the shelf tells of the site beside Volubilis.

## 32. Order 07: the signs in the reading of an inscription

**Found.** Heidelberg writes signs of its own. `$` and `&` stand for a broken edge in the reading of about 50 stones, a bar stands before the word for a century of soldiers, and 11 readings have `#` or pointed
brackets. The page shows them as they are.

1. They stay, and nothing on the page explains them.
2. The page says what each sign means, in one line under the text, from the guide of the database.
3. The museum turns them into the usual signs of the editions.

**Pick:** 1 is built, and 2 is the next step. 3 changes the words of the source, and a wrong turn would be hard to see.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose 2: the signs stay, and a line under the text explains them from the guide of the database.

## 33. Order 07: the old name of the museum of Rabat

**Found.** The source says that five of the stones are in the archaeological museum of Rabat. Wikidata gives that name as another name of the museum of history and civilisations.

1. The five stones are held by that museum.
2. The holder is a fact in the words of the source, without a tie.

**Pick:** 1, built.

## 34. Order 10: a photograph of Bousbir

**Found.** The National Gallery of Art has a photograph by Denise Bellon with the title "Bousbir Bordello, Casablanca, Morocco" (number 164405). Bousbir was a walled quarter of Casablanca in the years of the protectorate. No page of the
museum tells of it, so the object stands without its setting.

1. The object has its record with facts, in the holder's title, and no picture.
2. It waits until a page tells of the quarter from an academic study.

**Pick:** 1, built. The quarter is a lead for the texts of the protectorate (order 16), and the picture is not used.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose 1: the record with facts and no picture.

## 35. Order 10: the captions that Allen Ginsberg wrote under his photographs

**Found.** The titles of many photographs of the National Gallery of Art are the captions of the photographer, on named people of his circle in Tangier. Three of them tell of the private life of a person, and they are out, each with
its reason in `schema/ties.json`. Four more name Tangier in passing and were taken elsewhere; they are out too. The others stay in the holder's words, the longest cut in the title and whole in the facts.

1. The captions stay as the holder prints them, without the three.
2. The museum gives each photograph a short title of its own, marked as such, and the caption stands in the facts.
3. Only the photographs of writers with a record of their own stay.

**Pick:** 1, built. A title of the museum's own would replace the source.

## 36. Order 10: objects that a person can tie to Morocco and no rule does

**Found.** The two readers of the rows left out named nine. Four are by makers from Morocco who have no record (Minneapolis 119427, 119429 and 146551; Princeton 137157). Three have a place that the list of names does not hold: Cape
Spartell and the Villa Muneria in Tangier (Washington 61198 and 154198) and a hanging of the Ida ou Nadif that its holder places in Algeria (Minneapolis 12217). Two have no word on Morocco in a field that is read (Cleveland 662030, Minneapolis 56128).

1. They wait. A maker who gets a record ties the work by rule `c` at the next run.
2. Each is tied by hand in `schema/ties.json` with its reason.

**Pick:** 1, built. The four makers are leads for the people of the arts (order 04, second pass).

## 37. Order 10: five fragments and their set

**Found.** Cleveland has one record for "Five fragments of a furnishing textile" (1918.41) and one for each of the five (1918.41.a to e). A reader of the list meets six rows for five things.

1. Six records, as the holder has them.
2. The set is the record, and the five are facts on its page.

**Pick:** 1, built. The five have measures and addresses of their own at the holder. A tie "part of" between them is the next step, when the museum has such a tie for objects.

## 38. Order 14: the crossings that the concept names, with their pages (rule 11)

**Found.** A reader searched the index of the library and opened the picture of every page below. Twelve ways stand in books of the shelf. Nine have two stops with a record, which rule 17 asks for. The stops are in the words of the books.

| Way | Book and pages | Stops in their order | Stops with a record | Can have a page |
|---|---|---|---|---|
| Fez to Sijilmasa | `source/al-bakri-description-de-lafrique-septentrionale`, p. 280 (leaf 279) | Fez – Sofrouï – El-Asnam – El-Mezi – Tasaghmert – Amghak – Sidjilmessa | `place/fez`, `place/sefrou`, `place/sijilmasa` | yes |
| Sijilmasa to Aghmat | `source/al-bakri-description-de-lafrique-septentrionale`, p. 290 (leaf 289), 291 (leaf 290) | Sidjilmessa – Tîhammamîn – Ouadi Dera – Adamest – Ourzazat – établissements d'une tribu nommée Hezerdja – Aghmat | `place/sijilmasa`, `place/ouarzazate`, `monument/aghmat` | yes |
| Aghmat to Fez | `source/al-bakri-description-de-lafrique-septentrionale`, p. 293 (leaf 292), 294 (leaf 293), 295 (leaf 294) | Aghmat – Abd el-Khalec ibn Si – Fahs Nezar – Ouadi Ouancîfen – Fahs Imellou – Beni Ouareth – territoire de Zouagha – Hisn Daï – Derna – Maghîla – Aouzeccour – Souc Fencour – Oulhaça – Guezennaïya – Ourzîgha – Âghîgha – Macîta – Fez | `monument/aghmat`, `place/fez` | yes |
| Tangier to Fez | `source/al-bakri-description-de-lafrique-septentrionale`, p. 215 (leaf 214), 216 (leaf 215), 217 (leaf 216), 218 (leaf 217) | Tanger – Cala-t-ibn Kharroub – Souc Kotama – Casr Denhadja – El-Basra – Redat, fleuve au pied de Kort – Hannaoua (Djenyara) – petit village sur le Sebou – Fez | `place/tangier`, `monument/basra`, `place/fez` | yes |
| Taza corridor: Fez eastward by the gap of Taza | `source/al-bakri-description-de-lafrique-septentrionale`, p. 272 (leaf 271), 273 (leaf 272) | Fez – Sebou – Acaba-t-el-Bacar – Khandoc el-Foul – Cala Gormat – Oulîli – Feddj de Tèza – Ouadi Ouarogguîn – rivière Za – Djeraoua | `place/fez`, `place/taza` | yes |
| Fez to Tlemcen | `source/al-idrisi-nuzhat-al-mushtaq`, p. 90 (leaf 122), 91 (leaf 123), 92 (leaf 124) | Fèz – Sabou – Nomâlta – Carânta – Bâb Zenâta – Cal'at Gormata – Mazâwir – rivière de Masoun – Çâ' – Tornâna (Barcâna) – al-Alawîin – Tlemcen | `place/fez` | no: one record |
| The Strait: Tangier, Ksar es-Seghir, Tarifa, Algeciras | `source/al-idrisi-nuzhat-al-mushtaq`, p. 201 (leaf 233), 199 (leaf 231), 212 (leaf 244) | Tanger (Tandja) – Caçr Maçmouda (Alcazar) – Tarîfa – Algéziras | `place/tangier`, `place/ksar-es-seghir` | yes |
| High Atlas, Tizi n'Telouet: the way that Foucauld took, 9 to 14 October 1883 | `source/charles-de-foucauld-reconnaissance-au-maroc-1883-1884-text-volume`, p. 80 (leaf 109), 82 (leaf 111), 83 (leaf 112), 84 (leaf 113), 85 (leaf 114) | Zaouïa Sidi Rehal – Enzel – Tagmout – Titoula Tahtia – Titoula Fouqia – col Tizi n Telouet – Aït Baddou | `place/sidi-rahhal`, `place/telouet` | yes |
| High Atlas, Tizi n'Talghemt (Telremt): the way that Foucauld took, 2 to 6 May 1884 | `source/charles-de-foucauld-reconnaissance-au-maroc-1883-1884-text-volume`, p. 229 (leaf 268), 230 (leaf 269), 231 (leaf 270), 232 (leaf 271), 234 (leaf 273), 235 (leaf 274), 236 (leaf 275) | Qçar es Souq – Tiallalin (Qcîba el Ihoud) – Kheneg el Abbarat – Nezala – col de Telremt – Qaçba el Makhzen (Qçâbi ech Cheurfa) | `place/errachidia`, `place/guers-tiaallaline`, `place/en-nzala`, `place/ksabi-moulouya` | yes |
| High Atlas, Bibaoun (Bibauan): the way that Lenz took, 10 to 15 March 1880 | `source/oskar-lenz-timbuktu`, p. 270 (leaf 323), 271 (leaf 324), 272 (leaf 325), 273 (leaf 326), 274 (leaf 327), 275 (leaf 328), 276 (leaf 329), 277 (leaf 330), 280 (leaf 333), 281 (leaf 334) | Mzudi – Qasbah Seksaua – Imintjanut – Nachtquartier am Dschebel Tissi – Argan (Quelle) – kleines Scheluhdorf – Landschaft Aglau – Bibauan – Emnislah – Tarudant | `place/mzouda`, `place/imintanoute`, `place/taroudant` | yes |
| Sahara: Sijilmasa, Taghaza, Walata: the way that Ibn Battuta took, 1352 | `source/ibn-battuta-voyages`, p. 377 (leaf 392), 379 (leaf 394), 381 (leaf 396), 385 (leaf 400) | Segelmessa – Taghâza – Tâçarahlâ – Îouâlâten | `place/sijilmasa` | no: one record |
| Sahara: Sijilmasa, Tamdult, Awdaghust | `source/al-bakri-description-de-lafrique-septentrionale`, p. 302 (leaf 301), 296 (leaf 295), 297 (leaf 296), 298 (leaf 297), 299 (leaf 298) | Sidjilmessa – Tamédelt – Bîr el-Djemmalîn – Azouer (montagne) – Ten-Defès – puits « de Heiloun » – Tazecca – puits d'Abd er-Rahman ibn Habîb – Ouîttounan – Aougazent – Ouanou Zemîn – grand puits à la limite des Beni Ouareth – Agharef – Agguer Tendi – Azgounan (montagne) – Bîr-Ouaran – haute colline qui domine Aoudaghast – Aoudaghast | `place/sijilmasa` | no: one record |

**What to read before an answer.**

- Three of the ways are the journey of one traveller (Foucauld 1883 and 1884, Lenz 1880), and a fourth that of Ibn Battuta. Their title must say so: "the way that Foucauld took".
- al-Bakri's road from Sijilmasa to Aghmat crosses the High Atlas and names no pass. The way through the gap of Taza names the gap and not the town. The Strait is three distances from three pages and no journey told in order.
- The way through the gap of Taza is cut at Djeraoua, though the book goes on to Kairouan, and the way over the Tizi n'Telouet at Telouet, though Foucauld goes on to Tikirt.
- Five stops are matches to a commune of today with the name (Telouet, Guers Tiaallaline, En-Nzala, Ksabi Moulouya, Mzouda). "Qçar es Souq" is Errachidia, "Caçr Maçmouda" Ksar es-Seghir and "Ourzazat" Ouarzazate by the
  reader's judgment, and no record says so yet.
- No book of the shelf gives the Tizi n'Test in stages, and none gives Fez, Taza and Oujda in stages with their times.

1. The nine get a page, each with its pages as the source of every stretch, and the eight matches just named are approved with them.
2. The matches are not approved and stay in words. Then the Strait, the Tizi n'Telouet and the Tizi n'Talghemt fall below two records and get no page. Five or six pages are left; the way through the gap of Taza hangs on whether the gap may stand for the town.
3. Only the roads that a book of roads gives (al-Bakri: Fez to Sijilmasa, Sijilmasa to Aghmat, Tangier to Fez, Aghmat to Fez, the way through the gap of Taza) get a page; the journeys of travellers wait for a kind of their own.
4. None yet.

**Pick:** 1. Rule 11 lets nobody write a row before the answer, so `schema/routes.json` has no row. The tool and its checks are ready for it.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose to write no page yet. It called the matches of Ksar es-Seghir and Ksabi Moulouya clear, and asked for a check of the six others that it judged; for Taza it names the gap and not the town. So the advice is against the pick, and the rows wait for the founder or the builder of phase A.

## 39. Order 14: the 28 stretches of the Roman roads, as a lead for named roads (rule 18)

**Found.** Itiner-e has no order of the stretches and no name for a road. Its field for the itinerary could join some of them to one.

| Row | Ends | Segments | Itinerary | How sure | The line does not reach |
|---|---|---|---|---|---|
| 1 | Tingi – Tamuda | 963, 4400, 19013 | none named | Conjectured |  |
| 2 | Ad Mercuri – Zilil | 970, 4407, 19019, 19020 | Itinerarium Antonini | Conjectured |  |
| 3 | Tabernae – Lixus | 978, 4415, 19026 | Itinerarium Antonini | Conjectured |  |
| 4 | Cottae – Zilil | 4404, 19017 | none named | Hypothetical | Zilil |
| 5 | Aquae Dacicae – Sidi Moussa Bou Fri | 4433, 19042 | none named | Conjectured |  |
| 6 | Sidi Moussa – Volubilis | 4434, 19044 | none named | Conjectured |  |
| 7 | Tingi – Zilil | 19014, 19015, 19016, 19021 | none named | Conjectured | Tingi |
| 8 | Tingi – Cottae | 19018 | none named | Hypothetical | Tingi |
| 9 | Ad Mercuri – Ad Novas | 19022, 19023 | Itinerarium Antonini | Conjectured |  |
| 10 | Zilil – Tabernae | 19024, 19025 | Itinerarium Antonini | Conjectured |  |
| 11 | Oppidum Novum – Ad Novas | 19027, 19028 | Itinerarium Antonini | Conjectured |  |
| 12 | Oppidum Novum – Ferme Priou | 19029, 19030, 19031 | Itinerarium Antonini | Conjectured |  |
| 13 | Lixus – Banasa | 19032 | Itinerarium Antonini | Conjectured |  |
| 14 | Banasa – Thamusida | 19033 | Itinerarium Antonini | Conjectured |  |
| 15 | Thamusida – Sala | 19034 | Itinerarium Antonini | Conjectured |  |
| 16 | Banasa – Vopiscianis | 19035 | none named | Conjectured |  |
| 17 | Ferme Priou – Thamusida | 19036, 19037 | none named | Conjectured |  |
| 18 | Aquae Dacicae – Volubilis | 19038, 19039, 19054 | Itinerarium Antonini | Conjectured (38 km), Certain (0.8 km) |  |
| 19 | Ferme Priou – Aquae Dacicae | 19040, 19041 | none named | Conjectured |  |
| 20 | Sidi Moussa Bou Fri – Tocolosida | 19045, 19058, 19059 | none named | Conjectured |  |
| 21 | Volubilis – Tocolosida | 19046, 19047 | Itinerarium Antonini | Certain |  |
| 22 | Tamuda – Septem | 19048 | none named | Hypothetical |  |
| 23 | Tabernae – Ad Novas | 19049 | none named | Hypothetical |  |
| 24 | Zilil – Ad Novas | 19050 | none named | Conjectured | Zilil |
| 25 | Vopiscianis – Aquae Dacicae | 19051 | Itinerarium Antonini | Conjectured |  |
| 26 | Thamusida – Volubilis | 19052, 19053 | none named | Conjectured | Thamusida and Volubilis |
| 27 | Tingi – Ad Mercuri | 19055, 19056, 19057 | Itinerarium Antonini | Conjectured |  |
| 28 | Rusaddir – Lemnis | 19301 | Itinerarium Antonini | Conjectured |  |

1. One route with 28 rows, as built. The order counts 29: Lemnis – Ad Fratres is out, because one of its two segments crosses 1.95° west and half a stretch would pass for the whole.
2. A second reader lays the rows with the word "Itinerarium Antonini" beside the text of the itinerary, and makes its two roads of Tingitana from them.

**Pick:** 1, built, as rule 2 says. 2 needs the text of the itinerary on the shelf.

**Asked of Gemini, 27 December 2026 (advice, no source).** It chose 2: the two roads of the Antonine Itinerary, after its text was read.

## 40. Order 14: an end of a stretch that is near a place with another name

**Found.** Rule 3 joins an end to a listed place within 2 km. For some ends that place is another one: Ain Dalia, Rirha, Fghaina, Bou Rebaa and Koudia Aicha lie near an end that the segment calls by another name. The other way round, six ends stay in words although a record has that name: Tabernae, Cottae, Aquae Dacicae and Sidi Moussa lie about 2.5 to 4 km from it, Vopiscianis about 14 km and Ad Novas 20 km or more.

1. An end joins a place only when the name fits too. A name means one place in the whole data set, so it joins in every row once it lay within 2 km in one.
2. The distance alone joins, as the rule says. Then the Sidi Moussa end of the road from Volubilis would lead to Bou Rebaa.

**Pick:** 1, built: 12 ends have a record. Ad Mercuri is an exception: the point of Pleiades is within 2 km of a joint of the segments and 2.1 to 2.5 km from their end, and Pleiades marks the place as not sure. The source of each such row says so. Sidi Moussa and Sidi Moussa Bou Fri stay two names.

## 41. Order 14: three things that the sources do not give

**Found.**

- The page should explain the words Certain, Conjectured and Hypothetical. The data file of Itiner-e has no definition of them, and the page says so.
- Septem (Ceuta) and Rusaddir (Melilla) should carry the sentence of the frames. `spanish_city` in `schema/frames.json` is empty, because the sources of its three sentences are not on the shelf.
- The relation `on_route` should stand in the records of the places. Other tools write those records anew at each run.

1. The page says what the source does not say. The two cities stand by their ancient names, with no link and no word on today. The relation is `passes`, in the record of the road, and the page of a place shows it as "On the road".
2. The order waits for the three.

**Pick:** 1, built.

## 42. Order 02, second run: reigns of rivals in the line "Earlier" and "Later"

**Found.** Three sons of Ahmad al-Mansur fought over the rule from 1603. islam.museum gives them as successors of each other, and the page shows
them in one line. The two emirs of Fez and of Marrakesh ruled side by side. The same record names an entity of Wikidata (Q41799422) other than the one that
its additions come from (Q2031919); both are the one son who died in 1627.

1. The links stay as islam.museum has them, and islam.museum gets the note. The account of the Saadians (order 16) tells of the rival courts.
2. This museum hides the line for reigns that overlap.

**Pick:** 1.

## 43. Order 02, second run: what the builders of islam.museum should look at

**Found.** The fresh reading of the second run names faults in texts and dates of islam.museum, which this museum does not change:

- `person/al-muhtadid-yahya-almohad` and `person/al-adil-abdallah-almohad`: both die "about 1224", and their own records let them rule to 1229 and 1227.
- `person/abu-bakr-ibn-faris`: born in 1340, and five years old in AH 759 by the text.
- `event/mahdiyya-yaqub-596`: a rising against Yaqub al-Mansur dated AH 596. He died in AH 595: look at the page of Ibn al-Athir.
- `person/merebbi-rebbu`: "for twenty-three years, until Kerdous fell in 1934", counted from 1919, is fifteen.
- `person/abu-al-maali-poet` "lived in Iran", `person/abu-ishaq-hafsi` "lived in Seville" and `person/merebbi-rebbu` "lived in France": no sentence of the text bears these out.
- `person/abdellatif-hammouchi`: the occupation "politician" for an official of the police.
- Four sources speak of the workshop in their public text (`source/kamil-ibn-al-athir`, `source/nafh-tib-maqqari`, `source/al-shifa-al-qadi-iyad`, `source/al-rawd-al-unf`).

1. The founder or the session of islam.museum repairs them there, and the next copy brings the repair.
2. Rows of `schema/record-fixes.json` hide them here.

**Pick:** 1.

## 44. Order 15, the Turns: how the map shows the chapters since 1912

**Found.** From 1912 to 1956 two protecting powers, a zone around Tangier and a sultan shared the government, and since 1956 the map leaves Western Sahara out (decision D77). A filled square that says "held" would give a land to a power,
and thirteen filled squares beside a hatched one would say more than the museum wants to say.

1. The map marks seats of government alone. What the treaties and the declarations say of zones stands in words, each with its page. A note says that an unmarked square does not mean that nobody governed there.
2. The zones are drawn: France, Spain and Tangier each with a sign of its own. That needs a new mark, and a line between two zones that no square can show.
3. The three chapters stay without a map.

A language model (Gemini) was asked for its view on the general question. It advised the first way too, and named two objections: a visitor cannot compare these chapters with the older ones by eye, and silence can look like evasion. That is advice, not a source and not a yes of the founder.

**Pick:** 1, built. The note on the page answers the second objection in one sentence.

## 45. Order 16, the first accounts: many texts in one pull request, written by several copies of one writer

**Found.** Rule 16 of the order allows one chapter, two lands, two doors, three states or ten rulers in a pull request. Rule 4 wants the texts from the builder and from no cheaper helper. By these two rules the round would take about fifty pull requests, one behind the other.

1. The limits stay as they are.
2. Copies of the builder, with the same model and the same knowledge of the work, write in parallel. Every text of the batch has a fresh second reader who opens every cited page, not only the texts that the order names, and the same reader looks again after the repair. The pull request is larger, and its text lists the accounts.
3. Fewer accounts.

**Pick:** 2, done. The limits were there so that a reader can hold a whole batch in mind; each reader had two to twenty-one short texts.

## 46. Order 16: a chapter that rests on few pages

**Found.** "After Rome" has 37 citations from 13 sources, but they stand on 17 different pages, and the floor of a chapter is 25. The library has few pages on this land between the fifth century and the first Arab armies.

1. The chapter goes out as it is, with a row in `schema/gaps.json` that says where was looked.
2. It waits for more books.

**Pick:** 1, done.

## 47. Order 17: how many texts one pull request holds

**Found.** The order allows twenty texts of one class in a pull request. It has some 280 texts in nine classes. Each pull request needs a run of every record tool, a full build and the browser check.

1. The limit stays.
2. As in entry 45: a pull request holds a package of texts that a second reader has read whole, and read again after the repair. Its text names every account.

**Pick:** 2, done. The reader's batch, and not the pull request, is the unit that somebody holds in mind: no reader had more than twenty-six texts at a time.

## 48. Orders 17 and 20: the women of the past had no account, because of their rank

**Found.** The list of people for the search (order 20, rule 6) wants a woman for each chapter that has one of the first or the second rank. By the records there is one such woman, a sociologist of our time. Sayyida al-Hurra, Zaynab an-Nafzawiyya, Fatima al-Fihriya and Lalla Masuda have the third rank, which a count of articles gave them, and order 17 asks for accounts of the third rank only for rulers.

1. The rules stay. The museum then tells of its past almost without women, and the search offers forty-two men.
2. The women of the past for whom the library has pages get an account in order 17, whatever their rank, and count for rule 6 of order 20. The first rank is filled by hand, as the field `about` of `schema/first-rank.json` says.

**Pick:** 2. A count of articles is no measure of a life. A legend is told as a legend, with its first teller.

## 49. Order 17: where and when Sayyida al-Hurra died

**Found.** La Véronne (Hespéris, 1956, p. 248) identifies the ruler of Tetouan with Ibn Askar's mother and gives her death at Ksar el-Kebir. Dawud (Mukhtasar Tarikh Titwan, p. 52) says that the writer's mother was another Aisha. Removing the correction brings back the Wikidata claim of a death in Chefchaouen in 1561.

1. Keep the Wikidata date and place and set out the disagreement in the account.
2. Leave the date and place open in the record and give the two readings in the account. Check the passages on both towns against it.

**Pick:** 2. The identification is disputed. The town accounts and the record need to agree with the account of the ruler.

## 50. Orders 23 and 24: the print date of Gibb’s translation

**Found.** The harvest list calls the book public domain on the strength of its 1929 publication. Leaf 7 of scan dli.ernet.16353 gives 1929 for the first publication in this series and 1963 for the fifth impression. The catalogue now gives the date of the copy. The source has 47 citations on six pages. D54 keeps the class named by a harvest list, even when the year in the catalogue changes.

1. Keep the list’s class pending an examination of the edition.
2. Recheck the list against the fifth impression. If the evidence does not support copying, record a read-and-cite class and check the six accounts for quotations.

**Pick** 2. The year on which the harvest based its decision is the year of the first publication in the series. The evidence for this copy needs a separate reading.

## 51. Work order 14 · The published API rule in this session

The founder authorised use of public sites in the Morocco session and asked the museum to carry out its own source work. This includes the published API rule in D64. The atlas uses the stored Overpass answer of 26 December 2026 under ODbL 1.0. It contains 255 ways. The single way assigned to the Bou Regreg is labelled Oued Grou, so the museum draws the other 254 ways in eight groups. The withdrawn extract stays out.

## 52. Orders 11 and 20: portraits for the hall of people

The trial on the catalogue at 2715cdd has 40 people with accounts and Arabic names. The wall test counted one portrait, Juba II. Hassan II has a picture, but the parent museum gives him the second rank. The rule on copies keeps that rank here. The wall test asks for twenty pictures. Several image statements point to coins or modern depictions whose identification or rights need further evidence.

1. Keep the trial separate and add portraits as the museum can verify the likeness, the rights and the relation to the record.
2. Ask the builder to design a wall that can open with fewer portraits, using the Arabic names already present.

I favour the first choice. The existing test and the rules on depiction remain in force.
