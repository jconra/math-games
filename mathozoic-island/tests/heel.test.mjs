// A baby at your heels (src/heel.js): beside you walking and running, never in your legs nor through a trunk, never far behind, out of the way of one who walks at it; it runs in bursts, lies down when you stand long, and stays when told.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeHeel, HEEL, DOOR, atLab, doorSpot } from '../src/heel.js?v=3'; import { inside } from '../../labs/dino/walk.js?v=5';
const dice = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, DT = 1 / 60;
function go(H, you, secs, each = () => {}, more = {}) { for (let t = 0; t < secs; t += DT) { each(t); you.x += Math.sin(you.heading) * you.speed * DT; you.z += Math.cos(you.heading) * you.speed * DT; const q = H.step(DT, { you, people: [you, ...(more.people || [])], shapes: more.shapes || [], stay: more.stay, call: more.call }); more.seen?.(q, t); } }

test('walking, running and turning, it keeps by you and out of your legs', () => {
  for (const speed of [1.6, 4.6]) for (let s = 1; s < 5; s++) { const H = makeHeel({ x: 1, z: -1, rand: dice(s) }), you = { x: 0, z: 0, heading: 0, speed, }; let far = 0, near = 9, runs = 0, was = 0; go(H, you, 60, (t) => { you.heading = Math.sin(t * 0.5) * 1.6; }, { seen: (q, t) => { const d = Math.hypot(q.x - you.x, q.z - you.z); near = Math.min(near, d); if (t > 4) far = Math.max(far, d); if (q.v > 2 && was <= 2) runs++; was = q.v; } }); assert.ok(near >= HEEL.legs, `in the legs: ${near}`); assert.ok(far < 4.2, `left behind at ${speed}: ${far}`); if (speed < 2) assert.ok(runs > 3, 'no little runs: ' + runs); }
});
test('it never stands in a trunk or a person, and gets round a row of them', () => {
  const shapes = []; for (let i = 0; i < 14; i++) shapes.push({ x: (i % 2 ? 0.9 : -0.9), z: i * 1.4 + 2, r: 0.35 }); const H = makeHeel({ x: 0.7, z: -0.6, rand: dice(7) }), you = { x: 0, z: 0, heading: 0, speed: 1.6 }, mate = { x: 1.6, z: 4, heading: 0, speed: 0 }; let worst = -9, legs = 9, d = 0;
  go(H, you, 14, (t) => { mate.x = 1.6 + Math.sin(t); mate.z = you.z; }, { shapes, people: [mate], seen: (q) => { for (const s of shapes) worst = Math.max(worst, inside(s, q.x, q.z, 0)[0]); legs = Math.min(legs, Math.hypot(q.x - mate.x, q.z - mate.z)); d = Math.hypot(q.x - you.x, q.z - you.z); } }); assert.ok(worst < 0, 'in a trunk by ' + worst); assert.ok(legs > HEEL.legs - 0.06, 'through the other one: ' + legs); assert.ok(d < 3, 'held up: ' + d);
});
test('one who walks right at it: it is out of the way', () => { const H = makeHeel({ x: 0, z: 3, rand: dice(3) }), you = { x: 0, z: 0, heading: 0, speed: 1.6 }; let near = 9; go(H, you, 3, null || (() => {}), { seen: (q) => { near = Math.min(near, Math.hypot(q.x - you.x, q.z - you.z)); } }); assert.ok(near > HEEL.legs, String(near)); });
test('you stand still: it comes, looks about you, and lies down; told to stay, it stays', () => {
  const H = makeHeel({ x: 4, z: 0, rand: dice(5) }), you = { x: 0, z: 0, heading: 0, speed: 0 }; let rest = 0, last = null; go(H, you, 60, () => {}, { seen: (q) => { if (q.mood === 'rest') rest++; last = q; } }); assert.ok(rest > 100, 'it never lay down'); assert.ok(Math.hypot(last.x, last.z) < 2.2);
  const x = H.at.x; you.speed = 1.6; go(H, you, 6, () => {}, { stay: true }); assert.ok(Math.abs(H.at.x - x) < 0.8); go(H, you, 1, () => {}, {}); assert.ok(H.at.mood === 'idle');
});
test('called, it comes right up before you', () => { const H = makeHeel({ x: -2, z: -2, rand: dice(5) }), you = { x: 0, z: 0, heading: 0, speed: 0 }; go(H, you, 5, () => {}, { call: true }); assert.ok(H.at.z > 0.5 && Math.abs(H.at.x) < 0.4, H.at.x + ' ' + H.at.z); });
test('its speed is what it covers, so that its feet do not slide', () => { const H = makeHeel({ x: 1, z: -1, rand: dice(2) }), you = { x: 0, z: 0, heading: 0, speed: 1.6 }; let x = 1, z = -1, worst = 0; go(H, you, 20, (t) => { you.heading = t * 0.4; }, { seen: (q) => { const v = Math.hypot(q.x - x, q.z - z) / DT; x = q.x; z = q.z; worst = Math.max(worst, Math.abs(v - q.v)); } }); assert.ok(worst < 0.6, String(worst)); });
test('set down right before your feet it moves off to its own distance bit by bit, not in one frame', () => {
  const H = makeHeel({ x: 0, z: 0.36, size: { long: 0.5, wide: 0.18 }, rand: () => 0.5 }), you = { x: 0, z: 0, heading: 0, speed: 0 }; H.leap(0, 0.36, 1.5); let x = 0, z = 0.36, most = 0, d = 0; for (let i = 0; i < 90; i++) { const o = H.step(1 / 30, { you }); most = Math.max(most, Math.hypot(o.x - x, o.z - z)); x = o.x; z = o.z; d = Math.hypot(x, z); }
  assert.ok(most < 0.05, 'a step of ' + most); assert.ok(d > HEEL.legs, 'still at ' + d);
});
test('it does not come into the lab: it waits beside the door, two of them on either side, lies down there, and is at your heels again as you come out', () => {
  for (const turn of [0, 2.07, -1.3]) for (const [long, wide] of [[0.5, 0.15], [2.2, 0.8]]) for (const n of [0, 1]) {
    const lab = { x: 40, z: -7, r: 12.5, out: [Math.sin(turn), Math.cos(turn)] }, on = (r, s = 0) => ({ x: lab.x + lab.out[0] * r + lab.out[1] * s, z: lab.z + lab.out[1] * r - lab.out[0] * s }), wall = { x: lab.x, z: lab.z, r: lab.r }, H = makeHeel({ ...on(18, 1), size: { long, wide }, rand: dice(5 + n) }), you = { ...on(17), heading: turn + Math.PI, speed: 1.6 }; let q = null, least = 99, lay = false;
    const step = (secs) => { for (let t = 0; t < secs; t += DT) { you.x += Math.sin(you.heading) * you.speed * DT; you.z += Math.cos(you.heading) * you.speed * DT; const waits = atLab(lab, you); q = H.step(DT, { you: waits ? doorSpot(lab, n) : you, people: [you], shapes: [wall], waits }); least = Math.min(least, Math.hypot(q.x - lab.x, q.z - lab.z)); lay ||= waits && q.mood === 'rest'; } };
    step(8); you.speed = 0; step(45); const w = doorSpot(lab, n), side = Math.abs((q.x - lab.x) * lab.out[1] - (q.z - lab.z) * lab.out[0]); assert.ok(atLab(lab, you)); assert.ok(least >= lab.r, `in the lab: ${least}`); assert.ok(Math.hypot(q.x - w.x, q.z - w.z) < 0.6, 'at its place'); assert.ok(lay, 'lies down there'); assert.ok(side > 0.9, 'not in the way of the door: ' + side);
    you.heading = turn; you.speed = 1.6; step(9); assert.ok(!atLab(lab, you) && Math.hypot(q.x - you.x, q.z - you.z) < 3.2, 'comes with you again');
  }
  const lab = { x: 0, z: 0, r: 12.5, out: [0, 1] }, a = doorSpot(lab, 0), b = doorSpot(lab, 1); assert.ok(a.x > DOOR.side - 0.01 && b.x < -DOOR.side + 0.01 && !atLab(lab, a));
});
test('held on a spot, or going to and fro before a wall, it says that it makes nothing, however much it wants to come; free, it makes its way', () => {
  for (const [how, bar] of [['held', (a, b) => [a, b]], ['to and fro', (() => { let n = 0; return (a, b) => [a + (n++ % 2 ? 0.06 : -0.06), b]; })()]]) { const H = makeHeel({ x: 0, z: 0, rand: dice(4) }), you = { x: 0, z: 9, heading: 0, speed: 0 }; for (let t = 0; t < 4; t += DT) H.step(DT, { you, people: [you], bar }); assert.ok(H.at.going && H.at.v > 1, how + ': it wants to come'); assert.ok(H.at.made < 0.3, how + ': ' + H.at.made); }
  const H = makeHeel({ x: 0, z: 0, rand: dice(4) }), you = { x: 0, z: 9, heading: 0, speed: 4 }; go(H, you, 4); assert.ok(H.at.made > 2, 'free: ' + H.at.made); H.leap(5, 5); assert.ok(H.at.made > 1, 'set down elsewhere it begins anew');
});
