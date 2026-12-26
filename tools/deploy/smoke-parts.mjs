// The parts of the museum that do not come from dist/ alone, as the smoke test asks for them (smoke.mjs, --parts):
//   atlas   the page of the atlas, its index and its points, and a part of each tile archive under it
//   media   a file of each family of media packs, and one file of each kind in MEDIA_KINDS (film and sound in parts)
//   texts   the search in the texts of the museum: a word is looked up as the search page does it
//   graph   the graph service behind /api/graph/: its health and one fixed question
// A missing part is a failed check, and its detail says in plain words what is missing and which workflow brings it.
// One state is not a failure: the graph Worker answers, and its database is empty or rests. The museum is complete
// without that database, and the explorer says that it rests; the deploy ends green with a warning.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { passageUrl, textLookup } from '../../site/scripts/search-text.js';
import { SAYS } from '../../workers/graph/src/neo4j.js';
import { IMMUTABLE, contentType, safeSegments } from '../../workers/site/src/route.js';
import { byCodeUnit } from './manifest.mjs';

export const PARTS = Object.freeze(['atlas', 'media', 'texts', 'graph']);
export const ATLAS_PAGE = '/land/atlas/';
// PAGE-FAMILY: the atlas index is /atlas/index.json: {points, top, files: [{file}]}, and each file is a list of points.
export const ATLAS_INDEX = '/atlas/index.json';
export const TEXTS_INDEX = '/search/text/index.json';
/**
 * The word that the smoke test looks up in the texts. The page of the licences names the atlas of the museum and what it is
 * drawn from, so the texts hold the word; the accounts of the mountains come with the texts of the lands.
 */
// PAGE-FAMILY: a text of the museum must hold the word "Atlas".
export const TEXTS_WORD = 'Atlas';
/**
 * The record of the fixed question to the graph service: a chapter of schema/periods.json, so the id is read from a
 * file and not from memory. The projection loads a chapter early (tools/graph/project.ts), and a chapter has edges of
 * its own (what it follows, where it rose). tests/deploy/smoke-parts.test.js holds the id to the schema and to data/.
 */
// PAGE-FAMILY: the record period/almoravids must be in data/ with at least one edge that the graph loads.
export const GRAPH_RECORD = 'period/almoravids';
export const GRAPH_QUESTION = `/api/graph/neighbours?id=${GRAPH_RECORD}&limit=5`;
/**
 * The kinds of media, besides pictures, that a whole museum holds. The media index must list one file of each, or
 * the smoke test is red. A kind that this museum never has is taken out here, and nowhere else.
 */
// Pictures only (decision D71): the museum holds no 3D model (.glb), no film (.mp4) and no sound (.m4a). The set that
// brings the first of them names its kind here, and in DEPLOY_MEDIA of tools/check/launch.ts.
export const MEDIA_KINDS = Object.freeze([]);
/**
 * What the graph Worker says while its database rests or fails. The other messages of SAYS mean a wrong connection:
 * no secrets, an address of another instance, a refused login.
 */
const DATABASE_RESTS = [SAYS.silent, SAYS.resting, SAYS.error, SAYS.slow, SAYS.loading];
/** After this long without a heartbeat, something is wrong with the daily write that keeps the instance awake. */
export const HEARTBEAT_HOURS = 48;

const PMTILES_MAGIC = Buffer.from('PMTiles\x03', 'latin1');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const RUN_MEDIA = 'run the workflow "Media" for this environment, then this deploy again';

/** The family of a media file, from the name of its pack: "pack-0001.tar" is "pack", "av-0001.tar" is "av". */
export const familyOf = (pack) => pack.replace(/-\d+\.tar$/, '');

/**
 * The media files that the smoke test asks for, from the index: one picture of each family, one model, one film, one
 * sound. Always the same files for the same index. Returns { pictures: [{ family, k, n, h }], model, film, sound }.
 */
export async function mediaParts(dir) {
  const byKind = new Map();
  const names = (await readdir(dir)).filter((name) => /^files-[A-Za-z0-9]+\.jsonl$/.test(name)).sort(byCodeUnit);
  for (const name of names) {
    for await (const line of createInterface({ input: createReadStream(join(dir, name)), crlfDelay: Infinity })) {
      if (line.trim() === '') continue;
      const { k, h, n, p } = JSON.parse(line);
      if (typeof k !== 'string' || typeof p !== 'string' || !safeSegments(`/media/${k}`)) continue;
      const extension = k.slice(k.lastIndexOf('.'));
      const kind = extension === '.glb' ? 'model' : extension === '.mp4' ? 'film' : extension === '.m4a' ? 'sound' : `picture ${familyOf(p)}`;
      if (!byKind.has(kind)) byKind.set(kind, []);
      byKind.get(kind).push({ k, h, n });
    }
  }
  const middle = (kind) => {
    const files = (byKind.get(kind) ?? []).sort((a, b) => byCodeUnit(a.k, b.k));
    return files[Math.floor(files.length / 2)] ?? null;
  };
  const families = [...byKind.keys()].filter((kind) => kind.startsWith('picture ')).sort(byCodeUnit);
  return { pictures: families.map((kind) => ({ family: kind.slice('picture '.length), ...middle(kind) })), model: middle('model'), film: middle('film'), sound: middle('sound') };
}

/**
 * Asks for the wanted parts. `get(path, init)` asks the host; `build` is the manifest of the build, or null;
 * `archives` is the list of the tile archives; `media` is the answer of mediaParts(). Returns { checks, warnings }.
 */
export async function partChecks({ parts, get, build = null, archives = [], media = null, now = Date.now, kinds = MEDIA_KINDS }) {
  const checks = [];
  const warnings = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok: Boolean(ok), detail: ok ? '' : String(detail) });
    return Boolean(ok);
  };
  const header = (response, name) => response.headers.get(name);
  const bytesOf = async (response) => new Uint8Array(await response.arrayBuffer());
  /** A JSON file: { status, bytes, value }, where value is null when the answer is not JSON. */
  const json = async (path) => {
    const response = await get(path);
    const bytes = await bytesOf(response);
    let value = null;
    try {
      if ((header(response, 'content-type') ?? '').startsWith('application/json')) value = JSON.parse(Buffer.from(bytes).toString('utf8'));
    } catch { /* not JSON: value stays null */ }
    return { status: response.status, bytes, value };
  };
  /** True when a file of the build is the live one, or when there is no build at hand to compare with. */
  const isBuilt = (path, bytes) => !build || build.files[path.slice(1)]?.h === sha256(bytes);
  /**
   * A part of a large file, as a map or a player asks for it. `begins(bytes)` looks at the first bytes. One check for
   * the first part, one for the last.
   */
  const inParts = async (what, path, size, begins, missing) => {
    const ends = [['the first part', 0, Math.min(16384, size) - 1], ['the last part', Math.max(0, size - 1024), size - 1]];
    for (const [which, from, to] of ends) {
      const response = await get(path, { headers: { range: `bytes=${from}-${to}` } });
      // Only a part is read here: an answer with the whole file is a failure, and its body is dropped unread.
      if (response.status !== 206) {
        await response.body?.cancel();
        check(`${what}: ${which} of ${path}`, false, response.status === 404 ? `it is not in the bucket: ${missing}` : `HTTP ${response.status} where 206 (a part of the file) is needed`);
        continue;
      }
      const bytes = await bytesOf(response);
      const range = header(response, 'content-range');
      const good = range === `bytes ${from}-${to}/${size}` && bytes.length === to - from + 1 && header(response, 'content-type') === contentType(path) && header(response, 'cache-control') === IMMUTABLE;
      check(`${what}: ${which} of ${path}`, good && (from > 0 || begins(bytes)), good ? 'the file does not begin as a file of its kind does' : `content-range ${range} (the file of the list has ${size} bytes), ${bytes.length} bytes, ${header(response, 'content-type')}, cache-control ${header(response, 'cache-control')}`);
    }
  };

  if (parts.includes('atlas')) {
    const page = await get(ATLAS_PAGE);
    const html = Buffer.from(await bytesOf(page)).toString('utf8');
    const unnamed = archives.filter((a) => !html.includes(`/tiles/${a.name}"`));
    check('the atlas: its page answers and names the land under it', page.status === 200 && archives.length > 0 && unnamed.length === 0, page.status !== 200 ? `HTTP ${page.status}` : archives.length === 0 ? 'the list of the tile archives is empty' : `the page does not name ${unnamed.map((a) => a.name).join(', ')}`);
    const index = await json(ATLAS_INDEX);
    const files = Array.isArray(index.value?.files) ? index.value.files : [];
    if (check(`the atlas: its index ${ATLAS_INDEX} answers and lists places`, index.status === 200 && files.length > 0 && index.value.points > 0 && typeof index.value.top === 'string', `HTTP ${index.status}, ${index.value ? `${files.length} files of points` : 'not a JSON file'}: the atlas would show no place`)) {
      check(`the atlas: its index is the one of this build`, isBuilt(ATLAS_INDEX, index.bytes), 'the live index differs from the built one');
      for (const path of [index.value.top, files[0].file]) {
        const points = safeSegments(path) ? await json(path) : { status: 0, value: null };
        check(`the atlas: the points of ${path}`, points.status === 200 && Array.isArray(points.value) && points.value.length > 0, `HTTP ${points.status}: the atlas would show no place there`);
      }
    }
    for (const archive of archives) await inParts('the land under the atlas', `/tiles/${archive.name}`, archive.bytes, (bytes) => Buffer.from(bytes.subarray(0, 8)).equals(PMTILES_MAGIC), RUN_MEDIA);
  }

  if (parts.includes('media')) {
    /** A whole file, compared with the hash of the index. */
    const whole = async (what, file, begins = () => true) => {
      const path = `/media/${file.k}`;
      const response = await get(path);
      const bytes = await bytesOf(response);
      const good = response.status === 200 && header(response, 'content-type') === contentType(file.k) && begins(bytes);
      check(`${what}: ${path}`, good && sha256(bytes) === file.h, response.status === 404 ? `it is not in the bucket: ${RUN_MEDIA}` : good ? 'its bytes are not the ones that the media index gives' : `HTTP ${response.status}, ${header(response, 'content-type')}`);
    };
    check('media: the index lists pictures', media?.pictures.length > 0, 'the media index of this commit lists no picture');
    for (const picture of media?.pictures ?? []) await whole(`a picture of the family "${picture.family}"`, picture);
    if (kinds.includes('model') && check('media: the index lists a 3D model', media?.model, 'the media index of this commit lists no .glb file')) {
      await whole('a 3D model', media.model, (bytes) => Buffer.from(bytes.subarray(0, 4)).toString('latin1') === 'glTF');
    }
    const isMp4 = (bytes) => Buffer.from(bytes.subarray(4, 8)).toString('latin1') === 'ftyp';
    if (kinds.includes('film') && check('media: the index lists a film', media?.film, 'the media index of this commit lists no .mp4 file')) await inParts('a film', `/media/${media.film.k}`, media.film.n, isMp4, RUN_MEDIA);
    if (kinds.includes('sound') && check('media: the index lists a sound', media?.sound, 'the media index of this commit lists no .m4a file')) await inParts('a sound', `/media/${media.sound.k}`, media.sound.n, isMp4, RUN_MEDIA);
  }

  if (parts.includes('texts')) {
    const index = await json(TEXTS_INDEX);
    if (check(`the texts: their index ${TEXTS_INDEX} answers`, index.status === 200 && index.value?.n > 0 && index.value.per > 0, `HTTP ${index.status}, ${index.value ? 'an index with no passage' : 'not a JSON file'}: the search in the texts would find nothing`)) {
      check('the texts: their index is the one of this build', isBuilt(TEXTS_INDEX, index.bytes), 'the live index differs from the built one');
      // The search page's own code looks the word up, so the file of the word is read too.
      const { hits } = await textLookup(TEXTS_WORD, index.value, async (path) => (await json(path)).value);
      if (check(`the texts: a search for "${TEXTS_WORD}" finds passages`, hits.length > 0, 'no passage was found: the files of the words are missing')) {
        const path = passageUrl(hits[0], index.value.per);
        const passages = await json(path);
        const passage = passages.value?.p?.[hits[0] % index.value.per];
        check(`the texts: the passage found is in ${path} and its page answers`, typeof passage?.[0] === 'string' && passage[0].startsWith('/') && (await status(get, passage[0].split('#')[0])) === 200, passages.status === 200 ? 'the passage names no page that answers' : `HTTP ${passages.status}`);
      }
    }
  }

  if (parts.includes('graph')) {
    const health = await json('/api/graph/health');
    const said = typeof health.value?.error?.message === 'string' ? health.value.error.message : typeof health.value?.message === 'string' ? health.value.message : null;
    const answers = health.status === 200 && health.value?.endpoint === 'health';
    const rests = !answers && DATABASE_RESTS.includes(said);
    const why = {
      [SAYS.notConfigured]: 'the graph Worker has no connection to its database: one of the secrets NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE is missing from it',
      [SAYS.notThisMuseum]: 'the graph Worker refuses its connection: the secret NEO4J_URI does not name the instance of this museum, whose id is GRAPH_INSTANCE in the configuration file of the Worker. The Worker asked the database nothing',
      [SAYS.otherStamp]: 'the graph Worker is connected to the database of another museum, and it answers nothing from it: the four NEO4J_ secrets must be those of this museum',
      [SAYS.refused]: 'the database refused the name or the password: the four NEO4J_ secrets of the repository do not belong to this instance',
      'The graph service is not connected.': 'the site Worker has no binding to the graph Worker',
    }[said] ?? `HTTP ${health.status}, ${said ?? 'not an answer of the graph service'}`;
    if (check('the graph service: /api/graph/health is answered by the graph Worker', answers || rests, why)) {
      const question = await json(GRAPH_QUESTION);
      if (answers && health.value.status === 'ok') {
        const edges = question.value?.counts?.edges ?? 0;
        check(`the graph service: a fixed question is answered (${GRAPH_QUESTION})`, question.status === 200 && question.value?.record?.id === GRAPH_RECORD && edges > 0, `HTTP ${question.status}, ${question.value?.error?.message ?? `${edges} links`}`);
        const beat = Date.parse(health.value.heartbeat?.at ?? '');
        if (now() - beat > HEARTBEAT_HOURS * 3_600_000) warnings.push(`The last heartbeat of the graph database is of ${health.value.heartbeat.at}. A Free instance pauses after 72 hours without activity: look at the runs of the workflow "Neo4j keep awake".`);
      } else {
        // The page shows its sentence for a resting service only when a question gets no success and no "not found".
        check('the graph service: while the database rests, a question gets the answer that it rests', question.status === 503 || question.status === 504, `HTTP ${question.status}`);
        warnings.push(answers
          ? 'THE GRAPH DATABASE IS EMPTY: no sync has run yet. The Connections explorer says that the graph service is resting; every other page is complete. Start the workflow "Neo4j sync" on main with "Dry run" off. No new deploy is needed.'
          : said === SAYS.loading
          ? 'THE GRAPH DATABASE IS BEING LOADED, or a load broke off. The Connections explorer says that the graph service is resting; every other page is complete. If no run of the workflow "Neo4j sync" is at work, start it again on main with "Dry run" off. No new deploy is needed.'
          : `THE GRAPH DATABASE IS RESTING ("${said}"). The Connections explorer says so; every other page is complete. An AuraDB Free instance pauses after 72 hours without activity: open the Aura console, press the resume button of the instance, and open /api/graph/health. No new deploy is needed.`);
      }
    }
  }
  return { checks, warnings };
}

/** The status of an address, with its body dropped. */
async function status(get, path) {
  const response = await get(path);
  await response.body?.cancel();
  return response.status;
}

/**
 * What the parts read from the commit: [{ part, what, file, tool }]. `file` is the file that must be there, and
 * `tool` is the tool that writes it. The index of the media is a folder; its file packs.json is always a part of
 * it, and the media check of a deploy reads that file. The parts "texts" and "graph" read no file of their own.
 */
export function partFiles({ parts, tilesList, mediaIndex }) {
  const files = [];
  if (parts.includes('atlas')) files.push({ part: 'atlas', what: 'The list of the tile archives', file: tilesList, tool: 'tools/maps/tile-list.mjs' });
  if (parts.includes('media')) files.push({ part: 'media', what: 'The index of the media packs', file: join(mediaIndex, 'packs.json'), tool: 'tools/media/pack.ts' });
  return files;
}

/**
 * One sentence for each file that the parts read and that is not there. The deploy workflows ask this before they
 * publish (smoke.mjs --files-only): a deploy must not write to the host and then fail for a file that the commit
 * never had. `exists` is replaced in tests.
 */
export function missingPartFiles({ parts, tilesList, mediaIndex }, exists = existsSync) {
  return partFiles({ parts, tilesList, mediaIndex }).filter(({ file }) => !exists(file))
    .map(({ part, what, file, tool }) => `${what} is not in the commit (${file} is missing), and the smoke test reads it for the part "${part}". ${tool} writes it: run that tool, commit what it wrote, then start this workflow again`);
}

/** Reads what the parts need from the repository, once for all rounds. A file that is not there is named in plain words. */
export async function loadParts({ parts, tilesList, mediaIndex }) {
  const missing = missingPartFiles({ parts, tilesList, mediaIndex });
  if (missing.length) throw new Error(`${missing.join('. ')}.`);
  const archives = parts.includes('atlas') ? JSON.parse(await readFile(tilesList, 'utf8')).archives : [];
  const media = parts.includes('media') ? await mediaParts(mediaIndex) : null;
  return { archives, media };
}
