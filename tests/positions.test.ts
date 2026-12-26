// The check of positions (target T9): the frame, the order of latitude and longitude, and records on one point.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OFF_MAP, positionProblems } from '../tools/check/positions.ts';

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
