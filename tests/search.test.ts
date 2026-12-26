// The keys of the names index and the lookup of the search page (site/scripts/search-keys.js, site/lib/search.ts).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../tools/check/lib.ts';
import { indexName, nameGroups, namesOf, provincesOf, shards, COMMON_ABOVE, GROUP_ABOVE, NAME_MAX, SPLIT_ABOVE } from '../site/lib/search.ts';
import { typedForms } from '../tools/check/search.ts';
import { findPlace } from '../site/templates/home.ts';
import { museumNumber } from '../site/templates/parts.ts';
import type { R } from '../site/lib/store.ts';
import { askedBefore, askedIn, classOf, cut, fileOf, idKeys, idUrl, keysOf, lookup, norm, score, scoreLoose, scopeOf, scriptOf, searchAddress, shardOf, inProvince, skeleton, skeletonsOf, statusOf, untitled, within, type Index, type IndexFile } from '../site/scripts/search-keys.js';

test('the plain form: no accents, no vowel marks, one form of alef, ya and ta marbuta', () => {
  assert.equal(norm('Al-Qāhirah'), 'al qahirah');
  assert.equal(norm('  Kafr   el-Sheikh '), 'kafr el sheikh');
  assert.equal(norm('أَبُو سِمْبِل'), 'ابو سمبل');
  assert.equal(norm('إسنا'), norm('اسنا'));
  assert.equal(norm('القاهرة'), norm('القاهره'));
  assert.equal(norm('مصطفى'), norm('مصطفي'));
  // Signs of transliteration and apostrophes leave no gap in the word.
  assert.equal(norm('ʿIzbat al-Burj'), 'izbat al burj');
  assert.equal(norm("Sa'd Zaghlul"), 'sad zaghlul');
  assert.equal(norm('Saint Catherine’s'), 'saint catherines');
});

test('a name and its way of writing without spaces give one key', () => {
  assert.equal(cut('Kafr El Sheikh').sq, 'kafrelsheikh');
  assert.equal(cut('Kafr el-Sheikh').sq, cut('Kafrelsheikh').sq);
  assert.equal(cut('كفر الشيخ').sq, cut('كفرالشيخ').sq);
  assert.equal(cut('كفر أبو سعد').sq, cut('كفرأبوسعد').sq);
  // The article at the start is not part of the key, in either script.
  assert.equal(cut('Al-Qāhirah').sq, 'qahirah');
  assert.equal(cut('القاهرة').sq, cut('قاهرة').sq);
  assert.deepEqual(cut('Ahmad ibn Tulun').kept, ['ahmad', 'tulun']);
  // A name of stop words only keeps them.
  assert.deepEqual(cut('The').kept, ['the']);
  assert.deepEqual(keysOf('Kafr El Sheikh').sort(), ['kafr', 'kafrelsheikh', 'sheikh']);
  // A key of one letter is not kept.
  assert.deepEqual(keysOf('Tomb A 5').sort(), ['tomb', 'tomba5']);
});

test('how well a name answers a query', () => {
  const s = (name: string, q: string) => score(cut(name), cut(q));
  assert.equal(s('Zagazig', 'zagazig'), 100);
  assert.equal(s('Kafr El Sheikh', 'kafrelsheikh'), 100);
  assert.equal(s('Kafr El Sheikh', 'kafr sheikh'), 100);
  assert.equal(s('كفر أبو سعد', 'كفرابوسعد'), 100);
  assert.equal(s('كفرأبوسعد', 'كفر ابو سعد'), 100);
  // Whole words of a longer name come before a name that only begins the same way.
  assert.equal(s('Ahmad ibn Tulun', 'ibn tulun'), 90);
  assert.equal(s('Mosque of Ibn Tulun', 'ibn tulun'), 90);
  assert.equal(s('The Tulunids', 'ibn tulun'), 80);
  assert.equal(s('Tutankhamun', 'tut'), 80);
  assert.equal(s('Sheikh Kafr', 'kafr sheikh'), 70);
  assert.equal(s('Head of Tutankhamun', 'tut'), 60);
  assert.equal(s('Tutankhamun Head', 'head tut'), 50);
  assert.equal(s('Kafr Saqr', 'kafr sheikh'), 0);
  assert.equal(s('Giza', 'gizah'), 0);
});

test('the skeleton is the same for the ways of writing one Arabic name in Latin letters', () => {
  for (const [a, b] of [['mansoura', 'mansurah'], ['sohag', 'suhaj'], ['tanta', 'tantah'], ['asyut', 'assiut'], ['aswan', 'assuan'],
    ['faiyum', 'fayoum'], ['damietta', 'dumyat'], ['zagazig', 'zaqaziq'], ['sharqia', 'sharkia'], ['dakahlia', 'daqahliyah']]) {
    assert.equal(skeleton(a), skeleton(b), `${a} and ${b}`);
  }
  assert.notEqual(skeleton('mansoura'), skeleton('minya'));
  // A word in another script has none.
  assert.equal(skeleton('طنطا'), '');
  assert.deepEqual(skeletonsOf('Al Mansurah'), ['mnsr']);
  assert.equal(scoreLoose(cut('Mansoura'), cut('mansurah')), 30);
  assert.equal(scoreLoose(cut('Minya'), cut('mansurah')), 0);
  // A skeleton of two letters says too little.
  assert.equal(scoreLoose(cut('Qena'), cut('kina')), 0);
});

// The four French forms (order 20, rule 9), one test each. Before 26 December 2026 none of these pairs joined.
const joins = (...pairs: [string, string][]) => { for (const [a, b] of pairs) { assert.equal(skeleton(a), skeleton(b), `${a} and ${b}`); assert.ok(skeletonsOf(a).some((k) => skeletonsOf(b).includes(k)), `${a} finds ${b}`); } };
test('French forms: dj is j', () => joins(['djebel', 'jebel'], ['djerada', 'jerada'], ['oudjda', 'oujda']));
test('French forms: the soft c is s', () => joins(['guercif', 'jarsif'], ['nacer', 'nasir']));
test('French forms: the end -er after a g', () => {
  joins(['tanger', 'tanja']);
  // Any other -er keeps its r: it is a letter of the name.
  assert.notEqual(skeleton('kader'), skeleton('kada'));
});
test('French forms: the article that is written into the word', () => {
  joins(['essaouira', 'sawira'], ['essaouira', 'suwayra'], ['errachidia', 'rachidia'], ['ennador', 'nador']);
  assert.notEqual(skeleton('essaouira'), skeleton('sour'));
  assert.notEqual(skeleton('sawira'), skeleton('sour'));
});

test('the file of a key follows the split prefixes; a file name is plain ASCII', () => {
  const split = new Set(['ka', 'kaf', 'kafr']);
  assert.equal(shardOf('zagazig', split), 'za');
  assert.equal(shardOf('kom', split), 'ko');
  assert.equal(shardOf('karnak', split), 'kar');
  assert.equal(shardOf('kafr', split), 'kafr');
  assert.equal(shardOf('kafrelsheikh', split), 'kafre');
  assert.equal(shardOf('ka', split), 'ka');
  assert.equal(fileOf('kaf'), 'kaf');
  assert.equal(fileOf('كف'), 'u643u641');
  assert.match(fileOf('ḫw'), /^[a-z0-9]+$/);
});

const rec = (id: string, label: string, names: string[] = [], imp = 3, x: Record<string, unknown> = {}, kind = 'village'): R =>
  ({ id, cls: id.split('/')[0], kind, label, names: names.map((t) => ({ t, lang: 'ar', s: 0 })), url: `/${id}/`, imp, x }) as unknown as R;

test('the names of a record: the label, each name once, and the spelling of the list', () => {
  const r = rec('place/kafr-abu-saad', 'Kafr Abu Saad', ['كفر أبو سعد', 'Kafr Abū Sa‘d', 'Kafr Abu Sa\'d'], 3, { arList: 'كفرأبوسعد' });
  // "Kafr Abu Sa'd" adds no key to "Kafr Abū Sa‘d", and the list's spelling adds none to the Arabic name.
  assert.deepEqual(namesOf(r), ['Kafr Abu Saad', 'كفر أبو سعد', 'Kafr Abū Sa‘d']);
  // The spelling without spaces first: the spaced one still adds its words.
  assert.deepEqual(namesOf(rec('place/b', 'Kafrelsheikh', ['Kafr El Sheikh'])), ['Kafrelsheikh', 'Kafr El Sheikh']);
  assert.deepEqual(namesOf(rec('place/a', 'Tanta', ['طنطا', 'Tantah'])), ['Tanta', 'طنطا', 'Tantah']);
});

/** A small index in memory, made with the code of the build, and the lookup of the page on it. */
function build(records: R[]) {
  const entries = records.flatMap((r) => namesOf(r).flatMap((name) => keysOf(name).map((key) => ({ key, rec: r, name }))));
  const loose = records.flatMap((r) => namesOf(r).flatMap((name) => skeletonsOf(name).map((key) => ({ key, rec: r, name }))));
  const a = shards(entries, 2, 60);
  const b = shards(loose, 3, 0);
  const files = new Map<string, IndexFile>();
  const put = (folder: string, set: typeof a) => {
    for (const [prefix, f] of set.files) {
      const recs: R[] = [];
      const n: (number | [number, string])[] = [];
      for (const e of f.entries) {
        if (!recs.includes(e.rec)) recs.push(e.rec);
        n.push(e.name === e.rec.label ? recs.indexOf(e.rec) : [recs.indexOf(e.rec), e.name]);
      }
      files.set(`/search/${folder}/${fileOf(prefix)}.json`, { v: 1, ...(f.more ? { more: true } : {}), r: recs.map((r) => [r.url, r.label, String(r.x?.hint ?? ''), r.imp ?? 3]), n });
    }
  };
  put('idx', a);
  put('sk', b);
  const index: Index = { v: 1, records: records.length, names: 0, split: a.split, common: a.common, sk: b.split, skCommon: b.common, provinces: provincesOf(records) };
  return { index, a, find: (q: string) => lookup(q, index, (url) => files.get(url) ?? null) };
}

test('a place is found by its English name, its Arabic name, with or without spaces, and by a similar spelling', async () => {
  const { find } = build([
    rec('place/mansoura', 'Mansoura', ['المنصورة', 'Al Mansurah'], 1),
    rec('place/kafr-abu-saad', 'Kafr Abu Saad', ['كفر أبو سعد'], 3, { arList: 'كفرأبوسعد' }),
    rec('place/kafr-saqr', 'Kafr Saqr', ['كفر صقر'], 2),
    rec('person/ahmad-ibn-tulun', 'Ahmad ibn Tulun', ['أحمد بن طولون'], 2),
    rec('state/tulunids', 'The Tulunids', [], 1),
  ]);
  const urls = async (q: string) => (await find(q)).hits.map((h) => h.url);
  assert.deepEqual(await urls('mansoura'), ['/place/mansoura/']);
  assert.deepEqual(await urls('المنصورة'), ['/place/mansoura/']);
  assert.deepEqual(await urls('منصوره'), ['/place/mansoura/']);
  assert.deepEqual(await urls('كفرابوسعد'), ['/place/kafr-abu-saad/']);
  assert.deepEqual(await urls('كفر ابو سعد'), ['/place/kafr-abu-saad/']);
  assert.deepEqual(await urls('kafr'), ['/place/kafr-saqr/', '/place/kafr-abu-saad/']);
  assert.deepEqual(await urls('saad kafr'), ['/place/kafr-abu-saad/']);
  // Whole words first, though the state is better known.
  assert.deepEqual(await urls('ibn tulun'), ['/person/ahmad-ibn-tulun/', '/state/tulunids/']);
  assert.deepEqual(await urls('ابن طولون'), ['/person/ahmad-ibn-tulun/']);
  // No name is written this way; the skeleton finds the city.
  const other = await find('mansoorah');
  assert.deepEqual(other.hits, []);
  assert.deepEqual(other.loose.map((h) => h.url), ['/place/mansoura/']);
  assert.equal((await find('m')).short, true);
});

test('a person of the first rank comes before the hamlets that bear the name; a place of the first rank with this name stays first', async () => {
  const { find } = build([
    rec('place/nasser', 'Nasser', ['ناصر'], 2), rec('place/nasser-2', 'Nasser', ['ناصر'], 3),
    rec('person/gamal-abdel-nasser', 'Gamal Abdel Nasser', ['جمال عبد الناصر'], 1),
    rec('person/amr-nasser', 'Amr Nasser', ['عمرو ناصر'], 3),
    rec('place/aswan', 'Aswan', ['أسوان'], 1), rec('monument/aswan-dam', 'Aswan High Dam', ['السد العالي'], 1),
  ]);
  const urls = async (q: string) => (await find(q)).hits.map((h) => h.url);
  assert.deepEqual(await urls('nasser'), ['/person/gamal-abdel-nasser/', '/place/nasser/', '/place/nasser-2/', '/person/amr-nasser/']);
  assert.equal((await urls('ناصر'))[0], '/person/gamal-abdel-nasser/');
  assert.equal((await urls('aswan'))[0], '/place/aswan/');
});

test('a large file is split by one more letter, and a very common word keeps its best-known names', async () => {
  const many: R[] = [];
  for (let i = 0; i < SPLIT_ABOVE + 200; i++) many.push(rec(`place/izbat-${i}`, `Izbat ${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + ((i >> 3) % 26))}n${i}`, [], 3));
  many.push(rec('place/izbat-al-burj', 'Izbat al-Burj', [], 1));
  many.push(rec('place/izbat', 'Izbat', [], 3));
  const { index, a, find } = build(many);
  assert.ok(index.split.includes('iz'), 'the file of "iz" is split');
  assert.ok(index.common.includes('izbat'), '"izbat" is a common word');
  for (const f of a.files.values()) assert.ok(f.entries.length <= SPLIT_ABOVE + 60, 'no file is far above the limit');
  // The common word alone: the best-known names, the place that has this name and nothing more among them.
  const all = await find('izbat');
  assert.equal(all.more, true);
  assert.ok(all.hits.length <= COMMON_ABOVE + 60);
  assert.equal(all.hits[0].url, '/place/izbat/');
  assert.equal(all.hits[1].url, '/place/izbat-al-burj/');
  // With one more word, every place is found by the whole name.
  assert.deepEqual((await find('izbat al burj')).hits.map((h) => h.url), ['/place/izbat-al-burj/']);
  const one = many[1234];
  assert.deepEqual((await find(one.label)).hits.map((h) => h.url), [one.url]);
});

const object = (n: number, label: string, number?: string, fact = 'accession number'): R => ({
  id: `object/t-${n}`, kind: 'object', label, ...(number ? { facts: [{ k: fact, v: number, s: 0 }] } : {}),
}) as unknown as R;

test('an object is also named by the number that its museum gave to it', () => {
  assert.equal(museumNumber(object(1, 'Jar', '26.7.1394')), '26.7.1394');
  assert.equal(museumNumber(object(2, 'Stela', 'E 5350', 'inventory number')), 'E 5350');
  assert.equal(museumNumber(object(3, 'Jar')), undefined);
  // Only an object has a museum number: the same fact on another record is not a name.
  assert.equal(museumNumber({ id: 'place/x', facts: [{ k: 'accession number', v: '1', s: 0 }] } as unknown as R), undefined);
  assert.deepEqual(namesOf(object(1, 'Jar', '26.7.1394')), ['Jar', '26.7.1394']);
});

test('a name that very many objects share is one group; the museum number is never the name of a group', () => {
  const objects: R[] = [];
  for (let i = 0; i <= GROUP_ABOVE; i++) objects.push(object(i, i % 3 ? 'Amulet' : 'amulet', '1'));
  for (let i = 0; i < GROUP_ABOVE; i++) objects.push(object(1000 + i, 'Scarab', '1'));
  objects.push({ id: 'place/amulet', kind: 'village', label: 'Amulet' } as unknown as R);
  const groups = nameGroups(objects);
  // One more than the limit makes a group; exactly the limit does not. Every object has the number "1": no group.
  assert.deepEqual([...groups.keys()], ['amulet']);
  const g = groups.get('amulet')!;
  assert.equal(g.ids.length, GROUP_ABOVE + 1);
  // The spelling that most of the objects use is the name of the group, and the address is the plain name.
  assert.equal(g.name, 'Amulet');
  assert.equal(g.url, '/collection/named/amulet/');
  assert.ok(!g.ids.includes('place/amulet'));
});

test('the address of a group whose name is not in plain Latin letters is a stable code', () => {
  const objects: R[] = [];
  for (let i = 0; i <= GROUP_ABOVE; i++) objects.push(object(i, 'جعران'));
  const url = [...nameGroups(objects).values()][0].url;
  assert.match(url, /^\/collection\/named\/x-[0-9a-f]{12}\/$/);
  assert.equal([...nameGroups(objects).values()][0].url, url);
});

test('a number of Wikidata, Pleiades, GeoNames or VIAF is read from the forms that a visitor may paste', () => {
  for (const q of ['Q1523', ' q1523 ', 'https://www.wikidata.org/wiki/Q1523', 'http://www.wikidata.org/entity/Q1523']) assert.deepEqual(idKeys(q), ['q1523'], q);
  for (const q of ['pleiades 736963', 'Pleiades: 736963', 'https://pleiades.stoa.org/places/736963', 'https://pleiades.stoa.org/places/736963/']) assert.deepEqual(idKeys(q), ['pleiades/736963'], q);
  assert.deepEqual(idKeys('https://www.geonames.org/358619/kafr-el-sheikh.html'), ['geonames/358619']);
  assert.deepEqual(idKeys('http://viaf.org/viaf/89597697'), ['viaf/89597697']);
  assert.deepEqual(idKeys('358619'), ['pleiades/358619', 'geonames/358619', 'viaf/358619']);
  for (const q of ['Q', 'Queen Tiye', '1250', '1952-1970', 'pleiades', 'room 12345', 'geonames in Egypt 12']) assert.deepEqual(idKeys(q), [], q);
  assert.equal(idUrl('q1523'), '/search/id/23.json');
  assert.equal(idUrl('pleiades/736963'), '/search/id/63.json');
  assert.equal(idUrl('q7'), '/search/id/07.json');
});

test('the number of an object is found in the short ways in which visitors write it', async () => {
  // The numbers are of the Met, of Penn, of the Fitzwilliam and of the National Museum of Natural History.
  const { find } = build([
    object(1, 'Shabti', '09.182.7a–c'), object(2, 'Statue', 'E6043'), object(3, 'Jar', 'E.1.1932'),
    object(4, 'Blade', 'A466351-0', 'USNM number'), object(5, 'Bead', '26.7.1394'),
  ].map((r) => ({ ...r, url: `/${r.id}/` }) as R));
  const first = async (q: string) => (await find(q)).hits[0]?.url;
  for (const q of ['09.182.7a–c', '9.182.7', '09.182.7', '9.182.7a-c', '9 182 7']) assert.equal(await first(q), '/object/t-1/', q);
  for (const q of ['E6043', 'E 6043', 'e.6043', '6043']) assert.equal(await first(q), '/object/t-2/', q);
  for (const q of ['E.1.1932', '1.1932', 'E1 1932']) assert.equal(await first(q), '/object/t-3/', q);
  for (const q of ['A466351-0', 'A466351', '466351']) assert.equal(await first(q), '/object/t-4/', q);
  assert.equal(await first('26.7.1394'), '/object/t-5/');
  assert.equal(await first('6044'), undefined);
  // One digit is too short to look up, so "04" keeps its zero.
  assert.deepEqual(cut('04').kept, ['04']);
  assert.equal(cut('بنت ع').sq, 'بنتع');
  assert.deepEqual(cut('09.182.7').kept, ['9', '182', '7']);
  assert.deepEqual(typedForms('09.182.7a–c'), ['9.182.7']);
  assert.deepEqual(typedForms('E6043'), ['6043']);
  assert.deepEqual(typedForms('A466351-0'), ['A466351', '466351']);
  assert.deepEqual(typedForms('26.7.1394'), []);
  // A number is not another spelling of a number, and an ordinal is one word.
  assert.deepEqual(skeletonsOf('E6043'), []);
  assert.deepEqual(cut('18th Dynasty').kept, ['18th', 'dynasty']);
});

// The check found it on 24 December 2026: "12" did not find X12 of Chicago among hundreds of numbers with a 12.
test('a bare number finds the object that has it after its letters, before the numbers that only hold it', async () => {
  const many = Array.from({ length: COMMON_ABOVE + 100 }, (_, i) => object(i, `Bowl ${String.fromCharCode(97 + (i % 26))}${i}`, `12.${i + 1}.7`));
  const { find } = build([...many, object(9001, 'Bracelet with a very long name of its own', 'X12'),
    object(9002, 'Figure of a man, the upper part', 'E12A'), object(9003, 'Figure of a man, the lower part', 'E12B')].map((r) => ({ ...r, url: `/${r.id}/` }) as R));
  assert.equal((await find('12')).hits[0]?.url, '/object/t-9001/');
  // The parts of an object follow, before the numbers that only hold a 12.
  assert.deepEqual((await find('12')).hits.slice(1, 3).map((h) => h.url).sort(), ['/object/t-9002/', '/object/t-9003/']);
  assert.deepEqual((await find('E12')).hits.slice(0, 2).map((h) => h.url).sort(), ['/object/t-9002/', '/object/t-9003/']);
  assert.deepEqual(cut('E77A').stems, ['e77', '77']);
  assert.deepEqual(cut('09.182.7a–c').stems, ['91827']);
  assert.deepEqual(cut('E6043').stems, []);
  assert.deepEqual(cut('Tomb of Ti').stems, []);
  assert.equal(score(cut('X12'), cut('12')), 95);
  assert.equal(score(cut('12'), cut('12')), 100);
  assert.equal(score(cut('12.4.7'), cut('12')), 90);
});

test('the number of a gift that many objects share is not the number of an object', () => {
  assert.equal(museumNumber(object(1, 'Blade', '042207', 'accession lot')), undefined);
});

test('a title of many words is found by its first words', async () => {
  const title = 'Egypt: a man with a water wheel and two oxen beside the river, with palm trees and the pyramids of Giza behind them in the light of the evening. Coloured lithograph by L. Haghe after D. Roberts, 1846';
  const short = indexName(title);
  assert.ok(short.length <= NAME_MAX && title.startsWith(short), short);
  // The cut is between two words.
  assert.equal(title[short.length], ' ', short);
  assert.equal(indexName('Tomb of Nefertari'), 'Tomb of Nefertari');
  const { find } = build([rec('object/wellcome-x', title), rec('object/b', 'Water wheel')]);
  assert.equal((await find('Egypt: a man with a water wheel')).hits[0].url, '/object/wellcome-x/');
});

test('a title before a name is dropped when no record has the name with it', async () => {
  assert.equal(untitled('الملك فاروق'), 'فاروق');
  assert.equal(untitled('King Farouk'), 'Farouk');
  assert.equal(untitled('the Mosque of Ibn Tulun'), 'Ibn Tulun');
  assert.equal(untitled('جامع الحسين'), 'الحسين');
  // A title alone, and a name that begins with no title, stay as they are.
  assert.equal(untitled('الرئيس'), '');
  assert.equal(untitled('Umm Kulthum'), '');
  assert.equal(untitled('عمرو بن العاص'), '');
  const { find } = build([
    rec('person/farouk-of-egypt', 'Farouk of Egypt', ['فاروق الأول'], 1),
    rec('person/anwar-sadat', 'Anwar Sadat', ['أنور السادات'], 1),
    rec('person/hatshepsut', 'Hatshepsut', ['حتشبسوت'], 1),
    rec('object/head', 'Head of Queen Hatshepsut', [], 3),
    rec('person/baybars', 'Baybars', ['السلطان الظاهر بيبرس'], 1),
    rec('person/al-shafii', "Al-Shafi'i", [], 1),
    rec('place/king-mariout', 'King Mariout', [], 2), rec('person/mariout', 'Mariout', [], 2),
    rec('person/muhammad-ali', 'Muhammad Ali', [], 1), rec('person/muhammad-ali-2', 'Prince Muhammad Ali of Egypt', [], 2),
  ]);
  const ask = async (q: string) => { const r = await find(q); return [r.as, ...r.hits.map((h) => h.url)]; };
  assert.deepEqual(await ask('الملك فاروق'), ['فاروق', '/person/farouk-of-egypt/']);
  assert.deepEqual(await ask('King Farouk'), ['Farouk', '/person/farouk-of-egypt/']);
  assert.deepEqual(await ask('الرئيس السادات'), ['السادات', '/person/anwar-sadat/']);
  // Two titles, one after the other.
  assert.deepEqual(await ask('السيد الرئيس السادات'), ['السادات', '/person/anwar-sadat/']);
  // A name that has the title is found with it, and nothing is said of another query.
  assert.deepEqual(await ask('السلطان الظاهر بيبرس'), [undefined, '/person/baybars/']);
  assert.deepEqual(await ask('King Mariout'), [undefined, '/place/king-mariout/']);
  // The queen herself before the works that name her with her title.
  assert.deepEqual(await ask('Queen Hatshepsut'), [undefined, '/person/hatshepsut/', '/object/head/']);
  assert.deepEqual(await ask('Prince Muhammad Ali'), [undefined, '/person/muhammad-ali-2/']);
  // Nothing under either form: the similar spellings of the whole query, as before.
  const none = await find('King Nobody');
  assert.deepEqual([none.as, none.hits.length], [undefined, 0]);
});

test('a town is found as Egyptians write it in Latin letters, short words included', async () => {
  const { find } = build([rec('place/mit-ghamr', 'Mit Ghamr', ['ميت غمر']), rec('place/shibin-el-kom', 'Shibin El Kom', ['شبين الكوم']), rec('place/sers', 'Sirs al Layyānah'), rec('place/ghamra', 'Ghamra'),
    rec('place/minya-al-qamh', 'Minya al-Qamh'), rec('place/mit-abu-el-kom', 'Mit Abu El Kom')]);
  for (const [q, url] of [['Meet Ghamr', '/place/mit-ghamr/'], ['Shebeen El Kom', '/place/shibin-el-kom/'], ['Sers El Lyan', '/place/sers/'],
    ['Menia El Kamh', '/place/minya-al-qamh/'], ['Meet Abo El Kom', '/place/mit-abu-el-kom/']]) {
    const r = await find(q);
    assert.deepEqual([...r.hits, ...r.loose].map((h) => h.url), [url], q);
  }
  const short = await find('Meet');
  assert.deepEqual([...short.hits, ...short.loose], []);
});

test('a village is found with its province behind it, in English, in French and in Arabic', async () => {
  const unit = (slug: string, label: string, names: string[], kind = 'province') => rec(`place/${slug}`, label, names, 1, {}, kind);
  const { find, index } = build([
    // The French form gives the key of the English one; a second spelling gives a key of its own; the bare name of the town does not count.
    unit('zagora-province', 'Zagora Province', ['إقليم زاكورة', 'Province de Zagora', 'Zagoura Province', 'Zagora']),
    unit('meknes-prefecture', 'Meknès Prefecture', ['عمالة مكناس', 'مكناس'], 'prefecture'),
    unit('chichaoua-province', 'Chichaoua Province', ['إقليم شيشاوة', 'الحوز']),
    unit('tiznit-province', 'Tiznit Province', []),
    rec('place/tafraout', 'Tafraout', [], 3, { hint: 'Town · Tiznit Province' }), rec('object/photo', 'Tafraout, near Tiznit', [], 3, { hint: 'Photograph' }),
    rec('place/ait-ouallal', 'Ait Ouallal', ['آيت ولال'], 3, { hint: 'Commune · Meknès Prefecture' }),
    rec('place/ait-ouallal-2', 'Ait Ouallal', ['آيت ولال'], 3, { hint: 'Commune · Zagora Province' }),
    rec('place/sidi-ghanem', 'Sidi Ghanem', ['سيدي غانم'], 3, { hint: 'Commune · Chichaoua Province' }),
  ]);
  assert.deepEqual(index.provinces?.map((p) => p.length), [4, 3, 3, 2]);
  for (const [q, url] of [['Ait Ouallal, Zagora', '/place/ait-ouallal-2/'], ['ait ouallal zagoura', '/place/ait-ouallal-2/'], ['Ait Ouallal in Meknès Prefecture', '/place/ait-ouallal/'],
    ['آيت ولال زاكورة', '/place/ait-ouallal-2/'], ['دوار آيت ولال عمالة مكناس', '/place/ait-ouallal/'], ['Sidi Ghanim Chichaoua', '/place/sidi-ghanem/']]) {
    const r = await find(q);
    assert.deepEqual([...r.hits, ...r.loose].map((h) => h.url), [url], q);
    assert.match(r.province ?? '', /(?:Province|Prefecture)$/, q);
  }
  assert.deepEqual((await find('Tafraout Tiznit')).hits.map((h) => h.url), ['/place/tafraout/', '/object/photo/']);
  assert.equal(inProvince('Zagora', index.provinces), null);
  assert.equal((await find('Ait Ouallal')).province, undefined);
  assert.deepEqual((await find('Ait Ouallal, Chichaoua')).hits, []);
});

// What a visitor types stays in the browser: a query would stand in every request of the page and in the logs of the network.
test('the words of a search stand behind the "#", in the scripts, in the address and in the forms', () => {
  for (const q of ['Test Town', 'a&in=person #1', 'مدينة', '50% +']) {
    const url = new URL(searchAddress(q, 'place'), 'https://museum.example');
    assert.equal(url.search, '');
    assert.deepEqual([askedIn(url.hash).get('q'), askedIn(url.hash).get('in')], [q, 'place']);
  }
  assert.equal(searchAddress(''), '/search/');
  assert.equal(askedIn('#main').get('q'), null);
  const file = (...path: string[]) => readFileSync(join(ROOT, 'site', ...path), 'utf8');
  // An old link with `?q=` is read once, on arrival (the test below). Nothing else in the script knows that form.
  const script = file('scripts', 'search.js');
  const once = script.replace(/^  const old = askedBefore\(location\);\n  if \(old\) history\.replaceState\(null, '', old\);\n/m, '').replace('import { answer, askedBefore, ', 'import { answer, ');
  assert.ok(script.includes('const old = askedBefore(location);') && !once.includes('const old'));
  assert.doesNotMatch(once, /askedBefore|searchParams|location\.(?:href|search)|\?q=/);
  // No page, form or script of the museum writes an address of the search with `?`.
  for (const dir of ['scripts', 'templates', 'lib']) for (const f of readdirSync(join(ROOT, 'site', dir)).filter((x) => /\.(?:js|ts)$/.test(x))) {
    const code = file(dir, f).split('\n').filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line)).join('\n');
    assert.doesNotMatch(code, /\/search\/\?|["'`]\?q=/, `${dir}/${f}`);
  }
  assert.match(file('scripts', 'theme.js'), /location\.hash\.slice\(1\)\)\.get\('q'\)/);
  assert.match(file('scripts', 'site.js'), /location\.href = `\/search\/#\$\{/);
  // A field without a name is sent by no form, with scripts or without.
  const forms = [...['shell.ts', 'home.ts', 'halls.ts'].flatMap((f) => file('templates', f).match(/<form class="find[\s\S]*?<\/form>/g) ?? []), findPlace('x').toString()];
  assert.equal(forms.length, 4);
  for (const form of forms) assert.doesNotMatch(form, /\sname="/);
  assert.match(findPlace('x').toString(), / data-in="place"/);
});

test('an old link with `?q=` still searches: its words move behind the "#", and an address with "#q=" stays as it is', () => {
  const before = (address: string) => { const { pathname, search, hash } = new URL(address, 'https://museum.example'); return askedBefore({ pathname, search, hash }); };
  assert.equal(before('/search/?q=almohads'), '/search/#q=almohads');
  assert.equal(before('/search/?q=rif&in=place'), '/search/#q=rif&in=place');
  assert.equal(before('/search/?q=rif&in=other&utm=1#main'), '/search/#q=rif');
  assert.equal(askedIn(new URL(before('/search/?q=' + encodeURIComponent('مدينة & a#1'))!, 'https://museum.example').hash).get('q'), 'مدينة & a#1');
  for (const address of ['/search/', '/search/?q=', '/search/?q=%20', '/search/?room=1', '/search/#q=rif', '/search/?q=old#q=new']) assert.equal(before(address), null, address);
  // The script moves the words before it reads the address, and the head keeps the room for the answer.
  const file = (name: string) => readFileSync(join(ROOT, 'site', 'scripts', name), 'utf8');
  const script = file('search.js');
  assert.ok(script.indexOf('if (old) history.replaceState') < script.indexOf('askedIn(location.hash)'));
  const asks = (address: string) => {
    const set = new Set<string>();
    const store = { getItem: () => null, setItem() {}, removeItem() {} };
    const { pathname, search, hash } = new URL(address, 'https://museum.example');
    new Function('document', 'location', 'addEventListener', 'localStorage', 'sessionStorage', file('theme.js'))(
      { documentElement: { setAttribute: (name: string) => set.add(name) } }, { pathname, search, hash }, () => {}, store, store);
    return set.has('data-asked');
  };
  assert.deepEqual(['/search/#q=rif', '/search/?q=rif', '/search/', '/search/?q=', '/connections/?q=rif', '/connections/?id=place/fez'].map(asks), [true, true, false, false, false, true]);
});

// The form "Find your town" of the home page asks for `in=place` with the name.
test('a search for places only: the address says it, and the answer keeps the places alone', async () => {
  const asked = (address: string) => scopeOf(askedIn(new URL(address, 'https://museum.example').hash));
  assert.equal(asked('/search/#q=tafraout&in=place'), 'place');
  assert.equal(asked('/search/#in=place&q=tafraout'), 'place');
  // No word, another word and a word of another case limit nothing: the page then searches the whole museum.
  for (const address of ['/search/#q=tafraout', '/search/#q=tafraout&in=', '/search/#q=tafraout&in=person', '/search/#q=tafraout&in=Place', '/search/#q=place', '/search/?in=place', '/search/#main']) assert.equal(asked(address), '', address);

  assert.equal(classOf('/place/tafraout/'), 'place');
  assert.equal(classOf('/place/fes/#row-event-a-siege'), 'event', 'a row below the floor is of its own class, not of the class of its page');
  assert.equal(classOf('/stories/subjects/#row-topic-tifinagh'), 'topic');
  assert.equal(classOf('/object/photo/'), 'object');
  assert.equal(classOf('/collection/pictures/early/'), 'pictures');

  const { find } = build([
    rec('place/tafraout', 'Tafraout', ['تافراوت'], 3, { hint: 'Town' }), rec('object/photo', 'Tafraout, a street', [], 3, { hint: 'Photograph' }),
    rec('person/tafraouti', 'Ahmad al-Tafraouti', [], 2), rec('place/tafraout-el-mouloud', 'Tafraout El Mouloud', [], 3, { hint: 'Commune' }),
    rec('monument/kasbah', 'Kasbah of Tafrawt', [], 3), rec('place/tafrawt', 'Tafrawt', [], 3),
  ]);
  const all = await find('Tafraout');
  // A word of the query may be the beginning of a word of the name: the person is an answer too.
  assert.deepEqual(all.hits.map((h) => h.url).sort(), ['/object/photo/', '/person/tafraouti/', '/place/tafraout-el-mouloud/', '/place/tafraout/']);
  const places = within({ q: 'Tafraout', ...all, guide: ['Where to begin', [['/land/', 'Land', '']]] }, 'place');
  assert.deepEqual(places.hits.map((h) => h.url), ['/place/tafraout/', '/place/tafraout-el-mouloud/']);
  assert.equal(places.guide, null, 'a guide lists pages of every kind');
  assert.equal(places.q, 'Tafraout');
  // The similar spellings are limited in the same way.
  const similar = await find('Tafrawet');
  assert.ok(similar.loose.some((h) => !h.url.startsWith('/place/')) && similar.loose.some((h) => h.url.startsWith('/place/')), 'the test needs similar names of two kinds');
  assert.ok(within(similar, 'place').loose.length > 0);
  assert.ok(within(similar, 'place').loose.every((h) => h.url.startsWith('/place/')));
  // A name that only another kind of record has gives no place, and says so of the query as it was.
  const none = within({ ...(await find('Ahmad')), q: 'Ahmad' }, 'place');
  assert.deepEqual([none.hits, none.loose], [[], []]);
  // No limit: the answer is the same object, untouched.
  assert.equal(within(all, ''), all);
  // What the answer says of the query stays: too short, or more letters needed.
  assert.equal(within({ hits: [], loose: [], short: true }, 'place').short, true);
});

test('the line for the screen reader: the number of results, the query, and the one kind that is shown', () => {
  const S = { one: '{0} result for “{1}”', many: '{0} results for “{1}”', none: 'Nothing found for “{0}”', short: 'Type two letters or more.', failed: 'The search index did not load.',
    similarOnly: 'No name is written “{0}”. These names are written in a similar way', textsOnly: 'No record has the name “{0}”, but the texts use your words.',
    scope: 'Only places are shown.', scopeNone: 'No place found for “{0}”' };
  const hit = { url: '/place/fes/' };
  const base = { q: 'fes', hits: [] as unknown[], loose: [] as unknown[], done: true };
  assert.equal(statusOf({ ...base, hits: Array(23).fill(hit) }, S, ''), '23 results for “fes”');
  assert.equal(statusOf({ ...base, hits: [hit] }, S, ''), '1 result for “fes”');
  assert.equal(statusOf({ ...base, hits: [hit, hit] }, S, 'place'), '2 results for “fes”. Only places are shown.');
  // The query as the page read it, when it left a title out.
  assert.equal(statusOf({ ...base, q: 'Sultan Ismail', as: 'Ismail', hits: [hit] }, S, ''), '1 result for “Ismail”');
  assert.equal(statusOf({ ...base, loose: [hit] }, S, ''), 'No name is written “fes”. These names are written in a similar way.');
  assert.equal(statusOf({ ...base, loose: [hit] }, S, 'place'), 'No name is written “fes”. These names are written in a similar way. Only places are shown.');
  assert.equal(statusOf({ ...base, texts: { hits: [4] } }, S, ''), 'No record has the name “fes”, but the texts use your words.');
  assert.equal(statusOf({ ...base, guide: ['Mosques: where to begin', []] }, S, ''), 'Mosques: where to begin');
  assert.equal(statusOf(base, S, ''), 'Nothing found for “fes”');
  assert.equal(statusOf(base, S, 'place'), 'No place found for “fes”. Only places are shown.');
  // Until the texts are looked up the page does not say "nothing"; an empty box says nothing at all.
  assert.equal(statusOf({ ...base, done: false }, S, ''), '');
  assert.equal(statusOf({ ...base, q: '  ' }, S, ''), '');
  assert.equal(statusOf({ ...base, q: 'f', short: true }, S, ''), 'Type two letters or more.');
  assert.equal(statusOf({ ...base, failed: true }, S, ''), 'The search index did not load.');
});

test('a name in a result takes its language mark from its letters', () => {
  assert.deepEqual(scriptOf('فاس'), { lang: 'ar', dir: 'rtl' });
  assert.deepEqual(scriptOf('ⴼⴰⵙ'), { lang: 'zgh', dir: 'ltr' });
  assert.deepEqual(scriptOf('פאס'), { lang: 'he', dir: 'rtl' });
  assert.deepEqual(scriptOf('Φέζ'), { lang: 'el', dir: 'ltr' });
  // A name in Latin letters can be of any language: the mark says "not known" and gives no direction.
  assert.deepEqual(scriptOf('Fès'), { lang: 'und', dir: undefined });
  assert.deepEqual(scriptOf('Fez 1912'), { lang: 'und', dir: undefined });
  // Letters decide, not the digits or the brackets beside them.
  assert.deepEqual(scriptOf('ⴼⴰⵙ (1912)'), { lang: 'zgh', dir: 'ltr' });
});

test('the search page: every word that the script says is given, no live list, and a line without scripts', () => {
  const script = readFileSync(join(ROOT, 'site', 'scripts', 'search.js'), 'utf8');
  const keys = readFileSync(join(ROOT, 'site', 'scripts', 'search-keys.js'), 'utf8');
  const halls = readFileSync(join(ROOT, 'site', 'templates', 'halls.ts'), 'utf8');
  const strings = JSON.parse(readFileSync(join(ROOT, 'site', 'strings', 'en.json'), 'utf8')) as Record<string, string>;
  const given = new Set(/function searchStrings\(\)[^\n]*\n\s*const keys = \[([^\]]*)\]/.exec(halls)![1].split(',').map((k) => k.trim().replace(/'/g, '')));
  const used = new Set<string>();
  for (const m of `${script}\n${keys.slice(keys.indexOf('export function statusOf'))}`.matchAll(/\bS\.([A-Za-z][A-Za-z0-9]*)/g)) used.add(m[1]);
  assert.deepEqual([...used].filter((k) => !given.has(k)), [], 'the script reads a word that the page does not give');
  assert.deepEqual([...given].filter((k) => !used.has(k)), [], 'the page gives a word that the script does not read');
  for (const k of given) assert.ok((strings[`search.${k}`] ?? '').trim().length > 0, `search.${k}`);
  // The list of the results is no live region: it is built again at every letter. One short line is.
  const page = halls.slice(halls.indexOf("hall('/search/', 'search'"));
  assert.doesNotMatch(/<div id="results"[^>]*>/.exec(page)![0], /aria-live|role="(?:status|alert|log)"/);
  assert.match(page, /<p id="find-status" class="vh" role="status"><\/p>/);
  assert.match(script, /getElementById\('find-status'\)/);
  // Without scripts the page says that it did not look the word up, and where every list is.
  assert.match(page, /<noscript><p class="find-off">\$\{t\('hall\.search\.noscript'\)\}<\/p><\/noscript>/);
  assert.match(strings['hall.search.noscript'], /needs a script/);
  assert.match(strings['hall.search.noscript'], /halls in the header/);
  // The name of a result is marked by its letters, and no longer "und" for every script but Arabic.
  assert.match(script, /scriptOf\(hit\.name\)/);
  assert.doesNotMatch(script, /'und'/);
});

