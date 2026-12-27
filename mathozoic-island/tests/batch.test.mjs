// A batch at a station, a crate's things going over, a building on the grid: plain sums (src/batch.js, src/spot.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/goods.js?v=1';
import { store, count, weight } from '../../labs/holo-ui/logic.js?v=7';
import { takes, most, works, coming, lying, recipe, rowsFor, putAll, takeFor, boxOf, listOf, raw, HOLDS, saysOf, needsOf, wantsOf, sizeFor, cells, LEAST } from '../src/batch.js?v=1';
import { widthOf } from '../../labs/holo-ui/type.js?v=3';
import { makeStores } from '../src/stores.js?v=1';
import { BUILDINGS, RECIPES } from '../src/rules_things.js?v=1';
import { snapped, reason, WHY } from '../src/spot.js?v=1';

const S = (mine, ...boxes) => makeStores({ yours: store(100, 12, mine), crates: () => boxes.map((l) => ({ box: store(200, 12, l) })) }), iron = recipe('iron'), board = recipe('board');
test('a batch takes its things so many times over, and the fuel by the log: one begun is one spent', () => { const [id, n] = Object.entries(iron.of)[0], per = iron.burns[1]; assert.equal(takes(iron, 3)[id], 3 * n); assert.equal(takes(iron, per).wood, 1); assert.equal(takes(iron, per + 1).wood, 2); assert.deepEqual(takes(board, 4), { wood: 4 }); });
test('the dial goes as far as what is there allows, yours and the crates, and no further', () => { assert.equal(most(board, S([['wood', 3]], [['wood', 4]])), 7); assert.equal(most(board, S([])), 0); const [id, n] = Object.entries(iron.of)[0], T = S([[id, 5 * n]], [['wood', 1]]); assert.equal(most(iron, T), Math.min(5, iron.burns[1])); });
test('nor past the room there is where the bars lie', () => { const T = S([['ore', 6]], [['ore', 6], ['wood', 3]]); assert.equal(most(iron, T, null, 3), 3); assert.equal(most(iron, T, null, 0), 0); });
test('the smelter works by itself: a bar each so many seconds, however long the frames, and nothing is lost between two batches', () => {
  const a = { q: [['iron', 3], ['copper', 2]] }, b = structuredClone(a); for (let i = 0; i < 90; i++) works(a, 1, 20); works(b, 90, 20); assert.deepEqual(a, b); assert.deepEqual(a.out, { iron: 3, copper: 1 }); assert.equal(coming(a), 1); assert.equal(lying(a), 4); works(a, 10, 20); assert.deepEqual(a, { out: { iron: 3, copper: 2 } });
});
test('nothing is done before its time, and an empty station does nothing', () => { const a = { q: [['iron', 1]], t: -0.8 }; assert.deepEqual(works(a, 20, 20), []); assert.deepEqual(works(a, 0.9, 20), [{ id: 'iron', n: iron.gives }]); const e = {}; assert.deepEqual(works(e, 50, 20), []); assert.deepEqual(e, {}); });
test('"Put all" puts in the raw things and leaves you your tools and your food', () => { const y = store(100, 12, [['wood', 5], ['axe', 1], ['berries', 9], ['stone', 2]]), c = boxOf({}); assert.deepEqual(putAll(y, c), { wood: 5, stone: 2 }); assert.equal(count(y, 'axe'), 1); assert.equal(count(y, 'berries'), 9); assert.equal(count(c, 'wood'), 5); assert.equal(count(y, 'wood'), 0); });
test('a crate takes 200 pounds and not one more; the rest stays with you', () => { const c = boxOf({ box: [['wood', 39]] }), y = store(100, 12, [['wood', 9]]), out = putAll(y, c); assert.ok(weight(c) <= HOLDS); assert.equal((out.wood || 0) + count(y, 'wood'), 9); assert.equal(HOLDS, 200); });
test('what the next building wants comes out of the crate, less what you have, no more than there is', () => { const y = store(100, 12, [['wood', 2]]), c = boxOf({ box: [['wood', 9], ['rope', 1]] }); assert.deepEqual(takeFor({ wood: 6, rope: 2, stone: 4 }, c, y), { wood: 4, rope: 1 }); assert.equal(count(c, 'wood'), 5); assert.equal(count(y, 'wood'), 6); });
test('a crate comes back out of the save as it went in', () => { const c = boxOf({ box: [['wood', 9], ['ore', 3]] }); assert.deepEqual(listOf(boxOf({ box: listOf(c) })), [['wood', 9], ['ore', 3]]); });
test('everything a building or a recipe takes is a raw thing or is made by a recipe', () => { for (const r of [...Object.values(BUILDINGS), ...RECIPES]) for (const id of Object.keys(r.of || {})) assert.ok(raw(id) || recipe(id) || id === 'berries', id); });
test('the workbench has things to make, and so have the smelter and the fabricator', () => { for (const k of ['bench', 'smelter', 'fabricator']) assert.ok(rowsFor(k).length, k); });
test('snapped, its edges lie on whole metres, turned or not', () => { for (const [w, d] of [[1, 1], [2, 1], [1.5, 1.5], [3, 2]]) for (const t of [0, 1, 2, 3]) { const [a, b] = t % 2 ? [d, w] : [w, d], [x, z] = snapped(w, d, t, [4.31, -7.62]); if (a % 1 === 0) assert.equal((x - a / 2) % 1 + 0, 0); if (b % 1 === 0) assert.equal(Math.abs((z - b / 2) % 1), 0); assert.ok(Math.abs(x - 4.31) <= 0.51 && Math.abs(z + 7.62) <= 0.51); } });
test('where it cannot stand the reason is in words', () => { for (const k of Object.keys(WHY)) assert.ok(reason([k]).length > 4); assert.equal(reason([]), ''); assert.equal(reason([{ say: 'You have a trough' }]), 'You have a trough'); });
// (the page is 348 wide on a computer, 340 on the narrowest phone: 20 left free on each side)
test('every line of every recipe a station makes fits on the page, on a computer and on a narrow phone, and is never written too small to read', () => {
  for (const r of RECIPES.filter((q) => q.at !== 'hand')) for (const wide of [348, 340]) { const T = saysOf(r), O = needsOf(r, takes(r, 1)), lines = [[T.line, 10, 40], [T.fire, 10, 40], ...(wide > 340 ? [[wantsOf(r, takes(r, 1)), 10, 40]] : []) /* (only a mouse points) */, [T.name, 16, 40], [O, 13, 64]]; for (const [t, size, off] of lines) { const z = sizeFor(t, size, wide - off); assert.ok(widthOf(t, z) <= wide - off + 0.01, `${wide}: "${t}" is ${Math.round(widthOf(t, z))} wide`); assert.ok(z >= LEAST); } }
});
test('however many things a station makes, their figures stay on the page and are large enough for a thumb', () => {
  for (const room of [308, 300, 340]) for (let n = 1; n <= 16; n++) { const C = cells(n, room, 54); assert.ok(C.cols * C.s + (C.cols - 1) * C.gap <= room, `${n} in ${room}`); assert.ok(C.s >= 38, `${n} in ${room}: ${C.s}`); assert.ok(C.cols * C.rows >= n); }
});
