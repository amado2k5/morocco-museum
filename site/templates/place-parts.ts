// The parts of the page of a place that stand beside its connections: its neighbours, the monuments "Here" by kind, the
// villages of a commune that have no page, the protected sites of a province, the roads of al-Thurayya, and "What to see"
// for the traveller, which prints as one clean list with its map. Rows without a record come from site/lib/derived.ts.
import type { DateV } from '../../tools/ingest/lib/types.ts';
import { date } from '../lib/dates.ts';
import { protectedOf, thurayya, villagesOf, type Protected, type Thurayya, type Villages } from '../lib/derived.ts';
import { rowAnchor } from '../lib/floor.ts';
import { villageAnchor } from '../lib/villages.ts';
import { h, num, type Raw } from '../lib/html.ts';
import { neighboursOf } from '../lib/neighbours.ts';
import type { Notes } from '../lib/prose.ts';
import { byImportance, byName, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { marksMap } from './locator.ts';
import { anchor, arabicName, cards, countHead, foreign, kindLabel, link } from './parts.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const isProvince = (r: R): boolean => r.cls === 'place' && (r.kind === 'province' || r.kind === 'prefecture');

/** "12 km", "under 1 km": the distance as the crow flies, rounded to a whole kilometre. */
export const kmWords = (km: number): string => (km < 0.5 ? t('km.under') : t('km', num(Math.round(km))));

export function neighboursSection(store: Store, r: R): Raw | '' {
  const list = neighboursOf(store, r);
  if (!list.length) return '';
  return h`<section class="near" aria-labelledby="h-near"><h2 id="h-near">${t('near.title')}</h2><p class="tally-note">${t('near.note')}</p><ol class="near-list">${list.map((x) =>
    h`<li>${link(x.r)} <span class="meta">${kindLabel(store, x.r)} · ${kmWords(x.km)}</span></li>`)}</ol></section>`;
}

/** The monuments of a place under the names of their kinds: "Madrasas", "Mosques". The largest kind comes first. */
export function hereByKind(store: Store, list: R[], opts: { from?: string; cert?: Map<string, string> } = {}): Raw {
  const kinds = [...Map.groupBy(list, (x) => x.kind)].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  return h`${kinds.map(([kind, items]) => h`<h4 class="here-kind">${cap(items.length === 1 ? kindLabel(store, items[0]!) : store.schema.kinds.monument?.[kind]?.[1] ?? kind)}</h4>${cards(store, items, { desc: false, ...opts })}`)}`;
}

const isArabic = (s: string): boolean => /\p{Script=Arabic}/u.test(s) && !/\p{Script=Latin}/u.test(s);
const VILLAGE = new Set(['settlement', 'village', 'douar', 'hamlet', 'former-settlement']);
/** The records of a commune's villages that have no page: rows of the part "Villages and douars" and of no other part. */
export const villageRows = (store: Store, r: R): R[] => (r.cls === 'place' && r.x?.commune ? (store.byClass.get('place') ?? []).filter((x) => x.below && x.parent === r.id && VILLAGE.has(x.kind)).sort(byName) : []);

/** "234 people (2024)", "1 person (2024)". */
export const peopleWords = (n: number, at?: string): string => { const said = n === 1 ? t('villages.person', num(n)) : t('villages.people', num(n)); return at ? `${said} (${at})` : said; };

export function villagesSection(store: Store, r: R, notes: Notes, file: Villages | undefined = r.cls === 'place' && r.x?.commune ? villagesOf(r.id) : undefined): Raw | '' {
  type Row = { name: string; ar?: string; people?: number; at?: string; id?: string; row?: string; page?: R; in?: string; mark: Raw | '' };
  const pageOf = (id?: string): { page?: R } => {
    const page = id ? store.byId.get(id) : undefined;
    if (id && !page) throw new Error(`derived/villages: there is no record ${id}`);
    return page ? { page } : {};
  };
  const own: Row[] = villageRows(store, r).map((x) => {
    const f = x.facts?.find((q) => q.k === 'population');
    return { name: x.label, ar: arabicName(x), ...(typeof f?.v === 'number' ? { people: f.v, at: f.at } : {}), id: x.id, mark: x.src[0] ? notes.mark(x.src[0]) : '' };
  });
  // Every line of the census is a row, and a village with a page is a link in it. A record that is itself a row here is not told twice.
  const said = new Set(own.map((x) => x.id));
  const more: Row[] = (file?.rows ?? []).flatMap((x, i) => (x.id && said.has(x.id) ? [] : [{ x, i }])).map(({ x, i }) => ({ row: villageAnchor(i), ...pageOf(x.id), ...(x.in ? { in: x.in } : {}), name: x.name, ar: x.ar, people: x.people, at: x.at, mark: notes.mark(file!.src[x.s ?? 0]!) }));
  const rows = [...own, ...more].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  if (!rows.length) return '';
  return h`<section class="villages" aria-labelledby="h-villages">${countHead(2, t('villages.title'), rows.length, 'h-villages')}<p class="tally-note">${t(file?.rows.length ? 'villages.note.census' : 'villages.note')}</p><ul class="village-list">${rows.map((x) =>
    h`<li${x.id ? h` id="${rowAnchor(x.id)}" data-record="${x.id}"` : h` id="${x.row}"`}><b class="t">${x.page ? link(x.page) : isArabic(x.name) ? foreign(x.name, 'ar') : x.name}</b>${x.ar ? h` ${foreign(x.ar, 'ar')}` : ''}${x.in ? h` <span class="meta">${t('villages.fraction')} ${foreign(x.in, 'ar')}</span>` : ''}${x.people !== undefined ? h` <span class="meta">${peopleWords(x.people, x.at)}</span>` : ''}${x.mark}</li>`)}</ul></section>`;
}

/** "1962-12-07" of a list as a date of the museum; "1962" is a year. */
export function listDay(s: string): DateV {
  const [y, m, d] = s.split('-').map(Number);
  return { y: y!, ...(m ? { m } : {}), ...(d ? { d } : {}), p: d ? 'day' : m ? 'month' : 'year' } as DateV;
}
export const listDate = (s: string): string => date(listDay(s));

/** The Arabic word of the list for each kind of protection. The English word is the museum's translation. */
export const PROTECTION: Record<Protected['rows'][number]['kind'], string> = { classified: 'الترتيب', listed: 'التقييد' };
/** The sites of the official list that join no record, on the page of their province. */
export function protectedSection(r: R, notes: Notes, file: Protected | undefined = isProvince(r) ? protectedOf(r.id) : undefined): Raw | '' {
  if (!file?.rows.length) return '';
  const seen = new Set<string>();
  // The Arabic word stands beside the English at its first use on the page.
  const kind = (k: Protected['rows'][number]['kind']): Raw => { const first = !seen.has(k); seen.add(k); return h`${t(`protected.${k}`)}${first ? h` (${foreign(PROTECTION[k], 'ar')})` : ''}`; };
  return h`<section class="protected" aria-labelledby="h-protected">${countHead(2, t('protected.title'), file.rows.length, 'h-protected')}<p class="tally-note">${t('protected.note')} <a href="/about/method/">${t('rec.written.how')}</a>.</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="${t('protected.title')}"><table class="rows"><thead><tr><th scope="col">${t('protected.name')}</th><th scope="col">${t('protected.kind')}</th><th scope="col">${t('protected.act')}</th><th scope="col">${t('protected.date')}</th></tr></thead><tbody>${file.rows.map((x) =>
    h`<tr><th scope="row">${foreign(x.ar, 'ar')}</th><td>${kind(x.kind)}</td><td>${x.act}</td><td>${listDate(x.date)}${notes.mark(file.src[x.s ?? 0]!)}</td></tr>`)}</tbody></table></div></section>`;
}

/** "al-Thurayya joins this place to …": the routes that no book of the museum names. */
export function thurayyaLine(store: Store, r: R, notes: Notes, file: Thurayya | undefined = r.cls === 'place' ? thurayya() : undefined): Raw | '' {
  const rows = (file?.rows ?? []).filter((x) => x.place === r.id);
  if (!rows.length) return '';
  return h`<section class="thurayya" aria-labelledby="h-thurayya"><h2 id="h-thurayya">${t('thurayya.title')}</h2><p>${t('thurayya.joins')} ${rows.map((x, i) => {
    const to = x.id ? store.byId.get(x.id) : undefined;
    if (x.id && !to) throw new Error(`derived/thurayya.json: there is no record ${x.id}`);
    return h`${i === 0 ? '' : i === rows.length - 1 ? ` ${t('and')} ` : ', '}${to ? link(to) : x.to}${notes.mark(file!.src[x.s ?? 0]!)}`;
  })}.</p><p class="tally-note">${t('thurayya.note')}</p></section>`;
}

/** The kinds of place that a traveller goes to see. A town is no sight of itself. */
const SIGHTS = new Set(['archaeological-site', 'ancient-city', 'ancient-place', 'medina', 'mellah', 'kasbah', 'ksar', 'oasis']);
export function sightsOf(store: Store, unit: R): R[] {
  const inUnit = (x: R) => (unit.cls === 'land' ? x.land === unit.id : Boolean(x.within?.includes(unit.id)) || (x.x?.prov !== undefined && x.x.prov === unit.x?.prov));
  return [...(store.byClass.get('monument') ?? []), ...(store.byClass.get('place') ?? []).filter((x) => SIGHTS.has(x.kind))].filter((x) => !x.below && inUnit(x));
}

/** "What to see" of a land or of a province: the monuments and sites that have a page, by chapter in the order of time. */
export function seeSection(store: Store, unit: R): Raw | '' {
  if (unit.cls !== 'land' && !isProvince(unit)) return '';
  const sights = sightsOf(store, unit);
  if (!sights.length) return '';
  const groups = [...store.chapters.map((c) => [c.label, sights.filter((x) => x.chapter === c.id)] as const), [t('see.noChapter'), sights.filter((x) => !x.chapter)] as const].filter(([, l]) => l.length);
  let n = 0;
  const marks: { n: number; at: readonly [number, number] }[] = [];
  const lists = groups.map(([label, l]) => {
    const from = n + 1;
    const items = l.slice().sort(byImportance).map((x) => {
      n++;
      if (x.geo && !x.flags?.includes('doubtful-position')) marks.push({ n, at: x.geo as [number, number] });
      const at = x.within?.length ? store.byId.get(x.within[x.within.length - 1]!) : undefined;
      return h`<li>${anchor(x, x.label)} <span class="meta">${kindLabel(store, x)}${at && at.id !== unit.id ? h` · ${at.label}` : ''}</span></li>`;
    });
    return h`<h3>${label}</h3><ol start="${from}">${items}</ol>`;
  });
  const map = marksMap(marks, t('see.map', unit.label));
  return h`<section class="see" id="see" aria-labelledby="h-see">${countHead(2, t('see.title'), sights.length, 'h-see')}<p class="see-of">${unit.label} · ${t('site.title')}</p><p class="tally-note see-print"><a href="#see">${t('see.print')}</a> ${t('see.print.how')}</p>
<div class="see-cols"><div class="see-list">${lists}</div>${map}</div></section>`;
}

