// check:residue. The engine of this museum is a fork of the engine of the Egypt museum. Nothing that belongs to that
// museum alone may stay in the code that runs, in the lists of the schema or in a published text: not its river and
// its reaches, not its scripts, not its units of government, and above all not its host, its bucket folder or its
// repository. A word of Egypt's history that belongs to Morocco's history too ("the Fatimids of Cairo", a pilgrim on
// the Nile) is no residue: the check looks for the words of the other museum's model in the code, the lists and the
// pages that describe this museum, and for the word "Egypt" only in code and lists. The accounts of the records may
// tell of Egypt in any words; only the other museum's places on the network are refused there. A test of a rule of
// text (how a caption is cleaned, how a citation is matched) may keep its example strings: the rule does not depend
// on the country, and the test is read for its network places only. So are the harvest scripts in scripts/.
//
// What the check reads: the tracked text files under site/, workers/, tools/, schema/, .github/, content/,
// changelog.d/, tests/ and scripts/, and package.json and tsconfig.json. It does not read docs/, data/ or any other
// file. A place on the network is refused on every line that is read: no mark excuses it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isText, read, trackedFiles, type Check, type Problem } from './lib.ts';

/** Words of the other museum's model. They have no meaning in the code of this museum, nor in what it says about itself. */
const MODEL: [RegExp, string][] = [
  [/\bnile\b/i, 'the Nile'],
  [/pharaoh/i, 'a pharaoh'],
  [/hierogly|\bgardiner\b/i, 'hieroglyphs'],
  [/governorate/i, 'a governorate'],
  [/\bnomarch|\bnomes?\b/i, 'a nome'],
  [/\bpapyrus theme|black land\b/i, 'a theme of the other museum'],
  // A class of the other museum's pages, wherever it stands: after a word ("page.river") and at the start of a
  // selector (".site-head a, .ribbon li a"). A check that selects such a class finds nothing here and passes for no reason.
  [/\b(?:rec-reach|in_reach|reaches\.json)|\.(?:river|ribbon)\b/, 'the river and the ribbon'],
  [/dynasty 0\b|dynasty 00/i, 'a dynasty number'],
];
/**
 * Names that belong to the history of Egypt alone. In the code they are examples and start lists that were copied
 * ("Try: Hatshepsut"), and a visitor of this museum would meet them. Names that Morocco's history shares are not
 * here: Cairo, Alexandria, the Fatimids, the Mamluks, Ptolemy and Cleopatra Selene of Mauretania.
 */
const NAMES = /hatshepsut|rames+es|ramses|thutmose|tutankhamun|imhotep|karnak|\bgiza\b|luxor|aswan|rosetta|saqqara|umm[- ]kulthum|akhenaten|nefertiti|khufu|djoser|petrie|abu simbel|zagazig|\bqena\b|\bKV\d+\b|coptic|khedive|\bnubia/i;
/** The other museum's places on the network. A request or a write there is the worst error this fork can make. */
const NETWORK: [RegExp, string][] = [
  [/egypt-museum/i, "the other museum's repository"],
  [/\buat-egypt\b/i, "the other museum's test host"],
  [/["'`/]egypt\//, "the other museum's bucket folder"],
  [/EGYPT_[A-Z_]+/, "a secret or variable of the other museum"],
  // The address of a graph instance comes from a secret, of this museum or of another. A test uses the stand-in 0a1b2c3d.
  [/\b(?!0a1b2c3d\.)[0-9a-f]{8}\.databases\.neo4j\.io/, 'the address of a graph instance (it belongs in a secret; a test uses the stand-in 0a1b2c3d)'],
];
const HOST = /egypt\.islam\.museum/i;
const CITES = /decisions?\b|\((?:[^()]*[ ,])?[DH]\d{1,3}\)/i;
const DECISION = /\b([DH])(\d{1,3})\b/g;
/** The number of the last decision of this museum. */
const LAST_DECISION = Math.max(0, ...[...readFileSync(join(import.meta.dirname, '..', '..', 'docs', 'engineering', 'decisions.md'), 'utf8').matchAll(/^\*\*D(\d+) ·/gm)].map((m) => Number(m[1])));

/** Where each rule holds. */
const CODE = ['site/', 'workers/', 'tools/', 'schema/', '.github/', 'package.json', 'tsconfig.json'];
const TEXTS = ['content/'];
/** The pages in which the museum describes itself. An account of a record is not one of them. */
const ABOUT = ['content/en/pages/', 'changelog.d/'];
const TESTS = ['tests/'];
/** The link to the sister museum is a fact of this museum: these files may name its host, and nothing else may. */
const HOST_OK = ['site/config/site.json', 'content/en/pages/', 'site/strings/en.json'];
/** Files that describe the residue itself, and the list of the content-safety rule, which names what it names. */
const SELF = ['tools/check/residue.ts', 'tests/check-residue.test.ts', 'tools/safety/blocked.ts'];
/**
 * Lists whose words are not the museum's own. `values.json` holds the occupations, offices and titles that the sources
 * give to a person, and a person of Morocco can be a scholar of Egypt's antiquity: the ingest stops on a value that
 * the list does not hold. `quran-grams.json` is a packed filter, and a chance run of letters in it is no name. In
 * these files only the other museum's places on the network are refused.
 */
const FROM_SOURCES = ['schema/values.json', 'schema/quran-grams.json'];
/**
 * The harvest scripts. They were written for the first museum of the family and take the country as an argument, so
 * their comments and their word lists tell of that harvest. They run on a developer's machine and are no part of the
 * built museum. Only what could send a run to the other museum is refused there: its places on the network, and the
 * names of its environment variables.
 */
const HARVEST = ['scripts/'];
/**
 * A line that must use a word of the other museum's model says why: `residue-ok: <reason>`. The mark excuses a word.
 * It never excuses a place on the network: a guard test that needs a foreign folder builds its name, and does not
 * spell it out.
 */
const MARK = /residue-ok: \S.{8,}/;

export function residueOf(file: string, text: string): Problem[] {
  const problems: Problem[] = [];
  if (SELF.includes(file)) return problems;
  const inCode = CODE.some((p) => file.startsWith(p));
  const inAbout = ABOUT.some((p) => file.startsWith(p));
  const inTexts = inAbout || TEXTS.some((p) => file.startsWith(p));
  const inTests = TESTS.some((p) => file.startsWith(p));
  const networkOnly = FROM_SOURCES.includes(file) || HARVEST.some((p) => file.startsWith(p));
  if (!inCode && !inTexts && !inTests && !networkOnly) return problems;
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const say = (what: string) => problems.push({ file, line: i + 1, message: `names ${what}: "${line.trim().slice(0, 90)}"` });
    // The places on the network come before the mark: a line with a mark is read for them like any other line.
    for (const [re, what] of NETWORK) if (re.test(line)) say(what);
    if (HOST.test(line) && !HOST_OK.some((p) => file.startsWith(p))) say("the other museum's host");
    if (MARK.test(line)) return;
    // A comment that cites a decision cites one of this museum (docs/engineering/decisions.md). The sister museum
    // numbers its decisions D1 to D358 and its hosting decisions H1 to H26; a number that was copied leads the next
    // reader to the wrong file. Only a line that says "decision", or gives the number in brackets, is read: "H1" is
    // also a heading, and "D65" a light.
    if ((inCode || inTests) && CITES.test(line)) {
      for (const m of line.matchAll(DECISION)) {
        if (m[1] === 'H' || Number(m[2]) > LAST_DECISION) say(`a decision that this museum does not have (${m[1]}${m[2]})`);
      }
    }
    if (inTests || (inTexts && !inAbout) || networkOnly) return;
    for (const [re, what] of MODEL) if (re.test(line)) say(what);
    const name = NAMES.exec(line);
    if (name) say(`a name of Egypt's history ("${name[0]}")`);
    // In code and lists the word itself is residue. A text of the museum may tell of Egypt.
    if (inCode && /egypt/i.test(line) && !HOST.test(line)) say('Egypt');
  });
  return problems;
}

export const residue: Check = {
  name: 'residue',
  about: 'no word of the Egypt museum\'s model, host, bucket folder or repository is left in the code, the lists or the texts',
  run() {
    const problems: Problem[] = [];
    for (const file of trackedFiles()) {
      if (!isText(file)) continue;
      problems.push(...residueOf(file, read(file).toString('utf8')));
    }
    return problems;
  },
};
