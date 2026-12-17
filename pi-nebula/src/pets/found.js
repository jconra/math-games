// YOUR OWN PET, FOUND ON ANOTHER WORLD (PETS 6). The game's maker (2026-12-15): "I thought it might be fun if you found a
// dog or a cat on a exploration mission and you could find some treats on that planet and it would follow you home";
// "If you have your own pet it can come with you (with the exception of going into vacuum)". From the questions page
// (2026-12-16) he picked way A: "Treats lying about: a dog or cat watches you from far off. You pick up treats near the
// ship, it comes closer with each one, and then it follows you home." The planet has air, the pet lives in your
// quarters, and you have one at a time. The plain part, no page and no three.js (node tests it):
//
//   foundPick(seed, { taken, has, air })   whether a world met on an exploring run has a pet waiting, and which: null, or
//       { id, kind, name } (one of the 24, by chance: never one in `taken`, the station's six and the ships' cats; never
//       for a crew member who has one (has), never on a world with no air). The same world, the same answer.
//   treatSpots(seed, foot, toward)          where the treats lie: [[x, z], ...] along the way from the ship's foot toward
//       the pet, a little to either side
//   petOf(crew)   the crew member's own pet ({ id, kind, found }), or null (an old save has none)
//   adopt(crew, pick, when)                 it is theirs: kept with them (true), or false if they have one already
//   OWN_ABOARD[ship]   where it lies aboard each ship on a run (a bunk not the ship's cat's) and the rooms it may be in
import { PETS, PET } from './kinds.js';
import { rng, subSeed } from '../planet/noise.js';

// THE NUMBERS (easy to change): the chance a world with air on an exploring run has a pet waiting (about one landing in
// three); how many treats lie about; how far from the ship's foot the first and last lie (m) and how far to the side;
// how far off it waits and watches at first (m: near enough to be found on a phone, on a patch clear of plants `clear`
// m round, shifting about every `fidget` s and calling out (a bark, a meow) every `call` s while you are out); how near
// the player it comes after each treat but the last (m)
export const FOUND = { chance: 0.35, treats: 3, near: 3, far: 8, side: 2.5, watch: [12, 15], clear: 3.5, fidget: [5, 10], call: [8, 14], after: [8, 5] };
// YOUR OWN PET (easy to change): follow: it follows you about the station (true), or stays in your quarters (false, as
// asked so far; question 1 on his page)
export const OWN = { follow: false };

export function foundPick(seed, { taken = [], has = false, air = true } = {}) {
  if (has || !air) return null;
  const R = rng(subSeed(Math.max(1, Math.floor(+seed || 1)), 'a pet waiting'));
  if (R() >= FOUND.chance) return null;
  const kind = R() < 0.5 ? 'cat' : 'dog';
  const L = PETS.filter((p) => p.kind === kind && !taken.includes(p.id));
  if (!L.length) return null;
  const p = L[Math.floor(R() * L.length)];
  return { id: p.id, kind, name: p.name };
}

export function treatSpots(seed, foot, toward, n = FOUND.treats) {
  const R = rng(subSeed(Math.max(1, Math.floor(+seed || 1)), 'treats'));
  const dx = toward[0] - foot[0], dz = toward[1] - foot[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = FOUND.near + (FOUND.far - FOUND.near) * (n > 1 ? i / (n - 1) : 0), s = (i % 2 ? 1 : -1) * FOUND.side * (0.4 + 0.6 * R());
    out.push([foot[0] + ux * a - uz * s, foot[1] + uz * a + ux * s]);
  }
  return out;
}

export const petOf = (crew) => (crew && crew.pet && typeof crew.pet === 'object' && PET[crew.pet.id] ? crew.pet : null);
export function adopt(crew, pick, when = Date.now()) {
  if (!crew || !pick || !PET[pick.id] || petOf(crew)) return false;
  crew.pet = { id: pick.id, kind: PET[pick.id].kind, found: when };
  return true;
}

// ABOARD ON A RUN (the brief's D: "curled up on a bunk while the ship moves, as the ships' cats"): a bunk that is not
// the ship's cat's (src/pets/shipcats.js), and the rooms the ship's cat has (the Miner's and the Hauler's: their crew's
// rooms, as they have no cat)
export const OWN_ABOARD = {
  explorer: { bed: 'bunk-p', rooms: ['mess', 'bunks'] },
  medic: { bed: 'bunk', rooms: ['crew'] },
  miner: { bed: 'bunk-p', rooms: ['mess', 'bunks'] },
  hauler: { bed: 'bunk-s', rooms: ['crew', 'bunks'] },
};
// (the pet numbers of its two copies, apart from the station's 1 to 6 and the ships' cats' 101 and 102: at home in the
// quarters, and aboard on a run; out on a world it is a copy of its own, 105)
export const OWN_NO = { home: 103, aboard: 104, out: 105 };
// (the game, now: the station's pets and the ships' cats (never found: foundPick's `taken`, set as they load: src/main.js),
// and whether your own pet is out on a world with you just now (its copy aboard then not drawn: src/explore.js))
export const NOW = { out: false, taken: [] };
// (the rigs: a pet waiting whatever the dice say: 'dog', 'cat', or a model's id)
export function forcedPick(q, taken = []) {
  if (PET[q]) return { id: q, kind: PET[q].kind, name: PET[q].name };
  const L = PETS.filter((p) => p.kind === q && !taken.includes(p.id)); if (!L.length) return null;
  const p = L[0]; return { id: p.id, kind: p.kind, name: p.name };
}
