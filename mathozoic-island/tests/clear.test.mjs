// The ground cleared for the camp (src/clear.js, labs/dino/gather.js, island.js `clear`): node --test mathozoic-island/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStore, DAYS } from '../../labs/dino/gather.js';
import { blowsFor, stemsAt } from '../src/clear.js';
import { RECIPES, GOODS } from '../src/rules_things.js';
import { MACHETE, STAB, WEAPONS } from '../src/rules_weapons.js';
import { toolFor, swingsWith } from '../src/reach.js';
import '../src/goods.js';

test('a stump dug out never grows again, and is so in the next load; one left alone does', () => {
  const S = makeStore({ land: 'a' }); S.fell(3); S.fell(4); S.grub(3); assert.equal(S.age(3), -1); assert.ok(S.gone.has(3)); S.tick(DAYS.grown / 2);
  const T = makeStore({ land: 'a', saved: JSON.parse(JSON.stringify(S.saved())) }); assert.ok(!T.refused); assert.ok(T.gone.has(3)); assert.ok(!T.trees.has(3)); assert.ok(T.age(4) > 0); assert.ok(!T.gone.has(4)); T.tick(DAYS.grown * 3); assert.deepEqual(T.saved().gone, [3]);
  assert.equal(makeStore({ land: 'b', saved: S.saved() }).gone.size, 0);
});
test('ground that was cut stays cut; the same place cut twice is kept once; and a save nobody cleared anything in is as it always was', () => {
  const S = makeStore({ land: 'a' }); assert.ok(!('cut' in S.saved()) && !('gone' in S.saved())); S.mow(10.04, -3, 1.05); S.mow(10.05, -3.02, 1.05); S.mow(12, -3, 1.05); assert.equal(S.cut.length, 2);
  const T = makeStore({ land: 'a', saved: JSON.parse(JSON.stringify(S.saved())) }); assert.deepEqual(T.cut, S.cut); assert.equal(makeStore({ land: 'a', saved: { ...S.saved(), cut: [1, null, 2, 'x'] } }).cut.length, 0);
});
test('a stump takes an axe and a few blows, half of them with an iron one', () => {
  assert.equal(toolFor({ kind: 'site', tool: 'axe' }), 'axe'); assert.equal(toolFor({ kind: 'site' }), 'pick'); assert.equal(blowsFor(0.1), 3); assert.equal(blowsFor(2), 6); assert.ok(blowsFor(0.4) > 3 && blowsFor(0.4) < 6); assert.equal(swingsWith(6, 'ironaxe'), 3); assert.equal(swingsWith(6, 'axe'), 6);
});
test('the machete meets clumps of stems, and no tree that gives wood, no young one, and none out of its reach', () => {
  const t = (id, x, o = {}) => ({ id, x, z: 0, r: 0.3, wood: false, ...o }); assert.deepEqual(stemsAt([t('t1', 0.5), t('t2', 0.5, { wood: true }), t('t3', 0.5, { young: true }), t('t4', 2), t(null, 0), t('u7', 0)], 0, 0).map((q) => q.id), ['t1']);
});
test('it is made at the workbench of one iron bar, and hurts more than a stab of the spear, and less than a cartridge', () => {
  const r = RECIPES.find((q) => q.id === 'machete'); assert.equal(r.at, 'bench'); assert.deepEqual(r.of, { iron: 1, stick: 1, rope: 1 }); assert.ok(GOODS.machete.one); assert.ok(MACHETE.harm > STAB.harm && MACHETE.harm < WEAPONS.rifle.harm); assert.ok(MACHETE.long < STAB.long);
});
