// What an axe takes, what is still wanted, the parts out and the axe in, and what is kept (src/parts.js, src/rules.js make, src/save.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RULES } from '../src/rules.js?v=13';
import { CHOSEN, LOOKS, LOOSE, next, wants, goesIn, back } from '../src/parts.js?v=14';
import { SETS, units, takeOut, giveBack } from '../../labs/holo-ui/recipes.js?v=7';
import { store, add, count, weight, bestTool, ITEMS, ORDER } from '../../labs/holo-ui/logic.js?v=9';
import { makeNear } from '../src/stores.js?v=12';
import { tooThick } from '../src/reach.js?v=22';
import { tidy } from '../src/save.js?v=18';
import { makeSum, stepFor } from '../src/makesum.js?v=10';
import { LADDER } from '../../labs/holo-ui/making.js?v=10';

const pack = (list = []) => store(RULES.carry.pounds, RULES.carry.slots, list), here = { at: { x: 1, y: 2, z: 3 } };

test('a new game begins with an empty pack', () => { assert.deepEqual(RULES.start, []); assert.equal(weight(pack(RULES.start)), 0); });
test('each choice is one letter in the rules, and only what has a use can be made', () => {
  for (const k of ['lies', 'pick', 'set', 'way', 'tells']) assert.ok('ABC'.includes(RULES.make[k]), k); assert.deepEqual(CHOSEN, { lies: RULES.make.lies, pick: RULES.make.pick, set: RULES.make.set, way: RULES.make.way, tells: RULES.make.tells });
  for (const k of 'ABC') { assert.ok(SETS[k].of.axe, k); for (const id of Object.keys(SETS[k].of)) { assert.ok(RULES.make.things.includes(id), id); assert.ok(ITEMS[id]); } assert.ok(SETS[k].of[SETS[k].first]); for (const id of ['pick', 'spear', 'rope']) assert.ok(SETS[k].of[id], id); assert.ok(!SETS[k].of[LOOKS[k]]); }
  for (const id of LOOSE) assert.ok(ITEMS[id] && ORDER.includes(id));
});
test('what is still wanted, in few words', () => {
  assert.equal(wants(pack(), 'C'), '1 stone, 1 stick, 2 vines'); assert.equal(wants(pack([['vine', 1]]), 'C'), '1 stone, 1 stick, 1 more vine'); assert.equal(wants(pack([['stone', 3], ['stick', 1], ['vine', 1]]), 'C'), '1 more vine'); assert.equal(wants(pack([['stone', 1], ['stick', 1], ['vine', 2]]), 'C'), '');
  assert.equal(wants(pack(), 'B'), '1 stone, 1 stick'); assert.equal(wants(pack(), 'A'), '2 stones, 1 stick, 2 vines'); assert.equal(wants(pack([['handaxe', 1]]), 'A'), '1 stick, 2 vines'); assert.equal(wants(pack([['berries', 9]]), 'C'), '1 stone, 1 stick, 2 vines');
});
test('what can be made next: the axe when all of it is there; with set A the sharp stone first', () => {
  assert.equal(next(pack(), 'C').make, null); assert.equal(next(pack([['stone', 1], ['stick', 1], ['vine', 1]]), 'C').make, null); assert.equal(next(pack([['stone', 1], ['stick', 1], ['vine', 2]]), 'C').make, 'axe');
  assert.equal(next(pack([['stone', 2]]), 'A').make, 'handaxe'); assert.equal(next(pack([['stone', 2], ['stick', 1], ['vine', 2]]), 'A').make, 'handaxe'); assert.equal(next(pack([['handaxe', 1], ['stick', 1], ['vine', 2]]), 'A').make, 'axe');
});
test('the parts go out and the axe comes in, to the pound; put away half made, all of it is back', () => {
  for (const k of 'ABC') for (const [id, R] of Object.entries(SETS[k].of)) {
    const s = pack([['wood', 3], ...R]), was = weight(s), lb = R.reduce((a, [p, n]) => a + ITEMS[p].lb * n, 0); for (const p of units(R)) assert.ok(takeOut(s, p)); assert.ok(Math.abs(weight(s) - (was - lb)) < 1e-9); assert.equal(add(s, id, 1), 1); assert.ok(Math.abs(weight(s) - (15 + ITEMS[id].lb)) < 1e-9, k + id);
    const h = pack([['wood', 3], ...R]), took = units(R).slice(0, 2); for (const p of took) takeOut(h, p); giveBack(h, took); assert.equal(weight(h), was);
  }
});
test('no room for the axe is known before the parts are gone', () => {
  assert.ok(goesIn(pack([['stone', 1], ['stick', 1], ['vine', 2]]), 'axe', 'C')); const full = store(100, 3, [['stone', 2], ['stick', 2], ['vine', 3]]); assert.ok(!goesIn(full, 'axe', 'C')); assert.equal(count(full, 'stone'), 2, 'asking changes nothing'); assert.ok(goesIn(store(100, 3, [['stone', 1], ['stick', 2], ['vine', 3]]), 'axe', 'C'));
});
test('a page shut in the middle of making keeps the parts', () => {
  assert.deepEqual(back([['stone', 1], ['vine', 1]], ['stone', 'stick', 'vine']), [['stone', 2], ['vine', 2], ['stick', 1]]);
});
test('the save: sticks, vines and a sharp stone are kept, an old save opens with its axe, one with no pack at all with nothing', () => {
  const s = tidy({ ...here, inv: [['stick', 2], ['vine', 1], ['handaxe', 1], ['nonsense', 4]], hand: 'handaxe', lying: [{ id: 'stick', n: 1, x: 0, z: 0 }] }, RULES); assert.deepEqual(s.inv, [['stick', 2], ['vine', 1], ['handaxe', 1]]); assert.equal(s.hand, 'handaxe'); assert.equal(s.lying.length, 1); assert.deepEqual(tidy(JSON.parse(JSON.stringify(s)), RULES), s);
  const old = tidy({ ...here, v: 1, inv: [['axe', 1], ['wood', 7]], hand: 'axe' }, RULES); assert.deepEqual(old.inv, [['axe', 1], ['wood', 7]]); assert.equal(old.hand, 'axe'); assert.deepEqual(tidy(here, RULES).inv, []);
});
test('the axe that was made is the game\'s stone axe: it cuts what the rules say, and the sharp stone cuts no tree', () => {
  const s = pack([['axe', 1]]); assert.equal(bestTool(s, 'axe'), 'axe'); assert.equal(bestTool(s, RULES.splits), null, 'a boulder takes a pick'); assert.equal(bestTool(pack([['pick', 1], ['axe', 1]]), RULES.splits), 'pick'); assert.ok(!tooThick({ kind: 'tree', r: RULES.cuts.axe - 0.01 }, 'axe')); assert.ok(tooThick({ kind: 'tree', r: RULES.cuts.axe + 0.01 }, 'axe'));
  assert.equal(RULES.make.sharp, null); for (const k of ['axe', RULES.splits]) assert.equal(bestTool(pack([['handaxe', 1]]), k), null);
});
test('the question when you make: about the very parts, at the step the child is on; one put away is the same when you come back, one answered is not asked again till the thing is made', () => {
  assert.equal(stepFor(0), 1); for (let i = 1; i < LADDER.length; i++) { assert.ok(LADDER[i].grade >= LADDER[i - 1].grade); assert.equal(LADDER[stepFor(LADDER[i].grade) - 1].grade, LADDER[i].grade); } assert.equal(stepFor(999), LADDER.length);
  for (const set of 'ABC') for (const id of Object.keys(SETS[set].of)) for (const g of [0, 10, 25, 35, 45, 55, 65, 75]) { const s = makeSum({ grade: () => g }), q = s.q(set, id); assert.equal(q.answers.filter((a) => a === q.right).length, 1, q.key); assert.equal(new Set(q.answers).size, 4, q.key); assert.ok(q.help.length >= 1 && q.lines.length === 2, q.key); assert.equal(s.q(set, id), q); assert.ok(!s.paid(id)); s.done(id); assert.ok(s.paid(id)); s.made(id); assert.ok(!s.paid(id)); assert.notEqual(s.q(set, id), q); }
});
test('whatever E can be used on says whose it is: a gate and a planned fence are not taken for something that lies loose', () => {
  const src = new URL('../src/', import.meta.url); let n = 0; for (const f of readdirSync(src)) for (const m of readFileSync(new URL(f, src), 'utf8').matchAll(/use: true[^}]*\}/g)) { n++; assert.match(m[0], /\bby: \w/, f); } assert.ok(n >= 3);
});

test('what is made by hand counts the crates near you too, your own first; put away half made, each part goes back where it came from', () => {
  const s = pack([['stone', 1], ['vine', 1]]), box = store(200, 8, [['stick', 3], ['vine', 2]]), crate = { box }, R = SETS[CHOSEN.set].of.axe; let close = true, t = 0, sent = [], told = 0;
  assert.equal(next(s).make, null); Object.defineProperty(s, 'near', { value: makeNear({ crates: () => (close ? [crate] : []), at: () => [0, 0], changed: () => told++, sent: (c, id) => sent.push(id), now: () => (t += 1000) }) });
  assert.equal(next(s).make, 'axe'); assert.ok(goesIn(s, 'axe')); assert.equal(count(box, 'stick'), 3, 'looking takes nothing');
  const took = [], from = []; for (const id of units(R)) { const got = takeOut(s, id); assert.ok(got, id); took.push(id); from.push(got); } assert.deepEqual(sent, ['stick', 'vine']); assert.equal(weight(s), 0); assert.equal(count(box, 'stick'), 2); assert.equal(count(box, 'vine'), 1);
  giveBack(s, took, from); assert.deepEqual([count(s, 'stone'), count(s, 'vine'), count(s, 'stick')], [1, 1, 0]); assert.deepEqual([count(box, 'stick'), count(box, 'vine')], [3, 2]); assert.equal(told, 4);
  close = false; assert.equal(next(s).make, null, 'walked away from them'); assert.equal(wants(s), '1 stick, 1 more vine');
});
test('several ropes at once: one true question for all of them, the same one when you come back, and answered only for that many', async () => {
  const { makeSum } = await import('../src/makesum.js?v=10'); for (const g of [0, 10, 20, 30, 40, 50]) for (const n of [2, 4, 7, 20]) { const S = makeSum({ grade: () => g }), q = S.q('C', 'rope', n, () => 90); assert.ok(q.answers.includes(q.right), q.text); assert.equal(new Set(q.answers).size, 4); assert.equal(S.q('C', 'rope', n, () => 90), q); assert.ok(!S.paid('rope', n)); S.done('rope', n); assert.ok(S.paid('rope', n) && !S.paid('rope', n + 1) && !S.paid('rope')); S.made('rope'); assert.ok(!S.paid('rope', n)); }
  const q = makeSum({ grade: () => 20 }).q('C', 'rope', 6, () => 30); assert.match(q.text, /6 ropes/);
});
