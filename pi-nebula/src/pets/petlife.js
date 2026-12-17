// THE STATION'S PETS: who lives aboard, where, and what they do with their day (src/pets/pets.js makes it happen, as
// src/life.js and src/people.js do for the people). Pure data and rules, no three.js: tested headless.
// The game's maker, 2026-11-19, of the station's announcements ("Would the owner of a small grey cat please collect it
// from the galley. Again."): "I guess we need to get cats now"; 2026-12-15: "I would like to try adding the cats and dogs
// that we made into the game."
//
// WHO: PETS_ON of his 24 cats and dogs at once (one number: six; a phone carries them, src/pets/pets.js), always the
// small grey cat in the galley, the others drawn from the rest by the save's seed (each crew member's station has "its"
// pets, the same every time), about half cats and half dogs, each with a home that suits it (HOMES).
// WHERE: only in ROAM, the rooms with air that the station's people walk (the hallways, the corridors, the terminal with
// its galley); never in your quarters, the airlock, the lift, a hangar (ships move there), Cargo, the control room, the
// arena, the smelter or the medical centre. Ways between ROAM rooms go only through ROAM rooms and the hatches between
// them (PASS). Every place a pet stands is also a place where the walls let a person stand (pets.js: walls.free).
// WHAT: ordinary cat and dog life from the clips the rigs have: lying down and sleeping (Sleep, Curl), standing about
// (Idle, LookAround, Sniff, Scratch, Shake), a short wander round its home and back, now and then a walk to another of
// the ROAM rooms and home again later (LIFE). A cat sleeps more and keeps out of the way; a dog is up more, and may trot.
// The player near: a dog looks up, or gets up and comes a few steps; a cat looks, and may move off (MEET).
// Never two in step: src/pets/driver.js (the Dino Lab's, copied unchanged) gives each its own clip start and pace.

import { PETS, PET, GALLEY_CAT } from './kinds.js';

// how many pets live on the station at once (the save's seed picks which); a phone carries six (pets-1: measured)
export const PETS_ON = 6;

// THE ROOMS A PET MAY BE IN (station.json room ids): the station's hallways, corridors and the terminal (with its galley)
export const ROAM = ['qc', 'c1', 'loop', 'terminal', 'c2', 'junction', 'spine-n', 'spine-s'];
// and the hatches it may pass through between them (each joins two ROAM rooms)
export const PASS = ['hatch-1', 'hatch-loop-w', 'hatch-loop-e', 'hatch-jw', 'hatch-jn', 'hatch-js'];
// (never: the rooms below, named here so a test can say so plainly)
export const NEVER = ['quarters', 'door-q', 'airlock', 'lift', 'door-lift', 'hangar', 'hangar-miner', 'hangar-medic', 'stub-miner', 'stub-explorer', 'stub-medic',
  'store', 'tower', 'arena', 'door-arena', 'smelter-hall', 'smelter-lobby', 'smelter-store', 'smelter-control', 'medical', 'med-ward', 'med-scanner', 'med-pharmacy', 'med-lab', 'med-booth', 'med-equip',
  'ship-miner', 'ship-explorer', 'ship-medic', 'skin-n', 'skin-s'];
export const roamable = (roomId) => ROAM.includes(roomId) || PASS.includes(roomId);

// THE HOMES: where a pet lives, by the station file's own names (src/spots.js: a named place, or a point in a room's box
// by fractions across it), with how far round it it rests and wanders (m), and who it suits (cat, dog or either). The
// galley is the small grey cat's alone.
export const HOMES = [
  // (the galley: the floor past the end of its serving counter, toward the terminal's windows: the cook's side and the
  // counter's front are the people's)
  { id: 'galley', at: { place: 'galley', toward: { room: 'terminal', at: [0.9, 1] }, out: 3.4 }, r: 1.3, suits: 'galley' },   // (kept small: in front of the counter is where people queue)
  { id: 'windows', at: { room: 'terminal', at: [0.3, 0.82] }, r: 2.6, suits: 'any' },
  { id: 'dockside', at: { room: 'terminal', at: [0.16, 0.5] }, r: 2.2, suits: 'dog' },
  { id: 'qc', at: { room: 'qc', at: [0.5, 0.45] }, r: 1.8, suits: 'cat' },
  { id: 'corridor', at: { room: 'c1', at: [0.5, 0.35] }, r: 2.2, suits: 'any' },
  { id: 'loop', at: { room: 'loop', at: [0.5, 0.5] }, r: 2.4, suits: 'cat' },
  { id: 'spine-n', at: { room: 'spine-n', at: [0.5, 0.3] }, r: 2.6, suits: 'dog' },
  { id: 'spine-s', at: { room: 'spine-s', at: [0.5, 0.62] }, r: 2.6, suits: 'any' },
];

// A DAY, by kind: how long each thing lasts (s, [least, most]) and how likely it is picked next (weights). rest: lie
// down and sleep or curl up; stand: stand about (the idle round of clips); wander: a few steps round its home, then stand
// or rest there; visit: walk to another ROAM room, stay a while, then home. trot: the share of a dog's longer walks
// taken at a trot. pace: how many times its rig's own Walk speed it walks (the clip played that much faster or slower,
// so its feet keep to the floor); trotPace the same of its Run.
// PETS 3 (the game's maker, 2026-12-16: "Yes: the long steps, for the dogs and the cats"): every pet's Walk and Run are now
// the long steps (PETS ANIM 1's WalkLong and TrotLong: a real animal's stride for its size, λ/h = 2.3 Fr^0.3, at Fr 0.25
// and Fr 1), so a dog walks and trots at its own clips' speeds (pace 1: a Boston Terrier 0.87 m/s walking, 1.62 trotting;
// a Rottweiler 1.00 and 1.99; a Chihuahua 0.54 and 1.06). A cat still strolls as if it owns the place: its long-stepped
// walk played at three quarters of its pace (0.46 m/s: its real steps, taken unhurried). On PETS 2 the short steps were
// played half as fast again (a cat 0.22 m/s, a dog 0.15 to 0.45).
export const LIFE = {
  cat: { rest: [60, 160], stand: [10, 28], stay: [40, 100], pick: { rest: 0.5, stand: 0.28, wander: 0.16, visit: 0.06, dash: 0.035 }, trot: 0, pace: 0.75, trotPace: 1.0, far: 3.2 },
  dog: { rest: [25, 75], stand: [10, 30], stay: [30, 80], pick: { rest: 0.3, stand: 0.34, wander: 0.24, visit: 0.12 }, trot: 0.3, pace: 1.0, trotPace: 1.0, far: 3.6 },
};
// MEETING THE PLAYER: a dog within `dog` m looks up (lying, its head turns; `up` of the time it gets up), and standing
// it comes to `come` m from the player (by a way no longer than `comeMost` m), stands looking up a while (`stay` s) and
// goes back to what it was doing; a cat within `cat` m looks, and `away` of the time it gets up and moves off to a spot
// at least `awayFar` m from the player. Neither again for `again` s. Anyone (the player or one of the people) coming
// within `yield` m of a pet, walking toward it, sees it step out of their way (`yieldLying` m for one lying down: it
// takes a moment to get up).
export const MEET = { dog: 5, up: 0.6, come: 1.15, comeMost: 7, stay: [5, 10], cat: 3.2, away: 0.4, awayFar: 3, again: 40, look: 4.5, yield: 1.4, yieldLying: 3.0 };

// (the switch, on or off, and the station's own seed: src/petswitch.js, so with the pets off nothing in src/pets/ is fetched)
export { petsWanted, PETS_KEY, stationSeed } from '../petswitch.js';

// a small seeded random stream (the same pets for the same seed)
export function seeded(seed) { let s = ((seed >>> 0) ^ 0x9e3779b9) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// a whole number from a save's seed (a crew member's id, or any text)
export function seedOf(x) { if (typeof x === 'number') return x >>> 0; let h = 2166136261; const s = String(x || 'station'); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// WHICH PETS, AND WHERE THEY LIVE: n of them (the small grey cat in the galley first), the others by the seed: about half
// dogs, never two of one model, each in a home that suits its kind, no two in one home. -> [{ no, id, kind, home }]
export function pickPets(seed, n = PETS_ON) {
  const rnd = seeded(seedOf(seed));
  const out = [{ no: 1, id: GALLEY_CAT, kind: 'cat', home: 'galley' }];
  if (n <= 1) return out.slice(0, n);
  const rest = PETS.filter((p) => p.id !== GALLEY_CAT), cats = rest.filter((p) => p.kind === 'cat'), dogs = rest.filter((p) => p.kind === 'dog');
  const draw = (L) => L.splice(Math.floor(rnd() * L.length), 1)[0];
  const others = n - 1, nDogs = Math.min(dogs.length, Math.round(others / 2 + (rnd() < 0.5 ? 0 : 0.5) - 0.25)), want = [];
  for (let i = 0; i < nDogs; i++) want.push(draw(dogs));
  while (want.length < others && cats.length) want.push(draw(cats));
  while (want.length < others && dogs.length) want.push(draw(dogs));
  const free = HOMES.filter((h) => h.suits !== 'galley').map((h) => h.id);
  for (const p of want) {
    const fits = free.filter((id) => { const s = HOMES.find((h) => h.id === id).suits; return s === 'any' || s === p.kind; });
    const L = fits.length ? fits : free; if (!L.length) break;
    const home = L[Math.floor(rnd() * L.length)]; free.splice(free.indexOf(home), 1);
    out.push({ no: out.length + 1, id: p.id, kind: p.kind, home });
  }
  return out;
}

// WHAT NEXT: the next thing a pet does with its day (by its kind's weights), and for how long. away: it is out visiting
// another room (then 'home' is likely once its stay is done)
export function nextAct(kind, rnd, { away = false } = {}) {
  const L = LIFE[kind] || LIFE.cat, len = (r) => r[0] + (r[1] - r[0]) * rnd();
  if (away && rnd() < 0.5) return { do: 'home', secs: 0 };
  let tot = 0; for (const k in L.pick) tot += L.pick[k];
  let x = rnd() * tot, pick = 'stand';
  for (const k in L.pick) { x -= L.pick[k]; if (x <= 0) { pick = k; break; } }
  if (away && pick === 'visit') pick = 'home';
  return { do: pick, secs: pick === 'rest' ? len(L.rest) : pick === 'stand' ? len(L.stand) : pick === 'visit' ? len(L.stay) : 0, trot: kind === 'dog' && rnd() < L.trot };
}

// a pet's own number for something (0..1), the same every load: its first pick at the start, and so on
export function hashPet(no, k) { let h = Math.imul(no * 2654435761 ^ k * 40503, 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// HOW FAST: the speed it walks (or trots) on the floor, m/s: its rig's own clip speed at its drawn size, times its pace
// (clips: models.js's; s: metres a unit)
export function paceOf(kind, clips, s, trot = false) {
  const L = LIFE[kind] || LIFE.cat, c = clips[trot ? 'Run' : 'Walk'];
  return c && c[1] ? c[1] * s * (trot ? L.trotPace : L.pace) : 0.3;
}
// GOING SOMEWHERE (PETS 2; the game's maker, 2026-12-15: "most dogs like to move fast with purpose. Cats do tend to stroll
// around like the own the place though, although sometimes they like to spaz out and run like they are being chased by a
// demon"). A dog going further than `longWay` m goes at a brisk trot (its Run clip: since PETS 3 the long-stepped trot,
// played at `trot` times its own speed), easing to its walk for the last `easeLast` m. A short shuffle is a walk. A cat
// strolls (paceOf), and now and then (its day's `dash` pick, never two cats at once, never with the player beside it)
// tears off to somewhere `dashTo` m off in its rooms, then stands about as if nothing happened: bounding along the
// straight stretches (BOUND, below), between them at its trot played `dash` times its own speed. The gaits go up in turn:
// the walk, the trot, the dash, the bound (a cat 0.46, 1.20, 1.38 and 2.32 m/s; a Boston Terrier 0.87, 1.62 and a bound
// of 2.33). (PETS 2 set the trot by the shoulder's height, sqrt(g h), when the short-stepped clips had to be sped up to
// look purposeful; `shoulder` is kept in the call.)
export const GOING = { longWay: 1.5, trot: 1.0, easeLast: 1.2, dash: 1.15, dashTo: [3.5, 7] };
export function briskOf(shoulder, clips, s) {
  const run = clips.Run && clips.Run[1] ? clips.Run[1] * s : 0.6;
  return run * GOING.trot;
}
// THE SPEED HANDED TO THE DRIVER (PETS 2): the driver (driver.js, the Dino Lab's) stands an animal slower than its STILL,
// a dinosaur's 0.15 m/s; a Chihuahua's or a Dachshund's whole walk is about that slow, so on PETS 1 it slid along in Idle.
// A pet walks from a third of its own walking pace, and is handed to the driver at no less than STILL (the Walk clip's
// pace then differs from the ground's by a hair at most).
export function driveV(kind, clips, s, ground, STILL) {
  const still = Math.min(STILL, 0.3 * paceOf(kind, clips, s));
  return ground < still ? 0 : Math.max(ground, STILL);
}
export function dashOf(clips, s) { const run = clips.Run && clips.Run[1] ? clips.Run[1] * s : 0.5; return run * GOING.dash; }
// BOUNDING (PETS ANIM 1; the game's maker, 2026-12-15: "if we don't have a "bounding" type running animation for cats and
// dogs ... then we should work on that. I feel like I see playful dogs bounding all the time"). Each rig has a Bound clip
// (a bounding gallop: both hind feet push off nearly together, the back opens long, a moment in the air, the front feet land
// one after the other; its stride and pace from a real animal its size), played at its own speed over the floor
// (boundOf, times `pace`), so its feet keep to the floor. A cat's dash is a bound wherever its way runs straight. A dog
// going further than `longWay` m now and then (`dog` of such walks: seldom, its brisk trot stays its usual way) bounds too.
// Either bounds only along a clear straight stretch: it starts with at least `clear` m (a cat `catClear`) of straight way
// ahead (no turn sharper than `turn` rad) and of way left, and drops back to its trot (a cat to its old dash at a run) once
// less than `ease` m of either is left. `fade` s from the trot into the bound and back.
export const BOUND = { pace: 1.0, dog: 0.15, longWay: 4, clear: 2.5, catClear: 1.4, turn: 0.45, ease: 0.9, fade: 0.25 };
export function boundOf(clips, s) { return clips && clips.Bound && clips.Bound[1] ? clips.Bound[1] * s * BOUND.pace : 0; }
// chosen to bound, as a walk starts: a cat's every dash; a dog's long walk (not out of someone's way, not coming to meet
// the player) by its roll of the dice (0..1)
export function wantsBound(kind, why, left, roll) { return kind === 'cat' ? why === 'dash' : (left >= BOUND.longWay && why !== 'yield' && why !== 'meet' && roll < BOUND.dog); }
// bounding now? (straight: m of straight way ahead; left: m of way left; was: bounding a moment ago)
export function boundsNow(kind, chosen, straight, left, was = false) {
  if (!chosen) return false;
  const need = was ? BOUND.ease : kind === 'cat' ? BOUND.catClear : BOUND.clear;
  return straight >= need && left >= need;
}
// how much of the way ahead runs straight (m): from p (x, z) through the points way[i..], until a turn sharper than BOUND.turn
export function straightAhead(p, way, i) {
  let d = 0, px = p.x, pz = p.z, hx = null, hz = null;
  for (let k = i; k < way.length; k++) {
    const dx = way[k].x - px, dz = way[k].z - pz, L = Math.hypot(dx, dz); if (L < 1e-6) continue;
    if (hx !== null && Math.acos(Math.max(-1, Math.min(1, (dx * hx + dz * hz) / L))) > BOUND.turn) break;
    d += L; hx = dx / L; hz = dz / L; px = way[k].x; pz = way[k].z;
  }
  return d;
}

// THE PETS' OWN ROUND OF CLIPS standing about (the Dino Lab driver's moods, plus this one: added to its tables by
// pets.js, the driver's file unchanged): mostly standing and looking about, a sniff, a scratch, a shake; never eating
// from nothing or rubbing on air
export const PET_MOOD = { Idle: [4, 1, 2.5], LookAround: [2.5, 1, 1], Sniff: [1.1, 1, 2], Scratch: [0.6, 1, 1], Shake: [0.45, 1, 1] };
export { PETS, PET };

// PETTING (PETS 3; the game's maker, 2026-12-15, chose: "A "Pet" button when you stand next to one: a dog leans against
// your legs and rubs (a clip it already has), a cat lets you once and walks off", and: "I feel like we should have an
// animations for small dogs where they rear up and put their front legs up on you"). Standing within `reach` m of a pet
// free to be petted (on the same floor), the game's own prompt offers "Pet" (E, or a tap). Pressed once:
//   a small dog that has PawsUp comes round to the player's nearer leg, rears up with its front paws on it, holds there
//     `hold` s (its own number in that range), and gets down;
//   a bigger dog comes to the player's side and leans against their legs, rubbing (RubLeft or RubRight, the side toward
//     them, once through);
//   a cat comes to the nearer leg, rubs along it once, and walks off at least `catOff` m; that cat is not offered again
//     for `catAgain` s.
// Not offered: a pet lying down or getting up (asleep, resting), one getting out of someone's way, one dashing or
// bounding, one being petted, a cat that was petted less than `catAgain` s ago. Walking away cancels it from any point:
// the player `moved` m from where they pressed it or walking off at `going` m/s, or `leave` m from the pet (a dog up on
// its hind legs gets down first, before their legs swing into it).
// No numbers, no rewards, no meter. The game fits the pet to the player's drawn legs (pets.js petSpots): each leg is
// taken as round, `shin` m thick from its middle at the shin, filling out to `thigh` at the hip, and no part of the pet in
// any pose it takes while petted comes inside one. The Pets Lab, with no such fit, stands its crew member's feet `legs` m
// either side of their middle and a rubbing pet's flank `rubGap` m off them. `comeMost`: a pet comes no further than this
// to be petted (m of way).
export const PETTING = { reach: 1.6, leave: 2.6, moved: 0.25, going: 0.8, hold: [2.5, 4], catAgain: 150, catOff: 2.2, legs: 0.1, shin: 0.06, thigh: 0.09, rubGap: 0.02, comeMost: 4 };
// which petting a pet gets (kind: 'cat' | 'dog'; paws: it has the PawsUp clips)
export const petHow = (kind, paws) => (kind === 'cat' ? 'cat' : paws ? 'paws' : 'rub');
// is it offered now? s: { kind, act (what it is doing: 'rest' | 'stand' | 'walk' | 'meet' | 'pet' ...), why (a walk's
// reason: 'yield' | 'dash' | 'away' ...), lying (lying down or getting up), bounding, petting, catUntil (s), now (s),
// dist (m across the floor), dy (m up or down) }
export function petOffered(s) {
  if (s.dist > PETTING.reach || Math.abs(s.dy || 0) > 0.6) return false;
  if (s.lying || s.act === 'rest' || s.petting || s.bounding) return false;
  if (s.act === 'walk' && (s.why === 'yield' || s.why === 'dash')) return false;
  if (s.kind === 'cat' && (s.catUntil || 0) > s.now) return false;
  return true;
}
