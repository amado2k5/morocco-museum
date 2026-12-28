# The review of the pictures: what is hidden, what is left out, what must be deleted

State: 28 December 2026. The rules are in `13-media.md`, section 3. The lists that the tools read are
`schema/media-review/<source>.json` (pictures) and `schema/ties.json`, `out` (objects). When one of them changes, this
page changes with it. A hidden picture has no record, no file in a pack and no preview card; its object keeps its page
and its facts, and the page says that the museum holds the picture back, and why. A picture without a line gets no record at all.

## 1. Hidden: the object has its page, the picture is not shown (17)

All are of the Metropolitan Museum of Art (Met). The number is the number of the object there.

| Picture | Page of the object | What it shows | Why it is hidden |
|---|---|---|---|
| Met 31753 | `/object/dagger-jambiya-with-sheath-19th-century/` | A curved dagger with a panel of Arabic writing in gold on the blade, and its sheath. | For a reader of Arabic: the holder's record does not say what the writing on the blade is. |
| Met 141592 | `/object/necklace-probably-19th-century-2/` | A wire necklace with pendants of stone and metal, small bells and small stamped plates. | For a reader of Arabic: the small plates may carry writing, the photograph is too small to say, and the holder's record says nothing of it. |
| Met 408413 | `/object/morocco-from-the-natives-in-costume-series-n16-for-allen-and-ginter/` | A printed card: a bearded man in a white cloak, a yellow coat and red shoes, with a pistol; the name of the cigarette maker. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 408469 | `/object/morocco-from-the-natives-in-costume-series-n16-teofani-issue-for-allen/` | A printed card with no words on it: a bearded man in a white cloak, a yellow coat and red shoes, with a pistol. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 420411 | `/object/morocco-from-worlds-smokers-series-n33-for-allen-and-ginter-cigarettes/` | A printed card with the word Morocco: a bearded man in a red cap and a yellow cloak, who smokes a long pipe. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 423127 | `/object/morocco-2-1-2-dirhem-from-the-series-coins-of-all-nations-n72-variation/` | A printed card: a cartoon of a girl in a thin veil who holds a large coin. | A caricature that demeans a people: shown only inside an account that says what it is. |
| Met 446880 | `/object/tile-14th-century/` | A tile with large dark letters or parts of letters on white, with leaf ornament. | For a reader of Arabic: a loose tile whose whole subject is the writing, and the holder's record does not say what it is. |
| Met 453659 | `/object/panel-of-four-calligraphic-tiles/` | Four tiles in a row with one line of large Arabic writing in relief. | For a reader of Arabic: loose tiles whose whole subject is the writing; the holder's record says that it is Arabic calligraphy and not what it says. |
| Met 721990 | `/object/moorish-woman-of-tangier-from-types-of-nationalities-n240-issued-by/` | A printed card: the head and shoulders of a woman in a red head cloth with large earrings. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 753824 | `/object/sudden-showers-in-march-in-morocco-from-news-of-the-day/` | A French newspaper cartoon of 1860: a man in a turban holds a torn umbrella against a rain of cannon balls, with a caricature of an attendant behind him. | A caricature that demeans a people: shown only inside an account that says what it is. |
| Met 764830 | `/object/man-morocco/` | A studio photograph of a seated man in a white cloak and a small turban, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764831 | `/object/man-morocco-1850s-80s/` | A studio photograph of a standing man with a long gun, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764832 | `/object/young-man-morocco/` | A studio photograph of a young man in a hooded cloak, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764833 | `/object/caid-morocco/` | A studio photograph of a man in a white hooded cloak, from the side, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764834 | `/object/woman-tetouan-morocco/` | A studio photograph of a veiled woman in a wide straw hat, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764835 | `/object/woman-tangier-morocco/` | A studio photograph of a veiled woman, nineteenth century, with a line in English by hand below. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764836 | `/object/woman-tetouan-morocco-1850s-80s/` | A studio photograph of a veiled woman in a wide straw hat, seen from the front, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |

**What opens them again.** An account that says what the picture is stands on its page or around it: 408413, 408469, 420411,
423127, 721990, 753824 and 764830 to 764836. The four pictures with writing are in the next part.

**For a reader of Arabic (4).** Writing on a building, on a tile panel in its place or on a coin is shown. A loose object is shown
when its holder says what the writing is. Of these four the holder does not say it, so a person who reads Arabic looks at them. They stand
under `waits` in `schema/media-review/met.json`; the tools refuse any line but `hide` until that row says who read the writing, when,
and what it is:

- Met 31753, the dagger: the panel in gold on the blade.
- Met 141592, the necklace with small plates: are the marks on the plates writing? The photograph of the holder is too small to say.
- Met 446880, one tile, and Met 453659, four tiles in a row: what is written on them?

Met 141591, the collar with worn coins, was opened by this rule on 26 December 2026: any writing there is on coins.

## 2. Shown behind the notice for human remains (1)

| Picture | Page | Why |
|---|---|---|
| Wikimedia Commons 59703169 | `/monument/jebel-irhoud/` | A reconstruction of a skull. No preview card and no thumbnail. |

## 3. Left out: no object and no picture (5)

| Object | Why | Where the reason stands |
|---|---|---|
| Met 788077, "Sir Joseph Banks and the Emperor of Morocco" | The "Emperor" is an insect; nothing in the picture is of Morocco. | `schema/ties.json`, `out` |
| Met 441373, "Girl in a Courtyard, Algiers (formerly Courtyard in Tangier)" | The title of today places the courtyard in Algiers; Tangier is the title that the holder gave up. | `schema/ties.json`, `out` |
| Met 336046, "Saada, the Wife of Abraham Ben-Chimol, and Préciada, One of Their Daughters" | The title names no place that a source identifies. | `schema/gaps.json`, `left` |
| Met 141587 and 141590, two necklaces | The holder's culture ("Moroccan", with no place) is doubted in review; they wait for a specialist. | `schema/ties.json`, `out`; `schema/gaps.json`, `left` |

The other objects of the harvest that have no tie to Morocco are counted by the tool and not listed here.

## 4. Looked at again under the rule on people, and shown

The rule hides a demeaning caricature, a staged "type" photograph, a printed card of a series of "types", nations or
"natives in costume", and a caption with a slur. The cards of such series are hidden now: Met 408413 and 408469 ("Natives in
Costume"), 721990 ("Types of Nationalities") and 420411 ("World's Smokers", one smoker for each nation). These are shown;
one word in the review list hides a picture.

- Met 407271: a card of the series "Flags of All Nations". It shows a flag and a town, and no person.
- Met 420529: a card of the series of the world's sovereigns. It shows a ruler by his office, not a people by a type.
- Met 719986: a playing card, the knave of clubs, from the "Court Game of Geography". It is the nearest to the rule.
- Met 336668, 337389 and 399798: three prints of people in Tangier and Mogador, by their titles.

The two manuscripts of the Qur'an, Met 453165 and 454664, are shown with their pages of ornament. The alternative text
describes the ornament, and neither page holds a word of the text.

## 5. Wikimedia Commons · 28 December 2026

The two sets contain 18 candidates. The review accepted 8 as lead pictures and set aside 10. Every image has a separate review. The permanent index gives each accepted picture a card.

| Page | Picture | What it shows |
|---|---|---|
| `/monument/cape-spartel-lighthouse/` | media/commons-155425079 | Two palm trees frame the lighthouse tower at Cape Spartel. |
| `/person/hassan-ii-of-morocco/` | media/commons-115160241 | A black-and-white photograph of Hassan II in a suit and dark tie, smiling in front of shelves of books. |
| `/person/juba-ii/` | media/commons-2381088 | A marble portrait head of Juba II with short curls and a damaged nose against a reddish ground. |

| Picture | Why it is held back |
|---|---|
| media/commons-142890596 | The record for foundouk lbbata needs a page of its own before the photograph can appear there. |
| media/commons-142890607 | The photograph reproduces the Fondouk Tazi information panel, including its text and three photographs. The file page credits the photographer alone. |
| media/commons-153166254 | The title and description use a spelling the record does not give. The picture shows a figure in a modern museum display. |
| media/commons-15705117 | The modern drawing uses a name absent from the record. The file provides no source for the likeness. |
| media/commons-49774718 | The record for al hoceima port needs a page of its own before the photograph can appear there. |
| media/commons-59669270 | The photograph of the tomb grille carries CC BY-SA 4.0. The architecture has separate Public domain and PDM notices omitted from the sidecar. |
| media/commons-69860764 | The record for ettedgui synagogue needs a page of its own before the photograph can appear there. |
| media/commons-88902883 | The record for id aissa needs a page of its own before the photograph can appear there. |
| media/commons-90417198 | The name on the print differs from the record. Its category would give the portrait to the dynasty rather than the person. |
| media/commons-91122636 | The record for foundouk kettanine needs a page of its own before the photograph can appear there. |

The first pair of packs holds eight image files and three cards. The next pair covers the five buildings and harbours that now have accounts of their own. None of the rejected pictures has a file in the index.

### Nine views chosen from the existing collections

On 28 December 2026 the museum checked the file pages, credits and licences of nine photographs against the harvest. It inspected each picture at up to 1,500 pixels. These are individual choices from collections that await their own review. Each picture belongs to one record. The three medinas and three kasbahs now have a picture each.

| Page | Picture | What it shows |
|---|---|---|
| `/place/medina-of-fez/` | media/commons-53952153 | A painted canopy projects over a narrow passage, with blue and white tiles beside a door on the right. |
| `/place/medina-of-marrakech/` | media/commons-92360436 | Palm trees rise above flat rooftops and a small domed building. |
| `/place/medina-of-essaouira/` | media/commons-40607996 | A blue double door with a carved surround stands beside an open arch. |
| `/place/kasbah-of-the-udayas/` | media/commons-8452951 | The walls of the kasbah overlook a cemetery beside the ocean. |
| `/monument/kasbah-of-chefchaouen/` | media/commons-24519410 | Sunlight falls across the upper part of a square tower surrounded by trees. |
| `/monument/kasbah-of-agadir/` | media/commons-4194291 | A line of battlements follows a bare slope to a second wall on the right. |
| `/place/ait-benhaddou/` | media/commons-6737338 | Earthen buildings rise on a hill above fields and trees. |
| `/monument/zawiya-of-muhammad-ben-sliman-al-jazuli/` | media/commons-90398581 | A band of Arabic writing runs above a horseshoe arch beside a tiled recess under a wooden roof. |
| `/place/mellah-of-fez/` | media/commons-3774720 | A house beside a tree has a metal-railed balcony and a tall arched window with wooden shutters. |

### Seven more views of the doors

The museum checked these seven photographs on 28 December 2026. The file pages name the places, and each view has a separate review.

| Page | Picture | What it shows |
|---|---|---|
| `/place/mellah/` | media/commons-57529734 | A succession of arches spans a narrow street between tall walls. |
| `/monument/ibn-danan-synagogue/` | media/commons-94799345 | An iron grille frames the synagogue ark, with French and Hebrew writing on the velvet in front. |
| `/monument/saadian-tombs/` | media/commons-973104 | A bird perches on the tiled roof above a recessed arch in a red wall. |
| `/monument/mausoleum-of-mohammed-v/` | media/commons-153933390 | Three arches stand below the green roof of a white building at the top of a flight of steps. |
| `/place/ksar-of-taourirt/` | media/commons-130161247 | Rows of small windows run across the decorated earthen walls. |
| `/place/ksar-abbar/` | media/commons-106449612 | Two square towers flank an arched entrance in a long earthen wall. |
| `/monument/funduq-al-najjariyyin/` | media/commons-24416907 | A wooden gallery with rows of arches and carved panels overlooks the courtyard. |
| `/monument/souqs-of-marrakech/` | media/commons-137630469 | A dark wooden door stands beneath a scalloped arch with a band of Arabic writing and patterned tiles. |

## 6. Files to delete before the first upload

The 50 files that this section named (the cards of the coins that were taken out, and the files of the first 14 hidden
pictures) are deleted: none remain on 26 December 2026.

Later on that day four more pictures were hidden and two necklaces left. Their 21 files are deleted as well: none remain.
