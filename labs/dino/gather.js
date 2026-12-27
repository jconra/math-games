// WHAT CAN BE GATHERED ON THE ISLAND, AND HOW IT COMES BACK (Mathozoic Island, slice 2): the rules, in plain JavaScript with no three.js
// (tests/gather.test.mjs). felled.js draws a felled tree, its stump and the young one that grows in its place; island.js has the calls a
// page makes; README.md says them.
//
// The game's maker: "I think trees should slowly grow."
//
// THE ONE PLACE FOR HOW LONG THINGS TAKE, in days of the island (one is 30 minutes of play). Stand-ins, to be changed here:
//   stump   how long a stump stands before anything shows
//   grown   a tree felled is a tree again, as big as the old one and giving wood, this long after it went down
//   berries a bush picked bare is full of ripe berries again this long after
// (a boulder that is split is gone for good)
// grown, and the stump with it: the game's maker, of how long a felled tree takes to grow back (2026-12-25): "B: quicker: about 1 hour of play" (it was 8
// days, about 4 hours, with the stump standing half a day: the same growth, four times as fast). berries is still a stand-in
// (slice 4) stone, stick, vine: one picked up off the ground lies there again this long after. The game's maker (2026-12-26): "B: sticks and vines come back after a few days, stones
// never do". How many "a few" are is a stand-in: 3 (an hour and a half of play). One comes back where it lay, once nobody is near enough to see it come (loosework.js), and not where a
// fence or a building stands by then (lying.js)
export const DAYS = { stump: 0.125, grown: 2, berries: 1, stone: Infinity, stick: 3, vine: 3 };

// WHICH TREES GIVE WOOD: those with one trunk of real wood. A clump of bamboo, a banana, a tree fern and a horsetail are stems and leaves:
// they stand in a walker's way and cannot be felled.
export const WOOD = ['fig', 'crown', 'tall', 'tallDark', 'tallIvy', 'palm', 'palmTall'];
export const givesWood = (kind) => WOOD.includes(kind);

// NAMES THAT NEVER CHANGE: a tree's is its number in the land file, 't' and a number, so it is the same on every load, at every quality and
// whatever clearing is cut. (jungle.js numbers a tree fern that is not the land file's own under -1: 'u' and a number.)
export const bushId = (n) => 'b' + n;          // (a berry bush's number: jungle.js BERRY)
export const rockId = (n) => 'r' + n;          // (a boulder's: its number in the land file)
const LOOSE = { stone: 's', stick: 'k', vine: 'v' }; export const looseId = (kind, n) => LOOSE[kind] + n;          // (what lies loose on the ground: loose.js)
export const looseKind = (id) => Object.keys(LOOSE).find((k) => numberOf(id, LOOSE[k]) >= 0) || null;          // ('stone' for 's12', null for any other's name)
export const treeId = (n) => (n >= 0 ? 't' + n : n < -1 ? 'u' + (-2 - n) : null);
export const numberOf = (id, letter = 't') => (typeof id === 'string' && id[0] === letter && /^\d+$/.test(id.slice(1)) ? +id.slice(1) : -1);

// HOW BIG A TREE IS THAT WENT DOWN `age` DAYS AGO: its growth, 0 (nothing but the stump) to 1 (grown): the Flora Library's own number for a
// plant's age, so it goes through the sizes and shapes that kind has as it grows. It starts as a shoot lower than the stump and inside it
// (SHOOT), so it is first seen coming up out of the stump's top.
export const SHOOT = 0.05;
export const growthAt = (age) => (age < DAYS.stump ? 0 : Math.min(1, SHOOT + (1 - SHOOT) * (age - DAYS.stump) / (DAYS.grown - DAYS.stump)));
// THE STEPS IT IS DRAWN IN: a plant is grown anew at each of these ages, and between two it is that plant a little bigger every moment, so
// its height never steps; where each begins, and the growth it is grown at (the middle of its stretch)
export const STEPS = [SHOOT, 0.07, 0.095, 0.13, 0.18, 0.24, 0.31, 0.39, 0.48, 0.58, 0.69, 0.82, 1];
export const stepOf = (g) => { let i = 0; while (i < STEPS.length - 2 && g >= STEPS[i + 1]) i++; return i; };
export const stepGrowth = (i) => (STEPS[i] + STEPS[i + 1]) / 2;
// THE STUMP: how far it has rotted down into the ground, 0..1 (hidden by the young tree by then), and how weathered its cut is
const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const stumpDown = (g) => ease(0.16, 0.45, g), stumpGrey = (age) => 1 - Math.exp(-age / 1.2);

// HOW BIG AND RIPE A PICKED BUSH'S NEW BERRIES ARE, `age` days after: none for a while, then green and small, swelling, red at the last
export const ripeAt = (age) => ease(0.3 * DAYS.berries, DAYS.berries, age);

// WHAT IS DOWN, SINCE WHEN. Its clock counts the island's own days while the island runs (tick), from 0 at each load, and what is kept for the
// next load is how long ago each thing was, so nothing hangs on what the clock said.
//   const S = makeStore({ land, saved })   S.tick(days)   S.fell(n)   S.age(n) (days, or -1: standing)   S.saved()
//   S.take(kind, n) a loose stone, stick or vine picked up   S.taken(kind, n) is it gone (how many days since, or -1: it lies there)
//   S.pick(n) a bush picked   S.picked(n) (days since, or -1)   S.laden(n) does it carry ripe berries   S.split(n) a boulder split   S.isSplit(n)
// `saved` from another land, or that is not this piece's, is left out (S.refused says why)
export const VERSION = 1;
export function makeStore({ land, saved = null } = {}) {
  let now = 0, refused = '';
  const trees = new Map(), bushes = new Map(), rocks = new Set(), loose = { stone: new Map(), stick: new Map(), vine: new Map() };
  const take = (list, map, most) => { if (Array.isArray(list)) for (let i = 0; i + 1 < list.length; i += 2) if (Number.isInteger(list[i]) && list[i] >= 0 && isFinite(list[i + 1]) && list[i + 1] >= 0 && list[i + 1] < most) map.set(list[i], -list[i + 1]); };
  if (saved) {
    if (saved.v !== VERSION) refused = 'another version'; else if (saved.land !== land) refused = 'another land';
    else { take(saved.trees, trees, DAYS.grown); take(saved.bushes, bushes, DAYS.berries); if (Array.isArray(saved.rocks)) for (const n of saved.rocks) if (Number.isInteger(n) && n >= 0) rocks.add(n); if (saved.loose && typeof saved.loose === 'object') for (const k in loose) take(saved.loose[k], loose[k], DAYS[k]); }
  }
  const ages = (map, most) => { const out = []; for (const [n, since] of map) if (now - since < most) out.push(n, Math.round((now - since) * 1000) / 1000); return out; };
  return {
    trees, refused, get now() { return now; }, tick(d) { if (d > 0 && isFinite(d)) now += d; },
    fell(n) { trees.set(n, now); }, age: (n) => (trees.has(n) ? now - trees.get(n) : -1), grown(n) { trees.delete(n); },
    bushes, pick(n) { bushes.set(n, now); }, picked: (n) => (bushes.has(n) ? now - bushes.get(n) : -1), laden: (n) => !(bushes.has(n) && now - bushes.get(n) < DAYS.berries), ripe(n) { bushes.delete(n); },
    rocks, split(n) { rocks.add(n); }, isSplit: (n) => rocks.has(n),
    loose, take(kind, n) { loose[kind].set(n, now); }, taken: (kind, n) => { const t = loose[kind].get(n); return t !== undefined && now - t < DAYS[kind] ? now - t : -1; },
    // (plain data, about 14 letters a tree: [number, days ago, number, days ago, ...]; the boulders split: [number, ...]; what was picked up off the
    // ground, by its kind, the same as the trees: left out while nothing has been, so an island nobody took from is saved as it always was)
    saved: () => ({ v: VERSION, land, trees: ages(trees, DAYS.grown), bushes: ages(bushes, DAYS.berries), rocks: [...rocks], ...(Object.values(loose).some((m) => m.size) ? { loose: Object.fromEntries(Object.keys(loose).map((k) => [k, ages(loose[k], DAYS[k])])) } : {}) }),
  };
}

// WHICH WATER IT IS: is the water at (x, z) fresh (a river, a lake, a waterhole) or the sea? By the land file's own squares: its rivers' and lakes'
// each have their water's level. A river is fresh right down to its mouth. `over` is the water's level there (island.js waterOver), `ground` the
// drawn ground's height. -> null (dry), or { fresh, kind: 'river' | 'lake' | 'sea', depth, level }
export function waterHere(L, over, ground, x, z) {
  const depth = over - ground; if (!(depth > 0)) return null;
  // (the nearest of the land's squares that holds water; beside a river the ground dips under the sea's level here and there, and what stands there
  // is the river's)
  const n = L.n, fx = (x + L.world / 2) / L.cell - 0.5, fz = (z + L.world / 2) / L.cell - 0.5, i = Math.round(fx), j = Math.round(fz); let best = Infinity, kind = 'sea';
  for (let r = 0; r <= 12 && best > (r - 0.5) * (r - 0.5) - 1e-9; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a += Math.abs(b) === r ? 1 : 2 * r || 1) {
    const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= n || q >= n) continue; const k = L.kind[q * n + p]; if (k !== 0 && k !== 5 && k !== 6) continue;
    const d = (p - fx) ** 2 + (q - fz) ** 2; if (d < best - 1e-9) { best = d; kind = k === 5 ? 'river' : k === 6 ? 'lake' : 'sea'; }
  }
  // (water that stands higher than the sea is not the sea's)
  if (kind === 'sea' && over > L.sea + 0.3) kind = 'river'; return { fresh: kind !== 'sea', kind, depth, level: over };
}
