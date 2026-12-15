// The Dino Models Lab: every listed model is there, opens, and has its clips (the shared 22, or 21 for a plant eater,
// which has no Stalk); the ones that do not are named here, so a change to any of them announces itself.
// (Loading in three.js itself, with the meshopt decoder, is checked by the rig: SM/rigs/dino-models/measure.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { KINDS, GROUPS, SHARED_CLIPS, CLIP_NAMES, SWIM_CLIPS, allModels } from '../kinds.js';

const here = (p) => new URL('../' + p, import.meta.url);
const INFO = JSON.parse(readFileSync(here('models.json'), 'utf8'));
function glb(file) {
  const b = readFileSync(here(INFO[file].where + file + '.glb')), n = b.readUInt32LE(12);
  assert.equal(b.subarray(0, 4).toString(), 'glTF', file + ' is not a GLB');
  return { j: JSON.parse(b.subarray(20, 20 + n).toString()), bytes: b.length };
}

// the models that do not have the full shared set, and why (all others have 22, or 21 with no Stalk)
const SHORT = {
  Utahraptor: 11,                // rigged before the 11 extra clips (round six) and not re-made since
  Pteranodon2: 8, 'Quetzalcoatlus-Flying': 8, ArchaeopteryxFlying: 9, ArchaeopteryxStanding: 5,   // the flyers' own clips
  Meganeura_fly: 4,              // the insect flyer's clips
  // older versions, kept to compare
  Allosaurus_tripoA: 11, Spinosaurus_tripoA: 11, Velociraptor_tripoA: 11, Dilophosaurus_nojaw: 11, Dilophosaurus_scriptjaw: 11,
  Oviraptor_armsup: 11, Oviraptor_v1: 11, Therizinosaurus_auto: 11, Gallimimus_v1: 2, Parasaurolophus_v1: 2, Pteranodon: 4, Pteranodon_v1: 4,
};

test('every listed model is in models.json, is a GLB, and has the clips models.json says', () => {
  const files = new Set(allModels().map((m) => m.file));
  assert.deepEqual([...files].sort(), Object.keys(INFO).sort());
  for (const f of files) {
    const { j, bytes } = glb(f);
    assert.equal(bytes, INFO[f].bytes, f + ' size');
    assert.deepEqual((j.animations || []).map((a) => a.name), INFO[f].clips.map((c) => c[0]), f + ' clips');
    let tris = 0; for (const m of j.meshes) for (const p of m.primitives) tris += (p.indices != null ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3;
    assert.equal(tris, INFO[f].tris, f + ' triangles');
    assert.ok(INFO[f].box && INFO[f].box.length === 6, f + ' has its measured box');
    if (INFO[f].where === 'models/') assert.ok((j.extensionsRequired || []).includes('EXT_meshopt_compression'), f + ' shrunk with meshopt');
  }
  assert.ok(existsSync(here('meshopt_decoder.module.js')), 'the meshopt decoder is kept with the page');
});

test('every model has the shared clips (22; a plant eater 21, no Stalk), except the ones named', () => {
  const short = {}, swim = new Set(allModels().filter((m) => m.swim).map((m) => m.file));
  for (const f of Object.keys(INFO)) {
    if (swim.has(f)) continue;   // (the swimmers have their own clips: the next test)
    const names = INFO[f].clips.map((c) => c[0]), missing = SHARED_CLIPS.filter((c) => !names.includes(c));
    if (missing.length === 0) continue;
    if (missing.length === 1 && missing[0] === 'Stalk') { assert.equal(names.length, 21, f); continue; }
    short[f] = names.length;
  }
  assert.deepEqual(short, SHORT);
  for (const f of Object.keys(INFO)) for (const [n, t] of INFO[f].clips) { assert.ok(CLIP_NAMES[n], f + ': clip ' + n + ' has a plain name'); assert.ok(t > 0, f + ' ' + n + ' has a length'); }
});

test('the swimmers have their own clips (the shark no Surface), their body depth, and where their clips take them', () => {
  const sw = allModels().filter((m) => m.swim);
  assert.equal(sw.length, 4);
  for (const m of sw) {
    // (round thirteen: the giant turtle has two clips for the sand too, Crawl and Dig)
    const I = INFO[m.file], names = I.clips.map((c) => c[0]), want = SWIM_CLIPS.filter((c) => !(m.file === 'Cretoxyrhina' && c === 'Surface')).concat(m.file === 'Archelon' ? ['Crawl', 'Dig'] : []);
    assert.deepEqual([...names].sort(), [...want].sort(), m.file + ' clips');
    assert.ok(I.swim && I.swim.depth > 0.05 && I.swim.depth < 0.5, m.file + ' body depth measured');
    assert.ok(I.swim.water > I.box[4] * 0.5 && I.swim.sink > 0, m.file + ' water line and sinking depth');
  }
});

test('every dinosaur and prehistoric animal, no pets or today\'s animals; each kind a picture, a size and a group', () => {
  const pets = /cat$|Beagle|Bison|BorderCollie|BostonTerrier|Chihuahua|Corgi|Dachshund|Fox|FrenchBulldog|Frog|GermanShepherd|Goat|GrizzlyBear|Husky|Labrador|Lizard|Moose|Rabbit|Rottweiler|ScottishTerrier/i;
  for (const f of Object.keys(INFO)) assert.ok(!pets.test(f), f + ' is not a dinosaur');
  const ids = new Set();
  for (const k of KINDS) {
    assert.ok(!ids.has(k.id), 'one ' + k.id); ids.add(k.id);
    assert.ok(GROUPS.some((g) => g[0] === k.group), k.id + ' group');
    assert.ok(k.size[0] > 0 && ['len', 'span', 'tall'].includes(k.size[1]), k.id + ' size');
    assert.ok(existsSync(here('tiles/' + k.id + '.jpg')), k.id + ' has its gallery picture');
  }
  for (const want of ['Pteranodon', 'Quetzalcoatlus', 'Meganeura', 'Microraptor', 'Repenomamus', 'Mammal', 'Tyrannosaurus', 'Brachiosaurus', 'TrexBaby']) assert.ok(ids.has(want), want);
  assert.equal(KINDS.filter((k) => k.group === 'baby').length, 12);
});

test('the Dino Lab\'s models are used where they are the same file; the rest are shrunk; the total stays sensible', () => {
  let total = 0, ownBytes = 0;
  for (const [f, I] of Object.entries(INFO)) {
    total += I.bytes;
    if (I.where === '../dino/models/') assert.ok(existsSync(new URL('../../dino/models/' + f + '.glb', import.meta.url)), f);
    else { assert.equal(I.where, 'models/'); assert.ok(I.bytes < I.orig * 0.6, f + ' shrunk'); ownBytes += I.bytes; }
  }
  assert.equal(Object.values(INFO).filter((I) => I.where === '../dino/models/').length, 16);
  assert.ok(total < 60e6, 'all models together under 60 MB: ' + (total / 1e6).toFixed(1));
  assert.ok(ownBytes < 30e6, 'this lab\'s own models under 30 MB: ' + (ownBytes / 1e6).toFixed(1));
});

test('the camera is the labs\' orbit.js, unchanged', () => {
  assert.equal(readFileSync(here('orbit.js'), 'utf8'), readFileSync(new URL('../../erosion/orbit.js', import.meta.url), 'utf8'));
});
