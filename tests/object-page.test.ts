// The page of an object and the record behind it: whose title it is, the date once, a picture that is held back, and
// no picture without a line of the review (decision D71). The first tests make their records; the last ones read the museum's.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MediaReview } from '../tools/ingest/lib/media-review.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';
import { ObjectRun, type ObjIn, type SourceDef } from '../tools/ingest/objects/lib.ts';
import { load } from '../site/lib/store.ts';
import { recordPage } from '../site/templates/record.ts';

const store = load();
const objects = store.byClass.get('object') ?? [];
const ready = objects.length > 0;

const DEF: SourceDef = { key: 'test', source: 'source/met-open-access', holder: 'holder/the-metropolitan-museum-of-art', by: 'ingest/objects-test', creditName: 'A museum' };
const thing: ObjIn = { sid: '1', url: 'https://example.org/1', name: 'Bowl', title: 'Bowl', dateText: '14th century', images: [{ base: 'test/1', licence: 'CC0 1.0' }] };

/** One object through the ingest, with a picture that is on the drive, and the review that the test gives. */
function ingest(lines: { id: string; shows: string; say: 'ok' | 'hide'; why?: string }[], o: ObjIn = thing): { object: Rec; media: Rec[]; notReviewed: number } {
  const review = new MediaReview({ 'test.json': { about: 'A test.', looked: [], flag: [], clear: [], drop: [], pictures: lines } });
  const run = new ObjectRun(DEF, review) as unknown as { probe: Map<string, unknown>; objects: Rec[]; media: Rec[]; stats: { pictures: { notReviewed: number } }; add(o: ObjIn): void };
  run.probe = new Map([['test/1', { ow: 1000, oh: 800 }]]);
  run.add(o);
  return { object: run.objects[0]!, media: run.media, notReviewed: run.stats.pictures.notReviewed };
}

test('a picture without a line of the review gets no record, and the run counts it', { skip: !ready }, () => {
  const r = ingest([]);
  assert.deepEqual([r.media.length, r.object.img, r.notReviewed], [0, undefined, 1]);
  const seen = ingest([{ id: 'media/test-1', shows: 'A bowl.', say: 'ok' }]);
  assert.deepEqual([seen.media.length, seen.object.img, seen.notReviewed], [1, ['media/test-1'], 0]);
});

test('a hidden picture leaves its reason on the object; the record says who gave the title', { skip: !ready }, () => {
  const r = ingest([{ id: 'media/test-1', shows: 'A bowl.', say: 'hide', why: 'writing not yet read' }]);
  assert.equal(r.media.length, 0);
  assert.deepEqual(r.object.x, { titled: 'dated', held_back: 'writing not yet read' });
  assert.equal(ingest([], { ...thing, title: 'Bowl with Two Birds' }).object.x?.titled, 'holder');
  assert.equal(ingest([], { ...thing, title: '' }).object.x?.titled, 'named');
});

const text = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const page = (html: string) => /<article[\s\S]*<\/article>/.exec(html)![0];

test('every object page says whose title it is, and why it has no picture', { skip: !ready }, () => {
  for (const r of objects) {
    const html = text(page(recordPage(store, r).html));
    assert.match(html, r.ext?.edh ? /This museum made the name, from the kind of the inscription/ : /Title as [^.]+ gives it(?:, with the (?:date|accession number) added)?\.|This museum wrote the English title\. The title that [^.]+ gives stands among the names\.|No title from [^:]+: this is its name for the kind of object\./, r.id);
    if (r.x?.held_back) assert.ok(html.includes('The museum holds back the picture of this object:'), r.id);
    else assert.ok(!html.includes('holds back'), r.id);
  }
});

test('the date of an object stands once at the head and once in the facts', { skip: !ready }, () => {
  // An Arabic word in the date stands in a mark of its own, so the spaces are not compared.
  const bare = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  const count = (s: string, w: string) => bare(s).split(bare(w)).length - 1;
  for (const r of objects) {
    const said = String(r.facts?.find((f) => f.k === 'date')?.v ?? '');
    if (!said) continue;
    const html = page(recordPage(store, r).html);
    // The number of the holder can hold a year of its own ("x1972-41").
    const number = String(r.facts?.find((f) => f.k === 'accession number')?.v ?? '');
    const head = text(/<header class="rec-head">[\s\S]*?<\/header>/.exec(html)![0]).replace(number, '');
    assert.equal(count(head, said), 1, `${r.id}: "${said}" at the head`);
    const facts = /<dl class="facts">[\s\S]*?<\/dl>/.exec(html)![0];
    assert.equal(count(facts, '<dt>Date</dt>'), 1, r.id);
    assert.ok(!/<dt>(?:From|Until|Dated)<\/dt>/.test(facts), `${r.id}: a second row of the date`);
  }
});

test('no tie says more than its holder: only an excavated thing is "found", and alternatives have no place of making', { skip: !ready }, () => {
  for (const r of objects) {
    const tie = String(r.tie);
    // Every row of the inscriptions is a find, and the source names the place or the country alone: then the tie has the country and no place.
    const placed = r.facts?.some((f) => f.k === 'found at' || f.k === 'ancient place');
    if (r.ext?.edh && !placed) {
      assert.match(tie, /^Found in Morocco(?:, as the source gives the country)?$/, r.id);
      assert.ok(!r.rel?.some((e) => e[0] === 'found_at'), r.id);
      continue;
    }
    const type = r.ext?.edh ? 'found' : String((r.x?.findspot as { type?: string } | undefined)?.type ?? '');
    if (/^Found/.test(tie)) assert.match(type, /found|excavated/i, r.id);
    for (const e of r.rel ?? []) if (e[0] === 'found_at') assert.match(type, /found|excavated/i, r.id);
    if (/ or /.test(tie)) assert.ok(!r.rel?.some((e) => e[0] === 'made_in' || e[0] === 'under_state'), r.id);
  }
});

test('the alternative text of a picture stands alone: it needs no other page', () => {
  const review = MediaReview.load();
  for (const id of review.lined()) {
    const { shows, say } = review.lineOf(id)!;
    assert.ok(!/another copy|(?:second|third) copy|the same |of two\b|imagination/i.test(shows), `${id}: ${shows}`);
    // A series that sorts people into types waits for an account, on a printed card as on a photograph.
    const of = objects.find((r) => r.ext?.met === id.replace('media/met-', ''));
    if (of && /natives in costume|types of nationalities|world.s smokers/i.test(of.label)) assert.equal(say, 'hide', id);
  }
});

test('the page of a holder shows no raw field', { skip: !ready }, () => {
  for (const r of store.byClass.get('holder') ?? []) assert.ok(!/isPublicDomain|=true/.test(recordPage(store, r).html), r.id);
});
