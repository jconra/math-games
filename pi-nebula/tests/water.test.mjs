// PLANETS 3 ruling 8, THE WATER (the game's maker, 2026-11-30: "Others might have actual lakes and ponds"): ponds on the
// Pond meadow, lakes on the Lake meadow and Earth's meadow, oasis pools on the Oasis canyon. Each a shallow bowl (at most
// 0.8 m, 0.35 m within 4 m of its shore, never steeper than 12 degrees) under a level set by its rim, so it never spills;
// she wades (no wall), the camera, the ship and the autopilot treat its surface as ground; nothing stands in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLand, finishLand, WIDTH, KEEP_NEW } from '../src/planet/land.js';
import { kindById } from '../src/planet/kinds.js';
import { stampBasins, basinShape, plantSpot, LAKE, SHORE } from '../src/planet/features.js';
import { groundSolid, planDown, SETDOWN } from '../src/planet/landing.js';
import { podsPlan } from '../src/planet/pods.js';
import { wreckOn } from './planets3-help.mjs';

const wrap = (d) => d - WIDTH * Math.round(d / WIDTH);
const WATER = [['meadow', 473, 'ponds'], ['meadow', 846, 'lakes'], ['meadow', 404, 'lakes'], ['meadow', 23, 'ponds'], ['meadow', 13, 'ponds'], ['meadow', 5, 'lakes'], ['meadow', 28, 'lakes'], ['canyon', 18, 'oasis'], ['canyon', 11, 'oasis'], ['meadow', 50, 'lakes']];
const lands = new Map();
const landOf = (kind, seed) => { const k = kind + seed; if (!lands.has(k)) lands.set(k, makeLand(seed, { kind })); return lands.get(k); };

test('the water worlds have water, and no other world does', () => {
  for (const [kind, seed, id] of WATER) {
    const L = landOf(kind, seed), F = L.feature;
    assert.equal(F.id, id);
    assert.ok(L.lakes.length >= F.count[0] + (F.ponds ? F.ponds[0] : 0) - 1 && L.lakes.length <= F.count[1] + (F.ponds ? F.ponds[1] : 0), `${kind} ${seed}: ${L.lakes.length} waters`);
    assert.ok(L.lakes.every((b) => b.depth > 0 && b.depth <= LAKE.deepest));
    assert.equal(L.lakes.filter((b) => b.view).length >= 1, true, `${kind} ${seed}: one in sight of the landing place`);
  }
  for (const [kind, seed] of [['meadow', 2], ['meadow', 7], ['meadow', 43], ['canyon', 3], ['canyon', 4], ['canyon', 1], ['canyon', 37], ['canyon', 9]]) {
    const L = makeLand(seed, { kind, n: 256 });
    assert.equal(L.lakes.length, 0, `${kind} ${seed}`);
    assert.equal(L.waterAt(L.landing.x, L.landing.z), -Infinity);
  }
});

test('the water never spills, is never deeper than 0.8 m, shallow by its shore, never steep, and a straight walk leads out from every middle', () => {
  for (const [kind, seed] of WATER) {
    const L = landOf(kind, seed), S = L.landing, out = basinShape(seed), N = L.N, T = L.gap;
    // (never one over another: each clear of the rest by both their reaches)
    for (const b of L.lakes) for (const c of L.lakes) if (b !== c) assert.ok(Math.hypot(wrap(b.x - c.x), wrap(b.z - c.z)) >= b.reach + c.reach - 1e-6, `${kind} ${seed}: two waters overlap`);
    for (const b of L.lakes) {
      // never across the landing place's keep
      assert.ok(Math.hypot(wrap(b.x - S.x), wrap(b.z - S.z)) >= KEEP_NEW + b.reach - 1, `${kind} ${seed}: water within the keep`);
      const n = Math.ceil((b.reach + 6) / T), ci = Math.round((b.x + WIDTH / 2) / T), cj = Math.round((b.z + WIDTH / 2) / T);
      for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
        const ii = (ci + di) & (N - 1), jj = (cj + dj) & (N - 1), x = (ci + di) * T - WIDTH / 2, z = (cj + dj) * T - WIDTH / 2, e = out(b, x - b.x, z - b.z, ii / N, jj / N), h = L.H[jj * N + ii];
        if (L.lakes.some((c) => c !== b && Math.hypot(wrap(x - c.x), wrap(z - c.z)) < c.reach)) continue;
        // (never spills: outside its outline, over its bank, the land is never under its level)
        if (e > 0 && e <= b.edge) assert.ok(h >= b.level - 1e-4, `${kind} ${seed}: land ${(b.level - h).toFixed(2)} m under the water's level on its bank`);
        if (e <= 0) {
          assert.ok(b.level - h <= LAKE.deepest + 1e-4, `${kind} ${seed}: ${(b.level - h).toFixed(2)} m deep`);
          if (-e <= 4) assert.ok(b.level - h <= 0.35 + 1e-4, `${kind} ${seed}: ${(b.level - h).toFixed(2)} m deep within 4 m of the shore`);
        }
      }
      // a straight walk out from the middle on 16 bearings: never steeper than 12 degrees, out of the water by its reach
      for (let a = 0; a < 16; a++) {
        const c = Math.cos(a * Math.PI / 8), s = Math.sin(a * Math.PI / 8); let was = L.heightAt(b.x, b.z), dry = false;
        for (let d = 0.5; d <= b.reach; d += 0.5) {
          const x = b.x + c * d, z = b.z + s * d, h = L.heightAt(x, z);
          if (L.waterAt(x, z) > h) assert.ok(Math.abs(h - was) / 0.5 <= Math.tan(12 * Math.PI / 180) + 1e-3, `${kind} ${seed}: the bed ${(Math.atan(Math.abs(h - was) / 0.5) * 180 / Math.PI).toFixed(1)} degrees steep`);
          else { dry = true; break; }
          was = h;
        }
        assert.ok(dry, `${kind} ${seed}: no way out of the water`);
      }
      // its middle is water, the surface its level
      assert.equal(L.waterAt(b.x, b.z), b.level); assert.equal(L.surfaceAt(b.x, b.z), b.level);
    }
    // the worker's way answers the same
    const W = finishLand(L.data());
    for (const b of L.lakes) { assert.equal(W.waterAt(b.x, b.z), L.waterAt(b.x, b.z)); assert.equal(W.edgeAt(b.x + 3, b.z), L.edgeAt(b.x + 3, b.z)); }
    assert.equal(W.view && W.view.x, L.view && L.view.x);
  }
});

test('no pod, wreck, walk, tree or plant in the water', () => {
  for (const [kind, seed] of WATER) {
    const L = landOf(kind, seed), Wk = wreckOn(L), pods = podsPlan(L, seed, Wk);
    for (let i = 0; i < Wk.tris.length; i += 3) assert.equal(L.waterAt(Wk.tris[i], Wk.tris[i + 2]), -Infinity, `${kind} ${seed}: the wreck in the water`);
    for (const p of pods.pods) for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) assert.equal(L.waterAt(p.x + ox, p.z + oz), -Infinity, `${kind} ${seed}: a pod in the water`);
    // (the walks run from the ramp's foot to the pods, all within the landing place's keep)
    for (const p of pods.pods) for (let t = 0; t <= 1; t += 0.05) assert.equal(L.waterAt(L.landing.x + (p.x - L.landing.x) * t, L.landing.z + (p.z - L.landing.z) * t), -Infinity);
    for (let k = 0; k < L.trees.length; k += 6) assert.ok(L.edgeAt(L.trees[k], L.trees[k + 2]) > 1, `${kind} ${seed}: a tree in the water`);
    // plants: none in the water nor its first metres; only the shore plants on the shore
    for (const b of L.lakes) for (let a = 0; a < 24; a++) for (const f of [0, 0.5, 0.9, 1.1, 1.3]) {
      const x = b.x + Math.cos(a * 0.2618) * b.r * f, z = b.z + Math.sin(a * 0.2618) * b.r * f, spot = plantSpot(L, x, z);
      if (L.waterAt(x, z) > L.heightAt(x, z)) assert.equal(spot, 'no', `${kind} ${seed}: a plant may stand in the water`);
      if (spot === 'shore') assert.ok(L.edgeAt(x, z) >= SHORE.from && L.edgeAt(x, z) < SHORE.to);
    }
  }
});

test('the ship and the autopilot treat the water\'s surface as ground', () => {
  const L = landOf('meadow', 5), b = L.lakes[0], G = groundSolid(L);
  assert.ok(L.heightAt(b.x, b.z) < b.level - 0.3, 'a bowl under the water');
  assert.ok(Math.abs(G.dist(b.x, b.level + 1, b.z) - 1) < 1e-6, 'a metre over the water is a metre over the ground');
  assert.deepEqual(G.away(b.x, b.level + 1, b.z, [0, 0, 0]), [0, 1, 0]);
  assert.ok(G.clear([b.x - 5, b.level + 0.5, b.z], [b.x + 5, b.level + 0.5, b.z], 1) < 1, 'the eye kept over the surface');
  // the autopilot's way up over the lake, to a pad (put on purpose) below its surface just across it: its safe height is
  // over the water's surface, not over the bed under it (the second reader: with the pad beyond the lake, read from the
  // bed or the surface the way up was the same, so the check could not fail)
  const legs = planDown({ p: [b.x, b.level + 2, b.z], cfg: { pad: [b.x + 2, b.level - 5, b.z], q0: [0, 0, 0, 1] } }, L);
  assert.ok(L.waterAt(b.x + 1, b.z) === b.level && L.heightAt(b.x + 1, b.z) < b.level - 0.3, 'the way across over the water');
  assert.ok(Math.abs(legs[0].to[1] - (b.level + SETDOWN.over)) < 1e-6, `the way up to ${(legs[0].to[1] - b.level).toFixed(2)} m over the water, not ${SETDOWN.over}`);
  // and on a world with no water, as before
  const D = makeLand(7, { kind: 'meadow', n: 512 }), G2 = groundSolid(D), x = D.landing.x + 200, z = D.landing.z;
  assert.ok(Math.abs(G2.dist(x, D.heightAt(x, z) + 3, z) - 3 * D.normalAt(x, z)[1]) < 1e-9);
  assert.equal(D.surfaceAt(x, z), D.heightAt(x, z));
});

test('water stamped across the land\'s 2 km edge is the same on both sides', () => {
  const L = makeLand(23, { kind: 'meadow', n: 512 }), ctx = { N: L.N, P: WIDTH, T: L.gap, H: Float32Array.from(L.H), seed: 23 };
  const b = { type: 'lake', x: 1015, z: 0, r: 20, edge: 14, reach: 50, level: 3, depth: 0.8, turn: 0 };
  stampBasins(ctx, [b]);
  const at = (x, z) => { const T = L.gap, i = Math.round((x + WIDTH / 2) / T) & (L.N - 1), j = Math.round((z + WIDTH / 2) / T) & (L.N - 1); return ctx.H[j * L.N + i]; };
  // (its level no higher than asked: taken down to its bank's lowest land, if lower)
  assert.ok(b.level <= 3);
  for (const x of [1010, 1020, 1024, 1026, 1028]) for (const z of [-4, 0, 4]) assert.ok(at(x, z) < b.level && at(x, z) >= b.level - LAKE.deepest - 1e-4, `across the edge at x ${x}`);
  // the same lake stamped one land's width the other way: the same heights everywhere, so its two sides of the edge are
  // one lake (the second reader: at(x) against at(x - WIDTH) read the same sample twice, and could not fail)
  const ctx2 = { N: L.N, P: WIDTH, T: L.gap, H: Float32Array.from(L.H), seed: 23 }, b2 = { ...b, x: b.x - WIDTH, level: 3 };
  stampBasins(ctx2, [b2]);
  assert.equal(b2.level, b.level);
  let differ = 0; for (let k = 0; k < ctx.H.length; k++) if (ctx.H[k] !== ctx2.H[k]) differ++;
  assert.equal(differ, 0, `${differ} heights differ with the lake stamped a land's width over`);
});

// THE WATER CHOSEN AS IN SIGHT IS IN SIGHT (the third reader, rigs/review-1130d/REVIEW.md 3 and 4): where the water in sight
// of the landing place was chosen as seen from her eye beside the ship, the line to some of it (its near half, middle or
// far half) clears the finished land by WATER_SEEN.over all the way to its near shore (src/planet/features.js seenFrom,
// read as it reads the land: SEEN_STEPS steps along the line); it failed on 11 of 26 Pond meadow ponds chosen so
test('the water chosen as in sight of the landing place is in sight on the finished land', async () => {
  const { WATER_SEEN, SEEN_STEPS } = await import('../src/planet/features.js');
  const { worldOf } = await import('../src/planet/kinds.js');
  const seenOn = (L, b) => { const S = L.landing, dx = wrap(b.x - S.x), dz = wrap(b.z - S.z), d = Math.hypot(dx, dz), y0 = S.y + 1.7;
    for (const f of [-0.5, 0, 0.5]) { const D = d + b.r * f; let ok = true;
      for (let i = 1; i < SEEN_STEPS && ok; i++) { const t = i / SEEN_STEPS, x = S.x + dx / d * D * t, z = S.z + dz / d * D * t; if (L.waterAt(x, z) > L.heightAt(x, z)) break; if (L.heightAt(x, z) > y0 + (b.level - y0) * t - WATER_SEEN.over) ok = false; }
      if (ok) return true; }
    return false; };
  // (Pond meadow seeds looked at until three chose their water as seen: where the landing place is a hollow's floor
  // (2026-12-02, the landing place varied) the water is seldom below it)
  let chosen = 0, looked = 0;
  for (let s = 1; looked < 80 && chosen < 3; s++) {
    if (worldOf(s, kindById('meadow')).feature.id !== 'ponds') continue; looked++;
    const L = makeLand(s, { kind: 'meadow' }), b = L.view;
    if (!b || !b.seen) continue; chosen++;
    assert.ok(seenOn(L, b), `Pond meadow ${s}: its water in sight was chosen as seen and is not, on the finished land`);
  }
  assert.ok(chosen >= 3, `only ${chosen} of ${looked} Pond meadow seeds chose their water as seen`);
});
