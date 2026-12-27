// The save: out and in again, an older build's opened, a broken one never in the way, and when it saves (src/save.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { RULES } from '../src/rules.js';
import { openSave, tidy, makeSaver, KEY } from '../src/save.js';

const shelf = (full = false) => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const on = (s) => { globalThis.localStorage = s; return s; }, quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
const mine = () => ({ inv: [['axe', 1], ['wood', 6], ['berries', 31]], hand: 'axe', left: null, vital: { health: 100, drink: 41.5, food: 22.25 }, at: { x: 512.5, y: 14.2, z: -301, heading: 1.2, yaw: -2, own: true }, place: 0, day: 3, hour: 21.75, math: false, scare: 'adventure', more: { tame: { a: [1, 2] }, later: 7 }, door: true, lying: [{ id: 'stone', n: 4, x: 510, z: -299, turn: 1 }], begun: [{ id: 't3514', swings: 4, chops: 12, done: 1, b: 0.4, side: -1.2 }, { id: 'r1616', swings: null, chops: null, done: 2, b: 2, side: 1 }], world: { v: 1, trees: [[17, 0.4]], bushes: { b3: 9.5 } } });

test('what is saved comes back as it was, the island\'s own part untouched', () => {
  on(shelf()); const A = openSave({ rules: RULES, you: 'woman' }); assert.equal(A.island, null); assert.ok(A.player.id, 'someone to play as, though nothing is saved yet'); assert.equal(localStorage.m.size, 0); assert.equal(A.write(mine()), true);
  const B = openSave({ rules: RULES }); assert.deepEqual(B.island, { ...mine(), v: 1 }); assert.equal(B.you, 'woman'); assert.equal(B.player.id, A.player.id);
});
test('saving again keeps one player, not a new one each time; ?new is another player beside them, with math of their own (tests/players.test.mjs has the rest of it)', () => {
  const s = on(shelf()), A = openSave({ rules: RULES }); A.write(mine()); A.player.levels = { tree: { x: 0, d: 3 } }; A.player.skill = { a: 1 }; A.player.start = 'medium'; A.write({ ...mine(), day: 4 });
  assert.equal(JSON.parse(s.m.get(KEY)).riders.length, 1); const N = openSave({ rules: RULES, fresh: true }); assert.equal(N.island, null); N.write({ ...mine(), day: 1 }); assert.equal(JSON.parse(s.m.get(KEY)).riders.length, 2); assert.equal(N.player.levels, undefined);
  const B = openSave({ rules: RULES, id: A.player.id }); assert.equal(B.island.day, 4); assert.deepEqual(B.player.levels, { tree: { x: 0, d: 3 } }); assert.deepEqual(B.player.skill, { a: 1 }); assert.equal(B.player.start, 'medium');
});
test('an older build\'s save opens: what it did not have is filled in, and it keeps what this one does not know', () => {
  const old = tidy({ inv: { 0: 'x' }, at: { x: 1, y: 2, z: 3 }, hour: 5, camp: { fires: 2 } }, RULES); assert.deepEqual(old.inv, RULES.start); assert.deepEqual(old.vital, RULES.numbers); assert.equal(old.day, 1); assert.equal(old.math, true); assert.equal(old.hand, null); assert.deepEqual(old.lying, []); assert.equal(old.world, null); assert.equal(old.at.yaw, 0); assert.deepEqual(old.camp, { fires: 2 }); assert.equal(old.v, 1);
  assert.equal(tidy({ v: 7, at: { x: 1, y: 2, z: 3 } }, RULES).v, 7, 'a newer build\'s stays newer');
});
test('nonsense in it is put right: numbers out of bounds, things nobody knows, a tool in hand that is not there', () => {
  const t = tidy({ inv: [['wood', 3], ['laser', 2], ['wood', 2.7], ['stone', -4], ['constructor', 1], null, ['berries', '9']], hand: 'spear', vital: { food: 900, drink: NaN, health: -3 }, at: { x: 0, y: 0, z: 0, heading: 'n' }, hour: 25, day: 0, lying: [{ id: 'wood', n: 2, x: 1, z: 2 }, { id: 'wood', n: 2 }, 4] }, RULES);
  assert.deepEqual(t.inv, [['wood', 5]]); assert.equal(t.hand, null); assert.deepEqual(t.vital, { health: 0, drink: 100, food: 100 }); assert.equal(t.hour, 0); assert.equal(t.day, 1); assert.deepEqual(t.lying, [{ id: 'wood', n: 2, x: 1, z: 2, turn: 0 }]); assert.equal(tidy({ inv: [['axe', 1]], hand: 'axe', at: { x: 0, y: 0, z: 0 } }, RULES).hand, 'axe');
});
test('a torch in the left hand is in it again beside the axe; one that is not in the bag, or a thing that is no left hand\'s, is not', () => {
  const at = { x: 1, y: 2, z: 3 }, inv = [['axe', 1], ['torch', 1]], of = (o) => { const t = tidy({ at, inv, hand: 'axe', ...o }, RULES); return [t.hand, t.left]; };
  assert.deepEqual(of({ left: 'torch' }), ['axe', 'torch']); assert.deepEqual(of({}), ['axe', null]); assert.deepEqual(of({ left: 'axe' }), ['axe', null]); assert.deepEqual(of({ left: 'nonsense' }), ['axe', null]); assert.deepEqual(of({ inv: [['axe', 1]], left: 'torch' }), ['axe', null]);
});
test('a tree you had begun is kept with its answered question and its blows; nonsense about one is left out or put right', () => {
  const at = { x: 1, y: 2, z: 3 }, of = (begun) => tidy({ at, begun }, RULES).begun; assert.deepEqual(of(undefined), []); assert.deepEqual(of('x'), []); assert.deepEqual(of([null, 4, { id: 7 }, { id: '__proto__' }, { done: 2 }]), []);
  assert.deepEqual(of([{ id: 't5', swings: 4, chops: 12, done: 9, b: 'n' }]), [{ id: 't5', swings: 4, chops: 12, done: 3, b: null, side: null }], 'never all its blows: the last one is yours to give'); assert.deepEqual(of([{ id: 't5', done: -2 }]), [{ id: 't5', swings: null, chops: null, done: 0, b: null, side: null }]);
});
test('a save that can\'t be read never stops the game: a new one begins, and the old is put by', () => quiet(() => {
  const s = on(shelf()); s.setItem(KEY, '{"version":1,"riders":[{'); let B = openSave({ rules: RULES }); assert.equal(B.island, null); assert.ok(s.m.get(KEY + '.broken')); assert.equal(B.write(mine()), true); assert.ok(openSave({ rules: RULES }).island);
  for (const bad of ['7', 'null', '[]', '{"riders":[null,3,"x"]}', '{"riders":[{"island":5}]}', '{"riders":[{"island":{"at":{"x":null}}}]}']) { s.setItem(KEY, bad); B = openSave({ rules: RULES }); assert.equal(B.island, null, bad); assert.equal(B.write(mine()), true, bad); }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } }); B = openSave({ rules: RULES }); assert.equal(B.island, null); assert.equal(B.write(mine()), false); delete globalThis.localStorage; B = openSave({ rules: RULES }); assert.equal(B.island, null); assert.ok(B.player);
  on(shelf(true)); B = openSave({ rules: RULES }); assert.equal(B.write(mine()), false); assert.equal(B.works, false);
}));
test('what can\'t be gone back to is kept beside, not thrown away', () => {
  const s = on(shelf()); s.setItem(KEY, JSON.stringify({ riders: [{ id: 'r1', island: { inv: [['wood', 9]] } }] })); const B = openSave({ rules: RULES }); assert.equal(B.island, null); B.write(mine()); assert.deepEqual(JSON.parse(s.m.get(KEY)).riders[0].islandBroken, { inv: [['wood', 9]] });
});
test('it saves a little after a change, once for many; now and then as you walk; and as the page is left', () => {
  const at = []; let t = 0; const S = makeSaver({ save: () => { at.push(+t.toFixed(1)); return true; }, times: { after: 2, walking: 30, say: 180 } }), run = (secs, moved = false) => { for (let i = 0; i < secs * 10; i++) { t += 0.1; S.tick(0.1, moved); } };
  S.touch(); run(5); assert.deepEqual(at, [], 'not before you are out'); S.start(); run(5); assert.equal(at.length, 1); for (let i = 0; i < 10; i++) { S.touch(); run(0.1); } run(5); assert.equal(at.length, 2); run(100); assert.equal(at.length, 2, 'standing still'); run(61, true); assert.ok(at.length >= 4 && at.length <= 5); const n = at.length; S.now(); assert.equal(at.length, n + 1);
});
test('it says so the first time, then now and then; and once if the browser keeps nothing', () => {
  const said = []; let ok = true; const make = () => makeSaver({ save: () => ok, times: { after: 2, walking: 30, say: 180 }, say: (k) => said.push(k) }), run = (S, secs) => { for (let i = 0; i < secs * 10; i++) { if (i % 50 === 0) S.touch(); S.tick(0.1, true); } };
  let S = make(); S.start(); run(S, 170); assert.deepEqual(said, [true]); run(S, 60); assert.equal(said.length, 2); said.length = 0; S = make(); S.start(true); run(S, 100); assert.deepEqual(said, [], 'gone on with: not at once'); ok = false; S = make(); S.start(); run(S, 400); assert.deepEqual(said, [false]);
});
