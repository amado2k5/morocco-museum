import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { COPY, lineLicence, normaliseLicence } from '../tools/ingest/lib/licence.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;

const cases: [string, string, boolean][] = [
  ['CC0 1.0 (The Met Open Access, isPublicDomain=true)', 'cc0', true],
  ['Public domain', 'pd', true],
  ['Public Domain Mark', 'pd', true],
  ['Public domain (published before 1931; US)', 'pd', true],
  ['CC BY-SA 4.0', 'cc-by-sa', true],
  ['CC BY-SA 3.0 igo', 'cc-by-sa', true],
  ['Attribution 4.0 International (CC BY 4.0)', 'cc-by', true],
  ['cc-by-4.0 (Zenodo record 15806808, DOI 10.5281/zenodo.15806808)', 'cc-by', true],
  ['CC-BY', 'cc-by', true],
  ['No restrictions', 'pd', true],
  ['gov-work', 'pd', true],
  ['OGL', 'ogl', true],
  ['Copernicus DEM GLO-30 licence (free, attribution: produced using Copernicus WorldDEM-30, DLR e.V. 2010-2014 and Airbus 2017-2018, ESA)', 'copernicus-dem', true],
  ['Copernicus Sentinel data licence', 'open-attribution', true],
  ['ODbL 1.0 (OpenStreetMap contributors)', 'odbl', true],
  // The sentences of the harvest of this museum (manifests/harvest_manifest.jsonl).
  ['Official text, excluded from protection by Moroccan Law 2-00 Art. 8', 'official', true],
  ['Official document, excluded from protection by Moroccan Law 2-00 Art. 8', 'official', true],
  ['Official text, excluded from protection by Moroccan Law 2-00 Art. 8; PDF prepared by the Constitute Project (its terms not checked)', 'read-only', false],
  ['Official text, excluded from protection by Moroccan Law 2-00 Art. 8; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself is official', 'read-only', false],
  ["Public domain in Morocco by the author's death (Law 2-00 as amended by Law 34-05); US status not checked: read and cite, republish only after checking", 'morocco-pd', false],
  ['Edition may be in copyright: read and cite only, never republish', 'read-only', false],
  ['Historic Hansard (UK Parliament); read and cite', 'read-only', false],
  // The Haut-Commissariat au Plan opens its figures and closes its documents.
  ["Haut-Commissariat au Plan: its Conditions générales d'utilisation allow free download and reuse of the indicators of hcp.ma 'conformément aux dispositions de la licence CC BY 4.0', but forbid other reproduction without prior written permission 'ou conformément aux principes Open Access': cite HCP; republish figures, not the documents", 'read-only', false],
  ['Free to read; no copying without the prior written permission of the library', 'read-only', false],
  ['CC BY-NC-SA 4.0', 'nc', false],
  ['CC BY-NC-ND', 'nc', false],
  ['Licence Ouverte 1.0', 'cc-by', true],
  ['Licence Ouverte / Open Licence', 'cc-by', true],
  ['Official document, read and cited', 'official-cite', false],
  ['Official page, read and cited', 'official-cite', false],
  ['Official text, read and cite only', 'read-only', false],
  ['', 'unknown', false],
  ['some unknown terms', 'unknown', false],
];

test('licence strings map to classes', () => {
  for (const [raw, cls, copy] of cases) {
    const got = normaliseLicence(raw);
    assert.equal(got.cls, cls, raw);
    assert.equal(got.copy, copy, raw);
    // The class is a class of the museum, and the museum says the same about copying.
    assert.ok(classes[cls], `schema/licences.json has no class ${cls}`);
    assert.equal(classes[cls]!.copy, copy, `${cls}: schema/licences.json and the reader of licences disagree about copying`);
  }
});

test('the classes that may be copied are the classes that the schema marks so', () => {
  const marked = Object.keys(classes).filter((c) => classes[c]!.copy);
  assert.deepEqual([...COPY].sort(), marked.sort());
});

test('the version is kept when the string has one', () => {
  assert.equal(normaliseLicence('CC BY-SA 3.0').version, '3.0');
  assert.equal(normaliseLicence('CC BY 2.5').version, '2.5');
});

test('"Not in copyright" is the public domain, and "In copyright" is not', () => {
  assert.equal(normaliseLicence('Not in copyright').cls, 'pd');
  assert.equal(normaliseLicence('NOT_IN_COPYRIGHT'.replaceAll('_', ' ')).cls, 'pd');
  assert.equal(normaliseLicence('In copyright').cls, 'read-only');
  assert.equal(normaliseLicence('May be in copyright').cls, 'read-only');
});

test('the open licence of the French state keeps its own name', () => {
  assert.deepEqual(normaliseLicence('Licence Ouverte 1.0 (Etalab)'), { cls: 'cc-by', name: 'Licence Ouverte 1.0', copy: true });
  assert.equal(normaliseLicence('Licence Ouverte').name, 'Licence Ouverte');
  assert.equal(normaliseLicence('CC BY 4.0').name, undefined);
});

test('a line with a sentence and a class: the four rules, and every difference is said', () => {
  const of = (license: string | undefined, license_class?: string) => { const l = lineLicence({ license, license_class }, classes); return [l.cls, l.copy, l.differs !== undefined]; };
  // The sentence gives none: the class of the line, when it is a class of the museum.
  assert.deepEqual(of('some unknown terms', 'cc-by'), ['cc-by', true, false]);
  assert.deepEqual(of(undefined, 'official-cite'), ['official-cite', false, false]);
  assert.deepEqual(of('some unknown terms', 'no-such-class'), ['unknown', false, false]);
  assert.deepEqual(of('some unknown terms', 'toString'), ['unknown', false, false]);
  assert.deepEqual(of('CC BY 4.0'), ['cc-by', true, false]);
  // Only one of them forbids copying: that one.
  assert.deepEqual(of('CC BY 4.0', 'read-only'), ['read-only', false, true]);
  assert.deepEqual(of('CC BY-NC 4.0', 'cc-by'), ['nc', false, true]);
  // Both forbid it: the class of the line. Both allow it: the class of the sentence.
  assert.deepEqual(of('In copyright', 'official-cite'), ['official-cite', false, true]);
  assert.deepEqual(of('CC BY-SA 4.0', 'cc-by'), ['cc-by-sa', true, true]);
  assert.deepEqual(of('CC BY 4.0', 'cc-by'), ['cc-by', true, false]);
  assert.match(lineLicence({ license: 'CC BY 4.0', license_class: 'read-only' }, classes).differs!, /the sentence gives cc-by and the line read-only: read-only stands/);
});
