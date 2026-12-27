// THE POWER BACK ON AFTER THE EXPERIMENT: when each room wakes, how its lamps catch, and that the materials have it in them (calm.js WAKE, waking.js, lab.js power).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeWaking, along, CATCH, DIES, GAP } from '../waking.js';
import { PLAN } from '../plan.js';
import { GLOW } from '../things.js';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ROOMS = ['control', 'machine', 'closet', 'fab', 'cap', 'store', 'pump', 'hall'], run = (W, secs, each = () => {}) => { for (let t = 0; t < secs; t += 1 / 60) { W.step(1 / 60); each(t); } };

test('one room after another, the control room first, each told of once, and all of them lit in the end', () => {
  const light = {}, W = makeWaking(ROOMS, (i, k) => { light[ROOMS[i]] = k; }), said = []; W.onRoom = (id, on) => said.push(id + (on ? '+' : '-')); W.set(true); run(W, 0.3); assert.deepEqual(said, ['control+']); run(W, ROOMS.length * GAP + 2); assert.deepEqual(said, ROOMS.map((r) => r + '+')); for (const r of ROOMS) assert.equal(light[r], 1); assert.ok(!W.busy);
  W.set(true); W.step(0.1); assert.ok(!W.busy, 'on already'); W.set(false); run(W, 6); assert.equal(said.length, 16); assert.equal(said[8], 'hall-'); for (const r of ROOMS) assert.equal(W.level(r), 0);
});
test('a lamp blinks before it holds, and ends whole; one that goes ends dark', () => {
  assert.equal(along(CATCH, 0), 0); assert.equal(along(CATCH, 9), 1); assert.equal(along(DIES, 9), 0); let turns = 0, up = true, was = 0; for (let t = 0; t < 1.4; t += 0.005) { const k = along(CATCH, t); assert.ok(k >= 0 && k <= 1); if ((k > was + 1e-9) !== up && Math.abs(k - was) > 1e-9) { turns++; up = !up; } was = k; } assert.ok(turns >= 4, 'it blinks: ' + turns);
});
test('switched again in the middle: nothing jumps to full, and it ends as it was last asked', () => {
  const W = makeWaking(ROOMS); W.set(true); run(W, 1.6); W.set(false); let most = 0; run(W, 5, () => { most = Math.max(most, W.level('hall')); }); assert.equal(most, 0, 'the last room never came on'); for (const r of ROOMS) assert.equal(W.level(r), 0); W.set(true); run(W, 0.2); W.set(false); W.set(true); run(W, 9); for (const r of ROOMS) assert.equal(W.level(r), 1);
});
test('a saved game: at once, and nothing is told', () => { const W = makeWaking(ROOMS), said = []; W.onRoom = (id) => said.push(id); W.set(true, { now: true }); assert.ok(ROOMS.every((r) => W.level(r) === 1) && !W.busy); run(W, 3); assert.deepEqual(said, []); });
test('the rooms are the plan\'s, those the ball left; the hall last, since the others lie inside its outline', () => {
  const src = read('calm.js'), ids = eval(src.match(/export const ROOMS = (\[[^\]]+\])/)[1]); assert.deepEqual(ids, ROOMS); for (const id of ids.slice(0, -1)) assert.ok(PLAN.rooms.some((r) => r.id === id), id); assert.equal(ids[ids.length - 1], 'hall'); assert.ok(PLAN.hall.outer.x.length === 2);
});
test('the numbers written twice are the same', () => { assert.ok(Math.abs(+read('calm.js').match(/GLOWS = ([\d.]+)/)[1] - GLOW.on / GLOW.off) < 0.001, 'calm.js GLOWS against things.js GLOW'); assert.match(read('lab.js'), /k\.startsWith\('glow'\) \? 0\.006 : 0\.03/); assert.match(read('lab.js'), /wakes\(SETS\[k\]\.glow, 1 \/ 0\.006, true\); wakes\(SETS\[k\]\.screen, 1 \/ 0\.03\)/); });
// (the shaders are changed by finding a line in them: a line that is no longer there would leave a room dark without a word)
test('the lines the waking is put in at are there', () => {
  const calm = read('calm.js'), stand = read('stand.js'), day = read('daylight.js'), em = read('emergency.js'), kit = read('../../pi-nebula/kit/materials.js'); assert.ok(kit.includes('* uBakeGain')); assert.ok(stand.includes('mix( uFillLow, uFillSky,')); assert.ok(day.includes('vDayW = dayP.xyz; }')); assert.ok(em.includes('outgoingLight += LAMPRED * ( lampE.x')); assert.ok(em.includes('lampOn = uOut;')); for (const s of ['uBakeGain, vWake', 'vWake = wakeAt( vDayW )']) assert.ok(calm.includes(s), s);
});
