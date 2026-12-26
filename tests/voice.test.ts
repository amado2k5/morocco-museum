// The check `voice`: the words that the museum's own voice does not use (schema/voice.json). The texts are invented.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARE, isAccount, labelProblems, NEVER, outsideQuotations, ownVoice, stringProblems, voiceProblems } from '../tools/check/voice.ts';
import { CARE_KINDS } from '../site/lib/care.ts';

const FILE = 'content/en/monument/the-old-well.md';
const FRONT = '---\nby: Moor of Tarn\nwritten: 2026-12-26\n---\n\n';
/** The words found in a text, each with its line. */
const found = (text: string, file = FILE) => voiceProblems(file, text).map((p) => `${p.line}:${/^"(.*?)"/.exec(p.message)![1]}`);

test('a word of the list is found with its file, its line and what to write instead', () => {
  const [p] = voiceProblems(FILE, `${FRONT}Two towns.\n\nThe Berber\nspeakers came.\n`);
  assert.equal(p!.file, FILE);
  assert.equal(p!.line, 8);
  assert.match(p!.message, /"Berber".*write Amazigh/);
  assert.deepEqual(found('It was, of\ncourse, a brutal and notorious wall. In fact it fell.'), ['1:of course', '2:brutal', '2:notorious', '2:In fact']);
});

test('every word of the document is on the list, and near words are not', () => {
  for (const w of ['Berber', 'Berbers', 'Moor', 'Moorish', 'native', 'natives', 'primitive', 'savage', 'fanatic', 'fanaticism', 'fanatical', 'tolerant', 'tolerance', 'terrorist', 'terrorism', 'rebel', 'rebels',
    'so-called', 'of course', 'in fact', 'rightly', 'wrongly', 'legitimate', 'illegitimate', 'illegal', 'glorious', 'heroic', 'brutal', 'barbaric', 'infamous', 'notorious', 'occupation', 'annexation',
    'the southern provinces', 'the recovered provinces', 'territorial integrity', 'reunification', 'separatists', 'occupied territories', 'liberated territories',
    'today', 'nowadays', 'recently', 'currently']) assert.equal(found(`A ${w} word.`).length, 1, w);
  assert.deepEqual(found('The boat was moored. The people moor at the quay. A rebellion, a nation, a colony of 1912. They are here now.'), []);
  assert.equal(found('The town was a colony in 1980.').length, 1);
  assert.equal(found('In 1980 the town was a colony.').length, 1);
  for (const w of NEVER) assert.doesNotThrow(() => new RegExp(w.pattern), w.word);
});

test('quotation marks, titles in italics, markers, addresses and notes to the builder are not the museum\'s voice', () => {
  assert.deepEqual(found('The “Berber Dahir” and the "Moorish" arch stand in *A Moorish Tale* and _The Rebel_. {cite:the-rebel p.3 "rebel|native"}'), []);
  assert.deepEqual(found('See [the wall](/monument/native-wall/) <!-- today -->, `rebel` and https://example.org/rebel.'), []);
  // Bold letters are no title, and a quotation ends with its paragraph.
  assert.deepEqual(found('A **rebel** town.'), ['1:rebel']);
  assert.deepEqual(found('An "open quotation.\n\nA rebel "town".'), ['3:rebel']);
  assert.deepEqual(found('A board of 5" and a rebel.'), ['1:rebel'], 'a mark without its pair hides nothing');
  assert.equal(outsideQuotations('a “b\nc” d').split('\n').length, 2);
});

test('the front part gives its title and its line, and a view of a story is the voice of its holder', () => {
  const story = '---\ntitle: The rebel well\nkind: exhibit\nline: One line.\nby: Moor\nwritten: 2026-12-26\n---\n\nOpening.\n\n## Part\n\n:: view The rebels\n\nThey were rebels.\n\n:: end\n\nThe natives came.\n';
  assert.deepEqual(found(story, 'content/en/story/the-well.md'), ['2:rebel', '13:rebels', '19:natives']);
  assert.equal(ownVoice(story).length, story.length);
});

test('words of time are read in accounts only', () => {
  assert.equal(isAccount(FILE), true);
  assert.equal(isAccount('content/en/pages/method.md'), false);
  assert.equal(isAccount('docs/editorial/frames.md'), false);
  assert.deepEqual(found('The well is used today.', 'content/en/pages/help.md'), []);
  assert.deepEqual(stringProblems('en.json', '{\n  "a": "This day, today",\n  "b": "A rebel town",\n  "c": "The “rebel” town"\n}').map((p) => [p.line, p.message.slice(0, 10)]), [[3, 'b: "rebel"']]);
});

test('"still" is a word of time before a verb', () => {
  for (const s of ['The wall still stands.', 'It is still used.', 'They still speak it.', 'The gate still is there.', 'It still regularly floods.']) assert.equal(found(s).length, 1, s);
  for (const s of ['The water was still.', 'He stood still in the court.', 'A still life.', 'It was still higher.', 'It fell still during the night.']) assert.deepEqual(found(s), [], s);
});

test('a label with a word of the list stands in quotation marks; the title of a book is a title already', () => {
  const line = (id: string, label: string) => JSON.stringify({ id, label });
  const p = labelProblems('data/object/x-00.jsonl', [line('object/a', 'A Moorish bowl'), line('object/b', '“A Moorish bowl”, 14th century'), line('source/c', 'The Moors'), ''].join('\n'));
  assert.deepEqual(p.map((x) => [x.line, /object\/a: "Moorish"/.test(x.message)]), [[1, true]]);
});

test('the care list names the kinds of the flag', () => {
  for (const w of CARE) assert.ok(CARE_KINDS.includes(w.kind), w.word);
});
