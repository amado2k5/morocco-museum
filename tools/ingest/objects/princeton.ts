// Objects of the Princeton University Art Museum, from its open interface: the facts only. No picture is used: the
// statement on the lines of its pictures speaks of the age of the work and not of the photograph (work order 10, rules 7 and 11).
//   node tools/ingest/objects/princeton.ts [--list]
import { liveLines, type ManifestLine } from '../lib/manifest.ts';
import { loadJsonFiles } from '../lib/rawcache.ts';
import { plain, type PersonIn } from './lib.ts';
import { dayOf, runTied, sentence, year, type Item } from './tied.ts';

type Geo = { code?: string; country?: string; region?: string; state?: string; city?: string; county?: string; subregion?: string; locale?: string; locus?: string; excavation?: string };
export type Princeton = {
  objectid: number; displaytitle?: string; objectnumber?: string; displaydate?: string; datebegin?: number; dateend?: number; medium?: string; dimensions?: string;
  creditline?: string; classification?: string; geography?: Geo[]; cultures?: string[]; makers?: PersonIn[]; provenance?: string; url?: string; inscribed?: string; gaps?: boolean; displayculture?: string;
};

/** "Morocco or Algeria" stays one field, and a doubt in one field is none of the others. */
const spotOf = (g: Geo | undefined) => (g ? { country: g.country, region: g.region, subregion: g.subregion, locale: g.locale, locus: g.locus, excavation: g.excavation } : {});

export function itemOf(p: Princeton, line?: ManifestLine): Item {
  const sid = String(p.objectid);
  // Where the thing was made comes first; else the place that it shows. The holder says which (`code`).
  const geo = p.geography?.find((g) => g.code === 'Place made') ?? p.geography?.[0];
  const culture = p.cultures?.length ? p.cultures.join('; ') : (p.displayculture ?? '').replace(/\s*\|\s*/g, '; ');
  const picture = /photograph|print|painting|drawing/i.test(p.classification ?? '');
  const name = picture ? p.classification!.replace(/s$/, '') : p.displaytitle;
  return {
    sid, title: p.displaytitle ?? '',
    fields: { holder: 'The Princeton University Art Museum', placeType: geo?.code, ...spotOf(geo), city: geo?.city, state: geo?.state, county: geo?.county, title: p.displaytitle, classification: p.classification },
    make: (tie) => ({
      sid, url: p.url!, title: p.displaytitle, name: p.classification, kindText: { name, title: p.displaytitle, classification: p.classification }, medium: p.medium,
      descText: sentence({ name, medium: p.medium, people: p.makers }, tie, 'the Princeton University Art Museum'), at: dayOf(line),
      // "ca. 1875" has 1870 and 1880 in the numbers of the holder; a print without a date has 0.
      // "ca. 1920s–30s" has 1920 and 1940 in the numbers; the words are the better statement.
      ...(/^(?:ca\. )?\d{3}0s[–-]\d0s$/.test(p.displaydate ?? '') ? { trustDates: 'text' as const } : {}),
      dateText: p.displaydate, ...(p.displaydate ? { begin: year(p.datebegin), end: year(p.dateend) } : {}), culture,
      dimensions: p.dimensions, accession: p.objectnumber, creditLine: p.creditline, people: p.makers, provenance: p.provenance,
      moreFacts: [...(p.inscribed ? [{ k: 'inscription', v: p.inscribed }] : []), ...(p.gaps ? [{ k: 'on the provenance', v: 'The holder marks gaps in it for the years of Nazi rule.' }] : [])],
      ...(geo ? { spot: { type: `${geo.code}:`, ...spotOf(geo), sites: [geo.state, geo.county, geo.city].filter((x): x is string => Boolean(x)) } } : {}),
      ...(tie.letter === 'd' && p.displaytitle ? { captions: [p.displaytitle] } : {}),
    }),
  };
}

export function slim(raw: any): Princeton {
  const part = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v ?? {});
  const r = part(raw.record);
  const keep = ['objectid', 'displaytitle', 'objectnumber', 'displaydate', 'datebegin', 'dateend', 'medium', 'dimensions', 'creditline', 'classification'];
  const bare = (o: any) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== ''));
  return {
    ...Object.fromEntries(keep.filter((k) => r[k] !== undefined && r[k] !== null).map((k) => [k, r[k]])),
    geography: (r.geography ?? []).map((g: any) => bare({ code: g.code, country: g.country, region: g.region, state: g.state, city: g.city, county: g.county, subregion: g.subregion, locale: g.locale, locus: g.locus, excavation: g.excavation })),
    cultures: (r.cultureterms ?? []).map((c: any) => c.culture),
    makers: (r.makers ?? []).filter((m: any) => !/unrecorded|unidentified/i.test(m.displayname ?? '')).map((m: any) => ({ name: m.displayname, role: m.role })),
    provenance: (r.texts ?? []).filter((t: any) => t.textpurpose === 'Provenance').map((t: any) => plain(t.textentryhtml)).join(' ') || undefined,
    inscribed: [r.inscribed, r.signed, r.markings].filter(Boolean).map((x: string) => plain(x)).join(' ') || undefined,
    ...((r.terms ?? []).some((t: any) => t.term === 'Nazi-era gaps') ? { gaps: true } : {}),
    ...(r.displayculture ? { displayculture: r.displayculture } : {}),
    url: part(raw._harvest).url,
  } as Princeton;
}

function main(): void {
  const lines = liveLines(['museums/princeton/metadata/']);
  const { items, unreadable } = loadJsonFiles<Princeton>('princeton', new Map([...lines].map(([p, l]) => [p, l.sha256!])), slim, 2);
  if (!items.length) throw new Error('no live line for a record of Princeton: set MUSEUM_RAW. Nothing was written.');
  runTied({ key: 'princeton', source: 'source/princeton-art-museum-data', holder: 'holder/princeton-university-art-museum', by: 'ingest/objects-princeton', creditName: 'Princeton University Art Museum', ids: 'label' },
    items.map(({ data }) => itemOf(data, lines.get(`museums/princeton/metadata/${data.objectid}.json`))), lines.values(), unreadable);
}

if (import.meta.main) main();
