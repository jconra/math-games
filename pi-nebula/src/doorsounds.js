// THE DOORS, THE RAMPS AND THE LIFTS, HEARD (SOUNDS 2). The game's maker, 2026-12-01: "Do we have door noises?", then
// "we should have door noises for the station and ships. Like a "chhhuuhhh" like you hear in Star Wars (like it's air
// powered or something) ... And yeah they should be proximity based."
//
// Nothing here moves a door: every door is moved where it always was (the station's frame, src/boarding.js, src/lift.js,
// src/planet/medicdown.js) and is only WATCHED here. Each frame, for each door of the lists it is given, how far it
// has moved since the frame before says what it is doing; src/sounds.js doorKind says what it is:
//   - A SLIDING DOOR (the station's doors and hatches, the lift's doors, the docking airlock's, the cabins' doors and
//     their airlocks' inner doors): the air's "chhhuuhhh" (src/sounds.js SOUNDS.door) as it starts to open and as it
//     starts to shut, from the door, once (not again within DOOR.again s: a door turned back at once), and only once it
//     has gone on that way for DOOR.settle s (round two: a door that twitches and turns straight back is not heard);
//   - A RAMP, A STAIR OR A LIFT (the Medic's ramps and its crew door's stair, the Explorer's airstair, the Miner's belly
//     lift): the motor (SOUNDS.servo, RMRF's elevator servo through a low filter) from the moment it starts to move to
//     the moment it stops, from where it is, as RMRF's lift plays its own (rmrf/js/SoundManager.js elevatorAt: started
//     as it starts, moved with it, stopped as it arrives). The station's lift has no ramp to watch: src/lift.js plays
//     the same motor itself while its box "goes".
//   - AN AIRLOCK'S OUTER DOOR THAT IS ALSO ITS STAIR (the Medic's crew door, the Explorer's airstair): both, the air as it
//     starts to open and to shut (an airlock's door), the motor while its stair moves.
// ONLY THE NEAR ONES: a door's air within DOOR.far of the ears, at most DOOR.most[quality] at once (the nearest first);
// the motors within DOOR.motor.far, at most DOOR.motor.most[quality]. A door far off costs a subtraction a frame.
// Through the game's sound player in its 'effects' group (src/sound.js: muted by the HUD's button, nothing before the
// page is touched): with no sound to be had, nothing is asked for and every motor is stopped.
//
//   const D = makeDoorSounds({ sound })   (the game's one: `doorSounds`, below)
//   D.watch(key, doors, frame)   the kit's doors (a list of its door objects) whose moves are heard; frame: () => a
//                                Matrix4 from the doors' own frame to the world as drawn (a ship's cabin, the Medic set
//                                down), or null: the world's own (the station). The same key again with the same list
//                                and frame does nothing; another list replaces it; D.watch(key, null) forgets it
//   D.update(dt, ears, quality)  each frame, after every door has moved; ears: the camera's place ({ x, y, z })
//   D.take                       which door patch the air plays (one of SOUNDS.doorTakes; the rigs' film of the three)
//   D.state()                    for the rigs: { sets, playing, motors, log: [{ t, kind, piece, zone, at, dir, d, take }] }
//                                (zone: the door's room in its file; at: where it is heard from, [x, z])
//   D.hush()                     every motor stopped (a run's place put away)
import { sound as gameSound } from './sound.js';
import { SOUNDS, LEVEL, DOOR, doorKind } from './sounds.js';

export function makeDoorSounds({ sound = gameSound } = {}) {
  const sets = new Map();          // key -> { doors, frame }
  const seen = new WeakMap();      // door -> { t, dir, kind, last (the clock when its air last played), h (its motor) }
  const motors = new Set();        // the doors whose motor is sounding
  const ends = [];                 // when each door's air playing now ends (the clock)
  const log = [];
  let clock = 0, take = SOUNDS.door, frameNo = 0;
  const v = { x: 0, y: 0, z: 0 }, cand = [], moving = [];
  // a door's place in the world (its sense point: the middle of its opening, or its stair's foot)
  function placeOf(D, frame, out) {
    const p = D.sense; let x = p.x, y = p.y, z = p.z;
    const M = frame ? frame() : null;
    if (M) { const e = M.elements; const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; z = Z; }
    out.x = x; out.y = y; out.z = z; return out;
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const stopMotor = (D, s, fade = DOOR.motor.stop) => { if (s.h) { s.h.stop(fade); s.h = null; } motors.delete(D); };
  const API = {
    watch(key, doors, frame = null) {
      const was = sets.get(key);
      if (!doors) { if (was) { for (const D of was.doors) { const s = seen.get(D); if (s) stopMotor(D, s, 0.1); } sets.delete(key); } return; }
      if (was && was.doors === doors && was.frame === frame) return;
      // (doors seen before, watched again: where they are now is their start, so nothing moved meanwhile sounds)
      for (const D of doors) { const s = seen.get(D); if (s) { s.t = D.t; s.dir = 0; } }
      sets.set(key, { doors, frame });
    },
    get take() { return take; }, set take(n) { take = SOUNDS.doorTakes.includes(n) ? n : SOUNDS.door; },
    update(dt, ears, quality = 'medium') {
      clock += dt > 0 ? dt : 0; frameNo++;
      const can = sound.audible() && !!ears;
      cand.length = 0; moving.length = 0;
      for (const [, S] of sets) {
        for (const D of S.doors) {
          let s = seen.get(D);
          if (!s) { s = { t: D.t, dir: 0, kind: doorKind(D), last: -99, h: null, at: { x: 0, y: 0, z: 0 }, n: frameNo }; seen.set(D, s); continue; }
          // (a door in two lists is looked at once a frame)
          if (!s.kind || s.n === frameNo) continue;
          s.n = frameNo;
          const d = D.t - s.t, dir = d > DOOR.still ? 1 : d < -DOOR.still ? -1 : 0;
          s.t = D.t;
          // (it starts to move, or turns back: the air, once it has gone on that way for DOOR.settle s (a door that
          // twitches, turning back at once, as the lift's do with her at the edge of their reach, is not heard), if it is
          // near enough)
          if (s.kind !== 'motor') {
            if (dir && dir !== s.dir) s.wait = { dir, from: clock };
            else if (dir !== (s.wait && s.wait.dir)) s.wait = null;
            if (s.wait && clock - s.wait.from >= DOOR.settle - 1e-9) {
              // (and only a new way: a door that twitched and went on the way it was going is not heard again)
              const w = s.wait; s.wait = null;
              if (w.dir !== s.went) { s.went = w.dir; if (clock - s.last >= DOOR.again && can) { placeOf(D, S.frame, s.at); const dd = dist(s.at, ears); if (dd <= DOOR.far) cand.push({ D, s, dir: w.dir, d: dd }); } }
            }
          }
          // (while it moves: its motor)
          if (s.kind !== 'air') { if (dir) { placeOf(D, S.frame, s.at); s.d = dist(s.at, ears || s.at); moving.push({ D, s }); } else if (s.h || motors.has(D)) stopMotor(D, s); }
          s.dir = dir;
        }
      }
      if (!can) { for (const D of [...motors]) { const s = seen.get(D); if (s) stopMotor(D, s, 0.1); } return; }
      // THE AIR: the nearest few, while not too many are sounding
      for (let i = ends.length - 1; i >= 0; i--) if (ends[i] <= clock) ends.splice(i, 1);
      if (cand.length) {
        cand.sort((a, b) => a.d - b.d);
        const most = DOOR.most[quality] ?? DOOR.most.medium;
        for (const c of cand) {
          if (ends.length >= most) break;
          const h = sound.patch(take, { at: c.s.at, volume: LEVEL.door, near: DOOR.near, far: DOOR.far, rolloff: DOOR.rolloff });
          if (!h) continue;
          c.s.last = clock; ends.push(clock + 0.9);
          log.push({ t: +clock.toFixed(3), kind: 'air', piece: c.D.piece, zone: c.D.zone || null, at: [+c.s.at.x.toFixed(1), +c.s.at.z.toFixed(1)], dir: c.dir, d: +c.d.toFixed(1), take });
        }
      }
      // THE MOTORS: the nearest few of those moving, within reach; the rest stopped
      const M = DOOR.motor, mostM = M.most[quality] ?? M.most.medium;
      moving.sort((a, b) => a.s.d - b.s.d);
      let n = 0;
      for (const { D, s } of moving) {
        if (s.d > M.far || n >= mostM) { if (s.h) stopMotor(D, s); continue; }
        n++;
        if (s.h && !s.h.on) { s.h = null; motors.delete(D); }
        if (!s.h) {
          s.h = sound.patch(SOUNDS.servo, { at: s.at, volume: LEVEL.servo, near: M.near, far: M.far, rolloff: M.rolloff, fade: M.fade });
          if (s.h) { motors.add(D); log.push({ t: +clock.toFixed(3), kind: 'motor', piece: D.piece, zone: D.zone || null, at: [+s.at.x.toFixed(1), +s.at.z.toFixed(1)], dir: s.dir, d: +s.d.toFixed(1) }); }
        } else s.h.move(s.at);
      }
      if (log.length > 200) log.splice(0, log.length - 200);
    },
    hush() { for (const D of [...motors]) { const s = seen.get(D); if (s) stopMotor(D, s, 0.1); } },
    state: () => ({ sets: [...sets.keys()], playing: ends.length, motors: motors.size, take, log: log.slice(-60) }),
  };
  return API;
}

export const doorSounds = makeDoorSounds();
