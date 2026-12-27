// EVERY QUESTION THE GAME CAN ASK, dealt by the very modules that ask them, with numbers as they come in play: asked() -> [{ where, grade, q }]. For tests/counted.test.mjs; and
//   node mathozoic-island/tests/allasked.mjs        prints the table: who asks, at which step, which question, what it counts as, and one of them in words
import { askBuild, askBatch } from '../src/stationsum.js'; import { BUILDINGS, RECIPES, LAB } from '../src/rules_things.js'; import { ask as askFence, leftOf } from '../src/fencesum.js'; import { makePlans } from '../src/plans.js'; import { makeFencing } from '../../labs/dino/fencing.js';
import { ask as askPower, makeBudget } from '../src/powersum.js'; import * as HOME from '../src/homesum.js'; import { askEgg, askBaby } from '../src/eggsum.js'; import { askPlanting } from '../src/farmsum.js'; import { askTake } from '../src/minersum.js'; import { askWire } from '../src/wiresum.js';
import { askTrips, wanted } from '../src/ordersum.js'; import { ORDERS } from '../src/rules_orders.js'; import { ask as askAim } from '../src/aimsum.js'; import { ask as askFish } from '../src/fishsum.js'; import { makeSum } from '../src/makesum.js'; import { SETS } from '../../labs/holo-ui/recipes.js'; import { factsOf, ask as askFeed } from '../../labs/dino/feedsum.js';
import { KINDS, PLACE_OF, make } from '../../mathwood-valley/src/math/gathering.js'; import { mathOf } from '../src/counted.js';

export const GRADES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60];
const some = (n, f) => Array.from({ length: n }, (_, i) => f(i)), seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const isle = () => makeFencing({ L: { world: 4000 }, saved: null, clearing: { x: 200, z: 200, r: 12.5 }, near: () => ({ trunks: [], boulders: [], pieces: [], fallen: [], stumps: [] }), heightAt: () => 5, waterDepthAt: () => 0, post() {}, draw: async () => ({ recs: new Map(), stand() {}, fall() {}, swing() {}, change() {}, setFine() {}, setFull() {} }) }).api;
const fence = (points, closed, look) => { const P = makePlans({ fence: isle(), lab: { x: 200, z: 200, r: 12.5, door: [200, 217] } }); P.choose(look); for (const p of points) P.click(p); if (closed) P.click(points[0]); return P.runs[0]; };
const FENCES = [[[[0, 0], [12, 0], [12, 8], [0, 8]], true], [[[0, 0], [10, 0]], false], [[[0, 0], [7.3, 1.1], [9.4, 8.2]], true], [[[0, 0], [20, 0], [20, 14], [6, 18], [0, 14]], true]];
const board = (makes, on) => { const B = makeBudget(); for (const [k, n] of Object.entries(makes)) B.makes(k, { name: { wheel: 'Water wheel', solar: 'Solar panel', crank: 'Hand crank' }[k.replace(/\d/, '')], kind: k.replace(/\d/, ''), makes: n }); for (const [k, v] of Object.entries(LAB)) B.uses(k, { name: v.name, uses: v.uses }); for (const id of on) B.want(id, true); return B; };
const BOARDS = [[{ crank: 1 }, []], [{ wheel: 4 }, []], [{ wheel: 4, wheel2: 4 }, ['lamps']], [{ wheel: 4, wheel2: 4, solar: 2 }, ['lamps', 'fabricator']], [{ wheel: 4, wheel2: 4, wheel3: 4, wheel4: 4, solar: 2, solar2: 2 }, ['lamps', 'fabricator']]];
const EATERS = [{ name: 'Gallimimus', kg: 200, day: 9, wants: 14 }, { name: 'Triceratops', kg: 6800, day: 76, wants: 60 }, { name: 'Ankylosaurus', kg: 5480, day: 66, wants: 546 }];

export function asked() {
  const out = [], put = (where, grade, q) => { if (q) out.push({ where, grade, q }); }, rand = seeded();
  for (const kind of KINDS) for (const L of PLACE_OF[kind].levels) for (let i = 0; i < 4; i++) put(kind === 'berries' ? 'berry bush' : kind, L.grade, make(kind, L.gen.step, { rand }));
  for (const grade of GRADES) {
    for (const set of Object.keys(SETS)) for (const id of Object.keys(SETS[set].of)) for (let i = 0; i < 3; i++) put('making by hand', grade, makeSum({ grade: () => grade, rand }).q(set, id));
    for (const [pts, closed] of FENCES) for (const look of ['palisade', 'stone', 'iron']) { const R = fence(pts, closed, look); for (let i = 0; i < 8; i++) { const q = askFence(R, { grade, rand, wood: 12, n: leftOf(R)[0].ns[0] }); if (!q) break; put('fence', grade, q); (R.asked ||= []).push(q.key); } }
    for (const h of [0, 2, 9, 14, 40]) { for (const b of Object.values(BUILDINGS)) if (b.of) put('a building', grade, askBuild({ name: b.name, of: b.of, have: () => h }, { grade, rand })); for (const r of RECIPES) for (const n of [1, 2, 3, 6, 10, 24, 45]) put('a station', grade, askBatch({ ...r, n, have: () => h }, { grade, rand })); }
    for (const [makes, on] of BOARDS) for (const id of Object.keys(LAB)) { const B = board(makes, on), seen = new Set(); if (B.why(id) != null) continue; for (let q; (q = askPower(B, id, { grade, seen, rand }));) put('power', grade, q); }
    for (const [have, need] of [[14, 20], [1, 20], [26, 20], [20, 20], [50, 50], [88, 50], [30, 50]]) { put('home', grade, HOME.more({ have, need, grade }, rand)); put('home', grade, HOME.left({ have, need, grade }, rand)); put('home', grade, HOME.way({ have, need: 50, grade }, rand)); }
    for (const [id, F] of [['trex', { long: 11.4, name: 'T. rex' }], ['stone', { n: 3, lb: 4 }], ['leaf', { tall: 31 }], ['sea', { high: 12 }], ['herd', { n: 7, name: 'Triceratops' }]]) put('home', grade, HOME.job(id, F, grade, rand));
    for (let i = 0; i < 8; i++) { put('an egg', grade, askEgg({ name: 'Triceratops', likes: 95, now: [74, 88, 94][i % 3], days: 3, gone: i % 2, eggs: 9, turns: 4, damp: [50, 60, 45][i % 3], wants: 60, press: 5 }, { grade, rand, about: i > 4 ? 'damp' : null })); put('a baby', grade, askBaby({ name: 'Clover', wants: 14, given: i % 2 ? 6 : 14, lb: 46, was: 20, meals: 2 }, { grade, rand })); }
    for (const [n, have, rows, cols] of [[1, 14], [2, 35], [4, 57, 2, 2], [6, 90, 2, 3]]) for (const eats of [null, { name: 'Clover', day: 66 }]) put('the garden', grade, askPlanting({ n, have, rows, cols, each: { berries: 10 }, gives: 24, eats }, { grade, rand }));
    for (const [n, left] of [[7, 80], [34, 130], [48, 95], [60, 0]]) put('the miner', grade, askTake({ n, bin: 60, id: 'ore', left, bar: { id: 'iron', of: 2 } }, { grade, rand }));
    for (const F of [{ n: 6, have: 9 }, { n: 8, have: 3 }, { n: 7, have: 50, wired: 6 }, { n: 14, have: 50, wired: 12 }]) put('the wire', grade, askWire(F, { grade, rand }));
    for (const g of ORDERS.gathers) for (const need of [0, 13, 36]) { const load = ORDERS.load[g.id] || 10, want = wanted({ need, load, most: ORDERS.most[g.id] || load * 4 }, grade); put('your partner', grade, askTrips({ name: 'Ruth', id: g.id, want, load }, { grade, rand })); }
    for (const [weapon, n] of [['spear', 1], ['bow', 9], ['rifle', 14], ['gauss', 7], ['ballista', 0]]) for (const d of [12, 34, 47, 82]) for (let i = 0; i < 3; i++) put('aiming', grade, askAim({ weapon, d, n, name: 'raptor' }, { grade, rand }));
    for (const F of [{ n: 1, more: 2, have: 0, deep: 0.4 }, { n: 3, more: 1, have: 3, deep: 1.2 }, { n: 4, more: 2, have: 7, deep: 2.6 }, { n: 5, more: 0, have: 11, deep: 0.8 }]) { const seen = new Set(); for (let i = 0; i < 4; i++) put('fishing', grade, askFish(F, { grade, seen, rand })); }
    for (const [need, lb, n, name] of [[2, 3900, 5, 'allosaurus'], [4, 8000, 1, 't. rex'], [5, 9300, 9, 'spinosaurus'], [8, 15400, 3, 'giganotosaurus']]) for (let i = 0; i < 6; i++) put('sleeping darts', grade, askAim({ weapon: 'dart', need, lb, n, name, each: 1.5 }, { grade, rand }));
    for (const o of EATERS) for (const [fed, feedings, ate, have] of [[0, 0, 6, 14], [6, 1, 6, 12], [18, 3, 6, 40]]) put('feeding', grade, askFeed(factsOf(o, fed ? { fed, feedings, sitting: fed } : null, { ate, have }), { grade, rand }));
  }
  return out;
}
if (process.argv[1]?.endsWith('allasked.mjs')) {
  const by = new Map(); for (const { where, grade, q } of asked()) { const M = mathOf(q), k = where + '|' + q.id; const r = by.get(k) || { where, id: q.id, from: grade, to: grade, kinds: new Map(), text: q.text, sum: (q.help || []).map((h) => h.sum).join(' ; '), n: 0 }; r.n++; r.from = Math.min(r.from, grade); r.to = Math.max(r.to, grade); const s = M ? M[0].strand : 'NONE', a = M ? M[0].at : 0, t = r.kinds.get(s) || [a, a]; r.kinds.set(s, [Math.min(t[0], a), Math.max(t[1], a)]); by.set(k, r); }
  for (const r of by.values()) console.log([r.where, r.id, `${r.from}-${r.to}`, [...r.kinds].map(([s, [a, b]]) => s + ' ' + (a === b ? a : a + '-' + b)).join(' / '), r.text, '[' + r.sum + ']'].join(' | '));
}
