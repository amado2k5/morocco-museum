// check:claims (target T19). Every figure that the site states about itself is read from the data of the build. A page
// about the museum writes `{{n:person}}`, and a string of the interface has a place for the number (`{0}`); a figure
// that is typed is true on one day only. The one number that a text may say in words is that of the parts which the
// commission fixed (the chapters, the lands, the quarters, the doors), and it must be the number of the schema.
// The check also reads the built files that state the numbers for machines, and compares them with the records.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

const WORDS = ['four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five'];
const NOUNS = 'records|places|people|persons|monuments|objects|events|works|sources|books|stories|states|groups|pictures|regions|provinces|communes|subjects|pages|texts|accounts|chapters|lands|quarters|doors';
/** A number, at most two words between, and what the museum counts. "Two records" and "three doors" are plain speech and are not read. */
const CLAIM = new RegExp(`(?<![\\w{:./-])(\\d+(?:,\\d{3})*|${[...WORDS].sort((a, b) => b.length - a.length).join('|')})(?![\\d.–-]|,)((?: [\\p{L}-]+){0,2}?) (${NOUNS})\\b`, 'giu');

const valueOf = (n: string): number => (/^\d/.test(n) ? Number(n.replace(/,/g, '')) : WORDS.indexOf(n.toLowerCase()) + 4);

/** The typed figures of a text. `fixed` gives the number of the chapters, the lands, the quarters and the doors. */
export function typedFigures(file: string, text: string, fixed: Record<string, number>): Problem[] {
  const out: Problem[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.replace(/<!--.*?(?:-->|$)/g, (x) => ' '.repeat(x.length)).matchAll(CLAIM)) {
      const [said, n, , noun] = m as unknown as [string, string, string, string];
      const right = fixed[noun.toLowerCase()];
      if (right !== undefined) { if (valueOf(n) !== right) out.push({ file, line: i + 1, message: `"${said}": the museum has ${right} ${noun}` }); continue; }
      // A small digit is a list or a rule ("the first 12 records"); four digits are a year unless they have a comma.
      if (/^\d+$/.test(n) && (n.length < 3 || n.length === 4)) continue;
      out.push({ file, line: i + 1, message: `"${said}" is a figure that is typed; read it from the data ({{n:…}} in a page, {0} in a string)` });
    }
  });
  return out;
}

/** The numbers of llms.txt and of the index of the open data against the records of today. */
export function statedNumbers(counts: Record<string, number>, llms: string, index: { files: { class: string; records: number }[] }, fixed: Record<string, number>): Problem[] {
  const out: Problem[] = [];
  const LINES: [string, RegExp][] = [['state', /([\d,]+) states and dynasties/], ['event', /([\d,]+) events\./], ['place', /([\d,]+) places;/], ['monument', /([\d,]+) monuments and sites/],
    ['person', /([\d,]+) people and/], ['group', /and ([\d,]+) peoples, tribes/], ['work', /([\d,]+) works and/], ['source', /and ([\d,]+) sources/], ['topic', /([\d,]+) subjects/], ['route', /([\d,]+) roads and crossings/]];
  for (const [cls, re] of LINES) {
    const said = re.exec(llms)?.[1];
    if (said === undefined) out.push({ file: 'dist/llms.txt', message: `the file does not state the number of the class "${cls}"` });
    else if (valueOf(said) !== (counts[cls] ?? 0)) out.push({ file: 'dist/llms.txt', message: `the file says ${said} for the class "${cls}"; the data has ${counts[cls] ?? 0}` });
  }
  for (const [noun, re] of [['chapters', /(\d+) chapters,/], ['lands', /(\d+) lands;/], ['doors', /(\d+) kinds of place/]] as const) {
    if (Number(re.exec(llms)?.[1]) !== fixed[noun]) out.push({ file: 'dist/llms.txt', message: `the file does not say ${fixed[noun]} ${noun}` });
  }
  const held: Record<string, number> = {};
  for (const f of index.files) held[f.class] = (held[f.class] ?? 0) + f.records;
  for (const cls of new Set([...Object.keys(held), ...Object.keys(counts)])) {
    if (held[cls] !== undefined && held[cls] !== counts[cls]) out.push({ file: 'dist/data/index.json', message: `the open data has ${held[cls]} records of the class "${cls}"; the data has ${counts[cls] ?? 0}` });
  }
  return out;
}

const json = (file: string): any => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
export const claimsCheck: Check = {
  name: 'claims',
  about: 'no figure of the site about itself is typed; the stated numbers are those of the records',
  run(): Problem[] {
    const lands = json('schema/lands.json');
    const fixed = { chapters: json('schema/periods.json').chapters.length, lands: lands.lands.length, quarters: lands.quarters.length, doors: json('schema/doors.json').doors.length };
    const files = [...['content/en/pages', 'changelog.d'].filter((d) => existsSync(join(ROOT, d))).flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.md')).sort().map((f) => `${d}/${f}`)), 'site/strings/en.json'];
    const out = files.flatMap((f) => typedFigures(f, readFileSync(join(ROOT, f), 'utf8'), fixed));
    if (!existsSync(join(ROOT, 'dist', 'llms.txt'))) return [...out, { file: 'dist', message: 'the site is not built; run `npm run build`' }];
    const counts: Record<string, number> = {};
    for (const r of allRecords()) { const cls = r.id.slice(0, r.id.indexOf('/')); counts[cls] = (counts[cls] ?? 0) + 1; }
    return [...out, ...statedNumbers(counts, readFileSync(join(ROOT, 'dist', 'llms.txt'), 'utf8'), json('dist/data/index.json'), fixed)];
  },
};
