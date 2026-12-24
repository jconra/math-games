// What the conference room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, kept, sideOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf } from '../stands.js';
import { LETTERS } from '../rooms/conf.js';
const S = PLAN.sphere, conf = building().rooms.find((r) => r.id === 'conf').pieces, of = (piece) => conf.filter((p) => p.piece === piece), side = (p) => { const b = boxOf(p); return sideOf(S, b[0], b[4], b[2], b[1], b[5], b[3]); };

test('the ball goes through the conference table and a chair or two; the rest was left behind', () => {
  // (the table's end stands well inside the ball, its other end well outside)
  assert.equal(of('confTable').length, 1); const b = boxOf(of('confTable')[0]); assert.ok(kept(S, 0.45, 0.75, b[3] - 0.6) && !kept(S, 0, 0.75, b[2] + 3), `from ${b[3]} to ${b[2]}`);
  const chairs = of('confChair').map(side); assert.equal(chairs.filter((q) => q === 0).length, 2, chairs.join()); assert.ok(chairs.filter((q) => q === -1).length >= 6, chairs.join());
});
test('a meeting room: a table laid for a meeting, coffee, bags, coats; nothing from a bench or a workshop', () => {
  const v = (piece) => of(piece).map((p) => p.variant.split(' ')[0]);
  assert.deepEqual(conf.filter((p) => /^(cabinet|planter|labBench|labShelf|table)$/.test(p.piece) || (p.piece === 'chair' && p.variant === 'desk') || /^(microscope|tubes|solder|scope|meter|supply)/.test(p.variant || '')).map((p) => p.piece + ':' + p.variant), []);
  for (const k of ['papers', 'glass', 'jug']) assert.ok(v('confThing').includes(k), k); assert.ok(v('labThing').filter((k) => k === 'mug').length >= 3 && v('labThing').includes('tablet'));
  assert.ok(v('confCoffee').includes('maker') && v('confCoffee').includes('cups') && v('confBag').length >= 1 && v('confPlant').length >= 1); assert.ok(v('confChair').filter((k) => k !== 'plain').length >= 2, 'jackets on chair backs');
  assert.equal(of('confBoard').length, 1); assert.equal(of('labScreen').length, 1, 'one screen, one thing on it');
});
test('every letter written on the whiteboard can be drawn', () => {
  for (const [c, runs] of Object.entries(LETTERS)) for (const r of runs.split(' ')) assert.ok(/^\d{4,}$/.test(r) && r.length % 2 === 0, c + ': ' + r);
  const src = readFileSync(new URL('../rooms/conf.js', import.meta.url), 'utf8'), said = [...src.matchAll(/letters\('([^']+)'/g)].map((m) => m[1]).join('') + 'TEST 41 1 CHARGE 2 COOL TO 4 K 3 FIELD UP 4 OPEN 5 HOLD 10 S 6 CLOSE'; for (const c of said.toUpperCase()) assert.ok(c === ' ' || LETTERS[c], 'no letter ' + c);
});
