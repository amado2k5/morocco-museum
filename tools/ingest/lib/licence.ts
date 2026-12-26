// Maps the free-text licence strings of the harvest to this museum's licence classes (schema/licences.json).
// A string that maps to no class is 'unknown', and unknown material is never copied.

/** `name`: the name of a licence that has its own beside the class. A record keeps it (`x.terms`). */
export type Licence = { cls: string; version?: string; name?: string; copy: boolean };

// The classes that schema/licences.json marks `copy: true`; tests/licence.test.ts holds the two together.
export const COPY: ReadonlySet<string> = new Set(['pd', 'cc0', 'cc-by', 'cc-by-sa', 'ogl', 'us-gov', 'odbl', 'official', 'open-attribution', 'copernicus-dem']);

/** Words of a holder that forbid the copying of a document, whatever else the sentence opens. tools/library/documents.py has the same words. */
export const FORBIDS_COPY = /forbids? (?:any |all )?(?:other )?(?:reproduction|copying)|without (?:the )?prior (?:written )?permission|not the documents?\b/;

export function normaliseLicence(raw: string | undefined | null): Licence {
  const s = (raw ?? '').trim();
  const l = s.toLowerCase();
  const done = (cls: string, version?: string): Licence => ({ cls, ...(version ? { version } : {}), copy: COPY.has(cls) });
  if (!l) return done('unknown');
  // "Not in copyright" is a statement of the public domain. It comes first, because the words "in copyright" are in it.
  if (/\bnot in copyright\b/.test(l)) return done('pd');
  // The ground work's words for a document of the United Nations: cited, never copied (decision D70). They come before
  // "read and cite", which stands inside them.
  if (/official (?:document|page), read and cited/.test(l)) return done('official-cite');
  // Restrictions come first: they win over any open words in the same string.
  if (/\bnc\b|non-?commercial|\bnd\b|no ?deriv/.test(l)) return done('nc');
  // A work that is free in the country of the museum, and whose status elsewhere nobody has checked: read and cite.
  if (/public domain in morocco/.test(l)) return done('morocco-pd');
  // "Terms not checked", "site terms not stated": the text may be free, and the file that holds it is not known to be.
  if (/may be in copyright|read and cite|never republish|in copyright|all rights reserved|terms not (?:checked|stated)/.test(l)) return done('read-only');
  if (/link[- ]only/.test(l)) return done('link-only');
  // Open words for one thing and a ban for the rest: "reuse of the figures under CC BY, but other reproduction is forbidden".
  if (FORBIDS_COPY.test(l)) return done('read-only');
  // The open licence of the French state asks for the credit, as CC BY does.
  if (/licence ouverte/.test(l)) return { ...done('cc-by'), name: /licence ouverte(?:\s*(?:v|version)?\s*\d(?:\.\d)?)?/i.exec(s)![0].trim() };
  const ver = /(\d\.\d)/.exec(l)?.[1];
  if (/cc0|creative commons zero|public domain dedication/.test(l)) return done('cc0', '1.0');
  if (/cc[- ]by[- ]sa|attribution[- ]sharealike|share ?alike/.test(l)) return done('cc-by-sa', ver);
  if (/cc[- ]by|creative commons attribution|attribution \d/.test(l)) return done('cc-by', ver);
  if (/odbl|open database licen[cs]e/.test(l)) return done('odbl', '1.0');
  if (/\bogl\b|open government licen[cs]e|open parliament licen[cs]e|open-government/.test(l)) return done('ogl', ver);
  if (/official document|excluded (?:from protection )?by moroccan law|treaty text/.test(l)) return done('official');
  // The height model has a licence of its own, with fixed words of credit.
  if (/copernicus (?:world)?dem/.test(l)) return done('copernicus-dem');
  if (/copernicus/.test(l)) return done('open-attribution');
  if (/public domain|^pd\b|pdm|no restrictions|no known copyright|copyright expired|gov-work|government work|pd-/.test(l)) return done('pd');
  return done('unknown');
}

/** The class of a line of the harvest manifest, and how its sentence and its own class differ, for the report of the tool. */
export type LineLicence = Licence & { differs?: string };

/**
 * A line has a sentence (`license`) and mostly a class of the ground work (`license_class`). The rule (decision D75):
 * a sentence that gives no class leaves the class of the line, when that is a class of the museum; where both give one and
 * only one forbids copying, that one stands; where both forbid copying, the class of the line; where both allow it, the
 * class of the sentence. `classes` is the list of schema/licences.json.
 */
export function lineLicence(line: { license?: string; license_class?: string }, classes: Record<string, { copy: boolean }>): LineLicence {
  const said = normaliseLicence(line.license);
  const cls = line.license_class;
  if (cls === undefined || !Object.hasOwn(classes, cls) || cls === 'unknown') return said;
  const own: Licence = { cls, copy: classes[cls]!.copy };
  if (said.cls === 'unknown') return own;
  if (said.cls === cls) return said;
  const stands = said.copy ? (own.copy ? said : own) : own.copy ? said : own;
  return { ...stands, differs: `the sentence gives ${said.cls} and the line ${cls}: ${stands.cls} stands` };
}
