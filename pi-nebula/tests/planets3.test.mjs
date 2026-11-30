// PLANETS 3 (the game's maker, 2026-11-30): "I am hoping that each of the alien planets can have more unique features,
// aside from different colors", and "I imagine each world being like that, different colors, different features,
// different plants". Each colour set is its own world (src/planet/kinds.js worldOf): its own feature, ground underfoot,
// plants and trees. What he chose stays exactly as it was: every colour, the moon, the mesas and spires, the landing
// place, the wreck's site, the pods, the trees' places and the land round the landing place, checked against numbers
// frozen from main before any of this was built (tests/planets3-main.json: rigs/planets-3/freeze.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { makeLand, finishLand, WIDTH } from '../src/planet/land.js';
import { KINDS, kindById, familiarOf, worldOf, lookOf, coverOf, hsl, PLANT_TRIS } from '../src/planet/kinds.js';
import { rng, subSeed } from '../src/planet/noise.js';
import { wreckPlan, breakApart, wreckSite, settle, wreckFor, apply } from '../src/planet/wreck.js';
import { podsPlan } from '../src/planet/pods.js';
import * as EXPLORER from '../kit/ships/explorer-built.hull.js';
import * as MINER from '../kit/ships/miner-built.hull.js';
import * as MEDIC from '../kit/ships/medic-built.hull.js';
import * as HAULER from '../kit/ships/hauler-built.hull.js';

const MAIN = JSON.parse(fs.readFileSync(new URL('./planets3-main.json', import.meta.url)));
const h = (s) => crypto.createHash('sha1').update(typeof s === 'string' ? s : Buffer.from(s.buffer, s.byteOffset, s.byteLength)).digest('hex').slice(0, 16);
const r3 = (v) => Math.round(v * 1000) / 1000;
const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
// the colours added after every draw this round (drawing nothing): left out when the palettes are compared with main's
export const ADDED_COLOURS = ['bed', 'water'];
const asMain = (pal) => { const o = { ...pal }; for (const k of ADDED_COLOURS) delete o[k]; return o; };

// what was frozen from main for a land (as rigs/planets-3/freeze.mjs records it)
const buf = (s) => { const b = Buffer.from(s, 'base64'), u = new Uint8Array(b.length); u.set(b); return u.buffer; };
function hullSoup({ HULL, Q }) {
  const p = new Int16Array(buf(HULL.pos)), t = new Uint16Array(buf(HULL.tris)), pos = new Float32Array(t.length * 3);
  for (let i = 0; i < t.length; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = p[t[i] * 3 + c] / Q;
  return { skin: { position: { size: 3, array: pos } } };
}
const HULLS = { explorer: hullSoup(EXPLORER), miner: hullSoup(MINER), medic: hullSoup(MEDIC), hauler: hullSoup(HAULER) };
const boxOf = (soups) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const S of Object.values(soups)) { const A = S.position.array; for (let i = 0; i < A.length; i += 3) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], A[i + c]); max[c] = Math.max(max[c], A[i + c]); } } return { min, max }; };
export function wreckOn(land, seed = land.seed) {
  const w = wreckFor(seed), soups = HULLS[w.ship], plan = wreckPlan(seed, boxOf(soups), { ship: w.ship, pieces: w.pieces }), broken = breakApart(soups, plan);
  const ps = broken.pieces.map((pc) => { const pts = pc.skin.position.array, b = boxOf(pc); return { pts, pivot: [0, 1, 2].map((c) => (b.min[c] + b.max[c]) / 2) }; });
  const placed = settle(ps, land, wreckSite(land, seed), plan);
  const tris = []; placed.mats.forEach((m, k) => { const A = ps[k].pts; for (let i = 0; i < A.length; i += 3) tris.push(...apply(m, A[i], A[i + 1], A[i + 2])); });
  return { site: placed.site, tris: Float32Array.from(tris) };
}
export function record(L, { pods = true } = {}) {
  const { x, z, y } = L.landing, N = L.N, T = L.gap, site = wreckSite(L);
  const near = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = -WIDTH / 2 + i * T, pz = -WIDTH / 2 + j * T; if (Math.hypot(wrap(px - x), wrap(pz - z)) <= 140) near.push(L.H[j * N + i]); }
  const t120 = []; for (let k = 0; k < L.trees.length; k += 6) if (Math.hypot(wrap(L.trees[k] - x), wrap(L.trees[k + 2] - z)) <= 120) t120.push(r3(L.trees[k]), r3(L.trees[k + 2]));
  const out = { landing: [x, z, r3(y)], raised: h(JSON.stringify(L.raised.filter((f) => f.type === 'mesa' || f.type === 'spire').map((f) => [f.type, r3(f.x), r3(f.z), r3(f.r), r3(f.h)]))), site: [r3(site.x), r3(site.z), r3(site.yaw)], trees120: h(JSON.stringify(t120)), near: h(Float32Array.from(near)) };
  if (pods) { const W = wreckOn(L); out.pods = h(JSON.stringify(podsPlan(L, L.seed, W).pods.map((p) => [r3(p.x), r3(p.z), r3(p.yaw)]))); }
  return out;
}
// the twelve worlds, as the game's maker was told them (PLAN.md ruling 2), and a seed of each
export const TWELVE = [
  ['meadow', 23, 'ponds'], ['meadow', 2, 'domes'], ['meadow', 7, 'boulders'], ['meadow', 5, 'lakes'], ['meadow', 43, 'pans'], ['meadow', 50, 'lakes'],
  ['canyon', 3, 'playas'], ['canyon', 4, 'stacks'], ['canyon', 18, 'oasis'], ['canyon', 37, 'boulders'], ['canyon', 1, 'mounds'], ['canyon', 9, 'playas'],
];

test('which world a seed makes is its palette\'s own colour set, known before the land is made', () => {
  for (const K of [kindById('meadow'), kindById('canyon')]) for (let s = 1; s <= 400; s++) {
    const W = worldOf(s, K), P = K.palette(rng(subSeed(s, 'palette')), { familiar: familiarOf(s, K) });
    assert.equal(W.look, lookOf(s, K)); assert.equal(W.familiar, P.familiar);
    // (the sky overhead is its colour set's own, unjittered: the colour set the palette drew)
    if (!W.familiar) assert.deepEqual(P.air.zenith, hsl(...K.looks[W.look].zenith), `${K.id} ${s}`);
    assert.equal(W.world, W.familiar ? K.earthWorld : K.worlds[W.look]);
  }
  assert.equal(worldOf(11, kindById('moon')).feature, null, 'the moon gains nothing');
});

test('every colour of every world is as it was (seeds 1 to 2000, each kind)', () => {
  for (const K of KINDS) for (let s = 1; s <= 2000; s++) {
    const P = K.palette(rng(subSeed(s, 'palette')), { familiar: familiarOf(s, K) });
    assert.equal(h(JSON.stringify(asMain(P))), MAIN.palettes[K.id][s - 1], `${K.id} ${s}: a colour changed`);
    if (K.air) assert.ok(P.bed, `${K.id} ${s}: no bed colour`);
  }
});

test('each of the twelve worlds gains its own thing, and the moon nothing', () => {
  for (const [kind, seed, id] of TWELVE) assert.equal(worldOf(seed, kindById(kind)).feature.id, id, `${kind} ${seed}`);
  // (every colour set its own world: ten alien worlds, two of Earth's colours; each a different kind and feature pair
  // with a different name)
  const names = new Set(TWELVE.map(([k, s]) => worldOf(s, kindById(k)).world.name));
  assert.equal(names.size, 12);
  for (const s of [1, 11, 17]) assert.equal(makeLand(s, { kind: 'moon', n: 256 }).feature, null);
});

test('what he chose stays where it was: the landing place, mesas and spires, wreck site, pods, trees and land by the landing place', () => {
  // (the game's own size; seeds 1 to 300 of each kind are swept by rigs/planets-3/sweep.mjs)
  for (const kind of ['meadow', 'canyon', 'moon']) for (const seed of [1, 2, 3, 4, 7, 9, 18, 23, 37, 43]) {
    const L = makeLand(seed, { kind }), R = record(L, { pods: seed <= 4 }), M = MAIN.lands[kind][seed];
    for (const k of Object.keys(R)) assert.deepEqual(R[k], M[k], `${kind} ${seed}: its ${k} changed`);
    if (kind === 'moon' && MAIN.moon[seed]) assert.deepEqual({ H: h(L.H), NM: h(L.NM), EX: h(L.EX) }, MAIN.moon[seed], `the moon ${seed} changed`);
  }
});

test('the same seed makes the same world, and the worker\'s way answers the same', () => {
  for (const [kind, seed] of [['meadow', 43], ['canyon', 3]]) {
    const a = makeLand(seed, { kind, n: 512 }), b = makeLand(seed, { kind, n: 512 }), c = finishLand(a.data());
    assert.equal(h(a.H), h(b.H)); assert.deepEqual(a.feature, b.feature); assert.deepEqual(c.feature, a.feature); assert.equal(c.world, a.world);
  }
});

test('each world grows its own plants and trees, as many as before (ruling 12)', () => {
  for (const kind of ['meadow', 'canyon']) {
    const K = kindById(kind), sets = new Set();
    for (const W of [...K.worlds, K.earthWorld]) {
      const C = W.plants ? W : K.cover, plants = W.plants || K.cover.plants, trees = W.trees || K.cover.trees.kinds;
      // (the same number close by and further off as the kind had, so as many grow: only which ones are its own)
      for (const far of [false, true]) assert.equal(plants.filter((p) => !!p.far === far).length, K.cover.plants.filter((p) => !!p.far === far).length, `${W.name}: ${far ? 'far' : 'near'} plants`);
      for (const p of plants) { assert.ok(p.k >= 0 && p.k < 16, `${W.name}: one of the sheet's sixteen`); assert.ok(p.leaf < (kind === 'meadow' ? 3 : 2), `${W.name}: a leaf colour it has`); }
      // (the same number of tree entries, so the trees' places come out as they were)
      assert.equal(trees.length, K.cover.trees.kinds.length, `${W.name}: its trees`);
      sets.add(JSON.stringify(plants.map((p) => [p.k, p.how, p.far || false]).sort()));
      // (as many grow as the kind's, a clump being four or five plants where it is picked, and they cost about what the
      // kind's did: within 15% of its plants for a pick, and of its triangles)
      const per = (list, far, w) => { const l = list.filter((p) => !!p.far === far), t = l.reduce((a, p) => a + p.share, 0); return l.reduce((a, p) => a + p.share * w(p) * (p.how === 'clump' ? 4.5 : 1), 0) / t; };
      for (const far of [false, true]) {
        const n = per(plants, far, () => 1), n0 = per(K.cover.plants, far, () => 1), t = per(plants, far, (p) => PLANT_TRIS[p.k]), t0 = per(K.cover.plants, far, (p) => PLANT_TRIS[p.k]);
        assert.ok(n >= n0 * 0.85, `${W.name}: ${far ? 'far' : 'near'}, ${n.toFixed(2)} plants a pick, the kind's ${n0.toFixed(2)}`);
        assert.ok(t <= t0 * 1.15, `${W.name}: ${far ? 'far' : 'near'}, ${t.toFixed(0)} triangles a pick, the kind's ${t0.toFixed(0)}`);
      }
      assert.ok(C);
    }
    assert.equal(sets.size, 6, `${kind}: two worlds grow the same things`);
  }
  // the land of a world: its own cover; the moon's as it was
  assert.equal(makeLand(43, { kind: 'meadow', n: 256 }).cover.plants, kindById('meadow').worlds[4].plants);
  assert.equal(makeLand(11, { kind: 'moon', n: 256 }).cover, kindById('moon').cover);
});

test('the boulder fields: on the boulder worlds only, in fields with open ground between, painted rocky, the trees where they were', async () => {
  const { boulderField, BOULDERS } = await import('../src/planet/features.js');
  for (const [kind, seed] of [['meadow', 7], ['canyon', 37]]) {
    const L = makeLand(seed, { kind, n: 512 }), f = boulderField(seed); let n = 0, t = 0, rocky = 0;
    for (let x = -1000; x < 1000; x += 25) for (let z = -1000; z < 1000; z += 25) { t++; const v = f(x, z); if (v > 0.5) { n++; if (L.rockAt(x, z) >= BOULDERS.paint * v - 0.02) rocky++; } }
    assert.ok(n / t > 0.15 && n / t < 0.6, `${kind} ${seed}: ${(100 * n / t).toFixed(0)}% of the land in a field`);
    assert.ok(rocky / n > 0.9, `${kind} ${seed}: the fields painted rocky (${rocky} of ${n})`);
    assert.equal(L.feature.id, 'boulders'); assert.ok(L.feature.most <= 4.5);
  }
  // (the trees: the same number as main made, the rocky paint laid after the woods)
  for (const [kind, seed] of [['meadow', 7], ['canyon', 37]]) assert.equal(makeLand(seed, { kind }).trees.length / 6, MAIN.lands[kind][seed].treesAll);
});

test('the short rock spires: on the Stack canyon only, away from the landing place, the mesas and the spires; one group in sight; the autopilot clears them', async () => {
  const { STACK, stackHeight } = await import('../src/planet/shapes.js');
  const { SETDOWN } = await import('../src/planet/landing.js');
  const { WRECK } = await import('../src/planet/wreck.js');
  const F = kindById('canyon').worlds[1].feature;
  assert.ok(F.h[1] + 10 < SETDOWN.over, 'the autopilot flies over the tallest by 10 m');
  for (const seed of [4, 15, 25]) {
    const L = makeLand(seed, { kind: 'canyon' }), st = L.raised.filter((f) => f.type === 'stack'), big = L.raised.filter((f) => f.type !== 'stack'), S = L.landing, site = wreckSite(L);
    assert.ok(st.length >= F.groups[0] && st.length <= F.groups[1] * 3, `canyon ${seed}: ${st.length} stacks`);
    let near = Infinity;
    for (const f of st) {
      const d = Math.hypot(wrap(f.x - S.x), wrap(f.z - S.z));
      assert.ok(d - f.reach >= kindById('canyon').raised.keep - 1, `canyon ${seed}: a stack reaches ${(d - f.reach).toFixed(0)} m from the landing place`);
      assert.ok(Math.hypot(wrap(f.x - site.x), wrap(f.z - site.z)) > f.reach + WRECK.along + 20, `canyon ${seed}: a stack by the wreck`);
      for (const g of big) assert.ok(Math.hypot(wrap(f.x - g.x), wrap(f.z - g.z)) > f.reach * 0.5 + g.reach * 0.5, `canyon ${seed}: a stack on a ${g.type}`);
      assert.ok(f.h >= F.h[0] * 0.5 && f.h <= F.h[1] + 1e-6);
      near = Math.min(near, d - f.reach);
      // it stands up from the land as tall as it is, its top flat
      const top = L.heightAt(f.x, f.z), foot = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((a) => L.heightAt(f.x + Math.cos(a * 0.785) * (f.r * 1.3 + 3), f.z + Math.sin(a * 0.785) * (f.r * 1.3 + 3))));
      assert.ok(top - foot > f.h * 0.75, `canyon ${seed}: a stack ${f.h.toFixed(0)} m tall stands ${(top - foot).toFixed(1)} m`);
    }
    assert.ok(near < STACK.show[1] + 5, `canyon ${seed}: the nearest stack's foot ${near.toFixed(0)} m away`);
    assert.equal(L.counts.stacks, st.length);
  }
  // only there
  for (const [kind, seed] of TWELVE) if (seed !== 4) assert.equal(makeLand(seed, { kind, n: 256 }).raised.filter((f) => f.type === 'stack').length, 0, `${kind} ${seed} has stacks`);
  assert.ok(stackHeight({ r: 4, h: 20, flute: 0, flutes: 5, turn: 0, turn2: 0 }, 0, 0) >= 20, 'its cap flat at its height');
});

test('the termite mounds: domes on the Mound meadow, tall mounds on the Mound canyon, in colonies, some in sight of the ramp, none on it', async () => {
  const { moundList, MOUND_STRIDE, MOUNDS } = await import('../src/planet/features.js');
  for (const [kind, seed] of [['meadow', 2], ['meadow', 8], ['canyon', 1], ['canyon', 12]]) {
    const L = makeLand(seed, { kind }), M = moundList(L), S = L.landing, F = L.feature, n = M.length / MOUND_STRIDE, q = new Set(); let near = 0;
    assert.ok(n > 200, `${kind} ${seed}: ${n} mounds`);
    assert.deepEqual(moundList(L), M, 'the same seed, the same mounds');
    for (let i = 0; i < M.length; i += MOUND_STRIDE) {
      const x = M[i], z = M[i + 2], h = M[i + 3], dx = wrap(x - S.x), dz = wrap(z - S.z), d = Math.hypot(dx, dz);
      assert.ok(d >= MOUNDS.keep, `${kind} ${seed}: a mound ${d.toFixed(0)} m from the landing place`);
      assert.ok(h >= F.h[0] * 0.35 - 1e-6 && h <= F.h[1] + 1e-6, `${kind} ${seed}: a mound ${h.toFixed(1)} m tall`);
      assert.ok(L.slopeAt(x, z) <= MOUNDS.steep + 1e-6 && L.rockAt(x, z) <= MOUNDS.rock + 1e-6 && L.landingAt(x, z) <= 0.02, `${kind} ${seed}: a mound where none may stand`);
      assert.ok(M[i + 4] >= 0 && M[i + 4] <= 3 && M[i + 1] <= L.heightAt(x, z) + 1e-3, 'one of four shapes, its foot in the ground');
      if (d <= MOUNDS.show) { near++; q.add((dx > 0 ? 1 : 0) + (dz > 0 ? 2 : 0)); }
    }
    assert.ok(near >= MOUNDS.near - 4 && q.size >= 3, `${kind} ${seed}: ${near} within ${MOUNDS.show} m, in ${q.size} quarters`);
  }
  for (const [kind, seed] of TWELVE) if (seed !== 2 && seed !== 1) assert.equal(moundList(makeLand(seed, { kind, n: 256 })).length, 0, `${kind} ${seed} has mounds`);
  // the meshes' triangles within their budget on each level
  const { MOUND_LOOK, MOUND_SHAPES } = await import('../src/planet/features.js');
  for (const [lv, most] of Object.entries(MOUND_LOOK.most)) { const [S, R] = lv === 'high' ? MOUND_SHAPES.high : MOUND_SHAPES.other; assert.ok(most * (S * R * 2 + S) <= { high: 60000, medium: 25000, low: 8000 }[lv], `${lv}: mounds' triangles`); }
});
