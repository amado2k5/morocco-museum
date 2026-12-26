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
`reviewed` names them when it can see the folder. The pack tool never packs them. `node tools/media/hidden-files.ts` lists
them for every source, pictures and cards, each with the reason; `--remove` deletes exactly these. The upload and the list of
the bucket (`06-hosting-and-deploy.md`, section 6c) read the same list of what is hidden.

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
- `sha256` is the fingerprint of the file that was looked at. `node tools/media/review-prints.ts` writes it from the file of the harvest, never a
  hand. When the file has other bytes later, its line `ok` or `veil` is no line: the picture gets no record and no upload until somebody has looked
  again and has run the tool with `--again <id>`. The tool lists a line whose file is not on the machine and leaves it as it is.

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

## 9. Which record a picture belongs to

`tools/ingest/pictures.ts` ties the pictures of Wikimedia Commons to the records and writes `derived/pictures/<class>.jsonl`,
one line for a record. The folder is there as soon as there is one link. The site, the upload rule and the check `licences` read it.

- A tie is a statement: the picture statement (P18) of the entity, its Commons category (P373), a set of the harvest that a
  person tied to one record (`sets` in `schema/commons-places.json`), or a person's own choice (`schema/picture-links.json`). A person's
  picture needs P18, and the title or the description of the file must name the person too; a name alone ties nothing. The words that a reviewer
  wrote do not count: the record keeps the description of the file page in `x.said`.
- A category or a P18 file that several records state ties none of them. The report lists each under `shared`. A file is known by its
  sha256, else by the names that the lists give it, so its old and its new name are one file. A row of `owners` in
  `schema/commons-places.json` (`cat` or `file`, `id`, `read`: who read it, `at`: the day) gives it to one record.
- One file stands on one record. A second tie is refused, also when the first record names the picture in its own `img`.
- A record without a page of its own (the floor) gets no link.
- A picture enters only when the upload rule lets its files go up. A `cc-by`, `cc-by-sa` or `open-attribution` picture
  without a named author is left out.
- **A person who may be living** (no death date, and a birth after 1900 or unknown) gets no picture, by hand neither, until the line of
  the picture in `schema/media-review/commons.json` has `living`: `{"id": the person, "by": who judged, "at": the day, "says": what the
  picture is and why it may be shown}`. The reviewer finds the mark `living` in two files: on a picture in
  `$MUSEUM_WORK/objects/commons-candidates-<set>.json` (the ids of the persons who state it), and on a record in
  `$MUSEUM_WORK/pictures/trial.json` (`"living": true`), where the picture stands under `refused` until it is judged. The check `licences`
  asks the same.
- **The picture statement (P18) of such a person** needs that line wherever it is proposed: on a place, a monument or an event too, by a
  category, a set or by hand, under any of its names and as another upload of the same bytes. In the report the picture itself has the
  mark `living` with the ids of the persons. The check `licences` asks the same of every record, for the statements that stand in `x.p18`.
  The mark follows only the P18 of a person who has a record; every other picture of a person is the reviewer's to judge.
- A file whose page or manifest line names a closed holder (`holders` in `schema/closed-sites.json`) gets no record and no link.
  Entities of HTML and codes of an address are decoded before the names and hosts are looked for, however often they were escaped.
- Three statements speak of the licence of a file: its name on the file page, its address there (`license_url`) and the manifest line.
  The address is read by an exact table (`addressLicence` in `tools/ingest/lib/licence.ts`) of Creative Commons, its two marks of the
  public domain and the Licence Ouverte (`open-attribution`); an address that the table does not know is
  not open. When one statement is not open, or two of them name different licences (two open ones too), the file is refused and listed
  with every statement. The check `imports` reads the address on the record again.
- A map is linked by hand only. A flag or a coat of arms is no first picture of a place or a state. A picture of human remains
  never leads.
- A run gives a record at most 3 pictures, and 3,000 links in all; `--most` and `--total` change the two numbers. The limit of a page is 12.

The trial comes before the look, and writes no link:

```
node tools/ingest/commons-media.ts --list <set>
node tools/ingest/pictures.ts --trial <set>
```

`$MUSEUM_WORK/pictures/trial.json` then names for each record the pictures, the tie of each and the reason of each refusal, and
every refused file with its reason.
