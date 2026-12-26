// Finds the files of hidden pictures in the work folder, for every source, and removes them when asked.
//   node tools/media/hidden-files.ts            lists the files, each with the reason, and changes nothing
//   node tools/media/hidden-files.ts --remove   removes them from `$MUSEUM_WORK/media/`
//
// A picture is hidden by the words of its title, by the record that it shows, or by a person who looked at it
// (schema/media-review/<source>.json). When that comes after the derivatives and the card were made, the files are still on the
// disk: no pack holds them, but the local server answers for every file of the folder, and the check `reviewed` fails. What is hidden
// is one list, `hiddenRule` in lib/withheld.ts: the upload and the list of the bucket (tools/deploy/hidden-media.mjs) read the same.
// This tool removes nothing else; `pack.ts --prune` removes every file that no record publishes, which is far more.
//
// The publisher of the media bucket never deletes: a file that was uploaded before its picture was hidden stays in the bucket. The
// keys that this tool prints are the keys to delete there by hand.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readHiddenRule } from '../deploy/lib/uploadable.ts';
import { WORK } from '../ingest/lib/paths.ts';

export type HiddenFile = { k: string; why: string };

/** The files below `dir` that belong to a hidden picture, by their keys. */
export function hiddenFiles(dir: string, why: (key: string) => string | undefined): HiddenFile[] {
  const out: HiddenFile[] = [];
  const walk = (at: string): void => {
    for (const e of readdirSync(join(dir, at), { withFileTypes: true })) {
      const k = at + e.name;
      if (e.isDirectory()) { walk(`${k}/`); continue; }
      const reason = e.isFile() ? why(k) : undefined;
      if (reason) out.push({ k, why: reason });
    }
  };
  if (existsSync(dir)) walk('');
  return out.sort((a, b) => (a.k < b.k ? -1 : 1));
}

/** Removes the files of the list, and no other. */
export function removeHidden(dir: string, files: HiddenFile[]): void {
  for (const f of files) rmSync(join(dir, f.k));
}

function main(): void {
  const args = process.argv.slice(2);
  const other = args.find((a) => a !== '--remove');
  if (other) throw new Error(`unknown argument "${other}"; the tool knows --remove`);
  const dir = join(WORK, 'media');
  const files = hiddenFiles(dir, readHiddenRule());
  for (const f of files) console.log(`${f.k}\t${f.why}`);
  if (args.length) removeHidden(dir, files);
  const sources = [...new Set(files.map((f) => f.k.replace(/^share\//, '').split('/')[0]))];
  console.log(`${files.length} files of hidden pictures ${args.length ? 'were removed from' : 'are in'} ${dir}${files.length ? ` (${sources.join(', ')})` : ''}${args.length || !files.length ? '' : '; --remove removes them'}`);
}

if (import.meta.main) main();
