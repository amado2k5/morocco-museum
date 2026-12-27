// The parts of a door and its show, the stops and the stretches of a road, and the page and the show of a walk (decision
// D74). The museum has no road, no walk and no door with three pictures yet: those here are invented, on real places.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import type { Out } from '../site/lib/out.ts';
import { Notes } from '../site/lib/prose.ts';
import { load, type R, type Store } from '../site/lib/store.ts';
import { parseStory, storyRecord } from '../site/lib/story.ts';
import { doorPages, linkedParts, SHOW_FROM, wordSection } from '../site/templates/doors.ts';
import { recordPage } from '../site/templates/record.ts';
import { roadSection } from '../site/templates/route.ts';
import { slideCount, storyPages } from '../site/templates/story.ts';

const store = load();
const at = (id: string) => store.byId.get(id)!;
const withPages = (run: (out: Out) => void): Map<string, string> => { const m = new Map<string, string>(); run({ page: (u: string, x: string) => m.set(u, x) } as unknown as Out); return m; };
/** A picture that the museum shows, lent to records that have none. */
const PICTURE = store.byId.get(store.byClass.get('object')!.find((r) => r.img?.length && store.byId.get(r.img[0]!)?.file && !store.byId.get(r.img[0]!)?.flags?.length)!.img![0]!)!;
const doors = (s: Store) => withPages((out) => { doorPages(s, out); });
const slides = (html: string) => html.match(/ data-slide>/g)?.length;
const road = (more: Partial<R>): R => ({ id: 'route/trial', cls: 'route', kind: 'road', label: 'Trial road', url: '/route/trial/', src: [{ id: 'source/wikidata', loc: 'trial' }], rel: [], inb: [], ...more }) as unknown as R;

test('the page of a door has one dot for each example with a position, and the word with its language, script and source', () => {
  const pages = doors(store);
  for (const d of store.doors) {
    const html = pages.get(`/${d.id}/`)!;
    const placed = (store.inDoor.get(d.id) ?? []).filter((r) => r.geo && !r.flags?.includes('doubtful-position')).length;
    assert.equal(html.match(/<circle class="pm-tag"/g)?.length ?? 0, placed, d.id);
    assert.equal(html.includes('id="h-word"'), Boolean(at(d.id).names?.length), d.id);
    if (d.ar_source) {
      const rec = at(d.id);
      assert.deepEqual(rec.src[rec.names![0]!.s!], d.ar_source);
      assert.ok(html.includes(d.ar_source.loc), d.id);
    }
    assert.equal(pages.has(`/${d.id}/show/`), html.includes('/show/"'));
  }
  assert.match(String(wordSection(at('door/mellah'), new Notes())), /<bdi lang="ar" dir="rtl">[^<]+<\/bdi> <span class="meta">Arabic, Arabic letters<\/span><sup class="cite">/);
});

test('the people, the objects and the works of a door are those that a record joins to an example', () => {
  const medina = store.inDoor.get('door/medina')![0]!;
  const example = { ...medina, inb: [['depicts', 'object/a-jewish-bride-in-tangier'], ['lived_in', 'person/abu-inan-faris'], ['located_in', 'monument/dar-al-magana']] } as unknown as R;
  const html = String(linkedParts(store, [example]));
  assert.match(html, /People <span class="count">1<[\s\S]*abu-inan-faris[\s\S]*Objects <span class="count">1<[\s\S]*a-jewish-bride-in-tangier/);
  assert.doesNotMatch(html, /dar-al-magana|In the library/);
  assert.equal(String(linkedParts(store, [])), '');
});

test('a door with three examples with a picture has a show with a slide for each; one with fewer has none', () => {
  const pictured = store.byClass.get('monument')!.filter((r) => !r.below).slice(0, SHOW_FROM).map((r) => ({ ...r, img: [PICTURE.id] }) as R);
  const trial = (list: R[]) => doors({ ...store, inDoor: new Map([['door/medina', list]]) } as Store);
  const show = trial(pictured).get('/door/medina/show/')!;
  assert.equal(slides(show), Number(/data-slides="(\d+)"/.exec(show)![1]));
  for (const r of pictured) assert.match(show, new RegExp(`<h2 id="h-s-\\d"><a href="${r.url}">`));
  assert.equal(trial(pictured.slice(1)).has('/door/medina/show/'), false);
});

test('the stops of a road stand in their order with the distance to the next, and straight lines join them', () => {
  const r = road({ stops: [{ id: 'place/fez', s: 0 }, { id: 'place/meknes', s: 0 }, { t: 'A named point', geo: [33.9, -6.5], s: 0 }] });
  const html = recordPage({ ...store, byClass: new Map([...store.byClass, ['route', [r]]]) } as Store, r).html;
  assert.match(html, /The stops of this road <span class="count">3<[\s\S]*<ol class="road-stops"><li><a href="\/place\/fez\/">Fez<\/a><sup[\s\S]*51 km to the next stop, as the crow flies[\s\S]*A named point/);
  assert.equal(html.match(/<polyline/g)?.length, 1);
  assert.match(html, /they do not show where the road ran/);
});

test('a stop without a position breaks the line, and has no distance', () => {
  const html = String(roadSection(store, road({ stops: [{ id: 'place/fez' }, { id: 'place/meknes' }, { t: 'Nobody knows where' }, { id: 'place/sale' }] }), new Notes()));
  assert.equal(html.match(/class="leg"/g)?.length, 1);
  assert.equal(html.match(/<polyline/g)?.length, 1);
  assert.match(html, /stops that have a position/);
  assert.doesNotMatch(html, /between the stops\./);
  assert.throws(() => roadSection(store, road({ stops: [{ id: 'place/not-there' }] }), new Notes()), /no record place\/not-there/);
  assert.equal(String(roadSection(store, road({}), new Notes())), '');
});

test('the stretches of a net of roads are rows: the ends as words, the lengths, the word of the source, and the lines', () => {
  const html = String(roadSection(store, road({ stretches: [
    { from: { t: 'Volubilis', id: 'place/volubilis' }, to: { t: 'Somewhere' }, km: [12.34, 5], cert: 'Conjectured', s: 0, line: [[[34, -5.5], [34.1, -5.6], [34.2, -5.6]], [[34.3, -5.7], [34.4, -5.8]]] },
    { from: { t: 'Somewhere' }, to: { t: 'Fes', id: 'place/fez' }, s: 0 }] }), new Notes()));
  assert.match(html, /<td>1<\/td><td><a href="\/place\/volubilis\/">Volubilis<\/a><\/td><td>Somewhere<\/td><td>12\.3 km \+ 5 km<\/td><td>Conjectured<sup/);
  assert.match(html, /<a href="\/place\/fez\/">Fez<\/a> \(Fes\)/);
  assert.equal(html.match(/<polyline/g)?.length, 2);
  // The map names the ends with a record, as the source writes them, and no number hides a line.
  assert.match(html, /<text class="pm-name"[^>]*>Volubilis<\/text>/);
  assert.match(html, /<text class="pm-name"[^>]*>Fes<\/text>/);
  assert.doesNotMatch(html, /pm-no|Somewhere<\/text>/);
});

test('a walk shows at each stop the picture of its place, the text and the question, and ends with what you saw', () => {
  // The trial names pictures that are invented; without them each stop takes the lead picture of its record.
  const text = readFileSync(resolve(import.meta.dirname, 'fixtures/story/trial-walk.txt'), 'utf8').replace(/^:: picture .*\n/gm, '');
  const story = parseStory(text, join('content/en/story', 'trial-walk.md'), 'trial-walk');
  const rec = { ...storyRecord(story, () => true), cls: 'story', url: '/story/trial-walk/', inb: [] } as unknown as R;
  const s = { ...store, byId: new Map([...store.byId, [rec.id, rec], ['monument/al-attarine-madrasa', { ...at('monument/al-attarine-madrasa'), img: [PICTURE.id] }]]), stories: new Map([['trial-walk', story]]), texts: [] } as unknown as Store;
  const pages = withPages((out) => { storyPages(s, out); });
  const page = pages.get('/story/trial-walk/')!;
  const show = pages.get('/story/trial-walk/show/')!;
  const lead = PICTURE.file!.base;
  for (const html of [page, show]) {
    assert.ok(html.includes(`/media/${lead}-`), 'the lead picture of the first stop');
    assert.match(html, /<div class="ask"><p class="k">A question<\/p>\s*<p>What do you see first\?<\/p>\s*<\/div>/);
    assert.match(html, /What you saw[\s\S]*<ol class="stops">(?:<li value="\d">[\s\S]*?<\/li>){4}<\/ol><figure class="pm pm-many">/);
  }
  assert.equal(slides(show), slideCount(s, story));
});

test('a stop whose record has a doubtful position has no point: no distance, no mark, no line to it', () => {
  const fez = { ...at('place/fez'), flags: ['doubtful-position'] } as R;
  const s = { ...store, byId: new Map([...store.byId, ['place/fez', fez]]) } as Store;
  const stops = [{ id: 'place/meknes' }, { id: 'place/fez' }, { id: 'place/sale' }];
  const html = String(roadSection(s, road({ stops }), new Notes()));
  assert.doesNotMatch(html, /class="leg"|<polyline/);
  assert.match(html, /stops that have a position/);
  assert.equal(String(roadSection(store, road({ stops }), new Notes())).match(/class="leg"/g)?.length, 2);
  // A position that the road itself gives counts.
  assert.equal(String(roadSection(s, road({ stops: [stops[0]!, { ...stops[1]!, geo: [34, -5] }, stops[2]!] }), new Notes())).match(/class="leg"/g)?.length, 2);
});

test('a record that a source joins to an example with a doubt stands with the doubt, unless another statement has none', () => {
  const [a, b] = store.inDoor.get('door/medina')!;
  const joined = (r: R, inb: unknown[]) => ({ ...r, rel: [], inb }) as unknown as R;
  const doubt = ['lived_in', 'person/abu-inan-faris', { cert: 'Uncertain' }];
  assert.match(String(linkedParts(store, [joined(a!, [doubt])])), /abu-inan-faris[\s\S]*Uncertain/);
  assert.doesNotMatch(String(linkedParts(store, [joined(a!, [doubt]), joined(b!, [['lived_in', 'person/abu-inan-faris']])])), /Uncertain/);
  assert.doesNotMatch(String(linkedParts(store, [joined(a!, [['lived_in', 'person/abu-inan-faris'], doubt])])), /Uncertain/);
});
