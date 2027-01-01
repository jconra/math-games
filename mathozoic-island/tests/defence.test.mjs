// What keeps the night off the base (defence.js and its parts): the plain sums of the fire, the lamps' hours, the wire, the lookout and the turret.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFENCE, SIDES, sideOfLab, passed, atDusk } from '../src/rules_defence.js?v=4';
import { BUILDINGS, ELECTRIC, FENCES } from '../src/rules_things.js?v=10';
import { sections, powerFor, pieceOf, askWire, wires, WIRES } from '../src/wiresum.js?v=11';
import { LOOKS, bars } from '../../labs/dino/fence.js?v=7';
import { makeFencing } from '../../labs/dino/fencing.js?v=10';
import { makePlans, eachOf, rankOf, betterOf } from '../src/plans.js?v=11';

const src = (f) => fs.readFileSync(new URL('../src/' + f + '.js', import.meta.url), 'utf8');
// (what a file that draws exports as plain sums, read out of it without three.js)
const take = (f, name, deps = {}) => { const s = src(f), i = s.indexOf(`export const ${name} = `), j = i >= 0 ? s.indexOf('\n', i) : -1, k = s.indexOf(`export function ${name}(`), body = i >= 0 ? s.slice(i + `export const ${name} = `.length, j).replace(/;\s*(\/\/.*)?$/, '') : s.slice(k + 7, s.indexOf('\n', k)); assert.ok(i >= 0 || k >= 0, name); return new Function(...Object.keys(deps), `return (${body})`)(...Object.values(deps)); };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

test('the fire: two logs burn from nine in the evening past eight in the morning, and a log more never passes the most', () => {
  const F = DEFENCE.fire; assert.equal(BUILDINGS.fire.of.wood * F.log, F.laid); assert.ok(21 + F.laid - 24 >= 8); assert.ok(F.laid + F.log <= F.most); assert.ok(BUILDINGS.fire.after === undefined && BUILDINGS.fire.uses === undefined, 'before there is power, and before a workbench');
});
test('one press at the fire does what is needed most: light it, wood when it is low, food when you are hungry, else more wood', () => {
  const doing = take('campfire', 'doing', { F: DEFENCE.fire }); assert.equal(doing({ w: 12, on: 0 }), 'light'); assert.equal(doing({ w: 0, on: 0 }, { wood: 3 }), 'wood'); assert.equal(doing({ w: 0, on: 0 }), 'needs');
  assert.equal(doing({ w: 3, on: 1 }, { wood: 1, food: ['berries', 5] }), 'wood'); assert.equal(doing({ w: 11, on: 1 }, { wood: 1, food: ['berries', 5] }), 'roast'); assert.equal(doing({ w: 11, on: 1 }, { wood: 1, food: ['berries', 5], hungry: false }), 'wood'); assert.equal(doing({ w: 23, on: 1 }, { wood: 9 }), 'burns'); assert.equal(doing({ w: 3, on: 1 }, { food: ['berries', 5] }), 'roast');
});
test('meat goes over the fire before berries, and what is roasted feeds twice as much', () => {
  const ITEMS = { berries: { use: 'food', gives: 5 }, meat: { use: 'food', gives: 20 }, wood: {} }, toRoast = take('campfire', 'toRoast', { ITEMS, F: DEFENCE.fire }), feeds = take('campfire', 'feeds', { ITEMS, F: DEFENCE.fire }), have = (o) => (id) => o[id] || 0;
  assert.deepEqual(toRoast(have({ berries: 9, meat: 2 })), ['meat', 1]); assert.deepEqual(toRoast(have({ berries: 9 })), ['berries', 5]); assert.deepEqual(toRoast(have({ berries: 2 })), ['berries', 2]); assert.equal(toRoast(have({ wood: 4 })), null); assert.equal(feeds('meat', 1), 40); assert.equal(feeds('berries', 5), 50);
});
test('the island\'s clock goes round midnight, and a jump back is no time at all', () => { assert.equal(passed(23.5, 0.5), 1); assert.equal(passed(6, 6), 0); assert.ok(Math.abs(passed(21, 6.4) - 9.4) < 1e-9); assert.equal(passed(6, 5.9), 0); });
test('lamps come on at dusk and stay on through a cloud: on and off are not the same dark', () => { const { on, off } = DEFENCE.dusk; assert.ok(on > off); assert.equal(atDusk(false, 0.3), false); assert.equal(atDusk(true, 0.3), true); assert.equal(atDusk(false, 0.4), true); assert.equal(atDusk(true, 0.1), false); });
test('which side of the lab, as you go out at its door, whatever way the door looks', () => {
  for (const h of [0, 0.7, 2, 3.5, 5]) { const out = [Math.sin(h), Math.cos(h)], lab = { x: 40, z: -7 }, at = (f, r) => ({ x: lab.x + out[0] * f - out[1] * r, z: lab.z + out[1] * f + out[0] * r }); assert.equal(sideOfLab(at(20, 3), lab, out), 'front'); assert.equal(sideOfLab(at(-20, 3), lab, out), 'back'); assert.equal(sideOfLab(at(4, 20), lab, out), 'right'); assert.equal(sideOfLab(at(4, -20), lab, out), 'left'); } for (const k of ['front', 'back', 'left', 'right']) assert.ok(SIDES[k]);
});
test('the alarm says what comes in a few words', () => {
  const whoComes = take('lights', 'whoComes', { SIDES }), h = (name) => ({ name }); assert.equal(whoComes([h('Raptor')], 'back'), 'A raptor behind the lab'); assert.equal(whoComes([h('Raptor'), h('Raptor'), h('Raptor')], 'left'), '3 raptors left of the door'); assert.equal(whoComes([h('Raptor'), h('Tyrannosaurus')], 'front'), '2 hunters in front of the door'); assert.equal(whoComes([h('Tyrannosaurus'), h('Tyrannosaurus')], 'right'), '2 tyrannosaurus right of the door');
});
test('the wire: ten pieces a section, one power each, in the order it was put up', () => {
  const L = Array.from({ length: 23 }, (_, i) => 'f1.' + i), S = sections(L); assert.deepEqual(S.map((s) => s.length), [10, 10, 3]); assert.equal(S[1][0], 'f1.10'); for (const n of [1, 10, 11, 23, 40]) assert.equal(sections(Array(n).fill('x')).length, powerFor(n)); assert.equal(powerFor(40), 4); assert.equal(ELECTRIC, 10); assert.equal(FENCES.electric.copper, 1);
  assert.equal(pieceOf('f1.12a'), 'f1.12'); assert.equal(pieceOf('f1.12'), 'f1.12'); assert.equal(pieceOf(null), '');
});
test('the wires hang on every kind of wall: two on its face, none in the air, and one a hand over its top', () => { for (const [k, L] of Object.entries(LOOKS)) { const [a, b, c] = wires(L.tall); assert.ok(a > 0.3 && b > a + 0.3 && b < L.tall - 0.2 && c > L.tall + 0.1 && c < L.tall + 0.3, k + ' ' + [a, b, c]); } assert.equal(wires(2).length, WIRES); });
test('a question about this very wire at every step, its answer right and among four different ones', () => {
  let r = 7; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647), kinds = new Set(); for (const grade of [0, 10, 20, 30, 40, 50]) for (const n of [1, 2, 7, 10, 14, 34, 60]) for (const have of [1, 5, 18, 70]) for (const wired of [0, 3, 10, 26]) {
    const q = askWire({ n, have, wired }, { grade, rand }); kinds.add(q.id); assert.ok(q.answers.includes(q.right) && new Set(q.answers).size === 4 && q.answers.every((a) => a > 0), JSON.stringify([q.id, q.answers, n, have, wired])); const all = n + wired; assert.equal(q.right, { count: n <= 12 ? n : 10, more: n - have, left: have - n, all, pieces: all, wires: n * WIRES, power: Math.ceil(all / 10), metres: n * 2 * WIRES }[q.id]); if (grade < 30) assert.ok(!['power', 'metres'].includes(q.id)); if (grade === 0) assert.equal(q.id, 'count'); assert.ok(q.help.length && q.help[q.help.length - 1].last); }
  for (const k of ['count', 'more', 'left', 'wires', 'power', 'metres', 'pieces']) assert.ok(kinds.has(k), k);
});
test('an iron fence: two bars of iron a piece, better than stone, seen through, and a wall can be made over into it', () => {
  assert.deepEqual(eachOf('iron'), { id: 'iron', n: FENCES.metal.iron }); assert.equal(FENCES.metal.iron, 2); assert.ok(rankOf('palisade') < rankOf('stone') && rankOf('stone') < rankOf('iron')); assert.equal(rankOf('rails'), -1); assert.equal(betterOf('palisade'), 'stone'); assert.equal(betterOf('stone'), 'stone'); assert.equal(betterOf('iron'), 'iron');
  const run = (look) => ({ look, no: 1, pieces: [] }), one = (look) => bars({ id: 'f1.0', a: [0, 0], b: [2, 0], run: run(look) }, () => 0, 0)[0]; assert.ok(one('palisade').wall && !one('palisade').seen); assert.ok(!one('iron').wall && one('iron').seen);
  const I = makeFencing({ L: { world: 4000 }, saved: null, clearing: { x: 0, z: 0, r: 12.5 }, near: () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, change() {}, swing() {} }) }), P = makePlans({ fence: I.api, lab: null });
  P.click([40, 40]); P.click([48, 40]); P.click([48, 40]); const R = P.runs[0]; for (let i = 0; i < 4; i++) assert.ok(P.build(R, i)); P.choose('iron'); assert.equal(P.better(R, 0, 'iron').length, 4); assert.deepEqual(P.need().left.of, { iron: 8 }); assert.deepEqual(P.build(R, 0).back, { wood: 3 }); assert.equal(R.pieces[0].look, 'iron');
});
test('the lookout is higher than a pointed wall, and its ladder comes out on its boards', () => {
  const K = DEFENCE.lookout; assert.ok(K.floor > 2.54, 'over the points'); const LADDER = take('lookout', 'LADDER', { K }), climbAt = take('lookout', 'climbAt', { K, LADDER, clamp, ss }), onBoards = take('lookout', 'onBoards', { K, LADDER, clamp }); const [z0, y0] = climbAt(0), [z1, y1] = climbAt(1); assert.equal(y0, 0); assert.ok(z0 > K.deep / 2 + 0.5); assert.ok(Math.abs(y1 - K.floor) < 1e-9); assert.deepEqual(onBoards(0, z1).slice(0, 2), [0, z1]);
  let y = -1; for (let k = 0; k <= 1.0001; k += 0.02) { const p = climbAt(k); assert.ok(p[1] >= y); y = p[1]; } assert.equal(onBoards(0, 5)[2], true); assert.equal(onBoards(0.9, 5)[2], false, 'only at the gap'); assert.equal(onBoards(9, 0)[0], K.wide / 2 - 0.34); assert.ok(BUILDINGS.lookout.foot[0] >= K.wide && BUILDINGS.lookout.foot[1] >= K.deep);
});
test('the turret pushes what is in front of its horn and near enough, and nothing beside or behind it', () => {
  const inFront = take('turret', 'inFront', { K: DEFENCE.turret, wrap: (a) => Math.atan2(Math.sin(a), Math.cos(a)) }), H = [{ id: 1, x: 0, z: 10 }, { id: 2, x: 10, z: 0 }, { id: 3, x: 0, z: -10 }, { id: 4, x: 1, z: 60 }, { id: 5, x: 3, z: 10, len: 2 }]; assert.deepEqual(inFront(H, { x: 0, z: 0 }, 0).map((h) => h.id), [1, 5]); assert.deepEqual(inFront(H, { x: 0, z: 0 }, Math.PI / 2).map((h) => h.id), [2]);
});
test('what you see of it is not over the wall it stands behind: hunters stop outside the lamp\'s pools and the fire\'s light', () => { const F = DEFENCE.flood; for (const [z, r] of F.pools) assert.ok(z + r <= F.light.reach); assert.ok(DEFENCE.fire.keeps < DEFENCE.fire.light.reach); assert.ok(F.tall > 2.54 + 1.5); });
test('it is one of the systems, and everything it builds has a row of its own', () => { assert.match(src('systems'), /\['defence', \(\) => import\('\.\/defence\.js/); for (const k of ['fire', 'floodlight', 'alarm', 'lookout', 'turret']) assert.ok(BUILDINGS[k], k); });
