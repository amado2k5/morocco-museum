# 03 · Design system

Written 26 December 2026, before the build. It follows `02-concept-and-journeys.md`. The truth of every value is the
code (`site/styles/tokens.css`, `site/config/site.json`); when the build changes a value, this document changes in the
same pull request. Every colour pair is tested by the check `contrast`, and every layout by the check `browser`.

## 1. The idea behind the look

Three materials of Morocco carry the look, and none is used as decoration.

- **Limewash and night.** The light theme is **Limewash**: the warm white of a whitewashed wall, with ink. The dark
  theme is **Night**: the blue-black of the sky over the south, where the lights of the villages are the map. Both
  are complete and equally designed. The site follows the visitor's system setting, and a switch in the header
  changes it.
- **The glazes of the tilework.** Cut tile mosaic uses few colours: white, black, cobalt blue, turquoise, copper
  green, honey yellow, a red-brown and an aubergine. Here each colour has one meaning: it names a family of lands
  (`02`, section 5c). A colour never stands alone: the name of the land is always written beside it.
- **The geometry of the tile.** One shape, the square and the square turned by 45°, which together make the
  eight-pointed star. It is the mark of the museum, the plan of the eight doors, the bullet of a list and the frame
  of a number. Nothing else is ornamented. Lines are 1 or 2 px, corners are square.

What the look avoids: arches and lanterns as clip art, a red and green flag palette, textures that imitate paper or
plaster, and any picture that the museum does not hold with a licence.

## 2. Colour tokens

Each colour is a plain value in each theme, so the theme switch works in a browser without `light-dark()`
(decision D13). `site/styles/tokens.css` holds the set of Limewash once and the set of Night twice (by the device,
by the switch); the check `contrast` keeps the two sets of Night the same.

| Token | Limewash | Night | Use |
|---|---|---|---|
| `--bg` | `#f7f3ea` | `#0f1420` | page |
| `--bg-raised` | `#fffdf8` | `#171d2c` | cards, the name plate |
| `--bg-sunken` | `#ece5d6` | `#0a0e17` | wells, the map sea |
| `--text` | `#1d1b18` | `#ece6d8` | reading text |
| `--text-muted` | `#5a544a` | `#a9a595` | labels, captions |
| `--heading` | `#14263d` | `#f4efe2` | headings |
| `--link` | `#1a4e8a` | `#8fb8f0` | links |
| `--link-hover` | `#0f3566` | `#bdd5f7` | links under the pointer |
| `--line` | `#d9cfbb` | `#2a3246` | hair lines |
| `--line-strong` | `#7a705d` | `#6f7a94` | borders of controls (3:1 against the page) |
| `--focus` | `#b0531f` | `#ffb454` | the focus ring, 3 px, never removed |
| `--q-north` | `#1f4f9a` | `#7fa8ee` | the northern shore (cobalt) |
| `--q-ocean` | `#0f6b70` | `#5cc7c4` | the ocean shore (turquoise) |
| `--q-capitals` | `#6a2f5b` | `#d39ac8` | the plains of the capitals (aubergine) |
| `--q-mountains` | `#2c6a45` | `#7fc797` | the mountains (cedar green) |
| `--q-south` | `#8a5a00` | `#e8c36a` | the south (honey) |
| `--q-east` | `#a03a22` | `#f09a7e` | the east (madder red) |
| `--ok`, `--warn` | `#2c6a45`, `#8a5a00` | `#7fc797`, `#e8c36a` | notices |

Rules:

- Text on `--bg`, `--bg-raised` and `--bg-sunken` meets 4.5:1 (7:1 for reading text). A quarter colour used as text
  meets 4.5:1 on all three grounds; used as a fill it carries text in `--bg` and meets 4.5:1.
- Colour is never the only sign. A quarter has its colour, its name and its own tile shape in the legend.
- Forced-colours mode (Windows high contrast) is supported: borders instead of fills, system colours.
- Bright-room switch of Room view: the Limewash theme with `--text` at pure black and lines doubled.

## 3. Type

All faces are open (SIL Open Font License), self-hosted, cut into subsets by script, with fingerprinted names. The
choice below is the plan; the fonts tool tests the coverage of every character the museum uses, and a face that
fails is replaced before the first page is built (`decisions.md` records the result).

| Role | Face | Why |
|---|---|---|
| Reading text and headings | **Source Serif 4** (variable, with optical sizes) | Clear on phone screens, a calm book face; covers the Latin letters with dots and macrons of Arabic transliteration and the letters ɛ, ɣ of Amazigh Latin |
| Interface, labels, data | **Source Sans 3** (variable) | The partner of the serif; narrow enough for dense lists |
| Arabic | **Noto Naskh Arabic** for names inside text; a Maghribi display face on the name plate if an open one passes the test, else the same Naskh | Names are read, not admired: clarity first |
| Tifinagh | **Noto Sans Tifinagh** | The open face with the full block U+2D30 to U+2D7F, in the IRCAM style |
| Hebrew | **Noto Serif Hebrew** | For the Hebrew forms of names in Moroccan Jewish history |

**Scale.** Seven fluid steps (`--t--1` to `--t-5`) with `clamp()`, 17 px reading text on a phone and 19 px on a
desk. Arabic is set 1.15 times and Tifinagh 1.05 times the size of the Latin beside it, so the three scripts look
the same size. Line length is 36 em at most.

**Three scripts on one page without clutter.**

- **The name plate** holds the three forms once: the English name as the heading; under it one line with the Arabic
  form and the Tifinagh form, each followed by its Latin form in muted text. A form that no source gives is absent;
  nothing is made up.
- **Running text is English.** A term of Arabic or Tamazight is given in Latin letters in italics at its first use in
  a section, and links to its topic page, where the script forms stand.
- **Every other name** (French, Spanish, Latin, Punic, Hebrew, older spellings) is in the section "Names", in a
  table: the form, its language, who used it and the source.
- **Markup.** Every Arabic or Hebrew string is `<bdi lang="ar" dir="rtl">` (or `he`); every Tifinagh string is
  `<bdi lang="zgh" dir="ltr">`. A parenthesis that touches Arabic text is isolated with U+2066 and U+2069, as
  islam.museum does. Numbers and dates stay outside the isolate. The check `scripts` tests all of this.
- **Latin forms.** For Tifinagh the museum computes the Latin form by the letter table of IRCAM and says so. For
  Arabic the Latin form is the one a source gives (the English or French label); the museum does not guess vowels.

**The head, final.** The `<head>` of every page has these lines, in this order, and no others that every page shares. A
change of the head is a decision (`decisions.md`), because it rewrites every page of the bucket. A new file name of one of
the preloaded fonts is such a change too, because the name stands in the head.

| Line | Content |
|---|---|
| `charset`, `viewport` | UTF-8; the width of the device, zoom open |
| `title`, `description` | The title of the page and of the museum; one sentence of at most 300 characters |
| `canonical` | One link to the page's own address. The pages 404 and 410 have `robots: noindex` in its place |
| `color-scheme` | `light dark` |
| `theme-color`, twice | `--bg` of Limewash and of Night, each with its `prefers-color-scheme`, read from `tokens.css` at build. `theme.js` gives both lines the colour of the theme that the visitor chose |
| `preload` of the text faces | Source Sans 3 and Source Serif 4, Latin, on every page |
| `preload` of Noto Naskh Arabic, of Noto Sans Tifinagh | Only where the title block (the first `<header>` of `<main>`) holds a word in that script |
| `site.css`, `theme.js` | The one style sheet, and the script that sets the theme before the first paint |
| `icon`, `apple-touch-icon` | `/favicon.svg`, `/apple-touch-icon.png` |
| `search`, `sitemap` | `/opensearch.xml` (the browser can search the museum), `/sitemap.xml` |
| `og:*`, `twitter:card` | Site, type, title, description, address; the picture with its size and its words. The picture is a JPEG of 1200 × 630: the card of the page's lead picture, or the museum's own card where there is none, where it is held back, where it shows human remains, and on every page with the care notice (D36; `17-perspectives.md`, section 7) |

After these come the lines of one family of pages (JSON-LD, a style sheet of its own). The museum has no feed, so no line
names one. Each face has `font-display: swap`, and the two Latin faces have a stand-in with the same measures
(`fonts.css`), so no line of Latin moves. The measures of an Arabic or a Tifinagh letter on the visitor's device are not
known; there the page keeps a line for each form (D46, D74), and the browser check measures the movement.

## 4. Space and shape

- Spacing steps `--s-1` to `--s-10` (0.25 to 8 rem). The gutter is `clamp(1rem, 4vw, 4rem)`.
- **The tile** (`.tile`): a square of 0.7 em turned by 45° in the colour of a quarter. It is the bullet of the land
  on a name plate, the point on a map and the tick of a chapter.
- **The star**: two squares, one turned by 45°. It frames the number of a chapter and is the mark in the header.
- Cards have a 1 px line and no shadow. A picture has no rounded corners. Controls are at least 44 × 44 px.

## 5. Layouts by screen

Each layout is designed; none is a stretched copy of another. Queries use width **and** height, because a phone held
sideways is wide and low (lesson `measure-the-screen-that-people-hold-sideways`).

| Screen | Size tested | Layout |
|---|---|---|
| Phone, upright | 320 × 568, 360 × 780, 390 × 844, 430 × 932 | One column. Header of one row: mark, search, menu. The "where and when" line is one tappable row under the header. Maps are a picture until the visitor asks for the moving map |
| Phone, sideways | 740 × 360, 844 × 390, 932 × 430 | Header of one compact row. Text and picture side by side. The heading of the page is above the fold |
| Tablet | 768 × 1024, 1024 × 768 | Two columns: the account, and a side column with the map, the Turns strip and the facts |
| Laptop and desktop | 1366 × 768, 1440 × 900, 1920 × 1080 | Three zones: the account at reading width, the side column, and the halls in the header. The Turns show all chapters in one row |
| Large desktop | 2560 × 1440 | The same, with wider margins; text never grows beyond 36 em |
| Television | 1920 × 1080 and 3840 × 2160 at a distance, Room view | Type 1.5 times; a safe area of 5%; focus moves with the arrow keys; no hover is needed |
| Projector | 1280 × 720 and 1920 × 1080, bright room | Room view with the bright-room switch; slides for stories, doors and walks |

Print: one column, black on white, links written out, the map as a picture, the sources at the end.

## 6. Motion

Little, and never needed to understand a page. The Turns light their three marks in order (rose, sat, reached) when
they enter the screen; a map point pulses once. Everything stops under `prefers-reduced-motion`. No parallax, no
autoplay, no moving background.

## 7. Components

| Component | What it is |
|---|---|
| Header | The mark (star and name), the seven halls, search, the theme switch, Room view |
| Where-and-when line | Land (tile and name) · chapter (number and name) · earlier / later |
| Name plate | English name; Arabic and Tifinagh forms with their Latin forms; the one-line description; kind and dates |
| Find field | The field of "Find your place", with its list of answers; a plain form that leads to the lists without scripts |
| Turns strip | The procession of small maps, one a chapter: rose, sat, reached. The maps stand in a grid that wraps (cells of at least 7.75rem), so every chapter is on the screen at every width and nothing scrolls sideways. A list of chapters without styles |
| Locator map | An inline picture of the coast and the mountains with one point; no script and no political line |
| Picture frame | The picture with fixed room before it loads, its caption, credit, licence and links to the holder and the file |
| Veil | The notice and the blurred preview for human remains; opens by choice |
| Facts list | "At a glance": term, value, source marker |
| Account | The prose, its numbered notes, and the line that names the model and the day |
| Perspectives card | Positions side by side, each with its holder, its date and its source; "The museum gives no verdict" |
| Territory note | The standing note of a place in Western Sahara |
| This land through time | The table of chapters for a place: who held the land, in one line each, with the link to the crossing page |
| Connections | Related records in groups, as cards with a tile and a date |
| Names table | Every form of the name: form, language, used by, source |
| In the library | Automatic matches in the books, marked as automatic, with links to the scans |
| Sources and "How to cite" | The numbered sources of the page and a ready citation |
| Door plan | The labelled drawing of a door, made by code, with its label as an AI drawing |
| Rosette | The eight doors as the eight points of the star, each a link; on a wide screen a grid of three by three round the star, on a phone a list of two columns; a list without styles |
| Footer | The legal family, the open data, the sister museums |

## 8. Key screens

- **Home.** The title in three scripts. The Find field. Then the rosette of the eight doors, the Turns, the tile
  map of the fourteen lands, "Far from home" (objects by the city that keeps them), "This day", the stories, and the
  ways in for a child, a teacher and a traveller. The map of the land with every place as a point of light comes
  with the atlas (Set 8); until then the tile map stands in its place.
- **A place.** Where-and-when line, name plate, locator map, the chain commune → province → region → land, the
  facts, the account where one is written, "This land through time", what is here (monuments, people, objects that
  left), the villages of a commune, the names table, the library, the sources.
- **A chapter.** Its small map large: rose, sat, reached. The long account. The rulers in order. The lands in this
  chapter. What was built, made and written. Earlier and later.
- **A door.** The drawing with its labels. The account. The same door in each chapter. Every example on a map and in
  a list by land. Its words. Its people and objects. "Show it on a big screen".
- **An object.** The picture. Made in → kept in, as two points. The facts. The account. The place it came from.
- **The atlas.** Terrain first. Filters by class (no filter by chapter in version 1, `07-maps.md`, section 5). Boundaries off by default, each with source and date.
- **Search.** One field; names first, then passages of text; the province beside every place.

## 9. Accessibility rules that shape the design

- WCAG 2.2 AA. One `h1`, headings in order, landmarks, a skip link, visible focus, targets of 44 px.
- Every page is complete without scripts. Scripts add the search answers, the moving map and the connections.
- Every picture has alt text; a decorative thumbnail beside its own link has an empty alt.
- `lang` and `dir` on every string of another language; transliteration always beside a script.
- Room is kept for every picture and every part that a script fills, so the page does not jump (layout shift 0.1 or
  less on a slow network, target T15).
- The accessibility statement says what was tested, how, and what was not.
