// The file of a written text: its front part, its notes for the builders, its words, and the result file of its citations.
// Nothing here needs a package. The job that loads the graph installs none, because it holds the secrets of the database
// (.github/workflows/neo4j-sync.yml), and it reads the stories through this file. The Markdown is in prose.ts.

/** The address of the scanned page of each checked citation: "source id|locator" to the address. */
export type Leaves = Map<string, string>;

/**
 * Reads the result file of the citation checker (`<slug>.cites.json`, the text of it) and gives the address of
 * the scanned page for each marker that the checker found on a page. A result with the offset 0 comes first: its
 * address is the page that the marker names.
 */
export function leavesOf(stored: string | null): Leaves {
  const out: Leaves = new Map();
  if (!stored) return out;
  const entries = (JSON.parse(stored) as { cites?: { s?: string; loc?: string; leaf?: string; offset?: number; status?: string }[] }).cites ?? [];
  for (const e of [...entries].sort((a, b) => Math.abs(a.offset ?? 0) - Math.abs(b.offset ?? 0))) {
    if (!e.s || !e.leaf || e.status !== 'verified') continue;
    const key = `${e.s}|${e.loc ?? ''}`;
    if (!out.has(key)) out.set(key, e.leaf);
  }
  return out;
}

type Day = { y: number; m: number; d: number; p: 'day' };

/** The front part of a prose file: who wrote the text and on which day, and who changed it later. */
export type Written = { by: string; written: Day; revised?: { by: string; on: Day }[] };

function dayOf(s: string | undefined): Day | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), p: 'day' } : null;
}

/**
 * Splits a prose file into its front part and its text. The front part stands between two lines of `---` and
 * holds `by:` (the writer; for a model, the name of the model) and `written:` (the day, as 2026-12-24). A prose
 * file of a record must have both: the museum says on the page who wrote each text (kickoff prompt, section 4).
 * `more` names the other lines that this kind of file may have (a story has a title, a kind and a line); their
 * values come back in `fields`.
 * When another model changes the text later, a line `revised:` names it with its day ("Claude Opus 5.6,
 * 2026-12-24"); there can be more than one such line.
 * The account of a record that tells of painful history has a line `care:` with the kinds (site/lib/care.ts).
 */
/**
 * A written text without its notes for the launch check (`<!-- verify-at-launch: … -->`). A note is for the builders
 * and the check `launch`; it is never a part of a page, of the search index or of a show. The lines keep their numbers.
 */
export function dropLaunchNotes(text: string): string {
  return text.replace(/<!--\s*verify-at-launch:[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ''));
}

export function splitFront(text: string, file: string, more: readonly string[] = []): { front: Written; body: string; fields: Map<string, string> } {
  text = dropLaunchNotes(text);
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) throw new Error(`${file}: the prose needs a front part between two lines of --- with "by:" and "written:"`);
  const fields = new Map<string, string>();
  const revised: { by: string; on: Day }[] = [];
  for (const line of m[1].split('\n')) {
    const f = /^([a-z]+):\s*(.+?)\s*$/.exec(line);
    if (!f) throw new Error(`${file}: the line "${line}" of the front part is not "name: value"`);
    if (f[1] === 'revised') {
      const r = /^(.+?),\s*(\d{4}-\d{2}-\d{2})$/.exec(f[2]);
      const on = dayOf(r?.[2]);
      if (!r || !on) throw new Error(`${file}: "revised:" needs a name and a day, such as "Claude Opus 5.6, 2026-12-24"`);
      revised.push({ by: r[1], on });
      continue;
    }
    fields.set(f[1], f[2]);
  }
  const by = fields.get('by');
  const day = dayOf(fields.get('written'));
  if (!by) throw new Error(`${file}: the front part does not say who wrote the text ("by:")`);
  if (!day) throw new Error(`${file}: the front part needs "written:" with a day such as 2026-12-24`);
  for (const k of fields.keys()) if (k !== 'by' && k !== 'written' && !more.includes(k)) throw new Error(`${file}: the front part has an unknown line "${k}:"`);
  return { front: { by, written: day, ...(revised.length ? { revised } : {}) }, body: text.slice(m[0].length), fields };
}

/** The words of a text that a visitor reads: citation markers and the addresses of links do not count. */
export function wordCount(text: string): number {
  return text.replace(/\{cite:[^}]*\}/g, ' ').replace(/\]\([^)]*\)/g, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
