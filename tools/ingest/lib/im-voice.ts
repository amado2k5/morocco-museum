// What the check `voice` would say about the texts of islam.museum if they were the museum's own (order 02, section 7).
// It is a report for the founder: it fails nothing and changes no text. The check itself never reads these texts, because in them
// islam.museum speaks and not this museum.
import { NEVER, ownVoice, wordHits } from '../../check/voice.ts';
import { sentences } from './sentence.ts';
import type { Rec } from './types.ts';

export type Refused = { id: string; url?: string; sentence: string; words: { found: string; instead?: string }[] };

/** The text as a reader sees it: no citation, and of a link only its words. */
const shown = (text: string): string => text.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1').replace(/\[\[([^\]]*)\]\]/g, '$1').replace(/\s*\{cite:[^{}]*\}/g, '');

/** The sentences of the records with `own: "im"` that hold a word of schema/voice.json (`never`), with the words. The words of time count too. */
export function voiceOfIm(recs: Iterable<Pick<Rec, 'id' | 'own' | 'desc' | 'x' | 'src'>>): Refused[] {
  const out: Refused[] = [];
  for (const r of recs) {
    if (r.own !== 'im') continue;
    // The summary is the whole text; the line of the record is a cut of it.
    const text = typeof r.x?.summary === 'string' ? r.x.summary : r.desc;
    if (!text) continue;
    const list = sentences(shown(text));
    // One sentence on a line, so that a hit has the number of its sentence, and a quotation that holds two sentences stays one.
    const by = new Map<number, Refused['words']>();
    for (const h of wordHits(ownVoice(list.join('\n')), NEVER)) {
      const words = by.get(h.line - 1) ?? by.set(h.line - 1, []).get(h.line - 1)!;
      if (!words.some((w) => w.found === h.found)) words.push({ found: h.found, ...(h.entry.instead ? { instead: h.entry.instead } : {}) });
    }
    for (const [i, words] of [...by].sort((a, b) => a[0] - b[0])) out.push({ id: r.id, ...(r.src?.[0]?.url ? { url: r.src[0].url } : {}), sentence: list[i]!, words });
  }
  return out;
}

/** The report as lines: a head with the counts, then each sentence with its words. */
export function voiceReport(recs: Pick<Rec, 'id' | 'own' | 'desc' | 'x' | 'src'>[]): string[] {
  const all = recs.filter((r) => r.own === 'im').length, got = voiceOfIm(recs);
  return [
    `voice: of the ${all} records of islam.museum, ${new Set(got.map((x) => x.id)).size} have ${got.length} sentence(s) that the museum would not write in its own voice. No text is changed.`,
    ...got.flatMap((x) => [`  ${x.id}  ${x.url ?? ''}`.trimEnd(), `    ${x.sentence}`, `    ${x.words.map((w) => `"${w.found}"${w.instead ? ` (the museum writes: ${w.instead})` : ''}`).join('; ')}`]),
  ];
}
