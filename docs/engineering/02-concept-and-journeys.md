# 02 · Concept, visitor journeys and information architecture

Written 26 December 2026, before the build. The build follows this document, and this document changes when the build
teaches something. Each decision is also in `decisions.md`, with the options set aside.

## 1. The idea in one paragraph

Medieval Arab geographers called the far west of their world *Jazirat al-Maghrib*, "the island of the West": a land
closed by the Mediterranean in the north, the Atlantic in the west and the Sahara in the south, with one land road
into it from the east. Morocco is that island's far end, *al-Maghrib al-Aqsa*. **The museum is built on this shape:
three shores, one corridor, and a wall of mountains in the middle.** Everything in Morocco's history arrived over
one of those edges or came down from those mountains, and almost every age of the country rose from a different
corner of it: the Almoravids out of the Sahara, the Almohads out of the High Atlas, the Marinids out of the eastern
steppe, the Saadians out of the Draa valley, the 'Alawis out of the Tafilalt. Ibn Khaldun, who worked in Fez, made a
theory of history from this pattern. The museum makes an interface from it: **the land takes turns**.

The site's title is **Morocco: the whole story** (the family name it shares with its sister, *Egypt: the whole
story*). Its mark is the country's name as real text in its three scripts: **Morocco · المغرب · ⵍⵎⵖⵔⵉⴱ**.

The statements of history in this paragraph are the design's reasons, not the museum's sources. Each one appears on
the site only with its citation (rule "Sources", section 4 of the prompt).

## 2. What is new here

The survey of digital Moroccan museums (`docs/kickoff/digital-morocco-museums-survey.md`) found that no open
catalogue exists, that the objects are scattered abroad, and that projects stop at one city, craft or period. The
audit of the Egypt museum found thin pages and uneven periods. The concept answers with nine ideas. The first four
are this museum's own; the engine under them is Egypt's.

1. **Find your place.** The first thing on the first screen is one field: *Type the name of a place: a city, a
   village, a tribe, a valley.* It answers in English, French-style and Spanish-style spellings, Arabic and Tifinagh,
   from every place of the gazetteer. It is the main entrance, because the founder's first visitor is the Moroccan
   who looks for home. Without scripts the same door is a list: region, province, commune, village.
2. **The Turns.** Time is shown as a procession of small maps of the same land, one for each chapter. Each small map
   lights three things: where the power of that age **rose**, where it **sat** (its capital), and how far it
   **reached**. A visitor sees at one look that the Almoravids came from the south and the Marinids from the east,
   and that the capital moved between Fez, Marrakesh, Meknes and Rabat. Deep time, the 300,000 years before the first
   written name, has a page of its own with its own scale; it is never squeezed into one line with the last 3,000
   years. Every chapter has the same room on the screen and its true dates written on it.
3. **Eight doors.** A medina, a kasbah, a mellah, a zawiya, a ksar, a souk, an agadir (the fortified granary of the
   Amazigh south) and a harbour. Each door is a way into the whole history through one kind of place: what it is,
   with a labelled drawing; how it changed from chapter to chapter; every example in the museum on a map; its words
   in Arabic and Tamazight; the people, objects and books that belong to it. Eight is the number of the star of
   Moroccan geometric tilework, and the eight doors are drawn as its eight points.
4. **The land has quarters, and each has a colour.** Fourteen lands (section 5c) in six families: the northern
   shore, the ocean shore, the plains of the capitals, the mountains, the south, the east. Each family has one glaze
   colour of the tilework palette. The colour is on every record's name plate, on every map and in the Turns, so
   "where" is readable before a word is read.
5. **Objects come home.** An object page shows where the object was made or found and where it is kept now. A place
   page gathers everything that left it, with the museum that holds each piece. A coin comes home to its mint. The
   hall of the Collection has a view "Far from home": Morocco's objects by the city that keeps them today.
6. **Who used this name?** Every place can have many names, and every name was somebody's. The name plate shows
   English, Arabic and Tifinagh. Under it, the page lists the other forms with their language and their user:
   Tingi, Tingis, Tanja, Tanger, Tánger, Tangier. A Tifinagh form is shown only when a source gives it; the museum
   never makes one up.
7. **Roads and crossings.** The caravan roads to Sijilmasa and across the Sahara, the Roman roads of Tingitana, the
   passes of the Atlas, the Taza corridor and the Strait are records with ordered stops, each stop with the source
   that names it. Where the sources stop, the line stops, and the page says so.
8. **A floor for every page.** A page is published only when it has something to read or to see, and a stated tie to
   Morocco (target T6). The museum is weighed by its written accounts in each chapter, not by its count of records
   (target T5).
9. **Perspectives without a verdict.** Contested matters (the origins of the Idrisids, the scripture of the
   Barghawata, the protectorate, the Rif War, the years after independence, Western Sahara) are shown as labelled,
   dated, sourced positions side by side.

What was taken from the six ChatGPT concepts (`docs/kickoff/concepts-chatgpt/concepts.md`): *The Name You Brought*
gave the main entrance and the rule that a name belongs to the people who used it. *The Unfinished Atlas* gave the
rule that a line is drawn only as far as the evidence goes. *A Bed for the Horse* gave the kinds of place as ways in;
here they are eight doors with drawings, not errands. *Before the Footnote* gave the three dates of a claim (when it
happened, when it was written, when it was edited), which shape the perspectives card. *Unmake It* and *Whose Turn Is
It?* are kept as formats for single stories (an embroidery of Azemmour; the water shares of Figuig). The island of
three shores, the Turns, the eight doors, the quarters and their colours, and the floor are this museum's own.

## 3. The visitors and their journeys

Each journey works without scripts, on a phone on a slow connection.

| Visitor | First action | The path | Where it ends |
|---|---|---|---|
| **A Moroccan looking for home**, in Morocco or in the diaspora | Types a name into "Find your place" in any spelling or script | The names index answers as they type, with the province beside each answer, because many villages share a name. Without scripts: region → province → commune → village | The place page: its names, its commune, province, region and land, its position on the map, what its land belonged to in every chapter, the monuments, people and objects of the place, the old books that name it, and its neighbours |
| **A child** | Chooses a door, or "Walk the land" | A walk of about 25 stops from the Strait to the Sahara: one picture, three sentences and one question at each stop, large type, next and back | "What you saw": the stops on a map |
| **A student** | Chooses a chapter in the Turns | The chapter page: where its power rose, sat and reached; what happened; who ruled; what was built and made; what to read. Then earlier or later | A dynasty, a ruler or a century page, each with its sources and "How to cite this page" |
| **A teacher** | Chooses "Teach a class" | A story or a door in Room view on a projector: full-screen slides, arrow keys or a clicker, bright-room contrast | The last slide: the sources, and a short address for the pupils' own screens |
| **A scholar** | Searches a name, an accession number, a Wikidata id or a title | The record, its identifiers and its sources; the scan of the cited page; the connections explorer | The open data: bulk downloads, the graph service, the library with page-level citations |
| **A traveller** | Chooses a land on the map, or a city | What to see there by chapter, each monument with its page and its place on the map | A printable list for the province, with a link to official visitor information |

Three more ways in serve everyone: **Search**, **This day in Morocco's history** (built ahead of time for all 366
days), and **Surprise me** (a fixed list of well-illustrated pages; the browser picks one).

## 4. Information architecture

### 4a. Top level

Seven halls and a search, named in plain words.

| Hall | Address | What it holds |
|---|---|---|
| **Time** | `/time/` | The Turns; the chapters; deep time; states and dynasties; rulers in order; centuries, years and days |
| **Land** | `/land/` | Find your place; the atlas; the fourteen lands; regions, provinces and prefectures, communes, towns and villages; mountains, rivers and oases; ancient places; roads and crossings |
| **Doors** | `/doors/` | The eight doors and every medina, kasbah, mellah, zawiya, ksar, souk, agadir and harbour; monuments and sites by kind |
| **People** | `/people/` | Persons; peoples, confederations and tribes; families and dynasties; faiths, Sufi orders and saints; languages |
| **Collection** | `/collection/` | Objects, coins, manuscripts, textiles, photographs and maps from every open collection; "Far from home"; the museums that hold them |
| **Library** | `/library/` | The sources: chronicles, travellers, studies, treaties and constitutions, with the scan of each cited page; the three scripts |
| **Stories** | `/stories/` | Feature exhibits, walks and tours; subjects through all ages (trade, water, crafts, music, food, law, science); perspectives on contested matters |
| Search | `/search/` | The names of every record in every script; the full text of every page with prose |

The footer carries the legal and method pages and the open data (`/about/…`).

### 4b. Record pages and their permanent addresses

Every record has one permanent address, `/<class>/<slug>/`. A slug never changes; a renamed record keeps its old
slug as an alias that redirects.

| Class | Address | Examples |
|---|---|---|
| period | `/period/<slug>/` | The Almohads; the protectorates |
| state | `/state/<slug>/` | The Idrisid dynasty; the Republic of Salé; the Rif Republic |
| land | `/land/<slug>/` | The Tafilalt; the Rif; the Haouz of Marrakesh |
| place | `/place/<slug>/` | A region, a province, a commune, a city, a village, an ancient town, a mountain, a river, an oasis |
| monument | `/monument/<slug>/` | The Kutubiyya; Volubilis; the Ibn Danan synagogue; an agadir; a rock-art site |
| person | `/person/<slug>/` | Juba II; Yusuf ibn Tashfin; Sayyida al-Hurra; Abd el-Krim |
| group | `/group/<slug>/` | The Masmuda; the Ait Atta; the megorashim; the Nasiriyya order; the Istiqlal party |
| object | `/object/<slug>/` | An astrolabe of Marrakesh in a museum abroad; a dinar of Sijilmasa |
| event | `/event/<slug>/` | The battle of Wadi al-Makhazin; the treaty of Fes; the Green March |
| work | `/work/<slug>/` | A chronicle, a travel book, a treaty, a constitution, a film, a song |
| topic | `/topic/<slug>/` | Zellij; the khettara; Gnawa music; the office of qaid; Tamazight |
| route | `/route/<slug>/` | The road from Sijilmasa to Taghaza; the Roman road from Tingis to Sala; the Tizi n'Test |
| holder | `/holder/<slug>/` | A museum or library that holds objects |
| source | `/source/<slug>/` | A book, a journal volume, a dataset or a collection that the museum cites |
| story | `/story/<slug>/` | A feature exhibit, a walk, a perspectives page |
| door | `/door/<slug>/` | The medina; the mellah |

Crossing pages are built from land and time: `/at/<land>/<period>/` ("the Tafilalt under the Marinids").
Calendar pages: `/century/<n>/`, `/year/<n>/`, `/day/<mm-dd>/`.

These addresses, and those of the landing pages and the lists, are permanent too. They stand in `site/addresses.lock`.

### 4c. The anatomy of a record page

In reading order, which is also the order without styles or scripts:

1. **Where and when**: the land (with its colour), the chapter, and the links earlier and later.
2. **Name plate**: the English name; the Arabic and Tifinagh forms as text, each with its Latin form; one line that
   says what this is and when.
3. **Picture**, when an open one exists, with credit and licence beside it. Human remains stand behind a notice.
4. **In one line**: a sentence a child can read, written by the museum.
5. **In Morocco**: for a person or thing from elsewhere, the line that says what ties it to Morocco.
6. **At a glance**: the facts as a list, each with a source marker.
7. **The account**: prose with citations, and the line that names the model and the day that wrote it.
8. **Perspectives**, where a matter is contested.
9. **Connections**: related records in groups, built from the graph.
10. **On the map**: the locator, the neighbours, and for a place the line of every chapter ("This land through time").
11. **Names**: every other form of the name, with its language and who used it.
12. **In the library**: pages of the books that name this record, with links to the scans, marked as automatic.
13. **Sources**, **how to cite this page**, identifiers (Wikidata, Pleiades, GeoNames, accession number).
14. **Kept by islam.museum**: for records that islam.museum owns, a notice and a link to the record there.

### 4d. Room view: television, projector and kiosk

Every story, door and walk has a presentation address (`…/show/`): full-screen slides that snap as the visitor
scrolls, so the keys of a keyboard or a remote work without scripts. Scripts add left and right, a progress line,
timed advance for a kiosk and a bright-room switch. Any other page can be read in Room view: a switch in the header
enlarges the type, hides the side column and keeps a safe area of 5% at each edge.

In Room view the header is the same on every page: the mark, a link to the search page and the two switches, then
the seven halls, then the line "where and when". A visitor with a remote control (four arrows, Enter and Back)
reaches every hall and the search from every page. In the search box the arrows left and right move in the text;
the arrow up or down, or Escape, leaves the box. An open list of the line "where and when" stays on the screen
above the line of the keys, and Back closes it (`site/scripts/room.js`, `site/styles/room.css`; the browser check
walks this way on a record page).

## 5. Scope decisions that shape the content

### 5a. The chapters

Twenty-one chapters (`schema/periods.json` is the truth; the dates there come from PeriodO and from the Wikidata
entities of the states, each read back with its label). The working list:

1. The first people (from Jebel Irhoud)  2. Herders, farmers and rock art  3. Phoenician and Punic shores
4. The kingdom of Mauretania  5. Roman Tingitana  6. After Rome: Vandals, Byzantines and Amazigh kingdoms
7. The Arab conquest and the great revolt  8. The Idrisids and the first emirates  9. Between Cordoba and Cairo: the
Zenata emirates  10. The Almoravids  11. The Almohads  12. The Marinids  13. The Wattasids and the Portuguese coast
14. The Saadians  15. Zawiyas, corsairs and the first 'Alawis  16. Moulay Ismail and his successors  17. From Sidi
Mohammed ben Abdallah to Isly  18. The nineteenth-century crises  19. The protectorates  20. Independence and the reign of Hassan II  21. Morocco today

Chapter boundaries overlap where history did. Moroccan Jewish history, Amazigh history, the Andalusi and the
sub-Saharan strands run through every chapter and also have their own pages under People and Stories.

### 5b. What gets a page

- **Every place that can be put on the map gets a page.** A village with coordinates has a page with its names, its
  commune, province, region and land, its neighbours and the line of every chapter. A village that the sources give
  no position is a row on the page of its commune and is found by the search.
- **Mosques and schools of Wikidata's bulk imports** (about 27,000 and 7,800 items) get no page each. Mosques are
  listed on the page of their place by their Arabic names. This can be reversed class by class.
- **People, objects, monuments, events, works and groups** get a page only above the floor (T6).
- **Records that islam.museum owns** appear with a notice and a link to the full record. They are copied in by a
  tool and never edited here.

### 5c. The fourteen lands

A land is a natural and historical region, not an administrative one. Every province belongs to one land
(`schema/lands.json`); the page of a land says where its edges are soft.

| Family (colour) | Lands |
|---|---|
| The northern shore (cobalt) | The Strait and the Jbala; the Rif |
| The ocean shore (turquoise) | The Gharb and the Sebou; Tamesna and the Chaouia (Rabat to Casablanca); Doukkala, Abda and the Haha coast |
| The plains of the capitals (aubergine) | Fez, Meknes and the Saïs; the Tadla and the Haouz of Marrakesh |
| The mountains (cedar green) | The Middle Atlas; the High Atlas |
| The south (honey) | The Souss and the Anti-Atlas; the Draa; the Tafilalt and the Ziz; the Sahara from the Oued Noun to the Oued Eddahab |
| The east (madder red) | The Moulouya, the eastern steppe and Figuig |

### 5d. Western Sahara (founder, 25 December 2026)

Its history is told in full. Three positions are shown as labelled, dated and sourced perspectives with no verdict:
Morocco's, the Polisario Front's, and the record of the United Nations. In practice:

- **Maps start from terrain and settlements.** The locator map and the atlas show coast, relief, rivers and places,
  and no political line by default. A boundary can be switched on in the atlas; each line carries its source and its
  date in the legend.
- **The mark of the land is the coast and the mountains,** not a silhouette of a state.
- **A place in Western Sahara** carries a standing note that names the territory, the UN's listing since 1963, the
  administration by Morocco and the claim of the Polisario Front, each with its source, and links to the
  perspectives page.
- **Administrative units** are named as what they are: regions and provinces of Morocco's administrative division of
  2015, with the note where they lie in Western Sahara.

### 5e. Language

English only in version 1 (founder, 25 December 2026). Arabic, Tifinagh, Hebrew and Latin appear as the forms of
names and terms, always as tagged text. The strings of the interface live in `site/strings/en.json`, and no template
holds an English sentence of its own, so another language is a second strings file and a second content folder.

### 5f. Qur'an text, depictions, human remains, AI illustrations

- **No Qur'an text is printed.** Verses are cited by number and linked to islam.museum's reader.
- **No picture of a prophet or a Companion**, historical art included: the object is described and linked.
- **Human remains** (Jebel Irhoud, Taforalt, burials) stand behind a notice and a blurred preview that the visitor
  chooses to open; they get no preview card.
- **AI illustrations.** This session has no image model. The museum's own drawings are made by code from the cited
  sources: plans of a medina, a ksar and an agadir, the section of a khettara, the maps. Each is labelled "Drawn for
  this museum by an AI model, from the sources named" and is never a portrait.
