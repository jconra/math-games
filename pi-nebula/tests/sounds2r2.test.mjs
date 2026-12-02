// SOUNDS 2, ROUND TWO (the game's maker, 2026-12-02, after round one's films): fewer doors on the way from the terminal
// to the lift, the servo motor for the ramps and lifts, the metal step lower and muffled and every step quieter, and on
// the moon the ship's own sounds not heard while she is outside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOUNDS, LEVEL, ENGINE, shipHeard } from '../src/sounds.js';
import { makeEngines } from '../src/engines.js';
import { makeDoorSounds } from '../src/doorsounds.js';
import { DOOR } from '../src/sounds.js';
import { PATCH_PRESETS, patchAutoStopTime } from '../src/audio/patch.js';

const station = JSON.parse(fs.readFileSync(new URL('../kit/rooms/station.json', import.meta.url), 'utf8'));
const room = (id) => station.rooms.find((r) => r.id === id);
const portal = (a, b) => station.portals.find((P) => (P.a === a && P.b === b) || (P.a === b && P.b === a));

test('the way from the terminal to the lift: of the junction\'s four hatches only its west one, toward the terminal, still opens and shuts (the culling needs it); the other three stand open for good, no door in their openings', () => {
  // (the way: the terminal, the hangar corridor, the junction, the south spine, the lift)
  for (const [a, b] of [['terminal', 'c2'], ['c2', 'junction'], ['junction', 'spine-s'], ['spine-s', 'lift']]) assert.ok(portal(a, b), a + ' to ' + b);
  const W = room('hatch-jw').pieces[0];
  assert.equal(W.piece, 'hatch'); assert.equal(W.hold, undefined, 'the west hatch still a door');
  assert.deepEqual(portal('c2', 'junction').door, [13, 25], 'and the culling still stops at it while it is shut');
  for (const [id, other] of [['hatch-jn', 'spine-n'], ['hatch-js', 'spine-s'], ['hatch-je', 'stub-explorer']]) {
    const p = room(id).pieces[0];
    assert.equal(p.piece, 'hatch'); assert.equal(p.hold, 1, id + ': held open');
    assert.equal(portal('junction', other).door, undefined, id + ': no door in its opening');
  }
  // (so on the way, what can still move: the west hatch and the lift's own doors)
  const moving = station.portals.filter((P) => P.door && [['terminal', 'c2'], ['c2', 'junction'], ['junction', 'spine-s'], ['spine-s', 'lift']].some(([a, b]) => (P.a === a && P.b === b) || (P.a === b && P.b === a)));
  assert.deepEqual(moving.map((P) => P.door), [[13, 25], [13, 28]]);
});

test('the ramps, stairs and lifts play the servo motor (the door take B, held while they move), and nothing plays RMRF\'s elevator', () => {
  const S = PATCH_PRESETS[SOUNDS.servo], D = PATCH_PRESETS['DOOR — SERVO'];
  assert.ok(S && D);
  // the same sound: its whine, its grind, its low filter, its level
  for (const id of ['m-osc', 'grind', 'low', 'out']) {
    const a = S.nodes.find((n) => n.id === id), b = D.nodes.find((n) => n.id === id);
    const { name: _a, ...x } = a, { name: _b, ...y } = b; assert.deepEqual(x, y, id);
  }
  // held: it runs until the game stops it as the ramp arrives (its `dur` only a last guard)
  const envs = S.nodes.filter((n) => n.type === 'env');
  assert.ok(envs.length >= 2 && envs.every((n) => (n.sustain ?? 0) > 0 && !(n.hold > 0)), 'held envelopes');
  assert.ok(patchAutoStopTime(S) >= 20);
  // (no sound the game asks for is an elevator)
  const all = JSON.stringify(SOUNDS);
  assert.ok(!/ELEVATOR/.test(all.replace(/"doorTakes":\[[^\]]*\]/, '')), 'no elevator played: ' + all);
  // as loud as a door's air, or near it: heard (round one's 0.15 was for a much louder patch)
  assert.ok(LEVEL.servo >= 0.5 && LEVEL.servo <= 1);
});

test('the metal step lower and muffled: nothing in it over 1.5 kHz, all of it through a low filter; every step at least 4.5 dB quieter than round one', () => {
  const P = PATCH_PRESETS[SOUNDS.steps.metal];
  for (const f of P.nodes.filter((n) => n.type === 'filter' && n.ftype === 'bandpass')) assert.ok(f.freq <= 1500, f.id + ' at ' + f.freq);
  assert.ok(!P.nodes.some((n) => n.type === 'filter' && n.ftype === 'highpass'), 'no highpass');
  const into = P.cables.filter((c) => c.to === 'out' && (!c.port || c.port === 'in'));
  assert.equal(into.length, 1); const last = P.nodes.find((n) => n.id === into[0].from);
  assert.ok(last.type === 'filter' && last.ftype === 'lowpass' && last.freq <= 1600, 'its last word a low filter: ' + JSON.stringify(last));
  // (round one played every step at 1)
  assert.ok(20 * Math.log10(LEVEL.step) <= -4.5, 'steps at ' + (20 * Math.log10(LEVEL.step)).toFixed(1) + ' dB');
  // the splash, as it was ("not too concerned"): its own sound unchanged
  assert.deepEqual(PATCH_PRESETS[SOUNDS.steps.splash].nodes.find((n) => n.id === 'sp-f'), { id: 'sp-f', type: 'filter', name: 'spray', ftype: 'bandpass', freq: 2500, Q: 0.6 });
});

// (the stand-in player, as tests/sounds2.test.mjs has it)
function standIn() {
  const S = { asked: [], audible: () => true };
  S.patch = (name, o = {}) => { const h = { name, o, on: true, stopped: null, stop(f) { if (h.on) { h.on = false; h.stopped = f; } }, set() {}, move() {}, volume() {} }; S.asked.push(h); return h; };
  return S;
}
test('on the moon, she outside the ship: its engine not heard; back in its airlock or its rooms, heard again; on a world with air, always', () => {
  assert.equal(shipHeard({ air: false, outside: true }), false);
  assert.equal(shipHeard({ air: false, outside: false }), true, 'in the airlock or the cabin');
  assert.equal(shipHeard({ air: true, outside: true }), true, 'a world with air: as before');
  const S = standIn(), E = makeEngines({ sound: S }), ship = { power: true, landed: true, p: [0, 0, 0], v: [0, 0, 0], engine: ENGINE.idle };
  const frame = (quiet) => { E.own(ship, 0); E.from({ x: 0, y: 1, z: 0 }); if (quiet) E.quiet(); E.update(1 / 60, { x: 5, y: 1, z: 0 }, 'high'); };
  frame(false); assert.equal(S.asked.length, 1); const h = S.asked[0]; assert.ok(h.on);
  frame(true); assert.equal(h.on, false, 'she steps out: it fades out');
  frame(true); assert.equal(S.asked.length, 1, 'and stays silent while she is out');
  frame(false); assert.equal(S.asked.length, 2, 'back in: it is heard again'); assert.ok(S.asked[1].on);
});

test('a door that twitches (starts to shut and opens again at once, as the lift\'s did with her at the edge of their reach) makes no sound for it; one that goes on is heard', () => {
  const S = standIn(), D = makeDoorSounds({ sound: S }), dr = { piece: 'liftDoor', sense: { x: 2, y: 1.2, z: 0 }, t: 0, speed: 1.6 };
  const step = (to, n) => { for (let i = 0; i < n; i++) { dr.t = to > dr.t ? Math.min(to, dr.t + dr.speed / 60) : Math.max(to, dr.t - dr.speed * 0.8 / 60); D.update(1 / 60, { x: 0, y: 1.6, z: 0 }, 'high'); } };
  D.watch('lift', [dr]); D.update(1 / 60, { x: 0, y: 1.6, z: 0 }, 'high');
  step(1, 60); assert.equal(S.asked.length, 1, 'it opens: heard once');
  step(0, 3); step(1, 30); assert.equal(S.asked.length, 1, 'shut for three frames, then open again: nothing');
  step(0, 60); assert.equal(S.asked.length, 2, 'it shuts: heard');
  // (half way open, a twitch toward shut, then on open: heard once, for the opening; as the lift's did in the film)
  // (half way and a third of a second on, so DOOR.again would let a second opening through: it is not one)
  step(1, 22); step(0, 3); step(1, 60); assert.equal(S.asked.length, 3, 'the twitch mid-way: neither a shutting nor a second opening heard');
  assert.ok(DOOR.settle > 0.05 && DOOR.settle <= 0.15, 'heard within a moment of starting');
});
