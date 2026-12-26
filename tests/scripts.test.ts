// Arabic, Tifinagh and Hebrew on the pages (target T13, decision D77): one test page for each script, whether or not a
// record of the museum has a form in it yet, and the faults that the check finds.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { h, isolate, markScripts } from '../site/lib/html.ts';
import { formsLine, looseBrackets, scriptProblems, SCRIPTS, subsets } from '../tools/check/scripts.ts';

const css = readFileSync(join(import.meta.dirname, '..', 'site', 'styles', 'fonts.css'), 'utf8');
const fonts = subsets(css);
const said = (body: string, head = '') => scriptProblems(`<!doctype html><html lang="en"><head>${head}</head><body>${body}</body></html>`, fonts);
const AR = '\u0641\u0627\u0633', TF = '\u2d3c\u2d30\u2d59', HE = '\u05e4\u05d0\u05e1';
const PAGES: [string, string, string, string][] = [['Arabic', AR, 'ar', 'rtl'], ['Tifinagh', TF, 'zgh', 'ltr'], ['Hebrew', HE, 'he', 'rtl']];

for (const [name, word, lang, dir] of PAGES) {
  test(`a page with a form in ${name}: as the site writes it, it passes; each fault is found`, () => {
    // The page of the test site: the form in a sentence with a bracket, in a title and in an attribute.
    const good = h`<p title="${isolate(`Fez (${word})`)}">Fez (${word}), a city.</p>`;
    assert.deepEqual(said(String(good), `<title>${isolate(`Fez (${word})`)}</title>`), []);
    assert.match(said(`<p>Fez ${word}</p>`)[0]!, new RegExp(`the ${name} run .* stands in no element that names its language`));
    assert.match(said(`<p><bdi lang="fr" dir="${dir}">${word}</bdi></p>`)[0]!, /names its language \(lang="fr"\)/);
    assert.match(said(`<p><bdi lang="${lang}-Latn" dir="${dir}">${word}</bdi></p>`)[0]!, /names its language/, 'the tag of the Latin form is another one');
    assert.match(said(`<p><span lang="${lang}" dir="${dir === 'rtl' ? 'ltr' : 'rtl'}">${word}</span></p>`)[0]!, new RegExp(`needs dir="${dir}"`));
    // A letter that the subset has not.
    const none = new Map(SCRIPTS.map((s): [string, [number, number][]] => [s.family, [[0x20, 0x7e]]]));
    assert.match(scriptProblems(`<bdi lang="${lang}" dir="${dir}">${word}</bdi>`, none)[0]!, /is not in the subset of Noto/);
  });
}

test('a right-to-left element without `dir` takes the direction of its place', () => {
  assert.match(said(`<p><span lang="ar">${AR}</span></p>`)[0]!, /needs dir="rtl"/);
  assert.deepEqual(said(`<div dir="rtl"><span lang="ar">${AR}</span></div>`), []);
  // <bdi> names its direction: alone, or with "auto", it leaves it to the first letter, which may be a Latin one.
  for (const [lang, word, dir] of [['ar', AR, 'rtl'], ['he', HE, 'rtl'], ['zgh', TF, 'ltr']]) {
    for (const open of [`<bdi lang="${lang}">`, `<bdi lang="${lang}" dir="auto">`]) assert.match(said(`<p>${open}${word}</bdi></p>`)[0] ?? '', new RegExp(`has the direction auto; it needs dir="${dir}"`), open);
  }
  assert.match(said(`<p><span lang="ar" dir="rtl">${AR}</span></p>`)[0]!, /is not isolated/);
  assert.match(said(`<table><tr><th lang="ar" dir="rtl">${AR}</th></tr></table>`)[0]!, /is not isolated/);
});

test('a bracket beside a run: isolated in a title and in an attribute, and never cut in two on a page', () => {
  assert.deepEqual(looseBrackets(`Fez (${AR})`), [`(${AR})`]);
  assert.deepEqual(looseBrackets(isolate(`Fez (${AR})`)), []);
  assert.deepEqual(looseBrackets(`Fez (${TF})`), [], 'Tifinagh is read from left to right');
  assert.match(said('', `<title>Fez (${HE})</title>`)[0]!, /in <title> is not isolated/);
  assert.match(said(`<img alt="Fez (${AR})">`)[0]!, /in the attribute alt of <img>/);
  assert.match(said(`<p><bdi lang="ar" dir="rtl">${AR} (${AR}</bdi>)</p>`)[0]!, /holds one bracket of a pair/);
});

test('the site marks a run with both brackets of a pair, or with none', () => {
  const run = (s: string) => `<bdi lang="ar" dir="rtl">${s}</bdi>`;
  assert.equal(markScripts(`${AR} (${AR})`), run(`${AR} (${AR})`));
  assert.equal(markScripts(`${AR} (${AR} 2026), 2nd`), `${run(`${AR} (${AR} 2026)`)}, 2nd`);
  assert.equal(markScripts(`${AR} ([${AR}])`), run(`${AR} ([${AR}])`));
  assert.equal(markScripts(`(${AR}) ${AR}`), run(`(${AR}) ${AR}`));
  // The partner is behind words of another script: the run is cut at the bracket.
  assert.equal(markScripts(`${AR} (${AR} at Fez)`), `${run(AR)} (${run(AR)} at Fez)`);
  // The brackets of the English sentence stay outside.
  assert.equal(markScripts(`Fez (${AR})`), `Fez (${run(AR)})`);
  assert.equal(markScripts(`&quot;${AR}&quot; (1) ${AR}`), `&quot;${run(AR)}&quot; (1) ${run(AR)}`);
});

test('the check says which scripts the records do not have yet', () => {
  const recs = [{ label: 'Fez', names: [{ t: AR }] }, { label: 'Agadir', names: [{ t: TF }] }];
  assert.equal(formsLine(recs), 'records with a form in Arabic: 1; records with a form in Tifinagh: 1; no Hebrew form in the data yet');
  assert.match(formsLine([]), /no Tifinagh form in the data yet/);
  for (const s of SCRIPTS) assert.ok((fonts.get(s.family) ?? []).length > 0, s.family);
});
