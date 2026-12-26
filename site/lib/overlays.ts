// The overlays of the atlas: lines that a visitor can switch on over the land. The rule of the museum (decision D68):
// a map starts from the ground, and a boundary line carries its source and its date. So an overlay without a source
// or a date stops the build, every overlay is off by default, and the legend shows the source and the date beside the
// switch. The list is schema/map-overlays.json. Version 1 has no overlay.
import { existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { date } from './dates.ts';
import { h, raw, type Raw } from './html.ts';
import type { Out } from './out.ts';
import { t } from './strings.ts';

export type Overlay = { id: string; label: string; file: string; source: string; url: string; date: string };

const LINES = new Set(['LineString', 'MultiLineString']);

/** What is wrong with one entry of the list, in words. `read` gives the text of a file under schema/, or null. */
export function overlayProblems(o: Partial<Overlay>, read: (file: string) => string | null): string[] {
  const p: string[] = [];
  const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
  if (!text(o.id) || !/^[a-z0-9][a-z0-9-]*$/.test(o.id)) p.push('it has no id of lower-case letters, digits and dashes');
  if (!text(o.label)) p.push('it has no label');
  if (!text(o.source)) p.push('it names no source');
  if (!text(o.url) || !/^https:\/\/\S+$/.test(o.url)) p.push('it has no https address of its source');
  if (!text(o.date) || !/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(o.date)) p.push('it has no date (2015, 2015-02 or 2015-02-20)');
  if (!text(o.file) || !/^schema\/[^\s]+\.json$/.test(o.file) || normalize(o.file) !== o.file) p.push('its file is not a .json file under schema/');
  else {
    const body = read(o.file);
    let shape: { type?: string; features?: { geometry?: { type?: string } }[] } | null = null;
    try { shape = body === null ? null : JSON.parse(body); } catch { /* said below */ }
    if (shape?.type !== 'FeatureCollection' || !shape.features?.length || !shape.features.every((f) => LINES.has(f.geometry?.type ?? ''))) p.push(`${o.file} is not a GeoJSON file of lines`);
  }
  return p;
}

const readRepo = (file: string): string | null => (existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : null);

/** The registered overlays. An entry that breaks the rule stops the build. */
export function registered(list: Partial<Overlay>[] = (JSON.parse(readRepo('schema/map-overlays.json')!) as { overlays: Partial<Overlay>[] }).overlays, read = readRepo): Overlay[] {
  const seen = new Set<string>();
  for (const o of list) {
    const p = overlayProblems(o, read);
    if (o.id && seen.has(o.id)) p.push('its id stands twice in the list');
    if (p.length) throw new Error(`schema/map-overlays.json, "${o.id ?? '?'}": ${p.join('; ')}`);
    seen.add(o.id!);
  }
  return list as Overlay[];
}

export const overlayUrl = (o: Pick<Overlay, 'id'>): string => `/atlas/overlays/${o.id}.json`;

export function emitOverlays(list: Overlay[], out: Out, read = readRepo): void {
  for (const o of list) out.write(overlayUrl(o).slice(1), read(o.file)!);
}

/** The date of a line in words: "2015", "February 2015", "20 February 2015". */
function dateWords(value: string): string {
  const [y, m, d] = value.split('-');
  return date({ y: Number(y), p: d ? 'day' : m ? 'month' : 'year', ...(m ? { m: Number(m) } : {}), ...(d ? { d: Number(d) } : {}) });
}

/** The switches of the overlays, or nothing when none is registered. No switch is on when the page comes. */
export function overlaySwitches(list: Overlay[]): Raw {
  if (!list.length) return raw('');
  return h`<fieldset class="atlas-lines"><legend>${t('atlas.lines')}</legend><p>${t('atlas.lines.rule')}</p>${list.map((o) =>
    h`<p><label><input type="checkbox" autocomplete="off" data-overlay="${overlayUrl(o)}"> ${o.label}</label> <span class="meta">${t('atlas.lines.from')} <a href="${o.url}" rel="external">${o.source}</a>, ${dateWords(o.date)}</span></p>`)}</fieldset>`;
}
