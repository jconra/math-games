// THE EROSION LAB'S SETTINGS: every slider's starting value, and the ready-made starts (each only what it changes from
// these). Sizes in metres, angles in degrees.
export const DEFAULTS = {
  res: 1024, world: 8000, height: 700,
  shapes: { on: true, seed: 7, scale: 3000, rough: 0.5, detail: 1, ridge: 0.25, warp: 0.5, plateau: 0.95, levels: 1, high: 0.05, steep: 0.5, bumps: 10, bumpSize: 120, outlets: 0, floor: 0.05, island: false, coast: 0.8 },
  rock: { on: true, band: 18, contrast: 0.8, hardShare: 0.45, wobble: 6, wobbleSize: 900, dip: 0, dipDir: 30, cap: 0.8, capHard: 25, capOn: true, joints: 0.3, jointSize: 40,
    hardColour: '#c4703f', softColour: '#b0472a', stripeColour: '#8a3a27', capColour: '#bdae8f' },
  rivers: { on: true, start: 64, time: 4, ramp: 1, m: 0.45, n: 1.3, spread: 10, deposit: 0.6, sedSoft: 3, cfl: 1, refill: 24 },
  rain: { on: true, drops: 4, life: 300, inertia: 0.1, capacity: 8, erode: 0.3, deposit: 0.3, evap: 0.01, brush: 1, chutesOn: true, chuteSpacing: 40, chuteDepth: 25 },
  weather: { on: true, rounds: 8, settle: 10, wearOn: true, wear: 0.6, fin: 60, frostOn: true, frost: 0.5, frostHigh: 0.6, slotsOn: false, slots: 30, slotReach: 25, slotsEverywhere: false, slotsGone: 0.5,
    billowOn: true, billow: 3, billowSize: 60 },
  crumble: { on: true, iters: 60, hard: 82, soft: 42, scree: 34, creep: 0.02, boulders: true, density: 0.5, size: 10, most: 60000 },
  lakes: { on: true, depth: 1.5, smallest: 0.0003, sea: 0 },
  colour: { on: true, green: 0.9, screeAmt: 0.8, flatPale: 0.8, noise: 0.6, wetLo: 7, siltGreen: 0.5, floorDark: 0.6, faceBands: 1, clump: 25, topGreen: 0, blocks: 6, scree: '#c08050', soil: '#b89060', grass: '#5f7d3c', plain: '#a89880' },
  view: { mode: 0, sunAz: 150, sunEl: 40, exag: 1, strata: true, exposure: 1 },
};

// (found by looking at the lab's pictures beside the reference pictures, rigs/erosion-1 in the notes)
export const PRESETS = [
  { id: 'red-canyons', name: 'Red canyons', note: 'A tableland under a buff cap, cut by red canyons that branch back into it from where the water leaves: walls combed into ribs and chutes, green pooled on the canyon floors.',
    set: { height: 1000, shapes: { seed: 42, high: 0.3, outlets: 6, floor: 0.05 }, rivers: { time: 12, m: 0.6 }, lakes: { on: false },
      rock: { band: 35, contrast: 0.9, capHard: 8, hardColour: '#8f6a56', softColour: '#835b4b', stripeColour: '#6a4034', capColour: '#a69a7c' },
      rain: { chuteSpacing: 45, chuteDepth: 30 }, weather: { wear: 0.35, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#6f6352', grass: '#3e5233', scree: '#86745f', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.75, siltGreen: 0.55, faceBands: 0.5, clump: 30 }, view: { sunEl: 30, exposure: 0.72 } } },
  { id: 'layered-wall', name: 'Layered wall', note: 'A smaller piece of land (2 km) in thick and thin bands of buff, salmon and rust under a thick cap: a wall stepping down in ledges, the band under the rim broken into columns along the cracks.',
    set: { world: 2000, height: 260,
      shapes: { scale: 1200, high: -0.05, plateau: 0.95, steep: 0.7, bumps: 6, bumpSize: 35, ridge: 0.1, warp: 0.7 },
      rock: { band: 9, contrast: 1.3, hardShare: 0.5, wobble: 1.5, wobbleSize: 500, cap: 0.85, capHard: 20, joints: 0.7, jointSize: 10,
        hardColour: '#bfa889', softColour: '#b38a78', stripeColour: '#9a6250', capColour: '#baa585' },
      rivers: { time: 0.2 }, rain: { drops: 4, life: 200, chutesOn: false }, crumble: { iters: 300, hard: 88, soft: 32, scree: 33, density: 0.9, size: 5 },
      weather: { wear: 0.25, fin: 10, frost: 0.5, frostHigh: 0.6, slotsOn: true, slots: 30, slotReach: 14, billow: 1.5, billowSize: 14 },
      lakes: { smallest: 0.002 },
      colour: { green: 0.15, flatPale: 0.8, soil: '#9f8a70', scree: '#a68f74', floorDark: 0.3, siltGreen: 0.2, faceBands: 0.9, blocks: 3 }, view: { sunEl: 35, exposure: 0.86 } } },
  { id: 'badlands', name: 'Badlands', note: 'Soft rock under a thin cap on rolling high ground: every slope combed into ribs and chutes hanging from the cap edges, on smooth tan aprons, green in the floors.',
    set: { height: 800, shapes: { plateau: 0.6, high: 0.1 }, rivers: { time: 6, n: 1, m: 0.5 }, lakes: { on: false },
      rock: { capHard: 6, hardColour: '#946850', softColour: '#8a5440', stripeColour: '#76473a', capColour: '#a39072' },
      rain: { chuteSpacing: 35, chuteDepth: 25 }, weather: { wear: 0.4, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#7a6450', grass: '#3e5233', scree: '#917a5e', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.75, siltGreen: 0.6, faceBands: 0.12, clump: 30 }, view: { sunEl: 30, exposure: 0.66 } } },
  { id: 'buttes', name: 'Buttes', note: 'Lone buttes and spires standing on a wide red floor (as Monument Valley): a massive hard sandstone wall over soft beds that slump into a smooth cone of scree round each one.',
    set: { height: 700, shapes: { seed: 9, scale: 3200, high: -0.08, plateau: 0.97, steep: 0.9, bumps: 4, ridge: 0.1 }, rivers: { time: 2 }, lakes: { on: false },
      rock: { band: 40, contrast: 1.0, cap: 0.5, capHard: 18, hardColour: '#9c4a2b', softColour: '#8a4630', stripeColour: '#723524', capColour: '#9a5a3a' },
      rain: { chuteSpacing: 40, chuteDepth: 12 }, weather: { wear: 0.15, fin: 40, frost: 0.3, billow: 2, billowSize: 30 }, crumble: { iters: 120, hard: 87, soft: 30, scree: 31, density: 0.3, size: 10 },
      colour: { soil: '#9a5c3c', grass: '#4a5a32', scree: '#9a6446', green: 0.5, wetLo: 7, noise: 0.7, floorDark: 0.5, siltGreen: 0.3, faceBands: 0.35, flatPale: 0.2, clump: 12 }, view: { sunEl: 28, exposure: 0.8 } } },
  { id: 'hoodoos', name: 'Hoodoos', note: 'A plateau rim breaking down into rows of orange fins and then lone spires, on pale smooth scree slopes, pines in the hollows (as Bryce Canyon).',
    set: { world: 2500, height: 320, shapes: { seed: 21, scale: 1400, high: 0.05, plateau: 0.95, steep: 0.55, bumps: 3, bumpSize: 30, ridge: 0.1, warp: 0.8 },
      rock: { band: 5, contrast: 1.2, hardShare: 0.5, wobble: 1, cap: 0.93, capHard: 14, joints: 0.9, jointSize: 14,
        hardColour: '#c4703c', softColour: '#d49766', stripeColour: '#b3562f', capColour: '#d6b28a' },
      rivers: { time: 1.2 }, rain: { drops: 4, life: 200, chuteSpacing: 16, chuteDepth: 40 },
      weather: { wear: 0.5, fin: 12, frost: 0.8, frostHigh: 0.3, slotsOn: true, slots: 60, slotReach: 70, billow: 1.5, billowSize: 12 },
      crumble: { iters: 200, hard: 87, soft: 33, scree: 32, density: 0.4, size: 4 }, lakes: { on: false },
      colour: { green: 0.9, wetLo: 5, soil: '#d8a477', scree: '#dca878', grass: '#2f4a26', floorDark: 0.4, siltGreen: 0.6, faceBands: 0.6, clump: 6, blocks: 2.5, flatPale: 0.3 }, view: { sunEl: 25, exposure: 0.42 } } },
  { id: 'stone-forest', name: 'Stone forest', note: 'Grey sandstone cut down along every crack into crowded free-standing pillars, stacked by thin bands, green on their tops and forest in the gaps (as Zhangjiajie and the Chiricahua).',
    set: { world: 2000, height: 380, shapes: { seed: 5, scale: 1600, high: 0.35, plateau: 0.95, steep: 0.6, bumps: 2, bumpSize: 20, ridge: 0.2 },
      rock: { band: 3, contrast: 0.6, hardShare: 0.6, wobble: 0.5, capOn: false, joints: 1.0, jointSize: 32,
        hardColour: '#8f8b7e', softColour: '#7c786c', stripeColour: '#625e54', capColour: '#8c887a' },
      rivers: { time: 1 }, rain: { drops: 3, life: 150, chutesOn: false },
      weather: { wearOn: false, frostOn: false, slotsOn: true, slots: 260, slotReach: 30, slotsEverywhere: true, slotsGone: 0.75, billow: 1.2, billowSize: 8 },
      crumble: { iters: 40, hard: 89.5, soft: 86, scree: 34, density: 0.2, size: 3 }, lakes: { on: false },
      colour: { green: 1, wetLo: 4, soil: '#5c5a42', scree: '#7a7660', grass: '#335a28', floorDark: 0.5, siltGreen: 0.9, faceBands: 0.7, clump: 7, topGreen: 0.9, blocks: 2, flatPale: 0.2 }, view: { sunEl: 40, exposure: 0.72 } } },
  { id: 'upturned-fins', name: 'Upturned fins', note: 'Red sandstone layers turned near upright: the hard ones stand as thin jagged fins and needles out of rolling green juniper forest, the soft ones between worn down (as the Garden of the Gods).',
    set: { world: 2000, height: 220, shapes: { seed: 17, scale: 1400, plateau: 0, ridge: 0.3, warp: 0.6, bumps: 0, rough: 0.55 },
      rock: { band: 60, contrast: 1.6, hardShare: 0.12, wobble: 25, wobbleSize: 400, dip: 80, dipDir: 35, capOn: false, joints: 0.9, jointSize: 45,
        hardColour: '#a24e33', softColour: '#9a6a52', stripeColour: '#8a3c28', capColour: '#a85a3c' },
      rivers: { time: 6, m: 0.5 }, rain: { drops: 4, life: 200, chuteSpacing: 10, chuteDepth: 6 },
      weather: { wear: 0.2, fin: 8, frost: 1.2, frostHigh: 0.3, slotsOn: true, slots: 60, slotReach: 30, billow: 1, billowSize: 10 },
      crumble: { iters: 150, hard: 88, soft: 26, scree: 30, density: 0.5, size: 4 }, lakes: { on: false },
      colour: { green: 1, wetLo: 3, soil: '#6a5a40', scree: '#8a6a52', grass: '#3a5a2c', floorDark: 0.6, siltGreen: 1, faceBands: 0.5, clump: 8, flatPale: 0.1 }, view: { sunEl: 35, exposure: 0.8 } } },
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
