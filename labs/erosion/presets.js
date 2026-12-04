// THE EROSION LAB'S SETTINGS: every slider's starting value, and the ready-made starts (each only what it changes from
// these). Sizes in metres, angles in degrees.
export const DEFAULTS = {
  res: 1024, world: 8000, height: 700,
  shapes: { on: true, seed: 7, scale: 3000, rough: 0.5, detail: 1, ridge: 0.25, warp: 0.5, plateau: 0.95, levels: 1, high: 0.05, steep: 0.5, bumps: 10, bumpSize: 120, outlets: 0, floor: 0.05, forms: false, formSize: 400, formCount: 0.5, formSpread: 0.6, formSpires: 0.3, formFloor: 0.08, island: false, coast: 0.8 },
  rock: { on: true, band: 18, contrast: 0.8, hardShare: 0.45, wobble: 6, wobbleSize: 900, dip: 0, dipDir: 30, cap: 0.8, capHard: 25, capOn: true, patch: 0, patchSize: 300, joints: 0.3, jointSize: 40,
    hardColour: '#c4703f', softColour: '#b0472a', stripeColour: '#8a3a27', capColour: '#bdae8f' },
  rivers: { on: true, start: 64, time: 4, ramp: 1, m: 0.45, n: 1.3, spread: 10, deposit: 0.6, sedSoft: 3, cfl: 1, refill: 24 },
  rain: { on: true, drops: 4, life: 300, inertia: 0.1, capacity: 8, erode: 0.3, deposit: 0.3, evap: 0.01, brush: 1, chutesOn: true, chuteSpacing: 40, chuteDepth: 25 },
  weather: { on: true, rounds: 8, settle: 10, wearOn: true, wear: 0.6, fin: 60, frostOn: true, frost: 0.5, frostHigh: 0.6, lower: 0, slotsOn: false, slots: 30, slotReach: 25, slotsEverywhere: false, slotsGone: 0.5, slotsBelow: 1,
    billowOn: true, billow: 3, billowSize: 60 },
  crumble: { on: true, iters: 60, hard: 82, soft: 42, scree: 34, creep: 0.02, boulders: true, density: 0.5, size: 10, most: 60000 },
  lakes: { on: true, depth: 1.5, smallest: 0.0003, sea: 0 },
  colour: { on: true, green: 0.9, screeAmt: 0.8, flatPale: 0.8, noise: 0.6, wetLo: 7, siltGreen: 0.5, floorDark: 0.6, faceBands: 1, clump: 25, bench: 0, topGreen: 0, blocks: 6, trees: true, treeDensity: 0.5, treeSize: 12, treesMost: 90000, scree: '#c08050', soil: '#b89060', grass: '#5f7d3c', plain: '#a89880' },
  view: { mode: 0, sunAz: 150, sunEl: 40, exag: 1, strata: true, exposure: 1, mist: 0, mistTop: 0.4 },
};

// (found by looking at the lab's pictures beside the reference pictures, rigs/erosion-1 in the notes)
export const PRESETS = [
  { id: 'red-canyons', name: 'Red canyons', note: 'Separate flat-topped mesas at one cap height (pale cream caps) over saturated rust slopes combed into big spurs, wide green valleys between them.',
    set: { height: 700, shapes: { seed: 42, forms: true, formSize: 1500, formCount: 0.95, formSpread: 0.45, formSpires: 0.1, formFloor: 0.1, bumps: 10, bumpSize: 120 },
      rivers: { time: 6, m: 0.55 }, lakes: { on: false },
      rock: { band: 35, contrast: 0.9, cap: 0.82, capHard: 10, hardColour: '#a35c38', softColour: '#9a4a2c', stripeColour: '#7a3622', capColour: '#d2c6a4' },
      rain: { chuteSpacing: 90, chuteDepth: 40 }, weather: { wear: 0.3, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#7a6248', grass: '#3d5a2c', scree: '#9a6a4a', green: 1, wetLo: 4, noise: 0.8, floorDark: 0.6, siltGreen: 0.8, faceBands: 0.4, clump: 40, flatPale: 0.9,
        treeDensity: 0.5, treeSize: 14 }, view: { sunEl: 30, exposure: 0.76 } } },
  { id: 'layered-wall', name: 'Layered wall', note: 'A smaller piece of land (2 km) in thick, uneven beds of buff, salmon and rust under a thick cap: a wall of columns under the rim, ledges stepping down, the beds carried across the benches below as rings.',
    set: { world: 2000, height: 260,
      shapes: { scale: 1200, high: -0.05, plateau: 0.95, steep: 0.7, bumps: 6, bumpSize: 35, ridge: 0.1, warp: 0.7 },
      rock: { band: 12, contrast: 1.4, hardShare: 0.45, wobble: 1.5, wobbleSize: 500, cap: 0.85, capHard: 20, joints: 0.8, jointSize: 9,
        hardColour: '#c9b494', softColour: '#b97f68', stripeColour: '#9a5a44', capColour: '#cbb894' },
      rivers: { time: 0.2 }, rain: { drops: 4, life: 200, chutesOn: false }, crumble: { iters: 300, hard: 89, soft: 32, scree: 34, density: 0.9, size: 5 },
      weather: { wear: 0.2, fin: 10, frost: 0.4, frostHigh: 0.6, slotsOn: true, slots: 45, slotReach: 22, billow: 3, billowSize: 20 },
      lakes: { smallest: 0.002 },
      colour: { green: 0.15, flatPale: 0.8, soil: '#a28c72', scree: '#a88f76', floorDark: 0.3, siltGreen: 0, faceBands: 1, bench: 0.85, blocks: 3, treeDensity: 0.25, treeSize: 6 },
      view: { sunEl: 28, exposure: 0.86 } } },
  { id: 'badlands', name: 'Badlands', note: 'Soft rock under a thin pale cap: long straight spurs and V-gullies combed down every slope from the cap edges, on smooth tan aprons, green floors between.',
    set: { height: 800, shapes: { plateau: 0.6, high: 0.1 }, rivers: { time: 6, n: 1, m: 0.5 }, lakes: { on: false },
      rock: { capHard: 6, cap: 0.85, hardColour: '#9e5a3a', softColour: '#96492c', stripeColour: '#7a3a26', capColour: '#d0c2a0' },
      rain: { chuteSpacing: 50, chuteDepth: 40 }, weather: { wear: 0.35, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#7a6248', grass: '#3d5a2c', scree: '#9a7a58', green: 1, wetLo: 5, noise: 0.8, floorDark: 0.6, siltGreen: 0.7, faceBands: 0.12, clump: 30, treeDensity: 0.5, treeSize: 12 },
      view: { sunEl: 30, exposure: 0.72 } } },
  { id: 'buttes', name: 'Buttes', note: 'Lone buttes, mesas and spires of very different sizes standing apart on a wide red floor (as Monument Valley): sheer maroon cliffs over pale rilled cones of scree.',
    set: { height: 480, shapes: { seed: 9, forms: true, formSize: 950, formCount: 0.42, formSpread: 0.9, formSpires: 0.05, formFloor: 0.04, bumps: 2 }, rivers: { time: 1 }, lakes: { on: false },
      rock: { band: 30, contrast: 1.0, cap: 0.45, capHard: 25, hardColour: '#7e4434', softColour: '#9c7a6c', stripeColour: '#6e4234', capColour: '#86503c' },
      rain: { chuteSpacing: 30, chuteDepth: 12 }, weather: { wearOn: false, frost: 0.3, billow: 1, billowSize: 30 }, crumble: { iters: 160, hard: 89.5, soft: 33, scree: 33, density: 0.3, size: 10 },
      colour: { soil: '#9a6650', grass: '#5c6448', scree: '#a8908a', green: 0.35, wetLo: 6, noise: 0.7, floorDark: 0.35, siltGreen: 0.2, faceBands: 0.3, flatPale: 0.1, clump: 10, treeDensity: 0.25, treeSize: 3 },
      view: { sunEl: 22, exposure: 0.82 } } },
  { id: 'hoodoos', name: 'Hoodoos', note: 'A bowl under an unbroken rim filled wall to wall with slender red-orange spires, white bands and caps, dark slots between, pale slopes and dark pines (as Bryce Canyon).',
    set: { world: 2500, height: 320, shapes: { seed: 21, scale: 1400, high: 0.05, plateau: 0.95, steep: 0.55, bumps: 3, bumpSize: 30, ridge: 0.1, warp: 0.8 },
      rock: { band: 7, contrast: 1.2, hardShare: 0.5, wobble: 1, cap: 0.93, capHard: 14, joints: 1.0, jointSize: 9,
        hardColour: '#c25a30', softColour: '#cf7a4a', stripeColour: '#e2d2c2', capColour: '#e4d6c6' },
      rivers: { time: 1.2 }, rain: { drops: 4, life: 200, chuteSpacing: 14, chuteDepth: 20 },
      weather: { wear: 0.1, fin: 6, frost: 0.3, frostHigh: 0.3, slotsOn: true, slots: 140, slotReach: 70, slotsEverywhere: true, slotsBelow: 0.82, slotsGone: 0.22, billow: 1, billowSize: 10 },
      crumble: { iters: 120, hard: 89.5, soft: 75, scree: 33, density: 0.4, size: 3 }, lakes: { on: false },
      colour: { green: 0.9, wetLo: 5, soil: '#e2c4ac', scree: '#e6c8b0', grass: '#2c4624', floorDark: 0.4, siltGreen: 0.6, faceBands: 0.7, clump: 6, blocks: 2.5, flatPale: 0.6, treeDensity: 0.6, treeSize: 9 },
      view: { sunEl: 22, exposure: 0.55 } } },
  { id: 'stone-forest', name: 'Stone forest', note: 'Pale grey sandstone pillars in clusters of every size, needles and massifs, rising out of forest, pines on their tops, mist in the gaps (as Zhangjiajie).',
    set: { world: 2000, height: 380, shapes: { seed: 5, forms: true, formSize: 260, formCount: 0.75, formSpread: 0.7, formSpires: 0.7, formFloor: 0.05, bumps: 2, bumpSize: 20 },
      rock: { band: 6, contrast: 0.5, hardShare: 0.6, wobble: 0.5, capOn: false, joints: 1.0, jointSize: 26,
        hardColour: '#8f8774', softColour: '#837c6a', stripeColour: '#6e685c', capColour: '#8c8470' },
      rivers: { time: 1 }, rain: { drops: 3, life: 150, chutesOn: false },
      weather: { wearOn: false, frostOn: false, slotsOn: true, slots: 300, slotReach: 30, slotsEverywhere: true, slotsGone: 0.3, billow: 2, billowSize: 10 },
      crumble: { iters: 40, hard: 89.5, soft: 86, scree: 34, density: 0.2, size: 3 }, lakes: { on: false },
      colour: { green: 1, wetLo: 3, soil: '#4a5236', scree: '#7a7660', grass: '#2e4f26', floorDark: 0.5, siltGreen: 0.9, faceBands: 0.25, clump: 7, topGreen: 0.5, blocks: 2, flatPale: 0.2,
        treeDensity: 0.9, treeSize: 10 }, view: { sunEl: 35, exposure: 0.6, mist: 0.4, mistTop: 0.4 } } },
  { id: 'upturned-fins', name: 'Upturned fins', note: 'Red sandstone beds turned on end: two or three huge jagged fins and a handful of spires standing out of dense dark juniper and pine forest (as the Garden of the Gods).',
    set: { world: 1500, height: 260, shapes: { seed: 17, scale: 1200, plateau: 0, ridge: 0.2, warp: 0.6, bumps: 0, rough: 0.5 },
      rock: { band: 60, contrast: 1.8, hardShare: 0.12, wobble: 20, wobbleSize: 400, dip: 80, dipDir: 35, capOn: false, patch: 1, patchSize: 420, joints: 0.9, jointSize: 40,
        hardColour: '#a5462a', softColour: '#5e4a38', stripeColour: '#6e5240', capColour: '#a85a3c' },
      rivers: { time: 4, m: 0.5 }, rain: { drops: 4, life: 200, chuteSpacing: 10, chuteDepth: 8 },
      weather: { rounds: 10, wear: 0.15, fin: 10, frost: 1.0, frostHigh: 0.3, lower: 180, billow: 0.5, billowSize: 10 },
      crumble: { iters: 80, hard: 89.5, soft: 30, scree: 33, density: 0.3, size: 6 }, lakes: { on: false },
      colour: { green: 1, wetLo: 0, soil: '#4c4a32', scree: '#7a5e48', grass: '#2b4524', floorDark: 0.7, siltGreen: 1, faceBands: 0.4, clump: 8, flatPale: 0.1, treeDensity: 1, treeSize: 14 },
      view: { sunEl: 30, exposure: 0.95 } } },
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
