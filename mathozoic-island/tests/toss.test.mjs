// Meat tossed to a hunter that hatched with you (src/toss.js, babies.js, eggs.js, eggsum.js): it comes down beside the little one on open ground, eaten piece by piece; a hunter is hungry for meat and a plant eater for berries; the sums speak of pieces.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { TOSS, swing, landsAt, inAir, bites, spread } from '../src/toss.js?v=1'; import { askBaby } from '../src/eggsum.js?v=5'; import { EGGS, KINDS } from '../../labs/dino/eggkinds.js?v=2'; import { BABY } from '../src/rules_eggs.js?v=4'; import { SPECIES } from '../../labs/ecosystem-rt/species.js?v=39'; import { LED } from '../../labs/ecosystem-rt/eggs.js?v=11';
const read = (n) => fs.readFileSync(new URL('../src/' + n, import.meta.url), 'utf8');
test('it comes down beside the baby, not on it, and it has to run for it; never where there is no open ground', () => {
  for (const long of [0.3, 0.7, 2, 5]) for (const [x, z] of [[0.6, -0.4], [0, 1.5], [-1.4, 0.3], [0.01, 0]]) {
    const baby = { x, z }, p = landsAt({ you: { x: 0, z: 0, heading: 1 }, baby, long }); assert.ok(Math.hypot(p.x - x, p.z - z) > long * 0.5 + 0.15); assert.ok(Math.hypot(p.x, p.z) >= TOSS.least - 1e-9); const q = landsAt({ you: { x: 0, z: 0, heading: 1 }, baby, long, free: (a, b) => a * p.z - b * p.x > 0.05 }); assert.ok(q && q.x * p.z - q.z * p.x > 0.05, 'the other side'); }
  assert.equal(landsAt({ you: { x: 0, z: 0 }, baby: { x: 1, z: 0 }, free: () => false }), null);
});
test('your hand goes back, and is on its way up and out as it lets go; they fly an arc from there and are down at the end of it', () => {
  const v = (t) => { const a = swing(t - 0.02), b = swing(t + 0.02); return a.map((q, i) => (b[i] - q) / 0.04); }; assert.ok(swing(TOSS.back)[2] < swing(0)[2]); const [ahead, , up] = v(TOSS.lets - 0.03); assert.ok(ahead > 1 && up > 0.8, ahead + ' ' + up); for (let t = 0; t < TOSS.ends; t += 0.02) assert.ok(Math.hypot(...swing(t + 0.02).map((q, i) => q - swing(t)[i])) < 0.12, 'no jump at ' + t);
  const a = [0, 1.2, 0], b = [2, 0, 1]; assert.deepEqual(inAir(a, b, 0), a); assert.deepEqual(inAir(a, b, 1), b); assert.ok(inAir(a, b, 0.4)[1] > 1);
});
test('piece by piece: each gets smaller at its mouth and is gone, and none comes back', () => {
  let was = 9; for (let t = 0; t < 3 * TOSS.each + 1; t += 0.05) { const [n, k] = bites(t, 3), left = n ? n - 1 + k : 0; assert.ok(left <= was + 1e-9 && k >= 0 && k <= 1); was = left; } assert.equal(was, 0); assert.deepEqual(bites(0, 3), [3, 1]); assert.deepEqual(spread(0, 1), [0, 0]); const L = [0, 1, 2].map((i) => spread(i, 3)); for (let i = 0; i < 3; i++) assert.ok(Math.hypot(L[i][0] - L[(i + 1) % 3][0], L[i][1] - L[(i + 1) % 3][1]) > 0.12);
});
test('who hunts gets meat, never from the hand: the kinds that eat it are the ones the island counts so, and when one is as empty as it ever gets it is hungry', () => {
  const meat = KINDS.filter((k) => EGGS[k].meat); assert.ok(meat.length); for (const k of meat) { assert.ok(LED.hunters.includes(k), k); assert.ok(SPECIES.find((s) => s.id === k).meat); } for (const k of LED.hunters) assert.ok(!EGGS[k] || EGGS[k].meat, k); assert.ok(!EGGS.eggthief.meat && !EGGS.horned.meat); assert.ok(Math.floor((LED.full - LED.hunts) / 0.1 + 1e-6) >= BABY.hungry); assert.ok(TOSS.most >= BABY.hungry);
  const eggs = read('eggs.js'), use = eggs.slice(eggs.indexOf('    use(t) {'), eggs.indexOf('    before, mate, lies')); assert.match(use, /food === 'meat'\) B\.toss/); assert.match(read('babies.js'), /EGGS\[r\.kind\]\.meat \? 'meat' : 'berries'/);
});
test('the sums while it eats speak of what it eats', () => {
  for (const food of ['berries', 'meat', 'fish']) for (const grade of [0, 10, 20, 30, 50]) for (let i = 0; i < 12; i++) { const q = askBaby({ name: 'Bean', wants: 3, given: 1 + (i % 3), lb: 40, was: 9, meals: 2, food }, { grade }), all = JSON.stringify(q); assert.equal(new Set(q.answers).size, q.answers.length); assert.ok(q.answers.includes(q.right)); if (food === 'berries') assert.ok(!/meat|fish/.test(all)); else { assert.ok(!/berr/.test(all), all.slice(0, 300)); if (q.pic.thing) assert.equal(q.pic.thing, food); } }
});
test('it eats with its head down at the pieces: the clip for it, its middle no farther off than its mouth reaches, and its body turned as the page turns it', () => {
  const b = read('babies.js'), go = b.slice(b.indexOf('  function toMeal(r)'), b.indexOf('  function cleared(r)')); assert.match(go, /clip: 'Eat'/); assert.match(go, /long \* TOSS\.nose\(/); for (const m of ['TrexBaby', 'VelociraptorBaby', 'SpinosaurusBaby']) assert.ok(TOSS.nose(m) >= 0.2 && TOSS.nose(m) <= 0.42, m);
  assert.match(fs.readFileSync(new URL('../../labs/dino/island.js', import.meta.url), 'utf8'), /turnStep\(yaw0, want, dt, runDt, a\.led \? 8/);
});
