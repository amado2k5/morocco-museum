# 15 · The stories

A story is one text file. The build makes two pages of it: the page to read, `/story/<slug>/`, and the show, `/story/<slug>/show/`,
the same story as slides that fill a screen. This document says what the code does today.

## 1. The files

| File | Role |
|---|---|
| `content/en/story/<slug>.md`, with `<slug>.cites.json` | the story and its citations |
| [`site/lib/story.ts`](../../site/lib/story.ts) | reads the file, and stops the build at a fault |
| [`site/templates/story.ts`](../../site/templates/story.ts) | the two pages |
| [`site/scripts/show.js`](../../site/scripts/show.js), [`site/styles/story.css`](../../site/styles/story.css) | the show; only story pages load them |

The museum has one story on 26 December 2026, `western-sahara-perspectives`. `npm run check:launch` asks for 20.

## 2. The form of a file

- The front part has `title`, `kind` and `line`, and `care` where the story tells of violence, famine or the like. `line` is one
  sentence for the lists, the search and the first slide.
- The text before the first heading is the opening. It must be there.
- Each heading of the second level starts one part. One part is one slide.
- A line that starts with two colons is a directive. It belongs to a part and has an empty line before and after it.

| Directive | What it gives |
|---|---|
| `:: picture media/<id>` | the picture of the part |
| `:: place place/<id>` | where the part is: a place or a monument |
| `:: period period/<id>` | the chapter that the part speaks of |
| `:: see <id>, <id>` | records to go on to |
| `:: view <label>` | one labelled account of a matter that is told in more than one way |
| `:: end` | ends the last account; the text after it stands below the accounts |

## 3. The rules

The build stops with the file and the line when one of these is broken.

- A part has 120 words at most (`PART_WORDS`) and an account 90 (`VIEW_WORDS`), so that a slide is one screen.
- A part with accounts has two or more. A part has text or accounts.
- A directive is one of the table, stands in a part, and stands once where it names a picture, a place or a period.
- Every record and picture that a story names is in the museum.
- A story has no heading of the first level: the title stands in the front part.

## 4. The kinds

The kinds are in `schema/kinds.json`: `exhibit`, `tour`, `walk`, `long-view`, `perspectives`.

- **A long view** follows one subject through all ages. Each part names its chapter; the parts follow the order of time; it names 12
  chapters or more; and no chapter has more than a quarter of the parts. The two numbers are in `site/config/site.json`, `long_view`.
- **Perspectives** has no parts. Its body is the cards of `<slug>.views.json` (`17-perspectives.md`).
- **A walk** is a story whose parts are stops. The first line under each heading is `at: <id>`, a place or a monument, and an empty line follows; the
  build stops at a stop without it. A last paragraph that ends with a question mark is the question of the stop. A stop without a
  picture of its own shows the lead picture of its record (D74, item 7). The museum has no walk yet; `tests/fixtures/story/trial-walk.txt` is
  the example of the tests, and work order 19 writes the first.

## 5. The page to read

The opening, the parts with their pictures, places and accounts, the care notice where there is one, and the sources. "What you saw"
lists the stops of a story with three places or more, each with its land. The records of a story are its links: the story is an edge of each of them.

## 6. The show

- It works without the script: the slides snap as the visitor scrolls, so the down key, the space bar and a remote control move on.
- The script adds the left and right keys, the count, the line of progress, the switch between the two themes, and the run by itself.
- A slide that is taller than the screen gets smaller text, in four steps at most and in three on a desk screen. What still does not
  fit goes on to a slide of its own. On a phone the visitor scrolls.
- The button starts the run by itself: a slide every 20 seconds. `?auto=<seconds>` starts it at once, with 5 to 600 seconds, for a
  screen in a room. Any key or touch stops it. It does not start by itself for a visitor who asks for less motion.

## 7. Tests

`tests/story.test.ts`. The texts of a story pass the checks of every account too: `cites`, `voice`, `quran`, `honorifics`, `care`,
`claims`.
