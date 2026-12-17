// YOUR OWN PET (PETS 6 C and D), once it has followed you home from a world (src/pets/found.js, src/planet/petmeet.js):
// kept with you (each crew member their own, in their save: crew.pet), and two copies of it with the station pets' own
// brain (src/pets/pets.js), never both drawn:
//   - AT HOME, IN YOUR QUARTERS (the brief's C: "It lives in your quarters, uses the station pets' own brain there, and
//     can be petted"): it wanders, stands about and lies down there as a station pet does at its home (pets.js `ship`,
//     with the quarters for its only room and their middle for its home);
//   - ABOARD ON A RUN (D: "curled up on a bunk while the ship moves, as the ships' cats"): from the moment a run begins
//     until you have left its ship again at home, on its own bunk (found.js OWN_ABOARD, not the ship's cat's), the ships'
//     cats' own way (src/pets/shipcats.js shipCatOptions); out on a world with air with you, a copy of its own there
//     (found.js NOW.out), and this one not drawn.
// Following you about the station is not asked for (question 1 for the game's maker): one switch, OWN.follow
// (src/pets/found.js), makes it follow you about the station instead of staying in your quarters.
//
//   const own = makeOwnPet({ W, walls, boarding, seed, crew: () => GAME.player, trip: () => mission.trip, player: () => P })
//   own.update(dt, { player, camera })   player: on their feet in the station (meeting it, petting it), or null
//   own.eyes(out);  own.refresh() (a pet just kept: made at once);  own.state();  own.home, own.aboard (the copies, or null)
import * as THREE from 'three';
import { makePets } from './pets.js';
import { petOf, OWN_ABOARD, OWN_NO, NOW, OWN } from './found.js';
import { makeFollow } from '../planet/petmeet.js';
import { shine } from '../player.js';
import { shipCatOptions } from './shipcats.js';
import { resolve } from '../people.js';

export function makeOwnPet({ W, walls, boarding, seed = 0, crew = () => null, trip = () => null, player = () => null }) {
  let home = null, aboard = null, key = '', aboardShip = null, loading = 0;
  const I = new THREE.Matrix4(), _v = new THREE.Vector3(), rooms = new Map();
  // (the quarters: its own room, cached on a quarter-metre grid, as the station's rooms are for its pets)
  const inQuarters = (x, y, z) => { const k = Math.round(x * 4) + ',' + Math.round(y * 2) + ',' + Math.round(z * 4); let r = rooms.get(k); if (r === undefined) { const zz = W.zoneAt(_v.set(x, y + 0.5, z)); r = zz && zz.id === 'quarters' ? 'quarters' : null; rooms.set(k, r); } return r; };
  const tripOn = () => { const t = trip(); return !!t && !t.done; };
  function drop(which) { if (which === 'home' && home) { home.dispose(); home = null; } if (which === 'aboard' && aboard) { aboard.dispose(); aboard = null; aboardShip = null; } }
  async function makeHome(pet) {
    const at = resolve(W, walls, { room: 'quarters' }); if (!at) { console.warn('own pet: no quarters'); return; }
    loading++;
    try {
      // (the rigs: ?ownfollow=1, the switch on)
      const on = OWN.follow || (typeof location !== 'undefined' && /[?&]ownfollow=1\b/.test(location.search));
      const p = on ? await makeFollower(pet, at) : await makePets({ W, walls, seed: 'own:' + seed, ship: { id: 'quarters', picks: [{ no: OWN_NO.home, id: pet.id, kind: pet.kind, home: 'quarters' }], rooms: inQuarters,
        frame: () => (aboard || tripOn() ? null : I), parked: () => true, bed: () => null, home: at.pos.clone(), r: 2.2 } });
      await p.ready;
      if (key !== keyOf()) { p.dispose(); return; }
      home = p;
    } finally { loading--; }
  }
  // (OWN.follow on: it follows you about the station, the way it follows you out on a world (makeFollow), from your
  // quarters; not drawn while you are away on a run (it waits where it was); lit by the room it is in)
  function makeFollower(pet, at) {
    let r = 1; const R = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; r = ((Math.abs(seed | 0) + 7) % 2147483646) + 1;
    const follow = makeFollow({ R, side: R() < 0.5 ? 1 : -1 });
    return makePets({ W, walls, seed: 'own:' + seed, field: {
      picks: [{ no: OWN_NO.home, id: pet.id, kind: pet.kind, home: 'quarters', at: [at.pos.x, at.pos.y, at.pos.z], heading: 0 }],
      think: (P, dt, player, ctl) => follow(P, dt, player, ctl),
      hidden: (P) => { if (aboard || tripOn()) return true; const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); return !!z && !z.group.visible; },
      frame: (P, B) => { const z = W.zoneAt(_v.set(P.pos.x, P.pos.y + 0.5, P.pos.z)); if (z && z !== P.zone) { P.zone = z; shine(B, W.envAt(P.pos)); } },
    } });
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
  function sync() {
    const k = keyOf();
    if (k !== key) { key = k; drop('home'); drop('aboard'); }
    if (!k || loading) return;
    const pet = petOf(crew()), t = trip();
    if (!home) makeHome(pet).catch((e) => console.error('own pet: not made at home', e));
    // aboard: from the run's start until they have left its ship at home
    const ship = t && t.shipId;
    if (tripOn() && ship && OWN_ABOARD[ship] && (!aboard || aboardShip !== ship)) { drop('aboard'); makeAboard(pet, ship).catch((e) => console.error('own pet: not made aboard', e)); return; }
    if (aboard && !tripOn()) { const P = player(); const w = P && P.pos ? boarding.where(P.pos) : null; if (!w || !w.startsWith(aboardShip + '/')) drop('aboard'); }
  }
  let t0 = 0;
  return {
    get home() { return home; }, get aboard() { return aboard; },
    update(dt, { player: me = null, camera = W.camera } = {}) {
      if ((t0 += dt) > 0.25) { t0 = 0; sync(); }
      if (home) home.update(dt, { player: me, camera });
      if (aboard) aboard.update(dt, { player: me, camera });
    },
    eyes(out) { if (home) home.eyes(out); if (aboard) aboard.eyes(out); return out; },
    refresh() { t0 = 1; },
    state: () => ({ pet: petOf(crew()), home: home ? home.state() : null, aboard: aboard ? { ship: aboardShip, ...((aboard.state() || [])[0] || {}) } : null, out: NOW.out }),
  };
}
