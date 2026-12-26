// The least number of nodes that the sync workflow accepts (MIN_NODES of .github/workflows/neo4j-sync.yml). It guards the
// database against a checkout that lost its records, so it follows the measured graph and nobody types it from memory:
// 80 percent of the nodes of today's projection, rounded down to a thousand, and never below 1,000 (decision D77).
//
//   npm run graph:min-nodes      prints the number. The launch check compares it with the value of the workflow.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../ingest/lib/paths.ts';
import { projectData } from './project.ts';

export const WORKFLOW = '.github/workflows/neo4j-sync.yml';
/** A floor of 0 would let a database be emptied: the value is never smaller. */
export const LEAST = 1000;
export const minNodesFor = (nodes: number): number => Math.max(LEAST, Math.floor((nodes * 80) / 100 / 1000) * 1000);
/** The value that stands in the workflow. */
export const workflowMinNodes = (text = readFileSync(join(ROOT, WORKFLOW), 'utf8')): number => Number(/^\s*MIN_NODES: '(\d+)'$/m.exec(text)?.[1]);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(minNodesFor(projectData().nodes.length));
