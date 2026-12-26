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
  ['No restrictions', 'no-known-restrictions', false],
  ['No known copyright restrictions', 'no-known-restrictions', false],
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
  // The restriction wins over every open word beside it.
  ['Creative Commons Attribution Non Commercial 4.0', 'nc', false],
  ['Attribution-No-Derivs 2.0', 'nc', false],
  ['Attribution-NonCommercial-ShareAlike 2.0 Generic (CC BY-NC-SA 2.0)', 'nc', false],
  ['Attribution-NoDerivs License', 'nc', false],
  ['Creative Commons Attribution, No Derivatives', 'nc', false],
  ['cc-by-nd-2.0', 'nc', false],
  ['CC BY 4.0, noncommercial use only', 'nc', false],
  ['Public domain, for personal use', 'nc', false],
  ['CC BY 4.0. All rights reserved.', 'read-only', false],
  ['CC BY 2.0; in copyright', 'read-only', false],
  ['Public domain? Fair use', 'read-only', false],
  ['Protected by copyright', 'read-only', false],
  ['Used with permission, CC BY', 'read-only', false],
  ['Public domain status unknown', 'unknown', false],
  ['Copyright status unknown', 'unknown', false],
  ['CC BY 4.0, author unknown', 'unknown', false],
  ['Public domain?', 'unknown', false],
  ['May be public domain', 'unknown', false],
  ['Might be CC BY 4.0', 'unknown', false],
  ['Possibly in the public domain', 'unknown', false],
  ['not public domain', 'read-only', false],
  ['This work is not in the public domain', 'read-only', false],
  ['no longer in the public domain', 'read-only', false],
  ['Public domain in the United States only', 'read-only', false],
  ['No known copyright restrictions. All rights reserved', 'read-only', false],
  // French.
  ["Creative Commons Attribution - Pas d'utilisation commerciale 4.0 International", 'nc', false],
  ["Paternité - Pas d'Utilisation Commerciale - Pas de Modification 2.0", 'nc', false],
  ['Attribution - Pas de Modification 4.0 International', 'nc', false],
  ["Domaine public, réutilisation non commerciale", 'nc', false],
  ['Usage privé seulement', 'nc', false],
  ['Tous droits réservés', 'read-only', false],
  ['Droits réservés', 'read-only', false],
  ["Protégé par le droit d'auteur", 'read-only', false],
  ['Sous droits', 'read-only', false],
  ["N'est pas dans le domaine public", 'read-only', false],
  ['Domaine public en France', 'read-only', false],
  ['Domaine public incertain', 'unknown', false],
  ['Statut inconnu', 'unknown', false],
  ['Peut-être dans le domaine public', 'unknown', false],
  ['Domaine public', 'pd', true],
  ["Mort il y a plus de 70 ans, domaine public", 'pd', true],
  ["N'est plus protégé par le droit d'auteur", 'pd', true],
  ['Attribution - Partage dans les Mêmes Conditions 4.0 International', 'cc-by-sa', true],
  ["Paternité - Partage à l'Identique 3.0", 'cc-by-sa', true],
  ['Creative Commons Attribution 4.0 International', 'cc-by', true],
  // Flickr.
  ['Attribution 2.0 Generic', 'cc-by', true],
  ['Some rights reserved: Attribution 2.0 Generic (CC BY 2.0)', 'cc-by', true],
  ['Certains droits réservés, CC BY-SA 2.0', 'cc-by-sa', true],
  ['Attribution-ShareAlike License', 'cc-by-sa', true],
  ['United States Government Work', 'pd', true],
  ['Public Domain Dedication (CC0)', 'cc0', true],
  // The addresses of Creative Commons.
  ['https://creativecommons.org/licenses/by/4.0/?ref=chooser-v1', 'cc-by', true],
  ['http://creativecommons.org/licenses/by-sa/3.0/deed.fr', 'cc-by-sa', true],
  ['https://creativecommons.org/licenses/by-nc/4.0/', 'nc', false],
  ['https://creativecommons.org/licenses/by-nd/2.0/', 'nc', false],
  ['https://creativecommons.org/licenses/by-nc-nd/4.0/', 'nc', false],
  ['https://creativecommons.org/publicdomain/zero/1.0/', 'cc0', true],
  ['https://creativecommons.org/publicdomain/mark/1.0/', 'pd', true],
  // The rights statements that Europeana uses: rightsstatements.org, and the older ones of its own.
  ['http://rightsstatements.org/vocab/InC/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/InC-OW-EU/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/InC-EDU/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/NoC-NC/1.0/', 'nc', false],
  ['http://rightsstatements.org/vocab/NoC-OKLR/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/NoC-US/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/CNE/1.0/', 'unknown', false],
  ['http://rightsstatements.org/vocab/UND/1.0/', 'unknown', false],
  ['http://www.europeana.eu/rights/rr-f/', 'read-only', false],
  ['http://www.europeana.eu/rights/out-of-copyright-non-commercial/', 'nc', false],
  ['In Copyright - Educational Use Permitted', 'nc', false],
  ['No Copyright - Non-Commercial Use Only', 'nc', false],
  ['No Copyright - Other Known Legal Restrictions', 'read-only', false],
  ['No Copyright - United States', 'read-only', false],
  ['Copyright Not Evaluated', 'unknown', false],
  ['Copyright Undetermined', 'unknown', false],
  // Wikimedia Commons.
  ['CC BY-SA 4.0,3.0,2.5,2.0,1.0', 'cc-by-sa', true],
  ['CC BY-SA 3.0 de', 'cc-by-sa', true],
  ['PD-old-100', 'pd', true],
  ['PD-Egypt', 'unknown', false],
  ['Copyrighted free use', 'read-only', false],
  ['Attribution', 'unknown', false],
  ['GFDL', 'unknown', false],
  ['Copyright status unknown, attribution 2.0', 'unknown', false],
  ['CC BY 4.0, personal use only', 'nc', false],
  ['Not public domain', 'read-only', false],
  ['Not public domain in Morocco', 'read-only', false],
  ['Licence Ouverte 2.0, usage non commercial', 'nc', false],
  ['Copernicus Sentinel data, all rights reserved', 'read-only', false],
  ['read-only', 'read-only', false],
  ['withdrawn', 'withdrawn', false],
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

// The classes that forbid copying: a hostile statement must give one of them, and which one says why.
const hostile: [string, string][] = [
  // A holder that knows of no right does not say that there is none.
  ['No known copyright restrictions', 'no-known-restrictions'], ['No restrictions', 'no-known-restrictions'],
  ['Public domain. No known restrictions on publication', 'no-known-restrictions'],
  // A negation before the open word, in French and in English, however many words stand between.
  ['hors domaine public', 'read-only'], ["n'est pas encore entré dans le domaine public", 'read-only'], ['Not public domain', 'read-only'],
  ['not CC0', 'read-only'], ['Not licensed under CC BY 4.0', 'read-only'], ['not yet in the public domain', 'read-only'], ['non CC0', 'read-only'],
  ['no longer available under CC BY-SA 4.0', 'read-only'], ["Cette image n'est pas sous licence CC BY", 'read-only'],
  ["n'est pas encore tout à fait entré dans le domaine public", 'read-only'], ["L'œuvre n'appartient pas au domaine public", 'read-only'],
  ['jamais tombé dans le domaine public', 'read-only'], ['Never released under CC0', 'read-only'], ['Hors Licence Ouverte', 'read-only'],
  ['Not an official document', 'read-only'], ['Not a work of the United States Government work', 'read-only'], ['All images except CC BY 4.0', 'read-only'],
  // The same after the open word.
  ['CC BY 4.0 does not apply to this picture', 'read-only'], ['CC0 withdrawn in 2021', 'read-only'], ['CC BY 4.0 no longer applies', 'read-only'],
  // No commercial use, in other words and other spellings.
  ['usage commercial interdit, CC BY', 'nc'], ['commercial use prohibited; CC BY', 'nc'], ['CC BY; commercial reuse is strictly forbidden', 'nc'],
  ['CC BY, sauf usage commercial', 'nc'], ['CC BY 4.0, interdiction de toute exploitation commerciale', 'nc'], ['Domaine public, usage commercial soumis à redevance', 'nc'],
  ['CC BY N.C. 4.0', 'nc'], ['CC BY-N.C.', 'nc'], ['CC BY NC', 'nc'], ['CC BY.NC 4.0', 'nc'], ['C.C. B.Y. N.C.', 'nc'], ['CC BY N C 4.0', 'nc'], ['CC-BY-N.C.-S.A. 4.0', 'nc'],
  ['cc by‑nc 4.0', 'nc'], ['CC BY-ＮＣ 4.0', 'nc'], ['CC BY-N\u200bC 4.0', 'nc'], ['CC BY 4.0 N.D.', 'nc'], ['CC BY (non-comm)', 'nc'],
  ['Creative Commons BY-NC-SA', 'nc'], ['CC BY-ND 4.0', 'nc'], ['free for personal use', 'nc'], ['Free of charge, CC BY-NC', 'nc'], ['Libre, CC-BY-NC', 'nc'],
  // A claim of copyright beside an open word for something else.
  ['© Museum 2020; metadata CC0', 'read-only'], ['© Museum 2020, CC0', 'read-only'], ['(c) 2020 Museum; public domain', 'read-only'], ['Copyright 2019 Musée du quai Branly; notice CC0', 'read-only'],
  ['Public domain; © photograph Musée 2019', 'read-only'], ['all rights reserved; metadata CC0', 'read-only'], ['Metadata: CC0 1.0', 'unknown'], ['Métadonnées sous Licence Ouverte', 'unknown'],
  // Free in one country only; a doubt; every right kept.
  ['public domain in the United States only', 'read-only'], ['Public domain in the U.S. only', 'read-only'], ['TOUS DROITS RÉSERVÉS', 'read-only'], ['tous droits réservés', 'read-only'], ['Etalab', 'unknown'],
  ['Digital version available with no restrictions. Unrestricted online access', 'unknown'],
  // A letter of another alphabet in a word: the reader does not see what the eye sees.
  ['CC BY-N\u0421 4.0', 'unknown'],
];
/** Statements that are open, so that the rules above do not close what is free. */
const open: [string, string][] = [
  ['domaine public', 'pd'], ['Domaine Public', 'pd'], ['PUBLIC DOMAIN', 'pd'], ['https://creativecommons.org/publicdomain/mark/1.0/', 'pd'], ['https://creativecommons.org/publicdomain/zero/1.0/', 'cc0'],
  ['Licence Ouverte', 'cc-by'], ['OGL v3.0', 'ogl'], ['cC bY-sA 4.0', 'cc-by-sa'], ['© Jane Doe, CC BY 4.0', 'cc-by'], ['© OpenStreetMap contributors, ODbL', 'odbl'],
  ['Not in copyright, public domain', 'pd'], ['Not in copyright - public domain', 'pd'], ["N'est plus protégé par le droit d'auteur - domaine public", 'pd'], ['Public domain because the copyright was not renewed', 'pd'],
  ['Metadata CC0 1.0; image CC BY 4.0', 'cc-by'], ['No rights reserved: CC0', 'cc0'],
  // How a reader opens the copy is no statement on the rights, and does not take the first sentence back.
  ['Public domain (published before 1931; US) | Digital version available with no restrictions. Unrestricted online access', 'pd'],
];

test('a statement that restricts is closed, however it is written, and an open one stays open', () => {
  for (const [raw, cls] of hostile) {
    const got = normaliseLicence(raw);
    assert.deepEqual([got.cls, got.copy], [cls, false], raw);
    assert.equal(classes[cls]!.copy, false, cls);
    // The same in capitals.
    assert.equal(normaliseLicence(raw.toUpperCase()).copy, false, raw.toUpperCase());
  }
  for (const [raw, cls] of open) assert.deepEqual([normaliseLicence(raw).cls, normaliseLicence(raw).copy], [cls, true], raw);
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
