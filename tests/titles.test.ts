// The titles of the record pages: no two pages of the museum share one, and a citation leads to one object.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { citedName, fullName, markOf, shortKeptBy } from '../site/lib/titles.ts';
import { museumNumber } from '../site/templates/parts.ts';

const store = load();
const ready = store.byId.size > 0;
const objects = store.byClass.get('object') ?? [];

test('no two records have the same title', { skip: !ready }, () => {
  const seen = new Map<string, string>();
  const twins: string[] = [];
  for (const [cls, c] of Object.entries(store.schema.classes)) {
    if (!c.page) continue;
    for (const r of store.byClass.get(cls) ?? []) {
      const title = fullName(store, r).toLowerCase();
      const other = seen.get(title);
      if (other) twins.push(`${title}: ${other} and ${r.id}`); else seen.set(title, r.id);
    }
  }
  assert.deepEqual(twins.slice(0, 10), []);
});

test('a record with a name of its own keeps it bare, and a record that shares its name says more', { skip: !ready }, () => {
  const names = new Map<string, number>();
  const paged = Object.entries(store.schema.classes).filter(([, c]) => c.page).flatMap(([cls]) => store.byClass.get(cls) ?? []);
  for (const r of paged) names.set(r.label.toLowerCase(), (names.get(r.label.toLowerCase()) ?? 0) + 1);
  for (const r of paged) {
    const shared = names.get(r.label.toLowerCase())! > 1;
    // Of the records that share a name, one may keep it bare: the best known of them.
    if (!shared) assert.equal(fullName(store, r), r.label, r.id);
    else if (markOf(store, r)) assert.ok(fullName(store, r).startsWith(`${r.label}, `), r.id);
  }
  // The chapters of the museum have names of their own.
  assert.equal(fullName(store, store.byId.get('period/almohads')!), 'The Almohads');
});

test('an object is cited with its museum and its number, also when its name is unique', { skip: objects.length === 0 && 'the museum has no objects yet' }, () => {
  const marked = objects.find((r) => markOf(store, r));
  if (marked) assert.match(fullName(store, marked), /^.+, \S.+/);
  const alone = objects.find((r) => !markOf(store, r) && shortKeptBy(store, r) && museumNumber(r));
  assert.ok(alone, 'no object with a name of its own has a keeper and a number');
  assert.equal(citedName(store, alone!), `${alone!.label}, ${shortKeptBy(store, alone!)}`);
  assert.ok(citedName(store, alone!).endsWith(museumNumber(alone!) ?? ""));
});
