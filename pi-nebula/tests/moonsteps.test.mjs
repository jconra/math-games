// OTHER PEOPLE'S STEPS ON THE MOON (SUITS 1, item 6; src/sounds.js stepHeard, by the reason of the game's maker's answer
// "Not heard outside on the moon (no air to carry them); heard again once she is back in the airlock", of the Medic's
// engine and doors): the rescued's and her paramedic's steps outside the ship are not heard, nor anyone's in it while she
// is outside; her own are, the suit's muffled thud.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepHeard, shipHeard } from '../src/sounds.js';

test('other people\'s steps outside on the moon are not heard; hers are; with air, everyone\'s as before', () => {
  assert.equal(stepHeard({ air: false, own: true, walkerOut: true, earsOut: true }), true, 'her own: the suit\'s thud');
  assert.equal(stepHeard({ air: false, walkerOut: true }), false, 'the rescued, her paramedic, outside');
  assert.equal(stepHeard({ air: false, walkerOut: false, earsOut: true }), false, 'someone in the ship while she is outside');
  assert.equal(stepHeard({ air: false, walkerOut: false, earsOut: false }), true, 'both in the ship');
  assert.equal(stepHeard({ air: true, walkerOut: true, earsOut: true }), true);
  assert.equal(shipHeard({ air: false, outside: true }), false);
});

test('the run gives the footsteps only the steps heard: the rescued and the crew asked one by one, hers never', () => {
  const T = readFileSync(new URL('../src/trip.js', import.meta.url), 'utf8');
  const w = T.slice(T.indexOf('    walkers(out) {'), T.indexOf('    crew: null,'));
  assert.match(w, /out\.push\(\{ c: site\.foot\.c, own: true/, 'hers, as before');
  assert.match(w, /for \(const R of site\.rescuedList\) if \(heard\(R\.c\)\)/, 'the rescued: only those heard');
  assert.match(w, /if \(heard\(c\)\) out\.push\(\{ c, surface/, 'the crew aboard (her paramedic out: their suit), only those heard');
  const R = readFileSync(new URL('../src/rescue.js', import.meta.url), 'utf8');
  assert.match(R, /heardStep: \(p\) => stepHeard\(\{ air: land \? land\.kind\.air !== false : true, own: false, walkerOut: [^\n]*medic\.inside\(p\)[^\n]*medic\.inLock\(p\)[^\n]*earsOut: outsideNow\(\) \}\)/);
});
