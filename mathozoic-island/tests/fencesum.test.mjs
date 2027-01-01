// The fence's own question (src/fencesum.js): its numbers are the real fence's, its right answer is right, each wrong one says why, Help comes to the answer, no question is asked of a fence twice, its words
// fit the card, and the panel keeps to itself what is being asked.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ask, kindOf, hides, sidesOf, leftOf, lacksOf } from '../src/fencesum.js'; import { makePlans, eachOf } from '../src/plans.js?v=12'; import { sides, long } from '../../labs/holo-ui/logic.js?v=9'; import { RULES } from '../src/rules.js?v=13'; import { makeFencing } from '../../labs/dino/fencing.js?v=10'; import { flow } from '../../labs/holo-ui/askpics.js?v=6'; import { has } from '../../labs/holo-ui/type.js?v=4';

const isle = () => makeFencing({ L: { world: 4000 }, saved: null, clearing: { x: 200, z: 200, r: 12.5 }, near: () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, change() {}, setFine() {}, setFull() {} }) }).api;
const planOf = (points, closed, look = null) => { const P = makePlans({ fence: isle(), lab: { x: 200, z: 200, r: 12.5, door: [200, 217] } }); if (look) P.choose(look); for (const p of points) P.click(p); if (closed) P.click(points[0]); return P; }, runOf = (...a) => planOf(...a).runs[0];
const SHAPES = { ring: [[[0, 0], [12, 0], [12, 8], [0, 8]], true], line: [[[0, 0], [10, 0]], false], bent: [[[0, 0], [10, 0], [10, 6]], false], hand: [[[0, 0], [7.3, 1.1], [9.4, 8.2]], true], big: [[[0, 0], [20, 0], [20, 14], [6, 18], [0, 14]], true] };
const all = () => Object.entries(SHAPES).flatMap(([k, s]) => ['palisade', 'stone'].map((look) => [`${k} of ${look}`, runOf(...s, look)])), ring = runOf(...SHAPES.ring), line = runOf(...SHAPES.line), bent = runOf(...SHAPES.bent), hand = runOf(...SHAPES.hand), KINDS = ['posts', 'two', 'all', 'length', 'logs'];
// (a question looked over: whatever fence and moment it is of)
function sound(q, R, what) {
  assert.equal(new Set(q.answers).size, 4, what); assert.ok(q.answers.includes(q.right) && q.answers.every((a) => Number.isInteger(a) && a > 0), what); q.answers.forEach((a, i) => assert.equal(q.whys[i] === null, a === q.right, what + ' ' + a));
  const L = leftOf(R), bays = L.reduce((s, x) => s + x.bays, 0), m = L.reduce((s, x) => s + x.long, 0), each = eachOf(L[0].of).n;
  if (q.id === 'posts') assert.ok(L.some((s) => s.posts === q.right), what); if (q.id === 'length') assert.ok(L.some((s) => (q.unit === 'm' ? Math.abs(s.long - q.right) < 0.01 : s.posts === q.right)), what); if (q.id === 'all') assert.equal(q.right, q.unit === 'm' ? Math.round(m) : bays, what);
  if (q.id === 'logs') { const [, k] = q.text.match(/section takes (\d+)/); assert.equal(+k, each, what); if (q.unit === 'sections') { const have = +q.text.match(/^You have (\d+) /)[1]; assert.equal(q.right, Math.floor(have / each), what); assert.ok(q.right <= bays, what); } else assert.equal(q.right, bays * each, what); } assert.ok(!/post to post|pieces/.test(q.text), what);
  assert.ok(q.help.length && q.help.every((h) => h.say && h.sum && h.pic && h.parts > 0), what); const end = q.help.at(-1); assert.ok(end.last, what); assert.ok(!end.sum.includes('= ' + q.right), what + ' gives it away'); assert.ok(q.lines.length === 2, what);
  // (it fits its card, labs/holo-ui/ask.js: a line of words is 324 wide, why an answer is wrong stands in two lines beside Help; and every letter of it can be drawn)
  for (const l of q.lines) assert.ok(flow(l, 12.5, 324).length <= 3, `${what}: too long: ${l}`); for (const w of q.whys) if (w) assert.ok(flow(w, 10.8, 214).length <= 2, `${what}: does not fit: ${w}`); for (const t of [q.title, ...q.lines, ...q.whys.filter(Boolean), ...q.help.flatMap((h) => [h.say, h.sum])]) for (const c of t) assert.ok(has(c), `no letter ${c} in: ${t}`);
  const f = { '+': (a, b) => a + b, '÷': (a, b) => a / b, '×': (a, b) => a * b }; for (const h of q.help) { const s = /^(\d+) ([+÷×]) (\d+) = (\d+|\?)/.exec(h.sum); if (s) assert.equal(f[s[2]](+s[1], +s[3]), s[4] === '?' ? q.right : +s[4], `${what}: ${h.sum}`); }
}
test('its sides are the plan\'s own, and its pieces are counted along them; a wide gate is one piece with no post in its middle', () => {
  for (const R of [ring, line, bent, hand]) { const S = sidesOf(R); assert.equal(S.reduce((s, q) => s + q.pieces, 0), R.pieces.reduce((s, p) => s + p.bays, 0)); assert.ok(Math.abs(S.reduce((s, q) => s + q.long, 0) - sides(R.points, R.closed).reduce((s, q) => s + long(q), 0)) < 1e-6); const L = leftOf(R); assert.equal(L.length, S.length); L.forEach((q, i) => { assert.ok(Math.abs(q.long - S[i].long) < 1e-6); assert.equal(q.bays, S[i].pieces); assert.equal(q.posts, S[i].posts - q.pieces.filter((b) => b === 2).length); }); }
  assert.ok(leftOf(ring).some((q) => q.pieces.includes(2)));
});
test('his five kinds in his order, never harder than the child\'s own step, easier where the fence has no such numbers', () => {
  assert.deepEqual(RULES.plan.ladder.map((q) => q[1]), KINDS); assert.equal(kindOf(ring, 0), 'posts'); assert.equal(kindOf(ring, 10), 'two'); assert.equal(kindOf(ring, 20), 'all'); assert.equal(kindOf(ring, 30), 'length'); assert.equal(kindOf(ring, 58), 'logs'); assert.equal(kindOf(line, 20), 'posts'); assert.equal(kindOf(bent, 20), 'two'); assert.equal(kindOf(hand, 30), 'all');
  for (const [name, R] of all()) for (let g = 0; g <= 80; g += 2) { const k = kindOf(R, g), at = RULES.plan.ladder.find((q) => q[1] === k)[0]; assert.ok(at <= Math.max(g, 8), `${name}: ${k} at ${g}`); }
});
test('four different answers, one right, every wrong one with its why, and all of it true, at every step and every place', () => { for (const [name, R] of all()) for (let g = 0; g <= 80; g += 4) for (let n = 0; n < R.pieces.length; n += 3) { const q = ask(R, { grade: g, n, wood: 24 }); sound(q, R, `${name} ${q.id} at ${n}`); } });
test('each load is asked about what is still to build, and nothing twice, till the fence is whole; when nothing new is left it asks nothing', () => {
  for (const [name, s] of Object.entries(SHAPES)) for (const look of ['palisade', 'stone']) for (const grade of [0, 10, 20, 30, 60]) {
    const P = planOf(...s, look), R = P.runs[0], seen = new Set(); let loads = 0, asked = 0; while (R.pieces.some((p) => !p.built)) { const q = ask(R, { grade, n: R.pieces.find((p) => !p.built).n, wood: 12 }); loads++; if (q) { asked++; const words = q.text + q.right; assert.ok(!seen.has(q.key), `${name}, ${grade}: ${q.key} twice`); seen.add(q.key); sound(q, R, `${name} load ${loads}: ${q.key}`); R.asked.push(q.key); void words; } for (let k = 0; k < 3; k++) { const p = R.pieces.find((o) => !o.built); if (p) P.build(R, p.n); } }
    assert.ok(asked >= Math.min(loads, 2), `${name}, ${grade}: ${asked} of ${loads} loads asked`); assert.equal(ask(R, { grade }), null);
  }
});
test('the logs: how many sections what you have will build, as he worded it; else how many logs the rest of the fence takes', () => {
  const b = ask(hand, { kind: 'logs', wood: 8 }); assert.equal(b.text, 'You have 8 logs. Each section takes 3 logs. How many sections can you build?'); assert.equal(b.right, 2); assert.equal(ask(ring, { kind: 'logs', wood: 9 }).right, 3);
  const q = ask(ring, { kind: 'logs' }); assert.equal(q.text, 'Your fence needs 20 more sections. Each section takes 3 logs. How many logs do you need?'); assert.equal(q.right, 60); assert.equal(q.right, planOf(...SHAPES.ring).need().logs); const s = ask(runOf(...SHAPES.ring, 'stone'), { kind: 'logs' }); assert.match(s.text, /takes 3 big stones/); assert.equal(s.unit, 'big stones');
  assert.equal(ask(line, { kind: 'logs', wood: 30 }).unit, 'logs', 'more than the fence wants: not asked how many it builds'); assert.ok(!hides([ring], 58, 8).has('logs'));
  for (const [name, R] of all()) for (let wood = 0; wood < 50; wood++) { const o = ask(R, { kind: 'logs', wood }); if (o) sound(o, R, `${name}, ${wood} in hand`); }
});
// (a wrong answer is told what it truly is: on a side of 10 m the answer 10 is the metres, and "one every metre" would be 11)
test('what a wrong answer is told is true of it, and nobody who adds metres is told to count', () => {
  let metres = 0; for (const R of [line, bent, runOf(...SHAPES.line, 'stone')]) for (let i = 0; i < 40; i++) { const q = ask(R, { kind: 'length', n: i % R.pieces.length, rand: () => (i * 0.37 + 0.11) % 1 }), M = +q.lines[0].match(/(\d+) m /)[1]; q.answers.forEach((a, k) => { const why = q.whys[k]; if (why && /one every meter/.test(why)) assert.equal(a, M + 1); if (why && a === M) { assert.match(why, /meters/); metres++; } }); } assert.ok(metres > 0);
  for (const [, R] of all()) for (const kind of ['two', 'all']) { const q = ask(R, { kind }); if (q) for (const w of q.whys) assert.ok(!w || !/count/i.test(w), w); }
});
test('a fence of rails that is gone on with is asked about too, never about logs it does not take', () => { const R = runOf(...SHAPES.ring); for (const p of R.pieces) p.look = 'rails'; for (const g of [0, 10, 20, 30, 70]) { const q = ask(R, { grade: g }); assert.ok(q && q.id !== 'logs', String(g)); } });
test('the panel keeps back the number that is asked, till it is answered', () => {
  assert.deepEqual([...hides([ring], 20)], ['length']); assert.deepEqual([...hides([ring], 58)], ['logs']); assert.deepEqual([...hides([line], 0)], []); assert.deepEqual([...hides([Object.assign(runOf(...SHAPES.ring), { paid: true })], 58)], []);
});
test('what is missing is said where the fence stands: all it still wants, less what you carry; and never the very number the question asks', () => {
  const R = runOf(...SHAPES.line), o = { cost: { id: 'wood', n: 3 }, owes: { wood: 15 }, have: 1, math: false }; assert.equal(lacksOf(R, o), 'You need 14 more logs to finish it'); assert.equal(lacksOf(R, { ...o, owes: { wood: 3 }, have: 2 }), 'You need 1 more log to finish it');
  assert.equal(lacksOf(R, { ...o, cost: { id: 'rock', n: 6 }, bays: 2, owes: { rock: 9 } }), 'You need 8 more big stones to finish it');
  let kept = 0; for (const [name, Q] of all()) for (let g = 0; g <= 80; g += 4) { const t = lacksOf(Q, { ...o, bays: 1, grade: g, math: true }), secret = hides([Q], g, 0).has('logs'); if (secret) { kept++; assert.equal(t, 'You need more logs to build this', name); } else assert.equal(t, 'You need 14 more logs to finish it', name); } assert.ok(kept > 0);
});
