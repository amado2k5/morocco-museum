// Reads what a holder says about the rights in a work, and maps it to a licence class of schema/licences.json.
//
// The order is the rule. What restricts is read first: no commercial use, no changes, all rights reserved, in copyright, fair
// use, a permission that is needed, a claim of copyright beside a CC0, a doubt ("unknown", "may be", "?"), and every form of
// "not": "not public domain", "not CC0", "hors domaine public". One such word
// wins over any open word beside it. Only a statement without one is read for an open licence. A statement that maps to no
// class is `unknown`, and unknown material is never copied. Statements in English and in French are read, the rights
// statements of rightsstatements.org and of Europeana, and the addresses of the licences.

/** `name`: the name of a licence that has its own beside the class. A record keeps it (`x.terms`). */
export type Licence = { cls: string; version?: string; name?: string; copy: boolean };

// The classes that schema/licences.json marks `copy: true`; tests/licence.test.ts holds the two together.
export const COPY: ReadonlySet<string> = new Set(['pd', 'cc0', 'cc-by', 'cc-by-sa', 'ogl', 'us-gov', 'odbl', 'official', 'open-attribution', 'copernicus-dem']);

/** Words of a holder that forbid the copying of a document, whatever else the sentence opens. tools/library/documents.py has the same words. */
export const FORBIDS_COPY = /forbids? (?:any |all )?(?:other )?(?:reproduction|copying)|without (?:the )?prior (?:written )?permission|not the documents?\b/;

/** The classes that nobody copies. A harvest list may give one of them in the place of a statement. */
const CLOSED: ReadonlySet<string> = new Set(['no-known-restrictions', 'stated-pd', 'morocco-pd', 'official-cite', 'read-only', 'link-only', 'nc', 'unknown', 'withdrawn']);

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
  + `|${OPENS}(?: sa)?(?: \\d\\.\\d)?(?: \\w+){0,2} (?:(?:does|do|did|is|are|was) not|doesn t|isn t|no longer|not (?:apply|applicable|valid|granted)|withdrawn|revoked|void|ne s applique|n est (?:pas|plus)|retiree?)\\b`);
/** Commercial use and a ban, a condition or an exception, in either order. */
const NO_TRADE = /\bcommercial(?:e|es|ly|s)?\b (?:\w+ ){0,4}?(?:prohibited|forbidden|not|excluded|restricted|reserved|requires?|interdite?s?|exclue?s?|reservee?s?|soumise?s?|payante?s?|proscrite?s?|pas)\b|\b(?:prohibit\w*|forbid\w*|interdi\w*|no|not|non|sans|without|hors|pas|sauf|except|excluding|excepte) (?:\w+ ){0,5}?commercial/;
/** A claim of copyright: the sign, "(c) 2020", "copyright 2019", "copyright by". */
const CLAIM = /©|\(c\) ?\w|\bcopyright (?:\d{4}|by|of)\b/;
/** A clause about the description of a work and not the work: "metadata CC0". */
const OF_METADATA = /\b(?:meta ?(?:data|donnees?)|catalog(?:ue|uing|ing)? (?:records?|data|entry)|notices?)\b/;
/** A word with letters of two alphabets: the reader does not see what the eye sees. */
const TWO_ALPHABETS = /[a-z][\u0370-\u052f]|[\u0370-\u052f][a-z]/;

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
export function normaliseLicence(raw: string | undefined | null): Licence {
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
  if (UNKNOWN.test(l) || MAY_BE.test(l)) return done('unknown');

  if (TWO_ALPHABETS.test(l)) return done('unknown');
  // A holder that knows of no right does not say that there is none: a class of its own, which nobody copies.
  if (noKnown) return done('no-known-restrictions');

  // 2. What is open. A clause about the description of the work opens the description only.
  const work = !OF_METADATA.test(l) ? l : l.split(/[,;]|\. |\.$/).filter((clause) => !OF_METADATA.test(clause)).join(';').trim();
  const lic = open(work, s);
  // Whoever claims a copyright may give a licence (CC BY). A CC0 or a public domain beside the claim is about something else.
  if (CLAIM.test(l) && (!lic.copy || lic.cls === 'pd' || lic.cls === 'cc0')) return done('read-only');
  return lic;
}

const done = (cls: string, version?: string): Licence => ({ cls, ...(version ? { version } : {}), copy: COPY.has(cls) });

/** The open licence that a statement names, or `unknown`. `l` has no word that restricts; `s` is the statement as it was written. */
function open(l: string, s: string): Licence {
  const rest = l.replace(FREE_OF_COPYRIGHT, ' pd-free ');
  // The open licence of the French state asks for the credit, as CC BY does.
  if (/licence ouverte/.test(l)) return { ...done('cc-by'), name: /licence ouverte(?:\s*(?:v|version)?\s*\d(?:\.\d)?)?/i.exec(s)?.[0].trim() ?? 'Licence Ouverte' };
  const ver = /(?<![\d.])([1-4]\.\d)(?!\d|\.\d)/.exec(l)?.[1];
  if (/\bodbl\b|open database licen[cs]e|opendatacommons\.org licenses odbl/.test(l)) return done('odbl', '1.0');
  if (/\bcc ?0\b|creative commons zero|public domain dedication|publicdomain zero/.test(l)) return done('cc0', '1.0');
  if (/\bcc ?by ?sa|\blicen[cs]es by sa\b|\b(?:attribution|paternite) share ?alike|\b(?:attribution|paternite) partage (?:dans les memes conditions|a l identique)/.test(l)) return done('cc-by-sa', ver);
  if (/\bcc ?by\b|\blicen[cs]es by\b|creative commons (?:attribution|paternite)\b|\b(?:attribution|paternite) \d/.test(l)) return done('cc-by', ver);
  if (/\bogl\b|open government licen[cs]e|open parliament licen[cs]e/.test(l)) return done('ogl', ver);
  if (/official document|excluded (?:from protection )?by moroccan law|treaty text/.test(l)) return done('official');
  // The height model has a licence of its own, with fixed words of credit.
  if (/copernicus (?:world)?dem/.test(l)) return done('copernicus-dem');
  if (/copernicus/.test(l)) return done('open-attribution');
  if (/public domain|publicdomain mark|domaine public|^pd(?=$|[,.;:]| \()|\bpdm\b|pd-free|\bgov work\b|\b(?:united states|us|federal) government work\b|^government work\b|\bpd (?:old|us|usgov|art|mark|self|author|user|ineligible|textlogo|shape|expired)\b/.test(rest)) return done('pd');
  return done('unknown');
}

/** The class of a line of the harvest manifest, and how its sentence and its own class differ, for the report of the tool. */
export type LineLicence = Licence & { differs?: string };

/**
 * A line has a sentence (`license`) and mostly a class of the ground work (`license_class`). The rule (decision D75):
 * a sentence that gives no class leaves the class of the line, when that is a class of the museum; where both give one and
 * only one forbids copying, that one stands; where both forbid copying, the class of the line; where both allow it, the
 * class of the sentence. `classes` is the list of schema/licences.json.
 */
export function lineLicence(line: { license?: string; license_class?: string }, classes: Record<string, { copy: boolean }>): LineLicence {
  const said = normaliseLicence(line.license);
  const cls = line.license_class;
  if (cls === undefined || !Object.hasOwn(classes, cls) || cls === 'unknown') return said;
  const own: Licence = { cls, copy: classes[cls]!.copy };
  if (said.cls === 'unknown') return own;
  if (said.cls === cls) return said;
  const stands = said.copy ? (own.copy ? said : own) : own.copy ? said : own;
  return { ...stands, differs: `the sentence gives ${said.cls} and the line ${cls}: ${stands.cls} stands` };
}
