// The report of the check `voice` on the texts of islam.museum (tools/ingest/lib/im-voice.ts). The records are made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { labelProblems, voiceProblems } from '../tools/check/voice.ts';
import { voiceOfIm, voiceReport } from '../tools/ingest/lib/im-voice.ts';
import { sentences } from '../tools/ingest/lib/sentence.ts';

const rec = (summary: string, own?: 'im') => ({ id: 'person/a-ruler', ...(own ? { own } : {}), x: { summary }, src: [{ id: 'source/islam-museum', url: 'https://islam.museum/en/person/a-ruler/' }] });
/** A word that the museum's own voice never uses, whichever the list holds. */
const bad = ['pacification', 'barbarian', 'Moorish'].find((w) => voiceProblems('content/en/person/x.md', `A ${w} word.`).length)!;

test('the list has a word for this test', () => { assert.ok(bad, 'schema/voice.json has none of the three words'); });

test('the sentence that holds the word is told with its record, and the others are not', () => {
  const text = `He ruled at [[place/fez|Fez]] {cite:a-book p.4}. He led a ${bad} war {cite:a-book p.5}. He died in 1351.`;
  const got = voiceOfIm([rec(text, 'im')]);
  assert.equal(got.length, 1);
  assert.equal(got[0]!.sentence, `He led a ${bad} war.`);
  assert.equal(got[0]!.words[0]!.found, bad);
  assert.equal(got[0]!.id, 'person/a-ruler');
  assert.match(voiceReport([rec(text, 'im')])[0]!, /of the 1 records of islam\.museum, 1 have 1 sentence/);
});

test('a quotation, the address of a link and a record of this museum are not in the report', () => {
  assert.deepEqual(voiceOfIm([rec(`They called it “a ${bad} war. It was long.” It ended.`, 'im')]), []);
  assert.deepEqual(voiceOfIm([rec(`See [[event/${bad}|the war]].`, 'im')]), []);
  assert.deepEqual(voiceOfIm([rec(`A ${bad} war.`)]), []);
});

test('the check itself passes by the texts of islam.museum', () => {
  assert.deepEqual(labelProblems('data/person/im-00.jsonl', JSON.stringify({ ...rec(`A ${bad} war.`, 'im'), label: 'A Ruler', desc: `A ${bad} war.` })), []);
});

test('the sentences of a text: an abbreviation ends none', () => {
  assert.deepEqual(sentences('Ahmad b. Tulun (r. 868–884) ruled. He built! “Yes.” 1351 came.'), ['Ahmad b. Tulun (r. 868–884) ruled.', 'He built!', '“Yes.”', '1351 came.']);
  assert.deepEqual(sentences(''), []);
});
