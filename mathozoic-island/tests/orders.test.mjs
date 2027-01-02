// What your partner may take and where they stand (src/jobrules.js), and what can be asked (src/rules_orders.js).
import test from 'node:test'; import { meantFor, makeOut } from '../src/stores.js?v=12'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { choose, watchSpots, tripsFor, sheetAt, pour, lentOut, inTheWayOf, huntersAt, hurtOf, onBody } from '../src/jobrules.js?v=13'; import { ORDERS, isDark } from '../src/rules_orders.js?v=8'; import { RULES } from '../src/rules.js?v=13'; import { ITEMS } from '../src/goods.js?v=13'; import { store, add, count, room } from '../../labs/holo-ui/logic.js?v=9'; import { LINE_NAMES } from '../src/sounds.js?v=21';
const T = (id, x, z, more) => ({ id, x, z, r: 0.3, ...more }), at = { from: [0, 0], home: [0, 0] };
test('the nearest right thing, and of two as near the one nearer home', () => { assert.equal(choose([T('a', 9, 0), T('b', 5, 0), T('c', 0, 7)], at).id, 'b'); assert.equal(choose([T('a', 10, 0), T('b', -10, 0)], { from: [0, 0], home: [-20, 0] }).id, 'b'); assert.equal(choose([], at), null); });
test('never one too far from the work, one that was given up, or one an animal is at', () => {
  assert.equal(choose([T('a', 5, 0)], { from: [0, 0], home: [100, 0], far: 60 }), null); assert.equal(choose([T('a', 5, 0), T('b', 9, 0)], { ...at, bad: new Set(['a']) }).id, 'b');
  assert.equal(choose([T('a', 5, 0), T('b', 0, 12)], { ...at, animals: [{ x: 7, z: 0, half: 1.5, wide: 1 }] }).id, 'b'); assert.equal(choose([T('a', 5, 0)], { ...at, animals: [{ x: 20, z: 0, half: 1.5, wide: 1 }] }).id, 'a'); assert.equal(choose([T('a', 5, 0), T('b', 9, 0)], { ...at, ok: (t) => t.id !== 'a' }).id, 'b');
});
test('not your last berries: the bushes nearest the base are left for you', () => { const B = [T('a', 3, 0), T('b', 6, 0), T('c', 12, 0), T('d', 20, 0)]; assert.equal(choose(B, { ...at, keep: 2 }).id, 'c'); assert.equal(choose(B.slice(0, 2), { ...at, keep: 2 }), null); });
test('keeping watch: beside the gate, inside it, looking out through it; with no gate, on the highest ground by the base, looking away from the lab', () => {
  const lab = { x: 0, z: 0, r: 12.5 }, g = { a: [-1, 22], b: [1, 22] }, W = (o) => watchSpots({ lab, out: [0, 1], height: (x) => x * 0.2, free: () => true, from: 14.5, to: 24, ...o }), [x, z, face] = W({ gates: [g] })[0]; assert.ok(z < 22 && z > 18, 'inside: ' + z); assert.ok(Math.abs(x) > 1.2, 'not in the gateway: ' + x); assert.ok(Math.cos(face) > 0.99, 'looks out');
  const [hx, hz, hf] = W({})[0]; assert.ok(hx > 18, 'up the slope: ' + hx); assert.ok(Math.hypot(hx, hz) <= 24.01); assert.ok(Math.sin(hf) > 0.7); assert.equal(W({ free: () => false }).length, 0);
});
test('what they bring is what they can carry, and everything asked for has a word, a figure and a line of its own', () => { for (const g of ORDERS.gathers) { for (const id of g.of) { assert.ok(ORDERS.load[id] * ITEMS[id === 'ore' ? 'ore' : id].lb <= RULES.carry.pounds, id); assert.ok(ORDERS.most[id] >= ORDERS.load[id]); } assert.ok(ORDERS.doing[g.id]); assert.ok(g.word.length < 15); } for (const [id] of ORDERS.asks) assert.ok(id === 'what' || id === 'come' || id === 'gather' || ORDERS.doing[id], id); assert.equal(tripsFor(40, 10), 4); assert.equal(tripsFor(41, 10), 5); });
test('dark and light', () => { assert.ok(isDark(22) && isDark(3) && !isDark(12) && !isDark(18)); });
test('what they say to an order was recorded', () => { const N = new Set(LINE_NAMES); for (const l of ['okay', 'on my way', 'lets gather wood', 'lets gather stone', 'lets gather ore', 'lets pick berries', 'lets build', 'ill keep watch', 'its getting dark', 'we have what we need', 'we need more wood', 'the fence is done', 'done', 'look out', 'its watching us', 'its gone', 'run', 'help me', 'that was close', 'ill put it away', 'lets eat', 'we need tools', 'we dont have enough', 'sorry']) assert.ok(N.has(l), l); });
test('the sheet never lies over the face of whoever you talk to, nor over the middle of the picture, and is all in the window', () => {
  let n = 0, bad = 0; for (const [W, T] of [[1280, 720], [1920, 1080], [1440, 900]]) for (const [w, h] of [[512, 150], [322, 262]]) for (const px of [60, 110, 170, 240]) for (let sx = 40; sx < W; sx += 60) for (let sy = 60; sy < T * 0.6; sy += 40) {
    const s = sheetAt({ W, T, w, h, sx, sy, px }), L = s.x - w / 2, R = s.x + w / 2, U = s.y - h / 2, D = s.y + h / 2; n++; assert.ok(L >= 0 && R <= W && U >= 0 && D <= T); assert.ok(L >= W / 2 + 60 || R <= W / 2 - 60, 'off the middle'); const face = [sx - 0.12 * px, sy + 0.03 * px, sx + 0.12 * px, sy + 0.3 * px]; if (L < face[2] && R > face[0] && U < face[3] && D > face[1]) bad++; }
  assert.ok(n > 1000 && bad / n < 0.02, `${bad} of ${n} over a face`); const p = sheetAt({ W: 400, T: 860, w: 320, h: 250, sx: 200, sy: 300, px: 180, tall: true }); assert.ok(p.y - 125 > 300 + 0.3 * 180, 'upright: under the face'); assert.ok(p.y + 125 < 860 - 60);
  let a = sheetAt({ W: 1280, T: 720, w: 322, h: 262, sx: 900, sy: 290, px: 100 }); const b = sheetAt({ W: 1280, T: 720, w: 322, h: 262, sx: 900, sy: 280, px: 100, how: a.how, open: true }); assert.equal(a.how, b.how, 'it does not jump about');
});
test('what does not go into a crate that filled up meanwhile is still in their hands', () => {
  const pack = store(100, 12, [['wood', 9]]), box = store(1000, 24), n = room(box, 'wood') - 3; add(box, 'wood', n); assert.equal(room(box, 'wood'), 3); assert.equal(pour(pack, box, 'wood', 9), 3); assert.equal(count(pack, 'wood'), 6); assert.equal(count(box, 'wood'), n + 3); assert.equal(pour(pack, box, 'wood', 9), 0); assert.equal(count(pack, 'wood'), 6);
});
test('they are let go of at once: on the way home, when you are down or asleep, and when they are hurt; else never', () => {
  assert.equal(lentOut({}), false); assert.equal(lentOut({ home: { room: { busy: false, inside: false } }, danger: { holds: false, mate: { down: false } } }), false);
  for (const of of [{ home: { room: { busy: true } } }, { home: { room: { inside: true } } }, { danger: { holds: true, mate: { down: false } } }, { danger: { holds: false, mate: { down: true } } }]) assert.equal(lentOut(of), true, JSON.stringify(of));
});
test('told to wait where a crate is to rise, or on the line of your fence, they are in the way; an arm\'s length off they are not', () => {
  const b = { x: 10, z: 10, turn: 0, w: 1.2, d: 0.9 }, piece = { a: [0, 20], b: [2, 20] }; assert.ok(inTheWayOf([10, 10], { rising: [b] })); assert.ok(inTheWayOf([10.9, 10], { rising: [b] })); assert.ok(!inTheWayOf([11.3, 10], { rising: [b] })); assert.ok(!inTheWayOf([10, 10], {}));
  assert.ok(inTheWayOf([1, 20.3], { piece })); assert.ok(!inTheWayOf([1, 20.7], { piece })); assert.ok(!inTheWayOf([3, 20], { piece }));
});
test('hunters at the base: told by what danger.js really hands back, under the names it has', () => {
  assert.equal(huntersAt({}), false); assert.equal(huntersAt({ danger: { near: false } }), false); assert.equal(huntersAt({ danger: { near: true } }), true);
  const src = readFileSync(new URL('../src/danger.js', import.meta.url), 'utf8'), S = src.slice(src.indexOf('const S = {')); for (const has of [/\bget near\(\)/, /\bget holds\(\)/, /\bmate,/]) assert.match(S, has); for (const f of ['orders', 'jobs', 'jobrules']) for (const [, name] of readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').matchAll(/\bdanger\?\.(\w+)/g)) assert.ok(['near', 'holds', 'mate'].includes(name), f + '.js asks danger.js for ' + name);
});
test('hurt: the marker over them says so, whatever they had been asked', () => {
  assert.equal(hurtOf({}), false); assert.equal(hurtOf({ danger: { mate: { down: false } } }), false); assert.equal(hurtOf({ danger: { mate: { down: true } } }), true); assert.equal(ORDERS.doing.hurt, "I'm hurt");
  // (orders.js draws, so it is read here, not run: hurt comes before everything else they could say, and it is shown from afar)
  const src = readFileSync(new URL('../src/orders.js', import.meta.url), 'utf8'); assert.match(src, /get doing\(\) \{ return hurtOf\(G\.of\) \? R\.doing\.hurt :/); assert.match(src, /get speaks\(\) \{ return hurtOf\(G\.of\) \|\|/);
  // (and no hint, and no small help, comes from somebody who is hurt)
  assert.match(src, /const hold = !!\(away \|\|/); assert.match(src, /\(helped -= dt\) > 0 \|\| away \|\|/); assert.match(src, /if \(hurtOf\(G\.of\)\) \{ says = called = null; soon\.length = 0; \}/);
});
test('a thumb on your partner asks them; beside them, over them or behind you it does not', () => {
  const S = { W: 400, H: 860 }, head = { x: 0.2, y: 0.3, z: 0.9 }, feet = { x: 0.2, y: -0.3, z: 0.9 }, X = 240, top = 301, foot = 559; for (const [x, y, on] of [[X, 430, true], [X + 20, top + 10, true], [X, foot, true], [X + 60, 430, false], [X, top - 30, false], [X, foot + 30, false]]) assert.equal(onBody(x, y, feet, head, S), on, `${x} ${y}`);
  assert.equal(onBody(X, 430, { ...feet, z: 1.2 }, { ...head, z: 1.2 }, S), false);
  // (far off they are small, a thumb is not)
  assert.equal(onBody(X + 20, 430, { x: 0.2, y: -0.02, z: 0.9 }, { x: 0.2, y: 0.02, z: 0.9 }, S), true);
});
test('by thumb: the sheet is clear of the round buttons, upright and on its side, and on its side it does not lie over them', () => {
  const over = (s, w, h, x, y, r) => Math.hypot(Math.max(s.x - w / 2 - x, 0, x - s.x - w / 2), Math.max(s.y - h / 2 - y, 0, y - s.y - h / 2)) < r, up = sheetAt({ W: 400, T: 860, w: 364, h: 262, sx: 120, sy: 370, px: 180, tall: true }); assert.ok(!over(up, 364, 262, 357, 750, 27)); assert.ok(up.y - 131 > 370 + 0.35 * 180);
  for (const [W, T] of [[860, 400], [740, 360]]) for (const sx of [120, 300, 500, 590, 700]) { const s = sheetAt({ W, T, w: 318, h: 236, sx, sy: 150, px: 120, low: true }); for (const y of [T - 109, T - 45]) assert.ok(!over(s, 318, 236, W - 41, y, 27), `${W} ${sx}`); assert.ok(s.x - 159 >= 0 && s.y - 118 >= 0 && s.y + 118 <= T); assert.ok(sx < W / 2 ? s.x - 159 > sx + 30 : s.x + 159 < sx - 30, `over them: ${W} ${sx} ${s.x}`); }
});
test('what you took out of a crate yourself is not put away again, till it is used or put back', () => {
  const O = makeOut(['wood', 'rock']), have = { wood: 4, rock: 0 }, h = (id) => have[id]; O.step(false, h); assert.equal(O.out.wood || 0, 0, 'gathered: some of it may go'); O.step(true, h); have.wood = 13; O.step(true, h); O.step(false, h); assert.equal(O.out.wood, 9);
  have.wood = 20; O.step(false, h); assert.equal(O.out.wood, 9, 'more gathered on top of it'); have.wood = 6; O.step(false, h); assert.equal(O.out.wood, 6, 'used'); O.step(true, h); have.wood = 2; O.step(false, h); assert.equal(O.out.wood, 2, 'put back'); have.wood = 0; O.step(false, h); assert.equal(O.out.wood, 0);
});
// (a whole game played through, 2026-12-27: "A water wheel makes power", ten logs gathered for it, and four times "I'll put it away" took half of them back to the crate, the last time before the wheel itself)
test('what something planned still wants stays with you: only what is over is put away', () => {
  const wheel = { built: false, K: { of: { wood: 10, rope: 2 } }, put: { wood: 4 } }, done = { built: true, K: { of: { wood: 6 } } }; assert.deepEqual(meantFor([wheel, done, { built: false }]), { wood: 6, rope: 2 }); assert.deepEqual(meantFor([wheel], { wood: 20, iron: 3 }), { wood: 26, rope: 2, iron: 3 }); assert.deepEqual(meantFor([]), {});
  const src = readFileSync(new URL('../src/orders.js', import.meta.url), 'utf8'), at = src.indexOf('meantFor([...(s?.recs'); assert.ok(at > 0 && src.indexOf("say('ill put it away'") > at); assert.match(src.slice(at, at + 400), /- Math\.max\(meant\[id\] \|\| 0, own\.out\[id\] \|\| 0\)/);
});
