# The review of the pictures: what is hidden, what is left out, what must be deleted

State: 26 December 2026. The rules are in `13-media.md`, section 3. The lists that the tools read are
`schema/media-review/<source>.json` (pictures) and `schema/ties.json`, `out` (objects). When one of them changes, this
page changes with it. A hidden picture has no record, no file in a pack and no preview card; its object keeps its page
and its facts.

## 1. Hidden: the object has its page, the picture is not shown (14)

All are of the Metropolitan Museum of Art (Met). The number is the number of the object there.

| Picture | Page of the object | What it shows | Why it is hidden |
|---|---|---|---|
| Met 31753 | `/object/dagger-jambiya-with-sheath-19th-century/` | A curved dagger with a panel of Arabic writing in gold on the blade, and its sheath. | Writing not yet read by a person who reads Arabic. |
| Met 141591 | `/object/necklace-probably-19th-century/` | A collar of small silver tubes with a fringe of pendants and worn coins. | Writing not yet read by a person who reads Arabic: the worn coins may carry some. |
| Met 141592 | `/object/necklace-probably-19th-century-2/` | A wire necklace with pendants of stone and metal, small bells and small stamped plates. | Writing not yet read by a person who reads Arabic: the small plates may carry some. |
| Met 423127 | `/object/morocco-2-1-2-dirhem-from-the-series-coins-of-all-nations-n72-variation/` | A printed card: a cartoon of a girl in a thin veil who holds a large coin of the year 1299 of the Hijra. | A caricature that demeans a people: shown only inside an account that says what it is; the Arabic writing on the coin is not yet read either. |
| Met 446880 | `/object/tile-14th-century/` | A tile with large dark letters or parts of letters on white, with leaf ornament. | Writing not yet read by a person who reads Arabic. |
| Met 453659 | `/object/panel-of-four-calligraphic-tiles/` | Four tiles in a row with one line of large Arabic writing in relief. | Writing not yet read by a person who reads Arabic. |
| Met 753824 | `/object/sudden-showers-in-march-in-morocco-from-news-of-the-day/` | A French newspaper cartoon of 1860: a man in a turban holds a torn umbrella against a rain of cannon balls, with a caricature of an attendant behind him. | A caricature that demeans a people: shown only inside an account that says what it is. |
| Met 764830 | `/object/man-morocco/` | A studio photograph of a seated man in a white cloak and a small turban, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764831 | `/object/man-morocco-1850s-80s/` | A studio photograph of a standing man with a long gun, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764832 | `/object/young-man-morocco/` | A studio photograph of a young man in a hooded cloak, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764833 | `/object/caid-morocco/` | A studio photograph of a man in a white hooded cloak, from the side, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764834 | `/object/woman-tetouan-morocco/` | A studio photograph of a veiled woman in a wide straw hat, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764835 | `/object/woman-tangier-morocco/` | A studio photograph of a veiled woman, nineteenth century, with a line in English by hand below. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |
| Met 764836 | `/object/woman-tetouan-morocco-1850s-80s/` | A studio photograph of a veiled woman in a wide straw hat, seen from the front, nineteenth century. | A staged photograph of a person as a type, without a name: shown only inside an account that says what it is. |

**What opens them again.** A person who reads Arabic reads the writing: 31753, 141591, 141592, 423127, 446880, 453659.
An account that says what the picture is stands on its page or around it: 423127, 753824 and 764830 to 764836. The card
423127 needs both.

**What is not certain.** On 141591 (worn coins) and 141592 (small stamped plates) the photographs of the holder are too
small to say whether the marks are writing. They wait to be safe.

## 2. Shown behind the notice for human remains (1)

| Picture | Page | Why |
|---|---|---|
| Wikimedia Commons 59703169 | `/monument/jebel-irhoud/` | A reconstruction of a skull. No preview card and no thumbnail. |

## 3. Left out: no object and no picture (3)

| Object | Why | Where the reason stands |
|---|---|---|
| Met 788077, "Sir Joseph Banks and the Emperor of Morocco" | The "Emperor" is an insect; nothing in the picture is of Morocco. | `schema/ties.json`, `out` |
| Met 441373, "Girl in a Courtyard, Algiers (formerly Courtyard in Tangier)" | The title of today places the courtyard in Algiers; Tangier is the title that the holder gave up. | `schema/ties.json`, `out` |
| Met 336046, "Saada, the Wife of Abraham Ben-Chimol, and Préciada, One of Their Daughters" | The title names no place that a source identifies. | `schema/gaps.json`, `left` |

The other objects of the harvest that have no tie to Morocco are counted by the tool and not listed here.

## 4. Looked at again under the rule on people, and shown

The rule hides a demeaning caricature, a staged "type" photograph and a caption with a slur. These are drawn or printed,
are no caricature, and have no slur in the caption. The founder can decide otherwise; one word in the review list hides
a picture.

- Met 408413 and 408469: cigarette cards of the series "Natives in Costume".
- Met 721990: a cigarette card of the series "Types of Nationalities", with the caption "Moorish".
- Met 420411, 420529 and 719986: a smoker, a sultan drawn by the imagination of the maker, and a playing card.
- Met 336668, 337389 and 399798: three prints of people in Tangier and Mogador, by their titles.

The two manuscripts of the Qur'an, Met 453165 and 454664, are shown with their pages of ornament. The alternative text
describes the ornament, and neither page holds a word of the text.

## 5. Files to delete before the first upload

They lie in the work folder, below `/Volumes/morocco-build/work/media/`. No pack and no line of the index
holds one of them: the packs were read for them on 26 December 2026. They are deleted so that no later run can take them up.

**Leftover files of the coins that were taken out (D63).** The folder `ans/` is gone already. Its preview cards are still
there: the whole folder `share/ans/` (10 files).

```
share/ans/0000-999-17080-obv.jpg
share/ans/0000-999-17080-rev.jpg
share/ans/1917-215-2692-obv.jpg
share/ans/1917-215-2692-rev.jpg
share/ans/1944-100-39725-obv.jpg
share/ans/1944-100-39725-rev.jpg
share/ans/1969-222-1284-obv.jpg
share/ans/1969-222-1284-rev.jpg
share/ans/1983-32-1-obv.jpg
share/ans/1983-32-1-rev.jpg
```

**Files of the hidden pictures, `met/` (31 files).**

```
met/141591-400.avif
met/141591-728.avif
met/141592-400.avif
met/141592-657.avif
met/423127-1512.avif
met/423127-400.avif
met/423127-960.avif
met/753824-1920.avif
met/753824-400.avif
met/753824-960.avif
met/764830-1920.avif
met/764830-400.avif
met/764830-960.avif
met/764831-1920.avif
met/764831-400.avif
met/764831-960.avif
met/764832-1920.avif
met/764832-400.avif
met/764832-960.avif
met/764833-1920.avif
met/764833-400.avif
met/764833-960.avif
met/764834-1920.avif
met/764834-400.avif
met/764834-960.avif
met/764835-1920.avif
met/764835-400.avif
met/764835-960.avif
met/764836-1920.avif
met/764836-400.avif
met/764836-960.avif
```

**Preview cards of the hidden pictures, `share/met/` (9 files).**

```
share/met/423127.jpg
share/met/753824.jpg
share/met/764830.jpg
share/met/764831.jpg
share/met/764832.jpg
share/met/764833.jpg
share/met/764834.jpg
share/met/764835.jpg
share/met/764836.jpg
```

The files of 31753, 446880 and 453659 were deleted on the day when they were hidden. After the deletion, run
`node tools/media/pack.ts` and `node tools/media/pack.ts --family share` once more, and `npm run check` with the work
folder: `reviewed` then names no file.
