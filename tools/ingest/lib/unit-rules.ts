// The rules by which tools/ingest/places.ts turns a unit of the census, and a place below it, into a record: what is
// urban, what a place is called, which name and which point it takes. They stand apart from the tool, so that a test
// can give them a case that the data of today does not show (tests/unit-rules.test.ts; the fresh review of Set 4,
// finding 12). See docs/engineering/05-ingest.md, section 7.
import { type Douar, type Unit } from './census.ts';

/** The count of 2024 from which the museum calls an urban commune a city (decision D58). */
export const CITY_FROM = 50_000;

/** The communes that have a douar in the list of the douars of the rural communes. */
export const communesWithDouars = (douars: Iterable<Pick<Douar, 'commune'>>): Set<string> => new Set([...douars].map((d) => d.commune));

/**
 * Whether a commune is rural. The census decides it, by its list of the douars of the rural communes: a commune that
 * has a douar there is rural. The code "01" says only "in no cercle", and 21 rural communes lie in no cercle. A
 * commune of a cercle is rural too, also when the list has no douar of it: three communes of the south, whose counts
 * the local administration gave, have none, and the list counts their people as rural.
 */
export function isRural(u: Pick<Unit, 'code' | 'parent'>, kindOf: (code: string) => Unit['kind'] | undefined, withDouars: Set<string>): boolean {
  return withDouars.has(u.code) || (u.parent !== null && kindOf(u.parent) === 'cercle');
}

/**
 * The museum's word for a commune. A city: an urban commune with CITY_FROM people or more, or one that is divided into
 * arrondissements. A town: another urban commune. Each other commune is a commune, and so is one whose count the
 * census did not collect itself: the museum does not call a place a town on that count.
 */
export function communeKind(u: Pick<Unit, 'population' | 'divided' | 'note'>, rural: boolean): 'city' | 'town' | 'commune' {
  if (u.divided) return 'city';
  if (rural || u.note === 'local-administration') return 'commune';
  return u.population >= CITY_FROM ? 'city' : 'town';
}

/**
 * The sum that the list itself states for the urban people of a province or prefecture (`population_urban`): its
 * urban communes, and the urban centres of its rural communes. Returns the units where the reading of urban and rural
 * does not give it.
 */
export function urbanSumProblems(units: Unit[], withDouars: Set<string>): string[] {
  const by = new Map(units.map((u) => [u.code, u]));
  const kindOf = (code: string) => by.get(code)?.kind;
  const sum = new Map<string, number>();
  for (const u of units) {
    if (u.kind !== 'centre' && (u.kind !== 'commune' || isRural(u, kindOf, withDouars))) continue;
    let at: Unit | undefined = u;
    while (at && at.kind !== 'province' && at.kind !== 'prefecture') at = at.parent ? by.get(at.parent) : undefined;
    if (at) sum.set(at.code, (sum.get(at.code) ?? 0) + u.population);
  }
  return units.filter((u) => u.kind === 'province' || u.kind === 'prefecture').flatMap((u) => {
    const got = sum.get(u.code) ?? 0;
    return got === u.population_urban ? [] : [`the urban communes and the urban centres of ${u.fr} (${u.code}) give ${got} people; the list says ${u.population_urban}`];
  });
}
