// The perspectives card: the rules of its data, the check `perspectives`, the part of a record page, the story of the
// kind `perspectives` and its show. The matter is invented: two towns that both claim one well.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { cardSlideCount, openingSlides, RECORD_WORDS, recordSlides, SOURCES_A_SLIDE, sourceSlides, together, TOGETHER_WORDS } from '../site/lib/card-slides.ts';
import type { Out } from '../site/lib/out.ts';
import { Notes, wordCount } from '../site/lib/prose.ts';
import type { R, Store } from '../site/lib/store.ts';
import { parseStory, recordsOf, storyRecord, type Story } from '../site/lib/story.ts';
import { cardsOf, parseViews, quotedPhrases, showsCards, viewsFaults, type Card, type PageCards, type Views } from '../site/lib/views.ts';
import { cardBody, cardSlides, perspectivesSection } from '../site/templates/perspectives.ts';
import { recordPage } from '../site/templates/record.ts';
import { slideCount, storyPages } from '../site/templates/story.ts';
import { accountsWithoutRecord, linksToNoRecord } from '../tools/check/accounts.ts';
import { citeProblems, citesFile } from '../tools/check/cites.ts';
import { cardProblems, contestedProblems, pageOf, perspectivesCheck, type Pages } from '../tools/check/perspectives.ts';
import { findViewMarkers, sentenceHash } from '../tools/cite/markers.ts';
import { presentAccount } from '../tools/ingest/content-ids.ts';
import { CHAPTERS } from '../tools/ingest/lib/chronology.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const FILE = 'content/en/monument/the-old-well.views.json';
const card = (): Card => ({
  id: 'ownership', matter: 'Whose is the old well?', order: 'parties',
  views: [
    { label: "Lower Tarn's position", holder: 'The Town of Lower Tarn', kind: 'community', stated: '1907', terms: ['the Lower Well'],
      says: 'Lower Tarn holds that its people dug the well. {cite:tarn-letters p.7 "well|dug"} It says that the water is “ours by work”.' },
    { label: "Upper Tarn's position", holder: 'The Town of Upper Tarn', kind: 'community', stated: '1907-04-11', terms: ['the Upper Well', 'our well'],
      says: 'Upper Tarn holds that the well stands on its land. {cite:tarn-letters p.9} It points to the stone of 1780.' },
  ],
  record: { label: 'The record of the Council of Wells', says: 'On 3 May 1911 the council voted that both towns use the well. {cite:council-book}' },
});
const views = (...cards: Card[]): Views => ({ by: 'A Test Model', written: '2026-12-26', cards: cards.length ? cards : [card()] });
const faults = (change: (c: any) => void): string => { const c = card(); change(c); return viewsFaults(views(c)).map((f) => `${f.where}: ${f.message}`).join('\n'); };

test('a card that keeps every rule has no fault', () => {
  assert.deepEqual(viewsFaults(views()), []);
  assert.equal(faults((c) => { delete c.record; delete c.views[0].terms; }), '');
  assert.deepEqual(parseViews(JSON.stringify(views()), FILE), views());
});

test('a card has two views or more, and each view its fields', () => {
  assert.match(faults((c) => { c.views.pop(); }), /has 1 view\(s\); a card has two or more/);
  for (const k of ['label', 'holder', 'kind', 'stated', 'says']) {
    assert.match(faults((c) => { delete c.views[0][k]; }), new RegExp(`needs "${k}"`));
    assert.match(faults((c) => { c.views[0][k] = ' '; }), new RegExp(`needs "${k}"`));
  }
  assert.match(faults((c) => { delete c.matter; }), /needs "matter"/);
  assert.match(faults((c) => { c.views[0].kind = 'club'; }), /"kind" is one of state, movement/);
  assert.match(faults((c) => { c.views[0].stated = 'last year'; }), /"stated" is a year or a day/);
  assert.match(faults((c) => { c.views[0].terms = 'our well'; }), /"terms" is a list of words/);
  // A slip in the name of a field does not lose a part of the card in silence.
  assert.match(faults((c) => { c.views[0].term = ['x']; }), /unknown field "term"/);
  assert.match(faults((c) => { delete c.record.label; }), /the record: needs "label"/);
});

test('each text has a citation, and quotes one short phrase at most', () => {
  assert.match(faults((c) => { c.views[1].says = 'Upper Tarn holds that the well stands on its land, by the stone of 1780.'; }), /view "Upper Tarn's position": "says" has no citation/);
  assert.match(faults((c) => { c.record.says = 'The council voted.'; }), /the record: "says" has no citation/);
  // A marker that cannot be read is no citation.
  assert.match(faults((c) => { c.record.says = 'The council voted. {cite:Council Book}'; }), /has no citation/);
  assert.match(faults((c) => { c.views[0].says += ' It is "old" too.'; }), /quotes 2 phrases/);
  const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
  const quoting = (n: number) => faults((c) => { for (const v of c.views) v.says = `They hold “${words(n)}”. {cite:tarn-letters}`; });
  assert.equal(quoting(14), '');
  assert.match(quoting(15), /quotes 15 words; a quoted phrase has fewer than 15/);
  assert.deepEqual(quotedPhrases('A “b c” d. {cite:x p.1 "hint|word"}'), ['b c'], 'the hint of a marker is no quotation');
  assert.match(faults((c) => { c.views[0].says = 'One.\n\nTwo. {cite:tarn-letters}'; }), /one paragraph/);
});

test('the views have equal room: the markers do not count', () => {
  const text = (n: number) => `${Array.from({ length: n }, () => 'word').join(' ')}. {cite:tarn-letters p.9 "many|words|inside|every|longer|hint"}`;
  const room = (a: number, b: number) => faults((c) => { c.views[0].says = text(a); c.views[1].says = text(b); });
  assert.equal(room(15, 10), '');
  assert.match(room(16, 10), /the longest view has 16 words and the shortest 10/);
  // A marker with a hint that proves nothing (D65) is no citation.
  assert.match(faults((c) => { c.record.says = 'The council voted. {cite:council-book "in|the"}'; }), /has no citation/);
});

test('the order is stated and kept', () => {
  assert.match(faults((c) => { c.order = 'importance'; }), /"order" is "parties" or "faith"/);
  assert.match(faults((c) => { c.views.reverse(); }), /follow the alphabet of their holders/);
  // The founder's order for matters of faith is not the alphabet; the article of a name does not count.
  assert.equal(faults((c) => { c.order = 'faith'; c.views.reverse(); }), '');
  // "As reported by" is no part of a name: such a holder stands where the author's name stands.
  assert.equal(faults((c) => { c.views[0].holder = 'The Miller'; c.views[1].holder = 'As reported by Peter Vane'; }), '');
  assert.match(faults((c) => { c.views[0].holder = 'As reported by Peter Vane'; c.views[1].holder = 'The Miller'; }), /"The Miller" stands after "As reported by Peter Vane"/);
  assert.equal(faults((c) => { c.views[0].holder = 'The Baker'; c.views[1].holder = 'Carpenter'; }), '');
});

test('the question uses no term of one party, and an id stands once', () => {
  assert.match(faults((c) => { c.matter = 'Whose is the Upper Well?'; }), /"matter" uses "the Upper Well", which is a term of The Town of Upper Tarn/);
  assert.match(viewsFaults(views(card(), card())).map((f) => f.message).join(), /the same "id"/);
  assert.match(viewsFaults({ by: 'x', written: '2026-12-26', cards: [] })[0]!.message, /no list "cards"/);
  assert.equal(viewsFaults(null).length, 1);
  assert.throws(() => parseViews('{', FILE), /the-old-well\.views\.json: is not JSON/);
  assert.throws(() => parseViews('{}', FILE), /needs "by"/);
});

test('no word of the verdict list stands in the question, in the record or in the account of the page', () => {
  const problems = (change: (c: any) => void, account: string | null = null) => { const c = card(); change(c); return cardProblems(FILE, JSON.stringify(views(c)), account); };
  assert.deepEqual(problems(() => {}, 'Two towns lie on one hill.\n'), []);
  assert.match(problems((c) => { c.matter = 'Who is the legitimate owner of the well?'; })[0]!.message, /"matter": "legitimate"/);
  assert.match(problems((c) => { c.record.says = 'The council called the notorious claim void. {cite:council-book}'; })[0]!.message, /the record: "notorious"/);
  // A view speaks for its holder: its words are free.
  assert.deepEqual(problems((c) => { c.views[0].says = 'Lower Tarn holds that the new wall round the well is illegal, and asks the council to take it away. {cite:tarn-letters}'; }), []);
  const [hit] = problems(() => {}, 'Two towns lie on one hill.\n\nThe brutal summer came.\n');
  assert.deepEqual([hit!.file, hit!.line], ['content/en/monument/the-old-well.md', 3]);
  assert.match(cardProblems(FILE, '{', null)[0]!.message, /not JSON/);
});

test('a contested record has a card, or its page links to a story that has one', () => {
  const pages = (more: Partial<Pages> = {}): Pages => ({ cards: new Set(['story/the-well']), account: () => null, named: new Map(), ...more });
  const rec = { id: 'monument/the-old-well', flags: ['contested'] };
  assert.match(contestedProblems([rec], pages())[0]!.message, /no perspectives card and no link/);
  assert.deepEqual(contestedProblems([{ id: 'monument/x' }], pages()), []);
  assert.deepEqual(contestedProblems([rec], pages({ cards: new Set([rec.id]) })), []);
  assert.deepEqual(contestedProblems([rec], pages({ account: () => 'See [the well](/story/the-well/).' })), []);
  assert.equal(contestedProblems([rec], pages({ account: () => 'See [a walk](/story/a-walk/).' })).length, 1, 'a story without a card is not enough');
  assert.deepEqual(contestedProblems([rec], pages({ named: new Map([['story/the-well', new Set([rec.id])]]) })), []);
});

test('the cards of the museum pass the check', async () => {
  assert.deepEqual(await perspectivesCheck.run(), []);
});

// ── The citations of a card ──────────────────────────────────────────────────────────────────────────────────

test('the markers of a file of cards are found as the shared case says: tests/cite/test_cite.py holds Python to the same', () => {
  const { text, want } = JSON.parse(readFileSync(join(ROOT, 'tests', 'cite', 'vectors.json'), 'utf8')).views as { text: string; want: object[] };
  assert.deepEqual(findViewMarkers(text).map(({ line, slug, loc, sentence }) => ({ line, slug, loc, sentence })), want);
});

test('the check `cites` covers a card: each citation needs its result in <slug>.views.cites.json', () => {
  assert.equal(citesFile(FILE), 'content/en/monument/the-old-well.views.cites.json');
  const sources = new Set(['source/tarn-letters', 'source/council-book']);
  const text = JSON.stringify(views(), null, 1);
  const none = citeProblems(FILE, text, null, sources);
  assert.equal(none.length, 3);
  assert.match(text.split('\n')[none[0]!.line! - 1]!, /"says"/, 'the line is that of the text');
  const cites = findViewMarkers(text).map((m) => ({ s: `source/${m.slug}`, loc: m.loc, hash: sentenceHash(m.sentence), status: 'verified', by: (m.hint?.length ?? 0) >= 2 ? 'hint' : 'terms' }));
  assert.deepEqual(citeProblems(FILE, text, JSON.stringify({ v: 1, cites }), sources), []);
  const unsaid = cites.map(({ by, ...rest }) => rest);
  assert.match(citeProblems(FILE, text, JSON.stringify({ v: 1, cites: unsaid }), sources)[0]!.message, /does not say what verified source\/tarn-letters p\.7/);
  cites[0]!.status = 'terms-missing';
  assert.match(citeProblems(FILE, text, JSON.stringify({ v: 1, cites }), sources)[0]!.message, /terms-missing/);
  assert.match(citeProblems(FILE, JSON.stringify({ says: 'A town. {tarn-letters p.7}' }), null, sources)[0]!.message, /is the word "cite:" missing/);
  assert.match(citeProblems(FILE, '{', null, sources)[0]!.message, /not JSON/);
});

test('the files of a card follow their record like the files of an account', () => {
  const ids = new Set(['monument/the-old-well']);
  const files = [FILE, citesFile(FILE), 'content/en/monument/gone.views.json', 'content/en/monument/gone.views.cites.json'];
  assert.deepEqual(accountsWithoutRecord(files, ids, new Map()).map((p) => p.file), files.slice(2));
  const heir = new Map([['monument/a-well', 'monument/the-old-well']]);
  assert.equal(presentAccount('content/en/monument/a-well.views.json', heir), FILE);
  assert.equal(presentAccount('content/en/monument/a-well.views.cites.json', heir), citesFile(FILE));
  assert.equal(linksToNoRecord(FILE, '"says": "See [it](/monument/gone/)."', ids, new Map(), new Set(['monument'])).length, 1);
  assert.equal(pageOf(FILE), 'monument/the-old-well');
  assert.equal(cardsOf('monument/no-such-record'), undefined);
  assert.equal(showsCards('period'), false);
  assert.equal(showsCards('event'), true);
});

// ── The pages ────────────────────────────────────────────────────────────────────────────────────────────────

const readJson = (...parts: string[]) => JSON.parse(readFileSync(join(ROOT, ...parts), 'utf8'));
/** A small store with the real schema and the given records. */
function storeOf(recs: Partial<R>[], stories: Story[] = []): Store {
  const byId = new Map<string, R>();
  const byClass = new Map<string, R[]>();
  for (const x of recs) {
    const cls = x.id!.slice(0, x.id!.indexOf('/'));
    const r = { kind: cls, src: [], prov: { by: 'test', v: 1 }, ...x, cls, slug: x.id!.slice(cls.length + 1), url: `/${x.id}/`, sort: (x.label ?? '').toLowerCase(), inb: [] } as R;
    byId.set(r.id, r);
    byClass.set(cls, [...(byClass.get(cls) ?? []), r]);
  }
  return {
    byId, byClass, chapters: CHAPTERS, lands: [], quarters: [], doors: [], inChapter: new Map(), inLand: new Map(), inCrossing: new Map(), inDoor: new Map(),
    schema: { classes: readJson('schema', 'classes.json').classes, kinds: readJson('schema', 'kinds.json').kinds, predicates: readJson('schema', 'predicates.json').predicates, licences: readJson('schema', 'licences.json').classes },
    site: readJson('site', 'config', 'site.json'), stories: new Map(stories.map((s) => [s.slug, s])), texts: [], library: new Map(),
  };
}
const LETTERS: Partial<R> = { id: 'source/tarn-letters', kind: 'book', label: 'The letters of Tarn' };
const WELL: Partial<R> = { id: 'monument/the-old-well', kind: 'monument', label: 'The old well' };
const pageCards = (...cards: Card[]): PageCards => ({ ...views(...cards), leaves: new Map([['source/tarn-letters|p.7', 'https://example.org/leaf/7']]) });
/** The parts stand in the page in this order. */
const inOrder = (html: string, parts: string[]) => {
  let at = -1;
  for (const p of parts) { const next = html.indexOf(p, at + 1); assert.ok(next > at, `"${p}" does not stand in its place`); at = next; }
};

test('part 8 of a record page: the question, the order, the views, the record, and the fixed last line', () => {
  const store = storeOf([LETTERS, WELL]);
  const html = recordPage(store, store.byId.get('monument/the-old-well')!, pageCards()).html;
  inOrder(html, ['<h2 id="h-perspectives">Perspectives</h2>', 'A Test Model', '>Whose is the old well?</h3>', 'The positions stand in the alphabetical order of their holders.',
    '>Lower Tarn&#39;s position</h4>', 'The Town of Lower Tarn, 1907', 'its people dug the well', 'In its own words</span> “the Lower Well”', 'The letters of Tarn</a>',
    '>Upper Tarn&#39;s position</h4>', 'The Town of Upper Tarn, 11 April 1907', '“the Upper Well”, “our well”',
    'The record of the Council of Wells</h4>', 'both towns use the well', 'The museum gives no verdict. <a href="/about/method/#perspectives">How this card was made.</a></p></section></section>', 'id="h-sources"']);
  assert.equal(html.match(/<article class="view"/g)?.length, 2);
  assert.match(html, /assets\/perspectives\.css/);
  assert.doesNotMatch(html, /\{cite:/);
  // The note leads to the page that the citation checker found.
  assert.match(html, /<li id="src-1">.*?href="https:\/\/example\.org\/leaf\/7"/);
  // The text search knows each view under the name of its holder.
  assert.deepEqual(store.texts.map((x) => x.parts.map((p) => p.id)), [['v-ownership-1', 'v-ownership-2', 'r-ownership']]);
  assert.match(store.texts[0]!.parts[0]!.heading, /The Town of Lower Tarn/);
  for (const p of store.texts[0]!.parts) assert.ok(html.includes(`id="${p.id}"`), p.id);
  // A record without a card has neither the part nor its styles.
  assert.doesNotMatch(recordPage(store, store.byId.get('monument/the-old-well')!).html, /perspectives/);
});

test('the order of a matter of faith has its own line', () => {
  const html = perspectivesSection(storeOf([]), pageCards({ ...card(), order: 'faith' }), new Notes()).s;
  assert.match(html, /Sunni sources come first, then academic study, then other traditions\./);
});

const STORY = '---\ntitle: The well of Tarn\nkind: perspectives\nline: Two towns claim one well.\nby: a model\nwritten: 2026-12-26\n---\n\nTwo towns share [a well](/monument/the-old-well/).\n';
const story = (text = STORY, ...cards: Card[]): Story => ({ ...parseStory(text, 'the-well.md', 'the-well'), cards: pageCards(...cards) });

test('a story of the kind `perspectives` has an opening and no parts; its record counts its cards', () => {
  assert.deepEqual(parseStory(STORY, 'x.md', 'x').parts, []);
  assert.throws(() => parseStory(`${STORY}\n## A part\n\nText.\n`, 'x.md', 'x'), /has no parts; its body is the cards of x\.views\.json/);
  assert.throws(() => parseStory(STORY.replace(/Two towns share.*\n/, ''), 'x.md', 'x'), /opens with a paragraph/);
  const s = story();
  s.cards!.cards[0]!.views[0]!.says += ' See [Lower Tarn](/place/lower-tarn/).';
  assert.deepEqual(recordsOf(s).records, ['monument/the-old-well', 'place/lower-tarn']);
  assert.equal(storyRecord(s, () => true).x?.parts, 1);
});

/** The pages that storyPages() writes for one story, by address. */
function built(s: Story, ...more: Partial<R>[]): Map<string, string> {
  const pages = new Map<string, string>();
  storyPages(storeOf([LETTERS, WELL, ...more, storyRecord(s, () => true) as Partial<R>], [s]), { page: (url: string, html: string) => pages.set(url, html) } as unknown as Out);
  return pages;
}

test('the page of the story shows its opening and then its cards, and the show gives each card its run of slides', () => {
  const s = story(STORY, card(), { ...card(), id: 'name', matter: 'What is the name of the well?' });
  const pages = built(s);
  assert.deepEqual([...pages.keys()], ['/story/the-well/', '/story/the-well/show/']);
  inOrder(pages.get('/story/the-well/')!, ['Perspectives · 2 questions', 'class="story-intro"', 'href="#p-ownership"', 'href="#p-name"', '<h2 id="h-p-ownership">Whose is the old well?</h2>', '<h3 id="h-v-ownership-1">', '<h3 id="h-r-ownership">', '<h2 id="h-p-name">', 'id="h-sources"']);
  const show = pages.get('/story/the-well/show/')!;
  assert.equal(show.match(/ data-slide>/g)?.length, 9, 'the title, the opening, two cards of three slides and the sources');
  assert.equal(slideCount(storeOf([]), s), 9);
  assert.match(show, /data-slides="9"/);
  assert.match(show, /data-show-count>9 slides</);
  inOrder(show, ['id="h-s-0"', 'id="s-open"', 'id="p-ownership"', '<li>The Town of Lower Tarn</li>', '<li>The Town of Upper Tarn</li>', 'Two positions follow, then the record.', 'id="vs-ownership"', 'Lower Tarn&#39;s position', 'Upper Tarn&#39;s position', 'id="r-ownership"', 'The museum gives no verdict.', 'id="p-name"', 'id="s-end"']);
  assert.match([...built(story()).values()][0]!, /Perspectives · 1 question</);
});

// ── A card in the show ───────────────────────────────────────────────────────────────────────────────────────

/** A sentence of `n` words with a word of its own, so that a lost or doubled sentence shows. */
const sentence = (name: string, n: number): string => `${name} ${Array.from({ length: n - 1 }, (_, i) => `w${i}`).join(' ')}.`;

test('a record is cut at the end of a sentence that has its citation, and nowhere else', () => {
  const says = [sentence('One', 20), sentence('Two', 20), '{cite:council-book p.1 "two. and|three"} {cite:tarn-letters p.2}', sentence('Three', 30), '{cite:council-book p.3}',
    'The town of St. Tarn {cite:tarn-letters p.4} voted', sentence('Four', 26), '{cite:council-book p.5}', 'It said "no". {cite:council-book p.6}', sentence('Five', 40), '{cite:council-book p.7}'].join(' ');
  const parts = recordSlides(says, 40);
  assert.equal(parts.join(' '), says, 'nothing is dropped, and nothing stands twice');
  assert.deepEqual(parts.map((x) => x.split(' ')[0]), ['One', 'Three', 'The', 'Five']);
  for (const x of parts) { assert.match(x, /[.!?]["”]? (?:\{cite:[^}]*\} ?)+$/, 'a slide ends with a sentence and its citation'); assert.ok(wordCount(x) <= 40); }
  // Two pieces share a slide while there is room, to the last word.
  assert.equal(wordCount(recordSlides(says, 70)[0]!), 70);
  assert.equal(wordCount(recordSlides(says, 69)[0]!), 40);
  // A piece that no cut can make shorter stops the build: the writer cites nearer to the statement.
  assert.throws(() => recordSlides(says, 39), /has 40 words without a citation at the end of a sentence/);
  assert.equal(recordSlides(card().record!.says).length, 1);
});

test('the opening of a story is cut by the word rule of a record, and nothing of it is lost', () => {
  const intro = [sentence('One', 60), sentence('Two', 60), sentence('Three', 60), `${sentence('Four', 100).replace(/\.$/, ' ended.')} {cite:council-book p.1 "x. Y"} ${sentence('Five', 90)}`].join('\n\n');
  const parts = openingSlides(intro);
  assert.deepEqual(parts.map((x) => x.split(' ')[0]), ['One', 'Three', 'Four', 'Five']);
  assert.equal(parts.join(' ').replace(/\s+/g, ' '), intro.replace(/\s+/g, ' '));
  for (const x of parts) assert.ok(wordCount(x) <= RECORD_WORDS);
  assert.throws(() => openingSlides(sentence('Long', RECORD_WORDS + 1)), /has 151 words; a slide of the show holds 150/);
  assert.deepEqual(openingSlides('The town of St. Tarn is old.'), ['The town of St. Tarn is old.']);
});

test('positions share a slide or have one each, by the words of the longest', () => {
  const view = (n: number) => ({ says: `${sentence('It', n)} {cite:tarn-letters p.9 "these|words|do|not|count"}` });
  assert.equal(together([view(150), view(TOGETHER_WORDS)]), true);
  assert.equal(together([view(150), view(TOGETHER_WORDS + 1)]), false);
  assert.equal(together([view(10), view(10), view(10)]), false, 'the room was measured for two');
  const long = card();
  long.views[1]!.says = view(TOGETHER_WORDS + 1).says;
  const html = cardSlides(storeOf([LETTERS]), long, new Notes(), new Map()).map((x) => x.s);
  assert.equal(html.length, 4);
  assert.equal(cardSlideCount(long), 4);
  // Both are treated the same: no position stands beside the question.
  assert.doesNotMatch(html[0]!, /class="view"/);
  for (const [k, name] of ['Lower', 'Upper'].entries()) {
    inOrder(html[k + 1]!, [`<p class="eyebrow">Position ${k + 1} of 2</p>`, `>${name} Tarn&#39;s position</h2>`, `The Town of ${name} Tarn, `, 'In its own words']);
    assert.equal(html[k + 1]!.match(/class="view"/g)?.length, 1);
  }
});

test('the sources are cut into slides, and each note stands on one', () => {
  assert.deepEqual(sourceSlides(0), [[1, 0]]);
  assert.deepEqual(sourceSlides(SOURCES_A_SLIDE), [[1, SOURCES_A_SLIDE]]);
  assert.deepEqual(sourceSlides(20, 10), [[1, 10], [11, 20]]);
  assert.deepEqual(sourceSlides(21, 10), [[1, 10], [11, 20], [21, 21]]);
  const c = card();
  c.record!.says = Array.from({ length: SOURCES_A_SLIDE + 2 }, (_, i) => `Vote ${i} was held. {cite:council-book p.${i + 1}}`).join(' ');
  const show = built(story(STORY, c)).get('/story/the-well/show/')!;
  const notes = [...show.matchAll(/<li id="src-(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(notes, notes.map((_, i) => i + 1));
  assert.equal(notes.length, SOURCES_A_SLIDE + 4);
  inOrder(show, ['id="s-sources"', `<li id="src-${SOURCES_A_SLIDE}"`, 'id="s-end"', 'Sources (continued, 2 of 2)', `<ol class="src-list" start="${SOURCES_A_SLIDE + 1}">`]);
  assert.equal(show.match(/ data-slide>/g)?.length, slideCount(storeOf([]), story(STORY, c)));
});

test('a card says in the show, word for word, what it says on the page', () => {
  /** The words of the texts alone: the body of each position and of the record, with the numbers of the notes. */
  const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const real = JSON.parse(readFileSync(join(ROOT, 'content', 'en', 'story', 'western-sahara-perspectives.views.json'), 'utf8')) as Views;
  assert.ok(real.cards.length);
  const [pageNotes, showNotes] = [new Notes(), new Notes()];
  for (const c of [...real.cards, card()]) {
    const page = cardBody(storeOf([]), c, pageNotes, new Map(), 3).s.replace(/<div class="view-src">[\s\S]*?<\/div>/g, '');
    const slides = cardSlides(storeOf([]), c, showNotes, new Map()).map((x) => x.s);
    assert.equal(slides.length, cardSlideCount(c));
    const views = (html: string) => [...html.matchAll(/<article class="view"[\s\S]*?<\/article>/g)].map((m) => textOf(m[0]));
    assert.deepEqual(views(slides.join('')), views(page));
    assert.equal(views(page).length, c.views.length);
    const record = /<section class="card-record"[^>]*><h3[^>]*>[\s\S]*?<\/h3>([\s\S]*?)<\/section>/.exec(page)![1]!;
    assert.equal(slides.flatMap((x) => [...x.matchAll(/<div class="card-says">([\s\S]*?)<\/div>/g)].map((m) => textOf(m[1]!))).join(' '), textOf(record));
    for (const part of recordSlides(c.record!.says)) assert.ok(wordCount(part) <= RECORD_WORDS);
    // The heading of a later slide says which one it is, and the last line of the card stands once, at the end.
    slides.slice(-recordSlides(c.record!.says).length).forEach((x, k, all) => assert.equal(x.includes(`(continued, ${k + 1} of ${all.length})`), k > 0));
    assert.deepEqual(slides.map((x) => x.includes('The museum gives no verdict.')), slides.map((_, k) => k === slides.length - 1));
    assert.ok(slides[0]!.includes(` id="p-${c.id}"`));
    assert.doesNotMatch(slides.join(''), /class="view-src"/);
    const ids = [...slides.join('').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'an id stands once');
  }
  assert.deepEqual(showNotes.list, pageNotes.list, 'a note has the same number in both');
});

test('the link "How this card was made" leads to a paragraph of the method page', () => {
  assert.match(readFileSync(join(ROOT, 'content', 'en', 'pages', 'method.md'), 'utf8'), /^## Perspectives$/m);
});

test('a note for the launch check is no part of a story, and the lines keep their numbers', () => {
  const text = '---\ntitle: A\nkind: perspectives\nline: One line.\nby: Claude Fable 5.2\nwritten: 2026-12-26\n---\n\nAn opening.\n\n<!-- verify-at-launch: the newest\nresolution is cited -->\n\nA second paragraph.\n';
  const story = parseStory(text, 'content/en/story/a.md', 'a');
  assert.ok(!story.intro.includes('verify-at-launch'));
  assert.ok(!story.intro.includes('resolution is cited'));
  assert.ok(story.intro.includes('A second paragraph.'));
});
