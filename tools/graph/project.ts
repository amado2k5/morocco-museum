// The Neo4j projection of the museum's graph: what the records in `data/` look like as nodes and relationships.
// See docs/engineering/09-graph-service.md, 04-architecture.md, section 7, and decision D16.
//
//   record            -> (:Record:<Class> {id, cls, kind, label, key, imp, start, end, lat, lon, own, h})
//   edge of a record  -> (a)-[:<PREDICATE> {from, to, role, h}]->(b)
//
// Pure functions: no database, no network, no clock. The same `data/` always gives the same rows in the same order.
// Run it to see the counts: `node tools/graph/project.ts`.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foldLabel } from '../../workers/graph/src/fold.js';
import { allRecords } from '../ingest/lib/jsonl.ts';
import { ROOT } from '../ingest/lib/paths.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { load } from '../../site/lib/store.ts';

/** Raise this number when the shape of a row changes. Every hash changes, so the next sync writes every row again. */
export const PROJECTION_VERSION = 1;

/**
 * The limits of AuraDB Free, and the lower limits that the projection loads up to. Relationships run out before
 * nodes, so the projection is sized against them first; it stops at 85% of each limit (decision D16).
 * `--max-nodes` and `--max-rels` give other limits.
 *
 * Both limits cut nodes, from the end of the node order. A node that is loaded has every relationship to another
 * loaded node: no limit takes a single relationship away from a node that stays.
 */
export const FREE_TIER = { nodes: 200_000, rels: 400_000 } as const;
export const LOAD_LIMIT = { nodes: 170_000, rels: 340_000 } as const;

/** Classes that are never loaded. A source has a page; a media record has none. Neither is a graph question. */
export const NOT_LOADED = ['media', 'source'] as const;

/** The steps of the node order: important records first, villages and douars last (decision D16). */
export const NODE_STEPS = [
  'importance 1 and 2',
  'people, monuments, states, events, works, topics',
  'objects with a findspot or a named owner',
  'cities and communes',
  'the remaining objects',
  'villages and douars',
] as const;

/**
 * The class order inside the second step. The plan names the first six. The others are small classes that the plan
 * does not name; they are loaded here because the fixed questions need them (a holder ends a provenance chain, a
 * chapter and a land are the two addresses of every record, a road ties its stops, a door ties its places).
 */
export const CLASS_ORDER = [
  'person', 'monument', 'state', 'event', 'work', 'topic', 'period', 'land', 'route', 'holder', 'group', 'door', 'story',
] as const;

/**
 * The kinds of place in the step "cities and communes": the administrative tree above the village, the towns and
 * cities, ancient and modern, and the kinds of place that stand behind a door of the museum (schema/doors.json).
 * Every other kind of place (a village, a douar, a hamlet, a hill, a wadi) is in the last step, "villages and douars".
 */
export const UPPER_PLACE_KINDS = [
  'region', 'province', 'prefecture', 'commune', 'arrondissement', 'cercle', 'caidat', 'city', 'ancient-city', 'town',
  'medina', 'kasbah', 'mellah', 'ksar',
] as const;

/** An object with one of these edges "has a findspot or a named owner". */
export const PLACED_BY = ['found_at', 'held_by'] as const;
/** A place that is the target of one of these edges is loaded with the cities, so a provenance chain has its start. */
export const FINDSPOT_BY = ['found_at', 'made_in', 'minted_at'] as const;

/**
 * The groups of the predicate order: what ties two records together comes first. The order names the predicates
 * that the plan of the graph counts on. It does not decide what is loaded: a limit removes whole nodes with all
 * their relationships, whatever the predicate.
 */
export const REL_GROUPS: readonly { name: string; predicates: readonly string[] }[] = [
  { name: 'rule and succession', predicates: ['ruler_of', 'successor_of', 'follows', 'in_reign_of', 'under_state', 'capital_of', 'held_office'] },
  { name: 'family', predicates: ['child_of', 'spouse_of', 'sibling_of', 'relative_of'] },
  { name: 'found at and held by', predicates: ['found_at', 'held_by', 'made_in', 'minted_at', 'excavated_by'] },
  { name: 'built and commissioned', predicates: ['built', 'commissioned', 'commissioned_by', 'designed_by', 'founded_by', 'founder_of', 'patron_of', 'dedicated_to'] },
  { name: 'located in', predicates: ['located_in', 'part_of'] },
];
/**
 * The two predicates that give a record its land and its chapter. They are the most numerous, and they stand last
 * in the predicate order. They are loaded like every other relationship: with both their ends, or not at all.
 */
export const HUB_PREDICATES = ['in_period', 'in_land'] as const;

export type NodeProps = {
  id: string; cls: string; kind: string; label: string; key: string; imp: number;
  start?: number; end?: number; lat?: number; lon?: number; own?: string; h: string;
};
/** One node. `label` is the class label (`Person`); `props` is every property, the hash included. */
export type GraphNode = { id: string; label: string; props: NodeProps };
export type RelProps = { h: string; from?: number | string; to?: number | string; role?: string };
/** One relationship from `a` to `b`. `key` names it: start, type, end and hash. */
export type GraphRel = { key: string; a: string; b: string; type: string; props: RelProps };

export type Counts = Record<string, number>;
export type Report = {
  records: number;
  nodes: number;
  rels: number;
  nodesByClass: Counts;
  relsByType: Counts;
  left: {
    /** Records of a class that is never loaded, by class. */
    classNotLoaded: Counts;
    /** Records beyond the node limit, by class and by step. */
    nodeLimit: Counts;
    nodeLimitByStep: Counts;
    /**
     * Records that are under the node limit and are left out to keep the relationships under their limit, by class
     * and by step. They are the last records of the node order, and each goes with all its relationships.
     */
    nodeRelLimit: Counts;
    nodeRelLimitByStep: Counts;
    /** Edges with an end that is not loaded, by type. An edge to a record that a limit left out is counted here. */
    relEndNotLoaded: Counts;
    /**
     * Always empty. It counted single edges over the relationship limit. No edge between two loaded nodes is left
     * out now: the limit removes nodes (`nodeRelLimit`). The key stays for a reader of an older report.
     */
    relLimit: Counts;
    /** Edges that say the same thing twice (same ends, type and qualifiers), and edges from a record to itself. */
    relRepeated: number;
    relToSelf: number;
  };
  limits: { nodes: number; rels: number };
};
export type Projection = { nodes: GraphNode[]; rels: GraphRel[]; rev: string; report: Report };
export type ProjectOptions = { maxNodes?: number; maxRels?: number; predicates?: readonly string[] };

const sha = (text: string): string => createHash('sha256').update(text).digest('hex');
const bump = (counts: Counts, key: string, by = 1): void => { counts[key] = (counts[key] ?? 0) + by; };
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (counts: Counts): Counts => Object.fromEntries(Object.entries(counts).sort(([a], [b]) => byText(a, b)));

/** `person` gives `Person`. A class label is written into statement text, so only plain letters pass. */
export function classLabel(cls: string): string {
  if (!/^[a-z]+$/.test(cls)) throw new Error(`projection: "${cls}" cannot be a class label`);
  return cls[0].toUpperCase() + cls.slice(1);
}

/** `located_in` gives `LOCATED_IN`. A type is written into statement text, so only a plain predicate name passes. */
export function relType(predicate: string): string {
  if (!/^[a-z][a-z0-9_]*$/.test(predicate)) throw new Error(`projection: "${predicate}" cannot be a relationship type`);
  return predicate.toUpperCase();
}

/** The predicates of `schema/predicates.json`, in the order of the file. */
export function schemaPredicates(root: string = ROOT): string[] {
  const file = JSON.parse(readFileSync(join(root, 'schema', 'predicates.json'), 'utf8')) as { predicates: Record<string, unknown> };
  return Object.keys(file.predicates);
}

/**
 * The predicates that the projection knows, in a fixed order: the five groups of the plan, then every other
 * predicate in the order of the schema, then the two hub predicates. A record with another predicate stops the
 * projection. The order decides nothing about the load.
 */
export function predicateOrder(predicates: readonly string[]): string[] {
  const hubs = new Set<string>(HUB_PREDICATES);
  const grouped = REL_GROUPS.flatMap((g) => g.predicates);
  const first = new Set(grouped);
  const rest = predicates.filter((p) => !first.has(p) && !hubs.has(p));
  return [...grouped, ...rest, ...HUB_PREDICATES];
}

const year = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) ? v : undefined);
/** A qualifier `from` or `to`: a year, or a short text when the record gives one. */
const span = (v: unknown): number | string | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : undefined;

export function nodeOf(rec: Rec): GraphNode {
  const cls = rec.id.slice(0, rec.id.indexOf('/'));
  const label = classLabel(cls);
  const p: Omit<NodeProps, 'h'> = { id: rec.id, cls, kind: rec.kind, label: rec.label, key: foldLabel(rec.label), imp: rec.imp ?? 3 };
  const start = year(rec.start?.y);
  const end = year(rec.end?.y);
  if (start !== undefined) p.start = start;
  if (end !== undefined) p.end = end;
  if (Array.isArray(rec.geo) && rec.geo.length === 2 && rec.geo.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    p.lat = rec.geo[0];
    p.lon = rec.geo[1];
  }
  if (rec.own) p.own = rec.own;
  const h = sha(JSON.stringify([PROJECTION_VERSION, label, p.id, p.kind, p.label, p.key, p.imp, p.start ?? null, p.end ?? null,
    p.lat ?? null, p.lon ?? null, p.own ?? null])).slice(0, 12);
  return { id: rec.id, label, props: { ...p, h } };
}

export function relOf(a: string, predicate: string, b: string, qualifiers: Record<string, unknown> | undefined): GraphRel {
  const type = relType(predicate);
  const from = span(qualifiers?.from);
  const to = span(qualifiers?.to);
  const role = typeof qualifiers?.role === 'string' && qualifiers.role.trim() ? qualifiers.role.trim().slice(0, 80) : undefined;
  const h = sha(JSON.stringify([PROJECTION_VERSION, a, type, b, from ?? null, to ?? null, role ?? null])).slice(0, 12);
  const props: RelProps = { h };
  if (from !== undefined) props.from = from;
  if (to !== undefined) props.to = to;
  if (role !== undefined) props.role = role;
  return { key: `${a}|${type}|${b}|${h}`, a, b, type, props };
}

/** One hash for the whole projection. Two projections with the same rows have the same revision. */
export function revisionOf(nodes: readonly GraphNode[], rels: readonly GraphRel[]): string {
  const hash = createHash('sha256');
  hash.update(`v${PROJECTION_VERSION}\n`);
  for (const n of nodes) hash.update(`${n.id} ${n.props.h}\n`);
  for (const r of rels) hash.update(`${r.key}\n`);
  return hash.digest('hex').slice(0, 16);
}

type Draft = { node: GraphNode; step: number; classRank: number; edges: [string, string, Record<string, unknown> | undefined][] };

/**
 * Makes the projection of some records. Nodes are taken in the order of the Free-tier plan. The load holds the
 * largest number of nodes from the start of that order, at most `maxNodes`, whose relationships among themselves
 * are at most `maxRels`; it holds every one of those relationships. The report says what was left out. The output
 * is sorted: nodes by id, relationships by key.
 */
export function project(records: Iterable<Rec>, options: ProjectOptions = {}): Projection {
  const maxNodes = options.maxNodes ?? LOAD_LIMIT.nodes;
  const maxRels = options.maxRels ?? LOAD_LIMIT.rels;
  const known = new Set(predicateOrder(options.predicates ?? schemaPredicates()));
  const notLoaded = new Set<string>(NOT_LOADED);
  const upperPlaces = new Set<string>(UPPER_PLACE_KINDS);
  const placedBy = new Set<string>(PLACED_BY);
  const findspotBy = new Set<string>(FINDSPOT_BY);
  const classRanks = new Map<string, number>(CLASS_ORDER.map((c, i) => [c, i]));

  const report: Report = {
    records: 0, nodes: 0, rels: 0, nodesByClass: {}, relsByType: {},
    left: { classNotLoaded: {}, nodeLimit: {}, nodeLimitByStep: {}, nodeRelLimit: {}, nodeRelLimitByStep: {}, relEndNotLoaded: {}, relLimit: {}, relRepeated: 0, relToSelf: 0 },
    limits: { nodes: maxNodes, rels: maxRels },
  };

  // 1. Read every record once. Keep only what a row needs.
  const drafts: Draft[] = [];
  const alias = new Map<string, string>();
  const findspots = new Set<string>();
  const placed = new Set<string>();
  for (const rec of records) {
    report.records++;
    const cls = rec.id.slice(0, rec.id.indexOf('/'));
    if (notLoaded.has(cls)) { bump(report.left.classNotLoaded, cls); continue; }
    const edges: Draft['edges'] = [];
    for (const e of rec.rel ?? []) {
      if (!known.has(e[0])) throw new Error(`projection: ${rec.id} uses the predicate "${e[0]}", which is not in schema/predicates.json`);
      edges.push([e[0], e[1], e[2]]);
      if (cls === 'object' && placedBy.has(e[0])) placed.add(rec.id);
      if (findspotBy.has(e[0])) findspots.add(e[1]);
    }
    for (const former of rec.aliases ?? []) alias.set(former, rec.id);
    drafts.push({ node: nodeOf(rec), step: 0, classRank: classRanks.get(cls) ?? CLASS_ORDER.length, edges });
  }

  // 2. Put every node in its step and sort. The first `maxNodes` nodes of the order are the candidates.
  for (const d of drafts) {
    const { cls, kind, imp, id } = d.node.props;
    if (imp <= 2) d.step = 0;
    else if (cls === 'object') d.step = placed.has(id) ? 2 : 4;
    else if (cls === 'place') d.step = upperPlaces.has(kind) || findspots.has(id) ? 3 : 5;
    else d.step = 1;
  }
  drafts.sort((x, y) => x.step - y.step || (x.step === 1 ? x.classRank - y.classRank : 0) ||
    x.node.props.imp - y.node.props.imp || byText(x.node.id, y.node.id));
  const candidates = Math.min(drafts.length, Math.max(0, maxNodes));
  const position = new Map<string, number>();
  for (let i = 0; i < candidates; i++) position.set(drafts[i].node.id, i);

  // 3. Read the edges of the candidates. `at` is the position of the record that carries the edge. `far` is the
  // position of the later of its two ends: the relationship can be loaded when the nodes up to `far` are loaded.
  const toSelf: number[] = [];
  const noEnd: { at: number; type: string }[] = [];
  const repeated: { at: number; far: number; type: string }[] = [];
  const unique: { at: number; far: number; rel: GraphRel }[] = [];
  /** For each position, the number of unique relationships whose later end is there. */
  const endsAt = new Array<number>(candidates).fill(0);
  const seen = new Set<string>();
  for (let at = 0; at < candidates; at++) {
    const d = drafts[at];
    const a = d.node.id;
    for (const [predicate, target, qualifiers] of d.edges) {
      const b = alias.get(target) ?? target;
      const type = relType(predicate);
      if (b === a) { toSelf.push(at); continue; }
      const other = position.get(b);
      if (other === undefined) { noEnd.push({ at, type }); continue; }
      const rel = relOf(a, predicate, b, qualifiers);
      const far = Math.max(at, other);
      if (seen.has(rel.key)) { repeated.push({ at, far, type }); continue; }
      seen.add(rel.key);
      unique.push({ at, far, rel });
      endsAt[far]++;
    }
  }

  // 4. The cut. `keep` is the largest number of nodes, counted from the start of the order and not above the node
  // limit, whose relationships among themselves are not above the relationship limit. Those nodes are loaded with
  // all those relationships. So a limit removes whole nodes, the last of the order first, and a node that stays
  // keeps every relationship to another node that stays.
  let keep = 0;
  for (let within = 0; keep < candidates && within + endsAt[keep] <= maxRels; keep++) within += endsAt[keep];
  for (const [i, d] of drafts.entries()) {
    if (i < keep) continue;
    const overNodes = i >= candidates;
    bump(overNodes ? report.left.nodeLimit : report.left.nodeRelLimit, d.node.props.cls);
    bump(overNodes ? report.left.nodeLimitByStep : report.left.nodeRelLimitByStep, NODE_STEPS[d.step]);
  }
  const loaded = drafts.slice(0, keep);

  // 5. What the loaded nodes carry. An edge is counted when the record that carries it is loaded.
  for (const at of toSelf) if (at < keep) report.left.relToSelf++;
  for (const e of noEnd) if (e.at < keep) bump(report.left.relEndNotLoaded, e.type);
  for (const e of repeated) {
    if (e.far < keep) report.left.relRepeated++;
    else if (e.at < keep) bump(report.left.relEndNotLoaded, e.type);
  }
  const kept: GraphRel[] = [];
  for (const e of unique) {
    if (e.far < keep) kept.push(e.rel);
    else if (e.at < keep) bump(report.left.relEndNotLoaded, e.rel.type);
  }

  const nodes = loaded.map((d) => d.node).sort((x, y) => byText(x.id, y.id));
  const rels = kept.sort((x, y) => byText(x.key, y.key));
  for (const n of nodes) bump(report.nodesByClass, n.props.cls);
  for (const r of rels) bump(report.relsByType, r.type);
  report.nodes = nodes.length;
  report.rels = rels.length;
  report.nodesByClass = sorted(report.nodesByClass);
  report.relsByType = sorted(report.relsByType);
  for (const k of ['classNotLoaded', 'nodeLimit', 'nodeLimitByStep', 'nodeRelLimit', 'nodeRelLimitByStep', 'relEndNotLoaded'] as const) report.left[k] = sorted(report.left[k]);
  return { nodes, rels, rev: revisionOf(nodes, rels), report };
}

/** The projection of the records in git. A record below the floor of a page is no node (site/lib/floor.ts, decision D77). */
export function projectData(options: ProjectOptions = {}): Projection {
  const below = new Set([...load().byId.values()].filter((r) => r.below).map((r) => r.id));
  return project(withPage(allRecords(), below), options);
}

/** The nodes that the plan counts from the records: every record that was read, without those that the report names as left out. */
export function plannedNodes(r: Report): number {
  return r.records - total(r.left.classNotLoaded) - total(r.left.nodeLimit) - total(r.left.nodeRelLimit);
}

/** The records in the files of this checkout. */
export function recordsOnDisk(): number {
  let n = 0;
  for (const _ of allRecords()) n++;
  return n;
}

/** The records that the commit holds, counted by git and not in the files: a checkout that lost some has fewer. */
export function recordsInCommit(root = ROOT): number {
  const lines = execFileSync('git', ['grep', '-c', '^{', 'HEAD', '--', ':(glob)data/[a-z]*/*.jsonl'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  return lines.trim().split('\n').reduce((n, line) => n + Number(line.slice(line.lastIndexOf(':') + 1)), 0);
}

function* withPage(records: Iterable<Rec>, below: ReadonlySet<string>): Generator<Rec> {
  for (const r of records) if (!below.has(r.id)) yield r;
}

const total = (counts: Counts): number => Object.values(counts).reduce((a, b) => a + b, 0);
const list = (counts: Counts): string => Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';

/** The report as plain lines: counts only, no record text. */
export function reportLines(p: Projection): string[] {
  const r = p.report;
  const share = (n: number, max: number): string => `${((n / max) * 100).toFixed(1)}%`;
  return [
    `records read: ${r.records}`,
    `nodes: ${r.nodes} (load limit ${r.limits.nodes}; ${share(r.nodes, FREE_TIER.nodes)} of the Free limit of ${FREE_TIER.nodes})`,
    `relationships: ${r.rels} (load limit ${r.limits.rels}; ${share(r.rels, FREE_TIER.rels)} of the Free limit of ${FREE_TIER.rels})`,
    `revision: ${p.rev}`,
    `nodes by class: ${list(r.nodesByClass)}`,
    `relationships by type: ${list(r.relsByType)}`,
    `left out, class not loaded: ${total(r.left.classNotLoaded)} (${list(r.left.classNotLoaded)})`,
    `left out, over the node limit: ${total(r.left.nodeLimit)} (${list(r.left.nodeLimit)})`,
    `left out, over the node limit, by step: ${list(r.left.nodeLimitByStep)}`,
    `left out with all their relationships, to stay under the relationship limit: ${total(r.left.nodeRelLimit)} records (${list(r.left.nodeRelLimit)})`,
    `left out to stay under the relationship limit, by step: ${list(r.left.nodeRelLimitByStep)}`,
    `left out, an end of the edge is not loaded: ${total(r.left.relEndNotLoaded)} (${list(r.left.relEndNotLoaded)})`,
    `left out, single edges between two loaded records: ${total(r.left.relLimit)} (a limit never removes one)`,
    `left out, edge written twice: ${r.left.relRepeated}; edge to the record itself: ${r.left.relToSelf}`,
  ];
}

/** Reads `--name value` as a whole number that is not negative. */
export function numberArg(argv: readonly string[], name: string): number | undefined {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const text = argv[i + 1] ?? '';
  if (!/^\d{1,9}$/.test(text)) throw new Error(`--${name} needs a whole number, got "${text}"`);
  return Number(text);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const p = projectData({ maxNodes: numberArg(argv, 'max-nodes'), maxRels: numberArg(argv, 'max-rels') });
  if (argv.includes('--json')) console.log(JSON.stringify({ rev: p.rev, ...p.report }, null, 1));
  else for (const line of reportLines(p)) console.log(line);
}
