// What comes next (src/next.js): one plain list from empty hands to the message home, and how often it is said, and by whom.
import test from 'node:test'; import assert from 'node:assert/strict';
import { next, first, STEPS, URGENT, makeHints } from '../src/next.js?v=1'; import { ORDERS, rankOf } from '../src/rules_orders.js?v=3'; import { RULES } from '../src/rules.js?v=12'; import { LINE_NAMES } from '../src/sounds.js?v=18';
const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), start = { axe: false, pick: false, parts: false, wood: 0, crate: false, bench: false, smelter: false, planned: false, fence: 0, ring: false, ore: 0, iron: 0, copper: 0, power: 0, radio: false, message: false, fabricator: false, drink: 90, food: 90, berries: 0, hour: 9, dark: false, far: 5 };
test('from nothing to the message home: each step done brings the one after it, in order, and at the end there is nothing left to say', () => {
  const does = { parts: { parts: true }, axe: { axe: true }, wood: { wood: 12 }, crate: { crate: true }, plan: { planned: true }, fence: { fence: 1, ring: true }, bench: { bench: true }, pick: { pick: true }, smelter: { smelter: true }, ore: { iron: 4 }, power: { power: 1 }, fabricator: { power: 4 }, radio: { radio: true }, message: { message: true } };
  let f = { ...start }; const seen = []; for (let i = 0; i < 40; i++) { const s = next(f); if (!s) break; assert.ok(!seen.includes(s.id), 'twice: ' + s.id); seen.push(s.id); f = { ...f, ...does[s.id] }; } assert.deepEqual(seen, STEPS.map((s) => s.id)); assert.equal(next(f), null);
});
test('what cannot wait comes first: thirst, hunger, the dark far from home, dusk with no fence', () => {
  assert.equal(next({ ...start, drink: 20 }).id, 'water'); assert.equal(next({ ...start, food: 20 }).id, 'food'); assert.equal(next({ ...start, food: 20, berries: 3 }).id, 'eat'); assert.equal(next({ ...start, dark: true, far: 200 }).id, 'home'); assert.equal(next({ ...start, axe: true, hour: 18 }).id, 'dusk'); assert.notEqual(next({ ...start, axe: true, hour: 18, fence: 1, ring: true }).id, 'dusk');
});
test('where nothing hunts nobody asks for a fence', () => { assert.equal(next({ ...start, axe: true, crate: true, friendly: true }).id, 'bench'); assert.equal(next({ ...start, axe: true, crate: true }).id, 'plan'); });
test('every line of it was recorded', () => { const names = new Set(LINE_NAMES); assert.ok(names.size > 50); for (const s of [...URGENT, ...STEPS]) for (const [l, words] of s.lines) { assert.ok(names.has(l), l + ' was never recorded'); assert.ok(words.length < 34, words); } });
test('a captain hints now and then, never twice the same running, never while you are at something; a lab assistant never does', () => {
  const run = (above, busy = () => false, f = () => start) => { const H = makeHints({ R: ORDERS.hints, rand: rand(7) }), out = []; for (let t = 0; t < 3600; t += 0.1) { const h = H.step(0.1, f, { above, busy: busy(t) }); if (h) out.push({ t, ...h }); } return out; };
  const c = run(1); assert.ok(c.length >= 8 && c.length <= 24, c.length + ' in an hour'); for (let i = 1; i < c.length; i++) { assert.ok(c[i].t - c[i - 1].t > 120, 'after ' + (c[i].t - c[i - 1].t)); assert.notEqual(c[i].line + c[i].text, c[i - 1].line + c[i - 1].text); } const later = () => ({ ...start, axe: true }), like = run(0, () => false, later); assert.ok(like.length > 2 && like.length < c.length); assert.equal(run(-1, () => false, later).length, 0); assert.equal(run(1, () => true).length, 0);
  assert.equal((() => { const H = makeHints({ R: { ...ORDERS.hints, on: false } }); let n = 0; for (let t = 0; t < 2000; t++) if (H.step(1, start, { above: 1 })) n++; return n; })(), 0, 'one switch for all of them');
});
test('done as they said: what comes after it is said sooner, but not within a minute; not done: the long quiet', () => {
  const run = (doneAt) => { let t = 0, f = start; const H = makeHints({ R: ORDERS.hints, rand: rand(3) }), out = []; for (; t < 900; t += 0.1) { if (t > doneAt && f === start) f = { ...start, axe: true }; const h = H.step(0.1, () => f, { above: 1 }); if (h) out.push([t, h.id]); } return out; };
  const a = run(60), b = run(1e9); assert.equal(a[0][1], 'parts'); assert.equal(a[1][1], 'wood'); assert.ok(a[1][0] - a[0][0] > 60 && a[1][0] - a[0][0] < 90, a[1][0] - a[0][0]); assert.ok(b[1][0] - b[0][0] > 150);
});
test('a step with only one way of saying it is not said once and never again: after a long while they say it anew', () => {
  const f = { ...start, axe: true, crate: true }, H = makeHints({ R: ORDERS.hints, rand: rand(5) }), at = []; for (let t = 0; t < 1500; t += 0.1) if (H.step(0.1, () => f, { above: 1 })) at.push(t); assert.equal(next(f).id, 'plan'); assert.ok(at.length >= 3 && at.length <= 5, at.join()); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 300);
});
test('who is above whom: captain, then the rest, then the lab assistant; every title that can be picked has a place', () => { const T = RULES.who.titles; assert.ok(rankOf('Captain') > rankOf('Doctor') && rankOf('Doctor') === rankOf('Engineer') && rankOf('Doctor') === rankOf('Field guide') && rankOf('Doctor') > rankOf('Lab assistant')); for (const id of RULES.who.pick) assert.ok(T[id] in ORDERS.ranks, T[id]); });
test('the very first steps are told by anybody, one below you too, and soon; with the first axe made the captain leads, and nobody below hints', () => {
  for (const above of [1, 0, -1]) { let f = { ...start }; const H = makeHints({ R: ORDERS.hints, rand: rand(9) }), out = []; for (let t = 0; t < 900; t += 0.1) { if (t > 60) f = { ...f, parts: true }; if (t > 300) f = { ...f, axe: true, wood: 0 }; const h = H.step(0.1, () => f, { above }); if (h) out.push([t, h.id, h.line]); }
    assert.ok(out[0][0] >= 15 && out[0][0] <= 20, 'first after ' + out[0][0]); assert.equal(out[0][2], 'look for stones'); const axe = out.find((h) => h[1] === 'axe'); assert.ok(axe && axe[2] === 'lets make an axe' && axe[0] < 120, JSON.stringify(out)); assert.equal(out.some((h) => h[0] > 300), above >= 0, above + ' ' + JSON.stringify(out)); }
  assert.equal(first({ ...start, drink: 5 }).id, 'parts'); assert.equal(first({ ...start, axe: true }), null);
});
test('no tree near that your axe goes through: wood is not proposed; nor ore with no pick on you', () => {
  const says = (f) => { const H = makeHints({ R: ORDERS.hints, rand: rand(4) }), out = new Set(); for (let t = 0; t < 1200; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) out.add(h.id); } return [...out]; }, wood = { ...start, axe: true }, ore = { ...wood, wood: 9, crate: true, planned: true, ring: true, fence: 1, bench: true, pick: true, smelter: true };
  assert.deepEqual(says({ ...wood, trees: false }), []); assert.deepEqual(says({ ...wood, trees: true }), ['wood']); assert.equal(next(ore).id, 'ore'); assert.deepEqual(says({ ...ore, digs: false }), []); assert.deepEqual(says({ ...ore, digs: true }), ['ore']);
});
