// A DOG OR A CAT OUT ON A WORLD WITH AIR (PETS 6 B and D): the pet met on an exploring run, and your own pet out with you.
// The station pets' own walker and brain (src/pets/pets.js with its `field`: the very clips, paws held to the ground,
// the slicing of every way worked out, the petting, the sounds), on the planet's ground and in the Explorer set down
// (src/planet/onfoot.js's walls: the ground, the rocks, the ship's hull, its airstair and its cabin), what it does
// written here:
//   - THE MEETING (the game's maker picked way A: "Treats lying about: a dog or cat watches you from far off. You pick
//     up treats near the ship, it comes closer with each one, and then it follows you home"): it stands far off on
//     the ground and watches the ship (src/pets/found.js FOUND.watch); a few treats lie between (src/planet/treats.js).
//     With each one picked up it comes closer, in its own kind's way: a dog trots up and stops, eager, facing you; a
//     cat strolls part way, stops and looks about, then comes on and settles. Walked up to before the treats are done,
//     it keeps its distance. After the last it comes to you, can be petted (the "Pet" prompt, PETS 3 and 5), and
//     follows you.
//   - FOLLOWING (yours, or the one met once the treats are done): it keeps near you as you walk about, a little behind
//     and to one side (its own side, never in step with you: it sets off a moment after you do), at a walk when it is
//     near, a trot further off, a dog's bound when it is far behind; up the airstair and in, through the doors as they
//     open for it. Standing about meanwhile, it does what the station's pets do standing about.
//   - Taken home: whether it is aboard (M.aboard) when the ship lifts off is the run's to ask (src/explore.js).
//
//   const M = await makePetMeet({ W, walls, ship (src/planet/explorerdown.js), land, planet, pick: { id, kind },
//       own (yours already: it starts by its bunk in the cabin, following), seed, usable, clear(a, b) })
//   M.update(dt, player, camera)   player: the crew member on foot out here (src/player.js), or null
//   M.eyes(out)   where it is on the move (the cabin's doors open for it);  M.stage 'watch' | 'come' | 'follow'
//   M.aboard (in the ship's cabin);  M.treats;  M.pets (the walker);  M.state();  M.dispose()
import * as THREE from 'three';
import { makePets } from '../pets/pets.js';
import { FOUND, treatSpots, OWN_NO } from '../pets/found.js';
import { makeTreats } from './treats.js';
import { peopleLight } from './inside.js';
import { hashPet } from '../pets/petlife.js';

// FOLLOWING (m, s): it sets off once you are further than `start` (plus a little of its own), for a spot (to within `near`)
// a little behind you by `back` and to its own side by `side` (beside you more than behind, so a camera behind you sees
// it), or right behind you by `file` where there is no room beside you (`narrow`: an airstair, a doorway, a cabin); a
// trot from `trot` away, a dog's bound from `bound`; after `lag`
// s (its own, between the two) once you are past `start`; its way worked out again when you have gone `again` from where
// it was going. KEEP: before the treats are done, how near you may come before it moves off again (less by `less` for
// each treat picked up: it trusts you more), and how far it then goes
export const FOLLOW = { start: 2.4, near: 0.45, back: 0.35, side: 0.9, file: 0.85, trot: 3, bound: 6, lag: [0.3, 1.1], again: 2.2, lying: 14 };
export const KEEP = { near: 6, less: 1.6, most: 2.5, off: 4 };

export async function makePetMeet({ W, walls, ship: X, land, planet, pick, own = false, seed = 1, usable = null, clear = null, clearAt = null }) {
  const no = OWN_NO.out, ground = (x, z) => land.heightAt(x, z);
  const foot = X.foot.clone(); foot.y = ground(foot.x, foot.z);
  // ── where it waits: off the ship's side its airstair is on, on ground near the level of the landing place ──────────
  const mid = new THREE.Vector3().setFromMatrixPosition(X.M), out = new THREE.Vector2(foot.x - mid.x, foot.z - mid.z).normalize();
  const R = (() => { let s = (Math.floor(seed) >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; })();
  let watch = null;
  if (!own) {
    const L = land.landing;
    for (let k = 0; k < 40 && !watch; k++) {
      const a = Math.atan2(out.y, out.x) + (R() - 0.5) * (k < 20 ? 1.6 : 3.2), d = FOUND.watch[0] + R() * (FOUND.watch[1] - FOUND.watch[0]);
      const x = foot.x + Math.cos(a) * d, z = foot.z + Math.sin(a) * d, y = ground(x, z);
      if (Math.abs(y - foot.y) > 2.5 || Math.hypot(x - L.x, z - L.z) > (L.flat || 32) + 14 || land.surfaceAt && land.surfaceAt(x, z) > y + 0.05) continue;
      if (!walls.free(x, y, z, 0.3)) continue;
      watch = new THREE.Vector3(x, y, z);
    }
    if (!watch) watch = new THREE.Vector3(foot.x + out.x * FOUND.watch[0], 0, foot.z + out.y * FOUND.watch[0]).setY(ground(foot.x + out.x * FOUND.watch[0], foot.z + out.y * FOUND.watch[0]));
  }
  // (the way from the ship's foot to it kept clear of plants and rocks, as a rescue's walks to the pods are: the treats
  // seen on it, and nothing walked through)
  if (watch && clear) clear([foot.x, foot.z], [watch.x, watch.z]);
  // (and where it waits: open ground round it, no tall plants hiding it from someone at the ship)
  if (watch && clearAt) clearAt(watch.x, watch.z, FOUND.clear);
  // ── the pet: by its bunk in the cabin (yours), or out where it waits, facing the ship ──────────────────────────────
  const start = own ? (() => { const b = X.bunk('bunk-p'); if (!b) return foot.clone(); const v = new THREE.Vector3(b.stand[0], b.deck, b.stand[1]).applyMatrix4(X.M); const s = walls.snap(v.x, v.y + 0.3, v.z, 1.0, 0.22); return s || v; })() : watch;
  const face = own ? 0 : Math.atan2(foot.x - watch.x, foot.z - watch.z);
  let stage = own ? 'follow' : 'watch', taken = 0, lights = null, side = hashPet(seed, 7) < 0.5 ? 1 : -1;
  const T = { pending: false, leg: 0, keepAt: 0, settled: 0 };
  // (no room beside you on the airstair, near its foot or in the cabin: it follows right behind)
  const follow = makeFollow({ R, side, narrow: (p) => X.inside(p) || Math.abs(p.y - ground(p.x, p.z)) > 0.25 || Math.hypot(p.x - foot.x, p.z - foot.z) < 3 });
  // (on the ground: open ground, not a level floor (pets.js `loose`): anywhere off the ship's own footprint)
  const _l = new THREE.Vector3();
  const loose = (x, z) => { const F = X.footprint; if (!F) return true; _l.set(x, 0, z).applyMatrix4(X.inv); return !(_l.x > F[0] - 0.6 && _l.x < F[2] + 0.6 && _l.z > F[1] - 0.6 && _l.z < F[3] + 0.6); };
  const pets = await makePets({ W, walls, seed: 'out:' + seed, field: {
    picks: [{ no, id: pick.id, kind: pick.kind, home: 'out', at: [start.x, start.y, start.z], heading: face }],
    loose,
    think,
    // (petted once the treats are done: before that it keeps its distance)
    canPet: () => stage === 'follow' && !carry,
    // (aboard as the ship lifts: drawn carried with it, from where it stood (M.carry))
    carry: () => carry,
    // (lit as the people out here are: the planet's sun and sky outside, the cabin's light inside it: src/planet/inside.js)
    body: (P, B) => { lights = peopleLight({ root: B.root }, X.env || null); lights.set(X.inside(P.pos) ? 1 : 0); B.root.rotation.order = 'YXZ'; },
    frame: (P, B, dt) => {
      if (lights) { lights.to(X.inside(P.pos) ? 1 : 0, dt); if (planet.ground.sunAt) lights.sunlit(planet.ground.sunAt(P.pos.x, P.pos.z), dt, false); }
      // (its body along the ground's slope, nose to tail: on the level ground of a floor, level)
      let pitch = 0;
      if (loose(P.pos.x, P.pos.z)) { const fx = Math.sin(P.heading), fz = Math.cos(P.heading), h = Math.max(0.15, P.half); pitch = Math.atan2(ground(P.pos.x + fx * h, P.pos.z + fz * h) - ground(P.pos.x - fx * h, P.pos.z - fz * h), 2 * h); pitch = Math.max(-0.45, Math.min(0.45, pitch)); }
      P.tilt = (P.tilt || 0) + (pitch - (P.tilt || 0)) * Math.min(1, dt * 8);
      B.root.rotation.x = -P.tilt;
    },
  } });
  // ── the treats, between the ship's foot and where it waits ─────────────────────────────────────────────────────────
  const treats = own ? null : makeTreats({ scene: W.scene, spots: treatSpots(seed, [foot.x, foot.z], [watch.x, watch.z]).map(([x, z]) => [x, ground(x, z), z]), kind: pick.kind, usable });
  // (each treat picked up: it comes closer, and calls out (a bark, a meow: src/pets/petsounds.js `call`))
  if (treats) treats.onTake = () => { taken++; T.pending = true; T.resume = false; stage = 'come'; const P = pets.list[0]; if (P) P.call = true; };

  // ── what it does (pets.js asks each frame; true: done here) ────────────────────────────────────────────────────────
  let me = null, carry = null;
  function think(P, dt, player, ctl) {
    const A = P.act;
    // (the pets' own: getting out of someone's way, coming to be petted and being petted)
    if (P.petting || (A && A.do === 'walk' && (A.why === 'yield' || A.why === 'pet' || A.why === 'petted'))) return false;
    if (P.mull) return true;
    const now = ctl.now, cat = P.kind === 'cat';
    const dist = me ? Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z) : Infinity;
    // WAITING FAR OFF: standing and watching; walked up to too near, it moves off again to keep its distance
    if (stage === 'watch' || (stage === 'come' && !T.pending)) {
      // (a few steps about its patch: a few seconds at most, then it stands again)
      if (A && A.do === 'walk' && (A.why === 'about' || A.off) && now > (T.aboutEnd || 0)) { ctl.standOrRest(P, 'stand', 1e9); return true; }
      if (A && A.do === 'walk') return true;
      // (a cat's stop part way, looked about: on again)
      if (T.resume && A && now >= (A.until ?? 0)) { T.resume = false; T.pending = true; return true; }
      const keep = Math.max(KEEP.most, KEEP.near - taken * KEEP.less);
      if (me && dist < keep && now > T.keepAt) {
        T.keepAt = now + 3;
        const dx = P.pos.x - me.pos.x, dz = P.pos.z - me.pos.z, l = Math.hypot(dx, dz) || 1;
        const c = new THREE.Vector3(P.pos.x + dx / l * KEEP.off, P.pos.y, P.pos.z + dz / l * KEEP.off);
        ctl.mull(P, (function* () { const s = yield* ctl.findWay(P, c, 0, 1.5, { tries: 24, ways: 3, away: { p: me.pos, d: keep + 1 } }); if (s) { ctl.goTo(P, s, { do: 'stand', secs: 1e9 }, { trot: !cat, why: cat ? 'dash' : 'keep' }); P.act.off = true; T.aboutEnd = ctl.now + 6; } })(), 'keep');
        return true;
      }
      // (watching, now and then it calls out to you: heard, and turned to, before it is seen; the first a few seconds
      // after you are out)
      if (me && (T.callAt === undefined || now > T.callAt)) {
        if (T.callAt !== undefined) P.call = true;
        T.callAt = now + (T.callAt === undefined ? 2 + R() * 2 : FOUND.call[0] + R() * (FOUND.call[1] - FOUND.call[0]));
      }
      if (!A || (A.do !== 'stand' && A.do !== 'rest' && A.do !== 'meet')) { ctl.standOrRest(P, 'stand', 1e9); T.fidgetAt = now + FOUND.fidget[0] + R() * (FOUND.fidget[1] - FOUND.fidget[0]); }
      // (watching, it does not stand stock still: now and then a few steps about its patch, never toward you; seen moving
      // from far off, as a real one is)
      else if (stage === 'watch' && me && now > (T.fidgetAt || 0)) {
        T.fidgetAt = now + FOUND.fidget[0] + R() * (FOUND.fidget[1] - FOUND.fidget[0]);
        const a = R() * Math.PI * 2, r = 1.2 + R() * 1.8, home = watch || P.pos;
        const c = new THREE.Vector3(home.x + Math.cos(a) * r, P.pos.y, home.z + Math.sin(a) * r);
        if (Math.hypot(c.x - me.pos.x, c.z - me.pos.z) > dist - 1) ctl.mull(P, (function* () { const s = yield* ctl.findWay(P, c, 0, 0.8, { tries: 12, ways: 2, away: { p: me.pos, d: keep + 1 } }); if (s) { ctl.goTo(P, s, { do: cat || R() < 0.5 ? 'stand' : 'meet', secs: 1e9 }, { trot: false, why: 'about' }); T.aboutEnd = ctl.now + 6; } })(), 'about');
      }
      return true;
    }
    // A TREAT PICKED UP: closer (FOUND.after: so far from you), the last one right up to you
    if (stage === 'come' && T.pending) {
      // (a treat picked up while it was shifting about or backing off: it stops that and comes)
      if (A && A.do === 'walk' && (A.why === 'about' || A.off)) { ctl.standOrRest(P, 'stand', 1e9); return true; }
      // (the last: once right by them it stops there, wherever its way was still taking it round them)
      if (A && A.do === 'walk' && A.why === 'come' && me && dist < 1.4 && (taken >= FOUND.treats || (treats && treats.left === 0))) { T.pending = false; T.leg = 0; T.tries = 0; settle(P, ctl, true); return true; }
      if (A && A.do === 'walk') return true;
      if (!me || now < (T.tryAt || 0)) return true;
      T.tryAt = now + 0.5;
      const last = taken >= FOUND.treats || (treats && treats.left === 0);
      const want = last ? 1.1 : FOUND.after[Math.min(taken, FOUND.after.length) - 1];
      // (a cat: part way first, a stop to look about, then on)
      const leg = cat && !last && T.leg === 0 && dist - want > 5 ? 'half' : 'all';
      const d = leg === 'half' ? (dist + want) / 2 : want;
      // (the last: right up to them, near enough to be petted (PETTING.reach); a stop on the way, near enough to it)
      // (a stop on the way it is already within 1.5 m of: it stays, rather than a short wander round to it)
      if (dist <= d + (last ? 0.3 : 1.5) || (last && T.tries > 6 && dist < 1.5)) { T.pending = false; T.tries = 0; T.leg = 0; settle(P, ctl, last); return true; }
      const dx = P.pos.x - me.pos.x, dz = P.pos.z - me.pos.z, l = Math.hypot(dx, dz) || 1;
      const c = new THREE.Vector3(me.pos.x + dx / l * d, P.pos.y, me.pos.z + dz / l * d);
      const dash = cat && last && dist > 6 && hashPet(seed, 3) < 0.5;
      if (leg === 'half') { T.pending = false; T.resume = true; T.leg = 1; }
      ctl.mull(P, (function* () {
        T.tries = (T.tries || 0) + 1;
        let s = yield* ctl.findWay(P, c, 0, last ? 0.3 : 1.2, { tries: 24, ways: 3, away: last ? { p: me.pos, d: 0.85 } : null });
        if (!s) s = ctl.stepsToward(P, c, Math.min(4, Math.hypot(c.x - P.pos.x, c.z - P.pos.z)));
        if (!s) { if (leg === 'half') { T.resume = false; T.pending = true; } return; }
        const then = leg === 'half' ? { do: 'stand', secs: 2.2 + R() * 1.6 } : { do: 'stand', secs: 1e9 };
        ctl.goTo(P, s, then, { trot: !cat, why: dash ? 'dash' : 'come' });
        P.act.bound = !cat && !!P.clips.Bound && dist > FOLLOW.bound + 3;
        P.act.leg = leg;
      })(), 'come');
      return true;
    }
    if (stage === 'come') return true;
    // FOLLOWING (makeFollow, below: the same as your own pet's in the station, when that is switched on)
    if (stage === 'follow') return follow(P, dt, me, ctl);
    return true;
  }
  // (come to a stop: a dog facing you, eager; a cat stops, looks about, and at the last settles by you)
  function settle(P, ctl, last) {
    if (last) { stage = 'follow'; ctl.standOrRest(P, P.kind === 'cat' ? 'stand' : 'meet', 6 + R() * 4); return; }
    ctl.standOrRest(P, P.kind === 'cat' && R() < 0.5 ? 'rest' : P.kind === 'cat' ? 'stand' : 'meet', 1e9);
  }

    return {
    pets, treats, get stage() { return stage; }, get taken() { return taken; }, watch, foot,
    get pet() { return pets.list[0] || null; },
    get aboard() { const P = pets.list[0]; return !!P && X.inside(P.pos); },
    ready: pets.ready,
    update(dt, player, camera) {
      me = player && player.pos ? player : null;
      if (treats) treats.update(dt, me);
      pets.update(dt, { player: me, camera });
    },
    eyes(out) { return pets.eyes(out); },
    // (the ship lifting with it aboard: the lift's own move (the ship now, from the ship as it stood), or null)
    carry(M) { carry = M || null; },
    // (the rigs: the treats picked up at once, one by one, wherever the player is)
    take(i) { return treats ? treats.take(i) : false; },
    state: () => { const P = pets.list[0]; return { stage, taken, of: treats ? treats.list.length : 0, id: pick.id, kind: pick.kind, own, aboard: !!P && X.inside(P.pos), at: P ? P.pos.toArray().map((v) => +v.toFixed(2)) : null, act: P && P.act ? P.act.do + (P.act.why ? ':' + P.act.why : '') : null, v: P ? +P.v.toFixed(2) : 0, watch: watch ? watch.toArray().map((v) => +v.toFixed(1)) : null, offered: treats ? treats.offered : -1, alarms: { ...pets.alarms, said: undefined, seen: undefined } }; },
    dispose() { if (treats) treats.dispose(); pets.dispose(); },
  };
}

// FOLLOWING A PERSON, the station pets' brain's own way (pets.js ctl: findWay, goTo, standOrRest, stepsToward, mull):
// off once they are past FOLLOW.start (after a lag of its own, never in step), for a spot behind them and to its own
// side; a trot to catch up, a dog's bound when far behind; its way worked out again when they have gone on; near them,
// standing about, lying down after a long while still. Out on a world (makePetMeet) and, when switched on (OWN.follow,
// src/pets/found.js), your own pet in the station (src/pets/ownpet.js).
//   const follow = makeFollow({ R, side, narrow })   R: its own dice (0..1), side: +1 or -1, narrow(pos): no room
//     beside someone there (it follows right behind)
//   follow(P, dt, me, ctl) -> true (what it does is decided here)   me: the person ({ pos, heading, speed }) or null
export function makeFollow({ R, side = 1, narrow = null }) {
  const T = { lagUntil: 0, lastPlan: -9, still: 0 };
  function plan(P, ctl, me, dist) {
    const h = me.heading || 0, fx = Math.sin(h), fz = Math.cos(h), sx = fz * side, sz = -fx * side;
    const tight = !!narrow && narrow(me.pos), b = tight ? FOLLOW.file : FOLLOW.back, w = tight ? 0 : FOLLOW.side;
    const c = new THREE.Vector3(me.pos.x - fx * b + sx * w, me.pos.y, me.pos.z - fz * b + sz * w);
    const fast = dist > FOLLOW.trot, cat = P.kind === 'cat', at = me.pos.clone();
    ctl.mull(P, (function* () {
      let s = yield* ctl.findWay(P, c, 0, FOLLOW.near, { tries: 18, ways: 3, away: { p: at, d: 0.75 } });
      if (!s) s = yield* ctl.findWay(P, at, 0.8, 1.8, { tries: 24, ways: 3, away: { p: at, d: 0.75 } });
      if (!s) { s = ctl.stepsToward(P, at, Math.max(0.5, Math.min(3, Math.hypot(at.x - P.pos.x, at.z - P.pos.z) - 1))); }
      if (!s) return;
      ctl.goTo(P, s, { do: 'stand', secs: 6 + R() * 6 }, { trot: fast, why: 'follow' });
      if (!cat) P.act.bound = !!P.clips.Bound && dist > FOLLOW.bound;
    })(), 'follow');
  }
  return function follow(P, dt, me, ctl) {
    const A = P.act, now = ctl.now, cat = P.kind === 'cat';
    if (P.mull) return true;
    if (!me) { if (!A || A.do === 'walk') ctl.standOrRest(P, 'stand', 6); else if (A.do !== 'rest' && now > (A.until ?? 0)) ctl.standOrRest(P, cat || R() < 0.4 ? 'rest' : 'stand', 10 + R() * 10); return true; }
    const dist = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z), moving = (me.speed || 0) > 0.3;
    if (A && A.do === 'walk') {
      // (on its way: kept to while it still leads to near you; going far, at a trot, a dog's bound further still)
      const off = Math.hypot(A.to.x - me.pos.x, A.to.z - me.pos.z);
      if (off > FOLLOW.again + FOLLOW.near && now - T.lastPlan > 0.8) { T.lastPlan = now; plan(P, ctl, me, dist); }
      A.trot = dist > FOLLOW.trot; if (!cat) A.bound = !!P.clips.Bound && dist > FOLLOW.bound;
      return true;
    }
    if (dist > FOLLOW.start + (side > 0 ? 0.3 : 0)) {
      if (!T.lagUntil) T.lagUntil = now + FOLLOW.lag[0] + R() * (FOLLOW.lag[1] - FOLLOW.lag[0]);
      if (now >= T.lagUntil) { T.lagUntil = 0; T.lastPlan = now; plan(P, ctl, me, dist); }
      return true;
    }
    T.lagUntil = 0;
    // (near you: standing about; a long while still, it lies down by you)
    T.still = moving ? 0 : T.still + dt;
    if (!A || (A.do !== 'stand' && A.do !== 'rest' && A.do !== 'meet')) ctl.standOrRest(P, 'stand', 8 + R() * 8);
    else if (A.do === 'stand' && T.still > FOLLOW.lying && now > A.until) ctl.standOrRest(P, R() < (cat ? 0.7 : 0.4) ? 'rest' : 'stand', 12 + R() * 20);
    else if (A.do === 'rest' && now > A.until) ctl.standOrRest(P, 'stand', 8 + R() * 8);
    return true;
  };
}
