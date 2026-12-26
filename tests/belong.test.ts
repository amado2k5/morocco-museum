// Why a record is in this museum (tools/ingest/lib/belong.ts), the list of the states, and the records that the
// texts name. The country comes from site/config/site.json: the rule reads "about the country of the museum".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadFormer } from '../tools/check/addresses.ts';
import { belongFile, belonging, type BelongFile } from '../tools/ingest/lib/belong.ts';
import { country } from '../tools/ingest/lib/country.ts';
import { allRecords } from '../tools/ingest/lib/jsonl.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import { stateFile, stateReader, type StateFile } from '../tools/ingest/lib/states.ts';
import { accountOf, idsInText, idsInTexts } from '../tools/ingest/lib/textids.ts';
import type { WdEntity } from '../tools/ingest/lib/wd.ts';
import { typesFile } from '../tools/ingest/lib/leftout.ts';
import { waitFor } from './lib/records.ts';

const HOME = country();
// Every id of these tests but the id of the country is invented: it has the shape of an id and names nothing.
const UNION = 'Q90000001', OTHER = 'Q90000002', THIRD = 'Q90000003', SEA = 'Q90000004', TOWN = 'Q90000005', OFFICE = 'Q90000006',
  LAKE = 'Q90000007', EMPEROR = 'Q90000008';
const entity = (q: string, en: string, c: Record<string, unknown[]>, den?: string): WdEntity => ({ q, en, den, sl: {}, nsl: 1, c });
const human = { P31: ['Q5'] };
const labels = new Map(Object.entries({
  [HOME.wikidata]: { en: HOME.name }, [UNION]: { en: 'A union of two lands' }, [OTHER]: { en: 'The other land' }, [THIRD]: { en: 'A third land' },
  [SEA]: { en: 'Mediterranean Sea' }, [TOWN]: { en: `A town of ${HOME.name}` }, [OFFICE]: { en: 'caid', den: `governor of a district of ${HOME.name}` },
  [LAKE]: { en: 'a lake' }, [EMPEROR]: { en: 'An emperor from outside' },
}));
/** A state that held the country and another land together, as the rule file of a test names it. */
const union: Partial<BelongFile> = {
  country: [[HOME.wikidata, HOME.name], [UNION, 'A union of two lands']],
  union: [{ states: [UNION], other: 'other land' }],
};
const read = (list: WdEntity[], change: Partial<BelongFile> = {}) =>
  belonging({ ...belongFile(), keep: [], out: [], lower: [], first: [], ...change }, list, (q) => labels.get(q), new Set([LAKE]), new Set());

test('the country of the rule is the country of the museum, and the words find its name', () => {
  const f = belongFile();
  assert.deepEqual(f.country[0], [HOME.wikidata, HOME.name]);
  for (const row of f.country) assert.ok(row.length === 2 && /^Q\d+$/.test(row[0]!) && row[1]!.trim(), row.join(' | '));
  assert.equal(new Set(f.country.map((r) => r[0])).size, f.country.length);
  const named = entity('Q1', `A history of ${HOME.name}`, {});
  assert.match(read([named]).why(named, 'work')!, new RegExp(HOME.name));
  // The file of the site names the country once, with its Wikidata id.
  const site = JSON.parse(readFileSync(join(ROOT, 'site', 'config', 'site.json'), 'utf8')) as { country: { name: string; wikidata: string } };
  assert.deepEqual([site.country.wikidata, site.country.name], [HOME.wikidata, HOME.name]);
  // Every class of the rule has its properties, and a property is the id of a property.
  for (const cls of ['event', 'person', 'topic', 'group', 'work']) assert.ok(f.statements[cls]?.length, cls);
  for (const p of [...Object.values(f.statements).flat(), ...f.through, ...f.root, ...Object.values(f.kin).flat(), ...f.took_part.properties]) assert.match(p, /^P\d+$/);
});

test('a list of words with nothing in it finds nothing', () => {
  const any = entity('Q1', 'A battle somewhere', { P276: [SEA] }, 'naval battle of 1941');
  assert.equal(read([any], { words: [], names: [] }).why(any, 'event'), undefined);
  assert.equal(read([any], { words: [], names: [] }).central(any, 'event'), false);
});

test('a word of the name or the description, and a place of the country, are reasons; a wide sea is none', () => {
  const embassy = entity('Q1', `Embassy to ${HOME.name}`, { P276: [SEA] });
  const described = entity('Q4', 'A treaty', {}, `treaty between two powers about ${HOME.name}`);
  const convoy = entity('Q2', 'Battle of the convoy', { P276: [SEA] }, 'naval battle of 1941');
  const lake = entity('Q3', 'Flood', { P276: [LAKE] });
  const b = read([embassy, described, convoy, lake]);
  assert.match(b.why(embassy, 'event')!, new RegExp(HOME.name));
  assert.match(b.why(described, 'event')!, new RegExp(HOME.name));
  assert.equal(b.why(convoy, 'event'), undefined);
  assert.match(b.why(lake, 'event')!, /a lake/);
});

test('the description of a value counts: an office that is described as an office of the country', () => {
  const holder = entity('Q4', 'A name', { ...human, P39: [OFFICE] }, 'official');
  assert.match(read([holder]).why(holder, 'person')!, /caid/);
});

test('a word that is also a name says nothing in the name of a person', () => {
  const rule = { words: [...belongFile().words, 'idris\\w*'], names: ['idris\\w*'] };
  const person = entity('Q5', 'Idris Khan', human);
  const house = entity('Q6', 'Idrisid coinage', {});
  const b = read([person, house], rule);
  assert.equal(b.why(person, 'person'), undefined);
  assert.match(b.why(house, 'topic')!, /Idrisid/);
  // In the description of a person the word counts again.
  const described = entity('Q7', 'A name', human, 'Idrisid emir');
  assert.match(read([described], rule).why(described, 'person')!, /Idrisid/);
});

test('the citizenship of a state that held two lands is no tie for a person of the other land', () => {
  const both = entity('Q6', 'A', { ...human, P27: [UNION, OTHER] });
  const described = entity('Q7', 'B', { ...human, P27: [UNION] }, 'poet of the other land');
  const abroad = entity('Q8', 'C', { ...human, P27: [UNION, THIRD] });
  const b = read([both, described, abroad], union);
  assert.equal(b.why(both, 'person'), undefined);
  assert.equal(b.why(described, 'person'), undefined);
  assert.match(b.why(abroad, 'person')!, /A union of two lands/);
});

test('a birth in the other land of such a state is no tie, and the citizenship of the country itself is one', () => {
  const poet = entity('Q11', 'A', { ...human, P27: [OTHER, UNION], P19: [OTHER] }, 'poet of the other land');
  const citizen = entity('Q12', 'B', { ...human, P27: [UNION, HOME.wikidata] }, 'film director of the other land');
  const plain = entity('Q13', 'C', { ...human, P27: [UNION] });
  const b = read([poet, citizen, plain], union);
  assert.equal(b.why(poet, 'person'), undefined);
  assert.match(b.why(citizen, 'person')!, new RegExp(`P27: ${HOME.name}`));
  assert.match(b.why(plain, 'person')!, /A union of two lands/);
});

test('the country as one of many countries is no tie for a language or a people', () => {
  const many = [HOME.wikidata, 'Q90001001', 'Q90001002', 'Q90001003', 'Q90001004', 'Q90001005'];
  assert.ok(many.length > belongFile().many);
  const wide = entity('Q9', 'A language of many countries', { P17: many });
  const own = entity('Q10', 'A language of two countries', { P17: [HOME.wikidata, OTHER] });
  const b = read([wide, own]);
  assert.equal(b.why(wide, 'topic'), undefined);
  assert.match(b.why(own, 'topic')!, new RegExp(HOME.name));
});

test('one step from a record with a tie is a tie, and two steps are none', () => {
  const son = entity('Q11', 'Son', { ...human, P19: [TOWN], P22: ['Q12'] });
  const father = entity('Q12', 'Father', { ...human, P22: ['Q13'] });
  const grandfather = entity('Q13', 'Grandfather', human);
  const b = read([son, father, grandfather]);
  assert.match(b.why(father, 'person')!, /Son/);
  assert.equal(b.why(grandfather, 'person'), undefined);
});

test('an office of a power from outside counts only for the years in which the country was under it', () => {
  const offices = [{ wikidata: EMPEROR, label: 'An emperor from outside', years: [[750, 969], [1171, 1250]] as [number, number][], why: 'the country was a province of this power in these years' }];
  const at = (from: number, to: number) => [{ v: EMPEROR, q: { P580: { t: `+${String(from).padStart(4, '0')}-00-00`, p: 9 }, P582: { t: `+${String(to).padStart(4, '0')}-00-00`, p: 9 } } }];
  const early = entity('Q14', 'Early', { ...human, P39: at(813, 833) });
  const between = entity('Q15', 'Later', { ...human, P39: at(1031, 1075) });
  const b = read([early, between], { offices });
  assert.match(b.why(early, 'person')!, /An emperor from outside/);
  assert.equal(b.why(between, 'person'), undefined);
  // Without the list of offices the same statement is no reason.
  assert.equal(read([early], { offices: [] }).why(early, 'person'), undefined);
});

test('a row must name the label of the stored file, must be needed, and must find its entity', () => {
  const x = entity('Q16', 'A plague', {});
  assert.equal(read([x], { keep: [['Q16', 'A plague', 'A page of a book says that it reached the country']] }).why(x, 'event'), 'A page of a book says that it reached the country');
  assert.throws(() => read([x], { keep: [['Q16', 'Another plague', 'why']] }).why(x, 'event'), /expects the label/);
  const named = entity('Q17', `Bombardment of a port of ${HOME.name}`, {});
  assert.throws(() => read([named], { keep: [['Q17', named.en!, 'why']] }).why(named, 'event'), /has a reason by the rule now/);
  assert.deepEqual(read([x], { out: [['Q18', 'Nothing', 'why']] }).unused(), ['Q18']);
});

test('of the first importance is what is itself about the country', () => {
  const war = entity('Q19', 'A war of the world', { P710: [HOME.wikidata] });
  const song = entity('Q20', 'Song', { P17: [HOME.wikidata] });
  const b = read([war, song], { lower: [['Q20', 'Song', 'why']] });
  assert.equal(b.central(war, 'event'), false);
  assert.equal(b.central(song, 'work'), false);
  assert.equal(read([song]).central(song, 'work'), true);
  assert.equal(read([war], { first: [['Q19', 'A war of the world', 'why']] }).central(war, 'event'), true);
});

test('every row of the table gives a reason, and no entity stands in two parts that contradict', () => {
  const f = belongFile();
  for (const r of [...f.keep, ...f.out, ...f.lower, ...f.first]) assert.ok(r.length === 3 && /^Q\d+$/.test(r[0]!) && r[2]!.length > 15, r.join(' | '));
  const all = [...f.keep, ...f.out].map((r) => r[0]);
  assert.equal(new Set(all).size, all.length);
  assert.ok(f.lower.every((r) => !f.first.some((x) => x[0] === r[0])));
  for (const u of f.union) assert.ok(u.states.every((q) => /^Q\d+$/.test(q)) && u.other.trim(), JSON.stringify(u));
  for (const o of f.offices) assert.ok(/^Q\d+$/.test(o.wikidata) && o.label.trim() && o.why.length > 15 && o.years.every(([a, b]) => a <= b), o.wikidata);
});

test('the ids that a text names are read, and an account is about its own record', () => {
  assert.deepEqual([...idsInText('See [a](/person/a-name/) and `event/a-treaty`, not my-person/x or /time/rulers/.')], ['person/a-name', 'event/a-treaty']);
  assert.equal(accountOf('content/en/event/a-treaty.md'), 'event/a-treaty');
  assert.equal(accountOf('content/en/pages/about.md'), undefined);
});

test('no record that an account, a page or a guide of the search names is gone, and none that is gone is here', () => {
  const { gone } = loadFormer();
  const ids = new Set([...allRecords()].map((r) => r.id));
  const texts = idsInTexts();
  assert.deepEqual(Object.keys(gone).filter((id) => texts.has(id)), []);
  assert.deepEqual(Object.keys(gone).filter((id) => ids.has(id)), []);
});

test('a state that the list does not know is named, and a listed or a joined one is not', () => {
  const f: StateFile = {
    about: '', line: [['state/a-kingdom', 'Q90000030', 'A kingdom']], dynasties: [], eras: [],
    others: [['state/an-empire-abroad', 'Q90000031', 'An empire abroad', 'Its fleet took a port of the country']],
    out: [['Q90000032', 'A time of the world', 'A time of the world, with no statement about the country']],
  };
  const r = stateReader(f, new Set(['Q21']));
  assert.equal(r.has(entity('Q90000030', 'A kingdom', {})), true);
  assert.equal(r.has(entity('Q90000031', 'An empire abroad', {})), true);
  assert.equal(r.has(entity('Q21', 'joined', {})), true);
  assert.equal(r.has(entity('Q90000032', 'A time of the world', {})), false);
  assert.deepEqual(r.unknown(), []);
  r.has(entity('Q22', 'A new empire', {}, 'somewhere'));
  assert.deepEqual(r.unknown(), ['Q22 "A new empire": somewhere']);
  // A row of `out` names the label of the stored file.
  assert.throws(() => stateReader(f, new Set()).has(entity('Q90000032', 'Another label', {})), /expects the label/);
});

test('the list of the states is well formed: an id, a Wikidata id or none, a label, and a reason where one is asked', () => {
  const f = stateFile();
  const listed = [...f.line, ...f.dynasties, ...f.eras, ...f.others];
  for (const [id, q, label] of listed) {
    assert.match(id!, /^state\/[a-z0-9-]+$/);
    assert.match(q!, /^(?:Q\d+)?$/, id);
    assert.ok(label!.trim(), id);
  }
  assert.equal(new Set(listed.map((r) => r[0])).size, listed.length);
  const qs = listed.map((r) => r[1]!).filter(Boolean);
  assert.equal(new Set(qs).size, qs.length);
  for (const r of f.others) assert.ok(r[3]!.length > 10, r[0]);
  for (const r of f.out) assert.ok(/^Q\d+$/.test(r[0]!) && r[1]!.trim() && r[2]!.length > 10, r.join(' | '));
  assert.ok(f.out.every((r) => !qs.includes(r[0]!)));
});

test('each state of the list has a record, and each state of the museum is on the list', waitFor('state'), () => {
  const f = stateFile();
  const states = new Map([...allRecords(['state'])].map((r) => [r.id, r]));
  const listed = [...f.line, ...f.dynasties, ...f.eras, ...f.others];
  for (const [id, q, label] of listed) {
    const r = states.get(id!);
    assert.ok(r, `${id} has no record`);
    assert.equal(r.ext?.wikidata ?? '', q, id);
    assert.equal(r.label, label, id);
  }
  // Every state of the museum is on the list, and the joined ones are not records.
  const known = new Set(listed.map((r) => r[0]));
  assert.deepEqual([...states.keys()].filter((id) => !known.has(id)), []);
  for (const row of typesFile().same ?? []) if (row[2]!.startsWith('state/')) assert.ok(states.has(row[2]!), row[2]);
});
