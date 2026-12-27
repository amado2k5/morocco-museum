// The records of islam.museum that stand in this museum, unchanged and labelled (decision D73).
// Input: $MUSEUM_WORK/im/records.jsonl and targets.jsonl, made by tools/ingest/im_export.py; the records of this museum
// that the other tools have written; and $MUSEUM_WORK/im/joins/, where the writer of the shards puts the record that another
// tool made of a thing whose record is islam.museum's.
//
//   node tools/ingest/islam-museum.ts [--list]
//
// Run it after `places`, then `wikidata`; on a first build both once more: see docs/engineering/05-ingest.md, sections 6 and 8.
// The list of the harvest does not say why a record touches Morocco. So a record is imported only when one of its own
// links names a place, a state or a person of this museum (`reasonsOf`). A person of this museum is one that another tool
// made: a record that comes from islam.museum brings no further one, or the family of one scholar would bring the world.
// A concept comes only when it has a row in schema/topics.json; the others are leads for that list.
// Writes data/<class>/im-NN.jsonl and $MUSEUM_WORK/im/report.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { quranIn } from '../check/quran.ts';
import { findBlocked } from '../safety/blocked.ts';
import { addedReader, formerIdsOfFixes, pairReader } from './lib/fixes.ts';
import { baseRecord, CLASS, dateOf, hasCopy, imFile, isLocated, Joiner, NEEDS_TIE, quietSources, readCopy, reasonsOf, resolver, sameThing, saysDraft, textLinks, tieOf,
  type Context, type Im } from './lib/im.ts';
import { IM_VERSIONS } from './lib/im-version.ts';
import { voiceReport } from './lib/im-voice.ts';
import { allRecords, classFolders, JOINS, readJsonl, writeShards } from './lib/jsonl.ts';
import { imMarks, listedMark, loadMarks, NO_DEPICTION, wdMarks } from './lib/no-depiction.ts';
import { DATA, ROOT, WORK } from './lib/paths.ts';
import { wasPublished } from './lib/published.ts';
import { Registry } from './lib/registry.ts';
import { officeStatements, ruleFile } from './lib/rule.ts';
import { isSlug } from './lib/slug.ts';
import type { Rec } from './lib/types.ts';
import { valuesFile } from './lib/values.ts';
import { blockedIds, HARVESTED, type WdEntity } from './lib/wd.ts';

const list = process.argv.includes('--list');
if (!hasCopy(WORK)) throw new Error(`${imFile(WORK, 'records.jsonl')} is not there. Run tools/ingest/im_export.py first.`);
const meta = JSON.parse(readFileSync(imFile(WORK, 'meta.json'), 'utf8')) as { commit: string; listed: number };
if (!IM_VERSIONS[meta.commit]) throw new Error(`The copy is of the commit ${meta.commit}, which tools/ingest/lib/im-version.ts does not have.`);
const KINDS = JSON.parse(readFileSync(join(ROOT, 'schema', 'kinds.json'), 'utf8')).kinds as Context['kinds'];
/** The words of a record are read further down; a tie of a person can stand in no word of it, so these go first, by their id. */
const { records: all, targets, left } = readCopy<Im & { _listed: boolean }>(WORK, blockedIds());
const sources = new Map(all.filter((r) => r.class === 'source').map((r) => [r.id, r]));
/** A former id of islam.museum leads to the record that took its place there. */
const aliases = new Map(all.flatMap((r) => ((r.aliases ?? []) as string[]).map((a) => [a, r.id] as [string, string])));

/** Counts by reason, then by class. */
const counts: Record<string, Record<string, number>> = {};
const count = (why: string, r: Im) => { (counts[why] ??= {})[r.class] = (counts[why]![r.class] ?? 0) + 1; };
for (const im of left) if (im._listed) count('left out: the hard block, by id', im);

// 1. The records of this museum: those in data/, and those that wait because islam.museum owns the record.
const former = new Map(formerIdsOfFixes());
const mine = [...allRecords()].filter((r) => r.own !== 'im');
const waiting = existsSync(JOINS) ? readdirSync(JOINS).filter((f) => f.endsWith('.jsonl')).sort().flatMap((f) => [...readJsonl<Rec>(join(JOINS, f))]) : [];
const others = [...mine, ...waiting.filter((w) => !mine.some((m) => m.id === w.id))];
const labels = new Map(others.map((r) => [former.get(r.id) ?? r.id, r.label]));
const registry = Registry.load((r) => r.own === 'im', { remember: true });

const blocked = (v: unknown) => findBlocked(JSON.stringify(v)).length > 0;
/** The sources whose record can stand here: this museum has it, or the copy has it and the hard block lets it pass. */
const heldSources = new Set(mine.filter((r) => r.id.startsWith('source/')).map((r) => r.id));
const goodSources = new Set([...sources.values()].filter((s) => isSlug(s.id.slice(7)) && !blocked(s)).map((s) => s.id));
const context = (resolve: Context['resolve']): Context => ({ commit: meta.commit, resolve, targets, kinds: KINDS, hasSource: (id) => heldSources.has(id) || goodSources.has(id) });

// 2. Every record of the list goes through the rules, and the count says where it stops.
/** The joins that a person decided, each with its evidence. */
const pairs = pairReader();
/** The Wikidata id of a record: islam.museum's own, or that of the entity it was joined with by hand. */
const wikidataId = (im: Im): string => String(pairs.of(im.id) ?? im.external_ids?.wikidata ?? '');
type Row = { im: Im; other?: Rec; apart: { id: string; why: string }[]; reasons: string[] };
const first = context(resolver(others, targets, aliases, former));
const chosen: Row[] = [];
const quoted: string[] = [];
const drafts: { id: string; reasons: string[] }[] = [];
const noLabel: string[] = [];
const saidDraft: string[] = [];
/** Published records that were read and do not stand here, each with its reason. */
const OUT = new Map((JSON.parse(readFileSync(join(ROOT, 'schema', 'im-out.json'), 'utf8')) as { records: { id: string; why: string }[] }).records.map((r) => [r.id, r.why]));
const outRows = [...OUT];
const doubted: string[] = [];
const leads: { id: string; label: string; reasons: string[] }[] = [];
const TOPICS = new Set((JSON.parse(readFileSync(join(ROOT, 'schema', 'topics.json'), 'utf8')) as { topics: string[][] }).topics.map((t) => t[1]!));
const byClass = new Map<string, Rec[]>();
for (const r of others) { const c = r.id.slice(0, r.id.indexOf('/')); byClass.set(c, [...(byClass.get(c) ?? []), r]); }
for (const im of all) {
  if (!im._listed) continue;
  count('in the list of the harvest', im);
  const cls = CLASS[im.class];
  if (!cls) { count('left out: a class that is not imported', im); continue; }
  if (cls === 'source') { count('a source: imported when an imported record cites it', im); continue; }
  const slug = im.id.slice(im.id.indexOf('/') + 1);
  const base = baseRecord(im, `${cls}/${slug}`, first);
  // A record that a person joined with an entity is compared as one that names it: a like name is then no pair.
  const probe = pairs.of(im.id) ? { ...base, ext: { ...base.ext, wikidata: pairs.of(im.id)! } } : base;
  const found = (byClass.get(cls) ?? []).map((o) => ({ o, v: sameThing(probe, o) })).filter((x) => x.v);
  const one = pairs.partner({ id: im.id, label: base.label, wikidata: base.ext?.wikidata }, byClass.get(cls) ?? []) ?? found.find((x) => x.v!.one)?.o;
  // A record that another tool made of the same thing names the country already.
  const reasons = [...reasonsOf(base), ...(one ? [`is ${one.id}`] : [])];
  if (!reasons.length && (base.rel ?? []).some((x) => x[2]?.cert && /^(?:place|state|person)\//.test(x[1]))) doubted.push(im.id);
  count(reasons.length ? 'in the set: names a place, a state or a person of this museum' : 'left out: names none of them', im);
  for (const way of new Set(reasons.map((x) => x.replace(/ .*/, '')))) count(`by the link: ${way}`, im);
  if (im.status?.review !== 'published') {
    count('left out: a draft at islam.museum', im);
    if (reasons.length) { count('in the set, and a draft', im); drafts.push({ id: im.id, reasons }); }
    continue;
  }
  if (!reasons.length) continue;
  if (saysDraft(im)) { count('in the set, and left out: its own text calls it a draft', im); saidDraft.push(im.id); continue; }
  if (OUT.delete(im.id)) { count('in the set, and left out: a row of schema/im-out.json', im); continue; }
  if (cls === 'topic' && !TOPICS.has(String(im.external_ids?.wikidata ?? ''))) { count('in the set, and left out: a concept with no row in schema/topics.json', im); leads.push({ id: im.id, label: im.label?.en ?? '', reasons }); continue; }
  if (!isSlug(slug)) { count('in the set, and left out: the slug is not legal here', im); continue; }
  if (!base.label) { count('in the set, and left out: no English label', im); noLabel.push(im.id); continue; }
  // The hard block reads the whole record, in English and in Arabic, before anything is made of it.
  if (blocked(im)) { count('in the set, and left out: content-safety', im); console.log(`  content-safety: ${im.id}`); continue; }
  const texts = [im.label, im.summary, im.names].flatMap((v) => JSON.stringify(v ?? '').split('"'));
  if (texts.some((t) => quranIn(t, true).length)) { count('in the set, and left out: words of the Qur\'an as typed text', im); quoted.push(im.id); continue; }
  const cited = [...String(im.summary?.en ?? '').matchAll(/\{cite:([a-z0-9-]+)/g)].map((m) => `source/${m[1]}`).filter((s) => s !== 'source/quran' && !first.hasSource(s));
  if (cited.length) { count('in the set, and left out: the text cites a source that cannot stand here', im); console.log(`  ${im.id} cites ${cited.join(', ')}`); continue; }
  // A record that has its partner is in no doubt because others have a like name and near years. A second one that fits, or that has the same entity, is a doubt.
  const doubts = found.filter((x) => x.o !== one && (!one || x.v!.one || (base.ext?.wikidata !== undefined && x.o.ext?.wikidata === base.ext.wikidata)));
  chosen.push({ im, ...(one ? { other: one } : {}), apart: doubts.map((x) => ({ id: former.get(x.o.id) ?? x.o.id, why: x.v!.one ? 'a second record that fits' : x.v!.why })), reasons });
}

pairs.done();
if (OUT.size) throw new Error(`schema/im-out.json names ${[...OUT.keys()].join(', ')}, which would not come anyway: take the row out`);

// A record that was joined before and finds no partner today would lose what was added. The usual cause is that the work
// folder is new: then the tool that makes the other record must run first.
const before = new Map([...allRecords()].filter((r) => r.own === 'im' && r.ext?.im).map((r) => [r.ext!.im!, r]));
const alone = chosen.filter((c) => !c.other && (before.get(c.im.id)?.x?.joined as string[] | undefined)?.some((j) => /^(?:name|start|end|geo|ext|rel: (?!in_period))/.test(j)));
if (alone.length) throw new Error(`${alone.map((c) => c.im.id).join(', ')}: joined with a record of another tool in the run before, and that record is neither in data/ nor in ${JOINS}. Run tools/ingest/wikidata.ts, then this tool again.`);

// 3. The ids. The slug of islam.museum, unless another thing of this museum has it.
const idOf = new Map<string, string>();
const rows: string[][] = [];
for (const c of chosen) {
  const wanted = `${CLASS[c.im.class]}/${c.im.id.slice(c.im.id.indexOf('/') + 1)}`;
  const same = c.other && (c.other.id === wanted || former.get(c.other.id) === wanted);
  const id = registry.formerId(`im:${c.im.id}`) ?? [wanted, `${wanted}-im`].find((x) => (x === wanted && same) || !registry.has(x));
  if (!id) throw new Error(`${wanted} and ${wanted}-im both belong to other records`);
  registry.claim(id, [`im:${c.im.id}`]);
  idOf.set(c.im.id, id);
  if (c.other && c.other.id !== id && former.get(c.other.id) !== id) {
    if (wasPublished(c.other.id)) rows.push([c.other.id, id]);
    // The other tool gave this id a moment ago, and no version of the museum has it: it leads to the record in this run, and the next run of that tool gives the new one.
    else former.set(c.other.id, id);
  }
}
// An id is permanent. The id that the joined record had must lead to the record that stands now.
if (rows.length) throw new Error(`Add to schema/record-fixes.json (former), because islam.museum owns the record now:\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}`);

// 4. The records.
const second = context(resolver([...others, ...chosen.map((c) => ({ id: idOf.get(c.im.id)!, own: 'im', ext: { im: c.im.id, ...(wikidataId(c.im) && !c.apart.length ? { wikidata: wikidataId(c.im) } : {}) } }))], targets, aliases, former));
for (const c of chosen) labels.set(idOf.get(c.im.id)!, c.im.label.en);
const MARKS = loadMarks();
/** The values of the mark "about" on a date (schema/rulers.json). */
const ABOUT = new Set(ruleFile().about_dates.values.map((v) => v.wikidata));
const entities = new Map<string, { q: string; c: Record<string, unknown[]> }>();
{
  const file = join(WORK, 'wd', 'compact.jsonl');
  if (!existsSync(file)) throw new Error(`${file} is not there: the marks of the people who are never shown are read from it`);
  const wanted = new Set(chosen.filter((c) => c.im.class === 'person').map((c) => wikidataId(c.im)));
  for (const e of readJsonl<{ q: string; c: Record<string, unknown[]> }>(file)) if (wanted.has(e.q)) entities.set(e.q, e);
}
const leadsTo = (r: Rec): Rec => ({ ...r, rel: (r.rel ?? []).map(([p, t, q]) => [p, former.get(t) ?? t, ...(q ? [q] : [])] as NonNullable<Rec['rel']>[number]) });
const out = new Map<string, Rec[]>();
const push = (r: Rec) => { const c = r.id.slice(0, r.id.indexOf('/')); out.set(c, [...(out.get(c) ?? []), r]); };
const neverShown: string[] = [];
/** What a person read and decided for one record: its tie, its chapter, its flag. Nothing of islam.museum's own words changes. */
const byHand = addedReader();
for (const c of chosen) {
  const id = idOf.get(c.im.id)!;
  const cls = CLASS[c.im.class]!;
  const j = new Joiner(baseRecord(c.im, id, second));
  const hand = byHand.of(c.im.id, c.im.label.en);
  if (hand.tie) j.tie(hand.tie);
  if (hand.chapter) j.chapter(hand.chapter, { s: j.own(), by: 'hand' });
  // "care: violence, famine" is the care notice of a record that has no entity in the stored Wikidata, where the list `care` cannot name it.
  for (const f of hand.flags) if (f.startsWith('care: ')) j.care(f.slice(6).split(', ')); else j.flag(f);
  if (c.other) j.join(leadsTo(c.other));
  {
    const q = cls === 'person' ? wikidataId(c.im) : '';
    const e = c.apart.length ? undefined : entities.get(q);
    j.chapterOfDates(e ? officeStatements(e as WdEntity, ABOUT) : [], { id: 'source/wikidata', loc: q, url: `https://www.wikidata.org/wiki/${q}`, at: HARVESTED });
  }
  if (c.im.sensitivity || c.im.perspectives) j.flag('contested');
  if (cls === 'person') {
    const q = wikidataId(c.im) || undefined;
    const e = q ? entities.get(q) : undefined;
    const why = [...imMarks(c.im, MARKS), ...(e ? wdMarks(e, MARKS) : []), ...listedMark(id, q, MARKS)];
    if (why.length) { j.flag(NO_DEPICTION); neverShown.push(`${id}: ${why.join('; ')}`); }
  }
  if (NEEDS_TIE.has(cls) && !isLocated(j.rec)) {
    const tie = tieOf(j.rec, (x) => labels.get(x));
    if (tie) j.tie(tie);
    else if (!j.rec.tie) { count('in the set, and left out: no link says what ties it to the country', c.im); throw new Error(`${id} is in the set and has no tie`); }
  }
  j.importance([1, 2, 3].includes(c.im.importance) ? c.im.importance : cls === 'work' ? 3 : 2);
  j.links(Object.fromEntries(textLinks(c.im.summary?.en).map((x) => [x, second.resolve(x)]).filter((x): x is [string, string] => x[1] !== undefined && x[1] !== id)));
  j.apart(c.apart.map((x) => x.id));
  const rec = j.done();
  if (blocked(rec)) throw new Error(`${id}: the finished record does not pass the hard block, and its source did`);
  push(rec);
  count('written', c.im);
}
byHand.done();
// A date that the reader of dates does not know is left out, and the run says so.
const unread = chosen.flatMap((c) => ['born', 'died', 'start', 'end'].filter((k) => c.im[k]?.edtf && !dateOf(c.im[k])).map((k) => `${c.im.id} ${k} ${c.im[k].edtf}`));
const known = new Set(valuesFile().occupation.known);
const newWords = [...new Set([...out.values()].flat().filter((r) => r.id.startsWith('person/')).flatMap((r) => (r.facts ?? []).filter((f) => f.k === 'occupation' && !known.has(String(f.v))).map((f) => String(f.v))))];

// 5. The sources that the records cite, in a row or in the text.
const used = new Set([...out.values()].flat().flatMap((r) => [...r.src.map((s) => s.id), ...[...String(r.x?.summary ?? '').matchAll(/\{cite:([a-z0-9-]+)/g)].map((m) => `source/${m[1]}`)]));
const withoutText: Context = { ...second, quiet: quietSources([...others, ...[...out.values()].flat()]) };
for (const s of [...used].sort()) {
  const im = sources.get(s);
  if (heldSources.has(s) || !im || s === 'source/quran') continue;
  const j = new Joiner(baseRecord(im, s, withoutText));
  j.importance(3);
  push(j.done());
  count('written', im);
}

// 6. Write. An id of the last run must still have its record, here or in another tool (the record from Wikidata takes the place of one that schema/im-out.json sends away).
const written = new Set([...out.values()].flat().map((r) => r.id));
const lost = registry.lost(written).filter((id) => !id.startsWith('source/') && !registry.has(id));
if (lost.length) throw new Error(`These ids of the run before are gone, and no record has them as an alias: ${lost.join(', ')}`);
const n: Record<string, number> = {};
for (const cls of classFolders()) {
  const recs = out.get(cls);
  if (!recs && !readdirSync(join(DATA, cls)).some((f) => /^im-\d\d\.jsonl$/.test(f))) continue;
  n[cls] = writeShards(cls, 'im', recs ?? []);
  out.delete(cls);
}
for (const [cls, recs] of [...out].sort()) n[cls] = writeShards(cls, 'im', recs);

const joined = chosen.filter((c) => c.other).map((c) => ({ im: c.im.id, with: c.other!.ext?.wikidata ?? c.other!.id }));
const lookAlike = chosen.flatMap((c) => c.apart.map((a) => ({ im: c.im.id, other: a.id, why: a.why })));
writeFileSync(imFile(WORK, 'report.json'), JSON.stringify({ meta, counts, written: n, joined, pairs: lookAlike, quoted, noLabel, leads, doubted, saidDraft, out: outRows, drafts, neverShown }, null, 1) + '\n');
for (const [why, by] of Object.entries(counts)) console.log(`${String(Object.values(by).reduce((a, b) => a + b, 0)).padStart(6)}  ${why}: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c} ${k}`).join(', ')}`);
console.log('written', n);
console.log(`one record with a record of another tool: ${joined.map((x) => `${x.im} (${x.with})`).join(', ') || 'none'}`);
console.log(`two records that look like one person: ${lookAlike.map((p) => `${p.im} and ${p.other} (${p.why})`).join('; ') || 'none'}`);
console.log(`people who are never shown: ${neverShown.join(' | ') || 'none'}`);
if (quoted.length) console.log(`left out, words of the Qur'an as typed text: ${quoted.join(', ')}`);
if (saidDraft.length) console.log(`left out, published and called a draft by its own text: ${saidDraft.join(', ')}`);
for (const [id, why] of outRows) console.log(`left out, schema/im-out.json: ${id}. ${why}`);
if (doubted.length) console.log(`left out, only a link that islam.museum holds for doubtful: ${doubted.join(', ')}`);
if (leads.length) console.log(`concepts that are leads for schema/topics.json: ${leads.map((l) => l.id).join(', ')}`);
if (noLabel.length) console.log(`left out, no English label: ${noLabel.join(', ')}`);
if (unread.length) console.log(`dates that were not read: ${unread.join(', ')}`);
if (newWords.length) console.log(`occupations that schema/values.json does not know: ${newWords.join(', ')}`);
for (const l of voiceReport([...allRecords()])) console.log(l);
if (list) for (const c of chosen) console.log(`  ${idOf.get(c.im.id)}\t${c.im.label.en}\t${c.reasons.join('; ')}`);
