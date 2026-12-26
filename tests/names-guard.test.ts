// The guard of names: insults from "also known as" lines never reach a record; stage names that a reader approved do.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { recordLine, unfitDescription } from '../tools/ingest/lib/jsonl.ts';
import { guardNames, holdsInsult, related, wordHash } from '../tools/ingest/lib/names-guard.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';
import type { Rec } from '../tools/ingest/lib/types.ts';

const person = (names: string[], more: object = {}): string[] =>
  ((JSON.parse(recordLine({ id: 'person/test', kind: 'person', label: 'Test', names: names.map((t) => ({ t, lang: 'ar', s: 0 })), prov: { by: 'ingest/wikidata', v: 1 }, ...more } as unknown as Rec)) as Rec).names ?? []).map((n) => n.t);

test('an alias that has nothing in common with the name of a modern person is dropped', () => {
  assert.deepEqual(person(['سامي جوهر', 'سامي محمد جوهر', 'نزيف مخي']), ['سامي جوهر', 'سامي محمد جوهر']);
  // A person of the Middle Ages has other names by right (a throne name, a nickname).
  assert.deepEqual(person(['المظفر قطز', 'سيف الدين'], { start: { y: 1230, p: 'year' } }), ['المظفر قطز', 'سيف الدين']);
});

test('two spellings of one name stay, and an approved name stays', () => {
  assert.ok(related('علي جاجارين', 'علي قاقرين'));
  assert.ok(related('رودوكاناكس', 'رودو كناكس'));
  assert.ok(!related('محمود شلتوت', 'الإمام الأكبر'));
  // A stage name shares no word with the name. It stays only when a reader approved it for this record.
  const stage = () => ({ id: 'person/adel-emam', kind: 'person', label: 'Adel Emam', names: [{ t: 'عادل إمام', lang: 'ar', s: 0 }, { t: 'الزعيم', lang: 'ar', s: 0 }], prov: { by: 'ingest/wikidata', v: 1 } });
  const approved = stage() as unknown as Record<string, unknown>;
  guardNames(approved, { reviewed: { 'person/adel-emam': [stage().names[1].t] }, wrong: {} });
  assert.equal((approved.names as unknown[]).length, 2);
  const unread = stage() as unknown as Record<string, unknown>;
  guardNames(unread, { reviewed: {}, wrong: {} });
  assert.deepEqual((unread.names as { t: string }[]).map((n) => n.t), [stage().names[0].t]);
  const wrong = stage() as unknown as Record<string, unknown>;
  guardNames(wrong, { reviewed: {}, wrong: { 'person/adel-emam': [stage().names[0].t] } });
  assert.deepEqual((wrong.names as { t: string }[]).map((n) => n.t), [stage().names[1].t]);
  // The line of a record goes through the same guard with the lists of the museum, which do not know this record.
  const line = JSON.parse(recordLine(stage() as unknown as Rec)) as Rec;
  assert.equal(line.names?.length, 1);
});

test('a note in brackets and a birthday are no names', () => {
  assert.deepEqual(person(['أحمد سمير', 'أحمد سمير (لاعب كرة قدم مواليد ١٩٨١)', 'أحمد سمير مواليد ١٩٨١']), ['أحمد سمير']);
  assert.deepEqual(person(['عملة جنيه (مغناطيسية) (2005)']), ['عملة جنيه']);
});

test('the words of the list are found in a name, also with vowel marks and beside a real name', () => {
  // The words themselves do not stand in the repository: the test takes a harmless word and its hash.
  assert.equal(wordHash('الكِتاب'), wordHash('الكتاب'));
  assert.ok(!holdsInsult('محمد عبد الوهاب', true));
});

test('a description in Arabic letters, or one that calls a home a slum, is not shown', () => {
  assert.ok(unfitDescription('place/x', 'منطقة في القاهرة'));
  assert.ok(unfitDescription('place/x', 'Slum area in Cairo'));
  assert.ok(!unfitDescription('place/x', 'Quarter of Cairo (القاهرة)'));
  assert.ok(!unfitDescription('source/x', 'كتاب في التاريخ'));
});

test('no record in the repository would change if it were written again', () => {
  const changed: string[] = [];
  for (const cls of readdirSync(join(ROOT, 'data')).filter((d) => !d.startsWith('_'))) {
    for (const f of readdirSync(join(ROOT, 'data', cls)).filter((x) => x.endsWith('.jsonl'))) {
      for (const line of readFileSync(join(ROOT, 'data', cls, f), 'utf8').split('\n')) if (line && recordLine(JSON.parse(line) as Rec) !== line) changed.push(line.slice(0, 60));
    }
  }
  assert.deepEqual(changed.slice(0, 5), [], 'run: node tools/ingest/retidy.ts');
});
