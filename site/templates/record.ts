// The page of one record. The order of the parts is the reading order of docs/engineering/02, section 4c.
import { calendarLink } from './calendar.ts';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import type { Fact } from '../../tools/ingest/lib/types.ts';
import { careNotice } from '../lib/care.ts';
import { underCaution } from '../../tools/media/lib/published.ts';
import { CLASS_INDEX, OWN_PAGES } from '../lib/class-index.ts';
import { officeWords } from '../lib/calendar.ts';
import { bounded, date, hijriYears, isBound, year } from '../lib/dates.ts';
import { h, join as joinParts, num, raw, type Raw } from '../lib/html.ts';
import { dataSources, licenceOf } from '../lib/licence.ts';
import { placeMapOf } from '../lib/locator.ts';
import { accountSection, Notes, opensWith, plain, stripCites } from '../lib/prose.ts';
import { byImportance, byName, type Land, type R, type Store } from '../lib/store.ts';
import { hasString, t } from '../lib/strings.ts';
import { partsOf, type TextPage } from '../lib/texts.ts';
import { cardsOf, type PageCards } from '../lib/views.ts';
import { listWay } from '../lib/ways.ts';
import { lengthClass, plateNames } from '../lib/plate.ts';
import { citedName, fullName } from '../lib/titles.ts';
import { tifinaghToLatin } from '../../tools/ingest/lib/tifinagh.ts';
import { cards, citeLine, countHead, crumbs, figure, foreign, kindLabel, langName, latinTag, link, notShownNotice, keptBy, picturesOf, rowsSection, years } from './parts.ts';
import { exploreLink } from './connections.ts';
import { sourceItems } from './source-items.ts';
import { exhibitSection } from './exhibit.ts';
import { filmSection } from './av.ts';
import { librarySection } from './library.ts';
import { placeMap } from './locator.ts';
import { modelSection } from './model.ts';
import { cardTexts, PERSPECTIVES_CSS, perspectivesSection } from './perspectives.ts';
import { roadSection } from './route.ts';
import { hereByKind, neighboursSection, PROTECTION, protectedSection, seeSection, thurayyaLine, villageRows, villagesSection } from './place-parts.ts';
import { cardOf, chapterYears, page } from './shell.ts';
import { inTerritory, outsideNote, spanishNote, territoryNote } from './territory.ts';

/** How many related records a group shows on the record page before it links to its own list. */
export const GROUP_CAP = 12;
/** How many pictures the gallery of a record page shows after the lead picture. */
export const GALLERY_CAP = 11;
/** How many provinces a region page shows, how many communes a province page, and how many places a commune page. */
export const UNIT_CAP = 150;

const slugOf = (id: string) => id.slice(id.indexOf('/') + 1);
const sentence = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export { CLASS_INDEX, OWN_PAGES };

export type Group = {
  key: string; title: string; list: R[];
  /** The doubt of the source about a connection, by the id of the other record: "possibly", "said to be". */
  cert: Map<string, string>;
  /** How many records the page shows, when not GROUP_CAP. */
  cap?: number;
};

/** The related records of a record, in groups: its own edges first, then the edges that point to it. */
/** Links whose name says already what stands at the other end. */
const ALONE = new Set(['born_in', 'died_in', 'buried_in', 'lived_in', 'worked_in', 'travelled_to', 'educated_at', 'occurred_at', 'near', 'found_at', 'made_in', 'minted_at', 'signed_at', 'ruler_of', 'member_of']);
/** The order of the groups on the page of a place, by the class of what they hold. */
const PLACE_ORDER = ['monument', 'object', 'person', 'group', 'event', 'place', 'route', 'holder', 'work', 'state', 'topic'];
/** A province or a prefecture: the second level of the administrative units. */
const isProvince = (r: R) => r.kind === 'province' || r.kind === 'prefecture';
/** A commune of the administrative division. A commune that is a city or a town has that kind, and says in `x.commune` that it is a commune too. */
const isCommune = (r: R) => r.kind === 'commune' || typeof r.x?.commune === 'string';

export function connections(store: Store, r: R): Group[] {
  const groups = new Map<string, Group>();
  const add = (key: string, title: string, id: string, cert?: unknown) => {
    const x = store.byId.get(id);
    // A record without a page of its own that is a row of this page stands in the part "Also recorded here" only.
    if (!x || (x.below && x.parent === r.id) || x.cls === 'media' || x.cls === 'period' || x.cls === 'land' || x.cls === 'door') return;
    let g = groups.get(key);
    // "Spouse" reads the same in both directions, and "Written by" is the other side of "author of": one list.
    g ??= [...groups.values()].find((o) => o.title === title);
    if (!g) { g = { key, title, list: [], cert: new Map() }; groups.set(key, g); }
    // Two statements of one connection: the one without a doubt counts.
    if (!g.list.includes(x)) { g.list.push(x); if (typeof cert === 'string') g.cert.set(id, cert); }
    else if (typeof cert !== 'string') g.cert.delete(id);
  };
  for (const e of r.rel ?? []) {
    const p = store.schema.predicates[e[0]];
    if (p) add(`o-${e[0]}`, p.out, e[1], e[2]?.cert);
  }
  for (const e of r.inb) {
    const p = store.schema.predicates[e[0]];
    if (!p) continue;
    const x = store.byId.get(e[1]);
    if (!x) continue;
    // An edge that reads the same in both directions (two places with a like name beside each other): one list.
    if (p.sym) { add(`o-${e[0]}`, p.out, e[1]); continue; }
    // A region lists its provinces and prefectures, a province its communes, and a commune its towns, villages and
    // quarters, in full.
    if (r.cls === 'place' && x.cls === 'place' && (e[0] === 'located_in' || e[0] === 'part_of') && (r.kind === 'region' || isProvince(r) || isCommune(r))) {
      if (r.kind === 'region' && isProvince(x)) add('i-provinces', t('rec.group.provinces'), e[1]);
      else if (isProvince(r) && isCommune(x)) add('i-communes', t('rec.group.communes'), e[1]);
      else if (isCommune(r)) add('i-unit-places', t('rec.group.unitPlaces'), e[1]);
      else add('i-wide-places', t('rec.group.widePlaces'), e[1]);
      continue;
    }
    // A place or a holder gathers many kinds of record; name the group by what the records are.
    const many = r.cls === 'place' || r.cls === 'holder' || r.cls === 'state' || r.cls === 'topic';
    const plural = store.schema.classes[x.cls]?.plural ?? x.cls;
    // "Monuments and sites here" on the page of a place; "Born here" needs no "people" after it.
    const title = !many ? p.in : r.cls === 'place' && e[0] === 'located_in' ? x.cls === 'monument' ? t('place.here') : t('rec.group.here', sentence(plural)) : ALONE.has(e[0]) ? p.in : `${p.in}: ${plural}`;
    add(`i-${e[0]}${many ? '-' + x.cls : ''}`, title, e[1], e[2]?.cert);
  }
  const out = [...groups.values()];
  for (const g of out) {
    if (g.key === 'i-provinces' || g.key === 'i-communes' || g.key === 'i-unit-places') { g.cap = UNIT_CAP; g.list.sort(g.key === 'i-unit-places' ? byImportance : byName); }
    else g.list.sort(byImportance);
  }
  // The units of a region, a province or a commune come first: they are what the visitor of such a page looks for.
  // On the page of a place follow the monuments, the finds, the people and the events; what holds the place comes last.
  const first = (g: Group) => (g.key === 'i-provinces' || g.key === 'i-communes' ? 0 : g.key === 'i-unit-places' || g.key === 'i-wide-places' ? 1
    : r.cls !== 'place' ? 2 : g.key.startsWith('o-') ? 20 : 2 + ((PLACE_ORDER.indexOf(g.key.split('-').pop()!) + 1) || 12));
  out.sort((a, b) => first(a) - first(b));
  return out;
}

/**
 * What the page of a state says about its list of rulers. No list is called complete before a person compared it with a
 * printed one: the field `x.compared` of the state (written from schema/states.json) holds the printed pages of the
 * comparison and the number of its source on the record.
 */
export function comparedLine(store: Pick<Store, 'byId'>, r: Pick<R, 'cls' | 'inb' | 'src' | 'x' | 'id'>, notes: Notes): Raw | '' {
  if (r.cls !== 'state') return '';
  const rulers = r.inb.filter((e) => e[0] === 'ruler_of');
  if (!rulers.length) return '';
  const c = r.x?.compared as { from: number; to: number; s: number } | undefined;
  if (!c) return h`<p class="derived">${t('rec.rulers.open')}</p>`;
  const late = rulers.some((e) => { const q = e[2] as { from?: number; to?: number } | undefined; return Math.max(q?.from ?? -9999, q?.to ?? -9999) > LANE_POOLE; });
  return h`<p class="derived">${t('rec.rulers.compared', c.from === c.to ? `p. ${c.from}` : `pp. ${c.from}–${c.to}`)}${r.src[c.s] ? notes.mark(r.src[c.s]!) : ''}${late ? ` ${t('rec.rulers.late')}` : ''}</p>`;
}
/** The rulers of the country before the first year of this state, where they stand under an office (schema/rulers.json, `lines`). */
export function officeBefore(store: Pick<Store, 'byId'>, r: Pick<R, 'cls' | 'id' | 'start'>): Raw | '' {
  const row = r.cls === 'state' ? RULER_LINES.find((x) => x[2] === r.id && r.start !== undefined && x[1] < r.start.y) : undefined;
  const office = row && store.byId.get(row[0]);
  return office ? h`<p class="derived">${raw(t('rec.rulers.office', year(r.start!.y), String(h`${office.label}`)))}</p>` : '';
}
const RULER_LINES = (JSON.parse(readFileSync(join(ROOT, 'schema', 'rulers.json'), 'utf8')) as { lines: [string, number, string, string][] }).lines;

/** One source ends a life before another source ends the rule of the same person (al-Adil, about 1224, and a rule to 1227): the page says so. */
export function datesApart(r: Pick<R, 'cls' | 'end' | 'rel'>): Raw | '' {
  if (r.cls !== 'person' || !r.end || !['year', 'circa'].includes(r.end.p ?? 'year')) return '';
  const died = r.end.y;
  const last = Math.max(...(r.rel ?? []).filter((e) => (e[0] === 'ruler_of' || e[0] === 'held_office') && e[2]?.s !== r.end!.s && typeof e[2]?.to === 'number').map((e) => e[2]!.to as number));
  return last > died ? h`<p class="derived">${t('rec.dates.apart', year(died), year(last))}</p>` : '';
}
/** The last year that the printed list of 1894 can know of. */
const LANE_POOLE = 1893;

export function groupSlug(key: string): string {
  return key.replace(/_/g, '-');
}

function factRows(store: Store, r: R, notes: Notes): Raw[] {
  const rows: Raw[] = [];
  const mark = (s?: number) => (r.src[s ?? 0] ? notes.mark(r.src[s ?? 0]) : '');
  const row = (k: string, v: Raw | string, m: Raw | '' = '') => rows.push(h`<div><dt>${k}</dt><dd>${v}${m}</dd></div>`);
  // A century or a decade has no Hijri year of its own, so none is worked out from it.
  const hijri = ({ y, m, d, p }: NonNullable<R['start']>) => {
    if (p === 'century' || p === 'millennium' || p === 'decade') return '';
    const c = r.chapter ? store.chapters.find((x) => x.id === r.chapter) : undefined;
    // The Hijri year stands beside a date from the first Muslim armies in the country to the treaty of Fes.
    const hy = c && c.n >= 7 && c.n <= 18 ? hijriYears(y, p === 'day' || p === 'month' ? m : undefined, p === 'day' ? d : undefined) : null;
    return hy ? h` <span class="derived">${t('rec.hijri', hy)}</span>` : '';
  };
  const dated = (key: string, d: NonNullable<R['start']>) =>
    // The year of the Hijra that the source gives stands alone; the computed one is for a date without it.
    row(t(key), h`${bounded(date(d), d.note)}${d.cal === 'julian' && d.p === 'day' ? ' (Julian calendar)' : ''}${/\bAH \d/.test(d.note ?? '') ? '' : hijri(d)}${d.note && !isBound(d) ? h` <span class="derived">${d.note}</span>` : ''}${calendarLink(store, r, d)}`, mark(d.s));
  // The date of an object is one row, in the words of its holder, with the way to its years in the calendar.
  const saidDate = r.cls === 'object' && r.facts?.some((f) => f.k === 'date');
  if (r.cls === 'person') {
    if (r.start) dated('rec.born', r.start);
    if (r.end) dated('rec.died', r.end);
  } else if (r.cls !== 'period' && !saidDate) {
    if (r.start && r.end) { dated('rec.from', r.start); dated('rec.until', r.end); }
    else if (r.start) dated('rec.dated', r.start);
    else if (r.end) dated(isBound(r.end) ? 'rec.dated' : 'rec.until', r.end);
  }
  // An official document of the documents shelf (schema/documents.json, decision D70).
  const document = r.cls === 'source' && r.x?.shelf === 'documents';
  // Facts with the same key share a row.
  const byKey = new Map<string, Fact[]>();
  for (const f of r.facts ?? []) {
    if (f.k === 'website' || f.k === 'note') continue;
    // The year of a book stands in the row of its date already.
    if (f.k === 'year' && (r.start || r.end)) continue;
    // So does the day of an official document.
    if (f.k === 'date' && r.start && document) continue;
    // A height is a fact of sport. For a person of long ago no source can know it.
    if (f.k === 'height' && r.cls === 'person' && (r.end ?? r.start ?? { y: 2000 }).y < 1850) continue;
    const l = byKey.get(f.k);
    if (l) l.push(f); else byKey.set(f.k, [f]);
  }
  for (const [k, list] of byKey) {
    const values = list.map((f) => {
      // A year is no quantity: it gets no separator. A language is named, not shown as its code.
      const v = f.k === 'year' ? String(f.v) : typeof f.v === 'number' ? num(f.v)
        : f.k === 'language' ? String(f.v).split(/,\s*/).map((c) => (/^[a-z]{2,3}(?:-[A-Za-z]+)?$/.test(c) ? langName(c) : c)).join(', ') : f.v;
      const at = f.at ? ` (${f.at.replace(/^(-?\d+)\/(-?\d+)$/, '$1–$2').replace(/^(-?\d+)\/$/, 'from $1').replace(/^\/(-?\d+)$/, 'until $1')})` : '';
      return `${v}${f.u ? ' ' + f.u : ''}${at}`;
    });
    // Each value points to its own source: a run of values with one source shares one marker, and a value with another
    // source has another one. The first marker of the row does not speak for the rest.
    const last = (i: number) => i === list.length - 1 || (list[i + 1]!.s ?? 0) !== (list[i]!.s ?? 0);
    let ways: Raw | '' = '';
    if (saidDate && k === 'date') {
      const one = r.start && r.end && r.start.y === r.end.y;
      const links = [...new Set([r.start, one ? undefined : r.end].filter((d) => d !== undefined).map((d) => String(calendarLink(store, r, d))))];
      ways = h`${one ? hijri(r.start!) : ''}${raw(links.join(''))}`;
    }
    // The Arabic word of the list stands beside the English at its first use on the page (work order 05, rule 4).
    const word = (i: number): Raw | '' => {
      if (k !== 'protection') return '';
      const kind = String(list[i]!.v).startsWith('Classified') ? 'classified' : 'listed';
      return list.findIndex((f) => String(f.v).startsWith('Classified') === (kind === 'classified')) === i ? h` (${foreign(PROTECTION[kind], 'ar')})` : '';
    };
    row(sentence(k), h`${values.map((v, i) => h`${i ? '; ' : ''}${list[i]!.lang ? foreign(v, list[i]!.lang!) : v}${word(i)}${last(i) ? mark(list[i]!.s) : ''}`)}${ways}`);
  }
  // A source: what the museum may do with it. The class is the museum's own judgement, so the row has no note.
  const rights = r.cls === 'source' && r.lic ? store.schema.licences[r.lic] : undefined;
  // The class of an official document says in its own note what the museum does; the other notes are for the makers.
  if (rights) row(t('rec.rights'), document && rights.note ? `${rights.label}. ${rights.note}` : t(rights.copy ? 'rec.rights.open' : rights.data ? 'rec.rights.data' : 'rec.rights.closed', rights.label));
  // The offices that the record gives with a date, each with the source of the statement. The connections below
  // name the same offices without their years.
  const offices = (r.rel ?? []).filter((e) => e[0] === 'held_office' && store.byId.has(e[1]) && officeWords(e[2]));
  if (offices.length) {
    row(t('rec.offices'), joinParts(offices.map((e) => h`${link(store.byId.get(e[1])!)}, ${officeWords(e[2])}${mark(typeof e[2]?.s === 'number' ? e[2].s : undefined)}`), '; '));
  }
  const note = r.facts?.find((f) => f.k === 'note');
  if (note) row('Note', String(note.v), mark(note.s));
  const site = r.facts?.find((f) => f.k === 'website');
  if (site) row('Website', h`<a href="${String(site.v)}" rel="external">${String(site.v).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>`, mark(site.s));
  if (r.geo) {
    const [la, lo] = r.geo;
    const text = `${Math.abs(la).toFixed(4)}° ${la >= 0 ? 'N' : 'S'}, ${Math.abs(lo).toFixed(4)}° ${lo >= 0 ? 'E' : 'W'}`;
    // What kind of point it is, said plainly: the centre of a unit, a rough position, or a point that does not agree with the stated unit.
    const kindOfPoint = r.flags?.includes('doubtful-position') ? t('rec.geo.doubt') : r.flags?.includes('rough-position') ? t('rec.geo.rough') : r.geop === 'centroid' ? t('rec.geo.centroid') : '';
    row(t('rec.coords'), h`${text}${kindOfPoint ? h` <span class="derived">${kindOfPoint}</span>` : ''}`, mark(typeof r.x?.gs === 'number' ? r.x.gs : undefined));
  }
  if (r.flags?.includes('snapped')) row(t('rec.note'), t('rec.flag.snapped'));
  // A dataset or a collection that the museum takes data from: its licence, the exact one where the museum has read it.
  if (r.cls === 'source' && (r.kind === 'dataset' || r.kind === 'museum-collection')) {
    const lic = licenceOf(store, r);
    if (lic) row(t('rec.licence'), lic.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : lic.label);
  }
  return rows;
}

/** Whether the label ends with the date, so that the date does not stand twice. The number of a holder behind it is no part of the name. */
const dateEnds = (r: R, when: string): boolean => (r.x?.titled === 'numbered' ? r.label.replace(/ \([^()]*\)$/, '') : r.label).toLowerCase().endsWith(when.toLowerCase());

/**
 * The name plate: under the English name, the Arabic form and the Tifinagh form, each with its Latin form. The Latin
 * form of the Arabic is the one that a source gives (`tr`); the museum does not guess vowels. The Latin form of the
 * Tifinagh is computed letter by letter, and the plate says so. A form that no source gives is absent.
 * Each Latin form names its language (`ar-Latn`, `ber-Latn`), whatever letters it holds: a screen reader then reads
 * it as a name of that language, and a word of Tamazight is set in the typeface that has all its letters.
 */
function namePlate(r: R, notes: Notes): Raw | '' {
  const { ar, tf } = plateNames(r);
  if (!ar && !tf) return '';
  const mark = (n: { s?: number }) => (typeof n.s === 'number' && r.src[n.s] ? notes.mark(r.src[n.s]!) : '');
  const tfLatin = tf ? tf.tr ?? tifinaghToLatin(tf.t) : undefined;
  // On a phone the name has a line of its own and its Latin form stands below it. A name of many signs keeps two lines from
  // the first paint, and the title of a book the lines that it needs, whatever font the device has (decision D74).
  const form = (script: 'ar' | 'tf', n: { t: string; s?: number }, name: Raw, latin?: Raw) => h`<span class="plate-form"><span class="plate-name plate-${script}${lengthClass(script, n.t) ? ` ${lengthClass(script, n.t)}` : ''}">${name}${latin ? '' : mark(n)}</span>${
    latin ? h` <span class="plate-latin">${latin}${mark(n)}</span>` : ''}</span>`;
  return h`<p class="plate">${ar ? form('ar', ar, foreign(ar.t, 'ar'), ar.tr ? h`<span class="lg" lang="ar-Latn">${ar.tr}</span>` : undefined) : ''}${
    tf ? h` ${form('tf', tf, h`<bdi lang="${tf.lang}" dir="ltr">${tf.t}</bdi>`, tfLatin ? h`<span class="lg" lang="ber-Latn">${tfLatin}</span>` : undefined)}` : ''}${
    tf && !tf.tr && tfLatin ? h` <span class="plate-note">${t('rec.plate.computed')}</span>` : ''}</p>`;
}

/** Every form of the name: the form, its language, who used it and the source. */
function namesSection(r: R, notes: Notes): Raw | '' {
  const names = r.names ?? [];
  if (!names.length && !r.flags?.includes('romanised')) return '';
  // Who used a form is a column only where a source says it of one of the forms.
  const used = names.some((n) => n.by);
  const row = (n: NonNullable<R['names']>[number]) => {
    const typeKey = n.type ? `rec.name.${n.type}` : '';
    const what = joinParts([langName(n.lang), n.type && n.type !== 'native' && hasString(typeKey) ? t(typeKey) : ''], ', ');
    return h`<tr><td>${foreign(n.t, n.lang)}${n.tr ? h` <span class="lg" lang="${latinTag(n.lang)}">${n.tr}</span>` : ''}</td><td>${what}</td>${used ? h`<td>${n.by ?? ''}</td>` : ''}<td>${typeof n.s === 'number' && r.src[n.s] ? notes.mark(r.src[n.s]!) : ''}</td></tr>`;
  };
  return h`<section class="names" aria-labelledby="h-names"><h2 id="h-names">${t('rec.names')}</h2>${names.length ? h`<div class="table-wrap"><table><thead><tr><th scope="col">${t('rec.names.form')}</th><th scope="col">${t('rec.names.lang')}</th>${used ? h`<th scope="col">${t('rec.names.by')}</th>` : ''}<th scope="col">${t('rec.names.src')}</th></tr></thead><tbody>${names.map(row)}</tbody></table></div>` : ''}${
    r.flags?.includes('romanised') ? h`<p class="variants note-own">${t('rec.flag.romanised')}</p>` : ''}</section>`;
}

/** The lands of a region: those of its provinces and prefectures, in the order of the lands. A region is wider than one land. */
export function landsOfRegion(store: Store, r: R): Land[] {
  if (r.cls !== 'place' || r.kind !== 'region') return [];
  const provinces = new Set<string>();
  for (const p of store.byClass.get('place') ?? []) if (typeof p.x?.prov === 'string' && p.rel?.some((e) => e[0] === 'located_in' && e[1] === r.id)) provinces.add(p.x.prov);
  return store.lands.filter((l) => l.provinces.some((q) => provinces.has(q)));
}

/** "This region through time": the line of every chapter, with a link to the crossing of each land of the region. */
function regionThroughTime(store: Store, r: R): Raw | '' {
  const lands = landsOfRegion(store, r);
  const count = (land: Land, chapter: string) => store.inCrossing.get(`${land.id}|${chapter}`)?.length ?? 0;
  // As for a place: a list of chapters that are all empty waits for the first record.
  if (!lands.some((l) => store.chapters.some((c) => count(l, c.id) > 0))) return '';
  const rows = store.chapters.map((c) => {
    const name = h`<span class="n">${c.n}</span> ${c.label} <span class="y">${chapterYears(c)}</span>`;
    const held = lands.filter((l) => count(l, c.id) > 0);
    return held.length
      // Two boxes in the row, so that the names of the lands break into lines on a narrow screen.
      ? h`<li><span>${name}:</span> <span>${joinParts(held.map((l) => h`<a href="/at/${slugOf(l.id)}/${slugOf(c.id)}/">${l.label}</a> <span class="count">${num(count(l, c.id))}</span>`), '; ')}</span></li>`
      : h`<li><span class="none">${name}</span> <span class="count">0</span></li>`;
  });
  return h`<section class="along" aria-labelledby="h-through"><h2 id="h-through">${t('rec.through.region')}</h2><p class="tally-note">${t('rec.through.region.note', lands.map((l) => `“${l.label}”`).join(', '))}</p><ol class="tally">${rows}</ol></section>`;
}

/** "This land through time": for a place, the line of every chapter, with the link to the crossing of its land. */
function throughTime(store: Store, r: R): Raw | '' {
  if (r.cls === 'place' && r.kind === 'region') return regionThroughTime(store, r);
  if (r.cls !== 'place' || !r.land) return '';
  const land = store.lands.find((l) => l.id === r.land);
  if (!land) return '';
  const counts = store.chapters.map((c) => store.inCrossing.get(`${land.id}|${c.id}`)?.length ?? 0);
  // A list of chapters that are all empty says nothing about the place: the block waits for the first record.
  if (!counts.some((n) => n > 0)) return '';
  const rows = store.chapters.map((c, i) => {
    const n = counts[i]!;
    const name = h`<span class="n">${c.n}</span> ${c.label} <span class="y">${chapterYears(c)}</span>`;
    return n ? h`<li><a href="/at/${slugOf(land.id)}/${slugOf(c.id)}/">${name}</a> <span class="count">${num(n)}</span></li>` : h`<li><span class="none">${name}</span> <span class="count">0</span></li>`;
  });
  return h`<section class="along" aria-labelledby="h-through"><h2 id="h-through">${t('rec.through')}</h2><p class="tally-note">${t('rec.through.note', land.label)}</p><ol class="tally">${rows}</ol></section>`;
}

function sourcesSection(store: Store, r: R, notes: Notes): Raw {
  // Every source of the record is listed, used by a mark or not.
  for (const s of r.src) notes.add(s);
  const items = sourceItems(store, notes);
  return h`<section class="sources" aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2>
<p>${t('rec.sources.intro')}</p><ol class="src-list">${items}</ol>
<h3>${t('rec.cite')}</h3>${citeLine(store, citedName(store, r), r.url)}</section>`;
}

function identifiers(r: R): Raw | '' {
  const ext = r.ext ?? {};
  const rows: Raw[] = [];
  const add = (label: string, href: string, text: string) => rows.push(h`<li>${label}: <a href="${href}" rel="external">${text}</a></li>`);
  if (ext.wikidata) add('Wikidata', `https://www.wikidata.org/wiki/${ext.wikidata}`, ext.wikidata);
  if (ext.enwiki) add('Wikipedia (English)', `https://en.wikipedia.org/wiki/${encodeURIComponent(ext.enwiki.replace(/ /g, '_'))}`, ext.enwiki);
  if (ext.arwiki) rows.push(h`<li>Wikipedia (Arabic): <a href="https://ar.wikipedia.org/wiki/${encodeURIComponent(ext.arwiki.replace(/ /g, '_'))}" rel="external">${foreign(ext.arwiki, 'ar')}</a></li>`);
  if (ext.pleiades) add('Pleiades', `https://pleiades.stoa.org/places/${ext.pleiades}`, ext.pleiades);
  if (ext.geonames) add('GeoNames', `https://www.geonames.org/${ext.geonames}`, ext.geonames);
  // The geographic code of the census: the list is a file, so the code has no page of its own to link to.
  if (ext.hcp) rows.push(h`<li>${t('rec.ids.hcp')}: ${ext.hcp}</li>`);
  if (ext.osm) add('OpenStreetMap', `https://www.openstreetmap.org/${ext.osm}`, ext.osm);
  if (ext.viaf) add('VIAF', `https://viaf.org/viaf/${ext.viaf}`, ext.viaf);
  if (ext.whs) add('UNESCO World Heritage', `https://whc.unesco.org/en/list/${ext.whs}`, ext.whs);
  if (ext.im && r.own !== 'im') add(t('rec.also'), `https://islam.museum/en/${ext.im}/`, ext.im);
  return rows.length ? h`<section class="ids"><h3>${t('rec.ids')}</h3><ul>${rows}</ul></section>` : '';
}

function compass(store: Store, r: R): Raw | '' {
  const nb = r.nb ?? {};
  const item = (key: 'e' | 'l', word: string, rel?: string) => {
    const x = nb[key] ? store.byId.get(nb[key]!) : undefined;
    return x ? h`<li class="go-${key}"><a href="${x.url}" data-go="${key}"${rel ? raw(` rel="${rel}"`) : ''}><span class="dir">${word}</span> <span class="to">${fullName(store, x)}</span></a></li>` : '';
  };
  const items = [item('e', t('compass.earlier'), 'prev'), item('l', t('compass.later'), 'next')];
  if (items.some(Boolean)) return h`<nav class="compass" aria-label="${t('compass.label')}"><ul>${items}</ul></nav>`;
  // No neighbour in time: the list that the record stands in.
  const index = CLASS_INDEX[r.cls];
  if (!index) return '';
  const way = listWay(store, r, index);
  const step = (key: string, word: string, url: string, label: string, rel = '') =>
    h`<li class="go-${key}"><a href="${url}" data-go="${key}"${rel ? raw(` rel="${rel}"`) : ''}><span class="dir">${word}</span> <span class="to">${label}</span></a></li>`;
  return h`<nav class="compass" aria-label="${t('way.label')}"><ul>${way.prev ? step('e', t('way.prev'), way.prev.url, fullName(store, way.prev), 'prev') : ''}${
    way.next ? step('l', t('way.next'), way.next.url, fullName(store, way.next), 'next') : ''}${step('u', t(r.cls === 'place' && r.within?.length ? 'way.in' : 'way.list'), way.up.url, way.up.label)}</ul></nav>`;
}

const LD_TYPE: Record<string, string> = {
  person: 'Person', place: 'Place', monument: 'LandmarksOrHistoricalBuildings', object: 'VisualArtwork', event: 'Event',
  work: 'CreativeWork', group: 'Organization', holder: 'Museum', state: 'Thing', topic: 'Thing', route: 'Place',
  source: 'CreativeWork', story: 'Article', period: 'Thing', land: 'Place', door: 'Thing',
};

function jsonLd(store: Store, r: R, image: string | undefined): Raw {
  const o: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': LD_TYPE[r.cls] ?? 'Thing', name: r.label,
    url: `${store.site.origin}${r.url}`,
  };
  if (r.desc) o.description = stripCites(r.desc);
  if (image) o.image = `${store.site.origin}${cardOf(image)}`;
  const alt = (r.names ?? []).map((n) => n.t);
  if (alt.length) o.alternateName = alt;
  const same: string[] = [];
  if (r.ext?.wikidata) same.push(`https://www.wikidata.org/wiki/${r.ext.wikidata}`);
  if (r.own === 'im' && r.ext?.im) same.push(`https://islam.museum/en/${r.ext.im}/`);
  if (same.length) o.sameAs = same;
  const holder = r.within?.length ? store.byId.get(r.within[r.within.length - 1]) : undefined;
  if (holder) o.containedInPlace = { '@type': 'Place', name: holder.label, url: `${store.site.origin}${holder.url}` };
  if (r.geo && (r.cls === 'place' || r.cls === 'monument')) o.geo = { '@type': 'GeoCoordinates', latitude: r.geo[0], longitude: r.geo[1] };
  // The closing tag of a script can not appear in JSON text once "<" is escaped.
  return raw(`<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`);
}

/** The prose of a record: the museum's own account in content/, or the summary copied from islam.museum. `parts` gets its passages for the text search. */
function account(store: Store, r: R, notes: Notes, parts: TextPage['parts']): Raw | '' {
  const take = (html: string) => { parts.push(...partsOf(html, 'h-account')); };
  const rel = `content/en/${r.cls}/${r.slug}.md`;
  const file = join(ROOT, rel);
  if (existsSync(file)) {
    const cites = file.replace(/\.md$/, '.cites.json');
    return accountSection(readFileSync(file, 'utf8'), rel, notes, existsSync(cites) ? readFileSync(cites, 'utf8') : null, take, r);
  }
  const summary = typeof r.x?.summary === 'string' ? (r.x.summary as string) : '';
  if (summary && summary !== r.desc) {
    // A link inside the text names a record of islam.museum. It leads to the record of this museum where there is one (`x.links`).
    const here = new Map(Object.entries((r.x?.links ?? {}) as Record<string, string>).flatMap(([im, id]) => { const to = store.byId.get(id); return to ? [[im, to.url] as [string, string]] : []; }));
    const html = plain(summary, notes, here);
    take(html.s);
    return h`<section class="account" aria-labelledby="h-account"><h2 id="h-account">${t('rec.account')}</h2>${html}</section>`;
  }
  return '';
}

/** The text of a record of islam.museum has the licence of islam.museum, on the line and in the account alike. */
function imCredit(store: Store, r: R): Raw | '' {
  const source = store.byId.get('source/islam-museum');
  const lic = source && (r.desc || r.x?.summary) ? licenceOf(store, source) : undefined;
  if (!source || !lic) return '';
  const licence = lic.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : h`${lic.label}`;
  return h`<p class="credit">${raw(t('rec.desc.by', String(h`<a href="${source.url}">${source.label}</a>`), String(licence)))}</p>`;
}

/** Whose title stands at the head of an object: the words are the holder's, and the museum says so. */
function titleLine(store: Store, r: R): Raw | '' {
  if (r.x?.titled === 'museum') return h`<p class="rec-no">${t('rec.title.museum')}</p>`;
  const by = r.cls === 'object' && typeof r.x?.titled === 'string' ? store.byId.get(r.rel?.find((e) => e[0] === 'held_by')?.[1] ?? '') : undefined;
  if (!by) return '';
  return h`<p class="rec-no">${t(`rec.title.${r.x!.titled as string}`, by.label.replace(/^The /, 'the '))}</p>`;
}

export type RecordPage = { html: string; groups: Group[] };

/**
 * Credit for text and data that keep their own terms. A description that is the text of a source (`x.ds` is the
 * index of that source) is credited under the licence of the source. A record made from OpenStreetMap carries
 * the credit that the ODbL asks for.
 */
function descCredit(store: Store, r: R, hidden: boolean): Raw | '' {
  const lines: Raw[] = [];
  const at = typeof r.x?.ds === 'number' ? r.x.ds : undefined;
  const source = at !== undefined && r.desc && !hidden && r.src[at] ? store.byId.get(r.src[at]!.id) : undefined;
  if (source) {
    const lic = licenceOf(store, source);
    const name = h`<a href="${source.url}">${source.label}</a>`;
    const licence = lic ? (lic.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : h`${lic.label}`) : h``;
    if (lic) lines.push(h`<p class="credit">${raw(t('rec.desc.by', String(name), String(licence)))}</p>`);
  }
  if (r.src.some((x) => x.id === 'source/openstreetmap')) lines.push(h`<p class="credit">${t('rec.osm.credit')}</p>`);
  // Every other database under a share-alike licence asks for a notice on what is made from it, in the words of its own licence.
  for (const s of dataSources(store, r)) {
    if ((s.lic !== 'odbl' && s.lic !== 'cc-by-sa') || s.id === 'source/openstreetmap') continue;
    const lic = licenceOf(store, s);
    const licence = lic ? (lic.url ? h`<a href="${lic.url}" rel="license external">${lic.label}</a>` : h`${lic.label}`) : h``;
    // The lists of protected sites give the facts of the protection only: the record itself is made from other sources.
    const layer = r.ownSrc !== undefined && !r.src.slice(0, r.ownSrc).some((x) => x.id === s.id);
    lines.push(h`<p class="credit">${raw(t(layer ? 'rec.layer.by' : 'rec.data.by', String(h`<a href="${s.url}">${s.label}</a>`), String(licence)))}</p>`);
  }
  return lines.length ? h`${lines}` : '';
}

/** `views` are the perspectives cards of the record; a test gives its own. */
export function recordPage(store: Store, r: R, views: PageCards | undefined = cardsOf(r.id)): RecordPage {
  const notes = new Notes();
  const cls = store.schema.classes[r.cls];
  const hall = cls?.hall;
  const hallLabel = hall ? t(`nav.${hall}`) : '';
  const chapter = r.chapter ? store.byId.get(r.chapter) : undefined;
  const land = r.land ? store.lands.find((l) => l.id === r.land) : undefined;
  const door = r.door ? store.doors.find((d) => d.id === r.door) : undefined;
  // What it is, where and when: the kind, the land with its tile, the chapter. A source names no chapter: the year
  // in which a book was printed says nothing about the time that it tells of.
  // A chapter that the source gives with a doubt says so here too: the head line states no more than the record.
  const chapterDoubt = chapter ? (r.rel ?? []).find((e) => e[0] === 'in_period' && e[1] === chapter.id)?.[2]?.cert : undefined;
  const kicker = joinParts([sentence(kindLabel(store, r)), land ? h`<a href="/${land.id}/"><span class="tile"></span>${land.short}</a>` : '',
    chapter && r.cls !== 'period' && r.cls !== 'source' ? h`<a href="${chapter.url}">${chapter.label}</a>${typeof chapterDoubt === 'string' ? ` (${t('rec.cert', chapterDoubt)})` : ''}` : ''], ' · ');
  const when = years(r);
  // The museum that holds an object, and its number there: many objects share a name.
  const kept = r.cls === 'object' ? keptBy(store, r) : '';
  // The account comes first, so its sources have the first numbers.
  const parts: TextPage['parts'] = [];
  const body = account(store, r, notes, parts);
  // Part 8, the positions on a contested matter: directly after the account.
  const positions = views ? perspectivesSection(store, views, notes) : '';
  if (views) parts.push(...cardTexts(views, notes));
  if (parts.length) store.texts.push({ url: r.url, title: r.label, kind: sentence(kindLabel(store, r)), parts });
  // The care notice stands before the account of painful history.
  const care = careNotice(r);
  const plate = namePlate(r, notes);
  const territory = h`${inTerritory(store, r) ? territoryNote(store, notes, r) : ''}${spanishNote(store, notes, r)}${outsideNote(r)}`;
  const facts = factRows(store, r, notes);
  // The small map: where the record lies on the ground, as a mark on the drawing of the land and its mountains.
  const map = placeMapOf(store, r);
  const locator = map ? placeMap(map) : '';
  const groups: Group[] = connections(store, r);
  // The pictures: the lead picture under the head, the others in the gallery. A person who is never shown has none.
  const pictures = picturesOf(r);
  const lead = pictures[0] ? figure(store, pictures[0], true, r) : '';
  const more = pictures.slice(1, 1 + GALLERY_CAP).map((m) => figure(store, m, false, r));
  const desc = r.desc ? stripCites(r.desc) : '';
  // The line under the title is left out when the account opens with the same words.
  const repeated = desc !== '' && body !== '' && opensWith(String(body), desc);
  const ids = identifiers(r);
  // What ties a person or a thing from elsewhere to the country, in one line.
  const tie = typeof r.tie === 'string' ? r.tie : '';

  const conn = groups.map((g) => {
    // The editions of a work: each with the way to its scan, where the library has one.
    const scans = g.key === 'o-edition' ? g.list.filter((x) => x.page) : [];
    const shown = g.list.slice(0, g.cap ?? GROUP_CAP);
    const rest = g.list.length - shown.length;
    return h`<section class="group">${countHead(3, g.title, g.list.length)}${g.key === 'i-ruler_of-person' ? h`${comparedLine(store, r, notes)}${officeBefore(store, r)}` : ''}${g.key === 'i-located_in-monument' && r.cls === 'place' ? hereByKind(store, shown, { from: r.id, cert: g.cert }) : cards(store, shown, { desc: false, from: r.id, cert: g.cert })}${
      scans.length ? h`<ul class="scans">${scans.map((x) => h`<li><a href="${String(x.page)}" rel="external">${t('rec.scan', x.label)}</a></li>`)}</ul>` : ''}${
      rest > 0 ? h`<p class="more"><a href="${r.url}${groupSlug(g.key)}/">${t('rec.seeAll', num(g.list.length))}</a></p>` : ''}</section>`;
  });

  // The way back: the hall, then the list of the class, or for a place the units that hold it.
  const holders = (r.within ?? []).map((id) => store.byId.get(id)).filter((x): x is R => Boolean(x));
  const trail: [string, string][] = [
    ...(hall ? [[`/${hall}/`, hallLabel] as [string, string]] : []),
    ...(holders.length ? holders.map((x) => [x.url, x.label] as [string, string])
      : CLASS_INDEX[r.cls] && CLASS_INDEX[r.cls] !== `/${hall}/` ? [[CLASS_INDEX[r.cls]!, sentence(cls!.plural) === hallLabel ? t('crumb.all', cls!.plural) : sentence(cls!.plural)] as [string, string]] : []),
  ];
  const main = h`<article class="rec rec-${r.cls}"${land ? h` data-q="${land.quarter}"` : ''}>
${crumbs(trail)}
<header class="rec-head">
<p class="kicker">${kicker}</p>
<h1>${r.label}</h1>
${kept ? h`<p class="rec-no">${kept}</p>` : ''}
${titleLine(store, r)}
${plate}
${when && !dateEnds(r, when) ? h`<p class="when">${when}</p>` : ''}
${desc && !repeated ? h`<p class="lede">${desc}</p>` : ''}
${descCredit(store, r, repeated || r.own === 'im')}
${datesApart(r)}
${tie ? h`<p class="tie"><span class="k">${t('rec.tie', String(store.site.country?.name ?? ''))}</span> ${tie}</p>` : ''}
${door ? h`<p class="door-link">${raw(t('rec.door', String(h`<a href="/${door.id}/">${door.label}</a>`)))}</p>` : ''}
${r.own === 'im' ? h`<aside class="notice kept"><h2>${t('rec.keptBy')}</h2><p>${t('rec.keptBy.text')} <a href="https://islam.museum/en/${r.ext?.im ?? r.id}/" rel="external">${t('rec.keptBy.link')}</a>.</p>${imCredit(store, r)}</aside>` : ''}
</header>
${territory}
${exhibitSection(store, r)}
${lead}
${lead ? '' : notShownNotice(r.flags, r.src[0]?.url, typeof r.x?.held_back === 'string' ? r.x.held_back : undefined)}
<div class="rec-cols${locator || facts.length || ids ? '' : ' no-side'}">
${body || positions || care ? h`<div class="rec-story">${care}${body}${positions}</div>` : ''}
${locator || facts.length || ids ? h`<aside class="rec-side" aria-labelledby="h-glance"><h2 id="h-glance">${t('rec.atAGlance')}</h2>${locator}${facts.length ? h`<dl class="facts">${facts}</dl>` : ''}${ids}</aside>` : ''}
<div class="rec-main">
${more.length ? h`<section class="gallery">${more}</section>` : ''}
${modelSection(store, r)}
${filmSection(store, r)}
${roadSection(store, r, notes)}
${seeSection(store, r)}
${villagesSection(store, r, notes)}
${protectedSection(r, notes)}
${rowsSection(store, r.id, villageRows(store, r))}
${conn.length ? h`<section class="conn" aria-labelledby="h-conn"><h2 id="h-conn">${t('rec.connections')}</h2>${conn}${exploreLink(r)}</section>` : ''}
${thurayyaLine(store, r, notes)}
${neighboursSection(store, r)}
${throughTime(store, r)}
${namesSection(r, notes)}
${librarySection(store, r.id)}
</div></div>
${compass(store, r)}
${sourcesSection(store, r, notes)}
</article>`;

  const leadMedia = pictures[0] ? store.byId.get(pictures[0]) : undefined;
  // A flagged picture gives no preview card, and neither does a page under a caution (painful history, a contested matter).
  const image = leadMedia?.file && !leadMedia.flags?.length && !underCaution(r)
    ? `/media/${leadMedia.file.base}-${leadMedia.file.w.find((w) => w >= 960) ?? leadMedia.file.w[leadMedia.file.w.length - 1]}.${leadMedia.file.fmt}` : undefined;
  const name = fullName(store, r);
  // A search engine shows this line under the title. An object says where it was found and who keeps it.
  const found = r.cls === 'object' ? r.rel?.find((e) => e[0] === 'found_at')?.[1] : undefined;
  const plainLine = `${sentence(kindLabel(store, r))}${found && store.byId.has(found) ? `, found at ${store.byId.get(found)!.label}` : ''}${when ? ', ' + when : ''}.`;
  const line = `${desc ? `${desc}${/[.!?…]$/.test(desc) ? '' : '.'}` : plainLine}${kept ? ` ${kept}.` : name !== r.label ? ` ${name}.` : ''}`;
  const html = page(store, {
    url: r.url, title: name, desc: line,
    chapter: r.chapter, land: r.land, hall, head: views ? h`${PERSPECTIVES_CSS}${jsonLd(store, r, image)}` : jsonLd(store, r, image), image, layout: 'p-record',
  }, main);
  return { html, groups };
}

export { slugOf };
