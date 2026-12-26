// The locator map: one drawing of the land for the whole site, and a mark on it for each record.
// The drawing holds no boundary line, and a place lies where it lies on the ground (target T9).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { MAP_FILE, MAP_GROUP, MAP_H, MAP_KX, MAP_KY, MAP_W, mapXY, placeMapOf, spotOf } from '../site/lib/locator.ts';
import type { R, Store } from '../site/lib/store.ts';
import { mapWords, placeMap } from '../site/templates/locator.ts';
import { MAP_FRAME } from '../tools/ingest/lib/frame.ts';
import { ROOT } from '../tools/ingest/lib/paths.ts';

const tool = readFileSync(join(ROOT, 'tools', 'maps', 'build_locator.py'), 'utf8');
const drawing = readFileSync(join(ROOT, 'site', 'static', MAP_FILE.slice(1)), 'utf8');
const styles = readFileSync(join(ROOT, 'site', 'styles', 'placemap.css'), 'utf8');

test('the tool that draws and the page that marks use one frame and one scale', () => {
  const frame = /^WEST, EAST, SOUTH, NORTH = (-?[\d.]+), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)$/m.exec(tool);
  assert.ok(frame, 'the frame of tools/maps/build_locator.py');
  assert.deepEqual(frame.slice(1).map(Number), [MAP_FRAME.west, MAP_FRAME.east, MAP_FRAME.south, MAP_FRAME.north]);
  const scale = /^KX, KY = ([\d.]+), ([\d.]+)$/m.exec(tool);
  assert.ok(scale, 'the scale of tools/maps/build_locator.py');
  assert.deepEqual(scale.slice(1).map(Number), [MAP_KX, MAP_KY]);
  assert.match(drawing, new RegExp(`viewBox="0 0 ${MAP_W} ${MAP_H}"`));
  assert.match(drawing, new RegExp(`<g id="${MAP_GROUP}"`));
});

// Two known places in each direction. The ids and the positions were read from the stored Wikidata on
// 26 December 2026, by the English label: Tangier Q126148, Dakhla Q345204, Oujda Q193802, Fez Q80985.
const TANGIER: [number, number] = [35.76949, -5.80447];
const DAKHLA: [number, number] = [23.71667, -15.95];
const OUJDA: [number, number] = [34.68667, -1.91139];
const FEZ: [number, number] = [34.04333, -5.00333];

test('north is up and east is right: Tangier above Dakhla, Dakhla left of Fez, Fez left of Oujda', () => {
  const [tx, ty] = mapXY(...TANGIER), [dx, dy] = mapXY(...DAKHLA), [ox, oy] = mapXY(...OUJDA), [fx, fy] = mapXY(...FEZ);
  assert.ok(ty < fy && fy < dy, 'north to south: Tangier, Fez, Dakhla');
  assert.ok(dx < tx && tx < fx && fx < ox, 'west to east: Dakhla, Tangier, Fez, Oujda');
  assert.ok(oy > ty && oy < fy, 'Oujda lies between Tangier and Fez from north to south');
  for (const [x, y] of [[tx, ty], [dx, dy], [ox, oy], [fx, fy]]) assert.ok(x > 0 && x < MAP_W && y > 0 && y < MAP_H);
  // The corners of the frame are the corners of the drawing.
  assert.deepEqual(mapXY(MAP_FRAME.north, MAP_FRAME.west), [0, 0]);
  assert.deepEqual(mapXY(MAP_FRAME.south, MAP_FRAME.east), [MAP_W, MAP_H]);
});

test('the drawing holds no boundary line: the land is filled and not outlined, and only the rivers are lines', () => {
  const paths = [...drawing.matchAll(/<path ([^>]*)>/g)].map((m) => m[1]!);
  assert.equal(paths.length, 7, 'the land, four heights and two kinds of river');
  const stroked = paths.filter((p) => /\bstroke=/.test(p));
  assert.equal(stroked.length, 2);
  for (const p of stroked) {
    assert.match(p, /fill="none"/);
    assert.match(p, /stroke="var\(--pm-river,/);
  }
  for (const p of paths.filter((p) => !/\bstroke=/.test(p))) assert.match(p, /^fill="var\(--pm-(?:land|h[1-4]),#[0-9a-f]{6}\)" d="/);
  assert.doesNotMatch(drawing, /<(?:line|polyline|polygon|rect|circle|text|image|use)\b/);
  assert.ok(Buffer.byteLength(drawing) <= 40_000, `${Buffer.byteLength(drawing)} bytes`);
});

test('every colour of the map is a plain value in Limewash and in both sets of Night', () => {
  const used = new Set([...drawing.matchAll(/var\((--pm-[a-z0-9-]+)/g)].map((m) => m[1]!));
  assert.ok(used.size >= 6);
  const block = (selector: string): string => {
    const i = styles.indexOf(`${selector} {`);
    assert.ok(i >= 0, `placemap.css has a rule for ${selector.trim()}`);
    return styles.slice(i, styles.indexOf('}', i));
  };
  const lime = block('\n.pm');
  const device = block(':root:not([data-theme="light"]) .pm');
  const chosen = block(':root[data-theme="dark"] .pm');
  const value = (rule: string, name: string): string | undefined => new RegExp(`${name}: (#[0-9a-f]{6});`).exec(rule)?.[1];
  for (const name of [...used, '--pm-sea', '--pm-mark', '--pm-halo']) {
    assert.ok(value(lime, name), `${name} has a colour on Limewash`);
    assert.ok(value(device, name), `${name} has a colour on Night`);
    assert.equal(value(chosen, name), value(device, name), `${name} is the same in both sets of Night`);
    assert.notEqual(value(device, name), value(lime, name), `${name} differs between the themes`);
  }
  // A browser without light-dark() would lose the value, in both themes (the check `contrast` refuses it too).
  assert.doesNotMatch(styles.replace(/\/\*[\s\S]*?\*\//g, ''), /light-dark\(|@property/);
});

const rec = (id: string, kind: string, geo: [number, number] | undefined, more: Partial<R> = {}): R =>
  ({ id, cls: id.split('/')[0], kind, label: id, url: `/${id}/`, src: [], geo, ...more }) as unknown as R;
const fezPrefecture = rec('place/fez-prefecture', 'prefecture', [34.05, -4.98333], { label: 'Fez Prefecture', x: { prov: 'Q1479285' } });
const fez = rec('place/fez', 'city', FEZ, { label: 'Fez', x: { prov: 'Q1479285' } });
const laayouneProvince = rec('place/laayoune-province', 'province', [27.15654, -13.20359], { label: 'Laâyoune Province', x: { prov: 'Q631610' }, flags: ['western-sahara'] });
const laayoune = rec('place/laayoune', 'city', [27.15, -13.2], { label: 'Laayoune', x: { prov: 'Q631610' }, flags: ['western-sahara'] });
const paris = rec('place/paris', 'city', [48.85, 2.35]);
const all = [fezPrefecture, fez, laayouneProvince, laayoune, paris];
const store = { byClass: new Map([['place', all]]), byId: new Map(all.map((r) => [r.id, r])) } as unknown as Store;

test('a town is a dot in its province; a province is a ring; a point outside the frame has no map', () => {
  const town = spotOf(store, fez)!;
  assert.deepEqual([town.mark, town.unit?.id, town.division, town.notes], ['dot', 'place/fez-prefecture', false, []]);
  assert.deepEqual(town.at, mapXY(...FEZ));
  const unit = spotOf(store, fezPrefecture)!;
  assert.deepEqual([unit.mark, unit.unit, unit.notes], ['about', undefined, ['wide']]);
  assert.equal(spotOf(store, paris), null);
  assert.equal(spotOf(store, rec('place/x', 'town', undefined)), null);
  assert.equal(spotOf(store, rec('place/y', 'town', FEZ, { flags: ['doubtful-position'] })), null);
});

test('the words under the map say what the picture says', () => {
  assert.equal(mapWords(placeMapOf(store, fez)!), 'In Fez Prefecture.');
  assert.equal(mapWords(placeMapOf(store, fezPrefecture)!), 'About here. The ring marks one point of a wider area.');
  // On a page with the standing note, the unit is named as a unit of the administrative division.
  assert.equal(mapWords(placeMapOf(store, laayoune)!), 'In Laâyoune Province, a unit of Morocco’s administrative division.');
});

test('the figure names the shared drawing, adds one mark and no line of its own', () => {
  const html = String(placeMap(placeMapOf(store, fez)!));
  assert.match(html, new RegExp(`<use href="${MAP_FILE}#${MAP_GROUP}"/>`));
  assert.equal((html.match(/<circle /g) ?? []).length, 1);
  assert.doesNotMatch(html, /<(?:path|line|polyline|polygon)\b/);
  assert.match(html, /role="img" aria-label="Map of the land[^"]+In Fez Prefecture\."/);
  assert.match(html, /href="\/about\/licences\/#a-maps"/);
  assert.doesNotMatch(html, /style=/);
});
