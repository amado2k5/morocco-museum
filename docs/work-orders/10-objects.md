# Work order 10 · Objects: one tool for each open holder

State: built on 27 December 2026; what was found stands in `docs/making-of/build-journal.md`, and the open points are entries 34 to 37 of
`docs/work-orders/QUESTIONS.md`. The pictures wait for work order 12.
## 1. Goal

Every object of an open holder that a field of its own record ties to Morocco has a record, with its tie in words, its holder and,
where the holder allows it, its picture. Objects that a search word brought in are counted and left out.

## 2. Before you start

- Merged: work orders 03 and 05, and `phase-a-objects` (decision D71, the tool of the Metropolitan Museum, `13-media.md`).
- Read: decision D71; `13-media.md`, sections 1 to 3; `picture-review.md`; `19-source-shapes.md`, sections 2, 3 and 5;
  `tools/ingest/lib/ties.ts` (`objectTie`); `schema/ties.json` (`objects`); `tools/ingest/objects/lib.ts` and `met.ts`.
- Lesson: `a-file-cut-from-a-closed-file-is-closed.md`.

## 3. Inputs

All under `/Volumes/LaCie/morocco-museum-raw/`. Live lines and ties of 26 December 2026; the ties were counted with the rule of D71
on the records of that day (letters: `a` place, `b` state or dynasty, `c` maker, `d` title of a picture, `e` culture).

| Holder and path | Live | Ties found | Licence |
|---|---|---|---|
| The Met: `met-open-access/{metadata,images}` | 625 + 625 | done in phase A: 128 objects | CC0 |
| Cleveland: `cleveland-open-access/{metadata,images}` | 52 + 52 | 1 by `d`, 51 none (rule 4) | CC0 |
| Chicago: `museums/aic/metadata` | 42, no picture | 42 by `a` | CC0 |
| Minneapolis: `museums/mia/metadata` | 239, no picture; 12 more are withdrawn | 174 by `a`, 29 by `d`, 36 none | CC0 for the facts |
| Princeton: `museums/princeton/{metadata,images}` | 68 + 8 | 14 by `a`, 3 by `d`, 51 none | pictures: the statement is an unsigned row, so none is copied (rule 11); 60 of the 68 metadata lines have the class `unknown` |
| National Gallery of Art: `datasets/nga/*.csv` and `images/nga` | 123 rows; 37 images of 28 objects | 62 by `d`, 61 none | CC0 |
| Berlin coin cabinet: `images/berlin-muenzkabinett/<id>/` | 8 coins, 16 images | 8 by the issuer (rule 14) | texts CC BY-SA 4.0, pictures `pdm` |

**The Walters Art Museum, as built:** the old form "Tangiers" (rule 6) ties one row, `walters:19983`, so the holder has a tool of its own,
`walters.ts`, and is no gap any more. Before that the order said: **No tool for the Walters Art Museum.** The rule ties 0 of the 22,193 rows of `museums/walters/art.csv`, and no picture is on the
drive. The holder is one row of `schema/gaps.json` (`holders`) with that reason; `node tools/ingest/objects/holder-gap.ts --write` writes its
figures, and the check `gaps` holds them.

**Never used:** numismatics.org, ids.si.edu, the Wellcome Collection, the Penn Museum, the Rijksmuseum, and the bulk files of the
Smithsonian (`19-source-shapes.md`, section 5), although 9 and 503 lines of the last two are live.

**The Met's search address.** Reported by another session on 26 December 2026 and not verified here: the Met retired its search address
`/public/collection/v1/search` for `/public/collection/v1.1/search`. The museum's Met tool reads the stored copy and makes no request; this
matters only to a new harvest, which is the ground work's.

## 4. Output

- One tool each: `tools/ingest/objects/{cleveland,aic,mia,princeton,nga,berlin}.ts`, named in `SOURCES` of `run.ts`; one row each in
  `schema/holders.json`; records in `data/object/<holder>-00.jsonl`, pictures in `data/media/<holder>-00.jsonl`.
- A real line (from `data/object/met-00.jsonl`, some facts taken out):

```json
{"id":"object/a-jewish-bride-in-tangier","kind":"print","label":"A Jewish Bride in Tangier","desc":"Print (etching; first state of four) by Eugène Delacroix; in the Metropolitan Museum of Art, New York.","start":{"y":1833,"p":"year"},"end":{"y":1833,"p":"year"},"rel":[["held_by","holder/the-metropolitan-museum-of-art",{"s":0}],["in_period","period/sidi-mohammed-to-isly",{"s":0,"by":"date"}],["depicts","place/tangier",{"s":0,"by":"title"}]],"facts":[{"k":"accession number","v":"22.60.14","s":0}, …],"ext":{"met":"336668"},"img":["media/met-336668"], …}
```

## 5. Rules

1. The five rules of D71 decide, in their order, and nothing else. The search word of the harvest is no tie. An object without a tie
   is counted and left out. The tie says no more than the source: "attributed to" stays.
2. **One holder, one tool, one commit.** The order: Chicago, Cleveland, Minneapolis, Princeton, National Gallery, Berlin. A tool
   first runs with `--list` and writes nothing; its list is read in full before the first record.
3. **Which verb.** A place where a thing was made is "made in". A place that a picture shows is `depicts`. Princeton says which in
   `geography[].code` ("Place made", "Place depicted"): never write "From" for a place depicted. A field that names two countries
   ("Morocco or Algeria", 140556) keeps both words and makes no edge.
4. **Cleveland** has no place field; its place stands in `culture`, as in "Africa, North Africa, Morocco, Fes, Moroccan
   embroiderer". For this holder only, the tool splits `culture` at the commas and reads each part as a place field, against the
   names of the list. An adjective ("Moroccan") stays culture. Object 103228, "Shoeing a Mule in Morocco", is a picture made in
   Spain.
5. **Titles.** Rule `d` holds for pictures only (print, drawing, painting, photograph). A name inside another word is no name. Known
   false ties, to be written in `schema/ties.json`, `out`, with the reason: `nga:114274` ("M'ame Rabat-joie"), and `mia:101944` when
   its "Médina" is not in Morocco. Read each title of the lists for more.
6. **"Tangiers"** is an old English form that the list of names does not hold. It becomes a variant name of `place/tangier`, marked
   as an old form, with the holder's title as its source (184172, "A Street in Tangiers"). Rule `d` then reads it. Do the same for
   another old English form that a title brings.
7. **A picture needs a live line** with an open class, and the right of the picture itself. Minneapolis and Chicago come without
   pictures. Nothing is fetched. **Princeton: facts only**, until the ground work has answered. Send one message to `ground-work`:
   "Was the robots.txt of media.artmuseum.princeton.edu read for all robots, for the harvest's name and for Claude's agents, and
   what does it say?" The pictures of the tied objects 140545, 45564 and 47786 are used, and no others, when the host is open **and** the
   statement on their lines is a signed row (rule 11). Otherwise none.
8. **Works in copyright.** Many works at the National Gallery and in Minneapolis are photographs of the twentieth century. The
   fields `rights_type` (Minneapolis) and `openaccess` (`published_images.csv`) decide about the picture: only an open one is used.
   The object itself gets its record, with facts and a link to the holder's page. Below the floor it is a row at its holder.
9. **Facts** are the holder's words: title, date, material, size, accession number, credit line. A date that the holder gives as a
   span is a span. The museum corrects no holder; where a date cannot be right, the record keeps it and the line goes to the pull
   request.
10. **Labels.** The holder's English title. Two objects with one title stay apart by the date, then by the accession number, never
    by a bare number of the museum's own. A German title of Berlin stays as a name tagged `de`.
11. **The class** of an object and of its picture comes from the sentence of the line (order 00, rule 12). The two statements of Princeton
    on works made before 1900 are unsigned rows of `schema/licence-statements.json`: the age of a work says nothing about its photograph.
    They stay closed.
    **The holder's row**: label, city, country, the address of its open access page and the licence sentence come from the manifest
    line; the Wikidata id is read from the stored copy with its label, never typed.
12. The file of Chicago holds a field `image_embedding`. It is not read.
13. **Jewish life.** Princeton's rimmonim (140545), Hanukkah lamps and covers of mezuzot are named by the holder's words, and their
    use is explained only from a source (`frames.md`, "The Jewish strand").
14. **Berlin.** The 8 coins are denarii of Juba II. They are tied by their issuer. This is decided: tie `c` of D71 (item 2) covers the
    maker and the issuer, the ruler or the state in whose name a coin was struck, and the issuer must have a record (work order 03). The tie line says "issued by" the ruler and where the coin was struck, in the
    holder's words. The mint is in today's Algeria: it gives no edge to a place of the museum. When the ruler has no record, the
    coins wait, and that is a line in `QUESTIONS.md`.
15. **Human remains, and an object taken in war or from a grave**, carry the flag of frame 5, and the way that it left Morocco is
    told only in the words of the holder's provenance.
16. An object below the floor is a row on its holder's page and an entry of the search (`18-page-types.md`, section 2).
17. **The date.** The holder's own first and last year decide the date of the record. The holder's words are the printed date.
18. **Roles.** A role that is not artist or maker is printed as the holder gives it ("published by", "printed by"). It never follows
    the word "by" alone.
19. **"From" is not a findspot.** No `found_at` comes from it.
20. **The tie line is the holder's statement in the holder's words.** It keeps every "possibly", "probably" and "attributed", and
    every alternative ("Algeria or Morocco").
    *Built:* the rules 14 and 17 to 20 are in the shared library, so a tool only fills the fields: `begin`, `end`, `dateText` and `people` of `ObjIn`
    (`tools/ingest/objects/lib.ts`), and `issuers` and `mint` of `TieFields` (`tools/ingest/lib/ties.ts`).
21. **Culture and country that disagree** are both printed, and the record gets no `made_in`.
22. **The title** is marked as the holder's. **The alternative text** stands alone: it says what is seen, and does not lean on the
    title or the caption.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-10 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-10-objects ../int-wo-10 origin/main && cp -Rc node_modules ../int-wo-10/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. For each holder in the order of rule 2: write the tool and its tests; INGEST
   `node tools/ingest/objects/<holder>.ts --list`; read the list; write `out` with its reasons.
5. INGEST `node tools/media/probe.ts <holder>` where it has pictures, then the tool without `--list`.
6. The pictures wait for work order 12. A tool writes a picture record only when `schema/media-review/<holder>.json` has a line for
   the picture that says `ok` or `veil`. So this order lands the objects without pictures, prints how many wait for each holder, and
   work order 12 runs the tools again.
7. Run every later tool in the order of `schema/imports.json`. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

A check that fails is repaired in the tool or in the list, never in the check.

- `schema`, `ids`, `values`, `sources`, `licences`, `reviewed`, `closed`, `gaps`, `ties`, `floor`.
- New tests, one for each holder, on a real row cut to its fields: the tie; the verb for made and for depicted; "Morocco or Algeria"
  makes no edge; `nga:114274` is out; a withdrawn line of Minneapolis makes no record; a picture without a live line makes none; a
  file of a closed host stops the tool.
- Numbers to reach before the reading: Chicago 42 tied, Minneapolis 203, Princeton 17, National Gallery 62, Berlin 8. Cleveland had
  1 before rule 4: print the new number and read its list. Another number means that a rule or the harvest changed: say which.

## 8. Read what you made

- You read every kept object too: the lists are short. Compare the tie with the field of the source, the date, the title.
- Before the pull request a fresh helper compares **every** record of each new holder with the holder's stored JSON or CSV: all of
  them, no sample. It also reads 50 of the rows left out, spread over the holders, for objects that should be in.
- Open the page of one object of each holder at 390 and at 1440 pixels, in both themes, with the built site: the tie, the holder and
  the link to the holder's page stand on it, and no empty frame stands where a picture is missing.
- Look for: morocco leather; Fez, the hat; Tangier in another country; a picture painted elsewhere from the imagination and shown as
  a view of a town.

## 9. Done when

The pull request shows, for each of the 6 holders: live lines, kept by rule, left out by reason, with a picture, below the floor.
Kept + left out = the rows read, for each. 0 records from a closed host; 0 records without a tie; every row of `out` with its
reason. More than 500 records in all: a fresh helper reviews; the faults are repaired; both CI jobs pass.

## 10. Stop and ask

- A holder's terms on the drive say something else than its manifest line.
- An object is sacred, or is human remains, and its holder has terms of its own.
- The tie of an object rests on one word that could be another country's.
- A holder's list ties an object only by a place that lies in Western Sahara, in Ceuta or in Melilla.
- A title or a description of a holder uses a slur or a word that `schema/voice.json` marks.
