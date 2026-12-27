// Whether the published version of the museum (the branch `main` of the repository) has a record with an id. An id that it has is
// permanent; one that a tool gave a moment ago, and that no version has, can still be given up.
import { spawnSync } from 'node:child_process';
import { ROOT } from './paths.ts';

/** `base` is the published version. Where git cannot answer, the id counts as published: that is the careful side. */
export function wasPublished(id: string, base = process.env.MUSEUM_BASE_REF || 'origin/main'): boolean {
  const cls = id.slice(0, id.indexOf('/'));
  const got = spawnSync('git', ['grep', '-q', '-F', `"${id}"`, base, '--', `data/${cls}`], { cwd: ROOT });
  return got.status !== 1;
}
