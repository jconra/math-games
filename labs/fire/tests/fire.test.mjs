// The fire's sums (shared/fire/life.js), in plain numbers: what each state looks like, that the ready-made fires lay
// the logs they say inside their width, and that a lay is the same for the same seed. How it LOOKS is for eyes: the
// Fire Lab (labs/fire/) and its pictures.   node --test labs/fire/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRE_STATES, FIRE_SIZES, FIRE_DEFAULTS, LIFE, EMBER, fireLevels, layLogs, rngOf } from '../../../shared/fire/life.js';

test('the five states, in order, each with its life number', () => {
  assert.deepEqual(FIRE_STATES, ['cold', 'catching', 'burning', 'dying', 'embers']);
  for (const s of FIRE_STATES) assert.ok(s in LIFE, s);
});

test('laid cold: no heat, no flames, no char, no ash', () => {
  const L = fireLevels(0);
  assert.equal(L.heat, 0); assert.ok(L.flames <= 0.0001); assert.equal(L.char, 0); assert.equal(L.ash, 0);
});

test('burning: full heat and flames, all charred, no ash', () => {
  const L = fireLevels(1);
  assert.equal(L.heat, 1); assert.ok(Math.abs(L.flames - 1) < 1e-9); assert.equal(L.char, 1); assert.ok(L.ash < 0.01);
});

test('embers: the cracks still glow (dimmer), no flames, ash over the char', () => {
  const L = fireLevels(2);
  assert.ok(Math.abs(L.heat - EMBER) < 1e-9 && EMBER > 0.2 && EMBER < 0.6, 'dim, not out');
  assert.equal(L.flames, 0); assert.equal(L.ash, 1); assert.equal(L.char, 1);
});

test('catching: the heat only rises, the char spreads; dying: the heat only falls, the ash only comes', () => {
  let last = fireLevels(0);
  for (let L = 0.05; L <= 1.0001; L += 0.05) { const v = fireLevels(L); assert.ok(v.heat >= last.heat - 1e-9 && v.char >= last.char - 1e-9, 'catching at ' + L); last = v; }
  for (let L = 1.05; L <= 2.0001; L += 0.05) { const v = fireLevels(L); assert.ok(v.heat <= last.heat + 1e-9 && v.ash >= last.ash - 1e-9 && v.flames <= last.flames + 1e-9, 'dying at ' + L); last = v; }
});

test('catching flares: the flames run higher partway through than when it settles to burning', () => {
  const mid = Math.max(...[0.4, 0.5, 0.6, 0.7].map((L) => fireLevels(L).flames));
  assert.ok(mid > 1.05, 'a flare while it catches: ' + mid.toFixed(2));
});

for (const [k, p] of Object.entries(FIRE_SIZES)) {
  test(`the ready-made ${k}: its logs, inside its width, above the ground`, () => {
    const S = { ...FIRE_DEFAULTS, ...p.s }, { logs, heart } = layLogs(S, rngOf(7));
    assert.equal(logs.length, Math.round(S.logs), 'as many logs as it says');
    for (const lg of logs) {
      for (const e of [lg.a, lg.b]) { assert.ok(Math.hypot(e[0], e[2]) <= S.width * 0.62, 'inside the width'); assert.ok(e[1] >= lg.r * 0.5 - 1e-9, 'not under the ground'); }
      assert.ok(lg.r > 0.02 && lg.r < S.width * 0.12, 'a sensible thickness');
    }
    assert.ok(heart[1] > 0 && heart[1] < S.width, 'the heart low in the fire');
  });
}

test('the same seed lays the same fire; another seed another', () => {
  const S = { ...FIRE_DEFAULTS, ...FIRE_SIZES.camp.s };
  assert.deepEqual(layLogs(S, rngOf(3)), layLogs(S, rngOf(3)));
  assert.notDeepEqual(layLogs(S, rngOf(3)), layLogs(S, rngOf(4)));
});
