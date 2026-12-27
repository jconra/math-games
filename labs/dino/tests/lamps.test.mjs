// Lamps at night (labs/dino/lamps.js): the plain sums: how bright, and what a wall and a trunk keep in the dark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rowOf, past, glowAt, makeLamps, LAMP, LAMPS } from '../lamps.js?v=2';

const lamp = { x: 0, y: 2.5, z: 0, reach: 20, power: 20 };
const wall = (o = {}) => ({ x: 0, z: 5, r: 0.16, heading: Math.PI / 2, half: 6, top: 2, ...o });          // (five metres to +z, along x, its top half a metre under the lamp)

test('it is brightest near and nothing past its reach', () => {
  const at = (d) => glowAt(lamp, 0, 2.5, d); assert.ok(at(1) > at(3) && at(3) > at(10) && at(10) > 0); assert.equal(at(20.1), 0);
});
test('a cone lights only the way it points, with a soft edge', () => {
  const c = { ...lamp, dir: [0, -0.3, 1], half: 0.4, soft: 0.2 }, on = glowAt(c, 0, 2.5 - 1.5, 5), edge = glowAt(c, Math.tan(0.5) * 5.2, 1, 5);
  assert.ok(on > 0.3); assert.equal(glowAt(c, 0, 1, -5), 0); assert.ok(edge > 0 && edge < on * 0.8, `${edge} ${on}`);
});
test('behind a wall the ground is dark as far as the light passes over its top, and lit again past that', () => {
  const row = rowOf({ walls: [wall()] }, { ...lamp, skip: 0.35 }), ground = (z, x = 0) => past(row, x, -2.5, z);
  assert.equal(ground(4), 1); assert.equal(ground(6), 0); assert.equal(ground(12), 0);
  // (half a metre down over five metres: it comes to the ground at 25)
  assert.equal(ground(40), 1); assert.ok(past(row, 0, 0.5, 9) === 1, 'over the top');
  assert.equal(ground(-6), 1, 'the other way there is no wall'); assert.equal(past(row, 14, -2.5, 6), 1, 'and none past its end');
});
test('the same wall seen from any side: each heading gives the same row, turned', () => {
  for (const a of [0.3, 1.2, 2.5, 4, 5.9]) { const s = { x: Math.sin(a) * 5, z: Math.cos(a) * 5, r: 0.16, half: 3, heading: a + Math.PI / 2, top: 2 }, row = rowOf({ walls: [s] }, lamp); assert.equal(past(row, Math.sin(a) * 8, -2.5, Math.cos(a) * 8), 0); assert.equal(past(row, Math.sin(a + 1) * 8, -2.5, Math.cos(a + 1) * 8), 1); assert.equal(past(row, -Math.sin(a) * 8, -2.5, -Math.cos(a) * 8), 1); }
});
test('a trunk throws a thin shadow, its own post none, and a wall in front of it still does its own', () => {
  const row = rowOf({ walls: [wall()], trunks: [{ x: 0, z: 3, r: 0.25 }, { x: 0.1, z: 0, r: 0.12 }] }, lamp);
  assert.equal(past(row, 0, -2.5, 4.6), 0); assert.equal(past(row, 1.5, -2.5, 4), 1); assert.equal(past(row, 1.5, -2.5, 6), 0); assert.equal(past(row, 3, 0, 0.1), 1);
});
test('a trunk that leans is not cut off by its own shadow: what is lit of it fades, with no edge, and behind it the shadow is whole', () => {
  // (a palm 3 m off, 0.2 thick, leaning away 0.5 m in its first 2.6 m: its near side, from its foot up)
  const row = rowOf({ trunks: [{ x: 0, z: 3, r: 0.2 }] }, { x: 0, y: 0.8, z: 0, reach: 10 }); let was = 1; for (let y = 0; y <= 2.6; y += 0.1) { const v = past(row, 0, y - 0.8, 2.8 + 0.5 * y / 2.6); assert.ok(v > 0.8, `lit at ${y.toFixed(1)}: ${v}`); }
  for (let z = 2.8; z < 6; z += 0.1) { const v = past(row, 0, -0.7, z); assert.ok(was - v < 0.2, `no edge at ${z.toFixed(1)}: ${was} to ${v}`); was = v; } assert.equal(was, 0);
});
test('the nearest are lit, as many as the dial says, each comes up and goes down softly, and a taken one frees its place', () => {
  LAMPS.walls = { image: { data: new Float32Array(LAMP.rays * LAMP.most * 4) } };
  const isle = { near: () => ({ fences: [], built: [], trunks: [], boulders: [] }) }, L = makeLamps({ isle }), eye = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 9; i++) L.put('l' + i, { x: i * 5, y: 2, z: 0, reach: 8, power: 10, colour: [1, 0.5, 0.2] });
  L.step(0.1, eye); const first = LAMPS.all[8]; for (let i = 0; i < 20; i++) L.step(0.1, eye);
  assert.equal(L.lit, L.many); assert.equal(LAMPS.all[0], L.many); assert.ok(first > 0 && first < 5, 'not all at once'); assert.ok(Math.abs(LAMPS.all[8] - 10) < 1e-6);
  const xs = Array.from({ length: L.many }, (_, i) => LAMPS.all[4 + i * 12]).sort((a, b) => a - b); assert.deepEqual(xs, Array.from({ length: L.many }, (_, i) => i * 5));
  for (let i = 0; i < 9; i++) L.dim('l' + i, 0); for (let i = 0; i < 20; i++) L.step(0.1, eye); assert.equal(LAMPS.all[0], 0);
  assert.equal(L.at(0, 2, 0.5), 0); L.dim('l0', 1); assert.ok(L.at(0, 2, 0.5) > 1); L.take('l0'); assert.equal(L.at(0, 2, 0.5), 0);
});
test('one that is carried slowly has its shadows worked out again on the way, not each frame; one put somewhere else at once', () => {
  let asked = 0; const isle = { near: () => { asked++; return { fences: [], built: [], trunks: [{ x: 0, z: 3, r: 0.3, top: 9 }], boulders: [] }; } }, L = makeLamps({ isle }), eye = { x: 0, y: 2, z: 0 }, put = (x) => L.put('t', { x, y: 1, z: 0, reach: 8, power: 10 }); const q = put(0); L.step(1 / 60, eye); assert.equal(asked, 1);
  // (walking pace: 2 cm a frame, a second long)
  for (let i = 1; i <= 60; i++) { put(i * 0.022); L.step(1 / 60, eye); assert.ok(Math.abs(q.x - q.at[0]) < 0.2, 'its shadows are where it is'); } assert.ok(asked > 6 && asked < 18, 'asked ' + asked); const n = asked; for (let i = 0; i < 60; i++) L.step(1 / 60, eye); assert.ok(asked <= n + 1, 'and not when it stands');
  const m = asked; put(20); L.step(1 / 60, eye); assert.equal(asked, m + 1); assert.equal(q.at[0], 20); L.dispose();
});
test('a trunk beside a fire is lit at its foot and is in the night again some metres up; the ground takes no less for it', () => {
  const fire = { x: 0, y: 0.95, z: 0, reach: 11, power: 85, k: 1, row: null }, up = (h) => glowAt(fire, 0, h, 2.5); assert.ok(up(1) > 5); assert.ok(up(3) > up(1) * 0.3 && up(3) < up(1) * 0.7); assert.ok(up(5) < up(1) * 0.08, String(up(5) / up(1))); for (let h = 1; h < 8; h += 0.25) assert.ok(up(h + 0.25) < up(h) && up(h) - up(h + 0.25) < up(1) * 0.2, 'it fades, with no edge');
  assert.ok(glowAt(fire, 0, 0, 2.5) > 5);
});
test('every plant that takes lamplight says what of it is a leaf, lit from both sides, and what is bark, lit on one', () => {
  const s = readFileSync(new URL('../../flora/lib/flora.js', import.meta.url), 'utf8'), n = (w) => s.split(w).length - 1; assert.ok(n('#define LAMP_ALB') >= 3); assert.equal(n('#define LAMP_SOFT'), n('#define LAMP_ALB')); assert.ok(s.includes('#define LAMP_SOFT (1.0 - bark)'));
});
