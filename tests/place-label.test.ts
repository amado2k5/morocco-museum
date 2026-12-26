// The label of a place without the words that only say where it lies, and the frame of the maps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { framed, inFrame, MAP_FRAME, TERRITORY_NORTH } from '../tools/ingest/lib/frame.ts';
import { placeLabel, unitName } from '../tools/ingest/lib/place-label.ts';

const UNITS = ['Taza Province', 'Fès-Meknès'];

test('the name of the province or of the region after a comma or in brackets is taken away', () => {
  assert.deepEqual(placeLabel('Ait Ouallal, Meknès Prefecture', ['Meknès Prefecture', 'Fès-Meknès']), { label: 'Ait Ouallal', rule: 'comma' });
  assert.deepEqual(placeLabel('Tazarine (Taza)', UNITS), { label: 'Tazarine', rule: 'brackets' });
  assert.deepEqual(placeLabel('Ajdir Province de Taza', UNITS), { label: 'Ajdir', rule: 'province-de' });
  assert.deepEqual(placeLabel('Sidi Kacem (Morocco)', UNITS), { label: 'Sidi Kacem', rule: 'brackets' });
});

test('words after a comma or in brackets that name no unit of the place stay', () => {
  assert.deepEqual(placeLabel('Ribate El Kheir (Ahermoumou)', UNITS), { label: 'Ribate El Kheir (Ahermoumou)' });
  assert.deepEqual(placeLabel('Sidi Slimane, Echcharraa', UNITS), { label: 'Sidi Slimane, Echcharraa' });
  assert.deepEqual(placeLabel('Tazarine (Zagora)', UNITS), { label: 'Tazarine (Zagora)' });
});

test('a first word in capitals is written as a name; an acronym alone and a name in capitals stay', () => {
  assert.deepEqual(placeLabel('AIN Taoujdate', UNITS), { label: 'Ain Taoujdate', rule: 'capitals' });
  assert.deepEqual(placeLabel('ONCF', UNITS), { label: 'ONCF' });
  assert.deepEqual(placeLabel('TAZA', UNITS), { label: 'TAZA' });
});

test('a province keeps its word, without the brackets', () => {
  assert.deepEqual(placeLabel('Chichaoua (Province)', [], true), { label: 'Chichaoua Province', rule: 'unit-word' });
  assert.deepEqual(placeLabel('Sefrou Province', [], true), { label: 'Sefrou Province' });
  assert.equal(unitName('Sefrou Province'), 'Sefrou');
  assert.equal(unitName('Fez Prefecture'), 'Fez');
});

// Two known places in each direction (target T9). The ids and the positions were read from the stored Wikidata
// on 26 December 2026, by the English label: Tangier Q126148 is the northern one, Dakhla Q345204 the southern and
// western one, and Oujda Q193802 the eastern one.
const TANGIER: [number, number] = [35.76949, -5.80447];
const DAKHLA: [number, number] = [23.71667, -15.95];
const OUJDA: [number, number] = [34.68667, -1.91139];

test('the frame holds the north, the south, the west and the east of the map', () => {
  for (const [lat, lon] of [TANGIER, DAKHLA, OUJDA]) assert.equal(inFrame(lat, lon), true);
  assert.ok(TANGIER[0] > DAKHLA[0] && DAKHLA[1] < TANGIER[1] && TANGIER[1] < OUJDA[1]);
  assert.ok(MAP_FRAME.north > MAP_FRAME.south && MAP_FRAME.east > MAP_FRAME.west);
});

test('a position with latitude and longitude in the wrong order is found, in each direction', () => {
  for (const [lat, lon] of [TANGIER, DAKHLA, OUJDA]) {
    assert.deepEqual(framed([lat, lon]), { geo: [lat, lon] });
    assert.deepEqual(framed([lon, lat]), { why: 'swapped' });
  }
  assert.deepEqual(framed([48.85, 2.35]), { why: 'outside' });
  assert.deepEqual(framed(undefined), { why: 'none' });
});

test('the parallel of the standing note lies between Tarfaya and Laayoune', () => {
  // Tarfaya Q988654 (27.91333 north) and Laayoune Q47837 (27.15 north), read from the stored Wikidata by the label.
  assert.ok(27.91333 > TERRITORY_NORTH && TERRITORY_NORTH > 27.15);
  assert.equal(TERRITORY_NORTH.toFixed(4), '27.6667');
});
