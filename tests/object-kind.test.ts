import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { objectKind, type KindText } from '../tools/ingest/lib/object-kind.ts';

const cases: [string, KindText][] = [
  ['astrolabe', { name: 'Astrolabe' }],
  ['instrument', { name: 'Sundial' }],
  ['mask', { name: 'Mask' }],
  // The body of a person is human remains, whatever the source calls it; that of an animal is a sample.
  ['human-remains', { name: 'Mummy' }],
  ['human-remains', { name: 'Child mummy' }],
  ['sample', { name: 'Cat mummy' }],
  ['artefact', { title: 'Tab from Mummy Band', classification: 'Funerary Equipment' }],
  ['artefact', { title: 'Mummy Band', classification: 'Funerary Equipment' }],
  ['human-remains', { name: 'Human Skull' }],
  ['sample', { name: 'Animal skull' }],
  ['relief', { name: 'Relief fragment' }],
  ['statue', { title: 'Head of a king' }],
  ['statue', { name: 'Statue', title: 'Bust of a king' }],
  ['statue', { name: 'Arm from a statue' }],
  ['cosmetic-vessel', { name: 'Cosmetic spoon' }],
  ['cosmetic-vessel', { name: 'Kohl jar' }],
  ['stela', { name: 'Stela' }],
  ['stela', { name: 'Tombstone' }],
  // The first term of an object name says what the thing is; the terms after it describe it.
  ['amulet', { name: 'Amulet, hand' }],
  ['amulet', { name: 'Khamsa Amulet' }],
  ['amulet', { name: 'Khamsa' }],
  ['inlay', { name: 'Inlay, eye' }],
  ['jewellery', { name: 'Necklace' }],
  ['bead', { name: 'Bead' }],
  ['vessel', { name: 'Jar' }],
  ['vessel', { name: 'Miniature vase' }],
  ['vessel', { name: 'Ring stand' }],
  ['mould', { name: 'Bread mold' }],
  // The print of a seal is no seal.
  ['artefact', { name: 'Sealing' }],
  ['artefact', { name: 'Lead seal impression' }],
  ['seal', { name: 'Seal' }],
  ['coin', { name: 'Coin' }],
  ['coin', { name: 'Dirham' }],
  ['coin', { name: 'Dinar' }],
  ['textile', { name: 'Textile fragment' }],
  ['carpet', { name: 'Carpet' }],
  ['clothing', { name: 'Tunic' }],
  ['clothing', { name: 'Caftan' }],
  ['clothing', { name: 'Djellaba' }],
  ['model', { name: 'Model boat' }],
  ['lamp', { name: 'Lamp' }],
  ['tile', { name: 'Tile' }],
  ['tile', { name: 'Zellij panel' }],
  ['mosaic', { name: 'Mosaic' }],
  ['inlay', { name: 'Mosaic glass inlay' }],
  ['manuscript', { name: 'Manuscript' }],
  ['manuscript', { name: 'Qur’an' }],
  ['scroll', { name: 'Torah scroll' }],
  ['bookbinding', { name: 'Bookbinding' }],
  ['book', { name: 'Book' }],
  ['painting', { name: 'Facsimile', title: 'Facsimile painting' }],
  ['print', { classification: 'Prints' }],
  ['poster', { name: 'Poster' }],
  ['photograph', { name: 'Photograph' }],
  ['postcard', { name: 'Postcard' }],
  ['postcard', { name: 'Picture postcard' }],
  ['minbar', { name: 'Minbar' }],
  // A door is a thing of its own; a part of a doorway is a piece of a building.
  ['door', { name: 'Door' }],
  ['door', { name: 'Pair of doors' }],
  ['architectural-element', { name: 'Door jamb' }],
  ['architectural-element', { name: 'Doorway' }],
  // A gun is no blade, and a hand axe of the first people is no axe of war.
  ['firearm', { name: 'Flintlock gun' }],
  ['firearm', { name: 'Rifle' }],
  ['weapon', { name: 'Dagger' }],
  ['weapon', { name: 'Axe head' }],
  ['stone-tool', { name: 'Hand axe' }],
  ['stone-tool', { name: 'Biface' }],
  ['stone-tool', { name: 'Flint flake' }],
  ['tool', { name: 'Chisel' }],
  ['flag', { name: 'Flag' }],
  ['fossil', { name: 'Fossil' }],
  ['saddle', { name: 'Saddle' }],
  ['textile', { name: 'Saddle cloth' }],
  ['leatherwork', { name: 'Leatherwork' }],
  ['ceramic', { name: 'Potsherd' }],
  ['artefact', { name: 'Thing' }],
  ['artefact', {}],
  // Names that a review of the objects of the sister museum found classed wrongly. Each is a name of a museum, as written.
  // A bell krater is a wine bowl, and no bell.
  ['vessel', { name: 'bell krater' }],
  ['musical-instrument', { name: 'Bell' }],
  // The last word of a title names the thing (a museum that gives a title and a class only).
  ['jewellery', { title: 'Oyster-Shell Pendant', classification: 'Jewelry' }],
  ['amulet', { title: 'Food Model Amulets', classification: 'Amulets' }],
  ['amulet', { title: 'Food Model Amulet: Trussed Duck', classification: 'Amulets' }],
  ['sample', { name: 'Shell' }],
  ['metalwork', { title: 'Bronze Mount from a Chest: Head', classification: 'Metalwork' }],
  ['inlay', { name: 'Mount' }],
  // A gloss in brackets is no term.
  ['clothing', { name: 'roundels (circular panels); garment' }],
  ['textile', { name: 'roundels (circular panels); textile', classification: 'Textiles' }],
  ['woodwork', { name: 'Panel' }],
  // A term that names a part of the body makes the thing a piece of a statue; the terms after it say what is on it.
  ['statue', { name: 'Emperor torso, inscription', title: 'Torso of an emperor' }],
  ['statue', { name: 'Upper left arm and elbow, inscription' }],
  ['statue', { name: 'Rider, breast and shoulder, inscription' }],
  ['statue', { name: 'Forearm against support, inscription' }],
  ['inscription', { name: 'Inscribed fragment, dedication' }],
  ['inscription', { name: 'Epitaph' }],
  // Paper money: "Note" in a collection of coins and paper money is a banknote.
  ['banknote', { name: 'Legal Tender Note', title: '10 Dirhams', classification: 'Legal Tender Note' }],
  ['banknote', { name: 'note', title: '20 Dirhams, Morocco', classification: 'note', collection: 'Work and Industry: National Numismatic Collection' }],
  ['banknote', { name: 'Specimen note', title: 'Moroccan 100 Dirhams' }],
  ['coin', { name: 'Coin', title: '10 Dirhams', collection: 'Work and Industry: National Numismatic Collection' }],
  ['artefact', { name: 'Note', title: 'note' }],
  // Pipes for smoke and pipes for music.
  ['artefact', { name: 'Pipe', title: 'Burnt Clay Pipes 5', classification: 'Pipes (smoking equipment)' }],
  ['musical-instrument', { name: 'Pipe', title: 'Double Pipe (reed)', classification: 'Pipes (smoking equipment)' }],
  ['musical-instrument', { name: 'Panpipes', title: "Pan's-Pipes", classification: 'Panpipes' }],
];

for (const [want, text] of cases) {
  test(`kind ${want}: ${JSON.stringify(text)}`, () => assert.equal(objectKind(text), want));
}

test('every kind that the classifier can give is an object kind of the schema', () => {
  const kinds = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'schema', 'kinds.json'), 'utf8')).kinds.object;
  const source = readFileSync(join(import.meta.dirname, '..', 'tools', 'ingest', 'lib', 'object-kind.ts'), 'utf8');
  const named = [...source.matchAll(/\['([a-z-]+)',\s*\//g)].map((m) => m[1]);
  assert.ok(named.length > 30, 'the rules were not found in the source');
  for (const k of [...named, 'artefact', 'statue', 'amulet']) assert.ok(kinds[k], `"${k}" is not in schema/kinds.json`);
});

test('what stands after "with" does not name the thing', () => {
  assert.equal(objectKind({ name: 'Arch', title: 'Arch with Running Vines, Leaves, and Fruit' }), 'architectural-element');
  assert.equal(objectKind({ title: 'Bowl with a boat' }), 'vessel');
});
