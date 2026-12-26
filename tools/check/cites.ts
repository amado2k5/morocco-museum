// check:cites. Every citation marker in the prose has a checked result, and no result is a failure.
// The citation checker (tools/cite/verify.py) needs the library index, which is only on the Mac. It writes its
// results to <slug>.cites.json beside each prose file. This check needs no index: it compares the markers of the
// prose with the stored results. A sentence that changed after it was checked has no result any more.
import { findMarkers, findViewMarkers, isViewsFile, saysWithLines } from '../cite/markers.ts';
import { read, trackedFiles, type Check, type Problem } from './lib.ts';

// neighbour-page: the words are on the page before or after the cited page, so the marker names the wrong page.
const BAD = new Set(['page-missing', 'terms-missing', 'neighbour-page', 'source-missing']);
const STATUSES = new Set(['verified', 'unverifiable-by-index', ...BAD]);
// What verified a citation (decision D65): a hint of two or more parts, or the terms of the sentence.
const BY = new Set(['hint', 'terms', 'table']);
const RUN = 'run `uv run python tools/cite/verify.py` on the Mac';

/** A pair of single braces that does not begin with "cite:" is a marker with a slip in it, and a visitor would read it as it stands. `{{name}}` belongs to the page templates. */
const STRAY = /(?<!\{)\{(?!\{|cite:)[^}\n]*\}?/g;

type Entry = { s?: unknown; loc?: unknown; hash?: unknown; status?: unknown; by?: unknown };

/** The name of the file that holds the checked results of a prose file: x.md has x.cites.json, x.views.json has x.views.cites.json. */
export function citesFile(prose: string): string {
  return prose.replace(/\.(?:md|json)$/, '.cites.json');
}

/**
 * The problems of one prose file, or of one file of perspectives (each text "says" is a paragraph). `stored` is the text of its .cites.json file, or null when there is none.
 * `sources` holds the ids of the records in data/source/.
 */
export function citeProblems(file: string, prose: string, stored: string | null, sources: Set<string>): Problem[] {
  const problems: Problem[] = [];
  const views = isViewsFile(file);
  let markers: ReturnType<typeof findMarkers>;
  let lines: { text: string; line: number }[];
  try {
    markers = views ? findViewMarkers(prose) : findMarkers(prose);
    lines = views ? saysWithLines(prose) : prose.split('\n').map((text, i) => ({ text, line: i + 1 }));
  } catch (err) {
    return [{ file, message: `is not JSON (${(err as Error).message})` }];
  }
  for (const { text, line } of lines) {
    for (const [raw] of text.matchAll(STRAY)) problems.push({ file, line, message: `${raw}: not a citation marker; is the word "cite:" missing?` });
  }
  const results = citesFile(file);
  let entries: Entry[] = [];
  if (stored !== null) {
    try {
      const parsed = JSON.parse(stored) as { cites?: Entry[] };
      if (!Array.isArray(parsed.cites)) throw new Error('no list "cites"');
      entries = parsed.cites;
    } catch (err) {
      return [{ file: results, message: `is not a file of checked citations (${(err as Error).message}); ${RUN}` }];
    }
  }
  const key = (s: unknown, loc: unknown, hash: unknown): string => `${String(s)}\n${String(loc)}\n${String(hash)}`;
  const byKey = new Map<string, Entry>();
  for (const e of entries) {
    if (typeof e.status !== 'string' || !STATUSES.has(e.status)) {
      problems.push({ file: results, message: `has the unknown status "${String(e.status)}" for ${String(e.s)}` });
    }
    if (e.status === 'verified' && !(typeof e.by === 'string' && BY.has(e.by))) {
      const what = e.by === undefined ? 'does not say what verified' : `has the unknown value "${String(e.by)}" of "by" for`;
      problems.push({ file: results, message: `${what} ${String(e.s)} ${String(e.loc)} (by: hint, terms or table); ${RUN}` });
    }
    byKey.set(key(e.s, e.loc, e.hash), e);
  }
  const used = new Set<string>();
  for (const m of markers) {
    if (m.error) {
      problems.push({ file, line: m.line, message: `${m.raw}: ${m.error}` });
      continue;
    }
    if (m.slug === 'wikidata' && !/^Q[1-9][0-9]*$/.test(m.loc)) {
      problems.push({ file, line: m.line, message: `${m.raw}: a citation of Wikidata names one entity, for example {cite:wikidata Q560101}` });
      continue;
    }
    const source = `source/${m.slug}`;
    if (!sources.has(source)) {
      problems.push({ file, line: m.line, message: `${m.raw}: there is no record ${source} in data/source/` });
      continue;
    }
    const k = key(source, m.loc, m.hash);
    const entry = byKey.get(k);
    if (!entry) {
      const why = stored === null ? `there is no ${results}` : 'the sentence or the marker changed after the check';
      problems.push({ file, line: m.line, message: `${m.raw}: this citation has no checked result (${why}); ${RUN}` });
      continue;
    }
    used.add(k);
    if (typeof entry.status === 'string' && BAD.has(entry.status)) {
      problems.push({ file, line: m.line, message: `${m.raw}: the citation checker says "${entry.status}"` });
    }
  }
  const left = [...byKey.keys()].filter((k) => !used.has(k)).length;
  if (left > 0) {
    problems.push({ file: results, message: `holds ${left} result(s) for citations that are not in ${file}; ${RUN}` });
  }
  return problems;
}

export const cites: Check = {
  name: 'cites',
  about: 'every citation in the prose has a checked result; no page, term or source is missing',
  run() {
    const files = trackedFiles();
    const present = new Set(files);
    const sources = new Set<string>();
    for (const file of files) {
      if (!file.startsWith('data/source/') || !file.endsWith('.jsonl')) continue;
      for (const line of read(file).toString('utf8').split('\n')) {
        if (line.trim()) sources.add((JSON.parse(line) as { id: string }).id);
      }
    }
    const problems: Problem[] = [];
    for (const file of files) {
      if (!file.startsWith('content/')) continue;
      if (file.endsWith('.md') || isViewsFile(file)) {
        const results = citesFile(file);
        const stored = present.has(results) ? read(results).toString('utf8') : null;
        problems.push(...citeProblems(file, read(file).toString('utf8'), stored, sources));
      } else if (file.endsWith('.cites.json') && !present.has(file.replace(/\.cites\.json$/, file.endsWith('.views.cites.json') ? '.json' : '.md'))) {
        problems.push({ file, message: 'has no prose file beside it' });
      }
    }
    return problems;
  },
};
