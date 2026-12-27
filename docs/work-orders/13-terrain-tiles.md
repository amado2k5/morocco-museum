# Work order 13 · The terrain tiles of the whole land, in both themes

State: done on 27 December 2026; the figures stand in `tools/maps/README.md`, and the two archives wait for the release `media-packs`. Written on 26 December 2026; the builder's decisions of that day are in the rules. A question that this order does not answer
is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section 10).
## 1. Goal

The ground under the atlas is drawn for the whole frame from zoom 5 to zoom 11, in the light and in the dark theme, as two archives
with a checked list. The atlas of the built site reads them. The founder can upload them.

## 2. Before you start

- On `main` since 26 December (pull request 15): the atlas (decision D68, `07-maps.md`, `tools/maps/`). It needs no other work order.
- **The long run waits for nothing.** The licence notice of the height model is in place (rule 13).
- Read: `tools/maps/README.md`, all; `07-maps.md`, all; the head of `tools/maps/build_basemap.py`; `06-hosting-and-deploy.md`, the
  section on the tiles.
- This is one long job on a drive that others use. By the measure of 26 December it takes about 6.7 hours. Start it when no other
  heavy process of this museum runs, and do no full build of the site beside it.

## 3. Inputs

| Input | Count, read on 26 December 2026 | Licence |
|---|---|---|
| `/Volumes/LaCie/morocco-museum-raw/datasets/elevation/copernicus-dem-glo30/*.tif` | 221 files, 7,677,590,192 bytes, 221 live lines | `copernicus-dem`; the line of the manifest says `cc-by`, which is wrong (rule 13) |
| `/Volumes/LaCie/morocco-museum-raw/datasets/landcover/esa-worldcover-2021/*.tif` | 33 files, 533,449,891 bytes, 33 live lines | CC BY 4.0 |
| `tools/maps/styles.json` | the colours of the two themes | the museum's |
| `/Volumes/morocco-build/work/maps/tiles-proof-4/` | the proof set: 2 archives of 175 tiles | |

**A newer proof may stand on `main`.** Use the proof that `derived/tiles/tiles.json` on `main` names on your day, with the command
that `tools/maps/README.md` gives for it. On 26 December that is `proof-4`, and this order says so throughout.

The proof set, as `derived/tiles/tiles.json` on `main` lists it on 26 December:

| Archive | Bytes | sha256 |
|---|---|---|
| `limewash-proof-4.pmtiles` | 2,725,397 | `e987a436276fb2b33040aee2e927a162a7e8ffb040382f3fa823fee59cf56405` |
| `night-proof-4.pmtiles` | 2,368,442 | `f8fa1f24e6bf283a2ee1f6a92477b755a52ff7733ffe329a55c5fbae35c5bb8e` |

## 4. Output

- `/Volumes/morocco-build/work/maps/tiles-1/limewash-1.pmtiles` and `night-1.pmtiles`. They are never in git.
- In git, in one commit: `derived/tiles/tiles.json` and the line `TILES` in `site/templates/atlas.ts`. The list has this shape (a
  real entry of the proof set):

```json
{
 "v": 1,
 "archives": [
  {
   "name": "limewash-proof-4.pmtiles",
   "sha256": "e987a436276fb2b33040aee2e927a162a7e8ffb040382f3fa823fee59cf56405",
   "bytes": 2725397
  }
 ]
}
```

- The number of tiles, the same for each archive (counted with the frame of the tool):

| Zoom | 5 | 6 | 7 | 8 | 9 | 10 | 11 | all |
|---|---|---|---|---|---|---|---|---|
| Tiles | 6 | 16 | 49 | 182 | 676 | 2,704 | 10,608 | 14,241 |

## 5. Rules

1. **Nothing is drawn but the ground:** heights and the six kinds of cover. No border, no name, no road, no river. Both sides of
   every border are drawn in one way.
2. **The style is decided.** No colour, no zoom and no format is changed here. A wish for another look is a line in `QUESTIONS.md`.
3. **A name never means other bytes.** The edition of this order is `1`. If a tile must change after the founder's upload, the
   edition is `2`.
4. **One run at a time, both themes in it.** The tool draws the two themes of a block together, in one process, and stores a block
   whole or not at all. So the two archives are one run, and it has no option for one theme.
5. **It goes on where it stopped.** After a stop, start it again with the same words. Do not delete its store `tiles-1.sqlite` in
   the work folder. The tool refuses an old store when it or the style has changed: then ask, and do not delete the store to get on.
6. **Proof first.** The proof set is built again before the long run, into a new folder, and compared by sha256 with the table of
   section 3. If a sum differs, stop.
7. **Memory.** Start only with 1,000 MB of swap free. The run holds 1.6 GB at its peak. Look every 15 minutes: when free swap falls
   under 500 MB, or `kern.num_files` passes half of `kern.maxfiles`, stop the run with Ctrl-C, wait, and start it again.
8. **The drive.** A read that hangs for more than 10 minutes is no fault of the tool. Stop, look at `harvest-status.sh`, wait, start
   again. Never stop a job of the ground work. Never eject a disk.
9. **No network.** Run `uv` with `--offline`: its libraries are on the machine since the proof build. If it says that one is
   missing, stop and ask.
10. The harvest folder is read only. The empty folder `tiles-1` holds the two archives and nothing else, because `tile-list.mjs`
    lists every archive that it finds.
11. **The worker uploads nothing** and starts no workflow. The two archives stay in `tiles-1` for the founder, who puts them into
    the release `media-packs` and starts the Media workflow (`06-hosting-and-deploy.md`).
12. The credit of the sources stands on the atlas and in the archive, in the words of `styles.json` and of the licence lines.
13. **The licence notice.** It is in place (D68, item 9). The class is `copernicus-dem`. The credit and the notice are copied from the
    licence file of the harvest into `tests/fixtures/copernicus-dem-licence.json`, the tool holds the credit in one place
    (`RELIEF_CREDIT` in `tools/maps/build_basemap.py`), and a test holds every place that prints them to that copy. You change none of them.
    The statement on the lines of the height model is a signed row of `schema/licence-statements.json`, which gives the class.

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-13 &&`. Two environments are used, each set
in the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run
   `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`. Stop nothing that it shows.
2. Make the branch and the worktree, from the working clone:
   `git fetch origin && git worktree add -b wo-13-tiles ../int-wo-13 origin/main && cp -Rc node_modules ../int-wo-13/node_modules`
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. Count. It must say 14,241:

```sh
uv run --offline tools/maps/build_basemap.py --raw /Volumes/LaCie/morocco-museum-raw --work /Volumes/morocco-build/work/maps/basemap --out /Volumes/morocco-build/work/maps/tiles-1 --edition 1 --frame-zooms 5-11 --count
```

5. Proof, with a store of its own, so that every tile is drawn again. The first runs took 337 and 708 seconds. Then `shasum -a 256`
   of both archives against section 3:

```sh
uv run --offline tools/maps/build_basemap.py --raw /Volumes/LaCie/morocco-museum-raw --work /Volumes/morocco-build/work/maps/basemap-again --out /Volumes/morocco-build/work/maps/tiles-proof-again --edition proof-4 --frame-zooms 5-7 --box-zooms 8-10 --box=-5.95,33.35,-3.55,35.0
```

6. The credit (rule 13): read `RELIEF_CREDIT` in the tool beside the file of the licence notice in `tests/fixtures/`. The two agree; if they
   do not, stop. The credit stands inside the archive, so a change of it gives other bytes.
7. The long run: the command of step 4 without `--count`, in the background, with its output in a file of your scratch folder. Write
   the start time in the journal. Look as rule 7 says.
8. When it ends, count the tiles of each archive by zoom against section 4, and write bytes, seconds and the number of restarts.
9. `node tools/maps/tile-list.mjs --from /Volumes/morocco-build/work/maps/tiles-1`. Change `TILES` in `site/templates/atlas.ts` to
   `/tiles/limewash-1.pmtiles` and `/tiles/night-1.pmtiles`. One commit for both.
10. See it: `npm run build`, then `node tools/dev/serve.mjs --dist dist --tiles /Volumes/morocco-build/work/maps/tiles-1`, then `npm
    run prove -- --tiles /Volumes/morocco-build/work/maps/tiles-1`.
11. Replace the table "What it will take" in `tools/maps/README.md` with the measured numbers. Land it:

- Compare with the published version: `git fetch origin main`, then
  `node tools/ingest/former.ts --dry-run` (the addresses that are lost and their heirs), then
  `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone). Read the full list
  of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`,
  `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm run check:browser`. Then `npm run check:launch`; copy its points into the pull
  request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `tests/basemap.test.ts`, `tests/atlas.test.js`, `tests/deploy/publish-tiles.test.js`, `tests/workers/site-workerd.test.js`, and
  the whole `npm test`. A test holds `TILES` and the list together.
- `licences`, `weight`, `npm run check:browser` with the atlas in both themes.
- `prove` plans two uploads below `morocco/` and writes nothing.

## 8. Read what you made

- Look at the atlas, in each theme, at zoom 5, 7, 9 and 11, at ten places: Tangier, Fez, Marrakesh, Agadir, Ouarzazate, Rissani,
  Figuig, Laayoune, Dakhla, and the high Atlas. That is 80 views. A fresh helper sees them again from the screenshots.
- Look for: a seam between two blocks; a square without ground; sea on land or land on sea; the edge of a source file as a straight
  line; two sides of a border in two tones; a place label that cannot be read on the ground.
- The sources end at 36° north. The ground north of it is not a fault, but the page must not show it as sea.

## 9. Done when

2 archives with 14,241 tiles each; the table of zooms equal to section 4; the proof set equal by sha256; bytes and sha256 in
`tiles.json` equal to the files; 80 views seen with 0 faults, or each fault named; the run's hours and restarts in the pull request;
the path of the two archives for the founder. A fresh helper has done section 8; both CI jobs pass.

## 10. Stop and ask

- The proof set differs, or the tool refuses its store.
- An archive is larger than 500 MB: the estimate was 71 MB and 57 MB, from a small sample.
- The same block fails three times.
- A fault in the picture needs a change of the style or of the tool.
