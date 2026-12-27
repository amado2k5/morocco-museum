// The sync workflow: its one trigger, its permissions, its pinned actions, where the secrets go, and the decision
// whether a run writes. The decision is the shell script of the workflow itself, run here with a stand-in for
// `node` that prints the arguments it was given. Nothing here starts a workflow or reaches a database.
//
// The founder starts every sync by hand. So the workflow has no timer, no recipe for one, and no script that would
// write for a timer. A timer is a decision of the owner: it needs a change of the workflow and of the tests here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { RECORD_CHECKS, runRecordChecks } from '../tools/check/records-only.ts';
import { SECRET_NAMES } from '../tools/graph/neo4j.ts';
import { LOAD_LIMIT, projectData } from '../tools/graph/project.ts';
import { parseArgs } from '../tools/graph/sync.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const workflow = readFileSync(join(ROOT, '.github', 'workflows', 'neo4j-sync.yml'), 'utf8');
const awake = readFileSync(join(ROOT, '.github', 'workflows', 'neo4j-awake.yml'), 'utf8');
const validate = readFileSync(join(ROOT, '.github', 'workflows', 'validate.yml'), 'utf8');
const uses = (text: string): string[] => [...text.matchAll(/^\s*uses:\s*(\S+)/gm)].map((m) => m[1]);
/** The shell script of a step, without its indent. */
const scriptOf = (step: string): string => {
  const lines = workflow.split('\n');
  const at = lines.indexOf(`      - name: ${step}`);
  assert.ok(at > 0, `the workflow has the step "${step}"`);
  const start = lines.findIndex((line, i) => i > at && /^ {8}run: \|$/.test(line));
  const next = lines.findIndex((line, i) => i > at && /^ {6}- name: /.test(line));
  assert.ok(start > at && (next < 0 || start < next), `the step "${step}" has a script`);
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== '' && !line.startsWith(' '.repeat(10))) break;
    body.push(line.slice(10));
  }
  return body.join('\n');
};
const script = scriptOf('Sync');

test('a check of the records that finds a problem stops the sync: it is counted, it is named, and the run ends with the code 1', async () => {
  const check = (name: string, n: number) => ({ name, about: '', run: () => Array.from({ length: n }, (_, i) => ({ file: 'data/x.jsonl', line: i + 1, message: `fault ${i + 1}` })) });
  const said: string[] = [];
  assert.equal(await runRecordChecks([check('good', 0), check('bad', 2), check('worse', 1)], (line) => said.push(line)), 2);
  assert.deepEqual(said, ['ok    good', 'FAIL  bad: 2 problem(s)', '      data/x.jsonl:1: fault 1', '      data/x.jsonl:2: fault 2', 'FAIL  worse: 1 problem(s)', '      data/x.jsonl:1: fault 1',
    '\n2 of 3 checks of the records failed.']);
  assert.equal(await runRecordChecks([check('good', 0)], () => {}), 0);
  // The command itself, with each check of the list answered here: the code is what the workflow reads.
  const file = join(ROOT, 'tools', 'check', 'records-only.ts');
  const run = (faults: number) => {
    const names = [...readFileSync(file, 'utf8').matchAll(/^import \{ ([^}]+) \} from '\.\/([\w-]+\.ts)';$/gm)];
    const preload = names.map((m, i) => `import * as m${i} from ${JSON.stringify(pathToFileURL(join(ROOT, 'tools', 'check', m[2])).href)};`).join('\n') +
      `\nlet left = ${faults};\nfor (const m of [${names.map((_, i) => `m${i}`)}]) for (const c of Object.values(m)) if (c && typeof c === 'object' && typeof c.run === 'function' && c.name) c.run = () => (left-- > 0 ? [{ file: 'x', message: 'a fault' }] : []);`;
    const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(preload)}`, file], { encoding: 'utf8' });
    return [r.status, r.stdout.trim().split('\n').at(-1)];
  };
  assert.deepEqual(run(0), [0, `All ${RECORD_CHECKS.length} checks of the records passed.`]);
  assert.deepEqual(run(1), [1, `1 of ${RECORD_CHECKS.length} checks of the records failed.`]);
});
const GUARD = 'Only the repository owner or an admin may start this workflow';
const REFUSE = 'Refuse a run that writes and is not on main';
/** The steps of the job, in order: the name and the whole text of each, without the comments. */
const steps = workflow.slice(workflow.indexOf('    steps:\n')).replace(/^\s*#.*\n/gm, '').split(/\n {6}- name: /).slice(1).map((text) => ({ name: text.split('\n')[0], text }));
/** The one condition of the workflow. The input is compared as the text that the start form sends, so a run without it is no write. */
const WRITES = "if: ${{ github.event.inputs.dry_run == 'false' && github.ref == 'refs/heads/main' }}";
const minNodes = Number(/^\s*MIN_NODES: '(\d+)'$/m.exec(workflow)?.[1]);

/** The events that start a workflow: the keys of its `on:` block. */
const triggers = (text: string): string[] => {
  const on = /^on:\n((?: {2}.*\n|\n)*)/m.exec(text)?.[1] ?? '';
  return on.split('\n').filter((line) => /^ {2}[a-z_]+:/.test(line)).map((line) => line.trim().replace(/:.*$/, ''));
};

test('the sync workflow starts by hand only, as a dry run; it has no timer and no recipe for one', () => {
  assert.match(workflow, /^on:\n {2}workflow_dispatch:\n {4}inputs:\n {6}dry_run:\n(?: {8}.*\n)*? {8}type: boolean\n {8}default: true\n/m);
  assert.match(workflow, / {6}allow_large_delete:\n(?: {8}.*\n)*? {8}type: boolean\n {8}default: false\n/);
  for (const [name, text] of [['neo4j-sync.yml', workflow], ['neo4j-awake.yml', awake]] as const) {
    assert.deepEqual(triggers(text), ['workflow_dispatch'], `${name}: started by hand is the only trigger`);
    assert.equal([...text.matchAll(/^on:/gm)].length, 1, name);
    // No word of a timer or of another trigger, in the workflow or in a comment: nothing is prepared to be switched on.
    assert.ok(!/\b(schedule|push|pull_request|pull_request_target|workflow_run|workflow_call|repository_dispatch)\s*:/.test(text), `${name}: another trigger`);
    // "A cron of Cloudflare" is the timer of the graph Worker, and a comment may name it. A cron line, a cron
    // expression in quotes, or the word for a timer of GitHub is not there.
    assert.ok(!/^\s*(#\s*)?-?\s*cron\s*:|`[^`\n]*cron[^`\n]*`|\bschedule[ds]?\b|['"`][\d*,/-]+( [\d*,/-]+){4}['"`]/im.test(text), `${name}: a timer, or the words for one`);
    assert.ok(!/github\.event_name\s*[!=]=/.test(text), `${name}: a step that depends on what started the run`);
    // The head says that a timer is a decision of the owner, and where the tests are.
    assert.match(text, /^# .*It has no timer\. A timer is a(?:\n# )? ?decision of the owner, and it needs a change of this file and of its tests/m, name);
  }
});

test('the sync workflow may read the repository and nothing else, and its actions are the pinned ones of Validate', () => {
  assert.equal([...workflow.matchAll(/^permissions:\n((?: {2}.*\n)+)/gm)].map((m) => m[1]).join('|'), '  contents: read\n');
  assert.ok(!/^[ \t]+permissions:/m.test(workflow), 'no job widens the permissions');
  const pinned = uses(workflow);
  assert.equal(pinned.length, 2);
  for (const action of pinned) {
    assert.match(action, /^actions\/(checkout|setup-node)@[0-9a-f]{40}$/);
    assert.ok(uses(validate).includes(action), `${action} is not the hash that validate.yml uses`);
  }
  assert.match(workflow, /persist-credentials: false/);
  // Nothing is installed in the job that holds the secrets.
  assert.ok(!/npm (ci|install|i)\b|npx |pip install|curl |wget /.test(workflow));
  assert.match(workflow, /^concurrency:\n {2}group: neo4j-sync\n {2}cancel-in-progress: false$/m);
});

test('only the owner or an admin starts the sync or the keep-awake run, and no condition skips the question', (t) => {
  for (const [name, text] of [['neo4j-sync.yml', workflow], ['neo4j-awake.yml', awake]] as const) {
    // The guard is the first step, and `env:` follows its name at once: it has no `if:`.
    const steps = text.slice(text.indexOf('    steps:\n'));
    assert.match(steps, /^ {4}steps:\n(?: {6}#.*\n)* {6}- name: Only the repository owner or an admin may start this workflow\n {8}env:\n/, name);
    const guard = steps.split(/\n {6}- name: /)[1];
    assert.ok(!/^\s*(if|continue-on-error):/m.test(guard), `${name}: the guard can be skipped or passed over`);
    // No condition but the one that keeps the secrets out of a dry run: no step runs after a guard that failed, and none
    // leaves the guard out.
    assert.deepEqual([...text.matchAll(/^\s*(?:-\s+)?(?:if|continue-on-error):.*$/gm)].map((m) => m[0].trim()), name === 'neo4j-sync.yml' ? [WRITES] : [], `${name}: a condition`);
    assert.ok(!/always\(\)|failure\(\)|cancelled\(\)/.test(text), `${name}: a step that runs after a failure`);
    // One job: no second job runs beside the guard.
    assert.equal([...text.matchAll(/^ {4}runs-on:/gm)].length, 1, name);
    // The step that holds the secrets comes after the guard.
    assert.ok(text.indexOf('secrets.') > text.indexOf('may start this workflow\n'), name);
  }
  const dir = mkdtempSync(join(tmpdir(), 'graph-guard-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // A stand-in for `gh`: it knows two people besides the owner.
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\ncase "$2" in\n  repos/o/r/collaborators/an-admin/permission) echo admin ;;\n  repos/o/r/collaborators/a-writer/permission) echo write ;;\n  *) exit 1 ;;\nesac\n');
  chmodSync(join(dir, 'gh'), 0o755);
  writeFileSync(join(dir, 'guard.sh'), scriptOf('Only the repository owner or an admin may start this workflow'));
  const run = (actor: string, again = actor) => spawnSync('bash', ['-e', join(dir, 'guard.sh')], {
    encoding: 'utf8', env: { PATH: `${dir}:/usr/bin:/bin`, OWNER: 'owner', GH_REPO: 'o/r', ACTOR: actor, TRIGGERING_ACTOR: again },
  });
  assert.equal(run('owner').status, 0);
  assert.equal(run('an-admin').status, 0);
  for (const [actor, again] of [['a-writer', 'a-writer'], ['stranger', 'stranger'], ['owner', 'a-writer'], ['a-writer', 'owner'], ['', '']]) {
    const r = run(actor, again);
    assert.equal(r.status, 1, `${actor}, then ${again}`);
    assert.match(r.stdout, /::error::.* may not start this workflow/);
  }
});

test('a dry run holds no secret, and the records pass their checks before the step that writes', () => {
  assert.deepEqual(steps.map((s) => s.name), [GUARD, REFUSE, 'Check out the commit', 'Set up Node', 'Print the plan', 'Run the checks of the records', 'Sync']);
  // One step names the secrets, and its condition is that the run writes, on main.
  assert.deepEqual(steps.filter((s) => s.text.includes('secrets.')).map((s) => s.name), ['Sync']);
  assert.ok(steps.at(-1)!.text.startsWith(`Sync\n        ${WRITES}\n        env:\n`));
  // The plan is made against an empty store, with the same floor: it asks no database.
  assert.equal(scriptOf('Print the plan').trim(), 'node tools/graph/sync.ts --dry-run --offline --min-nodes "$MIN_NODES" --summary "$GITHUB_STEP_SUMMARY"');
  assert.deepEqual([...workflow.matchAll(/^\s*MIN_NODES: '(\d+)'$/gm)].map((m) => Number(m[1])), [minNodes, minNodes]);
  assert.match(steps[5].text, /^Run the checks of the records\n {8}run: node tools\/check\/records-only\.ts$/m);
});

test('a run that writes from another branch is refused before anything is fetched', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-refuse-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'refuse.sh'), scriptOf(REFUSE));
  const run = (dry: string, ref: string) => spawnSync('bash', ['-e', join(dir, 'refuse.sh')], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', DRY_RUN: dry, REF: ref } });
  assert.equal(run('false', 'refs/heads/main').status, 0);
  for (const ref of ['refs/heads/set-graph-service', 'refs/tags/main', 'main', '']) {
    const r = run('false', ref);
    assert.equal(r.status, 1, ref);
    assert.match(r.stdout, /::error::A sync that writes runs on main only/);
    assert.equal(run('true', ref).status, 0, `a dry run on ${ref}`);
  }
});

test('the sync and the checks of the records need Node alone, and the checks are the checks of `npm run check`', () => {
  // The job that holds the secrets installs no package. Every file that the tool loads imports files of the museum and Node.
  const seen = new Set<string>();
  const load = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\s(?!type\b)[^;'"]*?from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]|\bimport\(['"]([^'"]+)['"]\)/gm)) {
      const from = (m[1] ?? m[2] ?? m[3])!;
      if (from.startsWith('.')) { if (/\.(ts|js|mjs)$/.test(from)) load(join(file, '..', from)); } else assert.match(from, /^node:/, `${file} needs the package ${from}`);
    }
  };
  load(join(ROOT, 'tools', 'check', 'records-only.ts'));
  // The sync itself: it runs in the same job, before and after the checks.
  load(join(ROOT, 'tools', 'graph', 'sync.ts'));
  assert.ok(seen.size > 5);
  const names = RECORD_CHECKS.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of ['safety', 'schema', 'sources', 'ids', 'imports', 'reviewed', 'honorifics', 'quran', 'lives']) assert.ok(names.includes(name), name);
  // The same checks, under the same names.
  const all = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts['check:data'].split(' ');
  for (const name of names) assert.ok(all.includes(name), `${name} is no check of the data`);
});

test('the four secrets reach one step through its environment and are never written into a script', () => {
  const found = [...workflow.matchAll(/\$\{\{\s*secrets\.([A-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]);
  assert.deepEqual(found, [...SECRET_NAMES]);
  for (const name of SECRET_NAMES) {
    assert.match(workflow, new RegExp(`^ {10}${name}: \\$\\{\\{ secrets\\.${name} \\}\\}$`, 'm'), `${name} is a line of an env block`);
  }
  // The script uses no expression of the workflow and names no secret: it cannot print one.
  assert.ok(!script.includes('${{'), 'an expression is written into the script');
  assert.ok(!/NEO4J|secrets\./.test(script));
  assert.ok(!/set -x|printenv|\benv\b/.test(script));
  assert.match(script, /node tools\/graph\/sync\.ts "\$\{args\[@\]\}"\n?$/);
  assert.match(script, /--summary "\$GITHUB_STEP_SUMMARY"/);
});

test('only a run started by hand on main with the box cleared writes; nothing else does, a timer included', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-workflow-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // A stand-in for `node`: it prints its arguments and runs nothing.
  writeFileSync(join(dir, 'node'), '#!/bin/sh\nprintf "ARGS"; for a in "$@"; do printf " %s" "$a"; done; printf "\\n"\n');
  chmodSync(join(dir, 'node'), 0o755);
  writeFileSync(join(dir, 'step.sh'), script);
  const run = (event: string, dryRun: string, allow: string, ref = 'refs/heads/main') => {
    const r = spawnSync('bash', ['-e', join(dir, 'step.sh')], {
      encoding: 'utf8',
      env: { PATH: `${dir}:/usr/bin:/bin`, EVENT: event, DRY_RUN: dryRun, ALLOW_LARGE_DELETE: allow, GITHUB_REF: ref, GITHUB_STEP_SUMMARY: '/summary.md', MIN_NODES: String(minNodes) },
    });
    const args = /^ARGS (.*)$/m.exec(r.stdout)?.[1] ?? null;
    return { status: r.status, args, out: r.stdout + r.stderr };
  };
  const base = `tools/graph/sync.ts --min-nodes ${minNodes} --summary /summary.md`;

  // Started by hand: a dry run unless the box is cleared.
  assert.equal(run('workflow_dispatch', 'true', 'false').args, `${base} --dry-run`);
  assert.equal(run('workflow_dispatch', 'true', 'true').args, `${base} --allow-large-delete --dry-run`);
  assert.equal(run('workflow_dispatch', 'false', 'false').args, base);
  assert.equal(run('workflow_dispatch', 'false', 'true').args, `${base} --allow-large-delete`);
  // Anything that is not a clear "false" is a dry run.
  for (const value of ['', 'False', 'no', '0', 'true ']) assert.equal(run('workflow_dispatch', value, 'false').args, `${base} --dry-run`, JSON.stringify(value));
  // A run that no person started never writes, whatever its inputs say: the script has no branch for a timer.
  for (const event of ['schedule', 'push', 'pull_request', 'workflow_run', 'repository_dispatch', 'Workflow_Dispatch', '']) {
    for (const [dry, allow] of [['false', 'true'], ['false', 'false'], ['', ''], ['true', 'true']]) {
      const r = run(event, dry, allow);
      assert.deepEqual([r.status, r.args], [0, `${base} --dry-run`], `${event} ${dry} ${allow}`);
      assert.match(r.out, /This run is a dry run\./);
    }
  }
  assert.ok(!/schedule|--no-first-load/.test(script), 'the script knows no run by a timer');
  // A run that writes runs on main only; a dry run may run on any branch.
  const branch = run('workflow_dispatch', 'false', 'false', 'refs/heads/set-graph-service');
  assert.deepEqual([branch.status, branch.args], [1, null]);
  assert.match(branch.out, /::error::A sync that writes runs on main only/);
  assert.equal(run('workflow_dispatch', 'true', 'false', 'refs/heads/set-graph-service').args, `${base} --dry-run`);
  // Every list of arguments that the script can make is one that the sync accepts.
  for (const args of [`${base} --dry-run`, `${base} --allow-large-delete --dry-run`, base, `${base} --allow-large-delete`]) {
    assert.doesNotThrow(() => parseArgs(args.split(' ').slice(1)), args);
  }
});

test('the records in git make a sound projection, inside the room of the instance', () => {
  const p = projectData();
  assert.ok(Number.isInteger(minNodes) && minNodes > 0);
  assert.ok(p.nodes.length <= LOAD_LIMIT.nodes && p.rels.length <= LOAD_LIMIT.rels);
  const ids = new Set(p.nodes.map((n) => n.id));
  assert.equal(ids.size, p.nodes.length);
  assert.equal(new Set(p.rels.map((r) => r.key)).size, p.rels.length);
  assert.ok(p.rels.every((r) => ids.has(r.a) && ids.has(r.b)));
  assert.match(p.rev, /^[0-9a-f]{16}$/);
});

// The floor of the workflow guards a full graph against a build that lost its records. While the museum is built
// its graph is smaller than the floor, and this test waits; the launch check holds the same point
// (tools/check/launch.ts), so the museum is not published before the sync accepts its graph.
const SMALL = projectData().nodes.length < minNodes ? `the museum under construction has ${projectData().nodes.length} nodes; the sync workflow refuses fewer than ${minNodes}` : false;
test('the sync workflow accepts the projection of the records in git', { skip: SMALL }, () => {
  const p = projectData();
  assert.ok(p.nodes.length >= minNodes, `the projection has ${p.nodes.length} nodes; the workflow refuses fewer than ${minNodes}`);
});
