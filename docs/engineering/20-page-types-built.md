# 20 · The page types: what is built

Each row is a part of a page, the file that makes it, and a real page that shows it today. "Fixture" means that the museum has
no record of that kind yet: the part is built and tested on an invented example, and appears by itself with the first record. The browser check looks at a road, a net of roads, a walk with its show, the show of a door and a
place in Western Sahara, which `tools/check/trial-pages.ts` makes in memory.
The reasons are in `decisions.md`, D74.

## Halls and lists

| Part | Code | Example |
|---|---|---|
| People and Library as halls with lists by profession, family, faith, script, language and century | `site/templates/hall-lists.ts`, `halls.ts` | `/people/`, `/people/profession/scholar/`, `/library/`, `/library/scripts/`, `/library/sources/language/ar/`, `/library/sources/century/19/` |
| The collection by chapter, kind and letter, 48 on a page | `site/templates/collection.ts`, `lists.ts` | `/collection/all/`, `/collection/all/chapter/marinids/` |
| The holders | `site/templates/collection.ts` | `/collection/holders/` |
| An introduction with sources on a list | `site/lib/intros.ts`, `content/en/list/` | fixture |
| The table of records by class and century | `site/templates/about.ts`, `site/lib/claims.ts` (`begun`) | `/about/data/` |

## Places, lands and chapters

| Part | Code | Example |
|---|---|---|
| Neighbours, and "Here" by kind | `site/lib/neighbours.ts`, `site/templates/place-parts.ts` | `/place/fez/` |
| Villages and douars of a commune, each row with an anchor for the search | `place-parts.ts`, `site/lib/villages.ts`, `derived/villages/` | `/place/ternata/` |
| "What to see": the list and the map, also alone on paper | `place-parts.ts`, `locator.ts` | `/place/fez-prefecture/#see`, `/land/fez-meknes-sais/#see` |
| Protected sites of a province; the roads of al-Thurayya; the mark of an epicentre | `place-parts.ts`, `site/lib/derived.ts`, `site/lib/locator.ts` | fixture |
| Elections and referendums. `derived/elections.json` is written by hand in phase B, from a page that was read: `about` says so in the file, and each row has `date`, `vote`, `source` (an id), `loc` (the place in it) and `says` (the source's own words). The check `sources` refuses a row without them | `axes.ts` (`electionsSection`), `site/lib/derived.ts` | fixture |
| How to cite a chapter | `site/templates/axes.ts` | `/period/marinids/` |
| Deep time on one scale | `site/templates/deep.ts` | `/time/deep/` |
| The Turn of a chapter without one leading power | `axes.ts`, `site/lib/turns.ts` | fixture |

## Doors, roads and stories

| Part | Code | Example |
|---|---|---|
| The map of the examples of a door | `site/templates/doors.ts`, `locator.ts` (`dotsMap`) | `/door/medina/` |
| "The word" of a door | `doors.ts` | `/door/mellah/` |
| People, objects and works of a door; the show of a door (from three examples with a picture) | `doors.ts`, `story.ts` (`showShell`) | fixture |
| The stops of a road with distances and a map; the stretches of a net of roads | `site/templates/route.ts` | fixture |
| The walk: stops with `at:`, the picture of the place, the question, "What you saw" | `site/lib/story.ts`, `site/templates/story.ts` | fixture: `tests/fixtures/story/trial-walk.txt` |
| The opening of a story cut into slides by the build | `site/lib/card-slides.ts` | `/story/western-sahara-perspectives/show/` |

## For writers, and for the door on islam.museum

| Part | Code | Example |
|---|---|---|
| The token `{{fact:population}}` in an account | `site/lib/prose.ts` (`fillFacts`) | fixture |
| The care notice of a land and of a door | `tools/ingest/base.ts`, `tools/ingest/lib/fixes.ts` | fixture |
| A holder "As reported by …" in the order of a card | `site/lib/views.ts` (`holderKey`) | fixture |
| Two translated words, and the sentence on communes | `content/en/pages/method.md` | `/about/method/` |
| The drawing of the banner | `docs/engineering/art/door-banner.svg` | the file; no page shows it |
