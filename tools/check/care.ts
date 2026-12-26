// check:care. A page that tells of painful history says so before its account (docs/editorial/frames.md, frame 4). An
// account that holds a trigger word of schema/voice.json (the list "care") needs the flag `care` on its record, with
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

/** The trigger words of an account whose record has not the flag. Words in quotation marks and in a view count too: the page tells of them. */
export function triggerProblems(file: string, source: string, rec: Cared | undefined): Problem[] {
  if (rec && hasCare(rec)) return [];
  return wordHits(shownText(source), CARE).map((h) => ({ file, line: h.line, message: `"${h.found}" asks for the care notice, and ${rec ? 'the record has not the flag "care"' : 'the page has no record that could carry the flag "care"'}; the kind is "${h.entry.kind}"` }));
}

/** Where the line `care:` of an account and the kinds of its record are not the same. The order does not count. */
export function agreeProblems(file: string, source: string, rec: Cared | undefined): Problem[] {
  let told: string[];
  try { told = careOfFront(splitFront(source, file, ['care']).fields, file); }
  catch (err) { return [{ file, message: (err as Error).message }]; }
  const held = rec && hasCare(rec) && Array.isArray(rec.x?.care) ? rec.x.care as string[] : [];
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

export const careCheck: Check = {
  name: 'care',
  about: 'an account of painful history has the flag `care`, with the kinds that its front part names; the page says so before the account and has no preview card',
  run(): Problem[] {
    const recs = new Map<string, Cared>();
    for (const r of allRecords()) if (r.flags?.length || r.x?.care !== undefined || existsSync(join(ROOT, 'content', 'en', `${r.id}.md`))) recs.set(r.id, { flags: r.flags, x: r.x });
    const problems: Problem[] = [];
    for (const file of trackedFiles().filter(isAccount)) {
      const id = file.slice('content/en/'.length, -3);
      const source = readFileSync(join(ROOT, file), 'utf8');
      if (id.startsWith('story/')) {
        try { const s = parseStory(source, file, id.slice(6)); recs.set(id, s.care.length ? { flags: ['care'], x: { care: s.care } } : {}); }
        catch (err) { problems.push({ file, message: (err as Error).message }); continue; }
      } else problems.push(...agreeProblems(file, source, recs.get(id)));
      problems.push(...triggerProblems(file, source, recs.get(id)));
    }
    const dist = join(ROOT, 'dist');
    const built = existsSync(dist);
    let n = 0;
    for (const [id, r] of recs) {
      for (const message of careFaults(r)) problems.push({ file: id, message: `the record ${message}` });
      if (!hasCare(r)) continue;
      n++;
      const page = join(dist, id, 'index.html');
      if (built && existsSync(page)) problems.push(...carePageProblems(`${id}/`, readFileSync(page, 'utf8'), Array.isArray(r.x?.care) ? r.x.care as string[] : []));
    }
    careCheck.note = `${n} record(s) with the flag${built ? '' : '; the site is not built, so no page was read'}`;
    return problems;
  },
};
