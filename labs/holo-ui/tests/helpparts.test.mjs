// Help a part at a time (helpparts.js): every question the game can ask, and every sum in them done in the head comes out right.
import test from 'node:test'; import assert from 'node:assert/strict';
import { partsOf, headWay } from '../helpparts.js'; import { asked } from '../../../mathozoic-island/tests/allasked.mjs';
const calc = (t) => { const s = t.replace(/half of (\d+)/, (m, a) => a / 2).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-'); assert.match(s, /^[\d +\-*/.]+$/, t); return Function('return ' + s)(); };
const says = (h, what) => { for (const l of h.says) for (const [, a, b] of l.matchAll(/((?:\d+ [×÷+−] )+\d+) = (\d+)/g)) assert.equal(calc(a), +b, `${what}: ${l}`); };
test('in the head: for every sum up to 20 times 100, and adding, taking away and sharing up to 200, each line is true and the last little sum comes to the answer', () => {
  let n = 0; const ok = (op, a, b, v) => { const h = headWay(op, a, b); if (!h) return; n++; const what = `${op} ${a} ${b}`, [l, r] = h.sum.split(' = '); assert.equal(calc(l), v, `${what}: ${h.sum}`); assert.equal(+r, v, what); says(h, what); for (const x of h.sum.match(/\d+/g)) assert.ok(+x === Math.round(+x)); assert.ok(headWay(op, a, b, true).sum.endsWith('= ?'), what); };
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 100; b++) { ok('mul', a, b, a * b); ok('mul', b, a, a * b); ok('div', a * b, a, b); } for (let a = 1; a <= 200; a++) for (let b = 1; b <= 200; b += 3) { ok('add', a, b, a + b); if (b < a) ok('sub', a, b, a - b); } assert.ok(n > 20000, n);
  assert.deepEqual(headWay('mul', 3, 28), { says: ['28 is close to 30. So what is 30 × 3? 90.', 'That is 2 too many, 3 times: 6 too many.'], sum: '90 − 6 = 84' });
});
test('a percent: the long multiplication in parts of its own, the whole problem under each, and the last left open', () => {
  const bar = { type: 'bar', parts: 10 }, P = partsOf({ help: [{ say: '', sum: '20 × 14 = 280 berries', pic: { type: 'board', sum: { op: 'mul', a: 20, b: 14 } }, parts: 5 }, { say: '', sum: '280 ÷ 10 = 28', pic: bar, parts: 10 }, { say: '', sum: '3 × 28 + 14 = ?', last: true, pic: { ...bar, last: true }, parts: 1 }] });
  assert.deepEqual(P.map((p) => [p.sum, p.pic.type]), [['20 × 14 = 280 berries', 'board'], ['280 ÷ 10 = 28', 'bar'], ['3 × 28 = 84', 'board'], ['84 + 14 = ?', 'bar']]); assert.ok(P[0].whole && P[2].whole); assert.equal(P[3].head.sum, '94 + 4 = ?');
});
test('every question of the game: as many parts as it had or more, only the last of them open, a line for every step of a sum on paper', () => {
  let n = 0; for (const { q, where } of asked()) { const P = partsOf(q), last = P.at(-1); n++; assert.ok(P.length >= q.help.length, where); assert.equal(!!last.last, !!q.help.at(-1).last, `${where}: ${last.sum}`); for (const p of P) { if (p.pic.type === 'board' && p.says) assert.equal(p.says.length, p.parts, `${where}: ${p.sum}`); if (p.head) { says(p.head, where); if (p.last) assert.ok(p.head.sum.endsWith('?'), `${where}: ${p.head.sum}`); } } } assert.ok(n > 5000, n);
});
