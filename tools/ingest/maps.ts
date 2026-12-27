// The old maps of the Library and the satellite pictures (work order 11, rules 11 to 14).
//   node tools/ingest/maps.ts
// Each map of schema/old-maps.json becomes one source record of the kind `map`, with the picture of its scan when the list allows one and a
// person has looked at it. A picture of the European Space Agency becomes a media record when schema/esa-pictures.json ties its title to one
// place; the linker (tools/ingest/pictures.ts) gives it to that place by the row under `add` in schema/picture-links.json.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMAT } from '../media/lib/format.ts';
import { esaBase, mapBase } from '../media/lib/originals.ts';
import { loadProbe } from '../media/lib/probe.ts';
import { widthsFor } from '../media/lib/widths.ts';
import { findBlocked } from '../safety/blocked.ts';
import { writeImports } from './lib/imports.ts';
import { writeShards } from './lib/jsonl.ts';
import { normaliseLicence } from './lib/licence.ts';
import { liveLines, rawFile, type ManifestLine } from './lib/manifest.ts';
import { MediaReview } from './lib/media-review.ts';
import { ROOT } from './lib/paths.ts';
import { Registry } from './lib/registry.ts';
import type { Fact, Rec } from './lib/types.ts';

export type OldMap = {
  key: string; slug: string; label: string; en?: string; year?: number; p?: 'year' | 'circa' | 'decade' | 'century';
  lang: string; by?: string; desc: string; place?: string; picture?: false;
};
export type EsaPicture = { id: string; title: string; place: string; label: string };

/** The holders, by the first part of a key. */
const HOLDERS: Record<string, { source: string; name: string }> = {
  icgc: { source: 'source/icgc-cartoteca-digital', name: 'Institut Cartogràfic i Geològic de Catalunya' },
  pcl: { source: 'source/perry-castaneda-map-collection', name: 'University of Texas Libraries, Perry-Castañeda Library Map Collection' },
};

/** The page that a visitor opens for a map. */
export function pageOf(key: string): string {
  const [holder, id] = key.split(':') as [string, string];
  if (holder === 'icgc') return `https://cartotecadigital.icgc.cat/digital/collection/africa/id/${id.slice('africa-'.length)}`;
  if (id === 'ams') return 'https://maps.lib.utexas.edu/maps/ams/morocco_200k/';
  if (id === 'morocco_1973') return 'https://maps.lib.utexas.edu/maps/africa/morocco_econ_1973.jpg';
  const folder = /_(?:1830|1865)$/.test(id) ? 'historical' : 'africa';
  return `https://maps.lib.utexas.edu/maps/${folder}/${id}.${id === 'morocco_rel_1979' ? 'pdf' : 'jpg'}`;
}

/**
 * The faults of the list alone. A map of 1930 or later, or without a sure year before it, shows no picture.
 */
export function mapProblems(list: OldMap[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of list) {
    for (const v of [m.key, m.slug]) { if (seen.has(v)) out.push(`${m.key}: "${v}" stands twice`); seen.add(v); }
    if (!HOLDERS[m.key.split(':')[0]!]) out.push(`${m.key}: names no known holder`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.slug)) out.push(`${m.key}: "${m.slug}" is no slug`);
    if ((m.year === undefined) !== (m.p === undefined)) out.push(`${m.key}: a year needs its precision, and a precision its year`);
    if (m.year !== undefined && m.year >= 1930 && m.picture !== false) out.push(`${m.key}: a map of ${m.year} shows no picture`);
    if (m.place && !m.place.startsWith('place/')) out.push(`${m.key}: ${m.place} is no place`);
  }
  return out;
}

const LANGUAGES: Record<string, string> = { la: 'Latin', de: 'German', nl: 'Dutch', fr: 'French', en: 'English', es: 'Spanish' };
const day = (l: ManifestLine): string | undefined => l.timestamp_utc?.slice(0, 10);

/** The source record of a map. */
export function mapRecord(m: OldMap, img: string | undefined, cls: string, at: string | undefined): Rec {
  const [holder, id] = m.key.split(':') as [string, string];
  const h = HOLDERS[holder]!;
  const start: Rec['start'] = m.year === undefined ? undefined : { y: m.year, p: m.p!, s: 0 };
  const facts: Fact[] = [
    ...(m.by ? [{ k: 'made by', v: m.by, s: 0 }] : []),
    { k: 'language', v: LANGUAGES[m.lang] ?? m.lang, s: 0 },
    { k: 'in the collection of', v: h.name, s: 0 },
  ];
  return {
    id: `source/${m.slug}`, kind: 'map', label: m.label, desc: m.desc, ...(start ? { start } : {}),
    ...(m.place ? { rel: [['about', m.place, { s: 0 }]] as Rec['rel'] } : {}),
    facts, ...(img ? { img: [img] } : {}), lic: cls, page: pageOf(m.key),
    src: [{ id: h.source, loc: id, url: pageOf(m.key), ...(at ? { at } : {}) }], prov: { by: 'ingest/maps', v: 1 }, imp: 3,
  };
}

function main(): void {
  const read = (name: string) => JSON.parse(readFileSync(join(ROOT, 'schema', name), 'utf8'));
  const maps = read('old-maps.json').maps as OldMap[];
  const pictures = read('esa-pictures.json').pictures as EsaPicture[];
  const problems = mapProblems(maps);
  if (problems.length) throw new Error(`schema/old-maps.json:\n  ${problems.join('\n  ')}`);
  const live = liveLines(['maps/', 'images/esa/']);
  const byBase = new Map<string, [string, ManifestLine]>();
  for (const [path, line] of live) { const base = mapBase(path) ?? esaBase(path); if (base) byBase.set(base, [path, line]); }
  if (!byBase.size) throw new Error('no live line for a map: set MUSEUM_RAW. Nothing was written.');
  const registry = Registry.load((rec) => rec.prov.by === 'ingest/maps' || rec.prov.by === 'ingest/esa');
  const review = MediaReview.load();
  const probe = loadProbe();
  const unseen: string[] = [];
  const took: ManifestLine[] = [];
  const mapsOut: Rec[] = [], mediaMaps: Rec[] = [], mediaEsa: Rec[] = [];

  /** The media record of a scan, when its licence is open, its size is known and its line of the review says that it may be shown. */
  const mediaOf = (base: string, rest: Pick<Rec, 'label' | 'credit' | 'page' | 'rel'> & { source: string; loc: string; by: string }): Rec | undefined => {
    const [, line] = byBase.get(base) ?? (() => { throw new Error(`${base}: the harvest has no live line for it`); })();
    const id = `media/${base.replace('/', '-')}`;
    if (review.dropped(id) !== undefined) return undefined;
    const seen = review.lineOf(id, line.sha256);
    if (!seen) { unseen.push(id); return undefined; }
    const lic = normaliseLicence(line.license);
    const cls = lic.cls;
    const p = probe.get(base);
    if (!p || p.err || !p.ow || !p.oh) throw new Error(`${base}: no size; run "node tools/media/probe.ts maps esa"`);
    took.push(line);
    const facts: Fact[] = cls === 'cc-by-sa' ? [{ k: 'licence', v: `CC BY-SA ${lic.version} IGO`, s: 0 }] : [];
    if (cls === 'cc-by-sa' && !lic.version) throw new Error(`${base}: the licence names no version`);
    return {
      id, kind: 'image', label: rest.label, desc: seen.shows, ...(rest.rel ? { rel: rest.rel } : {}), ...(facts.length ? { facts } : {}),
      file: { base, w: widthsFor(p.ow), ow: p.ow, oh: p.oh, fmt: FORMAT },
      x: { ...(cls === 'cc-by-sa' ? { licence_url: `https://creativecommons.org/licenses/by-sa/${lic.version}/igo/` } : {}), sha256: line.sha256 },
      lic: cls, credit: rest.credit, page: rest.page,
      src: [{ id: rest.source, loc: rest.loc, url: line.source_url, ...(day(line) ? { at: day(line) } : {}) }], prov: { by: rest.by, v: 1 },
    };
  };

  for (const m of maps) {
    const [holder, id] = m.key.split(':') as [string, string];
    const base = `maps/${holder}-${id.replaceAll('_', '-')}`;
    const h = HOLDERS[holder]!;
    const pic = m.picture === false ? undefined : mediaOf(base, { label: m.en ?? m.label, credit: [m.by, h.name].filter(Boolean).join('; '), page: pageOf(m.key), source: h.source, loc: id, by: 'ingest/maps' });
    const shown = pic && !pic.flags?.length && review.lineOf(pic.id)?.say === 'ok' ? pic : undefined;
    if (shown) mediaMaps.push(shown);
    // A map that is only cited has the class of its line when that is read and the map is old enough, else none that allows copying.
    const own = byBase.get(base)?.[1];
    const read = own ? normaliseLicence(own.license).cls : undefined;
    const cls = shown?.lic ?? (read === 'pd' && m.year !== undefined && m.year < 1930 ? 'pd' : 'link-only');
    const rec = mapRecord(m, shown?.id, cls, own ? day(own) : undefined);
    if (registry.has(rec.id)) throw new Error(`${rec.id} is already the id of another record: give the map another slug`);
    if (m.place && !registry.has(m.place)) throw new Error(`${m.key}: ${m.place} is no record`);
    mapsOut.push(rec);
  }
  for (const e of pictures) {
    const base = `esa/${e.id}`;
    const path = byBase.get(base)?.[0];
    if (!path) throw new Error(`${base}: the harvest has no live line for it`);
    const side = JSON.parse(readFileSync(rawFile(path.replace(/\.[^.]+$/, '.json')), 'utf8')) as { title: string; credit: string; source_page: string };
    if (side.title !== e.title) throw new Error(`${base}: the harvest calls it "${side.title}", and schema/esa-pictures.json "${e.title}"`);
    if (!registry.has(e.place)) throw new Error(`${base}: ${e.place} is no record`);
    const pic = mediaOf(base, { label: e.label, credit: side.credit, page: side.source_page, rel: [['depicts', e.place, { s: 0 }]], source: 'source/european-space-agency', loc: e.id, by: 'ingest/esa' });
    if (pic) mediaEsa.push(pic);
  }
  for (const r of [...mapsOut, ...mediaMaps, ...mediaEsa]) if (findBlocked(JSON.stringify(r)).length) throw new Error(`${r.id} matches the content-safety list`);
  if (unseen.length) throw new Error(`pictures without a line in schema/media-review/: ${unseen.join(', ')}. Nothing was written.`);
  console.log(`maps ${writeShards('source', 'maps', mapsOut)}, pictures ${writeShards('media', 'maps', mediaMaps)}, satellite pictures ${writeShards('media', 'esa', mediaEsa)}`);
  writeImports('maps', took);
}

if (import.meta.main) { if (!existsSync(join(ROOT, 'schema', 'old-maps.json'))) throw new Error('schema/old-maps.json is missing'); main(); }
