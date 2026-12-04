// THE EROSION LAB'S SETTINGS: every slider's starting value, and the ready-made starts (each only what it changes from
// these). Sizes in metres, angles in degrees.
export const DEFAULTS = {
  res: 1024, world: 8000, height: 700,
  shapes: { on: true, seed: 7, scale: 3000, rough: 0.5, detail: 1, ridge: 0.25, warp: 0.5, plateau: 0.95, levels: 1, high: 0.05, steep: 0.5, bumps: 10, bumpSize: 120, island: false, coast: 0.8 },
  rock: { on: true, band: 18, contrast: 0.8, hardShare: 0.45, wobble: 6, wobbleSize: 900, dip: 0, dipDir: 30, cap: 0.8, capHard: 25, capOn: true, joints: 0.3, jointSize: 40,
    hardColour: '#c4703f', softColour: '#b0472a', stripeColour: '#8a3a27', capColour: '#bdae8f' },
  rivers: { on: true, start: 64, time: 4, ramp: 1, m: 0.45, n: 1.3, spread: 10, deposit: 0.6, sedSoft: 3, cfl: 1, refill: 24 },
  rain: { on: true, drops: 4, life: 300, inertia: 0.1, capacity: 8, erode: 0.3, deposit: 0.3, evap: 0.01, brush: 1 },
  weather: { on: true, rounds: 8, settle: 10, wearOn: true, wear: 0.6, fin: 60, frostOn: true, frost: 0.5, frostHigh: 0.6, billowOn: true, billow: 3, billowSize: 60 },
  crumble: { on: true, iters: 60, hard: 82, soft: 42, scree: 34, boulders: true, density: 0.5, size: 10, most: 60000 },
  lakes: { on: true, depth: 1.5, smallest: 0.0003, sea: 0 },
  colour: { on: true, green: 0.9, screeAmt: 0.8, flatPale: 0.8, noise: 0.6, wetLo: 7, siltGreen: 0.5, floorDark: 0.6, faceBands: 1, scree: '#c08050', soil: '#b89060', grass: '#5f7d3c', plain: '#a89880' },
  view: { mode: 0, sunAz: 150, sunEl: 40, exag: 1, strata: true },
};

// (found by looking at the lab's pictures beside the reference pictures, rigs/erosion-1 in the notes)
export const PRESETS = [
  { id: 'red-canyons', name: 'Red canyons', note: 'Branching canyons cut into a plateau under a pale hard cap: red walls combed into spurs and gullies, flat floors.',
    set: { height: 1000, shapes: { seed: 42 }, rock: { capHard: 12, stripeColour: '#9c4129', capColour: '#a99b7f' }, rivers: { time: 5 }, lakes: { on: false },
      weather: { wear: 0.35, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#8c6c48', grass: '#4c6833', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.75, siltGreen: 0.55, faceBands: 0.4 }, view: { sunEl: 30 } } },
  { id: 'layered-wall', name: 'Layered wall', note: 'A smaller piece of land (2 km) in thin hard and soft bands under a thick cap: a tall wall fluted into columns along the cracks, pink and red bands stepping down below it, a bumpy pale top.',
    set: { world: 2000, height: 260,
      shapes: { scale: 1200, high: -0.05, plateau: 0.95, steep: 0.7, bumps: 6, bumpSize: 35, ridge: 0.1, warp: 0.7 },
      rock: { band: 4, contrast: 1.4, hardShare: 0.55, wobble: 1.5, wobbleSize: 500, cap: 0.85, capHard: 20, joints: 0.7, jointSize: 10,
        hardColour: '#d2b68f', softColour: '#c99282', stripeColour: '#b65a48', capColour: '#cdb68f' },
      rivers: { time: 0.2 }, rain: { drops: 4, life: 200 }, crumble: { iters: 300, hard: 88, soft: 32, scree: 33, density: 0.9, size: 5 },
      weather: { wear: 0.6, fin: 14, frost: 0.6, frostHigh: 0.6, billow: 2.5, billowSize: 14 },
      colour: { green: 0.15, flatPale: 0.8, soil: '#c2a27a', scree: '#c49a74', floorDark: 0.3, siltGreen: 0.2, faceBands: 1 }, view: { sunEl: 35 } } },
  { id: 'badlands', name: 'Badlands', note: 'Softer rock and a thin cap on rolling high ground: gullies down every slope, sharp red spurs between them.',
    set: { height: 800, shapes: { plateau: 0.6, high: 0.1 }, rock: { capHard: 6, stripeColour: '#9c4129', capColour: '#a99b7f' }, rivers: { time: 6, n: 1, m: 0.5 }, lakes: { on: false },
      weather: { wear: 0.4, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#8c6c48', grass: '#4c6833', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.75, siltGreen: 0.55, faceBands: 0.5 }, view: { sunEl: 30 } } },
];

// a deep copy of the defaults with a start's changes laid over
export function settingsFor(id) {
  const S = JSON.parse(JSON.stringify(DEFAULTS));
  const p = PRESETS.find((q) => q.id === id);
  if (p) merge(S, p.set);
  return S;
}
export function merge(dst, src) {
  for (const k in src) {
    if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
    else dst[k] = src[k];
  }
  return dst;
}
