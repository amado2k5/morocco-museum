# 13 · Media: pictures, their review, derivatives, cards and packs

State: 26 December 2026. The media tools of the sister museum are back and hold this museum's own rules (decision
D71). The museum holds pictures only: no film, no sound and no 3D model.

## 1. The road of a picture

| Step | Command | What it does |
|---|---|---|
| 1 | `node tools/media/probe.ts met` | reads the pixel size of every harvested file of a source into `$MUSEUM_WORK/media-work/probe.jsonl`; `--only commons/59703169` reads single files |
| 2 | a person looks at each harvested file and writes its line in `schema/media-review/<source>.json` | section 3; the ingest tool names every picture that has no line |
| 3 | the ingest tool of the holder (`05-ingest.md`, section 6) | writes the media records, only of pictures with a line `ok` or `veil`; the line is the alternative text |
| 4 | `node tools/media/derive.ts` | makes the AVIF files in `$MUSEUM_WORK/media/` |
| 5 | `node tools/media/pack.ts` | writes the packs of the pictures and their index |
| 6 | `node tools/media/share.ts $MUSEUM_WORK/media-packs` | makes the preview cards, only of pictures with a line `ok`; a card is made again when its picture has changed (`media-work/share-from.jsonl`) |
| 7 | `node tools/media/pack.ts --family share` | packs the cards |
| 8 | `npm run check` | `licences`, `reviewed`, `images`, `weight` |

Steps 1 to 4 need the harvest drive. Originals, derivatives, cards and packs are never in git. The index is:
`derived/media/packs.json` and `derived/media/files-*.jsonl`. Commit the records, the review and the index together.

The files of a picture that the review hides stay in the work folder until somebody deletes them, and the check
`reviewed` names them when it can see the folder. The pack tool never packs them.

## 2. The media record

One record for each picture file of a kept object (`media/<source>-<number>`). It has the class of the licence (`cc0`),
the credit, the page of the holder, the address of the file, the width and height of the original, the widths that were
made, and `x.sha256`. The licence, the hash and the day come from the line of the file in the harvest manifest. A file
without a line gets no record. The sentence of the line decides the class: it is open only when the whole of it is the name or the
address of one open licence, or a signed row of `schema/licence-statements.json` (`19-source-shapes.md`, section 6, point 3). A
picture with "no known copyright restrictions" is never copied.

## 3. The review

`schema/media-review/<source>.json` holds, beside the lists `looked`, `flag`, `clear` and `drop`, one line for each
picture:

```json
{ "id": "media/met-447786", "shows": "A long silk sash in red, brown and gold with interlaced ornament.", "say": "ok" }
```

- `shows` says what a person saw. It is the alternative text of the picture on every page, so it stands alone: never
  "another copy" or "the same card".
- `say` is `ok`, `veil` or `hide`; the last two need `why`.
- `veil`: human remains. The picture stands behind the notice (section 4).
- `hide`: the picture gets no record and no file in a pack. The object keeps its page, and the
  page says that the museum holds the picture back, and why (`why`, in plain words).
- A picture without a line gets no record and enters no pack. The ingest tool prints its id.

The tie line of an object is the holder's statement in the holder's words with its doubt; the museum adds no certainty (D71).

The check `reviewed` fails when a published picture of such a set has no line, when a line has no picture, and when a
card exists for a picture whose line is not `ok`.

**What is never shown:** a figure of a prophet or a Companion; a living private person in a private setting. No text of the
Qur'an is typed anywhere, not even one that the holder's record quotes. A picture that may show one of these
stops the work for that picture, and the person who looked says so.

**Arabic writing** (work order 12, rules 4 and 5). The rule is about what the museum types, not about what a photograph shows.

- Writing on a building, a gate, a tile panel in its place or a coin is shown. The alternative text says "Arabic writing" and no more.
- An object or a manuscript is shown when its holder's record says what the writing is, and the reading is quoted as the holder's.
  A Qur'an manuscript is shown when the holder says that it is one; the alternative text describes the script and the ornament.
- A loose leaf, or an object on which the writing is the whole subject, stays `hide` when the holder does not say what it is.
- The museum never transcribes or translates writing from a picture itself.

**What waits for an account** (work order 12, rule 6): a person or a group shown as a "type". That is a costume study, a card of a
series of nationalities, a studio photograph of an unnamed sitter, or a caricature; and also a picture whose caption in the source uses a
slur. It is `hide` until an account on the page frames it and says what it is. The review lists each. In doubt, `hide`.

The pictures of the Metropolitan Museum were looked at under the older rules. Work order 12, rule 17, looks at them again.

`picture-review.md` lists every picture that is hidden or left out, with the reason, and the files to delete.

## 4. Human remains

The proof is `/monument/jebel-irhoud/`, with one picture of Wikimedia Commons (a reconstruction of a skull).

- The page shows the notice first, with a blurred preview 64 pixels wide (`-veil.avif`). The sharp picture is not in
  the page: a link leads to it, and the script puts the picture in its place when the visitor opens the notice.
- No preview card, no thumbnail in a list or in the search, no place at the head of a hall. The page is shared with the
  card of the museum.
- The picture is attached by the record itself (`img` in `schema/listed-monuments.json`), because the picture linker
  never lets such a picture lead.

## 5. Sizes

The sizes are those that the sister museum measured. AVIF at quality 60, at widths of 400, 960 and 1,920 pixels and
never larger than the original; a card is a JPEG of 1200 × 630 with the whole picture on a dark ground. Measured on the
first pictures: half of the files at 400 pixels are under 15 KB, at 960 under 80 KB, at 1,920
under 320 KB. The largest file at 960 is 353 KB. A typical object page stays inside target T16 (300 KB on a
first visit); the 5 pictures above 230 KB at 960 pixels can pass it on a large screen.

## 6. The first run (26 December 2026)

111 pictures: 110 of the Metropolitan Museum of Art and 1 of Wikimedia Commons. 128 pictures of the Met have a line:
110 are `ok` and 18 are hidden (`picture-review.md`). 110 cards.

Six of the 128 objects are here by the word of the Met for their culture alone (tie `e`, `05-ingest.md`, section 6).

## 7. The publisher

The publisher of the media writes below `morocco/` only, and a guard test proves it on the index in git
(`tests/deploy/publish-media.test.js`). `npm run prove` plans the same index against a stand-in bucket and writes nothing. The smoke test of a deploy asks for one picture of each pack family
(`pack`, `share`). `MEDIA_KINDS` in `tools/deploy/smoke-parts.mjs` and `DEPLOY_MEDIA` in `tools/check/launch.ts` are
empty: a set that brings a film, a sound or a 3D model names the kind in both, and a test holds the two together.

## 8. Film, sound and shapes

The templates and the styles came with the engine and are not used. `/collection/film-sound-shapes/` is not built while
the museum has no record of these kinds.
