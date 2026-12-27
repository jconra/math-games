// What lies loose on the island (slice 4): the plain rules (loose.js), the shapes (looseshape.js), what is taken and kept (gather.js). No page.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { plantJungle, drawnHeight, KINDS } from '../jungle.js?v=10';
import { inClearing, LANDING } from '../clearing.js?v=2';
import { makeLoose, laysOut, onBar, thicker, THICK, SIZE, WADE, KINDS3, SHAPES } from '../loose.js?v=5';
import { shapesOf, poseOf, shapeOf, turned } from '../looseshape.js?v=5';
import { makeStore, looseKind, looseId, DAYS, WOOD, VERSION } from '../gather.js?v=5';
import { inStone } from '../rock.js?v=3';
import { onFoot } from '../landing.js?v=1';
import { things } from '../walk.js?v=5';
import { GRASS_RISE, GRASS_LAY, GRASS_STEP } from '../reach.js?v=2';
import { BUILT, DIALS } from '../dials.js?v=7';

const L0 = await loadLand('dino-island-seed7', path.join(path.dirname(fileURLToPath(import.meta.url)), '../../ecosystem-rt/lands')), cut = (n) => inClearing(L0, { ...LANDING[n], r: 12.5 });
const P0 = plantJungle(L0, { step: 1, more: 1, loose: true }), S0 = makeLoose({ L: L0, planted: P0 }), SPOTS = LANDING.map((p) => [p.x, p.z]).concat([[0, 0], [-1200, 300], [600, 1200], [1500, 100], [-400, -1100]]);
const all = SPOTS.map(([x, z]) => S0.near(x, z, 110)), flat = [...new Map(all.flat().map((t) => [t.id, t])).values()], place = (t) => [t.id, t.x, t.z, t.size, t.turn, t.shape, t.of, t.deep, t.wet, t.moss].join(' ');

test('laid for the loose things or not, the jungle is the same jungle', () => { const P = plantJungle(L0, { step: 1, more: 1 }); assert.equal(P.loose, undefined); for (const k of KINDS) { assert.deepEqual(P[k], P0[k]); assert.deepEqual(P.from[k], P0.from[k]); } assert.deepEqual(P.stats, P0.stats); });

test('the same things in the same places on every load, at every quality and with any clearing cut', () => {
  assert.ok(flat.length > 2000, 'there is something to compare: ' + flat.length);
  for (const [n, step, more] of [[0, 1, 1], [1, 2, 0], [8, 1, 0], [6, 4, 1]]) {
    const L = cut(n), S = makeLoose({ L, planted: plantJungle(L, { step, more, loose: true }) }), C = L.clearing; let gone = 0;
    SPOTS.forEach(([x, z], i) => { const now = new Map(S.near(x, z, 110).map((t) => [t.id, place(t)])); for (const t of all[i]) { if (Math.hypot(t.x - C.x, t.z - C.z) < C.r + 1.5 + t.size / 2) { assert.ok(!now.has(t.id)); gone++; } else assert.equal(now.get(t.id), place(t), t.id); now.delete(t.id); } assert.equal(now.size, 0, 'nothing more than on the island with no clearing'); }); assert.ok(gone < 60);
  }
});

test('nothing in deep water, in a trunk, in a boulder, on ground that would not hold it, or where nobody can walk', () => {
  const foot = onFoot(L0, { ...LANDING[0], r: 0 }, 260), T = L0.trees, drawn = drawnHeight(L0, 1); let wet = 0;
  for (const t of flat) {
    const k = L0.cellAt(t.x, t.z); assert.ok(L0.walk[k] && S0.stretch[k], t.id); assert.ok(L0.kind[k] !== 0 && L0.kind[k] !== 4, t.id); const h = drawn(t.x, t.z); assert.ok(h > L0.sea - WADE, t.id);
    if (L0.kind[k] === 5 || L0.kind[k] === 6) { const d = L0.water[k] - h; assert.ok(d <= WADE, t.id + ' lies ' + d + ' m deep'); if (d > 0) { wet++; assert.equal(t.kind, 'stone', 'only a stone lies in water'); assert.equal(t.wet, 1); } } assert.ok(!inStone(L0, t.x, t.z), t.id);
  }
  assert.ok(wet > 3, 'stones in the stream beds: ' + wet); for (let i = 0; i < T.length; i += 6) if (T[i + 4] >= 0.02) for (const s of all[0]) assert.ok(Math.hypot(T[i] - s.x, T[i + 1] - s.z) >= T[i + 4], s.id);
  for (const n of [0, 8]) { const L = cut(n), S = makeLoose({ L, planted: plantJungle(L, { step: 1, more: 1, loose: true }) }); assert.equal(S.near(L.clearing.x, L.clearing.z, L.clearing.r + 1.5).length, 0); }
  // (every landing place is on the one stretch things lie on, so what lies round it can be walked to)
  for (const p of LANDING) assert.ok(S0.stretch[L0.cellAt(p.x, p.z)]); for (const t of all[0]) if (Math.hypot(t.x - LANDING[0].x, t.z - LANDING[0].z) < 60) assert.ok(foot(t.x, t.z) < 200, t.id);
});

test('each where its kind comes from: sticks and hung vines by their own tree, stones thickest where stone is', () => {
  const T = L0.trees, on = {}; for (const t of flat) { on[t.on] = (on[t.on] || 0) + 1; if (t.kind === 'stick') { const o = Math.floor(t.n / 8) * 6; assert.ok(WOOD.includes(t.of)); assert.ok(Math.hypot(T[o] - t.x, T[o + 1] - t.z) < 1.6 + 0.24 * T[o + 3] + 0.01); } if (t.kind === 'vine' && t.of) assert.equal(t.of, 'tallIvy'); if (t.kind === 'vine' && !t.of) assert.ok(P0.near[L0.cellAt(t.x, t.z)] > 0 && t.n < 2e6); }
  for (const w of ['rock', 'cliff', 'scree', 'bed', 'bank', 'boulder', 'soil', 'under', 'damp']) assert.ok(on[w] > 0, w + ' has some'); const [least, most] = SIZE.stone; for (const t of flat) if (t.kind === 'stone') assert.ok(t.size >= least && t.size <= most);
});

test('a thing is found again by its name, and a name nobody bears finds nothing', () => {
  assert.equal(new Set(all[0].map((t) => t.id)).size, all[0].length); for (const t of flat.filter((_, i) => i % 7 === 0)) { assert.deepEqual(S0.thing(t.id), t); assert.equal(looseKind(t.id), t.kind); assert.equal(looseId(t.kind, t.n), t.id); }
  for (const id of ['', 's', 'x12', 't12', 'r3', 'b7', 's-4', 's1.5', 'k999999999', 'v99999999', 's99999999', null, undefined, 7]) assert.equal(S0.thing(id), null, String(id)); for (const id of ['t12', 'r3', 'b7', 'f1.2', null]) assert.equal(looseKind(id), null);
});

test('a thicker table only adds: nothing moves and nothing loses its name', () => {
  let was = new Map(); for (const k of [0.4, 1, 2.2]) { const S = makeLoose({ L: L0, planted: P0, thick: thicker(k) }), now = new Map(S.near(...SPOTS[0], 110).map((t) => [t.id, place(t)])); for (const [id, p] of was) assert.equal(now.get(id), p); assert.ok(now.size > was.size * 1.4); was = now; }
  const S = makeLoose({ L: L0, planted: P0 }); S.setThick(thicker(0)); assert.equal(S.near(...SPOTS[0], 110).length, 0); S.setThick(THICK); assert.deepEqual(S.near(...SPOTS[0], 110).map(place), all[0].map(place)); assert.equal(thicker({ stone: 0 }).stone.rock, 0); assert.equal(thicker({ stone: 0 }).stick.under, THICK.stick.under);
});

test('a game can begin at every landing place: the parts of any first axe within a minute of the door', () => {
  LANDING.forEach((p, n) => { const x = p.x + Math.sin(p.heading) * 12.5, z = p.z + Math.cos(p.heading) * 12.5, c = { stone: 0, stick: 0, vine: 0 }; for (const t of S0.near(x, z, 60)) if (Math.hypot(t.x - p.x, t.z - p.z) > 14.5) c[t.kind]++; assert.ok(c.stone >= 8 && c.stick >= 6 && c.vine >= 4, `place ${n}: ${JSON.stringify(c)}`); });
});

test('what is taken is gone, is kept, and is gone when it is opened again; a save from before opens as it did', () => {
  const S = makeStore({ land: 'here' }), [a, b] = all[0].filter((t) => t.kind === 'stone'), v = all[0].find((t) => t.kind === 'vine'); assert.equal('loose' in S.saved(), false, 'nothing taken: saved as it always was'); assert.deepEqual(Object.keys(S.saved()), ['v', 'land', 'trees', 'bushes', 'rocks']);
  assert.equal(S.taken('stone', a.n), -1); S.take('stone', a.n); S.take('vine', v.n); S.tick(2); assert.equal(S.taken('stone', a.n), 2); assert.equal(S.taken('stone', b.n), -1); assert.equal(S.taken('stick', a.n), -1, 'a stone\'s number is no stick\'s');
  const text = JSON.stringify(S.saved()), again = makeStore({ land: 'here', saved: JSON.parse(text) }); assert.equal(again.refused, ''); assert.equal(again.taken('stone', a.n), 2); assert.equal(again.taken('vine', v.n), 2); assert.equal(again.taken('stone', b.n), -1); assert.equal(JSON.stringify(again.saved()), text);
  const near = S0.near(...SPOTS[0], 110, { taken: (k, n) => again.taken(k, n) >= 0 }); assert.equal(near.length, all[0].length - 2); assert.ok(!near.some((t) => t.id === a.id || t.id === v.id));
  const old = makeStore({ land: 'here', saved: { v: VERSION, land: 'here', trees: [5, 1.5], bushes: [], rocks: [3] } }); assert.equal(old.refused, ''); assert.equal(old.age(5), 1.5); assert.equal(old.taken('stone', a.n), -1); assert.deepEqual(old.saved(), { v: VERSION, land: 'here', trees: [5, 1.5], bushes: [], rocks: [3] });
  for (const bad of [null, 7, [], { stone: 'x' }, { stone: [1.5, 2, -3, 1, 4] }, { other: [1, 2] }]) assert.equal(makeStore({ land: 'here', saved: { v: VERSION, land: 'here', loose: bad } }).refused, '');
});

test('sticks and vines come back after a few days, stones never do; a save from before tells how long ago each was taken', () => {
  assert.equal(DAYS.stone, Infinity); for (const k of ['stick', 'vine']) assert.ok(DAYS[k] >= 2 && DAYS[k] <= 5, 'a few'); const S = makeStore({ land: 'here' }); for (const k of KINDS3) S.take(k, 9); S.tick(DAYS.stick - 0.01); for (const k of KINDS3) assert.ok(S.taken(k, 9) >= 0, k + ' is still gone');
  const mid = JSON.parse(JSON.stringify(S.saved())), again = makeStore({ land: 'here', saved: mid }); for (const T of [S, again]) { T.tick(0.02); assert.equal(T.taken('stick', 9), -1); assert.equal(T.taken('vine', 9), -1); assert.ok(T.taken('stone', 9) >= 0); assert.deepEqual(T.saved().loose.stick, []); T.tick(1000); assert.ok(T.taken('stone', 9) >= 0, 'a stone never'); T.take('stick', 9); assert.equal(T.taken('stick', 9), 0, 'taken once more'); }
  const old = makeStore({ land: 'here', saved: { v: VERSION, land: 'here', trees: [], bushes: [], rocks: [], loose: { stone: [4, 90.5], stick: [5, 90.5, 6, 0.5], vine: [7, 12] } } }); assert.equal(old.refused, ''); assert.ok(old.taken('stone', 4) > 90); assert.equal(old.taken('stick', 5), -1); assert.equal(old.taken('stick', 6), 0.5); assert.equal(old.taken('vine', 7), -1);
});
test('one comes back only when nobody is near to see it come, and never where a fence or a building stands by then', () => {
  const held = new Set(), at = (o) => laysOut(held, 'k9', { gone: false, barred: false, here: false, near: false, ...o }); assert.ok(at({ here: true, near: true })); assert.equal(at({ gone: true, near: true }), false); assert.equal(at({ near: true }), false, 'its days are over, and you stand by it'); assert.equal(at({ near: true }), false); assert.ok(at({}), 'you have gone'); assert.ok(at({ here: true, near: true }));
  assert.ok(at({ here: true, near: true, barred: true }), 'a fence is built over one in sight: it does not vanish'); assert.equal(at({ barred: true }), false, 'you have been away'); assert.equal(at({ near: true }), false, 'the fence is taken down before your eyes'); assert.ok(at({}));
  const bar = { x: 0, z: 0, r: 0.12, heading: Math.PI / 2, half: 1 }; assert.ok(onBar(bar, 0.9, 0.3, 0.4) && onBar(bar, 1.4, 0, 0.4)); assert.ok(!onBar(bar, 0, 0.7, 0.4) && !onBar(bar, 1.7, 0, 0.4)); assert.ok(onBar({ x: 3, z: 3, r: 0.1 }, 3, 3.2, 0.2));
});
test('stones of every size a hand can lift, from a fist to a head: the larger ones under cliffs and round boulders, the smaller in streams', () => {
  const S = flat.filter((t) => t.kind === 'stone'), size = (f) => S.filter(f).map((t) => t.size).sort((a, b) => a - b), all0 = size(() => true), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length; assert.ok(SIZE.stone[0] >= 0.09 && SIZE.stone[1] <= 0.3); for (const [a, b] of [[0.1, 0.14], [0.14, 0.19], [0.19, 0.27]]) assert.ok(all0.filter((v) => v >= a && v < b).length / all0.length > 0.2, a + ' to ' + b + ': ' + all0.filter((v) => v >= a && v < b).length + ' of ' + all0.length);
  assert.ok(mean(size((t) => ['cliff', 'boulder'].includes(t.on))) > mean(size((t) => ['bed', 'bank'].includes(t.on))) + 0.015);
});

test('the shapes: each kind all of one set of triangles, closed the right way round, a hand\'s breadth of difference between them', () => {
  for (const kind of KINDS3) for (const fine of [0, 1]) { const S = shapesOf(kind, fine); assert.equal(S.list.length, SHAPES[kind]); for (const w of S.list) { assert.equal(w.pos.length, S.n * 3); let x0 = 9, x1 = -9; for (let i = 0; i < w.pos.length; i += 3) { x0 = Math.min(x0, w.pos[i]); x1 = Math.max(x1, w.pos[i]); } assert.ok(x1 - x0 > 0.6 && x1 - x0 < 1.01, kind); assert.ok(w.lines.length > 60 && w.lines.length % 6 === 0);
    let wrong = 0; for (let i = 0; i < S.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => S.idx[i + q] * 3), P = w.pos, N = w.nor, u = [0, 1, 2].map((q) => P[b + q] - P[a + q]), v = [0, 1, 2].map((q) => P[c + q] - P[a + q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * (N[a] + N[b] + N[c]) + n[1] * (N[a + 1] + N[b + 1] + N[c + 1]) + n[2] * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) wrong++; } assert.ok(wrong < 4, `${kind} ${fine}: ${wrong} the wrong way round`); } }
});

test('each lies on its ground, let into it, on any slope; sunk, nothing of it shows', () => {
  for (const t of flat.filter((_, i) => i % 11 === 0)) {
    const h = (x, z) => L0.heightAt(x, z), O = poseOf(t, h), W = shapesOf(t.kind, 1).list[t.shape]; let low = 9, top = -9, down = -9; for (let i = 0; i < W.pos.length; i += 3) { const p = turned(O.q, [W.pos[i] * t.size, W.pos[i + 1] * t.size, W.pos[i + 2] * t.size]), over = O.y + p[1] - h(t.x + p[0], t.z + p[2]); low = Math.min(low, over); top = Math.max(top, over); down = Math.max(down, over - O.drop); }
    assert.ok(low < 0.012 && low > -0.2, `${t.id} its foot ${low}`); assert.ok(top > 0.012 && top < 0.32, `${t.id} its top ${top}`); assert.ok(down < 0, `${t.id} sunk, ${down} of it shows`); assert.ok(Math.abs(top - O.high) < 0.04);
  }
  const t = flat.find((q) => q.kind === 'stick'), S = shapeOf(t, (x, z) => L0.heightAt(x, z)); assert.equal(S.pos.length, S.nor.length); let x = 0; for (let i = 0; i < S.pos.length; i += 3) x = Math.max(x, Math.hypot(S.pos[i], S.pos[i + 2])); assert.ok(x > t.size * 0.4 && x < t.size * 0.6, 'in metres'); assert.ok(S.lines.length % 6 === 0);
});

test('laid out before it can show and let go after it is sunk, and nobody trips over it', () => { assert.ok(GRASS_LAY - GRASS_STEP > GRASS_RISE[1]); assert.deepEqual(things({ loose: all[0] }), []); for (const k of ['loose', 'looseGlint']) assert.ok(BUILT[k] && !DIALS[k]); assert.equal(BUILT.loose.values[0].fine, 0); });
