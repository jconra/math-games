// THE AUDIT OF THE SETTINGS THAT ARE OFF (audit.mjs) stays true to the code: run with the lab's other tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OFF, ASLEEP, settings, looksOff, readers, report } from '../audit.mjs';
const S = settings();
test('audit: every setting that is off has an entry saying since when and why', () => {
  const missing = [...S.values()].filter((s) => looksOff(s) && !OFF[s.key] && !ASLEEP[s.key]).map((s) => s.key); assert.deepEqual(missing, [], 'off, with no entry in audit.mjs: ' + missing.join(', '));
  for (const [k, e] of Object.entries(OFF)) assert.ok(e.round && e.why.length > 30 && ['replaced', 'later', 'step', 'tried'].includes(e.state), k + ' says its round, why, and what became of it');
});
test('audit: no entry names a setting that is gone, or one that is on again', () => {
  for (const [k, e] of Object.entries(OFF)) { const s = S.get(k); assert.ok(s, k + ' is gone from costs.js or settings.js: take its entry out'); assert.ok(e.offAt !== undefined ? s.now === e.offAt : looksOff(s), k + ' is on now (' + s.now + '): take its entry out'); }
  for (const [k, a] of Object.entries(ASLEEP)) { assert.ok(S.get(k), k + ' is gone'); if (a.by) assert.ok(OFF[a.by], k + ' sleeps with ' + a.by + ', which is not off'); else assert.ok(S.get(a.on).now > 0, a.on + ' is no longer on'); }
});
test('audit: something still reads each one (else it is dead and can go), and the list prints them all', () => {
  const r = report(); assert.ok(!/NOWHERE|\(GONE\)/.test(r)); for (const k of [...Object.keys(OFF), ...Object.keys(ASLEEP)]) { assert.ok(readers(k).length > 0, k + ' is read nowhere'); assert.ok(r.includes(k), k + ' is in the list'); }
  assert.ok(readers('femaleLead').every((q) => q.file === 'ecosystem-rt/behaviour.js'), 'the places are the code\'s own');
});
