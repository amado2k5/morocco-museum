// The check that keeps the Egypt museum out of this fork: what it refuses, where, and what it lets through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { residue, residueOf } from '../tools/check/residue.ts';

const names = (file: string, text: string): string[] => residueOf(file, text).map((p) => p.message.replace(/: ".*$/, ''));

test('code and lists may not carry a word of the other museum\'s model, nor its name', () => {
  assert.deepEqual(names('site/lib/x.ts', 'const reach = "upper-nile";'), ['names the Nile']);
  assert.deepEqual(names('schema/kinds.json', '"governorate": ["a governorate"]'), ['names a governorate']);
  assert.deepEqual(names('tools/ingest/lib/x.ts', '// as in Egypt, a ruler has a number'), ['names Egypt']);
  assert.deepEqual(names('site/templates/x.ts', "if (kind === 'pharaoh') return;"), ['names a pharaoh']);
  assert.deepEqual(names('site/styles/x.css', '.rec-reach { color: red; }'), ['names the river and the ribbon']);
  assert.deepEqual(names('site/lib/x.ts', 'const label = "Dynasty 00";'), ['names a dynasty number']);
});

test('a selector with a class of the other museum is residue wherever it stands in the line', () => {
  // The line of the browser check that the review found: the classes stood after a comma and a space, and the rule missed them.
  assert.deepEqual(names('tools/check/in-page.js', "    for (const el of document.querySelectorAll('.site-head a, .ribbon li a, .river li a, .pager a')) {"), ['names the river and the ribbon']);
  assert.deepEqual(names('site/styles/room.css', '.ribbon, .river { position: static; }'), ['names the river and the ribbon']);
  assert.deepEqual(names('site/styles/room.css', 'html[data-room] .river { position: static; }'), ['names the river and the ribbon']);
  assert.deepEqual(names('site/scripts/x.js', 'const line = page.ribbon;'), ['names the river and the ribbon']);
  // A word that only begins in the same way is another word, and a river of this country is no class.
  assert.deepEqual(names('site/styles/x.css', '.riverbank { color: red; }'), []);
  assert.deepEqual(names('site/lib/x.ts', '// The river Sebou ends here. A ribbon of land follows the coast.'), []);
  assert.deepEqual(names('tools/check/in-page.js', "const CONTROLS = '.site-head a, .ww a, .pager a';"), []);
});

test('the address of a graph instance is in no file; a test uses the stand-in', () => {
  assert.deepEqual(names('tests/x.test.js', "queryUrl('neo4j+s://0a1b2c3d.databases.neo4j.io', '0a1b2c3d')"), []);
  assert.equal(names('tests/x.test.js', "queryUrl('neo4j+s://12ab34cd.databases.neo4j.io', '12ab34cd')").length, 1);
  assert.equal(names('docs/x.md', 'neo4j+s://12ab34cd.databases.neo4j.io').length, 0, 'documents are not read by this check');
});

test('a comment cites a decision of this museum, not a number that was copied', () => {
  assert.deepEqual(names('site/lib/x.ts', '// The names are stable (decision D14).'), []);
  assert.deepEqual(names('site/lib/x.ts', '// A card is a JPEG (D356).'), ['names a decision that this museum does not have (D356)']);
  assert.deepEqual(names('tests/x.test.ts', '// The list of the neighbours (decision D264).'), ['names a decision that this museum does not have (D264)']);
  assert.deepEqual(names('workers/site/src/x.js', ' * One addition (docs/engineering/06, decision H6):'), ['names a decision that this museum does not have (H6)']);
  // A heading and a light are no decisions.
  assert.deepEqual(names('site/lib/x.ts', 'const h = `<h1>${title}</h1>`; // the H1 of the page, white point D65'), []);
});

test('a list of values that the sources give may hold a word of Egypt, and never a place on the network', () => {
  assert.deepEqual(names('schema/values.json', '    "Egyptologist": "Egyptologist",'), []);
  assert.deepEqual(names('schema/kinds.json', '    "egyptologist": ["Egyptologist"],'), ['names Egypt']);
  assert.equal(names('schema/values.json', '"see": "egypt-museum"').length, 1);
});

test('an example or a start list that was copied is found by its names; names that Morocco shares are not', () => {
  assert.deepEqual(names('site/strings/en.json', '"cx.tryA": "Try: Hatshepsut",'), ['names a name of Egypt\'s history ("Hatshepsut")']);
  assert.deepEqual(names('site/templates/x.ts', "const ONE = ['monument/karnak-temple-complex'];"), ['names a name of Egypt\'s history ("karnak")']);
  assert.deepEqual(names('schema/periods.json', '"label": "Between Cordoba and Cairo", "long": "The Mauri kings, from Baga to Ptolemy"'), []);
  assert.deepEqual(names('schema/search-guides.json', '"person/cleopatra-selene-ii", "state/fatimid-caliphate"'), []);
});

test('the other museum\'s places on the network are refused everywhere, tests included', () => {
  for (const file of ['workers/site/src/x.js', 'tests/deploy/x.test.js', 'content/en/person/x.md', '.github/workflows/x.yml']) {
    assert.ok(names(file, "const prefix = 'egypt/';").includes("names the other museum's bucket folder"), file);
    assert.ok(names(file, 'repo: amado2k5/egypt-museum').includes("names the other museum's repository"), file);
    assert.ok(names(file, 'host: uat-egypt.islam.museum').includes("names the other museum's test host"), file);
    assert.ok(names(file, 'key: ${{ secrets.EGYPT_INDEXNOW_KEY }}').includes('names a secret or variable of the other museum'), file);
  }
});

test('the host of the sister museum stands only where this museum links to it', () => {
  const line = '"sister": "https://egypt.islam.museum/"';
  assert.deepEqual(names('site/config/site.json', line), []);
  assert.deepEqual(names('content/en/pages/index.md', 'See [the museum of Egypt](https://egypt.islam.museum/).'), []);
  assert.deepEqual(names('workers/site/src/x.js', line), ["names the other museum's host"]);
  assert.deepEqual(names('tests/x.test.ts', line), ["names the other museum's host"]);
});

test('an account of a record may tell of Egypt; a page about the museum may not use the other museum\'s model', () => {
  const told = 'Ibn Battuta went up the Nile from Cairo in 1326, in the Egypt of the Mamluks.';
  assert.deepEqual(names('content/en/person/ibn-battuta.md', told), []);
  assert.deepEqual(names('content/en/pages/method.md', 'The museum walks along the Nile.'), ['names the Nile']);
  // A page about the museum may say the word itself: the sister museum is a fact.
  assert.deepEqual(names('content/en/pages/method.md', 'The engine is shared with the museum of Egypt.'), []);
});

test('a test may use the words of the other model as fixtures; records and documents are not read at all', () => {
  assert.deepEqual(names('tests/x.test.ts', "const far = { label: 'Nile Delta', kind: 'governorate' };"), []);
  assert.deepEqual(names('data/person/wd-01.jsonl', '{"label":"Muhammad Ali of Egypt"}'), []);
  assert.deepEqual(names('docs/engineering/decisions.md', 'Egypt did this with its river; see egypt-museum.'), []);
});

test('a line that must name the other museum says why, and a bare mark is not enough', () => {
  assert.deepEqual(names('tests/deploy/guard.test.js', "refuses('egypt/x.html'); // residue-ok: foreign folder in a guard test"), []);
  assert.ok(names('tests/deploy/guard.test.js', "refuses('egypt/x.html'); // residue-ok: x").length > 0);
});

test('the check has a name and reads the files that git tracks', () => {
  assert.equal(residue.name, 'residue');
  assert.equal(typeof residue.run, 'function');
});
