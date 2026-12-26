# Work order 11 · Pictures from Wikimedia Commons, old maps and satellite pictures

State: written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does not answer
is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).
The tool `tools/ingest/pictures.ts` is on `main` since 26 December 2026 (pull request 29). Its rules are in `13-media.md`, section 9.

## 1. Goal

The places, monuments and people of the museum have pictures of Wikimedia Commons, each tied by a statement, never by a guess, with
its author, its licence and its file page. The old maps are sources in the Library, and the satellite pictures stand where their
title names one place.

## 2. Before you start

- Merged: work order 05, and `phase-a-objects` (`13-media.md`, `tools/ingest/commons-media.ts`). The linker
  `tools/ingest/pictures.ts` is on `main`.
- Read: `13-media.md`; `19-source-shapes.md`, section 2 (Commons, old maps, ESA) and section 4 (pictures);
  `schema/commons-places.json`, `schema/no-depiction.json`, `schema/picture-links.json`, the field `about` of each; decisions D71,
  D63.
- Know: work order 12 reviews the pictures. This order chooses and ties them, and lands no picture without a line of the review.

## 3. Inputs

Under `/Volumes/LaCie/morocco-museum-raw/`. Counts of 26 December 2026, while the harvest still ran: count again on your day.

| Input | Count | Licence |
|---|---|---|
| `images/commons/<set>/<pageid>.<ext>` | 26,331 live lines, 21,765 different files (3,764 stand in more than one set), 82 sets, 99 GB | by the line |
| … by host | `upload.wikimedia.org` 25,247; `thumb.wikimedia.org` 1,084, usable | |
| … different files by class | `cc-by-sa` 12,657; `pd` 5,650; `cc-by` 2,078; `cc0` 1,141; `unknown` 239 | |
| … without an author in the line | 973 lines | |
| `images/commons/<set>/<pageid>.json` | one beside each picture: title, author, credit, date, description, categories, file page; it has no manifest line | read with its picture |
| `scripts/countries/morocco-commons.json` | each set with its category on Commons: this is the set's description. 125 sets asked for; 43 had no line yet, among them `medina-of-tangier`, `ait-benhaddou`, `mellahs`, `synagogues-in-morocco` | |
| The museum's records with a Wikidata id | 1,799 that day; 672 with a picture statement (P18), of which 42 files are on the drive; 513 with a Commons category (P373) | CC0 |
| `maps/pcl/{africa,ams,historical}` | 271 files, of them 263 sheets of the Army Map Service | rule 13 |
| `maps/icgc` | 32 folders, 44 pictures of maps | `pdm` |
| `images/esa` | 12 pictures, 12 records | CC BY-SA 3.0 IGO |

The largest sets: `morocco-1910s` 2,042, `morocco-1920s` 1,843, `historical-images-of-morocco` 1,650, `medina-of-fes` 1,399. Two
sets stopped on a disk error and were run again by the ground work: `medina-of-marrakech` and `medina-of-meknes`.

## 4. Output

- `data/media/commons-<nn>.jsonl`, written by `tools/ingest/commons-media.ts`; `derived/pictures/`, written by the linker; the maps
  in `data/source/` with the kind `map`; `data/media/esa-00.jsonl`.
- A real line (from `data/media/commons-00.jsonl`, shortened at the dots):

```json
{"id":"media/commons-59703169","kind":"image","label":"Homo sapiens from Jebel Irhoud","desc":"A computer reconstruction of a human skull, seen on a white ground, put together from fossils of Jebel Irhoud.","facts":[{"k":"author","v":"Philipp Gunz, MPI EVA Leipzig","s":0},{"k":"licence","v":"CC BY-SA 2.0","s":0}, …],"file":{"base":"commons/59703169","w":[307],"ow":307,"oh":308,"fmt":"avif"},"lic":"cc-by-sa","credit":"Philipp Gunz, MPI EVA Leipzig, CC BY-SA 2.0, via Wikimedia Commons","page":"https://commons.wikimedia.org/wiki/File:Homo_sapiens_from_Jebel_Irhoud.jpg", …}
```

## 5. Rules

1. **A tie is a statement.** Three count: the picture statement (P18) of the record's entity; the Commons category (P373) of the
   entity, when the file's categories hold exactly that name; and the set of the harvest, when the list `sets` of
   `schema/commons-places.json` ties the set to one record (rule 16). A word in a file name or in a description is no tie. A person's own
   choice in `schema/picture-links.json` comes before all three.
   - **A statement that several records share ties none of them.** The tool refuses the picture on each and lists the category or the
     file under `shared` in its report. A reader settles it with a row of `owners` in `schema/commons-places.json`: `cat` or `file`, `id` (the
     one record), `read` (who read it), `at` (the day).
2. A set that names a time or a subject (`morocco-1910s`, `historical-images-of-morocco`, `cities-of-morocco-in-art`) ties nothing
   by itself. Its files come in only through P18 or P373.
3. **One file, one record**, however many sets hold it. The tool knows a file by its sha256, else by its names, so a renamed file and a
   second upload of the same bytes are one file. A second tie is refused with the record that has the picture.
   A record without a page of its own (`site/lib/floor.ts`) gets no picture.
4. **How many.** At most 3 pictures for a record and 3,000 in all in this order: the tool's defaults (`--most`, `--total`; `--first <id>` for an
   example of a door). The number 3 chooses which pictures are imported. Every
   picture that is imported is looked at (work order 12); none is passed over because its record has others. First the records of importance 1 and the examples
   of the doors, then the others by their importance. The limit of a page, 12, is not used up here.
5. **Author, licence, page.** A picture enters only with a licence that maps to an open class, the address of its file page, and its
   author. When the file page names no author, the credit says "Unknown author", and a class that asks for a name (`cc-by`, `cc-by-sa`,
   `open-attribution`) gets no link.
6. **Every statement on the licence is read**: the manifest line, the licence's name in the sidecar (`license`) and its address there
   (`license_url`). Each must be open, and all must name one class, and one version where they give one. Otherwise the file is refused, and the reason lists every
   statement (`licenceWhy` in `tools/ingest/lib/commons-media.ts`). Here no statement decides over another. "No known copyright
   restrictions" is never copied. "Licence Ouverte", by its name or its address, is `open-attribution` and keeps its own name. A file of the
   class `unknown` is not used, and no Creative Commons licence without a version.
7. "Public domain in Morocco" alone is read-only, unless `schema/commons-us-grounds.json` holds a ground that a person read.
8. The host `thumb.wikimedia.org` gives a smaller copy: the width of the file on the drive is the width of the record.
9. **Never:** a figure of a prophet or of a Companion; a picture made by an AI tool; a living private person; a file of a type that
   is no picture (PDF, sound, film: `MEDIA_KINDS` is empty). They are counted by reason.
10. **A person's picture** is tied only by P18 of that person, and only when the file's title or its description on the file page names them.
    The words of the reviewer do not count.
    - *A person who may be living* (no date of death, and a birth after 1900 or unknown) gets no picture, by hand neither, until its
      line in `schema/media-review/commons.json` has `living`: `id` (the person), `by`, `at`, `says` (what the picture is and why it may be shown). A
      picture that is the P18 of such a person needs that line on every other record too.
    - *Where the reviewer finds the mark `living`*: on a picture in `commons-candidates-<set>.json` (the ids of the persons), and in
      `trial.json` on the record (`true`) and on the picture, which stands under `refused` until it is judged.
11. **Maps of history on Commons** (`maps-of-the-history-of-morocco`, 548 lines): only scans of printed old maps, as sources with
    their year and their printer. A map that a user of Commons drew is not used: no page draws a border without its source and its
    date. A flag, a coat of arms or a drawn map of a state is no first picture of a place.
12. **Sensitive sets** (`hubert-lyautey`, `french-conquest`, `rif-republic`, `tirailleurs-marocains`, `moroccan-black-guard`,
    `stone-age-in-morocco`) come in only through P18 or P373, and every picture of them is seen at full size in work order 12.
13. **The old maps.** Each map is one source of the kind `map`. The 263 sheets of the Army Map Service have the class `us-gov` and
    are one source with its sheets as plates. Of the other 8 maps of Perry-Castañeda, those printed before 1931, by the year on the
    map itself, have the class `pd`; the rest are cited and linked, without a picture. A map is tied to a place only by a field of
    its own catalogue record, never by its file name.
14. **ESA.** A picture is tied when its title names exactly one land or place of the museum. Otherwise it is counted and not shown.
    NASA and DVIDS are not used.
    **Closed holders.** A file whose page or line names a closed holder, by its host or by its name, gets no record and no link. The one
    list is `holders` in `schema/closed-sites.json`; the importer, the linker and the check `closed` read it.
15. The harvest is read only. A set that is still growing waits: take a set when `harvest-status.sh` no longer names it.
16. **The list `sets`.** You propose it: the set, the record id, and the evidence, which is the category in `morocco-commons.json`.
    It goes to `QUESTIONS.md` once. Until the builder confirms a row, only P18 and P373 tie its pictures. Four rows are confirmed
    now, because their category names one thing (only the first is in the list yet; you add the others): `volubilis` ("Category:Volubilis"), `chellah-sala-colonia` ("Category:Chellah"),
    `koutoubia-mosque` ("Category:Koutoubia Mosque") and `bahia-palace` ("Category:Bahia Palace"). The first is `place/volubilis`;
    read the ids of the other three from `data/monument/` after work order 05. The harvest also took the categories below: a picture
    of a neighbour is refused in the review.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-11 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-11-commons ../int-wo-11 origin/main && cp -Rc node_modules ../int-wo-11/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. INGEST `node tools/media/probe.ts commons`. It reads many small files of a turning disk, in the order of the manifest. Start it
   alone.
5. Write the proposal of rule 16 into `QUESTIONS.md`. Then INGEST `node tools/ingest/commons-media.ts --list <set>`, one command for each set of
   the round (step 6 looks for one file for each set). It writes two files to `$MUSEUM_WORK/objects/`: `commons-candidates-<set>.json`, the
   pictures that the licence allows, and `commons-refused-<set>.json`, the refused files, each with its reason. Add the words that the
   titles bring to `schema/commons-places.json`.
6. INGEST `node tools/ingest/pictures.ts --trial <set> <set> …`. It writes no link. Its result, `$MUSEUM_WORK/pictures/trial.json`, names for
   each record the pictures, the tie of each and the reason of each refusal (`records`), the refused files (`files`) and the statements of
   several records (`shared`, rule 1).
7. Give the pictures of the sets to work order 12: every candidate of a set needs its line, also one that the trial tied to nothing. Then:
   - INGEST `node tools/media/review-prints.ts`. It writes the fingerprint (`sha256`) of each file into its line of the review; nobody types
     it. The check `reviewed` refuses a line `ok` or `veil` without one. When a file has changed since its look, look again, then run it with
     `--again <id>`.
   - Give each set its entry under `looked` in `schema/media-review/commons.json`, add its name to `SETS` in `tools/ingest/commons-media.ts` (and
     take it out of `WAITING` if it stands there), and give `images/commons/<set>/` a row with the tool `commons-media` in
     `schema/imports.json`: today the whole folder waits for this order.
   - INGEST `node tools/ingest/commons-media.ts`, `node tools/media/derive.ts --sets <set>,<set>`, `node tools/media/pack.ts`, and
     `node tools/ingest/pictures.ts`, which writes `derived/pictures/<class>.jsonl` and its report `$MUSEUM_WORK/pictures/links.json`.
8. Write the tools for the old maps and ESA, each with tests, and run every later tool in the order of `schema/imports.json`.
   **A task in the code:** let the check `imports` compare the version of the licence too, with a test. `pictureLineProblems` and
   `pictureAddressProblems` in `tools/check/imports.ts` compare classes only, so a record edited by hand to another version of the same licence
   passes. And `pictureLineProblems` refuses only a line that asks for more than the record says; let it ask for the same class.
9. Land it, in one pull request for each 1,000 pictures:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `licences`, `reviewed`, `images`, `weight`, `schema`, `ids`, `sources`, `closed`, `gaps`.
- Tests: those of the linker are there (`tests/pictures.test.ts`, `tests/picture-linker.test.ts`, `tests/pictures-command.test.ts`,
  `tests/commons-media.test.ts`). Add what they lack of this list: a file in two sets makes one record; a file with P18 gets its record; a set of a decade ties nothing; `cc-by` without
  an author is out; "No restrictions" is out; a name of a category that is only a part of another name does not match; a PDF is
  counted, not taken; a file of a set that is not in the list `looked` stops the tool.
- Every record of `data/media/commons-*.jsonl` has a live line, an author or the words of rule 5, a page and a tie.

## 8. Read what you made

- For every record of importance 1: its first picture, seen by a fresh helper against the page of the record. Is it that thing, in
  that town?
- Of the other records: 200, spread over the regions. A set or a category with more than 5 wrong pictures in its sample is taken out
  as a whole and goes to `QUESTIONS.md`.
- Of the pictures of persons: all. Is it that person, and does the file page say so?
- Of the refused files: 50 of each reason, to see that the reason is true.
- Look for: a mosque of another town with the same name; the inside of a house where the page is about a gate; a hotel's
  advertisement; a portrait of a visitor; the same view ten times.
- All old maps: the title and the year of each source against its catalogue record. All 12 of ESA.

## 9. Done when

The pull request shows: files read, by class and by reason of refusal; records with a picture by class of record, before and after;
ties by P18, by category and by set; pictures of the sample that were wrong; the sets that wait and why; the maps and the pictures
of ESA, used and not used. 0 pictures without a line of the review; 0 without a page. A fresh helper reviews; the faults are
repaired; both CI jobs pass.

## 10. Stop and ask

- A category or a file that several records state (the list `shared` of the report) and that you cannot settle by reading it. What you can
  settle is a row of `owners` (rule 1). A set that names two places.
- A licence sentence is not open and looks as if it should be (order 00, rule 12, says who signs a row), or the file page and the line differ.
- A picture shows a border or a name of Western Sahara, of Ceuta or of Melilla.
- A picture is wanted by the family or the community that it shows to stay away: a note on the file page says so.
- The free space of `/Volumes/morocco-build` falls below 50 GB (299 GB were free on 26 December).
