// FLORA ANSWERS: the game's maker's answers of 2026-12-14. The shy spiral's shadow shrinks and grows with it; now and
// then a floating puffball's free globe lets go and drifts off and a new one swells in its place; the giant mushroom in a
// few cap colours; the pitcher giant with no lids and a leafy vine joining its pitchers; a real tropical pitcher plant;
// each ponderosa its own bark tint, mixed over the trunk in big patches.
//   nice -n 10 node --test labs/flora/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growPlant, partsOf, woodOf, joinCheck, rgb, FX } from '../lib/grow.js';
import { RECIPE, RECIPES } from '../lib/recipes.js';
import { fxNumbers, shutPose, awayAt, SHY_SHADOW } from '../lib/fantasy.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FLORA_SRC = readFileSync(fileURLToPath(new URL('../lib/flora.js', import.meta.url)), 'utf8');

test('the shy spiral\'s shadow follows the plant: it winds down to a smaller plant, and the shadow shrinks with it from the same visitors', () => {
  const r = RECIPE.shySpiral, p = growPlant(r, { quality: 'normal' }), shut = shutPose(p.position, p.fx, r);
  const reach = (P) => { let m = 0, top = 0; for (let i = 0; i < P.length; i += 3) { m = Math.max(m, Math.hypot(P[i], P[i + 2])); top = Math.max(top, P[i + 1]); } return [m, top]; };
  const [o, oh] = reach(p.position), [w, wh] = reach(shut);
  assert.ok(wh < oh * 0.7, `wound down it is lower (${wh.toFixed(2)} of ${oh.toFixed(2)} m)`);
  assert.ok(w < o * 0.9, `wound down it is narrower (${w.toFixed(2)} of ${o.toFixed(2)} m)`);
  // (the shadow's own shader reads the same visitors by the same sums as the plant's, and shrinks its card by them)
  assert.match(SHY_SHADOW.vertex, /float fxShut\(/, 'the shadow knows how shut its plant is');
  assert.match(SHY_SHADOW.vertex, /mix\(1\.0, uShutK\.x, sh\)/, 'the shadow shrinks along the sun\'s way as the plant shuts');
  assert.match(SHY_SHADOW.vertex, /mix\(1\.0, uShutK\.y, sh\)/, 'and across it');
  assert.match(SHY_SHADOW.fragment, /uMap2/, 'with the wound-down picture as it ends');
  assert.match(FLORA_SRC, /_bakeShut\(mesh, bounds, sx, sz\)/, 'the library bakes the wound-down picture for a shy plant');
});

test('a floating puffball\'s free globe now and then drifts off and a new one swells in its place; seldom, never all at once, more in a strong wind', () => {
  const r = RECIPE.floatingPuffball, N = fxNumbers(r);
  assert.equal(N.M[3], 1, 'the puffball lets its globes go');
  for (const id of ['tentacleVine', 'mushroomTree', 'shySpiral']) if (RECIPE[id]) assert.equal(fxNumbers(RECIPE[id]).M[3], 0, id + ' keeps all its parts');
  const look = (ph, h1, h2, wind, T = 1800) => { let gone = 0, back = 0, wasGoing = false, going = 0, steps = 0;
    for (let t = 0; t < T; t += 0.5) { const a = awayAt(r, t, ph, h1, h2, wind); steps++;
      if (a.going) { going++; if (!wasGoing) gone++; }
      if (!a.going && wasGoing) { assert.ok(a.grow < 0.2, 'the new one starts small'); back++; }
      wasGoing = a.going; }
    return { gone, back, share: going / steps }; };
  const calm = look(0.3, 0.42, 0.17, 0.2), strong = look(0.3, 0.42, 0.17, 1);
  assert.ok(calm.gone >= 1, 'a globe drifts off now and then');
  assert.ok(calm.back >= calm.gone - 1, 'each that drifts off is replaced');
  assert.ok(calm.share < 0.15, `seldom: a globe is away ${(calm.share * 100).toFixed(1)}% of the time`);
  assert.ok(strong.gone > calm.gone, `more in a strong wind (${strong.gone} against ${calm.gone} in half an hour)`);
  // (a new one swells back to its full size)
  let full = false; for (let t = 0; t < 1800 && !full; t += 0.25) { const a = awayAt(r, t, 0.3, 0.42, 0.17, 1); if (!a.going && a.u === 1 && a.grow === 1) full = true; }
  assert.ok(full, 'the new one grows to full size');
  // (never all at once, never two plants in step: globes on different stems and copies go at different times)
  const at = (ph, h1, h2) => Array.from({ length: 3600 }, (_, i) => awayAt(r, i * 0.5, ph, h1, h2, 1).going);
  const A = at(0.1, 0.2, 0.3), B = at(0.55, 0.2, 0.3), C = at(0.1, 0.77, 0.61);
  const both = (X, Y) => X.filter((x, i) => x && Y[i]).length, any = (X) => X.filter(Boolean).length;
  assert.ok(both(A, B) < any(A) * 0.5, 'two globes of one plant not in step');
  assert.ok(both(A, C) < any(A) * 0.5, 'two plants not in step');
  // (the tethered globes stay)
  const p = growPlant(r, { quality: 'normal' }); let free = 0, tied = 0;
  for (const c of p.fx) if (c & FX.hover) { if (c & FX.free) free++; else tied++; }
  assert.ok(free > 0 && tied > 0, `free (${free}) and tethered (${tied}) globes both still there`);
});

test('the giant mushroom in a few cap colours: mostly the rust red, a game can ask for one by name, each its own fleck colour, the glow unchanged', () => {
  const r = RECIPE.mushroomTree, L = r.looks;
  assert.ok(L && L.length >= 4, 'a few cap colours');
  const rust = L.find((l) => l.name === 'rust');
  assert.ok(rust && rust.share / L.reduce((s, l) => s + l.share, 0) >= 0.5, 'a grove is mostly the rust red');
  const caps = L.filter((l) => l.cap).map((l) => [l.cap.a, l.cap.b]);
  assert.equal(new Set(caps.map((c) => c[0])).size, caps.length, 'each its own cap colour');
  assert.equal(new Set(caps.map((c) => c[1])).size, caps.length, 'each its own fleck colour');
  assert.match(FLORA_SRC, /typeof look === 'string'|look === 'string'/, 'a game can name a colour');
  // (the glow is the same for all)
  const N = JSON.stringify(fxNumbers(r)); for (const l of L) assert.equal(JSON.stringify(fxNumbers({ ...r, looks: [l] })), N);
});

test('the pitcher giant has no lids and nothing floating, nothing through a pitcher, at every quality and seed', () => {
  const r = RECIPE.pitcherGiant;
  for (const seed of [1, 2, 3]) {
    const V = partsOf(r, { seed }).vessels; assert.ok(V.length >= 3, 'pitchers');
    for (const v of V) assert.ok(!v.lid, 'no lid');
    for (const quality of ['potato', 'normal', 'gaming']) { const c = joinCheck(r, { quality, seed }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${quality} seed ${seed}: a part off what carries it`); }
  }
});

const radAt = (v, y) => { const P = v.prof, H = v.h, Rm = v.r * (0.62 + 0.38 * v.open); if (y <= 0) return P[0][0] * Rm; for (let i = 0; i + 1 < P.length; i++) if (y <= P[i + 1][1] * H) { const f = (y - P[i][1] * H) / ((P[i + 1][1] - P[i][1]) * H || 1); return (P[i][0] + (P[i + 1][0] - P[i][0]) * f) * Rm; } return P[P.length - 1][0] * Rm; };
test('the pitcher giant\'s vine joins every pitcher at its foot, and never runs through one', () => {
  const r = RECIPE.pitcherGiant;
  for (const seed of [1, 2, 3]) {
    const V = partsOf(r, { seed }).vessels, W = woodOf(r, { seed }).filter((a) => a.tag === 'vine');
    assert.ok(W.length >= V.length, 'a vine to every pitcher');
    const ends = W.flatMap((a) => [a.pts[0], a.pts[a.pts.length - 1]]);
    for (const v of V) { const d = Math.min(...ends.map((e) => Math.hypot(e[0] - v.p[0], e[1] - v.p[1], e[2] - v.p[2])));
      assert.ok(d <= v.r * v.prof[0][0] * 1.2, `seed ${seed}: a pitcher's foot ${(d * 100).toFixed(1)} cm from the nearest vine end`); }
    for (const a of W) for (let i = 1; i + 1 < a.pts.length; i++) for (const v of V) {
      const q = a.pts[i], rel = [q[0] - v.p[0], q[1] - v.p[1], q[2] - v.p[2]], y = rel[0] * v.U[0] + rel[1] * v.U[1] + rel[2] * v.U[2];
      if (y < 0 || y > v.h) continue; const rd = Math.hypot(rel[0] - v.U[0] * y, rel[1] - v.U[1] * y, rel[2] - v.U[2] * y);
      assert.ok(rd >= radAt(v, y) * 0.98, `seed ${seed}: the vine runs through a pitcher`);
    }
    assert.ok(partsOf(r, { seed }).leaves.length > 0 || growPlant(r, { seed, quality: 'normal' }).stats.parts.foliage > 0, 'small leaves along the vine');
  }
});

test('the tropical pitcher plant: in the Jungle group, a hand-long pitcher on each leaf-tip tendril, its lid as big as its mouth, green and red', () => {
  const r = RECIPE.pitcherPlant;
  assert.equal(r.family, 'Jungle and tropical');
  for (const seed of [1, 2, 3]) {
    const V = partsOf(r, { seed }).vessels; assert.ok(V.length >= 2, 'pitchers');
    for (const v of V) { assert.ok(v.host && v.host.tag === 'tendril', 'each on a tendril'); assert.ok(v.lid && v.lid.size >= 0.9 && v.lid.size <= 1.5, 'a lid the size of its mouth (size 1.4 draws one as wide as the mouth: the critics found 1.15 too small)'); }
    const big = V.filter((v) => v.open > 0.9); for (const v of big) assert.ok(v.h > 0.08 && v.h < 0.25, `a grown pitcher a hand long (${(v.h * 100).toFixed(0)} cm)`);
    for (const quality of ['potato', 'normal', 'gaming']) { const c = joinCheck(r, { quality, seed }); assert.equal(c.overAll + c.through.length + c.bareStalks, 0, `${quality} seed ${seed}: a part off what carries it`); }
  }
  for (const q of ['potato', 'normal', 'gaming']) { const t = growPlant(r, { quality: q }).triangles; assert.ok(t <= r.quality[q] * 1.05, `${q}: ${t} triangles over ${r.quality[q]}`); }
  const [lr, lg] = rgb(r.leaf.b); assert.ok(lg > lr, 'green leaves');
});

test('each ponderosa its own bark tint between the orange and the red-brown, mixed over its trunk', () => {
  const r = RECIPE.ponderosa; assert.equal(r.wood.a, '#2c1b15'); assert.equal(r.wood.b, '#8b604b'); assert.equal(r.wood.patch.b, '#b4703f');
  const p = growPlant(r, { quality: 'normal' }), want = [rgb('#8b604b'), rgb('#b4703f')];
  let marked = 0; for (let i = 0; i < p.vertices; i++) if (p.wind[i * 4 + 3] > 200 && p.colC[i * 4 + 3] > 127) {
    marked++; if (marked === 1) { assert.deepEqual([...p.colB.slice(i * 4, i * 4 + 3)], want[0], 'the red-brown'); assert.deepEqual([...p.colC.slice(i * 4, i * 4 + 3)], want[1], 'the orange'); }
  }
  assert.ok(marked > 0, 'the trunk is marked for its own tint');
  // (the shader's per-copy tint: the same sum, at copies standing in different places, spread over the whole range)
  const tint = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); };
  const T = Array.from({ length: 60 }, (_, i) => tint(i * 3.7 - 40, (i * 7.3) % 50 - 20));
  assert.ok(T.every((t) => t >= 0 && t <= 1), 'within the two colours');
  assert.ok(Math.max(...T) - Math.min(...T) > 0.8 && new Set(T.map((t) => Math.round(t * 10))).size >= 7, 'copies differ, across the range');
  assert.match(FLORA_SRC, /fract\(sin\(dot\(base\.xz, vec2\(12\.9898,\s*78\.233\)\) \+ 4\.1\)\s*\*\s*43758\.5453\)/, 'the shader tints each copy by the same sum');
  assert.match(FLORA_SRC, /floraPatch\(/, 'mixed over the trunk in patches');
  // (no other plant marked: only the ponderosa asks)
  for (const o of RECIPES) if (o.id !== 'ponderosa' && !o.fx) { const q = growPlant(o, { quality: 'potato' }); for (let i = 0; i < q.vertices; i++) assert.ok(!(q.wind[i * 4 + 3] > 200 && q.colC[i * 4 + 3] > 127), o.id + ' marked'); }
});
