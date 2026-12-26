// The check of positions (target T9): the frame, the order of latitude and longitude, and records on one point.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OFF_MAP, positionProblems, unitPositionProblems, type UnitPoints } from '../tools/check/positions.ts';

type Spot = Parameters<typeof positionProblems>[0][number];
const rec = (id: string, kind: string, geo: [number, number], more: Partial<Spot> = {}): Spot => ({ id, kind, geo, ...more }) as Spot;
// Positions of the stored Wikidata, read on 26 December 2026: Fez Q80985, Dakhla Q345204, Tangier Q126148, Oujda Q193802.
const FEZ: [number, number] = [34.04333, -5.00333];
const messages = (recs: Spot[]) => positionProblems(recs).map((p) => `${p.id}: ${p.message}`);

test('a position in the right order passes, in each direction of the map', () => {
  assert.deepEqual(messages([rec('place/fez', 'city', FEZ), rec('place/dakhla', 'city', [23.71667, -15.95]),
    rec('place/tangier', 'city', [35.76949, -5.80447]), rec('place/oujda', 'city', [34.68667, -1.91139])]), []);
});

test('longitude first is found, for a place and for a record of any other class', () => {
  for (const id of ['place/fez', 'holder/a-museum-in-fez', 'person/someone']) {
    const found = messages([rec(id, 'x', [FEZ[1], FEZ[0]])]);
    assert.equal(found.length, 1);
    assert.match(found[0]!, /latitude and longitude in the wrong order/);
  }
  for (const geo of [[-15.95, 23.71667], [-5.80447, 35.76949], [-1.91139, 34.68667]] as [number, number][]) {
    assert.match(messages([rec('place/x', 'city', geo)])[0]!, /wrong order/);
  }
});

test('a place outside the frame needs the flag, and the flag needs a place outside the frame', () => {
  const cordoba: [number, number] = [37.88, -4.77];
  assert.match(messages([rec('place/cordoba', 'city', cordoba)])[0]!, /outside the frame of the maps/);
  assert.deepEqual(messages([rec('place/cordoba', 'city', cordoba, { flags: [OFF_MAP] })]), []);
  assert.match(messages([rec('place/fez', 'city', FEZ, { flags: [OFF_MAP] })])[0]!, /lies inside the frame/);
  // A museum that keeps an object may stand anywhere.
  assert.deepEqual(messages([rec('holder/a-museum-in-new-york', 'museum', [40.78, -73.96])]), []);
  assert.match(messages([rec('place/x', 'city', [134.2, 7.1])])[0]!, /not a latitude and a longitude/);
});

test('three unrelated records on one point are a cluster; a place and what lies in it are not', () => {
  const stacked = [rec('place/a', 'mountain', FEZ), rec('monument/b', 'mosque', FEZ), rec('place/c', 'spring', FEZ)];
  assert.match(messages(stacked)[0]!, /3 records share the point 34\.0433,-5\.0033 and are not tied to each other: monument\/b, place\/a, place\/c/);
  const tied = [rec('place/a', 'city', FEZ), rec('monument/b', 'mosque', FEZ, { rel: [['located_in', 'place/a']] }), rec('place/c', 'quarter', FEZ, { rel: [['part_of', 'place/a']] })];
  assert.deepEqual(messages(tied), []);
  // Two monuments of one complex may share its point.
  assert.deepEqual(messages([rec('monument/a', 'madrasa', FEZ), rec('monument/b', 'fountain', FEZ)]), []);
});

test('two settlements are never on one identical point, unless one lies in the other', () => {
  assert.match(messages([rec('place/a', 'commune', FEZ), rec('place/b', 'village', FEZ)])[0]!, /2 records share the point/);
  assert.deepEqual(messages([rec('place/a', 'commune', FEZ), rec('place/b', 'village', FEZ, { rel: [['located_in', 'place/a']] })]), []);
  // A point 30 metres away is another point.
  assert.deepEqual(messages([rec('place/a', 'commune', FEZ), rec('place/b', 'village', [FEZ[0] + 0.0003, FEZ[1]])]), []);
});

test('the unit that holds the records of a point does not tie them to each other', () => {
  // The centre of a province, written on four of its villages by a tool: the very case of the rule.
  const inP = { rel: [['located_in', 'place/p']] as [string, string][] };
  const centre = [rec('place/p', 'province', FEZ), rec('place/v1', 'village', FEZ, inP), rec('place/v2', 'village', FEZ, inP),
    rec('place/v3', 'town', FEZ, inP), rec('place/v4', 'commune', FEZ, inP)];
  assert.match(messages(centre)[0]!, /^place\/v1: 4 records share the point 34\.0433,-5\.0033 and are not tied to each other \(the point is also that of place\/p, which holds them: a tool may have written its centre on each\): place\/v1, place\/v2, place\/v3, place\/v4$/);
  // Two parts of a city on the point of the city.
  const inC = { rel: [['located_in', 'place/c']] as [string, string][] };
  assert.match(messages([rec('place/c', 'city', FEZ), rec('place/a1', 'arrondissement', FEZ, inC), rec('place/a2', 'arrondissement', FEZ, inC)])[0]!, /2 records share the point/);
  // Three monuments of a city on the point of the city.
  assert.match(messages([rec('place/c', 'city', FEZ), rec('monument/m1', 'mosque', FEZ, inC), rec('monument/m2', 'gate', FEZ, inC), rec('monument/m3', 'madrasa', FEZ, inC)])[0]!, /3 records share the point/);
  // One record at the centre of the unit that holds it is in order: a city at the point of its prefecture.
  assert.deepEqual(messages([rec('place/p', 'prefecture', FEZ), rec('place/c', 'city', FEZ, { rel: [['located_in', 'place/p']] })]), []);
  // A chain is in order: a ksar in a village in a commune, each tied to the next.
  assert.deepEqual(messages([rec('place/k', 'ksar', FEZ, { rel: [['located_in', 'place/v']] }), rec('place/v', 'village', FEZ, { rel: [['located_in', 'place/c']] }), rec('place/c', 'commune', FEZ)]), []);
  // The seat of a rural commune in the town beside it.
  assert.deepEqual(messages([rec('place/t', 'town', FEZ), rec('place/r', 'commune', FEZ, { rel: [['seat_at', 'place/t']] })]), []);
});

// The units of the census and the places below them, with the cases of the fresh review of Set 4.
type Placed = Parameters<typeof unitPositionProblems>[0][number];
const at = (id: string, kind: string, geo: [number, number], more: Partial<Placed> = {}): Placed => ({ id: `place/${id}`, kind, label: id, geo, ...more });
// The seats and the points of the last fixture, as schema/unit-points.json holds them.
const known: UnitPoints = {};
const commune = (id: string, geo: [number, number], seat: [number, number], points?: [number, number][], more: Partial<Placed> = {}): Placed => {
  known[id] = { seat, ...(points ? { points } : {}) };
  return at(id, 'commune', geo, { ext: { hcp: id }, x: { commune: 'rural', prov: 'Q1' }, rel: [['located_in', 'place/p', {}]], ...more });
};
const unitMessages = (...recs: Placed[]) => unitPositionProblems(recs, known).map((p) => `${p.id}: ${p.message}`);

test('of several points of an entity the one nearest to the seat is taken', () => {
  // Beni Yakhlef: the first point lies 8.3 km from the seat, a later one 0.3 km.
  const seat: [number, number] = [33.6, -7.3], near: [number, number] = [33.6027, -7.3], far: [number, number] = [33.6746, -7.3];
  assert.deepEqual(unitMessages(commune('beni-yakhlef', near, seat, [far, near])), []);
  const found = unitMessages(commune('beni-yakhlef', far, seat, [far, near]));
  assert.equal(found.length, 1);
  assert.match(found[0]!, /lies 8\.3 km from the seat of the unit, and its source has another point, 33\.6027, -7\.3, that lies 0\.3 km from it/);
});

test('a commune lies near its seat, and not nearer to the seat of another commune', () => {
  const ksarSeat: [number, number] = [35.8445, -5.5589], majazSeat: [number, number] = [35.765771, -5.51819];
  const ksar = commune('ksar-es-seghir', ksarSeat, ksarSeat);
  assert.match(unitMessages(ksar, commune('ksar-el-majaz', [35.84278, -5.55861], majazSeat))[0]!, /place\/ksar-el-majaz: the point lies nearer to the seat of place\/ksar-es-seghir \(0\.2 km\) than to its own \(9\.3 km\)/);
  assert.deepEqual(unitMessages(ksar, commune('ksar-el-majaz', majazSeat, majazSeat)), []);
  assert.match(unitMessages(commune('oulad-khallouf', [34.7, -1.9], [32.0, -7.4]))[0]!, /more than 10 km is another place/);
});

test('a wide unit stands at its seat; without a known seat, near one of its communes', () => {
  // Aousserd Province: its entity has the point of its far corner, beside La Güera, which is one of its communes.
  const c = commune('la-guera', [20.83333, -17.09167], [20.83333, -17.09167]);
  const wide = (code: string, geo: [number, number]) => at('p', 'province', geo, { ext: { hcp: code }, x: { prov: 'Q1' } });
  known['12'] = { seat: [22.567, -14.312906] };
  assert.match(unitMessages(c, wide('12', [20.83306, -17.1]))[0]!, /place\/p: the province stands \d+\.\d km from its seat/);
  assert.deepEqual(unitMessages(c, wide('12', [22.567, -14.312906])), []);
  assert.deepEqual(unitMessages(c, wide('no-seat', [20.83306, -17.1])), []);
  assert.match(unitMessages(c, wide('no-seat', [23.7, -15.9]))[0]!, /\d+ km from the nearest of its communes/);
});

test('a place that is no unit is no second record of a unit', () => {
  const unit = commune('ouaouizeght', [32.1597, -6.3498], [32.1597, -6.3498], undefined, { label: 'Ouaouizeght', names: [{ t: 'واويزغت', lang: 'ar', s: 0 }] });
  const low = (label: string, ar: string, kind = 'settlement') => at('low', kind, [32.15861, -6.355], { label, names: [{ t: ar, lang: 'ar', s: 0 }], x: { prov: 'Q1' } });
  assert.match(unitMessages(unit, low('Ouaouizert', 'واويزغت')).join('\n'), /lies 0\.5 km from place\/ouaouizeght and has its name: one place has two records/);
  assert.deepEqual(unitMessages(unit, low('Bou Assel', 'بوعسل')), []);
  // An ancient city beside the commune of its name is another thing (Volubilis in Oualili).
  assert.deepEqual(unitMessages(unit, low('Ouaouizert', 'واويزغة', 'ancient-city')), []);
});

test('a place that is no unit lies near a commune of the province that it names', () => {
  const casablanca = commune('casablanca', [33.6, -7.62], [33.6, -7.62]);
  const hay = (geo?: [number, number]) => ({ ...at('hay-el-hassani', 'quarter', [0, 0], { x: { prov: 'Q1' } }), geo });
  assert.match(unitMessages(casablanca, hay([31.55, -8.73333]))[0]!, /lies \d+ km from the nearest commune of the province that the record names/);
  assert.deepEqual(unitMessages(casablanca, hay([33.57, -7.65])), []);
  assert.deepEqual(unitMessages(casablanca, hay()), []);
});

test('a commune whose seat the list of points does not hold is a problem', () => {
  const lost = { ...commune('c', [33, -7], [33, -7]), ext: { hcp: 'no-such-code' } };
  assert.match(unitMessages(lost)[0]!, /has no seat for the commune/);
});

test('a place with the words of a unit of its province is no second record, also without a position', () => {
  const units = [commune('hay-hassani', [33.57, -7.68], [33.57, -7.68], undefined, { label: 'Hay Hassani' }), commune('sahel', [33.3, -7.8], [33.3, -7.8], undefined, { label: "Sahel Oulad H'Riz" })];
  const low = (label: string, prov = 'Q1') => ({ ...at('low', 'quarter', [0, 0], { label, x: { prov } }), geo: undefined });
  assert.match(unitMessages(...units, low('Hay El Hassani'))[0]!, /has the words of place\/hay-hassani, a unit of the same province/);
  assert.match(unitMessages(...units, low('Oulad Hriz Sahel'))[0]!, /has the words of place\/sahel/);
  assert.deepEqual(unitMessages(...units, low('Hay El Hassani', 'Q2')), []);
});

test('a place lies near the commune that is said to hold it, and does not show the Arabic name of another unit', () => {
  const city = commune('errachidia', [31.93, -4.43], [31.93, -4.43], undefined, { label: 'Errachidia', names: [{ t: 'الرشيدية', lang: 'ar', s: 0 }] });
  const near = commune('rissani', [31.28, -4.27], [31.28, -4.27], undefined, { label: 'Rissani' });
  const low = (up: string, ar: string) => at('sijilmasa', 'archaeological-site', [31.28, -4.28], { label: 'Sijilmasa', names: [{ t: ar, lang: 'ar', s: 0 }], x: { prov: 'Q1' }, rel: [['located_in', up, {}]] });
  assert.match(unitMessages(city, near, low('place/errachidia', 'سجلماسة'))[0]!, /lies 7\d km from place\/errachidia, which is said to hold it/);
  assert.deepEqual(unitMessages(city, near, low('place/p', 'سجلماسة')), []);
  assert.match(unitMessages(city, near, low('place/p', 'الرشيدية'))[0]!, /is the name of place\/errachidia, a unit with another label/);
});

test('Volubilis shows its Arabic name, which is also that of the commune Oualili, by a row by hand; no other place does', () => {
  const oualili = commune('oualili', [34.05, -5.55], [34.05, -5.55], undefined, { label: 'Oualili', names: [{ t: 'وليلي', lang: 'ar', s: 0 }] });
  const low = (q: string) => at('low', 'ancient-city', [34.04, -5.56], { label: 'Volubilis', names: [{ t: 'وليلي', lang: 'ar', s: 0 }], x: { prov: 'Q1' }, ext: { wikidata: q } });
  assert.deepEqual(unitMessages(oualili, low('Q391215')), []);
  assert.match(unitMessages(oualili, low('Q1'))[0]!, /is the name of place\/oualili, a unit with another label/);
});
