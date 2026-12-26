# The review of the pictures: what is hidden, what is left out, what must be deleted

State: 26 December 2026. The rules are in `13-media.md`, section 3. The lists that the tools read are
`schema/media-review/<source>.json` (pictures) and `schema/ties.json`, `out` (objects). When one of them changes, this
page changes with it. A hidden picture has no record, no file in a pack and no preview card; its object keeps its page
and its facts, and the page says that the museum holds the picture back, and why. A picture without a line gets no record at all.

## 1. Hidden: the object has its page, the picture is not shown (18)

All are of the Metropolitan Museum of Art (Met). The number is the number of the object there.

| Picture | Page of the object | What it shows | Why it is hidden |
|---|---|---|---|
| Met 31753 | `/object/dagger-jambiya-with-sheath-19th-century/` | A curved dagger with a panel of Arabic writing in gold on the blade, and its sheath. | Writing not yet read by a person who reads Arabic. |
| Met 141591 | `/object/necklace-probably-19th-century/` | A collar of small silver tubes with a fringe of pendants and worn coins. | Writing not yet read by a person who reads Arabic: the worn coins may carry some. |
| Met 141592 | `/object/necklace-probably-19th-century-2/` | A wire necklace with pendants of stone and metal, small bells and small stamped plates. | Writing not yet read by a person who reads Arabic: the small plates may carry some. |
| Met 408413 | `/object/morocco-from-the-natives-in-costume-series-n16-for-allen-and-ginter/` | A printed card: a bearded man in a white cloak, a yellow coat and red shoes, with a pistol; the name of the cigarette maker. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 408469 | `/object/morocco-from-the-natives-in-costume-series-n16-teofani-issue-for-allen/` | A printed card with no words on it: a bearded man in a white cloak, a yellow coat and red shoes, with a pistol. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 420411 | `/object/morocco-from-worlds-smokers-series-n33-for-allen-and-ginter-cigarettes/` | A printed card with the word Morocco: a bearded man in a red cap and a yellow cloak, who smokes a long pipe. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 423127 | `/object/morocco-2-1-2-dirhem-from-the-series-coins-of-all-nations-n72-variation/` | A printed card: a cartoon of a girl in a thin veil who holds a large coin of the year 1299 of the Hijra. | A caricature that demeans a people: shown only inside an account that says what it is; the Arabic writing on the coin is not yet read either. |
| Met 446880 | `/object/tile-14th-century/` | A tile with large dark letters or parts of letters on white, with leaf ornament. | Writing not yet read by a person who reads Arabic. |
| Met 453659 | `/object/panel-of-four-calligraphic-tiles/` | Four tiles in a row with one line of large Arabic writing in relief. | Writing not yet read by a person who reads Arabic. |
| Met 721990 | `/object/moorish-woman-of-tangier-from-types-of-nationalities-n240-issued-by/` | A printed card: the head and shoulders of a woman in a red head cloth with large earrings. | A printed card that shows a person as the type of a people, without a name: shown only inside an account that says what it is. |
| Met 753824 | `/object/sudden-showers-in-march-in-morocco-from-news-of-the-day/` | A French newspaper cartoon of 1860: a man in a turban holds a torn umbrella against a rain of cannon balls, with a caricature of an attendant behind him. | A caricature that demeans a people: shown only inside an account that says what it is. |
| Met 764830 | `/object/man-morocco/` | A studio photograph of a seated man in a white cloak and a small turban, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764831 | `/object/man-morocco-1850s-80s/` | A studio photograph of a standing man with a long gun, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764832 | `/object/young-man-morocco/` | A studio photograph of a young man in a hooded cloak, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764833 | `/object/caid-morocco/` | A studio photograph of a man in a white hooded cloak, from the side, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764834 | `/object/woman-tetouan-morocco/` | A studio photograph of a veiled woman in a wide straw hat, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764835 | `/object/woman-tangier-morocco/` | A studio photograph of a veiled woman, nineteenth century, with a line in English by hand below. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764836 | `/object/woman-tetouan-morocco-1850s-80s/` | A studio photograph of a veiled woman in a wide straw hat, seen from the front, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |

**What opens them again.** A person who reads Arabic reads the writing: 31753, 141591, 141592, 423127, 446880, 453659.
An account that says what the picture is stands on its page or around it: 408413, 408469, 420411, 423127, 721990, 753824 and 764830 to
764836. The card 423127 needs both.

**What is not certain.** On 141591 (worn coins) and 141592 (small stamped plates) the photographs of the holder are too
small to say whether the marks are writing. They wait to be safe.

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

## 5. Files to delete before the first upload

The 50 files that this section named (the cards of the coins that were taken out, and the files of the first 14 hidden
pictures) are deleted: none remain on 26 December 2026.

Later on that day four more pictures were hidden and two necklaces left. Their 21 files still lie in the work folder, below
`/Volumes/morocco-build/work/media/`. No pack and no line of the index holds one of them.

```
met/141587-400.avif
met/141587-486.avif
met/141590-400.avif
met/141590-626.avif
met/408413-1582.avif
met/408413-400.avif
met/408413-960.avif
met/408469-1654.avif
met/408469-400.avif
met/408469-960.avif
met/420411-1631.avif
met/420411-400.avif
met/420411-960.avif
met/721990-400.avif
met/721990-493.avif
share/met/141587.jpg
share/met/141590.jpg
share/met/408413.jpg
share/met/408469.jpg
share/met/420411.jpg
share/met/721990.jpg
```

After the deletion, run `npm run check` with the work folder: `reviewed` then names no file.
