// The fence's own question (src/fencesum.js): its numbers are the real fence's, its right answer is right, each wrong one says why, Help comes to the answer, and the panel keeps
// to itself what is being asked.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ask, kindOf, hides, sidesOf } from '../src/fencesum.js'; import { makePlans, used } from '../src/plans.js'; import { sides, long } from '../../labs/holo-ui/logic.js?v=7'; import { RULES } from '../src/rules.js'; import { makeFencing } from '../../labs/dino/fencing.js?v=4';

const isle = () => makeFencing({ L: { world: 4000 }, saved: null, clearing: { x: 200, z: 200, r: 12.5 }, near: () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, setFine() {}, setFull() {} }) }).api;
const runOf = (points, closed) => { const P = makePlans({ fence: isle(), lab: { x: 200, z: 200, r: 12.5, door: [200, 217] } }); for (const p of points) P.click(p); if (closed) P.click(points[0]); return P.runs[0]; };
const ring = runOf([[0, 0], [12, 0], [12, 8], [0, 8]], true), line = runOf([[0, 0], [10, 0]], false), bent = runOf([[0, 0], [10, 0], [10, 6]], false), hand = runOf([[0, 0], [7.3, 1.1], [9.4, 8.2]], true), KINDS = ['posts', 'two', 'all', 'length', 'logs'];
test('its sides are the plan\'s own, and its pieces are counted along them', () => { for (const R of [ring, line, bent, hand]) { const S = sidesOf(R); assert.equal(S.reduce((s, q) => s + q.pieces, 0), R.pieces.length); assert.ok(Math.abs(S.reduce((s, q) => s + q.long, 0) - sides(R.points, R.closed).reduce((s, q) => s + long(q), 0)) < 1e-6); } });
test('never harder than the child\'s own step, easier where the fence has no such numbers', () => {
  assert.equal(kindOf(ring, 0), 'posts'); assert.equal(kindOf(ring, 10), 'two'); assert.equal(kindOf(ring, 20), 'all'); assert.equal(kindOf(ring, 30), 'length'); assert.equal(kindOf(ring, 58), 'logs'); assert.equal(kindOf(line, 20), 'posts'); assert.equal(kindOf(bent, 20), 'two'); assert.equal(kindOf(hand, 30), 'all');
  for (const R of [ring, line, bent, hand]) for (let g = 0; g <= 80; g += 2) { const k = kindOf(R, g), at = RULES.plan.ladder.find((q) => q[1] === k)[0]; assert.ok(at <= Math.max(g, 8), `${k} at ${g}`); }
});
test('four different answers, one right, and every wrong one with its why; the numbers are the fence\'s', () => {
  for (const [name, R] of Object.entries({ ring, line, bent, hand })) for (let g = 0; g <= 80; g += 4) for (let n = 0; n < R.pieces.length; n += 3) {
    const q = ask(R, { grade: g, n }), U = used(R.pieces, () => true), S = sidesOf(R), what = `${name} ${q.id} at ${n}`; assert.equal(new Set(q.answers).size, 4, what); assert.ok(q.answers.includes(q.right) && q.answers.every((a) => Number.isInteger(a) && a > 0), what); q.answers.forEach((a, i) => assert.equal(q.whys[i] === null, a === q.right, what + ' ' + a));
    if (q.id === 'logs') assert.equal(q.right, U.logs, what); if (q.id === 'posts' || q.id === 'length') assert.ok(S.some((s) => s.posts === q.right), what); if (q.id === 'all') assert.equal(q.right, q.unit === 'm' ? Math.round(S.reduce((s, x) => s + x.long, 0)) : R.pieces.length, what);
    assert.ok(q.help.length && q.help.every((h) => h.say && h.sum && h.pic && h.parts > 0), what); assert.ok(q.help[q.help.length - 1].last, what); assert.ok(!q.help[q.help.length - 1].sum.includes('= ' + q.right), what + ' gives it away'); assert.ok(q.lines.length === 2 && q.lines.every((l) => l.length < 90), what);
  }
});
// (a wrong answer is told what it truly is: on a side of 10 m the answer 10 is the metres, and "a post every metre" would be 11)
test('what a wrong answer is told is true of it: the length itself is the metres, and only one more than it is a post every metre', () => {
  let metres = 0; for (const R of [ring, line, bent]) for (let i = 0; i < 40; i++) { const q = ask(R, { kind: 'length', n: i % R.pieces.length, rand: () => (i * 0.37 + 0.11) % 1 }); if (q.id !== 'length') continue; const L = +q.lines[0].match(/(\d+) m long/)[1];
    q.answers.forEach((a, k) => { const why = q.whys[k]; if (why && /a post every metre/.test(why)) assert.equal(a, L + 1, `${a} of ${L} m: ${why}`); if (why && a === L) { assert.match(why, /metres/, `${a} of ${L} m: ${why}`); metres++; } }); }
  assert.ok(metres > 0);
});
test('Help\'s sums are true', () => { const f = { '+': (a, b) => a + b, '÷': (a, b) => a / b }; for (const R of [ring, line, bent, hand]) for (const k of KINDS) { if (k === 'length' && R === hand) continue; if (k === 'all' && (R === line || R === bent)) continue; if (k === 'two' && R === line) continue; const q = ask(R, { kind: k }); for (const h of q.help) { const m = /^(\d+) ([+÷]) (\d+) = (\d+|\?)/.exec(h.sum); if (!m) continue; assert.equal(f[m[2]](+m[1], +m[3]), m[4] === '?' ? q.right : +m[4], `${k}: ${h.sum}`); } } });
test('the panel keeps back the number that is asked, till it is answered', () => {
  assert.deepEqual([...hides([ring], 20)], ['length']); assert.deepEqual([...hides([ring], 58)], ['logs']); assert.deepEqual([...hides([ring], 10)], []); assert.deepEqual([...hides([bent], 10)], ['length']); assert.deepEqual([...hides([line], 0)], ['posts']); assert.deepEqual([...hides([Object.assign(runOf([[0, 0], [12, 0], [12, 8], [0, 8]], true), { paid: true })], 58)], []);
});
