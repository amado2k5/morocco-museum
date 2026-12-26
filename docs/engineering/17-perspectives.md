# 17 · Perspectives, the voice and the care notice

How the museum shows a matter on which parties hold positions that exclude each other, and the three checks that
guard its own voice. The rules for the writer stand in [the editorial frames](../editorial/frames.md): frame 2 (the
card), frame 4 (the care notice) and section 6 (the word lists). This document says what the code does.

## Status

**In the repository now**: the reader of the data, the part of the record page, the kind of story, the three checks and
their tests. **Not yet**: no card is written, no record has the flag `contested` or `care`, and no tool of the ingest
sets one of these two flags.

## 1. The files

| File | What it is |
|---|---|
| `content/en/<class>/<slug>.views.json` | The cards of the page `/<class>/<slug>/`. The shape is that of frame 2 |
| `content/en/<class>/<slug>.views.cites.json` | What the citation checker found, written by `tools/cite/verify.py` |
| `site/lib/views.ts` | The types, the reader `cardsOf(id)` and the rules of the data `viewsFaults()` |
| `site/templates/perspectives.ts` | The card, for the record page, the story and the show |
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
under the others, and a phone has one column. The card uses the present tokens and adds no colour.

Each view is a passage of its own in the text search, with the holder in its heading.

The pages of the classes `period`, `land`, `door` and `media` have their own templates and show no card. The check
refuses a file of cards there.

## 3. The story of the kind `perspectives`

The story is two files: `content/en/story/<slug>.md`, with the front part and an opening, and
`content/en/story/<slug>.views.json`. It has no `##` parts: its body is its cards. The page shows the opening, the list
of questions and the cards. In the show each card is one slide. When a card is taller than the screen, the script of the
show divides it as it divides every tall slide.

## 4. The citations of a card

Each text `says` counts as one paragraph. `tools/cite/markers.ts` and `tools/cite/citelib.py` find the same markers;
`tests/cite/vectors.json` holds the case that both must pass. The command is that of an account:

    python3 tools/cite/verify.py content/en/<class>/<slug>.views.json

## 5. The check `perspectives`

- Two or more views, each with label, holder, kind, date and text. An unknown field is an error.
- Each text has a citation and at most one quoted phrase, of fewer than 15 words. This holds for the record too.
- The longest view has at most 1.5 times the words of the shortest. Markers do not count, and the record does not count.
- With the order `parties` the views follow the alphabet of their holders. A leading "The" does not count. With the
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
picture with a flag. The picture itself stays on the page.

The check fails when an account holds a word of the list `care` and the record has not the flag. A word in quotation
marks counts too, because the page tells of it. When the site is built, the check reads the pages of the flagged
records: the notice, its place, and the preview card.

## 8. Tests

`tests/perspectives.test.ts`, `tests/voice.test.ts` and `tests/care.test.ts`. The matter of the fixtures is invented: two
towns that both claim one well. The browser check reads the built site and cannot build a page from a fixture, so no
page with a card is on its list yet. Add the page of the first real card to `tools/check/browser.ts`.
