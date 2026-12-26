// What an object is an example of. A museum can hold many pieces of one kind of thing, and one page explains that
// thing. An object leads to that page when a sure word of its own museum says what it is: the word in its title.
// A word with a doubt makes no link, and no more does a thing that is only made in the style of it.
//
// The table has one subject so far. A subject is added when this museum has a page that explains the thing and
// objects that are examples of it.
import type { Rec, Rel } from './types.ts';

export const SUBJECTS = {
  tiraz: 'topic/tiraz',
} as const;

const DOUBT = /uncertain|\?|probably|possibly|perhaps|imitation|\bor\b/i;

type Thing = Pick<Rec, 'kind' | 'label' | 'names' | 'desc' | 'facts' | 'start' | 'end'>;

/** The subjects that an object is an example of, or made of. */
export function exampleOf(r: Thing): [predicate: 'example_of' | 'made_of', topic: string][] {
  const out: ['example_of' | 'made_of', string][] = [];
  const title = [r.label, ...(r.names ?? []).map((n) => n.t), ...(r.facts ?? []).filter((f) => f.k === 'object name').map((f) => String(f.v))].join(' | ');
  const sure = !DOUBT.test(r.label);
  if (sure && r.kind === 'textile' && /\btiraz\b(?![- ]style)/i.test(title)) out.push(['example_of', SUBJECTS.tiraz]);
  return out;
}

/** The edges of an object to its subjects, for those that have a record. */
export function exampleEdges(r: Thing, has: (id: string) => boolean): Rel[] {
  return exampleOf(r).filter(([, id]) => has(id)).map(([p, id]) => [p, id, { s: 0, by: 'text' }]);
}
