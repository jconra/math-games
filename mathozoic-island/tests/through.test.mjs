// Your partner and your fences (src/through.js): through the gate by themselves, the gate left as it was, never through a fence, and nothing at all while no fence is in the way.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeThrough, crosses } from '../src/through.js'; import { makePlans } from '../src/plans.js'; import { makeFencing } from '../../labs/dino/fencing.js?v=3';

const LAB = { x: 0, z: 0, r: 12.5, door: [0, 17] };
function world(points, from, to, { open = false } = {}) {
  const F = makeFencing({ L: { world: 4000 }, saved: null, clearing: LAB, near: () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [] }), heightAt: () => 0, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, setFine() {}, setFull() {} }) }), isle = { fence: F.api };
  const P = makePlans({ fence: F.api, lab: LAB }); for (const p of points) P.click(p); P.click(points[0]); const R = P.runs[0]; let at = { run: R, piece: R.pieces[0], dir: 1, from: 0 }; while (at) { P.build(at.run, at.piece.n); at = P.after(at); } if (open) F.api.open(R.pieces.find((p) => p.gate).id, from); P.look();
  const partner = { pos: { x: from[0], y: 0, z: from[1], set(x, y, z) { this.x = x; this.y = y; this.z = z; } } }, heard = [], me = { to }, T = makeThrough({ isle: () => isle, plans: P, partner, target: () => me.to, lab: LAB, wet: () => false, played: (n) => heard.push(n) }), now = () => F.api.run(F.api.runs()[0]).pieces.find((p) => p.gate).open;
  let crossed = 0; const run = (secs, dt = 1 / 60) => { for (let t = 0; t < secs; t += dt) { const g = T.step(dt), p = [partner.pos.x, partner.pos.z], goal = g ? g.to : me.to, v = g ? g.v : 2.2; F.api.frame?.(dt); if (!goal) continue; const dx = goal[0] - p[0], dz = goal[1] - p[1], d = Math.hypot(dx, dz); if (d < 0.2 || (!g && d < 1.6)) continue; const s = Math.min(d, v * dt), q = [p[0] + dx / d * s, p[1] + dz / d * s]; for (const w of R.pieces) if (w.built && crosses(w.a, w.b, p, q)) { crossed++; assert.ok(w.gate, `through a fence at ${p.map((x) => x.toFixed(1))}`); assert.ok(now(), 'through a shut gate'); } partner.pos.set(q[0], 0, q[1]); } };
  return { T, P, R, partner, heard, me, run, now, get crossed() { return crossed; }, far: () => Math.hypot(partner.pos.x - me.to[0], partner.pos.z - me.to[1]) };
}
const PEN = [[40, 40], [56, 40], [56, 52], [40, 52]];
test('you in the pen and your partner outside it: through the gate, and it is shut behind them', () => { const W = world(PEN, [60, 30], [50, 47]); W.run(25); assert.equal(W.crossed, 1); assert.ok(W.far() < 2, W.far()); assert.deepEqual(W.heard, ['gate opens', 'gate shuts']); assert.equal(W.now(), false); });
test('and out again after you', () => { const W = world(PEN, [44, 44], [70, 60]); W.run(30); assert.equal(W.crossed, 1); assert.ok(W.far() < 2, W.far()); assert.equal(W.now(), false); });
test('a gate you left open they leave open', () => { const W = world(PEN, [60, 30], [50, 47], { open: true }); W.run(25); assert.equal(W.crossed, 1); assert.deepEqual(W.heard, []); assert.equal(W.now(), true); });
test('a pen between the two of you is gone round, not through', () => { const W = world(PEN, [34, 46], [64, 46]); W.run(35); assert.ok(W.far() < 2, W.far()); assert.ok(W.crossed === 0 || W.crossed === 2); });
test('no fence in the way: they are led nowhere', () => { const W = world(PEN, [20, 30], [24, 34]); assert.equal(W.T.step(1), null); W.run(5); assert.equal(W.crossed, 0); });
test('you go in and out while they come: they come to where you are', () => { const W = world(PEN, [60, 30], [50, 47]); W.run(3); W.me.to = [70, 34]; W.run(20); assert.ok(W.far() < 2, W.far()); W.me.to = [50, 47]; W.run(25); assert.ok(W.far() < 2, W.far()); assert.equal(W.now(), false); });
