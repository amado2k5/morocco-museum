# 17 · Perspectives, the voice and the care notice

How the museum shows a matter on which parties hold positions that exclude each other, and the three checks that
guard its own voice. The rules for the writer stand in [the editorial frames](../editorial/frames.md): frame 2 (the
card), frame 4 (the care notice) and section 6 (the word lists). This document says what the code does.

## Status

**In the repository now**: the reader of the data, the part of the record page, the kind of story with its show, the
three checks and their tests, one story with two cards (`content/en/story/western-sahara-perspectives.md`), one record
page with a card (`/state/idrisid-dynasty/`), and the flag `care`, which the ingest sets. **Not yet**: no tool of the
ingest sets the flag `contested`.

## 1. The files

| File | What it is |
|---|---|
| `content/en/<class>/<slug>.views.json` | The cards of the page `/<class>/<slug>/`. The shape is that of frame 2 |
| `content/en/<class>/<slug>.views.cites.json` | What the citation checker found, written by `tools/cite/verify.py` |
| `site/lib/views.ts` | The types, the reader `cardsOf(id)` and the rules of the data `viewsFaults()` |
| `site/templates/perspectives.ts` | The card, for the record page, the story and the show |
| `site/lib/card-slides.ts` | The rules that cut a card into slides of the show, with their three numbers |
| `site/styles/perspectives.css` | Its styles. Only a page with a card links the file |
| `site/lib/care.ts` | The care notice and the rules of its flag |
| `schema/voice.json` | The two word lists |
| `schema/flags.json` | The flag `care` with its kinds |
| `tools/check/perspectives.ts`, `voice.ts`, `care.ts` | The three checks |

A file that breaks a rule of the data stops the build, with the name of the file and the rule.

## 2. The card on a record page

The part "Perspectives" stands after the account. The order in the HTML is the order for the reader:

1. the heading of the part, and one line that says which model wrote the cards and when;
2. for each card: the matter as a heading, and the line that names the order;
3. each view as an `article`: label, holder and date, text, "In its own words", sources;
4. the record, across the full width;
5. the last line: "The museum gives no verdict. How this card was made." It leads to `/about/method/#perspectives`.

The line about the model stands before the cards, because frame 2 says that nothing follows a card. The numbers of the
citations are the numbers of the list of sources of the page. The columns have equal width; a view without room goes
under the others, and a phone has one column. Each link of the list of sources under a view is 24 px high or more, so a
finger can hit it (WCAG 2.2, 2.5.8). The card uses the present tokens and adds no colour.

Each view is a passage of its own in the text search, with the holder in its heading.

The pages of the classes `period`, `land`, `door` and `media` have their own templates and show no card. The check
refuses a file of cards there.

## 3. The story of the kind `perspectives`

The story is two files: `content/en/story/<slug>.md`, with the front part and an opening, and
`content/en/story/<slug>.views.json`. It has no `##` parts: its body is its cards. The page shows the opening, the list
of questions and the cards.

In the show a card is a run of slides, in this order:

1. **The question** as the heading, the names of the holders in the order of the card, and what follows. This slide has
   the id `p-<id>`, so the links to a card lead to it.
2. **The positions.** Two positions stand side by side on one slide when the longest has at most 200 words. If not, or
   when there are more than two, each has a slide of its own with the line "Position 1 of 2". All are treated the same.
3. **The record**, on as many slides as it needs. A cut stands only at the end of a sentence that has its citation, and
   a slide has at most 150 words. The heading of a later slide says "(continued, 2 of 4)". The last slide of the card
   has the fixed last line.

A slide of a card has no list of sources. The numbers of the notes lead to the slides "Sources" at the end of the show:
ten sources on each, and the last one also has the address of the story and the lines about who wrote it.

The rules read words, so the build needs no browser. The numbers were measured on 26 December 2026 with the text made
longer until it no longer fitted, at the four sizes of the browser check for a show (1920 × 1080, 1280 × 720, 1366 × 768,
1024 × 768). The smallest result was at 1280 × 720: two positions of 225 words each at 15 px, and 150 words of a record
at 29 px without smaller type. At 1024 × 768 positions of 245 words still fitted, at 13.6 px. The longest passage of the present
record without a citation inside has 150 words. A longer one stops the build: the writer cites nearer to the statement.

`slideCount()` gives the number of the slides that are built. On a screen where a slide is still too tall, the script of
the show divides it, and the counter shows the slides as they then stand. The long opening of the page on Western Sahara
is divided so on every screen of the check: that adds one slide, or two at 1280 × 720.

## 4. The citations of a card

Each text `says` counts as one paragraph. `tools/cite/markers.ts` and `tools/cite/citelib.py` find the same markers;
`tests/cite/vectors.json` holds the case that both must pass. The command is that of an account:

    python3 tools/cite/verify.py content/en/<class>/<slug>.views.json

## 5. The check `perspectives`

- Two or more views, each with label, holder, kind, date and text. An unknown field is an error.
- Each text has a citation and at most one quoted phrase, of fewer than 15 words. This holds for the record too.
- The longest view has at most 1.5 times the words of the shortest. Markers do not count, and the record does not count.
- With the order `parties` the views follow the alphabet of their holders. A leading "The" does not count, and a holder "As reported by …" stands under the name after those words. With the
  order `faith` no program can judge the order: the reviewer reads it.
- The question uses none of the terms of a view.
- No word of the list `never` stands in the question, in the record or in the account of the same page.
- Every record with the flag `contested` has a card, or its page links to a story that has one. The link stands in the
  account, in the standing note on Western Sahara, or in "Appears in" because the story names the record.

## 6. The check `voice`

It reads `content/en/**/*.md` and the values of `site/strings/en.json` against the list `never`. It leaves out quotation
marks, italics, the views of a story, markers, addresses, code and comments. It never reads `docs/`.

- A quotation ends with its paragraph. Where a paragraph has an odd number of straight marks, they hide nothing.
- Every text in italics counts as a title. The reviewer sees to it that emphasis does not hide a word.
- Words of time are read in accounts only: not in the strings, and not in `content/en/pages/`.
- "Still" counts before a list of verbs and before words that end like a verb. The pattern is a guess: it can miss a verb.

## 7. The care notice and the check `care`

The record has the flag `care`, and `x.care` lists the kinds: `violence`, `slavery`, `famine`, `epidemic`,
`earthquake`. A story names them in its front part: `care: violence, famine`. The page shows one line for each kind
before the account. The preview card is that of the museum and not a picture of the record: the same road as for a
picture with a flag. The picture itself stays on the page. The same holds for every record under a caution (`underCaution`
in `tools/media/lib/published.ts`): a contested matter, and a place whose page carries a standing note.

The ingest gives a record its kinds: an event has them from its type (`careOfEvent`), and a record of any class has them
from a row `care` in `schema/record-fixes.json` (`withCare`; `wikidata.ts` for its classes, `places.ts` for places). The
row begins with the Wikidata id. A chapter has none, so its row begins with the id of the record
(`period/morocco-today`); `base.ts` reads those rows (`withCareById`) and stops when one names no chapter. The
front part of an account names them too: `care: violence, famine`. So a writer adds the line to the account and the row to
the table, and runs the ingest tool of the class.

The check fails when the front part of an account names a kind that its record has not, and when the record has a kind
that the front part does not name (`agreeProblems`). The order does not count. A record without an account can have the
flag alone. The check also fails when an account or a card (`*.views.json`) holds a word of the list
`care` and the record has not the kind of that word, whatever other kinds it has. Words that are too common to ask for the
notice are not on the list, and the reviewer looks for them: killed, murdered, poisoned, sickness, a captive, a concubine. A word in quotation
marks counts too, because the page tells of it. When the site is built, the check reads the pages of the flagged
records: the notice, its place, and the preview card.

## 8. Tests

`tests/perspectives.test.ts`, `tests/voice.test.ts` and `tests/care.test.ts`. The matter of the fixtures is invented: two
towns that both claim one well. One test reads the cards on Western Sahara and holds the show to them word for word. The
browser check takes the first story of the sitemap and every show, so the page on Western Sahara and its show are on its list.
