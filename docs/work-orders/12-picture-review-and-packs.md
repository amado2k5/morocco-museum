# Work order 12 · The picture review before the first upload, derivatives, cards and packs

State: written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does not answer
is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).
## 1. Goal

Every picture that the museum will upload has been looked at and has its line. What is refused has no record, no file in a pack and
no card. The packs and their index are ready for the founder, and `picture-review.md` lists every hidden picture with its reason and
ends with "Files to delete".

## 2. Before you start

- Merged: work orders 10 and 11 (their objects and ties; their pictures wait for this order).
- Read: `13-media.md`, all; `picture-review.md`, all; decision D71, points 5 to 8; frames 4 and 5 of `docs/editorial/frames.md`;
  `schema/no-depiction.json`; `06-hosting-and-deploy.md`, the part on the media.
- Know: nothing has been uploaded yet. The publisher deletes nothing, so a picture that goes up by mistake stays up until the
  founder deletes it by hand and purges its address. That is why every picture is seen before.

## 3. Inputs

Counts of 26 December 2026, from the index in git and from `picture-review.md`.

| Input | Count |
|---|---|
| Pictures that the museum holds | 112: 111 of the Met, 1 of Wikimedia Commons |
| Pictures of the Met that were looked at | 128: 111 `ok`, 17 hidden, 4 of them waiting for a reader of Arabic |
| `derived/media/packs.json` | 4 packs of pictures (216, 51, 8 and 2 files), 4 packs of cards (89, 17, 4 and 1 files); the largest has 21,482,496 bytes |
| Pictures of objects that wait after work order 10 | as that order prints: at most 52 of Cleveland, 37 of the National Gallery and 16 of Berlin; 3 of Princeton when the conditions of order 10, rule 7, are met |
| Pictures that wait after work order 11 | the lists `$MUSEUM_WORK/objects/commons-candidates-<set>.json` |
| Free space of `/Volumes/morocco-build` | 299 GB |

`$MUSEUM_WORK` is `/Volumes/morocco-build/work`. The derivatives lie in its folder `media/`, the packs in `media-packs/`. None of
them, and no original, is ever in git.

## 4. Output

- `schema/media-review/<source>.json`, one line for each picture. Two real lines (Met; the second as `13-media.md` prints it):

```json
{"id": "media/met-12065", "shows": "A painted courtyard of white walls in sun and shadow, with a horseshoe arch and a red door; no person.", "say": "ok"}
{"id": "media/met-447786", "shows": "A long silk sash in red, brown and gold with interlaced ornament.", "say": "ok"}
```

- `derived/media/packs.json` and `derived/media/files-*.jsonl`, in git, in the same commit as the records and the review.
- `docs/engineering/picture-review.md`, brought up to date: hidden, behind the notice, left out, looked at again and shown, files to
  delete.

## 5. Rules

1. **You look at every picture**, in rounds of 300, on sheets of six made from the derivatives. Seen alone at 1,500 pixels:
   manuscripts, tiles, coins, everything with writing, every picture of a person, every picture of the sensitive sets of work order
   11. No review by samples. A fresh helper sees again what section 8 lists. The doubts of a round go to `QUESTIONS.md` as one list.
2. `shows` says what the eye sees, in one plain sentence. It is the alternative text. It names no person and no place that the
   source does not name, and it judges nobody.
3. `say` is `ok`, `veil` or `hide`. `veil` and `hide` need `why`, in the words that `picture-review.md` uses for the same case.
4. **Writing.** The rule is about what the museum types, not about what a photograph shows.
   - Writing on a building, a gate, a tile panel in its place or a coin is shown. The alternative text says "Arabic writing" or "a
     band of Arabic writing" and no more.
   - An object or a manuscript is shown when its holder's record says what the writing is. The reading is quoted as the holder's.
   - A loose leaf, or an object on which the writing is the whole subject, stays `hide` when the holder's record does not say what
     it is. It goes on the founder's list in `picture-review.md`, "For a reader of Arabic", and gets a row in `waits` of the review file
     (`id`, `since`). No tool accepts another word than `hide` for it until the row has `read`: `by` (who read the writing), `at` (the day)
     and `says` (what it is). You are not that reader. Four pictures of the Met wait so.
   - The museum never transcribes or translates writing from a picture itself.
5. **A Qur'an manuscript** is shown when the holder's record says that it is one. The alternative text says "a page of a Qur'an
   manuscript" and describes the script and the ornament. No word of a Qur'an text is typed anywhere, not even one that the holder's
   record quotes.
6. **How a person is shown.** There is nothing to judge, only to sort:
   - `hide`: the subject is a person or a group shown as a "type": a costume study, a card of a series of nationalities, a studio
     photograph of an unnamed sitter, a caricature. Also a picture whose caption in the source uses a slur. Each waits for an
     account that frames it.
   - `ok`: a portrait of a named person who has a record, on that record; a scene (street, market, ceremony) in which no single
     person is the subject.
   - In doubt, `hide`, and the picture stands on the list of the round.
7. **Never:** a figure of a prophet or of a Companion; an AI portrait of a real person; a living private person in a private
   setting. The line is `hide`, and the flag of `schema/flags.json` is set where there is one.
8. **Human remains** are `veil` with the flag `human-remains`: the notice, a blurred preview, no card, no thumbnail in a list.
9. **Violence.** A picture of the dead, the wounded or of people in chains is no first picture and gets no card (frame 4). A doubt
   is `hide`.
10. A picture that shows another thing than its record says is taken out of the record (`not` in `schema/picture-links.json`), with
    the reason.
11. **Doubt hides.** Whoever looked and is not sure writes `hide` and the doubt in `why`. A second look can open it; an upload
    cannot be taken back by the museum.
12. **The lead picture** of each record of the first rank is chosen by a person and written under `lead`.
13. **Hidden is not deleted.** A hidden picture's files stay in the work folder, and no pack holds them. The part "Files to delete"
    lists them. When the list stands in `picture-review.md`, you delete these files, and only files that the museum's own tools
    made, below `/Volumes/morocco-build/work/media/`. No original on the harvest drive is ever touched. What lies in the bucket only
    the founder deletes.
14. `node tools/media/hidden-files.ts` prints the list for every source, pictures and cards, each with its reason; `--remove` removes them
    from `$MUSEUM_WORK/media/`. After a review, `node tools/media/review-prints.ts` writes the fingerprints into the lines (work order 11, step 7).
15. **The worker uploads nothing** and starts no workflow, a plan-only run included. The founder starts the Media workflow.
16. A pack that was uploaded once never changes under its name. Before the first upload the packs may be made again freely.
17. **The Met is looked at again** under rules 4 and 6, because its review of 26 December used older rules. The six pictures with writing were
    judged by rule 4 that day: 141591 is shown, four wait, and 423127 stays hidden as a caricature. The other hidden pictures and those of
    section 4 of `picture-review.md` get their line anew. The cigarette cards of "Natives in Costume" and
    "Types of Nationalities" are hidden already.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-12 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-12-pictures ../int-wo-12 origin/main && cp -Rc node_modules ../int-wo-12/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. INGEST `node tools/media/derive.ts --workers 2`; for Commons add `--sets <set>`. More workers only when free swap stays above 2
   GB.
5. Make the sheets of six in your scratch folder. Look. Write the lines of a source as text; no tool loads a file of `schema/` and
   writes it back. Fill `looked` with the set, the number, how, and the day.
6. Run the ingest tools of work orders 10 and 11 again: now they write the pictures that have a line, and take out what is hidden.
7. INGEST, one after the other: `node tools/media/pack.ts --dry`, `node tools/media/pack.ts`,
   `node tools/media/share.ts /Volumes/morocco-build/work/media-packs`, `node tools/media/pack.ts --family share`,
   `node tools/media/pack.ts --verify`.
8. Bring `picture-review.md` up to date. Print its lists from the review files; type no number.
9. `npm run check` once with INGEST, so that `reviewed` sees the work folder. Then land it, one pull request for each source:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `licences`, `reviewed`, `images`, `weight`; `npm run prove` (it plans the index against a stand-in bucket and writes nothing).
- `reviewed` holds that every published picture has a line, every line a picture, and no card stands for a picture that is not `ok`.
- By hand: no hidden id stands in `derived/media/files-*.jsonl`. Print the search and its count (0).
- Look at one page of each source at 390 and at 1440 pixels, in both themes, and at `/monument/jebel-irhoud/` with scripts off: the
  sharp picture is not in the page.

## 8. Read what you made

- A fresh helper that wrote no line sees again: every `veil`, every `hide`, every picture of a person, every picture with writing,
  and 200 of the others spread over the sources. It compares `shows` with the picture and `say` with rules 4 to 9.
- More than 5 wrong lines in the 200: the whole source is looked at again.
- It reads 50 lines of `shows` without the picture and says what it expects to see; then it looks. A line that misled is written
  again.
- It opens 30 cards (all where there are fewer): the thing is whole on the card, and the title is the record's.

## 9. Done when

The pull request shows, for each source: pictures looked at = `ok` + `veil` + `hide`; hidden by reason; packs, files and bytes of
both families as `pack.ts` printed them; files to delete in the work folder; files to delete in the bucket (0 before the first
upload, with the sentence "nothing has been uploaded"). `picture-review.md` ends with "Files to delete". A fresh helper has done
section 8; the faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A picture may show a prophet, a Companion or a person of `schema/no-depiction.json`: `hide`, and a line in `QUESTIONS.md`.
- A holder asks for terms on sacred objects or human remains.
- The words of a source's caption are a slur in one language and none in another.
- The museum holds a picture whose holder has withdrawn it, or whose live line has gone since the pack was made.
- A picture of a contested matter fits no frame.
- `pack.ts` or `prove` refuses the index, or a pack grows larger than the limit that the tool names.
