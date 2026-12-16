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
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js';
import { makeCrowd, ST, MOOD, CYCLES, STILL } from './driver.js';
import { MODELS } from './models.js';
import { PET, sizeOf, petFile } from './kinds.js';
import { pickPets, HOMES, LIFE, MEET, roamable, nextAct, paceOf, briskOf, dashOf, GOING, seeded, seedOf, hashPet, PET_MOOD, PETS_ON } from './petlife.js';
import { resolve, shadeUnder } from '../people.js';
import { twoBone } from '../onbed.js';
import { makeFoot, footStep } from './feet.js';
import { shine } from '../player.js';

// the pets' own standing mood, added to the driver's tables (the driver's file is the Dino Lab's, unchanged)
const S_PET = 40;
MOOD[S_PET] = 'pet'; CYCLES.pet = PET_MOOD;
// m: a pet's middle never nearer a wall than this (a slim person: walls.free), the farthest it is drawn from the camera,
// and nearer than which its clips are posed every frame (every other frame beyond)
export const PET_R = 0.22, SEEN = 32, NEAR_POSE = 12;
// a pet turning bends its body into the turn: the chest turned k seconds of its turn ahead of its hips, at most `most` radians
export const BEND = { k: 0.18, most: 0.3 };
// a held paw is let go (stepped across) before its leg would have to stand straighter than this share of thigh + shin
const FEET_STRAIGHT = 0.96;
// radians a second, at the least, that a pet turns round when it sets off facing away from where it goes (its paws held,
// stepping round: a dog turns round quickly, a cat a little slower)
const ROUND = { dog: 1.6, cat: 1.1 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const _v = new THREE.Vector3(), _s = new THREE.Sphere(new THREE.Vector3(), 0.8), _f = new THREE.Frustum(), _pm = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
// (the feet: world points and turns, reused)
const _h = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _qf = new THREE.Quaternion(), _m = new THREE.Matrix4();
const LEGS = ['LF', 'RF', 'LH', 'RH'];

export async function makePets({ W, walls, seed = 'station', people = () => null, n = PETS_ON, base = new URL('../../assets/pets/', import.meta.url).href }) {
  const t0 = performance.now();
  const chosen = pickPets(seed, n), alarms = { inWall: 0, outOfRoom: 0, inPerson: 0, stuck: 0, noSpot: 0, seen: {}, said: [] };
  const alarm = (k, P, words) => { alarms[k]++; if (alarms.said.length < 40) alarms.said.push(k + ': ' + P.id + ' ' + words); if (!alarms.seen[k + P.no]) { alarms.seen[k + P.no] = 1; console.warn('pets: ' + k + ': ' + P.id + ' ' + words); } };
  const rnd = seeded(seedOf(seed) ^ 0x5bd1e995);
  // (the room a point is in, by the station's own rooms; cached on a quarter-metre grid, for the ways' many asks)
  const roomCache = new Map();
  const roomAt = (x, y, z) => { const k = Math.round(x * 4) + ',' + Math.round(y * 2) + ',' + Math.round(z * 4); let r = roomCache.get(k); if (r === undefined) { const zz = W.zoneAt(_v.set(x, y + 0.5, z)); r = zz ? zz.id : null; roomCache.set(k, r); } return r; };
  const okRoom = (x, y, z) => roamable(roomAt(x, y, z));

  // ── the pets: where each lives ─────────────────────────────────────────────────────────────────────────────────
  const list = [];
  for (const c of chosen) {
    const M = MODELS[c.id], H = HOMES.find((h) => h.id === c.home); if (!M || !H) continue;
    const at = resolve(W, walls, H.at); if (!at || !okRoom(at.pos.x, at.pos.y, at.pos.z)) { console.warn('pets: no home ' + c.home + ' for ' + c.id); continue; }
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
        const f = walls.floorAt(px, pz, y + 0.2, 0.4); if (f === null || Math.abs(f - y) > 0.12) return false;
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
    for (const d of doorAts) if (Math.abs(d.y - y) < 2.5 && Math.hypot(d.x - x, d.z - z) < 1.5) return no('door');
    for (const Q of list) if (Q !== P) { const q = Q.act && Q.act.to ? Q.act.to : Q.pos; if (Math.hypot(q.x - x, q.z - z) < 1.0 || Math.hypot(Q.pos.x - x, Q.pos.z - z) < 0.8) return no('pet'); }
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
  function straightFree(ax, az, bx, bz, y) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, f = walls.floorAt(x, z, y + 0.3, 0.5); if (f === null || Math.abs(f - y) > 0.2 || !walls.free(x, f, z, PET_R) || !okRoom(x, f, z)) return false; } return true; }
  // A WAY AND A SPOT: a spot round `c` between rMin and rMax m (and at least `away.d` from `away.p`), with a way there from
  // where the pet is. It comes to the spot on its last straight stretch facing the way it will stand (its body clear
  // that way round, its nose not to a wall: along the wall, best), so it never turns on the spot.
  // -> { to, way, heading } or null
  function findSpot(P, c, rMin, rMax, { away = null, tries = 36, pref = 'any', ways = 4, lie = false, place = false } = {}) {
    const cands = [];
    for (let i = 0; i < tries; i++) {
      const a = rnd() * Math.PI * 2, d = rMin + Math.sqrt(rnd()) * (rMax - rMin);
      let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      // (on the same floor: never up on a step, a bench or a platform)
      let f = walls.floorAt(x, z, c.y + 0.4, 0.8); if (f === null || Math.abs(f - c.y) > 0.08) { no('floor'); continue; }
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
        const back = 0.5 + P.half, bx = k.x - Math.sin(h) * back, bz = k.z - Math.cos(h) * back, by = walls.floorAt(bx, bz, k.y + 0.3, 0.5);
        if (by === null || !straightFree(bx, bz, k.x, k.z, k.y)) { no('lastStretch'); continue; }
        if (++tried > ways) return null;
        const to = new THREE.Vector3(k.x, k.y, k.z), from = new THREE.Vector3(bx, by, bz);
        // (place: stood there at once, as each is at the start, no way needed)
        if (place) return { to, way: [from, to], heading: h };
        const near = Math.hypot(P.pos.x - bx, P.pos.z - bz) < 0.15;
        const way = near ? [P.pos.clone(), from] : walls.path(P.pos, from, { avoid: avoidFor(P) });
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
      const x = P.pos.x + dx / L1 * d, z = P.pos.z + dz / L1 * d, f = walls.floorAt(x, z, P.pos.y + 0.3, 0.5);
      if (f === null || Math.abs(f - P.pos.y) > 0.08 || !straightFree(P.pos.x, P.pos.z, x, z, P.pos.y) || !bodyClear(P, x, f, z, h)) continue;
      return { to: new THREE.Vector3(x, f, z), way: [P.pos.clone(), new THREE.Vector3(x, f, z)], heading: h };
    }
    return null;
  }

  // ── the day: what each pet does next ───────────────────────────────────────────────────────────────────────────
  let now = 0;
  const L = (P) => LIFE[P.kind] || LIFE.cat;
  function goTo(P, spot, then, { trot = false, why = '' } = {}) {
    P.act = { do: 'walk', why, to: spot.to, way: spot.way, i: 1, heading: spot.heading, then, trot, held: 0, since: now };
    tails(P.act);
    // (a dog with somewhere to be goes briskly: a way longer than a shuffle, or out of someone's way)
    P.act.brisk = P.kind === 'dog' && (P.act.left >= GOING.longWay || why === 'yield');
    P.last.copy(P.pos); P.lastT = now;    // (the clock for 'held up' starts with the walk)
    P.want = speedFor(P, P.act);
  }
  // (how far along its way is left from each of its points: A.left, kept up as it goes)
  function tails(A) { const w = A.way, t = new Array(w.length).fill(0); for (let i = w.length - 2; i >= 0; i--) t[i] = t[i + 1] + Math.hypot(w[i + 1].x - w[i].x, w[i + 1].z - w[i].z); A.tail = t; A.left = t[0]; }
  // HOW FAST, going somewhere (src/pets/petlife.js GOING): a cat's dash at a run; a dog briskly at a trot till its last
  // steps; else the walk (a cat getting out of someone's way at its trot, as before)
  function speedFor(P, A) {
    if (A.why === 'dash') return dashOf(P.clips, P.s);
    if (A.brisk && (A.left ?? 9) > GOING.easeLast) return briskOf(PET[P.id].shoulder, P.clips, P.s);
    return paceOf(P.kind, P.clips, P.s, A.trot || (A.why === 'yield' && P.kind === 'cat'));
  }
  function standOrRest(P, what, secs) { P.act = { do: what, until: now + secs }; P.want = 0; }
  let lastPlayer = null;
  function next(P) {
    const awayFromHome = Math.hypot(P.pos.x - P.H.pos.x, P.pos.z - P.H.pos.z) > P.H.r + 2.5 || Math.abs(P.pos.y - P.H.pos.y) > 1;
    const a = next.force ? { do: next.force, secs: 0 } : nextAct(P.kind, rnd, { away: awayFromHome });
    const cat = P.kind === 'cat', pref = cat ? 'tucked' : 'any';
    if (a.do === 'rest' || a.do === 'stand') {
      // (a rest: somewhere a little tucked away, a short walk from here or where it is; a stand: where it is)
      if (a.do === 'rest') { const s = findSpot(P, awayFromHome ? P.pos : P.H.pos, rnd() < 0.5 ? 0.6 : 0, awayFromHome ? 2.5 : P.H.r + 0.5, { pref, lie: true }); if (s) return goTo(P, s, { do: 'rest', secs: a.secs }); if (tucked(P.pos.x, P.pos.y, P.pos.z) < 0.25) return standOrRest(P, 'stand', 6 + rnd() * 8); }
      return standOrRest(P, a.do, a.secs);
    }
    // (a cat tearing off: never two at once, never lying (it gets up first), never with the player beside it)
    if (a.do === 'dash') {
      const d = crowd.drivers.get(P.no), dashing = list.some((Q) => Q.act && Q.act.why === 'dash');
      const near = lastPlayer && Math.abs(lastPlayer.pos.y - P.pos.y) < 1 && Math.hypot(lastPlayer.pos.x - P.pos.x, lastPlayer.pos.z - P.pos.z) < MEET.cat + 1;
      if (!dashing && !near && !(d && (d.lying || d.rising))) {
        const galley = P.home === 'galley', s = galley ? findSpot(P, P.H.pos, 0.3, P.H.r + 0.4, { away: { p: P.pos, d: 1.8 }, tries: 40 })
          : findSpot(P, P.pos, GOING.dashTo[0], GOING.dashTo[1], { tries: 40 });
        if (s) return goTo(P, s, { do: 'stand', secs: L(P).stand[0] + rnd() * 12 }, { why: 'dash' });
      }
      a.do = 'wander';
    }
    if (a.do === 'wander' || a.do === 'visit' && P.home === 'galley') {
      const lie = rnd() < (cat ? 0.6 : 0.35), s = findSpot(P, P.H.pos, 0.6, P.H.r + (P.home === 'galley' ? 0.4 : 1), { pref, lie });
      if (s) return goTo(P, s, lie ? { do: 'rest', secs: L(P).rest[0] + rnd() * 40 } : { do: 'stand', secs: L(P).stand[0] + rnd() * 15 });
      return standOrRest(P, 'stand', 8 + rnd() * 10);
    }
    if (a.do === 'home') {
      const s = findSpot(P, P.H.pos, 0, P.H.r, { pref, lie: cat });
      if (s) return goTo(P, s, { do: cat ? 'rest' : 'stand', secs: cat ? L(P).rest[0] : L(P).stand[1] }, { trot: a.trot, why: 'home' });
      return standOrRest(P, 'stand', 10);
    }
    // (the galley's cat never leaves the galley, as the station's announcement has it: a visit is a wander for it, above)
    if (a.do === 'visit') {
      // another home's room, not its own (its owner, if any, is left room: a spot near it but its own)
      const others = HOMES.filter((h) => h.id !== P.home && h.id !== 'galley');
      for (let k = 0; k < 3; k++) {
        const H = others[Math.floor(rnd() * others.length)], at = resolve(W, walls, H.at); if (!at) continue;
        const lie = rnd() < 0.5, s = findSpot(P, at.pos, 0.5, H.r + 1, { pref, lie });
        if (s) return goTo(P, s, { do: lie ? 'rest' : 'stand', secs: a.secs * 0.6 }, { trot: a.trot, why: 'visit' });
      }
      return standOrRest(P, 'stand', 10);
    }
    return standOrRest(P, 'stand', 10);
  }

  // ── where each starts: near its home, half of them lying down already (each its own, the same every load) ──────────
  for (const P of list) {
    let s = null; const lie = hashPet(P.no, 1) < (P.kind === 'cat' ? 0.6 : 0.4);
    for (let k = 0; k < 4 && !s; k++) s = findSpot(P, P.H.pos, 0, P.H.r + k * 0.6, { pref: P.kind === 'cat' ? 'tucked' : 'any', tries: 60, lie: lie && k < 3, place: true, ways: 8 });
    if (s) { P.pos.copy(s.to); P.heading = s.heading; } else { alarm('noSpot', P, 'at its home ' + P.home); P.heading = hashPet(P.no, 3) * 6.28; }
    P.drawnY = P.pos.y; P.last.copy(P.pos);
    standOrRest(P, lie && tucked(P.pos.x, P.pos.y, P.pos.z) >= 0.25 ? 'rest' : 'stand', (lie ? 20 : 6) + hashPet(P.no, 2) * 30);
  }

  // ── the models: only those this station has, each fetched once ──────────────────────────────────────────────────
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map();
  let bytes = 0, tris = 0, loaded = 0;
  const loadOne = (id) => {
    if (!models.has(id)) models.set(id, loader.loadAsync(base + petFile(id)).then((g) => {
      bytes += MODELS[id].bytes;
      // (lit as the crew's skin and hair are: the room's own light, kit/crew.js's 0.55 of it, src/player.js shine)
      g.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { m.envMapIntensity = 0.55; m.roughness = Math.max(m.roughness, 0.85); } } });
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
        P.body = { root, o, mixer, actions, G, neck: bone('neck_1'), head: bone('head'), chest: bone('chest'), legs: legsOf(o, mixer, G, bone) };
        root.position.copy(P.pos); root.rotation.y = P.heading;
        loaded++;
      } catch (e) { console.warn('pets: could not load ' + P.id, e); }
      await new Promise((go) => setTimeout(go, 0));
    }
    stats.ms = Math.round(performance.now() - t0);
  })();
  const stats = { ms: 0 };

  // ── the legs: each one's four bones, its length, and how low and high its paw goes in the walk (so a paw is known to
  // be down when the clip has it near the bottom of its own step: src/pets/feet.js) ─────────────────────────────────
  function legsOf(o, mixer, G, bone) {
    const legs = LEGS.map((k) => ({ k, thigh: bone(k + '_thigh'), shin: bone(k + '_shin'), foot: bone(k + '_foot'), toes: bone(k + '_toes'), F: makeFoot(), lo: 0, hi: 0.05, leg: 0.2 })).filter((L) => L.thigh && L.shin && L.foot && L.toes && L.thigh.parent);
    const clip = G.clips.Walk; if (!clip || !legs.length) return legs;
    const A = mixer.clipAction(clip); A.play(); A.enabled = true; A.setEffectiveWeight(1);
    for (const L of legs) { L.lo = Infinity; L.hi = -Infinity; }
    for (let i = 0; i < 24; i++) {
      A.time = clip.duration * i / 24; mixer.update(0); o.updateMatrixWorld(true);
      for (const L of legs) { const y = _h.setFromMatrixPosition(L.toes.matrixWorld).y; L.lo = Math.min(L.lo, y); L.hi = Math.max(L.hi, y); }
    }
    for (const L of legs) L.leg = _h.setFromMatrixPosition(L.thigh.matrixWorld).distanceTo(_k.setFromMatrixPosition(L.shin.matrixWorld)) + _k.distanceTo(_a.setFromMatrixPosition(L.foot.matrixWorld)) + _a.distanceTo(_t.setFromMatrixPosition(L.toes.matrixWorld));
    A.stop(); A.enabled = false;
    return legs;
  }
  // (a bone turned in the world from pointing along u to along v: local = parent^-1 * turn * parent * local)
  function turnWorld(bn, u, v) {
    _q.setFromUnitVectors(u, v); _qp.setFromRotationMatrix(_m.extractRotation(bn.parent.matrixWorld));
    bn.quaternion.premultiply(_qp.clone().invert().multiply(_q).multiply(_qp)); bn.updateMatrixWorld(true);
  }
  // A LEG TO A POINT: the paw's root (the toes' joint) brought to `at`, the thigh and shin turned as two stiff pieces (their
  // lengths as they are; the knee or elbow out the way the clip bends it), the paw turned as the clip has it
  function reach(L, at) {
    _h.setFromMatrixPosition(L.thigh.matrixWorld); _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld); _t.setFromMatrixPosition(L.toes.matrixWorld);
    _qf.setFromRotationMatrix(_m.extractRotation(L.foot.matrixWorld));
    const a = _h.distanceTo(_k), b = _k.distanceTo(_a);
    const want = [_a.x + at[0] - _t.x, _a.y + at[1] - _t.y, _a.z + at[2] - _t.z];
    const ik = twoBone([_h.x, _h.y, _h.z], want, [_k.x - _h.x, _k.y - _h.y, _k.z - _h.z], a, b);
    turnWorld(L.thigh, _u.subVectors(_k, _h).normalize(), _w.set(ik.mid[0] - _h.x, ik.mid[1] - _h.y, ik.mid[2] - _h.z).normalize());
    _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld);
    turnWorld(L.shin, _u.subVectors(_a, _k).normalize(), _w.set(ik.end[0] - _k.x, ik.end[1] - _k.y, ik.end[2] - _k.z).normalize());
    _qp.setFromRotationMatrix(_m.extractRotation(L.foot.parent.matrixWorld));
    L.foot.quaternion.copy(_qp.invert().multiply(_qf)); L.foot.updateMatrixWorld(true);
  }
  // (could the leg put its paw at p, the knee still bent? the hip to where the ankle would go, against thigh + shin)
  function canReach(L, p, toe) {
    _h.setFromMatrixPosition(L.thigh.matrixWorld); _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld);
    const ax = _a.x + p[0] - toe[0], ay = _a.y + p[1] - toe[1], az = _a.z + p[2] - toe[2];
    return Math.hypot(ax - _h.x, ay - _h.y, az - _h.z) < (_h.distanceTo(_k) + _k.distanceTo(_a)) * FEET_STRAIGHT;
  }
  // THE PAWS HELD TO THE FLOOR while the clip has them down (src/pets/feet.js), after the clip's pose
  function plant(P, B, dt, on) {
    B.root.updateMatrixWorld(true);
    for (const L of B.legs) {
      _t.setFromMatrixPosition(L.toes.matrixWorld);
      const toe = [_t.x, _t.y, _t.z];
      const at = footStep(L.F, toe, { h: _t.y - P.drawnY, lo: L.lo, hi: L.hi, leg: L.leg, dt, on, reach: (p) => canReach(L, p, toe) });
      if (at !== toe && Math.abs(at[0] - toe[0]) + Math.abs(at[1] - toe[1]) + Math.abs(at[2] - toe[2]) > 5e-4) reach(L, at);
    }
  }
  // THE BODY BENT INTO A TURN: the chest (and with it the front legs, neck and head) turned toward the way it is turning
  function bend(B, k) {
    if (!B.chest || !B.chest.parent || Math.abs(k) < 0.004) return;
    B.root.updateMatrixWorld(true);
    _q.setFromAxisAngle(_up, k); _qp.setFromRotationMatrix(_m.extractRotation(B.chest.parent.matrixWorld));
    B.chest.quaternion.premultiply(_qp.clone().invert().multiply(_q).multiply(_qp)); B.chest.updateMatrixWorld(true);
  }

  // ── the clips ───────────────────────────────────────────────────────────────────────────────────────────────────
  const crowd = makeCrowd({ info: (model) => MODELS[model] && MODELS[model].clips });
  function action(B, name) {
    let a = B.actions.get(name);
    if (!a) { const clip = B.G.clips[name] || B.G.clips.Idle; a = B.mixer.clipAction(clip); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); a.enabled = false; B.actions.set(name, a); }
    return a;
  }
  function pose(B, o) {
    const A = action(B, o.a.clip); A.enabled = true; A.time = o.a.t; A.setEffectiveWeight(o.a.w); A.setEffectiveTimeScale(1);
    let Bb = null; if (o.b && o.b.clip !== o.a.clip) { Bb = action(B, o.b.clip); Bb.enabled = true; Bb.time = o.b.t; Bb.setEffectiveWeight(o.b.w); Bb.setEffectiveTimeScale(1); }
    for (const a of B.actions.values()) if (a !== A && a !== Bb) a.enabled = false;
    B.mixer.update(0);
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
    const A = P.act, cat = P.kind === 'cat';
    const d = crowd.drivers.get(P.no), lying = !!(d && (d.lying || d.rising));
    // (anyone walking up to it: out of their way; nearer for one standing, further off for one lying, as getting up takes
    // a moment)
    if (!(A && A.do === 'walk' && A.why === 'yield') && now - (P.yieldTry || -9) > 1) {
      for (const w of W8) {
        if (Math.abs(w.pos.y - P.pos.y) > 1) continue;
        // (the player walking up to a lying pet is met, below, not fled from: it gets up only if they walk right at it)
        const dx = P.pos.x - w.pos.x, dz = P.pos.z - w.pos.z, dist = Math.hypot(dx, dz), reach = lying && !w.player ? MEET.yieldLying : MEET.yield;
        // (someone standing on it, or so close their feet are by its body: it gets up and out of the way, walking or not)
        const onIt = dist < 0.35 + P.half * 0.5;
        if (!onIt && (w.v < 0.25 || dist > reach + P.half)) continue;
        const fx = Math.sin(w.heading), fz = Math.cos(w.heading), ahead = dx * fx + dz * fz, lat = Math.abs(-dx * fz + dz * fx);
        if (!onIt && (ahead < 0.1 || lat > 0.6 + P.half)) continue;
        // (a dog that came to meet the player stands its ground till the player walks right at it)
        if (A && A.do === 'meet' && w.player && dist > 0.9 && !onIt) continue;
        P.yieldTry = now;
        const side = (-dx * fz + dz * fx) >= 0 ? 1 : -1, sx = -fz * side, sz = fx * side;
        const c = new THREE.Vector3(P.pos.x + sx * 1.4 + fx * 0.4, P.pos.y, P.pos.z + sz * 1.4 + fz * 0.4);
        const s = findSpot(P, c, 0, 1.0, { away: { p: w.pos, d: 1.2 }, tries: 24 }) || findSpot(P, P.pos, 1.2, 2.6, { away: { p: w.pos, d: 1.4 }, tries: 30 });
        if (s) { goTo(P, s, { do: 'stand', secs: 6 + rnd() * 6 }, { trot: !cat, why: 'yield' }); if (cat) P.want = paceOf('cat', P.clips, P.s, true); return; }
      }
    }
    // (the player near: a dog looks up or comes; a cat looks, and may move off)
    if (player && now - P.metAt > MEET.again && Math.abs(player.pos.y - P.pos.y) < 1 && (!A || A.do !== 'walk')) {
      const dist = Math.hypot(player.pos.x - P.pos.x, player.pos.z - P.pos.z);
      if (!cat && dist < MEET.dog) {
        P.metAt = now;
        if (A && A.do === 'rest' && rnd() > MEET.up) { /* only its head turns: lookTurn */ } else {
          const dx = P.pos.x - player.pos.x, dz = P.pos.z - player.pos.z, L1 = Math.hypot(dx, dz) || 1;
          const c = new THREE.Vector3(player.pos.x + dx / L1 * MEET.come, P.pos.y, player.pos.z + dz / L1 * MEET.come);
          let s = dist > MEET.come + 0.6 ? findSpot(P, c, 0, 0.7, { tries: 20 }) : null;
          // (no spot to stand by the player, in a narrow hallway: a few steps straight toward them, as far as is clear)
          if (!s && dist > MEET.come + 0.6) s = stepsToward(P, player.pos, Math.min(1.6, dist - MEET.come));
          if (s && s.way.length && wayLen(s.way) < MEET.comeMost) { goTo(P, s, { do: 'meet', secs: MEET.stay[0] + rnd() * (MEET.stay[1] - MEET.stay[0]) }, { why: 'meet' }); return; }
          if (A && A.do === 'rest') { standOrRest(P, 'meet', MEET.stay[0] + rnd() * 4); return; }
        }
      } else if (cat && dist < MEET.cat) {
        P.metAt = now;
        if (rnd() < MEET.away) {
          const s = P.home === 'galley' ? findSpot(P, P.H.pos, 0.4, P.H.r + 1, { away: { p: player.pos, d: 2 }, pref: 'tucked', tries: 40 })
            : findSpot(P, P.pos, MEET.awayFar, MEET.awayFar + 2.5, { away: { p: player.pos, d: MEET.awayFar }, pref: 'tucked', tries: 40 });
          if (s) { goTo(P, s, { do: tucked(s.to.x, s.to.y, s.to.z) >= 0.25 && rnd() < 0.5 ? 'rest' : 'stand', secs: 20 + rnd() * 30 }, { why: 'away' }); return; }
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
    const A = P.act; if (!A || A.do !== 'walk') { P.v = damp(P.v, 0, 10, dt); P.ground = damp(P.ground || 0, 0, 12, dt); P.turnRate = damp(P.turnRate || 0, 0, 8, dt); return; }
    let goal = A.way[A.i];
    // (a corner of the way is passed once near it, as near as its turn allows, so it never circles one)
    const pass = Math.max(0.18, Math.min(0.45, P.half));
    while (goal && Math.hypot(goal.x - P.pos.x, goal.z - P.pos.z) < pass && A.i < A.way.length - 1) { A.i++; goal = A.way[A.i]; }
    const dx = goal.x - P.pos.x, dz = goal.z - P.pos.z, dist = Math.hypot(dx, dz);
    if (A.i >= A.way.length - 1 && dist < 0.12) { arrive(P); return; }
    if (!A.tail || A.tail.length !== A.way.length) tails(A);
    A.left = dist + A.tail[A.i];
    // (turned as a walker turns, round an arc no tighter than its own body allows at the pace it goes: a pet starting
    // off facing the other way walks round, never spins on the spot with its feet still)
    const R = Math.max(0.28, P.half), want = Math.atan2(dx, dz), err = wrap(want - P.heading), turn = Math.min(A.trot || A.brisk || A.why === 'dash' ? 3.2 : 2.6, (P.pressed > 0.25 ? 2.6 : Math.max(P.turnSide ? ROUND[P.kind] || 1 : 0.25, P.v / R))) * dt;   // (pressed against a wall or a door's frame a moment: it turns away as it steps, sharply)
    // (a wide turn, facing away from where it goes: round by the side with more room, kept to till it is nearly round)
    if (Math.abs(err) > 1.5) {
      if (!P.turnSide) { const sx = Math.cos(P.heading), sz = -Math.sin(P.heading), room = (k) => { let n = 0; for (const d of [0.3, 0.5, 0.7]) if (walls.free(P.pos.x + sx * d * k, P.pos.y, P.pos.z + sz * d * k, PET_R)) n++; return n; };
        const a = room(1), b = room(-1); P.turnSide = a === b ? Math.sign(err) || 1 : a > b ? 1 : -1; }
    } else if (Math.abs(err) < 0.8) P.turnSide = 0;
    const h0 = P.heading;
    P.heading = wrap(P.heading + (P.turnSide || Math.sign(err)) * Math.min(Math.abs(err), turn));
    P.turnRate = damp(P.turnRate || 0, wrap(P.heading - h0) / Math.max(dt, 1e-4), 8, dt);
    // (anyone, or another pet, just ahead: it waits; a while held up, it works out the way again or gives up)
    const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
    let blocked = false;
    const near = (q, r) => { const ox = q.x - P.pos.x, oz = q.z - P.pos.z, ah = ox * fx + oz * fz; return Math.abs(q.y - P.pos.y) < 1 && ah > 0 && ah < r + P.half && Math.abs(-ox * fz + oz * fx) < 0.42; };
    for (const w of W8) if (near(w.pos, 0.45)) { blocked = true; break; }
    if (!blocked) for (const Q of list) if (Q !== P && near(Q.pos, 0.35 + Q.half)) { blocked = true; break; }
    let v = blocked ? 0 : P.want * (Math.abs(err) > 1.1 ? 0.6 : Math.abs(err) > 0.5 ? 0.8 : 1);
    if (A.i >= A.way.length - 1) v = Math.min(v, Math.max(0.12, dist * 2.5));
    P.v = damp(P.v, v, 8, dt);
    let got = 0;
    if (P.v > 0.01) { got = walls.move(P.pos, fx * P.v * dt, fz * P.v * dt, PET_R); P.pressed = got < P.v * dt * 0.5 ? (P.pressed || 0) + dt : 0; } else P.pressed = 0;
    // (the legs are played from the ground really covered, so a pet held against a wall stands rather than walks on the spot)
    P.ground = damp(P.ground || 0, got / Math.max(dt, 1e-4), 12, dt);
    // (held up: a way round after a moment, or something else to do)
    // (waiting on someone in its way is not being stuck: after a longer wait it goes round, or does something else)
    // (up against a wall's rib or a door's frame, off its way after a turn: a fresh way from where it is, at once)
    if (P.pressed > 0.5 && !blocked && (A.fresh || 0) < 4) {
      P.pressed = 0; A.fresh = (A.fresh || 0) + 1;
      const way = walls.path(P.pos, A.to, { avoid: avoidFor(P) });
      if (way && way.short < 0.25 && way.length >= 2) { A.way = way; A.i = 1; }
    }
    if (P.pos.distanceTo(P.last) > 0.15) { P.last.copy(P.pos); P.lastT = now; }
    else if (now - P.lastT > (blocked ? 7 : 4)) {
      P.lastT = now; A.held++;
      if (!blocked) alarm('stuck', P, 'at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' ') + ' going ' + A.why + ' (point ' + A.i + ' of ' + A.way.length + ', ' + dist.toFixed(2) + ' m from it, to ' + A.to.toArray().map((x) => x.toFixed(2)).join(' ') + ', v ' + P.v.toFixed(2) + ' want ' + P.want.toFixed(2) + ')');
      const way = A.held < 3 ? walls.path(P.pos, A.to, { avoid: avoidFor(P) }) : null;
      if (way && way.short < 0.25 && way.length >= 2) { A.way = way; A.i = 1; } else { P.act = null; P.v = 0; }
    }
  }
  function arrive(P) {
    const T = P.act.then || { do: 'stand', secs: 8 };
    if (T.do === 'meet') { standOrRest(P, 'meet', T.secs); return; }
    standOrRest(P, T.do, T.secs);
  }

  // ── each frame ────────────────────────────────────────────────────────────────────────────────────────────────────
  let frame = 0;
  const drv = [];
  function update(dt, { player = null, camera = W.camera } = {}) {
    now += dt; frame++;
    const W8 = walkers(player);
    // (the player, for meeting: only on their feet in the station)
    const me = player && player.pos ? player : null;
    lastPlayer = me;
    drv.length = 0;
    for (const P of list) {
      think(P, dt, W8, me);
      walk(P, dt, W8);
      const A = P.act, resting = A && A.do === 'rest';
      P.state = resting ? ST.REST : S_PET;
      const gv = P.ground || 0;
      drv.push({ id: P.no, kind: 'pet', model: P.id, state: P.state, v: gv < STILL ? 0 : gv, x: P.pos.x, z: P.pos.z, s: P.s });
      // (the loud alarms: never where the walls would not let a slim person stand, never out of the pets' rooms, never
      // in a person)
      if (frame % 15 === P.no % 15) {
        if (!walls.free(P.pos.x, P.pos.y, P.pos.z, PET_R - 0.02)) alarm('inWall', P, 'at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' '));
        if (!okRoom(P.pos.x, P.pos.y, P.pos.z)) alarm('outOfRoom', P, 'in ' + roomAt(P.pos.x, P.pos.y, P.pos.z));
        for (const w of W8) if (Math.abs(w.pos.y - P.pos.y) < 1 && Math.hypot(w.pos.x - P.pos.x, w.pos.z - P.pos.z) < 0.3) alarm('inPerson', P, (w.player ? 'the player' : w.person.id) + ' at ' + P.pos.toArray().map((x) => x.toFixed(2)).join(' '));
      }
    }
    const out = crowd.step(dt, drv);
    // drawn: those in a room being drawn, in front of the camera, not too far
    camera.updateMatrixWorld(); _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_pm);
    for (const P of list) {
      const B = P.body;
      if (frame % 10 === P.no % 10 || !P.zone) { const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); if (z && z !== P.zone) { P.zone = z; if (B) shine(B, W.envAt(P.pos)); } }
      const far = camera.position.distanceTo(P.pos);
      _s.center.set(P.pos.x, P.pos.y + P.tall * 0.6, P.pos.z); _s.radius = P.half + 0.3;
      P.shown = !!B && !!(P.zone && P.zone.group.visible) && far < SEEN && _f.intersectsSphere(_s);
      if (P.shown !== P.inScene) { if (P.shown) W.scene.add(B.root); else W.scene.remove(B.root); P.inScene = P.shown; }
      if (!P.shown) { if (B) for (const L of B.legs) footStep(L.F, null, { on: false }); continue; }
      P.drawnY = Math.abs(P.pos.y - P.drawnY) > 0.6 ? P.pos.y : damp(P.drawnY, P.pos.y, 14, dt);
      B.root.position.set(P.pos.x, P.drawnY, P.pos.z); B.root.rotation.y = P.heading;
      const o = out.get(P.no);
      if (o && (far < NEAR_POSE || (frame + P.no) % 2 === 0)) {
        pose(B, o);
        // (the body bent into its turn; the paws that are down held where they were put down)
        P.bendK = damp(P.bendK || 0, Math.max(-BEND.most, Math.min(BEND.most, (P.turnRate || 0) * BEND.k)), 6, now - (P.posedAt ?? now) || dt);
        bend(B, P.bendK);
        const lying = o.lying || o.a.clip === 'LieDown' || (o.b && o.b.clip === 'LieDown' && o.b.w > 0.2);
        plant(P, B, Math.min(0.1, now - (P.posedAt ?? now) || dt), !lying);
        P.posedAt = now;
        // (the head toward the player, near and awake; eased in and out)
        let want = 0;
        if (me && !(o.lying || o.a.clip === 'LieDown') && far < 14) {
          const dx = me.pos.x - P.pos.x, dz = me.pos.z - P.pos.z, dd = Math.hypot(dx, dz);
          if (dd < MEET.look && dd > 0.3 && Math.abs(me.pos.y - P.pos.y) < 1) want = Math.max(-1.0, Math.min(1.0, wrap(Math.atan2(dx, dz) - P.heading)));
          if (Math.abs(wrap(Math.atan2(dx, dz) - P.heading)) > 2.2) want = 0;   // (behind it: it does not turn its head round)
        }
        P.lookYaw = damp(P.lookYaw, want, 3, dt * (far < NEAR_POSE ? 1 : 2));
        lookTurn(P, P.lookYaw);
      }
    }
  }
  function eyes(outList) { for (const P of list) if (P.act && P.act.do === 'walk') outList.push(P.pos); return outList; }
  function put(no, at, heading = 0, act = 'stand', secs = 30) {
    const P = list.find((q) => q.no === no || q.id === no); if (!P) return false;
    const p = walls.snap(at[0], at[1] + 0.3, at[2], 1.0, PET_R); if (!p) return false;
    P.pos.copy(p); P.drawnY = p.y; P.heading = heading; P.last.copy(p); P.lastT = now; P.v = 0; P.zone = null;
    standOrRest(P, act, secs); crowd.forget(P.no);
    return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) };
  }
  const api = {
    list, alarms, update, eyes, put, ready, chosen,
    stats: () => ({ pets: list.length, loaded, shown: list.filter((P) => P.shown).length, tris: Math.round(tris), bytes, ms: stats.ms }),
    // (for the rigs: what each is doing and where)
    state: () => list.map((P) => { const d = crowd.drivers.get(P.no); return { no: P.no, id: P.id, home: P.home, at: [+P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)], heading: +P.heading.toFixed(2), room: roomAt(P.pos.x, P.pos.y, P.pos.z), act: P.act ? P.act.do + (P.act.why ? ':' + P.act.why : '') : null, v: +P.v.toFixed(2), clip: d && d.cur ? d.cur.clip : null, t: d && d.cur ? +d.cur.t.toFixed(3) : null, shown: P.shown, s: +P.s.toFixed(3) }; }),
    // (for the rigs: why a pet finds no spot round its home, the reasons counted over 200 tries)
    probe: (no, lie = false) => { const P = list.find((q) => q.no === no || q.id === no); if (!P) return null; why = {}; let got = 0; for (let i = 0; i < 10; i++) if (findSpot(P, P.H.pos, 0, P.H.r, { tries: 20, lie, place: true, ways: 8 })) got++; const w = why; why = null; return { id: P.id, home: P.home, at: P.H.pos.toArray().map((v) => +v.toFixed(2)), found: got + ' of 10', why: w }; },
    // (for the rigs: send a pet somewhere now: { at: [x, y, z] }, what it does there)
    send: (no, at, then = 'stand', { trot = false, why = 'sent' } = {}) => { const P = list.find((q) => q.no === no || q.id === no); if (!P) return false; const s = findSpot(P, new THREE.Vector3(...at), 0, 1.2, { tries: 40 }); if (!s) return false; goTo(P, s, { do: then, secs: 40 }, { trot, why }); return wayLen(s.way); },
    // (for the rigs: a cat's dash now, as its day would pick it (false if it may not: another dashing, the player by it))
    dash: (no) => { const P = list.find((q) => q.no === no || q.id === no); if (!P || P.kind !== 'cat') return false; let ok = false; const was = P.act; next.force = 'dash'; next(P); next.force = null; ok = !!(P.act && P.act.why === 'dash'); if (!ok) P.act = was; return ok; },
  };
  return api;
}
