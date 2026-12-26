// check:care. A page that tells of painful history says so before its account (docs/editorial/frames.md, frame 4). An
// account or a card (*.views.json) that holds a trigger word of schema/voice.json (the list "care") needs the flag `care` on its record, with the kind of that word among
// the kinds in `x.care`; a story names them in its front part ("care: violence, famine"). The front part of an account
// of a record names them too, and the two lists must be the same: the writer of the text and the record that carries the
// notice cannot part in silence. Where the site is built, the
// check also reads the page of every flagged record: the notice stands before the account, and there is no preview card
// of a picture. Without a build it says so in its note, and `npm run check:built` reads the pages.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { careFaults, careOfFront, CARE_KINDS, hasCare } from '../../site/lib/care.ts';
import { splitFront } from '../../site/lib/prose.ts';
import { parseStory } from '../../site/lib/story.ts';
import { t } from '../../site/lib/strings.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { ROOT, trackedFiles, type Check, type Problem } from './lib.ts';
import { CARE, isAccount, shownText, wordHits } from './voice.ts';

type Cared = Pick<Rec, 'flags' | 'x'>;

const kindsOf = (rec: Cared | undefined): string[] => (rec && hasCare(rec) && Array.isArray(rec.x?.care) ? rec.x.care as string[] : []);

/** The trigger words of a kind that the record has not, whatever other kinds it has. Words in quotation marks and in a view count too: the page tells of them. */
export function triggerProblems(file: string, source: string, rec: Cared | undefined): Problem[] {
  const held = kindsOf(rec);
  return wordHits(shownText(source), CARE).filter((h) => !held.includes(h.entry.kind)).map((h) => ({ file, line: h.line, message: `"${h.found}" asks for the care notice, and ${rec ? (held.length ? `the record has the flag "care" for ${held.join(', ')} alone` : 'the record has not the flag "care"') : 'the page has no record that could carry the flag "care"'}; the kind is "${h.entry.kind}"` }));
}

/** The trigger words of the cards of a page (<slug>.views.json), read as the account is: every text of the file, with its line. */
export function viewTriggerProblems(file: string, source: string, rec: Cared | undefined): Problem[] {
  const texts: string[] = [];
  try { JSON.parse(source, (_, v: unknown) => { if (typeof v === 'string') texts.push(v); return v; }); }
  catch (err) { return [{ file, message: `is not JSON (${(err as Error).message})` }]; }
  return [...new Set(texts)].flatMap((text) => {
    const at = source.indexOf(JSON.stringify(text));
    const line = at < 0 ? 1 : source.slice(0, at).split('\n').length;
    return triggerProblems(file, text, rec).map((p) => ({ ...p, line }));
  });
}

/** Where the line `care:` of an account and the kinds of its record are not the same. The order does not count. */
export function agreeProblems(file: string, source: string, rec: Cared | undefined): Problem[] {
  let told: string[];
  try { told = careOfFront(splitFront(source, file, ['care']).fields, file); }
  catch (err) { return [{ file, message: (err as Error).message }]; }
  const held = kindsOf(rec);
  return [
    ...told.filter((k) => !held.includes(k)).map((k) => ({ file, message: `the front part says "care: ${k}", and the record has not this kind; a row of schema/record-fixes.json (care) gives it` })),
    ...held.filter((k) => !told.includes(k)).map((k) => ({ file, message: `the record has the care notice of the kind "${k}", and the front part of its account does not say "care: ${k}"` })),
  ];
}

/** The problems of the built page of a record with the flag. */
export function carePageProblems(address: string, html: string, kinds: string[]): Problem[] {
  const file = `dist/${address}index.html`;
  const problems: Problem[] = [];
  const account = html.search(/<section class="account"|<div class="story-intro"/);
  for (const k of kinds.filter((x) => CARE_KINDS.includes(x))) {
    const at = html.indexOf(`<p>${t(`care.${k}`)}</p>`);
    if (at < 0) problems.push({ file, message: `the record has the flag "care" of the kind "${k}", and its page does not say so` });
    else if (account >= 0 && at > account) problems.push({ file, message: `the care notice of the kind "${k}" stands after the account` });
  }
  if (/<meta property="og:image" content="[^"]*\/media\/share\//.test(html)) problems.push({ file, message: 'the record has the flag "care", and its page has the preview card of a picture' });
  return problems;
}

/** What the check reads: the files, their texts, the records, and the built page of a record. */
export type World = { files: string[]; read: (file: string) => string; records: Iterable<Cared & { id: string }>; built: boolean; page: (id: string) => string | undefined };

const VIEWS = /^content\/en\/(?!pages\/)(.+)\.views\.json$/;

function museum(): World {
  const dist = join(ROOT, 'dist');
  const page = (id: string) => { const f = join(dist, id, 'index.html'); return existsSync(f) ? readFileSync(f, 'utf8') : undefined; };
  return { files: trackedFiles(), read: (f) => readFileSync(join(ROOT, f), 'utf8'), records: allRecords(), built: existsSync(dist), page };
}

/** The whole check over one world: the museum, or the invented one of the tests. */
export function careProblems(world: World): { problems: Problem[]; note: string } {
  const accounts = world.files.filter(isAccount);
  const cards = world.files.filter((f) => VIEWS.test(f));
  const told = new Set([...accounts.map((f) => f.slice('content/en/'.length, -3)), ...cards.map((f) => VIEWS.exec(f)![1]!)]);
  const recs = new Map<string, Cared>();
  for (const r of world.records) if (r.flags?.length || r.x?.care !== undefined || told.has(r.id)) recs.set(r.id, { flags: r.flags, x: r.x });
  const problems: Problem[] = [];
  for (const file of accounts) {
    const id = file.slice('content/en/'.length, -3);
    const source = world.read(file);
    if (id.startsWith('story/')) {
      try { const s = parseStory(source, file, id.slice(6)); recs.set(id, s.care.length ? { flags: ['care'], x: { care: s.care } } : {}); }
      catch (err) { problems.push({ file, message: (err as Error).message }); continue; }
    } else problems.push(...agreeProblems(file, source, recs.get(id)));
    problems.push(...triggerProblems(file, source, recs.get(id)));
  }
  // After the accounts: a story has its kinds from its front part.
  for (const file of cards) problems.push(...viewTriggerProblems(file, world.read(file), recs.get(VIEWS.exec(file)![1]!)));
  let n = 0;
  for (const [id, r] of recs) {
    for (const message of careFaults(r)) problems.push({ file: id, message: `the record ${message}` });
    if (!hasCare(r)) continue;
    n++;
    const html = world.page(id);
    if (html !== undefined) problems.push(...carePageProblems(`${id}/`, html, kindsOf(r)));
  }
  return { problems, note: `${n} record(s) with the flag${world.built ? '' : '; the site is not built, so no page was read'}` };
}

export const careCheck: Check = {
  name: 'care',
  about: 'an account of painful history has the flag `care`, with the kinds that its front part names and its words ask for; the page says so before the account and has no preview card',
  run(): Problem[] {
    const { problems, note } = careProblems(museum());
    careCheck.note = note;
    return problems;
  },
};
