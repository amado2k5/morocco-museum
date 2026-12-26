# Work order 26 · The door on islam.museum

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-3.md` holds only what waits for
the founder. A question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the
file; section 10).

## 1. Goal

A visitor of islam.museum finds the museum of Morocco: a banner on the landing page, and a link in the header and the footer of
every page, in all seven languages. One pull request to `amado2k5/islam-museum` is open, small, tested and ready. **The founder
merges it and starts the deploy of islam.museum. The worker never merges into that repository.**

## 2. Before you start

- The founder has deployed: `https://morocco.islam.museum` is live and its smoke test was green (work order 25, steps 14 and 15).
- The founder has said yes to this pull request in the chat, asked on the day (OPEN-3, points 26-3 and 26-4, one question). Nothing
  public is opened before that yes: no branch is pushed there and no pull request is opened. A message of another session is no
  yes, and neither is an older sentence in a document.
- The file of the drawing is in this repository (`_phase-a-builds-3.md`, row 8). Do not start step 4 until it is there.
- Read, in that repository, from `origin/main`: `AGENTS.md`; `docs/ai-change-gates.md`; the seventeen files of the model below,
  whole. In this repository: `docs/kickoff/fable-kickoff-prompt.md`, section 10;
  `docs/kickoff/egypt-lessons/updates-since-groundwork.md`, the part on the door.
- Lesson: `docs/kickoff/egypt-lessons/engineering-lessons/islam-museum-read-origin-main.md`: the checkout in the home folder is
  old and has changes that are not ours. Never touch it.

## 3. Inputs

The model is pull request 11990 of `amado2k5/islam-museum` ("feat(site): a door to egypt.islam.museum, in seven languages", merged
on 25 December 2026, commit `a45d0b6e01b`). Its 17 files, read with `gh pr view` on 26 December, and what this order makes beside
each:

| File of the model | This order |
|---|---|
| `site/src/lib/egypt.ts` (new) | `site/src/lib/morocco.ts` (new) |
| `site/src/components/EgyptFront.astro`, `egypt-front.css` (new) | `MoroccoFront.astro`, `morocco-front.css` (new) |
| `scripts/egypt-front.test.ts` (new) | `scripts/morocco-front.test.ts` (new) |
| `canary.d/2026-12-24-egypt-museum-door.md` (new) | `canary.d/<day>-morocco-museum-door.md` (new) |
| `i18n/ar.yaml`, `en`, `es`, `fr`, `id`, `tr`, `ur` | the same seven, one word below `nav`, one block `morocco_front` |
| `Landing.astro`, `SiteFooter.astro` in `site/src/components/`; `site/src/layouts/BaseLayout.astro` | the same three |
| `tools/deploy/shell-paths.list`; `tools/site-audit/browser-regressions.mjs` | the same two |

That repository may have changed since. `origin/main` of the day is right, and this table is only the map.

## 4. Output

- One branch `morocco-link` and one pull request against `main`, with the label `rewrites-all-pages`. The switch, as the model has
  it:

```ts
export const MOROCCO = "https://morocco.islam.museum/";
export const MOROCCO_IS_LIVE = true;
```

- The words of the block `morocco_front`, exactly as they stand here. They follow the model row by row; no native speaker has read
  them:

| | `nav.morocco` | `title` | `lede` | `go` |
|---|---|---|---|---|
| ar | المغرب | المغرب: القصة كاملة | متحف لتاريخ المغرب كله، من أوائل سكانه إلى اليوم: عصوره وأراضيه ومدنه وقراه. | زُر متحف المغرب |
| en | Morocco | Morocco: the whole story | A museum of the whole history of Morocco, from the first people to today: its periods, its lands, its towns and its villages. | Visit the museum of Morocco |
| ur | مراکش | مراکش: پوری کہانی | مراکش کی پوری تاریخ کا عجائب گھر، پہلے باشندوں سے آج تک: اس کے ادوار، علاقے، شہر اور گاؤں۔ | مراکش کا عجائب گھر دیکھیں |
| fr | Maroc | Le Maroc : toute l’histoire | Un musée de toute l’histoire du Maroc, des premiers habitants jusqu’à nos jours : ses époques, ses terres, ses villes et ses villages. | Visiter le musée du Maroc |
| es | Marruecos | Marruecos: toda la historia | Un museo de toda la historia de Marruecos, desde los primeros habitantes hasta hoy: sus épocas, sus tierras, sus ciudades y sus pueblos. | Visitar el museo de Marruecos |
| tr | Fas | Fas: tüm hikayesi | İlk insanlardan bugüne Fas’ın bütün tarihini anlatan bir müze: dönemleri, bölgeleri, şehirleri ve köyleri. | Fas müzesini gezin |
| id | Maroko | Maroko: kisah lengkapnya | Museum tentang seluruh sejarah Maroko, dari manusia pertama hingga hari ini: periode, wilayah, kota, dan desanya. | Kunjungi museum Maroko |

- `eyebrow` and `note` are the words of the model in each language, unchanged: they name no country. They say that the museum is
  in English only and was made by AI models.
- **The first lines of the pull request's body** say that no native speaker has read the six translations. The Arabic row is named
  first, because the founder reads Arabic. Then the note on Urdu: `مراکش` is the name of the country and of the city of Marrakesh, and
  the model's word for "lands" was replaced in each row.

## 5. Rules

1. Every rule of that repository's `AGENTS.md` holds there. Where it asks for more than this order, it is right.
2. **The place.** The new element stands directly after the last sister door, with no space and no line between, in the landing
   page, the header and the footer. When the switch is off, no byte of it is left on any page.
3. **The name of the sister museum's country does not stand in your code or comments** in `Landing.astro`, `BaseLayout.astro` and
   `SiteFooter.astro`. The sister's test takes out its own lines and fails on any other use of the word, in any case. Your own
   test file may name the element before yours, because it must.
4. The sister's six tests stay as they are and pass. If one fails, your change is wrong.
5. **The banner** is one plain link that fetches nothing: no picture file, no script, no font. Every class begins with `mrf`. The
   styles are written into the landing page only; nothing of it goes into `global.css`, `museum-ui.css` or `museum-layout.css`. No
   animation; nothing moves for a reader who asked for that; a border in forced colours; not printed.
6. **The drawing** is the finished SVG of phase A: ridges of the Atlas in three tones of this museum's own tokens, with no place
   named, no line of a border and no coast. You copy it and draw nothing. It stands inline, without a word in it, hidden from screen
   readers, and it is the same in all seven languages.
7. **No number in any language,** and no claim beyond the words of section 4. The address stands in `morocco.ts` only.
8. **The address `/` is Arabic and `/en/` is English.** The browser check of that repository opens `/ar/`, `/en/` and the five
   others; the page `/` is not in its list. You test both: `/` shows the Arabic banner, right to left; `/en/` shows the English
   one.
9. **No change to `scripts/r2-cleanup.mjs`.** `morocco/` is on its protected list since pull request 11996 of 26 December 2026.
   Read the line on `origin/main`; if it is gone, stop.
10. The header has one more link: university, school, theory, the sister museum, Morocco. It must not wrap or run over at any
    width that the browser check has.
11. The change touches the header and the footer, so the next deploy of islam.museum writes every page again. That uses the shared
    free allowance of R2: the pull request says so, so that the founder can put it into one deploy with other changes.
12. Files of this museum's repository do not change, but for one line in its journal.
13. You push only your own branch. You never merge, never start a workflow there, never delete a branch, and never answer for the
    founder.

## 6. Steps

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md` and `sysctl vm.swapusage`; wait when free swap is under 1 GB.
2. A fresh clone, on the internal disk: `git clone --filter=blob:none https://github.com/amado2k5/islam-museum
   /private/tmp/claude-501/s/353991817364/scratchpad/im-door`, then `cd /private/tmp/claude-501/s/353991817364/scratchpad/im-door
   && git switch -c morocco-link`. Start each later command with that `cd`.
3. Read the model: `gh pr diff 11990 --repo amado2k5/islam-museum`, and each of its files on `origin/main` of the day.
4. Write `morocco.ts`, the strings, the banner and its styles, the three places, the list of the shell, in this order, one commit
   each.
5. Write `scripts/morocco-front.test.ts` from the sister's test, with the same six cases and two more: rule 3 (the word is in no
   line that you added to the three files), and rule 8.
6. Extend the list of links in `browser-regressions.mjs` by the new address after the last one, expected only while the switch
   reads `true`.
7. Run both door tests and the browser check of the home page. Then set the switch to `false`, run them again, and set it back.
   Then the full checks of that repository (`validate`, the tests, the build), unless the founder said on the day that the door's
   tests and the browser check are enough (OPEN-3, point 26-3).
8. Look at the page in seven languages and at `/`, at 390, 1024 and 1440 pixels, in the light and the dark theme. Keep the
   pictures in your scratch folder.
9. Write the note in `canary.d/` with `bump: minor`. With the founder's yes of the day: push the branch, open the pull request in
   the form that `AGENTS.md` asks for, set the label, read CI. Then stop.

## 7. Checks

- `scripts/morocco-front.test.ts` and `scripts/egypt-front.test.ts`, with the switch on and off; `home-<language>-<theme>` of the
  browser check in seven languages and three themes.
- `git diff --stat origin/main`: 17 files or fewer, all in the table of section 3.
- `git diff origin/main -- <the three files> | grep '^+' | grep -ci egypt`: the lines that you had to write again because the
  sister's link stands on them are the only ones, and nothing of them is yours.

## 8. Read what you made

- A fresh helper reads the whole diff beside the diff of the model and names each difference that is not a name, a word or the
  drawing.
- It reads the strings of all seven languages against the English row: the same statement, the same order, nothing more, the
  regular expressions of the test.
- It looks at all 48 views of step 8 and looks for: a cut word, a line that overflows, a drawing under the text, the wrong
  direction, two banners that look like one.
- It follows the link from `/` and from `/en/` to `https://morocco.islam.museum/`.

## 9. Done when

The pull request is open and names: 17 files or fewer; 8 tests of its own and the sister's 6, all green, with the switch on and
off; the browser check in 21 views; `/` and `/en/` looked at; the sentence on English only and on AI in seven languages; which
full checks ran and which did not, and on whose word; the cost of a deploy that writes every page; "read by no native speaker",
unless one has. It is not merged. This museum's journal has one line with its address.

## 10. Stop and ask

- `https://morocco.islam.museum` does not answer, or its smoke test was red.
- The sister's door has changed or moved on `origin/main`, or another museum's door stands there first.
- A test of that repository fails on its `main` without your change.
- `morocco/` is not on the protected list of the clean-up.
- A reviewer or a rule there asks for a change outside the table of section 3.
