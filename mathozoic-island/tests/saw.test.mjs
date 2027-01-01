// The lab's circular saw: found, its battery, its charger (src/saw.js): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, RECIPES, MADE } from '../src/rules_things.js';
import { STATIONS } from '../src/rules_stations.js';
import { next } from '../src/next.js';
import { cuts, filled, whyNot } from '../src/sawleft.js';

test('the saw is found, never made; its charger is made at the fabricator', () => { assert.ok(!RECIPES.some((r) => r.id === 'circsaw')); assert.ok(MADE.includes('charger')); assert.equal(RECIPES.find((r) => r.id === 'charger').at, 'fabricator'); });
test('a lookout wants it, and so do the boards a crate is made of; whatever leads to power and so to the charger never does, so that an empty battery shuts nobody in', () => {
  assert.ok(BUILDINGS.lookout.saw); assert.ok(BUILDINGS.crate.of.board && !BUILDINGS.crate.of.wood); assert.equal(BUILDINGS.crate.after, 'bench'); for (const id of ['bench', 'crank', 'wheel', 'smelter', 'goodwheel', 'solar', 'charger', 'fire', 'still']) assert.ok(!BUILDINGS[id].saw, id);
});
test('a full battery is good for a few things; the charger fills it and never over', () => { assert.ok(STATIONS.saw.holds >= 8); assert.equal(filled(0, STATIONS.saw.secs), 1); assert.equal(filled(STATIONS.saw.holds - 0.1, 99), STATIONS.saw.holds); assert.equal(cuts(0.9), 0); assert.equal(cuts(3), 3); });
test('what stands in the way is said in the order you can do something about it', () => {
  const ok = { got: true, here: true, inIt: false, left: 5 }; assert.equal(whyNot(ok), null); assert.match(whyNot({ ...ok, got: false, here: false }), /from the lab/); assert.match(whyNot({ ...ok, here: false, inIt: true }), /charger/); assert.match(whyNot({ ...ok, here: false }), /needs the saw$/); assert.match(whyNot({ ...ok, left: 0.5 }), /empty/);
});
test('your partner speaks of it before the crate, once the workbench stands, and not in a game that has a crate already', () => { const f = { axe: true, wood: 9, trees: true, bench: true, hour: 10, drink: 90, food: 90, far: 0 }; assert.equal(next({ ...f, saw: false }).id, 'saw'); assert.equal(next({ ...f, saw: true }).id, 'crate'); assert.equal(next({ ...f, bench: false }).id, 'bench'); assert.notEqual(next({ ...f, saw: false, crate: true }).id, 'saw'); });
