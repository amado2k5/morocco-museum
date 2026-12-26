// The check that keeps the Egypt museum out of this fork: what it refuses, where, and what it lets through.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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

test('a line that must use a word of the other model says why, and a bare mark is not enough', () => {
  const scene = '/\\bflight into egypt\\b/,';
  assert.deepEqual(names('tools/ingest/lib/x.ts', scene), ['names Egypt']);
  assert.deepEqual(names('tools/ingest/lib/x.ts', `${scene} // residue-ok: the name of a scene in art; the rule must find it`), []);
  assert.deepEqual(names('tools/ingest/lib/x.ts', `${scene} // residue-ok: x`), ['names Egypt']);
  assert.deepEqual(names('site/lib/x.ts', "const reach = 'upper-nile'; // residue-ok: a river that this museum tells of too"), []);
  assert.ok(names('tests/deploy/guard.test.js', "refuses('egypt/x.html'); // residue-ok: x").length > 0);
});

test('no mark excuses a place of the other museum on the network', () => {
  const mark = ' // residue-ok: foreign folder in a guard test';
  const places: [string, string][] = [
    ["refuses('egypt/x.html');", "names the other museum's bucket folder"],
    ['repo: amado2k5/egypt-museum', "names the other museum's repository"],
    ['host: uat-egypt.example', "names the other museum's test host"],
    ['key: ${{ secrets.EGYPT_INDEXNOW_KEY }}', 'names a secret or variable of the other museum'],
    ["queryUrl('neo4j+s://12ab34cd.databases.neo4j.io')", 'names the address of a graph instance (it belongs in a secret; a test uses the stand-in 0a1b2c3d)'],
    ['"sister": "https://egypt.islam.museum/"', "names the other museum's host"],
  ];
  for (const file of ['tests/deploy/guard.test.js', 'workers/site/src/x.js', 'tools/deploy/x.mjs', '.github/workflows/x.yml', 'content/en/person/x.md', 'schema/values.json', 'scripts/x.py']) {
    for (const [line, what] of places) {
      // With the mark the line is refused exactly as without it.
      assert.ok(names(file, line).includes(what), `${file}: ${line}`);
      assert.ok(names(file, `${line}${mark}`).includes(what), `${file}: the mark excused "${line}"`);
      assert.ok(names(file, `# residue-ok: a reason of some length  ${line}`).includes(what), `${file}: a mark before "${line}"`);
    }
  }
  // On one line with a word and a folder, the mark excuses the word and the folder is still refused.
  assert.deepEqual(names('tools/deploy/x.mjs', "const theirs = 'egypt/site/'; // residue-ok: a word and a folder on one line"), ["names the other museum's bucket folder"]);
  // The two guard tests need the folder of the sister museum. They build its name from the site configuration.
  for (const file of ['tests/deploy/guard.test.js', 'tests/workers/site-worker.test.js']) {
    const text = readFileSync(join(import.meta.dirname, '..', file), 'utf8');
    assert.deepEqual(residueOf(file, text), [], file);
    assert.ok(!text.includes('residue-ok'), `${file} needs no mark`);
    assert.match(text, /const FOREIGN = `\$\{\w+\.split\('\.'\)\[0\]\}\/`;/, file);
  }
});

test('the harvest scripts are read for the places on the network and the environment names only', async () => {
  // A script takes the country as an argument, and its comments tell of the first harvest: words are not refused.
  assert.deepEqual(names('scripts/x.py', '"""First written for Egypt: the Nile, the governorates and the pharaohs."""'), []);
  assert.deepEqual(names('scripts/x.py', '  python3 scripts/x.py egypt   # decision D356, Hatshepsut'), []);
  assert.deepEqual(names('scripts/countries/x.json', '"title": "Travels in Morocco, Tripoli, Cyprus, Egypt, Arabia"'), []);
  // An environment name of the other museum, its folders and its hosts are.
  assert.deepEqual(names('scripts/x.py', 'ROOT = os.environ.get("MUSEUM_RAW") or os.environ.get("EGYPT_RAW") or "."'), ['names a secret or variable of the other museum']);
  assert.deepEqual(names('scripts/x.sh', 'cd "$EGYPT_RAW" || exit 1'), ['names a secret or variable of the other museum']);
  assert.deepEqual(names('scripts/x.py', 'WORK = os.environ.get("EGYPT_WORK", "/Volumes/build/out")'), ['names a secret or variable of the other museum']);
  assert.deepEqual(names('scripts/x.py', 'RAW = "/Volumes/LaCie/egypt-museum-raw"'), ["names the other museum's repository"]);
  assert.deepEqual(names('scripts/x.py', 'BASE = "https://egypt.islam.museum/"'), ["names the other museum's host"]);
  assert.deepEqual(names('scripts/making-of/x.sh', 'aws s3 cp x "s3://bucket/egypt/site/"'), ["names the other museum's bucket folder"]);
  assert.deepEqual(names('scripts/x.py', 'ROOT = os.environ.get("MUSEUM_RAW")'), []);
  // The scripts in git hold none of them.
  assert.deepEqual((await residue.run()).filter((p) => p.file.startsWith('scripts/')), []);
  // And the five scripts that read a folder from the environment read it from a name of this museum only.
  for (const file of ['scripts/common.py', 'scripts/build_index.py', 'scripts/gazetteer.py', 'scripts/wikidata_labels.py', 'scripts/un_docs.sh']) {
    const text = readFileSync(join(import.meta.dirname, '..', file), 'utf8');
    const read = [...text.matchAll(/\b([A-Z]+)_(?:RAW|WORK)\b/g)].map((m) => m[1]);
    assert.ok(read.length > 0, file);
    assert.deepEqual([...new Set(read)], ['MUSEUM'], file);
  }
});

test('the check has a name and reads the files that git tracks', () => {
  assert.equal(residue.name, 'residue');
  assert.equal(typeof residue.run, 'function');
});
