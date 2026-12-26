// Reads the pixel size of every harvested picture into the probe index. Run it before the object ingest tools.
// A picture that is in the index already is not read again (the harvest writes a file once).
//
//   node tools/media/probe.ts [source …]        (the sources are the names of SOURCES in tools/media/lib/originals.ts)
//   node tools/media/probe.ts --only <base>     one picture, by its base (`commons/59703169`), without the rest of its source
import { appendFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { RAW } from '../ingest/lib/paths.ts';
import { originals, SOURCES } from './lib/originals.ts';
import { loadProbe, MEDIA_WORK, PROBE_FILE, type Probe } from './lib/probe.ts';

// Four lanes inside this one process. Each reads the header of a picture only, so the memory in use stays small.
const WORKERS = 4;
sharp.cache(false);
const args = process.argv.slice(2);
const at = args.indexOf('--only');
const only = at < 0 ? undefined : new Set((args[at + 1] ?? '').split(',').filter(Boolean));
if (only && !only.size) throw new Error('--only takes the bases of pictures, with commas between them');
if (only) args.splice(at, 2);
const wanted = only && !args.length ? [...new Set([...only].map((b) => b.slice(0, b.indexOf('/'))))] : args;
for (const w of wanted) if (!(SOURCES as readonly string[]).includes(w)) throw new Error(`Unknown source ${w}`);
mkdirSync(MEDIA_WORK, { recursive: true });
const known = loadProbe();
const todo = [...originals(wanted.length ? wanted : SOURCES)].filter((o) => !known.has(o.base) && (!only || only.has(o.base)));
console.log(`in the index ${known.size}, to read ${todo.length}`);
let done = 0;
let bad = 0;
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let o = todo.shift(); o; o = todo.shift()) {
    const file = join(RAW, o.path);
    const p: Probe = { ...o };
    try {
      p.bytes = statSync(file).size;
      const m = await sharp(file, { limitInputPixels: false }).metadata();
      const turned = (m.orientation ?? 1) >= 5;
      p.ow = turned ? m.height : m.width;
      p.oh = turned ? m.width : m.height;
      p.format = m.format;
      if (m.pages && m.pages > 1) p.pages = m.pages;
      if (!p.ow || !p.oh) p.err = 'no size in the header';
    } catch (e) { p.err = (e as Error).message.split('\n')[0].slice(0, 200); }
    if (p.err) bad++;
    appendFileSync(PROBE_FILE, JSON.stringify(p) + '\n');
    if (++done % 2000 === 0) console.log(`  ${done} read`);
  }
}));
console.log(`read ${done}, not pictures ${bad}`);
