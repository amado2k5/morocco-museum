// A statement of rule with its years, and one without any, over the same state: the second says nothing more.
type Edge = [string, string, Record<string, unknown>?];

const OF_RULE = new Set(['ruler_of', 'held_office']);
const YEARS = ['from', 'to', 'fromd', 'tod', 'at', 'atd'];
export const isRule = (e: Edge): boolean => OF_RULE.has(e[0]);
export const hasYears = (e: Edge): boolean => YEARS.some((k) => e[2]?.[k] !== undefined);

/**
 * The links of a record without the statements of rule that a dated one over the same state repeats. islam.museum says
 * that somebody ruled the caliphate, and Wikidata says it with the years: the record keeps both, and a page says it once.
 */
export function rulesOnce<E extends Edge>(rel: E[]): E[] {
  if (!rel.some((e) => isRule(e) && !hasYears(e))) return rel;
  return rel.filter((e) => !isRule(e) || hasYears(e) || !rel.some((o) => o[0] === e[0] && o[1] === e[1] && hasYears(o)));
}
