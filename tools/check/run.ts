// Runs the checks. `node tools/check/run.ts` runs all; `node tools/check/run.ts encoding hygiene` runs those named.
// A check passes when it reports no problem. Checks are never weakened to pass: fix the cause.
import { accounts, textlinks } from './accounts.ts';
import { addressesCheck } from './addresses.ts';
import { BUILT } from './built.ts';
import { careCheck } from './care.ts';
import { cites } from './cites.ts';
import { claimsCheck } from './claims.ts';
import { closedCheck } from './closed-sites.ts';
import { contrastCheck } from './contrast.ts';
import { deterministicCheck } from './deterministic.ts';
import { doclinks } from './doclinks.ts';
import { coverageCheck } from './coverage.ts';
import { encoding } from './encoding.ts';
import { floorCheck } from './floor.ts';
import { gapsCheck } from './gaps.ts';
import { honorificsCheck } from './honorifics.ts';
import { ledesCheck } from './ledes.ts';
import { hygiene } from './hygiene.ts';
import { importsCheck } from './imports.ts';
import { imCheck } from './im.ts';
import type { Check } from './lib.ts';
import { licences } from './media.ts';
import { reviewed } from './media-review.ts';
import { perspectivesCheck } from './perspectives.ts';
import { quranCheck } from './quran.ts';
import { residue } from './residue.ts';
import { idsCheck, safetyCheck, schemaCheck, sourcesCheck } from './records.ts';
import { scriptsCheck } from './scripts.ts';
import { searchCheck, textCheck } from './search.ts';
import { tiesCheck } from './ties.ts';
import { territoryCheck } from './territory.ts';
import { livesCheck } from './lives.ts';
import { placesCompleteCheck } from './places-complete.ts';
import { positionsCheck } from './positions.ts';
import { voiceCheck } from './voice.ts';
import { rawCheck, valuesCheck } from './words.ts';

// Fast checks first, so a defect is reported in seconds. The checks of the built site come last; they need
// `npm run build` first.
export const CHECKS: Check[] = [hygiene, encoding, residue, safetyCheck, honorificsCheck, quranCheck, idsCheck, addressesCheck, gapsCheck, schemaCheck, sourcesCheck, tiesCheck, imCheck, closedCheck, importsCheck, valuesCheck, rawCheck, livesCheck, positionsCheck, placesCompleteCheck, ledesCheck, licences, reviewed, cites, accounts, textlinks, perspectivesCheck, voiceCheck, careCheck, doclinks,
  contrastCheck, ...BUILT, floorCheck, coverageCheck, claimsCheck, scriptsCheck, territoryCheck, searchCheck, textCheck, deterministicCheck];

const wanted = process.argv.slice(2);
const unknown = wanted.filter((w) => !CHECKS.some((c) => c.name === w));
if (unknown.length) {
  console.error(`Unknown check: ${unknown.join(', ')}. Known: ${CHECKS.map((c) => c.name).join(', ')}`);
  process.exit(2);
}
const todo = wanted.length ? CHECKS.filter((c) => wanted.includes(c.name)) : CHECKS;
const MAX_SHOWN = 40;
let failed = 0;
const alone = (check: (typeof CHECKS)[number]): void => { if (wanted.length === 1) for (const line of check.lines ?? []) console.log(`      ${line}`); };
for (const check of todo) {
  const start = performance.now();
  const problems = await check.run();
  const ms = Math.round(performance.now() - start);
  if (problems.length === 0) {
    console.log(`ok    ${check.name.padEnd(14)} ${check.about}${check.note ? `; ${check.note}` : ''} (${ms} ms)`);
    alone(check);
    continue;
  }
  failed++;
  console.log(`FAIL  ${check.name.padEnd(14)} ${problems.length} problem(s) (${ms} ms)`);
  for (const p of problems.slice(0, MAX_SHOWN)) {
    console.log(`      ${p.file}${p.line ? ':' + p.line : ''}: ${p.message}`);
  }
  if (problems.length > MAX_SHOWN) console.log(`      … and ${problems.length - MAX_SHOWN} more`);
  alone(check);
}
console.log(failed ? `\n${failed} of ${todo.length} checks failed.` : `\nAll ${todo.length} checks passed.`);
process.exit(failed ? 1 : 0);
