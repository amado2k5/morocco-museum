import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { COPY, STATEMENTS_FILE, lineLicence, normaliseLicence as read, readStatements, type Licence, type Statement } from '../tools/ingest/lib/licence.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const classes = JSON.parse(readFileSync(join(ROOT, 'schema', 'licences.json'), 'utf8')).classes as Record<string, { copy: boolean }>;

/** The reader with the grammar alone: no sentence that a person has read. */
const normaliseLicence = (raw: string | undefined): Licence => read(raw, []);

const cases: [string, string, boolean][] = [
  ['CC0 1.0 (The Met Open Access, isPublicDomain=true)', 'unknown', false],
  ['Public domain', 'pd', true],
  ['Public Domain Mark', 'pd', true],
  ['Public domain (published before 1931; US)', 'unknown', false],
  ['CC BY-SA 4.0', 'cc-by-sa', true],
  ['CC BY-SA 3.0 igo', 'cc-by-sa', true],
  ['Attribution 4.0 International (CC BY 4.0)', 'cc-by', true],
  ['cc-by-4.0 (Zenodo record 15806808, DOI 10.5281/zenodo.15806808)', 'unknown', false],
  ['CC-BY', 'cc-by', true],
  ['No restrictions', 'no-known-restrictions', false],
  ['No known copyright restrictions', 'no-known-restrictions', false],
  ['gov-work', 'pd', true],
  ['OGL', 'ogl', true],
  ['Copernicus DEM GLO-30 licence (free, attribution: produced using Copernicus WorldDEM-30, DLR e.V. 2010-2014 and Airbus 2017-2018, ESA)', 'unknown', false],
  ['Copernicus Sentinel data licence', 'open-attribution', true],
  ['ODbL 1.0 (OpenStreetMap contributors)', 'unknown', false],
  // The sentences of the harvest of this museum (manifests/harvest_manifest.jsonl).
  ['Official text, excluded from protection by Moroccan Law 2-00 Art. 8', 'unknown', false],
  ['Official document, excluded from protection by Moroccan Law 2-00 Art. 8', 'unknown', false],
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
  ["Mort il y a plus de 70 ans, domaine public", 'unknown', false],
  ["N'est plus protégé par le droit d'auteur", 'unknown', false],
  ['Attribution - Partage dans les Mêmes Conditions 4.0 International', 'cc-by-sa', true],
  ["Paternité - Partage à l'Identique 3.0", 'cc-by-sa', true],
  ['Creative Commons Attribution 4.0 International', 'cc-by', true],
  // Flickr.
  ['Attribution 2.0 Generic', 'cc-by', true],
  ['Some rights reserved: Attribution 2.0 Generic (CC BY 2.0)', 'unknown', false],
  ['Certains droits réservés, CC BY-SA 2.0', 'unknown', false],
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
  ['CC BY-SA 4.0,3.0,2.5,2.0,1.0', 'unknown', false],
  ['CC BY-SA 3.0 de', 'cc-by-sa', true],
  ['PD-old-100', 'unknown', false],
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
/** Not open, because the statement has more words than the name of a licence. No pattern knows these words. */
const leftOver: string[] = [
  // The two readings of the review of this rule.
  'CC BY sans modification', 'CC BY sauf images', 'EXCLU DU DOMAINE PUBLIC', 'public domain (not in the EU)', 'Public domain: no', 'CC0 for the description only',
  // A part of the work, a time, a place, a person, a condition.
  'CC BY safe for work', 'CC BY, images excluded', 'CC BY 4.0 where stated', 'CC BY 4.0 (text)', 'CC0 (thumbnails)', 'CC BY 4.0 after 2030', 'Formerly CC BY 4.0', 'CC BY 4.0 pending approval',
  'CC BY 4.0 for members', 'CC BY 4.0 under review', 'cc by 4.0 low resolution', 'Domaine public payant', 'Public domain, credit line required', 'Public domain mark removed', 'ex-domaine public',
  'Licence Ouverte pour les données', 'OGL v3.0 excluding logos', 'Unless otherwise noted, CC BY 4.0', 'CC-BY 4.0 (sauf mention contraire)', 'Ask the museum; CC BY', 'CC BY 4.0\nImages: agency',
  'CC BY-SA 4.0 or later, at the discretion of the museum', 'Domaine public (photographie sous droits)', 'Public domain in part',
  // Two licences, two versions, a version that does not exist, words that are also the letters of a port.
  'CC BY 3.0, CC BY 4.0', 'CC BY 4.0 / CC BY-SA 4.0', 'CC0, CC BY 4.0', 'CC BY 9.0', 'CC BY 3.0 no', 'CC BY IN', 'CC BY-ish',
  // An address inside another one, a host that only begins like the right one, an address with words behind it.
  'https://creativecommons.org/licenses/by/4.0/ for the text', 'https://example.org/?u=https://creativecommons.org/licenses/by/4.0/', 'https://creativecommons.org.example.net/licenses/by/4.0/',
  'https://creativecommons.org/licenses/by/4.0/?only=text',
  // Letters that are struck through, and signs that say no.
  'C\u0336C\u0336 \u0336B\u0336Y\u0336', 'C\u0336C\u03360\u0336', '\u{1F6AB} CC BY 4.0', 'CC BY \u2260', 'Public domain!',
  // A credit is no part of the name of a licence. Each was open before this rule.
  '© Jane Doe, CC BY 4.0', '© OpenStreetMap contributors, ODbL', 'CC BY 4.0 by Jane Doe', 'Metadata CC0 1.0; image CC BY 4.0', 'No rights reserved: CC0', 'Not in copyright, public domain', 'Not in copyright - public domain',
  "N'est plus protégé par le droit d'auteur - domaine public", 'Public domain because the copyright was not renewed', 'Parliamentary copyright, Open Parliament Licence v3.0',
  'Public domain (published before 1931; US) | Digital version available with no restrictions. Unrestricted online access',
];
/** Statements that are open: the whole of each is the name or the address of one licence. */
const open: [string, string, string?][] = [
  ['domaine public', 'pd'], ['Domaine Public', 'pd'], ['PUBLIC DOMAIN', 'pd'], ['«Domaine public»', 'pd'], ['Public Domain Mark 1.0', 'pd'], ['https://creativecommons.org/publicdomain/mark/1.0/', 'pd'],
  ['Public Domain Mark 1.0 (https://creativecommons.org/publicdomain/mark/1.0/)', 'pd'], ['https://creativecommons.org/publicdomain/zero/1.0/', 'cc0', '1.0'], ['CC0', 'cc0', '1.0'],
  ['CC0 1.0 Universal (CC0 1.0) Public Domain Dedication', 'cc0', '1.0'], ['Licence Ouverte', 'cc-by'], ['Licence Ouverte / Open Licence version 2.0 (Etalab)', 'cc-by'],
  ['OGL v3.0', 'ogl', '3.0'], ['Open Government Licence v3.0', 'ogl', '3.0'], ['https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'ogl', '3.0'],
  ['cC bY-sA 4.0', 'cc-by-sa', '4.0'], ['CC BY 4.0.', 'cc-by', '4.0'], ['CC-BY-4.0', 'cc-by', '4.0'],
  ['Licence: CC BY 4.0', 'cc-by', '4.0'], ['License : CC BY-SA 3.0 IGO', 'cc-by-sa', '3.0'], ['CC BY 2.5 es', 'cc-by', '2.5'], ['CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)', 'cc-by', '4.0'],
  ['creativecommons.org/licenses/by/4.0', 'cc-by', '4.0'], ['https://creativecommons.org/licenses/by/3.0/us/', 'cc-by', '3.0'], ['Creative Commons Attribution-ShareAlike 4.0 International License', 'cc-by-sa', '4.0'],
];

test('a statement that restricts is closed, however it is written, and an open one stays open', () => {
  for (const [raw, cls] of hostile) {
    const got = normaliseLicence(raw);
    assert.deepEqual([got.cls, got.copy], [cls, false], raw);
    assert.equal(classes[cls]!.copy, false, cls);
    // The same in capitals.
    assert.equal(normaliseLicence(raw.toUpperCase()).copy, false, raw.toUpperCase());
  }
  for (const [raw, cls, version] of open) {
    const got = normaliseLicence(raw);
    assert.deepEqual([got.cls, got.copy, got.version], [cls, true, version], raw);
  }
});

test('a statement is open only when the whole of it is the name of a licence: one word more, and it is not', () => {
  for (const raw of leftOver) for (const s of [raw, raw.toUpperCase(), `${raw}.`]) assert.equal(normaliseLicence(s).copy, false, s);
  // By construction: whatever word stands before or behind an open statement, in whatever punctuation, closes it.
  for (const [raw] of open) for (const word of ['xyzzy', 'images', 'sauf', 'by Jane Doe', 'ou pas', 'non', '7', '&', '*']) {
    for (const s of [`${raw} ${word}`, `${raw}, ${word}`, `${raw} (${word})`, `${word} ${raw}`, `${word}: ${raw}`]) assert.equal(normaliseLicence(s).copy, false, s);
  }
});

test('a sentence that a person has read opens by its exact text, and nothing else opens with it', () => {
  const text = 'CC0 1.0 (The Met Open Access, isPublicDomain=true)';
  const row: Statement = { text, cls: 'cc0', version: '1.0', by: 'A reader', on: '2026-12-26' };
  assert.deepEqual(read(text, [row]), { cls: 'cc0', version: '1.0', copy: true });
  assert.equal(read(`${text} `, [row]).cls, 'cc0', 'the space at an end is no word');
  for (const other of [`${text}, thumbnails`, text.toUpperCase(), 'CC0 1.0 (The Met Open Access, isPublicDomain=false)']) assert.equal(read(other, [row]).copy, false, other);
  // A row that nobody signed is a proposal, and a restricting word is stronger than any row.
  for (const part of ['by', 'on'] as const) assert.equal(read(text, [{ ...row, [part]: undefined }]).copy, false, `no ${part}`);
  assert.equal(read('CC BY-NC 4.0', [{ ...row, text: 'CC BY-NC 4.0' }]).cls, 'nc');
});

test('a slot of a row takes the reference of one item, and nothing that is a word', () => {
  const row = (text: string): Statement => ({ text, cls: 'cc-by', version: '4.0', by: 'A reader', on: '2026-12-26' });
  const one = [row('cc-by-4.0 (Zenodo record {ref}, DOI 10.5281/zenodo.{ref})')];
  const at = (a: string, b = '15755570') => read(`cc-by-4.0 (Zenodo record ${a}, DOI 10.5281/zenodo.${b})`, one).copy;
  for (const ref of ['15755570', '7', 'RM.23959', 'RL.28186-131R', '5jcg5vfx58', 'a/b_c-1.2']) assert.equal(at(ref), true, ref);
  // No digit, a space, a bracket, a sign or a letter of another kind, nothing at all.
  for (const ref of ['', 'images', 'sauf', 'RM.', 'RM. 23959', '1 of 2', '12 sauf images', '12)', '(12', '12)(', '12;', '12,', '12:', '12\u00e9', '\u0661\u0662', '12\u200b', '12\n', '{ref}', '12*', '12?']) {
    assert.equal(at(ref), false, JSON.stringify(ref));
    assert.equal(at('15755570', ref), false, JSON.stringify(ref));
  }
  // A restricting word in the place of a reference is read before any row.
  for (const ref of ['by-nc-4.0', '12-non-commercial', 'all-rights-reserved-2020']) assert.equal(at(ref), false, ref);
  // The rest of the text is exact: no sign of it is a pattern, and nothing stands around it.
  assert.equal(read('CC BY 4.0 (a.c 12)', [row('CC BY 4.0 (a.c {ref})')]).copy, true);
  for (const s of ['CC BY 4.0 (abc 12)', 'CC BY 4.0 (a.c 12) images', 'x CC BY 4.0 (a.c 12)', 'cc by 4.0 (a.c 12)']) assert.equal(read(s, [row('CC BY 4.0 (a.c {ref})')]).copy, false, s);
  assert.equal(read('CC BY 4.0 (abc2)', [row('CC BY 4.0 ({ref}2)')]).copy, false, 'the digit is in the reference, not behind it');
  assert.equal(read('CC BY 4.0 (12)', [row('CC BY 4.0 ({id})')]).copy, false, 'no other name is a slot');
  assert.equal(read('CC BY 4.0 (12)', [{ ...row('CC BY 4.0 ({ref})'), on: undefined }]).copy, false, 'a row that nobody signed');
});

test('a row may give a class that nobody copies', () => {
  const row: Statement = { text: 'Public domain (the library says so)', cls: 'stated-pd', by: 'A reader', on: '2026-12-26' };
  assert.deepEqual(read(row.text, [row]), { cls: 'stated-pd', copy: false });
});

test('the list of the statements that a person has read holds what it says', () => {
  const rows = readStatements();
  assert.equal(new Set(rows.map((r) => r.text)).size, rows.length, `${STATEMENTS_FILE} has a text twice`);
  for (const r of rows) {
    assert.ok(Object.hasOwn(classes, r.cls), `${r.text}: ${r.cls} is no class of the museum`);
    assert.equal(r.text, r.text.trim(), r.text);
    // The grammar opens what it can: a row is for a sentence that it leaves unknown. A closed sentence can have no row.
    const text = r.text.replaceAll('{ref}', 'RM.23959');
    assert.equal(read(text, []).cls, 'unknown', r.text);
    if (r.by) assert.deepEqual([read(text).cls, read(text).copy], [r.cls, classes[r.cls]!.copy], r.text);
    else assert.equal(read(text).copy, false, r.text);
    // A row that is not signed says why, and a refused row is never signed.
    assert.equal(Boolean(r.by), !r.why, `${r.text}: signed, or a reason`);
    assert.ok(!(r.by && r.proposed === 'refused'), r.text);
    // Signed by both or by neither.
    assert.equal(Boolean(r.by), Boolean(r.on), `${r.text}: who read it, and when`);
    if (r.on) assert.match(r.on, /^\d{4}-\d{2}-\d{2}$/, r.text);
  }
});

test('the classes that may be copied are the classes that the schema marks so', () => {
  const marked = Object.keys(classes).filter((c) => classes[c]!.copy);
  assert.deepEqual([...COPY].sort(), marked.sort());
});

test('a licence of data opens no picture and no text', () => {
  const all = classes as Record<string, { copy: boolean; data?: boolean }>;
  for (const s of ['ODbL 1.0', 'Open Database License', 'https://opendatacommons.org/licenses/odbl/1-0/', 'odbl']) assert.deepEqual([normaliseLicence(s).cls, normaliseLicence(s).copy], ['odbl', false], s);
  assert.deepEqual([all.odbl!.copy, all.odbl!.data], [false, true]);
  // No class says both: the data go into the records, or the work may be copied.
  for (const [c, row] of Object.entries(all)) assert.ok(!(row.copy && row.data), c);
  const line = (license: string, license_class: string) => { const l = lineLicence({ license, license_class }, classes); return [l.cls, l.copy]; };
  assert.deepEqual(line('ODbL 1.0', 'odbl'), ['odbl', false]);
  assert.deepEqual(line('ODbL 1.0', 'cc-by'), ['odbl', false]);
});

test('the version is kept when the string has one', () => {
  assert.equal(normaliseLicence('CC BY-SA 3.0').version, '3.0');
  assert.equal(normaliseLicence('CC BY 2.5').version, '2.5');
});

test('"Not in copyright" does not say where, so it opens nothing, and it is no restriction; "In copyright" is one', () => {
  assert.equal(normaliseLicence('Not in copyright').cls, 'unknown');
  assert.equal(normaliseLicence('NOT_IN_COPYRIGHT'.replaceAll('_', ' ')).cls, 'unknown');
  assert.equal(normaliseLicence('In copyright').cls, 'read-only');
  assert.equal(normaliseLicence('May be in copyright').cls, 'read-only');
});

test('the open licence of the French state keeps its own name', () => {
  assert.deepEqual(normaliseLicence('Licence Ouverte 1.0 (Etalab)'), { cls: 'cc-by', name: 'Licence Ouverte 1.0', copy: true });
  assert.equal(normaliseLicence('Licence Ouverte').name, 'Licence Ouverte');
  assert.equal(normaliseLicence('CC BY 4.0').name, undefined);
});

test('a line with a sentence and a class: the sentence decides, and every difference is said', () => {
  const of = (license: string | undefined, license_class?: string) => { const l = lineLicence({ license, license_class }, classes); return [l.cls, l.copy, l.differs !== undefined]; };
  // A sentence that is not open closes the line, whatever class the line carries.
  assert.deepEqual(of('some unknown terms', 'cc-by'), ['unknown', false, true]);
  for (const s of leftOver) for (const cls of COPY) assert.equal(of(s, cls)[1], false, `${s} on a line of the class ${cls}`);
  for (const s of ['CC BY sauf images', 'CC BY safe for work', '\u200b', '?', 'Copyright status unknown', 'May be CC BY 4.0']) assert.deepEqual(of(s, 'cc-by').slice(1), [false, true], s);
  assert.deepEqual(of('some unknown terms', 'official-cite'), ['official-cite', false, false], 'a class that closes stays');
  // A line without a sentence keeps its class.
  for (const s of [undefined, '', '  ']) assert.deepEqual(of(s, 'cc-by'), ['cc-by', true, false], JSON.stringify(s));
  assert.deepEqual(of(undefined, 'official-cite'), ['official-cite', false, false]);
  assert.deepEqual(of('some unknown terms', 'no-such-class'), ['unknown', false, false]);
  assert.deepEqual(of('some unknown terms', 'toString'), ['unknown', false, false]);
  assert.deepEqual(of('CC BY 4.0'), ['cc-by', true, false]);
  // Only one of them forbids copying: that one.
  assert.deepEqual(of('CC BY 4.0', 'read-only'), ['read-only', false, true]);
  assert.deepEqual(of('CC BY-NC 4.0', 'cc-by'), ['nc', false, true]);
  // Both forbid it: the class of the line. Both allow it: the stricter, the same licence before the credit and the credit
  // before nothing; the sentence where they ask for the same.
  assert.deepEqual(of('In copyright', 'official-cite'), ['official-cite', false, true]);
  assert.deepEqual(of('CC BY-SA 4.0', 'cc-by'), ['cc-by-sa', true, true]);
  assert.deepEqual(of('CC BY 4.0', 'cc-by-sa'), ['cc-by-sa', true, true]);
  assert.deepEqual(of('Public domain', 'cc-by'), ['cc-by', true, true]);
  assert.deepEqual(of('CC BY 4.0', 'cc0'), ['cc-by', true, true]);
  assert.deepEqual(of('Public domain', 'us-gov'), ['pd', true, true]);
  assert.deepEqual(of('CC0', 'pd'), ['cc0', true, true]);
  assert.deepEqual(of('CC BY 4.0', 'cc-by'), ['cc-by', true, false]);
  assert.match(lineLicence({ license: 'CC BY 4.0', license_class: 'read-only' }, classes).differs!, /the sentence gives cc-by and the line read-only: read-only stands/);
});
