// A built fence in the simulation (fence.js, and what world.js, physics.js and behaviour.js ask of it): the maps the way-finder reads are the same however the pieces came; no animal gets into a
// ring that was empty when it closed; a gap, or an open gate, lets through those that fit; and with no fence the run is the very same run.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=42'; import { makeWorld } from '../world.js?v=36'; import { settingsWith } from '../settings.js?v=37'; import { tableWith } from '../costs.js?v=36'; import { SPECIES } from '../species.js?v=37';
import { changeFence, startFence, crossing, apart2, STOPS } from '../fence.js?v=1'; import { LANDING } from '../../dino/clearing.js?v=2'; import { makeFences, solids } from '../../dino/fence.js?v=5';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), H = L.world / 2, C = LANDING[0], clearing = { x: C.x, z: C.z, r: 12.5 }, KG = [5, 500, 2000];
const ringOf = (cx, cz, r, k0 = 0) => { const n = Math.ceil(Math.PI * r); return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI; return ['f1.' + (k0 + i), cx + Math.cos(a) * r, cz + Math.sin(a) * r, cx + Math.cos(b) * r, cz + Math.sin(b) * r, 0.12, false]; }); };
const within = (P, x, z) => { let on = false; for (const [, ax, az, bx, bz] of P) if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) on = !on; return on; };
const here = (sim, a) => { const f = Math.max(0, Math.min((sim.tick - a.last) / 2, (a.next - a.last) / 2)); return [a.x0 + a.vx * f - H, a.y0 + a.vy * f - H]; };
const begin = (seed, more = {}) => makeSim({ seed, world: { clearing, ...more } }, { land: L }), afoot = (sim) => sim.animals.filter((a) => a.alive && !a.flies), inRing = (sim, P) => afoot(sim).filter((a) => within(P, ...here(sim, a)));

test('two ways cross, or how far apart they pass', () => {
  assert.ok(crossing(0, -1, 0, 1, -1, 0, 1, 0)); assert.ok(!crossing(0, -1, 0, -0.1, -1, 0, 1, 0)); assert.ok(!crossing(3, -1, 3, 1, -1, 0, 1, 0)); assert.ok(!crossing(0, 0, 0, 1, -1, 0, 1, 0), 'one that begins on it has not crossed it'); assert.equal(apart2(0, -1, 0, 1, -1, 0, 1, 0), 0); assert.ok(Math.abs(apart2(0, 2, 5, 2, -1, 0, 1, 0) - 4) < 1e-9);
});

const S = settingsWith({}), T = tableWith(S.costs), world = () => makeWorld(1, { ...S.world, clearing }, L, T), P = ringOf(C.x, C.z, 40), asked = P.map(([id, ax, az, bx, bz, w, gap]) => ({ id, ax: ax + H, ay: az + H, bx: bx + H, by: bz + H, w, gap }));
const warm = (w) => { for (const kg of KG) { w.findPath(C.x + H + 60, C.z + H, C.x + H - 60, C.z + H, kg, true); w.waterRoute(C.x + H + 60, C.z + H, kg, true); w.drinkD(C.x + H + 60, C.z + H, kg); } }, at = (a, r) => [C.x + H + Math.cos(a) * r, C.z + H + Math.sin(a) * r];
// (the same parts of the land joined, whatever number each part has)
const parts = (a, b) => { const m = new Map(), q = new Map(); for (let i = 0; i < a.length; i++) { if ((a[i] < 0) !== (b[i] < 0)) return false; if (a[i] < 0) continue; if (!m.has(a[i])) m.set(a[i], b[i]); else if (m.get(a[i]) !== b[i]) return false; if (!q.has(b[i])) q.set(b[i], a[i]); else if (q.get(b[i]) !== a[i]) return false; } return true; };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), alike = (X, Y, say) => { for (const cls of [0, 1, 2]) { const a = X.layer(cls), b = Y.layer(cls); for (const k of ['ways8', 'ways4']) assert.ok(same(a.m[k], b.m[k]), say + ' ' + k); for (const k of ['comp', 'comp4']) assert.ok(parts(a.m[k], b.m[k]), say + ' ' + k); assert.ok(same(a.D(false), b.D(false)) && same(a.D(true), b.D(true)), say + ': the way to water'); assert.equal(a.links.size, b.links.size); } };
test('a ring put up a piece at a time, in any order, some of it taken down and put up again, leaves the very maps the whole ring at once does; and taken down again, those of a land that never had one', () => {
  const A = world(); warm(A); const F = A.fenceOn(), order = [...asked]; let s = 7; const dice = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const p of order) { F.change([p], []); if (dice() < 0.2) { F.change([], [p.id]); F.change([p], []); } } const B = world(), G = B.fenceOn(); G.change(asked, []); warm(B); alike(F, G, 'a piece at a time');
  const ways = (kg) => { let n = 0; for (let a = 0; a < 6.28; a += 0.5) { const [x, y] = at(a, 25), [u, v] = at(a, 60), p = A.findPath(u, v, x, y, kg, true); if (!p || !p.reached) continue; n++; let q = [u, v]; for (const z of p) { assert.ok(!F.crosses(q[0], q[1], z[0], z[1]), 'a leg of the way goes across the fence'); q = z; } } return n; };
  for (const kg of KG) assert.equal(ways(kg), 0, 'a way into a closed ring');
  // (an open gate, one piece wide: a way in for the small and the middling, not for the biggest; two pieces wide: for all)
  F.change([{ ...asked[10], w: 0, gap: true }], [asked[10].id]); const one = KG.map(ways); assert.ok(one[0] > 6 && one[1] > 6 && one[2] === 0, one.join()); F.change([{ ...asked[10], w: asked[10].w }], [asked[10].id]); assert.deepEqual(KG.map(ways), [0, 0, 0]);
  F.change([], [asked[10].id, asked[11].id]); const two = KG.map(ways); assert.ok(two.every((n) => n > 6), two.join()); F.change([], asked.map((p) => p.id)); const D = world(); warm(D); alike(F, D.fenceOn(), 'taken down');
});

test('three starts, four rings each on the busiest ground of the island, closed when nobody was in them: two days on nobody is, and those that came up to them went along them', () => {
  for (const seed of [1, 2, 3]) {
    const sim = begin(seed), G = 40, n = 100, seen = new Int32Array(n * n), spots = []; while (sim.tick < 2400) { sim.runTo(sim.tick + 40); for (const a of afoot(sim)) if (sim.world.mainAt(a.x, a.y, a.m)) seen[Math.floor(a.y / G) * n + Math.floor(a.x / G)]++; }
    for (const c of Array.from(seen.keys()).sort((a, b) => seen[b] - seen[a])) { const x = (c % n + 0.5) * G - H, z = (Math.floor(c / n) + 0.5) * G - H; if (spots.every((q) => Math.hypot(q.x - x, q.z - z) > 80) && Math.hypot(x - C.x, z - C.z) > 60) spots.push({ x, z, P: ringOf(x, z, 20, spots.length * 100), shut: false }); if (spots.length === 4) break; }
    const met = new Set(), end = sim.tick + 7200; let shut = 0; while (sim.tick < end) { sim.runTo(sim.tick + 6); for (const q of spots) { const I = inRing(sim, q.P);
      if (!q.shut) { if (!I.length && !sim.nests.some((o) => o.n > 0 && within(q.P, o.x - H, o.y - H))) { changeFence(sim, { put: q.P }); q.shut = true; shut++; } continue; }
      assert.equal(I.length, 0, `start ${seed}: ${I.map((a) => SPECIES[a.k].name)} got in`); for (const a of afoot(sim)) if (Math.abs(Math.hypot(a.x - H - q.x, a.y - H - q.z) - 20) < a.bodyS + a.bodyR + 2) { met.add(a.id); assert.ok(sim.world.fence.hits(a.x, a.y, a.h, a.bodyS, a.bodyR) < 0.05, 'a body in the wood'); } } }
    assert.ok(shut >= 3, `start ${seed}: only ${shut} closed`); assert.ok(met.size > 3, `start ${seed}: only ${met.size} came near, so nothing was tried`);
  }
});

test('those inside when a ring closes stay in it; two pieces taken out, they find the way; and one that flies takes no notice', () => {
  const door = (a, b) => [C.x + Math.sin(2.07) * a - Math.cos(2.07) * b, C.z + Math.cos(2.07) * a + Math.sin(2.07) * b, 0], spots = [[24, 0], [28, 9], [27, -8], [34, 4], [33, -13], [38, 13]].map((q) => door(...q)), ring = ringOf(C.x, C.z, 42), sim = begin(3, { first: { kind: 'horned', spots } });
  changeFence(sim, { put: ring }); const herd = inRing(sim, ring); assert.ok(herd.length >= 3); while (sim.tick < 3600) { sim.runTo(sim.tick + 20); assert.ok(herd.every((a) => !a.alive || within(ring, ...here(sim, a)))); }
  changeFence(sim, { take: ring.slice(43, 45).map((p) => p[0]) }); sim.runTo(3600 * 2.5); assert.ok(herd.filter((a) => a.alive && !within(ring, ...here(sim, a))).length >= 2, 'none found the way out'); assert.ok(!STOPS.walker({ flies: true }) && STOPS.walker({ flies: false }));
});

test('a run that begins with a fence up: nobody is shut in, those the dice put there stand outside; and a run with none is the same run it was', () => {
  const spots = [[24, 0], [28, 9], [27, -8], [34, 4]].map(([a, b]) => [C.x + Math.sin(2.07) * a - Math.cos(2.07) * b, C.z + Math.cos(2.07) * a + Math.sin(2.07) * b, 0]), ring = ringOf(C.x, C.z, 42), first = { kind: 'horned', spots };
  for (const seed of [1, 2]) { const a = begin(seed, { first }), b = begin(seed, { first, fence: ring }); assert.ok(inRing(a, ring).length >= 3); assert.equal(inRing(b, ring).length, 0); assert.equal(a.animals.length, b.animals.length); let moved = 0; a.animals.forEach((q, i) => { const o = b.animals[i]; if (q.x === o.x && q.y === o.y) return; moved++; assert.ok(b.world.canWalk(o.x, o.y, o)); assert.ok(b.world.fence.hits(o.x, o.y, o.h, o.bodyS, o.bodyR) === 0); }); assert.ok(moved >= 3 && moved < 12, moved + ' moved'); }
  const line = (s) => s.animals.map((a) => [a.id, a.x, a.y, a.h, a.energy, a.state].join()).join('|'), a = begin(4), b = begin(4); assert.equal(a.world.fence, null); assert.deepEqual(changeFence(b, { put: [], take: ['f1.3'] }), []); assert.equal(b.world.fence, null); a.runTo(900); b.runTo(900); assert.equal(line(a), line(b)); assert.deepEqual(startFence(b, []), []);
});

test('a gate two pieces wide in a ring of logs: shut, a herd of three-horns stays in; open, they walk out by it and nowhere else; one piece wide is too narrow for them, open or not', () => {
  const door = (a, b) => [C.x + Math.sin(2.07) * a - Math.cos(2.07) * b, C.z + Math.cos(2.07) * a + Math.sin(2.07) * b, 0], spots = [[24, 0], [28, 9], [27, -8], [34, 4], [33, -13], [38, 13]].map((q) => door(...q));
  const points = Array.from({ length: 22 }, (_, i) => [C.x + Math.cos(i / 22 * 6.2832) * 42, C.z + Math.sin(i / 22 * 6.2832) * 42]), day = 3600, by = (wide) => {
    const F = makeFences(), run = F.lay({ points, closed: true, look: 'palisade', gates: [20, 62, 104].map((k) => [k, wide]) }), G = run.pieces.filter((p) => p.gate), sim = begin(3, { first: { kind: 'horned', spots } }); F.build(run.pieces.map((p) => p.id)); assert.equal(G.length, 3); assert.ok(G.every((p) => p.bays === wide));
    const told = () => run.pieces.flatMap((p) => solids(p)), ring = points.map((a, i) => ['', ...a, ...points[(i + 1) % points.length]]); let was = told(); changeFence(sim, { put: was }); const herd = inRing(sim, ring).filter((a) => a.m > 800 && SPECIES[a.k].id === 'horned'); assert.ok(herd.length >= 3);
    while (sim.tick < day / 2) { sim.runTo(sim.tick + 20); assert.ok(herd.every((a) => !a.alive || within(ring, ...here(sim, a))), 'one got through a gate that is shut'); }
    for (const p of G) F.swing(p.id, 1); const now = told(), had = new Map(was.map((s) => [s[0], s.join()])), ids = new Set(now.map((s) => s[0])); changeFence(sim, { put: now.filter((s) => had.get(s[0]) !== s.join()), take: was.filter((s) => !ids.has(s[0]) || now.some((q) => q[0] === s[0] && q.join() !== s.join())).map((s) => s[0]) });
    const at = new Map(herd.map((a) => [a.id, here(sim, a)])), out = []; while (sim.tick < day * 3) { sim.runTo(sim.tick + 4); for (const a of herd) { if (!a.alive) continue; const q = here(sim, a), w = at.get(a.id); if (within(ring, ...w) && !within(ring, ...q)) out.push([a.m, Math.min(...G.map((p) => Math.hypot((p.a[0] + p.b[0]) / 2 - q[0], (p.a[1] + p.b[1]) / 2 - q[1])))]); at.set(a.id, q); } } return out;
  };
  const wide = by(2), slim = by(1); assert.ok(wide.length >= 2, 'none walked out by a wide gate'); for (const [m, d] of wide) { assert.ok(m > 800); assert.ok(d < 3.5, `one of ${m} kg went out ${d.toFixed(1)} m from a gate`); } assert.equal(slim.length, 0, 'one squeezed out by a gate too narrow for it');
});
