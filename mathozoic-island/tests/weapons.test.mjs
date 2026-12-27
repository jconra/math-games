// The weapons' plain sums: what flies falls as the card says, meets what is in its way, and every question asked at the sight has one right answer and a kind reason for each wrong one.
import test from 'node:test'; import assert from 'node:assert/strict';
import { launch, step, speedFor, angleFor, shapeOf, aimedAt, nearest } from '../src/flight.js';
import { ask, KINDS, tableOf } from '../src/aimsum.js';
import { WEAPONS, BALLISTA, STAB } from '../src/rules_weapons.js';
import { lifeOf } from '../../labs/ecosystem-rt/mindrules.js';
const flat = { ground: () => 0 }, fly = (F, W, most = 9) => { for (let t = 0; t < most; t += 1 / 60) { const h = step(F, 1 / 60, W); if (h) return h; } return null; };
const raptor = (x, z, heading = 0) => ({ id: 1, kind: 'raptor', x, y: 0, z, heading, long: 3.2, wide: 0.55, half: 0.45 });
test('it falls just as the card says: 1 m every 20 m for the arrow, whatever the distance', () => {
  for (const id of ['spear', 'bow', 'rifle']) for (const d of [10, 20, 40, 55, 100]) { const per = WEAPONS[id].per, F = launch({ from: [0, 50, 0], at: [0, 50 + d / per, d], per, d }); let y = null; while (F.p[2] < d) { const a = [...F.p]; step(F, 1 / 240, { ground: () => -999 }); if (F.p[2] >= d) y = a[1] + (F.p[1] - a[1]) * (d - a[2]) / (F.p[2] - a[2]); } assert.ok(Math.abs(y - 50) < 0.03 + d / per * 0.012, `${id} ${d}: ${y}`); }
  assert.ok(speedFor(20, 40) > 55 && speedFor(20, 40) < 70); const F = launch({ from: [0, 1.5, 0], at: [0, 1.5, 200] }); assert.equal(fly(F, { ground: () => 0, walls: [{ x: 0, z: 200, heading: Math.PI / 2, half: 5, r: 0.2, height: 4 }] }).at[1], 1.5);
});
test('aimed the right way above it, it hits; aimed straight at it from afar, it falls short', () => {
  const R = raptor(0, 40, 1), mid = shapeOf(R).mid, W = { ...flat, animals: [R] }, up = (m) => launch({ from: [0, 1.5, 0], at: [0, mid[1] + m, 40], per: 20, d: 40 }); assert.equal(fly(up(2), W).what, 'animal'); assert.equal(fly(up(0), W).what, 'ground'); assert.equal(fly(up(4), W).what, 'ground');
});
test('nothing hits through a tree, a wall, a stone or a shut gate; an open one lets it by', () => {
  const go = (more) => fly(launch({ from: [0, 1.2, 0], at: [0, 1.2, 30] }), { ...flat, animals: [{ ...raptor(0, 20), y: 0.24 }], ...more }).what; assert.equal(go({}), 'animal'); assert.equal(go({ trunks: [{ id: 5, x: 0.1, z: 10, r: 0.3, height: 12 }] }), 'tree'); assert.equal(go({ boulders: [{ id: 'r1', x: 0, z: 8, r: 1.2, height: 2 }] }), 'stone');
  const wall = { id: 'f', x: 0, z: 12, heading: Math.PI / 2, half: 1.5, r: 0.12, top: 2.4 }; assert.equal(go({ walls: [wall] }), 'wall'); assert.equal(go({ walls: [{ ...wall, open: true }] }), 'animal'); assert.equal(go({ walls: [{ ...wall, x: 5 }] }), 'animal'); assert.equal(go({ room: (p, w, l) => (p[2] + l > 5 ? Math.max(0, 5 - p[2]) : l) }), 'wall');
  assert.equal(fly(launch({ from: [0, 1.2, 0], at: [0, 0, 6], per: 20, d: 6 }), { ...flat, water: (x, z) => (z > 3 ? 0.8 : 0) }).what, 'water');
});
test('your own, your partner, and the one nearest the sight', () => {
  const W = { ...flat, animals: [{ ...raptor(0, 20), y: 0.5, not: true }] }; assert.equal(fly(launch({ from: [0, 1.2, 0], at: [0, 1.2, 30] }), W), null);
  const L = [raptor(0, 40), { ...raptor(4, 40), id: 2 }], hit = aimedAt(L, [0, 1.6, 0], [0.1, 0, 0.995], { drop: (d) => d / 20 }); assert.equal(hit.animal.id, 2); assert.equal(aimedAt(L, [0, 1.6, 0], [0, 0, -1]), null); assert.equal(aimedAt(L, [0, 1.6, 0], [0, 0.05, 1], { drop: (d) => d / 20 }).animal.id, 1); assert.ok(Math.abs(nearest([0, 0, 0], [10, 0, 0], [5, 3, -1], [5, 3, 1])[1] - 3) < 1e-9);
});
test('how much each does: a raptor runs from one arrow, a T. rex minds a spear little, and three bolts bring it down', () => {
  const rex = lifeOf(8000), r = lifeOf(50); assert.ok(1 - WEAPONS.spear.harm / r < 0.7 && 1 - WEAPONS.bow.harm / r < 0.7); assert.ok(WEAPONS.bow.harm < r); assert.ok(WEAPONS.spear.harm / rex < 0.05); assert.ok(1 - 3 * WEAPONS.rifle.harm / rex < 0.7 && 1 - 2 * WEAPONS.rifle.harm / rex > 0.7); assert.ok(1 - 2 * WEAPONS.gauss.harm / rex < 0.7);
  for (const kg of [6500, 8000, 9000]) { const l = lifeOf(kg); assert.ok(1 - 2 * BALLISTA.harm / l < 0.35 && 1 - BALLISTA.harm / l > 0.35, 'two ' + kg); assert.ok(3 * BALLISTA.harm >= l, 'three ' + kg); } const L = ['spear', 'bow', 'rifle', 'gauss'].map((k) => WEAPONS[k].harm); assert.deepEqual([...L].sort((a, b) => a - b), L); assert.ok(STAB.harm > 0);
});
test('the ballista: raised as its table says, the bolt comes down on it', () => {
  const T = tableOf(); assert.deepEqual(T.map((q) => q[0]), [20, 40, 60, 80, 100, 120]); assert.ok(T.every((q, i) => !i || q[1] > T[i - 1][1]), JSON.stringify(T)); for (const [d, deg] of T) { const a = deg * Math.PI / 180, F = launch({ from: [0, 1.6, 0], at: [0, 1.6 + Math.sin(a), Math.cos(a)], speed: BALLISTA.speed }); let y = 0; while (F.p[2] < d) { step(F, 1 / 240, { ground: () => -99 }); y = F.p[1]; } assert.ok(Math.abs(y - 1.6) < 1.3, d + ' m: ' + y); } assert.equal(angleFor(900, BALLISTA.speed), null);
});
test('every question: right among four, no two alike, a short kind reason for every wrong one, Help that does not say it', () => {
  const had = new Set(); let n = 0; for (const weapon of [...Object.keys(WEAPONS), 'ballista']) for (const d of [5, 9, 12, 14, 18, 23, 27, 35, 40, 48, 60, 75, 90, 120]) for (const have of weapon === 'ballista' || weapon === 'spear' ? [0] : [1, 4, 9, 12, 20]) for (const kind of KINDS({ weapon, d, n: have, name: 'raptor' })) {
    const q = ask({ weapon, d, n: have, name: 'raptor' }, { kind, rand: Math.random }), say = `${weapon} ${d} m, ${have}: ${kind}: ${q.text} ${q.answers} `; n++; had.add(kind); assert.equal(q.answers.length, 4, say); assert.equal(new Set(q.answers).size, 4, say); const i = q.answers.indexOf(q.right); assert.ok(i >= 0, say); assert.equal(q.whys[i], null); q.whys.forEach((w, j) => j === i || assert.ok(w && w.length < 80, say + w)); assert.ok(q.answers.every((v) => v >= 0 && Number.isFinite(v)), say);
    assert.ok(q.lines.length === 2 && q.lines.join(' ').length < 150, say); const last = q.help[q.help.length - 1]; assert.ok(last.last && /\?/.test(last.sum), say); for (const s of q.help) { assert.ok(s.parts >= 1 && s.pic, say); if (s.last) assert.ok(!new RegExp(`= ${q.right}$`).test(s.sum), say); } if (q.far) assert.ok(Math.abs(q.far - d) <= Math.max(4, d * 0.27), say + 'said ' + q.far);
  }
  assert.ok(n > 300, String(n)); for (const k of ['count', 'marks', 'steps', 'tens', 'left', 'reach', 'above', 'clicks', 'charge', 'cm', 'part', 'table', 'between']) assert.ok(had.has(k), k);
});
test('asked at her own step, each grade something that fits it', () => {
  for (const [weapon, d, n] of [['bow', 35, 9], ['spear', 12, 0], ['rifle', 110, 8], ['gauss', 80, 9], ['ballista', 60, 0]]) for (const grade of [0, 10, 20, 30, 40, 50]) { const q = ask({ weapon, d, n, name: 'raptor' }, { grade }); if (weapon === 'bow') assert.ok(q, weapon + grade); if (q) assert.ok(q.text.length > 10); }
  assert.equal(ask({ weapon: 'bow', d: 40, n: 9, name: 'raptor' }, { kind: 'above' }).right, 2); assert.equal(ask({ weapon: 'bow', d: 35, n: 9, name: 'raptor' }, { kind: 'part' }).right, 1.75); assert.equal(ask({ weapon: 'bow', d: 35, n: 9, name: 'raptor' }, { kind: 'cm' }).right, 175);
});
