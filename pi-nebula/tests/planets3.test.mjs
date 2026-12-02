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
import { wreckOn } from './planets3-help.mjs';
export { wreckOn };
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

// (THE LANDING PLACE VARIED, the game's maker 2026-12-02: "Anywhere that is flat ... I'd like to vary the landing zone":
// where the seed asks for plain ground, the landing place is main's and all that follows it stays where it was; where it
// asks for high ground, a hollow, a bed's floor or another level place, the landing place moves and the mesas and spires
// (placed round it), the wreck, the pods, the trees by it and the land round it move with it: those seeds are checked by
// the landing tests below, not against main)
test('what he chose stays where it was, where the landing place is plain ground: the landing place, mesas and spires, wreck site, pods, trees and land by the landing place', () => {
  // (the game's own size; seeds 1 to 300 of each kind are swept by rigs/planets-3/sweep.mjs)
  let plain = 0;
  for (const kind of ['meadow', 'canyon', 'moon']) for (const seed of [1, 2, 3, 4, 7, 9, 18, 23, 37, 43]) {
    const L = makeLand(seed, { kind }); if (L.landing.how !== 'plain') continue; plain++;
    const R = record(L, { pods: seed <= 4 }), M = MAIN.lands[kind][seed];
    // (on a dry-bed world the ship sets down on a bed: the game's maker, "Its fine if the ship lands in a dry lake bed";
    // there only the land round the landing place, and so where the wreck and pods lie and the trees by it, change)
    const onBed = L.basins.some((b) => b.landing), keys = onBed ? ['landing', 'raised'] : Object.keys(R);
    for (const k of keys) assert.deepEqual(R[k], M[k], `${kind} ${seed}: its ${k} changed`);
    if (kind === 'moon' && MAIN.moon[seed]) assert.deepEqual({ H: h(L.H), NM: h(L.NM), EX: h(L.EX) }, MAIN.moon[seed], `the moon ${seed} changed`);
  }
  assert.ok(plain >= 8, `only ${plain} of 30 on plain ground`);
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
  // (the trees: about as many as main made, the rocky paint laid after the woods; not exactly as many since the mesas'
  // and the canyon's steps' hard edges (PLAN5) reshape the land past 140 m of the landing place, and so where a few grow
  // there; within 140 m, every one where it was: 'what he chose stays')
  for (const [kind, seed] of [['meadow', 7], ['canyon', 37]]) { const n = makeLand(seed, { kind }).trees.length / 6, n0 = MAIN.lands[kind][seed].treesAll; assert.ok(Math.abs(n - n0) <= n0 * 0.05, `${kind} ${seed}: ${n} trees, main ${n0}`); }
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

// (the bed under the landing place only where the landing place is low ground, the land rising round it on all sides (the
// game's maker, 2026-12-01: "it only makes sense to have a "dry lake bed" in the low areas where water would have
// accumulated"); where the seed asks for a bed's floor (2026-12-02, "vary the landing zone") it is looked for in a hollow;
// where the landing place is plain ground and no hollow, the land within 140 m as main's)
test('the dry beds: on the dry-bed worlds only, completely flat, in hollows with the land rising round them, one in sight, one under the landing place where it is low ground', async () => {
  const { BASIN, LANDING_BED, stampBasins, basinShape } = await import('../src/planet/features.js');
  const M = (L, x, z) => L.MK[(Math.round((z + WIDTH / 2) / L.gap) & (L.N - 1)) * L.N + (Math.round((x + WIDTH / 2) / L.gap) & (L.N - 1))] / 255;
  let hills = 0, beds = 0;
  let underN = 0;
  for (const [kind, seed] of [['meadow', 43], ['meadow', 124], ['meadow', 54], ['canyon', 3], ['canyon', 36], ['canyon', 9]]) {
    const L = makeLand(seed, { kind }), F = L.feature, S = L.landing, under = L.basins.filter((b) => b.landing), others = L.basins.filter((b) => !b.landing);
    const low = under.length === 1; underN += low ? 1 : 0;
    if (S.how === 'bed') assert.ok(low, `${kind} ${seed}: landing on a bed's floor with no bed under it`);
    if (S.how === 'high') assert.ok(!low, `${kind} ${seed}: a bed on high ground`);
    assert.ok(others.length >= F.count[0] && others.length <= F.count[1], `${kind} ${seed}: ${others.length} beds`);
    if (low) {
      assert.equal(under[0].x, S.x); assert.equal(under[0].z, S.z); assert.equal(under[0].level, S.y);
      assert.ok(under[0].r >= LANDING_BED.least && M(L, S.x, S.z) === 1, `${kind} ${seed}: the landing place on its bed`);
    } else if (S.how === 'plain') assert.equal(record(L, { pods: false }).near, MAIN.lands[kind][seed].near, `${kind} ${seed}: on plain ground with no bed, the land round the landing place as main's`);
    for (const b of L.basins) {
      // completely flat: within 3 cm over the whole flat
      let lo = Infinity, hi = -Infinity;
      for (let x = -b.reach; x <= b.reach; x += 2) for (let z = -b.reach; z <= b.reach; z += 2) if (M(L, b.x + x, b.z + z) >= 0.84) { const h = L.heightAt(b.x + x, b.z + z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      assert.ok(hi - lo < 0.03, `${kind} ${seed}: a bed ${(hi - lo).toFixed(3)} m from flat`);
      assert.ok(Math.abs(lo - b.level) < 0.03, 'at its level');
      // a hollow: over its bank (the band just outside its ragged outline) the land is never under its level (not the bed
      // under the landing place, at the landing place's own level: its bank eases toward the land both ways, the next test)
      if (!b.landing) { const out = basinShape(seed), N = L.N, T = L.gap, n = Math.ceil(b.reach / T), ci = Math.round((b.x + WIDTH / 2) / T), cj = Math.round((b.z + WIDTH / 2) / T);
        for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
          const ii = (ci + di) & (N - 1), jj = (cj + dj) & (N - 1), x = (ci + di) * T - WIDTH / 2, z = (cj + dj) * T - WIDTH / 2, e = out(b, x - b.x, z - b.z, ii / N, jj / N);
          if (e <= 0 || e > b.edge || L.basins.some((c) => c !== b && Math.hypot(wrap(x - c.x), wrap(z - c.z)) < c.reach)) continue;
          assert.ok(L.H[jj * N + ii] >= b.level - 1e-4, `${kind} ${seed}: land ${(b.level - L.H[jj * N + ii]).toFixed(2)} m under a bed's level on its bank`);
        } }
      if (!b.landing) {
        assert.ok(Math.hypot(wrap(b.x - S.x), wrap(b.z - S.z)) >= kindById(kind).raised.keep + b.reach - 1, `${kind} ${seed}: a bed within the landing place's keep`);
        let ring = 0; for (let a = 0; a < 24; a++) ring += L.heightAt(b.x + Math.cos(a * 0.2618) * (b.reach + 30), b.z + Math.sin(a * 0.2618) * (b.reach + 30)) - b.level;
        beds++; if (ring / 24 >= BASIN.hills) hills++;
      }
    }
    // nothing grows or stands on a bed: no tree, no growth
    for (let k = 0; k < L.trees.length; k += 6) assert.ok(L.basinAt(L.trees[k], L.trees[k + 2]) < 0.5, `${kind} ${seed}: a tree on a bed`);
    for (const b of L.basins) assert.ok(L.growthAt(b.x, b.z) < 0.02, 'something grows on a bed');
    // one in sight of the landing place
    assert.ok(Math.min(...others.map((b) => Math.hypot(wrap(b.x - S.x), wrap(b.z - S.z)) - b.r)) < BASIN.show[1] + 100, `${kind} ${seed}: no bed in sight`);
    // the worker's way reads the same
    const W = finishLand(L.data()); for (const b of L.basins) assert.equal(W.basinAt(b.x, b.z), L.basinAt(b.x, b.z));
  }
  assert.ok(hills >= beds * 0.8, `hills round ${hills} of ${beds} beds`);
  assert.ok(underN >= 1, 'no seed here sets down on a bed');
  // none on the other worlds (the water worlds' are the second builder's)
  for (const [kind, seed] of [['meadow', 2], ['meadow', 7], ['canyon', 4], ['canyon', 1], ['canyon', 37]]) assert.equal(makeLand(seed, { kind, n: 256 }).basins.length, 0);
  // the 2 km edge: a bed stamped across it is flat on both sides
  const L = makeLand(43, { kind: 'meadow', n: 512 }), ctx = { N: L.N, P: WIDTH, T: L.gap, H: Float32Array.from(L.H), seed: 43 };
  const across = { type: 'bed', x: 1020, z: 0, r: 30, edge: 15, reach: 60, level: 3, depth: 0, turn: 0 };
  stampBasins(ctx, [across]);
  const at = (x, z) => { const T = L.gap, i = Math.round((x + WIDTH / 2) / T) & (L.N - 1), j = Math.round((z + WIDTH / 2) / T) & (L.N - 1); return ctx.H[j * L.N + i]; };
  // (its level no higher than asked: taken down to its bank's lowest land, if lower)
  assert.ok(across.level <= 3);
  for (const x of [1000, 1010, 1022, 1024, 1030, 1040]) for (const z of [-10, 0, 10]) assert.equal(at(x, z), across.level, `across the edge at x ${x}`);
});

// THE BED UNDER THE LANDING PLACE'S BANK (the second reader, rigs/review-1130c/REVIEW.md 1): held up to the landing
// place's level where the land fell away, it was a flat shelf ending in a new cliff (up to 74 m on the canyons). Its bank
// eases toward the land both ways now, lifting it no more than the bed itself may fill. Measured on the land round the
// landing places of worlds with no bed (the same land, the same cliffs and steps), stamped with the bed as a bed world's.
const LIFT_STEP = 0.5;
test('the bed under the landing place: its bank never lifts the land more than the bed may fill, so it leaves no shelf and no new cliff', async () => {
  const { LANDING_BED, landingBed, stampBasins, basinShape } = await import('../src/planet/features.js');
  let lifted = 0, fell = 0;
  for (const [kind, seed] of [['canyon', 1], ['canyon', 4], ['canyon', 37], ['canyon', 12], ['canyon', 15], ['canyon', 25], ['meadow', 2], ['meadow', 7], ['meadow', 8], ['meadow', 16]]) {
    const L = makeLand(seed, { kind }), N = L.N, T = L.gap, m = N - 1, before = L.H, ctx = { N, P: WIDTH, T, H: Float32Array.from(L.H), seed };
    const b = landingBed(ctx, L.landing, kind); stampBasins(ctx, [b]);
    const out = basinShape(seed), n = Math.ceil(b.reach / T), ci = Math.round((b.x + WIDTH / 2) / T), cj = Math.round((b.z + WIDTH / 2) / T);
    const eAt = (di, dj) => out(b, (ci + di) * T - WIDTH / 2 - b.x, (cj + dj) * T - WIDTH / 2 - b.z, ((ci + di) & m) / N, ((cj + dj) & m) / N);
    let most = 0, newStep = 0, liftStep = 0;
    for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
      const k = ((cj + dj) & m) * N + ((ci + di) & m), e = eAt(di, dj);
      if (e <= 0 || e > b.edge) continue;
      most = Math.max(most, ctx.H[k] - before[k]);
      if (before[k] < b.level - LANDING_BED.fill) fell++;
      // (and no step between neighbours on it the land did not have, more than the fill; and where it lifts the land
      // (both neighbours under the bed's level before), no new step over LIFT_STEP: its lift tapers out to the bank's edge
      // (the third reader, rigs/review-1130d/REVIEW.md 4: lifted 1.5 m with no taper made a 1.50 m step all round, and passed)
      for (const [a, c] of [[1, 0], [0, 1]]) {
        const k2 = ((cj + dj + c) & m) * N + ((ci + di + a) & m), d = Math.abs(ctx.H[k] - ctx.H[k2]) - Math.abs(before[k] - before[k2]);
        newStep = Math.max(newStep, d); if (before[k] < b.level && before[k2] < b.level) liftStep = Math.max(liftStep, d);
      }
    }
    assert.ok(most <= LANDING_BED.fill + 1e-4, `${kind} ${seed}: its bank lifts the land ${most.toFixed(2)} m (the bed may fill ${LANDING_BED.fill} m)`);
    assert.ok(newStep <= LANDING_BED.fill + 0.05, `${kind} ${seed}: a new step of ${newStep.toFixed(2)} m on its bank`);
    assert.ok(liftStep <= LIFT_STEP, `${kind} ${seed}: a new step of ${liftStep.toFixed(2)} m where its bank lifts the land (at most ${LIFT_STEP})`);
    if (most > 0.5) lifted++;
  }
  // (the land does fall away past these beds' outlines, so the rule is put to the test)
  assert.ok(fell > 1000 && lifted >= 5, `the land falls away by only ${fell} bank samples, lifted on ${lifted} of 10`);
});

// THE THIRD READER'S FINDINGS (rigs/review-1130d/REVIEW.md 4): the two rules of the second fix round with no test that
// failed when they were broken. On worlds with no basins (the same land, its mesas and spires), the basins of a basin
// world laid and stamped as src/planet/land.js lays them, the land before and after compared:
//   - no basin but the bed under the landing place lifts its bank (each level taken down to its whole bank's lowest land,
//     less a little: held up to a level from the circles round it, 1,203 of 2,807 banks were small dams);
//   - none is cut deeper into a hillside than BASIN.uneven (one whose bank reaches down a drop is not made there: else
//     its level was taken down the drop, pits up to 30 m on the canyons).
test('no basin but the one under the landing place lifts its bank, and none is cut into a hillside deeper than it may be', async () => {
  const { basinList, stampBasins, basinShape, BASIN } = await import('../src/planet/features.js');
  const { KEEP_NEW } = await import('../src/planet/land.js');
  const sample = (H, N, x, z) => { const T = WIDTH / N, fx = (x + WIDTH / 2) / T, fz = (z + WIDTH / 2) / T, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, m = N - 1; const a = H[(j & m) * N + (i & m)], b = H[(j & m) * N + ((i + 1) & m)], c = H[((j + 1) & m) * N + (i & m)], d = H[((j + 1) & m) * N + ((i + 1) & m)]; return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz; };
  let banks = 0;
  // (meadow 4 and 11 with the Lake meadow's lakes: where, without the rule, a lake is cut 18.4 and 18.8 m into the land)
  for (const [kind, seed, w] of [['meadow', 2, 0], ['meadow', 7, 4], ['meadow', 8, 3], ['meadow', 4, 3], ['meadow', 11, 3], ['canyon', 1, 2], ['canyon', 4, 0], ['canyon', 37, 2]]) {
    const L = makeLand(seed, { kind }), K = kindById(kind), F = K.worlds[w].feature, N = L.N, T = L.gap, m = N - 1, before = L.H;
    const ctx = { N, P: WIDTH, T, H: Float32Array.from(L.H), seed }, list = basinList(ctx, L.landing, F, Math.max(K.raised.keep, KEEP_NEW), L.raised, kind);
    assert.ok(list.length >= F.count[0], `${kind} ${seed}: ${list.length} of ${F.id}`);
    // (the hillside each is cut into, read before, as basinList reads it: the highest of the land round its outline)
    const tops = list.map((b) => { let top = -Infinity; for (let q = 0; q < 32; q++) top = Math.max(top, sample(before, N, b.x + Math.cos(q * 0.19635) * b.r, b.z + Math.sin(q * 0.19635) * b.r)); return top; });
    stampBasins(ctx, list);
    const out = basinShape(seed), uneven = BASIN.uneven[kind];
    list.forEach((b, q) => {
      assert.ok(tops[q] - b.level <= uneven + BASIN.under + 1e-3, `${kind} ${seed}: a ${b.type} cut ${(tops[q] - b.level).toFixed(1)} m into the land (at most ${uneven + BASIN.under})`);
      const n = Math.ceil(b.reach / T), ci = Math.round((b.x + WIDTH / 2) / T), cj = Math.round((b.z + WIDTH / 2) / T);
      for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
        const x = (ci + di) * T - WIDTH / 2 - b.x, z = (cj + dj) * T - WIDTH / 2 - b.z; if (Math.hypot(x, z) > b.reach) continue;
        const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii, e = out(b, x, z, ii / N, jj / N);
        if (e <= 0 || e > b.edge) continue;
        banks++; assert.ok(ctx.H[k] - before[k] <= 1e-4, `${kind} ${seed}: a ${b.type}'s bank lifts the land ${(ctx.H[k] - before[k]).toFixed(2)} m (a dam)`);
      }
    });
  }
  assert.ok(banks > 20000, `only ${banks} bank samples looked at`);
});

// THE DRY BEDS ONLY IN LOW GROUND (PLAN5; the game's maker, 2026-12-01: "it only makes sense to have a "dry lake bed" in
// the low areas where water would have accumulated and then dried out"): every bed, the one under the landing place where
// there is one and all the others, on the finished land: along every bearing out from its outline, over its bank and
// CUP.past beyond, the land rises CUP.rise over its level before it ever falls CUP.tol under it
test('every dry bed lies in low ground, the land rising round it on all sides', async () => {
  const { CUP, cupOf, outlineAt } = await import('../src/planet/features.js');
  let beds = 0, under = 0;
  for (const [kind, seed] of [['meadow', 43], ['meadow', 124], ['meadow', 54], ['meadow', 12], ['canyon', 3], ['canyon', 9], ['canyon', 36], ['canyon', 78]]) {
    const L = makeLand(seed, { kind });
    assert.equal(L.feature.basin, 'bed', `${kind} ${seed} is a dry-bed world`);
    for (const b of L.basins) {
      const c = cupOf(L.heightAt, outlineAt(seed, b), b, true); beds++; if (b.landing) under++;
      assert.ok(c >= CUP.rise, `${kind} ${seed}: a bed${b.landing ? ' under the landing place' : ''} the land round it rising only ${c.toFixed(2)} m on its lowest side`);
    }
  }
  assert.ok(beds > 50 && under >= 1, `${beds} beds, ${under} under the landing place`);
});

// THE LANDING PLACE ANYWHERE FLAT, AND VARIED (the game's maker, 2026-12-02: "Anywhere that is flat. I'd prefer it if it
// wasn't always the same exact experience so I'd like to vary the landing zone"): the seed picks a kind of flat place from
// those its world has (src/planet/land.js LANDING_KINDS), and the landing place is one of that kind, or plain ground
// where the world has none of it
test('the landing place is a flat place of the kind its seed picks, and the kinds vary from world to world', async () => {
  const { landingKind, LANDING_KINDS } = await import('../src/planet/land.js');
  const { CUP, cupOf, outlineAt } = await import('../src/planet/features.js');
  // (every kind each world group offers is asked for over seeds 1-300, and no other)
  for (const [kind, group] of [['meadow', 'meadow'], ['meadow', 'meadowBed'], ['canyon', 'canyon'], ['canyon', 'canyonBed'], ['moon', 'moon']]) {
    const K = kindById(kind), asked = new Set();
    for (let s = 1; s <= 300; s++) { const W = worldOf(s, K), bed = !!(W.feature && W.feature.basin === 'bed'); if (kind !== 'moon' && bed !== group.endsWith('Bed')) continue; asked.add(landingKind(s, K, W)); }
    assert.deepEqual([...asked].sort(), LANDING_KINDS[group].map(([, k]) => k).sort(), `${group}: the kinds asked for`);
  }
  // (seeds of each kind as they come out: each is what it says)
  const ways = Array.from({ length: 16 }, (_, a) => [Math.cos(a * Math.PI / 8), Math.sin(a * Math.PI / 8)]);
  const hows = new Set();
  for (const [kind, seed, how] of [['meadow', 12, 'plain'], ['meadow', 43, 'bed'], ['meadow', 1, 'high'], ['meadow', 2, 'low'], ['meadow', 23, 'low'], ['meadow', 6, 'low'], ['meadow', 39, 'low'], ['canyon', 4, 'plain'], ['canyon', 1, 'high'], ['canyon', 13, 'high'], ['canyon', 3, 'bed'], ['moon', 3, 'plain'], ['moon', 1, 'level'], ['moon', 13, 'high']]) {
    const L = makeLand(seed, { kind }), S = L.landing, at = (x, z) => L.heightAt(x, z); hows.add(kind + ' ' + S.how);
    assert.equal(S.how, how, `${kind} ${seed}: its landing place came out ${S.how}`);
    if (how === 'plain') assert.deepEqual([S.x, S.z], MAIN.lands[kind][seed].landing.slice(0, 2), `${kind} ${seed}: plain ground where it always was`);
    // high ground: the land 110 to 160 m out lower than it on average (the stamped mesas and spires round it may stand there)
    if (how === 'high') { let ring = 0; for (const [c, s] of ways) ring += at(S.x + c * 110, S.z + s * 110) + at(S.x + c * 160, S.z + s * 160); assert.ok(S.y - ring / 32 >= 1, `${kind} ${seed}: high ground only ${(S.y - ring / 32).toFixed(1)} m over the land round it`); }
    // a hollow's floor: the land rising at least a metre on at least 13 of 16 ways out before it falls a metre under
    if (how === 'low') { let up = 0; for (const [c, s] of ways) { let top = -Infinity; for (let d = 60; d <= 180; d += 20) { const h = at(S.x + c * d, S.z + s * d) - S.y; if (h < -1) break; top = Math.max(top, h); } if (top >= 1) up++; } assert.ok(up >= 13, `${kind} ${seed}: the land rises round its floor on only ${up} of 16 ways`); }
    // a bed's floor: the bed under the ship, in low ground
    if (how === 'bed') { const b = L.basins.find((q) => q.landing); assert.ok(b, `${kind} ${seed}: no bed under the ship`); assert.ok(cupOf(L.heightAt, outlineAt(seed, b), b, true) >= CUP.rise, `${kind} ${seed}: the bed under the ship not in low ground`); }
    // the moon's other level place: not where plain ground would have been
    if (how === 'level') assert.notDeepEqual([S.x, S.z], MAIN.lands[kind][seed].landing.slice(0, 2), `${kind} ${seed}: another level place, not plain ground's`);
  }
  assert.equal(hows.size, 10, 'the kinds come out (meadow 4, canyon 3, moon 3)');
});
