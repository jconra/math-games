// What stops a walker (src/stops.js), the door by hand (src/door.js), people in the dark (src/light.js), what is heard (src/sounds.js), where the lab lands.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeWays, mayStand, paceIn, lineTo, OUT } from '../src/stops.js';
import { openAt, shutAt, makeDoor, offer, DOOR } from '../src/door.js';
import { partOf, pastLens, LENS } from '../src/light.js';
import { loudAt, airOf, throughDoor, SOUNDS, UNDERFOOT } from '../src/sounds.js';
import { surfaceOf, makeFeet } from '../src/feet.js';
import { landing, pick, PICKS } from '../src/place.js';
import { LANDING } from '../../labs/dino/clearing.js';
import { DOOR as PLANDOOR } from '../../labs/wormhole/places.js';

// (a flat land with one trunk, one animal, one boulder and a pond that deepens to the east of x = 20)
const land = { heightAt: (x, z) => (x > 20 ? -(x - 20) * 0.3 : 0), waterDepthAt: (x) => Math.max(0, (x - 20) * 0.3), near: (x, z, r) => ({ trunks: [{ x: 0, z: 5, r: 0.4 }].filter((t) => Math.hypot(t.x - x, t.z - z) < r + t.r), animals: [{ id: 1, x: 6, y: 0, z: 5, heading: Math.PI / 2, half: 1, wide: 1.2, long: 3, air: 0 }].filter((t) => Math.hypot(t.x - x, t.z - z) < r + 2), boulders: [{ x: -6, z: 5, r: 1 }] }) };
const v = (x, z) => ({ x, y: land.heightAt(x, z), z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; }, copy(p) { return this.set(p.x, p.y, p.z); } });
const walls = { move(p, dx, dz) { p.x += dx; p.z += dz; p.y = land.heightAt(p.x, p.z); return Math.hypot(dx, dz); }, floorAt: (x, z) => land.heightAt(x, z), free: () => true, reach: (f, d, l) => l, solidAt: () => false };
const ways = makeWays({ walls, land: () => land }), go = (x, z, dx, dz, n = 300) => { const p = v(x, z); for (let i = 0; i < n; i++) { ways.newFrame(); ways.move(p, dx, dz, 0.28); } return p; };

// (a room with a roof over it, its doorway at z = 0, 1 m wide: asked with no height, its highest floor is the roof)
test('your partner can tell the way out of the door is clear, under the roof and out onto the ground', () => {
  const roofed = { ...walls, floorAt: (x, z, top, drop) => (z < 0 && top > 3 ? 3 : 0), free: (x, y, z) => y > 2 || !(Math.abs(z) < 0.3 && Math.abs(x) > 0.5) }, W = makeWays({ walls: roofed, land: () => ({ ...land, near: () => ({ trunks: [], animals: [], boulders: [] }) }) });
  assert.equal(W.clear(0, -1, 0, 3, 0), true, 'straight out'); assert.equal(W.clear(0.9, -1, 0.9, 3, 0), false, 'the wall beside the doorway'); assert.equal(W.clear(0, 3, 0, -1, 0), true, 'and in again'); assert.equal(W.clear(0, 3, 4, 3), true, 'on the ground, no height given');
});
test('a trunk, an animal and a boulder stop a walker', () => {
  const t = go(0, 0, 0, 0.05); assert.ok(Math.hypot(t.x, t.z - 5) >= 0.69, 'into the trunk'); const a = go(6, 0, 0, 0.05); assert.ok(a.z <= 5 - 0.6 - 0.3 + 0.02 || Math.abs(a.x - 6) > 1.5, 'into the animal at ' + a.x + ', ' + a.z); const b = go(-6, 0, 0, 0.05); assert.ok(Math.hypot(b.x + 6, b.z - 5) >= 1.29 && b.z < 5, 'into the boulder at ' + b.x + ', ' + b.z);
});
test('the shallows are waded, slower the deeper; water past the waist stops you, and you can always walk back out', () => {
  const p = go(19, 0, 0.05, 0, 900); assert.ok(land.waterDepthAt(p.x) > OUT.waist * 0.8 && land.waterDepthAt(p.x) <= OUT.waist + 1e-6, 'stopped at a depth of ' + land.waterDepthAt(p.x)); assert.equal(paceIn(0), 1); assert.ok(paceIn(0.5) < 0.9); assert.ok(Math.abs(paceIn(OUT.waist) - OUT.slow) < 1e-9);
  assert.ok(go(30, 0, -0.05, 0, 900).x < 21, 'someone set down too deep comes out'); assert.ok(!mayStand(land, 24, 0, 24.1, 0)); assert.ok(mayStand(land, 24.1, 0, 24, 0));
});
test('who brushes along a trunk leaves tracks the next can walk, each to the next', () => { const p = v(-0.2, 3), T = [[p.x, p.z]]; for (let i = 0; i < 400 && p.z < 8; i++) { ways.newFrame(); ways.move(p, 0, 0.03, 0.28); const q = T[T.length - 1]; if (Math.hypot(p.x - q[0], p.z - q[1]) > 0.35) T.push([p.x, p.z]); } assert.ok(p.z > 7.9, 'round it, to ' + p.z); let touched = 0; for (let i = 1; i < T.length; i++) { if (Math.hypot(T[i][0], T[i][1] - 5) < 0.73) touched++; assert.ok(ways.clear(...T[i - 1], ...T[i]), T[i - 1] + ' to ' + T[i]); } assert.ok(touched > 0); });
test('a bank is the same for a slow walker and a runner, at any number of pictures a second, and for who comes after you', () => {
  for (const g of [0.8, 1.1, 1.5, 1.95, 2.05, 2.6]) { const hill = { heightAt: (x) => Math.max(0, x) * g, waterDepthAt: () => 0 }, may = [0.002, 0.011, 0.027, 0.05, 0.08, 0.15, 0.3].map((l) => mayStand(hill, 1, 0, 1 + l, 0)); assert.ok(may.every((m) => m === may[0]), `${g}: ${may}`); assert.equal(may[0], g < 2); }
  // (a floor laid over the ground: the step itself, as ever)
  const lab = { heightAt: (x) => (x > 1 ? 0.3 : 0), ground: () => 0, waterDepthAt: () => 0 }; assert.ok(!mayStand(lab, 0.99, 0, 1.04, 0)); assert.ok(mayStand(lab, 1.3, 0, 1.35, 0));
});
test('ground too steep stops you; a slope that can be walked does not', () => { const hill = (k) => ({ heightAt: (x) => Math.max(0, x) * k, waterDepthAt: () => 0 }); assert.ok(mayStand(hill(0.9), 1, 0, 1.05, 0)); assert.ok(!mayStand(hill(2.2), 1, 0, 1.05, 0)); assert.ok(mayStand(hill(2.2), 1.05, 0, 1, 0)); });
test('the camera\'s line stops at a boulder and never at a trunk (the island takes that away), and goes over a low one', () => {
  assert.equal(ways.reach({ x: 0, y: 1.5, z: 3 }, { x: 0, y: 0, z: 1 }, 5), 5); assert.ok(Math.abs(ways.reach({ x: -6, y: 0.5, z: 3 }, { x: 0, y: 0, z: 1 }, 5) - 0.85) < 0.15); assert.ok(!ways.behind(0, 4).some((q) => q.z === 5 && q.x === 0)); assert.ok(ways.near(0, 4).some((q) => q.x === 0)); const s = { x: 0, z: 3, r: 0.5, top: 1 }; assert.equal(lineTo(s, { x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: 1 }, 6), 6); assert.ok(lineTo(s, { x: 0, y: 0.6, z: 0 }, { x: 0, y: 0, z: 1 }, 6) < 2.5);
});
test('indoors, while the lab is still in its yard, only the lab\'s own walls count', () => { const W = makeWays({ walls, land: () => null }), p = v(0, 0); for (let i = 0; i < 200; i++) W.move(p, 0, 0.05, 0.28); assert.ok(p.z > 9.9); assert.equal(W.wading(30, 0), 0); });

test('the door by hand: it sticks, slides and slows as its sound has it, and shuts in its own time', () => {
  assert.equal(openAt(0), 0); assert.equal(openAt(DOOR.open), 1); assert.ok(openAt(0.3) < 0.05 && openAt(0.05) > 0, 'it begins to move with the sound'); let last = -1; for (let t = 0; t <= 1.6; t += 0.01) { assert.ok(openAt(t) >= last - 1e-9); assert.ok(openAt(t) - Math.max(0, last) < 0.03); last = openAt(t); } assert.ok(openAt(1.45) > 0.98); assert.equal(shutAt(0), 1); assert.equal(shutAt(DOOR.shut), 0);
  const D = makeDoor(); assert.equal(D.step(1), 0, 'never by itself'); D.use(); assert.ok(!D.use(), 'not turned back while it moves'); for (let i = 0; i < 60; i++) D.step(1 / 30); assert.equal(D.at, 1); assert.ok(!D.moving); D.use(); for (let i = 0; i < 60; i++) D.step(1 / 30); assert.equal(D.at, 0);
});
test('the sign: near the door and looking at it, from both sides; it is never shut on anyone or between you two', () => {
  const at = { door: [PLANDOOR.at[0], PLANDOOR.at[2]], moving: false, open: false, p: [0, 9], facing: 0.9, still: true, others: [[0.95, 9.05]] };
  assert.equal(offer(at), 'open'); assert.equal(offer({ ...at, p: [0, 11.2], others: [[0, 12]] }), 'open'); assert.equal(offer({ ...at, p: [0, 7] }), null); assert.equal(offer({ ...at, facing: -0.5 }), null); assert.equal(offer({ ...at, moving: true }), null);
  // (having just opened it, you are not asked to shut it until you have stepped away or gone through)
  { const D = makeDoor(), d = [0, 10]; D.use(); D.where([0, 8.7], d); for (let i = 0; i < 60; i++) D.step(1 / 30); assert.equal(D.moving, false); assert.equal(D.where([0, 8.7], d), true); assert.equal(offer({ ...at, open: true, just: true }), null); assert.equal(D.where([0, 11], d), false, 'gone through'); D.use(); D.where([0, 11], d); for (let i = 0; i < 60; i++) D.step(1 / 30); assert.equal(D.where([0, 11.2], d), true); assert.equal(D.where([0, 13], d), false, 'stepped away'); }
  assert.equal(offer({ ...at, open: true }), 'shut'); assert.equal(offer({ ...at, open: true, others: [[0, 10.1]] }), null); assert.equal(offer({ ...at, open: true, others: [[0, 13]] }), null); assert.equal(offer({ ...at, open: true, p: [0, 9.8] }), null); assert.equal(offer({ ...at, open: true, still: false }), null);
});
test('people take the page\'s light outdoors, and in the dark room the room\'s own, going over from one to the other through the doorway', () => {
  assert.deepEqual(partOf({ inside: true, power: true }), { share: 1, dark: 0 }); assert.equal(partOf({ inside: true, power: true, lamps: 0.7 }).share, 0.7); assert.deepEqual(partOf({ inside: false }), { share: 1, dark: 0 }); assert.deepEqual(partOf({ inside: true, door: 0, d: 2 }), { share: 0, dark: 1 });
  // (under the roof where the lab was cut open: all of it at the edge, less and less further in, and the room's own the more)
  { let was = partOf({ inside: true, cut: 0 }); assert.deepEqual(was, { share: 1, dark: 0 }); for (let c = 0; c < 6; c += 0.05) { const p = partOf({ inside: true, cut: c }); assert.ok(p.share <= was.share + 1e-9 && was.share - p.share < 0.08 && p.dark >= was.dark - 1e-9); was = p; } assert.deepEqual(was, { share: 0, dark: 1 }); }
  assert.deepEqual(partOf({ inside: true, door: 1, d: 3 }), { share: 0, dark: 1 });
  for (const door of [0, 0.5, 1]) { let was = partOf({ inside: true, door, d: -1 }); for (let d = -1; d < 4; d += 0.05) { const p = partOf({ inside: true, door, d }); assert.ok(p.share <= was.share + 1e-9 && was.share - p.share < 0.12 && p.dark >= was.dark - 1e-9 && p.dark - was.dark < 0.12, `${door} ${d}`); was = p; } }
});
test('what is heard: whole up close, nothing past its reach, the day\'s air going over into the night\'s with the sun', () => {
  const S = SOUNDS['were ready']; assert.equal(loudAt(S, 2), 1); assert.ok(loudAt(S, 8) < 0.55 && loudAt(S, 8) > 0.4); assert.equal(loudAt(S, 41), 0); assert.equal(airOf(30).night, 0); assert.equal(airOf(30).day, 1); assert.ok(airOf(-7).day < 1e-9 && airOf(-7).night > 0.999); const m = airOf(0); assert.ok(Math.abs(m.day - m.night) < 1e-9);
  assert.ok(throughDoor(true, 0) < 0.3); assert.equal(throughDoor(false, 0), 1); assert.equal(throughDoor(true, 1), 1);
  for (const [k, w] of [['metal', { inside: true }], ['splash', { inside: false, depth: 0.3 }], ['sand', { sand: true }], ['dirt', { bare: true }], ['grass', {}], ['wood', { boards: true }]]) { assert.equal(surfaceOf(w), k); assert.ok(UNDERFOOT[k]); }
});
test('a foot is heard as it lands, in a step or put down on the spot; with nothing underfoot, on a ladder, never', () => {
  const said = [], F = makeFeet({ play: (n) => said.push(n), rand: () => 0.5 }), P = { landed: true }, a = { time: 0, getClip: () => ({ duration: 1 }) }, w = { who: P, c: { person: { curName: 'Walk', cur: a } }, surface: () => on }, walk = (...L) => { for (a.time of L) F.update([w]); }; let on = 'grass';
  F.update([w]); assert.deepEqual(said.splice(0), ['grass']); on = null; P.landed = true; walk(0.02, 0.05, 0.5, 0.56); assert.deepEqual(said, []); assert.equal(P.landed, false, 'nor afterwards'); on = 'wood'; walk(0.02, 0.05); assert.deepEqual(said, ['wood']);
});
test('a new game lands at a place picked at random, the same one for the whole page; a number asks for that one, and one that is not there for the first', () => {
  LANDING.forEach((p, i) => { const L = landing(i); assert.deepEqual([L.n, L.x, L.y, L.z, L.heading], [i, p.x, p.y, p.z, p.heading]); }); assert.equal(landing(99).n, 0); assert.equal(landing(NaN).n, 0);
  const L = landing(); assert.ok(PICKS.includes(L.n)); for (let i = 0; i < 20; i++) assert.equal(landing().n, L.n); assert.equal(landing(2).n, 2); assert.equal(landing().n, L.n);
  // (every place that lacks nothing can come up, each as often as another; one that lacks something never)
  const got = new Map(); for (let i = 0; i < 700; i++) { const n = pick(() => (i + 0.5) / 700); got.set(n, (got.get(n) || 0) + 1); } assert.deepEqual([...got.keys()].sort((a, b) => a - b), PICKS); for (const n of got.values()) assert.ok(Math.abs(n - 700 / PICKS.length) <= 1); assert.ok(PICKS.includes(pick(() => 0.9999999999999999))); for (const n of PICKS) assert.ok(!LANDING[n].lacks);
});
test('a game saved before the places were picked at random opens where it was made: the first three keep their numbers and their places', () => {
  const was = [[791.015625, 9.765625, 25.33], [-560.546875, -279.296875, 4.7], [400.390625, 947.265625, 339.97]]; was.forEach((p, n) => { const L = landing(n); assert.deepEqual([L.x, L.z, L.y], p); }); assert.equal(landing(0).heading, 2.07);
});
test('whoever stands right before the lens is not drawn there, and comes back softly', () => { const p = { x: 0, y: 0, z: 0 }, at = (d, y = 1.6) => pastLens({ x: d, y, z: 0 }, p); assert.equal(at(LENS[0]), 0); assert.equal(at(LENS[1]), 1); assert.ok(at(0.65) > 0.3 && at(0.65) < 0.7); assert.equal(at(0, 3.5), 1, 'from above them'); assert.equal(at(0, 1), 0); });
