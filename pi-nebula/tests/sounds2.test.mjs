// SOUNDS 2: the ship's engine heard from its engineering room, the doors, the ramps' and lifts' motors, the footsteps.
// Checked by what they do, on a stand-in for the game's sound player (it keeps every patch asked for, with its options,
// and every move and stop of each): the rules in src/sounds.js, src/engines.js's placing, src/doorsounds.js and
// src/footsteps.js; and the patches themselves, in the copy synced from the Sound Lab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOUNDS, LEVEL, ENGINE, DOOR, STEPS, LANDS, UNDERFOOT, engineSpot, doorKind, crossed, surfaceOf } from '../src/sounds.js';
import { makeEngines } from '../src/engines.js';
import { makeDoorSounds } from '../src/doorsounds.js';
import { makeFootsteps } from '../src/footsteps.js';
import { PATCH_PRESETS, patchAutoStopTime } from '../src/audio/patch.js';

const DT = 1 / 60;
const bp = (name) => JSON.parse(fs.readFileSync(new URL('../kit/ships/' + name + '.blueprint.json', import.meta.url), 'utf8'));
const SHIPS = { medic: 'medic-open-bench', explorer: 'explorer-c-row', miner: 'miner-ore-cockpit', hauler: 'hauler-his-plan' };

// the stand-in player: every patch asked for, its options, its moves and stops
function standIn({ audible = true } = {}) {
  const S = { on: audible, asked: [], audible: () => S.on };
  S.patch = (name, o = {}) => {
    if (!S.on) return null;
    const h = { name, o: { ...o, at: o.at ? { ...o.at } : null, values: o.values ? { ...o.values } : null }, moves: [], sets: [], stopped: null, on: true,
      stop(f) { if (h.on) { h.on = false; h.stopped = f; } }, set(id, v) { h.sets.push([id, v]); }, move(p) { h.moves.push({ ...p }); }, volume() {} };
    S.asked.push(h); return h;
  };
  return S;
}

test('the round\'s sounds are patches of the game\'s copy synced from the Sound Lab, of the right kind', () => {
  const names = [...SOUNDS.doorTakes, SOUNDS.servo, ...Object.values(SOUNDS.steps)];
  assert.ok(SOUNDS.doorTakes.includes(SOUNDS.door), 'the air is one of the takes');
  for (const n of names) { assert.ok(PATCH_PRESETS[n], n + ' is in src/audio/patch.js'); assert.equal(PATCH_PRESETS[n].project, 'pi-nebula', n); }
  // the doors: each take ends by itself, about a door's time (its motion is 0.6 to 0.9 s)
  for (const n of SOUNDS.doorTakes) { const t = patchAutoStopTime(PATCH_PRESETS[n]); assert.ok(t > 0.4 && t < 1.4, n + ' lasts ' + t); }
  // the air is noise and nothing else (no oscillator): "impact sounds: noise, not tones"
  assert.ok(PATCH_PRESETS[SOUNDS.door].nodes.every((n) => n.type !== 'osc'));
  // the ramps' and lifts' motor: held until the game stops it (its dur only a last guard, longer than any ramp's move)
  const servo = PATCH_PRESETS[SOUNDS.servo], held = servo.nodes.filter((n) => n.type === 'env' && (n.sustain ?? 0) > 0 && !(n.hold > 0));
  assert.ok(held.length >= 1, 'a held envelope'); assert.ok(patchAutoStopTime(servo) >= 20);
  // both of the motor's and the elevator take's low filters: RMRF's elevator through the same low filter as the servo take
  for (const n of [SOUNDS.servo, 'DOOR — ELEVATOR', 'DOOR — SERVO']) { const f = PATCH_PRESETS[n].nodes.find((x) => x.type === 'filter' && x.ftype === 'lowpass'); assert.ok(f && f.freq <= 700, n + ': a low filter'); }
  // the steps: short noise bursts, no oscillator, each with its tone knob
  for (const n of Object.values(SOUNDS.steps)) {
    const P = PATCH_PRESETS[n];
    assert.ok(patchAutoStopTime(P) < 0.5, n); assert.ok(P.nodes.every((x) => x.type !== 'osc'), n + ': noise, not tones');
    const tone = P.nodes.find((x) => x.id === 'tone'); assert.ok(tone && tone.type === 'value' && tone.value === 0, n + ': its tone knob at 0');
  }
  // the moon's thud muffled: nothing of it filtered above a few hundred Hz
  for (const f of PATCH_PRESETS[SOUNDS.steps.moon].nodes.filter((x) => x.type === 'filter')) assert.ok(f.freq <= 500 && f.ftype !== 'highpass', 'the moon: ' + f.id);
});

test('each ship\'s engine is heard from its engineering room, at its drive', () => {
  for (const [ship, name] of Object.entries(SHIPS)) {
    const B = bp(name), room = B.rooms.find((r) => r.kind === 'engineering'), e = engineSpot(B, 1.7);
    assert.ok(e, ship);
    assert.ok(e[0] >= room.rect[0] && e[0] <= room.rect[2] && e[2] >= room.rect[1] && e[2] <= room.rect[3], ship + ': in its engineering room');
    const drive = B.items.find((it) => it.room === room.id && it.kind === 'machine' && /drive/i.test(it.name));
    assert.ok(drive, ship + ' has a drive');
    assert.ok(e[0] >= drive.rect[0] && e[0] <= drive.rect[2] && e[2] >= drive.rect[1] && e[2] <= drive.rect[3], ship + ': at its drive');
    assert.ok(e[1] > 1.7 && e[1] < 1.7 + 1.2, ship + ': over its deck');
    // (the cockpit is well forward of it: 9 to 12 m)
    const ck = B.rooms.find((r) => r.kind === 'cockpit'), d = Math.hypot((ck.rect[0] + ck.rect[2]) / 2 - e[0], (ck.rect[1] + ck.rect[3]) / 2 - e[2]);
    assert.ok(d > 8 && d < 13, ship + ': cockpit ' + d.toFixed(1) + ' m off');
  }
  assert.equal(engineSpot({ rooms: [{ id: 'a', kind: 'cockpit', rect: [0, 0, 1, 1] }], items: [] }), null);
});

// (the panner's inverse rule, as the browser has it, and equal power's loss for a sound straight ahead: 3 dB)
const inverse = (d, near, rolloff, far = 1e9) => near / (near + rolloff * (Math.min(Math.max(d, near), far) - near));
const db = (x) => 20 * Math.log10(x);
test('the engine of the run: loudest in engineering, the cockpit not left too quiet, fading outside', () => {
  const H = ENGINE.here, here = (d) => db(LEVEL.engineHere * inverse(d, H.near, H.rolloff, H.far) * Math.SQRT1_2), today = db(LEVEL.engine);
  // engineering (within its near), the cockpit (9 to 12 m forward), outside 10 m and 40 m off
  assert.ok(here(2) > today + 4, `engineering ${(here(2) - today).toFixed(1)} dB over today`);
  for (const d of [9, 12]) assert.ok(Math.abs(here(d) - today) <= 3, `the cockpit at ${d} m: ${(here(d) - today).toFixed(1)} dB from today`);
  assert.ok(here(10) < here(2) - 6 && here(40) < here(10) - 6, 'fades as she walks off');
});

test('the engine of the run is placed where the run says its drive is, and moved with it; without, heard from everywhere', () => {
  const S = standIn(), E = makeEngines({ sound: S }), ship = { power: true, landed: true, p: [0, 0, 0], v: [0, 0, 0], engine: ENGINE.idle };
  E.own(ship); E.from({ x: 1, y: 2, z: 3 }); E.update(DT, { x: 0, y: 0, z: 0 }, 'high');
  assert.equal(S.asked.length, 1);
  const h = S.asked[0];
  assert.deepEqual(h.o.at, { x: 1, y: 2, z: 3 }); assert.equal(h.o.volume, LEVEL.engineHere); assert.equal(h.o.near, ENGINE.here.near); assert.equal(h.o.rolloff, ENGINE.here.rolloff);
  E.own(ship); E.from({ x: 5, y: 2, z: 3 }); E.update(DT, { x: 0, y: 0, z: 0 }, 'high');
  assert.deepEqual(h.moves[h.moves.length - 1], { x: 5, y: 2, z: 3 }, 'moved with the ship');
  assert.equal(S.asked.length, 1, 'the same engine, not started again');
  // a frame with no place (a lab's flying): started again, from everywhere, at the old level
  E.own(ship); E.update(DT, { x: 0, y: 0, z: 0 }, 'high');
  assert.ok(h.stopped != null); assert.equal(S.asked.length, 2);
  assert.equal(S.asked[1].o.at, null); assert.equal(S.asked[1].o.volume, LEVEL.engine);
});

test('which of the kit\'s doors is heard, and how', () => {
  for (const [piece, variant] of [['hatch', 'wide'], ['liftDoor', 'two'], ['airlock', 'inner'], ['wall', 'door'], ['cabin2 walls', undefined]]) assert.equal(doorKind({ piece, variant }), 'air', piece);
  for (const piece of ['mdRamp', 'mbLift']) assert.equal(doorKind({ piece }), 'motor', piece);
  for (const piece of ['mdCrewDoor', 'ebAirstair']) assert.equal(doorKind({ piece }), 'both', piece + ': an airlock\'s outer door and its stair');
  for (const piece of ['mdGear', 'ebGearDoors', 'mbArm', 'mbCanister', 'mbPod', 'oreSocket', 'crane']) assert.equal(doorKind({ piece }), null, piece);
  assert.equal(doorKind({ piece: 'wall', variant: 'locked' }), null);
  assert.equal(doorKind({ piece: 'hatch', glide: {} }), null, 'a part gliding by itself is no door');
});

// a door of the kit, moved as the kit moves one (its t toward its target at its speed)
const door = (piece, x, z, speed = 1.6) => ({ piece, variant: piece === 'wall' ? 'door' : undefined, sense: { x, y: 1.2, z }, t: 0, speed });
const move = (D, to, dt = DT) => { D.t = to > D.t ? Math.min(to, D.t + dt * D.speed) : Math.max(to, D.t - dt * D.speed * 0.8); };
const EARS = { x: 0, y: 1.6, z: 0 };
test('a sliding door near the ears: the air as it starts to open and as it starts to shut, from the door, once each', () => {
  const S = standIn(), D = makeDoorSounds({ sound: S }), a = door('hatch', 3, 0), far = door('hatch', DOOR.far + 5, 0);
  D.watch('st', [a, far]); D.update(DT, EARS, 'high');
  for (let i = 0; i < 60; i++) { move(a, 1); move(far, 1); D.update(DT, EARS, 'high'); }
  assert.equal(S.asked.length, 1, 'one air for the opening, none for the far door');
  assert.equal(S.asked[0].name, SOUNDS.door); assert.deepEqual(S.asked[0].o.at, { x: 3, y: 1.2, z: 0 }); assert.equal(S.asked[0].o.volume, LEVEL.door); assert.equal(S.asked[0].o.group, undefined);
  for (let i = 0; i < 30; i++) D.update(DT, EARS, 'high');
  assert.equal(S.asked.length, 1, 'open and still: nothing more');
  for (let i = 0; i < 80; i++) { move(a, 0); D.update(DT, EARS, 'high'); }
  assert.equal(S.asked.length, 2, 'and one for the shutting');
  // turned back at once: not again within DOOR.again
  move(a, 1); D.update(DT, EARS, 'high'); move(a, 0); D.update(DT, EARS, 'high'); move(a, 1); D.update(DT, EARS, 'high');
  assert.ok(S.asked.length <= 3);
});

test('doors: nothing with no sound to be had; only the nearest few at once; a door in a ship\'s frame heard where it is drawn', () => {
  const off = standIn({ audible: false }), D0 = makeDoorSounds({ sound: off }), a = door('hatch', 1, 0);
  D0.watch('st', [a]); D0.update(DT, EARS, 'high'); for (let i = 0; i < 30; i++) { move(a, 1); D0.update(DT, EARS, 'high'); }
  assert.equal(off.asked.length, 0, 'muted, or before the page is touched: nothing');
  const S = standIn(), D = makeDoorSounds({ sound: S }), many = Array.from({ length: 8 }, (_, i) => door('hatch', 1 + i, 0));
  D.watch('st', many); D.update(DT, EARS, 'low');
  for (let i = 0; i < 12; i++) { for (const x of many) move(x, 1); D.update(DT, EARS, 'low'); }
  assert.equal(S.asked.length, DOOR.most.low, 'at most ' + DOOR.most.low + ' at once on low');
  assert.deepEqual(S.asked.map((h) => h.o.at.x), [1, 2], 'the nearest');
  // a cabin's door: its sense in the cabin's frame, heard where the cabin is drawn (a turn and a move)
  const S2 = standIn(), D2 = makeDoorSounds({ sound: S2 }), c = door('cabin1 walls', 1, 0), M = { elements: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 10, 0, 5, 1] };
  D2.watch('cabin', [c], () => M); D2.update(DT, { x: 10, y: 1.6, z: 5 }, 'high'); for (let i = 0; i < 12; i++) { move(c, 1); D2.update(DT, { x: 10, y: 1.6, z: 5 }, 'high'); }
  assert.equal(S2.asked.length, 1); const at = S2.asked[0].o.at;
  assert.ok(Math.abs(at.x - 10) < 1e-9 && Math.abs(at.z - 4) < 1e-9, JSON.stringify(at));
});

test('a ramp, a stair or a lift: its motor from the moment it moves to the moment it stops, moved with it, the nearest few', () => {
  const S = standIn(), D = makeDoorSounds({ sound: S }), ramp = door('mdRamp', 4, 0, 0.2), lift = door('mbLift', 60, 0, 0.2);
  D.watch('st', [ramp, lift]); D.update(DT, EARS, 'high');
  for (let i = 0; i < 30; i++) { move(ramp, 1); move(lift, 1); D.update(DT, EARS, 'high'); }
  assert.equal(S.asked.length, 1, 'the ramp\'s motor; the lift 60 m off not heard');
  const h = S.asked[0]; assert.equal(h.name, SOUNDS.servo); assert.equal(h.o.volume, LEVEL.servo); assert.ok(h.on);
  assert.ok(h.moves.length >= 25, 'moved with it as it goes');
  for (let i = 0; i < 400; i++) { move(ramp, 1); D.update(DT, EARS, 'high'); }
  assert.equal(ramp.t, 1); assert.equal(h.on, false, 'stopped as it arrives'); assert.equal(h.stopped, DOOR.motor.stop);
  // muted while one moves: stopped
  const S2 = standIn(), D2 = makeDoorSounds({ sound: S2 }), r2 = door('mbLift', 2, 0, 0.2);
  D2.watch('st', [r2]); D2.update(DT, EARS, 'high'); move(r2, 1); D2.update(DT, EARS, 'high');
  assert.equal(S2.asked.length, 1); S2.on = false; move(r2, 1); D2.update(DT, EARS, 'high'); assert.equal(S2.asked[0].on, false);
  // an airlock's outer door that is its stair: the air as it starts, and its motor while it moves
  const S4 = standIn(), D4 = makeDoorSounds({ sound: S4 }), cd = door('mdCrewDoor', 2, 0, 0.4);
  D4.watch('st', [cd]); D4.update(DT, EARS, 'high');
  for (let i = 0; i < 20; i++) { move(cd, 1); D4.update(DT, EARS, 'high'); }
  assert.deepEqual(S4.asked.map((h) => h.name).sort(), [SOUNDS.door, SOUNDS.servo].sort());
  // a door in two lists is one door
  const S3 = standIn(), D3 = makeDoorSounds({ sound: S3 }), r3 = door('mdRamp', 2, 0, 0.2);
  D3.watch('a', [r3]); D3.watch('b', [r3]); D3.update(DT, EARS, 'high');
  for (let i = 0; i < 20; i++) { move(r3, 1); D3.update(DT, EARS, 'high'); }
  assert.equal(S3.asked.length, 1); assert.ok(S3.asked[0].on, 'not stopped by its second list');
});

// a character of the crew kit, as far as the footsteps read one: its root's place, the clip playing and where in it
function walker(x, z, clip = 'Walk', D = 1.333) {
  const a = { time: 0, getClip: () => ({ duration: D }) };
  const e = new Array(16).fill(0); e[0] = e[5] = e[10] = e[15] = 1; e[12] = x; e[13] = 0; e[14] = z;
  return { a, c: { person: { cur: a, curName: clip }, root: { matrixWorld: { elements: e }, updateWorldMatrix() {} } } };
}
test('footsteps: one as each foot lands, at the clip\'s own moments, by what is underfoot', () => {
  const S = standIn(), F = makeFootsteps({ sound: S, rand: () => 0.5 }), w = walker(0, 2);
  const at = [];
  for (let i = 0; i < 160; i++) { w.a.time = (i * DT * 1.1) % 1.333; F.update(DT, { walkers: [{ c: w.c, own: true, surface: 'metal' }], ears: EARS, quality: 'high' }); if (S.asked.length > at.length) at.push(w.a.time / 1.333); }
  // 160 frames at 1.1x: about 2.2 rounds of the clip, two steps a round
  assert.ok(S.asked.length >= 4 && S.asked.length <= 5, S.asked.length + ' steps');
  // (where the feet land, as measured on the clips themselves: rigs/sounds-2/footphase.cjs, both skeletons, six outfits)
  const MEASURED = { Walk: [0.035, 0.535], Run: [0.395, 0.935], Run_Left: [0.395, 0.935], Run_Right: [0.395, 0.935], Run_Back: [0.29, 0.79] };
  assert.deepEqual(LANDS, MEASURED);
  for (const p of at) assert.ok(MEASURED.Walk.some((l) => { const d = Math.abs(p - l); return Math.min(d, 1 - d) < 0.02; }), 'a step at ' + p.toFixed(3));
  assert.equal(S.asked[0].name, SOUNDS.steps.metal); assert.ok(S.asked[0].o.at && S.asked[0].o.values && 'tone' in S.asked[0].o.values);
  // by surface: a function of where the feet are
  const S2 = standIn(), F2 = makeFootsteps({ sound: S2 }), w2 = walker(1, 1, 'Run', 0.8);
  for (let i = 0; i < 60; i++) { w2.a.time = (i * DT) % 0.8; F2.update(DT, { walkers: [{ c: w2.c, surface: (p) => (p.x > 0 ? 'moon' : 'metal') }], ears: EARS, quality: 'high' }); }
  assert.ok(S2.asked.length >= 2 && S2.asked.every((h) => h.name === SOUNDS.steps.moon));
  // standing (a clip with no feet landing): none
  const S3 = standIn(), F3 = makeFootsteps({ sound: S3 }), w3 = walker(0, 1, 'Stand_Listen', 3);
  for (let i = 0; i < 200; i++) { w3.a.time = (i * DT) % 3; F3.update(DT, { walkers: [{ c: w3.c, surface: 'metal' }], ears: EARS, quality: 'high' }); }
  assert.equal(S3.asked.length, 0);
});

test('footsteps: hers first, then the nearest few by quality; nobody far off; nothing muted; no stale step on coming back', () => {
  const S = standIn(), F = makeFootsteps({ sound: S }), me = walker(0, 30), crowd = Array.from({ length: 8 }, (_, i) => walker(1 + i, 0));
  const ws = [...crowd.map((w) => ({ c: w.c, surface: 'metal' })), { c: me.c, own: true, surface: 'metal' }];
  const far = walker(STEPS.far + 3, 0); ws.push({ c: far.c, surface: 'metal' });
  for (let i = 0; i < 90; i++) { for (const w of [...crowd, me, far]) w.a.time = (i * DT) % 1.333; F.update(DT, { walkers: ws, ears: EARS, quality: 'low' }); }
  const xs = new Set(S.asked.map((h) => h.o.at.x));
  // (she is 30 m off here, past STEPS.far: not heard either; so on low the nearest two of the crowd)
  assert.deepEqual([...xs].sort((a, b) => a - b), [1, 2], 'the nearest ' + STEPS.most.low + ' on low: ' + [...xs]);
  // hers first when she is near
  const S2 = standIn(), F2 = makeFootsteps({ sound: S2 }), me2 = walker(0, 5), ws2 = [...crowd.map((w) => ({ c: w.c, surface: 'metal' })), { c: me2.c, own: true, surface: 'metal' }];
  for (let i = 0; i < 90; i++) { for (const w of [...crowd, me2]) w.a.time = (i * DT) % 1.333; F2.update(DT, { walkers: ws2, ears: EARS, quality: 'low' }); }
  assert.ok(S2.asked.some((h) => h.o.at.z === 5), 'hers heard though others are nearer');
  // muted: none
  const S3 = standIn({ audible: false }), F3 = makeFootsteps({ sound: S3 }), w3 = walker(0, 1);
  for (let i = 0; i < 90; i++) { w3.a.time = (i * DT) % 1.333; F3.update(DT, { walkers: [{ c: w3.c, own: true }], ears: EARS }); }
  assert.equal(S3.asked.length, 0);
  // a walker not followed for a while (out of reach), whose clip went on meanwhile: no step for what it skipped
  const S4 = standIn(), F4 = makeFootsteps({ sound: S4 }), w4 = walker(0, 1), wl = [{ c: w4.c, surface: 'metal' }];
  const D4 = 1.333;
  w4.a.time = 0.1 * D4; F4.update(DT, { walkers: wl, ears: EARS }); w4.a.time = 0.2 * D4; F4.update(DT, { walkers: wl, ears: EARS });
  F4.update(DT, { walkers: wl, ears: { x: 100, y: 0, z: 0 } });
  w4.a.time = 0.65 * D4; F4.update(DT, { walkers: wl, ears: EARS }); w4.a.time = 0.66 * D4; F4.update(DT, { walkers: wl, ears: EARS });
  assert.equal(S4.asked.length, 0, 'the land at 0.535 was skipped while not followed');
});

test('crossed: a clip\'s play past a moment between two frames, round its end too', () => {
  assert.ok(crossed(0.5, 0.6, 0.535)); assert.ok(!crossed(0.54, 0.6, 0.535)); assert.ok(crossed(0.95, 0.05, 0.035)); assert.ok(crossed(0.95, 0.05, 0.97));
  assert.ok(!crossed(0.95, 0.05, 0.5)); assert.ok(!crossed(-1, 0.6, 0.535), 'not followed: nothing');
});

test('what is underfoot on a planet, as the ground is drawn there', () => {
  const land = (o) => ({ kind: { id: 'meadow', air: true }, heightAt: () => 0, waterAt: () => -Infinity, basins: [], basinAt: () => 0, rockAt: () => 0, growthAt: () => 0, ...o });
  assert.equal(surfaceOf(land({ kind: { id: 'moon', air: false } }), 0, 0), 'moon');
  assert.equal(surfaceOf(land({ waterAt: () => 0.3 }), 0, 0), 'splash');
  assert.equal(surfaceOf(land({ waterAt: () => UNDERFOOT.wade / 2 }), 0, 0), 'dirt', 'a film of water is not wading');
  assert.equal(surfaceOf(land({ basins: [{ type: 'bed' }], basinAt: () => 0.9 }), 0, 0), 'mud');
  assert.equal(surfaceOf(land({ basins: [{ type: 'lake' }], basinAt: () => 0.9 }), 0, 0), 'dirt', 'a lake\'s shore is not a dry bed');
  assert.equal(surfaceOf(land({ kind: { id: 'canyon', air: true } }), 0, 0), 'sand');
  assert.equal(surfaceOf(land({ growthAt: () => 0.8 }), 0, 0), 'grass');
  assert.equal(surfaceOf(land({ growthAt: () => 0.8, rockAt: () => 0.9 }), 0, 0), 'dirt', 'rock, where the ground draws no grass');
  assert.equal(surfaceOf(land({}), 0, 0), 'dirt');
});
