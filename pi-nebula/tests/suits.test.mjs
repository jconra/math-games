// SPACE SUITS ON A WORLD WITH NO AIR (SUITS 1; src/suits.js, src/planet/suitup.js, kit/helmet.js), tried by numbers: who
// wears the suit where, the swap only in the airlock with both its doors shut (by the half they are in), back again on
// the way in, androids never, a world with air never; the wardrobe out on the moon walked through the Medic's own
// airlock (its blueprint, src/airlock.js); a helmet's inside; other people's steps outside on the moon not heard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { register } from 'node:module';
import { homedir } from 'node:os';
import { SPACESUIT, HELMET, isAndroid, suitRecipe, dressNow } from '../src/suits.js';
import { airlockPlan, lockHalf } from '../src/airlock.js';

// (three.js, which the game loads from the web: from THREE_DIR, or a copy on this machine, as tests/stairwalls.test.mjs
// finds it; without it the wardrobe's and the helmet's tests say so and are skipped)
const THREE_DIR = [process.env.THREE_DIR, homedir() + '/valehex/node_modules/three'].find((d) => d && existsSync(d + '/build/three.module.js'));
if (THREE_DIR) {
  const T = 'file://' + THREE_DIR + '/';
  register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${T}build/three.module.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: '${T}examples/jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); }`));
}
const SKIP = THREE_DIR ? false : 'three.js not found (set THREE_DIR): the wardrobe and the helmet are NOT checked';
const BP = JSON.parse(readFileSync(new URL('../kit/ships/medic-open-bench.blueprint.json', import.meta.url), 'utf8'));
const CREW = JSON.parse(readFileSync(new URL('../assets/crew/crew.json', import.meta.url), 'utf8'));
const skeletonOf = (id) => (CREW.parts.suit.find((s) => s.id === id) || {}).skeleton;

test('who wears the space suit where: outside on a world with no air, never inside, never with air, never an android', () => {
  const D = (o) => dressNow({ air: false, android: false, worn: 'own', ...o });
  assert.deepEqual(D({ where: 'outside' }), { wear: 'suit', how: 'place' }, 'outside on the moon in their clothes: the suit at once (counted)');
  assert.deepEqual(D({ where: 'outside', worn: 'suit' }), { wear: 'suit', how: null });
  assert.deepEqual(D({ where: 'inside', worn: 'suit' }), { wear: 'own', how: 'place' }, 'in the cabin in the suit: their clothes (counted)');
  assert.deepEqual(D({ where: 'inside' }), { wear: 'own', how: null });
  assert.deepEqual(dressNow({ air: true, where: 'outside', worn: 'own' }), { wear: 'own', how: null }, 'a world with air: as now');
  assert.deepEqual(dressNow({ air: true, where: 'outside', worn: 'suit' }), { wear: 'own', how: 'place' });
  assert.deepEqual(dressNow({ air: false, android: true, where: 'outside', worn: 'own' }), { wear: 'own', how: null }, 'an android keeps its own body');
});

test('the swap in the airlock: only with both its doors shut; by its outer door into the suit, by its inner door out of it', () => {
  const D = (o) => dressNow({ air: false, where: 'airlock', ...o });
  // (a door open: as they are, whichever half)
  for (const half of ['outer', 'inner']) for (const worn of ['own', 'suit']) assert.deepEqual(D({ half, shut: false, worn }), { wear: worn, how: null });
  assert.deepEqual(D({ half: 'outer', shut: true, worn: 'own' }), { wear: 'suit', how: 'lock' }, 'going out');
  assert.deepEqual(D({ half: 'inner', shut: true, worn: 'suit' }), { wear: 'own', how: 'lock' }, 'coming in');
  assert.deepEqual(D({ half: 'outer', shut: true, worn: 'suit' }), { wear: 'suit', how: null });
  assert.deepEqual(D({ half: 'inner', shut: true, worn: 'own' }), { wear: 'own', how: null });
  assert.deepEqual(dressNow({ air: false, android: true, where: 'airlock', half: 'outer', shut: true, worn: 'own' }), { wear: 'own', how: null }, 'an android: never');
});

test('the space suit for each build, their own head, hair, hands\' skin, eyes and size kept; an android none', () => {
  assert.deepEqual(SPACESUIT, { m: 'spaceMan', f: 'spaceWoman' });
  assert.equal(skeletonOf('spaceMan'), 'm'); assert.equal(skeletonOf('spaceWoman'), 'f');
  const man = { suit: 'atlantis1', head: 't8', hair: 'buzz', hand: 'man', size: 1.07, colours: { job: 'medic', uniform: '#f0892e', skin: '#47291a', hair: '#17110d', eyes: '#4f7354' }, face: { smile: 0 } };
  const R = suitRecipe(man, skeletonOf);
  assert.equal(R.suit, 'spaceMan'); assert.equal(R.head, 't8'); assert.equal(R.hair, 'buzz'); assert.equal(R.size, 1.07); assert.deepEqual(R.face, { smile: 0 });
  assert.deepEqual(R.colours, { job: 'medic', skin: '#47291a', hair: '#17110d', eyes: '#4f7354' }, 'the uniform\'s colour is the clothes\'');
  assert.equal(R.hand, undefined, 'the suit\'s own hands (their skin on them)');
  assert.equal(R.helmet, HELMET.worn);
  assert.equal(suitRecipe({ suit: 'atlantis2', head: 't3', hair: 'ponytail' }, skeletonOf).suit, 'spaceWoman');
  assert.equal(suitRecipe({ suit: 'spaceWoman', head: 't9' }, skeletonOf).suit, 'spaceWoman', 'already in it');
  for (const a of ['androidDock', 'androidHeavy', 'androidOld', 'androidMedical', 'androidService', 'androidFeminine', 'vega']) {
    assert.ok(isAndroid({ suit: a }), a); assert.equal(suitRecipe({ suit: a, head: a }, skeletonOf), null, a);
  }
  assert.equal(isAndroid({ suit: 'spaceMan' }), false);
  assert.equal(HELMET.worn, 'pilot', 'the game\'s maker\'s helmet until he picks');
});

// THE WARDROBE (src/planet/suitup.js) walked through the Medic's own airlock: a stand-in Medic (its airlock as its
// blueprint has it, the ship's frame the world's, its doors' t set by the test), stand-in bodies (what handOver uses)
function bodyMaker(THREE) {
  let n = 0;
  return async (lib, recipe, o = {}) => {
    const root = new THREE.Object3D(), b = { id: ++n, recipe, root, far: false, madeFar: !!o.far, lids: { mode: 'blink' }, person: { curName: 'Walk', cur: { time: 0.3, getEffectiveTimeScale: () => 1, setEffectiveTimeScale() {} } } };
    b.play = (name) => { b.person.curName = name; b.person.cur = { time: 0, getEffectiveTimeScale: () => 1, setEffectiveTimeScale() {} }; };
    b.setEyes = (m) => { b.lids.mode = m; }; b.setFar = (on) => { b.far = on; }; b.update = () => {}; b.dispose = () => { b.disposed = true; };
    return b;
  };
}
function stubMedic(THREE) {
  const A = airlockPlan(BP, 'airlock'), deck = 1.2, rooms = BP.rooms.filter((r) => r.id !== 'airlock');
  const lock = { A, outer: { t: 0 }, inner: { t: 0 } };
  return { lock, inv: new THREE.Matrix4(), space: { deck }, inside: (p) => p.y > deck - 0.4 && rooms.some((r) => p.x >= r.rect[0] && p.x <= r.rect[2] && p.z >= r.rect[1] && p.z <= r.rect[3]), deck, A };
}
test('the wardrobe through the Medic\'s airlock: out into the suit and back, only while its doors are both shut; an android, a world with air, never', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { makeWardrobe, handOver } = await import('../src/planet/suitup.js');
  const medic = stubMedic(THREE), A = medic.A, L = medic.lock, lib = { entry: (k, id) => CREW.parts[k].find((s) => s.id === id) };
  const make = bodyMaker(THREE), first = await make(null, { suit: 'atlantis1' });
  const scene = new THREE.Object3D(); scene.add(first.root);
  const at = new THREE.Vector3(), worn = [];
  const W = makeWardrobe({ lib, medic, air: false, makeCrew: make });
  const P = W.add('her', { recipe: { suit: 'atlantis1', head: 't2', hair: 'coil' }, c: first, worn: 'own', pos: () => at, wear: (c) => worn.push(c) });
  await W.ready('her');
  // (points: in the cabin by the inner door; the airlock's inner half, its outer half; out past the outer door)
  const [ix, iz] = A.inner, [ox, oz] = A.outer, [nx, nz] = A.normal, y = medic.deck;
  const cabin = [ix - nx * 0.8, y, iz - nz * 0.8], inHalf = [ix + nx * 0.25, y, iz + nz * 0.25], outHalf = [ox - nx * 0.25, y, oz - nz * 0.25], out = [ox + nx * 3, 0, oz + nz * 3];
  assert.equal(lockHalf(A, inHalf[0], inHalf[2], 0), 'inner'); assert.equal(lockHalf(A, outHalf[0], outHalf[2], 0), 'outer');
  const step = (p, o, i) => { at.set(...p); L.outer.t = o; L.inner.t = i; W.update(); return W.of('her').worn; };
  assert.equal(step(cabin, 0, 1), 'own');
  assert.equal(step(inHalf, 0, 1), 'own', 'into the airlock, its inner door open');
  assert.equal(step(outHalf, 0, 0.4), 'own', 'its inner door shutting');
  assert.equal(step(outHalf, 0, 0), 'suit', 'both shut, by the outer door: the suit');
  assert.equal(W.stats.lock, 1);
  assert.equal(step(outHalf, 0.5, 0), 'suit'); assert.equal(step(out, 1, 0), 'suit', 'out on the moon');
  // (coming in: up into the airlock by its outer door, on to its inner half, the outer door shutting, both shut)
  assert.equal(step(outHalf, 1, 0), 'suit'); assert.equal(step(inHalf, 0.3, 0), 'suit');
  assert.equal(step(inHalf, 0, 0), 'own', 'both shut, by the inner door: their own clothes');
  assert.equal(step(cabin, 0, 1), 'own');
  assert.equal(W.stats.lock, 2); assert.equal(W.stats.place, 0); assert.equal(W.stats.late, 0);
  assert.equal(worn.length, 2); assert.equal(worn[1], first, 'the very body they had, back');
  assert.ok(W.stats.swaps.every((s) => s.outer === 0 && s.inner === 0 && s.where === 'airlock'), JSON.stringify(W.stats.swaps));
  assert.equal(first.root.parent, scene, 'their own body back where it was drawn');
  // (put outside some other way (the skip, an alarm): dressed at once, counted)
  assert.equal(step(out, 0, 0), 'suit'); assert.equal(W.stats.place, 1);
  // an android, a world with air: nothing
  assert.equal(W.add('android', { recipe: { suit: 'androidDock', head: 'androidDock' }, c: first, pos: () => at, wear() {} }), null);
  const W2 = makeWardrobe({ lib, medic, air: true, makeCrew: make });
  assert.equal(W2.add('her', { recipe: { suit: 'atlantis1', head: 't2' }, c: first, pos: () => at, wear() {} }), null);
  // (asleep in the suit: their own clothes on the way in)
  const sleeper = await make(null, { suit: 'spaceMan' }); scene.add(sleeper.root);
  W.add('rescued 0', { recipe: { suit: 'atlantis1', head: 't5' }, c: sleeper, worn: 'suit', far: true, pos: () => at, wear() {} });
  await W.ready('rescued 0');
  at.set(...out); W.update(); assert.equal(W.of('rescued 0').worn, 'suit');
  L.outer.t = 0; L.inner.t = 0; at.set(...inHalf); W.update(); assert.equal(W.of('rescued 0').worn, 'own');
  assert.equal(W.of('rescued 0').c.madeFar, true, 'made with the far copies, as the sleepers are');
  W.dispose(); assert.ok(sleeper.disposed, 'the suit put away for good at the end');
  // (the body handed over as it is: where it stands and faces, its clip and how far through it, its eyes)
  const a = await make(null, {}), b = await make(null, {}); scene.add(a.root);
  a.root.position.set(1, 2, 3); a.root.rotation.y = 0.7; a.person.curName = 'Run'; a.person.cur.time = 0.42; a.lids.mode = 'shut';
  handOver(a, b);
  assert.deepEqual(b.root.position.toArray(), [1, 2, 3]); assert.ok(Math.abs(b.root.quaternion.y - a.root.quaternion.y) < 1e-9);
  assert.equal(b.person.curName, 'Run'); assert.equal(b.person.cur.time, 0.42); assert.equal(b.lids.mode, 'shut');
  assert.equal(b.root.parent, scene); assert.equal(a.root.parent, null);
});

test('a helmet\'s inside: from its hollow\'s middle to its shell each way, down to its opening\'s edge and no further', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { cavity, insideOf, reachOf, rimAt } = await import('../kit/helmet.js');
  // (a stand-in helmet: a box 0.3 across and 0.32 tall, open at the bottom (y 0), its walls round its middle)
  const P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
  const x0 = -0.15, x1 = 0.15, z0 = -0.15, z1 = 0.15, y0 = 0, y1 = 0.32;
  q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
  q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
  const H = { cavity: cavity(new Float32Array(P), [0, 0.16, 0]) };
  assert.ok(Math.abs(reachOf(H.cavity, 1, 0, 0) - 0.15) < 0.01, 'its side');
  assert.ok(Math.abs(reachOf(H.cavity, 0, 1, 0) - 0.16) < 0.01, 'its top');
  assert.ok(Math.abs(rimAt(H, [0.1, 0.1, 0]) - 0) < 0.02, 'its opening\'s edge at its bottom: ' + rimAt(H, [0.1, 0.1, 0]));
  assert.equal(insideOf(H, [0, 0.16, 0], 1, 0.01), true);
  assert.equal(insideOf(H, [0.12, 0.2, 0], 1, 0.01), true, 'near its side, room to spare');
  assert.equal(insideOf(H, [0.145, 0.2, 0], 1, 0.01), false, 'too near its side');
  assert.equal(insideOf(H, [0.2, 0.2, 0], 1, 0), false, 'through its side');
  assert.equal(insideOf(H, [0, 0.05, 0], 1, 0.01), true, 'low in it, over its opening');
  assert.equal(insideOf(H, [0, -0.05, 0], 1, 0), false, 'under its opening: out of it');
  assert.equal(insideOf(H, [0.1, -0.02, 0.05], 1, 0), false, 'under its edge');
});

test('the pilot helmet\'s inside, worked out ahead into a file beside it, is the one its numbers ask for (so a phone never works it out)', { skip: SKIP }, async () => {
  const { HELMETS, HELMET_FIT } = await import('../kit/helmet.js');
  const E = HELMETS.pilot, C = JSON.parse(readFileSync(new URL('../assets/crew/' + E.cavityFile, import.meta.url), 'utf8'));
  assert.deepEqual([C.lat, C.lon, C.centre], [HELMET_FIT.lat, HELMET_FIT.lon, E.centre]);
  assert.equal(C.table.length, C.lat * C.lon); assert.equal(C.rim.length, C.lon);
  const hit = C.table.filter((d) => d > 0);
  assert.ok(hit.length > C.table.length * 0.6 && Math.min(...hit) > 0.2 && Math.max(...hit) < 0.8, 'a hollow round its middle: ' + Math.min(...hit) + '..' + Math.max(...hit));
  assert.ok(C.table.slice(0, C.lon).every((d) => d === 0), 'open straight down');
  assert.ok(C.rim.every((y) => y >= 0 && y < E.centre[1]), 'its opening\'s edge under its middle all round');
  assert.ok(existsSync(new URL('../assets/crew/' + E.file, import.meta.url)));
});

test('the wardrobe\'s bodies made ahead (unseen, while the jump is worked out) are the ones taken, not made again', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { makeWardrobe } = await import('../src/planet/suitup.js');
  const lib = { entry: (k, id) => CREW.parts[k].find((s) => s.id === id) }, make = bodyMaker(THREE), made = [];
  const counting = async (l, r, o) => { const b = await make(l, r, o); made.push(r.suit); return b; };
  const W = makeWardrobe({ lib, medic: null, air: false, makeCrew: counting });
  const own = { suit: 'atlantis1', head: 't5', hair: 'crop' }, her = { suit: 'atlantis2', head: 't3', hair: 'ponytail' };
  assert.equal(W.prepare({ suit: 'androidDock', head: 'androidDock' }, { suited: true }), null, 'an android: none');
  await W.prepare(own, { far: true }); await W.prepare(her, { suited: true });
  assert.deepEqual(made, ['atlantis1', 'spaceWoman']);
  const sleeper = await make(null, suitRecipe(own, skeletonOf), { far: true }), first = await make(null, her);
  W.add('rescued 0', { recipe: own, c: sleeper, worn: 'suit', far: true, pos: () => null, wear() {} });
  W.add('player', { recipe: her, c: first, worn: 'own', pos: () => null, wear() {} });
  // (made already: theirs at once, the frame they are added in (the skip puts everyone in their place at once))
  assert.ok(W.of('rescued 0').other && W.of('player').other, 'ready the moment they are added, not a frame later');
  await W.ready('rescued 0'); await W.ready('player');
  assert.equal(W.stats.ahead, 2); assert.equal(made.length, 2, 'nothing made again');
  assert.equal(W.of('rescued 0').other.recipe.suit, 'atlantis1'); assert.equal(W.of('player').other.recipe.suit, 'spaceWoman');
  assert.equal(W.of('player').other.recipe.helmet, HELMET.worn);
});

// (a stand-in person for the helmet's fit: a Neck bone and a Head bone on it, a round head (0.1 m across... in radius)
// over the Head bone, its lower back bound a third to the neck as a real head's is; a hair of two triangles, one on the
// crown and one hanging below the head; the stand-in box helmet, worn on the head)
function standIn(THREE, { neckShare = 0.35 } = {}) {
  const neck = new THREE.Bone(); neck.name = 'Neck'; const head = new THREE.Bone(); head.name = 'Head'; head.position.y = 0.08; neck.add(head);
  const root = new THREE.Object3D(); root.add(neck); root.updateMatrixWorld(true);
  const sk = () => new THREE.Skeleton([neck, head]);
  const P = [], SI = [], SW = [];
  for (let i = 0; i < 24; i++) for (let j = 0; j < 48; j++) {
    const a = -Math.PI / 2 + (i + 0.5) / 24 * Math.PI, b = j / 48 * 2 * Math.PI, x = 0.1 * Math.cos(a) * Math.sin(b), y = 0.08 + 0.1 + 0.1 * Math.sin(a), z = 0.1 * Math.cos(a) * Math.cos(b);
    P.push(x, y, z); const low = z < -0.04 && y < 0.08 + 0.13; SI.push(1, 0, 0, 0); SW.push(low ? 1 - neckShare : 1, low ? neckShare : 0, 0, 0);
  }
  const skinned = (pos, si, sw, index) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); if (index) g.setIndex(index);
    const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); root.add(m); m.bind(sk()); return m;
  };
  const headMesh = skinned(P, SI, SW);
  // (the hair: a triangle on the crown, inside; one hanging 0.12 under the head's middle, out of the helmet's opening)
  const hairPos = [0, 0.27, 0.02, 0.02, 0.27, -0.02, -0.02, 0.27, -0.02, 0, 0.06, -0.12, 0.03, 0.02, -0.12, -0.03, 0.02, -0.12];
  const hair = skinned(hairPos, new Array(24).fill(0).map((_, k) => (k % 4 === 0 ? 1 : 0)), new Array(24).fill(0).map((_, k) => (k % 4 === 0 ? 1 : 0)), [0, 1, 2, 3, 4, 5]);
  hair.userData.part = 'hair';
  const c = { root, bones: { Head: head, Neck: neck }, meshes: { head: headMesh }, collar: null, far: false, setFar(on) { c.far = on; }, dispose() { c.disposed = true; } };
  return { c, hair, headMesh, head, neck };
}
async function standInHelmet(THREE) {
  const { cavity } = await import('../kit/helmet.js');
  const P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
  const x0 = -0.15, x1 = 0.15, z0 = -0.15, z1 = 0.15, y0 = 0, y1 = 0.32;
  q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
  q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
  return { kind: 'box', entry: { sits: 'head', sizes: [0.3, 3], centre: [0, 0.16, 0], faceSeen: false }, scene: new THREE.Object3D(), cavity: cavity(new Float32Array(P), [0, 0.16, 0]) };
}

test('the helmet on the head: every head point inside it as the head nods on the neck (a point bound partly to the neck sways, and is given room for it)', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { wearHelmet, insideOf, rimAt, HELMET_FIT } = await import('../kit/helmet.js');
  const H = await standInHelmet(THREE), { c, headMesh, head } = standIn(THREE);
  const worn = wearHelmet(c, H), s = worn.stats.scale, v = new THREE.Vector3();
  assert.equal(worn.stats.headOut, 0, 'at rest');
  for (const nod of [-0.4, -0.2, 0.2, 0.4]) {
    head.rotation.x = nod; c.root.updateMatrixWorld(true);
    const inv = worn.mesh.matrixWorld.clone().invert(); let out = 0, asked = 0;
    for (let i = 0; i < headMesh.geometry.attributes.position.count; i++) {
      headMesh.getVertexPosition(i, v); v.applyMatrix4(headMesh.matrixWorld).applyMatrix4(inv); const p = [v.x, v.y, v.z];
      if (p[1] < rimAt(H, p) + HELMET_FIT.below / s) continue;
      asked++; if (!insideOf(H, p, s, 0)) out++;
    }
    assert.ok(asked > 500, 'the head asked: ' + asked);
    assert.equal(out, 0, `head points through the helmet, the head nodded ${nod}`);
  }
});

test('the hair inside the helmet: what is outside it left out as it goes on, again after the hair\'s fit is made again, and the hair as it was once it is off', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { wearHelmet } = await import('../kit/helmet.js');
  const H = await standInHelmet(THREE), { c, hair } = standIn(THREE), own = hair.geometry;
  const worn = wearHelmet(c, H);
  assert.deepEqual(Array.from(hair.geometry.index.array), [0, 1, 2], 'the crown kept, the hanging triangle left out');
  assert.deepEqual([worn.stats.hairKept, worn.stats.hairCut], [1, 1]);
  assert.equal(hair.geometry.attributes.position, own.attributes.position, 'its points shared, not copied');
  // (the fit made again, kit/crew.js fitHair: the cut taken off, the hair's points moved (the crown's now hangs too), cut again)
  worn.uncut(); assert.equal(hair.geometry, own, 'its own geometry back');
  worn.cut(); assert.deepEqual(Array.from(hair.geometry.index.array), [0, 1, 2], 'cut again as before');
  own.attributes.position.setY(0, 0.0); own.attributes.position.setZ(0, -0.13);
  worn.cut();   // (straight from as worn: the cut it wears taken off first)
  assert.equal(hair.geometry.index ? hair.geometry.index.count : 0, 0, 'cut again where its points are now: both out');
  assert.equal(hair.geometry.drawRange.count, 0);
  worn.uncut(); assert.equal(hair.geometry, own);
  assert.ok(own.attributes.position, 'its own points still there');
});

// JUST BIG ENOUGH (round two): the pilot helmet's size on each head, worked out ahead (assets/crew/helmet_pilot.fits.json)
test('the pilot helmet\'s file of fits: every head a person may wear, in each space suit; the far-right one as the game\'s maker saw it; worked out from the heads and suits as they are', async () => {
  const { createHash } = await import('node:crypto');
  const FITS = JSON.parse(readFileSync(new URL('../assets/crew/helmet_pilot.fits.json', import.meta.url), 'utf8'));
  const heads = CREW.parts.head.filter((h) => !h.with), suits = Object.values(SPACESUIT);
  for (const h of heads) for (const s of suits) {
    const T = FITS.fits[h.id + '|' + s];
    assert.ok(T, `no size for head ${h.id} in ${s}: work it out again (~/pw/space-math/rigs/suits-2)`);
    assert.ok(T.scale >= 0.3 && T.scale <= 0.6 && T.base.length === 3, h.id + ' ' + s + ' ' + JSON.stringify(T));
  }
  assert.equal(Object.keys(FITS.fits).length, heads.length * suits.length, 'nothing else in it');
  assert.equal(FITS.fits['t9|spaceWoman'].scale, 0.4308, 'the far-right one, as he saw it');
  // (a head or a suit changed since: the sizes are for the old one; work them out again)
  for (const [f, md5] of Object.entries(FITS.files)) {
    assert.equal(createHash('md5').update(readFileSync(new URL('../assets/crew/' + f, import.meta.url))).digest('hex'), md5, f + ' has changed since the helmet\'s sizes were worked out');
  }
  for (const h of heads) assert.ok(FITS.files[h.file], 'its file noted: ' + h.file);
});

test('the pilot helmet on a head the file has: its size and place from it; a head it has not: fitted there and then', { skip: SKIP }, async () => {
  const THREE = await import('three');
  const { wearHelmet } = await import('../kit/helmet.js');
  const H = await standInHelmet(THREE);
  H.fits = { 'tX|spaceWoman': { scale: 0.9, base: [0, 0.012, -0.004] } };
  const a = standIn(THREE); a.c.recipe = { head: 'tX', suit: 'spaceWoman' };
  const worn = wearHelmet(a.c, H);
  assert.deepEqual([worn.stats.scale, worn.stats.base, worn.stats.table], [0.9, [0, 0.012, -0.004], true]);
  assert.deepEqual(worn.mesh.position.toArray(), [0, 0.012, -0.004]); assert.equal(worn.mesh.scale.x, 0.9);
  assert.deepEqual(Array.from(a.hair.geometry.index.array), [0, 1, 2], 'the hair cut for the size it wears');
  const b = standIn(THREE); b.c.recipe = { head: 'tX', suit: 'spaceMan' };
  const worn2 = wearHelmet(b.c, H);
  assert.equal(worn2.stats.table, false); assert.notEqual(worn2.stats.scale, 0.9);
  assert.equal(worn2.stats.headOut, 0, 'fitted: the head inside it');
});
