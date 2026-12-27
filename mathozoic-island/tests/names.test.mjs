// Names in the view from above (src/names.js): never on the yard you build in, never on one another, each beside its own place.
import test from 'node:test'; import assert from 'node:assert/strict';
import { aside, edgeOf, onYard } from '../src/names.js?v=1';
const YARD = [[-100, -70], [100, -70], [110, 60], [-90, 70]], ROOM = { left: -634, right: 350, top: 354, foot: -354 }, item = (from, w = 32, up = 40) => ({ at: [from[0], from[1] + up], from, w, h: 15 });
test('the names of a small yard lie outside it, clear of one another, with a line no longer than it has to be', () => {
  const put = [], spots = [[0, -10], [-30, -25], [105, 0], [0, 66], [20, 10]]; for (const s of spots) { const q = item(s), p = aside(q, [YARD], ROOM, put, 190); assert.ok(p && p[2] === onYard(YARD, q.at[0], q.at[1], q.w + 4, q.h + 4), 'a line to ' + s); assert.ok(!onYard(YARD, p[0], p[1], q.w, q.h), 'on the yard: ' + p); assert.ok(put.every((o) => Math.abs(o[0] - p[0]) >= o[2] + q.w || Math.abs(o[1] - p[1]) >= o[3] + q.h), 'on another'); assert.ok(Math.hypot(p[0] - s[0], p[1] - s[1]) < 230); put.push([p[0], p[1], q.w, q.h]); }
  const gate = aside(item([105, 0]), [YARD], ROOM, [], 190); assert.ok(gate[0] > 105 && gate[0] < 180, 'the gate\'s is right beside it: ' + gate);
});
test('a name that lies on no yard stays where it is; on another it moves a line up or down; in a yard that fills the picture it stays by its place', () => {
  assert.deepEqual(aside(item([300, 200]), [YARD], ROOM, [], 190), [300, 240, false]); assert.deepEqual(aside(item([300, 200]), [YARD], ROOM, [[300, 240, 32, 15]], 190), [300, 270, false]);
  const BIG = [[-600, -340], [340, -340], [340, 340], [-600, 340]]; assert.deepEqual(aside(item([-100, 0]), [BIG], ROOM, [], 190), [-100, 40, false]); assert.equal(aside(item([0, 0]), [], ROOM, [0, 30, -30, 60, -60, 90].map((d) => [0, 40 + d, 32, 15]), 190), null);
  const pen = aside(item([0, -10]), [BIG, YARD], ROOM, [], 190); assert.ok(pen[2] && !onYard(YARD, pen[0], pen[1], 32, 15), 'a pen inside a great ring is still kept clear'); const phone = { left: -194, right: 194, top: 424, foot: -120 }, p = aside(item([0, 100], 45), [YARD.map(([x, y]) => [x, y + 100])], phone, [], 150); assert.ok(p[0] - 45 > phone.left && p[0] + 45 < phone.right && p[2]);
});
test('with its own place taken it goes round the yard\'s far names, never back onto the yard', () => { const q = { at: [0, 111], from: [0, 66], w: 40, h: 15 }, put = [[0, 105, 32, 15], [0, 137, 32, 15], [94, 199, 84, 15]], p = aside(q, [YARD], ROOM, put, 190); assert.ok(p && !onYard(YARD, p[0], p[1], q.w, q.h), String(p)); });
test('the line ends at the name\'s edge, on the side of its place', () => { assert.deepEqual(edgeOf([100, 0], 30, 10, [0, 0]), [-30, 0]); assert.deepEqual(edgeOf([0, 50], 30, 10, [0, 0]), [0, -10]); const [x, y] = edgeOf([60, 60], 30, 10, [0, 0]); assert.ok(Math.abs(x + 10) < 1e-9 && Math.abs(y + 10) < 1e-9); });
