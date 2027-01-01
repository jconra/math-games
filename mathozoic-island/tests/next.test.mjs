// What comes next (src/next.js): one plain list from empty hands to the message home, and how often it is said, and by whom.
import test from 'node:test'; import assert from 'node:assert/strict';
import { next, first, STEPS, URGENT, makeHints } from '../src/next.js?v=10'; import { ORDERS, rankOf } from '../src/rules_orders.js?v=8'; import { RULES } from '../src/rules.js?v=13'; import { LINE_NAMES } from '../src/sounds.js?v=20';
const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), start = { saw: false, axe: false, pick: false, parts: false, wood: 0, crate: false, bench: false, smelter: false, planned: false, fence: 0, ring: false, ore: 0, iron: 0, copper: 0, power: 0, radio: false, message: false, fabricator: false, friends: 0, incubator: false, egg: false, way: false, drink: 90, food: 90, berries: 0, hour: 9, dark: false, far: 5 };
test('from nothing to the message home, and on to the way home: each step done brings the one after it, in order, and at the end there is nothing left to say', () => {
  const does = { parts: { parts: true }, axe: { axe: true }, wood: { wood: 12 }, saw: { saw: true }, crate: { crate: true }, plan: { planned: true }, fence: { fence: 1, ring: true }, bench: { bench: true }, pick: { pick: true }, friend: { friends: 1 }, smelter: { smelter: true }, ore: { ore: 2 }, power: { power: 1 }, fabricator: { power: 4 }, radio: { radio: true }, message: { message: true, calls: true }, answer: { calls: false, read: true, asked: true }, asked: { asked: false }, iron: { iron: 8 }, incubator: { incubator: true }, egg: { egg: true }, way: { way: true } };
  let f = { ...start }; const seen = []; for (let i = 0; i < 40; i++) { const s = next(f); if (!s) break; assert.ok(!seen.includes(s.id), 'twice: ' + s.id); seen.push(s.id); f = { ...f, ...does[s.id] }; } assert.deepEqual(seen, STEPS.map((s) => s.id)); assert.equal(next(f), null);
});
test('what cannot wait comes first: thirst, hunger, the dark far from home, dusk with no fence', () => {
  assert.equal(next({ ...start, drink: 20 }).id, 'water'); assert.equal(next({ ...start, food: 20 }).id, 'food'); assert.equal(next({ ...start, food: 20, berries: 3 }).id, 'eat'); assert.equal(next({ ...start, dark: true, far: 200 }).id, 'home'); assert.equal(next({ ...start, axe: true, hour: 18 }).id, 'dusk'); assert.notEqual(next({ ...start, axe: true, hour: 18, fence: 1, ring: true }).id, 'dusk');
});
const powered = { ...start, axe: true, wood: 12, crate: true, bench: true, pick: true, friends: 1, smelter: true, ore: 3, iron: 2, power: 4 };
test('where nothing hunts nobody asks for a fence; elsewhere after the first power, for a whole ring is half an hour of work; and at dusk, once there is wood for some of it', () => {
  assert.equal(next({ ...powered, friendly: true, power: 1 }).id, 'fabricator'); assert.equal(next(powered).id, 'plan'); assert.equal(next({ ...start, axe: true, crate: true }).id, 'bench');
  const dusk = URGENT.find((s) => s.id === 'dusk'), said = (f) => dusk.lines.filter((l) => !l[2] || l[2](f)).map((l) => l[0]); assert.deepEqual(said({ ...start, axe: true, hour: 18, wood: 2 }), ['its getting dark']); assert.equal(said({ ...start, axe: true, hour: 18, wood: 12 }).length, 2);
});
test('to the radio desk they lead you: when it may work, when there is power enough for the message, when home calls, and when the way home can be opened; short of the power they say how much', () => {
  const says = (f) => { const H = makeHints({ R: ORDERS.hints, rand: rand(21) }); for (let t = 0; t < 300; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) return [h.id, h.text, h.go]; } return null; }, f = { ...powered, ring: true, planned: true, fence: 1, radio: true };
  assert.deepEqual(says({ ...f, radio: false }), ['radio', 'Come. The radio might work now.', 'desk']); assert.deepEqual(says(f), ['message', 'A message home takes 20 power.', null]); assert.deepEqual(says({ ...f, power: 20 }), ['message', 'Come. We can send a message home.', 'desk']);
  const sent = { ...f, message: true, iron: 9, incubator: true, egg: true, read: false }; assert.equal(says(sent), null, 'nothing of the way home before they have answered'); assert.deepEqual(says({ ...sent, calls: true }), ['answer', 'Come. The radio is calling.', 'desk']); assert.deepEqual(says({ ...sent, read: true, asked: true }), ['asked', "Let's do what home asked for.", null]);
  assert.deepEqual(says({ ...sent, read: true }), ['way', 'The way home takes 50 power.', null]); assert.deepEqual(says({ ...sent, read: true, power: 50 }), ['way', 'Come. We can open the way home.', 'desk']);
});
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
  const f = { ...start, axe: true, crate: true, bench: true }, H = makeHints({ R: ORDERS.hints, rand: rand(5) }), at = []; for (let t = 0; t < 3000; t += 0.1) if (H.step(0.1, () => f, { above: 1 })) at.push(t); assert.equal(next(f).id, 'pick'); assert.ok(at.length >= 4 && at.length <= 9, at.join()); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 300);
});
test('who is above whom: captain, then the rest, then the lab assistant; every title that can be picked has a place', () => { const T = RULES.who.titles; assert.ok(rankOf('Captain') > rankOf('Doctor') && rankOf('Doctor') === rankOf('Engineer') && rankOf('Doctor') === rankOf('Field guide') && rankOf('Doctor') > rankOf('Lab assistant')); for (const id of RULES.who.pick) assert.ok(T[id] in ORDERS.ranks, T[id]); });
test('the very first steps are told by anybody, one below you too, and soon; with the first axe made the captain leads, and nobody below hints', () => {
  for (const above of [1, 0, -1]) { let f = { ...start }; const H = makeHints({ R: ORDERS.hints, rand: rand(9) }), out = []; for (let t = 0; t < 900; t += 0.1) { if (t > 60) f = { ...f, parts: true }; if (t > 300) f = { ...f, axe: true, wood: 0 }; const h = H.step(0.1, () => f, { above }); if (h) out.push([t, h.id, h.line]); }
    assert.ok(out[0][0] >= 15 && out[0][0] <= 20, 'first after ' + out[0][0]); assert.equal(out[0][2], 'look for stones'); const axe = out.find((h) => h[1] === 'axe'); assert.ok(axe && axe[2] === 'lets make an axe' && axe[0] < 120, JSON.stringify(out)); assert.equal(out.some((h) => h[0] > 300), above >= 0, above + ' ' + JSON.stringify(out)); }
  assert.equal(first({ ...start, drink: 5 }).id, 'parts'); assert.equal(first({ ...start, axe: true }), null);
});
test('no tree near that your axe goes through: wood is not proposed; nor ore with no pick on you', () => {
  const says = (f) => { const H = makeHints({ R: ORDERS.hints, rand: rand(4) }), out = new Set(); for (let t = 0; t < 1200; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) out.add(h.id); } return [...out]; }, wood = { ...start, axe: true }, ore = { ...wood, wood: 9, crate: true, planned: true, ring: true, fence: 1, bench: true, pick: true, friends: 1, smelter: true };
  assert.deepEqual(says({ ...wood, trees: false }), []); assert.deepEqual(says({ ...wood, trees: true }), ['wood']); assert.equal(next(ore).id, 'ore'); assert.deepEqual(says({ ...ore, digs: false }), ['power']); assert.deepEqual(says({ ...ore, digs: true }), ['ore', 'power']);
});
// (a first evening, 2026-12-27: from dusk to the raptors at the lab all that was said was "Let's gather wood", in the dark, and nobody ever said that the night can be slept through)
test('after dark they say that it is time to sleep: soon, no more than twice a night, one below you once; and nobody is sent for wood or ore', () => {
  const day = { ...start, axe: true, crate: true, planned: true, trees: true, digs: true }, dusk = { ...day, dark: true, hour: 20 };
  const night = (above, f = dusk) => { const H = makeHints({ R: ORDERS.hints, rand: rand(11) }), out = []; for (let t = 0; t < 1500; t += 0.1) { const h = H.step(0.1, () => (t < 60 ? day : f), { above }); if (h) out.push([t, h.id, h.line]); } return out; };
  const c = night(1).filter((h) => h[1] === 'night'); assert.equal(c.length, ORDERS.hints.beds); assert.ok(c[0][0] > 60 && c[0][0] < 60 + ORDERS.hints.soon + 65, 'said ' + (c[0][0] - 60) + ' s after dark'); assert.ok(LINE_NAMES.includes(c[0][2]));
  assert.equal(night(-1).filter((h) => h[1] === 'night').length, 1); assert.equal(night(1, { ...dusk, friendly: true }).some((h) => h[1] === 'night'), false);
  // (the next night it is said again)
  { const H = makeHints({ R: ORDERS.hints, rand: rand(2) }); let n = 0; for (let t = 0; t < 6000; t += 0.1) { const h = H.step(0.1, () => (t % 3000 < 1500 ? day : dusk), { above: 1 }); if (h?.id === 'night') n++; } assert.equal(n, 2 * ORDERS.hints.beds); }
  const poor = { ...start, axe: true, trees: true, dark: true, hour: 22 }, says = (f) => { const H = makeHints({ R: ORDERS.hints, rand: rand(6) }), out = new Set(); for (let t = 0; t < 2400; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) out.add(h.id); } return [...out]; };
  assert.deepEqual(says(poor), ['night']); assert.deepEqual(says({ ...poor, dark: false, hour: 10 }), ['wood']); assert.ok(says({ ...poor, friendly: true }).includes('wood')); assert.equal(says({ ...day, ring: true, bench: true, pick: true, smelter: true, dark: true }).includes('ore'), false);
});
test('what is said of a fence that is not done is what it wants: wood, stones or iron; and with all of it in the pack, to go on', () => {
  const f = { ...powered, planned: true, fence: 0.3 }, says = (lacks) => { const H = makeHints({ R: ORDERS.hints, rand: rand(8) }), out = new Set(); for (let t = 0; t < 2400; t += 0.1) { const h = H.step(0.1, () => ({ ...f, lacks }), { above: 1 }); if (h?.id === 'fence') out.add(h.line); } return [...out]; };
  assert.deepEqual(says('wood'), ['we need more wood']); assert.deepEqual(says('stone'), ['we need more stone']); assert.deepEqual(says('iron'), ['we need more ore']); assert.deepEqual(says(null), ['lets build']);
});

test('with the message sent they do not fall silent: iron, the incubator, a nest, the way home, turn about and seldom; nobody is sent for iron without a pick, nor to a nest in the dark; and an animal to feed is spoken of early', () => {
  const run = (f, secs = 7200) => { const H = makeHints({ R: ORDERS.hints, rand: rand(17) }), out = []; for (let t = 0; t < secs; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) out.push([t, h.id, h.go]); } return out; }, ids = (L) => [...new Set(L.map((h) => h[1]))];
  const sent = { ...powered, iron: 0, ring: true, planned: true, fence: 1, radio: true, message: true, digs: true, hour: 10 }, a = run(sent); assert.deepEqual(ids(a), ['iron', 'incubator', 'way']); assert.ok(a.length >= 8 && a.length <= 24, a.length + ' in two hours'); for (let i = 1; i < a.length; i++) assert.ok(a[i][0] - a[i - 1][0] > 120); assert.ok(a.slice(6).some((h) => h[1] === 'iron'), 'and round again');
  assert.deepEqual(ids(run({ ...sent, digs: false })), ['incubator', 'way']); assert.deepEqual(ids(run({ ...sent, incubator: true })), ['egg', 'way']); assert.ok(run({ ...sent, incubator: true }).some((h) => h[2] === 'nest')); assert.ok(!ids(run({ ...sent, incubator: true, dark: true, hour: 22 })).includes('egg'));
  assert.deepEqual(run({ ...sent, incubator: true, egg: true, way: true }), [], 'all of it done: nothing left to say');
  const early = { ...start, axe: true, wood: 9, crate: true, bench: true, pick: true, digs: true, hour: 10 }, words = (f) => { const H = makeHints({ R: ORDERS.hints, rand: rand(5) }); for (let t = 0; t < 400; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) return h.line; } return null; }; assert.equal(next(early).id, 'friend'); assert.equal(words(early), 'lets pick berries'); assert.equal(words({ ...early, berries: 9 }), 'lets feed the dinosaurs'); assert.equal(next({ ...early, friends: 1 }).id, 'smelter');
});

// (whole games played through, 2026-12-27: one followed every word and built a ring of 195 logs from the fifth minute to the thirty-fifth, before a pick or a smelter; one went their own way and heard "Let's build a fence" again and again)
test('a step one can do without makes way after two times for the one after it; what everything hangs on does not; and whoever plays their own way is left in peace more and more', () => {
  const run = (f, secs = 7200) => { const H = makeHints({ R: ORDERS.hints, rand: rand(13) }), out = []; for (let t = 0; t < secs; t += 0.1) { const h = H.step(0.1, () => f, { above: 1 }); if (h) out.push([t, h.id]); } return out; };
  const own = run(powered), ids = own.map((h) => h[1]); assert.deepEqual(ids.slice(0, 6), ['plan', 'plan', 'radio', 'radio', 'message', 'message']); assert.equal(ids[6], 'plan', 'and round again'); assert.ok(own[1][0] - own[0][0] < own[5][0] - own[4][0]); assert.ok(own.length < 24, own.length + ' in two hours');
  const none = run({ ...start, axe: true, wood: 12, crate: true }); assert.ok(none.every((h) => h[1] === 'bench'), 'a workbench: all the rest wants it');
  // (nothing is told of a radio or a machine that has no power at all)
  assert.ok(run({ ...powered, power: 0, ring: true }).every((h) => h[1] === 'power'));
});
