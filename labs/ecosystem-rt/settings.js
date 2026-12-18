// EVERY SETTING OF A RUN, in one object, with the words the lab shows for each. A run is fully described by its seed
// and these settings (and the cost table, costs.js): the batch runner changes them by path ("world.plants=1.2").
//   CONTROLS: [path, label, min, max, step, description, format, needs a new run]
import { SPECIES, SPREAD } from './species.js?v=21';

export const DEFAULTS = {
  seed: 1,
  // (the real-time lab's clocks: a day of `dayMin` real minutes, a year of `dpy` days; world.js)
  clock: { dayMin: 30, dpy: 4 },
  // (the real-time lab: `scale` is how rich the plants are, as a share of the old lab's full land: set so the island's plants
  // feed about the game's maker's families; the island is its real size, so the land never shrinks (smallLand 0))
  // (land: which land file of the island to run on, from labs/ecosystem-rt/lands/, or 'lab' for the lab's own land)
  // (THE HAPPY WORLD, round one's defaults: plenty of plants and no dry season; the ladder turns the seasons up later)
  world: { land: 'dino-island-seed7', scale: 0.3, smallLand: 0, w: 160, h: 100, river: true, fords: 2, lakes: 6, ponds: 16, plants: 1, growth: 1, waterBoost: 1, seasons: 0, dryGrowth: 0.3, rainMove: 0.5, forest: 0.5, bankDiff: 1, tall: false },
  // which species a run starts with, and how many of each on the standard map (a bigger map starts with more)
  // (the real-time lab: n 0 is a family of each by the family rule (costs.js familyOf, by adult weight); a number set here comes first)
  // (round twelve: a kind may carry its own usual family, `family` in species.js: the giant turtle, a plant and jellyfish eater
  // as heavy as the shark, would otherwise be given the hunters' small family by the weight rule)
  species: Object.fromEntries(SPECIES.map((s) => [s.id, { on: !!s.on, n: s.family || 0 }])),
  genetics: { spread: SPREAD, mutation: 0.03, lookMutation: 1.5, splitDistance: 0.06, minGroup: 12 },
  // the known steadiers, each a switch or a slider (the plants and the seasons are with the land, above)
  balance: { refuges: true, fullRest: true, herds: true, scent: true, wetFood: true, crossing: 0.02 },
  // changes to the cost table (costs.js): { key: value }
  costs: {},
};
const pct = (v) => Math.round(v * 100) + '%', x2 = (v) => (+v).toFixed(2), x1 = (v) => (+v).toFixed(1), int = (v) => String(Math.round(v));
export const CONTROLS = {
  clock: { label: 'Clocks', items: [
    ['clock.dayMin', 'A day lasts', 20, 40, 1, 'DAY clock. Real minutes in a day of the run (the game\'s maker: "Days cycles should be like 20-40 minutes"). Hunger, thirst, tiredness, plants growing back, rot and scent all run on it: at 30 minutes, 48 times faster than real. What you see (walking, running, a strike, a bite, a drink) stays at real speed whatever this is.', (v) => v + ' min', true],
    ['clock.dpy', 'Days in a year', 2, 20, 1, 'LIFE clock. Days in a year (his choice: "4 days (2 hours), between the two"): a wet half and a dry half. Growing up, lifespans, breeding once a year, carrying and hatching eggs, mending bones and sickness all count in these years.', (v) => v + ' days', true],
  ] },
  balance: { label: 'Keeping a balance', items: [
    ['balance.refuges', 'Refuges', 'toggle', null, null, 'Thick forest hides animals and slows big hunters, so the hunted always have somewhere a hunter does badly. Off: nowhere is safer than anywhere else.'],
    ['balance.fullRest', 'Full hunters rest', 'toggle', null, null, 'A hunter that has eaten well stops hunting until it is hungry again. Off: it kills whenever it gets the chance.'],
    ['balance.herds', 'Herds and packs', 'toggle', null, null, 'Animals with the herd instinct keep together, run when a herd mate runs, and stand by one that is attacked; hunters with it hunt as a pack and share the kill. Off: every animal for itself.'],
    ['balance.scent', 'Scent trails', 'toggle', null, null, 'Every animal leaves a trail of scent that fades within a day. A hungry hunter with a good nose picks up a plant eater\'s trail and follows it to the fresher end; a plant eater with a good nose grows wary on a hunter\'s trail. Off: hunters only smell the fouled ground where herds have stayed for days. (Colours: scent in the top strip shows the trails.)'],
    ['balance.wetFood', 'Water from food', 'toggle', null, null, 'Fresh leaves are mostly water and meat is two thirds water, so an animal on lush plants or a fresh kill drinks far less often. In the dry season the low plants are parched and the grazers are tied to the water again; leaf eaters and hunters less so. Off: all water comes from drinking, whatever the food.'],
    ['balance.crossing', 'Wanderers cross the river', 0, 1, 0.05, 'How many of the young animals that leave home to find their own ground cross the river at a ford. None: the two banks never mix.', pct],
  ] },
  genetics: { label: 'Genes', items: [
    ['genetics.mutation', 'Random change', 0, 0.08, 0.005, 'How big the small random change is in each gene of a newborn, on top of the mix of its parents. Bigger: groups drift apart faster, and good and bad surprises come more often.', (v) => (+v).toFixed(3)],
    ['genetics.lookMutation', 'Looks change faster', 1, 4, 0.1, 'How many times bigger the random change is in the looks (proportions, skin colour, pattern) than in the working traits. Looks cost nothing, so they are free to wander: they are what shows two groups drifting apart.', (v) => (+v).toFixed(1) + '×'],
    ['genetics.splitDistance', 'Gene gap for a new species', 0.03, 0.3, 0.005, 'How far apart two groups\' average genes must be (the typical gap across all 36 genes) before the lab counts them as two species that no longer breed together. Smaller: new species sooner. The groups must also be two clear clumps of at least a dozen animals each, and something must keep them apart: the river, distance, or one of them going over to the night.', (v) => (+v).toFixed(3)],
    ['genetics.spread', 'Starting spread', 0, 0.1, 0.005, 'How different the animals of a species are from one another when a run starts.', (v) => (+v).toFixed(3), true],
  ] },
  world: { label: 'The land', items: [
    ['world.land', 'Land', [['dino-island-seed7', 'Dinosaur island'], ['island-cliffs-seed7', 'Island cliffs'], ['lab', 'The lab\'s own land']], null, null, 'The real-time lab. Dinosaur island: the dinosaur island itself, baked from the Erosion Lab (seed 7: 4 km across with the sea round it, cliffs, rivers, ponds, springs and two sandy beaches). Island cliffs: the first bake, the same island with fewer waters. The lab\'s own land: the Ecosystem Lab\'s flat map with its river, 3.2 by 2 km. On the island the sea cannot be walked or drunk, ground too steep for a body cannot be walked, slopes slow and cost, and animals drink at rivers and ponds.', null, true],
    ['world.scale', 'Plants', 0.002, 1, 0.001, 'The real-time lab: how rich the plants are, as a share of the old Ecosystem Lab\'s full land (which fed about 2,300 animals). The plants hold less and grow back slower by its square root. The happy world: 30%, so the plant eaters\' families never go short. How many of each a run starts with is in the Species window.', (v) => (v * 100).toFixed(1) + '%', true],
    ['world.smallLand', 'A smaller land for a handful', 'toggle', null, null, 'Round eight. On land for fewer than a quarter of the animals, the land itself is smaller, so the animals are as crowded as at a quarter: a handful (8%) lives on land about 57% as wide and as tall, with as many animals to the square mile as a quarter has, so they meet their prey and their mates. Off: the same land as the full size, with the plants thinner. Not with Island time, where the land stays the island\'s size.', null, true],
    ['world.plants', 'Plants', 0.3, 3, 0.05, 'How much the land can grow. This is the limit on everything: plant eaters can only grow as far as the plants feed them, and hunters only as far as the plant eaters do.', pct],
    ['world.growth', 'Regrowth', 0.3, 3, 0.05, 'How fast eaten plants grow back.', pct],
    ['world.waterBoost', 'Greener by water', 0, 2, 0.05, 'How much faster plants grow near the river, lakes and ponds.', pct],
    ['world.seasons', 'Seasons', 0, 1, 0.05, 'How different the wet season and the dry season are. None: the same all year. Full: in the dry season plants grow at the "Dry season growth" rate and the ponds dry up.', pct],
    ['world.dryGrowth', 'Dry season growth', 0.05, 1, 0.05, 'How fast plants grow in the depth of the dry season, as a share of the wet season.', pct],
    ['world.rainMove', 'The rains move', 0, 1, 0.05, 'How much the rains travel: the north of the map turns green first and dries first, so animals that follow the food move with the seasons instead of stripping one place bare.', pct],
    ['world.fords', 'River crossings', [0, 1, 2, 4], null, null, 'Shallow places where animals can wade across the river. None: the two banks never meet, and the groups on them drift apart fastest.', null, true],
    ['world.lakes', 'Lakes', [0, 2, 6, 10], null, null, 'Lakes that hold water all year, shared between the two banks.', null, true],
    ['world.ponds', 'Ponds', [0, 8, 16, 32], null, null, 'Small ponds away from the river. They dry up in the dry season.', null, true],
    ['world.forest', 'Forest', 0, 1, 0.05, 'How much of the land is forest (high leaves, and cover to hide in). The east bank has more.', pct, true],
    ['world.bankDiff', 'Banks differ', 0, 2, 0.1, 'How different the two banks are: open plain to the west, forest to the east. Different land pushes the groups on each bank to change in different ways.', x1, true],
    ['world.w', 'Map size', [96, 160, 224], null, null, 'How wide the map is, in cells (it is five-eighths as tall). A bigger map holds more animals and runs slower.', null, true],
  ] },
};
export const fmt = { pct, x2, x1, int };
export const clone = (o) => JSON.parse(JSON.stringify(o));
export function merge(base, over) {
  for (const k in over || {}) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') merge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}
export const getPath = (o, path) => path.split('.').reduce((a, p) => (a == null ? a : a[p]), o);
export function setPath(o, path, v) { const ps = path.split('.'), last = ps.pop(); let a = o; for (const p of ps) { if (a[p] == null || typeof a[p] !== 'object') a[p] = {}; a = a[p]; } a[last] = v; }
// (the settings of a run: the defaults with the changes laid over them; the map is five-eighths as tall as wide, or
// the other way up for an upright phone)
export function settingsWith(over) { const S = merge(clone(DEFAULTS), over); S.world.h = S.world.tall ? Math.round(S.world.w / 0.625) : Math.round(S.world.w * 0.625); return S; }
