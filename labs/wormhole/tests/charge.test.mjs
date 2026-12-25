// The machine charging (charge.js): what it does in its five seconds, and where its light comes (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { CHARGE, WHEN, COILS, LAMPS, doneAt, readAt, lightAt, comesTo, COUNT, saidAt } from '../charge.js';
import { WINDOW } from '../places.js'; import { SCREENS } from '../words.js'; import { DIALS } from '../dials.js';

test('held, the clock says what it always said; let go, it runs down to the last five seconds and counts each of them, the last three as they are said, to nought at the flash', () => {
  assert.equal(readAt(null), '00:10:00'); assert.deepEqual([5, 4.9, 4, 3.5, 3.1, 2.01, 1.7, 1, 0.5, 0.3, 0].map((t) => +readAt(t).slice(-2)), [5, 5, 4, 4, 3, 3, 2, 2, 2, 1, 0]);
  // (the last three as they are said: COUNT)
  for (const n of [3, 2, 1]) assert.ok(Math.abs(saidAt(n) - (COUNT.secs - COUNT.at[n])) < 1e-9); assert.ok(COUNT.secs < CHARGE.secs);
  let was = 601; for (let t = 6.6; t > 5; t -= 1 / 60) { const [h, m, s] = readAt(t, 6.6).split(':').map(Number), n = h * 3600 + m * 60 + s; assert.ok(n <= was && n >= 5, readAt(t, 6.6)); was = n; } assert.ok(was < 9);
  // (let go with little time left it still begins from where it was held)
  assert.ok(readAt(5.9, 5.9) === '00:10:00');
});
test('something is seen from the first tenth of a second to the last, and more and more of it', () => {
  assert.equal(doneAt(null), 0); assert.equal(doneAt(6), 0); assert.equal(doneAt(0), 1); let was = 0; for (let k = 0.02; k <= 1; k += 0.02) { const v = lightAt(k); assert.ok(v > was + 0.002, `${k}: ${v}`); was = v; } assert.ok(Math.abs(lightAt(1) - 1) < 1e-9);
  // (never half a second in which nothing new lights)
  const at = [WHEN.bars, WHEN.ring, WHEN.arc, WHEN.arc + 0.08, WHEN.arc + 0.16, ...Array.from({ length: COILS }, (_, i) => WHEN.coil(i)), ...Array.from({ length: LAMPS }, (_, i) => WHEN.lamp(i))].sort((a, b) => a - b); for (let i = 1; i < at.length; i++) assert.ok((at[i] - at[i - 1]) * CHARGE.secs < 0.51, at.join()); assert.ok(at.at(-1) > 0.83 && at.at(-1) < 0.95);
  for (let i = 1; i < COILS; i++) assert.ok(WHEN.coil(i) > WHEN.coil(i - 1)); assert.ok(CHARGE.dim * (1 - 0) - (1 - CHARGE.dim) * 0.12 > 0.5, 'the lamps never sink so far that the power is taken to be out');
});
test('its light falls round the machine and in at the window onto whoever stands there, and through no wall', () => {
  const [x, , z] = WINDOW.at; assert.ok(comesTo([x, 1.5, z]) > 0.9, 'your chest at the window'); assert.ok(comesTo([0, 0, 9.4]) > 0 || comesTo([0, 0.5, 8.6]) > 0, 'the floor behind you'); assert.equal(comesTo([1.9, 1.5, 6.4]), 0); assert.equal(comesTo([0, 1.5, 10.5]), 0); assert.equal(comesTo([3, 1.5, 8]), 0); assert.equal(comesTo([7, 1.5, 0]), 0); assert.equal(comesTo([0, 1.5, -8]), 0);
  assert.ok(comesTo([5, 1, 0]) > 0.95); assert.ok(comesTo([1.2, 0, 0]) < 0.05, 'the lower coils keep it off the floor at their foot');
});
test('it hangs on a dial, and the screens have words to change', () => { assert.ok(DIALS.labCharge); assert.equal(DIALS.labCharge.tiers[0], 1); const T = SCREENS.terminal; assert.ok(T.lines.some((s) => s.includes('COUNTDOWN') && s.includes(T.waits))); assert.ok(T.lines.some((s) => s.includes('FIELD') && s.includes(T.field))); });
test('no power in its shaders is of anything that can fall below nothing: one such pixel is no number, and blackens the picture where the bright parts are spread', () => {
  const text = readFileSync(new URL('../charge.js', import.meta.url), 'utf8'), all = text.match(/\bpow\((?!d)[^\n]{0,14}/g); assert.ok(all.length >= 3); for (const p of all) assert.match(p, /^pow\( max\( 0\.0,/, p);
});
