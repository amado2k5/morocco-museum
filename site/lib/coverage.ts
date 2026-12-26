// The measured coverage as the rows of two tables, for the method page (site/templates/about.ts, the token
// {{coverage}}). The numbers come from derived/coverage.json and from nowhere else (target T3).
import { existsSync, readFileSync } from 'node:fs';
import { COVERAGE_FILE, type Count, type Coverage } from '../../tools/ingest/lib/coverage.ts';
import { CHAPTERS } from '../../tools/ingest/lib/chronology.ts';
import { ROOT } from '../../tools/ingest/lib/paths.ts';
import { join } from 'node:path';
import { esc, num } from './html.ts';
import { t } from './strings.ts';

const classes = (): Record<string, { plural: string }> => JSON.parse(readFileSync(join(ROOT, 'schema', 'classes.json'), 'utf8')).classes;
const cell = (n: number): string => `<td class="num">${num(n)}</td>`;
const row = (name: string, c: Count): string => `<tr><th scope="row">${esc(name.replace(/^./, (x) => x.toUpperCase()))}</th>${cell(c.records)}${cell(c.pages)}${cell(c.below)}${cell(c.accounts)}${cell(c.im)}${cell(c.pictures)}</tr>`;

/** The rows of the classes that have a record, then those of the chapters. */
export function coverageRows(c: Coverage): string[] {
  const plural = classes();
  return [
    ...Object.entries(c.classes).filter(([, n]) => n.records).map(([cls, n]) => row(plural[cls]!.plural, n)),
    ...CHAPTERS.map((x) => row(x.label, c.chapters[x.id]!)),
    row(t('coverage.none'), c.chapters.none!),
  ];
}
export const coverage = (): Coverage | undefined => (existsSync(COVERAGE_FILE) ? JSON.parse(readFileSync(COVERAGE_FILE, 'utf8')) as Coverage : undefined);

/** Two tables: by class and by chapter. */
export function coverageTables(): string {
  const c = coverage();
  if (!c) return '';
  const rows = coverageRows(c);
  const head = (first: string) => `<thead><tr>${[first, ...['records', 'pages', 'below', 'accounts', 'im', 'pictures'].map((k) => t(`coverage.${k}`))].map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>`;
  const n = Object.values(c.classes).filter((x) => x.records).length;
  // Seven columns are wider than a phone: the keyboard can reach the box and scroll it.
  const table = (caption: string, first: string, list: string[]) => `\n\n<div class="table-wrap" role="region" tabindex="0" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption>${head(first)}<tbody>${list.join('')}</tbody></table></div>\n\n`;
  return table(t('coverage.classes'), t('coverage.class'), rows.slice(0, n)) + table(t('coverage.chapters'), t('coverage.chapter'), rows.slice(n));
}
/** All records below the floor. */
export const belowInAll = (c: Coverage): number => Object.values(c.classes).reduce((n, x) => n + x.below, 0);
