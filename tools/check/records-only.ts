// The checks that a sync of the graph waits for: `node tools/check/records-only.ts`. They are checks of `npm run check`, the
// same ones, and each of them needs Node alone. The job that loads the graph installs no package, because it holds the
// connection of a database, and tools/check/run.ts as a whole needs the packages of the site
// (tests/graph-workflow.test.ts holds both). Any problem ends the run with the code 1.
import { closedCheck } from './closed-sites.ts';
import { encoding } from './encoding.ts';
import { gapsCheck } from './gaps.ts';
import { honorificsCheck } from './honorifics.ts';
import { importsCheck } from './imports.ts';
import type { Check } from './lib.ts';
import { livesCheck } from './lives.ts';
import { reviewed } from './media-review.ts';
import { licences } from './media.ts';
import { positionsCheck } from './positions.ts';
import { quranCheck } from './quran.ts';
import { idsCheck, safetyCheck, schemaCheck, sourcesCheck } from './records.ts';
import { rawCheck, valuesCheck } from './words.ts';

export const RECORD_CHECKS: Check[] = [encoding, safetyCheck, honorificsCheck, quranCheck, idsCheck, gapsCheck, closedCheck, schemaCheck, sourcesCheck,
  importsCheck, valuesCheck, rawCheck, livesCheck, positionsCheck, licences, reviewed];

/** Runs the checks and says each result. Returns how many of them found a problem. */
export async function runRecordChecks(checks: readonly Check[] = RECORD_CHECKS, say: (line: string) => void = console.log): Promise<number> {
  let failed = 0;
  for (const check of checks) {
    const problems = await check.run();
    say(problems.length ? `FAIL  ${check.name}: ${problems.length} problem(s)` : `ok    ${check.name}`);
    for (const p of problems.slice(0, 40)) say(`      ${p.file}${p.line ? ':' + p.line : ''}: ${p.message}`);
    if (problems.length) failed++;
  }
  say(failed ? `\n${failed} of ${checks.length} checks of the records failed.` : `\nAll ${checks.length} checks of the records passed.`);
  return failed;
}

if (import.meta.main) process.exit(await runRecordChecks() ? 1 : 0);
