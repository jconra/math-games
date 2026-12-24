// What the conference room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, kept, sideOf } from '../plan.js';
import { building } from '../building.js';
const S = PLAN.sphere;

test('the ball goes through the conference table and a chair or two; the rest was left behind', () => {
  const conf = building().rooms.find((r) => r.id === 'conf').pieces, side = (p, w, d, h) => sideOf(S, p.cell[0] - w, 0, p.cell[1] - d, p.cell[0] + w, h, p.cell[1] + d);
  // (the table's end stands well inside the ball, its other end well outside)
  const ends = conf.filter((p) => p.piece === 'table').map((p) => p.cell[1]), near = Math.max(...ends) + 0.95, far = Math.min(...ends) - 0.95; assert.ok(kept(S, 0.45, 0.75, near - 0.6) && !kept(S, 0, 0.75, far + 3), `from ${near} to ${far}`);
  const tables = conf.filter((p) => p.piece === 'table').map((p) => side(p, 0.4, 0.95, 0.75)); assert.ok(tables.filter((q) => q === 0).length === 2 && tables.filter((q) => q === -1).length === 4, tables.join());
  const chairs = conf.filter((p) => p.piece === 'chair' && p.variant === 'desk').map((p) => side(p, 0.25, 0.25, 0.9)); assert.equal(chairs.filter((q) => q === 0).length, 2, chairs.join()); assert.ok(chairs.filter((q) => q === -1).length >= 6);
});
