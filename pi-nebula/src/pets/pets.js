// THE STATION'S PETS IN THE GAME: the cats and dogs of src/pets/petlife.js, loaded, walked and drawn (as src/people.js
// does the people). Loaded only after the station is up and its people are aboard, and only the pets this station has
// (petlife.js pickPets: six of the 24); none of it at all with the switch off (petlife.js petsWanted; src/main.js).
//
//   const pets = await makePets({ W, walls, seed, people: () => people })
//   pets.update(dt, { player, camera })   their day goes on; whoever is drawn moves
//   pets.eyes(out)    pushes where the pets on the move are (the station's doors open for them, as for the people)
//   pets.list         [{ no, id, name, kind, home, pos, heading, act, shown, ... }]
//   pets.alarms       the loud alarms, counted as they happen: inWall (standing where the walls would not let a person
//                     stand), outOfRoom (outside the rooms a pet may be in), inPerson (its middle within 0.3 m of a
//                     person's), stuck (over 4 s with a way to go and nothing gained), noSpot (nowhere to go was found)
//   pets.stats()      { loaded, shown, tris, bytes, ms }
//   pets.put(no, at, heading, act)   (for the rigs) a pet stood somewhere at once, doing that ('rest' | 'stand')
//   pets.offered()    the pet the "Pet" prompt offers now (or null); pets.petNow(no) presses it (petlife.js PETTING)
//
// A SHIP'S CAT (PETS 5; the game's maker chose a cat on the Explorer and one on the Medic): the same brain and the same
// way of getting about, one cat living aboard a ship: makePets({ ..., ship }) with
//   ship = { id, picks: [{ no, id, kind: 'cat', home }],   the cat (the same on that ship every time: src/pets/shipcats.js)
//            rooms(x, y, z) -> a room name, or null where it may not be (the airlock, the cockpit, the rooms with jobs),
//            frame() -> the cabin's matrix in the world now (drawn where the ship is: parked, flown, or out on a run), or
//                       null while the cabin is not built (then nothing of it runs and it is not drawn),
//            bedBusy() -> (optional) someone lies on its bunk: it lies on the floor beside it instead (PETS 6),
//            parked() -> the ship standing still in its hangar, nobody flying it (else the cat stays asleep on its bunk),
//            bed() -> its bunk, in the ship's frame: { x, y, z (the pad's top), heading, stand: [x, z] } }
// It wanders its rooms and lies about as a station cat does; now and then it hops up onto its bunk and sleeps there
// (SHIP_CAT), and hops down again after. Whenever the cabin is built again it is found asleep on its bunk; while the
// ship is flown or out on a run it stays curled up asleep there, drawn with the ship (no take-off, turn or loss of
// gravity moves it).
//
// HOW THEY GET ABOUT (as the people do, src/people.js, and with their rules): a way is worked out by the walls'
// own way-finding (walls.path, the way a person would walk it: round furniture, through the doors, never onto a floor
// outside the pets' rooms, petlife.js ROAM); walked with the walls' own steps (walls.move: stopped at walls and shut doors,
// slid along them, up and down steps), a pet's middle never where the walls would not let a slim person stand (PET_R),
// its whole body clear of anything solid where it stops (bodyClear: nose to tail, at its own heights). The clip and its
// pace come from src/pets/driver.js (the Dino Lab's driver, unchanged): Walk or Run played at the speed the pet really
// goes over the floor, so its feet keep to it; standing about, each pet its own round of clips at its own pace, never in
// step with another. Walking, a pet waits for anyone in its way (and works its way out again after a few seconds); anyone
// walking up to it (the player or a person), it gets out of their way.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { coatLook } from './coatlook.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js';
import { makeCrowd, ST, MOOD, CYCLES, STILL } from './driver.js';
import { MODELS, PAWSUP } from './models.js';
import { PET, sizeOf, petFile } from './kinds.js';
import { pickPets, HOMES, LIFE, MEET, roamable, nextAct, paceOf, briskOf, dashOf, driveV, GOING, seeded, seedOf, hashPet, PET_MOOD, PETS_ON, BOUND, boundOf, wantsBound, boundsNow, straightAhead, PETTING, petHow, petOffered } from './petlife.js';
import { resolve, shadeUnder } from '../people.js';
import { legsOf, plant, bend, BEND, landsOf, moveClips, STANDS } from './legs.js';
import { makePetSounds } from './petsounds.js';
import { makeReach } from './petreach.js';
import { footStep } from './feet.js';
import { shine } from '../player.js';

// the pets' own standing mood, added to the driver's tables (the driver's file is the Dino Lab's, unchanged)
const S_PET = 40;
MOOD[S_PET] = 'pet'; CYCLES.pet = PET_MOOD;
// m: a pet's middle never nearer a wall than this (a slim person: walls.free), the farthest it is drawn from the camera,
// and nearer than which its clips are posed every frame (every other frame beyond)
export const PET_R = 0.22, SEEN = 32, NEAR_POSE = 12;
// (PETS 7: the most an own pet coming along behind you quickens its own trot or bound to keep up: speedFor)
export const HURRY = 1.35;
// (PETS 7: a following pet's spot by you counts as reached within `near` m once it lies more than `off` radians off its
// heading: inside the circle it turns round in, so it never circles it)
export const FOLLOW_ENDS = { near: 0.9, off: 1.2 };
// radians a second, at the least, that a pet turns round when it sets off facing away from where it goes (its paws held,
// stepping round: a dog turns round quickly, a cat a little slower)
const ROUND = { dog: 1.2, cat: 0.9 };
// (coming to be petted, close by the player: a big turn taken nearly on the spot, quicker, as a dog swings round to you)
const PIVOT = { dog: 2.4, cat: 1.6 };
// (a small dog up on a leg as the player walks off gets down this much quicker than it does when done: off before their legs swing)
const PAWS_OFF = 1.6;
// A SHIP'S CAT (PETS 5): its rooms' home radius (m); how near a door it may stop (m: the cabins are small); the chance a
// rest is taken up on its bunk; where it lies on the bunk (m toward the foot end from the pad's middle, and over the pad);
// how far out from the bunk's stand point its floor spot is looked round (m); the hop (s, and how high its arc rises, m) and the point of its Bound the hop starts at (0..1); how long it sleeps on
// at first, when the cabin is built (s)
export const SHIP_CAT = { r: 2.2, door: 0.7, bunk: 0.3, foot: 0.5, onPad: 0.02, out: 0.25, hop: 0.5, arc: 0.22, phase: 0.25, wake: [15, 60] };
// (the clips whose paws are heard landing: PETS 5)
const LAND_CLIPS = ['Walk', 'Run', 'Bound', 'PawsUp', 'PawsDown'];
// (the player's boot, as the pets keep off it: how far the toe reaches forward of the ankle, and how round it is, metres)
const BOOT = { long: 0.15, r: 0.05 };
// SLOWING FOR A TURN (PETS 3): a corner of its way turning more than `from` radians is come up to at no more than its walk
// times (1 + `easy`), down to its walk for a turn of `full` radians or more; it eases down `brake` m/s for every metre
// nearer the corner. LOOK: how far ahead it looks for someone in its way grows `ahead` m for every m/s it goes.
export const TURN = { from: 0.35, full: 1.3, easy: 1.0, brake: 1.6 }, LOOK = { ahead: 0.5 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const _v = new THREE.Vector3(), _s = new THREE.Sphere(new THREE.Vector3(), 0.8), _f = new THREE.Frustum(), _pm = new THREE.Matrix4(), _cw = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);

export async function makePets({ W, walls, seed = 'station', people = () => null, n = PETS_ON, base = new URL('../../assets/pets/', import.meta.url).href, sounds = undefined, ship = null, field = null, others = null }) {
  // (PETS 5: the pets heard, src/pets/petsounds.js; sounds: null for none, as the rigs and labs may ask)
  const heard = sounds === undefined ? makePetSounds() : sounds;
  const t0 = performance.now();
  const chosen = ship ? ship.picks : field ? field.picks : pickPets(seed, n), alarms = { inWall: 0, outOfRoom: 0, inPerson: 0, stuck: 0, noSpot: 0, seen: {}, said: [] };
  const alarm = (k, P, words) => { alarms[k]++; if (alarms.said.length < 40) alarms.said.push(k + ': ' + P.id + ' ' + words); if (!alarms.seen[k + P.no]) { alarms.seen[k + P.no] = 1; console.warn('pets: ' + k + ': ' + P.id + ' ' + words); } };
  const rnd = seeded(seedOf(seed) ^ 0x5bd1e995);
  // (the room a point is in, by the station's own rooms; cached on a quarter-metre grid, for the ways' many asks)
  const roomCache = new Map();
  // (PETS 7: your own pet in the station is a field's walker too, with rooms of its own: field.rooms(x, y, z) -> a room or null)
  const roomAt = field ? (field.rooms ? (x, y, z) => field.rooms(x, y, z) : () => 'ground') : ship ? (x, y, z) => ship.rooms(x, y, z) : (x, y, z) => { const k = Math.round(x * 4) + ',' + Math.round(y * 2) + ',' + Math.round(z * 4); let r = roomCache.get(k); if (r === undefined) { const zz = W.zoneAt(_v.set(x, y + 0.5, z)); r = zz ? zz.id : null; roomCache.set(k, r); } return r; };
  const okRoom = field ? (field.rooms ? (x, y, z) => !!field.rooms(x, y, z) : () => true) : ship ? (x, y, z) => !!ship.rooms(x, y, z) : (x, y, z) => roamable(roomAt(x, y, z));
  // (PETS 6, OUT ON A WORLD (field): open ground is not a station's level floor. Where field.loose(x, z) says a point is
  // on the ground, a floor a little higher or lower than the pet's own is still the same floor, by how far off it is (as
  // a slope is walked), and its body may stand over ground that is not quite level)
  const loose = field && field.loose ? field.loose : null;
  const tol = (x, z, d, base) => (loose && loose(x, z) ? base + 0.6 * d + 0.1 : base);

  // ── the pets: where each lives ─────────────────────────────────────────────────────────────────────────────────
  const list = [];
  for (const c of chosen) {
    const M = MODELS[c.id], H = ship ? { r: ship.r || SHIP_CAT.r } : field ? { r: 3 } : HOMES.find((h) => h.id === c.home); if (!M || !H) continue;
    // (a ship's cat: its home is by its bunk, found when the cabin is built (shipWake); out on a world, where it is put)
    const at = ship || field ? { pos: c.at ? new THREE.Vector3(...c.at) : new THREE.Vector3() } : resolve(W, walls, H.at); if (!at || !ship && !okRoom(at.pos.x, at.pos.y, at.pos.z)) { console.warn('pets: no home ' + c.home + ' for ' + c.id); continue; }
    const s = sizeOf(c.id, M);
    list.push({ no: c.no, id: c.id, name: PET[c.id].name, kind: c.kind, home: c.home, H: { pos: at.pos, r: H.r }, M, s, clips: M.clips,
      half: Math.max(M.nose, -M.tail) * s, wide: M.wide * s, tall: M.withers * s,
      pos: at.pos.clone(), heading: 0, v: 0, want: 0, act: null, state: S_PET, drawnY: at.pos.y, shown: false, inScene: false, zone: null, lookYaw: 0, metAt: -1e9, last: new THREE.Vector3(), lastT: 0, body: null });
  }

  // ── the places: a spot to stand or lie, near a point ───────────────────────────────────────────────────────────
  // (everyone's spots: the people's (their stands, seats, talks) kept clear of, as is any patch they keep off)
  const pp = () => { const p = people(); if (!p) return []; if (p._petSpots) return p._petSpots; const out = []; for (const L of Object.values(p.groups || {})) for (const s of L || []) if (s && s.pos) out.push(s.pos); for (const L of Object.values(p.seats || {})) for (const s of L || []) if (s && s.seat) out.push(s.seat); return (p._petSpots = out); };
  const doors = () => walls.doors.map((d) => d.box.getCenter(new THREE.Vector3()));
  let doorAts = null;
  // a pet's whole body clear of anything solid, standing at x, y, z facing `heading` (nose to tail, either side, low and
  // at its back's height), on one floor all along (no nose over a step)
  function bodyClear(P, x, y, z, heading) {
    const fx = Math.sin(heading), fz = Math.cos(heading), rx = fz, rz = -fx, w = P.wide * 0.42;
    for (const a of [P.M.nose * P.s * 0.92, P.M.nose * P.s * 0.45, 0, -P.half * 0.5, -(P.M.body - P.M.nose) * P.s * 0.95]) {
      for (const sd of [-w, 0, w]) {
        const px = x + fx * a + rx * sd, pz = z + fz * a + rz * sd;
        // (the lowest look a voxel and a bit over the floor: a floor laid a centimetre proud of the next fills the voxel
        // its top is in, the galley's among them)
        for (const h of [0.13, Math.max(0.2, P.tall * 0.55), P.tall * 0.95]) if (walls.solidAt(px, y + h, pz)) return false;
        const tb = tol(px, pz, Math.abs(a), 0.12), f = walls.floorAt(px, pz, y + 0.08 + tb, 0.28 + 2 * tb); if (f === null || Math.abs(f - y) > tb) return false;
      }
    }
    return true;
  }
  // nothing solid within `d` m ahead of its nose (a pet stood facing a wall reads as stuck)
  function faceClear(P, x, y, z, heading, d = 0.45) {
    const fx = Math.sin(heading), fz = Math.cos(heading), a0 = P.M.nose * P.s;
    for (let a = a0 + 0.1; a <= a0 + d; a += 0.1) if (walls.solidAt(x + fx * a, y + P.tall * 0.6, z + fz * a) || !walls.free(x + fx * a, y, z + fz * a, 0.12)) return false;
    return true;
  }
  // a spot is fit to stand or lie in: a floor in the pets' rooms where a slim person could stand, off the people's patches
  // and spots, out of doorways, away from the other pets
  let why = null;     // (for the rigs: why spots were turned down, counted: pets.probe)
  const no = (k) => { if (why) why[k] = (why[k] || 0) + 1; return false; };
  function spotOk(P, x, y, z) {
    if (!okRoom(x, y, z)) return no('room');
    if (!walls.free(x, y, z, PET_R)) return no('wall');
    const pe = people(); if (pe && pe.noGo && pe.noGo(x, z)) return no('keptOff');
    for (const q of pp()) if (Math.abs(q.y - y) < 1 && Math.hypot(q.x - x, q.z - z) < 1.1) return no('peopleSpot');
    if (!doorAts) doorAts = doors();
    for (const d of doorAts) if (Math.abs(d.y - y) < 2.5 && Math.hypot(d.x - x, d.z - z) < (ship ? SHIP_CAT.door : 1.5)) return no('door');
    for (const Q of list) if (Q !== P) { const q = Q.act && Q.act.to ? Q.act.to : Q.pos; if (Math.hypot(q.x - x, q.z - z) < 1.0 || Math.hypot(Q.pos.x - x, Q.pos.z - z) < 0.8) return no('pet'); }
    // (PETS 7: and the pets of the other walkers about the same floors: the station's and your own pet keep apart)
    if (others) for (const Q of others()) { if (!Q.pos || Math.abs(Q.pos.y - y) > 1) continue; const q = Q.act && Q.act.to ? Q.act.to : Q.pos; if (Math.hypot(q.x - x, q.z - z) < 1.0 || Math.hypot(Q.pos.x - x, Q.pos.z - z) < 0.8) return no('pet'); }
    return true;
  }
  // how near a wall a point is (0 open floor .. 1 against walls on several sides): a cat likes to keep out of the way
  // (the nearest wall within 1.3 m in eight ways: the last point toward it a slim body may stand, or null)
  function toWall(x, y, z) {
    let best = null;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a);
      for (let d = 0.1; d <= 1.3; d += 0.1) if (!walls.free(x + dx * d, y, z + dz * d, PET_R)) { if (d > 0.15 && (!best || d < best[2])) best = [x + dx * (d - 0.1), z + dz * (d - 0.1), d]; break; }
    }
    return best;
  }
  function tucked(x, y, z) { let k = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (!walls.free(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, 0.15)) k++; } return k / 8; }
  const avoidFor = (P) => (x, z) => !okRoom(x, P.pos.y, z);
  // the ways a pet may stand at a spot, best first: along the walls near it (back to neither, nose to neither), then
  // away from them, then the rest (heading: radians, 0 along +z)
  function headingsAt(x, y, z) {
    let ax = 0, az = 0;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a); if (!walls.free(x + dx * 0.6, y, z + dz * 0.6, 0.15)) { ax -= dx; az -= dz; } }
    const away = ax || az ? Math.atan2(ax, az) : rnd() * Math.PI * 2, Q = Math.PI / 4, side = rnd() < 0.5 ? 1 : -1;
    return [away + 2 * Q * side, away - 2 * Q * side, away + Q * side, away - Q * side, away, away + 3 * Q * side, away - 3 * Q * side];
  }
  // (a straight walk from a to b a slim person could take: every 0.1 m)
  function straightFree(ax, az, bx, bz, y) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, ts = tol(x, z, Math.hypot(x - ax, z - az), 0.2), f = walls.floorAt(x, z, y + 0.1 + ts, 0.3 + 2 * ts); if (f === null || Math.abs(f - y) > ts || !walls.free(x, f, z, PET_R) || !okRoom(x, f, z)) return false; } return true; }
  // A WAY AND A SPOT: a spot round `c` between rMin and rMax m (and at least `away.d` from `away.p`), with a way there from
  // where the pet is. It comes to the spot on its last straight stretch facing the way it will stand (its body clear
  // that way round, its nose not to a wall: along the wall, best), so it never turns on the spot.
  // -> { to, way, heading } or null
  // (IN SLICES: a spot that cannot be reached, behind people or a shut door, is searched for over the whole station before
  // it is given up, 1 to 3 s of work, and the game froze for it. So a pet turns it over while it stands or lies there, a
  // slice a frame: findWay yields between the slices; findSpot is the same done at once, for the start and the rigs)
  const searchMost = (a, b) => Math.min(12000, Math.round(600 + 250 * Math.hypot(a.x - b.x, a.z - b.z)));
  const atOnce = (g) => { let q; do q = g.next(); while (!q.done); return q.value; };
  const findSpot = (...a) => atOnce(findWay(...a));
  function* findWay(P, c, rMin, rMax, { away = null, tries = 36, pref = 'any', ways = 4, lie = false, place = false } = {}) {
    const cands = [];
    for (let i = 0; i < tries; i++) {
      const a = rnd() * Math.PI * 2, d = rMin + Math.sqrt(rnd()) * (rMax - rMin);
      let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      // (on the same floor: never up on a step, a bench or a platform)
      const tf = tol(x, z, d, 0.08); let f = walls.floorAt(x, z, c.y + 0.32 + tf, 0.72 + 2 * tf); if (f === null || Math.abs(f - c.y) > tf) { no('floor'); continue; }
      // (lying down: against a wall, never out in the middle of the floor where people walk: the spot slid to the
      // nearest wall within a metre and a bit, as near it as a slim body goes)
      if (lie && tucked(x, f, z) < 0.25) { const w = toWall(x, f, z); if (!w) { no('noWall'); continue; } x = w[0]; z = w[1]; f = walls.floorAt(x, z, f + 0.3, 0.5); if (f === null || Math.abs(f - c.y) > 0.08) { no('floor'); continue; } }
      if (away && Math.hypot(x - away.p.x, z - away.p.z) < away.d) { no('away'); continue; }
      if (!spotOk(P, x, f, z)) continue;
      const t = tucked(x, f, z);
      if (lie && t < 0.25) { no('open'); continue; }
      const score = (pref === 'tucked' ? t * 2 : pref === 'open' ? -t : 0) + rnd() * 0.6 - (t > 0.6 ? 1 : 0);
      cands.push({ x, y: f, z, score });
    }
    cands.sort((a, b) => b.score - a.score);
    let tried = 0;
    for (const k of cands.slice(0, 8)) {
      for (const h of headingsAt(k.x, k.y, k.z)) {
        if (!bodyClear(P, k.x, k.y, k.z, h)) { no('body'); continue; }
        if (!faceClear(P, k.x, k.y, k.z, h)) { no('face'); continue; }
        const back = 0.5 + P.half, bx = k.x - Math.sin(h) * back, bz = k.z - Math.cos(h) * back, tk = tol(bx, bz, back, 0), by = walls.floorAt(bx, bz, k.y + 0.3 + tk, 0.5 + 2 * tk);
        if (by === null || !straightFree(bx, bz, k.x, k.z, k.y)) { no('lastStretch'); continue; }
        if (++tried > ways) return null;
        const to = new THREE.Vector3(k.x, k.y, k.z), from = new THREE.Vector3(bx, by, bz);
        // (place: stood there at once, as each is at the start, no way needed)
        if (place) return { to, way: [from, to], heading: h };
        const near = Math.hypot(P.pos.x - bx, P.pos.z - bz) < 0.15;
        let way = near ? [P.pos.clone(), from] : null;
        if (!near) { const S = walls.plan(P.pos, from, { avoid: avoidFor(P), most: searchMost(P.pos, from) }); while (!S.step(-1)) yield; way = S.way; }
        if (!way || way.short > 0.25 || way.length < 2 || way.some((p) => !okRoom(p.x, p.y, p.z))) { no('way'); continue; }
        way.push(to);
        return { to, way, heading: h };
      }
    }
    return null;
  }

  // a few steps straight toward a point, as far as is clear for its body (at least 0.5 m): { to, way, heading } or null
  function stepsToward(P, at, most) {
    const dx = at.x - P.pos.x, dz = at.z - P.pos.z, L1 = Math.hypot(dx, dz) || 1, h = Math.atan2(dx, dz);
    for (let d = most; d >= 0.5; d -= 0.2) {
      const x = P.pos.x + dx / L1 * d, z = P.pos.z + dz / L1 * d, tt = tol(x, z, d, 0.08), f = walls.floorAt(x, z, P.pos.y + 0.22 + tt, 0.42 + 2 * tt);
      if (f === null || Math.abs(f - P.pos.y) > tt || !straightFree(P.pos.x, P.pos.z, x, z, P.pos.y) || !bodyClear(P, x, f, z, h)) continue;
      return { to: new THREE.Vector3(x, f, z), way: [P.pos.clone(), new THREE.Vector3(x, f, z)], heading: h };
    }
    return null;
  }

  // ── the day: what each pet does next ───────────────────────────────────────────────────────────────────────────
  let now = 0;
  const L = (P) => LIFE[P.kind] || LIFE.cat;
  // TURNING IT OVER: what a pet is deciding (a generator, above), a slice a frame while it stands, lies or sits where it is;
  // anything else it is given to do (goTo, standOrRest, a hop) drops it
  function mull(P, g, why = '') { if (!P.act) P.act = { do: 'stand', until: now }; P.mull = g; P.mullWhy = why; mullOn(P); }
  // (getting out of someone's way is worked out faster, four slices a frame: they are walking up to it)
  function mullOn(P) { const g = P.mull; for (let k = P.mullWhy === 'yield' ? 4 : 1; k > 0 && P.mull === g; k--) if (g.next().done && P.mull === g) P.mull = null; }
  function goTo(P, spot, then, { trot = false, why = '' } = {}) {
    P.mull = null; spot.way[0] = P.pos.clone();
    P.act = { do: 'walk', why, to: spot.to, way: spot.way, i: 1, heading: spot.heading, then, trot, held: 0, since: now };
    tails(P.act);
    // (a dog with somewhere to be goes briskly: a way longer than a shuffle, or out of someone's way)
    P.act.brisk = P.kind === 'dog' && (P.act.left >= GOING.longWay || why === 'yield');
    // (PETS ANIM 1: a cat's dash, and now and then a dog's long walk, bound along the straight stretches: petlife.js BOUND;
    // the dice are the pet's own, by how many walks it has taken, so the station's other choices are as before)
    P.walks = (P.walks || 0) + 1; P.act.bound = !!P.clips.Bound && wantsBound(P.kind, why, P.act.left, hashPet(P.no, 1000 + P.walks));
    P.last.copy(P.pos); P.lastT = now;    // (the clock for 'held up' starts with the walk)
    P.want = speedFor(P, P.act);
  }
  // (how far along its way is left from each of its points: A.left, kept up as it goes)
  function tails(A) { const w = A.way, t = new Array(w.length).fill(0); for (let i = w.length - 2; i >= 0; i--) t[i] = t[i + 1] + Math.hypot(w[i + 1].x - w[i].x, w[i + 1].z - w[i].z); A.tail = t; A.left = t[0]; }
  // HOW FAST, going somewhere (src/pets/petlife.js GOING): a cat's dash at a run; a dog briskly at a trot till its last
  // steps; else the walk (a cat getting out of someone's way at its trot, as before)
  // (PETS 7: A.hurry, m/s: your own pet behind you as it comes along, its trot or bound quickened toward your pace, to
  // at most HURRY times its own (its clip played that much faster, so its feet still keep to the floor))
  function speedFor(P, A) {
    P.bounding = boundsNow(P.kind, A.bound, P.straight || 0, A.left ?? 0, P.bounding);
    const v = P.bounding ? boundOf(P.clips, P.s) : A.why === 'dash' ? dashOf(P.clips, P.s) : A.brisk && (A.left ?? 9) > GOING.easeLast ? briskOf(PET[P.id].shoulder, P.clips, P.s) : paceOf(P.kind, P.clips, P.s, A.trot || (A.why === 'yield' && P.kind === 'cat'));
    if (!A.hurry || (A.left ?? 9) < GOING.easeLast || !(P.bounding || A.trot || A.brisk)) return v;
    return Math.max(v, Math.min(A.hurry, v * HURRY));
  }
  function standOrRest(P, what, secs) { P.mull = null; P.act = { do: what, until: now + secs }; P.want = 0; }
  let lastPlayer = null;
  const next = (P) => mull(P, choose(P));
  function* choose(P) {
    // (PETS 7, field.keep: your own pet told to stay goes back to its spot once a little off it (out of someone's way),
    // and rests there, never where it has been pushed to)
    const kept = !!(field && field.keep && field.keep(P));
    const awayFromHome = Math.hypot(P.pos.x - P.H.pos.x, P.pos.z - P.H.pos.z) > P.H.r + (kept ? 0.6 : 2.5) || Math.abs(P.pos.y - P.H.pos.y) > 1;
    if (kept && awayFromHome && !next.force) { const s = yield* findWay(P, P.H.pos, 0, P.H.r, { tries: 30 }); if (s) return goTo(P, s, { do: 'stand', secs: 4 + rnd() * 6 }, { why: 'stay' }); }
    // (a ship's cat: down off its bunk first; or, now and then, up onto it to sleep)
    if (ship && P.onBunk) { hopFor(P, false); return; }
    if (ship && !next.force && rnd() < SHIP_CAT.bunk && bunkFree()) { const B = bunkAt(); const s = B && (yield* findWay(P, B.stand, 0, 0.35, { tries: 30, ways: 6 })); if (s) return goTo(P, s, { do: 'hop' }); }
    const a = next.force ? { do: next.force, secs: 0 } : nextAct(P.kind, rnd, { away: awayFromHome });
    const cat = P.kind === 'cat', pref = cat ? 'tucked' : 'any';
    if (a.do === 'rest' || a.do === 'stand') {
      // (a rest: somewhere a little tucked away, a short walk from here or where it is; a stand: where it is)
      if (a.do === 'rest') { const s = yield* findWay(P, awayFromHome && !kept ? P.pos : P.H.pos, rnd() < 0.5 ? 0.6 : 0, awayFromHome && !kept ? 2.5 : P.H.r + 0.5, { pref, lie: true }); if (s) return goTo(P, s, { do: 'rest', secs: a.secs }); if (tucked(P.pos.x, P.pos.y, P.pos.z) < 0.25) return standOrRest(P, 'stand', 6 + rnd() * 8); }
      return standOrRest(P, a.do, a.secs);
    }
    // (a cat tearing off: never two at once, never lying (it gets up first), never with the player beside it)
    if (a.do === 'dash') {
      const d = crowd.drivers.get(P.no), dashing = list.some((Q) => Q.act && Q.act.why === 'dash');
      const near = lastPlayer && Math.abs(lastPlayer.pos.y - P.pos.y) < 1 && Math.hypot(lastPlayer.pos.x - P.pos.x, lastPlayer.pos.z - P.pos.z) < MEET.cat + 1;
      if (!dashing && !near && !(d && (d.lying || d.rising))) {
        const galley = P.home === 'galley' || !!ship || !!field, s = galley ? yield* findWay(P, P.H.pos, 0.3, P.H.r + 0.4, { away: { p: P.pos, d: 1.8 }, tries: 40 })
          : yield* findWay(P, P.pos, GOING.dashTo[0], GOING.dashTo[1], { tries: 40 });
        if (s && !list.some((Q) => Q.act && Q.act.why === 'dash')) return goTo(P, s, { do: 'stand', secs: L(P).stand[0] + rnd() * 12 }, { why: 'dash' });
      }
      a.do = 'wander';
    }
    if (a.do === 'wander' || a.do === 'visit' && (P.home === 'galley' || ship || field)) {
      const lie = rnd() < (cat ? 0.6 : 0.35), s = yield* findWay(P, P.H.pos, 0.6, P.H.r + (P.home === 'galley' ? 0.4 : 1), { pref, lie });
      if (s) return goTo(P, s, lie ? { do: 'rest', secs: L(P).rest[0] + rnd() * 40 } : { do: 'stand', secs: L(P).stand[0] + rnd() * 15 });
      return standOrRest(P, 'stand', 8 + rnd() * 10);
    }
    if (a.do === 'home') {
      const s = yield* findWay(P, P.H.pos, 0, P.H.r, { pref, lie: cat });
      if (s) return goTo(P, s, { do: cat ? 'rest' : 'stand', secs: cat ? L(P).rest[0] : L(P).stand[1] }, { trot: a.trot, why: 'home' });
      return standOrRest(P, 'stand', 10);
    }
    // (the galley's cat never leaves the galley, as the station's announcement has it: a visit is a wander for it, above)
    if (a.do === 'visit') {
      // another home's room, not its own (its owner, if any, is left room: a spot near it but its own)
      const others = HOMES.filter((h) => h.id !== P.home && h.id !== 'galley');
      for (let k = 0; k < 3; k++) {
        const H = others[Math.floor(rnd() * others.length)], at = resolve(W, walls, H.at); if (!at) continue;
        const lie = rnd() < 0.5, s = yield* findWay(P, at.pos, 0.5, H.r + 1, { pref, lie });
        if (s) return goTo(P, s, { do: lie ? 'rest' : 'stand', secs: a.secs * 0.6 }, { trot: a.trot, why: 'visit' });
      }
      return standOrRest(P, 'stand', 10);
    }
    return standOrRest(P, 'stand', 10);
  }

  // ── where each starts: near its home, half of them lying down already (each its own, the same every load) ──────────
  // (a ship's cat: on its bunk, asleep, each time its cabin is built: shipWake)
  // (out on a world: stood where it is put, its script (field.think) has it from there)
  if (field) for (const P of list) { const c = chosen.find((q) => q.no === P.no); P.heading = c && c.heading || 0; P.drawnY = P.pos.y; P.last.copy(P.pos); standOrRest(P, 'stand', 1e9); }
  if (!ship && !field) for (const P of list) {
    let s = null; const lie = hashPet(P.no, 1) < (P.kind === 'cat' ? 0.6 : 0.4);
    for (let k = 0; k < 4 && !s; k++) s = findSpot(P, P.H.pos, 0, P.H.r + k * 0.6, { pref: P.kind === 'cat' ? 'tucked' : 'any', tries: 60, lie: lie && k < 3, place: true, ways: 8 });
    if (s) { P.pos.copy(s.to); P.heading = s.heading; } else { alarm('noSpot', P, 'at its home ' + P.home); P.heading = hashPet(P.no, 3) * 6.28; }
    P.drawnY = P.pos.y; P.last.copy(P.pos);
    standOrRest(P, lie && tucked(P.pos.x, P.pos.y, P.pos.z) >= 0.25 ? 'rest' : 'stand', (lie ? 20 : 6) + hashPet(P.no, 2) * 30);
  }

  // ── the models: only those this station has, each fetched once ──────────────────────────────────────────────────
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map(), landsAt = new Map();
  let bytes = 0, tris = 0, loaded = 0;
  const loadOne = (id) => {
    if (!models.has(id)) models.set(id, loader.loadAsync(base + petFile(id)).then((g) => {
      bytes += MODELS[id].bytes;
      // (lit as the crew's skin and hair are: the room's own light, kit/crew.js's 0.55 of it, src/player.js shine)
      g.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { m.envMapIntensity = 0.55; m.roughness = Math.max(m.roughness, 0.85); } } });
      // (no thin pale lines where the coat's pieces meet, seen from further off: coatlook.js)
      g.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) coatLook(m); });
      return { scene: g.scene, clips: Object.fromEntries(g.animations.map((a) => [a.name, a])) };
    }));
    return models.get(id);
  };
  const ready = (async () => {
    for (const P of list) {
      try {
        const G = await loadOne(P.id);
        const root = new THREE.Group(), o = SkeletonUtils.clone(G.scene); o.scale.setScalar(P.s); root.add(o);
        const shade = shadeUnder(root); shade.scale.set(Math.max(0.25, P.wide * 2.2) / 0.9, 1, P.M.whole * P.s * 0.95 / 0.9);
        const mixer = new THREE.AnimationMixer(o), actions = new Map(), meshes = [];
        o.traverse((c) => { if (c.isMesh) { meshes.push(c); tris += (c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count) / 3; } });
        const bone = (nm) => o.getObjectByName(nm) || null;
        P.body = { root, o, mixer, actions, G, neck: bone('neck_1'), head: bone('head'), chest: bone('chest'), legs: legsOf(o, mixer, G.clips.Walk) };
        // (PETS 5: where in each clip a paw lands, for its steps heard: measured once a model)
        if (!landsAt.has(P.id)) landsAt.set(P.id, landsOf(o, mixer, G.clips, LAND_CLIPS));
        P.body.lands = landsAt.get(P.id);
        // (and where beside a person it can be petted, for the prompt's look: hasRoom)
        for (const side of [1, -1]) if (!roughAt.has(P.id + ':' + side)) { await new Promise((go) => setTimeout(go, 0)); roughSpots(P, side); }
        root.position.copy(P.pos); root.rotation.y = P.heading;
        if (field && field.body) field.body(P, P.body);
        loaded++;
      } catch (e) { console.warn('pets: could not load ' + P.id, e); }
      await new Promise((go) => setTimeout(go, 0));
    }
    stats.ms = Math.round(performance.now() - t0);
  })();
  const stats = { ms: 0 };

  // ── the clips ───────────────────────────────────────────────────────────────────────────────────────────────────
  const crowd = makeCrowd({ info: (model) => MODELS[model] && MODELS[model].clips });
  function action(B, name) {
    let a = B.actions.get(name);
    if (!a) { const clip = B.G.clips[name] || B.G.clips.Idle; a = B.mixer.clipAction(clip); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); a.enabled = false; B.actions.set(name, a); }
    return a;
  }
  function pose(B, o) {
    const on = new Set();
    for (const e of o.list || [o.a, o.b]) {
      if (!e || on.has(e.clip)) continue;
      const A = action(B, e.clip); A.enabled = true; A.time = e.t; A.setEffectiveWeight(e.w); A.setEffectiveTimeScale(1); on.add(e.clip);
    }
    for (const [k, a] of B.actions) if (!on.has(k)) a.enabled = false;
    moveClips(B);   // (what is added after, added to the clip's own pose: legs.js)
  }
  // THE BOUND IN PLACE OF THE TROT (PETS ANIM 1): the driver (driver.js, the Dino Lab's, unchanged) knows Walk and Run; a pet
  // bounding has its Run played as its Bound instead, faded over BOUND.fade s, at the bound's own pace over the floor (its
  // own point in the stride, never in step with another), so its feet keep to the floor
  function boundMix(P, o, dt) {
    const c = P.clips.Bound; if (!c || !o) return o;
    P.bw = damp(P.bw || 0, P.bounding ? 1 : 0, 3 / BOUND.fade, dt);
    if (P.bt === undefined) P.bt = hashPet(P.no, 7) * c[0];
    P.bt = (P.bt + dt * (P.ground || 0) / (c[1] * P.s)) % c[0];
    if (P.bw < 0.002) return o;
    const list = [];
    for (const e of [o.a, o.b]) {
      if (!e) continue;
      if (e.clip === 'Run') { if (P.bw < 0.998) list.push({ clip: 'Run', t: e.t, w: e.w * (1 - P.bw) }); list.push({ clip: 'Bound', t: P.bt, w: e.w * P.bw }); }
      else list.push(e);
    }
    return { ...o, list };
  }
  // the head turned toward the player (about straight up, shared between the neck and the head), after the clip's pose
  function lookTurn(P, a) {
    const B = P.body; if (!B || Math.abs(a) < 0.01) return;
    B.root.updateMatrixWorld(true);
    for (const [bn, k] of [[B.neck, 0.4], [B.head, 0.6]]) {
      if (!bn || !bn.parent) continue;
      bn.parent.getWorldQuaternion(_qp); _q.setFromAxisAngle(_up, a * k);
      // (local = parent^-1 * turn * parent * local)
      const inv = _qp.clone().invert(); bn.quaternion.premultiply(inv.multiply(_q).multiply(_qp));
      bn.updateMatrixWorld(true);
    }
  }

  // ── the walkers near a pet: the player and the people about ───────────────────────────────────────────────────────
  function walkers(player) {
    const out = [];
    if (player && player.pos) out.push({ pos: player.pos, heading: player.heading, v: player.speed || 0, player: true });
    const pe = people(); if (pe) for (const Q of pe.list) if (!Q.hidden && !Q.away && Q.pos) out.push({ pos: Q.pos, heading: Q.heading, v: Q.walking ? 1 : 0, person: Q });
    return out;
  }

  // ── a pet's step ──────────────────────────────────────────────────────────────────────────────────────────────────
  function think(P, dt, W8, player) {
    if (P.petting) return petThink(P, dt, player);
    if (P.hop) return hopStep(P, dt);
    if (P.onBunk) { if (!ship.parked()) { P.act.until = Math.max(P.act.until, now + 5); return; } if (now >= P.act.until && !bunkSeen()) next(P); return; }
    const A = P.act, cat = P.kind === 'cat';
    const d = crowd.drivers.get(P.no), lying = !!(d && (d.lying || d.rising));
    // (anyone walking up to it: out of their way; nearer for one standing, further off for one lying, as getting up takes
    // a moment)
    // (PETS 7: field.still(P): your own pet in the lift's small box with you, where there is nowhere to step aside to)
    if (!(A && A.do === 'walk' && A.why === 'yield') && now - (P.yieldTry || -9) > 1 && !(field && field.still && field.still(P))) {
      for (const w of W8) {
        if (Math.abs(w.pos.y - P.pos.y) > 1) continue;
        // (the player walking up to a lying pet is met, below, not fled from: it gets up only if they walk right at it)
        const dx = P.pos.x - w.pos.x, dz = P.pos.z - w.pos.z, dist = Math.hypot(dx, dz), reach = lying && !w.player ? MEET.yieldLying : MEET.yield;
        // (someone standing on it, or so close their feet are by its body: it gets up and out of the way, walking or not)
        const onIt = dist < 0.35 + P.half * 0.5 && !(w.player && now - (P.pettedAt ?? -99) < 8);   // (just petted: it stays by them a moment)
        if (!onIt && (w.v < 0.25 || dist > reach + P.half)) continue;
        const fx = Math.sin(w.heading), fz = Math.cos(w.heading), ahead = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx);
        if (!onIt && (ahead < 0.1 || lat > 0.6 + P.half)) continue;
        // (a dog that came to meet the player stands its ground till the player walks right at it)
        if (A && A.do === 'meet' && w.player && dist > 0.9 && !onIt) continue;
        P.yieldTry = now;
        const side = (-dx * fz + dz * fx) >= 0 ? 1 : -1, sx = -fz * side, sz = fx * side;
        const c = new THREE.Vector3(P.pos.x + sx * 1.4 + fx * 0.4, P.pos.y, P.pos.z + sz * 1.4 + fz * 0.4);
        mull(P, (function* () {
          const s = (yield* findWay(P, c, 0, 1.0, { away: { p: w.pos, d: 1.2 }, tries: 24, ways: 3 })) || (yield* findWay(P, P.pos, 1.2, 2.6, { away: { p: w.pos, d: 1.4 }, tries: 30, ways: 3 }));
          if (s) { goTo(P, s, { do: 'stand', secs: 6 + rnd() * 6 }, { trot: !cat, why: 'yield' }); if (cat) P.want = paceOf('cat', P.clips, P.s, true); }
        })(), 'yield');
        if (!P.mull) return;
        break;
      }
    }
    // (still turning it over: it stays as it is; one walking stops for it)
    if (P.mull) { mullOn(P); if (P.mull) { if (P.act.do === 'walk') { P.want = 0; P.lastT = now; } return; } if (P.act !== A) return; }
    // (PETS 6: out on a world, what it does is its script's: src/planet/petmeet.js)
    // (PETS 7, field.paced: your own pet coming along in the station, its pace kept up to its walk's as it changes: a
    // trot, a bound, a hurry to keep up)
    if (field && field.think && field.think(P, dt, player, ctl)) { if (field.paced && P.act && P.act.do === 'walk' && !lying && !P.mull) P.want = speedFor(P, P.act); return; }
    // (the player near: a dog looks up or comes; a cat looks, and may move off)
    if (player && now - P.metAt > MEET.again && Math.abs(player.pos.y - P.pos.y) < 1 && (!A || A.do !== 'walk')) {
      const dist = Math.hypot(player.pos.x - P.pos.x, player.pos.z - P.pos.z);
      if (!cat && dist < MEET.dog) {
        P.metAt = now;
        const dx = P.pos.x - player.pos.x, dz = P.pos.z - player.pos.z, L1 = Math.hypot(dx, dz) || 1;
        const c = new THREE.Vector3(player.pos.x + dx / L1 * MEET.come, P.pos.y, player.pos.z + dz / L1 * MEET.come);
        // (PETS 7, field.keep: your own pet told to stay keeps its spot: a meet that would take it off it is a look only)
        const k = field && field.keep && field.keep(P), off = !!k && Math.hypot(c.x - k.at.x, c.z - k.at.z) > k.r;
        if ((A && A.do === 'rest' && rnd() > MEET.up) || off) { /* only its head turns: lookTurn */ } else {
          mull(P, (function* () {
            let s = dist > MEET.come + 0.6 ? yield* findWay(P, c, 0, 0.7, { tries: 20 }) : null;
            // (no spot to stand by the player, in a narrow hallway: a few steps straight toward them, as far as is clear)
            if (!s && dist > MEET.come + 0.6) s = stepsToward(P, player.pos, Math.min(1.6, dist - MEET.come));
            if (s && s.way.length && wayLen(s.way) < MEET.comeMost) goTo(P, s, { do: 'meet', secs: MEET.stay[0] + rnd() * (MEET.stay[1] - MEET.stay[0]) }, { why: 'meet' });
            else if (A && A.do === 'rest') standOrRest(P, 'meet', MEET.stay[0] + rnd() * 4);
          })(), 'meet');
          if (P.mull || P.act !== A) return;
        }
      } else if (cat && dist < MEET.cat) {
        P.metAt = now;
        if (rnd() < MEET.away) {
          mull(P, (function* () {
            const s = P.home === 'galley' || ship || (field && field.keep && field.keep(P)) ? yield* findWay(P, P.H.pos, 0.4, P.H.r + 1, { away: { p: player.pos, d: 2 }, pref: 'tucked', tries: 40 })
              : yield* findWay(P, P.pos, MEET.awayFar, MEET.awayFar + 2.5, { away: { p: player.pos, d: MEET.awayFar }, pref: 'tucked', tries: 40 });
            if (s) goTo(P, s, { do: tucked(s.to.x, s.to.y, s.to.z) >= 0.25 && rnd() < 0.5 ? 'rest' : 'stand', secs: 20 + rnd() * 30 }, { why: 'away' });
          })(), 'away');
          if (P.mull || P.act !== A) return;
        }
      }
    }
    if (!A) return next(P);
    if (A.do === 'rest' || A.do === 'stand' || A.do === 'meet') { if (now >= A.until) next(P); return; }
    if (A.do === 'walk') {
      // (still getting up: no step till it is on its feet)
      if (lying) { P.want = 0; P.lastT = now; return; }
      P.want = speedFor(P, A);
    }
  }
  const wayLen = (way) => { let s = 0; for (let i = 1; i < way.length; i++) s += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z); return s; };
  // walking along its way: turned toward the next point (as a walker turns, never on the spot), held up by anyone in its way
  function walk(P, dt, W8) {
    const A = P.act; if (!A || A.do !== 'walk') { P.bounding = false; P.straight = 0; P.v = damp(P.v, 0, 10, dt); P.ground = damp(P.ground || 0, 0, 12, dt); P.turnRate = damp(P.turnRate || 0, 0, 8, dt); return; }
    // (a fresh way being worked out, a slice a frame: it stands meanwhile)
    if (A.anew) {
      const { S, orStop } = A.anew; P.v = damp(P.v, 0, 8, dt); P.ground = damp(P.ground || 0, 0, 12, dt); P.turnRate = damp(P.turnRate || 0, 0, 8, dt); P.lastT = now;
      if (S.step(-1)) { const way = S.way; A.anew = null; if (way && way.short < 0.25 && way.length >= 2) { A.way = way; A.i = 1; } else if (orStop) { P.act = null; P.v = 0; } }
      return;
    }
    let goal = A.way[A.i];
    // (a corner of the way is passed once near it, as near as its turn allows, so it never circles one)
    // (coming to be petted, the point it lines up from is only a guide: passed wider, so a slow pet never circles it)
    // (and the point beside its spot it walks in wide to is reached, not cut across from)
    // (PETS 7: into the lift's small box with you as carefully: `close`)
    const close = A.why === 'pet' || A.why === 'lift';
    const passOf = (i) => !close ? Math.max(0.18, Math.min(0.45, P.half)) : A.way[i].pre ? 0.06 : i === A.way.length - 2 || (A.way[i + 1] && A.way[i + 1].pre) ? 0.4 : Math.max(0.18, Math.min(0.45, P.half));
    // (and only with the way on from here clear: cut sooner by a door's frame, it walked into the frame and stayed there)
    const onClear = (g) => { const L1 = Math.hypot(g.x - P.pos.x, g.z - P.pos.z) || 1; for (let u = 0.1; u <= Math.min(0.6, L1); u += 0.1) if (!walls.free(P.pos.x + (g.x - P.pos.x) / L1 * u, P.pos.y, P.pos.z + (g.z - P.pos.z) / L1 * u, PET_R - 0.02)) return false; return true; };
    let cut = true;
    while (goal && A.i < A.way.length - 1) { const d = Math.hypot(goal.x - P.pos.x, goal.z - P.pos.z); if (d >= passOf(A.i)) break; if (d > 0.1 && !close && !onClear(A.way[A.i + 1])) { cut = false; break; } A.i++; goal = A.way[A.i]; }
    const pass = passOf(A.i);
    const dx = goal.x - P.pos.x, dz = goal.z - P.pos.z, dist = Math.hypot(dx, dz);
    if (A.i >= A.way.length - 1 && dist < (A.why === 'pet' ? 0.03 : close ? 0.06 : 0.12)) { arrive(P); return; }   // (come to be petted: right to its spot, its paws to go on a leg)
    // (SLOWING FOR A TURN, PETS 3: on the long steps a dog trots at 1 to 2 m/s, so coming up to a corner of its way it
    // eases down to the pace it can walk round it at (petlife.js TURN), and back up after)
    let corner = Infinity;
    if (A.i < A.way.length - 1 && dist > 1e-3) {
      const n = A.way[A.i + 1], nx = n.x - goal.x, nz = n.z - goal.z, Ln = Math.hypot(nx, nz);
      if (Ln > 0.05) { const ang = Math.acos(Math.max(-1, Math.min(1, (dx * nx + dz * nz) / (dist * Ln)))); if (ang > TURN.from) { const k = Math.min(1, (ang - TURN.from) / (TURN.full - TURN.from)), wv = paceOf(P.kind, P.clips, P.s, false); corner = wv * (1 + (1 - k) * TURN.easy) + TURN.brake * Math.max(0, dist - pass); } }
    }
    if (!A.tail || A.tail.length !== A.way.length) tails(A);
    A.left = dist + A.tail[A.i];
    // (PETS 7: following someone, its spot by them come to beside or behind it, inside the circle it turns round in: there,
    // it stops, as a dog does, and never goes round and round it)
    if (A.why === 'follow' && A.i >= A.way.length - 1 && dist < FOLLOW_ENDS.near && Math.abs(wrap(Math.atan2(dx, dz) - P.heading)) > FOLLOW_ENDS.off) { arrive(P); return; }
    // (turned as a walker turns, round an arc no tighter than its own body allows at the pace it goes: a pet starting
    // off facing the other way walks round, never spins on the spot with its feet still)
    const R = Math.max(0.28, P.half), want = Math.atan2(dx, dz), err = wrap(want - P.heading);
    // (a big turn, or turning round: walked round at its walk, then off at its pace once it faces its way; a dog does not
    // swing round at a trot, and its paws can stay put through a turn walked)
    const round = !!P.turnSide || Math.abs(err) > 0.8;
    const turn = Math.min(!round && (A.trot || A.brisk || A.why === 'dash') ? 3.2 : 2.6, (P.pressed > 0.25 ? 2.6 : Math.max(P.turnSide ? (close ? PIVOT[P.kind] : ROUND[P.kind]) || 1 : 0.25, P.v / R))) * dt;   // (pressed against a wall or a door's frame a moment: it turns away as it steps, sharply)
    // (a wide turn, facing away from where it goes: round by the side with more room, kept to till it is nearly round)
    if (Math.abs(err) > 1.5) {
      if (!P.turnSide) { const sx = Math.cos(P.heading), sz = -Math.sin(P.heading), room = (k) => { let n = 0; for (const d of [0.3, 0.5, 0.7]) if (walls.free(P.pos.x + sx * d * k, P.pos.y, P.pos.z + sz * d * k, PET_R)) n++; return n; };
        const a = room(1), b = room(-1); P.turnSide = a === b ? Math.sign(err) || 1 : a > b ? 1 : -1;
        // (coming to be petted: round by the side away from the player, so it never walks round through their legs)
        if (A.why === 'pet' && lastPlayer) P.turnSide = (lastPlayer.pos.x - P.pos.x) * sx + (lastPlayer.pos.z - P.pos.z) * sz > 0 ? -1 : 1; }
    } else if (Math.abs(err) < 0.8) P.turnSide = 0;
    const h0 = P.heading;
    P.heading = wrap(P.heading + (P.turnSide || Math.sign(err)) * Math.min(Math.abs(err), turn));
    // (how much of its way ahead runs straight, facing along it: a bound keeps to such stretches)
    if (A.bound) P.straight = Math.abs(err) < 0.3 ? straightAhead(P.pos, A.way, A.i) : 0;
    P.turnRate = damp(P.turnRate || 0, wrap(P.heading - h0) / Math.max(dt, 1e-4), 8, dt);
    // (anyone, or another pet, just ahead: it waits; a while held up, it works out the way again or gives up)
    const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
    let blocked = false;
    const near = (q, r, lat = 0.42) => { const ox = q.x - P.pos.x, oz = q.z - P.pos.z, ah = ox * fx + oz * fz; return Math.abs(q.y - P.pos.y) < 1 && ah > 0 && ah < r + P.half && Math.abs(-ox * fz + oz * fx) < lat; };
    // (how far ahead it looks for someone in its way: further the faster it goes, so a trotting dog stops in time; PETS 3)
    const look = LOOK.ahead * P.v;
    for (const w of W8) if (!((A.why === 'pet' || A.why === 'petted' || A.why === 'lift') && w.player) && near(w.pos, 0.45 + look)) { blocked = true; break; }
    if (!blocked) for (const Q of list) if (Q !== P && near(Q.pos, 0.35 + Q.half + look * 0.6)) { blocked = true; break; }
    // (PETS 7: and the other walkers' pets (the station's, your own): one standing or lying in its way a moment, a way round
    // it worked out, a little wide of it)
    let byPet = null;
    // (passed by as near as the two bodies' widths allow)
    if (!blocked && others) for (const Q of others()) if (Q.pos && near(Q.pos, 0.35 + (Q.half || 0.3) + look * 0.6, (P.wide + (Q.wide || 0.3)) / 2 + 0.1)) { blocked = true; byPet = Q; break; }
    if (byPet && (byPet.v || 0) < 0.05) { A.byPet = (A.byPet || 0) + dt; if (A.byPet > 1.2 && !A.anew && (A.dodged || 0) < 3) { A.byPet = 0; A.dodged = (A.dodged || 0) + 1; const q = byPet.pos.clone(), p0 = P.pos.clone(), r = 0.3 + (byPet.wide || 0.3) / 2 + P.wide / 2, av = avoidFor(P); A.anew = { S: walls.plan(P.pos, A.to, { avoid: (x, z) => av(x, z) || (Math.hypot(x - q.x, z - q.z) < r && Math.hypot(x - p0.x, z - p0.z) > 0.3), most: searchMost(P.pos, A.to) }), orStop: false }; } }
    else A.byPet = 0;
    const pace = round && A.why !== 'yield' ? Math.min(P.want, paceOf(P.kind, P.clips, P.s, false)) : P.want;
    let v = blocked ? 0 : Math.min(corner, pace * (Math.abs(err) > 1.1 ? 0.6 : Math.abs(err) > 0.5 ? 0.8 : 1));
    // (coming to be petted, close by the player: a big turn taken slowly, in small steps nearly on the spot, not round a
    // circle that would take it through their legs)
    if (close && round) v = Math.min(v, 0.1);
    if (!cut) v = Math.min(v, Math.max(0.25, dist * 1.5));
    if (A.i >= A.way.length - 1) v = Math.min(v, Math.max(0.12, dist * 2.5));
    P.v = damp(P.v, v, 8, dt);
    let got = 0;
    // (the last few centimetres to its spot by the player, taken straight at it as it squares up: a small step, not a circle
    // round a spot its turn cannot reach)
    const last = close && A.i >= A.way.length - 1 && dist < 0.22, mx = last ? dx / (dist || 1) : fx, mz = last ? dz / (dist || 1) : fz;
    if (last) { const e = wrap(A.heading - P.heading); P.heading = wrap(P.heading + Math.sign(e) * Math.min(Math.abs(e), 2 * dt)); }
    if (P.v > 0.01) { got = walls.move(P.pos, mx * P.v * dt, mz * P.v * dt, PET_R); P.pressed = got < P.v * dt * 0.5 ? (P.pressed || 0) + dt : 0; } else P.pressed = 0;
    // (the legs are played from the ground really covered, so a pet held against a wall stands rather than walks on the spot)
    P.ground = damp(P.ground || 0, got / Math.max(dt, 1e-4), 12, dt);
    // (held up: a way round after a moment, or something else to do)
    // (waiting on someone in its way is not being stuck: after a longer wait it goes round, or does something else)
    // (up against a wall's rib or a door's frame, off its way after a turn: a fresh way from where it is, at once)
    if (P.pressed > 0.5 && !blocked && (A.fresh || 0) < 4) {
      P.pressed = 0; A.fresh = (A.fresh || 0) + 1; A.anew = { S: walls.plan(P.pos, A.to, { avoid: avoidFor(P), most: searchMost(P.pos, A.to) }), orStop: false };
    }
    if (P.pos.distanceTo(P.last) > 0.15) { P.last.copy(P.pos); P.lastT = now; }
    else if (now - P.lastT > (blocked ? 7 : 4)) {
      P.lastT = now; A.held++;
      if (!blocked) alarm('stuck', P, 'at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' ') + ' going ' + A.why + ' (point ' + A.i + ' of ' + A.way.length + ', ' + dist.toFixed(2) + ' m from it, to ' + A.to.toArray().map((x) => x.toFixed(2)).join(' ') + ', v ' + P.v.toFixed(2) + ' want ' + P.want.toFixed(2) + ')');
      if (A.held < 3) A.anew = { S: walls.plan(P.pos, A.to, { avoid: avoidFor(P), most: searchMost(P.pos, A.to) }), orStop: true }; else { P.act = null; P.v = 0; }
    }
  }
  function arrive(P) {
    const T = P.act.then || { do: 'stand', secs: 8 };
    if (T.do === 'pet') { petStart(P); return; }
    if (T.do === 'hop') { hopFor(P, true); return; }
    if (T.do === 'meet') { standOrRest(P, 'meet', T.secs); return; }
    standOrRest(P, T.do, T.secs);
  }

  // ── PETTING (PETS 3; petlife.js PETTING): the "Pet" prompt; the pet comes to the player and is petted, posed straight
  // from its clips (as boundMix does, not through the driver), its paws not held (as for lying down) and its head not
  // turned to the player (the clips look up and lean as they are) ──────────────────────────────────────────────────────
  const _w = new THREE.Vector3(), _ft = new THREE.Vector3();
  // (in a pet's own frame, metres: its body as drawn in each pose it takes while petted (standing; going up, held up and
  // coming down, at several points of each, as a rising paw can reach further than the held one; rubbing), a few
  // hundred points of its skin each, and a small dog's two front paw tips held up (the
  // hold's first pose, the toe joints and a little on along the paw: the Pets Lab's pawsAt); measured once a model)
  const bodyAt = new Map();
  function petBody(P, how) {
    const id = P.id + ':' + how; if (bodyAt.has(id)) return bodyAt.get(id);
    const B = P.body, G = B.G.clips, len = (n) => (G[n] ? G[n].duration : 0);
    const poses = how === 'paws' ? [['Idle', 0], ...[0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map((k) => ['PawsUp', len('PawsUp') * k]), ['PawsUpHold', 0], ...[0.25, 0.5, 0.75].map((k) => ['PawsDown', len('PawsDown') * k]), ['PawsDown', len('PawsDown') - 1e-3]]
      : [['Idle', 0], ...['RubLeft', 'RubRight'].flatMap((n) => [0.2, 0.45, 0.7, 0.95].map((k) => [n, len(n) * k]))];
    // (and walking, as it walks the last stretch in alongside the legs: its head swings as it goes; a small dog walks
    // straight at the leg, its head below the knee, and stops short where the paws can reach)
    if (how !== 'paws' && G.Walk) for (const k of [0, 0.25, 0.5, 0.75]) poses.push(['Walk', len('Walk') * k]);
    const pts = [], paws = [];
    for (const [clip, t] of poses) {
      if (!G[clip]) continue;
      const A = action(B, clip); for (const a of B.actions.values()) a.enabled = false;
      A.enabled = true; A.time = t; A.setEffectiveWeight(1); moveClips(B); B.root.updateMatrixWorld(true);
      B.o.traverse((o) => { if (!o.isSkinnedMesh) return; const pa = o.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 260));
        for (let i = 0; i < pa.count; i += step) { _w.fromBufferAttribute(pa, i); o.applyBoneTransform(i, _w); _w.applyMatrix4(o.matrixWorld); B.root.worldToLocal(_w); pts.push(_w.x, _w.y, _w.z, clip === 'Walk' ? 2 : clip === 'Idle' ? 0 : 1); } });
      if (clip === 'PawsUpHold' && t === 0) for (const k of ['LF', 'RF']) { const a = B.o.getObjectByName(k + '_foot'), q = B.o.getObjectByName(k + '_toes'); if (!a || !q) continue; a.getWorldPosition(_ft); B.root.worldToLocal(_ft); q.getWorldPosition(_w); B.root.worldToLocal(_w); paws.push([_w.x + (_w.x - _ft.x) * 0.6, _w.y + (_w.y - _ft.y) * 0.6, _w.z + (_w.z - _ft.z) * 0.6]); }
      A.enabled = false;
    }
    const r = { pts: new Float32Array(pts), paws }; bodyAt.set(id, r); return r;
  }
  // (the player's drawn legs, world: for each, hip, knee and ankle (the crew kit's UpperLeg, LowerLeg and Foot bones))
  function legsOfMe(me) {
    const root = me.c && me.c.root; if (!root) return null;
    if (me._legRoot !== root) { const b = {}; root.traverse((o) => { if (o.isBone && /^(UpperLeg|LowerLeg|Foot)[LR]$/.test(o.name)) b[o.name] = o; }); me._legBones = b; me._legRoot = root; }
    const B = me._legBones, out = [];
    const fx = Math.sin(me.heading || 0), fz = Math.cos(me.heading || 0);
    for (const k of ['L', 'R']) {
      if (!B['UpperLeg' + k] || !B['LowerLeg' + k] || !B['Foot' + k]) continue;
      const L = ['UpperLeg', 'LowerLeg', 'Foot'].map((n) => B[n + k].getWorldPosition(new THREE.Vector3()));
      // (and the boot: from the ankle forward along the way the player faces, to the toe on the floor)
      L.push(new THREE.Vector3(L[2].x + fx * BOOT.long, me.pos.y + BOOT.r, L[2].z + fz * BOOT.long)); out.push(L);
    }
    return out.length ? out : null;
  }
  // (how far a point is outside the nearest of those legs: each round, PETTING.shin about at the shin, filling out to
  // PETTING.thigh at the hip; - inside)
  function offLegs(legs, x, y, z) {
    let best = Infinity;
    for (const [h, k, a, toe] of legs) {
      if (toe && y < a.y + BOOT.r) {   // (the boot)
        const ex = toe.x - a.x, ey = toe.y - a.y, ez = toe.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / (ex * ex + ey * ey + ez * ez || 1)));
        best = Math.min(best, Math.hypot(x - a.x - ex * t, y - a.y - ey * t, z - a.z - ez * t) - BOOT.r);
      }
      if (y > h.y + 0.05) continue;
      const up = y >= k.y, [p, q] = up ? [k, h] : [a, k], t = Math.max(0, Math.min(1, (y - p.y) / ((q.y - p.y) || 1)));
      const r = up ? PETTING.shin + (PETTING.thigh - PETTING.shin) * t : PETTING.shin;
      best = Math.min(best, Math.hypot(x - (p.x + (q.x - p.x) * t), z - (p.z + (q.z - p.z) * t)) - r);
    }
    return best;
  }
  // (the nearest the pet's body comes to the legs, stood at ox, oz facing h; told as soon as any of it is inside one)
  function bodyOff(body, legs, y0, ox, oz, h, walking = true, every = 1) {
    const c = Math.cos(h), sn = Math.sin(h), P = body.pts; let m = Infinity;
    for (let i = 0; i < P.length; i += 4 * every) { if (!walking && P[i + 3] === 2) continue; const x = P[i], z = P[i + 2]; const d = offLegs(legs, ox + x * c + z * sn, y0 + P[i + 1], oz - x * sn + z * c); if (d < m) { m = d; if (m < 0) return m; } }
    return m;
  }
  // where a pet comes to be petted, best first: { to, heading, rub } (rub: 'RubLeft' | 'RubRight', its side to the player).
  // Each way it could come (facing the legs from in front or round toward its own side, for paws up; alongside them,
  // either way, for a rub) it is brought in from well out until its body, in any pose it takes, would touch a leg: so
  // nothing of it ever goes into the player's legs, and a rub is against them
  // (rough: for the prompt's look at whether there is room, hasRoom: the side, 1 or -1; legs standing straight, the pet
  // fitted to them by 5 cm with every fifth of its points, fewer ways round, every place it finds, unsorted)
  function petSpots(P, me, how, rough = 0) {
    const fx = Math.sin(me.heading), fz = Math.cos(me.heading), rx = -fz, rz = fx;      // (the player's forward and right)
    const side = rough || ((P.pos.x - me.pos.x) * rx + (P.pos.z - me.pos.z) * rz >= 0 ? 1 : -1);  // (the nearer leg: on the pet's side)
    const out = [], legs = rough ? straightLegs(me) : legsOfMe(me);
    const cx = legs ? (legs[0][1].x + legs[legs.length - 1][1].x) / 2 : me.pos.x, cz = legs ? (legs[0][1].z + legs[legs.length - 1][1].z) / 2 : me.pos.z;
    if (!legs) {
      // (no drawn body to fit to: beside the player, a little off)
      const d = 0.25 + P.wide * 0.5 + (how === 'paws' ? 0.25 : 0);
      out.push({ to: new THREE.Vector3(me.pos.x + rx * side * d, me.pos.y, me.pos.z + rz * side * d), heading: how === 'paws' ? Math.atan2(-rx * side, -rz * side) : me.heading, rub: 'RubLeft', score: 0 });
      return out;
    }
    const body = petBody(P, how);
    // (from well out, in by 5 cm, then by 1 cm, to the last place clear of the legs)
    const fit = (ux, uz, vx, vz, s, h) => {
      // (a centimetre spare: the player's legs sway a little as they stand, and the pet stops within a few millimetres)
      const inTo = (walking) => {
        let rho = 1.2; const at = (r) => bodyOff(body, legs, me.pos.y, cx + ux * r + vx * s, cz + uz * r + vz * s, h, walking, rough ? 5 : 1) - 0.01;
        if (at(rho) < 0) return null;
        while (rho > 0.05 && at(rho - 0.05) >= 0) rho -= 0.05;
        while (!rough && rho > 0.01 && at(rho - 0.01) >= 0) rho -= 0.01;
        return rho;
      };
      const rho = inTo(false); if (rho === null) return null;
      // (walking, its head swings wider than it stands: it walks its last stretch in that much further out, then takes a
      // small step across to its spot)
      const rw = inTo(true), wide = rw === null ? 0 : Math.max(0, rw - rho);
      return { ox: cx + ux * rho + vx * s, oz: cz + uz * rho + vz * s, rho, wx: ux * wide, wz: uz * wide };
    };
    if (how === 'paws') {
      for (const a of [0, 0.4, 0.8, 1.2, 1.6]) {
        const ux = fx * Math.cos(a) + rx * side * Math.sin(a), uz = fz * Math.cos(a) + rz * side * Math.sin(a), vx = -uz, vz = ux;   // (from the legs out to the pet; across)
        for (let sAcross = -0.12; sAcross <= 0.121; sAcross += rough ? 0.12 : 0.06) for (const turn of rough ? [0] : [0, 0.3, -0.3]) {
          const h = wrap(Math.atan2(-ux, -uz) + turn), F = fit(ux, uz, vx, vz, sAcross, h); if (!F) continue;
          // (its front paws: how far each is off a leg; a paw off every leg is a paw in the air)
          const c = Math.cos(h), sn = Math.sin(h), gap = body.paws.reduce((g, [x, y, z]) => g + Math.max(0, offLegs(legs, F.ox + x * c + z * sn, me.pos.y + y, F.oz - x * sn + z * c) - 0.02), 0);
          out.push({ to: new THREE.Vector3(F.ox, me.pos.y, F.oz), heading: h, rub: null, score: gap * 4 + Math.abs(turn) * 0.02 });
        }
      }
    } else {
      // (alongside the legs on the pet's side, facing the way the player faces or the other way (the nearer the way it faces
      // now first), at the legs, or a little ahead or behind; its side to them: RubLeft or RubRight)
      const ux = rx * side, uz = rz * side, vx = fx, vz = fz;
      const along = Math.cos(wrap(P.heading - me.heading)) >= 0 ? [0, Math.PI] : [Math.PI, 0];
      along.forEach((turn, j) => { for (const back of [0, -0.1, 0.1]) {
        const h = wrap(me.heading + turn), F = fit(ux, uz, vx, vz, back, h); if (!F) continue;
        const lx2 = Math.cos(h), lz2 = -Math.sin(h);   // (the pet's left: up x forward)
        out.push({ to: new THREE.Vector3(F.ox, me.pos.y, F.oz), heading: h, rub: (cx - F.ox) * lx2 + (cz - F.oz) * lz2 > 0 ? 'RubLeft' : 'RubRight', score: j * 0.1 + Math.abs(back), wx: F.wx, wz: F.wz });
      } });
    }
    return rough ? out : byView(out, me, how);
  }
  // (the ten best first: where the player's view can see it best, not hidden behind their legs from the camera, PETS 3's
  // watching)
  function byView(out, me, how) {
    if (lastCamAt) {
      const kx = lastCamAt.x - me.pos.x, kz = lastCamAt.z - me.pos.z, cl = Math.hypot(kx, kz) || 1;
      for (const k of out) { const dx = k.to.x - me.pos.x, dz = k.to.z - me.pos.z, dl = Math.hypot(dx, dz) || 1; k.score -= Math.min(0, (dx * kx + dz * kz) / (dl * cl) + 0.5) * (how === 'paws' ? 4 : 2); }
    }
    out.sort((a, b) => a.score - b.score);
    return out.slice(0, 10);
  }
  // a way to a spot, coming to it on a last straight stretch facing the way it will stand (findSpot's way): or null
  // (look: the prompt's, only whether there is one: so many short searches, and no keeping clear of the legs)
  function wayTo(P, k, me, look = null) {
    const f = walls.floorAt(k.to.x, k.to.z, k.to.y + 0.3, 0.5); if (f === null || Math.abs(f - P.pos.y) > 0.08) return null;
    k.to.y = f;
    if (!okRoom(k.to.x, f, k.to.z) || !walls.free(k.to.x, f, k.to.z, PET_R * 0.6) || !bodyClear(P, k.to.x, f, k.to.z, k.heading)) return null;
    if (Math.hypot(P.pos.x - k.to.x, P.pos.z - k.to.z) < 0.35) return [P.pos.clone(), k.to.clone()];
    const back = 0.5 + P.half, wx = k.wx || 0, wz = k.wz || 0, bx = k.to.x + wx - Math.sin(k.heading) * back, bz = k.to.z + wz - Math.cos(k.heading) * back;
    const by = walls.floorAt(bx, bz, f + 0.3, 0.5); if (by === null || !straightFree(bx, bz, k.to.x, k.to.z, f)) return null;
    const from = new THREE.Vector3(bx, by, bz);
    // (its way to the point it lines up from keeps clear of the player's legs where it can)
    if (look && straightFree(P.pos.x, P.pos.z, bx, bz, f)) return [P.pos.clone(), from, k.to.clone()];
    if (look && look.left-- <= 0) return null;
    const offMe = me && !look ? (x, z) => !okRoom(x, P.pos.y, z) || Math.hypot(x - me.pos.x, z - me.pos.z) < 0.3 + P.half * 0.5 : null;
    const near = Math.hypot(P.pos.x - bx, P.pos.z - bz) < 0.15, w1 = !near && offMe ? walls.path(P.pos, from, { avoid: offMe, most: 3000 }) : null;
    const way = near ? [P.pos.clone(), from] : w1 && w1.short <= 0.25 ? w1 : walls.path(P.pos, from, { avoid: avoidFor(P), ...(look ? { most: 400, r: PET_R } : { most: 3000 }) });
    if (!way || way.short > 0.25 || way.length < 2 || way.some((q) => !okRoom(q.x, q.y, q.z)) || wayLen(way) > PETTING.comeMost) return null;
    // (walked in wide of the spot: to beside it, then the small step across)
    if (Math.hypot(wx, wz) > 0.01) { const px = k.to.x + wx - Math.sin(k.heading) * 0.12, pz = k.to.z + wz - Math.cos(k.heading) * 0.12; if (straightFree(bx, bz, px, pz, f) && walls.free(px, f, pz, PET_R * 0.6)) { const q = new THREE.Vector3(px, f, pz); q.pre = true; way.push(q); } }
    way.push(k.to.clone()); return way;
  }
  // PRESSED: the pet comes to the player (false if there is no room for it there)
  // (is there room for it, for the prompt: petSpots fits the pet's body to the drawn legs point by point, 60 to 100 ms a
  // time, far too much to do as the player stands about. So the places are found roughly, once for each pet and side as
  // it loads, in the player's own frame; a look only asks whether the pet can walk to one of them, with two short
  // searches at most, as finding that there is no way, over the whole station, can take seconds)
  const roomFor = { P: null, t: -9, ok: false, at: new THREE.Vector3(), h: 0, pet: new THREE.Vector3() }, roughAt = new Map(), ME0 = { pos: new THREE.Vector3(), heading: 0 };
  const howOf = (P) => petHow(P.kind, !!(P.body.G.clips.PawsUp && P.body.G.clips.PawsUpHold && P.body.G.clips.PawsDown));
  function straightLegs(me) {
    const fx = Math.sin(me.heading), fz = Math.cos(me.heading), y = me.pos.y;
    return [-1, 1].map((k) => { const at = (side, up, on = 0) => new THREE.Vector3(me.pos.x - fz * side * k + fx * on, y + up, me.pos.z + fx * side * k + fz * on); return [at(0.09, 0.92), at(0.1, 0.5), at(0.11, 0.09), at(0.11, BOOT.r, BOOT.long)]; });
  }
  function roughSpots(P, side) { const k = P.id + ':' + side; let S = roughAt.get(k); if (!S) roughAt.set(k, (S = petSpots(P, ME0, howOf(P), side))); return S; }
  function hasRoom(P, me) {
    if (!P.body) return false;
    const c = Math.cos(me.heading), sn = Math.sin(me.heading), side = (P.pos.x - me.pos.x) * -c + (P.pos.z - me.pos.z) * sn >= 0 ? 1 : -1, look = { left: 2 };
    const here = roughSpots(P, side).map((k) => { const { x, z } = k.to, a = k.wx || 0, b = k.wz || 0; return { to: new THREE.Vector3(me.pos.x + x * c + z * sn, me.pos.y, me.pos.z - x * sn + z * c), heading: wrap(k.heading + me.heading), rub: k.rub, score: k.score, wx: a * c + b * sn, wz: -a * sn + b * c }; });
    return byView(here, me, howOf(P)).some((k) => wayTo(P, k, me, look));
  }
  // (looked at again twice a second at most, and only once the player or the pet has moved; every 3 s if neither has)
  function roomNow(P, me) {
    const R = roomFor, moved = R.at.distanceTo(me.pos) > 0.1 || Math.abs(wrap(R.h - me.heading)) > 0.15 || R.pet.distanceTo(P.pos) > 0.1;
    if (P !== R.P || now - R.t > (moved ? 0.5 : 3)) { R.P = P; R.t = now; R.at.copy(me.pos); R.h = me.heading; R.pet.copy(P.pos); R.ok = hasRoom(P, me); }
    return R.ok;
  }
  function petNow(P, me) {
    if (!P || !P.body || !me) return false;
    const how = petHow(P.kind, !!(P.body.G.clips.PawsUp && P.body.G.clips.PawsUpHold && P.body.G.clips.PawsDown));
    for (const k of petSpots(P, me, how)) {
      const way = wayTo(P, k, me); if (!way) continue;
      goTo(P, { to: k.to, way, heading: k.heading }, { do: 'pet' }, { why: 'pet' });
      P.petting = { how, phase: 'come', at: me.pos.clone(), rub: k.rub, since: now, to: k.to, heading: k.heading };
      return true;
    }
    return false;
  }
  const clipLen = (P, n) => (P.body.G.clips[n] ? P.body.G.clips[n].duration : 1);
  // come to its spot: the petting itself, posed from the clips (a small dog up, a hold, down; a dog or cat its rub once)
  function petStart(P) {
    const T = P.petting; if (!T) { standOrRest(P, 'stand', 6); return; }
    T.phase = 'pose'; P.act = { do: 'pet', until: Infinity }; P.want = 0; P.petNew = true;
    const seq = T.how === 'paws'
      ? [{ clip: 'PawsUp', dur: clipLen(P, 'PawsUp') }, { clip: 'PawsUpHold', dur: PETTING.hold[0] + hashPet(P.no, 2000 + (P.walks || 0)) * (PETTING.hold[1] - PETTING.hold[0]), loop: true }, { clip: 'PawsDown', dur: clipLen(P, 'PawsDown') }]
      : [{ clip: T.rub || 'RubLeft', dur: clipLen(P, T.rub || 'RubLeft') }];
    P.direct = { seq, i: 0, t: 0, w: P.direct ? P.direct.w : 0, out: false, prev: null };
    if (T.how === 'cat') P.catUntil = now + PETTING.catAgain;
  }
  // done (or let go): back to its day; a dog stands looking up at the player a little; a cat walks off
  function petEnd(P, left = false) {
    const T = P.petting; P.petting = null; P.pettedAt = now;
    if (P.direct) P.direct.out = true;
    if (T && T.how === 'cat' && T.phase === 'pose' && lastPlayer) {
      standOrRest(P, 'stand', 3 + rnd() * 3); P.metAt = now; const me = lastPlayer.pos.clone();
      mull(P, (function* () { const s = yield* findWay(P, P.pos, PETTING.catOff, PETTING.catOff + 2.5, { away: { p: me, d: PETTING.catOff }, pref: 'tucked', tries: 40 }); if (s) goTo(P, s, { do: 'stand', secs: 10 + rnd() * 15 }, { why: 'away' }); })(), 'away');
      return;
    }
    // (a dog that leaned on the legs walks a few steps on off them, straight ahead, then stands looking up at the player a
    // moment, as one does when the patting stops; one up on a leg is already off it, a little back)
    if (T && T.phase === 'pose' && T.how === 'rub' && lastPlayer) {
      const fx = Math.sin(P.heading), fz = Math.cos(P.heading), me = lastPlayer.pos, dx = P.pos.x - me.x, dz = P.pos.z - me.z, L1 = Math.hypot(dx, dz) || 1;
      // (let go as the player walks off, it steps aside from them first, not on along with their legs)
      const on = new THREE.Vector3(P.pos.x + fx * 3, P.pos.y, P.pos.z + fz * 3), aside = new THREE.Vector3(P.pos.x + dx / L1 * 3, P.pos.y, P.pos.z + dz / L1 * 3);
      const s = left ? stepsToward(P, aside, 0.9) || stepsToward(P, on, 0.9) : stepsToward(P, on, 0.9) || stepsToward(P, aside, 0.9);
      if (s) { goTo(P, s, { do: 'meet', secs: 3 + rnd() * 3 }, { why: 'petted' }); P.metAt = now; return; }
    }
    standOrRest(P, T && T.phase === 'pose' && P.kind === 'dog' ? 'meet' : 'stand', 3 + rnd() * 3);
    P.metAt = now;
  }
  // walked away from (or the player busy): let go cleanly from wherever it is: a dog up on its hind legs gets down first
  function petCancel(P) {
    const T = P.petting, D = P.direct;
    if (T && T.phase === 'pose' && D && !D.out) {
      const cur = D.seq[D.i];
      // (still rising: it comes down from as high as it got, the way down joined where it is)
      if (cur && (cur.clip === 'PawsUp' || cur.clip === 'PawsUpHold')) { const t = dTime(P, D), down = clipLen(P, 'PawsDown'), from = cur.clip === 'PawsUp' ? (1 - t / clipLen(P, 'PawsUp')) * down : 0; D.prev = { clip: cur.clip, t }; D.seq = [{ clip: 'PawsDown', dur: down, rate: PAWS_OFF }]; D.i = 0; D.t = from; D.since = 0; T.cancelled = true; return; }
    }
    if (T && T.phase === 'come' && P.act && P.act.do === 'walk') { P.petting = null; standOrRest(P, 'stand', 3 + rnd() * 3); return; }
    petEnd(P, true);
  }
  function petThink(P, dt, me) {
    const T = P.petting;
    if (!me || Math.hypot(me.pos.x - T.at.x, me.pos.z - T.at.z) > PETTING.moved || (me.speed || 0) > PETTING.going || Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z) > PETTING.leave || Math.abs(me.pos.y - P.pos.y) > 1) { if (!T.cancelled) petCancel(P); }
    if (!P.petting) return;
    if (T.phase === 'come') {
      if (!P.act || P.act.do !== 'walk') { P.petting = null; if (!P.act) standOrRest(P, 'stand', 4); return; }
      T.heading = P.act.heading; P.want = speedFor(P, P.act);
    } else if (T.heading !== undefined) { const e = wrap(T.heading - P.heading); P.heading = wrap(P.heading + Math.sign(e) * Math.min(Math.abs(e), 1.5 * dt)); }   // (squared up to the leg)
  }
  // (the clip time a posed step is at)
  const dTime = (P, D) => { const c = D.seq[D.i]; if (!c) return 0; const L = clipLen(P, c.clip); return c.loop ? D.t % L : Math.min(D.t, L - 1e-4); };
  // each frame: the posed steps on, faded in and out
  function directStep(P, dt) {
    const D = P.direct; if (!D) return;
    D.w = D.out ? Math.max(0, D.w - dt / 0.3) : Math.min(1, D.w + dt / 0.25);
    if (D.out) { if (D.w <= 0) P.direct = null; return; }
    const c = D.seq[D.i];
    D.t += dt * (c && c.rate || 1); D.since = (D.since || 0) + dt;
    if (c && D.t >= c.dur) { D.prev = { clip: c.clip, t: dTime(P, D) }; D.i++; D.t = 0; D.since = 0; if (D.i >= D.seq.length) { D.i = D.seq.length - 1; D.t = c.dur; if (D.hop) D.out = true; else petEnd(P); } }
  }
  function directMix(P, o) {
    const D = P.direct, c = D.seq[D.i], k = D.prev ? Math.min(1, (D.since || 0) / 0.15) : 1, list = [];
    if (o && D.w < 0.999) for (const e of [o.a, o.b]) if (e) list.push({ clip: e.clip, t: e.t, w: e.w * (1 - D.w) });
    if (D.prev && k < 1) list.push({ clip: D.prev.clip, t: D.prev.t, w: D.w * (1 - k) });
    if (c) list.push({ clip: c.clip, t: dTime(P, D), w: D.w * k });
    return { ...(o || { a: list[0] }), list, lying: false };
  }
  // THE PROMPT: the game's own (the job prompt's look, src/jobs/jobs.css .pnj-prompt): the pet's name and "Pet" (E; a tap on
  // a phone, the key not shown there), only while no other prompt or a person's card is up
  // (PETS 7, your own pet: a second button beside Pet, field.more's: "Come" while it stays, "Stay" while it comes along
  // (G on a keyboard, a key nothing else on foot uses; a tap on a phone); shown for it, near and on your floor, even when
  // it is not to be petted just now (lying down), with Pet left off then)
  let offer = null, moreFor = null, promptEl = null, otherUp = false, lastCamAt = null, onKey = null;
  const typing = (e) => { const t = e.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  function pressMore() { if (moreFor && field && field.more) { field.more.press(moreFor); promptEl.dataset.more = ''; } }
  function promptFor(P, petOk = true) {
    if (typeof document === 'undefined') return;
    if (!promptEl) {
      promptEl = document.createElement('div'); promptEl.className = 'pnj-prompt ppet'; promptEl.hidden = true;
      promptEl.innerHTML = '<div class="pnj-pw"><b></b><small></small></div><button type="button" class="pnj-go ppet-pet">Pet<kbd>E</kbd></button>' + (field && field.more ? '<button type="button" class="pnj-go ppet-more" hidden><span></span><kbd>G</kbd></button>' : '');
      promptEl.querySelector('.ppet-pet').addEventListener('click', () => { if (offer) petNow(offer, lastPlayer); });
      const mb = promptEl.querySelector('.ppet-more'); if (mb) mb.addEventListener('click', pressMore);
      addEventListener('keydown', (onKey = (e) => {
        if (promptEl.hidden || e.repeat || typing(e)) return;
        if ((e.key === 'e' || e.key === 'E') && offer) { e.preventDefault(); petNow(offer, lastPlayer); }
        else if ((e.key === 'g' || e.key === 'G') && moreFor) { e.preventDefault(); pressMore(); }
      }));
      document.body.appendChild(promptEl);
      if (field && field.more && !document.getElementById('ppet-css')) { const st = document.createElement('style'); st.id = 'ppet-css'; st.textContent = '.pnj-prompt.ppet .pnj-go[hidden]{display:none}.pnj-prompt.ppet.is-two{gap:8px;padding-left:14px}.pnj-prompt.ppet .ppet-more{background:rgba(255,255,255,0.1)!important;color:var(--ink)!important;box-shadow:inset 0 0 0 1.5px var(--accent)}.pnj-prompt.ppet .ppet-more kbd{color:var(--dim)}@media (max-width:460px){.pnj-prompt.ppet.is-two{padding:8px 8px 8px 12px}.pnj-prompt.ppet.is-two .pnj-go{padding:0 13px}.pnj-prompt.ppet.is-two .pnj-pw b{font-size:13px;letter-spacing:0.06em}}'; document.head.appendChild(st); }
    }
    if (frame % 6 === 0) { otherUp = false; for (const e of document.querySelectorAll('.pnj-prompt, .pnf')) if (e !== promptEl && !e.hidden) { otherUp = true; break; } }
    const show = !!P && !otherUp;
    if (show && promptEl.dataset.pet !== P.id) { promptEl.dataset.pet = P.id; promptEl.querySelector('b').textContent = P.name; promptEl.querySelector('small').textContent = P.kind === 'cat' ? 'Give it a stroke' : 'Give it a pat'; }
    const pb = promptEl.querySelector('.ppet-pet'), mb = promptEl.querySelector('.ppet-more');
    moreFor = show && mb && field.more.label(P) ? P : null;
    offer = show && petOk ? offer : null;
    if (pb && pb.hidden === !!offer) pb.hidden = !offer;
    if (mb) { const w = moreFor ? field.more.label(P) : ''; if (promptEl.dataset.more !== w) { promptEl.dataset.more = w; mb.querySelector('span').textContent = w; } if (mb.hidden === !!moreFor) mb.hidden = !moreFor; promptEl.classList.toggle('is-two', !!moreFor && !!offer); }
    if (promptEl.hidden === show) promptEl.hidden = !show;
  }

  // ── A SHIP'S CAT (PETS 5): its bunk, the hop up and down, and the cabin coming and going ──────────────────────────
  const _bk = new THREE.Vector3(), _bq = new THREE.Vector3();
  // (its place on the bunk, in the world now: the foot end of the pad, lying across it; and where one stands beside it)
  function bunkAt(F = ship.frame()) {
    const b = ship.bed(); if (!b || !F) return null;
    const fx = Math.sin(b.heading), fz = Math.cos(b.heading);
    const at = _bk.set(b.x - fx * SHIP_CAT.foot, b.y + SHIP_CAT.onPad, b.z - fz * SHIP_CAT.foot).applyMatrix4(F).clone();
    // (where one stands by it, on the deck (not the bunk's edge): a little further out from the bunk's middle than the
    // place's own stand point)
    const ox = b.stand[0] - b.x, oz = b.stand[1] - b.z, oL = Math.hypot(ox, oz) || 1;
    const st = _bq.set(b.stand[0] + ox / oL * SHIP_CAT.out, b.deck ?? b.y - 0.42, b.stand[1] + oz / oL * SHIP_CAT.out).applyMatrix4(F).clone(), f = walls.floorAt(st.x, st.z, st.y + 0.25, 0.6); if (f !== null) st.y = f;
    const ax = _bq.set(Math.sin(b.heading + Math.PI / 2), 0, Math.cos(b.heading + Math.PI / 2)).transformDirection(F);
    return { at, stand: st, heading: Math.atan2(ax.x, ax.z) };
  }
  // (nobody on the bunk or standing at it; and is anyone looking at it from near, who would see it hop down)
  const bunkFree = () => { const B = bunkAt(); if (!B) return false; for (const w of walkers(lastPlayer)) if (Math.abs(w.pos.y - B.stand.y) < 1.2 && Math.hypot(w.pos.x - B.at.x, w.pos.z - B.at.z) < 0.7) return false; return true; };
  const bunkSeen = () => { const B = bunkAt(); if (!B || !lastPlayer) return false; return Math.hypot(lastPlayer.pos.x - B.stand.x, lastPlayer.pos.z - B.stand.z) < 0.6; };
  function onBunk(P, secs) {
    const B = bunkAt(); if (!B) return false;
    P.pos.copy(B.at); P.heading = B.heading; P.drawnY = P.pos.y; P.last.copy(P.pos); P.lastT = now; P.v = 0; P.want = 0; P.ground = 0;
    P.onBunk = true; P.hop = null; P.act = { do: 'rest', until: now + secs }; P.mull = null; crowd.forget(P.no); return true;
  }
  // the hop up onto the bunk (up) or down off it: SHIP_CAT.hop s along an arc, its Bound played once through
  function hopFor(P, up) {
    const B = bunkAt(); if (!B) { standOrRest(P, 'stand', 5); return; }
    // (down: onto a spot by the bunk clear for its body, as any of its spots is found; none, it sleeps on a while)
    let to = up ? B.at.clone() : null;
    if (!up) { const s = findSpot(P, B.stand, 0, 0.8, { tries: 40, place: true, ways: 8, away: lastPlayer ? { p: lastPlayer.pos, d: 0.9 } : null }); if (!s) { P.act = { do: 'rest', until: now + 20 }; P.onBunk = true; return; } to = s.to.clone(); }
    const from = P.pos.clone();
    const len = (P.body && clipLen(P, 'Bound')) || 0.3, dur = SHIP_CAT.hop;
    P.hop = { from, to, t: 0, dur, up, heading: Math.atan2(to.x - from.x, to.z - from.z) };
    P.mull = null; P.onBunk = false; P.act = { do: 'hop', until: Infinity }; P.want = 0;
    P.direct = { seq: [{ clip: 'Bound', dur: len, rate: len / dur }], i: 0, t: len * SHIP_CAT.phase, w: 1, out: false, prev: null, hop: true };
  }
  function hopStep(P, dt) {
    const H = P.hop; H.t += dt; const k = Math.min(1, H.t / H.dur), e = k * k * (3 - 2 * k);
    P.heading = wrap(P.heading + wrap(H.heading - P.heading) * Math.min(1, dt * 14));
    P.pos.lerpVectors(H.from, H.to, e); P.pos.y += 4 * k * (1 - k) * SHIP_CAT.arc;
    P.want = 0; P.v = 0; P.ground = 0;
    if (k >= 1) {
      P.hop = null; if (P.direct && P.direct.hop) P.direct.out = true;
      if (H.up) onBunk(P, LIFE.cat.rest[0] + rnd() * (LIFE.cat.rest[1] - LIFE.cat.rest[0]));
      else { P.pos.copy(H.to); P.last.copy(P.pos); P.lastT = now; standOrRest(P, 'stand', 3 + rnd() * 4); }
    }
  }
  // the cabin built (or not), the ship parked (or not): -> whether the day goes on this frame
  let shipUp = false;
  function shipLive(dt) {
    // (away: the pet is out on a world with the crew member, a copy of its own there: src/planet/petmeet.js)
    const F = ship.away && ship.away() ? null : ship.frame();
    if (!F) { if (shipUp) { shipUp = false; for (const P of list) { if (P.inScene && P.body) W.scene.remove(P.body.root); P.inScene = false; P.shown = false; P.petting = null; P.direct = null; P.hop = null; } promptFor(null); } return false; }
    if (!shipUp) {
      shipUp = true; doorAts = null;
      // (found asleep on its bunk; its home round where one stands by the bunk)
      for (const P of list) {
        const B = bunkAt(F);
        // (no bunk: a home of its own (your own pet in your quarters, PETS 6), found standing or lying about there)
        if (!B) { if (ship.home) { P.H.pos.copy(ship.home); const s = findSpot(P, P.H.pos, 0, P.H.r, { tries: 60, place: true, ways: 8 }); if (s) { P.pos.copy(s.to); P.heading = s.heading; } else P.pos.copy(ship.home); P.drawnY = P.pos.y; P.last.copy(P.pos); P.lastT = now; standOrRest(P, 'stand', 3 + rnd() * 6); crowd.forget(P.no); } continue; }
        P.H.pos.copy(B.stand); onBunk(P, SHIP_CAT.wake[0] + rnd() * (SHIP_CAT.wake[1] - SHIP_CAT.wake[0]));
      }
    }
    if (!ship.parked()) {
      // (flown or out on a run: asleep on its bunk, drawn with the ship; anyone petting it let go)
      const busy = !!(ship.bedBusy && ship.bedBusy());
      for (const P of list) {
        if (P.hop) continue;
        // (someone lying on its bunk (PETS 6: your own pet on the Medic, a rescued person brought aboard): off it first,
        // then curled up on the floor beside it, carried with the ship)
        const B = bunkAt(F);
        if (busy && B) {
          if (P.petting) petCancel(P);
          if (P.onBunk && P.inScene) { hopFor(P, false); if (P.hop) continue; }
          P.onBunk = false; P.pos.copy(B.stand); P.heading = B.heading; P.drawnY = P.pos.y; P.v = 0; P.want = 0; P.mull = null;
          if (!P.act || P.act.do !== 'rest') P.act = { do: 'rest', until: now + 60 }; else P.act.until = Math.max(P.act.until, now + 5);
          crowd.forget(P.no); continue;
        }
        if (!P.onBunk) { if (P.petting) petCancel(P); onBunk(P, 60); }
        if (B) { P.pos.copy(B.at); P.heading = B.heading; }
      }
    }
    return true;
  }

  // ── each frame ────────────────────────────────────────────────────────────────────────────────────────────────────
  let frame = 0;
  const drv = [];
  // (body: PETS 7, the player as someone to keep out of the way of, even when not to be met (in the lift, at a job))
  function update(dt, { player = null, camera = W.camera, body = null } = {}) {
    now += dt; frame++;
    if (ship && !shipLive(dt)) return;
    const W8 = walkers(player || body);
    // (the player, for meeting: only on their feet in the station)
    const me = player && player.pos ? player : null;
    lastPlayer = me;
    drv.length = 0;
    for (const P of list) {
      think(P, dt, W8, me);
      walk(P, dt, W8);
      directStep(P, dt);
      const A = P.act, resting = A && A.do === 'rest';
      P.state = resting ? ST.REST : S_PET;
      // (the speed handed to the driver: petlife.js driveV, so a small dog's slow walk is a walk)
      drv.push({ id: P.no, kind: 'pet', model: P.id, state: P.state, v: driveV(P.kind, P.clips, P.s, P.ground || 0, STILL), x: P.pos.x, z: P.pos.z, s: P.s });
      // (the loud alarms: never where the walls would not let a slim person stand, never out of the pets' rooms, never
      // in a person)
      if (frame % 15 === P.no % 15 && !P.onBunk && !P.hop) {
        if (!walls.free(P.pos.x, P.pos.y, P.pos.z, PET_R - 0.02)) alarm('inWall', P, 'at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' '));
        if (!okRoom(P.pos.x, P.pos.y, P.pos.z)) alarm('outOfRoom', P, 'in ' + roomAt(P.pos.x, P.pos.y, P.pos.z));
        for (const w of W8) if (!(w.player && (P.petting || P.direct || now - (P.pettedAt ?? -99) < 3)) && Math.abs(w.pos.y - P.pos.y) < 1 && Math.hypot(w.pos.x - P.pos.x, w.pos.z - P.pos.z) < 0.3) alarm('inPerson', P, (w.player ? 'the player' : w.person.id) + ' at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' ') + (P.act ? ' (' + P.act.do + (P.act.why ? ':' + P.act.why : '') + ', ' + (P.ground || 0).toFixed(2) + ' m/s' + (crowd.drivers.get(P.no)?.lying || crowd.drivers.get(P.no)?.rising ? ', getting up' : '') + ')' : ''));
      }
    }
    const out = crowd.step(dt, drv);
    lastCamAt = camera ? camera.position : null;
    // (the pet the "Pet" prompt offers: the nearest free to be petted, while none is being petted)
    offer = null;
    if (me && !list.some((P) => P.petting)) {
      let bd = Infinity;
      for (const P of list) {
        if (!P.body || (field && field.canPet && !field.canPet(P))) continue;
        const d = crowd.drivers.get(P.no), dist = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z);
        if (dist < bd && petOffered({ kind: P.kind, act: P.act ? P.act.do : null, why: P.act ? P.act.why : '', lying: !!(d && (d.lying || d.rising)), bounding: (P.bw || 0) > 0.05 || !!P.bounding, petting: !!P.direct, catUntil: P.catUntil, now, dist, dy: me.pos.y - P.pos.y })) { bd = dist; offer = P; }
      }
    }
    // (PETS 5: offered only where it has room to come to the player: the cramped cabins aboard a ship have places by a
    // bunk or a bench where no spot beside the legs fits)
    if (offer && me && !roomNow(offer, me)) offer = null;
    // (PETS 7: your own pet's Come or Stay, near it on your floor, standing: field.more.show)
    let more = null;
    if (me && field && field.more && !list.some((P) => P.petting)) for (const P of list) if (P.body && Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z) < PETTING.reach && Math.abs(me.pos.y - P.pos.y) < 0.6 && field.more.show(P, me)) more = P;
    if (field && field.more && offer && !field.more.show(offer, me)) offer = null;
    promptFor(offer || more, !!offer);
    // drawn: those in a room being drawn, in front of the camera, not too far
    camera.updateMatrixWorld(); _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_pm);
    for (const P of list) {
      const B = P.body;
      if (!field && (frame % 10 === P.no % 10 || !P.zone)) { const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); if (z && z !== P.zone) { P.zone = z; if (B) shine(B, W.envAt(P.pos)); } }
      // (out on a world, carried with the ship as it lifts: drawn moved by the lift (field.carry), seen where it is drawn)
      const C = field && field.carry ? field.carry() : null, wp = C ? _cw.copy(P.pos).applyMatrix4(C) : P.pos;
      const far = camera.position.distanceTo(wp);
      _s.center.set(wp.x, wp.y + P.tall * 0.6, wp.z); _s.radius = P.half + 0.3;
      P.shown = !!B && !!(ship ? ship.frame() : field ? !(field.hidden && field.hidden(P)) : P.zone && P.zone.group.visible) && far < (field ? 60 : SEEN) && _f.intersectsSphere(_s);
      if (P.shown !== P.inScene) { if (P.shown) W.scene.add(B.root); else W.scene.remove(B.root); P.inScene = P.shown; }
      if (!P.shown) { if (B) for (const L of B.legs) footStep(L.F, null, { on: false }); continue; }
      P.drawnY = Math.abs(P.pos.y - P.drawnY) > 0.6 || P.hop || P.onBunk ? P.pos.y : damp(P.drawnY, P.pos.y, 14, dt);
      B.root.position.set(P.pos.x, P.drawnY, P.pos.z); B.root.rotation.y = P.heading;
      // (out on a world: its body along the ground's slope under it, its light where it stands: src/planet/petmeet.js)
      if (field && field.frame) field.frame(P, B, dt);
      if (C) B.root.position.applyMatrix4(C);
      const o = out.get(P.no);
      if (o && (far < NEAR_POSE || (frame + P.no) % 2 === 0)) {
        pose(B, P.direct ? directMix(P, o) : boundMix(P, o, now - (P.posedAt ?? now) || dt));
        // (the body bent into its turn; the paws that are down held where they were put down)
        P.bendK = damp(P.bendK || 0, Math.max(-BEND.most, Math.min(BEND.most, (P.turnRate || 0) * BEND.k)), 6, now - (P.posedAt ?? now) || dt);
        bend(B, P.bendK);
        const lying = o.lying || o.a.clip === 'LieDown' || (o.b && o.b.clip === 'LieDown' && o.b.w > 0.2);
        plant(B, P.drawnY, Math.min(0.1, now - (P.posedAt ?? now) || dt), !lying && !P.direct, P.heading, P.turnRate || 0, STANDS.has(o.a.clip) && (P.ground || 0) < 0.02 && Math.abs(P.turnRate || 0) < 0.05);
        P.posedAt = now;
        // (the head toward the player, near and awake; eased in and out)
        let want = 0;
        if (me && !P.direct && !(o.lying || o.a.clip === 'LieDown') && far < 14) {
          const dx = me.pos.x - P.pos.x, dz = me.pos.z - P.pos.z, dd = Math.hypot(dx, dz);
          if (dd < MEET.look && dd > 0.3 && Math.abs(me.pos.y - P.pos.y) < 1) want = Math.max(-1.0, Math.min(1.0, wrap(Math.atan2(dx, dz) - P.heading)));
          if (Math.abs(wrap(Math.atan2(dx, dz) - P.heading)) > 2.2) want = 0;   // (behind it: it does not turn its head round)
        }
        P.lookYaw = damp(P.lookYaw, want, P.direct ? 8 : 3, dt * (far < NEAR_POSE ? 1 : 2));
        lookTurn(P, P.lookYaw);
      }
    }
    reachFor(dt, me);
    if (heard) hear(dt, out, me, camera);
  }
  // ── THE HAND REACHING DOWN (PETS 5, src/pets/petreach.js): the player bends down to the pet being petted and the near
  // hand rests on it: a big dog's back while it rubs; a small dog's head while it is up on the leg (up again as it gets
  // down); a cat's back from as it comes in to the leg till it walks off ──
  const reach = makeReach();
  function reachFor(dt, me) {
    let want = null, armOk = false;
    if (me && me.c && me.moves && !reach.off) for (const P of list) {
      const T = P.petting; if (!T || !P.body) continue;
      const D = P.direct, cur = D && !D.out && D.seq[D.i] ? D.seq[D.i].clip : null, toSpot = T.to ? Math.hypot(P.pos.x - T.to.x, P.pos.z - T.to.z) : 9;
      if (T.cancelled) continue;
      if (T.how === 'rub' && (T.phase === 'pose' || toSpot < 0.4)) want = P;
      else if (T.how === 'paws' && T.phase === 'pose' && cur !== 'PawsDown') want = P;
      else if (T.how === 'cat' && (T.phase === 'pose' || toSpot < 0.9)) want = P;
      // (the hand comes down only once the pet is there: the body may start down as a cat comes in)
      if (want === P) armOk = T.phase === 'pose' || toSpot < 0.3;
    }
    if (want && (!reach.on || reach.pet !== want)) { reach.start(me, want, want.petting.how); reach.pet = want; }
    else if (!want && reach.on) reach.stop(!!me && (me.speed || 0) > 0.2 || !me);
    if (reach.on) reach.update(dt, me, reach.pet, !!want, armOk);
  }
  // ── THE PETS HEARD (PETS 5, src/pets/petsounds.js): what each is doing, and its paws that landed this frame, read from the
  // clip its legs are played on (the driver's walk or trot, the bound, a petting's own), where in the clip it is against
  // where that clip's paws land (legs.js landsOf) ──
  const sndPets = [];
  function hear(dt, out, me, camera) {
    sndPets.length = 0;
    const ears = camera ? camera.position : null;
    for (const P of list) {
      if (!P.body || !P.body.lands) continue;
      const d = crowd.drivers.get(P.no), lying = !!(d && (d.lying || d.rising)), A = P.act;
      let clip = null, t = 0;
      const D = P.direct;
      if (D && !D.out && D.seq[D.i]) { clip = D.seq[D.i].clip; t = dTime(P, D); }
      else if ((P.bw || 0) > 0.5 && P.bt !== undefined) { clip = 'Bound'; t = P.bt; }
      else { const o = out.get(P.no); if (o) { const e = o.b && o.b.w > o.a.w ? o.b : o.a; if (e) { clip = e.clip; t = e.t; } } }
      let landed = 0;
      const lands = clip && P.body.lands[clip], len = clip && P.body.G.clips[clip] ? P.body.G.clips[clip].duration : 0;
      const near = ears && Math.hypot(P.pos.x - ears.x, P.pos.z - ears.z) < 12;
      if (lands && len > 0 && near) {
        const ph = ((t / len) % 1 + 1) % 1;
        if (P.sndClip === clip && P.sndPh >= 0 && P.sndPh !== ph) for (const at of lands) { const was = P.sndPh; if (was <= ph ? at > was && at <= ph : at > was || at <= ph) landed++; }
        P.sndClip = clip; P.sndPh = ph;
      } else { P.sndClip = null; P.sndPh = -1; }
      const walkV = paceOf(P.kind, P.clips, P.s);
      sndPets.push({ no: P.no, kind: P.kind, small: P.kind === 'cat' || !!P.clips.PawsUp, pos: P.pos, awake: !lying && !(A && A.do === 'rest'), resting: !!(A && A.do === 'rest'),
        running: !!(A && A.do === 'walk') && (P.ground || 0) > walkV * 1.25, petted: P.petting ? P.petting.phase : D && !D.out ? 'pose' : null, petNew: !!P.petNew, call: !!P.call, landed: Math.min(landed, 2) });
      P.petNew = false; P.call = false;
    }
    heard.update(dt, { pets: sndPets, ears, player: me ? me.pos : null, quality: W.quality });
  }
  function eyes(outList) { for (const P of list) if (P.act && P.act.do === 'walk') outList.push(P.pos); return outList; }
  function put(no, at, heading = 0, act = 'stand', secs = 30) {
    const P = list.find((q) => q.no === no || q.id === no); if (!P) return false;
    const p = walls.snap(at[0], at[1] + 0.3, at[2], 1.0, PET_R); if (!p) return false;
    P.pos.copy(p); P.drawnY = p.y; P.heading = heading; P.last.copy(p); P.lastT = now; P.v = 0; P.zone = null;
    P.onBunk = false; P.hop = null; if (P.direct && P.direct.hop) P.direct = null;
    standOrRest(P, act, secs); crowd.forget(P.no);
    return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) };
  }
  // (PETS 7: a pet carried somewhere else as it is (your own pet in the lift with you: the same spot in the other box),
  // doing what it was doing if that was standing or lying, its paws put down afresh where it now is)
  function shift(no, at, heading) {
    const P = list.find((q) => q.no === no || q.id === no); if (!P) return false;
    P.pos.set(at.x ?? at[0], at.y ?? at[1], at.z ?? at[2]); P.drawnY = P.pos.y; P.heading = heading; P.last.copy(P.pos); P.lastT = now; P.zone = null;
    if (P.petting) { P.petting = null; P.direct = null; }
    if (!P.act || P.act.do === 'walk' || P.mull) { standOrRest(P, 'stand', 4); P.v = 0; P.ground = 0; }
    if (P.body) for (const L of P.body.legs) footStep(L.F, null, { on: false });
    return true;
  }
  // (PETS 6: what a script out on a world may ask of the pets' own ways: src/planet/petmeet.js)
  const ctl = { get now() { return now; }, findWay, findSpot, goTo, standOrRest, mull, stepsToward, wayLen, rnd, crowd, petCancel, get drivers() { return crowd.drivers; } };
  const api = {
    list, alarms, update, eyes, put, shift, ready, chosen, heard, reach, ship, ctl,
    // (PETS 6: put away for good (a copy out on a world, or your own pet's when you change who you play): its bodies out of
    // the scene, its prompt and its sounds gone)
    dispose() {
      for (const P of list) { if (P.body) P.body.root.removeFromParent(); P.inScene = false; P.shown = false; P.petting = null; }
      if (reach.on) reach.stop(true);
      if (heard && heard.stopAll) heard.stopAll();
      if (promptEl) { promptEl.remove(); promptEl = null; } if (onKey) removeEventListener('keydown', onKey); onKey = null; offer = null;
      list.length = 0;
    },
    stats: () => ({ pets: list.length, loaded, shown: list.filter((P) => P.shown).length, tris: Math.round(tris), bytes, ms: stats.ms }),
    // (for the rigs: what each is doing and where)
    state: () => list.map((P) => { const d = crowd.drivers.get(P.no); return { no: P.no, id: P.id, home: P.home, at: [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)], heading: +P.heading.toFixed(2), room: roomAt(P.pos.x, P.pos.y, P.pos.z), act: P.act ? P.act.do + (P.act.why ? ':' + P.act.why : '') : null, v: +P.v.toFixed(2), clip: d && d.cur ? d.cur.clip : null, t: d && d.cur ? +d.cur.t.toFixed(3) : null, bound: +(P.bw || 0).toFixed(2), shown: P.shown, onBunk: !!P.onBunk, s: +P.s.toFixed(3) }; }),
    // (for the rigs: why a pet finds no spot round its home, the reasons counted over 200 tries)
    probe: (no, lie = false) => { const P = list.find((q) => q.no === no || q.id === no); if (!P) return null; why = {}; let got = 0; for (let i = 0; i < 10; i++) if (findSpot(P, P.H.pos, 0, P.H.r, { tries: 20, lie, place: true, ways: 8 })) got++; const w = why; why = null; return { id: P.id, home: P.home, at: P.H.pos.toArray().map((v) => +v.toFixed(2)), found: got + ' of 10', why: w }; },
    // (for the rigs: send a pet somewhere now: { at: [x, y, z] }, what it does there)
    send: (no, at, then = 'stand', { trot = false, why = 'sent', bound } = {}) => { const P = list.find((q) => q.no === no || q.id === no); if (!P) return false; const s = findSpot(P, new THREE.Vector3(...at), 0, 1.2, { tries: 40 }); if (!s) return false; goTo(P, s, { do: then, secs: 40 }, { trot, why }); if (bound !== undefined) P.act.bound = !!bound && !!P.clips.Bound; return wayLen(s.way); },
    // (the "Pet" prompt: the pet it offers now (its no, or null); pressed, for that pet (rigs: any pet near the player))
    offered: () => (offer ? offer.no : null),
    petNow: (no) => { const P = no === undefined ? offer : list.find((q) => q.no === no || q.id === no); return petNow(P, lastPlayer); },
    petState: () => list.filter((P) => P.petting || P.direct).map((P) => ({ no: P.no, id: P.id, how: P.petting ? P.petting.how : null, phase: P.petting ? P.petting.phase : 'after', clip: P.direct && P.direct.seq[P.direct.i] ? P.direct.seq[P.direct.i].clip : null, w: P.direct ? +P.direct.w.toFixed(2) : 0, act: P.act ? P.act.do + (P.act.why ? ':' + P.act.why : '') : null, catUntil: P.catUntil || 0, to: P.petting && P.petting.to ? [+P.petting.to.x.toFixed(3), +P.petting.to.z.toFixed(3), +P.petting.heading.toFixed(3)] : null })),
    // (for the rigs: a cat's dash now, as its day would pick it (false if it may not: another dashing, the player by it))
    dash: (no) => { const P = list.find((q) => q.no === no || q.id === no); if (!P || P.kind !== 'cat') return false; let ok = false; const was = P.act; next.force = 'dash'; atOnce(choose(P)); next.force = null; ok = !!(P.act && P.act.why === 'dash'); if (!ok) P.act = was; return ok; },
  };
  return api;
}
