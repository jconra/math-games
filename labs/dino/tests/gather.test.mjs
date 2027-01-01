// what can be gathered on the island and how it comes back (slice 2): gather.js the rules, fall.js the fall, cut.js the cut, walk.js round a stump
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { growPlant, sizeShare, woodOf } from '../../flora/lib/grow.js?v=50';
import { RECIPE } from '../../flora/lib/recipes.js?v=49';
import { inClearing, LANDING } from '../clearing.js?v=2';
import { plantJungle, drawnHeight, KINDS, TREES } from '../jungle.js?v=11';
import { DAYS, WOOD, STEPS, SHOOT, VERSION, givesWood, treeId, numberOf, growthAt, stepOf, stepGrowth, stumpDown, ripeAt, makeStore, waterHere } from '../gather.js?v=5';
import { planFall, STATIONS } from '../fall.js?v=1';
import { stepsUp, HIGHER, OVER, cutPlant, CUT } from '../cut.js?v=3';
import { makeNotch } from '../notch.js?v=2';
import { plantOf, furthest, outline, past, WOODY } from './bark.mjs';
import { step, things, STUMP } from '../walk.js?v=6';
import { makeSight, inTheWay, SIGHTS } from '../sight.js?v=1';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url)));
const A = plantJungle(L, { step: 1, more: 1 });
// (every plant with a number: number -> kind, x, z, height)
const numbered = (P) => { const m = new Map(); for (const k of KINDS) if (!k.startsWith('berry')) P.from[k].forEach((n, i) => { if (n === -1) return; assert.ok(!m.has(n), 'one plant a number: ' + n); m.set(n, [k, P[k][i * 4], P[k][i * 4 + 2], P[k][i * 4 + 3]]); }); return m; };
const NA = numbered(A);

test('a tree has the same id on every load, at every quality and with a clearing cut', () => {
  const again = numbered(plantJungle(L, { step: 1, more: 1 })); assert.equal(again.size, NA.size); for (const [n, v] of NA) assert.deepEqual(again.get(n), v);
  const C = { ...LANDING[0], r: 12.5 };
  for (const [name, P] of [['Potato', plantJungle(L, { step: 2, more: 0 })], ['a clearing', plantJungle(inClearing(L, C), { step: 1, more: 1 })]]) {
    const N = numbered(P); let trees = 0, gone = 0; for (const [n, v] of NA) { if (n < 0 || !WOOD.includes(v[0])) continue; trees++; const w = N.get(n); if (!w) { gone++; continue; } assert.deepEqual(w, v, name + ': tree ' + n); }
    assert.ok(trees > 15000); assert.ok(gone < 25, name + ': ' + gone + ' trees not there');
  }
});
test('an id is the land file\'s own number, and reads back as it', () => {
  assert.equal(treeId(3624), 't3624'); assert.equal(numberOf('t3624'), 3624); assert.equal(treeId(-1), null); assert.equal(treeId(-2), 'u0');
  for (const bad of ['u0', 't', 't-1', 't1.5', 'tx', '', null, 7, 'b12']) assert.equal(numberOf(bad), -1, String(bad)); assert.equal(numberOf('b12', 'b'), 12);
  for (const [n, [k, x, z]] of NA) if (n >= 0) { assert.equal(Math.fround(L.trees[n * 6]), x, k); assert.equal(Math.fround(L.trees[n * 6 + 1]), z); }
});
test('what gives wood: every tree with one trunk of wood; no clump, fern or stalk', () => {
  for (const k of ['fig', 'crown', 'tall', 'tallDark', 'tallIvy', 'palm', 'palmTall']) assert.ok(givesWood(k), k);
  for (const k of ['treeFern', 'banana', 'bamboo', 'horsetail', 'figBush', 'cycad', 'groundFern', 'elephantEar', 'longGrass', undefined]) assert.ok(!givesWood(k), String(k));
  for (const k of WOOD) { assert.ok(TREES.includes(k)); assert.ok(A.from[k].every((n) => n >= 0), k + ': each has a number'); }
});
test('it grows by the clock: nothing at first, then never smaller, and a tree again when it is due', () => {
  assert.equal(growthAt(0), 0); assert.equal(growthAt(DAYS.stump - 1e-6), 0); assert.equal(growthAt(DAYS.stump), SHOOT); assert.equal(growthAt(DAYS.grown), 1); assert.equal(growthAt(DAYS.grown * 9), 1);
  let was = -1; for (let a = 0; a <= DAYS.grown; a += 0.01) { const g = growthAt(a); assert.ok(g >= was); was = g; const i = stepOf(g); if (g > 0) assert.ok(g >= STEPS[i] - 1e-9 && g <= STEPS[i + 1] + 1e-9); }
  // (its height goes up without a step, and a step's own plant is never drawn much bigger or smaller than it was grown)
  for (const r of [RECIPE.roundCrown, RECIPE.banyan, RECIPE.palm]) { let h = sizeShare(r, SHOOT); for (let g = SHOOT; g <= 1; g += 0.002) { const s = sizeShare(r, g); assert.ok(s >= h && s - h < 0.01, r.id); h = s; const k = s / sizeShare(r, stepGrowth(stepOf(g))); assert.ok(k > 0.55 && k < 1.5, r.id + ' ' + g.toFixed(2) + ': ' + k.toFixed(2)); } }
  // (the shoot starts inside the stump, and the stump is gone long before the tree is grown)
  assert.equal(stumpDown(growthAt(DAYS.stump)), 0); assert.equal(stumpDown(growthAt(DAYS.grown / 2)) > 0.9, true);
});
test('what is down is kept: out and back in, the same trees at the same ages, by the island\'s clock alone', () => {
  // (in shares of the time a tree takes to grow, so that the test holds whatever that time is)
  const g = DAYS.grown, about = (a, b) => Math.abs(a - b) < 1e-9, S = makeStore({ land: 'x' }); S.fell(12); S.tick(0.3 * g); S.fell(900); S.tick(0.15 * g); S.tick(-5); S.tick(NaN); assert.ok(about(S.age(12), 0.45 * g)); assert.ok(about(S.age(900), 0.15 * g)); assert.equal(S.age(5), -1);
  const text = JSON.stringify(S.saved()), B = makeStore({ land: 'x', saved: JSON.parse(text) }); assert.equal(B.refused, ''); assert.equal(JSON.stringify(B.saved()), text);
  B.tick(0.1 * g); assert.ok(about(B.age(12), 0.55 * g) && about(B.age(900), 0.25 * g)); B.tick(0.46 * g); assert.deepEqual(B.saved().trees, [900, Math.round(0.71 * g * 1000) / 1000], 'a grown one is not kept');
});
test('what is not this island\'s, or is broken, is left out', () => {
  const good = { v: VERSION, land: 'x', trees: [3, 1] }; assert.equal(makeStore({ land: 'x', saved: good }).trees.size, 1);
  assert.match(makeStore({ land: 'y', saved: good }).refused, /land/); assert.match(makeStore({ land: 'x', saved: { ...good, v: 99 } }).refused, /version/);
  assert.equal(makeStore({ land: 'x', saved: { ...good, trees: [3, -1, 4, 'x', 2.5, 1, -7, 1, 5, 99, 6] } }).trees.size, 0); assert.equal(makeStore({ land: 'x', saved: { ...good, trees: 'no' } }).trees.size, 0); assert.equal(makeStore({ land: 'x' }).refused, '');
});
test('a whole island of chopping is small to keep', () => { const S = makeStore({ land: 'dino-island-seed7' }); let k = 0; for (const n of NA.keys()) if (n >= 0 && k++ < 2000) { S.fell(n); S.tick(0.0037); } const l = JSON.stringify(S.saved()).length; assert.ok(l < 2000 * 16, l + ' letters'); });

// ---- the cut ----
const plant = (r, seed = 3) => { const p = growPlant(r, { seed, quality: 'potato', vary: 0 }); return { index: p.index, at: { position: { array: p.position, size: 3 }, normal: { array: p.normal, size: 3 }, uv: { array: p.uv, size: 2 }, aWind: { array: p.wind, size: 4 }, aCard: { array: p.card, size: 3 }, aFace: { array: p.face, size: 3 }, aColA: { array: p.colA, size: 4 }, aColC: { array: p.colC, size: 4 } } }; };
const area = (P) => { let s = 0; const X = P.at.position.array, w = P.at.aWind.array; for (let f = 0; f < P.index.length; f += 3) { const [a, b, c] = [P.index[f], P.index[f + 1], P.index[f + 2]]; if (w[a * 4 + 3] === CUT) continue; const u = [0, 1, 2].map((i) => X[b * 3 + i] - X[a * 3 + i]), v = [0, 1, 2].map((i) => X[c * 3 + i] - X[a * 3 + i]); s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };
test('the stump and the tree that falls are the standing tree, cut in two and nothing lost', () => {
  for (const r of [RECIPE.roundCrown, RECIPE.palm, RECIPE.banyan]) {
    const P = plant(r), C = cutPlant(P, 0.5), was = area(P), X = (S) => S.at.position.array; assert.ok(Math.abs(area(C.below) + area(C.above) - was) < was * 1e-4, r.id);
    for (let i = 1; i < X(C.below).length; i += 3) assert.ok(X(C.below)[i] <= 0.5 + 1e-5); for (let i = 1; i < X(C.above).length; i += 3) assert.ok(X(C.above)[i] >= 0.5 - 1e-5);
    // (each has its cut face, as wide as the trunk is there, looking out of the wood)
    assert.ok(C.face.r > 0.1 && C.face.r < 2.2, r.id + ' ' + C.face.r); for (const [S, up] of [[C.below, 1], [C.above, -1]]) { let n = 0; for (let i = 0; i < X(S).length / 3; i++) if (S.at.aWind.array[i * 4 + 3] === CUT) { n++; assert.equal(Math.sign(S.at.normal.array[i * 3 + 1]), up); } assert.ok(n >= 4, r.id + ': a face of ' + n + ' corners'); }
  }
  for (const r of [RECIPE.palm, RECIPE.roundCrown]) assert.ok(!plant(r).at.aWind.array.some((v, i) => i % 4 === 3 && v === CUT), 'no part of a plant has the cut face\'s own number');
});
const cutFaces = (index, at, n = index.length) => { const out = []; for (let f = 0; f < n; f += 3) if ([0, 1, 2].every((e) => at.aWind.array[index[f + e] * 4 + 3] === CUT)) out.push([index[f], index[f + 1], index[f + 2]]); return out; };
test('the cut face is the trunk\'s own outline: nowhere past the bark, on a ribbed trunk too, and the trunk\'s end the same as the stump\'s top', () => {
  for (const k in WOODY) for (const q of ['potato', 'normal']) {
    const P = plantOf(k, q), C = cutPlant(P, WOODY[k][1]), wide = [C.below, C.above].map((S) => { const X = S.at.position.array, F = cutFaces(S.index, S.at), far = furthest(P, X, F); assert.ok(F.length > 5 && far < 1e-3, k + ' ' + q + ': the face is ' + (far * 100).toFixed(2) + ' cm past the bark'); return F.reduce((s, [a, b, c]) => s + Math.abs((X[b * 3] - X[a * 3]) * (X[c * 3 + 2] - X[a * 3 + 2]) - (X[c * 3] - X[a * 3]) * (X[b * 3 + 2] - X[a * 3 + 2])) / 2, 0); });
    let own = 0; C.face.ring.forEach((p, i) => { const o = C.face.ring[(i + 1) % C.face.ring.length]; own += (p[0] * o[1] - o[0] * p[1]) / 2; }); for (const w of wide) assert.ok(Math.abs(w - own) < own * 1e-4, k + ': all of it closed, and nothing twice');
  }
});
test('the notch is a bite into the trunk: nothing of it past the bark, deeper with each cut, its floor the stump\'s own top; cut to nothing it is the tree as it was', () => {
  for (const k in WOODY) for (const q of ['potato', 'normal']) {
    const up = WOODY[k][1], P = plantOf(k, q), C = cutPlant(P, up), A = C.above, sorted = (I, n) => { const o = []; for (let f = 0; f < n; f += 3) o.push([I[f], I[f + 1], I[f + 2]].join()); return o.sort(); };
    for (const b of [0, 1.1, 2.3, 3.6, 5]) {
      const N = makeNotch(A, { face: C.face, up, way: [Math.sin(b), Math.cos(b)], top: 0.36 }); assert.ok(N.front > C.face.r * 0.6); let was = 1e9, open = 0;
      for (const d of [0.25, 0.6, 1]) {
        const depth = N.front * d, tall = Math.min(0.32, depth * 0.8), n = N.set(depth, tall), X = N.at.position.array, at = N.at; assert.ok(n % 3 === 0 && n < N.index.length && N.corners * 3 < X.length); for (let i = 0; i < n; i++) assert.ok(N.index[i] < N.corners);
        const slope = cutFaces(N.index, at, n).filter((t) => Math.max(...t.map((i) => X[i * 3 + 1])) > up + 1e-6), far = furthest(P, X, slope); assert.ok(slope.length > 2 && far < 0.01, k + ' ' + q + ': the notch is ' + (far * 100).toFixed(2) + ' cm past the bark');
        // (all of its own size, no taller, looking down and out; the bark there gone, and no more bark than there was)
        for (const t of slope) for (const i of t) { assert.ok(X[i * 3 + 1] < up + tall * 1.5); assert.ok(at.normal.array[i * 3 + 1] < 0); } const left = area({ index: N.index.subarray(0, n), at }); assert.ok(left < was - 1e-4); was = left;
        const F = N.floor(); let s = 0; for (let i = 0; i < F.length; i += 9) s += Math.abs((F[i + 3] - F[i]) * (F[i + 7] - F[i + 1]) - (F[i + 6] - F[i]) * (F[i + 4] - F[i + 1])) / 2; assert.ok(s > open, 'more of its floor open'); open = s;
      }
      const n = N.set(0, 0); assert.deepEqual(sorted(N.index, n), sorted(A.index, A.index.length));
    }
  }
});
test('ivy goes up a trunk along its bark, from the ground: its stems do not stand off the foot like props', () => {
  for (const q of ['potato', 'normal', 'gaming']) {
    const T = plantOf('ivy', q), P = T.at.position.array, W = T.at.aWind.array, [r] = WOODY.ivy, n = growPlant(r, { seed: 3 + KINDS.indexOf('tallIvy'), quality: q, vary: 0 }).position.length / 3, tree = { index: T.index.filter((v, i) => T.index[i - i % 3] < n), at: T.at }, at = new Map(), off = [];
    for (let i = n; i < P.length / 3; i++) { const y = P[i * 3 + 1]; if (W[i * 4 + 3] <= 200 || y < 0.02 || y > 1.5) continue; const k = Math.round(y * 50); if (!at.has(k)) at.set(k, outline(tree, k / 50 + 1.7e-5)); off.push(past(at.get(k), P[i * 3], P[i * 3 + 2])); }
    off.sort((a, b) => a - b); const most = off[Math.floor(off.length * 0.95)]; assert.ok(off.length > 8 && most < 0.12, `${q}: ${off.length} corners of stems, all but one in twenty within ${most.toFixed(2)} m of the bark`);
  }
});
test('the shader lines a gathered plant changes are still the library\'s', () => {
  const read = (f) => fs.readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8'), lib = read('../../flora/lib/flora.js') + read('../../flora/lib/moss.js');
  for (const [line, n] of [['vH.x = (wp.y - base.y) / sc;', 1], ['if (uWind.z > 0.0) wp.xyz += floraSway(', 1], ['vW = wp.xyz; vN =', 1], ['float a = t.a;', 1], ['bN.y', 2]]) assert.equal(lib.split(line).length - 1, n, line);
  // (and a plant asked for without a shade is the one the stands ask for, shade 0: the library colours it by its seed, and grown ahead so, a new game's trees were another colour than the same game's opened again)
  assert.ok(/const p = this\.grow\(id, opts\)/.test(lib) && /opts\.vary \?\? 0/.test(lib)); assert.ok(read('../kinds.js').includes('opts = { ...opts, vary: opts.vary ?? 0 };'));
  const F = lib.slice(lib.indexOf('const FRAG = '), lib.indexOf('const SHADOW_VERT')); assert.equal(F.split('mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);').length - 1, 1);
});

// ---- the fall ----
const trunkOf = (r, seed = 3) => { const w = woodOf(r, { seed }).filter((a) => a.level === 0)[0]; return w.pts.map((p, i) => [...p, w.rad[i]]).filter((p) => p[1] > 0.5); };
const falling = (r, ground, way = [1, 0]) => planFall({ trunk: trunkOf(r), cut: [0, 0.5, 0, 0.4], way, ground, height: r.height, crown: { r: r.id === 'palm' ? 3 : 6, from: trunkOf(r).at(-1)[1] * 0.75, lift: r.id === 'palm' ? 0.02 : 0.1 } });
test('a felled tree lands along the ground it falls on: flat, up a rise, down one, whichever way it is sent', () => {
  for (const r of [RECIPE.roundCrown, RECIPE.palm]) for (const [name, slope, lo, hi] of [['flat', 0, 75, 112], ['up', 0.35, 55, 96], ['down', -0.35, 92, 132]]) for (const a of [0, 1, 2.5, 4]) {
    const d = [Math.sin(a) * 3, Math.cos(a) * 3], u = d.map((v) => v / 3), F = falling(r, (x, z) => (x * u[0] + z * u[1]) * slope, d); let t = 0, was = -1, hit = 0;
    while (F.step(1 / 60) !== 'down') { t += 1 / 60; if (!F.hit) { assert.ok(F.angle >= was, 'only ever further over'); was = F.angle; } else if (!hit) hit = t; assert.ok(t < 8, name); }
    const l = F.lies(), deg = F.angle * 180 / Math.PI, go = [l.to[0] - l.from[0], l.to[2] - l.from[2]], on = (go[0] * u[0] + go[1] * u[1]) / Math.hypot(...go);
    assert.ok(deg > lo && deg < hi, r.id + ' ' + name + ': ' + deg.toFixed(0) + ' degrees'); assert.ok(on > 0.85, 'the way it was sent: ' + on.toFixed(2)); assert.ok(hit > 1.8 && hit < 4.2, name + ': strikes after ' + hit.toFixed(1) + ' s'); assert.ok(t - hit < 1.2);
    // (no part of the trunk in the ground, and it is on it: some place touches)
    let low = Infinity; for (const p of trunkOf(r)) { const q = F.at(p), g = (q[0] * u[0] + q[2] * u[1]) * slope; low = Math.min(low, q[1] - p[3] - g); } assert.ok(low > -0.2 && low < 0.35, r.id + ' ' + name + ': ' + low.toFixed(2) + ' m off the ground');
    const M = F.matrix(), top = trunkOf(r).at(-1), at = [0, 1, 2].map((i) => M[i] * top[0] + M[4 + i] * top[1] + M[8 + i] * top[2] + M[12 + i]); for (let i = 0; i < 3; i++) assert.ok(Math.abs(at[i] - l.to[i]) < 1e-3, 'the matrix draws it where it says it lies');
  }
  assert.equal(falling(RECIPE.palm, () => 0).high.length, STATIONS * 2);
});
test('the same fall whatever the frame rate', () => { const at = (fps) => { const F = falling(RECIPE.roundCrown, () => 0); for (let i = 0; i < 2.5 * fps; i++) F.step(1 / fps); return F.angle; }; assert.ok(Math.abs(at(60) - at(30)) < 0.01 && Math.abs(at(60) - at(144)) < 0.03); });

// ---- round a stump ----
test('a stump never stops a walker dead: walked straight at, he goes round it and on; a trunk does stop him', () => {
  const go = (s, x0) => { let x = x0, z = 5; for (let i = 0; i < 400; i++) [x, z] = step(x, z, 0, -1.6 / 60, s); return [x, z]; }, stump = things({ stumps: [{ id: 't1', x: 0, z: 0, r: 0.7, height: 0.5, top: 0.5, low: true }] });
  for (const x0 of [0, 0.05, -0.2, 0.4]) { const [x, z] = go(stump, x0); assert.ok(z < -3.5, 'past it: ' + z.toFixed(1)); assert.ok(Math.abs(x) < 1.1); } const [, z] = go([{ x: 0, z: 0, r: 0.42 }], 0); assert.ok(z > 0.5);
  assert.ok(Math.abs(stump[0].r - 0.7 * STUMP) < 1e-9);
});
test('what can be gathered comes after the trunks and the animals among the things in a walker\'s way', () => {
  const n = { trunks: [{ id: 't1', x: 1, z: 1, r: 0.3 }], animals: [{ x: 5, z: 5, wide: 1, half: 1, heading: 0, air: 0 }], boulders: [{ id: 'r1', x: 9, z: 9, r: 1, top: 2 }], fallen: [{ x: 3, z: 3, r: 0.3, heading: 1, half: 6, top: 1 }], stumps: [{ x: 2, z: 2, r: 0.5, top: 0.5 }] }, s = things(n);
  assert.equal(s.length, 5); assert.equal(s[0], n.trunks[0]); assert.equal(s[n.trunks.length].half, 1); assert.deepEqual(s.map((q) => q.x), [1, 5, 9, 3, 2]);
});

// ---- fresh water ----
// (the water's level at a point as island.js waterOver works it out)
const over = (x, z) => { const n = L.n, fx = (x + L.world / 2) / L.cell - 0.5, fz = (z + L.world / 2) / L.cell - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; let s = 0, k = 0; for (const [c, w] of [[j * n + i, (1 - u) * (1 - v)], [j * n + i + 1, u * (1 - v)], [j * n + n + i, (1 - u) * v], [j * n + n + i + 1, u * v]]) if (L.water[c] === L.water[c]) { s += w; k += w * L.water[c]; } return Math.max(L.sea, s > 1e-6 ? k / s : -1e9); };
test('rivers and lakes are fresh, the sea is not, dry ground is neither, all over the island', () => {
  const y = drawnHeight(L, 1), n = { river: 0, lake: 0, sea: 0, dry: 0, bank: 0, wrong: 0 };
  for (let c = 0; c < L.n * L.n; c += 7) {
    const i = c % L.n, j = (c / L.n) | 0; if (i < 2 || j < 2 || i > L.n - 3 || j > L.n - 3) continue; const x = (i + 0.5) * L.cell - L.world / 2, z = (j + 0.5) * L.cell - L.world / 2, k = L.kind[c], w = waterHere(L, over(x, z), y(x, z), x, z);
    if (k === 0) { if (w) { n.sea++; if (w.fresh && w.level <= L.sea + 0.3) n.wrong++; } } else if (k === 5 || k === 6) { if (w) { n[w.kind]++; if (!w.fresh) n.wrong++; } } else if (!w) n.dry++; else { n.bank++; const near = (is) => { let m = 1e9; for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) if (is(L.kind[(j + b) * L.n + i + a])) m = Math.min(m, a * a + b * b); return m; }; if (i > 15 && j > 15 && i < L.n - 15 && j < L.n - 15 && w.level <= L.sea + 0.3) { const f = near((q) => q > 4), s = near((q) => q === 0); if (f !== s && w.fresh !== f < s) n.wrong++; } }
  }
  assert.ok(n.river > 100 && n.lake > 50 && n.sea > 10000 && n.dry > 10000, JSON.stringify(n)); assert.equal(n.wrong, 0, JSON.stringify(n));
});

// ---- the berry bushes ----
const bush = (P) => { const m = new Map(); P.from.berry.forEach((n, i) => m.set(n, [P.berry[i * 4], P.berry[i * 4 + 2], P.berry[i * 4 + 3]])); return m; }, BA = bush(A);
test('the berry bushes: the same ones on every load and at every quality; never in a clearing; each id once', () => {
  assert.equal(BA.size, A.berry.length / 4, 'each number once'); const same = (a, b, what) => assert.ok(String([...a]) === String([...b]), what); same(A.from.berry, A.from.berryBare, 'the same numbers'); same(A.berry, A.berryBare, 'with and without its berries on the same spot');
  same(bush(plantJungle(L, { step: 1, more: 1 })), BA, 'again'); same(bush(plantJungle(L, { step: 2, more: 0 })), BA, 'Potato has them all');
  // (the lab at one of the places after the first three brings that place's own berries, close by; every bush further off is the same)
  LANDING.forEach((p, i) => { const C = { ...p, r: 12.5 }, B = bush(plantJungle(inClearing(L, C), { step: 1, more: 1 })); let own = 0; for (const [n, v] of B) { const by = Math.hypot(v[0] - C.x, v[1] - C.z) < 80; if (i > 2 && !BA.has(n)) { own++; assert.ok(by); } else if (i < 3 || !by) assert.deepEqual(v, BA.get(n)); assert.ok(Math.hypot(v[0] - C.x, v[1] - C.z) > C.r + 1.4, 'none in the clearing'); } assert.ok(BA.size - (B.size - own) < 6); assert.equal(own > 3, i > 2, 'its own berries'); });
});
test('gather: false: no berry bushes, and every plant of the island with them stands in the island without (it leaves out only what a bush or a stone stands on)', () => {
  const N = plantJungle(L, { step: 1, more: 1, gather: false }); assert.equal(N.berry.length + N.berryBare.length, 0); let all = 0, now = 0;
  for (const k of KINDS) { if (k.startsWith('berry')) continue; const has = new Set(); for (let i = 0; i < N[k].length; i += 4) has.add(N[k][i] + ',' + N[k][i + 2]); all += has.size; for (let i = 0; i < A[k].length; i += 4) { now++; if (!has.has(A[k][i] + ',' + A[k][i + 2])) assert.fail(k + ' at ' + A[k][i] + ', ' + A[k][i + 2]); } }
  assert.ok(now < all && now > all * 0.98, now + ' of ' + all);
});
test('berries are within a minute\'s walk of each landing place, and all over the lowland woods', () => {
  const all = [...BA.values()], minute = 60 * 1.6; for (const p of LANDING) { const n = [...(LANDING.indexOf(p) < 3 ? BA : bush(plantJungle(inClearing(L, { ...p, r: 12.5 })))).values()].filter(([x, z]) => Math.hypot(x - p.x, z - p.z) < minute * 0.85).length; assert.ok(n >= 5, p.x + ': ' + n); }
  // (of the lowland woods, sampled where the land's trees stand: how many places have a bush within 60 m)
  let near = 0, woods = 0; const T = L.trees; for (let t = 0; t < T.length; t += 6 * 17) { const k = L.cellAt(T[t], T[t + 1]); if (T[t + 4] < 0.08 || k < 0 || L.height[k] > 80 || L.slope[k] > 20) continue; woods++; if (all.some(([x, z]) => Math.hypot(x - T[t], z - T[t + 1]) < 60)) near++; } assert.ok(woods > 100); assert.ok(near / woods > 0.9, near + ' of ' + woods);
  // (a person can stand beside each: on soil, on ground he walks, dry, no trunk in it)
  for (const [x, z] of all) { const k = L.cellAt(x, z); assert.equal(L.kind[k], 2); assert.ok(L.slope[k] <= 32); }
});
test('a bush picked is bare at once, its berries come back by the clock, and that is kept', () => {
  const S = makeStore({ land: 'x' }); assert.ok(S.laden(5)); S.pick(5); assert.ok(!S.laden(5)); assert.equal(ripeAt(S.picked(5)), 0); S.tick(DAYS.berries * 0.6); assert.ok(ripeAt(S.picked(5)) > 0.1 && !S.laden(5));
  const B = makeStore({ land: 'x', saved: JSON.parse(JSON.stringify(S.saved())) }); assert.ok(!B.laden(5)); assert.ok(Math.abs(B.picked(5) - S.picked(5)) < 1e-3); B.tick(DAYS.berries * 0.41); assert.ok(B.laden(5)); assert.equal(ripeAt(B.picked(5)), 1); assert.deepEqual(B.saved().bushes, []); assert.ok(S.laden(6));
  let was = 0; for (let a = 0; a <= DAYS.berries; a += 0.01) { assert.ok(ripeAt(a) >= was); was = ripeAt(a); }
});
test('what the worker is handed to grow a young tree can be handed to it', () => {
  // (the island's kinds that give wood are plain changes of these three (kinds.js); the ivy one of them wears has a function in its recipe, so it goes by its name)
  for (const k of ['banyan', 'roundCrown', 'palm']) structuredClone(RECIPE[k]); assert.throws(() => structuredClone(RECIPE.ivyClimbing)); structuredClone({ id: RECIPE.ivyClimbing.id, leaf: RECIPE.ivyClimbing.leaf });
});

test('a trunk between the eye and him goes away whole in a moment; the one he chops, one beside him and one behind the eye stay', () => {
  const eye = { x: 0, z: 0 }, him = [0, 1, 4]; const at = (x, z, r = 0.3) => ({ x, z, r });
  for (const [t, way] of [[at(0, 2), true], [at(0.5, 2), true], [at(0.7, 2), false], [at(0, 0.1), true], [at(0, -0.5), false], [at(0, 4.7), false], [at(0.7, 4), false], [at(0, 3.6), false], [at(1.2, 2, 1), true]]) assert.equal(inTheWay(t, 0, 0, 0, 4), way, JSON.stringify(t));
  const S = makeSight(), T = at(0, 2); let n = 0; while (S.update(1 / 60, [T], eye, him)[0][2] < 1) { assert.deepEqual(S.gone[0].slice(0, 2), [0, 2]); assert.ok(++n < 20); } assert.ok(n > 10, 'it takes a moment');
  // (back again when the way is clear, and never both at once in two places)
  S.update(1 / 60, [at(0.8, 2)], eye, him); assert.ok(S.gone[0][2] < 1); for (let i = 0; i < 20; i++) S.update(1 / 60, [], eye, him); assert.ok(S.gone.every((g) => g[2] === 0));
  // (the edge does not flicker: gone, it comes back only a little further out than where it went; his own eyes: nothing goes)
  S.update(0.3, [at(0.55, 2)], eye, him); assert.equal(S.gone[0][2], 1); assert.ok(inTheWay(at(0.7, 2), 0, 0, 0, 4, true)); S.update(1, [T], eye, null); assert.ok(S.gone.every((g) => g[2] === 0));
  const many = Array.from({ length: 7 }, (_, i) => at(0, 0.4 + i * 0.4, 0.05)); S.update(1, many, eye, him); assert.equal(S.gone.filter((g) => g[2] > 0).length, SIGHTS);
});
test('a tree on a bank is cut higher, so that its stump stands over the ground; on level ground, or a gentle slope, where it always was', () => {
  for (const size of [0.6, 1, 1.4]) { assert.equal(stepsUp(0, size, 0.5), 0); assert.equal(stepsUp(0.15, size, 0.5), 0); for (let over = 0; over < 2.2; over += 0.1) { const k = stepsUp(over, size, 0.5), up = (0.5 + k * HIGHER) * size; assert.ok(up >= over + OVER - 1e-9, over + ' m of bank, cut at ' + up); if (k) assert.ok(up - HIGHER * size < over + OVER, 'no higher than it must'); } }
});
