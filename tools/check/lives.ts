// People who are tied to each other, or to an event, and who did not live at that time. A father who died before the
// birth of his child by more than a year, a wife born after the death of her husband, a pupil born after his teacher had died, a
// general who fell before the war began: one of the statements of the source is wrong. The weaker one is left out by a row of
// schema/record-fixes.json (`leftOut`), with the reason. Dates that are known to the year are compared to the year.
//
// Many people of the early ages have only a rough date, and there a second rule looks: two people with a tie are widely apart when
// more than 60 years lie between the longest lives that their dates allow. A source can make one person of two who share a name,
// and then a man stands among the brothers of a girl who lived 150 years after him, and every statement has its source.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { otherYears } from '../ingest/lib/rule.ts';
import type { DateV, Rec } from '../ingest/lib/types.ts';
import { editionYear } from '../../site/lib/edition.ts';
import { ROOT, type Check, type Problem } from './lib.ts';

type Life = Pick<Rec, 'id' | 'start' | 'end'>;
const SHARP = new Set(['day', 'month', 'year']);
const year = (d: DateV | undefined): number | undefined => (d && SHARP.has(d.p ?? 'year') ? d.y : undefined);

/** Ties between people who must have met, and the years that a rough date can be wrong. */
const MET = new Set(['child_of', 'sibling_of', 'spouse_of', 'student_of']);
const SLACK: Record<string, number> = { millennium: 500, century: 50, decade: 5, circa: 15 };
const APART = 60;

/** The first and the last year in which a person can have lived; 80 years stand for the end that is not known. */
export function longestLife({ start, end }: Pick<Life, 'start' | 'end'>): [number, number] | undefined {
  const slack = (d: DateV): number => SLACK[d.p ?? ''] ?? 0;
  if (!start && !end) return undefined;
  return [start ? start.y - slack(start) : end!.y - slack(end!) - 80, end ? end.y + slack(end) : start!.y + slack(start!) + 80];
}

/** Why two records cannot have the tie, or nothing. `a` has the relation, `b` is its target. */
export function notAtOneTime(pred: string, a: Life, b: Life): string | undefined {
  const [born, died, from, to] = [year(a.start), year(a.end), year(b.start), year(b.end)];
  const after = (x: number | undefined, y: number | undefined, by = 0) => x !== undefined && y !== undefined && x > y + by;
  if (pred === 'child_of' && after(born, to, 1)) return `was born in ${born}, and the parent died in ${to}`;
  if (pred === 'spouse_of' || pred === 'student_of') {
    if (after(born, to)) return `was born in ${born}, and the other died in ${to}`;
    if (after(from, died)) return `died in ${died}, and the other was born in ${from}`;
  }
  if (pred === 'participated_in' || pred === 'died_in') {
    if (!b.id.startsWith('event/')) return undefined;
    if (after(born, to ?? from)) return `was born in ${born}, after the event (${to ?? from})`;
    if (after(from, died)) return `died in ${died}, before the event (${from})`;
  }
  const [x, y] = [longestLife(a), longestLife(b)];
  if (MET.has(pred) && x && y) {
    const gap = Math.max(x[0] - y[1], y[0] - x[1]);
    if (gap > APART) return `and the other lived at least ${gap} years apart`;
  }
  return undefined;
}

/**
 * Why the years of a rule or an office cannot be, against the life of the person: or nothing. A person does not rule
 * before the birth or after the death. Where the source has a second value for the birth or the death, the date
 * carries it in its note, and that value counts too: "died 1361, the source also gives 1362" allows a rule to 1362.
 */
export function ruleOutsideLife(r: Pick<Rec, 'start' | 'end' | 'rel'>): string | undefined {
  const [born, died] = [year(r.start), year(r.end)];
  const first = born === undefined ? undefined : Math.min(born, ...otherYears(r.start?.note));
  const last = died === undefined ? undefined : Math.max(died, ...otherYears(r.end?.note));
  for (const [pred, to, q] of r.rel ?? []) {
    const [a, b] = [q?.from, q?.to].map((v) => (typeof v === 'number' ? v : undefined));
    if (a === undefined && b === undefined) continue;
    if (last !== undefined && (a ?? b)! > last) return `${pred} ${to} begins in ${a ?? b}, after the death (${died})`;
    if (last !== undefined && b !== undefined && b > last) return `${pred} ${to} ends in ${b}, after the death (${died})`;
    if (first !== undefined && (a ?? b)! < first) return `${pred} ${to} begins in ${a ?? b}, before the birth (${born})`;
  }
  return undefined;
}

/** A thing that a person founded or ordered, and that began after the person had died. */
const MADE_BY = new Set(['founded_by', 'commissioned_by']);
export function madeAfterDeath(pred: string, thing: Pick<Rec, 'start'>, maker: Life): string | undefined {
  const [began, died] = [year(thing.start), year(maker.end)];
  return MADE_BY.has(pred) && began !== undefined && died !== undefined && began > died ? `begins in ${began}, and ${maker.id} died in ${died}` : undefined;
}

/** A birth, a death or a grave in a building that was begun after the person had died. Older graves are moved into a cemetery, so it proves nothing. */
const IN_BUILDING = new Set(['born_in', 'died_in', 'buried_in']);
export function beforeItWasBuilt(pred: string, who: Life, building: Pick<Rec, 'id' | 'kind' | 'start'>): string | undefined {
  const [began, died] = [year(building.start), year(who.end)];
  return IN_BUILDING.has(pred) && building.id.startsWith('monument/') && building.kind !== 'cemetery' && began !== undefined && died !== undefined && began > died ? `died in ${died}, and ${building.id} begins in ${began}` : undefined;
}

/** One man is not the brother of a father and of his child. `rels` gives the links of a person by the id. */
export function siblingOfTwoAges(rec: Pick<Rec, 'id' | 'rel'>, rels: (id: string) => Rec['rel']): string | undefined {
  const siblings = (rec.rel ?? []).filter((x) => x[0] === 'sibling_of').map((x) => x[1]);
  for (const s of siblings) {
    const parent = (rels(s) ?? []).find((x) => x[0] === 'child_of' && siblings.includes(x[1]));
    if (parent) return `is a sibling of ${parent[1]} and of ${s}, the child of ${parent[1]}`;
  }
  return undefined;
}

/** Words of a trial or of an arrest: the page of a living person tells of an office, a work, sport or the arts (docs/editorial/frames.md, frame 7). */
const TRIAL = /\b(?:arrest(?:ed)?|sentenced?|convicted|imprison(?:ed|ment)|jailed|detained|on trial|charged with|royal pardon)\b/i;
/** The words in the text of a person of whom no death is known and who was born less than 100 years before `now`. */
export function trialOfTheLiving(rec: Pick<Rec, 'start' | 'end' | 'desc' | 'x'>, now: number): string | undefined {
  if (rec.end || !rec.start || rec.start.y < now - 100) return undefined;
  return TRIAL.exec(`${rec.desc ?? ''} ${String(rec.x?.summary ?? '')}`)?.[0];
}

export const livesCheck: Check = {
  name: 'lives',
  about: 'people who are tied to each other or to an event lived at one time, no rule lies outside the life of the ruler, nobody founded a thing after death, and no text tells of the trial of a living person',
  run() {
    const problems: Problem[] = [];
    const life = new Map<string, Life>();
    const people: { file: string; line: number; rec: Rec }[] = [];
    for (const cls of ['event', 'person']) {
      const dir = join(ROOT, 'data', cls);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).sort()) {
        if (!f.endsWith('.jsonl')) continue;
        readFileSync(join(dir, f), 'utf8').split('\n').forEach((text, i) => {
          if (!text) return;
          const rec = JSON.parse(text) as Rec;
          life.set(rec.id, { id: rec.id, start: rec.start, end: rec.end });
          if (cls === 'person') people.push({ file: `data/${cls}/${f}`, line: i + 1, rec });
        });
      }
    }
    const built = new Map<string, Pick<Rec, 'id' | 'kind' | 'start'>>();
    const relOf = new Map(people.map((p) => [p.rec.id, p.rec.rel]));
    const now = editionYear();
    for (const cls of ['monument', 'state', 'work', 'group']) {
      const dir = join(ROOT, 'data', cls);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) readFileSync(join(dir, f), 'utf8').split('\n').forEach((text, i) => {
        if (!text) return;
        const rec = JSON.parse(text) as Rec;
        if (cls === 'monument') built.set(rec.id, { id: rec.id, kind: rec.kind, start: rec.start });
        for (const [pred, to] of rec.rel ?? []) {
          const maker = life.get(to);
          const why = maker && madeAfterDeath(pred, rec, maker);
          if (why) problems.push({ file: `data/${cls}/${f}`, line: i + 1, message: `${rec.id} ${pred} ${to}: ${rec.label} ${why}` });
        }
      });
    }
    for (const { file, line, rec } of people) {
      const two = siblingOfTwoAges(rec, (id) => relOf.get(id));
      if (two) problems.push({ file, line, message: `${rec.id} ${two}` });
      const trial = trialOfTheLiving(rec, now);
      if (trial) problems.push({ file, line, message: `${rec.id}: the text of a living person has the words of a trial ("${trial}")` });
      for (const [pred, to] of rec.rel ?? []) {
        const other = life.get(to);
        const building = built.get(to);
        const why = other ? notAtOneTime(pred, rec, other) : building && beforeItWasBuilt(pred, rec, building);
        if (why) problems.push({ file, line, message: `${rec.id} ${pred} ${to}: ${rec.label} ${why}` });
      }
      const outside = ruleOutsideLife(rec);
      if (outside) problems.push({ file, line, message: `${rec.id}: ${outside}` });
    }
    return problems;
  },
};
