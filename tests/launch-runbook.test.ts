// Compare the instructions with the dispatch forms without running any workflow.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/ingest/lib/paths.ts';

test('the publication table names the workflows and every input of their dispatch forms', () => {
  const folder = join(ROOT, '.github', 'workflows');
  const forms = new Map<string, string[]>();
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.yml'))) {
    const yaml = readFileSync(join(folder, file), 'utf8');
    const name = yaml.match(/^name: (.+)$/m)?.[1];
    if (!name) continue;
    const inputs = yaml.match(/^    inputs:\n((?: {6}.*\n)+)/m)?.[1] ?? '';
    forms.set(name, [...inputs.matchAll(/^      ([a-z_]+):$/gm)].map((match) => match[1]!));
  }

  const guide = readFileSync(join(ROOT, 'docs/engineering/06-hosting-and-deploy.md'), 'utf8');
  const table = guide.split('### First publication')[1]?.split('### The shared allowance')[0] ?? '';
  const rows = [...table.matchAll(/^\| (\d+(?:, \d+)?) \| ([^|]+) \| ([^|]+) \|/gm)];
  assert.ok(rows.length, 'the publication table is missing');
  for (const [, step, workflow, fields] of rows) {
    const name = workflow!.trim();
    if (name.startsWith('(no workflow)')) continue;
    const expected = forms.get(name.split(',')[0]!);
    assert.ok(expected, `Step ${step}: unknown workflow ${name}`);
    const declared = [...fields!.matchAll(/`([a-z_]+)`/g)].map((match) => match[1]!);
    assert.deepEqual(declared.sort(), [...expected].sort(), `Step ${step}: ${name}`);
  }
});
