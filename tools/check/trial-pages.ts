// Pages of the kinds that the museum has no record for yet: a road with its stops, a net of roads, a walk and its show, the
// show of a door, and a place in Western Sahara with the part "What to see". Their records are invented, on real places and
// with pictures that the museum shows. They are made in memory for the browser check and the tests, and never written to dist/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Out } from '../../site/lib/out.ts';
import type { R, Store } from '../../site/lib/store.ts';
import { parseStory, storyRecord } from '../../site/lib/story.ts';
import { doorPages, SHOW_FROM } from '../../site/templates/doors.ts';
import { recordPage } from '../../site/templates/record.ts';
import { storyPages } from '../../site/templates/story.ts';
import { ROOT } from '../ingest/lib/paths.ts';

export const TRIAL = '/trial';
const WALK_FILE = 'tests/fixtures/story/trial-walk.txt';
const DOOR = 'door/medina';
/** A province in Western Sahara. */
export const SAHARA = 'place/laayoune-province';

export function trialPages(store: Store): Map<string, string> {
  const pages = new Map<string, string>();
  const out = { page: (url: string, html: string) => { pages.set(TRIAL + url, html); } } as unknown as Out;
  const pictures = (store.byClass.get('object') ?? []).flatMap((r) => r.img?.slice(0, 1) ?? []).filter((id) => store.byId.get(id)?.file && !store.byId.get(id)!.flags?.length);
  const lent = (store.byClass.get('monument') ?? []).filter((r) => !r.below).slice(0, SHOW_FROM).map((r, i) => ({ ...r, img: [pictures[i % pictures.length]!] }) as R);
  if (!pictures.length || lent.length < SHOW_FROM) return pages;
  // Two sources, so that a stop can have two numbers beside each other.
  const src = [{ id: 'source/wikidata', loc: 'trial' }, { id: 'source/hcp-census-2024', loc: 'trial' }];
  const road = (id: string, more: Partial<R>) => {
    const r = { id, cls: 'route', kind: 'road', label: 'Trial road', url: `/${id}/`, src, rel: [], inb: [], ...more } as unknown as R;
    out.page(r.url, recordPage({ ...store, byClass: new Map([...store.byClass, ['route', [r]]]) } as Store, r).html);
  };
  road('route/trial-road', { stops: [...['fez', 'meknes', 'sale', 'marrakech'].map((x, i) => ({ id: `place/${x}`, s: i % 2 })), { t: 'A named point', geo: [30.4, -9.6], s: 0 }] });
  road('route/trial-net', { stretches: [
    { from: { t: 'Volubilis', id: 'place/volubilis' }, to: { t: 'Somewhere' }, km: [12.34, 5], cert: 'Conjectured', s: 0, line: [[[34.05, -5.55], [34.5, -5.7], [34.8, -5.9]]] },
    { from: { t: 'Somewhere' }, to: { t: 'Fes', id: 'place/fez' }, km: [70], s: 1, line: [[[34.8, -5.9], [35.3, -6], [35.77, -5.8]]] }] });
  // The walk of the tests, with the lead picture of each place, and a citation in the text and after the question.
  const text = readFileSync(join(ROOT, WALK_FILE), 'utf8').replace(/^:: picture .*\n/gm, '')
    .replace('the first stop.', 'the first stop.{cite:wikidata trial}{cite:hcp-census-2024 trial}').replace('see first?', 'see first?{cite:wikidata trial}');
  const story = parseStory(text, 'content/en/story/trial-walk.md', 'trial-walk');
  const rec = { ...storyRecord(story, () => true), cls: 'story', url: '/story/trial-walk/', inb: [] } as unknown as R;
  const first = story.parts[0]!.place!;
  storyPages({ ...store, byId: new Map([...store.byId, [rec.id, rec], [first, { ...store.byId.get(first)!, img: [pictures[0]!] }]]), stories: new Map([['trial-walk', story]]), texts: [] } as unknown as Store, out);
  doorPages({ ...store, inDoor: new Map([[DOOR, lent]]), texts: [] } as Store, { page: (url: string, html: string) => { if (url === `/${DOOR}/show/`) out.page(url, html); } } as unknown as Out);
  const place = store.byId.get(SAHARA)!;
  const sights = lent.map((r) => ({ ...r, within: [SAHARA], geo: place.geo }) as R);
  out.page(place.url, recordPage({ ...store, byClass: new Map([...store.byClass, ['monument', sights]]) } as Store, place).html);
  return pages;
}
