// The workflows, read as text: who may start them, what they may touch, and how they handle secrets. The three that
// publish are read line by line; the rules at the end hold for every workflow of the repository.
// Every workflow that holds a secret starts by hand only, and its first step asks who started it. No timer starts
// one, the sync and the keep-awake run of the graph database included: a timer is a decision of the owner.
// A workflow cannot be run in a test; what a test can do is refuse a change that removes one of its protections.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ENVIRONMENTS } from '../../tools/deploy/lib/environments.mjs';
import { PARTS } from '../../tools/deploy/smoke-parts.mjs';

const read = (name) => readFileSync(new URL(`../../.github/workflows/${name}`, import.meta.url), 'utf8');
const WORKFLOWS = { 'deploy.yml': read('deploy.yml'), 'deploy-preview.yml': read('deploy-preview.yml'), 'deploy-uat.yml': read('deploy-uat.yml'), 'media.yml': read('media.yml') };
/** The workflows that hold a secret. A test below fails when a workflow with a secret is not in this list. */
const BY_HAND = {
  ...WORKFLOWS,
  'neo4j-sync.yml': read('neo4j-sync.yml'), 'neo4j-awake.yml': read('neo4j-awake.yml'), 'neo4j-check.yml': read('neo4j-check.yml'),
  'cloudflare-check.yml': read('cloudflare-check.yml'),
};
const R2 = ['CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
const NEO4J = ['NEO4J_DATABASE', 'NEO4J_PASSWORD', 'NEO4J_URI', 'NEO4J_USERNAME'];
/** The secrets that each workflow may name, and must name: no more and no fewer. */
const SECRETS = {
  'deploy.yml': [...R2, 'CLOUDFLARE_API_TOKEN', 'MOROCCO_INDEXNOW_KEY', ...NEO4J],
  // The preview announces nothing, so it never holds the IndexNow key.
  'deploy-preview.yml': [...R2, 'CLOUDFLARE_API_TOKEN', ...NEO4J],
  'deploy-uat.yml': [...R2, 'CLOUDFLARE_API_TOKEN', ...NEO4J],
  'media.yml': R2,
};
const ACTIONS = {
  'actions/checkout': ['3d3c42e5aac5ba805825da76410c181273ba90b1', 'v7.0.1'],
  'actions/setup-node': ['8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce', 'v7.2.0'],
};

/** The steps of a workflow: [{ name, text, run }], where `run` is the text of the step's script. */
function stepsOf(text) {
  const body = text.slice(text.indexOf('\n    steps:\n'));
  return body.split(/\n      - name: /).slice(1).map((chunk) => {
    const name = chunk.slice(0, chunk.indexOf('\n'));
    const at = chunk.search(/\n        run: /);
    const run = at < 0 ? '' : chunk.slice(at + '\n        run: '.length).replace(/\n\n      #[\s\S]*$/, '');
    return { name, text: chunk, run };
  });
}

/**
 * Every command of a workflow that puts a Worker on the network: `wrangler deploy` and `wrangler versions upload` or `deploy`, whatever
 * options stand before or after the word. A long command is one line, and a comment is none. A dry run is not in the list.
 */
function deploysIn(text) {
  return text.replace(/\\\n\s*/g, ' ').split('\n').filter((line) => !line.trim().startsWith('#'))
    .flatMap((line) => line.split(/&&|\|\||[;|](?!$)/)).map((line) => line.trim().replace(/^run: /, ''))
    .filter((line) => /\bwrangler(?:@\S+)?["']?\s(?:.*\s)?["']?(?:deploy|publish|versions\s+(?:.*\s)?(?:upload|deploy))\b/.test(line) && !/^npx wrangler deploy --dry-run --outdir "\$RUNNER_TEMP\/bundle-(?:graph|site)" --config \S+$/.test(line));
}
/** What each workflow deploys, in this order: the graph Worker, then the site. Every other workflow deploys nothing. */
const DEPLOYS = {
  'deploy.yml': [ENVIRONMENTS.production.graphConfig, ENVIRONMENTS.production.config],
  'deploy-preview.yml': [ENVIRONMENTS.production.graphConfig, ENVIRONMENTS.production.previewConfig],
  'deploy-uat.yml': [ENVIRONMENTS.uat.graphConfig, ENVIRONMENTS.uat.config],
};

test('a workflow deploys the Workers of its own list and no other, however the command is written', () => {
  for (const file of readdirSync(new URL('../../.github/workflows/', import.meta.url)).filter((f) => /\.ya?ml$/.test(f))) {
    assert.deepEqual(deploysIn(read(file)), (DEPLOYS[file] ?? []).map((config) => `npx wrangler deploy --config ${config}`), file);
  }
  const other = 'workers/site/wrangler.production.toml';
  for (const line of [`npx wrangler deploy --minify --config ${other}`, `npx wrangler deploy -c ${other}`, 'npx wrangler deploy', `npx wrangler --config ${other} deploy`, `npx wrangler@4 deploy --config ${other}`,
    `npx wrangler versions upload --config ${other}`, 'npx wrangler versions deploy --yes', `npx wrangler deploy \\\n            --config ${other}`, `echo ok && npx wrangler deploy --config ${other}`,
    `npx wrangler deploy --dry-run=false --config ${other}`]) {
    const text = WORKFLOWS['deploy-uat.yml'].replace(/\n        run: npx wrangler deploy --config \S+\n/, (step) => `${step}\n      - name: One more\n        run: |\n          ${line}\n`);
    assert.equal(deploysIn(text).length, 3, line);
  }
});

test('the comment on the fewest pages names the file with the count, and no count that a build can contradict', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const lines = WORKFLOWS[file].split('\n');
    const comment = lines[lines.findIndex((line) => /^\s*MIN_PAGES: "\d+"$/.test(line)) - 1];
    assert.match(comment, /^\s*# .*dist\/_meta\/build\.json/, file);
    assert.doesNotMatch(comment, /\d/, file);
  }
});

/** The part of a workflow before its jobs, without comment lines. */
const headOf = (text) => text.slice(0, text.indexOf('\njobs:\n')).split('\n').filter((line) => !line.trim().startsWith('#')).join('\n');

for (const [file, text] of Object.entries(BY_HAND)) {
  test(`${file}: it starts by hand only`, () => {
    const on = /\non:\n([\s\S]*?)\n(?=[a-z])/.exec(text)[1];
    const events = on.split('\n').filter((line) => /^  [a-z_]+:/.test(line)).map((line) => line.trim());
    assert.deepEqual(events, ['workflow_dispatch:']);
    assert.equal([...text.matchAll(/^on:/gm)].length, 1);
    // Not in a comment either: no trigger is written down, ready to be switched on.
    assert.doesNotMatch(text, /\b(schedule|push|pull_request|pull_request_target|workflow_run|workflow_call|repository_dispatch):/);
    assert.doesNotMatch(text, /^\s*(#\s*)?-?\s*cron\s*:|`[^`\n]*cron[^`\n]*`/m, 'a timer, or the recipe for one');
    // No step asks what started the run: there is one answer.
    assert.doesNotMatch(text, /github\.event_name\s*[!=]=/);
  });

  test(`${file}: its first step lets only the repository owner or an admin go on`, () => {
    const first = stepsOf(text)[0];
    assert.match(first.name, /^Only the repository owner or an admin may start this workflow/);
    // Both who started the run and who started this attempt (a re-run) are checked.
    assert.match(first.text, /ACTOR: \$\{\{ github\.actor \}\}/);
    assert.match(first.text, /TRIGGERING_ACTOR: \$\{\{ github\.triggering_actor \}\}/);
    assert.match(first.text, /OWNER: \$\{\{ github\.repository_owner \}\}/);
    assert.match(first.run, /for who in "\$ACTOR" "\$TRIGGERING_ACTOR"; do\n\s+if ! allowed "\$who"; then\n\s+echo "::error::[^\n]*\n\s+exit 1/);
    assert.match(first.run, /if \[ "\$1" = "\$OWNER" \]; then return 0; fi/);
    assert.match(first.run, /gh api "repos\/\$GH_REPO\/collaborators\/\$1\/permission" --jq \.permission 2>\/dev\/null \|\| echo unknown\)\n\s+\[ "\$perm" = "admin" \]/);
    assert.match(first.run, /^\|\n\s+set -euo pipefail/);
    // Nothing is checked out and nothing is run before that step.
    assert.doesNotMatch(first.text, /uses:/);
    // The step runs in every run: no condition skips it, and its failure stops the job.
    assert.doesNotMatch(first.text, /\n\s*(if|continue-on-error):/);
    assert.doesNotMatch(first.text, /secrets\./);
    // One job, so no other job runs beside this step. No job has a condition of its own.
    assert.equal([...text.matchAll(/^ {4}runs-on:/gm)].length, 1);
    assert.doesNotMatch(text, /^ {4}(if|needs):/m);
    // No later step runs after a failure of this one.
    assert.doesNotMatch(text, /always\(\)|failure\(\)|cancelled\(\)/);
  });
}

for (const [file, text] of Object.entries(WORKFLOWS)) {

  test(`${file}: every action is pinned to a full commit hash, with its version in a comment`, () => {
    const uses = [...text.matchAll(/uses: (\S+)@(\S+)( # (\S+))?/g)];
    assert.ok(uses.length >= 2);
    for (const [, action, ref, , version] of uses) {
      assert.match(ref, /^[0-9a-f]{40}$/, `${action} is not pinned to a commit`);
      assert.deepEqual([ref, version], ACTIONS[action], `${action} is not a known pin`);
    }
    assert.equal([...text.matchAll(/uses:/g)].length, uses.length);
  });

  test(`${file}: it has the least permissions and keeps no credential in the checkout`, () => {
    assert.match(headOf(text), /\npermissions:\n  contents: read\n\n/);
    assert.equal([...text.matchAll(/permissions:/g)].length, 1);
    assert.doesNotMatch(text, /: write\b|write-all/);
    assert.match(text, /uses: actions\/checkout@[0-9a-f]{40} # v[\d.]+\n        with:\n          persist-credentials: false/);
  });

  test(`${file}: one run at a time, and a running deploy is never cancelled`, () => {
    assert.match(headOf(text), /\nconcurrency:\n  group: \S+.*\n  cancel-in-progress: false/);
    assert.match(text, /timeout-minutes: \d+/);
  });

  test(`${file}: secrets are named, passed through env, and never printed`, () => {
    const named = [...text.matchAll(/\$\{\{\s*secrets\.([A-Za-z0-9_]+)\s*\}\}/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(named)].sort(), [...SECRETS[file]].sort());
    assert.equal([...text.matchAll(/secrets\./g)].length, named.length, 'a secret is used in an expression that is not a plain reference');
    for (const line of text.split('\n').filter((l) => l.includes('secrets.'))) {
      assert.match(line, /^          [A-Z0-9_]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$/, `not a plain env entry: ${line.trim()}`);
    }
    for (const step of stepsOf(text)) {
      // No expression is pasted into a script: values enter a script only as environment variables.
      assert.doesNotMatch(step.run, /\$\{\{/, `${step.name}: an expression inside a script`);
      assert.doesNotMatch(step.run, /set -[a-z]*x|xtrace|printenv|\benv\b\s*$|declare -p|export -p/m, `${step.name}: the script could print its environment`);
      // The variables that hold a secret are never written out. The uses in a script are the IndexNow key and the
      // four values of the graph database: tested for presence, and handed to Wrangler as JSON on standard input.
      const uses = step.run.split('\n').filter((l) => /CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID|R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY|INDEXNOW_KEY|NEO4J_|\$\{!/.test(l)).map((l) => l.trim());
      for (const line of uses) {
        assert.ok([
          'if [ -z "$INDEXNOW_KEY" ]; then',
          'echo "::warning::The secret MOROCCO_INDEXNOW_KEY is not set. The Worker gets no IndexNow key, and search engines are not told of changes."',
          "node -e 'process.stdout.write(JSON.stringify({ INDEXNOW_KEY: process.env.INDEXNOW_KEY }))' \\",
          'for name in NEO4J_URI NEO4J_USERNAME NEO4J_PASSWORD NEO4J_DATABASE; do',
          'if [ -z "${!name}" ]; then echo "::error::The secret $name is not set: the graph service would have no connection."; exit 1; fi',
          "node -e 'process.stdout.write(JSON.stringify({ NEO4J_URI: process.env.NEO4J_URI, NEO4J_USERNAME: process.env.NEO4J_USERNAME, NEO4J_PASSWORD: process.env.NEO4J_PASSWORD, NEO4J_DATABASE: process.env.NEO4J_DATABASE }))' \\",
        ].includes(line), `${step.name}: ${line}`);
      }
    }
    // No account id, token or key is written in the file itself.
    assert.doesNotMatch(text, /\b[0-9a-f]{32}\b/);
  });

  test(`${file}: the tools are told the environment by name, never a bucket or an endpoint`, () => {
    assert.doesNotMatch(text, /islam-museum-search|islam-museum-uat|r2\.cloudflarestorage|--bucket|--endpoint/);
    assert.doesNotMatch(text, /curl |wget |aws s3/);
  });
}

test('deploy.yml: production is deployed only from main, checked in the first step', () => {
  const first = stepsOf(WORKFLOWS['deploy.yml'])[0];
  assert.match(first.name, /and only from main$/);
  assert.match(first.text, /REF: \$\{\{ github\.ref \}\}/);
  assert.match(first.run, /if \[ "\$REF" != "refs\/heads\/main" \]; then\n\s+echo "::error::Production is deployed only from main[^\n]*\n\s+exit 1/);
});

/** The smoke test asks for every part of the museum, with no condition: a deploy cannot end green without one of them. */
const EVERY_PART = new RegExp(`\n\\s+args\\+=\\(--media-index derived/media --parts "${PARTS.join(',')}"\\)\n\\s+node tools/deploy/smoke\\.mjs "\\$\\{args\\[@\\]\\}"$`);

test('deploy.yml: the steps come in the order of a deploy', () => {
  const steps = stepsOf(WORKFLOWS['deploy.yml']);
  assert.deepEqual(steps.map((s) => s.name), [
    'Only the repository owner or an admin may start this workflow, and only from main',
    'Check out the commit',
    'Set up Node',
    'Install the development dependencies',
    'Check that the commit holds the files that the smoke test reads',
    'Run the checks of the records and the sources',
    'Run the tests',
    'Build the site',
    'Run the checks of the built site',
    'Run the launch check',
    'Check that the cleanup of islam.museum spares the folder of the museum',
    'Check that every media file of the index is in the bucket',
    'Check that the land under the atlas is in the bucket',
    'List the media that no page names any more',
    'Bundle both Workers without a deploy',
    'Publish the changed files to R2 (or print the plan)',
    "Set the graph Worker's secrets (the Neo4j connection)",
    'Deploy the graph Worker',
    "Set the site Worker's secret (the IndexNow key)",
    'Deploy the site Worker',
    'Smoke test the live site',
    'Write the deploy record to the run summary',
    'Tell IndexNow which pages changed',
  ]);
  const run = (name) => steps.find((s) => s.name === name).run.trim();
  // The public host shows a whole museum: the launch check stops a deploy, and only a plan-only run goes on past it.
  const launch = steps.find((s) => s.name === 'Run the launch check');
  assert.equal(launch.run.trim(), 'npm run check:launch');
  assert.match(launch.text, /\n        continue-on-error: \$\{\{ inputs\.plan_only \}\}\n/);
  assert.equal(run('Install the development dependencies'), 'npm ci --no-audit --no-fund');
  // The checks of the built site need the build, so they come after it; nothing is published before both pass.
  assert.equal(run('Run the checks of the records and the sources'), 'npm run check:data');
  assert.equal(run('Run the tests'), 'npm test');
  assert.equal(run('Build the site'), 'npm run build');
  assert.equal(run('Run the checks of the built site'), 'npm run check:built');
  assert.equal(run('Check that every media file of the index is in the bucket'), 'node tools/deploy/publish-media.mjs --environment production --require-complete');
  assert.match(run('Publish the changed files to R2 (or print the plan)'), /args=\(--environment production --dist dist --max-writes "\$MAX_WRITES"\)/);
  assert.match(run('Publish the changed files to R2 (or print the plan)'), /--commit "\$GITHUB_SHA" --time "\$\(date -u \+%Y-%m-%dT%H:%M:%SZ\)" --run "\$GITHUB_RUN_ID"/);
  assert.match(run('Publish the changed files to R2 (or print the plan)'), /if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+if \[ "\$ALLOW_DELETES" = "true" \]; then args\+=\(--allow-deletes\); fi\n\s+if \[ "\$ANNOUNCE_ALL" = "true" \]; then args\+=\(--announce-all\); fi\n\s+node tools\/deploy\/publish\.mjs "\$\{args\[@\]\}"$/);
  assert.equal(run('Check that the land under the atlas is in the bucket'), 'node tools/deploy/publish-tiles.mjs --environment production --require-complete');
  assert.equal(run('List the media that no page names any more'), 'node tools/deploy/hidden-media.mjs --environment production --dist dist --min-pages 4000');
  // The site Worker binds the graph Worker by name, so the graph Worker is there first, with its connection.
  assert.equal(run('Deploy the graph Worker'), `npx wrangler deploy --config ${ENVIRONMENTS.production.graphConfig}`);
  assert.match(run("Set the graph Worker's secrets (the Neo4j connection)"), /\| npx wrangler secret bulk --config workers\/graph\/wrangler\.production\.toml$/);
  assert.match(run("Set the site Worker's secret (the IndexNow key)"), /\| npx wrangler secret bulk --config workers\/site\/wrangler\.production\.toml$/);
  assert.equal(run('Deploy the site Worker'), `npx wrangler deploy --config ${ENVIRONMENTS.production.config}`);
  assert.match(run('Smoke test the live site'), /args=\(--origin https:\/\/morocco\.islam\.museum --robots allow --dist dist --wait-seconds 600\)/);
  assert.match(run('Smoke test the live site'), EVERY_PART);
  assert.equal(run('Tell IndexNow which pages changed'), 'node tools/deploy/indexnow.mjs --paths "$RUNNER_TEMP/changed-pages.txt"');
});

test('a deploy stops before it publishes when the commit lacks a file that the smoke test reads', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const steps = stepsOf(WORKFLOWS[file]);
    const at = (name) => steps.findIndex((s) => s.name === name);
    const early = steps[at('Check that the commit holds the files that the smoke test reads')];
    const smoke = steps[at('Smoke test the live site')];
    assert.equal(early.run.trim(), 'node tools/deploy/smoke.mjs --files-only --media-index derived/media --parts "atlas,media,texts,graph"', file);
    // It looks for the same index and the same parts as the smoke test at the end will ask for.
    const asked = /--media-index (\S+) --parts ("[^"]+")/.exec(smoke.run);
    assert.ok(asked, `${file}: the smoke test names its index and its parts`);
    assert.ok(early.run.includes(`--media-index ${asked[1]} --parts ${asked[2]}`), `${file}: the early step and the smoke test ask for other parts`);
    assert.deepEqual(asked[2].slice(1, -1).split(','), [...PARTS]);
    // The smoke test reads the tile list at its usual place, and so does the early step: neither names another.
    assert.doesNotMatch(early.run + smoke.run, /--tiles/);
    // It runs in every run: no condition leaves it out. Only a plan-only run, which publishes nothing, goes on past it.
    assert.doesNotMatch(early.text, /\n\s*if:/, file);
    assert.match(early.text, /\n        continue-on-error: \$\{\{ inputs\.plan_only \}\}\n/, file);
    // It comes before the checks, the tests and the build, before any step that holds a secret, and before the publisher.
    assert.equal(at(early.name), at('Install the development dependencies') + 1, file);
    const firstSecret = steps.findIndex((s) => /secrets\./.test(s.text));
    const publish = steps.findIndex((s) => s.name.startsWith('Publish the changed files'));
    assert.ok(at(early.name) < firstSecret && firstSecret <= publish, file);
    assert.doesNotMatch(early.text, /secrets\.|env:/, file);
    // The two checks of the bucket are never left out either: no step of a deploy depends on whether a file exists.
    for (const name of ['Check that every media file of the index is in the bucket', 'Check that the land under the atlas is in the bucket']) {
      const step = steps[at(name)];
      assert.doesNotMatch(step.text, /\n\s*if:/, `${file}: "${name}" can be skipped`);
      assert.match(step.text, /\n        continue-on-error: \$\{\{ inputs\.plan_only \}\}\n/, `${file}: "${name}"`);
      assert.ok(at(name) < publish, `${file}: "${name}"`);
    }
    assert.doesNotMatch(WORKFLOWS[file], /hashFiles/, file);
    // The only conditions of a deploy are "not in a plan-only run".
    for (const [, condition] of WORKFLOWS[file].matchAll(/^\s*if: (.*)$/gm)) assert.equal(condition, '${{ !inputs.plan_only }}', file);
    // Only steps before the publisher may go on after a failure, and only in a plan-only run.
    for (const step of steps) {
      const goesOn = /\n\s*continue-on-error: (.*)\n/.exec(step.text)?.[1] ?? null;
      if (goesOn !== null) assert.deepEqual([goesOn, at(step.name) < publish], ['${{ inputs.plan_only }}', true], `${file}: "${step.name}"`);
    }
  }
});

test('each deploy gives the publisher the fewest pages of a whole build, and the three give the same number', () => {
  const numbers = ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml'].map((file) => {
    const step = stepsOf(WORKFLOWS[file]).find((s) => s.name.startsWith('Publish the changed files'));
    assert.match(step.run, /\n\s+args\+=\(--min-pages "\$MIN_PAGES"\)\n/, file);
    return Number(/\n          MIN_PAGES: "(\d+)"\n/.exec(step.text)?.[1]);
  });
  // One page is what an almost empty build has too: the number must say something about this museum.
  assert.ok(numbers[0] >= 1000, String(numbers[0]));
  assert.deepEqual(numbers, [numbers[0], numbers[0], numbers[0]]);
});

test('both Workers are bundled before anything is published, without a secret, from the files that are deployed later', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const steps = stepsOf(WORKFLOWS[file]);
    const at = (name) => steps.findIndex((s) => s.name.startsWith(name));
    const bundle = steps[at('Bundle both Workers without a deploy')];
    assert.ok(bundle, file);
    assert.equal(at('Bundle both Workers'), at('Publish the changed files') - 1, file);
    // It runs in every run, a plan-only run included, and its failure stops the run.
    assert.doesNotMatch(bundle.text, /\n\s*(if|continue-on-error|env):|secrets\./, file);
    assert.match(bundle.run, /^\|\n\s+set -euo pipefail\n/);
    const bundled = [...bundle.run.matchAll(/npx wrangler deploy --dry-run --outdir "\$RUNNER_TEMP\/bundle-(?:graph|site)" --config (\S+)$/gm)].map((m) => m[1]);
    const deployed = deploysIn(WORKFLOWS[file]).map((line) => line.replace('npx wrangler deploy --config ', ''));
    assert.equal(bundled.length, 2, file);
    assert.deepEqual(bundled, deployed, file);
  }
});

test('each Worker has its secrets before its new version is live', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const steps = stepsOf(WORKFLOWS[file]);
    const secrets = steps.flatMap((s, i) => [...s.run.matchAll(/wrangler secret bulk --config (\S+)/g)].map((m) => [m[1], i]));
    assert.ok(secrets.some(([config]) => config.includes('/graph/')), file);
    for (const [config, i] of secrets) assert.ok(i < steps.findIndex((s) => s.run.trim() === `npx wrangler deploy --config ${config}`), `${file}: ${config} is deployed before its secrets are set`);
  }
});

test('a plan-only run stops after the plan: nothing after the publisher runs', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const steps = stepsOf(WORKFLOWS[file]);
    const publish = steps.findIndex((s) => s.name.startsWith('Publish the changed files'));
    assert.ok(publish > 0);
    for (const step of steps.slice(publish + 1)) assert.match(step.text, /\n        if: \$\{\{ !inputs\.plan_only \}\}\n/, `${file}: "${step.name}" would run in a plan-only run`);
    // Before the publisher, nothing writes to Cloudflare: no step there has the API token.
    for (const step of steps.slice(0, publish + 1)) assert.doesNotMatch(step.text, /CLOUDFLARE_API_TOKEN/, `${file}: "${step.name}"`);
  }
});

test('the inputs of the deploy workflows', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml']) {
    const head = headOf(WORKFLOWS[file]);
    assert.match(head, /      plan_only:\n        description: .*\n        type: boolean\n        default: false/);
    assert.match(head, /      max_writes:\n        description: .*\n        type: string\n        default: "20000"/);
    assert.match(head, /      allow_deletes:\n        description: .*\n        type: boolean\n        default: false/);
    // Only production is announced, so only its workflow can announce every page.
    const all = file === 'deploy.yml' ? ['announce_all'] : [];
    assert.deepEqual([...head.matchAll(/^      ([a-z_]+):$/gm)].map((m) => m[1]), ['plan_only', 'max_writes', 'allow_deletes', ...all]);
  }
  assert.match(headOf(WORKFLOWS['deploy.yml']), /      announce_all:\n        description: .*\n        type: boolean\n        default: false/);
});

test('deploy-uat.yml: UAT uses its own Worker and bucket, is tested as closed, and is never announced', () => {
  const text = WORKFLOWS['deploy-uat.yml'];
  const steps = stepsOf(text);
  assert.deepEqual(steps.map((s) => s.name), [
    'Only the repository owner or an admin may start this workflow',
    'Check out the commit',
    'Set up Node',
    'Install the development dependencies',
    'Check that the commit holds the files that the smoke test reads',
    'Fetch the published version',
    'Run the checks of the records and the sources',
    'Run the tests',
    'Build the site',
    'Run the checks of the built site',
    'List what stands between the museum and its launch',
    'Check that the cleanup of islam.museum spares the folder of the museum',
    'Check that every media file of the index is in the bucket',
    'Check that the land under the atlas is in the bucket',
    'List the media that no page names any more',
    'Bundle both Workers without a deploy',
    'Publish the changed files to R2 (or print the plan)',
    "Set the graph Worker's secrets (the Neo4j connection)",
    'Deploy the graph Worker',
    'Deploy the site Worker',
    'Smoke test the live site',
    'Write the deploy record to the run summary',
  ]);
  assert.doesNotMatch(text, /indexnow\.mjs|INDEXNOW_KEY|wrangler\.production\.toml|--environment production|https:\/\/morocco\.islam\.museum/);
  // Any branch may be deployed to UAT, and only main holds the published version: the check "addresses" needs it.
  assert.equal(steps.find((s) => s.name === 'Fetch the published version').run.trim(), 'git fetch --no-tags --depth=1 origin main:refs/remotes/origin/main');
  // The only secrets that UAT sets are the four of its own graph Worker.
  assert.deepEqual([...text.matchAll(/wrangler secret (.*)$/gm)].map((m) => m[1]), [`bulk --config ${ENVIRONMENTS.uat.graphConfig}`]);
  assert.deepEqual(deploysIn(text), [`npx wrangler deploy --config ${ENVIRONMENTS.uat.graphConfig}`, `npx wrangler deploy --config ${ENVIRONMENTS.uat.config}`]);
  assert.match(steps.find((s) => s.name === 'Smoke test the live site').run.trim(), EVERY_PART);
  assert.match(text, /args=\(--environment uat --dist dist --max-writes "\$MAX_WRITES"\)/);
  assert.match(text, /args=\(--origin https:\/\/uat-morocco\.islam\.museum --robots noindex --dist dist --wait-seconds 600\)/);
  assert.match(text, /publish-media\.mjs --environment uat --require-complete/);
  assert.match(text, /publish-tiles\.mjs --environment uat --require-complete/);
  assert.match(text, /\n        run: node tools\/deploy\/hidden-media\.mjs --environment uat --dist dist --min-pages 4000\n/);
});

test('deploy.yml never names UAT, and each workflow has its own queue', () => {
  assert.doesNotMatch(WORKFLOWS['deploy.yml'], /wrangler\.uat\.toml|--environment uat|uat-morocco/);
  assert.match(WORKFLOWS['deploy.yml'], /group: deploy-production\n/);
  assert.match(WORKFLOWS['deploy-uat.yml'], /group: deploy-uat\n/);
  assert.match(WORKFLOWS['media.yml'], /group: media-\$\{\{ inputs\.environment \}\}\n/);
});

test('every workflow that writes to a bucket first asks whether the cleanup of islam.museum spares the folder', () => {
  for (const file of ['deploy.yml', 'deploy-preview.yml', 'deploy-uat.yml', 'media.yml']) {
    const steps = stepsOf(WORKFLOWS[file]);
    const asks = steps.findIndex((s) => s.name === 'Check that the cleanup of islam.museum spares the folder of the museum');
    assert.equal(steps[asks]?.run.trim(), 'node tools/deploy/protected-folder.mjs', file);
    assert.ok(asks < steps.findIndex((s) => /secrets\./.test(s.text)), `${file}: before the first step with a secret`);
    assert.doesNotMatch(steps[asks].text, /secrets\.|if:/);
  }
});

test('media.yml: the inputs, the guard for production, and the two tools', () => {
  const text = WORKFLOWS['media.yml'];
  const head = headOf(text);
  assert.match(head, /      environment:\n        description: .*\n        type: choice\n        options:\n          - uat\n          - production\n        default: uat/);
  assert.match(head, /      plan_only:\n        description: .*\n        type: boolean\n        default: false/);
  assert.match(head, /      max_writes:\n        description: .*\n        type: string\n        default: "20000"/);
  const steps = stepsOf(text);
  assert.deepEqual(steps.map((s) => s.name), [
    'Only the repository owner or an admin may start this workflow; production only from main',
    'Check out the commit',
    'Set up Node',
    'Install the development dependencies',
    'Fetch the published version',
    'Run the checks of the records and the sources',
    'Run the tests',
    'Check that the cleanup of islam.museum spares the folder of the museum',
    'Upload the land under the atlas (or print the plan)',
    'Upload the media that the bucket does not hold (or print the plan)',
  ]);
  assert.match(steps[0].run, /production\)\n\s+if \[ "\$REF" != "refs\/heads\/main" \]; then\n\s+echo "::error::Media for production are uploaded only from main[^\n]*\n\s+exit 1/);
  // Any other word than the two environments stops the run in the first step.
  assert.match(steps[0].run, /\*\)\n\s+echo "::error::The environment is production or uat[^\n]*\n\s+exit 1/);
  // The checks of the records run before the first upload, and nothing lets the run go on after one that failed.
  const checks = steps.find((s) => s.name === 'Run the checks of the records and the sources');
  assert.equal(checks.run.trim(), 'npm run check:data');
  assert.doesNotMatch(text, /continue-on-error/);
  const land = steps.at(-2).run;
  assert.match(land, /args=\(--environment "\$ENVIRONMENT" --list derived\/tiles\/tiles\.json --max-writes "\$MAX_WRITES"\)/);
  assert.match(steps.at(-2).text, /\n          MAX_WRITES: \$\{\{ inputs\.max_writes \}\}\n/);
  assert.match(land, /if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+node tools\/deploy\/publish-tiles\.mjs "\$\{args\[@\]\}"\n?$/);
  const upload = steps.at(-1).run;
  assert.match(upload, /args=\(--environment "\$ENVIRONMENT" --index derived\/media --max-writes "\$MAX_WRITES"\)/);
  assert.match(upload, /if \[ "\$PLAN_ONLY" = "true" \]; then args\+=\(--plan-only\); fi\n\s+node tools\/deploy\/publish-media\.mjs "\$\{args\[@\]\}"\n?$/);
  // The media workflow needs no Cloudflare API token: it only writes objects.
  assert.doesNotMatch(text, /CLOUDFLARE_API_TOKEN|MOROCCO_INDEXNOW_KEY|wrangler/);
});

// ---------------------------------------------------------------------------------------------------------------
// The production preview (decision D78): the founder's way to see the museum on its own host while it is being built.
// It must never open the museum to search engines, and it must stay the production deploy in everything else, so
// the test holds the whole difference between the two files, line by line. A new line in either file that the other
// lacks makes this test fail until it is written down here with its reason.

/** The lines of a workflow that are not comments and not empty, without the indent. */
const linesOf = (text) => text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
/** The lines of `a` that `b` lacks, each as often as it is missing. The caller sorts: the order says nothing. */
function missing(a, b) {
  const left = new Map();
  for (const line of b) left.set(line, (left.get(line) ?? 0) + 1);
  const out = [];
  for (const line of a) {
    if (left.get(line)) left.set(line, left.get(line) - 1);
    else out.push(line);
  }
  return out;
}

test('deploy-preview.yml is deploy.yml with three differences, and no fourth', () => {
  const production = linesOf(WORKFLOWS['deploy.yml']);
  const preview = linesOf(WORKFLOWS['deploy-preview.yml']);
  assert.deepEqual(missing(production, preview).sort(), [
    'name: Deploy production',
    // A closed museum announces nothing.
    'announce_all:',
    'description: "Tell IndexNow of every page. For the deploy after one whose smoke test failed"',
    'type: boolean',
    'default: false',
    'name: Build, publish and deploy production',
    // 1. The launch check does not stop a preview.
    '- name: Run the launch check',
    'continue-on-error: ${{ inputs.plan_only }}',
    'run: npm run check:launch',
    'ANNOUNCE_ALL: ${{ inputs.announce_all }}',
    'if [ "$ANNOUNCE_ALL" = "true" ]; then args+=(--announce-all); fi',
    // 3. No IndexNow key is set.
    "- name: Set the site Worker's secret (the IndexNow key)",
    'if: ${{ !inputs.plan_only }}',
    'env:',
    'CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}',
    'CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}',
    'INDEXNOW_KEY: ${{ secrets.MOROCCO_INDEXNOW_KEY }}',
    'set -euo pipefail',
    'if [ -z "$INDEXNOW_KEY" ]; then',
    'echo "::warning::The secret MOROCCO_INDEXNOW_KEY is not set. The Worker gets no IndexNow key, and search engines are not told of changes."',
    'exit 0',
    'fi',
    "node -e 'process.stdout.write(JSON.stringify({ INDEXNOW_KEY: process.env.INDEXNOW_KEY }))' \\",
    '| npx wrangler secret bulk --config workers/site/wrangler.production.toml',
    'npx wrangler deploy --dry-run --outdir "$RUNNER_TEMP/bundle-site" --config workers/site/wrangler.production.toml',
    // 2. The Worker that is deployed is closed, and the smoke test expects it closed.
    'run: npx wrangler deploy --config workers/site/wrangler.production.toml',
    'env:',
    'INDEXNOW_KEY: ${{ secrets.MOROCCO_INDEXNOW_KEY }}',
    'args=(--origin https://morocco.islam.museum --robots allow --dist dist --wait-seconds 600)',
    'echo "- Environment: production (https://morocco.islam.museum)"',
    // 3. No page is announced.
    '- name: Tell IndexNow which pages changed',
    'if: ${{ !inputs.plan_only }}',
    'env:',
    'INDEXNOW_KEY: ${{ secrets.MOROCCO_INDEXNOW_KEY }}',
    'run: node tools/deploy/indexnow.mjs --paths "$RUNNER_TEMP/changed-pages.txt"',
  ].sort());
  // The steps of the preview stand in the order of the production deploy: the list above ignores order, this does not.
  const names = (file) => stepsOf(WORKFLOWS[file]).map((s) => s.name);
  assert.deepEqual(names('deploy-preview.yml'), names('deploy.yml')
    .filter((name) => !["Set the site Worker's secret (the IndexNow key)", 'Tell IndexNow which pages changed'].includes(name))
    .map((name) => (name === 'Run the launch check' ? 'List what stands between the museum and its launch' : name)));
  // And each step that both have is the same text, but for the three lines that differ by design.
  const same = (text) => text.replace('wrangler.preview.toml', 'wrangler.production.toml').replace('--robots noindex', '--robots allow')
    .replace('production preview (https://morocco.islam.museum, closed to search engines)', 'production (https://morocco.islam.museum)');
  const strip = (text) => text.split('\n').filter((line) => !line.trim().startsWith('#') && !/INDEXNOW_KEY|ANNOUNCE_ALL|^\s*env:\s*$/.test(line)).join('\n').trim();
  for (const step of stepsOf(WORKFLOWS['deploy-preview.yml'])) {
    const twin = stepsOf(WORKFLOWS['deploy.yml']).find((s) => s.name === step.name);
    if (twin) assert.equal(strip(same(step.text)), strip(twin.text), step.name);
  }
  assert.deepEqual(missing(preview, production).sort(), [
    'name: Deploy production preview',
    'name: Build, publish and deploy the production preview',
    // (Its "run: |" takes the place of the one of the IndexNow step, so that line is in neither list.)
    '- name: List what stands between the museum and its launch',
    '{',
    "echo '### Open points before the launch'",
    'echo',
    'node tools/check/launch.ts --list',
    '} >> "$GITHUB_STEP_SUMMARY"',
    `npx wrangler deploy --dry-run --outdir "$RUNNER_TEMP/bundle-site" --config ${ENVIRONMENTS.production.previewConfig}`,
    `run: npx wrangler deploy --config ${ENVIRONMENTS.production.previewConfig}`,
    'args=(--origin https://morocco.islam.museum --robots noindex --dist dist --wait-seconds 600)',
    'echo "- Environment: production preview (https://morocco.islam.museum, closed to search engines)"',
  ].sort());
});

test('deploy-preview.yml: the museum stays closed to search engines, and nothing is announced', () => {
  const text = WORKFLOWS['deploy-preview.yml'];
  const code = linesOf(text).join('\n');
  assert.doesNotMatch(code, /indexnow|INDEXNOW|announce|--robots allow|check:launch/i);
  // The only site configuration it deploys is the closed one; the open one is deployed by deploy.yml alone.
  assert.doesNotMatch(code, /workers\/site\/wrangler\.production\.toml|wrangler\.uat\.toml|--environment uat|uat-morocco/);
  assert.deepEqual(deploysIn(text), [`npx wrangler deploy --config ${ENVIRONMENTS.production.graphConfig}`, `npx wrangler deploy --config ${ENVIRONMENTS.production.previewConfig}`]);
  assert.doesNotMatch(code, /wrangler deploy .*--var|--var\b/, 'a value given on the command line cannot be read in a file');
  assert.match(stepsOf(text).find((s) => s.name === 'Smoke test the live site').run.trim(), EVERY_PART);
  // A preview and a production deploy never run side by side: they write to the same folder and the same Worker.
  assert.match(text, /\nconcurrency:\n  group: deploy-production\n  cancel-in-progress: false\n/);
  // Only from main, like production.
  const first = stepsOf(text)[0];
  assert.match(first.name, /and only from main$/);
  assert.match(first.run, /if \[ "\$REF" != "refs\/heads\/main" \]; then\n\s+echo "::error::Production is deployed only from main[^\n]*\n\s+exit 1/);
  // And the open deploy still stops at the launch check: the preview did not loosen it.
  const launch = stepsOf(WORKFLOWS['deploy.yml']).find((s) => s.name === 'Run the launch check');
  assert.equal(launch.run.trim(), 'npm run check:launch');
  assert.doesNotMatch(WORKFLOWS['deploy.yml'], /preview/i);
});

// ---------------------------------------------------------------------------------------------------------------
// Every workflow of the repository

const EVERY = Object.fromEntries(readdirSync(new URL('../../.github/workflows/', import.meta.url)).filter((name) => /\.ya?ml$/.test(name)).sort().map((name) => [name, read(name)]));

test('the workflows of the repository: a new one is added here with a reason', () => {
  assert.deepEqual(Object.keys(EVERY), ['cloudflare-check.yml', 'deploy-preview.yml', 'deploy-uat.yml', 'deploy.yml', 'media.yml', 'neo4j-awake.yml', 'neo4j-check.yml', 'neo4j-sync.yml', 'validate.yml']);
});

test('every workflow that holds a secret is under the rule "by hand only, and the guard first"', () => {
  const withSecret = Object.keys(EVERY).filter((file) => /secrets\./.test(EVERY[file]));
  assert.deepEqual(Object.keys(BY_HAND).sort(), withSecret);
  assert.deepEqual(Object.keys(EVERY).filter((file) => !withSecret.includes(file)), ['validate.yml']);
  // The two that write to the graph database are in it: no timer starts a sync or a heartbeat.
  for (const file of ['neo4j-sync.yml', 'neo4j-awake.yml']) assert.ok(withSecret.includes(file), file);
  for (const file of withSecret) assert.equal(BY_HAND[file], EVERY[file], file);
});

for (const [file, text] of Object.entries(EVERY)) {
  test(`${file}: pinned actions, least permissions, a queue, a time limit, and no secret in a script`, () => {
    // Every action is one of the known ones, pinned to its commit.
    for (const [, action, ref, , version] of text.matchAll(/uses: (\S+?)@(\S+)( # (\S+))?/g)) assert.deepEqual([ref, version], ACTIONS[action], `${file}: ${action}`);
    assert.equal([...text.matchAll(/uses:/g)].length, [...text.matchAll(/uses: \S+@[0-9a-f]{40} # v/g)].length);
    assert.equal([...text.matchAll(/actions\/checkout@/g)].length, [...text.matchAll(/persist-credentials: false/g)].length);
    assert.match(headOf(text), /\npermissions:\n  contents: read\n/);
    assert.equal([...text.matchAll(/^\s*permissions:/gm)].length, 1);
    assert.match(headOf(text), /\nconcurrency:\n  group: \S+/);
    assert.equal([...text.matchAll(/^    runs-on:/gm)].length, [...text.matchAll(/^    timeout-minutes: \d+$/gm)].length);
    const jobs = text.slice(text.indexOf('\njobs:\n'));
    const secret = [...text.matchAll(/^(.*)\$\{\{\s*secrets\./gm)].map((m) => m[1]);
    // A secret stands only in the env of one step: no job and no workflow holds it for every step.
    for (const line of secret) assert.match(line, /^ {10}[A-Z0-9_]+: (https:\/\/)?$/, `${file}: ${line}`);
    assert.equal(secret.length, [...jobs.matchAll(/secrets(\.[A-Za-z_]|\s*\[)/g)].length, `${file}: a secret in an expression that is not a plain reference`);
    const scripts = jobs.split(/\n      - name: /).slice(1).map((chunk) => /\n        run: ([\s\S]*?)(?=\n\n|\n {0,8}\S|$)/.exec(chunk)?.[1] ?? '').join('\n');
    assert.doesNotMatch(scripts, /\$\{\{/, `${file}: an expression inside a script`);
    assert.doesNotMatch(scripts, /set -[a-z]*x|xtrace|printenv|declare -p|export -p/);
    // No package beside a secret but the ones of the lock file.
    assert.doesNotMatch(scripts, /pip install|npm (install|i)\b|npx (?!wrangler |playwright )|(curl|wget)[^\n]*\|\s*(ba|z)?sh/);
    // No secret is an argument of a command. `test`, `echo` and `printf` are parts of the shell.
    for (const line of scripts.split('\n').filter((l) => /\$\{?!?(CLOUDFLARE|R2_|AWS_|NEO4J|INDEXNOW)/.test(l))) {
      assert.match(line.trim(), /^(if (! )?\[|printf '|report "[^"]*" "\$\(ask "accounts\/|buckets=\$\(ask )/, `${file}: ${line.trim()}`);
    }
  });

  test(`${file}: a run that holds a secret is started by hand, and is for the owner or an admin`, () => {
    // The one workflow that starts by itself holds no secret and can start nothing by hand.
    if (!/secrets\./.test(text)) {
      assert.equal(file, 'validate.yml');
      return assert.doesNotMatch(text, /workflow_dispatch|workflow_call|schedule:|cron/);
    }
    assert.match(text, /\non:\n  workflow_dispatch:/);
    assert.doesNotMatch(text, /\n  schedule:/);
    const steps = stepsOf(text);
    assert.match(steps[0].name, /^Only the repository owner or an admin may start this workflow/);
    assert.doesNotMatch(steps[0].text, /secrets\./);
    assert.match(steps[0].run, /for who in "\$ACTOR" "\$TRIGGERING_ACTOR"; do\n\s+if ! allowed "\$who"; then\n\s+echo "::error::[^\n]*\n\s+exit 1/);
    // The question is asked in every run. No workflow skips it for a run that no person started.
    assert.doesNotMatch(steps[0].text, /\n\s*(if|continue-on-error):/);
  });
}

test('the guard of who may start a run is the same script in every workflow', () => {
  // The lines that decide, from the script of the first step: the same words everywhere.
  const decide = (text) => /allowed\(\) \{[\s\S]*?\n {10}done\n/.exec(stepsOf(text)[0].run)?.[0];
  const all = Object.entries(EVERY).filter(([, text]) => /secrets\./.test(text)).map(([file, text]) => [file, decide(text)]);
  assert.equal(all.length, 8);
  for (const [file, script] of all) assert.equal(script, all[0][1], file);
});

test('the check of the Cloudflare secrets only reads, and the token travels on standard input', () => {
  const text = EVERY['cloudflare-check.yml'];
  assert.doesNotMatch(text, /-X |--request|--data|-d '|PUT|POST|PATCH|DELETE|put-object|delete-object|wrangler/);
  assert.deepEqual([...text.matchAll(/\bcurl\b(?!,)[^\n]*/g)].map((m) => m[0]).filter((l) => !l.startsWith('curl as')), ['curl --config -']);
  assert.match(text, /printf 'silent\\nurl = "https:\/\/api\.cloudflare\.com\/client\/v4\/%s"\\nheader = "Authorization: Bearer %s"\\n' "\$1" "\$CLOUDFLARE_API_TOKEN" \| curl --config -\n/);
  // It lists only this museum's folder of the two buckets.
  assert.match(text, /aws s3api list-objects-v2 --bucket "\$bucket" --prefix morocco\/ --max-keys 1/);
});
