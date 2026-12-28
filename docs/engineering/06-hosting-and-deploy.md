# 06 · Hosting and deploy

How the museum is hosted, and how a build becomes the live site. This document says what the code does today. Each
statement names the file that does it, so that a maintainer can find the line.

## Status

**In the repository now** (Set 2 of [the plan](plan.md), the engine):

- the site Worker ([`workers/site/src/`](../../workers/site/src/index.js)) and its 2 configuration files;
- the deploy tools ([`tools/deploy/`](../../tools/deploy/publish.mjs)) and the local server
  ([`tools/dev/serve.mjs`](../../tools/dev/serve.mjs));
- 8 workflows in `.github/workflows/`;
- the tests in `tests/deploy/` and `tests/workers/` (section 12).

**How it is tested.** The deploy path is tested without Cloudflare: the publishers run against an S3 held in memory,
both Workers run in the local Workers runtime, and the smoke test runs against the local server (test T20 of the
plan, decision D20 in [decisions.md](decisions.md)).

**Not done yet.**

- One deploy is recorded: the production preview of 26 December 2026, `20261226T170957Z-4416d80`, which the founder
  asked for (decision D78; `docs/making-of/build-journal.md`). Each further run needs the founder's word (section 10).
- The media index `derived/media/` is in the repository (decision D71), and so are the tile list
  `derived/tiles/tiles.json` and the atlas page `/land/atlas/` (decision D68). The two archives of the list are the
  proof (one land from near); they are files of the release `media-packs`. The deploy workflows and the smoke
  test with its 4 parts read these files (sections 6 and 8). Until they exist, a deploy stops in an early step,
  before it publishes anything (section 8), and the launch check holds a point for the media index. Tests that need
  them wait with a stated condition (decision D22; section 12).
- The production deploy also runs the launch check (decision D24). It stops while the museum is not full.
- Set 15 tests the workflows and finishes the runbook of section 10. Set 16 is the work after the first deploy.
- Section 5 holds facts about the zone that came with the engine. Nothing has measured them on the hosts of this
  museum yet.

## 1. The short version

```
visitor ── Cloudflare edge ── site Worker ── R2 bucket, folder morocco/
                                  └── /api/graph/* ── graph Worker ── AuraDB (09-graph-service.md)
```

- The museum is a set of static files. `npm run build` writes them to `dist/` and then writes the manifest
  `dist/_meta/manifest.json` ([`package.json`](../../package.json)).
- A Cloudflare Worker serves the files from an R2 bucket. A path becomes 1 key by pure rules
  ([`route.js`](../../workers/site/src/route.js)).
- The publisher compares the build with the manifest in the bucket and sends only the files that differ
  ([`publish.mjs`](../../tools/deploy/publish.mjs)).
- Media and map tiles are not in git. They travel as files of a GitHub release and have their own publishers.
- Every deploy is a workflow that a person starts by hand. Section 10 says who.

## 2. The 2 hosts

| | Production | UAT (the test host) |
|---|---|---|
| Host | `morocco.islam.museum` | `uat-morocco.islam.museum` |
| Bucket | `islam-museum-search` | `islam-museum-uat` |
| Site Worker | `morocco-museum` | `morocco-museum-uat` |
| Graph Worker | `morocco-museum-graph` | `morocco-museum-graph-uat` |
| Variable `ROBOTS` | `allow` | `noindex` |
| Site configuration | [`wrangler.production.toml`](../../workers/site/wrangler.production.toml) | [`wrangler.uat.toml`](../../workers/site/wrangler.uat.toml) |
| Told to IndexNow | yes | never |

The table is `ENVIRONMENTS` in [`tools/deploy/lib/environments.mjs`](../../tools/deploy/lib/environments.mjs). Every
deploy tool takes its bucket and its host from that table, so an option cannot point a tool at another bucket. The
4 Wrangler files say the same, and [`tests/deploy/guard.test.js`](../../tests/deploy/guard.test.js) fails when they
differ.

Each site configuration holds:

- 1 route with `custom_domain = true`. The first deploy creates the DNS record and the certificate.
- `workers_dev = false` and `preview_urls = false`. The museum answers at its own name only.
- `logpush = false` and `[observability] enabled = false`. No log of a request leaves the Worker.
- the R2 binding `SITE_BUCKET` and the service binding `GRAPH` to the graph Worker of the same environment.

UAT is a second file, not a Wrangler environment in the same file. The reason is in the file: nothing is inherited
by mistake, and nothing in the UAT file names a production resource.

## 3. The bucket

The engine is shared with the sister museum of Egypt: the 2 museums share 2 buckets and are kept apart by their
folders. Every key of this museum begins with `morocco/` (`PREFIX` in
[`route.js`](../../workers/site/src/route.js)).

| Key | What it holds | Served |
|---|---|---|
| `morocco/site/…` | the built pages, styles, scripts, fonts and data; the keys mirror `dist/` | yes |
| `morocco/media/…` | image derivatives, sound, film, 3D models | yes, at `/media/…` |
| `morocco/tiles/…` | map tile archives (PMTiles) | yes, at `/tiles/…`, in parts |
| `morocco/_meta/manifest.json` | what is live: path, SHA-256 and size of every file | no |
| `morocco/_meta/manifest.progress.json` | what an unfinished publish left | no |
| `morocco/_meta/deploys/<id>.json` | the record of 1 deploy | no |
| `morocco/_meta/redirects.json` | the table of former addresses; the Worker reads it | no |
| `morocco/_meta/media-manifest.json` | the media files that the bucket holds | no |
| `morocco/_meta/tiles-manifest.json` | the tile archives that the bucket holds | no |

### How the code keeps to the folder

No tool and no Worker reads or writes a key outside `morocco/`. These are the places that enforce it:

1. **The Worker makes keys only from `PREFIX`.** `resolve()` in `route.js` returns a key under `morocco/site/`,
   `morocco/media/` or `morocco/tiles/`, or no key. `safeSegments()` refuses a path with `..`, with `//`, with a
   hidden name, with a character outside `A-Z a-z 0-9 . _ ~ / -`, or longer than 900 characters.
2. **The Worker only reads.** [`handler.js`](../../workers/site/src/handler.js) calls `bucket.get` and
   `bucket.head` and nothing else. A test reads the source and fails on any other call.
3. **The tools pass every call through a guard.** `createStore()` in
   [`lib/store.mjs`](../../tools/deploy/lib/store.mjs) calls `assertBucket()` once and `assertKey()` before every
   read, write and delete. [`lib/guard.mjs`](../../tools/deploy/lib/guard.mjs) accepts only the exact names of the 2
   buckets, and only a key that begins with `morocco/`, is at most 1000 characters long, lies in `site/`, `media/`,
   `tiles/` or `_meta/`, and is a name that the Worker could serve.
4. **The tools cannot list.** The S3 client ([`lib/s3.mjs`](../../tools/deploy/lib/s3.mjs)) has calls to get, put
   and delete 1 object and to upload in parts. It has no list call. What the bucket holds is known from the
   manifests.
5. **The publisher refuses a build file with a reserved name.** `keyOf()` in `publish.mjs` sends only
   `_meta/redirects.json` to `morocco/_meta/`. It refuses any other file under `_meta/`, and any file under
   `media/`, `tiles/` or `api/graph/` (`isShadowed()`).
6. **The smoke test asks only the 2 hosts** or a server on the same machine (`assertOrigin()` in
   [`smoke.mjs`](../../tools/deploy/smoke.mjs)).
7. **The check of the secrets lists only this folder**: 1 key with the prefix `morocco/` in each bucket
   ([`cloudflare-check.yml`](../../.github/workflows/cloudflare-check.yml)).
8. **The check `residue`** ([`tools/check/residue.ts`](../../tools/check/residue.ts), decision D23) reads the
   tracked text files under `site/`, `workers/`, `tools/`, `schema/`, `.github/`, `content/`, `changelog.d/`,
   `tests/` and `scripts/`, and `package.json` and `tsconfig.json`. It does not read `docs/`, `data/` or any other
   file. In every file that it reads it refuses the repository, the test host, the bucket folder and the secret
   names of the sister museum, and the address of a graph instance. The harvest scripts in `scripts/` are read for
   these places only. The mark `residue-ok:` excuses a word of the sister museum's model. It never excuses one of
   these places: the 2 guard tests that need the folder of the sister museum build its name from
   `site/config/site.json`.
9. **The graph database is this museum's.** Every connection refuses a `NEO4J_URI` that does not name this museum's
   instance, and every write refuses a database that carries the stamp of another museum
   ([09-graph-service.md](09-graph-service.md), section 2).

Tests: "a key made by resolve is always inside morocco/" in
[`site-route.test.js`](../../tests/workers/site-route.test.js); "no path reads a key outside morocco/" and "the
folder of a sister museum in the same bucket, and the root of the bucket, are never read and never served" in
[`site-worker.test.js`](../../tests/workers/site-worker.test.js); "the store makes no request for a key of a sister
museum or of the root" in `guard.test.js`.

## 4. The site Worker

The entry [`index.js`](../../workers/site/src/index.js) exports the fetch handler and nothing else. The rules are
pure functions in `route.js`. `handler.js` reads the bucket and the edge cache. The local server and the deploy tools
import the same functions, so they cannot disagree with the Worker.

### 4a. From a path to a key

`resolve(pathname)` says what a path asks for:

| The path | The answer |
|---|---|
| ends with `/` | the object `morocco/site/<path>index.html`, kind `page` |
| ends with `index.html` | 301 to the folder: a page has 1 address |
| last part has no dot, no final `/` | 301 to the path with `/`, if `…/index.html` is in the bucket; else a former address or a 404 |
| `/media/<file>`, `/tiles/<file>` | the object `morocco/media/<file>` or `morocco/tiles/<file>` |
| `/api/graph…` | the graph Worker, through the binding `GRAPH` |
| any other file name | the object `morocco/site/<path>`; its kind follows from the path (`kindOf()`) |
| `/_meta/…`, `/404.html`, `/media/`, an unsafe path | a 404 |

The kinds of a site file are `page` (`.html`), `font` (`assets/fonts/`), `asset` (the rest of `assets/`), `feed`
(`sitemaps/`, and `.xml` and `.txt` files at the top) and `data` (everything else).

Other answers of `handler.js`:

- **A method other than GET or HEAD**: 405 with `allow: GET, HEAD`. The bucket is not read.
- **An address that is gone** (the list `gone` in `schema/former.json`, written into `_meta/redirects.json`): the built page
  `410.html` with status 410 and `no-store`, and never a redirect (decision D75).
- **A missing address**: the built page `morocco/site/404.html` with status 404 and `no-store`. Without that page,
  the text `Not found`.
- **A former address**: a path of the site that has no object is looked up in the redirect table. A hit is a 301,
  or a 302 for an address that the table lists under `temporary`: the address of a record below the floor of a page,
  which becomes a page when the record rises above the floor (D77).
  Media and tiles are never looked up there.
- **Every 301 and 302** keeps the query string and carries `cache-control: public, max-age=300`. The location is always a
  path, never another host.
- **`/robots.txt` on a closed host** (section 4b): the Worker's own text `User-agent: *` / `Disallow: /`, whatever
  the bucket holds.
- **`/<key>.txt`**: the IndexNow key, when the Worker secret `INDEXNOW_KEY` is set (section 6f).
- **`/api/graph/…` without the binding**: 503 with a small JSON body and `retry-after: 300`
  ([09-graph-service.md](09-graph-service.md), section 8).
- **A bucket that cannot be read**: 503, the text "The museum cannot be read at this moment. Please try again.",
  `retry-after: 30`. `answer()` never throws.

The content type comes from the file name (`CONTENT_TYPES`), never from the upload. An unknown ending is
`application/octet-stream`.

### 4b. Headers

`securityHeaders()` puts 5 headers on every answer:

| Header | Value |
|---|---|
| `content-security-policy` | `PAGE_CSP` for HTML, `FILE_CSP` for every other answer |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `x-content-type-options` | `nosniff` |
| `permissions-policy` | 26 features, each switched off (`PERMISSIONS_POLICY`) |
| `x-robots-tag` | `all` when `ROBOTS` is exactly `allow`; else `noindex, nofollow` |

- `PAGE_CSP` starts from `default-src 'none'`. Scripts, styles, fonts, media and connections come from the same
  host only. There is no inline script and no inline style. `img-src` also allows `data:` and `blob:`.
- `FILE_CSP` starts from `default-src 'none'` too. It allows inline styles, and images and fonts of the same host.
  It matters for an SVG file that a browser opens as a document: no script runs in it.
- **Search engines** are let in only by the exact word `allow` (`indexingAllowed()`). An empty value, a missing
  variable or a typing mistake keeps them out. On a closed host the answers of the graph service get
  `x-robots-tag: noindex, nofollow` too.
- The Worker sets no cookie and reads none.

### 4c. Caching, and the clock of an edge copy

`cachePolicy(kind)` decides what the browser is told and how long the edge may keep a copy:

| Kind | `cache-control` | Edge copy | Ranges |
|---|---|---|---|
| page, asset, data | `no-cache` | 300 s (`EDGE_SECONDS`) | no |
| feed | `no-cache` | none | no |
| font | `public, max-age=31536000, immutable` | 1 year | no |
| media, tiles | `public, max-age=31536000, immutable` | 1 year | yes |

Stylesheets and scripts keep stable names, so a change of a style rewrites 1 object and not every page (decision
D14; the names are made in [`site/lib/assets.ts`](../../site/lib/assets.ts)). A browser therefore asks on every view
whether its copy changed. The answer is a short 304, because every object has an ETag. Fonts, media and tiles have
names that never mean other bytes, so they are kept for a year.

The edge copy, in `handle()` of `handler.js`:

- Only a GET of a whole file uses the edge cache (`caches.default`). HEAD, a feed, a part of a file, a 404 and a
  redirect never do.
- The key of a copy is the origin and the path, without the query string. `?room=1` is the same page.
- The Worker stamps each copy with 2 headers: `x-museum-object` (`EDGE_MARK`, the key of the object) and
  `x-museum-kept` (`EDGE_TIME`, the time of the copy in milliseconds).
- A copy is used only when its mark is the key that the path asks for and when
  `now - kept < edgeSeconds * 1000`. A copy without the mark is never used. A copy without a time counts as made in
  1970, so it is too old.
- **The Worker judges the age itself.** It does not trust the edge to drop a copy after its `max-age` (decision
  D14). A copy that is too old is left unread, and the fresh copy takes its place.
- A file larger than 32 MiB (`EDGE_MAX_BYTES`) gets no copy. It is streamed from the bucket each time.
- A copy that cannot be kept changes nothing for the visitor (`ctx.waitUntil`, errors ignored).

So after a deploy a page, a stylesheet, a script or a data file can be up to 300 seconds old.

### 4d. Parts of a file

Media and tiles accept 1 range (`parseRange()`). The answer is 206 with `content-range`. A range outside the file is
416 with `bytes */<size>`. Several ranges at once get the whole file. `If-Range` gives the part only while the ETag
is the same. The size and the ETag of a file read in parts are remembered for 60 seconds, for at most 2,000 files, so
a map view costs 1 read of the bucket for each part.

### 4e. What the Worker keeps, and what it never does

`handler.js` states 4 promises, and `site-worker.test.js` reads the source and fails if 1 is broken:

1. Nothing is written to a log.
2. No cookie is set or read. Of a request, only the method, the address and 3 headers (`If-None-Match`, `Range`,
   `If-Range`) are looked at: never an IP address, a browser name or a referring page.
3. No state is kept about a visitor. Between requests the Worker remembers the redirect table, the 404 page and
   file sizes, each for 60 seconds (`MEMORY_MS`). After a read that failed it tries again after 5 seconds
   (`RETRY_MS`). A damaged redirect table never replaces the table in hand.
4. The only bindings are `SITE_BUCKET` and `GRAPH`.

## 5. What the zone does to a page

The code assumes 3 facts about the zone `islam.museum`. They came with the engine. The comments and decision D14 say
they were measured on that zone. Nothing in this repository has measured them on the 2 hosts of this museum; the
first deploy will show whether they hold here.

1. **The edge adds 1 script tag to every page.** `smoke.mjs` says that Cloudflare's edge adds a script tag to the
   `<head>` of every page of the zone, and that such a page leaves the edge without its ETag. The address of the
   script is `EDGE_SCRIPT_PATH` (`/.webmcp/bridge.js`). The smoke test therefore accepts a live page when it is the
   built file, or the built file plus exactly 1 such tag (`withoutEdgeScript()`). A page may lack an ETag only when
   that tag is in it. The test counts these pages and prints the count as a note. The test expects that the edge
   does not change a stylesheet or a script: each must match the build byte for byte, and `/assets/site.css` must
   carry an ETag.
2. **The edge keeps a copy longer than its `max-age`.** This is why the Worker stamps each copy with its time and
   judges the age itself (section 4c).
3. **The zone's cache can hold an answer of another origin for this host's addresses** before the first deploy,
   because the zone has a wildcard record (comment at `EDGE_MARK` in `handler.js`). This is why a copy without the
   mark `x-museum-object` is never used.

## 6. The tools

### 6a. The manifest

[`manifest.mjs`](../../tools/deploy/manifest.mjs) is the last step of `npm run build`. It writes
`dist/_meta/manifest.json`: `{"v":1,"files":{"<path>":{"h":"<sha256>","n":<bytes>}}}`. It leaves out `_meta/` and
macOS side files. It stops on a file name that the Worker could not serve, on a reserved address and on a symbolic
link.

### 6b. The publisher

[`publish.mjs`](../../tools/deploy/publish.mjs) publishes `dist/` to `morocco/site/`. Only the 2 deploy workflows
run it against a real bucket. In order:

1. **Read.** The build manifest, and from the bucket the live manifest and the progress manifest. It lists nothing.
2. **Plan** (`makePlan()`). A file is written when its SHA-256 differs from the live entry. A live file that is not
   in the build is deleted. The plan prints files and bytes by group, the deletes, the number of Class A operations
   (the writes that R2 bills) and the number of page addresses that changed.
3. **Guards** (`refusals()`). The run stops before the first write when 1 is broken:
   - the build has fewer pages than `--min-pages`. The number has no default, and a run without it is refused. The 3 deploy
     workflows give the same number (`MIN_PAGES`), a little under the pages of a measured build;
   - the plan needs more Class A operations than `--max-writes` (default 20,000);
   - the plan deletes more than 2% of the live files (`DELETE_SHARE`), unless `--allow-deletes` is given.
4. **Plan only.** With `--plan-only` the run stops here in every case. It says whether a real run would be refused.
5. **Check the files.** Every file to send must be on disk with the size of its manifest entry.
6. **Marks first.** The progress manifest is saved with every path of this run marked "in doubt" (`IN_DOUBT`, an
   entry with no hash). Nothing is uploaded or deleted before the marks are in the bucket.
7. **Upload in order** (`ORDER`, `stepOf()`): assets, data, pages, the sitemaps, the feeds at the top, the redirect
   table. Each step ends before the next begins, so no page is live before the files it needs. Each file is checked
   against its SHA-256 before its bytes leave. The progress manifest is saved again after every 10,000 writes.
8. **Delete** the files that left the build.
9. **Manifest last.** Its presence says that the deploy is complete. Then the progress manifest is removed and the
   deploy record `morocco/_meta/deploys/<id>.json` is written. A deploy id is a time and 7 characters of the commit
   (`deployId()`).

**The write budget.** A file up to 64 MiB costs 1 Class A operation. A larger file is uploaded in parts of 32 MiB
and costs `ceil(size / 32 MiB) + 2` (`classAOf()` in `lib/store.mjs`). The saves of the progress manifest, the
manifest and the deploy record count too. The first deploy writes every file, so it can need more than the default
of 20,000. The plan prints the number, and the refusal says which `max_writes` to give.

**Deletes.** The publisher deletes the files that left the build without being asked, up to 2% of the live files.
Above that share it stops before the first write and asks for `allow_deletes`. The limit stops a build that lost
files by mistake.

**A run that stops half way.** A run can be killed at any moment. The next run reads the progress manifest and
trusts it only when it started from the manifest that is still live (`usableProgress()`). It sends again only what
is not recorded, and it settles every path in doubt: written again when the build has it, deleted when it does not.
A progress manifest of an older run is ignored and removed.

**What the workflow gets.** `--changed-out` writes the changed page addresses to a file, for IndexNow and for the
smoke test. With `--announce-all` the file holds every page of the build. The run also writes `published`,
`deploy_id`, `writes`, `deletes`, `class_a`, `first`, `changed_pages` and `refused` to `GITHUB_OUTPUT`, and the plan
to the run summary. Exit code 2 is a wrong command line; 1 is any other failure.

### 6c. The media packs and their publisher

Media are not in git ([`tools/check/hygiene.ts`](../../tools/check/hygiene.ts) refuses them). They travel as
**packs**: plain tar files that [`tools/media/pack.ts`](../../tools/media/pack.ts) writes outside the repository.
The packs become files of 1 GitHub release of this repository, with the tag `media-packs` (`MEDIA_RELEASE`). The
index of the packs is in git:

- `derived/media/packs.json`: `{"v":1,"packs":[{"name","sha256","bytes","files"}]}`;
- `derived/media/files-<nn>.jsonl`: 1 line for each file, `{"k","h","n","p"}`: the path under `morocco/media/`,
  the SHA-256, the size and the pack.

[`publish-media.mjs`](../../tools/deploy/publish-media.mjs) uploads the files of the index that the bucket does not
hold. In order: it reads the index and `morocco/_meta/media-manifest.json`; it finds the files that are
missing; it prints the plan; it applies the guards (`--max-writes`, and no changed file under an old name; a plan-only run
with such a file ends red). It looks in the bucket for each file that the manifest does not name: right bytes are taken
into the manifest, other bytes stop the run before the first write. Then, 1 pack at a time, it downloads
the pack from the release (4 attempts), checks its size and SHA-256, uploads the members that are needed, each
checked against its own SHA-256, and saves the media manifest.

- **It never deletes.** A file that left the index stays in the bucket, and the plan says how many there are.
- **It asks the records.** A file goes up only when a media record publishes it, the licence class of that record may
  be copied, a person looked at the picture (`schema/media-review/`), and neither the picture nor a record that it
  shows carries `prophet-depiction` or `no-depiction` ([`withheld.ts`](../../tools/media/lib/withheld.ts)). Every
  other file of the index is left out. The plan names it with the reason, and says how many of them the bucket holds
  already, also when the review hides the picture and no record is left: a person must take those out. While one is there
  the check before a deploy fails.
- **A name never means other bytes.** Browsers and the edge keep a media file for a year. When the bucket
  holds a file of the index with other bytes, the run stops before it writes anything and names the file: it needs a
  new name in the index and in its record. The check before a deploy (`--require-complete`) stops there too.
- `--plan-only` prints the plan and changes nothing.
- `--require-complete` writes nothing and fails when a file of the index that may be uploaded is not in the bucket. The deploy workflows
  use it, so that no page goes live before its pictures.
- **What no page names any more.** [`hidden-media.mjs`](../../tools/deploy/hidden-media.mjs) compares the media manifest of
  the bucket with every text file of the build, and names the files that nothing names, with their addresses. The three deploy
  workflows run it and print the list in the run summary. A file of a hidden picture is on the list with its reason, also when a page
  still names it; what is hidden is the one list that the upload reads (`hiddenRule` in
  [`withheld.ts`](../../tools/media/lib/withheld.ts)). It deletes nothing: a person deletes the objects in the Cloudflare dashboard
  and purges the addresses.
- **The release must be public.** The tool's message for a 404 says that GitHub gives no file of a draft release.

### 6d. The tile archives

[`publish-tiles.mjs`](../../tools/deploy/publish-tiles.mjs) uploads the PMTiles archives of the atlas to
`morocco/tiles/<name>`. The archives are files of the same release. Their list is `derived/tiles/tiles.json`
(`{"v":1,"archives":[{"name","sha256","bytes"}]}`), written by
[`tools/maps/tile-list.mjs`](../../tools/maps/tile-list.mjs). The tool uploads the archives that the bucket does not
hold and saves `morocco/_meta/tiles-manifest.json` last. It never deletes. An archive that the manifest does not name
and the bucket holds is read first: the right bytes are taken into the manifest, other bytes stop the run before the first
write. It refuses a changed archive under a name
that the bucket has already: an archive is read by position, so old and new parts under 1 name would mix on a
visitor's map. It has `--plan-only`, `--require-complete` and `--max-writes` like the media tool.

### 6e. The smoke test

[`smoke.mjs`](../../tools/deploy/smoke.mjs) sends plain GET and HEAD requests to a host and writes nothing. It
accepts only the 2 hosts or a loopback address. With `--wait-seconds` it runs all checks again every 15 seconds
until they pass or the time is over. The deploy workflows wait up to 600 seconds: a new Custom Domain needs some
minutes, and the edge may give a page that is 300 seconds old.

The checks of the host:

- the home page: status 200, `no-cache`, an ETag (or the tag of section 5), every header of section 4b, no cookie;
- a 304 for `If-None-Match`, a 200 for HEAD, a 405 for POST;
- `/robots.txt` (open or closed, as `--robots` says), the sitemap and each sitemap that it names, `/llms.txt`;
- a sample of pages (`--sample`, default 20) and up to 5 of the pages that the deploy changed. With `--dist` each is
  compared with the built file, so the test proves that the new build is the one that is served;
- up to 5 preview cards that the pages name;
- a 404 for an unknown address, whose bytes are those of the built `404.html` (and a 410 with those of `410.html`), and
  for `/_meta/manifest.json`; a 301 for a page without its slash; a 301 for the
  first former address of the redirect table;
- `/assets/site.css` and **every other stylesheet and script** in the manifest of the build (`.css`, `.js`, `.mjs`, in
  any folder), byte for byte. When 1 differs, the test
  asks with HEAD, which the Worker answers from the bucket, and says which is old: the file in the bucket or the copy
  at the edge;
- the JSON files that the search reads first (`/search/*.json`) and 12 of those that hold the words, byte for byte;
- a font that is kept for a year; a few media files, whole and in a part; the IndexNow key file when the key is set.

**The 4 parts** ([`smoke-parts.mjs`](../../tools/deploy/smoke-parts.mjs), `--parts`). The deploy workflows name all
4, so a deploy cannot end green with 1 missing:

| Part | What is asked | Needs |
|---|---|---|
| `atlas` | the page `/land/atlas/`, `/atlas/index.json`, 2 files of points, the first and last part of each tile archive | `derived/tiles/tiles.json` |
| `media` | 1 picture of each pack family; the museum holds no other kind of media (`MEDIA_KINDS` is empty, D71) | `derived/media/` (Set 7) |
| `texts` | `/search/text/index.json`, a search for the word "Atlas", the passage found and its page | texts in the build |
| `graph` | `/api/graph/health`, and the fixed question `neighbours?id=period/almoravids&limit=5` | the graph Worker |

A missing part is a failed check, and its detail names the workflow that brings it. 1 state is a warning and not a
failure: the graph Worker answers and its database is empty or rests. The museum is complete without that database.
A graph Worker without its secrets, a graph Worker whose `NEO4J_URI` names another instance, or a site Worker
without the binding, is a failure.

**The files of the parts.** 2 parts read a file of the commit before they ask the host (`partFiles()`):

| Part | File | The tool that writes it |
|---|---|---|
| `atlas` | `derived/tiles/tiles.json` | `tools/maps/tile-list.mjs` |
| `media` | `derived/media/packs.json`, with the `files-*.jsonl` beside it | `tools/media/pack.ts` |

`node tools/deploy/smoke.mjs --files-only --media-index derived/media --parts "atlas,media,texts,graph"` asks no
host. It only looks whether these files are there. For each missing file it prints 1 sentence that names the file
and the tool, and it ends with exit code 1. The deploy workflows run it before they publish (section 8).

### 6f. IndexNow

[`indexnow.mjs`](../../tools/deploy/indexnow.mjs) is the last step of a production deploy. It sends the changed
page addresses to `https://api.indexnow.org/indexnow`, at most 10,000 in a request. It announces only
`https://morocco.islam.museum`; UAT is never announced. The key is the repository secret `MOROCCO_INDEXNOW_KEY`. The
deploy workflow gives it to the site Worker as the Worker secret `INDEXNOW_KEY`, and the Worker serves it at
`/<key>.txt` as the proof that the host holds the key. The tool never prints the key or the address of the key file.
A failure of IndexNow is a warning and never fails the deploy: the pages are live either way.

## 7. The guards

| Guard | Where | What it stops |
|---|---|---|
| Who may start | first step of every workflow that holds a secret | a run by anyone but the owner or an admin |
| Only from `main` | `deploy.yml`; `media.yml` for production; `neo4j-sync.yml` for a run that writes | production from a branch |
| Checks, tests, build, checks of the built site | `deploy.yml`, `deploy-uat.yml`, before the publisher | a broken build |
| The files of the smoke test | `smoke.mjs --files-only`, an early step of both deploy workflows | a deploy that publishes and then fails, because the commit never held the media index or the tile list |
| Two whole builds compared | `validate.yml` (`npm run check:deterministic`) | a page that changes without a change of the data |
| The least number of nodes | `MIN_NODES` in `neo4j-sync.yml`; `npm run graph:min-nodes` prints it, `check:launch` compares | a sync of a checkout that lost its records |
| The launch check | `deploy.yml` (`npm run check:launch`) | a public host with an empty hall or an unverified claim |
| Media and tiles complete | `--require-complete` in both deploy workflows; never skipped | pages without their pictures or their map |
| Bucket and key | `lib/guard.mjs`, in every store call | any key outside `morocco/`, any other bucket |
| `min_pages` | `refusals()`; `MIN_PAGES` in the 3 deploy workflows | an empty build, and a build that lost many of its pages |
| `max_writes` | `refusals()`, `mediaRefusals()`, `tileRefusals()` | a publish that costs more than expected |
| 2% deletes | `refusals()` | a build that lost files |
| Marks before writes | `publish()` | a killed run that leaves unknown state |
| Manifest last | `publish()` | a half deploy that looks complete |
| Graph Worker first | step order in the deploy workflows | a site Worker bound to a Worker that does not exist |
| Smoke test | after the Workers are deployed | a deploy that ends green and does not serve the build |
| This museum's graph instance | `configFrom()` in `tools/graph/neo4j.ts`; `connect()` and `heartbeat()` in the graph Worker | a query or a write to the instance of another museum |
| No timer | `workflow_dispatch` is the only trigger of every workflow that holds a secret; tests refuse another | a sync, a heartbeat or a deploy that nobody started |
| Queue | `concurrency` in every workflow; a run that can write is never cancelled | 2 runs that write at once |

## 8. The workflows

All workflows are in `.github/workflows/`. Every action is pinned to a full commit hash. Each workflow asks for
`contents: read` only, checks out with `persist-credentials: false`, has a queue and a time limit, and takes its
Node version from [`.nvmrc`](../../.nvmrc).

**The guard of who may start.** In every workflow that holds a secret, the first step is the same script. It allows
the repository owner, or a collaborator whose permission on the repository is `admin`. It tests both `github.actor`
and `github.triggering_actor`, so a re-run by another person is tested too. The step holds no secret.

| Workflow | Starts | Guard | Inputs (default) |
|---|---|---|---|
| [`deploy.yml`](../../.github/workflows/deploy.yml), "Deploy production" | by hand | owner or admin, and only from `main` | `plan_only` (false), `max_writes` ("20000"), `allow_deletes` (false), `announce_all` (false) |
| [`deploy-preview.yml`](../../.github/workflows/deploy-preview.yml), "Deploy production preview" | by hand | owner or admin, and only from `main` | `plan_only` (false), `max_writes` ("20000"), `allow_deletes` (false) |
| [`deploy-uat.yml`](../../.github/workflows/deploy-uat.yml), "Deploy UAT" | by hand | owner or admin, any branch | `plan_only` (false), `max_writes` ("20000"), `allow_deletes` (false) |
| [`media.yml`](../../.github/workflows/media.yml), "Media" | by hand | owner or admin; production only from `main` | `environment` (uat), `plan_only` (false), `max_writes` ("20000") |
| [`neo4j-sync.yml`](../../.github/workflows/neo4j-sync.yml), "Neo4j sync" | by hand only | owner or admin; a run that writes only on `main` | `dry_run` (true), `allow_large_delete` (false) |
| [`neo4j-awake.yml`](../../.github/workflows/neo4j-awake.yml), "Neo4j keep awake" | by hand only | owner or admin | none |
| [`neo4j-check.yml`](../../.github/workflows/neo4j-check.yml), "Neo4j connection check" | by hand | owner or admin | none |
| [`cloudflare-check.yml`](../../.github/workflows/cloudflare-check.yml), "Cloudflare secrets check" | by hand | owner or admin | none |
| [`validate.yml`](../../.github/workflows/validate.yml), "Validate" | every pull request, every push to `main` | none; it holds no secret | none |

The 3 Neo4j workflows are described in [09-graph-service.md](09-graph-service.md).

No workflow that holds a secret has a timer, and none holds a recipe for one. In each of them `workflow_dispatch` is
the only trigger, the guard of the owner or an admin is the first step, and no condition skips that step. The tests
hold this for all 8 (`tests/deploy/workflows.test.js`; for the sync and the keep-awake run also
`tests/graph-workflow.test.ts`). A timer is a decision of the owner; it needs a change of the workflow and of its
tests (decision D37).

### The production preview

While the museum is being built, the founder can show it at `https://morocco.islam.museum` with "Deploy production
preview" (decision D78). It is the production deploy with three differences: the launch check lists its open points
and does not stop the run; the site Worker is deployed with
[`wrangler.preview.toml`](../../workers/site/wrangler.preview.toml), the production file with `ROBOTS = "noindex"`,
so every answer says `noindex, nofollow` and `/robots.txt` closes the site; no IndexNow key is set and nothing is
announced. The smoke test asks for a closed host. It writes to the production folder and deploys the production
Worker, so it shares the queue `deploy-production` with the production deploy.

The museum opens with one run of "Deploy production": it deploys `wrangler.production.toml` over the preview, and
the launch check must pass. Start that run with `announce_all`, because no page was announced before it; if its smoke
test fails, the next run needs `announce_all` again. Once the museum is open, the preview is not started again: it
would close the museum. It is removed after the launch.

A preview needs what every deploy needs: the commit holds the media index and the tile list (so the atlas is merged
first), the release `media-packs` is public, and "Media" has run for production. A plan-only run goes on past a
missing file, so a green plan does not prove that a real run will pass: read its warnings.

### The steps of a deploy

`deploy.yml`, in order:

1. the guard; check out; Node; `npm ci`;
2. the files of the smoke test (`smoke.mjs --files-only`, section 6e). The smoke test of step 10 reads the tile
   list and the media index from the commit. When 1 of them is absent, the run stops here: before the checks, before
   any step that holds a secret, and before anything is published. The message names the missing file and the tool
   that writes it;
3. `npm run check:data`, `npm test`, `npm run build`, `npm run check:built`;
4. the launch check, `npm run check:launch` ([`tools/check/launch.ts`](../../tools/check/launch.ts), decision D24).
   It holds the points of fullness: no hall without records, no claim that still waits to be verified, the index of
   the media packs in git, and others. An open point stops the deploy;
5. the question whether the cleanup of islam.museum spares the folder `morocco/` of the shared buckets
   ([`protected-folder.mjs`](../../tools/deploy/protected-folder.mjs)): it reads the list in that script on GitHub, and an
   answer that it cannot read stops the run. "Media" asks the same before its first upload. Then
   the media check (`publish-media.mjs --require-complete`) and the tile check
   (`publish-tiles.mjs --require-complete`). The media check also fails while the bucket holds a file that the records
   withhold; it deletes nothing. Neither is ever skipped: no step of a deploy depends on whether a file
   exists. Then `hidden-media.mjs` names the media that no page names any more (section 6c).
   Then both Workers are bundled with `wrangler deploy --dry-run`, without a secret, so that a mistake in one of them
   stops the run before the first file is published;
6. the publisher. **A plan-only run ends here**: every later step has `if: ${{ !inputs.plan_only }}`, and no step up
   to this one holds the API token. In a plan-only run, steps 2, 4 and 5 report what they find and the run goes on
   to the plan (`continue-on-error`);
7. set the 4 `NEO4J_` secrets of the graph Worker (the step fails when 1 is empty); then deploy it;
8. set the site Worker's secret `INDEXNOW_KEY` (a warning, and no key, when the repository secret is not set);
9. deploy the site Worker;
10. the smoke test with all 4 parts, for up to 600 seconds;
11. the deploy record in the run summary; IndexNow.

`deploy-uat.yml` is the same with the UAT files, with 3 differences. It has no IndexNow step and sets no site Worker
secret. It fetches `main` before the checks, because any branch may go to UAT and the check `addresses` needs the
published version. It does not stop on the launch check: the test host may show a museum that is not full, and the
run summary lists the open points (`launch.ts --list`).

`media.yml` runs `npm ci`, fetches `main`, runs the checks of the records and the tests, then the tile tool, then the media tool, for the chosen environment.

`cloudflare-check.yml` only reads. It checks that the 5 Cloudflare secrets are set, that the token is active and
can read the Workers, the 2 buckets and the zone, and that the R2 keys can read 1 key of each bucket.

`validate.yml` has 2 jobs. `validate` runs the type check, the checks of the records, the tests, the build and the
checks of the built site. It lists the open points of the launch check in the run summary and does not stop on
them. Then it builds a sample twice and compares the 2 results. `browser` runs `npm run check:browser`.

### The secrets, by name

| Secret | Used by | For |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | deploy, deploy-preview, deploy-uat, media, cloudflare-check | the R2 address; Wrangler |
| `CLOUDFLARE_API_TOKEN` | deploy, deploy-preview, deploy-uat, cloudflare-check | Wrangler: deploy a Worker, set its secrets |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | deploy, deploy-preview, deploy-uat, media, cloudflare-check | the S3 API of R2: the publishers |
| `MOROCCO_INDEXNOW_KEY` | deploy, cloudflare-check | the Worker secret `INDEXNOW_KEY`; the smoke test; IndexNow |
| `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE` | deploy, deploy-preview, deploy-uat, neo4j-sync, neo4j-awake, neo4j-check | the secrets of the graph Worker; the sync and the 2 small tools |

[`tests/deploy/workflows.test.js`](../../tests/deploy/workflows.test.js) holds the rules: a secret stands only in
the `env` of 1 step; no secret is an argument of a command; no expression stands inside a script; no script prints
its environment. A value goes to Wrangler as JSON on standard input (`wrangler secret bulk`). No document and no log
holds a value.

## 9. The local preview

```
npm run build
node tools/dev/serve.mjs --dist dist --port 4321
```

[`serve.mjs`](../../tools/dev/serve.mjs) runs the Worker's own code against a stand-in bucket that reads folders on
disk ([`bucket.mjs`](../../tools/dev/bucket.mjs)). So headers, redirects, the 404 page and range requests are those
of the live host. It listens on `127.0.0.1` only.

| Option | Meaning |
|---|---|
| `--dist` | the build; it stands for `morocco/site/`, and `dist/_meta/redirects.json` for the redirect table |
| `--media`, `--tiles` | folders that stand for `morocco/media/` and `morocco/tiles/` |
| `--robots` | `allow` (default) or `noindex` |
| `--indexnow-key` | a key to serve at `/<key>.txt` |
| `--graph` | the origin of a graph service on this machine; without it `/api/graph/*` answers 503 |

What differs from the live host: there is no edge cache, the Worker's memory is cleared before every request, and
text is not compressed. [`graph-local.mjs`](../../tools/dev/graph-local.mjs) gives a graph service on the same
machine ([09-graph-service.md](09-graph-service.md), section 10).

### 9a. The proof of the whole path

```
npm run build
npm run prove                 # node tools/dev/prove-path.mjs --record state/marinid-sultanate
```

[`prove-path.mjs`](../../tools/dev/prove-path.mjs) runs every tool of a deploy in its order, on one machine, with
the stand-ins of the tests in place of the bucket and the database. It calls no service and reads no secret.

| Step | What it proves | The tool of a deploy that it runs |
|---|---|---|
| 1 | The build is one that the publisher accepts | `loadBuild` of `tools/deploy/publish.mjs` |
| 2 | A plan-only run writes nothing; the stand-in bucket counts its objects | `publish`, `planOnly: true` |
| 3 | A real run writes every file, and every key begins with `morocco/` | `publish` |
| 4 | A second run of the same build has nothing to write and nothing to delete | `publish`, `planOnly: true` |
| 5 | The records project into a graph, the sync loads it, the graph Worker's code answers | `tools/dev/graph-local.mjs` (`tools/graph/project.ts`, `sync.ts`, `workers/graph`) |
| 6 | The site Worker's code serves what the publisher wrote | `workers/site` through `tools/dev/serve.mjs` |
| 7 | The smoke test of a deploy passes, with the part `graph`, and with the part `texts` when a text of the build holds the word that the part looks up ("Atlas"; until then the launch check has a point for it) | `tools/deploy/smoke.mjs` |
| 8 | A word of the texts is found through the site with the code of the search page: the index, the file of the word, the passage, its page | `site/scripts/search-text.js` |
| 9 | One record of the museum answers as a page, and the graph service behind the site gives its links | the site Worker and the graph Worker together |
| 10 | With `--media <folder>`: a picture comes from the bucket with its full length | the site Worker |

The workflow `validate` runs it after the build, so every commit proves the path. The real Workers runtime is not
part of it: `tests/workers/site-workerd.test.js` starts both Workers in that runtime from their configuration
files. A deploy to the test host is the only step that this proof cannot stand for, and the founder starts it.

## 10. The runbook: who starts what, and what to do when a deploy fails

The steps below apply when the launch check is clear. The rehearsal figures are estimates for the named build. Recalculate them for the final import.

### The standing rule

**Only the founder starts a deploy, media or Neo4j sync workflow. Plan-only runs and dry runs are included.** Agents
prepare the run, say which workflow and which inputs, and ask (decision D20). The plan allows the builder to start
`validate`, `cloudflare-check` and `neo4j-check`; the guard of section 8 still applies to the last 2.

### Before the first deploy

1. **The secrets.** "Cloudflare secrets check" and "Neo4j connection check" read with each secret and change
   nothing.
2. **The media release.** The packs and the tile archives are files of the release `media-packs` of this
   repository. The release must be public, not a draft: the tools get a 404 for every file of a draft.
3. **Media first.** Start "Media" for the environment. It uploads the tiles, then the media. The deploy workflow
   stops when a file of the index is not in the bucket.
4. **Plan each step first.** Start with the Media plan for UAT at step 4. The first site plan is Deploy UAT at step 8. Read the Class A operation count and any guard warnings before setting the limit for the corresponding write.
5. **The graph database can wait.** A deploy passes while the database is empty; the smoke test prints a warning.
   The first sync is in [09-graph-service.md](09-graph-service.md), section 6. It needs no new deploy.

### First publication

The founder runs every workflow in this table, including the plans. Use GitHub Actions, select the named workflow, choose Run workflow and select the `main` branch. In the table, N is the preceding plan’s Class A operation count rounded up to the next thousand. Media uses the larger of the media and tile plans because both steps use the same limit. The secrets are `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `MOROCCO_INDEXNOW_KEY`, `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE`.

| Step | Workflow | Fields, exact values | Green looks like |
|---|---|---|---|
| 1 | Cloudflare secrets check | none | the token is active; both buckets are listed |
| 2 | Neo4j connection check | none | connected; "Last sync: none" |
| 3 | (no workflow) make the release `media-packs` public | `gh release edit media-packs --repo amado2k5/morocco-museum --draft=false` | `gh release view media-packs --repo amado2k5/morocco-museum --json isDraft --jq .isDraft` prints `false` |
| 4 | Media | `environment` uat; `plan_only` ticked; `max_writes` 20000 | the plan with its number |
| 5 | Media | `environment` uat; `plan_only` cleared; `max_writes` N | the uploads agree with the two plans. Repeat step 4 and check that no writes remain |
| 6 | Neo4j sync | `dry_run` ticked; `allow_large_delete` cleared | the plan agrees with the current commit’s offline projection |
| 7 | Neo4j sync | `dry_run` cleared; `allow_large_delete` cleared | repeat step 2 and check the node and relationship counts against the plan |
| 8 | Deploy UAT | `plan_only` ticked; `max_writes` 20000; `allow_deletes` cleared | the plan; the launch points printed are 0 |
| 9 | Deploy UAT | `plan_only` cleared; `max_writes` N; `allow_deletes` cleared | every check of the smoke test passed |
| 10 | (no workflow) look at `https://uat-morocco.islam.museum` | the list "What to look at" | the pages, search, tiles, notices and links pass, including the graph fallback |
| 11, 12 | Media | `environment` production, `plan_only` ticked then cleared, `max_writes` 20000 then N | as 4 and 5. Repeat step 11 with the plan box ticked and the limit at 20000 |
| 13, 14 | Deploy production | `plan_only` ticked then cleared, `max_writes` 20000 then N, `allow_deletes` cleared, `announce_all` cleared for step 13 and ticked for step 14 | as 9, at `https://morocco.islam.museum`; check the number of addresses IndexNow received and any warnings |
| 15 | Deploy production, a second time, on the same day, after the founder merges the separate one-line changelog pull request | `plan_only` ticked then cleared; `max_writes` 20000 then N; `allow_deletes` cleared; `announce_all` cleared | the plan shows only the expected changes and the smoke test checks every stylesheet and script |
| 16 | Neo4j connection check, two days later | none | "Last heartbeat" is less than a day old |

If a preview already exists, compare its manifest with the planned build. If the graph already has a sync, check its revision and read the planned changes and deletions before authorising a new sync. The local smoke test used stand-ins for the media and omitted the atlas. Verify the actual tiles on UAT.

### The shared allowance

The local rehearsal on 28 December 2026 used the catalogue at `1133d20`. The manifest listed 18,478 files. The publisher adds the redirect table and four writes for progress, the manifest and the deployment record. The estimate for an empty host is 18,483 site operations. The 419 media files and 12 pack saves counted 431 operations. The two tile archives and their manifest counted 3. The total was **18,917 for one host** and **37,834 for both**, or **3.7834%** of the monthly million. The two sites share one graph. The offline projection counted 9,451 nodes and 17,197 relationships.

Before step 5, read the remaining allowance in the Cloudflare R2 dashboard. On the same day, read the protected prefixes in `scripts/r2-cleanup.mjs` on the main branch of islam.museum. Record the result in the founder’s list and stop before step 5 if `morocco/` is missing. On 28 December 2026, the R2 Standard rate was $4.50 per million Class A operations above the free allowance, rounded up to a whole million. If this rehearsal's writes cross the free limit by any amount up to a million, the additional billed unit costs $4.50. Waiting for the next month's allowance covers these writes at no charge if enough remains then. [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/).

A change to the head, header or footer rewrites all affected pages. Group these changes into one deploy.

The founder checks the remaining monthly allowance before the plan. Count one operation per file through 64 MiB. For a larger file, divide its size by 32 MiB, round up and add two. Use the plan for the chosen host and round up to the next thousand for the write limit.

### Delete a hidden picture

Read “Files to delete” in [the picture review](picture-review.md). In both `islam-museum-uat` and `islam-museum-search`, remove only the listed objects below `morocco/media/`. For each listed base, check `<base>-400.avif`, `<base>-960.avif`, `<base>-1920.avif`, `<base>-veil.avif` and `share/<base>.jpg`. In the `islam.museum` zone, purge each individual URL under `https://morocco.islam.museum/media/` and `https://uat-morocco.islam.museum/media/`. Open each address and verify a 404. A browser may retain an earlier copy for a year.

### What to look at

On UAT, check the home page, the atlas, the story shows, the Arabic lists and the connections explorer. Try a search in Arabic and in Latin letters. Open a source link and a picture with a notice. Test the site with the graph unavailable.

After step 9, check the two statements on the [privacy page](../../content/en/pages/privacy.md).

- **Line 37, edge counts.** In the Cloudflare dashboard for the `islam.museum` zone, filter the analytics to the UAT host. Record what it counts. Check Network response headers and Storage cookies in the browser developer tools to verify whether counting uses a cookie.
- **Line 41, the bridge script.** Reload UAT with Network open in a browser with a built-in assistant and again in one without it. Inspect the requests for `/.webmcp/bridge.js` and any requests it initiates. Record the destination, payload and response in each browser. Compare the observations with the description of the script.

### When a run fails

| The step that failed | What it means | What to do |
|---|---|---|
| The guard | the person is not the owner or an admin, or production was started from a branch | start it as the owner, from `main` |
| Checks, tests, build | the commit is not fit to publish; nothing was written | fix the cause on a branch; never weaken a check |
| The files that the smoke test reads | the commit holds no `derived/media/packs.json` or no `derived/tiles/tiles.json`; nothing was written | run the tool that the message names (`tools/media/pack.ts`, `tools/maps/tile-list.mjs`), commit what it wrote, start the deploy again |
| Launch check | the museum is not full; the log lists each open point; nothing was written | close the points; a plan-only run still prints the plan |
| Media: "in the bucket with other bytes" | a picture was made again under its old name; nothing was written | give the changed file a new name in its record, pack again (`tools/media/pack.ts`), start "Media" again |
| Media check, tile check | a file of the index is not in the bucket | start "Media" for this environment, then the deploy again |
| Publisher: "refused" | a guard of section 6b; nothing was written | read the sentence; if the number is expected, start again with the input it names |
| Publisher: "is not a manifest of version 1" | an object under `morocco/_meta/` is not what the tool wrote | look at the object before any new run |
| Publisher: stopped while uploading or deleting | the run saved its progress | start the workflow again; it resumes from the progress manifest |
| Media: HTTP 404 for a pack | the release is a draft, or the file is not attached to it | make the release public or attach the file; start "Media" again |
| Set the graph Worker's secrets | a `NEO4J_` secret of the repository is empty | set the secret; start the deploy again |
| Deploy a Worker | Wrangler failed; the files are already published | read Wrangler's message; start the deploy again |
| Smoke test | the files are published; a check does not hold | see below |
| IndexNow | only a warning | nothing; the pages are live |

**A failed smoke test.** The run summary lists each failed check with its detail.

- "the edge still gives an old copy; the bucket holds another file": the bucket and the edge disagree. The test has
  asked again for up to 600 seconds, which is longer than the 300 seconds of an edge copy. This is the state that
  the clock of section 4c must prevent, so treat it as a defect.
- "the file in the bucket differs from the built one": the bucket does not hold the file of this build.
- A part is missing: the detail names the workflow, in most cases "Media".
- "the graph Worker has no connection to its database", or "the database refused the name or the password": the 4
  `NEO4J_` secrets.
- "the secret NEO4J_URI does not name the instance of this museum": the secret holds the address of another
  instance. The Worker asked that database nothing. Set the secret to the address of this museum's instance, whose
  id is `GRAPH_INSTANCE` in the configuration file of the Worker, and start the deploy again.
- A warning that the graph database is empty or rests does not fail the run
  ([09-graph-service.md](09-graph-service.md), section 9).

A deploy whose smoke test failed has published its pages and has told IndexNow nothing. Start the next production
deploy with `announce_all`, so that IndexNow is told of every page.

## 11. Roll back

There is no roll-back tool. A roll back is a deploy of an earlier state:

1. Production is deployed only from `main`. So bring `main` to the earlier state with a revert, through a pull
   request.
2. The founder starts "Deploy production". The publisher writes the files that differ from the live manifest and
   deletes the files that the earlier build does not have. If that is more than 2% of the live files, the run needs
   `allow_deletes`.
3. `wrangler deploy` in the same run puts the Worker code of that commit in place.

Media and tiles are never deleted and a name never changes its bytes, so an earlier build finds its files. The test
"a run killed at any request: the earlier commit and the later commit both restore every byte" in
[`publish.test.js`](../../tests/deploy/publish.test.js) proves that a publish of an earlier commit restores the
bucket, also after a killed run.

## 12. Tests

All run with `npm test`.

| File | What it holds |
|---|---|
| [`tests/workers/site-route.test.js`](../../tests/workers/site-route.test.js) | the pure rules: paths, kinds, content types, cache policy, ranges, redirects, headers |
| [`tests/workers/site-worker.test.js`](../../tests/workers/site-worker.test.js) | the handler in Node: every answer of section 4, the edge copy and its clock, the folder, the 4 promises |
| [`tests/workers/site-workerd.test.js`](../../tests/workers/site-workerd.test.js) | both Workers in the local Workers runtime, started from the 4 configuration files; the graph binding; no request log |
| [`tests/deploy/guard.test.js`](../../tests/deploy/guard.test.js) | keys and buckets; the Wrangler files against `environments.mjs` |
| [`tests/deploy/publish.test.js`](../../tests/deploy/publish.test.js) | the plan, the guards, the order, resume, runs killed at every request |
| [`tests/deploy/publish-media.test.js`](../../tests/deploy/publish-media.test.js), [`publish-tiles.test.js`](../../tests/deploy/publish-tiles.test.js) | the 2 other publishers |
| [`tests/deploy/manifest.test.js`](../../tests/deploy/manifest.test.js), [`s3-store.test.js`](../../tests/deploy/s3-store.test.js), [`indexnow.test.js`](../../tests/deploy/indexnow.test.js) | the manifest, the S3 client and the store, IndexNow |
| [`tests/deploy/serve-smoke.test.js`](../../tests/deploy/serve-smoke.test.js), [`smoke-parts.test.js`](../../tests/deploy/smoke-parts.test.js) | the smoke test against the local server; each part taken away in turn |
| [`tests/deploy/workflows.test.js`](../../tests/deploy/workflows.test.js) | the workflows: by hand, the guard, pinned actions, secrets, step order, plan-only |

A test that needs files of a later set waits: it is skipped with a condition that it reads from the files, so it
turns itself on when they arrive (decision D22). Today this holds for the test of the media index in
`smoke-parts.test.js` (`NO_MEDIA`), and for the tests of the tile list in `publish-tiles.test.js` and of the tile
archives in `site-workerd.test.js` (`NO_LAND`).

## 13. Decisions

Entries in [decisions.md](decisions.md):

- **D1**, **D21**: the engine is copied and adapted, not written again.
- **D14**: stylesheets and scripts keep stable names; the Worker judges the age of its edge copies itself; the smoke
  test compares every stylesheet and script with the build.
- **D20**: the builder does not start deploy, media or Neo4j sync workflows, plan-only runs included.
- **D22**: a test that needs files of a later set waits with a condition; it is never weakened.
- **D23**: the check `residue`.
- **D24**: rules run on every commit; fullness runs before a launch (`npm run check:launch`).

Reasons that the code gives. Decision **D39** keeps them:

- **A second configuration file for UAT**, not a Wrangler environment: nothing is inherited by mistake.
- **No `workers.dev` address and no preview address**: they would be second hosts with the same pages.
- **The manifest is the inventory**: the tools never list the bucket, so they cannot see or touch another folder.
- **The manifest is written last, and marks are written first**: a run can be killed at any moment and gets no
  chance to say how far it came.
- **The 2% delete limit and the write budget**: a broken build and an unexpected bill both stop before the first
  write.
- **Media and tiles are never deleted, and a name never means other bytes**: browsers and the edge keep them for a
  year.
- **`img-src blob:` in the page policy**: the comment in `route.js` says that the atlas draws each map tile from a
  blob address.
- **The Permissions-Policy names only features that today's browsers know**: the comment in `route.js` says that
  Chromium writes a console warning for a name it does not know.
- **`ROBOTS` must be exactly `allow`**: a mistake closes the host; it never opens it.
- **A failure of IndexNow is a warning**: the pages are live either way.
- **An empty or resting graph database is a warning in the smoke test**: every page is complete without it.
