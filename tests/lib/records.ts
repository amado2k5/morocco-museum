// Tests that read the museum's own records wait for the records.
//
// A new museum has no records of some classes yet. A test that reads the records of such a class has nothing to
// read. It does not pass and it does not fail: it is skipped, and the report says why. The test keeps every
// assertion. It runs by itself as soon as the folder of the class holds a record.
// A test that reads what one source alone gives (the pictures of Wikimedia Commons, for example) waits for a
// record of that source in the same way.
// This is the only reason for which a test of the museum is skipped.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DATA } from '../../tools/ingest/lib/paths.ts';

/** The shards of a class, in order: the files of `data/<class>/` that hold records. None when the folder is missing. */
export function shardsOf(cls: string, dir: string = DATA): string[] {
  const folder = join(dir, cls);
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((f) => f.endsWith('.jsonl') && !f.startsWith('._')).sort().map((f) => join(folder, f));
}

/** True when the museum holds at least one record of the class. */
export function hasRecords(cls: string, dir: string = DATA): boolean {
  return shardsOf(cls, dir).some((f) => statSync(f).size > 0);
}

/**
 * The options of a test that reads the records of these classes. The test is skipped while none of the classes has
 * a record. Give one class where the test needs that class. Give several where the test reads whichever of them
 * is there.
 *
 *   test('no record gives a thing a size that it cannot have', waitFor('object'), () => { … });
 */
export function waitFor(...classes: string[]): { skip?: string } {
  if (!classes.length) throw new Error('waitFor needs the name of a class');
  if (classes.some((c) => hasRecords(c))) return {};
  return { skip: `the museum has no records of the class ${classes.join(', ')} yet` };
}

/**
 * The options of a test that reads the records which one source gives to a class: the files `<source>-<nn>.jsonl`
 * of the class. The test is skipped while the source has given no record.
 *
 *   test('no picture of Commons shows a file name as its caption', waitForSource('media', 'commons'), () => { … });
 */
export function waitForSource(cls: string, source: string, dir: string = DATA): { skip?: string } {
  const has = shardsOf(cls, dir).some((f) => new RegExp(`^${source}-[0-9]+\\.jsonl$`).test(f.slice(f.lastIndexOf('/') + 1)) && statSync(f).size > 0);
  return has ? {} : { skip: `the museum has no records of the class ${cls} from the source ${source} yet` };
}
