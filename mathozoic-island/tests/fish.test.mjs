// Fish by the bank and a spear for them (fishsum.js, shoal.js, labs/dino/fishing.js, labs/ecosystem-rt/fishing.js): node --test mathozoic-island/tests/fish.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { ask, KINDS, REACH, FEEDS, LB } from '../src/fishsum.js?v=1';
import { bankAt, makeShoal } from '../src/shoal.js?v=1';
import { FISH as R } from '../src/rules_fish.js?v=1';
import { ITEMS } from '../src/goods.js?v=3';
import { makeFishing, FISH_KG } from '../../labs/dino/fishing.js?v=1';
import { tellFish, squareAt, KEEP } from '../../labs/ecosystem-rt/fishing.js?v=1';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34';
import { makeSim } from '../../labs/ecosystem-rt/sim.js?v=41';
import { FISH, CELL, TPD } from '../../labs/ecosystem-rt/world.js?v=36';
import { LANDING } from '../../labs/dino/clearing.js?v=2';

const seq = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
test('every question: right among four, no two alike, a kind reason for each wrong one, a Help that never says the answer', () => {
  let asked = 0; for (const grade of [0, 10, 20, 30, 40, 50]) for (const n of [1, 2, 3, 4, 6]) for (const more of [0, 1, 2]) for (const have of [0, 3, 5]) for (const deep of [0.3, 1.4, 3]) for (let i = 0; i < 6; i++) {
    const q = ask({ n, more, have, deep }, { grade, rand: seq(1 + i * 97 + n * 13 + have) }), say = grade + ' ' + q.id + ': ' + q.text; asked++;
    assert.equal(q.answers.length, 4, say); assert.equal(new Set(q.answers).size, 4, say); const at = q.answers.indexOf(q.right); assert.ok(at >= 0, say); q.whys.forEach((w, j) => (j === at ? assert.equal(w, null, say) : assert.ok(w && w.length < 90, say + ' / ' + w)));
    assert.ok(q.answers.every(Number.isInteger) && q.right > 0, say); assert.ok(q.lines.length === 2 && q.text.length < 130 && !/undefined|NaN/.test(JSON.stringify(q)), say); const last = q.help.at(-1); assert.ok(last.last && /\?/.test(last.sum), say); for (const s of q.help) assert.ok(s.pic && s.parts >= 1 && s.say.length < 130, say);
  } assert.ok(asked > 1000);
});
test('they are true: of the fish that swim there, of what one weighs and feeds you, and of how long a spear must be', () => {
  assert.equal(ITEMS.fish.lb, 2.5); assert.equal(ITEMS.fish.gives, 25); assert.equal(LB * 10, FEEDS); assert.equal(ITEMS.fish.use, 'food'); for (const [a, b, c] of REACH) assert.equal(a * a + b * b, c * c);
  const F = { n: 3, more: 2, have: 5, deep: 0.4 }, q = (grade, kind) => ask(F, { grade, kind, rand: seq(5) }); assert.equal(q(0, 'count').right, 3); const c = q(0, 'come'); assert.equal(c.right, 5); assert.equal(c.come, 2); assert.match(c.text, /^3 fish swim by. 2 more come:/); const g = q(10, 'go'); assert.equal(g.right, 3 - g.go);
  assert.equal(q(50, 'rate').right, ITEMS.fish.gives); assert.equal(q(30, 'weigh').right, 6 * 2.5); for (let i = 0; i < 40; i++) { const r = ask(F, { grade: 50, kind: 'reach', rand: seq(i + 1) }); assert.equal(r.right, 5, 'a longer reach only where the water is as deep as that'); const p = ask(F, { grade: 40, kind: 'pounds', rand: seq(i + 1) }); assert.equal(p.right * 2.5, +/want (\d+) lb/.exec(p.text)[1]); }
  assert.ok(KINDS({ n: 1, more: 0, have: 0, deep: 0 }).some((k) => k.startsWith('0 ')), 'there is always something for the youngest');
});
test('no more come than there are: a question never speaks of fish that are not in that water', () => { for (let i = 0; i < 60; i++) { const q = ask({ n: 2, more: 0 }, { grade: 10 * (i % 6), rand: seq(i + 3) }); assert.equal(q.come, 0); assert.ok(q.go < 2); } });

// a river 8 m wide along z, its banks a slope; level 0
const river = (slope = 0.25, bank = 0.35) => { const heightAt = (x) => (Math.abs(x) > 4 ? Math.min(3, (Math.abs(x) - 4) * bank) : -Math.min(1.6, (4 - Math.abs(x)) * slope)); return { heightAt, depthAt: (x) => Math.max(0, -heightAt(x)) }; };
test('where one stands to fish: on the bank, dry or nearly, facing the water, the spear over water a fish can be in; nowhere on a dry plain or a high bank', () => {
  for (const [x, z] of [[6, 0], [5, 3], [-8, 1], [10, 0]]) { const L = river(), b = bankAt({ x, z }, L, R); assert.ok(b, x + ' ' + z); assert.ok(L.depthAt(...b.stand) <= R.deep.feet); assert.ok(b.depth >= R.deep.least && Math.abs(b.level) < 1e-9); assert.ok(Math.abs(Math.hypot(b.x - b.stand[0], b.z - b.stand[1]) - R.out) < 1e-6); assert.ok(Math.sign(b.stand[0]) === Math.sign(x) && Math.abs(b.stand[0]) > Math.abs(b.x), 'on your own side'); }
  assert.equal(bankAt({ x: 40, z: 0 }, river(), R), null, 'too far'); assert.equal(bankAt({ x: 6, z: 0 }, { heightAt: () => 1, depthAt: () => 0 }, R), null); assert.equal(bankAt({ x: 5, z: 0 }, { heightAt: (x) => (x > 4 ? 2.2 : -1), depthAt: (x) => (x > 4 ? 0 : 1) }, R), null, 'a cliff'); assert.equal(bankAt({ x: 6, z: 0 }, river(0.02), R), null, 'a puddle');
});
test('they swim in and out and never pop; never in step; off as you run up, back as you stand still; one comes to the spear', () => {
  const L = river(), b = bankAt({ x: 6, z: 0 }, L, R), S = makeShoal(R, seq(11), L.depthAt), far = { x: 6, z: 0, speed: 0, wet: 0 }, dt = 1 / 60; let was = new Map(), jump = 0, grew = 0; const run = (secs, you = far) => { for (let i = 0; i < secs / dt; i++) { S.step(dt, you); for (const f of S.list) { const q = was.get(f); if (q && q[2] > 0.02 && f.k > 0.02) { jump = Math.max(jump, Math.hypot(f.x - q[0], f.z - q[1]) / dt); } if (q) grew = Math.max(grew, Math.abs(f.k - q[2])); was.set(f, [f.x, f.z, f.k]); if (f.k > 0.05) assert.ok(L.depthAt(f.x, f.z) > 0.15 && f.under < L.depthAt(f.x, f.z) + 0.02 && f.under > 0.05, 'in the water'); } } };
  S.to(b, 4); run(14); assert.equal(S.near, 4); assert.ok(new Set(S.list.map((f) => f.h.toFixed(2))).size === 4 && new Set(S.list.map((f) => f.long.toFixed(3))).size === 4);
  S.step(dt, { x: 7, z: 0, speed: 4, wet: 0 }); assert.equal(S.near, 0, 'off at once'); run(1.2); assert.ok(S.list.every((f) => Math.hypot(f.x - b.x, f.z - b.z) > 1.3)); run(12); assert.equal(S.near, 4, 'and back');
  S.call(); run(6); S.call(); assert.ok(S.there); const f = S.taken(); assert.ok(f && !S.list.includes(f)); assert.equal(S.list.length, 3); S.to(b, 2); S.fright(1); run(16); assert.equal(S.near, 2, 'as many as there are left'); S.more(2); run(10); assert.equal(S.near, 4); S.let(); S.to(b, 2); run(10); assert.equal(S.near, 2); S.to(null); run(8); assert.equal(S.list.length, 0);
  assert.ok(jump < 4, 'no jump: ' + jump); assert.ok(grew < 0.05, 'nor a pop: ' + grew);
});

const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), H = L.world / 2, C = LANDING[0];
// (only the growing of the run: its animals stand still meanwhile, or this would take a minute)
const days = (sim, n) => { for (let i = 0; i < n * 24; i++) sim.world.grow(sim.tick + i * TPD / 24, 1 / 24); };
const begin = (seed = 1) => makeSim({ seed, world: { clearing: { x: C.x + H, y: C.z + H, r: 12.5 } } }, { land: L }), wet = (w) => { for (let r = 0; r < 200; r += 10) for (let a = 0; a < 6.28; a += 0.3) { const x = C.x + H + Math.cos(a) * r, y = C.z + H + Math.sin(a) * r, c = w.cellAt(x, y); if (w.cap[FISH][c] > 0) return [x, y, c]; } return null; };
test('taken out of that very water, never under the half that is left to the animals; and they grow again there by themselves', () => {
  const sim = begin(), w = sim.world, [x, y, c] = wet(w), was = w.amt[FISH][c], other = w.amt[FISH].reduce((a, b) => a + b, 0) - was; assert.equal(squareAt(w, x, y), c); const [[, , kg]] = tellFish(sim, { take: [x, y, FISH_KG] }); assert.ok(Math.abs(kg - (was - FISH_KG)) < 1e-3); assert.ok(Math.abs(w.amt[FISH].reduce((a, b) => a + b, 0) - w.amt[FISH][c] - other) < 1, 'only there');
  for (let i = 0; i < 60; i++) tellFish(sim, { take: [x, y, FISH_KG] }); const low = w.amt[FISH][c]; assert.ok(Math.abs(low - w.cap[FISH][c] * KEEP) < 1e-3); days(sim, 2); assert.ok(w.amt[FISH][c] > low + 2 * FISH_KG, `two days on ${low} kg are ${w.amt[FISH][c]}`); assert.deepEqual(tellFish(sim, { asks: [[C.x + H, C.z + H]] }).map((q) => q.length), [4]);
});
test('asked after, a run is the same run, number for number', () => { const sum = (s) => { let h = 7; for (const v of s.pack()) h = Math.imul(h ^ (Math.fround(v) * 1000 | 0), 16777619) >>> 0; return h + ' ' + s.rng.next(); }, A = begin(3), B = begin(3), q = wet(B.world); for (let i = 0; i < 4; i++) { tellFish(B, { asks: [[q[0], q[1]]] }); A.runTo(A.tick + 20); B.runTo(B.tick + 20); } assert.equal(sum(A), sum(B)); });
test('the page and the run: asked, told, taken one by one till there are no more for now; a save keeps what was taken, an old one has nothing of it, a spoilt one hurts nothing', () => {
  const make = (sim, saved) => { let t = 0; const F = makeFishing({ L, now: () => t, post: (m) => { const at = tellFish(sim, m); F.told(at); } }); F.api.restore(saved); F.began(); return { F: F.api, on: (s) => { t += s; } }; };
  const sim = begin(), [x, y, c] = wet(sim.world), p = [x - H, y - H], A = make(sim); A.F.at(...p); let n = 0; assert.ok(A.F.at(...p) >= 6); while (A.F.at(...p) > 0) { assert.ok(A.F.take(...p)); n++; } assert.ok(n >= 6 && n < 30, n + ' fish'); assert.equal(A.F.take(...p), false); const kept = JSON.parse(JSON.stringify(A.F.saved())); assert.equal(kept.length, 1);
  const again = begin(), B = make(again, kept); assert.ok(Math.abs(again.world.amt[FISH][c] - kept[0][2]) < 0.1); assert.equal(B.F.at(...p), 0, 'still none there'); assert.deepEqual(B.F.saved(), kept); days(again, 3); B.on(9); B.F.at(...p); assert.ok(B.F.at(...p) >= 2, 'and some again days later');
  for (const bad of [undefined, null, 4, 'x', [], [[1]], [[1, 2, 'a']], [null]]) { const Q = make(begin(), bad); assert.deepEqual(Q.F.saved(), []); }
});
test('nothing is ever aimed at an animal with it on Friendly, and the spear is on offer there', () => {
  const W = readFileSync(new URL('../src/weapons.js', import.meta.url), 'utf8'), F = readFileSync(new URL('../src/fish.js', import.meta.url), 'utf8'); assert.match(W, /setting\(\) === 'friendly' \? 'friendly'/); assert.match(W, /if \(!w\.thrown\) \{ UNOFFERED\.add\(id\)/); assert.ok(!/isle\.hit|scareOff/.test(F)); assert.match(F, /Fishing spear/);
});
