// What still glows when the power is out (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, sideOf, kept } from '../plan.js';
import { building } from '../building.js';
import { LAMPS, LIGHT, BED, LAMP_GLSL, placed, cutLamps } from '../emergency.js';
const S = PLAN.sphere, SET = LAMPS.map((L) => ({ L, ...placed(L) })), src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strength = (ball) => { cutLamps(ball); const out = SET.map((q, i) => LIGHT.at.value[i * 4 + 3]); cutLamps(null); return out; };

test('a few, so that dark stays dark: one battery lamp in each room left whole that is on the way, a few along the hallway, and an EXIT over the door out of both rooms', () => {
  const lamps = (r) => LAMPS.filter((L) => L.room === r && ['slant', 'wall'].includes(L.kind)).length, signs = LAMPS.filter((L) => ['over', 'flat'].includes(L.kind));
  assert.equal(lamps('control'), 1); assert.equal(lamps('machine'), 1); assert.ok(lamps('hall') >= 4 && lamps('hall') <= 6); assert.equal(LAMPS.length, lamps('control') + lamps('machine') + lamps('hall') + signs.length);
  assert.deepEqual(signs.map((L) => L.room).sort(), ['control', 'machine']); for (const L of signs) assert.ok(PLAN.doors.some(([x, z, , a]) => x === L.x && z === L.z && a === L.room), 'no door under the sign in ' + L.room);
  // (and each is really among the building's pieces)
  const all = building().rooms.flatMap((r) => r.pieces); assert.equal(all.filter((p) => p.piece === 'labBattery').length, LAMPS.length - signs.length); assert.equal(all.filter((p) => p.piece === 'labExit').length, signs.length);
});
test('all hang over head height, inside their own room, off the walls beside the fabricator lab and the capacitor room', () => {
  for (const { L, box: b, lights: f, at, way } of SET) {
    assert.ok(b[1] > 2.3, L.room + ' ' + b[1]); assert.ok(b[0] >= f[0] && b[3] <= f[1] && b[2] >= f[2] && b[5] <= f[3], L.room + ': ' + b); assert.ok(at[0] > f[0] && at[0] < f[1] && at[2] > f[2] && at[2] < f[3]);
    assert.ok(Math.abs(Math.hypot(...way) - 1) < 1e-9); assert.ok((at[0] + way[0] - (f[0] + f[1]) / 2) ** 2 + (at[2] + way[2] - (f[2] + f[3]) / 2) ** 2 < (at[0] - (f[0] + f[1]) / 2) ** 2 + (at[2] - (f[2] + f[3]) / 2) ** 2, L.room + ' looks into its wall');
    if (L.room === 'hall') assert.ok(Math.abs(L.x) !== 14);
  }
});
test('a lamp the ball cut through, or took, does not glow; one wholly inside it does', () => {
  assert.ok(strength(null).every((v) => v > 0)); let cut = 0, gone = 0, whole = 0;
  for (let r = 8; r <= 17; r += 0.25) for (const x of [-6, -2, 0, 3]) for (const y of [0, 3.5, 7]) { const B = { r, x, y, z: x / 3 }; strength(B).forEach((v, i) => { const s = sideOf(B, ...SET[i].box); if (s === 1) { whole++; assert.ok(v > 0); } else { if (s) gone++; else cut++; assert.equal(v, 0, LAMPS[i].room + ' at ' + LAMPS[i].x); } }); }
  assert.ok(cut > 20 && gone > 100 && whole > 100, [cut, gone, whole].join());
});
test('after the experiment a person finds the way: a working lamp near, in the same room, all along what is left of it', () => {
  const on = strength(S), near = (x, z) => Math.min(...SET.filter((q, i) => on[i] > 0 && x > q.lights[0] && x < q.lights[1] && z > q.lights[2] && z < q.lights[3]).map((q) => Math.hypot(q.at[0] - x, q.at[2] - z)));
  for (let z = 6.5; z < 10; z += 0.25) assert.ok(near(0, z) < 3.5, 'control room ' + z);
  for (let x = -5; x <= 5; x += 0.5) for (const z of [-5, 5]) assert.ok(near(x, z) < 13, `machine room ${x},${z}: ${near(x, z)}`);
  let n = 0; for (let x = -14; x <= 14; x += 0.5) for (const z of [-8, 11]) if (kept(S, x, 0, z) && kept(S, x, 2.5, z)) { n++; assert.ok(near(x, z) < 6, `hallway ${x},${z}: ${near(x, z)}`); } assert.ok(n > 50, '' + n);
});
test('with the power on they do not glow, and it is only the kit\'s dimmed light that turns them on', () => {
  const e = src('emergency.js'), c = src('calm.js'); assert.match(e, /if \( uOut \* uLampLit < 0\.5 \) return e;/); assert.match(e, /lampOn = uOut;/); assert.match(c, /const OUT = \{ get value\(\) \{ return KU\.bakeGain\.value < 0\.5 \? 1 : 0; \} \};/);
  // (the page turns it that far down, and no further than that is off)
  const [, off] = src('lab.js').match(/KU\.bakeGain\.value = on \? k : ([\d.]+) \* k;/); assert.ok(+off < 0.5); assert.match(src('lab.js'), /k = on \? Math\.max\(0\.52, charge\.light \* low\) : day/);      // (charge.js: how far the lamps sink as the machine charges, charge.test.mjs)
  assert.match(src('README.md'), /emergency\.js/);
});
// (a game sets a bed up in the control room, with a lamp over it: mathozoic-island/src/cot.js. In the lab there is none)
test('the lamp over a bed: none in the lab, and where there is one its light stays in the control room', () => {
  assert.deepEqual([...BED.at.value], [0, 0, 0, 0]); const r = PLAN.rooms.find((q) => q.id === 'control'), box = LAMP_GLSL.match(/uBedAt\.w <= 0\.0 \|\| p\.x < (-?[\d.]+) \|\| p\.x > (-?[\d.]+) \|\| p\.z < (-?[\d.]+) \|\| p\.z > (-?[\d.]+)/); assert.deepEqual(box.slice(1).map(Number), [...r.x, ...r.z]);
  for (const f of ['emergency.js', 'onpeople.js']) assert.match(src(f), /bedOn\( v(DayW|LabAt), /, f);
});
