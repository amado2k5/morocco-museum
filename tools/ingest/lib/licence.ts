// Reads what a holder says about the rights in a work, and maps it to a licence class of schema/licences.json.
//
// The order is the rule. What restricts is read first: no commercial use, no changes, all rights reserved, in copyright, fair
// use, a permission that is needed, a claim of copyright beside a CC0, a doubt ("unknown", "may be", "?"), and every form of
// "not": "not public domain", "not CC0", "hors domaine public". One such word
// wins over any open word beside it.
//
// Then what opens. A statement is open only when the WHOLE of it is an open statement: the name or the address of one open
// licence, its version, its port and the few words that belong to its name (`GRAMMAR`). One word more, and the statement is
// `unknown`: "CC BY sauf images" is not open, and no pattern has to know the word "sauf". So a restriction that nobody has
// thought of closes by construction. An honest sentence with more words in it ("CC0 1.0 (Cleveland Museum of Art Open
// Access)") is opened by a person who has read it: its exact text is a row of schema/licence-statements.json. The grammar is
// never widened for one sentence.
//
// Unknown material is never copied. Statements in English and in French are read, the rights statements of
// rightsstatements.org and of Europeana, and the addresses of the licences.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

/** `name`: the name of a licence that has its own beside the class. A record keeps it (`x.terms`). */
export type Licence = { cls: string; version?: string; name?: string; copy: boolean };

// The classes that schema/licences.json marks `copy: true`; tests/licence.test.ts holds the two together.
export const COPY: ReadonlySet<string> = new Set(['pd', 'cc0', 'cc-by', 'cc-by-sa', 'ogl', 'us-gov', 'official', 'open-attribution', 'copernicus-dem']);

/** Words of a holder that forbid the copying of a document, whatever else the sentence opens. tools/library/documents.py has the same words. */
export const FORBIDS_COPY = /forbids? (?:any |all )?(?:other )?(?:reproduction|copying)|without (?:the )?prior (?:written )?permission|not the documents?\b/;

/** The classes that nobody copies, `odbl` among them: it is a licence of data. A harvest list may give one of them in the place of a statement. */
const CLOSED: ReadonlySet<string> = new Set(['odbl', 'no-known-restrictions', 'stated-pd', 'morocco-pd', 'official-cite', 'read-only', 'link-only', 'nc', 'unknown', 'withdrawn']);

/** One form for every spelling: small letters without accents; hyphens, underscores, slashes and apostrophes are spaces. */
const plain = (raw: string): string => {
  // What follows the address of a licence ("?ref=chooser") says nothing of the rights.
  let s = raw.replace(/(https?:\/\/[^\s?#]*)[?#]\S*/g, '$1');
  try { s = decodeURIComponent(s); } catch { /* a percent sign that is no code */ }
  return s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase()
    // "N.C." and "C.C." are the letters without the stops. "n.d." says "no date" too, so it counts beside "by" only.
    .replace(/(?<![a-z0-9.])(?!n\.\s?d\.)(?:[a-z]\.){1,3}[a-z](?![a-z0-9])\.?/g, (m) => m.replaceAll('.', ''))
    .replace(/(?<=\bby\b[^,;]{0,12})\bn\. ?d\b\.?/g, 'nd')
    .replace(/\b(by|cc|nc|nd|sa)\.(?=(?:by|nc|nd|sa)\b)/g, '$1 ')
    .replace(/[\s_/\\|+'"’‘`“”«»\p{Pd}]+/gu, ' ').trim();
};

/** "Not in copyright" says that a work is free, with the words of the opposite in it. */
const FREE_OF_COPYRIGHT = /\b(?:(?:not|no longer) (?:in|under|protected by|subject to) copyright|not copyrighted|out of copyright|copyright (?:has |is )?expired|n est plus (?:protegee?|sous droits?)(?: par le droit d auteur)?)\b/g;

/** The words that open a work, as they stand in `plain` text. */
const OPENS = '(?:public domain|publicdomain|domaine public|cc ?0|cc ?by|cc (?:licen[cs]e|zero)|creative commons|open (?:government |parliament |database )?licen[cs]e|licen[cs]es? (?:by|ouverte)|ogl|odbl|(?:official|treaty) (?:text|document)|government work|attribution (?:\\d|share))';
/**
 * "Not", in English and in French, up to eight words before what opens, or just after it. A comma, a colon or a full stop
 * ends the reach: "not in the catalogue, public domain" is no negation of the public domain.
 */
const NEGATED = new RegExp(`\\b(?:not|non|never|neither|nor|cannot|isn t|aren t|wasn t|no longer|without|except(?:ing)?|excluding|other than|outside|hors|pas|jamais|n est plus|ne releve plus|ni|sans|sauf|excepte|hormis) (?:\\w+ ){0,8}?${OPENS}`
  + `|\\bno (?:cc|public domain|creative commons)\\b`
  + `|${OPENS}(?: sa)?(?: \\d(?:\\.\\d)?)?[ :(\\[]+(?:not?|non|pas|sans|sauf|excepte?|excluding|hormis|hors)\\b`
  + `|\\bexclue?s? (?:\\w+ ){0,3}?${OPENS}`
  + `|${OPENS}(?: sa)?(?: \\d\\.\\d)?(?: \\w+){0,2} (?:(?:does|do|did|is|are|was) not|doesn t|isn t|no longer|not (?:apply|applicable|valid|granted)|withdrawn|revoked|void|ne s applique|n est (?:pas|plus)|retiree?)\\b`);
/** Commercial use and a ban, a condition or an exception, in either order. */
const NO_TRADE = /\bcommercial(?:e|es|ly|s)?\b (?:\w+ ){0,4}?(?:prohibited|forbidden|not|excluded|restricted|reserved|requires?|interdite?s?|exclue?s?|reservee?s?|soumise?s?|payante?s?|proscrite?s?|pas)\b|\b(?:prohibit\w*|forbid\w*|interdi\w*|no|not|non|sans|without|hors|pas|sauf|except|excluding|excepte) (?:\w+ ){0,5}?commercial/;
/** A claim of copyright: the sign, "(c) 2020", "copyright 2019", "copyright by". */
const CLAIM = /©|\(c\) ?\w|\bcopyright (?:\d{4}|by|of)\b/;
const NON_COMMERCIAL = /\bby ?nc|\bnc(?: ?(?:nd|sa))?(?=\b|\d)|\bby (?:sa )?n c\b|\bnon ?com(?:m|merciale?s?|mercially)?\b|\bno[nt]? (?:for )?commercial|\bpas d utilisations? commerciales?|\b(?:utilisation|usage|fins?|reutilisation)s? (?:non|a but non) (?:commercial|lucrati)|\bnon lucrati|\b(?:personal|private|educational|research|study|editorial|scholarly) (?:use|purposes?|study)\b|\busage (?:prive|personnel|pedagogique|scolaire|editorial)\b|\bnoc nc\b/;
const NO_DERIVATIVES = /\bnd(?=\b|\d)|\bno ?deriv|\bsans deriv|\bpas (?:d oeuvres? derivees?|de modifications?|de travaux derives)|\bno (?:changes|modifications?|adaptations?)\b/;
const NO_KNOWN = /\bno known (?:copyright|rights?|restrictions?|legal)(?: restrictions?)?|\bno copyright restrictions?|\b(?:unaware|not aware) of any (?:copyright|rights?|restrictions?)|\bno restrictions?\b|\baucune? (?:restriction|droits?|protection)[a-z ]{0,30}\bconnue?s?\b|\bpas de (?:restriction|droit)s?[a-z ]{0,30}\bconnue?s?\b|\baucune restriction\b|\bvocab nkc\b|flickr\.com commons usage/;
/** How a library lets a reader open its copy. It says nothing of the rights in the work. */
const ACCESS = /\bavailable with no restrictions?\b|\bno restrictions? on access\b/g;
const UNKNOWN = /\bunknown|\bundetermined|\bnot (?:yet )?(?:been )?(?:evaluated|determined|established|verified|checked|known|clear)\b|\bunclear|\buncertain|\bunsure|\binconnue?s?\b|\bindeterminee?s?\b|\bincertaine?s?\b|\bnon (?:evalue|determine|verifie|renseigne|precise)|\ba verifier\b|\bvocab (?:und|cne)\b|\?/;
const NOT_FREE = /\bnot (?:\w+ ){0,3}?public domain|\b(?:no longer|never|isn t) (?:\w+ ){0,3}?public domain|\bnon public domain|\b(?:pas|n est plus|non) (?:\w+ ){0,3}?domaine public|\bpublic domain (?:status )?(?:not|no)\b/;
const MAY_BE = /\b(?:may|might|could) (?:not )?(?:still )?be\b|\bpossibly|\bprobably|\bperhaps|\bpresumed|\bpeut ?etre|\bpourrai(?:t|ent) etre|\bprobablement|\bsans doute|\bpresumee?\b/;
const RESERVED = /\ball rights reserved|(?<!\b(?:some|no) )\brights? reserved|(?<!\bcertains )\bdroits? (?:d auteur |de reproduction )?reserves?|\bin copyright|\bunder copyright|\bcopyrighted\b|\bprotected by copyright|\bcopyright (?:protected|restrict)|\bsous (?:copyright|droits?)|\bprotegee?s? par (?:le |un )?(?:droit|copyright)|\bfair (?:use|dealing)|\busage equitable|\butilisation equitable|\bcourte citation|\bpermission|\bautorisation|\bread and cite|\bnever republish|\bterms not (?:checked|stated)|\bvocab (?:inc|noc)\b|\bno copyright (?:united states|contractual|other)|\bother known legal restrictions|\bcontractual restrictions|\brr [fpr]\b|\bno (?:copying|reproduction|reuse)\b|\breproduction interdite/;
/** A work that is free in one country, and whose status elsewhere nobody has checked: read and cite. The museum is read everywhere. */
const IN_ONE_COUNTRY = /public domain in (?!the (?:united states|usa?\b|public domain)|united states|usa?\b|its|their|most|many|all|every)[a-z]|domaine public (?:en|au|aux) (?!raison\b|vertu\b|etats unis\b|titre\b|motif\b|usa\b)[a-z]|public domain (?:in )?(?:the )?(?:united states|usa?) only/;

/** What a statement says of the rights, as a class. */
export function normaliseLicence(raw: string | undefined | null, reviewed: readonly Statement[] = REVIEWED): Licence {
  const s = (raw ?? '').trim();
  const l = plain(s);
  if (!l) return done('unknown');
  if (CLOSED.has(s)) return done(s);

  // 1. What restricts.
  // The ground work's words for a document of the United Nations: cited, never copied (decision D70). They come before
  // "read and cite", which stands inside them.
  if (/official (?:document|page), read and cited/.test(l)) return done('official-cite');
  if (NON_COMMERCIAL.test(l) || NO_DERIVATIVES.test(l) || NO_TRADE.test(l)) return done('nc');
  const rest = l.replace(FREE_OF_COPYRIGHT, ' pd-free ');
  if (NOT_FREE.test(rest) || NEGATED.test(rest)) return done('read-only');
  // A work that is free in the country of the museum, and whose status elsewhere nobody has checked: read and cite. The
  // sentence of the harvest ends with "not checked: read and cite", which must not hide the class.
  if (/public domain in morocco/.test(l)) return done('morocco-pd');
  const noKnown = NO_KNOWN.test(l.replace(ACCESS, ' '));
  if (RESERVED.test(noKnown ? rest.replace(NO_KNOWN, ' ') : rest)) return done('read-only');
  // Open words for one thing and a ban for the rest: "reuse of the figures under CC BY, but other reproduction is forbidden".
  if (FORBIDS_COPY.test(l)) return done('read-only');
  if (/\blink only/.test(l)) return done('link-only');
  if (IN_ONE_COUNTRY.test(l)) return done('read-only');
  if (inDoubt(l)) return done('unknown');

  // A holder that knows of no right does not say that there is none: a class of its own, which nobody copies.
  if (noKnown) return done('no-known-restrictions');

  // A mark that the eye does not see can turn the letters around it: what is read is not what stands there.
  if (HIDDEN.test(raw ?? '')) return done('unknown');

  // 2. What is open: the whole statement, or a sentence that a signed row names.
  const lic = open(s) ?? reviewedStatement(s, reviewed);
  if (lic) return lic;
  // A claim of copyright beside a CC0 or a public domain: the open word is about something else.
  if (CLAIM.test(l) && !/\bcc ?by\b|\bodbl\b|\bogl\b|licence ouverte|\battribution\b/.test(l)) return done('read-only');
  return done('unknown');
}

const done = (cls: string, version?: string): Licence => ({ cls, ...(version ? { version } : {}), copy: COPY.has(cls) });

// ---------- the open statements ----------

const FLAVOUR = '(?:international|unported|generic|universal)';
// The ports of Creative Commons that a name carries after its version, as two letters. "No" (Norway) and "in" (India) are left
// out: they are words.
const PORT = '(?:igo|ar|at|au|be|br|ca|ch|cl|cn|co|cr|cz|de|dk|ec|ee|eg|es|fi|fr|gr|gt|hk|hr|hu|ie|il|it|jp|kr|lu|mk|mt|mx|my|nl|nz|pe|ph|pl|pr|pt|ro|rs|se|sg|si|th|tw|ua|ug|uk|us|ve|vn|za)';
const CC = '(?:cc|creative commons)';
const SA = '(?:share ?alike|partage (?:dans les memes conditions|a l identique))';
/** The end of a name of CC BY and CC BY-SA. The version, once it is there, may be followed by a port. */
const ccEnd = '(?: licen[cs]e)?(?: (?:v|version )?(?:1\\.0|2\\.0|2\\.1|2\\.5|3\\.0|4\\.0)(?: ' + FLAVOUR + ')?(?: ' + PORT + ')?)?(?: licen[cs]e)?(?: deed)?';
const ONE = '(?: (?:v|version )?1\\.0)?';
/**
 * The names of the open licences, each in the form of `flat`: small letters, no accents, no punctuation. A name stands for
 * the whole statement, so nothing here may match a word that is not a part of the name.
 */
const GRAMMAR: [string, string][] = [
  ['pd', `(?:(?:${CC} )?public ?domain mark${ONE}(?: ${FLAVOUR})?(?: deed)?|public domain|publicdomain|domaine public|pdm${ONE}|pd)`],
  ['cc0', `(?:${CC} ?0${ONE}|${CC} zero${ONE})(?: ${FLAVOUR})?(?: public domain dedication)?(?: licen[cs]e)?(?: deed)?|public domain dedication`],
  ['cc-by-sa', `(?:${CC} ?by ?sa|(?:${CC} )?(?:attribution|paternite) ${SA})${ccEnd}`],
  ['cc-by', `(?:${CC} ?by|${CC} (?:attribution|paternite))${ccEnd}|(?:attribution|paternite)(?: licen[cs]e)? (?:1\\.0|2\\.0|2\\.1|2\\.5|3\\.0|4\\.0)(?: ${FLAVOUR})?(?: ${PORT})?`],
  ['ogl', '(?:ogl|open government licen[cs]e)(?: ?(?:v|version )?[123](?:\\.0)?)?'],
  ['odbl', `(?:odbl|(?:open data commons )?open database licen[cs]e)${ONE}`],
  // The open licence of the French state asks for the credit: `open-attribution`. Its full name is "Licence Ouverte / Open Licence".
  ['licence-ouverte', '(?:licence ouverte)(?: open licen[cs]e)?(?: (?:v|version )?[12](?:\\.0)?)?(?: etalab)?'],
  // A work of the government of the United States: the words of schema/licences.json, of Flickr and of the harvest.
  ['us-gov', '(?:(?:united states|us) government work|work of the united states government|gov work)'],
  ['open-attribution', 'copernicus sentinel data licen[cs]e'],
  ['copernicus-dem', 'copernicus dem(?: glo 30)? licen[cs]e'],
];
// A statement may say the name of its licence again: "Attribution 4.0 International (CC BY 4.0)", or the name and the address.
const WHOLE: [string, RegExp][] = GRAMMAR.map(([cls, name]) => [cls, new RegExp(`^(?:${name})(?: (?:${name})){0,2}$`)]);

/** The addresses of the open licences, whole, with nothing before the host and nothing behind the deed. */
const ADDRESS = /(?<![^\s(<\[,;])<?(?:https?:\/\/)?(?:www\.)?(?:creativecommons\.org\/(?:licenses\/(by|by-sa)\/(\d\.\d)(?:\/([a-z]{2,3}))?|publicdomain\/(zero|mark)\/1\.0)|(opendatacommons\.org\/licenses\/odbl)(?:\/1[-.]0)?|nationalarchives\.gov\.uk\/doc\/open-government-licence\/version\/([123]))(?:\/(?:deed|legalcode)(?:\.[a-z]{2})?)?\/?(?:\?ref=chooser[\w-]*)?>?(?=$|[\s),;\].])/gi;
/** The table of `addressLicence`: the path of an address, without its last slash, and the licence that stands there. */
const PATHS: ReadonlyMap<string, Licence> = new Map([
  ...([['by', 'cc-by'], ['by-sa', 'cc-by-sa']] as const).flatMap(([kind, cls]): [string, Licence][] => [
    ...['1.0', '2.0', '2.5', '3.0', '4.0'].map((v): [string, Licence] => [`licenses/${kind}/${v}`, done(cls, v)]),
    // The ports to the law of one country: 2.1 has nothing else, and 4.0 has none.
    ...['2.0', '2.1', '2.5', '3.0'].flatMap((v) => PORT.slice(3, -1).split('|').filter((p) => p !== 'igo' || v === '3.0').map((p): [string, Licence] => [`licenses/${kind}/${v}/${p}`, done(cls, v)])),
  ]),
  ['publicdomain/zero/1.0', done('cc0', '1.0')], ['publicdomain/mark/1.0', done('pd')],
]);
/** The addresses of the Licence Ouverte (Etalab), each letter for letter as the file pages of Commons give it. Any other page of that host is not known. */
const ETALAB: ReadonlySet<string> = new Set(['https://www.etalab.gouv.fr/licence-ouverte-open-licence']);
/**
 * The licence that an address names, for a field that holds an address and nothing else (`license_url` of a file page). An exact table
 * of the addresses of Creative Commons and of its two marks of the public domain, by path and version, with the deed or the legal text
 * behind them, and the address of the Licence Ouverte. A licence that forbids trade or changes is `nc`. An address that the table does not know is `unknown`, which is not open:
 * a host that looks like the right one, a version that does not exist, a word behind the address. It is stricter than
 * `normaliseLicence`, which reads a sentence.
 */
export function addressLicence(url: unknown): Licence {
  if (typeof url === 'string' && ETALAB.has(url.trim())) return { ...done('open-attribution'), name: 'Licence Ouverte' };
  const path = typeof url === 'string' ? /^https?:\/\/(?:www\.)?creativecommons\.org\/([a-z0-9./-]+?)(?:\/(?:deed|legalcode)(?:\.[a-z]{2,3}(?:[-_][a-z]{2,4})?)?)?\/?$/i.exec(url.trim())?.[1]!.toLowerCase() : undefined;
  if (!path) return done('unknown');
  if (/^licenses\/(?:[a-z]+-)*n[cd](?:-[a-z]+)*\/\d\.\d(?:\/[a-z]{2,3})?$/.test(path)) return done('nc');
  return PATHS.get(path) ?? done('unknown');
}
/** Marks that are not shown: the controls of the writing direction, joiners, spaces of no width, soft hyphens, fillers. */
const HIDDEN = /[\p{Cf}\p{Default_Ignorable_Code_Point}]|(?![\t\n\r])\p{Cc}/u;
/** Signs that strike a letter through or enclose it: the eye sees a word that is crossed out. */
const STRUCK = /[\u0334-\u0338\u20d0-\u20f0]/;

/** The statement as the grammar reads it: addresses as names, a leading "Licence:" taken off, no punctuation. */
function flat(s: string): string {
  let t = s;
  try { t = decodeURIComponent(s); } catch { /* a percent sign that is no code */ }
  t = t.replace(ADDRESS, (_all, by?: string, ver?: string, port?: string, pub?: string, odbl?: string, ogl?: string) =>
    ` ${pub ? (pub.toLowerCase() === 'zero' ? 'CC0 1.0' : 'Public Domain Mark 1.0') : odbl ? 'ODbL 1.0' : ogl ? `OGL ${ogl}.0` : `CC ${by} ${ver}${port ? ` ${port}` : ''}`} `)
    .replace(/^\s*licen[cs]e\s*:/i, ' ');
  return plain(t).replace(/(?<!\d)\.|\.(?!\d)|[,;:()[\]]/g, ' ').replace(/ +/g, ' ').trim();
}

/** The open licence that is the whole of the statement, or null. */
function open(s: string): Licence | null {
  if (STRUCK.test(s.normalize('NFKD'))) return null;
  const f = flat(s);
  const cls = WHOLE.find(([, whole]) => whole.test(f))?.[0];
  if (!cls) return null;
  const versions = new Set(f.match(/\d\.\d/g) ?? []);
  // Two versions are two licences: which one holds is for a person to say.
  if (versions.size > 1) return null;
  const ver = [...versions][0];
  if (cls === 'licence-ouverte') return { ...done('open-attribution'), name: /licence ouverte(?:\s*(?:v|version)?\s*\d(?:\.\d)?)?/i.exec(s)?.[0].trim() ?? 'Licence Ouverte' };
  if (cls === 'us-gov') return done('pd');
  if (cls === 'cc0' || cls === 'odbl') return done(cls, '1.0');
  return done(cls, cls === 'cc-by' || cls === 'cc-by-sa' || cls === 'ogl' ? ver : undefined);
}

/**
 * A row of schema/licence-statements.json: the exact text of a statement that was read, and the class that the
 * reader gave it, which may be one that nobody copies. `by` names the reader, a person or the model that acted as architect,
 * and `on` the day. A row without them gives nothing,
 * and `why` says what it waits for. `{ref}` in a text stands for the reference of one item, in the shape
 * that `ref` gives.
 */
export type Statement = { text: string; ref?: string; cls: string; version?: string; name?: string; by?: string; on?: string; why?: string; proposed?: string; seen?: Record<string, number> };
export const STATEMENTS_FILE = 'schema/licence-statements.json';
export const readStatements = (): Statement[] => (JSON.parse(readFileSync(join(ROOT, STATEMENTS_FILE), 'utf8')) as { statements: Statement[] }).statements;
const REVIEWED: readonly Statement[] = readStatements();

/**
 * The shapes that a slot may have, so that no word ever fits into one: letters in front only as a fixed prefix with its point
 * ("RM\."), then digits, groups of digits behind hyphens, and one letter at the end at most; or several such forms with "|".
 */
const FORM = '(?:[A-Z]{1,3}\\\\\\.)?\\[0-9\\]\\+(?:-\\[0-9\\]\\+)*(?:\\[A-Z\\]\\?)?';
const SHAPE = new RegExp(`^${FORM}(?:\\|${FORM})*$`);
const patterns = new Map<string, RegExp>();
/** True when the text of a row is this statement. The slots of one row take the same reference: a line speaks of one item. */
function says(row: Statement, s: string): boolean {
  if (!row.text.includes('{ref}')) return row.text === s;
  if (!row.ref || !SHAPE.test(row.ref)) return false;
  const key = `${row.ref}\n${row.text}`;
  let re = patterns.get(key);
  if (!re) {
    const [head, ...rest] = row.text.split('{ref}').map((x) => x.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
    patterns.set(key, re = new RegExp(`^${head}(${row.ref})${rest.join('\\1')}$`));
  }
  return re.test(s);
}

function reviewedStatement(s: string, list: readonly Statement[]): Licence | null {
  const row = list.find((r) => r.by && r.on && says(r, s));
  return row ? { ...done(row.cls, row.version), ...(row.name ? { name: row.name } : {}) } : null;
}

type ClassRow = { copy: boolean; attribution?: boolean; share_alike?: boolean };

/** The last year of print whose books count as public domain by the year alone (the rule of the harvest lists: "printed before 1931"). */
export const LAST_OPEN_YEAR = 1930;

type When = { y?: number; p?: string; note?: string };
/**
 * The latest possible year of print that a source record states, or undefined when the record leaves it open (decision D66):
 * no year, "or later", "about 1911" (a question mark of the catalogue), a precision other than a year, or a note of another kind.
 */
export function latestPrintYear(rec: { start?: When; end?: When }): number | undefined {
  const w = rec.end ?? rec.start;
  if (typeof w?.y !== 'number') return undefined;
  const two = (x: When): number[] => (/^the (?:catalogue|title page) gives (\d{4}) or (\d{4})$/.exec(x.note ?? '')?.slice(1) ?? []).map(Number);
  const known = two(w).length ? w.p === 'circa' || w.p === 'year' : w.p === 'year' && (w.note === undefined || w.note === 'or earlier');
  // The later year of a range decides, in whatever order the two stand.
  return known ? Math.max(w.y, ...two(w), ...(typeof rec.start?.y === 'number' ? [rec.start.y, ...two(rec.start)] : [])) : undefined;
}

/** True when the sentence says that the licence is not known or not sure. `l` is the plain form. */
const inDoubt = (l: string): boolean => UNKNOWN.test(l) || MAY_BE.test(l);
const isDoubt = (raw: string): boolean => !HIDDEN.test(raw) && inDoubt(plain(raw.trim()));

/** The class of a line of the harvest manifest, and how its sentence and its own class differ, for the report of the tool. */
export type LineLicence = Licence & { differs?: string };

/**
 * A line has a sentence (`license`) and mostly a class of the ground work (`license_class`). The rule (decision D75):
 * the sentence decides. When it is not open, by the grammar or by a signed row, the line is not open, whatever class the
 * line carries. Where only the class of the line forbids copying, that class stands; where both forbid it, the class of the
 * line; where both allow it, the stricter (the same licence before the credit, the credit before nothing), and the sentence
 * where they ask for the same. A line without any sentence keeps its class. `classes` is the list of schema/licences.json.
 * A doubt in the sentence ("status unknown", "public domain?") on a line of an open class is `read-only`, until a person settles it: the
 * two contradict each other. A sentence that nobody can read says nothing of the kind and is `unknown`. Neither is copied.
 * A sentence that is only the statement of a holder (`stated-pd`) is `pd` when `printed`, the latest possible year of print of the
 * record, confirms it (decision D54). Without a year it stays closed.
 */
export function lineLicence(line: { license?: string; license_class?: string }, classes: Record<string, ClassRow>, printed?: number): LineLicence {
  const read = normaliseLicence(line.license);
  const said = read.cls === 'stated-pd' && printed !== undefined && printed <= LAST_OPEN_YEAR ? done('pd') : read;
  const cls = line.license_class;
  if (cls === undefined || !Object.hasOwn(classes, cls) || cls === 'unknown') return said;
  const own: Licence = { cls, copy: classes[cls]!.copy };
  if (!line.license || /^[ \t\r\n]*$/.test(line.license)) return own;
  if (said.cls === cls) return said;
  if (said.cls === 'unknown' && !own.copy) return own;
  if (said.cls === 'unknown' && isDoubt(line.license)) return { ...done('read-only'), differs: `the sentence is in doubt and the line gives ${cls}: read-only stands until a person settles it` };
  const asks = (c: string): number => (classes[c]?.share_alike ? 2 : classes[c]?.attribution ? 1 : 0);
  const stands = said.copy ? (own.copy && asks(said.cls) >= asks(cls) ? said : own) : own.copy ? said : own;
  return { ...stands, differs: `the sentence gives ${said.cls} and the line ${cls}: ${stands.cls} stands` };
}
