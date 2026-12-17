// THE SHIPS' CATS (PETS 5). The game's maker chose (2026-12-16): ships' cats on the Explorer and the Medic. Each lives
// aboard its ship (src/pets/pets.js with its `ship`: the station pets' own brain and way of getting about, in the ship's
// cabin), met when you go aboard: it wanders its rooms, lies about, sleeps up on its bunk, and can be petted.
//   - The same cat on that ship every time: SHIP_CATS's own, unless that model is one of the station's own pets (then
//     the next of `also` the station does not have; the station's pets are the same for a station every time, so this is too).
//   - Only the rooms named here: never the airlock (nor outside), the cockpit (the pilot's seat), or a room with jobs
//     in it (the Explorer's science lab and engineering; the Medic's lab, its medical bay and engineering).
//   - On its bunk: the lower bunk named here (a bunk the crew aboard on a run lie on less: the Explorer's starboard one,
//     the Medic's third crew bunk across the stern).
//
//   shipCats(stationChosen) -> [{ ship, picks: [{ no, id, kind, home }], rooms: [...], bed }]   pure (tests)
//   shipCatOptions(B, ship, picks) -> makePets's `ship` option, read from the boarding (src/boarding.js)

export const SHIP_CATS = [
  { ship: 'explorer', id: 'RedTabbyCat', also: ['YellowWhiteCat', 'BrownTabbyCat', 'SpottedCat'], rooms: ['mess', 'bunks'], bed: 'bunk-s', no: 101 },
  { ship: 'medic', id: 'CalicoCat', also: ['TuxedoCat', 'GreyTabbyCat', 'BrownWhiteCat'], rooms: ['crew'], bed: 'bed', no: 102 },
];

export function shipCats(stationChosen = []) {
  const taken = new Set(stationChosen.map((c) => c.id)), out = [];
  for (const S of SHIP_CATS) {
    const id = [S.id, ...S.also].find((k) => !taken.has(k)); if (!id) continue;
    taken.add(id);
    out.push({ ship: S.ship, picks: [{ no: S.no, id, kind: 'cat', home: 'ship-' + S.ship }], rooms: S.rooms, bed: S.bed });
  }
  return out;
}

const _p = { x: 0, y: 0, z: 0 };   // (a point asked about: the boarding copies it)
export function shipCatOptions(B, C) {
  const S = () => B.ships.find((q) => q.id === C.ship);
  return {
    id: C.ship, picks: C.picks,
    rooms: (x, y, z) => { _p.x = x; _p.y = y; _p.z = z; const w = B.where(_p); if (!w || !w.startsWith(C.ship + '/')) return null; return C.rooms.includes(w.slice(C.ship.length + 1)) ? w : null; },
    frame: () => { const s = S(); return s && s.state === 'in' && s.cabin ? s.cabin.group.matrixWorld : null; },
    // (standing in its hangar: not flown, not being landed, not out on a run with someone aboard)
    parked: () => { const s = S(); return !!(s && s.state === 'in' && !s.flown && !s.held && !s.noRide); },
    bed: () => { const p = B.places(C.ship).find((q) => q.id === C.bed || q.item === C.bed); const s = S(); return p ? { x: p.x, y: p.y, z: p.z, heading: p.heading, stand: p.stand, deck: s && s.space ? s.space.deck : 0 } : null; },
  };
}
