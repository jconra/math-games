// THE EROSION LAB'S SETTINGS: every slider's starting value, and the ready-made starts (each only what it changes from
// these). Sizes in metres, angles in degrees.
import { colours, ROCK } from './rocklook.js?v=1';
// (the Flora Library's kinds as the lab stands them: how tall, metres, least and most; a kind not named: 2 to 5)
export const FLORA_HEIGHT = { oak: [13, 24], beech: [14, 26], poplar: [14, 24], birch: [10, 18], aspen: [9, 16], hazel: [3, 6], spruce: [12, 24], scotsPine: [10, 20], ponderosa: [14, 26], juniper: [3, 7],
  cycad: [1.8, 3.6], groundFern: [0.9, 1.8], treeFern: [4, 9], horsetail: [3, 7], palm: [9, 17], bracken: [1, 2.2], sagebrush: [0.8, 1.6], tuftDry: [0.3, 0.7], tuftShort: [0.25, 0.5] };
export const DEFAULTS = {
  res: 1024, world: 8000, height: 700,
  shapes: { on: true, seed: 7, scale: 3000, rough: 0.5, detail: 1, ridge: 0.25, warp: 0.5, plateau: 0.95, levels: 1, high: 0.05, steep: 0.5, bumps: 10, bumpSize: 120, outlets: 0, floor: 0.05, forms: false, formSize: 400, formCount: 0.5, formSpread: 0.6, formSpires: 0.3, formFloor: 0.08, formStand: true, formTall: 4, formInside: false, formSkirt: 0, formLedge: 0, formTiers: 1, formHeights: 0, formBlock: 0, formBroken: 0.05, spikeOn: true, spike: 0, spikeWidth: 0, island: false, coast: 0.8, seaCliff: 0, beaches: 0, beachLong: 0.12, beachWide: 80, beachBack: 600 },
  rock: { on: true, band: 18, contrast: 0.8, hardShare: 0.45, wobble: 6, wobbleSize: 900, dip: 0, dipDir: 30, cap: 0.8, capHard: 25, capOn: true, patch: 0, patchSize: 300, joints: 0.3, jointSize: 40, trueBands: true, tone: 1, vary: 0,
    hardColour: '#c4703f', softColour: '#b0472a', stripeColour: '#8a3a27', capColour: '#bdae8f' },
  rivers: { on: true, start: 64, time: 4, ramp: 1, m: 0.45, n: 1.3, spread: 10, deposit: 0.6, sedSoft: 3, edgeWear: true, uneven: 0.5, cfl: 1, refill: 24, wayUp: false, waySlope: 18, wayWide: 40, wayWall: 70, wayUps: 2, join: false, joinHa: 3 },
  rain: { on: true, drops: 4, life: 300, inertia: 0.1, capacity: 8, erode: 0.3, deposit: 0.3, evap: 0.01, brush: 1, chutesOn: true, chuteSpacing: 40, chuteDepth: 25, chuteEven: 0.35 },
  weather: { on: true, rounds: 8, settle: 10, wearOn: true, wear: 0.6, fin: 60, frostOn: true, frost: 0.5, frostHigh: 0.6, lower: 0, slotsOn: false, slots: 30, slotReach: 25, slotsEverywhere: false, slotsGone: 0.5, slotsBelow: 1, slotsTall: 0, slotsTallSize: 500,
    billowOn: true, billow: 3, billowSize: 60 },
  crumble: { on: true, iters: 60, hard: 82, soft: 42, scree: 34, creep: 0.02, boulders: true, density: 0.5, size: 10, bigAtWall: true, facets: true, blocky: false, screeWear: 0, most: 60000, joints: 0, jointsTurn: 0, clefts: 0.6, wallLedges: 0.4, thumbs: 0.3, skirtSteps: 0, skirtRibs: 1, rubble: 0 },
  lakes: { on: true, depth: 1.5, smallest: 0.0003, sea: 0, fillDry: 0, waveStep: 0, rivers: false, riverArea: 0.25, springs: false, sand: false, sandTop: 4, biggest: 0, sandAll: false, cliffDeg: 35, springFar: 0 },
  colour: { on: true, green: 0.9, screeAmt: 0.8, flatPale: 0.8, noise: 0.6, wetLo: 7, siltGreen: 0.5, floorDark: 0.6, faceBands: 1, clump: 25, bench: 0, capOnly: true, paleAt: 0, topGreen: 0, rockPlants: 0, patchWide: 0, mossUnder: 0, clingers: false, floraDeep: 0, scrub: 0, floraPatch: 0, flora: false, floraDark: 0, floraKinds: 'oak,beech,scotsPine,birch,bracken', blocks: 6, trees: true, treeDensity: 0.5, treeSize: 12, treesMost: 90000, scree: '#c08050', soil: '#b89060', grass: '#5f7d3c', plain: '#a89880', sand: '#d6c39a' },
  view: { mode: 0, sunAz: 150, sunEl: 40, exag: 1, strata: true, exposure: 1, sat: 1, mist: 0, mistTop: 0.4, warm: true, underCap: false, softLines: true, sideTex: true, softEdges: true, cracks: true, hardEdges: 0, bedSteps: 0, rough: 0, roughFine: 'normal', wetFoot: 0, streaks: 0, screeRough: 0, contrast: 0, slopeBeds: 0, bedUneven: 0, floraReach: 'normal', floraClose: 'potato',
    sky: false, skyCloud: 0.18, skyCloudSize: 0.8, skyHaze: 0.7, farHaze: 0, horizon: false, sunShadow: 0, deepShade: 0, bounce: 0, plantReach: 0, grass: 'off', grassColour: 'even' },
};

// (found by looking at the lab's pictures beside the reference pictures, rigs/erosion-1 in the notes)
// (every start with chutes keeps them evenly spaced, "Chute evenness" 100%, as each was made and judged; a new land's
// chutes are uneven)
// Each start is at the version the blind critics scored best: Buttes, Stone forest and Upturned fins as round 2 made
// them; Layered wall, Badlands and Hoodoos as round 1 left them, round 2's changes switched off (roundOne); Red canyons
// round 1's land with round 2's colouring.
const ROUND_ONE = { colour: { capOnly: false, trees: false }, crumble: { bigAtWall: false, facets: false }, view: { warm: false, underCap: false, softLines: false } };
function roundOne(set) { return merge(JSON.parse(JSON.stringify(ROUND_ONE)), set); }
export const PRESETS = [
  { id: 'red-canyons', name: 'Red canyons', note: 'A tableland under a tan cap, cut by red canyons that branch back into it from where the water leaves: walls combed into ribs and chutes, green pooled on the canyon floors.',
    // (the land of critic round 1, the colouring of round 2: pale only on the cap rock, tan, rust walls; Feature size 0.3 km on
    // the game's maker's word, 2026-12-05: at 3 km it looked like an even mathematical fractal, at 0.3 km more natural)
    set: { height: 1000, shapes: { seed: 42, scale: 300, high: 0.3, outlets: 6, floor: 0.05 }, rivers: { time: 12, m: 0.6 }, lakes: { on: false },
      rock: { band: 35, contrast: 0.9, capHard: 8, hardColour: '#904e36', softColour: '#883f2a', stripeColour: '#6a2e1f', capColour: '#a39066' },
      rain: { chuteSpacing: 45, chuteDepth: 30 }, weather: { wear: 0.35, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#7a6248', grass: '#3d5a2c', scree: '#9a6a4a', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.6, siltGreen: 0.8, faceBands: 0.4, clump: 40, flatPale: 0.9, paleAt: 0.58, trees: false },
      view: { sunEl: 30, exposure: 0.76 } } },
  // (Layered wall, Badlands and Hoodoos as critic round 1 left them: the critics scored them lower after round 2)
  { id: 'layered-wall', name: 'Layered wall', note: 'A smaller piece of land (2 km) in thick and thin bands of buff, salmon and rust under a thick cap: a wall stepping down in ledges, the band under the rim broken into columns along the cracks.',
    set: roundOne({ world: 2000, height: 260,
      shapes: { scale: 1200, high: -0.05, plateau: 0.95, steep: 0.7, bumps: 6, bumpSize: 35, ridge: 0.1, warp: 0.7 },
      rock: { band: 9, contrast: 1.3, hardShare: 0.5, wobble: 1.5, wobbleSize: 500, cap: 0.85, capHard: 20, joints: 0.7, jointSize: 10,
        hardColour: '#bfa889', softColour: '#b38a78', stripeColour: '#9a6250', capColour: '#baa585' },
      rivers: { time: 0.2 }, rain: { drops: 4, life: 200, chutesOn: false, chuteEven: 1 }, crumble: { iters: 300, hard: 88, soft: 32, scree: 33, density: 0.9, size: 5 },
      weather: { wear: 0.25, fin: 10, frost: 0.5, frostHigh: 0.6, slotsOn: true, slots: 30, slotReach: 14, billow: 1.5, billowSize: 14 },
      lakes: { smallest: 0.002 },
      colour: { green: 0.15, flatPale: 0.8, soil: '#9f8a70', scree: '#a68f74', floorDark: 0.3, siltGreen: 0.2, faceBands: 0.9, blocks: 3 }, view: { sunEl: 35, exposure: 0.86 } }) },
  { id: 'badlands', name: 'Badlands', note: 'Soft rock under a thin cap on rolling high ground: every slope combed into ribs and chutes hanging from the cap edges, on smooth tan aprons, green in the floors.',
    set: roundOne({ height: 800, shapes: { plateau: 0.6, high: 0.1 }, rivers: { time: 6, n: 1, m: 0.5 }, lakes: { on: false },
      rock: { capHard: 6, hardColour: '#946850', softColour: '#8a5440', stripeColour: '#76473a', capColour: '#a39072' },
      rain: { chuteSpacing: 35, chuteDepth: 25, chuteEven: 1 }, weather: { wear: 0.4, fin: 40, frost: 0.3, billow: 2, billowSize: 40 }, crumble: { density: 0.15, size: 8 },
      colour: { soil: '#7a6450', grass: '#3e5233', scree: '#917a5e', green: 1, wetLo: 6, noise: 0.8, floorDark: 0.75, siltGreen: 0.6, faceBands: 0.12, clump: 30 }, view: { sunEl: 30, exposure: 0.66 } }) },
  { id: 'buttes', name: 'Buttes', note: 'Lone buttes, mesas and spires of very different sizes standing apart on a wide red floor (as Monument Valley): sheer maroon cliffs over pale rilled cones of scree.',
    set: { height: 480, shapes: { seed: 9, forms: true, formSize: 950, formCount: 0.42, formSpread: 0.9, formSpires: 0.05, formFloor: 0.04, bumps: 2 }, rivers: { time: 1 }, lakes: { on: false },
      rock: { band: 30, contrast: 1.0, cap: 0.45, capHard: 25, hardColour: '#7e4434', softColour: '#9c7a6c', stripeColour: '#6e4234', capColour: '#86503c' },
      rain: { chuteSpacing: 30, chuteDepth: 12 }, weather: { wearOn: false, frost: 0.3, billow: 1, billowSize: 30 }, crumble: { iters: 160, hard: 89.5, soft: 33, scree: 33, density: 0.3, size: 10 },
      colour: { soil: '#9a6650', grass: '#5c6448', scree: '#a8908a', green: 0.35, wetLo: 6, noise: 0.7, floorDark: 0.35, siltGreen: 0.2, faceBands: 0.3, flatPale: 0.1, clump: 10, treeDensity: 0.25, treeSize: 3 },
      view: { sunEl: 22, exposure: 0.82 } } },
  { id: 'hoodoos', name: 'Hoodoos', note: 'A plateau rim breaking down into rows of orange fins and then lone spires, on pale smooth scree slopes, pines in the hollows (as Bryce Canyon).',
    set: roundOne({ world: 2500, height: 320, shapes: { seed: 21, scale: 1400, high: 0.05, plateau: 0.95, steep: 0.55, bumps: 3, bumpSize: 30, ridge: 0.1, warp: 0.8 },
      rock: { band: 5, contrast: 1.2, hardShare: 0.5, wobble: 1, cap: 0.93, capHard: 14, joints: 0.9, jointSize: 14,
        hardColour: '#c4703c', softColour: '#d49766', stripeColour: '#b3562f', capColour: '#d6b28a' },
      rivers: { time: 1.2 }, rain: { drops: 4, life: 200, chuteSpacing: 16, chuteDepth: 40, chuteEven: 1 },
      weather: { wear: 0.5, fin: 12, frost: 0.8, frostHigh: 0.3, slotsOn: true, slots: 60, slotReach: 70, billow: 1.5, billowSize: 12 },
      crumble: { iters: 200, hard: 87, soft: 33, scree: 32, density: 0.4, size: 4 }, lakes: { on: false },
      colour: { green: 0.9, wetLo: 5, soil: '#d8a477', scree: '#dca878', grass: '#2f4a26', floorDark: 0.4, siltGreen: 0.6, faceBands: 0.6, clump: 6, blocks: 2.5, flatPale: 0.3 }, view: { sunEl: 25, exposure: 0.42 } }) },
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
      // (the edge kept fixed here, chosen by eye: worn down, the soft ground at the border is then lowered with the rest
      // ("Lower soft rock") into deep notches down the block's sides)
      rivers: { time: 4, m: 0.5, edgeWear: false }, rain: { drops: 4, life: 200, chuteSpacing: 10, chuteDepth: 8, chuteEven: 1 },
      weather: { rounds: 10, wear: 0.15, fin: 10, frost: 1.0, frostHigh: 0.3, lower: 180, billow: 0.5, billowSize: 10 },
      crumble: { iters: 80, hard: 89.5, soft: 30, scree: 33, density: 0.3, size: 6 }, lakes: { on: false },
      colour: { green: 1, wetLo: 0, soil: '#4c4a32', scree: '#7a5e48', grass: '#2b4524', floorDark: 0.7, siltGreen: 1, faceBands: 0.4, clump: 8, flatPale: 0.1, treeDensity: 1, treeSize: 14 },
      view: { sunEl: 30, exposure: 0.95 } } },
];

// AS BEFORE: the controls added after the game's maker tuned his own starts (2026-12-05), each at the value that makes a
// land come out exactly as it did before the control existed. His three starts carry them, and so do settings pasted in
// that were copied before these controls were there (asSaved): what he kept comes back as he kept it.
export const AS_BEFORE = { shapes: { formStand: false, formInside: false, formSkirt: 0, formLedge: 0, formTiers: 1, formHeights: 0, spikeOn: false }, rivers: { edgeWear: false, uneven: 0 }, rain: { chuteEven: 1 }, rock: { trueBands: false }, view: { softEdges: false } };
export function asSaved(pasted) {
  const S = merge(JSON.parse(JSON.stringify(DEFAULTS)), pasted || {});
  const fill = (dst, old, had) => { for (const k in old) { if (old[k] && typeof old[k] === 'object') fill(dst[k], old[k], (had && had[k]) || {}); else if (!had || !(k in had)) dst[k] = old[k]; } };
  fill(S, AS_BEFORE, pasted || {});
  // (forms by width only matters with scattered forms on: a kept land without them takes the new way, so switching
  // forms on there does not bring the old pits back)
  if (!(pasted && pasted.shapes && 'formStand' in pasted.shapes) && !S.shapes.forms) S.shapes.formStand = true;
  return S;
}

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

// Red canyons as the game's maker tuned it (2026-12-05, pasted from his "these settings" box): finer and more ridged
// shapes, 8 outlets down to the floor, a lower cap, frost and slots, more and bigger boulders, browner cap and stripes
merge(PRESETS.find((p) => p.id === 'red-canyons').set, {
  shapes: { ridge: 0.45, plateau: 1, outlets: 8, floor: 0 },
  rock: { cap: 0.72, stripeColour: '#652525', capColour: '#946742' },
  rivers: { time: 11.5 },
  weather: { frost: 3, frostHigh: 1, lower: 71, slotsOn: true, slotsEverywhere: true, slotsBelow: 0.27 },
  crumble: { iters: 45, hard: 89.5, soft: 69, scree: 45, creep: 0.05, density: 0.57, size: 18 },
});

// Stone forest as the game's maker tuned it (2026-12-05, pasted from his "these settings" box): every value of his
// (all but the map size and the view mode, which stay the viewer's own)
{
  const HIS = {"world":2000,"height":380,"shapes":{"on":true,"seed":5,"scale":300,"rough":0.36,"detail":0.5,"ridge":0.25,"warp":0.5,"plateau":0.31,"levels":4,"high":0.11,"steep":0.35,"bumps":17.5,"bumpSize":125,"outlets":1,"floor":0.05,"forms":false,"formSize":150,"formCount":0.11,"formSpread":1,"formSpires":0,"formFloor":0.6,"island":false,"coast":0.8},"rock":{"on":true,"band":21,"contrast":0,"hardShare":0.1,"wobble":60,"wobbleSize":150,"dip":0,"dipDir":30,"cap":0.31,"capHard":40,"capOn":true,"patch":0,"patchSize":30,"joints":1,"jointSize":30,"hardColour":"#b2aa95","softColour":"#726746","stripeColour":"#595454","capColour":"#535250"},"rivers":{"on":true,"start":64,"time":3.5,"ramp":1.5,"m":0.54,"n":1.65,"spread":10,"deposit":0.65,"sedSoft":3,"cfl":1,"refill":24},"rain":{"on":true,"drops":6,"life":400,"inertia":0.1,"capacity":8,"erode":0.3,"deposit":0.3,"evap":0.01,"brush":1,"chutesOn":false,"chuteSpacing":40,"chuteDepth":25},"weather":{"on":true,"rounds":6,"settle":10,"wearOn":true,"wear":2,"fin":13,"frostOn":false,"frost":0.05,"frostHigh":0.07,"lower":0,"slotsOn":true,"slots":79,"slotReach":45,"slotsEverywhere":true,"slotsGone":0.64,"slotsBelow":1,"billowOn":true,"billow":12,"billowSize":60},"crumble":{"on":true,"iters":400,"hard":89.5,"soft":22,"scree":21,"creep":0.05,"boulders":true,"density":0.6,"size":31.5,"bigAtWall":false,"facets":true,"most":60000},"lakes":{"on":false,"depth":1.5,"smallest":0.0003,"sea":0},"colour":{"on":true,"green":1,"screeAmt":0.8,"flatPale":0.2,"noise":0.6,"wetLo":3,"siltGreen":0.9,"floorDark":0.5,"faceBands":0.25,"clump":7,"bench":0,"capOnly":true,"paleAt":0,"topGreen":0.5,"blocks":2,"trees":true,"treeDensity":0.9,"treeSize":10,"treesMost":90000,"scree":"#7a7660","soil":"#4a5236","grass":"#2e4f26","plain":"#a89880"},"view":{"sunAz":150,"sunEl":35,"exag":1,"strata":true,"exposure":0.6,"mist":0.4,"mistTop":0.4,"warm":true,"underCap":true,"softLines":true,"sideTex":true}};
  const sf = PRESETS.find((p) => p.id === 'stone-forest'); merge(sf.set, HIS);
}

// Buttes as the game's maker tuned it (2026-12-05, pasted from his "these settings" box; his eye on Monument Valley):
// every value of his but the map size and the view mode
merge(PRESETS.find((p) => p.id === 'buttes').set, {"world":8000,"height":480,"shapes":{"on":true,"seed":9,"scale":3000,"rough":0.5,"detail":1,"ridge":0.25,"warp":0.5,"plateau":0.95,"levels":6,"high":0.05,"steep":0.5,"bumps":30,"bumpSize":120,"outlets":8,"floor":0,"forms":true,"formSize":1710,"formCount":1,"formSpread":0.56,"formSpires":0.14,"formFloor":0.53,"island":false,"coast":0.8},"rock":{"on":true,"band":30,"contrast":1,"hardShare":0.45,"wobble":6,"wobbleSize":900,"dip":0,"dipDir":30,"cap":0.94,"capHard":25,"capOn":true,"patch":0,"patchSize":300,"joints":0.65,"jointSize":38,"hardColour":"#825a4f","softColour":"#875c4a","stripeColour":"#5b392f","capColour":"#885a49"},"rivers":{"on":true,"start":32,"time":4.5,"ramp":0.62,"m":0.71,"n":1.5,"spread":7,"deposit":1.5,"sedSoft":4.8,"cfl":1,"refill":24},"rain":{"on":true,"drops":7,"life":550,"inertia":0.66,"capacity":22,"erode":0.4,"deposit":0.43,"evap":0.01,"brush":1,"chutesOn":true,"chuteSpacing":30,"chuteDepth":12},"weather":{"on":true,"rounds":9,"settle":10,"wearOn":true,"wear":0.35,"fin":104,"frostOn":true,"frost":0.3,"frostHigh":0.6,"lower":0,"slotsOn":true,"slots":4,"slotReach":57,"slotsEverywhere":true,"slotsGone":1,"slotsBelow":0.51,"billowOn":true,"billow":8,"billowSize":30},"crumble":{"on":true,"iters":35,"hard":82.5,"soft":60,"scree":36,"creep":0.048,"boulders":true,"density":0.66,"size":26.5,"bigAtWall":true,"facets":true,"most":60000},"lakes":{"on":false,"depth":1.5,"smallest":0.0003,"sea":0},"colour":{"on":true,"green":0.35,"screeAmt":0.8,"flatPale":0.1,"noise":0.7,"wetLo":6,"siltGreen":0.2,"floorDark":0.35,"faceBands":0.3,"clump":10,"bench":0,"capOnly":true,"paleAt":0,"topGreen":0,"blocks":6,"trees":true,"treeDensity":0.25,"treeSize":3,"treesMost":90000,"scree":"#a8908a","soil":"#9a6650","grass":"#5c6448","plain":"#a89880"},"view":{"sunAz":150,"sunEl":22,"exag":1,"strata":true,"exposure":0.82,"mist":0,"mistTop":0.4,"warm":true,"underCap":true,"softLines":true,"sideTex":true}});

// (his three starts stay exactly as he tuned them: every later control at its AS_BEFORE value. Buttes keeps its forms as
// they were made then; the two without scattered forms take the new forms, should he switch them on)
export const HIS_STARTS = ['red-canyons', 'stone-forest', 'buttes'];
for (const id of HIS_STARTS) {
  const set = PRESETS.find((p) => p.id === id).set;
  merge(set, JSON.parse(JSON.stringify(AS_BEFORE)));
  if (!settingsFor(id).shapes.forms) set.shapes.formStand = true;
}
// (the four starts that are not his keep the even wear, the band colours and the hard colour edges they were made and
// judged with)
for (const id of ['layered-wall', 'badlands', 'hoodoos', 'upturned-fins']) merge(PRESETS.find((p) => p.id === id).set, { rivers: { uneven: 0 }, rock: { trueBands: false }, view: { softEdges: false } });

// THE SECOND STARTS (2026-12-06): each is one of the game's maker's own starts with a set of changes laid over it,
// worked over three rounds with a blind critic and his own answers. His own stay first, untouched; each of these sits
// beside the one it came from. They use what his do not: forms by width (skirts, ledges, tiers, clear of the edge),
// uneven wear, the wearing border, soft colour edges, true band colours.
//   Red canyons 2    the first round's version (the critic preferred it to the one with benches)
//   Stone forest 2   his rock garden taken toward his picture 11 (dark jagged rock in crowds, grass in the gaps)
//   Stone pillars    the pale towers of Zhangjiajie (it was "Stone forest 2" until he said which picture the rock
//                    garden is: a look of its own), now of many heights, each stepping down in tiers of cliff
//   Buttes 2         cliffs on gullied skirts (he likes them: its shape is left alone)
function second(from, id, name, note, changes) {
  const at = PRESETS.findIndex((p) => p.id === from) + PRESETS.filter((p) => p.from === from).length;
  PRESETS.splice(at + 1, 0, { id, name, note, from, set: merge(JSON.parse(JSON.stringify(PRESETS.find((p) => p.id === from).set)), changes) });
}
second('red-canyons', 'red-canyons-2', 'Red canyons 2', "Red canyons with a clearer pale cap on the tableland, quieter reds, a border that wears down, smaller fallen rocks, softer colour edges, the tableland's round pits filled to level pans, and uneven wear, so the rims break into bays of mixed sizes.",
  { rock: { capColour: '#a88f66' }, rivers: { edgeWear: true, uneven: 0.5 }, weather: { billow: 4, billowSize: 60 }, colour: { wetLo: 5.2, siltGreen: 1, faceBands: 0.25, blocks: 0 }, crumble: { density: 0.25, size: 7 }, lakes: { fillDry: 0.9, smallest: 0.001 }, view: { sat: 0.85, softEdges: true } });
second('stone-forest', 'stone-forest-2', 'Stone forest 2', "The stone forest with grass in the gaps and hollows, toward the rock garden picture: the same dark pointed rock in crowds and ridges, on green ground.",
  // (against the rock garden picture a blind critic preferred his own layout to one with more room between the crowds
  // and knobbier rock, and the green ground to his grey one: so this is his land, every shape as he tuned it, with
  // the green ground, no mist, a border that wears down and soft colour edges)
  // (fourth loop, the game's maker's words: the stones tall over some stretches and short or worn right down over
  // others, and smaller broken stones on the ground at the feet of the big ones; the rock's bands their true greys)
  { rivers: { edgeWear: true }, weather: { slotsTall: 0.85, slotsTallSize: 400 }, rock: { trueBands: true }, crumble: { density: 0.8, size: 8, blocky: true },
    colour: { scree: '#6f8a38', soil: '#5a7030', grass: '#4f7a2c' }, view: { mist: 0, softEdges: true } });
second('stone-forest', 'stone-pillars', 'Stone pillars', "Pale stone towers (as Zhangjiajie): several times taller than wide, of many heights, each broken along its joints into square-cut columns and stepping down in tiers of cliff with ledges where plants stand, green tops, forest on the floor between.",
  { shapes: { forms: true, formStand: true, formTall: 6.5, formSize: 60, formCount: 0.7, formSpread: 0.2, formSpires: 0, formFloor: 0.12, bumps: 3, bumpSize: 18, formLedge: 0.4, formSkirt: 0, formTiers: 3, formHeights: 0.6, formInside: true, formBlock: 16, formBroken: 0.04 }, weather: { wearOn: false, slotsOn: false }, colour: { topGreen: 1, blocks: 0, wetLo: 2, treeDensity: 1, rockPlants: 1, flora: true, floraKinds: 'scotsPine,ponderosa,oak,birch,bracken,groundFern' }, rivers: { edgeWear: true, time: 1.0, uneven: 0.7, n: 1.0 }, rock: { cap: 0.2, capColour: '#a39c88', hardColour: '#b2aa95', softColour: '#9a927e', stripeColour: '#8a8474', trueBands: true }, rain: { drops: 2, life: 150 }, crumble: { iters: 60, boulders: false }, height: 440, view: { softEdges: true, sat: 0.9, underCap: false, cracks: false, hardEdges: 1, bedSteps: 7, rough: 1.5, contrast: 0.6 } });
// (Bed steps stay ON for Stone pillars: the game's maker likes these fine lit-and-shaded lines, which break up the flat
// faces like bumps; they are not the solid black crack lines he had turned off.)
second('buttes', 'buttes-2', 'Buttes 2', "Buttes taken toward Monument Valley: sheer walls over about half of each butte, on wide sloping skirts of soft rock cut by gullies; a few stout flat-topped spires on their own cones; a plain red floor with a little scrub.",
  { height: 620, shapes: { formStand: true, formTall: 5.5, formFloor: 0.45, formSize: 1300, formCount: 0.8, formSpread: 0.7, formSpires: 0.25, formInside: true, formSkirt: 0.55 }, rivers: { edgeWear: true, uneven: 0.6 }, rock: { cap: 0.75, joints: 0.25, hardShare: 0.3, trueBands: true }, crumble: { hard: 89, soft: 38, scree: 34, iters: 60, density: 0.3, size: 7 }, weather: { fin: 22, wear: 0.2, frostOn: false, wearOn: false }, colour: { treeDensity: 0.3, treeSize: 3, green: 0.3, scree: '#9c6e58', wetLo: 6.2, blocks: 0, siltGreen: 0, grass: '#86705c' }, rain: { chutesOn: false }, view: { underCap: false, softEdges: true, sat: 0.88, hardEdges: 1, bedSteps: 9, rough: 4, contrast: 1, screeRough: 0.6 } });
// ISLAND CLIFFS (2026-12-06, a first sketch for the dinosaur game, for the game's maker to react to): an island
// standing in the sea on dark grey cliffs, a green top, rivers cutting down to the shore, a few stacks off it. Made
// with what the pillars got (hard edges, bed steps, broken blocks) and the island's own "Sea cliffs".
PRESETS.push({ id: 'island-cliffs', name: 'Island cliffs', sketch: true, note: 'A jungle island for the dinosaur game: a table mountain on dark grey cliffs, green over every slope a bush can hold on to, grey rock only on the sheer faces, coves and stacks. Two other islands of the same kind: type 12 or 44 for the seed under Shapes.',
  set: { world: 4000, height: 420,
    shapes: { seed: 7, island: true, coast: 0.8, seaCliff: 0.9, scale: 1200, rough: 0.6, ridge: 0.3, warp: 0.9, plateau: 0.97, levels: 2, high: 0.42, steep: 0.92, bumps: 9, bumpSize: 90 },
    rock: { band: 14, contrast: 0.6, hardShare: 0.6, cap: 0.45, capHard: 18, dip: 4, dipDir: 70, wobble: 14, wobbleSize: 700, joints: 0.8, jointSize: 34, trueBands: true, hardColour: '#484a48', softColour: '#3b3d3c', stripeColour: '#2f3131', capColour: '#50524e' },
    rivers: { time: 7, edgeWear: true, uneven: 0.9 }, rain: { drops: 3, chutesOn: false },
    weather: { wear: 0.3, fin: 40, frostOn: false, billow: 2, billowSize: 30 },
    crumble: { hard: 86, soft: 55, scree: 35, density: 0.6, size: 9, blocky: true, bigAtWall: false, screeWear: 1 },
    lakes: { on: true, sea: 0, fillDry: 0.9, smallest: 0.002 },
    colour: { green: 1, topGreen: 1, flatPale: 0.2, floorDark: 0.8, siltGreen: 0.8, faceBands: 0.6, blocks: 0, wetLo: 0.6, rockPlants: 1, flora: true, floraDark: 1, floraKinds: 'oak,beech,palm,treeFern,cycad,horsetail,groundFern,bracken', scree: '#3f5a2a', soil: '#34501f', grass: '#3a6a24', plain: '#6f7f52', treeDensity: 1, treeSize: 15, treesMost: 230000 },
    view: { sunEl: 38, exposure: 0.95, softEdges: true, cracks: false, hardEdges: 1, bedSteps: 5, underCap: false, mist: 0, rough: 2, wetFoot: 7, streaks: 0.6, screeRough: 0.8, contrast: 0.7 } } });
// (2026-12-07, the game's maker on the cut Buttes below: "the new ones just look kind of boxy and they have a lot of dark
// squares that dont look right toward thier tops. Im not sure its in the right direction. Plus I think the scree is more
// irregular on the old one, which I think looks better ... I'd hold off on accepting the new buttes." So the Buttes stay as
// they were, and the cut version stands beside them as its own start until he decides.)
second('buttes-2', 'buttes-cut', 'Buttes, cut', "Buttes taken toward Monument Valley: the cap rock cut along straight joints into buttresses and square columns with dark clefts between, flat tops with square rims, a few thumbs standing off the walls; sheer walls over about half of each butte, on skirts stepped into ledges and cut by gullies; a plain red floor with a little scrub.", {});
// EROSION 3 (2026-12-07). The game's maker, with the Buttes beside his own Monument Valley photograph: "Both of ours look
// like play dough compared to the real one. It would be great if we can get a lot more hard edges or maybe a shader
// technique can help get some contrast in there." and, on changing their shape: "When I said the shape is good I meant
// the overall basic shape. You can feel free to change the geometry". So the Buttes' cap rock is now cut along straight
// joints (Crumble: "Cliffs break along joints"): buttresses and square columns, clefts, wall ledges, thumbs, flat tops
// with square rims (the cap's bumps and billows off); the skirt stepped into ledges with rubble at the wall and the
// water run over it; ledges shaded on the slopes, uneven beds, richer rock colours. Kept: where the buttes stand, their
// sizes, about half cliff on half skirt, the skirts' irregular outline and their gullies, no dark cap line.
merge(PRESETS.find((p) => p.id === 'buttes-cut').set, { shapes: { bumps: 0 }, weather: { billowOn: false },
  crumble: { joints: 140, jointsTurn: 0, clefts: 0.5, wallLedges: 0.3, thumbs: 0.5, skirtSteps: 30, skirtRibs: 0.55, rubble: 0.6, blocky: true, density: 0.5, size: 9, screeWear: 0.4 },
  rock: { jointSize: 34, hardColour: '#8a523c', softColour: '#8c5a44', stripeColour: '#5e352a', capColour: '#8e563e' },
  view: { slopeBeds: 0.9, bedUneven: 1, rough: 3, contrast: 0.9, sat: 1.02, exposure: 0.9, sunEl: 20 } });
// And the island, beside his jungle picture: the cliffs "as green as my picture", trees "in patches reaching up from the
// forest. Having random dots looks bad. Although steeper should have a big effect." So: wider patches with the rock
// green under them, only clinging kinds on steep rock (the hazel bush added), deeper greens, darker brown-grey rock with
// uneven beds and streaks from the ledges, a wave-cut step at the shore, the Normal tier at arm's length.
merge(PRESETS.find((p) => p.id === 'island-cliffs').set, {
  colour: { patchWide: 1, mossUnder: 1, clingers: true, floraDeep: 1, floraKinds: 'oak,beech,palm,treeFern,cycad,horsetail,groundFern,bracken,hazel', treesMost: 300000 },
  rock: { hardColour: '#3b3733', softColour: '#2e2b28', stripeColour: '#22201e', capColour: '#45413b' },
  lakes: { waveStep: 1.5 }, view: { bedUneven: 1, floraClose: 'normal', streaks: 0.8, contrast: 0.45 } });
// ("Limit spikes" is on for every start, his own three too: nothing thin stands tall and alone on the finished land.
// Measured on his three at 1024 cells (rigs/erosion-2/probe_needles.cjs): Buttes, nothing to remove; Red canyons, only
// the thin teeth of the wall at the map's edge; Stone forest, 145 needles one or two cells wide, the tallest cut 31 m,
// and the edge's teeth. Nothing wider than two cells is touched anywhere.)
for (const p of PRESETS) merge(p.set, { shapes: { spikeOn: true } });

// (The dark line under the cap is a tool, not for a finished land: the game's maker, 2026-12-06: "The line I didn't
// like was the large black cap line that went around at the same height on everything. That's fine as a tool, but
// not on the finished product." So it is off in every start, his own three too, and for new and random lands; the
// switch stays under Light and beside the cap's settings. Settings pasted with it on keep it on.)
for (const p of PRESETS) p.set.view = { ...(p.set.view || {}), underCap: false };

// (The game's maker opened "Buttes" expecting the latest and met his own earlier one, with the pale round skirts he
// no longer likes: so the plain name goes to the version he prefers, with the eroded skirts, and his earlier one
// keeps its place beside it, named as earlier. The ids stay as they were.)
PRESETS.find((p) => p.id === 'buttes-2').name = 'Buttes';
PRESETS.find((p) => p.id === 'buttes').name = 'Buttes (earlier)';

// (2026-12-07, the game's maker on his own first three starts: "You dont need to maintain mine. I was just trying to
// find a good starting point." and "You can just replace, no need to maintain 2". So the plain names go to the newer
// versions and his first three leave the row. They stay in this list, hidden, because the newer ones are laid over
// them and the tests hold them to his numbers.)
for (const id of HIS_STARTS) PRESETS.find((p) => p.id === id).hidden = true;
PRESETS.find((p) => p.id === 'red-canyons-2').name = 'Red canyons';
PRESETS.find((p) => p.id === 'stone-forest-2').name = 'Stone forest';
PRESETS.find((p) => p.id === 'buttes-2').name = 'Buttes';
// EROSION 4 (2026-12-07). The game's maker, with the Buttes beside his Monument Valley photograph: "I feel like to get
// it looking closer to that picture we need to add some plant life to the flat areas. Maybe we should incorporate the sky
// lab into the erosion lab as well because the real monument valley picture looks great because of the blue sky, white
// clouds, reddish rocks, and the green in the lowlands. It seems like they somehow look just bigger too. I think trying to
// bring in more colors should be the next step." and, on the light: "Keep the old shapes and their rough scree; try
// sharper light and shade for the hard edges". So this start is the Buttes' own land, every shape as it is, drawn under
// the Sky Lab's sky with its clouds, in the colours picked from his photograph (red rock, green lowlands), with scrub and
// small trees on the flats, sharper sun and shade, haze that turns far rock bluer and a far plain to the horizon. It
// stands BESIDE the Buttes, which stay exactly as they are.
second('buttes-2', 'buttes-colour', 'Buttes in colour', "The Buttes' own land under a deep blue sky with white heaped clouds: red rock, green scrub and junipers on the flats (thickest where the water gathers), sharp sun and shade, far buttes hazed blue, a plain running on to the horizon.", {});
merge(PRESETS.find((p) => p.id === 'buttes-colour').set, {
  rock: { hardColour: '#8c4a34', softColour: '#93533a', stripeColour: '#5e3226', capColour: '#8a4a33' },
  colour: { green: 1, wetLo: 3.6, siltGreen: 0.7, clump: 12, floorDark: 0.5, soil: '#a65c3c', scree: '#a0664a', grass: '#5e6040',
    flora: true, floraKinds: 'juniper,sagebrush', floraDark: 1, floraDeep: 1, treeDensity: 1, treeSize: 2, treesMost: 300000, scrub: 0.9 },
  view: { sky: true, skyCloud: 0.26, skyCloudSize: 1.5, horizon: true, farHaze: 0.9, sunShadow: 1, deepShade: 0.45, bounce: 1, plantReach: 1200, sunEl: 13, sunAz: 125, contrast: 0.7, sat: 1, grass: 'normal', grassColour: 'patches' } });
// (its home view: from the floor toward the biggest buttes, the first of the Buttes' four compare cameras)
PRESETS.find((p) => p.id === 'buttes-colour').home = { world: 8000, pos: [0, 538.56, 3760], yaw: 0, pitch: -0.0997 };

// THE DINOSAUR ISLAND (2026-12-08). The game's maker: "I think our island needs some water too. Btw, are we able to change
// the seed and get different islands? I think that might be kind of cool to procedural generate it. Can we use the
// erosion lab to figure out where rivers and ponds are? I think our island needs at least one sandy beach also." So this
// is Island cliffs (which stays exactly as it is, beside it) with fresh water the lab finds itself, rivers wherever its
// own water count is big enough, running to the sea, drawn as water, ponds and lakes in the hollows; and beaches: arcs
// of the coast coming down low and gentle to the sea, with sand to the water and the shallows. The Seed under Shapes
// makes other islands of the same kind. Its land file (Starts: "Bake land file") is what the Real-time Ecosystem Lab runs on.
second('island-cliffs', 'dino-island', 'Dinosaur island', 'The jungle island of Island cliffs with fresh water and beaches: rivers wherever enough of the land drains, running down to the sea, ponds and lakes in the hollows, and sandy beaches in bays where the land comes down low to the water. Another island for every seed under Shapes.', {
  shapes: { beaches: 3, beachLong: 0.1, beachWide: 90, beachBack: 700 }, rivers: { time: 3.5, wayUp: true, join: true },
  lakes: { rivers: true, riverArea: 0.02, springs: true, sand: true, sandTop: 4, smallest: 0.0003, depth: 1, fillDry: 0.5, biggest: 1.5, sandAll: true, springFar: 600 }, colour: { sand: '#eee0b8' } });
// (DINO VIEW 4, 2026-12-22: its rock is the Dino Lab's, from the one place both labs take it, rocklook.js: the pale limestone, darker
// in broad stretches. The game's maker, asked whether this island should get the paler rock too: "Dang, I think both look good. I wonder
// if somewhere in between might look better? I kind of want to see some variance too, like some large scale noise that
// blends those colors". Only the colours: the land and its file are as they were. Rock tone at 0% and variance at 0% is the old dark rock.)
{ const c = colours('erosion'); merge(PRESETS.find((p) => p.id === 'dino-island').set, { rock: { hardColour: c.hard, softColour: c.soft, stripeColour: c.stripe, capColour: c.cap, tone: ROCK.tone, vary: ROCK.vary } }); }
// EROSION 7 (2026-12-10). The game's maker, asked whether the plants, grass, sky and shadows of "Buttes in colour" should
// come to every start, each with plants that suit it: "Yeah I think the erosion lab should bring in plants, grass, sky and
// shadows." Earlier, on starts: "You can just replace, no need to maintain 2"; on plants: "in patches reaching up from the
// forest. Having random dots looks bad. Although steeper should have a big effect"; on grass: "more grasses would help
// too", patches of green and more yellow, some shorter. So every visible start now has, as "Buttes in colour" has them:
// the Sky Lab's sky with white clouds, the far plain (the sea round an island), sharp sun shadows, deep shade in the
// hollows, warm light thrown up from the floor, haze toward the sky's own colour far off, grass near and far in green and
// gold patches with shorter patches among it, and the Flora Library's own plants: the desert's on the red rock (junipers
// and sage, scrub on the flats, pines in Bryce's hollows), pines and the like in the stone forest and the fins, and the
// islands' and the pillars' own kinds as they were. The red-rock and forest starts' plants stand in patches thinning on
// steep ground ("Plants in patches"). Each start's land is untouched (stages 1 to 7); only its colour stage's plants and
// its drawing change. Each start's look before this is kept, hidden, as "<name> (earlier)" (id "<id>-earlier"), so
// nothing is lost: ?start=<id>-earlier brings it back. "Buttes in colour" itself is as it was.
export const SKY_LOOK = { sky: true, skyCloud: 0.26, skyCloudSize: 1.5, skyHaze: 0.7, horizon: true, farHaze: 0.9, sunShadow: 1, deepShade: 0.45, bounce: 1, plantReach: 1200, grass: 'normal', grassColour: 'patches' };
// (the plants: the desert's scrub rule with its kinds, or the forest's with its kinds; one plant to about every 8 m
// tried, whatever the land's size (Tree size only sets that spacing for the library's plants), in patches)
const DESERT = (kinds, scrub = 0.9) => ({ trees: true, flora: true, floraKinds: kinds, floraDark: 1, floraDeep: 1, treeDensity: 1, treeSize: 17, treesMost: 300000, scrub, floraPatch: 1 });
const FOREST = (kinds, density = 1) => ({ trees: true, flora: true, floraKinds: kinds, floraDark: 0.6, floraDeep: 1, treeDensity: density, treesMost: 300000, floraPatch: 1 });
export const NEW_LOOK = {
  // (pinyon-and-juniper country: junipers in the washes and canyon floors, sage on the benches)
  'red-canyons-2': { colour: DESERT('juniper,sagebrush') },
  // (a pale dry wall where little grows: the scrub at its thickest so the few plants it has show)
  'layered-wall': { colour: DESERT('juniper,sagebrush', 1) },
  // (badlands hold little: sage and a few junipers, thinner)
  badlands: { colour: DESERT('sagebrush,juniper', 0.6) },
  'buttes-2': { colour: DESERT('juniper,sagebrush') },
  'buttes-cut': { colour: DESERT('juniper,sagebrush') },
  // (Bryce: ponderosa pines in the hollows below the rim, junipers and sage on the slopes)
  hoodoos: { colour: DESERT('ponderosa,juniper,sagebrush') },
  // (a cooler stone forest: pines, spruce, juniper bushes, bracken on the steeper ground, grass in the gaps)
  'stone-forest-2': { colour: FOREST('scotsPine,spruce,juniper,bracken', 0.9) },
  // (the Garden of the Gods: dense dark juniper with ponderosa pines; Tree size keeps its old spacing, about 6 m)
  'upturned-fins': { colour: FOREST('juniper,ponderosa') },
  // (the pillars and the two islands keep their own plants exactly: pines and broadleaf on the pillars; ferns, palms,
  // cycads and broadleaf on the islands)
  'stone-pillars': {}, 'island-cliffs': {}, 'dino-island': {},
};
// (an island's: no far mesas, the sea to the horizon; a little less warm light thrown up, the floor there being the island's
// green and sand, not a red plain; the grass's patches in a wet land's greens, "lush")
const LOOK_VIEW = { 'island-cliffs': { bounce: 0.5, grassColour: 'lush' }, 'dino-island': { bounce: 0.5, grassColour: 'lush' } };
// (their home views: from over a corner, kilometres off, a land is a block on the far plain, its haze washing it out; so,
// as "Buttes in colour" is, each is seen from inside, 80 m over open ground near a place a person could stand, looking
// at the tallest rock nearby with the sun behind (found by rigs/erosion-7/shoot.cjs); the Buttes from the floor, as
// "Buttes in colour"; the islands as before, from over a corner, the sea all round them)
const HOMES = {
  'red-canyons-2': { world: 8000, pos: [311.7, 345.5, -2491.2], yaw: 0.5236, pitch: -0.22 },
  'layered-wall': { world: 2000, pos: [-162.1, 147.6, -107.2], yaw: 2.0944, pitch: -0.22 },
  'badlands': { world: 8000, pos: [-2813.1, 392.7, -2515.0], yaw: 0.7854, pitch: -0.22 },
  'hoodoos': { world: 2500, pos: [459.4, 211.4, -28.3], yaw: 1.3090, pitch: -0.22 },
  'stone-forest-2': { world: 2000, pos: [160.1, 187.2, -429.9], yaw: 1.0472, pitch: -0.22 },
  'stone-pillars': { world: 2000, pos: [59.2, 405.1, -401.6], yaw: 1.3090, pitch: -0.22 },
  'upturned-fins': { world: 1500, pos: [264.9, 117.4, -276.4], yaw: 2.0944, pitch: -0.22 },
  'buttes-2': PRESETS.find((p) => p.id === 'buttes-colour').home, 'buttes-cut': PRESETS.find((p) => p.id === 'buttes-colour').home,
};
for (const [id, add] of Object.entries(NEW_LOOK)) {
  const p = PRESETS.find((q) => q.id === id);
  PRESETS.push({ id: id + '-earlier', name: p.name + ' (earlier)', note: p.note, from: id, earlier: true, hidden: true, ...(p.home ? { home: p.home } : {}), set: JSON.parse(JSON.stringify(p.set)) });
  merge(p.set, { colour: add.colour || {}, view: { ...SKY_LOOK, ...(LOOK_VIEW[id] || {}) } });
  if (HOMES[id]) p.home = HOMES[id];
}
