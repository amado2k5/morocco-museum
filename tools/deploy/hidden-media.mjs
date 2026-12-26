#!/usr/bin/env node
// Names every media file that is still in the bucket and that no page of the build names any more, and every file of a hidden
// picture, whatever a page says. What is hidden is one list, which the upload and tools/media/hidden-files.ts read too. Taking a picture off the
// pages does not take its files away: the media publisher never deletes, so the old address of the picture still answers.
// This tool only reads. A person deletes the files in the Cloudflare dashboard and purges the addresses there
// (docs/engineering/06-hosting-and-deploy.md, section 6c): the token of the workflows can do neither.
//
//   node tools/deploy/hidden-media.mjs --environment <production|uat> --min-pages <n> [--dist dist]
//        [--index derived/media] [--manifest <file>] [--out <file>]
//   Environment variables: CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (not with --manifest).
//
// What is in the bucket comes from morocco/_meta/media-manifest.json, read from the bucket or from --manifest. What is
// named comes from every text file of the build (pages, styles, scripts, JSON, XML): an address /media/<k>, or the bare path
// <k> as an index of the search or of the atlas may hold it. A file that is named in either way is kept off the list: the
// list is for deleting, so a doubt keeps the file. A hidden picture is no doubt: its file is on the list, with the reason. A part of a build would put living pictures on the list, so the tool
// stops when the build has fewer pages than --min-pages.
import { appendFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isMain, parseArgs, wholeNumber } from './lib/args.mjs';
import { environment } from './lib/environments.mjs';
import { createS3, r2Endpoint } from './lib/s3.mjs';
import { createStore } from './lib/store.mjs';
import { byCodeUnit } from './manifest.mjs';
import { MEDIA_INDEX, MEDIA_MANIFEST_KEY, loadMediaIndex, mediaKey } from './publish-media.mjs';
import { loadBuild } from './publish.mjs';

const TEXT = /\.(html|css|js|mjs|json|jsonl|xml|txt|svg|webmanifest)$/;
/** A path with a file ending, in the characters that a key of the bucket may have. */
const PATH = /[A-Za-z0-9_][A-Za-z0-9._~/-]*\.[A-Za-z0-9]{2,5}/g;
/** How many keys the run summary shows. The log and --out have them all. */
const SHOWN = 200;

/** Every key of `keys` that the text names, added to `found`. */
export function namedIn(text, keys, found = new Set()) {
  // JSON may write a slash as \/ and a page may write it as %2F.
  for (const [word] of text.replaceAll('\\/', '/').replace(/%2f/gi, '/').matchAll(PATH)) {
    if (keys.has(word)) found.add(word);
    // "https://host/media/<k>", "/media/<k>" or "../media/<k>": the key is what follows a "media/", whichever it is.
    for (let at = word.indexOf('media/'); at >= 0; at = word.indexOf('media/', at + 1)) {
      const rest = word.slice(at + 'media/'.length);
      if (keys.has(rest)) found.add(rest);
    }
  }
  return found;
}

/**
 * The media of the manifest that no file of the build names, or that `whyHidden` says is a file of a hidden picture:
 * { held, hidden: [{ k, key, address, listed, why?, named? }] }, sorted by key. `named`: a page names the hidden picture still.
 */
export async function hiddenMedia({ environmentName, manifest, dist, index = null, minPages, whyHidden = () => undefined }) {
  if (!Number.isInteger(minPages)) throw Object.assign(new Error('--min-pages is needed: how many pages a whole build has at least'), { usage: true });
  const files = Object.keys((await loadBuild(dist)).files);
  const pages = files.filter((path) => path.endsWith('.html')).length;
  if (pages < minPages) throw new Error(`the build has ${pages} pages, fewer than --min-pages (${minPages}): a part of a museum would put living pictures on the list`);
  if (manifest !== null && (manifest.v !== 1 || !manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files))) throw new Error('the media manifest is not a manifest of version 1');
  const keys = new Set(Object.keys(manifest?.files ?? {}));
  const named = new Set();
  if (keys.size) for (const path of files) if (TEXT.test(path)) namedIn(await readFile(join(dist, path), 'utf8'), keys, named);
  const { origin } = environment(environmentName);
  const why = new Map([...keys].map((k) => [k, whyHidden(k)]));
  return {
    held: keys.size,
    hidden: [...keys].filter((k) => !named.has(k) || why.get(k)).sort(byCodeUnit).map((k) => ({
      k, key: mediaKey(k), address: `${origin}/media/${k}`, listed: Boolean(index?.files.has(k)), ...(why.get(k) ? { why: why.get(k), ...(named.has(k) ? { named: true } : {}) } : {}),
    })),
  };
}

export async function main(argv, { env = process.env, log = console.log, makeStore = null, whyHidden = null } = {}) {
  const options = parseArgs(argv, { values: ['environment', 'dist', 'index', 'manifest', 'min-pages', 'out'] });
  if (!options.environment) throw Object.assign(new Error('--environment is needed'), { usage: true });
  const target = environment(options.environment);
  const minPages = wholeNumber(options['min-pages'], 'min-pages', { min: 1 });
  let manifest;
  if (options.manifest) manifest = JSON.parse(await readFile(options.manifest, 'utf8'));
  else {
    const store = makeStore ? makeStore(target) : createStore(createS3({
      endpoint: r2Endpoint(env.CLOUDFLARE_ACCOUNT_ID), bucket: target.bucket, accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    }));
    manifest = await store.readJson(MEDIA_MANIFEST_KEY);
  }
  const { held, hidden } = await hiddenMedia({
    environmentName: target.name, manifest, dist: options.dist ?? 'dist', index: await loadMediaIndex(options.index ?? MEDIA_INDEX), minPages,
    whyHidden: whyHidden ?? (await import('./lib/uploadable.ts')).readHiddenRule(),
  });
  const listed = hidden.filter((one) => one.listed).length;
  const secret = hidden.filter((one) => one.why).length;
  const shown = hidden.filter((one) => one.named).length;
  const says = manifest === null ? 'No media were uploaded yet.'
    : hidden.length === 0 ? `Each of the ${held} media files in the bucket is named by the build.`
      : `${hidden.length} of the ${held} media files in the bucket (${target.bucket}) are named by no page${secret ? ' or are files of hidden pictures' : ''}. Nothing was deleted.${
        secret ? ` ${secret} of them ${secret === 1 ? 'is a file' : 'are files'} of hidden pictures: delete ${secret === 1 ? 'it' : 'them'} first.` : ''}${
        shown ? ` ${shown} of these ${shown === 1 ? 'is' : 'are'} still named by a page: repair the page.` : ''}${
        listed ? ` ${listed} of them ${listed === 1 ? 'is' : 'are'} still in the media index (derived/media/): that is right for a size that no page uses, and wrong for a picture that was taken off.` : ''}`;
  log(says);
  if (hidden.length) {
    log('Objects, for the Cloudflare dashboard:');
    for (const one of hidden) log(one.key);
    log('Addresses, to purge after the objects are gone:');
    for (const one of hidden) log(one.address);
    if (secret) log('Files of hidden pictures, each with the reason:');
    for (const one of hidden) if (one.why) log(`${one.k}: ${one.why}`);
  }
  if (options.out) await writeFile(options.out, hidden.map((one) => `${one.key}\t${one.address}\n`).join(''));
  if (env.GITHUB_STEP_SUMMARY) {
    const table = hidden.slice(0, SHOWN).map((one) => `| \`${one.key}\` | ${one.address} |`).join('\n');
    const more = hidden.length > SHOWN ? `\nThe first ${SHOWN}. The log of this step has them all.\n` : '';
    appendFileSync(env.GITHUB_STEP_SUMMARY, `\n### Media that no page names (${target.name})\n\n${says}\n${hidden.length ? `\n| Object | Address to purge |\n|---|---|\n${table}\n${more}` : ''}`);
  }
  return { held, hidden };
}

const USAGE = 'usage: node tools/deploy/hidden-media.mjs --environment <production|uat> --min-pages <n> [--dist dist] [--index derived/media] [--manifest <file>] [--out <file>]';
if (isMain(import.meta.url)) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.usage ? `${error.message}\n${USAGE}` : `::error::${error.message}`);
    process.exit(error.usage ? 2 : 1);
  }
}
