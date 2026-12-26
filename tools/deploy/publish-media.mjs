#!/usr/bin/env node
// Publishes the museum's media (image derivatives, sound, 3D models) to R2. The media are not in git: they travel
// as packs, plain tar files attached to one release of this repository. An index of every media file is in git
// (derived/media/). This tool uploads the files of the index that the bucket does not hold yet.
// Run only by .github/workflows/media.yml, which the founder starts. The tests use an S3 held in memory.
//
//   node tools/deploy/publish-media.mjs --environment <production|uat> [--index derived/media] [--plan-only]
//        [--require-complete] [--max-writes 20000] [--concurrency 32] [--commit <sha>] [--time <ISO time>]
//   Environment variables: CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
//
// The index:
//   derived/media/packs.json        {"v":1,"packs":[{"name":"pack-0001.tar","sha256":"<hex>","bytes":N,"files":N}]}
//   derived/media/files-<nn>.jsonl  one line for each file: {"k":"commons/12345-960.avif","h":"<sha256>","n":<bytes>,"p":"pack-0001.tar"}
// `k` is the path of the file under morocco/media/: the file is served at /media/<k>. A pack is a plain tar; the
// member that holds a file has the path `k` (or "media/<k>"). The packs are assets of the release with the tag
// "media-packs".
//
// What it does, in order: reads the index and, from the bucket, morocco/_meta/media-manifest.json (one read); finds
// the keys that are missing; prints the plan; applies the guards (--max-writes, any key outside morocco/media/, and any
// file that the bucket holds under the same name with other bytes); then, one pack at a time: downloads the pack, checks its SHA-256, uploads the members that
// are needed (each checked against its own SHA-256), and saves the media manifest.
// It uploads only what the records allow: a media record publishes the file, its licence class may be copied, a person
// looked at the picture, and no flag withholds it (tools/media/lib/withheld.ts). Every other file of the index is left
// out, and the plan names it with the reason.
// It never deletes: a file that left the index stays in the bucket, and the plan says how many there are.
//
// A file of the index that the manifest of the bucket does not name is looked for in the bucket before anything is sent.
// So a manifest that is lost or not whole never leads to an overwrite: a file with the right bytes is taken into the
// manifest, and a file with other bytes stops the run.
//
// A name never means other bytes. Browsers and the edge keep a media file for a year, so after an overwrite some
// readers would see the old picture and some the new one. A changed file stops the run until it has a new name.
import { createHash } from 'node:crypto';
import { appendFileSync, createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MEDIA_PREFIX, META_PREFIX, contentType } from '../../workers/site/src/route.js';
import { isMain, parseArgs, wholeNumber } from './lib/args.mjs';
import { MEDIA_RELEASE, REPOSITORY, USER_AGENT, environment } from './lib/environments.mjs';
import { assertKey } from './lib/guard.mjs';
import { runPool, sleep, withRetry } from './lib/pool.mjs';
import { createS3, r2Endpoint } from './lib/s3.mjs';
import { classAOf, createStore } from './lib/store.mjs';
import { readTarIndex } from './lib/tar.mjs';
import { byCodeUnit } from './manifest.mjs';
import { CLASS_A_DOLLARS_PER_MILLION, DEFAULT_MAX_WRITES, SAME_KEY_SPACING_MS } from './publish.mjs';

export const MEDIA_MANIFEST_KEY = `${META_PREFIX}media-manifest.json`;
const HEX64 = /^[0-9a-f]{64}$/;
const PACK_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.tar$/;

/** Where the index is, unless --index says otherwise. */
export const MEDIA_INDEX = 'derived/media';

/** The key of a media file in the bucket: morocco/media/<k>, and nothing else. */
export function mediaKey(k) {
  if (typeof k !== 'string' || k === '') throw new Error(`refusing "${k}": a media file needs a path under ${MEDIA_PREFIX}`);
  return assertKey(`${MEDIA_PREFIX}${k}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Reading the index

/** Reads the index folder: returns { packs: Map(name -> { sha256, bytes, files }), files: Map(k -> { h, n, p }) }. */
export async function loadMediaIndex(dir = MEDIA_INDEX) {
  let packsFile;
  try {
    packsFile = JSON.parse(await readFile(join(dir, 'packs.json'), 'utf8'));
  } catch (error) {
    throw new Error(`${join(dir, 'packs.json')} cannot be read as JSON (${error.code ?? error.name})`);
  }
  if (packsFile?.v !== 1 || !Array.isArray(packsFile.packs)) throw new Error(`${join(dir, 'packs.json')} is not {"v":1,"packs":[...]}`);
  const packs = new Map();
  for (const pack of packsFile.packs) {
    if (!pack || !PACK_NAME.test(pack.name ?? '') || !HEX64.test(pack.sha256 ?? '') || !Number.isSafeInteger(pack.bytes) || pack.bytes <= 0) throw new Error(`${join(dir, 'packs.json')}: a pack is {"name":"<name>.tar","sha256":"<hex>","bytes":N,"files":N}, got ${JSON.stringify(pack)}`);
    if (packs.has(pack.name)) throw new Error(`${join(dir, 'packs.json')} names the pack ${pack.name} twice`);
    packs.set(pack.name, { sha256: pack.sha256, bytes: pack.bytes, files: Number.isSafeInteger(pack.files) ? pack.files : null });
  }
  const files = new Map();
  const names = (await readdir(dir)).filter((name) => /^files-[A-Za-z0-9]+\.jsonl$/.test(name)).sort(byCodeUnit);
  for (const name of names) {
    let lineNumber = 0;
    for await (const line of createInterface({ input: createReadStream(join(dir, name)), crlfDelay: Infinity })) {
      lineNumber += 1;
      if (line.trim() === '') continue;
      const where = `${join(dir, name)}:${lineNumber}`;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        throw new Error(`${where} is not JSON`);
      }
      if (!entry || !HEX64.test(entry.h ?? '') || !Number.isSafeInteger(entry.n) || entry.n < 0 || typeof entry.p !== 'string') throw new Error(`${where} is not {"k":"<path>","h":"<sha256 hex>","n":<bytes>,"p":"<pack>"}`);
      try {
        mediaKey(entry.k);
      } catch (error) {
        throw new Error(`${where}: ${error.message}`);
      }
      if (!packs.has(entry.p)) throw new Error(`${where} names the pack ${entry.p}, which packs.json does not list`);
      if (files.has(entry.k)) throw new Error(`${where}: the key ${entry.k} is in the index twice`);
      files.set(entry.k, { h: entry.h, n: entry.n, p: entry.p });
    }
  }
  return { packs, files };
}

// ---------------------------------------------------------------------------------------------------------------
// The plan (pure)

/** The index without the files that may not be uploaded, and those files with the reason. `whyNot(k)` gives the reason, or nothing. */
export function allowedIndex(index, whyNot) {
  if (typeof whyNot !== 'function') throw new Error('nothing is uploaded without the rule that says which files may be: whyNot is missing');
  const files = new Map();
  const leftOut = [];
  for (const [k, entry] of index.files) {
    const why = whyNot(k);
    if (why) leftOut.push({ k, why });
    else files.set(k, entry);
  }
  return { index: { packs: index.packs, files }, leftOut };
}

/**
 * What to upload. `live` is the media manifest of the bucket ({ files: { k: { h, n } } }) or null.
 * Returns the packs to download, each with the members it must give, in the order of the pack names.
 */
export function makeMediaPlan({ index: whole, live = null, classA = classAOf, whyNot = () => undefined }) {
  const { index, leftOut } = allowedIndex(whole, whyNot);
  const held = live?.files ?? {};
  const byPack = new Map();
  let missing = 0;
  const changedFiles = [];
  let writeBytes = 0;
  let fileOps = 0;
  for (const [k, entry] of index.files) {
    const there = held[k];
    if (there?.h === entry.h) continue;
    if (there) { changedFiles.push(k); continue; }
    missing += 1;
    writeBytes += entry.n;
    fileOps += classA(entry.n);
    if (!byPack.has(entry.p)) byPack.set(entry.p, []);
    byPack.get(entry.p).push({ k, h: entry.h, n: entry.n });
  }
  const packs = [...byPack.keys()].sort(byCodeUnit).map((name) => ({
    name, sha256: index.packs.get(name).sha256, bytes: index.packs.get(name).bytes,
    files: byPack.get(name).sort((a, b) => byCodeUnit(a.k, b.k)),
  }));
  // What the bucket holds and the records or the list of looks withhold. A hidden picture leaves the index too and has no
  // record, so the files that only the bucket has are asked about as well: the reason then begins with the id of the picture.
  const outside = Object.keys(held).filter((k) => !whole.files.has(k));
  const withheldLive = [
    ...leftOut.filter(({ k }) => held[k]),
    ...outside.map((k) => ({ k, why: whyNot(k) })).filter(({ why }) => why?.startsWith('media/') && !why.endsWith('publishes no file of this name')),
  ].sort((a, b) => byCodeUnit(a.k, b.k));
  const extra = outside.length;
  const perPack = new Map();
  for (const entry of whole.files.values()) perPack.set(entry.p, (perPack.get(entry.p) ?? 0) + 1);
  const miscounted = [...index.packs].filter(([name, pack]) => pack.files !== null && pack.files !== (perPack.get(name) ?? 0)).map(([name, pack]) => `${name}: packs.json says ${pack.files} files, the index lists ${perPack.get(name) ?? 0}`);
  // One write of the media manifest after each pack.
  const classAOps = fileOps + packs.length;
  return {
    first: !live,
    index: { files: index.files.size, packs: index.packs.size, bytes: [...index.files.values()].reduce((sum, e) => sum + e.n, 0) },
    liveFiles: Object.keys(held).length,
    leftOut, withheldLive,
    missing, changed: changedFiles.length, changedFiles: changedFiles.sort(byCodeUnit), extra, miscounted,
    writes: missing,
    writeBytes,
    packs,
    downloadBytes: packs.reduce((sum, p) => sum + p.bytes, 0),
    classA: classAOps,
    dollars: (classAOps / 1e6) * CLASS_A_DOLLARS_PER_MILLION,
  };
}

/** The first ten names of a list. */
const named = (keys) => `${keys.slice(0, 10).join(', ')}${keys.length > 10 ? ', ...' : ''}`;
/** The sentence about the files that the bucket holds under the same name with other bytes. It names the first ten. */
const changedNames = ({ changed, changedFiles }) => `${changed} media file(s) are in the bucket with other bytes (${named(changedFiles)}): browsers and the edge keep the old bytes for a year, so each of them needs a new name in the index and in its record`;

/** The guards. Returns one sentence for each guard that the plan breaks. */
export function mediaRefusals(plan, { maxWrites = DEFAULT_MAX_WRITES } = {}) {
  const out = [];
  if (plan.changed) out.push(changedNames(plan));
  if (plan.classA > maxWrites) out.push(`this upload needs ${plan.classA} Class A operations, more than max_writes (${maxWrites}): if that number is expected, start again with max_writes of at least ${plan.classA}`);
  return out;
}

/** How many of the files that are left out the plan names one by one. */
const SHOWN = 200;
const count = (n) => n.toLocaleString('en-US');
const megabytes = (n) => `${(n / 1048576).toFixed(2)} MB`;

export function formatMediaPlan(plan, { environmentName, bucket } = {}) {
  const lines = [];
  lines.push(`Media plan for ${environmentName} (bucket ${bucket}, folder ${MEDIA_PREFIX})`);
  lines.push(`  index:     ${count(plan.index.files)} files in ${count(plan.index.packs)} packs, ${megabytes(plan.index.bytes)}`);
  lines.push(plan.first ? '  live:      nothing. There is no media manifest in the bucket: this is the FIRST UPLOAD, and every file is uploaded.' : `  live:      ${count(plan.liveFiles)} files in the media manifest`);
  lines.push(`  to upload: ${count(plan.writes)} files, ${megabytes(plan.writeBytes)}`);
  lines.push(`  packs to download: ${count(plan.packs.length)} of ${count(plan.index.packs)}, ${megabytes(plan.downloadBytes)}${plan.packs.length ? `: ${plan.packs.slice(0, 8).map((p) => p.name).join(', ')}${plan.packs.length > 8 ? ', ...' : ''}` : ''}`);
  lines.push(`  Class A operations: ${count(plan.classA)} (about $${plan.dollars.toFixed(2)} at $${CLASS_A_DOLLARS_PER_MILLION.toFixed(2)} for a million, before the free million of the month)`);
  if (plan.withheldLive.length) {
    lines.push(`  WITHHELD AND IN THE BUCKET: ${count(plan.withheldLive.length)} file(s). This tool never deletes: a person must take them out of the bucket and out of its media manifest.`);
    for (const { k, why } of plan.withheldLive) lines.push(`    in the bucket and withheld: ${k}, ${why}`);
  }
  const live = new Set(plan.withheldLive.map(({ k }) => k));
  const absent = plan.leftOut.filter(({ k }) => !live.has(k));
  if (absent.length) {
    lines.push(`  LEFT OUT: ${count(absent.length)} file(s) of the index may not be uploaded:`);
    for (const { k, why } of absent.slice(0, SHOWN)) lines.push(`    ${k}: ${why}`);
    if (absent.length > SHOWN) lines.push(`    ... and ${count(absent.length - SHOWN)} more`);
  }
  if (plan.changed) lines.push(`  CHANGED under an old name: ${count(plan.changed)} file(s). None of them is uploaded: a changed file needs a new name.`);
  if (plan.extra) lines.push(`  note: ${count(plan.extra)} file(s) of the media manifest are no longer in the index. They stay in the bucket: this tool never deletes media.`);
  for (const m of plan.miscounted) lines.push(`  note: ${m}`);
  return lines;
}

// ---------------------------------------------------------------------------------------------------------------
// Packs

/** The address of a pack: an asset of the release in the repository. */
export const packUrl = (name, { repository = REPOSITORY, release = MEDIA_RELEASE } = {}) => `https://github.com/${repository}/releases/download/${release}/${encodeURIComponent(name)}`;

/** Makes the function that downloads one pack to a file. `fetch` is replaced in tests. */
export function releaseDownloader({ repository = REPOSITORY, release = MEDIA_RELEASE, fetch: get = fetch, attempts = 4, backoffMs = 5000, pause = sleep, timeoutMs = 45 * 60 * 1000, log = () => {} } = {}) {
  return (pack, file) => withRetry(`download ${pack.name}`, async () => {
    const response = await get(packUrl(pack.name, { repository, release }), { redirect: 'follow', headers: { 'user-agent': USER_AGENT, accept: 'application/octet-stream' }, signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      // GitHub answers 404 for every asset of a draft: nobody can download it before the release is public.
      throw new Error(`HTTP ${response.status}${response.status === 404 ? ` (the release "${release}" is still a draft, or this file is not attached to it: see the runbook, docs/engineering/06-hosting-and-deploy.md, section 10)` : ''}`);
    }
    await pipeline(Readable.fromWeb(response.body), createWriteStream(file));
  }, { attempts, backoffMs, pause, onRetry: ({ what, attempt, wait, error }) => log(`${what}: attempt ${attempt} failed (${error.message}); trying again in ${wait / 1000} s`) });
}

/** The SHA-256 and the size of a file on disk, read as a stream. */
export async function hashOf(file) {
  const hash = createHash('sha256');
  let bytes = 0;
  await pipeline(createReadStream(file), new Transform({
    transform(chunk, _encoding, done) {
      hash.update(chunk);
      bytes += chunk.length;
      done();
    },
  }));
  return { sha256: hash.digest('hex'), bytes };
}

// ---------------------------------------------------------------------------------------------------------------
// The upload

/**
 * One run against `store`. `download(pack, file)` writes a pack to `file`. Returns { published, plan, refused }.
 * `whyNot(k)` says why a file of the index may not be uploaded, or nothing; without it the function stops.
 * With `requireComplete`, nothing is written and the run fails when a file of the index that may be uploaded is not in the
 * bucket, and when the manifest of the bucket names a file that the records withhold.
 */
export async function publishMedia({
  store, index, whyNot, download, environmentName = 'uat', planOnly = false, requireComplete = false, maxWrites = DEFAULT_MAX_WRITES,
  concurrency = 32, commit = null, time = new Date().toISOString(), workDir = null, sameKeySpacingMs = SAME_KEY_SPACING_MS,
  log = console.log, now = Date.now, pause = sleep,
}) {
  if (typeof whyNot !== 'function') throw new Error('nothing is uploaded without the rule that says which files may be: whyNot is missing');
  const liveValue = await store.readJson(MEDIA_MANIFEST_KEY);
  if (liveValue !== null && (liveValue.v !== 1 || !liveValue.files || typeof liveValue.files !== 'object' || Array.isArray(liveValue.files))) {
    throw new Error(`${MEDIA_MANIFEST_KEY} is in the bucket and is not a manifest of version 1: look at it before publishing over it`);
  }
  const plan = makeMediaPlan({ index, live: liveValue, whyNot });
  for (const line of formatMediaPlan(plan, { environmentName, bucket: store.bucket })) log(line);

  if (requireComplete) {
    if (plan.changed) throw new Error(changedNames(plan));
    if (plan.writes > 0) throw new Error(`${plan.writes} media file(s) of the index are not in the bucket. Pages would show broken pictures: run the Media workflow for ${environmentName} first, then start this again`);
    if (plan.withheldLive.length) throw new Error(`${plan.withheldLive.length} withheld media file(s) are in the bucket (${named(plan.withheldLive.map(({ k }) => k))}): anyone can open them. Take them out of the bucket and out of its media manifest by hand, then start this again`);
    log(plan.leftOut.length
      ? `${count(plan.index.files)} media file(s) of the index may be shown and are in the bucket. ${count(plan.leftOut.length)} file(s) of the index were left out (see above), and none of them is in the bucket.`
      : 'Every media file of the index is in the bucket.');
    return { published: false, plan, refused: [] };
  }
  const refused = mediaRefusals(plan, { maxWrites });
  if (planOnly) {
    log('');
    if (refused.length) for (const r of refused) log(`A real run would be REFUSED: ${r}.`);
    else log('A real run would pass every guard.');
    log('Plan only: nothing was downloaded and nothing was written.');
    return { published: false, plan, refused };
  }
  if (refused.length) throw new Error(`refused: ${refused.join('; ')}`);
  if (plan.writes === 0) {
    log('Nothing to upload: the bucket holds every file of the index.');
    return { published: true, plan, refused: [] };
  }

  const current = { ...(liveValue?.files ?? {}) };
  let savedAt = -Infinity;
  let unsaved = 0;
  const saveManifest = async () => {
    const wait = sameKeySpacingMs - (now() - savedAt);
    if (wait > 0) await pause(wait);
    const files = Object.fromEntries(Object.keys(current).sort(byCodeUnit).map((k) => [k, current[k]]));
    unsaved = 0;
    await store.writeJson(MEDIA_MANIFEST_KEY, { v: 1, commit, time, files });
    savedAt = now();
  };

  // The manifest does not name these files. The bucket may hold them all the same: look before anything is sent.
  const there = new Set();
  const other = [];
  await runPool(plan.packs.flatMap((pack) => pack.files), async (f) => {
    const bytes = await store.readBytes(mediaKey(f.k));
    if (bytes === null) return;
    if (createHash('sha256').update(bytes).digest('hex') === f.h) there.add(f.k); else other.push(f.k);
  }, { concurrency });
  if (other.length) throw new Error(`refused: ${changedNames({ changed: other.length, changedFiles: other.sort(byCodeUnit) })}`);
  if (there.size) {
    log(`${count(there.size)} file(s) are in the bucket with the right bytes and were not in its manifest: they are taken into it and not sent again.`);
    for (const { files } of plan.packs) for (const f of files) if (there.has(f.k)) current[f.k] = { h: f.h, n: f.n };
    await saveManifest();
  }
  const packs = plan.packs.map((pack) => ({ ...pack, files: pack.files.filter((f) => !there.has(f.k)) })).filter((pack) => pack.files.length);

  const folder = workDir ?? await mkdtemp(join(tmpdir(), 'museum-media-'));
  let uploaded = 0;
  try {
    for (const [i, pack] of packs.entries()) {
      const file = join(folder, pack.name);
      log(`pack ${i + 1} of ${packs.length}: ${pack.name} (${megabytes(pack.bytes)}), ${count(pack.files.length)} files to upload`);
      try {
        await download(pack, file);
        const got = await hashOf(file);
        if (got.bytes !== pack.bytes || got.sha256 !== pack.sha256) throw new Error(`${pack.name} is not the pack that packs.json describes (its size or its SHA-256 differs): nothing of it is uploaded`);
        const members = await readTarIndex(file);
        const memberOf = (k) => members.get(k) ?? members.get(`media/${k}`);
        // Every member that is needed must be in the pack, with the size the index gives, before one is uploaded.
        for (const f of pack.files) {
          const member = memberOf(f.k);
          if (!member) throw new Error(`${pack.name} does not hold ${f.k}, which the index says it holds`);
          if (member.size !== f.n) throw new Error(`${pack.name} holds ${f.k} with ${member.size} bytes; the index gives ${f.n}`);
        }
        await runPool(pack.files, async (f) => {
          await store.uploadFile(mediaKey(f.k), { file, offset: memberOf(f.k).offset, size: f.n, sha256: f.h }, { contentType: contentType(f.k) });
          current[f.k] = { h: f.h, n: f.n };
          uploaded += 1;
          unsaved += 1;
        }, { concurrency });
      } finally {
        await rm(file, { force: true });
      }
      // The manifest is saved after each pack, so a run that fails later resumes at the pack that failed.
      await saveManifest();
      log(`  ${pack.name} done: ${count(uploaded)} of ${count(plan.writes)} files uploaded; media manifest saved`);
    }
  } catch (error) {
    // What was uploaded of the pack that failed is recorded too, so the next run sends only the rest.
    if (unsaved > 0) await saveManifest().catch((e) => log(`the media manifest could not be saved (${e.message})`));
    throw new Error(`${error.message}. ${count(uploaded)} of ${count(plan.writes)} files were uploaded. Start the workflow again: it sends only what is still missing.`, { cause: error });
  } finally {
    if (!workDir) await rm(folder, { recursive: true, force: true });
  }
  log(`media published: ${count(uploaded)} files uploaded from ${count(plan.packs.length)} pack(s), ${count(store.classA)} Class A operations.`);
  return { published: true, plan, refused: [] };
}

// ---------------------------------------------------------------------------------------------------------------
// The command line

const USAGE = 'usage: node tools/deploy/publish-media.mjs --environment <production|uat> [--index derived/media] [--plan-only] [--require-complete] [--max-writes 20000] [--concurrency 32] [--commit <sha>] [--time <ISO time>]';

/** The command line. `makeStore`, `download`, `whyNot` and `env` are replaced in tests. */
export async function main(argv, { env = process.env, log = console.log, makeStore = null, download = null, whyNot = null } = {}) {
  const options = parseArgs(argv, { values: ['environment', 'index', 'max-writes', 'concurrency', 'commit', 'time'], flags: ['plan-only', 'require-complete'] });
  if (!options.environment) throw Object.assign(new Error('--environment is needed'), { usage: true });
  const target = environment(options.environment);
  const index = await loadMediaIndex(options.index ?? MEDIA_INDEX);
  const store = makeStore
    ? makeStore(target)
    : createStore(createS3({
      endpoint: r2Endpoint(env.CLOUDFLARE_ACCOUNT_ID), bucket: target.bucket,
      accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      onRetry: ({ what, attempt, attempts, wait, error }) => log(`${what}: attempt ${attempt} of ${attempts} failed (${error.message}); trying again in ${wait / 1000} s`),
    }));
  const result = await publishMedia({
    store, index,
    // Read here and not at the top of the file: other tools take a name from this file and need no records.
    whyNot: whyNot ?? (await import('./lib/uploadable.ts')).readUploadRule(),
    download: download ?? releaseDownloader({ log }),
    environmentName: target.name, planOnly: Boolean(options['plan-only']), requireComplete: Boolean(options['require-complete']),
    maxWrites: wholeNumber(options['max-writes'], 'max-writes', { fallback: DEFAULT_MAX_WRITES }),
    concurrency: wholeNumber(options.concurrency, 'concurrency', { fallback: 32, min: 1 }),
    commit: options.commit ?? null, time: options.time ?? new Date().toISOString(), log,
  });
  if (env.GITHUB_STEP_SUMMARY) {
    const verdict = result.published ? 'Published.' : result.refused.length ? `A real run would be **refused**: ${result.refused.join('; ')}.` : 'Nothing was written.';
    appendFileSync(env.GITHUB_STEP_SUMMARY, `\n### Media (${target.name})\n\n\`\`\`\n${formatMediaPlan(result.plan, { environmentName: target.name, bucket: target.bucket }).join('\n')}\n\`\`\`\n\n${verdict}\n`);
  }
  // A plan that says a name has other bytes is a red run: nobody has to read the log to see it.
  if (options['plan-only'] && result.plan.changed) throw new Error(changedNames(result.plan));
  return result;
}

if (isMain(import.meta.url)) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}
