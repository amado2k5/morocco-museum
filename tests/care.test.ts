// The care notice and the check `care` (docs/editorial/frames.md, frame 4). The places are invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { CARE_KINDS, careFaults, careNotice } from '../site/lib/care.ts';
import { underCaution } from '../tools/media/lib/published.ts';
import type { Out } from '../site/lib/out.ts';
import type { R, Store } from '../site/lib/store.ts';
import { accountSection, Notes } from '../site/lib/prose.ts';
import { parseStory, storyRecord } from '../site/lib/story.ts';
import { recordPage } from '../site/templates/record.ts';
import { storyPages } from '../site/templates/story.ts';
import { agreeProblems, careCheck, carePageProblems, careProblems, triggerProblems, viewTriggerProblems, type World } from '../tools/check/care.ts';
import { flagProblems } from '../tools/check/records.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const FILE = 'content/en/event/the-siege-of-tarn.md';
const LINES: Record<string, string> = {
  violence: 'This page tells of violence against people.', slavery: 'This page tells of slavery.', famine: 'This page tells of a famine.',
  epidemic: 'This page tells of an epidemic.', earthquake: 'This page tells of an earthquake and its dead.',
};
const text = (x: unknown): string => (x === '' ? '' : (x as { s: string }).s);

test('each kind has its line, and a page can have more than one', () => {
  assert.deepEqual(CARE_KINDS, Object.keys(LINES));
  for (const k of CARE_KINDS) assert.match(text(careNotice({ flags: ['care'], x: { care: [k] } })), new RegExp(`<p>${LINES[k]}</p>`));
  assert.equal(text(careNotice({ flags: ['care'], x: { care: ['famine', 'violence'] } })).match(/<p>/g)?.length, 2);
  assert.equal(careNotice({ flags: ['contested'] }), '');
  assert.equal(careNotice(undefined), '');
});

test('the flag and its kinds stand together', () => {
  assert.deepEqual(careFaults({ flags: ['care'], x: { care: ['famine'] } }), []);
  assert.deepEqual(careFaults({}), []);
  assert.match(careFaults({ flags: ['care'] })[0]!, /no list of its kinds/);
  assert.match(careFaults({ flags: ['care'], x: { care: ['sadness'] } })[0]!, /unknown kind "sadness"/);
  assert.match(careFaults({ x: { care: ['famine'] } })[0]!, /without the flag/);
  assert.throws(() => careNotice({ flags: ['care'] }), /no list of its kinds/);
  const flags = JSON.parse(readFileSync(join(ROOT, 'schema', 'flags.json'), 'utf8')).flags;
  assert.deepEqual(flagProblems({ id: 'event/a', flags: ['care'] }, 'event', flags), []);
});

test('an account with a trigger word needs the flag', () => {
  const hits = (s: string, rec: { flags?: string[]; x?: Record<string, unknown> } | undefined = {}) => triggerProblems(FILE, s, rec);
  for (const s of ['A massacre.', 'Enslaved people.', 'The slavery of the time.', 'A slave.', 'Torture.', 'He was executed.', 'An execution.', 'The three were beheaded.', 'A famine.', 'The plague.', 'An epidemic.',
    'Poison gas.', 'A forced conversion.', 'A pogrom.', 'A mass grave.', 'The earthquake of 1770 killed 300 people.', 'About three hundred people died when the earthquake came.', 'An earthquake struck. It left 40 dead.']) assert.equal(hits(s).length, 1, s);
  assert.deepEqual(hits('An earthquake broke the wall in 1770. The well stayed.'), []);
  assert.deepEqual(hits('The well. {cite:the-plague p.3 "famine"} See [it](/event/the-famine/).'), [], 'a marker and an address are not the text');
  // The page tells of it, also in the words of another.
  assert.equal(hits('They called it a “massacre”.').length, 1);
  assert.deepEqual([hits('One.\n\nA famine.')[0]!.line, hits('A famine.')[0]!.file], [3, FILE]);
  assert.match(hits('A famine.')[0]!.message, /the kind is "famine"/);
  assert.deepEqual(hits('A famine.', { flags: ['care'], x: { care: ['famine'] } }), []);
  // Another kind on the record does not cover this one.
  assert.match(hits('A famine.', { flags: ['care'], x: { care: ['violence'] } })[0]!.message, /for violence alone; the kind is "famine"/);
  assert.deepEqual(hits('A massacre, a famine and slavery.', { flags: ['care'], x: { care: ['violence'] } }).length, 2);
  assert.match(triggerProblems(FILE, 'A famine.', undefined)[0]!.message, /has no record/);
});

test('each kind has its words, and their innocent senses ask for nothing', () => {
  const kinds = (s: string) => [...new Set(triggerProblems(FILE, s, {}).map((p) => /the kind is "(\w+)"/.exec(p.message)![1]!))];
  const asks: Record<string, string[]> = {
    violence: ['He was put to death.', 'The garrison was put to the sword.', 'Three men were hanged.', 'Women were raped.', 'Mustard gas.', 'All had accepted Islam, willingly or by force.', 'They were forced to convert.', 'By force he baptised them.'],
    slavery: ['The slavers of the coast.', 'The captives were sold at the port.', 'Friars ransomed the captives.'],
    famine: ['Starvation.', 'Many starved to death.', 'They died of hunger.', 'Disease and hunger killed many.'],
    epidemic: ['Disease and hunger killed many.', 'The great mortality of 5318.', 'The mortality of 1558.', 'Cholera came.', 'The Black Death.'],
    earthquake: ['The earthquake killed many.'],
  };
  assert.deepEqual(Object.keys(asks).sort(), [...CARE_KINDS].sort(), 'every kind of the list has words');
  for (const [kind, list] of Object.entries(asks)) for (const s of list) assert.ok(kinds(s).includes(kind), `${kind}: ${s}`);
  for (const s of ['The lamp hung over the gate.', 'The water rose by force of the current.', 'He took the gate by force.', 'He converted the mill, which had turned by hand; the door was opened by force.', 'She accepted the post.',
    'A captive balloon.', 'The captives went home.', 'The school was starved of funds.', 'A hunger for books.', 'A disease of the date palm.', 'The disease killed most of the palms.', 'The mortality of 12 in a hundred.', 'The mortality of 120 per thousand.',
    'A vaccine against typhus.', 'The smallpox vaccine.', 'The earthquake moved the wall.']) assert.deepEqual(kinds(s), [], s);
});

test('the cards of a page are read as its account is', () => {
  const file = 'content/en/event/the-siege-of-tarn.views.json';
  const source = JSON.stringify({ cards: [{ matter: 'What happened?', views: [{ label: 'The town', says: 'A wall.\nFamine came. {cite:the-plague p.3 "slavery"}' }] }] }, null, 2);
  const got = viewTriggerProblems(file, source, { flags: ['care'], x: { care: ['violence'] } });
  assert.deepEqual(got.map((p) => [p.file, p.line]), [[file, 8]]);
  assert.match(got[0]!.message, /the kind is "famine"/);
  assert.deepEqual(viewTriggerProblems(file, source, { flags: ['care'], x: { care: ['famine'] } }), []);
  assert.match(viewTriggerProblems(file, '{', {})[0]!.message, /is not JSON/);
});

const account = (care: string) => `---\nby: a model\nwritten: 2026-12-26\n${care}---\n\nThe town was held for a year.\n`;

test('the front part of an account and its record name the same kinds', () => {
  const rec = (...care: string[]) => (care.length ? { flags: ['care'], x: { care } } : {});
  const said = (care: string, r: { flags?: string[]; x?: Record<string, unknown> } | undefined) => agreeProblems(FILE, account(care), r).map((p) => p.message);
  assert.deepEqual(said('care: violence, famine\n', rec('famine', 'violence')), [], 'the order does not count');
  assert.deepEqual(said('', rec()), []);
  // The text has a kind that the record lacks.
  assert.match(said('care: famine\n', rec())[0]!, /says "care: famine", and the record has not this kind/);
  assert.match(said('care: famine\n', undefined)[0]!, /the record has not this kind/);
  assert.deepEqual(said('care: violence, famine\n', rec('violence')).length, 1);
  // The record has a kind that the text lacks.
  assert.match(said('', rec('famine'))[0]!, /does not say "care: famine"/);
  assert.match(said('care: violence\n', rec('violence', 'famine'))[0]!, /kind "famine"/);
  // One kind in the place of another is wrong on both sides.
  assert.equal(said('care: slavery\n', rec('famine')).length, 2);
  assert.match(said('care: sadness\n', rec('famine'))[0]!, /unknown kind "sadness"/);
});

test('the page of an account takes the line "care:", shows it not as text, and refuses an unknown kind', () => {
  const html = accountSection(account('care: famine\n'), FILE, new Notes()).s;
  assert.match(html, /The town was held for a year/);
  assert.doesNotMatch(html, /care:/);
  assert.throws(() => accountSection(account('care: sadness\n'), FILE, new Notes()), /unknown kind "sadness"/);
});

test('the check itself compares the account, reads its words and its cards, and reads the page', () => {
  const world = (care: string, kinds: string[], more: Partial<World> & { cards?: string } = {}): World => ({
    files: [FILE, ...(more.cards ? [FILE.replace('.md', '.views.json')] : [])], read: (f) => (f === FILE ? account(care) : more.cards!),
    records: [{ id: 'event/the-siege-of-tarn', ...(kinds.length ? { flags: ['care'], x: { care: kinds } } : {}) }], built: false, page: () => undefined, ...more,
  });
  const said = (w: World) => careProblems(w).problems.map((p) => p.message);
  assert.deepEqual(said(world('care: famine\n', ['famine'])), []);
  // Only the comparison finds these two: the text has no trigger word.
  assert.match(said(world('care: famine\n', [])).join(), /the record has not this kind/);
  assert.match(said(world('', ['famine'])).join(), /does not say "care: famine"/);
  assert.match(said(world('care: violence\n', ['violence'], { read: () => `${account('care: violence\n')}\nA famine.\n` })).join(), /the kind is "famine"/);
  assert.match(said(world('', [], { cards: '{"says": "A famine."}' })).join(), /the kind is "famine"/);
  assert.match(said(world('care: famine\n', ['famine'], { page: () => '<p></p>' })).join(), /does not say so/);
});

test('the built page of a flagged record is read', () => {
  const account = '<section class="account">';
  const notice = text(careNotice({ flags: ['care'], x: { care: ['famine'] } }));
  assert.deepEqual(carePageProblems('event/a/', notice + account, ['famine']), []);
  assert.match(carePageProblems('event/a/', account, ['famine'])[0]!.message, /does not say so/);
  assert.match(carePageProblems('event/a/', account + notice, ['famine'])[0]!.message, /stands after the account/);
  assert.match(carePageProblems('event/a/', `<meta property="og:image" content="https://a.org/media/share/x/1.jpg">${notice}`, ['famine'])[0]!.message, /preview card/);
});

const readJson = (...parts: string[]) => JSON.parse(readFileSync(join(ROOT, ...parts), 'utf8'));
const asRecord = (x: Partial<R>): R => {
  const cls = x.id!.slice(0, x.id!.indexOf('/'));
  return { kind: cls, src: [], prov: { by: 'test', v: 1 }, ...x, cls, slug: x.id!.slice(cls.length + 1), url: `/${x.id}/`, sort: '', inb: [] } as R;
};
const PICTURE: Partial<R> = { id: 'media/commons-7', kind: 'image', label: 'A wall', lic: 'pd', credit: 'A painter', page: 'https://example.org/', file: { base: 'commons/7', w: [400, 960], ow: 1200, oh: 900, fmt: 'avif' } };
function storeOf(...recs: Partial<R>[]): Store {
  const byId = new Map(recs.map((x) => [x.id!, asRecord(x)]));
  const byClass = new Map<string, R[]>();
  for (const r of byId.values()) byClass.set(r.cls, [...(byClass.get(r.cls) ?? []), r]);
  return {
    byId, byClass, chapters: CHAPTERS, lands: [], quarters: [], doors: [], inChapter: new Map(), inLand: new Map(), inCrossing: new Map(), inDoor: new Map(),
    schema: { classes: readJson('schema', 'classes.json').classes, kinds: readJson('schema', 'kinds.json').kinds, predicates: readJson('schema', 'predicates.json').predicates, licences: readJson('schema', 'licences.json').classes },
    site: readJson('site', 'config', 'site.json'), stories: new Map(), texts: [], library: new Map(),
  };
}

test('a record page with the flag shows the notice and has the card of the museum, not of its picture', () => {
  const siege = { id: 'event/the-siege-of-tarn', label: 'The siege of Tarn', img: ['media/commons-7'] };
  const page = (x: Partial<R>) => { const store = storeOf(PICTURE, x); return recordPage(store, store.byId.get(siege.id)!).html; };
  assert.match(page(siege), /og:image" content="[^"]*\/media\/share\/commons\/7\.jpg"/);
  const html = page({ ...siege, flags: ['care'], x: { care: ['violence', 'famine'] } });
  assert.deepEqual(carePageProblems('event/the-siege-of-tarn/', html, ['violence', 'famine']), []);
  assert.match(html, /og:image" content="[^"]*\/share\.jpg"/);
  assert.doesNotMatch(html, /media\/share/);
  assert.match(html, /<figure class="fig lead">/, 'the picture itself stays on the page');
});

test('a record under a caution has the card of the museum, whatever the flags of its picture say', () => {
  const page = (id: string, flags: string[]) => { const x = { id, label: 'A record', img: ['media/commons-7'], flags }; const store = storeOf(PICTURE, x); return recordPage(store, store.byId.get(id)!).html; };
  assert.match(page('event/a-treaty', []), /\/media\/share\/commons\/7\.jpg/);
  for (const flag of ['contested', 'western-sahara']) {
    const html = page('event/a-treaty', [flag]);
    assert.match(html, /og:image" content="[^"]*\/share\.jpg"/, flag);
    assert.doesNotMatch(html, /media\/share/, `${flag}: neither the card nor the data for search engines`);
    assert.match(html, /<figure class="fig lead">/, 'the picture itself stays on the page');
  }
  for (const flag of ['prophet-depiction', 'no-depiction', 'human-remains', 'contested', 'care', 'western-sahara', 'spanish-city']) assert.equal(underCaution({ flags: ['snapped', flag] }), true, flag);
  for (const flags of [undefined, [], ['snapped', 'outside', 'off-map']]) assert.equal(underCaution({ flags }), false);
});

test('a story names the kinds in its front part, and both its pages show the notice before the opening', () => {
  const source = (care: string) => `---\ntitle: The siege\nkind: exhibit\nline: One line.\n${care}by: a model\nwritten: 2026-12-26\n---\n\nThe town had a famine.\n\n## Part\n\n:: picture media/commons-7\n\nText.\n`;
  assert.throws(() => parseStory(source('care: sadness\n'), 'x.md', 'x'), /unknown kind "sadness"/);
  const s = parseStory(source('care: famine\n'), 'x.md', 'x');
  const rec = storyRecord(s, () => true);
  assert.deepEqual([rec.flags, rec.x?.care], [['care'], ['famine']]);
  assert.equal(storyRecord(parseStory(source(''), 'x.md', 'x'), () => true).flags, undefined);
  const store = storeOf(PICTURE, rec as Partial<R>);
  store.stories.set('x', s);
  const pages = new Map<string, string>();
  storyPages(store, { page: (url: string, html: string) => pages.set(url, html) } as unknown as Out);
  assert.equal(pages.size, 2);
  for (const [url, html] of pages) {
    assert.deepEqual(carePageProblems(url.slice(1), html, ['famine']), []);
    assert.ok(html.indexOf(LINES.famine!) < html.indexOf('The town had a famine.'), url);
  }
});

test('the accounts of the museum pass the check', async () => {
  assert.deepEqual(await careCheck.run(), []);
});

test('the page of a land and of a door with the flag says so before its account', () => {
  // Both pages print the notice through `careNotice`, in front of the account; the check reads the built page of every record with the flag.
  for (const f of ['axes', 'doors']) {
    const code = readFileSync(join(ROOT, 'site', 'templates', `${f}.ts`), 'utf8');
    assert.equal(code.match(/<div class="rec-story">\$\{/g)?.length, code.match(/<div class="rec-story">\$\{careNotice\(rec\)\}\$\{story\}/g)?.length, f);
  }
});
