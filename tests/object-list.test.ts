// The sentence over the list of all objects says whose words the title and the date of a card are. It stands over every card, so
// it is compared with every object.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from '../site/lib/store.ts';
import { t } from '../site/lib/strings.ts';
import { recordPage } from '../site/templates/record.ts';

test('the sentence over the objects is true of every object: the title is the holder\'s, and an added date is named on the page', () => {
  const store = load();
  const said = t('coll.objects.intro');
  const objects = store.byClass.get('object')!.filter((r) => !r.below);
  const dated = objects.filter((r) => r.x?.titled === 'dated');
  assert.ok(objects.every((r) => ['holder', 'named', 'dated', 'numbered', 'translated', 'museum'].includes(String(r.x?.titled))), 'each object says whose title it has');
  assert.ok(dated.length > 0);
  // Only an inscription has a name of the museum's own: its source gives none.
  for (const r of objects) assert.equal(r.x?.titled === 'museum', r.kind === 'inscription' && Boolean(r.ext?.edh), r.id);
  assert.match(said, /The title is in the words of the museum that keeps the object/);
  assert.doesNotMatch(said, /the date (is|are)|title and the date/i, 'the date is not always the holder\'s');
  assert.match(said, /where this museum added the date or the number, put a title into English, or made the name of an inscription, the page of the object says so/);
  // A title that the museum put into English keeps the title of the holder among the names.
  for (const r of objects.filter((x) => x.x?.titled === 'translated')) assert.ok(r.names?.length && /This museum wrote the English title\./.test(recordPage(store, r).html), r.id);
  for (const r of dated) assert.match(recordPage(store, r).html, /<p class="rec-no">Title as [^<]+ gives it, with the date added\.<\/p>/, r.id);
});
