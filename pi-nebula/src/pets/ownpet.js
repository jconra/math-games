// YOUR OWN PET (PETS 6 C and D), once it has followed you home from a world (src/pets/found.js, src/planet/petmeet.js):
// kept with you (each crew member their own, in their save: crew.pet), and two copies of it with the station pets' own
// brain (src/pets/pets.js), never both drawn:
//   - IN THE STATION: at first, and whenever the game is opened or the crew member changed, AT HOME IN YOUR QUARTERS (the
//     brief's C: "It lives in your quarters, uses the station pets' own brain there, and can be petted"): it wanders,
//     stands about and lies down there as a station pet does at its home.
//     COME AND STAY (PETS 7; the game's maker, 2026-12-17: "It follows when you press Come, and stays when you press
//     Stay"): beside "Pet" in its prompt a second button, "Come" while it stays, "Stay" while it comes along.
//       Come: it follows you about the station as it follows you out on a world (src/planet/petmeet.js makeFollow): through
//       the doors as they open for it, out of people's and the other pets' way, settling near you while you work at a
//       panel; into the lift with you (its doors held open a moment for it), standing in the car by you, out after you.
//       Left behind as the lift's doors shut, it comes up after you in the next car, behind shut doors, and walks out to
//       find you.
//       Stay: it stays about the spot where you said so (standing, lying down, looking about, still to be petted), however
//       long you are away and wherever you go; it never wanders home by itself.
//   - ABOARD ON A RUN (D: "curled up on a bunk while the ship moves, as the ships' cats"): from the moment a run begins
//     until you have left its ship again at home, on its own bunk (found.js OWN_ABOARD, not the ship's cat's), the ships'
//     cats' own way (src/pets/shipcats.js shipCatOptions); out on a world with air with you, a copy of its own there
//     (found.js NOW.out), and this one not drawn. The one in the station is put away for the run as soon as it is out
//     of sight (never vanishing in front of you), and after the run it is at home in your quarters again.
//
//   const own = makeOwnPet({ W, walls, boarding, lift, seed, crew: () => GAME.player, trip: () => mission.trip,
//                            player: () => P, people: () => people, others: () => stationPets.list })
//   own.update(dt, { player, camera })   player: on their feet in the station (meeting it, petting it), or null
//   own.eyes(out);  own.refresh() (a pet just kept: made at once);  own.state();  own.home, own.aboard (the copies, or null)
//   own.come(on) (the button, for the rigs: true Come, false Stay);  own.mode 'home' | 'come' | 'stay'
import * as THREE from 'three';
import { makePets, PET_R } from './pets.js';
import { petOf, OWN_ABOARD, OWN_NO, NOW, OWN } from './found.js';
import { makeFollow, FOLLOW } from '../planet/petmeet.js';
import { shine } from '../player.js';
import { shipCatOptions } from './shipcats.js';
import { resolve } from '../people.js';
import { stopIn, boxPoint, outOf, carry, placeOf, RIDE } from '../liftrules.js';
import { COME, roomOk, holdDoors, upAfter, fetchNow, moreLabel, moreShown, pressMore, hurryTo, farBehind } from './comerules.js';

// COME AND STAY: the rules and their numbers, src/pets/comerules.js (COME)
export { COME, NO_GO } from './comerules.js';
const noGo = (id) => !roomOk(id, 'come');

export function makeOwnPet({ W, walls, boarding, lift = null, seed = 0, crew = () => null, trip = () => null, player = () => null, people = () => null, others = null }) {
  let home = null, aboard = null, key = '', aboardShip = null, loading = 0;
  // mode: 'home' (in your quarters), 'come' (following you), 'stay' (about where you left it)
  let mode = 'home', missed = null, leaving = false, putAway = false, wasTrip = false, clock = 0, follow = null;
  const _v = new THREE.Vector3(), rooms = new Map();
  // (its rooms: your quarters at home; else every room of the station you walk but NO_GO's and a ship's cabin; cached
  // on a quarter-metre grid, as the station's rooms are for its pets)
  const zoneId = (x, y, z) => { const k = Math.round(x * 4) + ',' + Math.round(y * 2) + ',' + Math.round(z * 4); let r = rooms.get(k); if (r === undefined) { const zz = W.zoneAt(_v.set(x, y + 0.5, z)); r = zz ? zz.id : null; rooms.set(k, r); } return r; };
  const _p = { x: 0, y: 0, z: 0 };
  const roomOf = (x, y, z) => {
    const id = zoneId(x, y, z); if (!id) return null;
    if (!roomOk(id, mode)) return null;
    // (staying: never into a lift's car or its doorway, once it is out of them)
    if (mode === 'stay') { _p.x = x; _p.y = y; _p.z = z; if (stopIn(_p, COME.inLift)) { const P = petNow(); if (P && !stopIn(P.pos, COME.inLift)) return null; } }
    if (/hangar|dock/.test(id) && boarding && boarding.inside) { _p.x = x; _p.y = y; _p.z = z; if (boarding.inside(_p)) return null; }
    return id;
  };
  const tripOn = () => { const t = trip(); return !!t && !t.done; };
  function drop(which) { if (which === 'home' && home) { home.dispose(); home = null; } if (which === 'aboard' && aboard) { aboard.dispose(); aboard = null; aboardShip = null; } }
  // (the rigs: ?ownfollow=1, coming along from the start)
  const startCome = () => OWN.follow || (typeof location !== 'undefined' && /[?&]ownfollow=1\b/.test(location.search));

  // ── the player, as it follows them: on their feet in the station, at a job or in the lift (standing), on its place ──
  function followed(P) {
    const B = player(); if (!B || !B.pos || tripOn()) return null;
    if (Math.abs(B.pos.y - P.pos.y) > 3) return null;     // (another place: the lift took them)
    const free = !!(lastMe && lastMe === B);
    return { pos: B.pos, heading: B.heading, speed: free ? (B.speed || 0) : 0 };
  }
  // ── into the lift with you: a spot in the car beside you, gone into along its side ──
  function boxSpot(P, id) {
    // (its own side of the car, or the side you are not standing to)
    const B = player(); let S = side;
    if (B) { const c = boxPoint(id, [-1, 0, 0]), o = boxPoint(id, [0, 0, 0]), ax = o[0] - c[0], az = o[2] - c[2], across = (B.pos.x - o[0]) * ax + (B.pos.z - o[2]) * az; if (Math.abs(across) > 0.05) S = across > 0 ? -1 : 1; }
    const v = (a, b) => { const q = boxPoint(id, [S * a, 0, b]), f = walls.floorAt(q[0], q[2], q[1] + 0.3, 0.6); return new THREE.Vector3(q[0], f ?? q[1], q[2]); };
    // (its spot as far to its side as leaves its middle clear of the box's wall, as anywhere it stands)
    // (its nose a hand's width off the car's back wall)
    const lz = Math.max(COME.box[1], COME.back + P.M.nose * P.s);
    let to = null; for (let a = COME.box[0]; a >= 0.25 && !to; a -= 0.03) { const q = v(a, lz); if (walls.free(q.x, q.y, q.z, PET_R - 0.01)) to = q; }
    // (and outside its doorway where a person could stand: the way there is a person's)
    let out = null; for (const a of [COME.door[0], 0, -COME.door[0]]) { const q = v(a, COME.out); if (walls.free(q.x, q.y, q.z)) { out = q; break; } }
    return { to: to || v(0.3, lz), door: v(COME.door[0], COME.door[1]), out: out || v(0, COME.out), heading: outOf(id) + Math.PI };
  }
  function* intoBox(P, ctl, id) {
    const k = boxSpot(P, id);
    let way = null;
    boxTry = clock;
    // (from outside its doorway straight in, a little to its own side; already in the box, straight to its spot)
    if (stopIn(P.pos, 0.05)) way = [P.pos.clone()];
    else {
      if (Math.hypot(P.pos.x - k.out.x, P.pos.z - k.out.z) > 0.25) { const S = walls.plan(P.pos, k.out, { most: 6000 }); while (!S.step(-1)) yield; way = S.way; if (!way || way.short > 0.6) return; way.pop(); }
      else way = [P.pos.clone()];
      way.push(k.out.clone(), k.door.clone());
    }
    way.push(k.to.clone());
    const dist = Math.hypot(P.pos.x - k.to.x, P.pos.z - k.to.z);
    ctl.goTo(P, { to: k.to, way, heading: k.heading }, { do: 'stand', secs: 1e9 }, { trot: dist > 3, why: 'lift' });
    // (briskly, not at a stroll: a cat strolling in kept you waiting at the doors; eased to its walk for the last steps)
    P.act.brisk = true;
    if (P.kind !== 'cat') P.act.bound = false;
    inBox = id;
  }
  let inBox = null, side = 1, lastMe = null, boxTry = -9, carriedN = 0;
  // what it does, coming along (true: decided here); staying or at home, the station pets' own day round its spot (false)
  function think(P, dt, _me, ctl) {
    if (mode !== 'come') return false;
    // (a search for a spot by you that runs on and on (a crowded or narrow place): given up, and the plain way taken)
    if (P.mull && P.mullWhy === 'follow') { if (mullAt < 0) mullAt = clock; if (clock - mullAt > COME.think) { P.mull = null; mullAt = -1; const me = followed(P); if (me) return catchOn(P, me, ctl); } return true; }
    mullAt = -1;
    if (P.mull) return true;
    const me = followed(P), A = P.act;
    if (!me) return follow(P, dt, null, ctl);
    // THE LIFT: you in its box, it on your floor and near: into the box by you (held open for it: lift.guest); in it,
    // it stands there till you walk out; carried with you (guest.carried)
    const here = stopIn(me.pos);
    if (here && !missed) {
      const d = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z);
      if (inBox === here && A && (A.why === 'lift' || A.do !== 'walk')) return true;
      if (d < COME.lift + 2 && !(A && A.why === 'lift') && clock - boxTry > 1) { ctl.mull(P, intoBox(P, ctl, here), 'lift'); return true; }
      if (A && A.why === 'lift') return true;
    } else if (inBox && A && A.why === 'lift' && A.do === 'walk') { ctl.standOrRest(P, 'stand', 2); inBox = null; }
    else if (!here) inBox = null;
    const d = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z);
    const r = !(A && A.why === 'lift') && farBehind(d) ? catchOn(P, me, ctl) : follow(P, dt, me, ctl);
    // (behind you as you walk on: hurrying to keep up, as fast as you go and a little more)
    const B = P.act; if (B && B.do === 'walk' && B.why === 'follow') B.hurry = hurryTo(d, me.speed);
    return r;
  }
  // FAR BEHIND: the plain way to just behind you, at a trot (a dog's bound further off), kept to while it still leads
  // near you; out of someone's way first if it is stepping aside
  let farAt = -9, mullAt = -1;
  function catchOn(P, me, ctl) {
    const A = P.act, d = Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z), cat = P.kind === 'cat';
    if (A && A.do === 'walk' && A.why === 'yield') return true;
    if (A && A.do === 'walk' && A.why === 'follow') {
      A.trot = true; A.bound = !!P.clips.Bound && d > FOLLOW.bound;
      if (Math.hypot(A.to.x - me.pos.x, A.to.z - me.pos.z) < Math.max(2.5, d * 0.35) || clock - farAt < 0.8) return true;
    }
    if (clock - farAt < 0.8) return true;
    farAt = clock;
    const h = me.heading || 0, to = walls.snap(me.pos.x - Math.sin(h), me.pos.y + 0.2, me.pos.z - Math.cos(h), 0.8) || me.pos.clone();
    ctl.mull(P, (function* () {
      const S = walls.plan(P.pos, to, { most: 30000 }); while (!S.step(-1)) yield;
      const way = S.way; if (!way || way.short > 0.8 || way.length < 2) return;
      for (const p of way) { const id = zoneId(p.x, p.y, p.z); if (id && noGo(id)) return; }
      const L = way[way.length - 1], Q = way[way.length - 2];
      ctl.goTo(P, { to: L.clone(), way, heading: Math.atan2(L.x - Q.x, L.z - Q.z) }, { do: 'stand', secs: 4 + Math.random() * 4 }, { trot: true, why: 'follow' });
      P.act.bound = !!P.clips.Bound && d > FOLLOW.bound;
    })(), 'catch up');
    return true;
  }
  // (the lift's guest: the doors held while it is on its way in; carried with you, or left behind)
  if (lift) lift.guest = {
    wait(from) {
      const P = petNow(), me = player(); if (!P || !home || !me) return false;
      return holdDoors({ mode, missed: !!missed, dy: me.pos.y - P.pos.y, inBox: stopIn(P.pos) === from, walkingIn: !!(P.act && P.act.why === 'lift' && P.act.do === 'walk'), dist: Math.hypot(me.pos.x - P.pos.x, me.pos.z - P.pos.z) });
    },
    carried(from, to) {
      const P = petNow(); if (!P || !home || mode !== 'come') return;
      if (stopIn(P.pos, 0.1) === from) {
        const c = carry(P.pos, P.heading, from, to), s = walls.snap(c.at[0], c.at[1] + 0.2, c.at[2], 0.6);
        home.shift(P.no, s || new THREE.Vector3(...c.at), c.heading); inBox = to; missed = null;
        // (drawn the moment it arrives, as you are: the room it arrives in is only marked drawn later in the frame)
        carriedN = 3;
      } else if (missed || Math.abs(P.pos.y - boxPoint(from, [0, 0, 0])[1]) < 3) { missed = { from, to, t: clock }; inBox = null; }
    },
  };
  const petNow = () => (home && home.list[0]) || null;
  // LEFT BEHIND by the lift: up after you in the next car, a little later, in the box you came to with its doors shut,
  // you out of it; its doors then opened for it and it walks out to find you
  function catchUp() {
    const P = petNow(), me = player(); if (!P || !me || !missed) return;
    if (mode !== 'come' || Math.abs(me.pos.y - P.pos.y) < 3) { missed = null; return; }      // (you came back to it)
    const D = lift && lift.doors[missed.to];
    if (placeOf(me.pos) !== placeOf(boxPoint(missed.to, [0, 0, 0]))) return;
    // (its doors shut, or the box out of your sight)
    const doorsOpen = !!(D && D.t > 0.001);
    const boxSeen = doorsOpen && seen(boxPoint(missed.to, [0, 1, 0])), since = clock - missed.t;
    if (fetchNow({ mode, missed: true, since, meInDoor: stopIn(me.pos, 0.9) === missed.to, busy: lift.busy, doorsOpen, boxSeen, ride: RIDE })) { lift.fetch(missed.to, COME.fetchFor); return; }
    if (!upAfter({ mode, missed: true, since, meInBox: stopIn(me.pos) === missed.to, busy: lift.busy, doorsOpen, boxSeen, ride: RIDE })) return;
    const id = missed.to, k = boxSpot(P, id);
    home.shift(P.no, k.to, outOf(id)); inBox = null; missed = null;
    lift.letOut(id, 1.5);
  }
  const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere(new THREE.Vector3(), 1.1);
  function seen(c) { const cam = W.camera; cam.updateMatrixWorld(); _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _f.setFromProjectionMatrix(_m); _s.center.set(c[0], c[1], c[2]); return _f.intersectsSphere(_s) && cam.position.distanceTo(_s.center) < 30; }
  // (its doors kept open while it is in a box or its doorway with you not riding)
  function doorsFor() {
    const P = petNow(); if (!P || !lift || lift.busy || mode !== 'come') return;
    const id = stopIn(P.pos, 0.6); if (id) lift.letOut(id, 0.3);
  }

  async function makeHome(pet) {
    const at = resolve(W, walls, { room: 'quarters' }); if (!at) { console.warn('own pet: no quarters'); return; }
    loading++;
    try {
      mode = startCome() ? 'come' : 'home'; missed = null; inBox = null;
      let r = 1; const R = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; r = ((Math.abs(seed | 0) + 7) % 2147483646) + 1;
      side = R() < 0.5 ? 1 : -1;
      follow = makeFollow({ R, side, narrow: (p) => !!stopIn(p, 0.5) });
      const p = await makePets({ W, walls, seed: 'own:' + seed, people, others, field: {
        picks: [{ no: OWN_NO.home, id: pet.id, kind: pet.kind, home: 'quarters', at: [at.pos.x, at.pos.y, at.pos.z], heading: 0 }],
        rooms: roomOf,
        think, paced: true, keep: (P) => (mode === 'stay' ? { at: P.H.pos, r: COME.stay } : null),
        still: (P) => mode === 'come' && !!inBox && !!stopIn(P.pos, 0.3),
        // (not drawn while you are away on a run (once it is out of your sight) or aboard after, nor in a room not drawn)
        hidden: (P) => {
          if (aboard || tripOn()) { if (leaving && P.shown) return false; leaving = false; return true; }
          if (carriedN > 0) { carriedN--; return false; }
          const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); return !!z && !z.group.visible;
        },
        // (lit by the room it is in)
        frame: (P, B) => { const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); if (z && z !== P.zone) { P.zone = z; shine(B, W.envAt(P.pos)); } },
        more: {
          label: () => moreLabel(mode),
          show: (P, me) => moreShown({ speed: me.speed || 0, trip: tripOn(), liftBusy: !!(lift && lift.busy), inLift: !!(lift && lift.here) }),
          press: () => api.come(pressMore(mode) === 'come'),
        },
      } });
      await p.ready;
      if (key !== keyOf()) { p.dispose(); return; }
      home = p;
      settleHome(true);
    } finally { loading--; }
  }
  // (at home in your quarters: found standing or lying about there, its day round their middle)
  function settleHome(first = false) {
    const P = petNow(); if (!P) return;
    const at = resolve(W, walls, { room: 'quarters' }); if (!at) return;
    const keep = first && startCome() ? 'come' : 'home';
    missed = null; inBox = null;
    P.H.pos.copy(at.pos); P.H.r = COME.home;
    mode = 'home';
    const s = home.ctl.findSpot(P, at.pos, 0, COME.home, { tries: 60, place: true, ways: 8 });
    mode = keep;
    const to = s ? s.to : at.pos;
    home.put(P.no, [to.x, to.y, to.z], s ? s.heading : 0, 'stand', 3 + Math.random() * 6);
  }
  async function makeAboard(pet, ship) {
    const A = OWN_ABOARD[ship]; if (!A) return;
    aboardShip = ship; loading++;
    try {
      const o = shipCatOptions(boarding, { ship, picks: [{ no: OWN_NO.aboard, id: pet.id, kind: pet.kind, home: 'ship-' + ship }], rooms: A.rooms, bed: A.bed });
      o.away = () => NOW.out;
      // (the Medic: its crew bunk is a bed for the rescued too. Whenever a person has it (src/aboard.js user: one of the
      // crew, or kept for someone rescued from the moment the planet is made), it gets off and sleeps on the floor by it)
      o.bedBusy = () => { const C = (trip() || {}).crew, q = C && C.places && C.places.find((x) => x.id === A.bed); return !!q && !!C.user(q); };
      const p = await makePets({ W, walls, seed: 'own aboard:' + seed, ship: o });
      await p.ready;
      if (key !== keyOf() || aboardShip !== ship) { p.dispose(); return; }
      aboard = p;
    } finally { loading--; }
  }
  const keyOf = () => { const c = crew(), p = petOf(c); return c && p ? c.id + ':' + p.id : ''; };
  // (noted the frame a run begins, before the pets are drawn: come along to the hangar, it is in your sight then)
  function tripBegun() { if (tripOn() && !wasTrip) { wasTrip = true; leaving = true; missed = null; putAway = false; } }
  function sync() {
    const k = keyOf();
    if (k !== key) { key = k; drop('home'); drop('aboard'); }
    if (!k || loading) return;
    const pet = petOf(crew()), t = trip();
    if (!home) makeHome(pet).catch((e) => console.error('own pet: not made at home', e));
    // (a run begun: the one in the station put away once out of sight (hidden, above); after it, at home)
    tripBegun();
    // (and, once out of sight, home to your quarters at once: come along to the hangar, it is never left on its floor
    // where the ship comes back to)
    if (tripOn() && wasTrip && !leaving && !putAway && home) { putAway = true; settleHome(); }
    // aboard: from the run's start until they have left its ship at home
    const ship = t && t.shipId;
    if (tripOn() && ship && OWN_ABOARD[ship] && (!aboard || aboardShip !== ship)) { drop('aboard'); makeAboard(pet, ship).catch((e) => console.error('own pet: not made aboard', e)); return; }
    if (aboard && !tripOn()) { const P = player(); const w = P && P.pos ? boarding.where(P.pos) : null; if (!w || !w.startsWith(aboardShip + '/')) drop('aboard'); }
    if (wasTrip && !tripOn() && !aboard && home) { wasTrip = false; leaving = false; settleHome(); }
  }
  let t0 = 0;
  const api = {
    get home() { return home; }, get aboard() { return aboard; }, get mode() { return mode; },
    update(dt, { player: me = null, camera = W.camera } = {}) {
      clock += dt; lastMe = me;
      if ((t0 += dt) > 0.25) { t0 = 0; sync(); }
      if (home) {
        tripBegun();
        if (missed) catchUp();
        const B = player();
        home.update(dt, { player: me, camera, body: B && B.pos && !tripOn() ? B : null });
        doorsFor();
      }
      if (aboard) aboard.update(dt, { player: me, camera });
    },
    // (the doors open for it on its way, as for anyone; and, out and about with you (coming or staying), for it standing
    // in a doorway too, so a door never shuts on it)
    eyes(out) { if (home) { home.eyes(out); const P = petNow(); if (P && mode !== 'home' && !(P.act && P.act.do === 'walk') && !tripOn()) out.push(P.pos); } if (aboard) aboard.eyes(out); return out; },
    refresh() { t0 = 1; },
    // COME (true) or STAY (false): the prompt's second button
    come(on) {
      const P = petNow(); if (!P || !home) return false;
      if (on) { mode = 'come'; if (P.act && P.act.do !== 'walk') home.ctl.standOrRest(P, P.act.do === 'rest' ? 'stand' : P.act.do, 0.3 + Math.random() * 0.5); }
      else {
        mode = 'stay'; missed = null; inBox = null;
        P.H.pos.copy(P.pos); P.H.r = COME.stay;
        // (told to stay in a lift's car or its doorway: it steps out first, to just outside the doorway, and stays there)
        const id = stopIn(P.pos, COME.inLift);
        if (id) {
          const k = boxSpot(P, id); P.H.pos.copy(k.out);
          home.ctl.mull(P, (function* () { const s = yield* home.ctl.findWay(P, k.out, 0, 0.7, { tries: 24, ways: 3 }); if (s) home.ctl.goTo(P, s, { do: 'stand', secs: 4 + Math.random() * 6 }, { why: 'stay' }); })(), 'stay');
        } else if (P.act && P.act.do === 'walk') home.ctl.standOrRest(P, 'stand', 4 + Math.random() * 6);
      }
      return true;
    },
    state: () => ({ pet: petOf(crew()), mode, missed: missed ? { ...missed } : null, inBox, home: home ? home.state() : null, aboard: aboard ? { ship: aboardShip, ...((aboard.state() || [])[0] || {}) } : null, out: NOW.out, alarms: home ? { ...home.alarms, said: home.alarms.said.slice(-12), seen: undefined } : null }),
  };
  return api;
}
