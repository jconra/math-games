// THE BOUND AND PAWS UP (PETS ANIM 1): every pet's file has a Bound clip (a bounding run), the small dogs' Paws up too;
// since PETS 3 its Walk and Run are the long steps (the old short ones the Pets Lab's own, in its own small files); the
// bound's pace is a real animal's for its size; a cat's dash bounds along its straight stretches and a dog now and then
// does on a long way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PETS, PET, sizeOf } from '../src/pets/kinds.js';
import { MODELS } from '../src/pets/models.js';
import { paceOf, briskOf, dashOf, boundOf, wantsBound, boundsNow, straightAhead, BOUND, hashPet } from '../src/pets/petlife.js';

const SMALL = ['BostonTerrier', 'FrenchBulldog', 'Chihuahua', 'Dachshund', 'Corgi', 'Beagle', 'ScottishTerrier'];
const PAWS = ['PawsUp', 'PawsUpHold', 'PawsDown'];
const OLD = ['Idle', 'Walk', 'Run', 'Eat', 'Drink', 'Attack', 'Roar', 'Hurt', 'LieDown', 'Sleep', 'Death', 'Sniff', 'LookAround', 'RubLeft', 'RubRight', 'Curl', 'Threat', 'Startle', 'Limp', 'Stalk', 'Shake', 'Scratch'];
// (a .glb's JSON: its clips and how long each runs, its meshes)
function glb(url) {
  const b = readFileSync(url), n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n).toString());
  const clips = {}; for (const a of J.animations || []) clips[a.name] = Math.max(...a.samplers.map((s) => J.accessors[s.input].max[0]));
  return { clips, meshes: (J.meshes || []).length, images: (J.images || []).length };
}

test('each pet\'s game file: its 22 clips (Walk and Run the long steps), Bound, and Paws up for the seven small dogs only', () => {
  for (const p of PETS) {
    const g = glb(new URL('../assets/pets/' + p.id + '.glb', import.meta.url)), want = [...OLD, 'Bound', ...(SMALL.includes(p.id) ? PAWS : [])];
    assert.deepEqual(Object.keys(g.clips).sort(), want.sort(), p.id);
    assert.deepEqual(Object.keys(MODELS[p.id].clips).sort(), want.sort(), p.id + ' in models.js');
    for (const c of ['Bound', ...PAWS, 'Walk', 'Run']) if (g.clips[c]) assert.ok(Math.abs(g.clips[c] - MODELS[p.id].clips[c][0]) < 0.02, p.id + ' ' + c + ' runs ' + g.clips[c]);
    // (the long steps: a stride a second or two, not the old 1.2 s (or 7.2 s) walk)
    assert.ok(g.clips.Walk < 0.7 && g.clips.Run < 0.5, p.id + ' long-stepped walk ' + g.clips.Walk + ' s, trot ' + g.clips.Run + ' s');
    assert.ok(MODELS[p.id].clips.Bound[1] > 0, p.id + ': the bound goes along the ground');
  }
  assert.equal(PETS.filter((p) => MODELS[p.id].clips.PawsUp).length, 7);
});

test('the Pets Lab\'s own old short steps (PETS 3): a small clip-only file for each pet, to compare; the long steps quicker', async () => {
  const { SHORT } = await import('../labs/pets/clips/short.js');
  const { PAWSUP } = await import('../src/pets/models.js');
  for (const p of PETS) {
    const u = new URL('../labs/pets/clips/' + p.id + '.glb', import.meta.url); assert.ok(existsSync(u), p.id);
    const g = glb(u); assert.deepEqual(Object.keys(g.clips).sort(), ['TrotShort', 'WalkShort'], p.id); assert.equal(g.meshes, 0); assert.equal(g.images, 0);
    assert.ok(readFileSync(u).length < 60000, p.id + ' small');
    const s = sizeOf(p.id, MODELS[p.id]), M = MODELS[p.id].clips, w = M.Walk, t = M.Run, ow = SHORT[p.id].WalkShort, ot = SHORT[p.id].TrotShort;
    // (real steps, at a real animal's pace for its size: quicker than the old walk and trot, the trot's stride not
    // shorter than it was (a Dachshund's real trot stride is about what it had, only quicker))
    assert.ok(w[1] > ow[1] * 2 && t[1] > ot[1] * 1.5, p.id + ' quicker');
    assert.ok(t[0] * t[1] >= ot[0] * ot[1] * 0.9, p.id + ' trot stride');
    assert.ok(t[1] > w[1] && s > 0, p.id + ' trots faster than it walks');
    if (SMALL.includes(p.id)) assert.ok(PAWSUP[p.id] && PAWSUP[p.id].paw_h_m > 0.15 && PAWSUP[p.id].paw_h_m < 0.6, p.id + ' paws on a leg, shin to thigh');
  }
  assert.equal(Object.keys(PAWSUP).length, 7);
  const lab = readFileSync(new URL('../labs/pets/main.js', import.meta.url), 'utf8');
  for (const c of ['Bound', ...PAWS, 'WalkShort', 'TrotShort']) assert.ok(lab.includes("'" + c + "'"), c + ' on the Lab\'s clip buttons');
  assert.ok(readFileSync(new URL('../labs/pets/index.html', import.meta.url), 'utf8').includes('main.js?v=11'), 'the Lab\'s tag, one up for PETS 10\'s new pet files');
});

test('the bound is a real animal\'s pace for its size: quicker than its trot or a cat\'s old dash, a big dog quicker than a small', () => {
  const v = (id) => boundOf(MODELS[id].clips, sizeOf(id, MODELS[id]));
  for (const p of PETS) {
    const M = MODELS[p.id], s = sizeOf(p.id, M), b = v(p.id);
    assert.ok(b > 1.2 && b < 3.2, p.id + ' bounds at ' + b.toFixed(2) + ' m/s');
    // (the gaits go up in turn: the walk, the trot, (a cat's dash,) the bound: PETS 3)
    if (p.kind === 'dog') assert.ok(b > briskOf(p.shoulder, M.clips, s) * 1.2, p.id + ': bound over its brisk trot');
    else assert.ok(b > dashOf(M.clips, s) * 1.3 && dashOf(M.clips, s) > briskOf(p.shoulder, M.clips, s), p.id + ': bound over its dash, the dash over its trot');
    assert.ok(briskOf(p.shoulder, M.clips, s) > paceOf(p.kind, M.clips, s) * 1.5, p.id + ': trot over walk');
  }
  assert.ok(v('GermanShepherd') > v('Chihuahua') * 1.4);
});

test('who bounds: every cat\'s dash; now and then a dog on a long way, never stepping out of someone\'s way or coming to meet', () => {
  assert.ok(wantsBound('cat', 'dash', 1, 0.99)); assert.ok(!wantsBound('cat', 'roam', 9, 0));
  assert.ok(!wantsBound('dog', 'roam', BOUND.longWay - 0.1, 0)); assert.ok(!wantsBound('dog', 'yield', 9, 0)); assert.ok(!wantsBound('dog', 'meet', 9, 0));
  // (seldom: about BOUND.dog of a dog's long walks, by its own dice)
  let n = 0; for (let k = 0; k < 4000; k++) n += wantsBound('dog', 'roam', 6, hashPet(k % 24, 1000 + k));
  assert.ok(n / 4000 > BOUND.dog * 0.7 && n / 4000 < BOUND.dog * 1.3, 'dogs bound on ' + (n / 40).toFixed(1) + '% of long walks');
  assert.ok(BOUND.dog <= 0.25, 'the trot stays a dog\'s usual way');
});

test('a bound keeps to a clear straight stretch: it starts with room ahead, and drops back to its trot near a turn or the end', () => {
  assert.ok(!boundsNow('dog', false, 9, 9));
  assert.ok(!boundsNow('dog', true, BOUND.clear - 0.1, 9)); assert.ok(!boundsNow('dog', true, 9, BOUND.clear - 0.1));
  assert.ok(boundsNow('dog', true, BOUND.clear, BOUND.clear));
  assert.ok(boundsNow('dog', true, BOUND.ease + 0.1, 5, true), 'once going, on till the ease distance');
  assert.ok(!boundsNow('dog', true, BOUND.ease - 0.1, 5, true));
  assert.ok(boundsNow('cat', true, BOUND.catClear, BOUND.catClear) && BOUND.catClear < BOUND.clear);
  // (straight ahead: along its way until a turn sharper than BOUND.turn)
  const way = [{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 0.05, z: 4 }, { x: 3, z: 4 }];
  assert.ok(Math.abs(straightAhead({ x: 0, z: 0 }, way, 1) - 4) < 0.01);
  assert.ok(Math.abs(straightAhead({ x: 0, z: 3 }, way, 2) - 1) < 0.01);
  assert.equal(straightAhead({ x: 3, z: 4 }, way, 4), 0);
});

test('the game plays the Bound in place of the trot while a pet bounds (the Dino Lab\'s driver left as it is); Paws up on the Pet button', () => {
  const src = readFileSync(new URL('../src/pets/pets.js', import.meta.url), 'utf8');
  assert.ok(src.includes("if (e.clip === 'Run')") && src.includes("clip: 'Bound'") && src.includes('boundMix(P, o,'));
  assert.ok(src.includes('boundsNow(') && src.includes('straightAhead(') && src.includes('wantsBound('));
  assert.ok(src.includes("clip: 'PawsUp'") && src.includes("clip: 'PawsUpHold'") && src.includes("clip: 'PawsDown'"), 'Paws up played by the Pet button (PETS 3)');
});
