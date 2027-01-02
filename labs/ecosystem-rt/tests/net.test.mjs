// A THROWING NET OVER AN ANIMAL (tame.js): what it holds and what it does not; it lies there for its time and is then away; it eats out of a hand that is near enough, the time standing still
// for that, till it trusts you; a hunter in it hunts nobody; bitten, it is free; and nobody's health is touched by a net.
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=57'; import { SPECIES } from '../species.js?v=39'; import { TPD, TICK, secs } from '../world.js?v=38'; import { REST, FLEE } from '../animals.js?v=41';
import { tellFolk, folkNow, keepFolk, whyNot, holdsNet, mouthOf, TAME } from '../tame.js?v=11'; import { tellMind } from '../people.js?v=16'; import { LANDING } from '../../dino/clearing.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), C = LANDING[0], clearing = { x: C.x, z: C.z, r: 12.5 };
const begin = (seed = 1) => { const s = makeSim({ seed, world: { clearing } }, { land: L }); s.runTo(s.tick + Math.round(TPD / 12)); return s; }, K = (id) => SPECIES.findIndex((s) => s.id === id);
const one = (sim, kind, ok = () => true) => sim.animals.filter((a) => a.k === K(kind) && a.grow >= 1 && ok(a)).sort((p, q) => p.id - q.id)[0], said = (sim, a, what) => sim.folk.log.filter((e) => e.id === a.id && e.what === what), run = (sim, s) => sim.runTo(sim.tick + Math.round(s / TICK));

test('what a net holds: the small ones; a Triceratops, a long-neck and a mouse not, nor one that is yours', () => {
  const sim = begin(); for (const [id, yes] of [['runner', true], ['domehead', true], ['raptor', true], ['horned', false], ['tyrant', false], ['longneck', false], ['mammal', false]]) { const a = one(sim, id, (q) => q.inW <= 0); assert.ok(a, id); assert.equal(holdsNet(a), yes, id + ' of ' + a.m + ' kg'); }
  const big = one(sim, 'horned'); tellFolk(sim, { net: { id: big.id } }); assert.equal(said(sim, big, 'no net').length, 1); assert.equal(big.tm, null);
  const r = one(sim, 'runner', (q) => q.inW <= 0); tellFolk(sim, { own: r.id }); assert.equal(holdsNet(r), false);
});
test('one that runs from you lies under it for its time, where it was, unhurt, and then runs off', () => {
  const sim = begin(), a = one(sim, 'runner', (q) => q.inW <= 0); a.state = FLEE; const at = [a.x, a.y], h = a.health; tellFolk(sim, { people: [[a.x + 6, a.y, 0]] }); tellFolk(sim, { net: { id: a.id } }); const t0 = sim.tick;
  run(sim, 1); assert.equal(a.state, REST); assert.ok(folkNow(sim).mine.find((m) => m.id === a.id).net > sim.tick); run(sim, 17); assert.ok(a.tm.net > 0); assert.ok(Math.hypot(a.x - at[0], a.y - at[1]) < 0.05); assert.equal(a.health, h);
  run(sim, 3); const e = said(sim, a, 'net off')[0]; assert.ok(e && e.why === 'free'); assert.ok(Math.abs((e.tick - t0) * TICK - TAME.net.secs) < 0.5, (e.tick - t0) * TICK + ' s'); run(sim, 8); assert.ok(Math.hypot(a.x - at[0], a.y - at[1]) > 6, 'it stayed'); assert.equal(keepFolk(sim).length, 0);
});
test('fed under it from the hand, one handful after another, it trusts you, and gets up yours', () => {
  const sim = begin(), a = one(sim, 'runner', (q) => q.inW <= 0); a.energy = a.eMax * 0.6; tellFolk(sim, { net: { id: a.id } }); run(sim, 2); assert.equal(whyNot(a, sim), '');
  const far = mouthOf(a) + 0.4, hx = a.x + Math.cos(a.h) * far, hy = a.y + Math.sin(a.h) * far; tellFolk(sim, { people: [[hx + Math.cos(a.h), hy + Math.sin(a.h), 0]], food: { id: 'hand', kind: 'hand', x: hx, y: hy, n: TAME.mouthful, forId: a.id, soon: true } }); run(sim, 3); assert.equal(said(sim, a, 'ate').length, 0, 'it ate from a hand not there yet');
  tellFolk(sim, { food: { id: 'hand', soon: false } }); let fed = 0; for (let i = 0; i < 1200 && !a.tm.tame; i++) { sim.runTo(sim.tick + 1); assert.ok(a.tm.net > 0, 'free in the middle of its food'); const f = sim.folk.foods.get('hand'); if (f.n <= 0) { fed++; tellFolk(sim, { food: { id: 'hand', n: TAME.mouthful } }); } }
  assert.ok(a.tm.tame); assert.equal(said(sim, a, 'ate').length, 5); void fed; tellFolk(sim, { gone: 'hand' }); tellFolk(sim, { net: { id: a.id, off: true } }); assert.equal(said(sim, a, 'net off')[0].why, 'taken'); run(sim, 2); assert.equal(a.tm.net, 0); assert.notEqual(a.tm.ph, 'startled'); assert.equal(keepFolk(sim).length, 1);
});
test('food held out and taken away again: the time runs on from there', () => {
  const sim = begin(), a = one(sim, 'domehead', (q) => q.inW <= 0 && q.energy < q.eMax * 0.8), t0 = sim.tick; assert.ok(a); tellFolk(sim, { net: { id: a.id } }); run(sim, 5); const far = mouthOf(a) + 0.4; tellFolk(sim, { food: { id: 'hand', kind: 'hand', x: a.x + Math.cos(a.h) * far, y: a.y + Math.sin(a.h) * far, n: 6, forId: a.id } }); run(sim, 12); assert.equal(said(sim, a, 'ate').length, 1); assert.ok(Math.abs(a.tm.trust - 0.2) < 1e-6); tellFolk(sim, { gone: 'hand' });
  let n = 0; while (a.tm.net > 0 && n++ < 400) sim.runTo(sim.tick + 1); const all = (sim.tick - t0) * TICK; assert.ok(all > TAME.net.secs + 10 && all < TAME.net.secs + 20, all + ' s'); assert.equal(a.tm.trust > 0.19, true, 'the net cost it its trust');
});
test('a raptor in one hunts nobody for its shorter time, on Adventure and on Scary, gets up and goes', () => {
  for (const scare of ['adventure', 'scary']) { const sim = begin(), a = one(sim, 'raptor', (q) => q.inW <= 0), h = a.health; tellMind(sim, { scare, people: [[a.x + 5, a.y, 0]] }); tellFolk(sim, { people: [[a.x + 5, a.y, 0]] }); run(sim, 1); tellFolk(sim, { net: { id: a.id } }); const t0 = sim.tick; let off = 0; while (!off && sim.tick - t0 < secs(30)) { sim.runTo(sim.tick + 1); if (a.tm && a.tm.net > 0) { assert.equal(a.mi, null); assert.equal(a.v, 0); } else off = sim.tick; }
    assert.ok(Math.abs((off - t0) * TICK - TAME.net.hunter) < 0.8, (off - t0) * TICK + ' s'); assert.equal(a.health, h); run(sim, 6); assert.equal(a.mi, null, scare); assert.equal(whyNot({ ...a, tm: { ...(a.tm || {}), net: 5 } }, sim), 'net'); }
});
test('bitten under it, it is out of the net at once', () => { const sim = begin(), a = one(sim, 'runner', (q) => q.inW <= 0); tellFolk(sim, { net: { id: a.id } }); run(sim, 2); a.hitAt = sim.tick; run(sim, 0.5); assert.equal(a.tm.net, 0); assert.equal(said(sim, a, 'net off')[0].why, 'hurt'); });
// (2026-12-27: a dart into a raptor under a net was spent for nothing: it got up when the net's time was over)
test('a sleeping dart into a hunter under a net: with enough in it, it sleeps on for its whole time and the net is off; with too few it keeps them', () => {
  const put = (need) => { const sim = begin(), a = one(sim, 'raptor', (q) => q.inW <= 0); tellMind(sim, { scare: 'adventure', people: [[a.x + 5, a.y, 0]] }); tellFolk(sim, { people: [[a.x + 5, a.y, 0]] }); run(sim, 1); tellFolk(sim, { net: { id: a.id } }); run(sim, 2); assert.equal(a.tm.ph, 'net'); tellFolk(sim, { dart: { id: a.id, need, n: 1, x: a.x + 5, y: a.y } }); return [sim, a]; };
  { const [sim, a] = put(1); run(sim, 1); assert.equal(a.tm.ph, 'asleep'); assert.equal(said(sim, a, 'net off')[0]?.why, 'asleep'); assert.equal(a.tm.net, 0); run(sim, 60); assert.equal(a.tm.ph, 'asleep', 'it got up'); assert.equal(whyNot(a, sim), 'sleeps'); }
  { const [sim, a] = put(3); run(sim, 1); assert.equal(a.tm.ph, 'net'); assert.ok(a.tm.net > 0); run(sim, TAME.net.hunter + 1); assert.equal(a.tm.net, 0); assert.ok(a.tm.dz > 0.9, 'the dart in it is gone: ' + a.tm.dz); }
});
