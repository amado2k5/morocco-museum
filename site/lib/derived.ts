// The compact lists that a tool on the Mac writes to derived/ and a page prints as rows without a record: the villages of a
// commune, the protected sites of a province, and the roads of al-Thurayya. Each file names its source record; a file that
// does not keep its form stops the build. `root` is another folder in a test. One file here is written by hand: the
// elections (phase B), row by row from a page that was read, so each row carries its evidence.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import type { Src } from '../../tools/ingest/lib/types.ts';

/** derived/villages/<commune>.json. `id`: the record of the village; `in`: its fraction, where two rows have one name; `people`: what the census gives; `s`: the source of the row in `src`, 0 when absent. */
export type Villages = { v: 1; commune: string; src: Src[]; rows: { name: string; ar?: string; id?: string; in?: string; people?: number; at?: string; s?: number }[] };
/** derived/protected/<province>.json. `ar`: the name on the official list. `act`: the words of the act in English. `date`: YYYY-MM-DD, or the year. */
export type Protected = { v: 1; province: string; src: Src[]; rows: { ar: string; kind: 'classified' | 'listed'; act: string; date: string; s?: number }[] };
/**
 * derived/elections.json: the votes of the whole country, written by hand in phase B from a page that was read. `about` says
 * so in the file. `vote`: what was voted on, with its figures. Each row has the evidence that a row of
 * schema/record-fixes.json has: `source`, the id of the source record; `loc`, the place in it; `says`, the source's own words.
 * The check `sources` refuses a row without them, or with a source that does not exist.
 */
export type Elections = { v: 1; about: string; rows: { date: string; vote: string; source: string; loc: string; says: string }[] };
/** derived/thurayya.json: the routes that the gazetteer al-Thurayya alone gives. `to`: the other end, a record or words. */
export type Thurayya = { v: 1; src: Src[]; rows: { place: string; to: string; id?: string; s?: number }[] };

const DAY = /^\d{3,4}(-\d{2}(-\d{2})?)?$/;
function read<T extends { v: 1; src: Src[]; rows: { s?: number }[] }>(root: string, file: string, faults: (row: T['rows'][number]) => string): T | undefined {
  const path = join(root, 'derived', file);
  if (!existsSync(path)) return undefined;
  const data = JSON.parse(readFileSync(path, 'utf8')) as T;
  const bad = (what: string) => new Error(`derived/${file}: ${what}`);
  if (data.v !== 1 || !Array.isArray(data.rows) || !data.src?.length) throw bad('the file needs "v": 1, "src" with a source, and "rows"');
  data.rows.forEach((row, i) => {
    const fault = !data.src[row.s ?? 0] ? 'its source is not in "src"' : faults(row);
    if (fault) throw bad(`row ${i + 1}: ${fault}`);
  });
  return data;
}
const said = (x: unknown): boolean => typeof x === 'string' && x.trim() !== '';
const slug = (id: string): string => id.slice(id.indexOf('/') + 1);

export function villagesOf(commune: string, root = ROOT): Villages | undefined {
  return read<Villages>(root, `villages/${slug(commune)}.json`, (r) => (!r.name ? 'a village needs a name' : ''));
}
export function protectedOf(province: string, root = ROOT): Protected | undefined {
  return read<Protected>(root, `protected/${slug(province)}.json`, (r) => (!r.ar || !r.act ? 'a site needs its Arabic name and its act' : !['classified', 'listed'].includes(r.kind) ? `"${r.kind}" is not a kind of protection` : !DAY.test(r.date) ? `"${r.date}" is not a date` : ''));
}
export function elections(root = ROOT): Elections | undefined {
  const path = join(root, 'derived', 'elections.json');
  if (!existsSync(path)) return undefined;
  const data = JSON.parse(readFileSync(path, 'utf8')) as Elections;
  const bad = (what: string) => new Error(`derived/elections.json: ${what}`);
  if (data.v !== 1 || !said(data.about) || !Array.isArray(data.rows)) throw bad('the file needs "v": 1, "about", which says who wrote it and from what, and "rows"');
  data.rows.forEach((r, i) => {
    const fault = !said(r.vote) ? 'a vote needs its name' : !DAY.test(r.date) ? `"${r.date}" is not a date` : !/^source\/[a-z0-9-]+$/.test(r.source ?? '') ? 'a vote needs its source ("source": the id of a source record)'
      : !said(r.loc) ? 'a vote needs the place in its source ("loc")' : !said(r.says) ? 'a vote needs the words of its source ("says")' : '';
    if (fault) throw bad(`row ${i + 1}: ${fault}`);
  });
  return data;
}
export function thurayya(root = ROOT): Thurayya | undefined {
  return read<Thurayya>(root, 'thurayya.json', (r) => (!r.place || !r.to ? 'a route needs its two ends' : ''));
}
/** The places that a folder of lists names, for the test that each has its record. */
export const listedPlaces = (folder: 'villages' | 'protected', root = ROOT): string[] => {
  const dir = join(root, 'derived', folder);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => `place/${f.slice(0, -5)}`) : [];
};
