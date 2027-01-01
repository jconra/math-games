// The stations' questions (src/stationsum.js): true, at the child's step, four answers with one right, Help that comes to it and never says it: node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askBuild, askBatch, holds } from '../src/stationsum.js?v=12';
import { BUILDINGS, RECIPES } from '../src/rules_things.js?v=11';
import { makeTurns } from '../src/turns.js?v=1';
import { many, much, list } from '../src/say.js?v=11';

const GRADES = [0, 5, 10, 20, 30, 40, 50, 60], F = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
function sound(q, what) {
  assert.equal(new Set(q.answers).size, 4, what); assert.ok(q.answers.includes(q.right), what); assert.ok(q.answers.every((a) => Number.isInteger(a) && a > 0), what + ' ' + q.answers); q.answers.forEach((a, i) => assert.equal(q.whys[i] === null, a === q.right, what)); assert.ok(q.lines.length === 2 && q.lines.every((l) => l && l.length < 160 && !/undefined|NaN/.test(l)), what + ': ' + q.lines.join('|'));
  assert.ok(q.help.length && q.help.every((h) => h.say && h.sum && h.pic && h.parts > 0 && !/undefined|NaN/.test(h.say + h.sum)), what); assert.ok(q.help.at(-1).last && /\?$/.test(q.help.at(-1).sum), what); q.help.slice(0, -1).forEach((h) => assert.ok(!h.last, what));
  for (const h of q.help) { const m = /^(\d+) ([+−×÷]) (\d+) = (\d+|\?)$/.exec(h.sum); if (m) assert.equal(F[m[2]](+m[1], +m[3]), m[4] === '?' ? q.right : +m[4], `${what}: ${h.sum}, right ${q.right}`); }
}
test('every building asks something true at every step, whatever you have on you', () => { const kinds = new Set(); for (const [id, b] of Object.entries(BUILDINGS)) for (const grade of GRADES) for (const h of [0, 1, 3, 6, 9, 14, 30, 200]) { const q = askBuild({ name: b.name, of: b.of, have: () => h }, { grade }); kinds.add(q.id); sound(q, `${id} at ${grade} with ${h}`); } assert.deepEqual([...kinds].sort(), ['both', 'count', 'left', 'more', 'part', 'pounds', 'split', 'tens', 'trips', 'weight']); });
test('every recipe asks something true at every step, for any batch', () => { const kinds = new Set(); for (const r of RECIPES) for (const grade of GRADES) for (const n of [1, 2, 3, 5, 7, 10, 12, 24]) for (const h of [0, 9, 15, 60]) { const q = askBatch({ ...r, n, have: () => h }, { grade }); kinds.add(q.id); sound(q, `${r.id} x${n} at ${grade} with ${h}`); } for (const k of ['count', 'left', 'both', 'takes', 'comes', 'burn', 'heavy', 'slag']) assert.ok(kinds.has(k), k); });
test('the workbench in the brief\'s own words', () => { const q = askBuild({ name: 'Workbench', of: { wood: 6, stone: 4, rope: 2 }, have: () => 2 }, { grade: 10 }); assert.equal(q.text, 'A workbench takes 6 logs. You have 2. How many more logs do you need?'); assert.equal(q.right, 4); });
test('a crate, past the counting, asks how many logs its boards take, and never how many objects', () => {
  const C = BUILDINGS.crate, ask = (grade, kind) => askBuild({ name: C.name, of: C.of }, { grade, kind }), q = ask(20); assert.equal(q.text, 'A log can be split into 4 boards. A crate takes 12 boards. How many logs are needed?'); assert.equal(q.right, 3); sound(q, 'split');
  assert.equal(ask(10).text, 'A crate takes 3 logs and 1 rope to build. How many objects is that?'); const T = makeTurns(); const seen = new Set(); for (let i = 0; i < 12; i++) { const c = askBuild({ name: C.name, of: C.of }, { grade: 30, turns: T }); sound(c, 'a crate'); assert.ok(!['both', 'count'].includes(c.id)); seen.add(c.text); } assert.ok(seen.has('A log can be split into 4 boards. A crate takes 3 logs. How many boards could you make from those logs?')); assert.ok(seen.size >= 3);
});
test('ore for bars, and logs for the fire with one over', () => { const r = RECIPES.find((x) => x.id === 'iron'), a = askBatch({ ...r, n: 6 }, { grade: 20 }), b = askBatch({ ...r, n: 10 }, { grade: 30 }); assert.equal(a.text, 'You are making 6 iron bars. Each one takes 2 iron ore. How much iron ore do you need?'); assert.equal(a.right, 12); assert.equal(b.right, 3); });
test('no harder than the child\'s step', () => { const low = new Set(['count', 'goes']), first = new Set([...low, 'more', 'left', 'both']); for (const b of Object.values(BUILDINGS)) for (let h = 0; h < 20; h++) assert.ok(first.has(askBuild({ name: b.name, of: b.of, have: () => h }, { grade: 10 }).id) || Object.values(b.of).some((n) => n > 12)); assert.ok(low.has(askBatch({ ...RECIPES.find((r) => r.id === 'board'), n: 3 }, { grade: 0 }).id)); });
test('counted things are said as a person says them', () => { assert.equal(many('wood', 1), '1 log'); assert.equal(many('ore', 12), '12 iron ore'); assert.equal(much('wood'), 'how many logs'); assert.equal(much('ore'), 'how much iron ore'); assert.equal(list({ wood: 6, stone: 4, rope: 2 }), '6 logs, 4 stones and 2 ropes'); assert.equal(many('axe', 2), '2 stone axes'); });
test('a question put away and looked at again is a new one when it would say something untrue of what you have', () => {
  const T = { name: 'Trough', of: { wood: 3 } }, one = () => 1, two = () => 2, q = askBuild({ ...T, have: one }, { grade: 10 }); assert.equal(q.id, 'more'); assert.equal(q.right, 2); assert.ok(holds(q, one)); assert.ok(!holds(q, two)); assert.equal(askBuild({ ...T, have: two }, { grade: 10 }).right, 1);
  const c = askBuild({ ...T, have: one }, { grade: 0 }); assert.equal(c.id, 'count'); assert.ok(holds(c, two));
});
// (2026-12-27: forty boards for the sawn wheel, and any batch over twenty, asked a kindergarten child for a division or a multiplication, because nothing easy fitted the number)
test('no building and no batch, however large, goes over the child\'s own step', () => {
  const STEP = { count: 0, tens: 0, goes: 0, more: 10, left: 10, both: 10, trips: 20, split: 20, takes: 20, comes: 20, pounds: 30, burn: 30, logs: 30, weight: 40, heavy: 40, part: 50, slag: 50 }, bad = new Set(), ask = (q, grade, what) => { assert.ok(q.id in STEP, q.id); sound(q, what); if (STEP[q.id] > grade) bad.add(`${what}: ${q.id}`); };
  for (const grade of [0, 3, 7, 10, 14, 20, 30, 40, 50]) for (const h of [0, 1, 7, 13, 25, 60]) { for (const [id, b] of Object.entries(BUILDINGS)) if (b.of) ask(askBuild({ name: b.name, of: b.of, have: () => h }, { grade }), grade, `${id} at ${grade} with ${h}`); for (const r of RECIPES) for (let n = 1; n <= 99; n++) ask(askBatch({ ...r, n, have: () => h }, { grade }), grade, `${r.id} at the ${r.at} x${n} at ${grade} with ${h}`); }
  assert.deepEqual([...bad].slice(0, 5), []);
  const w = askBuild({ name: 'Sawn water wheel', of: { board: 40, iron: 6 } }, { grade: 0 }); assert.equal(w.text, 'A sawn water wheel takes 40 boards. They are in rows of ten. How many rows are there?'); assert.equal(w.right, 4);
  const b = askBatch({ ...RECIPES.find((r) => r.id === 'board' && r.at === 'bench'), n: 21 }, { grade: 0 }); assert.equal(b.text, 'You make 42 boards. The full rows of ten are shown. How many full rows are there?'); assert.equal(b.right, 4);
});
