// Every question of the game counts in the shared levels (src/counted.js): each kind the game can ask has its kind of math, at a point that is no wild guess; it is recorded once, by its first answer; the
// questions of Mathwood's own ladders record themselves and are not counted a second time; and what is counted reaches the play data as in the other two games.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { mathOf, sumOf, record, counting, itself, OWN } from '../src/counted.js'; import { asked, GRADES } from './allasked.mjs';
import { STRANDS, onRecord, levelOf } from '../../mathwood-valley/src/math/skill.js'; import { deal, answer, fix } from '../../mathwood-valley/src/math/gathering.js'; import { askBuild } from '../src/stationsum.js';
const ALL = asked(), IDS = new Set(STRANDS.map((s) => s.id)), name = ({ where, q, grade }) => `${where} ${q.id} at ${grade}: ${q.text}`, build = (h = 2) => askBuild({ name: 'Workbench', of: { wood: 6, stone: 4, rope: 2 }, have: () => h }, { grade: 10 }), child = () => fix({ name: 'A', levels: {}, skill: undefined });

test('every question the game can ask has a kind of math, and a point on it the child is near: never more than three school years over the step it is asked at', () => {
  assert.ok(ALL.length > 3000); for (const a of ALL) { const M = mathOf(a.q); assert.ok(M?.length, 'nothing known: ' + name(a)); for (const m of M) { assert.ok(IDS.has(m.strand), name(a)); assert.ok(m.at >= 0 && m.at <= 100, name(a)); } assert.equal(M[0].weight ?? 1, 1); assert.ok(M.slice(1).every((m) => m.weight === 0.5 && m.strand !== M[0].strand), name(a)); }
  const far = ALL.filter((a) => mathOf(a.q)[0].at > a.grade + 30); assert.deepEqual([...new Set(far.map((a) => `${a.where} ${a.q.id}`))].sort(), [], 'too far over the child: ' + far.slice(0, 4).map(name).join(' / '));
});
test('the kind is the sum\'s own: what is added is adding, what is shared out is dividing', () => {
  const S = (sum, o = {}) => { const r = sumOf({ sum, ...o }); return r && [r.strand, r.at]; }; assert.deepEqual(S('3 + 1 = ?'), ['add', 0]); assert.deepEqual(S('8 + 5 = ?'), ['add', 15]); assert.deepEqual(S('27 + 6 = ?'), ['add', 24]); assert.deepEqual(S('9 − 4 = ?'), ['sub', 5]); assert.deepEqual(S('13 − 5 = ?'), ['sub', 19]); assert.deepEqual(S('17 − 4 = ?'), ['sub', 15]); assert.deepEqual(S('52 − 27 = ?'), ['sub', 30]); assert.deepEqual(S('43 + ? = 50'), ['sub', 12]);
  assert.deepEqual(S('4 × 3 = ?'), ['mul', 23]); assert.deepEqual(S('7 × 8 = ?'), ['mul', 36]); assert.deepEqual(S('16 × 7 = ?'), ['long', 42]); assert.deepEqual(S('16 × 24 = ?'), ['long', 49]); assert.deepEqual(S('6 × 100 = ?'), ['mul', 30]); assert.deepEqual(S('56 ÷ 8 = ?'), ['div', 37]); assert.deepEqual(S('7,200 ÷ 40 = ?'), ['long', 40]); assert.deepEqual(S('13 ÷ 4 → ?'), ['div', 45]); assert.deepEqual(S('1, 2, 3 ... = ?', { parts: 8 }), ['number', 7]); assert.equal(S('8 berries'), null);
  // (nothing in a Help that is a sum is passed over: its question would count as less than it is)
  for (const a of ALL) { if (itself(a.q) || a.q.math || OWN[`${a.q.kind}:${a.q.id}`]) continue; const last = a.q.help.at(-1); assert.ok(sumOf(last), `not read: "${last.sum}" of ${name(a)}`); }
});
test('the first answer counts, once: a second try, the right one after it and the same card again do not', () => {
  const heard = [], off = onRecord((list, out, o) => heard.push([list[0].strand, list[0].at, o.right, o.ms])), P = child(), q = build(), wrong = q.answers.findIndex((v) => v !== q.right), right = q.answers.indexOf(q.right); assert.equal(q.id, 'more');
  assert.equal(record(P, q, wrong, { ms: 4000 }), true); assert.equal(record(P, q, right, { ms: 9000 }), false); assert.equal(record(P, q, right, {}), false); assert.deepEqual(heard, [['sub', 5, false, 4000]]); assert.equal(P.skill.strands.sub.n, 1); assert.equal(P.skill.strands.sub.r, 0);
  const r = build(3); record(P, r, r.answers.indexOf(r.right), { ms: 3000, helped: true }); assert.deepEqual(heard[1], ['sub', 5, true, null], 'with Help read it counts, but its time does not'); off();
});
test('on the card itself: whoever asked still hears it, the save is told, and Mathwood\'s own questions pass by untouched', () => {
  const P = child(), said = []; let saves = 0, up = null; const card = counting({ open: (o) => { up = o; }, get isOpen() { return !!up; } }, { player: P, saved: () => saves++ }), q = build(), i = q.answers.indexOf(q.right), pick = (k, how) => said.push([k, how.right]);
  card.open({ q, pick }); assert.ok(card.isOpen); up.pick(i, { ms: 2500, helped: false, right: true }); assert.deepEqual(said, [[i, true]]); assert.equal(saves, 1); assert.equal(P.skill.strands.sub.n, 1);
  const t = deal(P, 'tree', { seed: 3 }), own = (k, how) => answer(P, t, k, { ms: how.ms, now: 5 }), before = P.skill.n; card.open({ q: t, pick: own }); up.pick(t.answers.indexOf(t.right), { ms: 2000 }); assert.equal(P.skill.n, before + 1, 'once, by its own ladder');
  card.open({ q: null, secs: 2 }); assert.equal(up.q, null, 'with the math off a ring: nothing to count'); const odd = { kind: 'station', id: 'x', answers: [1, 2], right: 1, help: [{ sum: 'a riddle' }] }; assert.equal(mathOf(odd), null); card.open({ q: odd, pick }); up.pick(0, { right: true }); assert.equal(said.length, 2);
});
test('a child\'s step is one in all three games: what is answered here moves the very level the others read', () => {
  const P = child(), was = levelOf(P, 'sub'); for (let k = 0; k < 12; k++) { const q = askBuild({ name: 'Cabin', of: { wood: 18 }, have: () => 4 }, { grade: 10 }); record(P, q, q.answers.indexOf(q.right), { ms: 3000 }, 1000 * k); } assert.ok(levelOf(P, 'sub') > was); assert.ok(P.skill.strands.sub.n === 12);
});
test('every card of the game goes through the one that counts: nobody makes another', () => {
  const dir = new URL('../src/', import.meta.url), makers = readdirSync(dir).filter((f) => f.endsWith('.js') && /\bmakeAsk\(/.test(readFileSync(new URL(f, dir), 'utf8'))); assert.deepEqual(makers, ['gather.js']); assert.match(readFileSync(new URL('gather.js', dir), 'utf8'), /ask = counting\(makeAsk\(front\)/);
});
// (2027-01-01, the game's maker: "sometimes I have to read it twice because the first time I am like 'What??'": told in whole sentences, then asked in one)
test('every question is told in whole sentences and ends in a whole question: no half sentence with a colon, no "how many left?"', () => {
  for (const { where, q } of asked()) { const [a, b] = q.lines || []; if (!b) continue; const at = `${where} ${q.id}: ${a} | ${b}`; assert.match(a, /[.]$/, at); assert.ok(!/[:;]/.test(a.replace(/"[^"]*"/g, '')), at); assert.match(b, /^(How|About how|What) .*\?$/, at); assert.ok(b.split(' ').length > 3, at); }
});
