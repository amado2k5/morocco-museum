import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { COPY, normaliseLicence } from '../tools/ingest/lib/licence.ts';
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
  ['CC BY-NC-SA 4.0', 'nc', false],
  ['CC BY-NC-ND', 'nc', false],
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
