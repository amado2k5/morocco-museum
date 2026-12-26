// The country of the museum. site/config/site.json names it once: its English name, its Wikidata id and its ISO
// code. The rules of the ingest ask here and hold no name of a country of their own, so that the same engine can
// serve the museum of another country.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

export type Country = { name: string; wikidata: string; iso: string };

let found: Country | undefined;

/** The country as site/config/site.json gives it. A file without a name or without a Wikidata id stops the run. */
export function country(): Country {
  if (found) return found;
  const c = (JSON.parse(readFileSync(join(ROOT, 'site', 'config', 'site.json'), 'utf8')) as { country?: Partial<Country> }).country;
  if (!c || typeof c.name !== 'string' || !c.name.trim() || !/^Q\d+$/.test(c.wikidata ?? '') || !/^[A-Z]{2}$/.test(c.iso ?? '')) {
    throw new Error('site/config/site.json must name the country: "country": { "name", "wikidata", "iso" }');
  }
  return (found = { name: c.name, wikidata: c.wikidata!, iso: c.iso! });
}
