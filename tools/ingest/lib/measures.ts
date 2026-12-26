// Measures of Wikidata with their real units. A height is not always in metres and a length is not always in
// kilometres: many heights are in centimetres, and a person who is "183 m" tall is a fault. The amount and the unit
// are read together from the harvest, turned into metres or square metres, and written in the unit that a reader
// expects. A unit that is not in the table, or a size that cannot be true, gives nothing.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORK } from './paths.ts';
import type { Fact } from './types.ts';

/**
 * One unit in metres, or in square metres. Each id is a unit that the harvest of this museum uses with a length or
 * an area (read on 25 December 2026): metre, centimetre, millimetre, kilometre, foot, inch; square metre, square
 * kilometre, hectare, square mile. A unit that the harvest does not use is not in the table.
 */
const LENGTH: Record<string, number> = { Q11573: 1, Q174728: 0.01, Q174789: 0.001, Q828224: 1000, Q3710: 0.3048, Q218593: 0.0254 };
const AREA: Record<string, number> = { Q25343: 1, Q712226: 1e6, Q35852: 1e4, Q232291: 2589988.110336 };
export type Measures = { elevation?: [number, string]; height?: [number, string]; length?: [number, string]; area?: [number, string] };
export const PROPERTY = { elevation: 'P2044', height: 'P2048', length: 'P2043', area: 'P2046' } as const;
const ORDER = ['elevation', 'height', 'length', 'area'] as const;

const round = (v: number, digits: number): number => Number(v.toFixed(digits));
function lengthFact(k: string, m: number, person: boolean): Fact {
  if (k === 'elevation') return { k, v: round(m, 0), u: 'm', s: 0 };
  if (person || m < 1) return { k, v: round(m * 100, person ? 0 : 1), u: 'cm', s: 0 };
  if (k === 'length' && m >= 1000) return { k, v: round(m / 1000, 1), u: 'km', s: 0 };
  return { k, v: round(m, 2), u: 'm', s: 0 };
}
const areaFact = (m2: number): Fact => (m2 >= 1e6 ? { k: 'area', v: round(m2 / 1e6, 2), u: 'km²', s: 0 } : { k: 'area', v: round(m2, m2 < 100 ? 2 : 0), u: 'm²', s: 0 });

/** The range that a size can have, in metres or square metres, for a class of record. */
function possible(k: string, cls: string, v: number): boolean {
  if (k === 'elevation') return v > -200 && v < 6000;
  if (!(v > 0)) return false;
  if (k === 'area') return cls === 'object' || cls === 'work' ? v < 1e4 : v < 2e13;
  if (cls === 'person') return v >= 1.2 && v <= 2.3;
  if (cls === 'object' || cls === 'work') return v < 60;
  if (k === 'height') return v < 1100;
  return v < 7e6;
}

/**
 * Statements that Wikidata itself has wrong, read by hand: the entity and the measure, as "Q… area". The list is
 * empty until a review of the records of this museum finds one.
 */
const WRONG = new Set<string>([]);

export function measureFacts(m: Measures | undefined, cls: string, q = ''): Fact[] {
  const out: Fact[] = [];
  for (const k of ORDER) {
    const x = m?.[k];
    if (!x || WRONG.has(`${q} ${k}`)) continue;
    const factor = (k === 'area' ? AREA : LENGTH)[x[1]];
    if (!factor) continue;
    const v = x[0] * factor;
    if (possible(k, cls, v)) out.push(k === 'area' ? areaFact(v) : lengthFact(k, v, cls === 'person'));
  }
  return out;
}

/** The measures of every entity of the harvest; the tool that reads the measures of Wikidata makes the file. */
export function readMeasures(): Map<string, Measures> {
  const file = join(WORK, 'wd', 'measures.json');
  if (!existsSync(file)) throw new Error(`${file} is missing: the tool that reads the measures of Wikidata must run first`);
  return new Map(Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, Measures>));
}
