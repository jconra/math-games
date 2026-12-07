// The Ecosystem Lab's rules, checked without a browser.   nice -n 10 node --test labs/ecosystem/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../sim.js';
import { makeWorld, TPD, TPY, DPY, LOW, DEEP, FORD, LAND, lightAt, wetAt } from '../world.js';
import { settingsWith } from '../settings.js';

const landOf = (seed, over) => makeWorld(seed, settingsWith({ world: over || {} }).world);

// ---------------------------------------------------------------- the land ----
test('the same seed makes the same land, another seed another', () => {
  const a = landOf(5), b = landOf(5), c = landOf(6);
  assert.deepEqual(a.type, b.type); assert.deepEqual(a.cap[LOW], b.cap[LOW]);
  assert.notDeepEqual(a.type, c.type);
});
test('the river cuts the map in two, and the fords are the only way across', () => {
  const w = landOf(3, { fords: 2 });
  for (let y = 0; y < w.H; y++) {
    let wet = 0, ford = 0;
    for (let x = 0; x < w.W; x++) { const t = w.type[y * w.W + x]; if (t === DEEP) wet++; if (t === FORD) ford++; }
    assert.ok(wet + ford >= 2, `row ${y} has river`);
  }
  assert.equal(w.fordRows.length, 2);
  const none = landOf(3, { fords: 0 });
  assert.ok(!none.type.includes(FORD), 'no fords when asked for none');
  // both banks have land
  let west = 0, east = 0; for (let c = 0; c < w.N; c++) if (w.type[c] === LAND) { if (w.bank[c] === 0) west++; else if (w.bank[c] === 1) east++; }
  assert.ok(west > w.N * 0.25 && east > w.N * 0.25);
});
test('eaten plants grow back, faster near water and faster in the wet season', () => {
  const S = settingsWith({ world: { rainMove: 0 } }).world;
  const grown = (startTick) => {
    const w = makeWorld(2, S); let near = -1, far = -1;
    for (let c = 0; c < w.N; c++) if (w.type[c] === LAND && w.cap[LOW][c] > 100) { if (w.dry.d[c] <= 1.5 && near < 0) near = c; if (w.dry.d[c] > 20 && w.wet.d[c] > 14 && far < 0) far = c; }
    assert.ok(near >= 0 && far >= 0);
    const f0 = [near, far].map((c) => { w.amt[LOW][c] = w.cap[LOW][c] * 0.2; return 0.2; });
    for (let t = startTick; t < startTick + TPD * 2; t += 8) w.grow(t, 8 / TPD);
    return [near, far].map((c, i) => w.amt[LOW][c] / w.cap[LOW][c] - f0[i]);
  };
  const [nearWet, farWet] = grown(0), [nearDry, farDry] = grown(TPY / 2);
  assert.ok(nearWet > 0 && farWet > 0, 'it grows back');
  assert.ok(nearWet > farWet * 1.2, `near water ${nearWet.toFixed(3)} beats far from it ${farWet.toFixed(3)}`);
  assert.ok(farWet > farDry * 1.5, `the wet season ${farWet.toFixed(3)} beats the dry ${farDry.toFixed(3)}`);
});
test('plants never pass what the land can hold', () => {
  const w = landOf(4);
  for (let t = 0; t < TPY; t += 8) w.grow(t, 8 / TPD);
  for (let c = 0; c < w.N; c++) assert.ok(w.amt[LOW][c] <= w.cap[LOW][c] * 1.0001);
});
test('a day has a night, a year a wet and a dry season', () => {
  assert.ok(lightAt(TPD * 0.25) > 0.95 && lightAt(TPD * 0.75) < 0.05);
  assert.ok(wetAt(0) > 0.95 && wetAt(TPY / 2) < 0.05 && wetAt(TPY / 2, 0) === 1);
  assert.equal(TPY, TPD * DPY);
});

// ---------------------------------------------------------------- the whole run ----
// (everything a run is, boiled down to one number)
export function fingerprint(sim) {
  let h = 2166136261 >>> 0;
  const mix = (v) => { h ^= (Math.round(v * 1000) | 0); h = Math.imul(h, 16777619) >>> 0; };
  mix(sim.tick); for (const l of sim.world.amt) for (let c = 0; c < l.length; c += 7) mix(l[c]);
  for (const a of sim.animals) { mix(a.x); mix(a.y); mix(a.energy || 0); mix(a.id || 0); }
  mix(sim.rng.state);
  return h;
}
test('the same seed gives the same run, a different seed a different one', () => {
  const run = (seed) => { const s = makeSim({ seed, world: { w: 96 } }); for (let i = 0; i < 400; i++) s.step(); return fingerprint(s); };
  assert.equal(run(11), run(11));
  assert.notEqual(run(11), run(12));
});
