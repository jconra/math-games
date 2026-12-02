// THE GAME'S OWN SOUNDS, the plain part: which Sound Lab patch plays for what, how loud, and the engines' rules. No page
// and no three.js, so node tests it (tests/sounds.test.mjs). Every sound here is a patch written in the Sound Lab
// (~/sound-lab/sounds/pi-nebula.js, where the game's maker opens each one from the rail and tunes it by ear) and reaches
// the game only through the lab's sync script, in src/audio/patch.js; src/sound.js plays it (sound.patch). The game's
// maker (2026-11-24): "We should try to use the sound lab engine for everything that we can. It would be great to have
// all the sound code in one place and organized."
//
//   SOUNDS        the patches' names: the engine, the jump's three moments, the chime for a right answer
//   LEVEL         how loud each is played (the volume given to sound.patch, before its group and the HUD's volume)
//   ENGINE        the engines' rules: how near is full and how far is heard, the fades, how quickly the RPMs may move,
//                 how many engines may sound at once at each of the game's quality levels (src/station.js QUALITY)
//   rpmOf(S)      the RPMs (0 idle .. 1 full) of a ship flown with src/flymodel.js, from what it is doing
//   rpmOfSpeed(v) the RPMs of a ship that moves by itself (the Miner landing on its own, the jet past the tower), from
//                 its speed (m/s)
//   easeRpm(now, want, dt)   the RPMs moved toward what is wanted, never faster than ENGINE.rise / ENGINE.fall a second
//   nearest(list, n, out)    of engines that could sound ({ d: metres from the ears }), the n nearest within ENGINE.far,
//                 the ship flown first (d 0); `out` filled and returned, nothing made (it runs every frame)
//   engineSpot(bp, deck)     where a ship's engine is heard from: its engineering room's drive, in its cabin's own frame
//   DOOR, doorKind(D)        the doors' rules; which of the kit's doors a door is: 'air' (a sliding door: the air's
//                 "chhhuuhhh"), 'motor' (a ramp, a lift: the motor while it moves), 'both' (an airlock's outer door
//                 that is also its stair), or null (not heard)
//   shipHeard({ air, outside })   on a world with no air, the ship's own sounds are not heard while she is outside it
//   stepHeard({ air, own, walkerOut, earsOut })   on a world with no air, nobody's steps but hers outside the ship
//   STEPS, LANDS, crossed(was, now, at), surfaceOf(land, x, z)   the footsteps' rules: who is heard, where in the
//                 walking clips each foot lands, and what is underfoot on a planet
import { FEEL } from './flymodel.js';
import { JUMP } from './wormplan.js';

export const SOUNDS = {
  // the game's maker (2026-11-27): "For engine noises. We could use something that sounds like the lurcher engine (but
  // maybe softer)". Five takes in the lab, for him to choose by ear: A the Lurcher's own sound, quieter; B rounder; C a
  // gentler, slower throb; D quieter but brighter and buzzier, so a phone's own speaker plays it; E between A and D:
  // quieter than the Lurcher with a gentler throb, but brighter in tone than A so a phone still plays it, less buzzy
  // than D (A, B and C are nearly all below 300 Hz, lower than a phone's speaker
  // goes, and he plays on his phone). E until he chooses: by the numbers it is the easier on the ear of the two a phone
  // plays (a tenth of D's share above 1 kHz, the middle of its sound about 200 Hz against D's 275, a shallower chop),
  // for 2 dB less of it on a phone's speaker than D and 6 dB more than A.
  engine: 'SHIP — ENGINE E',
  // the wormhole's moments (src/wormplan.js JUMP): the tear opening and coming over the ship; the colours all round,
  // for as long as they last; the far end opening
  jump: { tear: 'JUMP — TEAR', tunnel: 'JUMP — TUNNEL', open: 'JUMP — OPEN' },
  // a right answer, wherever a maths answer is checked (src/jobs/panel.js; a pod's lock opened, src/podlock.js)
  chime: 'CHIME — RIGHT A',
  // THE DOORS (SOUNDS 2; the game's maker, 2026-12-01: "we should have door noises for the station and ships. Like a
  // "chhhuuhhh" like you hear in Star Wars (like it's air powered or something). Or there could be a servo motor but with
  // a low filter so it's not too annoying. I think we talked about using the elevator sound from RMRF too."): the air
  // one plays; his other two are kept in the lab as takes to compare (doorTakes: the film of the three plays them on
  // the same door, src/doorsounds.js take)
  door: 'DOOR — AIR', doorTakes: ['DOOR — AIR', 'DOOR — SERVO', 'DOOR — ELEVATOR'],
  // THE RAMPS, THE EXPLORER'S AIRSTAIR, THE MEDIC'S CREW STAIR, THE MINER'S BELLY LIFT AND THE STATION'S LIFT, while they
  // move: the servo motor through a low filter, the door take B held for as long as they move (round two; the game's
  // maker, 2026-12-02: "I like the 2nd door sound of the servo motor also. I think it makes sense for the ramps to make
  // the servo motor sound, and the doors to make the "chhuuhh" sound", and of RMRF's elevator, which round one played
  // here, "I can't even hear it it all": it stays in the lab, as LIFT — ELEVATOR, and nothing here plays it)
  servo: 'LIFT — SERVO',
  // THE FOOTSTEPS, by what is underfoot (his: "some footstep noises might be good too"; of the moon, "Yeah a muffled thud
  // for the moon")
  steps: { metal: 'STEP — METAL', sand: 'STEP — SAND', dirt: 'STEP — DIRT', mud: 'STEP — MUD', grass: 'STEP — GRASS', splash: 'STEP — SPLASH', moon: 'STEP — MOON' },
};

// HOW LOUD (measured from renders, ~/pw/space-math/SOUNDS_1_PI_NEBULA.md): with the HUD's volume as it starts (0.8), a
// voice clip speaks at about -23 dB and the station's music plays at about -29 dB; the engine (take E) at 0.27 sits at
// about -38 dB idling to -32 dB at full RPMs, 9 to 15 dB under a voice and 3 to 9 dB under the music, so a person
// speaking stays clear over it with nothing turned down. The jump at about -30 dB in all (its loudest stretch, the colours all round, -28 dB); a chime at about -29 dB
// (A) and -26 dB (B) over its first 0.3 s.
export const LEVEL = { engine: 0.27, jump: 1, chime: 0.8,
  // (SOUNDS 2) the engine of the ship of the run heard from its engineering room (ENGINE.here), louder than the engine
  // heard from everywhere (`engine`, which the labs' flying still has) so that from the cockpit, 9 to 12 m forward of its
  // drive, it is about as loud as it was (within 3 dB; a sound from a place loses 3 dB to the panner's left and right),
  // and about 7 dB louder in the engine room (the levels: ~/pw/space-math/SOUNDS_2.md)
  engineHere: 0.86,
  // the loudest tenth of a second at the ears with the HUD's volume as it starts (a voice about -18.5 dB): a door's air
  // at 2 m about -33 dB; the motor of a ramp or a lift within 3 m about -33 dB too (round two: the servo, as loud as a
  // door; round one's elevator was -35 dB and mostly under what a phone plays); a step from the camera behind her about
  // -44 dB, the metal one about -47 (round two, his "they all might need to be more quiet": 5 dB down for every step,
  // and the metal one 3 dB more in the lab, muffled; round one: -39 dB) (each patch's own loudness is set in the lab;
  // the other two door takes are made as loud as the air one there, so `door` plays any of them)
  door: 0.7, servo: 0.7, step: 0.56,
};

export const ENGINE = {
  near: 8, far: 120,             // another ship's engine: full within 8 m, quieter on out to 120 m, not heard past it
  fadeIn: 0.4, fadeOut: 0.5,     // s: an engine starts and stops softly (never a click)
  rise: 1.2, fall: 0.8,          // the most the RPMs move in a second, up and down (with the engine's own 50 ms glide)
  linger: 0.25,                  // s: an engine nobody has asked for in this long is stopped (a ship put away, a run given up)
  // THE WATCHDOG (makeWatch): a check every `every` s; `misses` checks in a row with no frame between them (the game's
  // loop gone, not one slow frame: a new planet's first picture can take over a second) and every engine and the
  // jump's hum are stopped
  watch: { every: 0.25, misses: 6 },
  leap: 50,                      // m: a ship moved further than this in one frame was put somewhere, not flown: no speed from it
  idle: 0.15,                    // the flight model's own idle (src/flymodel.js stepShip: S.engine eases to it, power on)
  aloft: 0.2,                    // the RPMs of a ship held up off the floor, going nowhere
  fast: 25,                      // m/s: a ship that moves by itself at this speed or more is at full RPMs
  // how many engines may sound at once, the nearest, at each quality level (the flown ship's always among them)
  most: { low: 2, medium: 3, high: 4 },
  // THE SHIP OF THE RUN HEARD FROM ITS ENGINEERING ROOM (SOUNDS 2; the game's maker, 2026-12-01: "they should be proximity
  // based. So you hear the engine the loudest from the engineering area"): full within `near` m of its drive, softer
  // further off at `rolloff` (the panner's inverse rule: near / (near + rolloff (d - near))), so the cockpit hears it a
  // few dB under the engine room and she hears it fade as she walks off from the ship on the ground; past `far` no
  // softer
  here: { near: 3, rolloff: 0.7, far: 200 },
};

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

// THE RPMS OF A FLOWN SHIP, from what it is doing (src/flymodel.js): its throttle is S.engine (0.15 idling, up to 1 with
// "forward" held, eased by the flight model itself); held up off the floor it works at least ENGINE.aloft; climbing or
// coming down it works harder, up to halfway with the most up or down speed it has. Down on the floor with the power on
// it idles (0); with the power off its engine is silent (rpmOf is 0, and src/engines.js plays nothing).
export function rpmOf(S) {
  if (!S || !S.power || S.landed) return 0;
  const throttle = clamp01((S.engine - ENGINE.idle) / (1 - ENGINE.idle));
  const climb = clamp01(Math.abs(S.v[1]) / FEEL.speed.up);
  return Math.max(ENGINE.aloft, throttle, ENGINE.aloft + (1 - ENGINE.aloft) * 0.5 * climb);
}
// a ship that moves by itself (or a flown ship moved by a scripted part of a run, its flight model still, its own speed
// zero): held up at least ENGINE.aloft, at full by ENGINE.fast m/s
export const rpmOfSpeed = (v) => ENGINE.aloft + (1 - ENGINE.aloft) * clamp01((+v || 0) / ENGINE.fast);

// THE FLOOR A RUN GIVES ITS SHIP WHERE IT MOVES IT ITSELF (src/engines.js own(S, floor)): a rescue's (src/rescue.js),
// by its part: standing on the ground with the pods, idling; flown down, the hover, the lift, the climb, above: held up.
// At the rocks (src/fieldfly.js: the drill, the ride) the ship floats in space: idling when still.
const GROUND = new Set(['pods', 'wait', 'board']);
export const rescueFloor = (phase) => (GROUND.has(phase) ? 0 : ENGINE.aloft);
export const FIELD_FLOOR = 0;

// the RPMs eased toward what is wanted: never a jump in pitch, whatever the number asked for does
export function easeRpm(now, want, dt) {
  const d = want - now, up = ENGINE.rise * dt, down = ENGINE.fall * dt;
  return now + (d > up ? up : d < -down ? -down : d);
}

// THE ENGINES THAT SOUND: of those that could, the n nearest the ears, none past ENGINE.far
const byD = (a, b) => a.d - b.d;
export function nearest(list, n, out) {
  out.length = 0;
  for (let i = 0; i < list.length; i++) if (list[i].d <= ENGINE.far) out.push(list[i]);
  out.sort(byD);
  if (out.length > n) out.length = Math.max(0, n);
  return out;
}
export const mostFor = (quality) => ENGINE.most[quality] ?? ENGINE.most.medium;

// A WATCH ON A SOUND KEPT GOING BY THE GAME'S FRAMES: beat() each frame; arm() once something sounds; when ENGINE.watch
// .misses checks in a row have come with no beat between them, dead() is called and the watch stops (armed again by
// the next sound). One slow frame is one missed check, never enough.
export function makeWatch(dead) {
  let iv = 0, beats = 0, missed = 0;
  const check = () => {
    if (beats) { beats = 0; missed = 0; return; }
    if (++missed >= ENGINE.watch.misses) { W.disarm(); dead(); }
  };
  const W = {
    beat() { beats++; },
    // (in node's tests a timer that keeps nothing alive: .unref; a browser's is a number)
    arm() { if (!iv) { missed = 0; beats = 0; iv = setInterval(check, ENGINE.watch.every * 1000); if (iv && iv.unref) iv.unref(); } },
    disarm() { if (iv) { clearInterval(iv); iv = 0; } },
    get armed() { return !!iv; },
  };
  return W;
}

// THE JUMP, HEARD (src/wormhole.js): the three patches at the wormhole's own moments, in the game's own time.
//   const J = makeJumpSound(sound)    (the game's sound player, or a stand-in)
//   J.begin(tunnel)   a jump begins: the tear (tunnel: begun in the colours, as the Drill Lab's arrival: the hum at once)
//   J.event(ev)       'shut' (the hum), 'open' (the hum stops, the far end opens)
//   J.step(jump)      each frame with the jump's plain state (src/wormplan.js): while the colours are all round the hum
//                     sounds, started again if anything stopped it (a hidden page, its own last guard); it ends with
//                     the colours: at 'open', or once they are past the longest they can last, in the game's own time
//   J.hush()          everything stopped (the jump put away)
// The hum is under a watch (makeWatch): if the frames stop coming mid-tunnel (the game's loop gone), it stops.
const HUM = { volume: LEVEL.jump, fade: 0.15, most: 120 }, TEAR = { volume: LEVEL.jump }, OPEN = { volume: LEVEL.jump };
export function makeJumpSound(sound) {
  let tear = null, hum = null;
  const humOff = (f = 0.3) => { if (hum) { hum.stop(f); hum = null; } watch.disarm(); };
  const watch = makeWatch(() => humOff());
  // (its wall-clock `most`, 120 s, is only the last guard against a hum left behind: the colours' own end is game time)
  const humOn = () => { if (!hum || !hum.on) { hum = sound.patch(SOUNDS.jump.tunnel, HUM); if (hum) watch.arm(); } };
  const J = {
    hush() { if (tear) { tear.stop(0.15); tear = null; } humOff(); },
    begin(tunnel = false) { J.hush(); if (tunnel) humOn(); else tear = sound.patch(SOUNDS.jump.tear, TEAR); },
    event(ev) {
      if (ev === 'shut') { tear = null; humOn(); }
      else if (ev === 'open') { humOff(); sound.patch(SOUNDS.jump.open, OPEN); }
    },
    step(jump) {
      watch.beat();
      if (!jump || jump.phase !== 'tunnel') return;
      if (jump.t > JUMP.most + 1) humOff(); else humOn();
    },
    get humming() { return !!(hum && hum.on); },
  };
  return J;
}

// A POD'S LOCK, HEARD (src/podlock.js): the chime for a right answer once for a lock, at the moment its last answer is
// judged right (the lock box's onSolved); a lock closed so quickly after its solving move that the box never said so
// chimes as it opens instead (its onBox, solved); a box thrown away after its chime (a level arrow in its review) and
// solved again does not chime a second time for the same lock.
//   const L = makeLockChime(sound)    L.solved()   L.opened()   L.chimed
const CHIME = { volume: LEVEL.chime };
export function makeLockChime(sound) {
  let chimed = false;
  const ring = () => { if (chimed) return; chimed = true; sound.patch(SOUNDS.chime, CHIME); };
  return { solved: ring, opened: ring, get chimed() { return chimed; } };
}

// ── SOUNDS 2: THE ENGINE WHERE IT IS, THE DOORS, THE RAMPS AND LIFTS, THE FOOTSTEPS ─────────────────────────────────────

// WHERE A SHIP'S ENGINE IS HEARD FROM: in its engineering room (its blueprint's room of kind 'engineering'), the machine
// that drives it (named a drive: "Reactor and drive", "Drive and pumps"), else its reactor, else its first machine, else
// the room's middle; at half its height (as drawn: the blueprint's h, 1.8 m unless given) over the room's floor.
// -> [x, y, z] in the ship's cabin's own frame (x, z the blueprint's; y over the cabin's frame, `deck` its deck's height,
// as src/boarding.js core has it), or null: a ship with no engineering room.
export function engineSpot(bp, deck = 0) {
  const room = bp && (bp.rooms || []).find((r) => r.kind === 'engineering'); if (!room) return null;
  const items = (bp.items || []).filter((it) => it.room === room.id && it.rect), machines = items.filter((it) => it.kind === 'machine');
  const it = machines.find((m) => /drive/i.test(m.name || '')) || machines.find((m) => /reactor/i.test(m.name || '')) || machines[0] || null;
  const r = it ? it.rect : room.rect, h = it ? Math.min(+it.h || 1.8, 2.2) : 1.8;
  return [(r[0] + r[2]) / 2, deck + (room.floor || 0) + h / 2, (r[1] + r[3]) / 2];
}

// THE DOORS (src/doorsounds.js): each of the kit's doors that moves near the ears is heard from where it is. A sliding
// door (the station's doors and hatches, the lift's doors, the docking airlock's, the cabins' doors and their airlocks'
// inner doors) gives the air's "chhhuuhhh" as it starts to open and as it starts to shut; a ship's way in that comes
// down (the Medic's ramps and its crew door's stair, the Explorer's airstair) and the Miner's belly lift give the motor
// for as long as they move; an airlock's outer door that is also its stair (the Medic's crew door, the Explorer's
// airstair: "the airlock's doors" and "the Explorer's airstair" both) gives both. Nothing else the kit calls a door is heard (the landing legs and their wells' doors, the
// Miner's arms, canisters, trays and pods, the crane, the ore sockets: none is a door to the game's maker's ear, and
// most move only in flight or at a job).
//   near, far, rolloff    a door's air: full within `near` m, softer out to `far`, not played past it
//   most                  at most this many doors' air at once (the nearest), by the game's quality level
//   again                 s: one door's air not again sooner (a door turned back at once)
//   settle                s: a door's air only once it has gone on the same way this long (round two: the lift's doors,
//                         with her walking along the edge of their reach, twitched shut and open again in 0.06 s and
//                         were heard shutting; the film from the terminal to the lift)
//   still                 a door's t moving less than this in a frame is standing still
//   motor                 the same for the motors, and fade (s: in), stop (s: out as it arrives)
export const DOOR = {
  near: 2, far: 20, rolloff: 1.3, most: { low: 2, medium: 3, high: 4 }, again: 0.3, settle: 0.1, still: 1e-4,
  motor: { near: 3, far: 40, rolloff: 1, most: { low: 1, medium: 2, high: 3 }, fade: 0.12, stop: 0.3 },
};
// the kit's door pieces, by kind (each door is a piece of a room: kit/catalog.js, kit/lift.js, kit/ships/*-built.js;
// a cabin's doors are pieces of its walls, 'cabin1 walls' and so on, kit/ships/cabin-room.js)
const AIR = new Set(['hatch', 'liftDoor', 'airlock']), MOTOR = new Set(['mdRamp', 'mbLift']), BOTH = new Set(['mdCrewDoor', 'ebAirstair']);
export function doorKind(D) {
  if (!D || D.glide) return null;
  const p = D.piece || '';
  if (BOTH.has(p)) return 'both';
  if (MOTOR.has(p)) return 'motor';
  if (AIR.has(p) || (p === 'wall' && D.variant === 'door') || /^cabin\d* walls$/.test(p)) return 'air';
  return null;
}

// ON THE MOON, OUTSIDE (round two; the game's maker, 2026-12-02, to the question of round one: "Not heard outside on the
// moon (no air to carry them); heard again once she is back in the airlock"): on a world with no air, while she is out
// of the ship (on foot on the ground, not in its rooms nor its airlock), the ship's own sounds (its engine idling, its
// doors, its ramps' and its stair's motor) are not heard; back in the airlock or the cabin, they are. Her own steps out
// there are the suit's muffled thud as before (STEPS, surfaceOf).
export const shipHeard = ({ air = true, outside = false } = {}) => air !== false || !outside;
// OTHER PEOPLE'S STEPS ON THE MOON, by the same reason (no air to carry them; SUITS 1, the coordinator's addition from his
// answer above): on a world with no air, someone else's step outside the ship (the rescued, her paramedic: walkerOut, out
// of its rooms and its airlock) is not heard, nor anyone's in it while she is outside (earsOut); her own are, the suit's
// muffled thud
export const stepHeard = ({ air = true, own = false, walkerOut = false, earsOut = false } = {}) => air !== false || own || (!walkerOut && !earsOut);

// THE FOOTSTEPS (src/footsteps.js): hers and the crew's walking near her, each step as a foot lands, from where it lands.
//   most      how many walkers are heard at once, hers first and then the nearest, by the quality level
//   far       m from the ears: nobody further off is heard
//   near, rolloff   full within `near` m (the camera behind her is about 3 m from her feet), softer further off
//   tone      how far each step's tone knob is turned at random (the patch's `tone`, -1..1: its filters a little up or
//             down), so no two steps are the same; loud: each step a touch louder or softer; run: running a little louder
export const STEPS = { most: { low: 2, medium: 3, high: 5 }, far: 14, near: 3, rolloff: 1, tone: 0.6, loud: [0.8, 1.05], run: 1.25 };
// WHERE IN THE CLIPS A FOOT LANDS (share of the clip): measured on the crew's own walking and running clips, both
// skeletons and six outfits alike (~/pw/space-math/rigs/sounds-2/footphase.cjs: a foot lands as its height comes down
// through 15 % of its swing; men's and women's the same, the outfits the same to a thousandth)
export const LANDS = { Walk: [0.035, 0.535], Run: [0.395, 0.935], Run_Left: [0.395, 0.935], Run_Right: [0.395, 0.935], Run_Back: [0.29, 0.79] };
// did a clip's play go past a point (share of the clip) between two frames? (once round at most: was -> now, wrapping)
export function crossed(was, now, at) {
  if (was < 0) return false;
  return was <= now ? at > was && at <= now : at > was || at <= now;
}
// WHAT IS UNDERFOOT ON A PLANET (src/planet/land.js), as the ground is drawn there (src/planet/ground.js): no air, the moon
// (felt through the suit); in water deeper than a few centimetres, a splash; on a dry bed's cracked mud, mud (its mark
// well in, as the ground draws its plates); where the meadows' grass is drawn (what grows there, less its rock), grass;
// the canyons' sand; elsewhere (the meadows' bare earth and rock) dirt.
export const UNDERFOOT = { wade: 0.04, bed: 0.64, grass: 0.45 };
export function surfaceOf(land, x, z) {
  if (!land || !land.kind) return 'dirt';
  if (land.kind.air === false) return 'moon';
  if (land.waterAt && land.waterAt(x, z) - land.heightAt(x, z) > UNDERFOOT.wade) return 'splash';
  if (land.basins && land.basins.some((b) => b.type === 'bed') && land.basinAt && land.basinAt(x, z) >= UNDERFOOT.bed) return 'mud';
  if (land.kind.id === 'canyon') return 'sand';
  const rock = land.rockAt ? Math.min(1, Math.max(0, (land.rockAt(x, z) - 0.15) / 0.7)) : 0;
  if (land.growthAt && land.growthAt(x, z) * (1 - rock) >= UNDERFOOT.grass) return 'grass';
  return 'dirt';
}
