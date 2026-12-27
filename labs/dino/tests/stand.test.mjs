// AN ANIMAL ON A SLOPE (stand.js): how its body leans from the ground's heights, how that eases, and how a neck or a tail is bent clear of the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEG, MOST, own, bound, follow, counts, tame, leanOf, need, onGround, reach } from '../stand.js?v=1';
const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, (what || '') + ' ' + a + ' against ' + b);
const FOUR = { along: 1, across: 1, ends: 1 }, lean = (hf, hh, hl = 0, hr = 0, sh = FOUR) => leanOf({}, hf, hh, 1, hl, hr, 1, sh);

test('flat ground: no lean at all, and a slope leans a body by its angle, along and across, up and down', () => {
  assert.deepEqual(lean(0, 0), { along: 0, pitch: 0, side: 0, roll: 0, lift: 0 });
  for (const deg of [-15, -6, 3, 12, 18]) { const h = Math.tan(deg * DEG), o = lean(h, -h); near(o.pitch, deg * DEG, 1e-9, 'along ' + deg); near(o.lift, 0, 1e-9); assert.equal(o.roll, 0); }
  for (const deg of [-11, 7]) { const h = Math.tan(deg * DEG), o = lean(0, 0, h, -h); near(o.roll, deg * DEG, 1e-9, 'across ' + deg); assert.equal(o.pitch, 0); }
  const h = Math.tan(20 * DEG); near(lean(h, -h, 0, 0, { along: 0.5, across: 1, ends: 1 }).pitch, 10 * DEG, 1e-9, 'half the slope');
});
test('a lean has a most, reached softly: never past it, never less for a steeper slope', () => {
  let was = -1; for (let s = 0; s <= 6; s += 0.05) { const o = lean(s, -s, s, -s); assert.ok(o.pitch <= MOST.along && o.roll <= MOST.across, 'at ' + s); if (s <= 1) { assert.ok(o.pitch >= was - 1e-12); was = o.pitch; } }
  assert.equal(bound(0.1, 1), 0.1); assert.ok(bound(50, 1) <= 1 && bound(-50, 1) >= -1); let p = 0; for (let x = 0; x < 3; x += 0.01) { const y = bound(x, 1); assert.ok(y >= p && y - p <= 0.0101); p = y; }
});
test("a cliff's edge or its foot does not tip a body that stands on the flat beside it; a narrow gully holds it level between its sides", () => {
  for (const drop of [-3, -8, -40, 3, 8, 40]) { const o = lean(drop, 0); near(o.pitch, 0, 1e-9, 'cliff of ' + drop); near(o.lift, 0, 1e-9); near(lean(0, 0, drop, 0).roll, 0, 1e-9); }
  const g = lean(3, 0.7); near(g.pitch, 0, 1e-9, 'a gully with one steep side'); near(g.lift, 0.7, 1e-9, 'it stands on both its sides');
  // (coming up a rise that ends in a cliff it comes level)
  assert.ok(Math.abs(lean(-9, -0.4).pitch) < 1e-9); assert.equal(counts(0.5), 1); assert.equal(counts(3), 0);
  // (and nothing jumps on the way from a slope to a cliff)
  let was = lean(0, -0.3).pitch; for (let d = 0; d > -4; d -= 0.02) { const p = lean(d, -0.3).pitch; assert.ok(Math.abs(p - was) < 0.03, 'at ' + d); was = p; } near(tame(0.4, 7), 0.4, 1e-12);
});
test('over a crest its feet are let down to the ground, in a hollow they are set up to it, within bounds', () => {
  near(lean(-0.2, -0.2).lift, -0.2, 1e-9); near(lean(0.2, 0.2).lift, 0.2, 1e-9); assert.equal(lean(0.2, 0.2).pitch, 0); assert.ok(lean(0.9, 0.9).lift <= 0.9 && lean(-0.9, -0.9).lift >= -0.5);
  near(lean(0.2, 0.2, 0, 0, { along: 1, across: 1, ends: 0.3 }).lift, 0.06, 1e-9, 'on two legs, whose feet are in the middle, a little');
});
test('it eases: no jump and no jerk, never past a goal that stands still, the same at any frame rate; a skip is there at once, a pause moves nothing', () => {
  const run = (fps, tau = 0.3) => { const m = { x: 0, v: 0 }, out = [0]; for (let i = 0; i < 2 * fps; i++) out.push(follow(m, 1, 1 / fps, tau)); return out; };
  const a = run(30), b = run(120); for (let i = 0; i < a.length; i++) near(a[i], b[i * 4], 1e-9, 'frame ' + i);
  for (let i = 1; i < a.length; i++) assert.ok(a[i] >= a[i - 1] && a[i] <= 1); assert.ok(a[1] < 0.03, 'sets off gently'); assert.ok(a[9] > 0.4 && a[9] < 0.8 && a[60] > 0.99);
  const m = { x: 0.4, v: 2 }; assert.equal(follow(m, 1, 0, 0.3), 0.4); assert.equal(follow(m, 1, Infinity, 0.3), 1); assert.equal(m.v, 0); const far = { x: 0, v: 0 }; near(follow(far, 1, 40, 0.3), 1, 1e-6, 'a very long step');
  // (behind a slope that grows steadily by its pace)
  const s = { x: 0, v: 0 }; let to = 0; for (let i = 0; i < 90; i++) { to += 0.5 / 30; follow(s, to, 1 / 30, 0.3); } near(to - s.x, 0.5 * 0.3, 0.02);
});
test('each animal eases at its own pace', () => { const N = Array.from({ length: 200 }, (_, i) => own(i)); assert.equal(own(41), own(41)); assert.ok(Math.min(...N) < 0.05 && Math.max(...N) > 0.95); assert.equal(new Set(N).size, 200); assert.notEqual(own(7), own(7, 4)); });

test('how far a point has to move: nothing on flat ground, whatever its height; up as far as the ground is up for one on the ground; down only for one that belongs there', () => {
  for (const c of [-0.1, 0, 0.03, 0.4, 3]) for (const n of [0, 1]) assert.equal(need(c, c, 0.2, n) + 0, 0);
  near(need(0, -0.5, 0.2, 1), 0.5, 1e-9, 'a mouth on the ground, the ground half a metre up'); near(need(0, 0.5, 0.2, 1), -0.5, 1e-9, 'and half a metre down'); assert.equal(need(0, 0.5, 0.2, 0) + 0, 0);
  assert.equal(need(3, 1, 0.2, 0), 0, 'a head far over the rise is left alone'); near(need(3, -0.4, 0.2, 0), 0.6, 1e-9, 'one that would be in it comes up to just over it');
  // (begun before it touches, and smooth: no step as a rise comes up under it)
  assert.ok(need(3, 0.25, 0.2, 0) > 0.01); let was = 0; for (let h = 3; h > -2; h -= 0.01) { const r = need(3, h, 0.2, 0); assert.ok(r >= was - 1e-12 && r - was < 0.0101); assert.ok(h + r >= -1e-9, 'clear of the ground at ' + h); was = r; }
  assert.equal(onGround(0, 0.2), 1); assert.equal(onGround(1, 0.2), 0);
});

// a neck of four joints and a head, seen from the side: straight out at `y`, or hanging down to a mouth at y - drop
const LONG = 2, SUM = 4.5, W = [1, 1, 1, 1, 0.5].map((w) => w / SUM), JU = [0, 0.4, 0.8, 1.2, 1.6];
const chain = (y, drop = 0) => { const at = (u) => y - drop * (u / LONG) ** 2; return { ju: JU, jy: JU.map(at), pu: [0.2, 0.6, 1, 1.4, 1.8, 2], py: [0.2, 0.6, 1, 1.4, 1.8, 2].map((u) => at(u) - 0.05), pj: [0, 1, 2, 3, 4, 4] }; };
const bent = (C, phi) => { let a = 0; const nu = [C.ju[0]], ny = [C.jy[0]], A = []; for (let i = 0; i < 5; i++) { if (i) { const du = C.ju[i] - C.ju[i - 1], dy = C.jy[i] - C.jy[i - 1]; nu[i] = nu[i - 1] + du * Math.cos(a) - dy * Math.sin(a); ny[i] = ny[i - 1] + du * Math.sin(a) + dy * Math.cos(a); } a += W[i] * phi; A[i] = a; } return C.pu.map((u, i) => { const j = C.pj[i], du = u - C.ju[j], dy = C.py[i] - C.jy[j]; return [nu[j] + du * Math.cos(A[j]) - dy * Math.sin(A[j]), ny[j] + du * Math.sin(A[j]) + dy * Math.cos(A[j])]; }); };
const ask = (C, ground, n = 0, from = 0) => { let phi = from; for (let k = 0; k < 4; k++) phi = reach(5, C.ju, C.jy, W, 6, C.pu, C.py, C.pj, C.py, ground, 0.15, n, 60 * DEG, 30 * DEG, LONG, phi); return phi; };
test('a neck over flat ground is not bent, high, low, or with its mouth on the ground', () => { for (const [y, d] of [[2, 0], [0.4, 0], [1, 0.95], [0.6, 0.55]]) for (const n of [0, 1]) near(ask(chain(y, d), () => 0, n), 0, 1e-9, y + ' ' + d + ' ' + n); });
test('a rise ahead lifts it: every point clear of the ground, no further than it has to, and more the higher the rise', () => {
  let was = 0; for (const s of [0.1, 0.2, 0.3, 0.45, 0.6]) { const C = chain(0.5), g = (u) => s * u, phi = ask(C, g), P = bent(C, phi), clear = Math.min(...P.map(([u, y]) => y - g(u))); assert.ok(phi >= was, 'rise ' + s); was = phi; assert.ok(clear > -1e-3, 'rise ' + s + ' clear by ' + clear); if (phi > 0.01) assert.ok(clear < 0.2, 'no higher than it needs: ' + clear); }
  assert.ok(was > 15 * DEG && was < 60 * DEG);
  // (found in one go, from no bend at all)
  const C = chain(0.5), g = (u) => 0.5 * u, one = reach(5, C.ju, C.jy, W, 6, C.pu, C.py, C.pj, C.py, g, 0.15, 0, 60 * DEG, 30 * DEG, LONG, 0); near(one, ask(C, g), 0.5 * DEG, 'in one go');
});
test('a mouth that eats goes to the real ground, uphill and down', () => { for (const s of [-0.25, -0.12, 0.1, 0.25]) { const C = chain(1, 0.95), g = (u) => s * u, P = bent(C, ask(C, g, 1)), clear = Math.min(...P.map(([u, y]) => y - g(u))); near(clear, 0, 0.02, 'slope ' + s); } });
test('the bend is shared: no joint takes more than its share, the head half as much, and a small change of the ground is a small change of the bend', () => {
  near(W.reduce((a, b) => a + b, 0), 1, 1e-12); assert.ok(Math.max(...W) * 60 <= 60 / SUM + 1e-9);
  let was = null; for (let s = 0; s < 0.7; s += 0.005) { const phi = ask(chain(0.5), (u) => s * u); if (was !== null) assert.ok(Math.abs(phi - was) < 2.5 * DEG, 'at ' + s + ': ' + (phi - was) / DEG); was = phi; }
});
test('a wall it cannot clear asks for more than the neck can do, and no more than half as much again; one curled up over its own root is left alone', () => {
  const phi = ask(chain(0.5), (u) => 6 * u); assert.ok(phi > 60 * DEG && phi <= 90 * DEG + 1e-9); assert.ok(bound(phi, 60 * DEG, 0.7) <= 60 * DEG);
  const C = { ju: [0, 0.05, 0.1, 0.05, 0], jy: [0.3, 0.25, 0.2, 0.15, 0.1], pu: [0, 0.02, 0.03, 0.02, 0, 0], py: [0.25, 0.2, 0.15, 0.1, 0.05, 0.05], pj: [0, 1, 2, 3, 4, 4] }; assert.equal(ask(C, () => -0.3, 1), 0);
});
test('the island gives it the ground as it is drawn, on dry land and under the water, and asks it after every pose, swimmers left out', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../island.js', import.meta.url), 'utf8'), at = (s) => { assert.equal(src.split(s).length, 2, 'once: ' + s); return src.indexOf(s); };
  assert.match(src, /const heightAt = \(x, z\) => land\.heightAt\(x, z\)/); at('makeStance({ L, ground: heightAt, bed: (x, z, hip) => Math.max(heightAt(x, z), waterOver(x, z) - FLOAT * hip) })');
  const place = at('B.o.position.set(a.x, a.y, a.z); if (a.swim)'), pose = at('B.pose(p); rec.posed = frameNo;'), hold = at('if (!a.swim) { const off = !!(a.led && a.led.off);'); assert.ok(place < pose && pose < hold && hold - pose < 120, 'put in its place, posed, then stood');
  // (a hatchling in its shell or in somebody's arms has no ground under it: it is held as a flyer in the air is; everything else as it is; and whoever has it look somewhere is asked in this order)
  at('stance.hold(B, off ? { ...a, fly: true } : a, yaw, off && p ? { ...p, alt: 1 } : p, t * TICK, (a.mi && minding.lookOf(a)) || (a.tm && taming.lookOf(a)) || (watch ? notice.of(a.id) : null));');
  const die = at('c.rec.body.pose({ a: { clip: die,'), dead = at('if (!c.sea) stance.dead('); assert.ok(die < dead);
});
