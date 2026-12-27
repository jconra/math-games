// In the control room (src/control.js): the experiment begins for whoever has come in to watch, wherever they stand to do it; and back in there
// after it your partner comes in with you and stands where the door can be shut.
import test from 'node:test'; import assert from 'node:assert/strict';
import { within, clearOfDoor, makeWatcher, makeInside, makeStepIn, makeAfterYou, wayAhead, DOORWAY, IN, INSIDE, ROOM } from '../src/control.js';
import { offer, DOOR } from '../src/door.js';
import { WINDOW } from '../../labs/wormhole/places.js';
import { furnish } from '../../labs/wormhole/rooms/control.js';
import { KIT } from '../../labs/wormhole/place.js';
import { boxOf } from '../../labs/wormhole/stands.js';

const window = [WINDOW.at[0], WINDOW.at[2]], things = furnish(KIT).filter((p) => ['chair', 'desk', 'labBench', 'labConsole'].includes(p.piece)).map(boxOf), R = 0.28;
// (can a person stand there: a round body 0.28 m across each way, the room's walls 0.22 m in)
const free = ([x, z]) => Math.abs(x) < 1.78 - R && z < 9.78 - R && things.every((b) => Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3])) >= R);

test('wherever in the room a person can stand clear of the door, the experiment begins, standing or walking about', () => {
  let n = 0; for (let x = -1.7; x <= 1.7; x += 0.1) for (let z = 6.8; z < ROOM.shuts[0]; z += 0.1) { if (!free([x, z])) continue; n++;
    for (const speed of [0, 1.6]) { const W = makeWatcher(); let t = 0; while (!W.step(1 / 30, { p: [x, z], speed, window }) && t < 20) t += 1 / 30; assert.ok(t < IN.most + 0.1, `at ${x.toFixed(1)}, ${z.toFixed(1)}: ${t}`); } }
  assert.ok(n > 60, n + ' places');
});
test('in the doorway or the hallway it waits; walked out again it stops; it does not flicker on the line', () => {
  for (const p of [[0, 9.8], [0, 10.4], [0, 12]]) { const W = makeWatcher(); for (let i = 0; i < 300; i++) assert.equal(W.step(1 / 30, { p, speed: 0, window }), false); }
  const W = makeWatcher(); for (let i = 0; i < 60; i++) W.step(1 / 30, { p: [0, 9.4], speed: 0, window }); assert.ok(W.here); let flips = 0, was = true; for (let i = 0; i < 120; i++) { const h = W.step(1 / 30, { p: [0, 9.46 + 0.08 * Math.sin(i)], speed: 0.1, window }); if (h !== was) flips++; was = h; } assert.equal(flips, 0); assert.equal(W.step(1 / 30, { p: [0, 10], speed: 1, window }), false);
});
test('nothing stands in the way from the door to the window: a straight walk in is free, wherever along it one aims', () => {
  for (const sx of [-0.25, 0, 0.25]) for (const tx of [-0.55, -0.3, 0, 0.3, 0.55]) for (let k = 0; k <= 1; k += 0.02) { const p = [sx + (tx - sx) * k, 9.4 + (7.45 - 9.4) * k]; assert.ok(free(p), `held at ${p.map((v) => v.toFixed(2))}, from ${sx} to ${tx}`); }
  for (const b of WINDOW.beside) assert.ok(free([b[0], b[2]]), 'beside the window at ' + b); assert.ok(Math.hypot(WINDOW.beside[0][0] - window[0], WINDOW.beside[0][2] - window[1]) > 0.8);
});
// (your partner walked to the point the rule gives, stopped by nothing but you)
const corner = [0.72, 9.42], spots = [corner, ...WINDOW.beside.map((b) => [b[0], b[2]])];
const by = (a, b, you, off) => { let out = false; for (let k = 0; k <= 1; k += 0.02) { const d = Math.hypot(a[0] + (b[0] - a[0]) * k - you[0], a[1] + (b[1] - a[1]) * k - you[1]); if (d >= off) out = true; else if (out || k > 0.5) return null; } return [b]; };   // (they may leave you if they stand too near already)
function come(you, from = [0.2, 11], secs = 12, look = 0) { const A = makeInside({ spots, path: by }), me = [...from]; let t = 0, least = 9; for (; t < secs; t += 1 / 30) { const y = typeof you === 'function' ? you(t) : you, g = A.step(1 / 30, { me, you: y, look }), d = Math.hypot(g.to[0] - me[0], g.to[1] - me[1]); if (d > 1e-6) { const k = Math.min(1, g.v / 30 / d); me[0] += (g.to[0] - me[0]) * k; me[1] += (g.to[1] - me[1]) * k; } least = Math.min(least, Math.hypot(me[0] - y[0], me[1] - y[1])); } return { me, A, least }; }
test('back in there after the flash: they come in with you, keep their distance, and the door can be shut', () => {
  for (const you of [[0, 7.45], [0, 7.8], [0.1, 8.3], [0, 8.6], [-0.3, 8.5], [0.5, 7.6]]) { const r = come(you); assert.ok(r.A.done, 'they stand, you at ' + you); assert.ok(Math.hypot(r.me[0] - you[0], r.me[1] - you[1]) >= INSIDE.crowds, 'too near you at ' + you);
    // (you then come to the door, and look at it)
    const w = come((t) => (t < 6 ? you : [0.05, 8.75]), [0.2, 11], 16); assert.equal(offer({ door: [0, 10], moving: false, open: true, p: [0.05, 8.75], facing: 1, still: true, others: [w.me] }), 'shut', `you from ${you}, they at ${w.me.map((v) => v.toFixed(2))}`); }
});
test('you come and stand by them: they make room', () => { const r = come((t) => (t < 4 ? [0.3, 9.0] : [0.3, 7.6]), [0.1, 7.9], 12); assert.ok(r.A.done && Math.hypot(r.me[0] - 0.3, r.me[1] - 7.6) >= INSIDE.crowds, 'still at ' + r.me); });
// (to the door after the flash: a place either side of it, and the desk on their side to be walked round, as the room has it; you walk up the middle to the door.
// The two of you keep an arm's length apart anyway (stops.js OUT.apart, 0.84 m) and the aisle between the desks is too narrow to pass in at that: a way to the
// door is one that keeps clear of you, all of it)
const doors = [[0.72, 9.42], [-0.72, 9.42]], round = (a, b, you, off) => { const w = b[0] < 0 ? [[-0.5, 8.1], [-0.3, 8.52], [-0.3, 8.94], b] : [[0.6, 8.1], [0.6, 8.9], b]; return w.every((q) => Math.hypot(q[0] - you[0], q[1] - you[1]) >= off) ? w : null; };
function toTheDoor(wait, { from = [-0.8, 7.48], passes = [INSIDE.clear], keeps = true, speed = 1.6, line = 0.04, start = [0.16, 7.59], secs = 9 } = {}) { const A = makeInside({ spots: doors, path: round, passes, keeps }), me = [...from], you = [...start]; let least = 9, pushed = 0, walked = 0;
  for (let t = 0; t < secs; t += 1 / 60) { A.by = t > INSIDE.waits && t < wait; if (t > wait && you[1] < 8.75) { you[1] = Math.min(8.75, you[1] + speed / 60); you[0] += (line - you[0]) * 0.05; } const g = A.step(1 / 60, { me, you, look: 0 }), d = Math.hypot(g.to[0] - me[0], g.to[1] - me[1]), was = Math.hypot(me[0] - you[0], me[1] - you[1]); if (d > 1e-6 && g.v) { const k = Math.min(1, g.v / 60 / d); me[0] += (g.to[0] - me[0]) * k; me[1] += (g.to[1] - me[1]) * k; walked += g.v / 60; }
    const apart = Math.hypot(me[0] - you[0], me[1] - you[1]); least = Math.min(least, apart); if (apart < 0.5 && g.v > 0.3 && apart < was) pushed++; }   // (pushed: they walk, nearer than half a metre, and nearer still)
  return { me, you, A, least, pushed, walked }; }
test('to the door after the flash: your partner lets you go first, and goes to the door (the place on their own side of it) only where the way keeps clear of you', () => {
  // (you stand in the middle of the room, or set off up it, whenever and however fast, from wherever you watched: they do not take a step, and you go first)
  for (const start of [[0.16, 7.59], [0, 7.45], [-0.03, 7.8]]) for (const speed of [1.6, 2.6]) for (let wait = 0; wait <= 3.01; wait += 0.25) { const r = toTheDoor(wait, { speed, start }), at = `from ${start}, at ${speed} m/s, off after ${wait.toFixed(2)} s`;
    assert.ok(!r.A.done && r.walked < 0.01, `${at}: they walked ${r.walked.toFixed(2)} m to ${r.me}`); assert.ok(r.least > 0.8, `${at}: as near as ${r.least.toFixed(2)}`); assert.equal(r.pushed, 0, at); }
  // (you stand still in the middle of the room and do not know where to go: after a few seconds they go by you to the door, an arm's length off as they pass, and wait there)
  for (const start of [[0.16, 7.59], [0.2, 7.6], [0.3, 7.7]]) { const r = toTheDoor(99, { start, secs: 14 }); assert.ok(r.A.done && r.me[1] > 9.3, `you at ${start}: they stand at ${r.me}`); assert.ok(r.least > INSIDE.passes[0], 'as near as ' + r.least); }
  // (you stand aside: they go to the door, to the place on their own side of it from either side, and never across the room)
  const first = toTheDoor(99, { start: [0.9, 7.6] }); assert.ok(first.A.done && first.me[0] < -0.6 && first.me[1] > 9.3, 'they stand at ' + first.me); assert.ok(first.least > INSIDE.clear, 'as near as ' + first.least);
  const other = toTheDoor(99, { from: [0.62, 7.43], start: [-0.9, 7.6] }); assert.ok(other.A.done && other.me[0] > 0.6 && other.me[1] > 9.3, 'from the other side they stand at ' + other.me);
  // (they have set off and you come running into the aisle: they stop short and stand, an arm's length from you or more)
  const cut = toTheDoor(0.3, { start: [0.9, 7.6], speed: 2.6 }); assert.ok(!cut.A.done && cut.walked > 0.3 && cut.least > 0.84, `they are at ${cut.me}, as near as ${cut.least.toFixed(2)}`);
  // (a way that sets out nearer you than they stand is no way, though every corner of it is clear of you: taken, they would walk into the arm's length and be held there)
  const by = [[0.75, 8.7], [0.75, 9.0], [0.72, 9.42]], you = [-0.1, 8.05], from = [-0.8, 7.48]; assert.ok(by.every((q) => Math.hypot(q[0] - you[0], q[1] - you[1]) >= INSIDE.clear));
  const K = makeInside({ spots: [doors[0]], path: () => by, passes: [INSIDE.clear], keeps: true }), N = makeInside({ spots: [doors[0]], path: () => by, passes: [INSIDE.clear] }); for (let n = 0; n < 90; n++) { K.step(1 / 60, { me: from, you, look: 0 }); N.step(1 / 60, { me: from, you, look: 0 }); } assert.equal(K.way, null); assert.ok(N.way);
  // (with the squeeze allowed them, as when you both come in from outdoors and the door must be shut, they do go by you)
  assert.ok(toTheDoor(0, { passes: INSIDE.passes, keeps: false }).A.done);
  // (the way they chose is not itself taken for a squeeze; you standing in it is; and they before you in the aisle, you coming up behind, walk on out of it)
  const W = [[-0.5, 8.1], [-0.3, 8.52], [-0.3, 8.94], [-0.72, 9.42]], ok = 0.6 - INSIDE.squeeze; assert.ok(wayAhead([-0.8, 7.48], W, 0, [0.3, 8.52], 0.6).least >= ok); const R = wayAhead([-0.5, 8.1], W, 1, [0.04, 8.75], 0.6); assert.ok(R.least < ok && R.least < R.here - 0.05 && R.first < 0.3, JSON.stringify(R));
  const B = wayAhead([-0.3, 8.6], W, 2, [0.05, 7.9], 0.6, [0.05, 8.7]); assert.ok(B.here < ok && B.least >= B.here - 0.05, JSON.stringify(B));
});
test('someone in the doorway is never shut in it; someone beside its frame is not in its way', () => { const at = { door: [0, 10], moving: false, open: true, p: [0, 8.8], facing: 1, still: true }; for (const q of [[0, 9.7], [0.5, 9.68], [-0.4, 10.2]]) assert.equal(offer({ ...at, others: [q] }), null, q.join()); assert.equal(offer({ ...at, others: [corner] }), 'shut'); });

test('stopped anywhere in the doorway, you are walked clear of it and in; a key of yours stops that at once', () => {
  for (let x = -0.5; x <= 0.5; x += 0.25) for (let z = 9.35; z < 10.75; z += 0.1) { const S = makeStepIn(), W = makeWatcher(), p = [x, z]; let t = 0; for (; t < 8; t += 1 / 30) { const to = S.step(1 / 30, { p, wanted: true }); if (to) { const d = Math.hypot(to[0] - p[0], to[1] - p[1]), k = Math.min(1, 1.25 / 30 / (d || 1)); p[0] += (to[0] - p[0]) * k; p[1] += (to[1] - p[1]) * k; } if (W.step(1 / 30, { p, speed: to ? 1.25 : 0, window })) break; } assert.ok(t < 4.5, `from ${x}, ${z.toFixed(1)}: ${t}`); }
  const S = makeStepIn(); for (let i = 0; i < 40; i++) S.step(1 / 30, { p: [0, 10.2] }); assert.ok(S.to); assert.equal(S.step(1 / 30, { p: [0, 10.1], moving: true }), null); assert.equal(S.step(1 / 30, { p: [0, 10.1] }), null);
  for (const p of [[0, 11.4], [2, 10.2]]) { const Q = makeStepIn(); for (let i = 0; i < 200; i++) assert.equal(Q.step(1 / 30, { p }), null); } const N = makeStepIn(); for (let i = 0; i < 200; i++) assert.equal(N.step(1 / 30, { p: [0, 10.2], wanted: false }), null);
});
test('a place looked for a little at a time: no picture waits for it, and it is still found', () => {
  let asked = 0, most = 0, now = 0; const slow = (a, b, you, off) => { let n = 0; return { step: () => { now++; return ++n > 20; }, get way() { asked++; return b === spots[2] && off < INSIDE.passes[0] ? [b] : null; } }; };
  const A = makeInside({ spots, path: slow }); let g; for (let i = 0; i < 400; i++) { now = 0; g = A.step(1 / 30, { me: [0.6, 11.1], you: [0, 9.35], look: 0 }); most = Math.max(most, now); if (A.way) break; } assert.ok(most <= spots.length * 2 + 1); assert.deepEqual(A.spot, spots[2]); assert.ok(asked >= 3);
});
test('you mean to go through the door and your partner is in it: they step out of it on their own side, clear of the frame, and let you by', () => {
  // (the doorway: 0.6 m free from side to side between 9.55 and 10.45)
  const free = (x, z) => z < 9.5 || z > 10.5 || Math.abs(x) < 0.3;
  for (const you of [[0, 11.2], [0.3, 10.9], [-0.4, 11.6], [0, 8.8], [0.3, 9.1]]) for (const x of [-0.25, 0, 0.25]) for (const z of [9.4, 9.7, 9.95, 10, 10.2, 10.6]) {
    const G = makeAfterYou(), her = [x, z], out = you[1] > 10, wish = [0, out ? -1 : 1]; let t = 0, to; for (; t < 5; t += 1 / 30) { to = G.step(1 / 30, { you, wish, her }); if (!to) break; const dx = to[0] - her[0], dz = to[1] - her[1], d = Math.hypot(dx, dz); if (d < 0.05) break; const k = Math.min(1, 1.5 / 30 / d); for (const [a, b] of [[dx * k, dz * k], [0, dz * k], [dx * k, 0]]) if (free(her[0] + a, her[1] + b)) { her[0] += a; her[1] += b; break; } }
    assert.ok(to && t < 2.2, `you ${you}, she ${x}, ${z}: still at ${her.map((v) => v.toFixed(2))} after ${t.toFixed(1)}`); assert.ok(Math.abs(her[0]) > 0.55 && (her[1] < 9.5 || her[1] > 10.9), 'clear of the frame: ' + her.map((v) => v.toFixed(2)));
  }
  const G = makeAfterYou(); assert.equal(G.step(0.03, { you: [0, 11], wish: null, her: [0, 9.9] }), null); assert.equal(G.step(0.03, { you: [0, 11], wish: [0, 1], her: [0, 9.9] }), null); assert.ok(G.step(0.03, { you: [0, 11], wish: [0, -1], her: [0, 9.9] })); let t = 0; while (G.step(0.03, { you: [0, 11], wish: null, her: [0, 9.9] })) t += 0.03; assert.ok(t < 1, 'let go again');
});
