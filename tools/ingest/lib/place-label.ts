// The label of a place as the museum writes it. The stored Wikidata tells places of one name apart by words that
// are no part of the name: "Ait Ouallal, Meknès Prefecture", "Tazarine (Taza)", "Ajdir Province de Taza",
// "Chichaoua (Province)". The page says where a place lies in its own line, so the label is the name alone.
// A single label that no rule repairs is listed in schema/record-fixes.json (`labels`).

/** "Sefrou Province" gives "Sefrou"; "Fez Prefecture" gives "Fez". */
export const unitName = (label: string): string => label.replace(/ (Province|Prefecture)$/i, '').replace(/ \((Province|Prefecture)\)$/i, '');

const plain = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export type Cleaned = { label: string; rule?: 'unit-word' | 'comma' | 'brackets' | 'province-de' | 'capitals' };

/**
 * The name without the words that only say where the place lies. `units` are the labels of the province and of the
 * region of the place: a part of the label is taken away only when it names one of them, or the country.
 * `isUnit` is true for a province or a prefecture, whose label keeps the word "Province" or "Prefecture".
 */
export function placeLabel(label: string, units: string[], isUnit = false): Cleaned {
  const known = new Set([...units.flatMap((u) => [plain(u), plain(unitName(u))]), 'morocco', 'maroc']);
  let m: RegExpExecArray | null;
  // "Chichaoua (Province)": the word of the unit in brackets.
  if (isUnit && (m = /^(.+) \((Province|Prefecture)\)$/.exec(label))) return { label: `${m[1]} ${m[2]}`, rule: 'unit-word' };
  if (isUnit) return { label };
  if ((m = /^(.+), ([^,]+)$/.exec(label)) && known.has(plain(m[2]!))) return { label: m[1]!, rule: 'comma' };
  if ((m = /^(.+) \(([^()]+)\)$/.exec(label)) && known.has(plain(m[2]!))) return { label: m[1]!, rule: 'brackets' };
  // The French way of the commune lists: "Ajdir Province de Taza".
  if ((m = /^(.+) (?:Province|Préfecture|Prefecture) (?:de|d'|du) ?(.+)$/.exec(label)) && known.has(plain(m[2]!))) return { label: m[1]!, rule: 'province-de' };
  // A first word in capitals ("AIN Taoujdate"), where the rest of the label is not: the list wrote it so, the name is "Ain".
  if ((m = /^(\p{Lu}{3,})( .*\p{Ll}.*)$/u.exec(label))) return { label: m[1]!.charAt(0) + m[1]!.slice(1).toLowerCase() + m[2], rule: 'capitals' };
  return { label };
}
