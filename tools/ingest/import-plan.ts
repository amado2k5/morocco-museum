// What is new in the harvest since the last import, tool by tool (decision D75). It reads the manifests of the drive and
// the lists in data/_imports/, and writes what it saw into data/_imports/_state.json, which the launch check reads. It
// ends with the code 1 when a file that was imported is withdrawn or gone: its records must leave (npm run import:new).
//
//   npm run import:plan              the table
//   npm run import:plan -- --json    the same with every path
import { importsFile, planOf, readImports, writeState } from './lib/imports.ts';
import { ledger } from './lib/manifest.ts';
import { RAW } from './lib/paths.ts';

const got = ledger();
const plan = planOf(got.live, readImports());
const why: Record<string, number> = {};
for (const r of got.out.values()) why[r] = (why[r] ?? 0) + 1;
const lines = { live: got.live.size, withdrawn: why.withdrawn ?? 0, unfinished: why.unfinished ?? 0, closed: why.closed ?? 0, 'made from a file that is not live': why.parent ?? 0, 'broken lines': got.broken };

// Without the drive every list would look as if all of it were gone: nothing is compared, written or refused then.
const gone = got.files.length ? plan.tools.reduce((n, t) => n + t.gone.length, 0) : 0;
if (got.files.length) writeState(RAW, got, plan);

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ harvest: RAW, manifests: got.files, lines, ...plan }, null, 1));
} else if (!got.files.length) {
  console.log(`There is no manifest in ${RAW}/manifests. Set MUSEUM_RAW. Nothing was compared.`);
} else {
  console.log(`${got.files.length} manifests in ${RAW}/manifests: ${Object.entries(lines).map(([k, n]) => `${n} ${k}`).join(', ')}\n`);
  const rows = [['tool', 'step', 'new', 'changed', 'withdrawn or gone', 'unchanged'], ...plan.tools.map((t) => [t.tool, t.step, ...[t.new, t.changed, t.gone].map((l) => String(l.length)), String(t.unchanged)])];
  const wide = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  for (const r of rows) console.log(r.map((c, i) => (i < 2 ? c.padEnd(wide[i]!) : c.padStart(wide[i]!))).join('  '));
  console.log('');
  for (const p of plan.noTool) console.log(`no tool: ${p}`);
  const sum = (l: { files: number }[]) => l.reduce((n, x) => n + x.files, 0);
  console.log(`${plan.noTool.length} files that no row of schema/imports.json names; ${sum(plan.waiting)} wait for a work order; ${sum(plan.settled)} need no tool`);
  const { steps } = importsFile();
  console.log(plan.steps.length ? `to run (npm run import:new): ${plan.steps.map((s) => (steps[s]!.run.length ? s : `${s} (no tool yet)`)).join(', ')}` : 'nothing to run');
}
if (gone) {
  console.error(`${gone} imported files are withdrawn or gone, and their records are still in data/: run npm run import:new`);
  process.exitCode = 1;
}
