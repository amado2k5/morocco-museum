# The editorial frames

Written on 26 December 2026, in phase A (`docs/engineering/phase-a.md`). This document decides how the museum
tells contested and painful history: who speaks, which positions stand side by side, which sources carry them,
and which words the museum's own voice does not use. A writer of phase B follows it and decides nothing here. A
matter that fits no frame of this document comes back to the builder of phase A before a page is written.

The statements about history in this document are the reasons for a rule. They are not the museum's sources.
On a page, each one stands only with its citation. A date, a document number or a count that this document
names from the builder's memory is marked "read back first": it is read from the publisher's own document before
it stands on a page.

## 1. Three kinds of sentence

The museum's own voice writes three kinds of sentence, and a reader can always tell which one they read.

1. **A fact with its source.** "The census of 2024 counted 1,503 communes." The citation follows.
2. **A report.** "Ibn Khaldun writes that …", "The treaty says …", "By the tradition of the order, …". The
   museum tells what a source says and names the source in the sentence. Hagiography, legend and a state's own
   account of itself are always reports.
3. **A position.** A statement that one party holds and another disputes. It never stands in the museum's own
   voice. It stands in a perspectives card (section 3, frame 2), under the name of its holder.

The museum gives no verdict, praises nobody and blames nobody. It uses no adjective of judgment in its own voice
("glorious", "brutal", "fanatical", "tolerant", "legitimate", "illegal", "so-called", "of course", "in fact").
What was done, to whom, when, where, by whose order and by which source: that is the account.

## 2. Which sources come first

The founder's rule, as the museum applies it:

| What the page is about | First | Then | Then |
|---|---|---|---|
| Before Islam (deep time, Punic, Mauretanian, Roman, Vandal and Byzantine times) | Academic consensus | The ancient writers, as reports | |
| The Islamic era, matters of faith and of the early community | Sunni sources | Academic study | Other traditions, each under its own name |
| The Islamic era, matters of rule, war, trade and building | The chronicles and documents of the time, as reports | Academic study | |
| Jewish and Christian life in Morocco | The community's own sources and academic study, side by side | The Muslim sources that speak of them, as reports | |
| The protectorates | The treaties, the dahirs and the official records | Academic study | The accounts of each side, as reports with the side named |
| After 1956 | The official texts (constitutions, laws, the reports of the Equity and Reconciliation Commission), the documents of the United Nations | Academic study | The accounts of each side, as reports |

A source written under colonial rule about the people whom it ruled (the mission reports, *Archives marocaines*,
*Hespéris*, the handbooks of the Residency) is used for what it saw and counted. The sentence that cites it for a
judgment about a people names it: "a French officer wrote in 1908 that …". Its source record carries the flag
`frame: colonial`, and the page of the source says in one line who wrote it and for whom.

Every claim has three dates: when the thing happened, when the source was written, and when the edition that the
museum cites was made. Where the first two lie more than a century apart, the sentence says so ("Ibn Abi Zar,
who wrote five centuries later, …").

## 3. The seven frames

A frame is a fixed way to tell one kind of difficult matter. Each has its part on the page, its data, its words
and its check.

### Frame 1 · The sources differ

**When.** Two or more sources give another date, number, name or order of events, and nobody's standing depends
on the answer. Examples: the year of a death, the size of an army, the founder of a building.

**What the page does.** The sentence gives the value that the first source of section 2 gives, and then the
others, each with its source: "The sources differ here: Ibn Khaldun gives 1358, al-Nasiri 1359." In the list "At a
glance" the fact carries the note "the source also gives …" (decision D61). The museum does not pick the middle
and does not write "about" to hide a difference.

**Numbers of the dead, of an army or of a people** are always given with their source and, where sources differ,
as a range with both ends cited. A number from one party to a war is a report of that party.

**Check.** `values`, `lives` and the citation checker. **Example.** `/state/marinid-sultanate/`, the death of Abu
Inan Faris.

### Frame 2 · Perspectives (the tension card)

**When.** Parties hold positions that exclude each other, and the standing of a state, a faith, a people or a
memory depends on the answer. Only the matters of the register in section 5 get a card. A new matter comes back
to the builder.

**What the page does.** The account tells what all parties agree on, as facts with sources. Then the card shows
the positions side by side. The museum adds nothing after the card.

**The data.** One file beside the account: `content/en/<class>/<slug>.views.json`.

```json
{
  "by": "Claude Fable 5.2", "written": "2026-12-26",
  "cards": [
    {
      "id": "sovereignty",
      "matter": "Who holds sovereignty over the territory?",
      "order": "parties",
      "views": [
        { "label": "Morocco's position", "holder": "The Kingdom of Morocco", "kind": "state",
          "stated": "2007", "terms": ["the Moroccan Sahara", "the southern provinces"],
          "says": "Morocco holds that … {cite:…}" },
        { "label": "The Polisario Front's position", "holder": "The Polisario Front", "kind": "movement",
          "stated": "2007", "terms": ["the Sahrawi Arab Democratic Republic"],
          "says": "The Polisario Front holds that … {cite:…}" }
      ],
      "record": { "label": "The record of the United Nations", "says": "The General Assembly … {cite:…}" }
    }
  ]
}
```

Rules of the data:

- `matter` is a question in neutral words. It uses no term of one party.
- A card has two or more `views`. Each has a `label` ("X's position", "The Sunni scholars", "Academic study"),
  a `holder`, a `kind` (`state`, `movement`, `organisation`, `community`, `school`, `tradition`, `scholars`), the
  year or day `stated` of the document that is cited, and `says`.
- `says` is reported speech in the museum's plain words: "X holds that …", "X points to …". It has at least one
  citation to the holder's own document, or to a study that states the position. It quotes at most one phrase
  of fewer than 15 words.
- `terms` are the holder's own words for the disputed thing. The card shows them under the view as "In its own
  words". They never stand in the museum's own voice.
- `record` is optional: what an international body or a court has recorded, in dated facts. It is not a view and
  takes no side; it says what was voted or ruled, by whom and when.
- `order` is `parties` (the views stand in the alphabetical order of their holders, and the record last) or
  `faith` (Sunni sources, then academic study, then other traditions: the founder's rule for the Islamic era).
  The card names its order in one line.
- The views have equal room: the longest `says` of a card is at most one and a half times the shortest.

**The part of the page.** Part 8 of a record page ("Perspectives"), and the whole body of a story of the kind
`perspectives`. On a wide screen the views stand in columns of equal width; on a phone they stack in the order of
the card. Each view shows its label, its holder, the year, the text, "In its own words", and its sources. The
record stands under the views, across the full width. The last line of the card is fixed: "The museum gives no
verdict. How this card was made." with a link to the method page. The card works without scripts and in Room view.

**Check `perspectives`** (new in phase A): the rules of the data above; no word of the verdict list (section 6)
in `matter`, in `record` or in the account around the card; every record with the flag `contested` has a card or
a link to the story that holds it; every citation of a card is verified like a citation of an account.

**Example.** `/story/western-sahara-perspectives/` (parties) and the card of the Idrisid origins (faith).

### Frame 3 · The standing note

**When.** One fact about status must stand on every page of a kind, in the same words, so that no page can
forget it or say it another way.

**What the page does.** A tool sets a flag on the record; the template writes the note from one string. No
writer types the note.

| Flag | Stands on | The note says |
|---|---|---|
| `western-sahara` | Every place south of the parallel of 27°40′ north, and every unit that holds such a place (decision D60) | The territory's name in the list of the United Nations, since when it stands there, who administers the place, who claims it, and a link to the perspectives |
| `spanish-city` | Ceuta, Melilla and the smaller Spanish places on the coast and the islands off it | "This place is a part of Spain. Morocco claims it. It does not stand in the list of Non-Self-Governing Territories of the United Nations." Each of the three sentences has its source. A link leads to the card of the matter |
| `outside` | A place of the museum that lies in another state of today (Tlemcen, Timbuktu, Cordoba, Lisbon) | "This place lies in X today. It is in the museum because …", with the tie to Morocco in one clause |

**Check.** `territory` for the first flag; the same check learns the other two in phase A.
**Example.** `/place/laayoune-sakia-el-hamra/`, `/place/assa-zag-province/`.

### Frame 4 · The care notice (painful history)

**When.** The page tells of a massacre, a siege with famine, enslavement, torture, forced conversion, an
execution, mass death in a war, an epidemic or an earthquake.

**What the page does.**

- A line stands before the account: "This page tells of violence against people." (or "of slavery", "of a
  famine", "of an earthquake and its dead"). One string for each kind; the record carries the flag `care` with
  the kind.
- The account says what was done, to whom, by whom, where and when, each with its source. It names the dead as
  people ("about 300 men, women and children of the town"), not as a toll. It gives no detail of a body, of a
  method of killing or of a torture beyond the one word that names it.
- The words of the doer for the deed ("pacification", "punitive column", "cleansing") stand in quotation marks
  with a gloss. The words of the victims' memory ("martyrs", "genocide") stand in a view or in quotation marks
  with the holder named. Where scholars use a legal word (for example for the use of poison gas), the sentence
  names the scholars.
- People who were enslaved are "enslaved people" where the sentence allows it, and a named person is named.
  The museum states the trade, the numbers with their sources (frame 1), the law and the voices against it.
- No picture shows a dead or wounded person, an execution or a person in chains. A picture of a place where it
  happened is allowed, with a plain caption. No preview card is made for a page with the flag `care`.

**Check.** `care` (new in phase A): a page whose account holds a word of the trigger list (section 6) has the
flag, and a page with the flag has no preview card and no picture of the list `schema/no-depiction.json`.
**Example.** `/event/rif-war/`.

### Frame 5 · Human remains, and what is never shown

**When.** A picture shows a skull, a skeleton, a burial or a mummified body, however old.

**What the page does.** The picture stands behind a notice and a blurred preview; the visitor chooses to open
it. The record of the picture carries `remains: true`. No preview card is made, the picture is not on the home
page, in "Surprise me", in a walk for children or in a show. The alt text says what the picture is before it is
opened. The account speaks of "the people buried at Taforalt", not of "specimens".

**Never shown, in any form:** a figurative picture of a prophet or of a Companion, historical art included (the
object is described and linked); the text of the Qur'an (cited by number and linked); a portrait of a real
person made by a model. The museum's own drawings are plans, sections and maps made by code from cited sources.

**Check.** `media-review`, `media` and the list `schema/no-depiction.json`.
**Example.** `/monument/jebel-irhoud/`.

### Frame 6 · The hard block, and armed violence of the present

The hard block of islam.museum holds here without change (`tools/safety/blocked.ts`, the check `safety`). No
record, sentence, citation, picture, link or search entry names a listed organisation, its media or its members
as such. Nothing here weakens the list, and only the founder changes it.

What a writer does with an event that such a group carried out:

- An attack in Morocco that changed its law or its public life is told in the account of the chapter "Morocco
  today" in one sentence: the day, the place, the number of the dead from an official source, the words "members
  of an armed group", and what the state did next, with its source. It gets no record, no page of its own, no
  picture, no name of a doer and no word about the group's aims.
- An event outside Morocco, a person who joined such a group abroad, and a trial are left out.
- The word "terrorist" and its family stand nowhere in the museum's own voice, for any age. A law is named by
  its number and date. Where a colonial source uses the word for the armed resistance of 1953 to 1955, the
  museum writes "armed resistance groups".
- A book whose title holds words of the list is left out by the ingest and reported (lesson
  `a-title-can-match-the-safety-list`).

**Check.** `safety`. **Example.** The account of `/period/morocco-today/`.

### Frame 7 · Living people and the present

**When.** The page speaks of a person who is alive, or of a matter that is not closed on the day of writing.

**What the page does.**

- A living person has a page only for a public office that they hold or held, a published work, or a record in
  sport or the arts. The page tells that and nothing of private life, health, family, belief or wealth. A
  person who is known for a trial, a protest or as a victim has no page and is not named (`schema/living.json`,
  `schema/caution.json`).
- The reigning king and his government are told through the official texts: the constitution, the laws, the
  dated acts. The museum reports no motive and no opinion.
- Every sentence about an open matter carries its day: "As of 31 October 2025, the Security Council …". The
  account does not say "today", "now", "recently" or "still".
- Protests and their repression after 1999 are told as dated facts from official texts and from the reports of
  bodies of the United Nations, where the library holds them. Without such a source the event is left out of
  version 1, and the gap stands in the list of gaps (`schema/gaps.json`).

**Check.** `lives` (a living person), `voice` (the words of time). **Example.** `/period/morocco-today/`.

## 4. The strands

A strand runs through every chapter. For each: who speaks, and the words.

### The Amazigh strand

- **Who speaks.** The medieval Arabic writers describe Amazigh peoples from outside; the museum says so where it
  matters, and Ibn Khaldun is cited as a report. Colonial ethnography is used with its label (section 2).
  Modern study, the publications of the Royal Institute of Amazigh Culture and the official texts (the
  constitution of 2011, the laws on the language) carry the present.
- **Words.** The museum's own voice says *Amazigh* (noun and adjective), *Imazighen* once on a page with its
  meaning, *Tamazight* for the language, and the three regional languages by their names (Tarifit, Central Atlas
  Tamazight, Tashelhit). *Berber* stands only in a quotation, in the title of a work, and in a name that
  scholarship has fixed, in quotation marks with a gloss (the "Berber Dahir"). A group is called what the source
  calls it: *tribe* translates *qabila* or *taqbilt*, *confederation* a league of tribes. The museum does not
  sort people into "Arabs" and "Amazigh" on its own: it says what language a source says they spoke, or what
  they called themselves.
- **Tifinagh.** A Tifinagh form stands only where a source gives it. No tool and no writer makes one from
  Latin or Arabic letters.

### The Jewish strand

- **Who speaks.** Jewish sources of Morocco (chronicles, responsa, the records of the communities and of the
  schools of the Alliance), the Muslim legal and narrative sources as reports, and academic study. Moroccan
  Jewish history is told in every chapter and on the door of the mellah, not only on pages of its own.
- **Words.** *Moroccan Jews* or *the Jews of Fez*. *Toshavim* (the communities that were in the country before
  1492) and *megorashim* (the exiles from Spain and Portugal and their descendants) are explained at first use.
  *Mellah* is the Jewish quarter of a Moroccan town, with its door page. The legal status under Islamic law is
  named *dhimma* and explained by what it ruled, with a source; the museum's own voice calls it neither
  "tolerance" nor "persecution". The leaving of the years 1948 to 1967 is *emigration* in the museum's own
  voice; *aliyah* and *exodus* stand in a view or a quotation. Hebrew names and words are tagged text with a
  Latin form.
- **Painful events** (the attacks on a mellah, a forced conversion, an execution) follow frame 4.

### The Andalusi strand

- **Words.** *Al-Andalus* is the Muslim-ruled part of the Iberian peninsula; *Andalusi* its people, its culture
  and their descendants in Morocco. *Andalusian* stands only for the Spanish region of today. *Morisco* is the
  word of the Spanish sources for the Muslims who were baptised by force and for their descendants; it is
  explained at first use. The events are *the conquest of Granada* and *the expulsion of 1609 to 1614*.
  *Reconquista* stands only as the name of an idea of Spanish history writing, in quotation marks. *Moor* and
  *Moorish* stand only in a quotation or a title.
- **Who speaks.** The Arabic writers of al-Andalus and of Morocco, the Spanish and Portuguese documents as
  reports of their side, and academic study.

### The sub-Saharan strand and slavery

- **Who speaks.** The chronicles of Timbuktu beside the Moroccan ones for the expedition of 1591; the legal
  opinions for and against the enslavement of free Muslims under Moulay Ismail; academic study.
- **Words.** *Enslaved people*; *the 'Abid al-Bukhari* by their name, explained; *Haratin* only as the name of
  a group in a source, explained, never as a label that the museum gives; *Gnawa* for the brotherhoods and their
  music. No word of colour stands as a noun for a person.

### The colonial strand

- **Words.** *The protectorates* is the name of the chapter and the treaty's own word; the first sentence of a
  page that uses it says what it was: "colonial rule by France (and by Spain in the north and the far south),
  set up by treaty in 1912". *Pacification* stands in quotation marks with the gloss "the French army's word for
  its conquest of the country". Armed opposition to the conquest is *resistance*. *Colon*, *indigène*, *native*,
  *dissidence*, *rebel* and *bled es-siba* stand only in a quotation or as a named idea with its critics.
- **Who speaks.** Section 2. A page about the protectorates cites at least one Moroccan source of the time or
  one study by a Moroccan historian where the library holds one, and the check of balance (target T5) counts it.

### The Sahara

- **Words of the museum's own voice.** *Western Sahara* for the territory (its name in the list of the United
  Nations), then *the territory*. *The Sahrawi* for its people. *Morocco's administrative division of 2015* for
  the regions and provinces. *The Green March*, *the Madrid Accords*, *the sand wall (the berm)*, *the refugee
  camps near Tindouf* by these names.
- **Never in the museum's own voice,** only in a view under its holder's name: "the Moroccan Sahara", "the
  southern provinces", "the recovered provinces", "territorial integrity", "reunification", "separatists";
  "occupation", "occupied territories", "liberated territories", "annexation", "colony" for the years after
  1975, "the last colony in Africa".
- **Maps.** No political line by default; a line that a visitor switches on carries its source and its date.
- **The present.** Frame 7: every statement about votes, recognitions and plans carries its day.

## 5. The register of contested matters

Only these matters get a card (frame 2) in version 1. "Card on" names the page that holds it; other pages link
to it. Document numbers and dates in this table are from the builder's memory: read back first.

| Matter | Card on | Order | Views |
|---|---|---|---|
| Sovereignty over Western Sahara; what the International Court of Justice said in 1975; the Madrid Accords and the Green March; a referendum or autonomy; the names of the land | `story/western-sahara-perspectives` (one card for each question) | parties | Morocco's position; the Polisario Front's position; record: the United Nations (the list since 1963, the Court's opinion of 1975, the resolutions of the Security Council, the two proposals of 2007) |
| Ceuta, Melilla and the smaller Spanish places | `story/ceuta-and-melilla-perspectives` | parties | Morocco's position; Spain's position; record: the United Nations |
| The border in the east and the war of 1963 | `event/sand-war` | parties | Algeria's position; Morocco's position; record: the Organisation of African Unity |
| The descent and the creed of the Idrisids | `state/idrisid-dynasty` | faith | The Sunni historians; academic study; the Zaydi and Shia reading |
| The scripture and the creed of the Barghawata | `state/barghawata` | faith | The Sunni writers who describe them (al-Bakri, Ibn Khaldun); academic study. The card says that no text of the Barghawata themselves is known |
| Ibn Tumart as the Mahdi, and the creed of the Almohads | `person/ibn-tumart` | faith | The Sunni scholars; the Almohad writers; academic study |
| The Qarawiyyin: its founding, and the claim "the oldest university" | `monument/al-qarawiyyin-mosque` | parties | The tradition of Fez (Ibn Abi Zar); academic study; the bodies that make the claim today |
| The expedition of 1591 against Songhay | `event/moroccan-expedition-to-songhay` | parties | The Moroccan chroniclers; the chroniclers of Timbuktu; academic study |
| The army of enslaved men of Moulay Ismail | `group/abid-al-bukhari` | parties | The sultan's jurists; the scholars who refused; academic study |
| "The land of the government and the land of dissidence" | `topic/makhzen` | parties | The colonial scholars who made the model; its critics; Moroccan historians |
| The treaty of Fes: protection or conquest | `event/treaty-of-fes` | parties | The French government of the time; the Moroccan nationalists; academic study |
| The dahir of 16 May 1930 | `event/dahir-of-16-may-1930` | parties | The Residency; the nationalists of 1930; the Amazigh movement of later years; academic study |
| Poison gas in the Rif War | `event/rif-war` | parties | The Spanish state; associations of the Rif; academic study |
| The sultan and the anti-Jewish laws of 1940 to 1942 | `person/mohammed-v-of-morocco` | parties | The memory of Moroccan Jews; the documents of the time; academic study |
| Why the Jews of Morocco left, 1948 to 1967 | `story/the-leaving-of-the-moroccan-jews` | parties | The Zionist account; the Moroccan nationalist account; academic study |
| The Rif in 1958 and 1959 | `event/rif-uprising-1958` | parties | The state of the time; the memory of the Rif; the Equity and Reconciliation Commission; academic study |
| The years of lead | `story/the-years-of-lead` | parties | The Equity and Reconciliation Commission; the associations of victims; academic study |
| The script for Tamazight | `topic/tifinagh` | parties | The advocates of Tifinagh, of the Arabic and of the Latin letters, as the Royal Institute recorded them in 2003 |

**Western Sahara in the lists of states.** Spanish Sahara is a state record of the kind `colony`, with its years, the flag
`western-sahara` and the standing note. Western Sahara is no state record: the land record stands for the ground. The republic that the
Polisario Front proclaimed is no state record, and Morocco's administration of the territory is no state record either. Both are told,
dated and sourced, on `story/western-sahara-perspectives`, and the Polisario Front is a group record. `schema/gaps.json` gives each its
reason ("a contested status: see the story"), and the page of the list of states has one line that says so and links to the story.

Matters that need no card and follow frame 1 (the sources differ): the age of the remains of Jebel Irhoud; the
people called Mauri, Libyans and Berbers by ancient writers; the conquest and the stories of Kusayla and of the
Kahina (the sources are two centuries later: say so); the year and the founder of Fez; the numbers at Wadi
al-Makhazin and its three names; the descent that the Saadian and the 'Alawi houses state (a report); the number
of the children of Moulay Ismail (a report); the dead of every war, riot and earthquake.

Matters that version 1 leaves out, each with a line in `schema/gaps.json`: trials and prisoners of the present;
deaths at the fences of Ceuta and Melilla; the private life of any living person; any armed group of the
present beyond the one sentence of frame 6.

## 6. The word lists

Two lists in `schema/voice.json` feed the checks `voice`, `care` and `perspectives`. The check reads the
museum's own voice: accounts, opening lines, labels and strings, outside quotation marks and outside a view.

- **Own voice never** (the check fails): Berber, Berbers (outside a title or quotation marks); Moor, Moorish;
  native, natives; primitive; savage; fanatic and its family; tolerant, tolerance; terrorist and its family;
  rebel, rebels; the words of section 4 "The Sahara" that stand only in a view; so-called; of course; in fact;
  rightly; wrongly; legitimate; illegitimate; illegal; glorious; heroic; brutal; barbaric; infamous; notorious;
  today; nowadays; recently; currently; still (as a word of time before a verb).
- **Triggers of the care notice** (the page must carry the flag): massacre, massacred; enslaved, slavery, slave;
  torture; executed, execution, beheaded, hanged, put to death, put to the sword; raped; poison gas, mustard gas;
  forced conversion, converted by force; pogrom; mass grave; slaver, captives who were sold or ransomed; famine,
  starvation, died of hunger; plague, epidemic, disease that killed, great mortality, cholera, typhus, smallpox,
  pestilence; earthquake with a count of dead or that killed many. Every kind whose words stand in the text is on
  the line, whatever else the line holds.

A word of the first list that a page needs as a named idea stands in quotation marks with its holder: the
"Reconquista" of Spanish history writing.

## 7. What comes back to the builder of phase A

- A matter that parties dispute and that is not in the register.
- A source that is the only witness of a painful event and that one party wrote.
- A request to change a word list, a flag or the text of a standing note.
- A page where frame 6 and the completeness of the museum pull in two directions.
- Any text for the door of the mellah, the story of the leaving of the Jews, the years of lead or the Sahara
  that a check passes and a reader still finds one-sided.
