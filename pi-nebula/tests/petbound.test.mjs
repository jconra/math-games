// THE BOUND AND PAWS UP (PETS ANIM 1): every pet's file has a Bound clip (a bounding run), the small dogs' Paws up too,
// and nothing else new (the trial gaits are the Pets Lab's own, in its own small files); the bound's pace is a real
// animal's for its size; a cat's dash bounds along its straight stretches and a dog now and then does on a long way.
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

test('each pet\'s game file: its 22 clips, Bound, and Paws up (up, hold, down) for the seven small dogs only; no trial gait', () => {
  for (const p of PETS) {
    const g = glb(new URL('../assets/pets/' + p.id + '.glb', import.meta.url)), want = [...OLD, 'Bound', ...(SMALL.includes(p.id) ? PAWS : [])];
    assert.deepEqual(Object.keys(g.clips).sort(), want.sort(), p.id);
    assert.deepEqual(Object.keys(MODELS[p.id].clips).sort(), want.sort(), p.id + ' in models.js');
    for (const c of ['Bound', ...PAWS]) if (g.clips[c]) assert.ok(Math.abs(g.clips[c] - MODELS[p.id].clips[c][0]) < 0.02, p.id + ' ' + c + ' runs ' + g.clips[c]);
    assert.ok(MODELS[p.id].clips.Bound[1] > 0, p.id + ': the bound goes along the ground');
  }
  assert.equal(PETS.filter((p) => MODELS[p.id].clips.PawsUp).length, 7);
});

test('the Pets Lab\'s own trial gaits (long steps): a small clip-only file for each pet, kept out of the game\'s', async () => {
  const { TRIAL } = await import('../labs/pets/clips/trial.js');
  for (const p of PETS) {
    const u = new URL('../labs/pets/clips/' + p.id + '.glb', import.meta.url); assert.ok(existsSync(u), p.id);
    const g = glb(u); assert.deepEqual(Object.keys(g.clips).sort(), ['TrotLong', 'WalkLong'], p.id); assert.equal(g.meshes, 0); assert.equal(g.images, 0);
    assert.ok(readFileSync(u).length < 60000, p.id + ' small');
    const s = sizeOf(p.id, MODELS[p.id]), w = TRIAL[p.id].WalkLong, t = TRIAL[p.id].TrotLong;
    // (real steps, at a real animal's pace for its size: quicker than the present walk and trot, the trot's stride not
    // shorter than now (a Dachshund's real trot stride is about what it had, only quicker))
    const M = MODELS[p.id].clips;
    assert.ok(w[1] > M.Walk[1] * 2 && t[1] > M.Run[1] * 1.5, p.id + ' quicker');
    assert.ok(t[0] * t[1] >= M.Run[0] * M.Run[1] * 0.9, p.id + ' trot stride');
    assert.ok(t[1] > w[1] && s > 0, p.id + ' trots faster than it walks');
    if (SMALL.includes(p.id)) assert.ok(TRIAL[p.id].pawsup && TRIAL[p.id].pawsup.paw_h_m > 0.15 && TRIAL[p.id].pawsup.paw_h_m < 0.6, p.id + ' paws on a leg, shin to thigh');
  }
  const lab = readFileSync(new URL('../labs/pets/main.js', import.meta.url), 'utf8');
  for (const c of ['Bound', ...PAWS, 'WalkLong', 'TrotLong']) assert.ok(lab.includes("'" + c + "'"), c + ' on the Lab\'s clip buttons');
  assert.ok(readFileSync(new URL('../labs/pets/index.html', import.meta.url), 'utf8').includes('main.js?v=3'));
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('main.js?v=116'), 'the game\'s page tag is left as it was');
});

test('the bound is a real animal\'s pace for its size: quicker than its trot or a cat\'s old dash, a big dog quicker than a small', () => {
  const v = (id) => boundOf(MODELS[id].clips, sizeOf(id, MODELS[id]));
  for (const p of PETS) {
    const M = MODELS[p.id], s = sizeOf(p.id, M), b = v(p.id);
    assert.ok(b > 1.2 && b < 3.2, p.id + ' bounds at ' + b.toFixed(2) + ' m/s');
    if (p.kind === 'dog') assert.ok(b > briskOf(p.shoulder, M.clips, s) * 1.2, p.id + ': bound over its brisk trot');
    else assert.ok(b > dashOf(M.clips, s), p.id + ': bound over its old dash at a run');
    assert.ok(b > paceOf(p.kind, M.clips, s) * 3, p.id);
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

test('the game plays the Bound in place of the trot while a pet bounds (the Dino Lab\'s driver left as it is); Paws up not yet played', () => {
  const src = readFileSync(new URL('../src/pets/pets.js', import.meta.url), 'utf8');
  assert.ok(src.includes("if (e.clip === 'Run')") && src.includes("clip: 'Bound'") && src.includes('pose(B, boundMix('));
  assert.ok(src.includes('boundsNow(') && src.includes('straightAhead(') && src.includes('wantsBound('));
  assert.ok(!src.includes('PawsUp'), 'Paws up waits for the Pet button (the next round)');
});
