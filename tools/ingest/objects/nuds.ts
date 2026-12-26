// Reads a NUDS document: the description of one coin in the Numismatic Description Schema, as the American
// Numismatic Society stores it. The reader is small and takes only what the museum uses. It holds no rule of
// this museum: it gives the statements of the source, each as the source writes it.
//
// The stored documents write some elements with a prefix and some without (`<typeDesc>` and `<nuds:typeDesc>`),
// so an element is found by its name without the prefix. An attribute keeps its whole name (`xlink:href`).
import { entities } from '../lib/jsonl.ts';

export type XmlNode = {
  /** The name of the element without its prefix: `nuds:typeDesc` is `typeDesc`. */
  name: string;
  attrs: Record<string, string>;
  kids: XmlNode[];
  /** The text that stands directly in the element, without the text of its children. */
  text: string;
};

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
const ATTR = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const local = (name: string) => name.slice(name.indexOf(':') + 1);
const squeeze = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The tree of an XML text. Throws when a tag is not closed or closes another element. */
export function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: '', attrs: {}, kids: [], text: '' };
  const open: { node: XmlNode; tag: string }[] = [{ node: root, tag: '' }];
  let at = 0;
  for (const m of xml.matchAll(TOKEN)) {
    if (m.index !== at) throw new Error(`XML: cannot read "${xml.slice(at, at + 40)}"`);
    at = m.index + m[0].length;
    const top = open[open.length - 1]!;
    if (m[1] !== undefined) top.node.text += m[1];
    else if (m[2] !== undefined) {
      if (open.length < 2 || top.tag !== m[2]) throw new Error(`XML: </${m[2]}> closes <${top.tag}>`);
      open.pop();
    } else if (m[3] !== undefined) {
      const node: XmlNode = { name: local(m[3]), attrs: {}, kids: [], text: '' };
      for (const a of (m[4] ?? '').matchAll(ATTR)) node.attrs[a[1]!] = entities(a[2] ?? a[3] ?? '');
      top.node.kids.push(node);
      if (!m[5]) open.push({ node, tag: m[3] });
    } else if (m[6] !== undefined) top.node.text += entities(m[6]);
  }
  if (at !== xml.length) throw new Error(`XML: cannot read "${xml.slice(at, at + 40)}"`);
  if (open.length !== 1) throw new Error(`XML: <${open[open.length - 1]!.tag}> is not closed`);
  if (root.kids.length !== 1) throw new Error('XML: the document must have one root element');
  const walk = (n: XmlNode) => { n.text = squeeze(n.text); n.kids.forEach(walk); };
  walk(root.kids[0]!);
  return root.kids[0]!;
}

/** The children of a node with this name. */
export const kidsOf = (n: XmlNode | undefined, name: string): XmlNode[] => (n?.kids ?? []).filter((k) => k.name === name);
/** The first element at the end of a path of names, or undefined. */
export function at(n: XmlNode | undefined, ...path: string[]): XmlNode | undefined {
  let cur = n;
  for (const name of path) cur = kidsOf(cur, name)[0];
  return cur;
}
/** Every element with this name below a node, at any depth, in the order of the document. */
export function every(n: XmlNode | undefined, name: string): XmlNode[] {
  const out: XmlNode[] = [];
  const walk = (x: XmlNode) => { for (const k of x.kids) { if (k.name === name) out.push(k); walk(k); } };
  if (n) walk(n);
  return out;
}
/** The text of an element with the text of everything below it. */
export function wholeText(n: XmlNode | undefined): string {
  if (!n) return '';
  return squeeze([n.text, ...n.kids.map(wholeText)].join(' '));
}

/** The address with which the source marks a value as uncertain: on an element (`certainty`) or in the place of a link. */
export const UNCERTAIN = 'http://nomisma.org/id/uncertain_value';

/** A name with the link, the role and the doubt that the source gives to it. */
export type Named = { name: string; uri?: string; role?: string; uncertain?: true };
export type Measure = { v: number; u?: string };
/** One text of a legend. `type` is the word of the source: edition, transliteration or translation. */
export type Legend = { side: 'obverse' | 'reverse'; type: string; t: string };
export type Statement = { text: string; url?: string };

export type Nuds = {
  recordId?: string;
  title?: string;
  /** The language that the title declares (`xml:lang`). */
  lang?: string;
  objectType?: string;
  denomination?: string;
  material?: string;
  shape?: string;
  /** The years of the source (`standardDate`). A single date gives the same year twice. */
  from?: number;
  to?: number;
  /** What the object itself says about its date, and the calendar that the source names for it. */
  dateOnObject?: { text: string; calendar?: string };
  /** `authority/persname`: the ruler or the person in whose name the coin was struck. */
  persons: Named[];
  /** `authority/corpname`: the state, the issuer, the maker. */
  bodies: Named[];
  /** `geographic/geogname`: regions and the place of production. */
  places: Named[];
  legends: Legend[];
  weight?: Measure;
  diameter?: Measure;
  /** A coin that is not round has lengths in the place of a diameter. */
  lengths: Measure[];
  /** The die axis, as the source writes it: a number of the clock face. */
  axis?: number;
  accession?: string;
  references: string[];
  /** Former collections, in the words of the source. */
  provenance: string[];
  collection?: Named;
  rights: { holder?: string; data?: Statement; images?: Statement; rights?: Statement };
  /** The picture files of the source, by side: the full file (`archive`). */
  images: { side: string; url: string }[];
};

const named = (n: XmlNode): Named | undefined => {
  if (!n.text) return undefined;
  const uri = n.attrs['xlink:href'];
  return {
    name: n.text, ...(uri ? { uri } : {}), ...(n.attrs['xlink:role'] ? { role: n.attrs['xlink:role'] } : {}),
    ...(n.attrs.certainty === UNCERTAIN ? { uncertain: true as const } : {}),
  };
};
const statement = (n: XmlNode | undefined): Statement | undefined =>
  (n?.text ? { text: n.text, ...(n.attrs['xlink:href'] ? { url: n.attrs['xlink:href'] } : {}) } : undefined);
const measure = (n: XmlNode | undefined): Measure | undefined => {
  if (!n || !/^\d+(?:\.\d+)?$/.test(n.text)) return undefined;
  return { v: Number(n.text), ...(n.attrs.units ? { u: n.attrs.units } : {}) };
};
/** The year of a `standardDate`: "1244", "-0027", "1943-08-01". There is no year 0. */
export function standardYear(text: string | undefined): number | undefined {
  const m = /^(-?)(\d{1,4})(?:-\d\d(?:-\d\d)?)?$/.exec((text ?? '').trim());
  const y = m ? Number(m[2]) : 0;
  return m && y !== 0 ? (m[1] ? -y : y) : undefined;
}

/** The statements of one NUDS document. */
export function readNuds(xml: string): Nuds {
  const root = parseXml(xml);
  if (root.name !== 'nuds') throw new Error(`NUDS: the root element is <${root.name}>`);
  const control = at(root, 'control');
  const desc = at(root, 'descMeta');
  const type = at(desc, 'typeDesc');
  const phys = at(desc, 'physDesc');
  const admin = at(desc, 'adminDesc');
  const title = at(desc, 'title');

  const range = at(type, 'dateRange');
  const single = standardYear(at(type, 'date')?.attrs.standardDate);
  const from = range ? standardYear(at(range, 'fromDate')?.attrs.standardDate) : single;
  const to = range ? standardYear(at(range, 'toDate')?.attrs.standardDate) : single;
  const onObject = at(type, 'dateOnObject');
  const onText = wholeText(onObject);

  const legends: Legend[] = [];
  for (const side of ['obverse', 'reverse'] as const) {
    const legend = at(type, side, 'legend');
    if (!legend) continue;
    const parts = kidsOf(legend, 'div');
    // A legend without parts is one text: the letters on the coin.
    if (!parts.length && legend.text) legends.push({ side, type: 'edition', t: legend.text });
    for (const p of parts) {
      const t = wholeText(p);
      if (t) legends.push({ side, type: p.attrs.type || 'edition', t });
    }
  }

  const rights = at(control, 'rightsStmt');
  const licence = (what: string) => statement(kidsOf(rights, 'license').find((l) => l.attrs.for === what));
  const images: Nuds['images'] = [];
  for (const group of every(at(root, 'digRep'), 'fileGrp')) {
    const file = kidsOf(group, 'file').find((f) => f.attrs.USE === 'archive');
    const url = at(file, 'FLocat')?.attrs['xlink:href'];
    if (group.attrs.USE && url) images.push({ side: group.attrs.USE, url });
  }
  const axis = at(phys, 'axis')?.text;
  const set = at(phys, 'measurementsSet');
  const collection = at(admin, 'collection');
  const out: Nuds = {
    recordId: at(control, 'recordId')?.text || undefined,
    title: title?.text || undefined,
    lang: title?.attrs['xml:lang'] || undefined,
    objectType: at(type, 'objectType')?.text || undefined,
    denomination: at(type, 'denomination')?.text || undefined,
    material: at(type, 'material')?.text || undefined,
    shape: at(type, 'shape')?.text || undefined,
    from, to,
    dateOnObject: onText ? { text: onText, ...(onObject!.attrs.calendar ? { calendar: onObject!.attrs.calendar } : {}) } : undefined,
    persons: kidsOf(at(type, 'authority'), 'persname').map(named).filter((x): x is Named => !!x),
    bodies: kidsOf(at(type, 'authority'), 'corpname').map(named).filter((x): x is Named => !!x),
    places: kidsOf(at(type, 'geographic'), 'geogname').map(named).filter((x): x is Named => !!x),
    legends,
    weight: measure(at(set, 'weight')),
    diameter: measure(at(set, 'diameter')),
    lengths: kidsOf(set, 'length').map(measure).filter((x): x is Measure => !!x),
    axis: axis && /^\d{1,2}$/.test(axis) ? Number(axis) : undefined,
    accession: at(admin, 'identifier')?.text || undefined,
    references: kidsOf(at(desc, 'refDesc'), 'reference').map(wholeText).filter(Boolean),
    provenance: every(at(admin, 'provenance'), 'previousColl').map((n) => n.text).filter(Boolean),
    collection: collection ? named(collection) : undefined,
    rights: { holder: at(rights, 'copyrightHolder')?.text || undefined, data: licence('data'), images: licence('images'), rights: statement(at(rights, 'rights')) },
    images,
  };
  // A value that the source does not give is absent, so that two readings of one document are equal.
  for (const k of Object.keys(out) as (keyof Nuds)[]) if (out[k] === undefined) delete out[k];
  for (const k of Object.keys(out.rights) as (keyof Nuds['rights'])[]) if (out.rights[k] === undefined) delete out.rights[k];
  return out;
}
