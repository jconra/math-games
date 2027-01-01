// The garden's own questions and numbers (farmsum.js, rules_farm.js): node --test mathozoic-island/tests/farm.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askPlanting, shapeOf, pour, plantOne } from '../src/farmsum.js';
import { FARM } from '../src/rules_farm.js';
import { BUILDINGS, GOODS, FROM } from '../src/rules_things.js';
import { ITEMS } from '../src/goods.js?v=12';
import { berriesOf, axeAt, restOf } from '../src/reach.js';
import { DAYS, SOWN, treeId } from '../../labs/dino/gather.js';
import { BUSH } from '../../labs/dino/planted.js';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), each = BUILDINGS.bush.of;
const grid = (r, c, step = FARM.row) => Array.from({ length: r * c }, (_, i) => [10 + (i % c) * step, 20 + Math.floor(i / c) * step]);
test('whole rows are seen as rows, whichever way they run; anything else is not', () => {
  assert.deepEqual(shapeOf(grid(3, 4), FARM.row), { rows: 3, cols: 4 }); assert.deepEqual(shapeOf(grid(4, 3), FARM.row), { rows: 3, cols: 4 }); assert.deepEqual(shapeOf(grid(1, 5), FARM.row), { rows: 0, cols: 0 });
  assert.deepEqual(shapeOf(grid(3, 4).slice(1), FARM.row), { rows: 0, cols: 0 }); assert.deepEqual(shapeOf([[0, 0], [1.6, 0], [0, 1.6], [3.2, 3.2]], FARM.row), { rows: 0, cols: 0 }); assert.deepEqual(shapeOf(grid(2, 2).map(([x, z]) => [x + 0.02, z - 0.02]), FARM.row), { rows: 2, cols: 2 });
});
test('every question, at every step and for every planting: four different answers, the right one among them, right by the numbers given, and help that never says it', () => {
  const kinds = new Set(); let asked = 0;
  for (const what of ['bush', 'tree']) for (const grade of [0, 10, 20, 30, 40, 50]) for (let n = 1; n <= 20; n++) for (const have of [n * 10, n * 10 + 4, n * 10 + 37]) for (const eats of [null, { name: 'Clover', day: 130 }]) {
    const s = n % 4 === 0 ? { rows: 4, cols: n / 4 } : { rows: 0, cols: 0 }, shape = s.rows ? { rows: Math.min(s.rows, s.cols), cols: Math.max(s.rows, s.cols) } : s, Q = askPlanting({ what, n, ...shape, each, have, gives: FARM.gives[what], eats }, { grade, rand: seeded(n * 31 + grade + have) }); kinds.add(Q.sum); asked++;
    assert.equal(Q.answers.length, 4, Q.text); assert.equal(new Set(Q.answers).size, 4); assert.ok(Q.answers.includes(Q.right)); assert.ok(Q.answers.every((v) => Number.isInteger(v) && v > 0), Q.text + Q.answers); assert.equal(Q.whys[Q.answers.indexOf(Q.right)], null); assert.ok(Q.lines.every((l) => l.length <= 64), Q.lines.join('|'));
    const want = { seeds: 10, count: n, left: have - n * 10, less: have - n * 10, tens: n * 10, rows: n, most: Math.floor(have / 10), bears: n * FARM.gives[what], feed: Math.ceil(130 / FARM.gives.bush) }[Q.sum]; assert.equal(Q.right, want, Q.text);
    const last = Q.help[Q.help.length - 1]; assert.ok(last.last && /\?/.test(last.sum), Q.sum); assert.ok(!new RegExp('\\b' + Q.right + '\\b').test(last.sum.replace(/^1, 2, 3/, '').replace(/^.*?[−+×÷].*?(?==|→)/, '')), Q.sum + ': ' + last.sum); assert.doesNotMatch(Q.text, /undefined|NaN/);
  }
  assert.ok(asked > 900); assert.deepEqual([...kinds].sort(), ['bears', 'count', 'feed', 'left', 'less', 'most', 'rows', 'seeds', 'tens']);
});
test('the garden is worth it: a bush gives back what it took in its first day, more than a wild one, and the island and the table agree on how long it takes', () => {
  for (const h of BUSH.tall) assert.ok(FARM.gives.bush > berriesOf(h)); assert.ok(FARM.gives.bush > BUILDINGS.bush.of.berries); assert.equal(FARM.minutes * (DAYS.bush + DAYS.berries), 60); assert.ok(FARM.row > BUILDINGS.bush.foot[0], 'bushes in a row do not stand in one another');
  assert.ok(GOODS.fig && FROM.fig && ITEMS.fig.use === 'food' && ITEMS.fig.gives > ITEMS.berries.gives);
});

test('the trough takes all you have up to what it holds and never more, and it holds what the island draws in it', () => {
  assert.equal(pour(24, 0), 24); assert.equal(pour(200, 0), FARM.trough); assert.equal(pour(24, FARM.trough - 5), 5); assert.equal(pour(24, FARM.trough), 0); assert.equal(pour(24, FARM.trough + 9), 0); assert.equal(pour(0, 10), 0); assert.equal(pour(3.7, 0), 3);
  const drawn = /BERRY = \{[^}]*trough: (\d+)/.exec(readFileSync(new URL('../../labs/dino/tamework.js', import.meta.url), 'utf8')); assert.equal(+drawn[1], FARM.trough);
});
test('a bush is in the ground and its berries out of the pack in one step, or neither: walking off or shutting the page in the middle costs nothing', () => {
  const page = (berries, room) => { const W = { berries, planted: [] }; W.press = () => plantOne({ put: () => (room ? (W.planted.push('b1'), 'b1') : null), spend: () => (W.berries >= each.berries ? ((W.berries -= each.berries), ['pack']) : null), undo: (id) => W.planted.splice(W.planted.indexOf(id), 1) }); return W; };
  const ok = page(24, true); assert.deepEqual(ok.press(), { id: 'b1', from: ['pack'] }); assert.equal(ok.berries, 14); assert.equal(ok.planted.length, 1); const full = page(24, false); assert.equal(full.press(), null); assert.equal(full.berries, 24, 'no room for a plant, and it is paid for'); const poor = page(4, true); assert.equal(poor.press(), null); assert.equal(poor.planted.length, 0, 'a bush for nothing');
});
test('no axe is put to a tree you planted, grown or young; to a wild one it is', () => { assert.equal(axeAt({ id: treeId(812), wood: true }), true); assert.equal(axeAt({ id: treeId(812), wood: false }), false); for (const n of [0, 7]) assert.equal(axeAt({ id: treeId(SOWN + n), wood: true }), false); });
test('a bush picked with little room in the pack: what does not fit lies between you and it, none is lost; a tree keeps its own', () => {
  const me = { x: 10, z: 20 }, bush = { bush: true, places: [[11, 1, 20], [11.4, 1, 20.3]] }; for (const room of [0, 4, 23]) { const left = FARM.gives.bush - room, r = restOf(bush, left, me); assert.equal(room + r.n, FARM.gives.bush); assert.ok(r.x > me.x && r.x < 11 && r.z === 20); } assert.equal(restOf(bush, 0, me), null); assert.equal(restOf({ bush: false, places: bush.places }, 5, me), null);
});
