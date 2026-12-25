// THE BOULDERS (Mathozoic Island, slice 2; rock.js the sums): the same stones with the same names on every load; each sits in its ground, not on it; a walker
// is stopped by what he sees of it; one splits into pieces that make it up and come to rest on the ground; and it stays gone when the island is saved and loaded.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { inClearing, LANDING } from '../clearing.js?v=1';
import { drain } from '../steps.js?v=1';
import { shapes, SHAPES, LEVELS, stoneSteps, stoneAt, footOf, breakUp, Tumble, inStone } from '../rock.js?v=2';
import { makeStore, rockId, numberOf } from '../gather.js?v=2';
import { step, things, inside } from '../walk.js?v=3';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), stones = drain(stoneSteps(L));

test('every shape: closed, facing out, and each fineness holds all the corners of the coarser, so one slides into the other', () => {
  const S = shapes(); assert.equal(S.length, SHAPES);
  for (const { levels } of S) {
    assert.equal(levels.length, LEVELS); let far = 0; for (const l of levels) for (let i = 0; i < l.pos.length; i += 3) far = Math.max(far, Math.hypot(l.pos[i], l.pos[i + 1], l.pos[i + 2])); assert.ok(Math.abs(far - 1) < 1e-5);
    levels.forEach((l, k) => {
      const edges = new Set(); let vol = 0; for (let t = 0; t < l.idx.length; t += 3) { const [a, b, c] = l.idx.subarray(t, t + 3); for (const [p, q] of [[a, b], [b, c], [c, a]]) { assert.ok(!edges.has(p + ',' + q)); edges.add(p + ',' + q); } const P = l.pos, x = (i, j) => P[i * 3 + j]; vol += (x(a, 0) * (x(b, 1) * x(c, 2) - x(b, 2) * x(c, 1)) + x(a, 1) * (x(b, 2) * x(c, 0) - x(b, 0) * x(c, 2)) + x(a, 2) * (x(b, 0) * x(c, 1) - x(b, 1) * x(c, 0))) / 6; }
      for (const e of edges) assert.ok(edges.has(e.split(',').reverse().join())); assert.ok(vol > 0.3, 'volume ' + vol);
      if (k) { const was = levels[k - 1]; assert.ok(was.n < l.n); assert.deepEqual([...l.pos.subarray(0, was.pos.length)], [...was.pos]); assert.deepEqual([...l.cpos.subarray(0, was.pos.length)], [...was.pos]); }
    });
  }
});

test('the same stones with the same names on every load, whatever clearing is cut; none in a clearing', () => {
  assert.ok(stones.length > 1500, stones.length + ' stones'); assert.equal(new Set(stones.map((s) => s.n)).size, stones.length);
  const again = drain(stoneSteps(L)); assert.deepEqual(again.map((s) => [s.n, s.shape, ...s.M]).slice(0, 400), stones.map((s) => [s.n, s.shape, ...s.M]).slice(0, 400));
  const C = { ...LANDING[0], r: 12.5 }, K = inClearing(L, C), cut = drain(stoneSteps(K)); for (const s of cut) assert.ok(Math.hypot(s.x - C.x, s.z - C.z) > C.r + 1);
  const one = cut.find((s) => Math.hypot(s.x - C.x, s.z - C.z) > 60), same = stones.find((s) => s.n === one.n); assert.deepEqual([...one.M], [...same.M]); assert.equal(numberOf(rockId(one.n), 'r'), one.n);
});

test('each sits in its ground: its foot is under it all round, and some of it shows', () => {
  let buried = 0, air = 0, n = 0; for (const s of stones) {
    if (s.ground[0] < L.sea) continue; n++; const { pos, nor } = shapes()[s.shape].levels[1], M = s.M; let up = -1e9, gap = 0; for (let i = 0; i < pos.length; i += 3) { const p = [0, 1, 2].map((c) => M[c] * pos[i] + M[4 + c] * pos[i + 1] + M[8 + c] * pos[i + 2] + M[12 + c]), over = p[1] - L.heightAt(p[0], p[2]); up = Math.max(up, over); if (nor[i + 1] < -0.5) gap = Math.max(gap, over); }
    if (up < 0.05) buried++; if (gap > 0.12 * s.size) air++;
  }
  assert.ok(n > 1500, n + ' on land'); assert.ok(buried < n * 0.02, buried + ' out of sight'); assert.ok(air < n * 0.03, air + ' with a foot in the air');
});

test('a walker is stopped by a stone where he sees it, and by none that is not there; a low one he is let round', () => {
  for (const s of stones) { const M = s.M; assert.ok(M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) > 0, 'turned, never mirrored: a mirrored one would be drawn inside out'); }
  const dry = stones.filter((s) => s.ground[0] > L.sea + 1 && s.size > 1.5 && s.size < 8 && Math.hypot(s.ground[1], s.ground[2]) < 0.3).slice(0, 40); assert.ok(dry.length > 20); let low = 0;
  for (const s of dry) {
    const f = footOf(s, L), b = { id: rockId(s.n), ...f }; assert.ok(f.r > 0.1 && f.half + f.r < s.size * 0.62 && f.r + f.half > s.size * 0.2, JSON.stringify(f)); let x = f.x - 9, z = f.z + 0.02; for (let i = 0; i < 400; i++) [x, z] = step(x, z, 0.05, 0, things({ boulders: [b] }));
    assert.ok(inside(b, x, z, 0.28)[0] < 0.001); if (f.low) { low++; assert.ok(x > f.x + 4); }
  }
  for (const s of stones) { const f = footOf(s, L); assert.ok(isFinite(f.x + f.z + f.r + f.half + f.heading + f.height + f.top)); }
});

test('nothing is planted in one', () => { const s = stones.find((q) => q.size > 6); assert.equal(inStone(L, s.x, s.z), true); assert.equal(inStone(L, s.x + s.size, s.z), false); });

test('one splits into pieces that make up what stood over the ground, and they come to rest on it', () => {
  for (const [size, shape] of [[0.8, 1], [3, 0], [6, 3], [20, 2]]) {
    const W = shapes()[shape].levels[2], k = size / 2, p = [], n = []; for (const i of W.idx) { p.push(W.pos[i * 3] * k, W.pos[i * 3 + 1] * k, W.pos[i * 3 + 2] * k); n.push(W.nor[i * 3], W.nor[i * 3 + 1], W.nor[i * 3 + 2]); }
    const slope = (x) => -0.1 * size + 0.15 * x, l = Math.hypot(0.15, 1), P = breakUp({ p, n }, { pieces: 7, seed: 5, foot: { n: [0.15 / l, -1 / l, 0], d: (0.1 * size + 0.04 * size) / l } }); assert.ok(P.length >= 5);
    // (the volume over the ground, by the same sum on the whole stone, cut in thin upright rods)
    let vol = 0; for (const q of P) { vol += q.vol; assert.equal(q.mesh.p.length, q.mesh.n.length); assert.ok(q.mesh.p.every(isFinite) && q.mesh.n.every(isFinite)); }
    const box = breakUp({ p, n }, { pieces: 1, seed: 5, foot: { n: [0.15 / l, -1 / l, 0], d: (0.1 * size + 0.04 * size) / l } }); assert.ok(Math.abs(vol / box[0].vol - 1) < 0.08, vol + ' of ' + box[0].vol);
    const T = new Tumble(P, { ground: slope, size, seed: 3 }); for (let i = 0; i < 60 * 9 && T.state !== 'down'; i++) T.step(1 / 60); assert.equal(T.state, 'down');
    for (const b of T.pieces) { const under = Math.min(...b.world.map((q) => b.at[1] + q[1] - slope(b.at[0] + q[0]))); assert.ok(under > -0.06 * Math.max(1, size / 6) && under < size * 0.6, size + ': ' + under); assert.ok(Math.hypot(b.at[0], b.at[2]) < size * 2.2, 'far off'); }
    const again = new Tumble(P, { ground: slope, size, seed: 3 }); again.end(); T.end(); assert.ok(again.pieces.every((b, i) => Math.abs(b.at[0] - T.pieces[i].at[0]) < 1e-9), 'the same way every time');
  }
});

test('split ones are kept with the rest of the island, and stay gone', () => {
  const S = makeStore({ land: 'here' }); S.split(12); S.split(7); S.fell(3); S.tick(0.5); const kept = JSON.parse(JSON.stringify(S.saved())); assert.deepEqual(kept.rocks, [12, 7]);
  const T = makeStore({ land: 'here', saved: kept }); T.tick(500); assert.ok(T.isSplit(12) && T.isSplit(7) && !T.isSplit(3)); assert.deepEqual(T.saved().rocks, [12, 7]);
  assert.equal(makeStore({ land: 'here', saved: { v: 1, land: 'here', trees: [], bushes: [], rocks: [1.5, -2, 'x', 4] } }).rocks.size, 1); assert.equal(makeStore({ land: 'here', saved: { v: 1, land: 'here', trees: [] } }).rocks.size, 0);          // (one kept before there were boulders)
});
