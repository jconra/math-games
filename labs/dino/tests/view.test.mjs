// DINO VIEW 1: nothing switches on or off in view. Walks the eye over the real island (no browser) with the lab's own
// lay-out rules (reach.js) and the Flora Library's own rise (labs/flora/lib/rise.js), and checks that no plant is ever
// drawn without being laid out, and none is let go while it still shows.
//   nice -n 10 node --test labs/dino/tests/view.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { grassSpots, treesNear } from '../land.js';
import { PX, GRASS_RISE, GRASS_LAY, GRASS_STEP, HAND_BAND, TREE_STEP, treeReach, relayTrees, relayGrass, grassNear } from '../reach.js';
import { riseAt, riseVec } from '../../flora/lib/rise.js';
import { loadLand } from '../../ecosystem-rt/island.js';

const LAND = fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url));
const key = (x, z) => Math.round(x * 100) + ',' + Math.round(z * 100);
// the walk (a person's eye, 1.7 m up), the run (a camera following a running animal, 11 m up), and a fast orbit
const paths = (L) => {
  const G = (x, z) => L.heightAt(x, z), out = [];
  for (let t = 0; t <= 150; t += 0.3) { const x = -735 + t, z = 2; out.push(['walk', { x, y: G(x, z) + 1.7, z }]); }
  for (let t = 0; t <= 240; t += 0.4) { const x = -860 + t, z = -40 + t / 6; out.push(['run', { x, y: G(x, z) + 11, z }]); }
  // (the fast orbit: 60 m round a point, 25 m over it, 2.4 m a frame)
  for (let a = 0; a <= 12.6; a += 0.04) { const x = -700 + Math.sin(a) * 60, z = Math.cos(a) * 60; out.push(['orbit', { x, y: Math.max(G(x, z) + 2, G(-700, 0) + 25), z }]); }
  return out;
};

test('grass: every tuft that shows at all has been laid out, and every tuft let go has sunk right into the ground', async () => {
  const L = await loadLand('dino-island-seed7', LAND), ground = (x, z) => L.heightAt(x, z);
  assert.ok(GRASS_LAY - GRASS_STEP > GRASS_RISE[1], 'laid out further than a tuft rises, with room for the eye to move');
  for (const [R, every] of [[26, 1.5], [45, 1.1]]) {
    const V = riseVec({ from: R * GRASS_RISE[0], to: R * GRASS_RISE[1], by: 'm' }, 0.5), rise = (e, x, y, z) => riseAt(Math.hypot(x - e.x, y - e.y, z - e.z), 1, V);
    let at = null, laid = new Map(), checked = 0, lets = 0;
    for (const [, e] of paths(L)) {
      if (!grassNear(e, ground, R)) { for (const [, p] of laid) assert.equal(rise(e, ...p), 0, 'let go while one still shows'); laid = new Map(); at = null; continue; }
      if (relayGrass(at, R, e.x, e.z)) {
        const sp = grassSpots(L, e.x, e.z, R * GRASS_LAY, every, 3), now = new Map();
        for (let i = 0; i < sp.length; i += 6) now.set(key(sp[i], sp[i + 2]), [sp[i], sp[i + 1], sp[i + 2]]);
        for (const [k, p] of laid) if (!now.has(k)) { lets++; assert.equal(rise(e, ...p), 0, 'a tuft let go while it still shows, ' + R + ' m reach'); }
        laid = now; at = [e.x, e.z];
      }
      const sp = grassSpots(L, e.x, e.z, R * GRASS_RISE[1] + 1, every, 3);
      for (let i = 0; i < sp.length; i += 6) if (rise(e, sp[i], sp[i + 1], sp[i + 2]) > 0) { checked++; assert.ok(laid.has(key(sp[i], sp[i + 2])), 'a tuft showing that was never laid out (it would pop in), ' + R + ' m reach'); }
    }
    assert.ok(checked > 10000 && lets > 500, 'the walk crossed real grass (' + checked + ' tufts showing, ' + lets + ' let go)');
  }
});

test('grass: a tuft grows up over metres, never in a step, as the eye walks to it', () => {
  for (const R of [26, 45]) {
    const V = riseVec({ from: R * GRASS_RISE[0], to: R * GRASS_RISE[1], by: 'm' }, 0.5);
    // (at a walk, 0.05 m a frame; at a run, 0.4 m a frame: never more than a tenth of its height in one frame)
    for (const step of [0.05, 0.4]) { let last = 0; for (let d = R * 1.3; d > 0; d -= step) { const v = riseAt(d, 1, V); assert.ok(v - last <= 0.1, R + ' m reach, ' + step + ' m a frame: grew ' + (v - last).toFixed(3) + ' at ' + d.toFixed(1) + ' m'); last = v; } }
  }
});

test('trees: every copy near enough to be whole has been laid out round the eye, on a wide screen and an upright phone', async () => {
  const L = await loadLand('dino-island-seed7', LAND), kinds = L.header.treeKinds, T = L.trees, tallest = {};
  for (let t = 0; t < T.length; t += 6) { const k = kinds[T[t + 5]]; tallest[k] = Math.max(tallest[k] || 0, T[t + 3]); }
  for (const h of [720, 1372]) {
    const s1 = h / (2 * Math.tan(25 * Math.PI / 180)) / 100;          // (the library's hand-over: the tree 100 px tall)
    for (const k of ['oak', 'beech', 'palm', 'hazel', 'bracken']) {
      let at = null, reachWas = 0, laid = null, checked = 0;
      const reach = treeReach(s1, tallest[k]), out = {};
      for (const [, e] of paths(L)) {
        if (relayTrees(at, reachWas, e.x, e.z, reach)) { treesNear(L, e.x, e.z, reach, out); laid = new Set(); const a = out[k]; for (let i = 0; i < a.length; i += 4) laid.add(key(a[i], a[i + 2])); at = [e.x, e.z]; reachWas = reach; }
        treesNear(L, e.x, e.z, s1 * (1 + HAND_BAND) * tallest[k] + 3, out); const a = out[k];
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.hypot(a[i] - e.x, a[i + 1] - e.y, a[i + 2] - e.z);
          if (d < s1 * (1 + HAND_BAND) * a[i + 3] + 3) { checked++; assert.ok(laid.has(key(a[i], a[i + 2])), k + ': a copy that could be whole was not laid out (' + Math.round(d) + ' m)'); }
        }
      }
      if (k === 'oak' || k === 'beech') assert.ok(checked > 1000, k + ': ' + checked);
    }
  }
});

test('trees: the last step, a picture to nothing, is too small to see', () => {
  assert.ok(PX[0] <= 2 && PX[1] <= 5 && PX[1] > PX[0], 'sunk between ' + PX[1] + ' and ' + PX[0] + ' pixels tall');
  assert.ok(TREE_STEP > 0 && TREE_STEP < 0.5);
});
