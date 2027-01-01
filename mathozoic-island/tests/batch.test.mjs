// A batch at a station, a crate's things going over, a building on the grid: plain sums (src/batch.js, src/spot.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/goods.js?v=13';
import { store, count, weight, fits, add } from '../../labs/holo-ui/logic.js?v=9';
import { takes, most, works, coming, lying, inIt, recipe, rowsFor, putAll, takeFor, boxOf, listOf, raw, HOLDS, saysOf, needsOf, wantsOf, sizeFor, cells, LEAST, undone, holding, some, going, pulled, sleptOn, HOUR } from '../src/batch.js?v=13';
import { widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { makeStores } from '../src/stores.js?v=12';
import { BUILDINGS, RECIPES, MADE } from '../src/rules_things.js?v=12';
import { sections, SECTIONS } from '../src/way.js?v=9';
import { snapped, reason, WHY, nameOn, pageOf, crateOf, stationOf, TABS } from '../src/spot.js?v=12';

const S = (mine, ...boxes) => makeStores({ yours: store(100, 12, mine), crates: () => boxes.map((l) => ({ box: store(200, 12, l) })) }), iron = recipe('iron'), board = recipe('board');
test('a batch takes its things so many times over, and the fuel by the log: one begun is one spent', () => { const [id, n] = Object.entries(iron.of)[0], per = iron.burns[1]; assert.equal(takes(iron, 3)[id], 3 * n); assert.equal(takes(iron, per).wood, 1); assert.equal(takes(iron, per + 1).wood, 2); assert.deepEqual(takes(board, 4), { wood: 4 }); });
test('the dial goes as far as what is there allows, yours and the crates, and no further', () => { assert.equal(most(board, S([['wood', 3]], [['wood', 4]])), 7); assert.equal(most(board, S([])), 0); const [id, n] = Object.entries(iron.of)[0], T = S([[id, 5 * n]], [['wood', 1]]); assert.equal(most(iron, T), Math.min(5, iron.burns[1])); });
test('nor past the room there is where the bars lie', () => { const T = S([['ore', 6]], [['ore', 6], ['wood', 3]]); assert.equal(most(iron, T, null, 3), 3); assert.equal(most(iron, T, null, 0), 0); });
test('the smelter works by itself: a bar each so many seconds, however long the frames, and nothing is lost between two batches', () => {
  const a = { q: [['iron', 3], ['copper', 2]] }, b = structuredClone(a); for (let i = 0; i < 90; i++) works(a, 1, 20); works(b, 90, 20); assert.deepEqual(a, b); assert.deepEqual(a.out, { iron: 3, copper: 1 }); assert.equal(coming(a), 1); assert.equal(lying(a), 4); works(a, 10, 20); assert.deepEqual(a, { out: { iron: 3, copper: 2 } });
});
test('nothing is done before its time, and an empty station does nothing', () => { const a = { q: [['iron', 1]], t: -0.8 }; assert.deepEqual(works(a, 20, 20), []); assert.deepEqual(works(a, 0.9, 20), [{ id: 'iron', n: iron.gives }]); const e = {}; assert.deepEqual(works(e, 50, 20), []); assert.deepEqual(e, {}); });
// (2026-12-27: the smelter filled before bed had done nothing by morning: it went by the player's own seconds, and a night is over in a few of those)
test('what works by itself has worked on while you slept: by the island\'s clock, over midnight too, and never twice', () => {
  assert.equal(sleptOn(null, 3, 0.1), 0); assert.equal(sleptOn(3, null, 0.1), 0); assert.equal(sleptOn(21, 21, 0.1), 0); assert.equal(sleptOn(21, 23, 0), 2 * HOUR); assert.ok(Math.abs(sleptOn(22, 7, 1) - (9 * HOUR - 1)) < 1e-9);
  assert.equal(sleptOn(12, 12 + 0.1 / HOUR, 0.1) < 1e-9, true, 'at its own pace there is nothing more'); assert.equal(sleptOn(12.01, 12, 0.1), 0, 'a clock a hair behind is not a day');
  const d = { q: [['iron', 12, 12]] }; let was = 21.5, all = 0; for (let k = 0; k <= 60; k++) { const now = (21.5 + 9 * k / 60) % 24, more = sleptOn(was, now, 0.03); was = now; all += 0.03 + more; works(d, 0.03 + more, 20); } assert.ok(Math.abs(all - 9 * HOUR) < 0.1); assert.deepEqual(d, { out: { iron: 12 } });
});
test('"Put all" puts in the raw things and leaves you your tools and your food', () => { const y = store(100, 12, [['wood', 5], ['axe', 1], ['berries', 9], ['stone', 2]]), c = boxOf({}); assert.deepEqual(putAll(y, c), { wood: 5, stone: 2 }); assert.equal(count(y, 'axe'), 1); assert.equal(count(y, 'berries'), 9); assert.equal(count(c, 'wood'), 5); assert.equal(count(y, 'wood'), 0); });
test('a crate takes 200 pounds and not one more; the rest stays with you', () => { const c = boxOf({ box: [['wood', 39]] }), y = store(100, 12, [['wood', 9]]), out = putAll(y, c); assert.ok(weight(c) <= HOLDS); assert.equal((out.wood || 0) + count(y, 'wood'), 9); assert.equal(HOLDS, 200); });
test('what the next building wants comes out of the crate, less what you have, no more than there is', () => { const y = store(100, 12, [['wood', 2]]), c = boxOf({ box: [['wood', 9], ['rope', 1]] }); assert.deepEqual(takeFor({ wood: 6, rope: 2, stone: 4 }, c, y), { wood: 4, rope: 1 }); assert.equal(count(c, 'wood'), 5); assert.equal(count(y, 'wood'), 6); });
test('a crate comes back out of the save as it went in', () => { const c = boxOf({ box: [['wood', 9], ['ore', 3]] }); assert.deepEqual(listOf(boxOf({ box: listOf(c) })), [['wood', 9], ['ore', 3]]); });
test('everything a building or a recipe takes is a raw thing or is made by a recipe', () => { for (const r of [...Object.values(BUILDINGS), ...RECIPES]) for (const id of Object.keys(r.of || {})) assert.ok(raw(id) || recipe(id) || ['berries', 'meat', 'fish'].includes(id) /* (picked, hunted, caught: the drying rack takes the last two) */, id); });
test('the workbench has things to make, and so have the smelter and the fabricator', () => { for (const k of ['bench', 'smelter', 'fabricator']) assert.ok(rowsFor(k).length, k); });
test('snapped, its edges lie on whole metres, turned or not', () => { for (const [w, d] of [[1, 1], [2, 1], [1.5, 1.5], [3, 2]]) for (const t of [0, 1, 2, 3]) { const [a, b] = t % 2 ? [d, w] : [w, d], [x, z] = snapped(w, d, t, [4.31, -7.62]); if (a % 1 === 0) assert.equal((x - a / 2) % 1 + 0, 0); if (b % 1 === 0) assert.equal(Math.abs((z - b / 2) % 1), 0); assert.ok(Math.abs(x - 4.31) <= 0.51 && Math.abs(z + 7.62) <= 0.51); } });
test('where it cannot stand the reason is in words', () => { for (const k of Object.keys(WHY)) assert.ok(reason([k]).length > 4); assert.equal(reason([]), ''); assert.equal(reason([{ say: 'You have a trough' }]), 'You have a trough'); });
// (the page is 348 wide on a computer, 340 on the narrowest phone: 20 left free on each side)
test('every line of every recipe a station makes fits on the page, on a computer and on a narrow phone, and is never written too small to read', () => {
  for (const r of RECIPES.filter((q) => q.at !== 'hand')) for (const wide of [348, 340]) { const T = saysOf(r), O = needsOf(r, takes(r, 1)), lines = [[T.line, 10, 40], ...(r.id === 'board' && r.at === 'bench' ? [[T.line + ', all in one cut', 10, 40], [T.line + '. The saw has no charge', 10, 40]] : []), [T.fire, 10, 40], ...(wide > 340 ? [[wantsOf(r, takes(r, 1)), 10, 40]] : []) /* (only a mouse points) */, [T.name, 16, 40], [O, 13, 64]]; for (const [t, size, off] of lines) { const z = sizeFor(t, size, wide - off); assert.ok(widthOf(t, z) <= wide - off + 0.01, `${wide}: "${t}" is ${Math.round(widthOf(t, z))} wide`); assert.ok(z >= LEAST); } }
});
test('however many things a station makes, their figures stay on the page and are large enough for a thumb', () => {
  for (const room of [308, 300, 340]) for (let n = 1; n <= 16; n++) { const C = cells(n, room, 54); assert.ok(C.cols * C.s + (C.cols - 1) * C.gap <= room, `${n} in ${room}`); assert.ok(C.s >= 38, `${n} in ${room}: ${C.s}`); assert.ok(C.cols * C.rows >= n); }
});
// (a review of 2026-12-27 found each of these the other way round)
test('a smelter taken down while it burns gives back the ore and the logs that have not burned, and what lies ready', () => {
  const paid = takes(iron, 12), d = { q: [['iron', 12, 12]] }; assert.deepEqual(holding(structuredClone(d)), paid); works(d, 65, 20); assert.deepEqual(d.out, { iron: 3 }); const back = holding(d); assert.equal(back.iron, 3 * iron.gives); assert.equal(back.ore, 9 * iron.of.ore); assert.equal(back.wood, paid.wood - 1);
});
test('taking it down never gives more than went in: a log begun is spent, however often it is done', () => {
  for (let n = 1; n <= 13; n++) for (let secs = 0; secs <= n * 20; secs += 7) { const paid = takes(iron, n), d = { q: [['iron', n, n]] }; works(d, secs, 20); const made = d.out?.iron || 0, back = undone(d); assert.equal((back.ore || 0) + made / iron.gives * iron.of.ore, paid.ore); const lit = Math.ceil((made / iron.gives + (d.t > 0 ? 1 : 0)) * iron.gives / iron.burns[1]); assert.equal(back.wood || 0, paid.wood - lit, `${n} after ${secs} s`); }
});
test('two batches in it, one not begun: both come back; an empty one gives nothing', () => { const d = { q: [['iron', 1, 4], ['copper', 2, 2]], t: 5 }, c = recipe('copper'), back = undone(d); assert.equal(back[Object.keys(c.of)[0]] >= 2 * Object.values(c.of)[0], true); assert.equal(back.wood, takes(c, 2).wood); assert.deepEqual(undone({}), {}); });
test('what is on its way up the beam keeps its room: nothing taken out of a crate meanwhile pushes it out', () => {
  const air = [{ id: 'wood', n: 12 }], y = store(100, 12, []), c = boxOf({ box: [['iron', 12]] }), fit = (id, n) => fits(y, id, n, air), m = some(c, 0, 12, y, fit); assert.ok(m > 0 && m < 12); assert.equal(count(y, 'iron'), m); assert.equal(count(c, 'iron'), 12 - m); assert.equal(add(y, 'wood', 12), 12);
  const y2 = store(100, 12, []), c2 = boxOf({ box: [['stone', 20]] }), out = takeFor({ stone: 20 }, c2, y2, (id, n) => fits(y2, id, n, air)); assert.equal(count(y2, 'stone') + count(c2, 'stone'), 20); assert.equal(out.stone || 0, count(y2, 'stone')); assert.equal(add(y2, 'wood', 12), 12);
});
// (2026-12-27: on a phone on its side the Build page was shrunk to half: names 4 pixels high, buttons 17)
const SCREENS = [[1920, 1080], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [915, 412], [851, 393], [800, 360], [667, 375], [412, 915], [400, 860], [360, 740]];
test('the Build page fits every screen with any section open, its things large, names whole, buttons for a thumb, nothing left out', () => {
  const at = Object.entries(BUILDINGS).map(([id, K]) => ({ id, ...K })), L = sections(at, () => true, () => 1), counts = L.map((q) => q.list.length), deep = Math.max(...at.map((b) => Object.keys(b.of).length));
  assert.deepEqual(L.flatMap((q) => q.list.map((K) => K.id)).sort(), Object.keys(BUILDINGS).sort()); assert.equal(new Set(SECTIONS.flatMap((q) => q[2])).size, at.length);
  for (const [W, H] of SCREENS) for (const n of [0, ...counts]) { const Z = pageOf(W, H, counts, deep), rows = Math.ceil(n / Z.cols), h = Z.h(rows), o = `${W}x${H}`; assert.ok(h + TABS + 12 <= H, o + ' is too high'); assert.ok(Z.w <= W - 24, o); if (Z.low) assert.ok(h <= H * 0.47, o + ' hides the ground'); else assert.ok(Z.w <= W * 0.56, o);
    assert.ok(Z.cols <= (Z.small ? 3 : 2)); assert.ok(Z.pic >= (Z.small ? 46 : 60), `${o}: figures ${Z.pic}`); assert.ok(Z.cell >= Z.pic + 6, o); assert.ok(Z.top + (Z.one ? Z.step : counts.length * Z.step) + rows * Z.high + Z.needs + Z.foot <= h, `${o} ${n}: it runs into what it takes`); if (Z.small) assert.ok(Z.bh >= 38 && Z.bar + 4 >= 38, o + " bars");
    for (const b of at) { const name = b.short || b.name, T = nameOn(name, Z.cell - 6, 11); assert.ok(T.size >= 9); assert.deepEqual(T.lines, [name], `${o}: ${name} on one line`); } }
});
test('the Build page begins short: what wants the workbench comes with it, and what the fabricator makes once one is made', () => {
  const at = Object.entries(BUILDINGS).map(([id, K]) => ({ id, ...K })), ids = (stands, have = {}) => sections(at, (id) => stands.includes(id) || id === 'fabricator', (K) => have[K.id] || 0).flatMap((q) => q.list.map((K) => K.id));
  assert.deepEqual(ids([]), ['fire', 'trough', 'rack', 'still', 'bench', 'smelter', 'bush', 'sapling']); assert.ok(ids(['bench']).includes('ballista')); assert.equal(ids(['bench'])[0], 'crate'); for (const id of MADE) { assert.ok(!ids(['bench']).includes(id)); assert.ok(ids([], { [id]: 1 }).includes(id)); assert.deepEqual(BUILDINGS[id].of, { [id]: 1 }); const r = RECIPES.find((q) => q.id === id); assert.equal(r.at, 'fabricator'); assert.ok(r.of.iron && r.of.copper); }
});
// (2026-12-27: it hung over the crate at a quarter of the pack's size, its words 4 pixels high on a phone)
test('the crate\'s page fits every screen: names 9 high and whole under every thing there is, slots for a thumb, as wide as the pack\'s own page', () => {
  for (const [W, H] of SCREENS) { const Z = crateOf(W, H), at = `${W}x${H}`; assert.ok(Z.w * Z.k <= W && Z.h * Z.k <= H * 0.97, at + ' is too large'); assert.ok(Math.min(Z.cell - 2, Z.row - 2, Z.head, Z.btn) * Z.k > 37.9, at); assert.ok(9 * Z.k >= 8.9, `${at}: names ${9 * Z.k}`); if (!Z.small && W > 1000) assert.ok(Z.w * Z.k >= W * 0.6, at);
    for (const I of Object.values(ITEMS)) { const T = nameOn(I.name, Z.cell - 2); assert.equal(T.lines.join(' '), I.name); for (const t of T.lines) assert.ok(widthOf(t, T.size) <= Z.cell - 2, `${at}: ${t}`); } }
});
test("a station's page on a phone on its side: before your eyes, all of it on the screen, words 9 high at least, everything pressed for a thumb; and on any other screen as it was, beside you", () => {
  for (const at of ['bench', 'smelter', 'fabricator', 'sawmill']) { const L = rowsFor(at), deep = Math.max(...L.map((q) => Object.keys(takes(q, 1)).length)), says = (room) => Math.max(...L.map((q) => { const T = saysOf(q); return [T.line + '. The saw has no charge', T.fire].filter(Boolean).flatMap((t) => wrap(t, 11, room)).length; })); assert.ok(L.length, at);
    for (const [W, H] of SCREENS) { const Z = stationOf(W, H, L.length, deep, says), is = `${at} ${W}x${H}`; if (H >= 560 || W < H) { assert.equal(Z, null, is); continue; }
      assert.ok(Z.w * Z.k <= W && Z.h * Z.k <= H * 0.971, `${is} is too large: ${Z.w * Z.k}x${Z.h * Z.k}`); assert.ok(9.5 * Z.k >= 9, `${is}: words ${9.5 * Z.k}`); assert.ok(Math.min(Z.cells.s + 4, Z.btn, 42) * Z.k >= 38, is); assert.ok(Z.cells.cols * Z.cells.s + (Z.cells.cols - 1) * Z.cells.gap <= Z.col, is);
      for (const q of L) { const n = Object.keys(q.of).length, no = needsOf(q, takes(q, 1)); assert.ok(n * (Z.u + 34) + 52 + Z.u <= Z.col, `${is}: the figures of ${q.id} go over`); assert.ok(wrap(no, 11, Z.col - 24).length <= 2, `${is}: ${no}`); assert.ok(wrap(wantsOf(q, takes(q, 1)), 11, Z.col).length <= Z.lines, `${is}: ${wantsOf(q, takes(q, 1))}`); } } }
});
// (2026-12-27: opened again, a still whose log was burning stood still until you came near it: only a queue was asked for)
test('a station at work goes on far away too: a queue, or a log on the still\'s fire', () => { assert.equal(going({ q: [['iron', 2, 2]] }), true); assert.equal(going({ w: 6, t: 3 }), true); for (const d of [{}, { q: [] }, { w: 0 }, { out: { iron: 3 } }]) assert.equal(going(d), false, JSON.stringify(d)); });
test('a hand\'s place comes back just as far as the arm lacks', () => {
  const at = (v, b, p) => Math.hypot(...v.map((x, i) => x + b[i] * p)), b = [0, 0, 1], R = 0.5;
  for (const v of [[0.05, -0.3, -0.7], [0, -0.45, -0.4], [0.2, -0.2, -0.6]]) { const p = pulled(v, b, R); assert.ok(p > 0, `${v}: ${p}`); assert.ok(Math.abs(at(v, b, p) - R) < 1e-9); assert.ok(at(v, b, p - 0.02) > R); }
  const near = pulled([0, -0.3, -0.2], b, R); assert.ok(near < 0 && Math.abs(at([0, -0.3, -0.2], b, near) - R) < 1e-9);
  assert.equal(pulled([0, -0.8, -0.3], b, R), 0.3);
});
// (a whole game played through, 2026-12-27: with two bars ready in the smelter your partner still said "Let's look for ore" and led 286 m back to where you had just come from)
test('what melts and what lies ready in a smelter is counted, each metal for itself, when your partner looks at what you have', () => {
  const d = { q: [['iron', 2], ['copper', 1]], out: { iron: 1 } }; assert.equal(inIt(d, 'iron', 'smelter'), 3); assert.equal(inIt(d, 'copper', 'smelter'), 1); assert.equal(inIt({}, 'iron'), 0); assert.equal(inIt(null, 'iron'), 0); assert.equal(inIt({ out: { copper: 4 } }, 'iron'), 0);
  assert.match(readFileSync(new URL('../src/orders.js', import.meta.url), 'utf8'), /iron: has\('iron'\) \+ melts\('iron'\)/);
});
