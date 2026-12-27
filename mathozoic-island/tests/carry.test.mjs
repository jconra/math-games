// What fits, food and water by the island's clock, a hungry walk, and the numbers nobody has decided (src/rules.js, src/needs.js, labs/holo-ui/logic.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { RULES } from '../src/rules.js';
import { gone, makeNeeds, slowed, gait } from '../src/needs.js';
import { store, add, fits, count, weight, pace, ITEMS, toolsIn } from '../../labs/holo-ui/logic.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, a + ' is not ' + b), SRC = new URL('../src/', import.meta.url);

test('you step out with what the rules say, and it goes in', () => {
  const s = store(RULES.carry.pounds, RULES.carry.slots, RULES.start); for (const [id, n] of RULES.start) assert.equal(count(s, id), n); assert.ok(weight(s) < RULES.carry.pounds);
});
test('nearly full: only what fits goes, by weight and by slots', () => {
  const s = store(100, 12, [['wood', 18]]); assert.equal(fits(s, 'wood', 4), 2); assert.equal(fits(s, 'stone', 4), 2); assert.equal(fits(s, 'berries', 500), 100); assert.equal(fits(s, 'ore', 1), 1); add(s, 'wood', 2); assert.equal(fits(s, 'wood', 4), 0); assert.equal(fits(s, 'berries', 1), 0);
  const few = store(100, 2, [['wood', 1], ['axe', 1]]); assert.equal(fits(few, 'stone', 3), 0); assert.equal(fits(few, 'wood', 3), 3);
});
test('two picked up close together are never promised the same room', () => {
  const s = store(100, 12, [['wood', 16]]), air = [], pick = (id, n) => { const k = fits(s, id, n, air); if (k) air.push({ id, n: k }); return k; };
  assert.equal(pick('wood', 3), 3); assert.equal(pick('stone', 3), 1); assert.equal(pick('wood', 1), 0); for (const a of air) assert.equal(add(s, a.id, a.n), a.n); assert.ok(weight(s) <= 100);
  const slots = store(100, 2, [['axe', 1]]); assert.equal(fits(slots, 'stone', 1, [{ id: 'wood', n: 2 }]), 0, 'the last slot is spoken for'); assert.equal(slots.slots[1], null, 'asking changes nothing');
});
test('the clock: only what has gone by, over midnight, a long skip, and never backwards', () => {
  near(gone(8, 8.5), 0.5); near(gone(23.5, 0.5), 1); near(gone(8, 19), 11); assert.equal(gone(8, 8), 0); assert.equal(gone(8.2, 8.1), 0);
});
test('food and water run down by the island\'s hours, and stop when they stop', () => {
  const vital = { health: 100, drink: 100, food: 100 }, N = makeNeeds({ vital, aDay: { food: 75, drink: 100 } }); N.at(8); for (let i = 0; i < 600; i++) N.at(8); assert.deepEqual(vital, { health: 100, drink: 100, food: 100 });
  for (let h = 8; h <= 32; h += 0.01) N.at(h % 24); near(vital.food, 25, 0.1); near(vital.drink, 0, 0.1); assert.equal(vital.health, 100); assert.equal(N.day, 2);
  for (let h = 8; h <= 32; h += 0.01) N.at(h % 24); assert.equal(vital.food, 0); assert.equal(vital.drink, 0); assert.equal(vital.health, 100, 'nothing lowers it'); assert.equal(N.day, 3);
});
test('the same whether the frames are quick or slow', () => {
  const run = (d) => { const v = { health: 100, drink: 100, food: 100 }, N = makeNeeds({ vital: v, aDay: RULES.aDay }); for (let i = 0; i * d <= 6; i++) N.at(8 + i * d); return v.food; }; near(run(1 / 1024), run(0.25), 1e-6);
});
test('told only when a number to be read has changed', () => {
  let n = 0; const vital = { health: 100, drink: 100, food: 100 }, N = makeNeeds({ vital, aDay: { food: 24, drink: 0 }, on: () => n++ }); for (let i = 0; i <= 4096; i++) N.at(8 + i / 1024); near(vital.food, 96); assert.equal(n, 4);
});
test('a drink fills up as much as fits, and says how much that was', () => {
  const vital = { health: 100, drink: 62, food: 50 }, N = makeNeeds({ vital, aDay: RULES.aDay }); assert.equal(N.drink(RULES.fresh), 38); assert.equal(vital.drink, 100); assert.equal(N.drink(RULES.fresh), 0); assert.equal(vital.food, 50);
});
test('hunger slows a push by the lab\'s pace, on the keys and on the stick, and still lets you move', () => {
  const keys = { x: 0, y: 1, mag: 1 }, as = (m) => Math.min(1, m.mag * 1.25); assert.equal(slowed(keys, pace(100)), keys); near(as(slowed(keys, pace(0))), 0.5); near(as(slowed(keys, pace(12.5))), pace(12.5));
  const soft = { x: 0, y: 1, mag: 0.4 }; near(as(slowed(soft, 0.5)), 0.25); assert.ok(slowed({ x: 0, y: 1, mag: 0.09 }, 0.5).mag >= 0.08); assert.equal(slowed({ x: 0, y: 0, mag: 0 }, 0.5).mag, 0);
});
test('a hungry run stays a run, its steps as long as the ground covered; fed, or walking, the walker\'s own choice', () => {
  assert.deepEqual(gait(true, 0.5, 2.3, 2.6), { clip: 'Run', clipSpeed: 2.3 / 2.6 }); assert.equal(gait(true, 1, 4.6, 2.6), null); assert.equal(gait(false, 0.5, 0.8, 2.6), null); assert.equal(gait(true, 0.5, 0.4, 2.6), null, 'setting off');
});
test('the number keys: the same tool on the same key whichever slot it is in', () => {
  assert.deepEqual(toolsIn(store(100, 12, [['wood', 1], ['axe', 1]])), ['axe', null, null, null, null]); assert.deepEqual(toolsIn(store(100, 12, [['axe', 1], ['spear', 1]])), ['spear', 'axe', null, null, null]);
});
test('every number nobody has decided is in the one file, marked so, and nowhere else', () => {
  const rules = readFileSync(new URL('rules.js', SRC), 'utf8'), body = rules.slice(rules.indexOf('export const RULES')); assert.deepEqual(Object.keys(RULES), ['carry', 'start', 'numbers', 'aDay', 'gives', 'fresh', 'hungry', 'save', 'wood', 'cuts', 'stone', 'berries', 'splits', 'swings', 'scare', 'pauses', 'thirsty', 'map', 'plan', 'make', 'who']);
  assert.ok(body.split('STAND-IN').length > 1); assert.ok(['none', 'door', 'partner'].includes(RULES.hungry.over)); for (const id of [...RULES.start.map((q) => q[0]), ...Object.keys(RULES.gives)]) assert.ok(ITEMS[id], id);
  for (const f of readdirSync(SRC).filter((n) => /\.js$/.test(n) && !/^rules(_\w+)?\.js$/.test(n))) { const t = readFileSync(new URL(f, SRC), 'utf8'); assert.ok(!/STAND-IN/.test(t), f + ' has a stand-in of its own'); if (/^(carry|needs|ground|save|gather|reach)\.js$/.test(f)) assert.ok(!/\b(store\(100|aDay: \{|pounds: \d|gives: \{)/.test(t.replace(/^\s*\/\/.*$/gm, '')), f); }
});
