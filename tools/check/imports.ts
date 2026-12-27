// check:imports (decision D75). The museum takes a file of the harvest only through a live line of the manifests, and
// data/_imports/ says which lines each tool took. This check needs no drive. It fails when a record names a file that no
// list holds, when a list holds a file that the tool may not take, and when schema/imports.json contradicts itself.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { linksIn, MAIL, importsFile, noManifestFor, readImports, rowOf, TAKEN_KEYS, type Imports, type Link, type Taken } from '../ingest/lib/imports.ts';
import { allRecords, classFolders } from '../ingest/lib/jsonl.ts';
import { addressLicence, latestPrintYear, lineLicence, normaliseLicence } from '../ingest/lib/licence.ts';
import { DATA } from '../ingest/lib/paths.ts';
import type { Problem } from './lib.ts';
import { ROOT, type Check } from './lib.ts';

const NAME = 'schema/imports.json';

/** The faults of schema/imports.json itself. */
export function importsFileProblems(f: Imports): string[] {
  const out: string[] = [];
  for (const s of f.order) if (!f.steps[s]) out.push(`the order names the step ${s}, which is not in "steps"`);
  for (const [s, step] of Object.entries(f.steps)) {
    if (!f.order.includes(s)) out.push(`the step ${s} is not in the order`);
    if (!step.run.length && !step.waits) out.push(`the step ${s} has no command and names no work order that brings one`);
    for (const c of step.run) {
      const script = c.split(' ').find((w) => w.startsWith('tools/'));
      if (!script || !existsSync(join(ROOT, script))) out.push(`the step ${s} runs "${c}", which is no tool of this repository`);
    }
  }
  for (const [tool, step] of Object.entries(f.tools)) {
    if (!f.steps[step]?.run.some((c) => new RegExp(`/${tool}\\.(?:ts|py)\\b`).test(c))) out.push(`the step ${step} does not run the tool ${tool}`);
  }
  const seen = new Set<string>();
  for (const r of f.rows) {
    if ([r.tool, r.waits, r.settled].filter(Boolean).length !== 1) out.push(`the row ${r.path} must have a tool, or what it waits for, or why it is settled, and only one of them`);
    if (r.tool && !f.tools[r.tool]) out.push(`the row ${r.path} names the tool ${r.tool}, which is not in "tools"`);
    if (seen.has(r.path)) out.push(`the path ${r.path} has two rows`);
    seen.add(r.path);
  }
  for (const [path, tools, why] of f.noManifest) if (!tools?.length || !why?.trim()) out.push(`${path} in "noManifest" names no tool or no reason`);
  if (!noManifestFor(f.bookIndex, f.noManifest)) out.push(`the book index ${f.bookIndex} has no manifest line, and "noManifest" does not name it`);
  return out;
}

/** The faults of the lists: a line that is not in the form, or a file that the tool may not take. */
export function listProblems(lists: Map<string, Taken[]>, f: Imports): Problem[] {
  const out: Problem[] = [];
  for (const [tool, taken] of lists) {
    const file = `data/_imports/${tool}.jsonl`;
    if (!f.tools[tool]) { out.push({ file, message: `${NAME} names no tool ${tool}` }); continue; }
    taken.forEach((t, i) => {
      const at = (message: string) => out.push({ file, line: i + 1, message });
      if (Object.keys(t).join() !== TAKEN_KEYS || [t.l, t.c, t.s].some((x) => typeof x !== 'string') || !t.p || !/^[0-9a-f]{16}$/.test(t.h) || (t.t !== '' && Number.isNaN(Date.parse(t.t)))) at('is not {"p": path, "h": 16 signs of the sha256, "l": licence, "c": class, "s": status, "t": time}');
      if ((t.l ?? '').search(MAIL) >= 0) at('holds an e-mail address: `takenOf` takes it out');
      if (i && !(taken[i - 1]!.p < t.p)) at(`${t.p} is not in the order of the paths, or stands twice`);
      const row = rowOf(t.p ?? '', f.rows);
      if (row?.settled) at(`${t.p} is of a source that the museum does not take: ${row.settled}`);
      else if (row?.tool !== tool) at(`${NAME} does not give ${t.p} to the tool ${tool}`);
    });
  }
  return out;
}

/** The files and folders of the harvest that a record names: the volumes of a source, its other scans, the file of a document. */
export function pathsOf(rec: { x?: unknown }): string[] {
  const x = rec.x as { vols?: { f?: string }[]; other?: unknown } | undefined;
  const found = [...(x?.vols ?? []).map((v) => v.f)];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) { if (k === 'f' && typeof w === 'string') found.push(w); else walk(w); }
  };
  walk(x?.other);
  return found.filter((f): f is string => typeof f === 'string' && f !== '');
}

type Named = { id: string; x?: unknown; src?: { id: string; loc?: string }[]; prov?: { by: string } };
/**
 * The records that stand on a file which no list holds: a file that the record names, the file or folder of the source that
 * it names (`origins`), or the file with the sha256 that it gives. A folder is held when a file in it is. The records of
 * islam.museum come from its Git repository and have no line.
 */
export function recordProblems(recs: Iterable<Named>, lists: Map<string, Taken[]>, f: Imports): string[] {
  const hashes = new Set([...lists.values()].flat().map((t) => t.h));
  const held = new Set<string>();
  // One form of the letters for both: the file system of a Mac writes an accent as a sign of its own.
  for (const t of [...lists.values()].flat()) for (let p = t.p.normalize('NFC'); p.includes('/'); p = p.slice(0, p.lastIndexOf('/'))) held.add(p);
  const out: string[] = [];
  for (const r of recs) {
    for (const path of pathsOf(r)) {
      if (!held.has(path.normalize('NFC').replace(/\/$/, '')) && !noManifestFor(path, f.noManifest)) out.push(`${r.id} names ${path}, which is in no list of data/_imports/`);
    }
    if (r.prov?.by === 'islam.museum') continue;
    for (const s of r.src ?? []) {
      const form = f.origins?.[s.id];
      if (!form) continue;
      const path = (s.loc ? form.replaceAll('{loc}', s.loc) : form.replace(/\{loc\}.*$/, '')).replace(/\/$/, '');
      if (!held.has(path.normalize('NFC'))) out.push(`${r.id} stands on ${s.id}${s.loc ? ` ${s.loc}` : ''}, and no list of data/_imports/ holds ${path}`);
    }
    const sha = (r.x as { sha256?: unknown } | undefined)?.sha256;
    if (typeof sha === 'string' && !hashes.has(sha.slice(0, 16))) out.push(`${r.id} was made from a file with the sha256 ${sha.slice(0, 16)}…, which is in no list of data/_imports/`);
  }
  return out;
}

/** Files that say something of the catalogue and not of the book: the licence of their data is not the one of the book. */
const CATALOGUE = /_marcxml\.xml$/;

/** The lines of the lists that a source record stands on: the files that it names, and the folders of its items. */
export function linesOfRecord(rec: { x?: unknown }, byFolder: Map<string, Taken[]>): Taken[] {
  const x = rec.x as { ia?: unknown; aco?: unknown } | undefined;
  const ids = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((s): s is string => typeof s === 'string' && s !== '');
  const at = [...pathsOf(rec), ...ids(x?.ia).map((i) => `books-public-domain/archive-org/${i}`), ...ids(x?.aco).map((i) => `books-public-domain/aco/${i}`)];
  return [...new Set(at.flatMap((p) => byFolder.get(p.normalize('NFC').replace(/\/$/, '')) ?? []))].filter((t) => !CATALOGUE.test(t.p));
}

/** Every line under its own path and under each folder above it. */
export function foldersOf(lists: Map<string, Taken[]>): Map<string, Taken[]> {
  const out = new Map<string, Taken[]>();
  for (const t of [...lists.values()].flat()) {
    for (let p = t.p.normalize('NFC'); p.includes('/'); p = p.slice(0, p.lastIndexOf('/'))) { const l = out.get(p); if (l) l.push(t); else out.set(p, [t]); }
  }
  return out;
}

/** The records whose class allows copying while the licence of a manifest line that they stand on does not. */
export function licenceProblems(recs: Iterable<{ id: string; lic?: string; x?: unknown; start?: { y?: number; p?: string; note?: string }; end?: { y?: number; p?: string; note?: string } }>, lists: Map<string, Taken[]>, classes: Record<string, { copy: boolean }>): string[] {
  const byFolder = foldersOf(lists);
  const out: string[] = [];
  for (const r of recs) {
    if (!r.lic || !classes[r.lic]?.copy) continue;
    const bad = linesOfRecord(r, byFolder).map((t) => ({ t, says: lineLicence({ license: t.l, license_class: t.c }, classes, latestPrintYear(r)) })).find(({ says }) => !says.copy);
    if (bad) out.push(`${r.id} has the class ${r.lic}, which allows copying, and the manifest line of ${bad.t.p} is ${bad.says.cls}: "${(bad.t.l ?? '').slice(0, 160)}"`);
  }
  return out;
}

type Picture = { id: string; lic?: string; x?: unknown; facts?: { k: string; v?: unknown }[] };
/** The version that the record gives to its licence, in the fact "licence" ("CC BY-SA 2.0"). */
const versionOf = (r: Picture): string | undefined => {
  const says = r.facts?.find((f) => f.k === 'licence')?.v;
  return typeof says === 'string' ? normaliseLicence(says).version : undefined;
};
/** Two statements of one licence agree in its version when one of them gives none. */
const otherVersion = (r: Picture, v?: string): boolean => Boolean(v && versionOf(r) && v !== versionOf(r));
const named = (cls: string, v?: string): string => (v ? `${cls} ${v}` : cls);

/**
 * The pictures whose manifest line does not allow copying, or names another class or another version than the record. The line is found by
 * the sha256 of the file. A link of derived/pictures/ and an `img` of a record lead to such a record, so none of them passes either.
 */
export function pictureLineProblems(recs: Iterable<Picture>, lists: Map<string, Taken[]>, classes: Record<string, { copy: boolean; attribution?: boolean; share_alike?: boolean }>): string[] {
  const byHash = new Map<string, Taken[]>();
  for (const t of [...lists.values()].flat()) byHash.set(t.h, [...(byHash.get(t.h) ?? []), t]);
  return [...recs].flatMap((r) => {
    const sha = (r.x as { sha256?: unknown } | undefined)?.sha256;
    const lines = typeof sha === 'string' ? byHash.get(sha.slice(0, 16)) ?? [] : [];
    return lines.map((t) => ({ t, says: lineLicence({ license: t.l, license_class: t.c }, classes) })).filter(({ says }) => !says.copy || says.cls !== r.lic || otherVersion(r, says.version))
      .map(({ t, says }) => `${r.id} has the class ${named(r.lic ?? '', versionOf(r))}, and the manifest line of ${t.p} is ${named(says.cls, says.version)}: "${t.l.slice(0, 160)}"`);
  });
}

/** The pictures of Commons that carry the address of a licence which is not open, not known, or of another class or version than the record says. */
export function pictureAddressProblems(recs: Iterable<Picture>): string[] {
  return [...recs].flatMap((r) => {
    const url = (r.x as { licence_url?: unknown } | undefined)?.licence_url;
    if (!r.id.startsWith('media/commons-') || url === undefined || url === '') return [];
    const { cls, copy, version } = addressLicence(url);
    return copy && cls === r.lic && !otherVersion(r, version) ? [] : [`${r.id} has the class ${named(r.lic ?? '', versionOf(r))}, and the address of its licence is ${named(cls, version)}: "${String(url).slice(0, 160)}"`];
  });
}

/**
 * The records whose class allows copying and that stand on no line of the manifests, so that nobody can say where the class
 * comes from. A record stands on the files and items that it names, on the sha256 of its picture, or, when it names none, on
 * the file or folder of a source (`origins`). A file that schema/imports.json settles with a reason passes. A record that
 * `records` of that file links or settles is held by `linkProblems`. The records of islam.museum come from its Git repository and have no line.
 */
export function noLineProblems(recs: Iterable<Named & { lic?: string }>, lists: Map<string, Taken[]>, f: Imports, classes: Record<string, { copy: boolean }>): string[] {
  const byFolder = foldersOf(lists);
  const hashes = new Set([...lists.values()].flat().map((t) => t.h));
  const out: string[] = [];
  for (const r of recs) {
    if (!r.lic || !classes[r.lic]?.copy || r.prov?.by === 'islam.museum' || f.records?.[r.id]) continue;
    const say = (what: string) => out.push(`${r.id} has the class ${r.lic}, which allows copying, and ${what}. Give the file its line, or settle its path with a reason in ${NAME}`);
    const x = r.x as { sha256?: unknown; ia?: unknown; aco?: unknown } | undefined;
    const items = (['ia', 'aco'] as const).flatMap((k) => (Array.isArray(x?.[k]) ? x[k] : [x?.[k]]).filter((i) => typeof i === 'string' && i !== '').map((i) => ({ x: { [k]: i }, name: `the item ${i}` })));
    const files = pathsOf(r).filter((p) => !noManifestFor(p, f.noManifest)).map((p) => ({ x: { vols: [{ f: p }] }, name: p }));
    if (r.id.startsWith('media/') || typeof x?.sha256 === 'string') {
      if (typeof x?.sha256 !== 'string' || !hashes.has(x.sha256.slice(0, 16))) say('no line of the manifests has the sha256 of its file');
    } else if (items.length || files.length) {
      const bare = [...items, ...files].filter((i) => !linesOfRecord(i, byFolder).length && !rowOf(i.name, f.rows)?.settled);
      if (bare.length) say(`no line of the manifests is known for ${bare.map((i) => i.name).join(', ')}`);
    } else {
      const paths = (r.src ?? []).flatMap((s) => (f.origins?.[s.id] ? [(s.loc ? f.origins[s.id]!.replaceAll('{loc}', s.loc) : f.origins[s.id]!.replace(/\{loc\}.*$/, '')).normalize('NFC')] : []));
      if (!paths.some((p) => byFolder.has(p.replace(/\/$/, '')))) say('it names no file, no item and no path of the harvest');
    }
  }
  return out;
}

/**
 * The faults of `records` of schema/imports.json: each record is there, describes one path or gives one reason, and has the
 * very class that the lines under its path have by the reader of the licences. The lines are those of the lists, or those
 * that the last plan saw (`links` of data/_imports/_state.json). `says` stands for lines that do not exist, and its sentence is
 * in the file that it names.
 */
export function linkProblems(recs: Iterable<{ id: string; lic?: string }>, lists: Map<string, Taken[]>, links: Record<string, Link>, f: Imports, classes: Record<string, { copy: boolean }>, text: (file: string) => string): string[] {
  const byFolder = foldersOf(lists);
  const lic = new Map([...recs].filter((r) => f.records?.[r.id]).map((r) => [r.id, r.lic]));
  const out: string[] = [];
  for (const [id, r] of Object.entries(f.records ?? {})) {
    const own = lic.get(id);
    if (!lic.has(id)) { out.push(`${id} has a link and is no record`); continue; }
    if (Boolean(r.path) === Boolean(r.settled?.trim())) { out.push(`${id} must have the path that it describes, or the reason why it has none, and only one of them`); continue; }
    const seen = links[id]?.path === r.path ? links[id]?.says ?? [] : [];
    const lines = r.path ? [...(byFolder.get(r.path.normalize('NFC').replace(/\/$/, '')) ?? []).map((t) => ({ l: t.l, c: t.c })), ...seen] : [];
    for (const [file, sentence] of r.says ?? []) if (!sentence.trim() || !text(file).includes(sentence)) out.push(`${id}: ${file} does not say "${sentence}"`);
    if (!lines.length && !r.says?.length) out.push(`${id}: no line under ${r.path} is known and no file states its licence; run \`npm run import:plan\` on the machine with the drive`);
    if (!lines.length && r.path && r.says?.length && !noManifestFor(r.path, f.noManifest)) out.push(`${id}: ${r.path} has no known line, and "noManifest" does not say why`);
    const wrong = new Map([...lines, ...(r.says ?? []).map(([, l]) => ({ l, c: undefined }))].map((s) => [s.l, lineLicence({ license: s.l, license_class: s.c }, classes).cls] as const).filter(([, cls]) => cls !== own));
    for (const [l, cls] of wrong) out.push(`${id} has the class ${own}, and what it stands on is ${cls}: "${l.slice(0, 200)}"`);
  }
  return out;
}

export const importsCheck: Check = {
  name: 'imports',
  about: 'every file of the harvest that a record of any class stands on was taken through a live line of the manifests (data/_imports/), no list holds a file of a source that the museum does not take, no source and no picture has a more open licence class than the manifest line of its file, and no record of a class that allows copying lacks a line',
  run(): Problem[] {
    const f = importsFile();
    const lists = readImports(join(DATA, '_imports'));
    const classes = (JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')) as { classes: Record<string, { copy: boolean }> }).classes;
    return [
      ...importsFileProblems(JSON.parse(readFileSync(join(ROOT, NAME), 'utf8')) as Imports).map((message) => ({ file: NAME, message })),
      ...Object.keys(f.tools).filter((t) => !lists.has(t)).map((t) => ({ file: `data/_imports/${t}.jsonl`, message: 'the list is missing: the tool has not run since decision D75' })),
      ...listProblems(lists, f),
      ...recordProblems(allRecords(classFolders()), lists, f).map((message) => ({ file: 'data/', message })),
      ...licenceProblems(allRecords(['source']), lists, classes).map((message) => ({ file: 'data/source', message })),
      ...pictureLineProblems(allRecords(['media']), lists, classes).map((message) => ({ file: 'data/media', message })),
      ...pictureAddressProblems(allRecords(['media'])).map((message) => ({ file: 'data/media', message })),
      ...linkProblems(allRecords(['source']), lists, linksIn(join(DATA, '_imports')), f, classes, (file) => (existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : '')).map((message) => ({ file: NAME, message })),
      ...noLineProblems(allRecords(classFolders()), lists, f, classes).map((message) => ({ file: 'data/', message })),
    ];
  },
};
