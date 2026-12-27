// The rules by which a place of Pleiades becomes a place of the museum, and a row of the Epigraphic Database Heidelberg an
// inscription (work order 07). Everything here is pure: tools/ingest/ancient.ts reads the files.
import type { DateV } from './types.ts';

export type PleiadesPlace = {
  id: string; title: string; types: string[]; description: string; details: string; geo: [number, number]; precision: string; periods: string[];
  names: { romanized: string; attested: string; lang: string; type: string }[]; at: string[];
};
export type TypeRow = { word?: string; fact?: string; lead?: string; out?: boolean };

/** North of this parallel the shore is Spain's. */
export const NORTH_LIMIT = 35.95;
/** East of this meridian a place can lie in Algeria, so each one is read; on the coast the border lies further west, at the river Kiss. */
export const EAST_READ = -1.95;
/** How far a place may lie from the nearest seat of a commune. */
export const NEAR_KM = 40;

/** What the types of a place make of it. A type that the table does not know stops the tool. */
export function becomes(types: string[], table: Record<string, TypeRow>): { word: string; fact: string } | { lead: string } | 'out' {
  for (const t of types) if (!table[t]) throw new Error(`the type "${t}" of Pleiades is not in schema/ancient.json: read what it is, and give it a row`);
  // The order of the table decides, not the order of the source: a house with a garden is a house.
  const built = Object.entries(table).filter(([t, row]) => row.word && types.includes(t)).map(([, row]) => row);
  if (built.length) return { word: built[0]!.word!, fact: [...new Set(built.map((r) => r.fact ?? r.word!))].join(', ') };
  const lead = types.map((t) => table[t]!.lead).find((x) => x);
  return lead ? { lead } : 'out';
}

/** Why the circle does not keep a built place, or undefined when it keeps it. `read` holds the places near the eastern border that a reader left out. */
export function leftOut(geo: [number, number], km: number, id: string, read: Map<string, string>): string | undefined {
  if (km > NEAR_KM) return `more than ${NEAR_KM} km from every seat of a commune`;
  if (geo[0] > NORTH_LIMIT) return 'north of the strait';
  return read.get(id);
}

const SIDE: Record<string, string> = { N: 'north', S: 'south', E: 'east', W: 'west', NE: 'northeast', NW: 'northwest', SE: 'southeast', SW: 'southwest' };
const sides = (s: string): string => s.replace(/(^|\s)(N|S|E|W|NE|NW|SE|SW) (?=\p{Lu})/gu, (_, a: string, d: string) => `${a}${SIDE[d]} of `);
const capital = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const NOTE = /^.*?The Barrington Atlas Directory notes: /;

/** The modern place that the Barrington Atlas names for the ancient one, or undefined: "Bled Mers", "east of Cape Milonia". */
export function modernPlace(p: Pick<PleiadesPlace, 'title' | 'details'>): string | undefined {
  if (!NOTE.test(p.details)) return undefined;
  const said = p.details.replace(NOTE, '').split('.')[0]!.trim();
  if (said.length > 60 || /\?|\b(?:MOR|SPN|settlement|fort|unnamed|numerous)\b/i.test(said)) return undefined;
  const own = p.title.replace(/\?$/, '');
  const text = sides(said);
  return said === own ? undefined : text;
}

/** The label of an ancient place, and whether the source doubts the name. */
export function labelOf(p: Pick<PleiadesPlace, 'title' | 'details'>, word: string): { label: string; doubt: boolean } {
  if (p.title !== 'Untitled') {
    const doubt = p.title.endsWith('?');
    // "Zilil/Zilis": the first form; "(Vo)pisciana": the letters that the source adds are part of the name.
    return { label: capital(p.title.replace(/\?$/, '').split('/')[0]!.replace(/[()]/g, '').trim()), doubt };
  }
  const said = p.details.replace(NOTE, '').trim();
  const near = /^(.*?) ?in (.+) vicinity$/.exec(said);
  if (near) return { label: `Unnamed ${near[1] || word} near ${near[2]}`, doubt: false };
  const text = sides(said);
  return { label: /^(?:north|south|east|west)/.test(text) ? `Unnamed ${word} ${text}` : `Unnamed ${text}`, doubt: false };
}

/** Pleiades writes a colony or a municipium into a name of the place: "Col. Iulia Constantia Zilil". */
export const isRomanCity = (p: Pick<PleiadesPlace, 'types' | 'names'>): boolean => p.types.includes('urban') || p.names.some((n) => /^(?:Col|Mun)\. /.test(n.romanized));

const PERIODS: [RegExp, string][] = [[/^4th-millen/, '4th millennium BCE'], [/^3rd-millen/, '3rd millennium BCE'], [/^archaic$/, 'Archaic'], [/^classical$/, 'Classical'],
  [/^hellenistic-republican$/, 'Hellenistic and Roman Republican'], [/^roman/, 'Roman'], [/late-antique$/, 'Late Antique']];
/** The periods of antiquity in which the source has the place, the oldest first. That it is also known today is no period of an ancient place. */
export const periodsOf = (p: Pick<PleiadesPlace, 'periods'>): string => PERIODS.filter(([re]) => p.periods.some((x) => re.test(x))).map(([, w]) => w).join(', ');

/** A Latin or Greek form of the name as Pleiades has it, with its language. A form of today is left to the records of today. */
export function oldNames(p: Pick<PleiadesPlace, 'names'>, label: string): { t: string; lang: string }[] {
  const out: { t: string; lang: string }[] = [];
  for (const n of p.names) {
    const t = n.attested && /^[\p{Script=Greek}\p{M}\s]+$/u.test(n.attested) ? n.attested : n.romanized;
    const lang = /\p{Script=Greek}/u.test(t) ? 'grc' : n.lang === 'la' ? 'la' : n.lang === '' && /^(?:Col|Mun)\. /.test(t) ? 'la' : undefined;
    if (lang && t !== label && !out.some((x) => x.t === t)) out.push({ t, lang });
  }
  return out;
}

export const kmWords = (km: number): string => (km < 1 ? 'less than 1 km' : `${Math.round(km)} km`);
/** The same for a place whose point is rough: no distance under a kilometre can be told. */
export const roughKm = (km: number): string => `about ${Math.max(1, Math.round(km))} km`;

export type EdhRow = Record<string, string>;
export type Words = Record<'type' | 'support' | 'material' | 'spot' | 'kept', Record<string, string>>;

/** The English word for a German one of the source. A question mark of the source stays. A word that is not in the table stops the tool. */
export function word(words: Words, field: keyof Words, raw: string): { word: string; doubt: boolean } | undefined {
  if (!raw) return undefined;
  const own = words[field][raw] ?? undefined;
  if (own) return { word: own, doubt: false };
  const bare = raw.replace(/\?$/, '');
  if (bare !== raw && words[field][bare]) return { word: words[field][bare]!, doubt: true };
  throw new Error(`schema/values.json (inscription, ${field}) does not know "${raw}": read the rows that have it, and give it an English word`);
}
export const doubted = (w: { word: string; doubt: boolean }): string => (w.doubt ? `${w.word} (?)` : w.word);

/** The first and the last year that the source gives. One year alone is that year. */
export function datesOf(r: EdhRow): { start?: DateV; end?: DateV } {
  const year = (s: string | undefined): number | undefined => (s && /^-?\d+$/.test(s) && Number(s) !== 0 ? Number(s) : undefined);
  const a = year(r.dat_jahr_a), e = year(r.dat_jahr_e);
  if (a === undefined) return {};
  const m = Number(r.dat_monat) || 0, d = Number(r.dat_tag) || 0;
  // A day belongs to one year. Where the source gives it beside a span of years, it is the day of the feast or the act, and the year is open.
  if (m && d && (e === undefined || e === a)) { const one: DateV = { y: a, m, d, p: 'day' }; return { start: one, end: one }; }
  const at = (y: number): DateV => ({ y, p: y < -264 ? 'circa' : 'year' });
  return { start: at(a), end: at(e ?? a) };
}

/** Height, width and depth. The source gives the size of a broken part with a minus sign, and prints it in brackets. */
export function sizeOf(r: EdhRow): string | undefined {
  const one = (s: string | undefined): string | undefined => { const n = Number(s); return s && n ? (n < 0 ? `(${-n})` : `${n}`) : undefined; };
  const named = (['hoehe', 'height', 'breite', 'width', 'tiefe', 'depth'] as const);
  const parts: string[] = [];
  for (let i = 0; i < named.length; i += 2) { const v = one(r[named[i]!]); if (v) parts.push(`${named[i + 1]} ${v} cm`); }
  if (!parts.length) return undefined;
  return parts.join(', ') + (parts.some((p) => p.includes('(')) ? '; a size in brackets is that of the part that is left' : '');
}

const CORPUS = /^(IAM|AE|CIL|ILAfr|ILM|RMD|ILS) (\d{1,4}(?:\/\d{2})?)(?:, (?:(S?)0*(\d+(?:bis|[a-z](?:-[a-z])?)?)(?!\d)|p\. (\d+(?:-\d+)?)(?: s\. n\. (\d+))?))?( add\. p\. \d+(?:-\d+)?)?/;
/** One entry of the literature without the marks of the database: "AE 1983, 0998. (C)" is "AE 1983, 998". */
export function literatureOf(raw: string): string[] {
  const out: string[] = [];
  // Once the mark between two entries is missing: "RMD 011. - AE. V J. Marion, BAM 4".
  for (const part of raw.replace(' - AE. V J. Marion', ' # J. Marion').split('#')) {
    let t = part.replace(/\s*\([A-C](?:, ?[A-C]|[A-C])*\)/g, '').replace(/\s+-\s+(?:AE|CRAI|IAM|CIL)\b[^#]*$/, '').replace(/;?\s*(?:Fotos?|Zeichnung)\b\.?/g, '').replace(/\bNr\. /g, 'no. ').replace(/\bTaf\. /g, 'pl. ').replace(/(\d ?[a-z]?) u\. (?=\d)/g, '$1 and ').replace(/\(Hrsg\.\)/g, '(ed.)').replace(/\(2\. Aufl\.\)/g, '(2nd ed.)').replace(/\s+/g, ' ').trim().replace(/[.;,]+$/, '');
    const c = CORPUS.exec(t);
    if (c) t = `${c[1]} ${c[2]!.replace(/^0+/, '')}${c[4] ? `, ${c[3]}${c[4]}` : c[5] ? `, p. ${c[5]}${c[6] ? `, under no. ${c[6]}` : ''}` : ''}${c[7] ? `, addendum${c[7].slice(5)}` : ''}`;
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
/** The number by which scholars call the inscription: that of the corpus of Morocco (IAM) before the Année épigraphique (AE) and the CIL. */
export function corpusNumber(literature: string[]): string | undefined {
  for (const c of ['IAM ', 'AE ', 'CIL ']) { const l = literature.find((x) => x.startsWith(c) && /, S?\d/.test(x)); if (l) return l.replace(/, addendum.*$/, ''); }
  return undefined;
}

/**
 * A name or a line that was chiselled out in antiquity stands in "[[ ]]" at the source. The usual sign of the editions is ⟦ ⟧, and the
 * writer of the records would take the other for the mark of a link and drop it.
 */
export const erased = (text: string): string => text.replace(/\[\[\[/g, '⟦[').replace(/\]\]\]/g, ']⟧').replace(/\[\[/g, '⟦').replace(/\]\]/g, '⟧');

/** The people whom an inscription names, as the database reads them. A name of which nothing is left is no name. */
export const peopleOf = (r: EdhRow): string[] => [...new Set((r.name ?? '').split('|').map((x) => x.trim()).filter((x) => /\p{L}{2}/u.test(x)))];

/** A table with commas and quotes, as rows by the names of the head. */
export function csvRows(text: string): EdhRow[] {
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1)!.push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1)!.length) rows.at(-1)!.push(cell); else rows.pop();
  const head = rows.shift()!;
  return rows.map((r) => {
    if (r.length !== head.length) throw new Error(`a row has ${r.length} cells and the head has ${head.length}: ${r[0]}`);
    return Object.fromEntries(head.map((h, i) => [h, r[i]!]));
  });
}
