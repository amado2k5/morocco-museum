// Runs the tools that have something new, and every tool after them, in the order of schema/imports.json and in no
// other (decision D75).
//
//   MUSEUM_RAW=... MUSEUM_WORK=... npm run import:new
//   ... npm run import:new -- --from <step>    from this step on, also when nothing is new (after a change of a rule)
//   ... npm run import:new -- --dry-run        prints the commands
//
// At the end the plan runs again and writes what it sees (data/_imports/_state.json).
//
// The run stops before a command that schema/imports.json holds back (`held`), and says why; so does a dry run.
// The first tool that fails stops the run. The run can then be started again: the lists of the tools that ended are
// written, and the plan goes on from the first one that is not up to date.
import { spawnSync } from 'node:child_process';
import { importsFile, planOf, readImports } from './lib/imports.ts';
import { ledger } from './lib/manifest.ts';
import { RAW, ROOT } from './lib/paths.ts';

const { order, steps } = importsFile();
const args = process.argv.slice(2);
const from = args.includes('--from') ? args[args.indexOf('--from') + 1] : undefined;
if (args.includes('--from') && !order.includes(from ?? '')) throw new Error(`--from names no step. The steps: ${[...new Set(order)].join(', ')}`);
const got = ledger();
if (!got.files.length) throw new Error(`there is no manifest in ${RAW}/manifests: set MUSEUM_RAW`);
const todo = from ? order.slice(order.indexOf(from)) : planOf(got.live, readImports()).steps;
if (!todo.length) console.log('nothing to run');
for (const name of todo) {
  const step = steps[name]!;
  if (!step.run.length) { console.log(`\n== ${name}: no tool yet (${step.waits})`); continue; }
  for (const command of step.run) {
    const hole = step.held?.[command];
    if (hole) {
      console.error(`\n== ${name}: stopped before "${command}": ${hole} (\`held\` in schema/imports.json). Neither it nor any command after it ran; \`npm run import:plan\` writes what is open.`);
      process.exit(1);
    }
    console.log(`\n== ${name}: ${command}`);
    if (args.includes('--dry-run')) continue;
    const [program, ...rest] = command.split(' ');
    const run = spawnSync(program === 'node' ? process.execPath : program!, rest, { cwd: ROOT, stdio: 'inherit' });
    if (run.status !== 0) {
      console.error(`${command} ended with ${run.error?.message ?? `the code ${run.status}`}. The steps after it did not run.`);
      process.exit(1);
    }
  }
}
if (todo.length && !args.includes('--dry-run')) {
  console.log('\n== the plan after the run');
  process.exitCode = spawnSync(process.execPath, ['tools/ingest/import-plan.ts'], { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
}
