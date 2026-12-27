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
