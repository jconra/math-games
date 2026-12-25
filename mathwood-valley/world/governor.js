// THE GOVERNOR (Mathwood Valley): the game watches how fast it really runs on this machine and turns its DIALS up while
// there is room, and down when there isn't. On potato the valley starts bare (nothing decorative, the old horse); on a
// strong gaming PC it climbs till every horse is the new one, the roads are busy with travellers and every plant and
// decoration is in.
//
// THE GOVERNOR ITSELF IS SHARED: shared/governor.js holds the rules and the numbers (how it measures the real frame rate,
// when it adds and takes away, the two lanes, the curtains, the climb back up, no flapping, the memory for each graphics
// card, the address-bar switches), as they were here; shared/GOVERNOR.md says how a game hands it its tables. This file
// is Mathwood's tables, and keeps every name Mathwood's files import.
//
// THE GAME'S MAKER'S RULES (2026-10-27): "start adding things at > 60 and take away things at < 50. Also, things taken away
// should only be behind the player or occluded. And things added should be from a node like a door or the road out of sight."
// MATHWOOD'S TWO LANES:
//   PEOPLE (travellers, wagons, townsfolk, chickens, the far figures): the fast lane, turned while playing. Nothing
//     vanishes or pops in view: a new one comes in from out of sight (a road's end, a stretch of road out of view, a door),
//     and one taken away goes only once it is out of sight (behind the camera, behind a building or a rise, far off), or
//     through a door; until then it waits its turn (each system keeps to it: src/sight.js).
//   SCENERY (resolution, shadows, grass and plants, lawn, stones, trees, ground, clouds, sunbeams, decorations, the horse's
//     look, fences): the slow lane. It can't come in through a door, so it changes only at a moment that hides the change
//     (a CURTAIN): the title screen, a menu or counter open (the game paused), inside the cabin, deep in the woods at the
//     valley's ends ('mist': in among the trees there, in the ground fog, where the view is short; it was a bank of mist
//     there that hid everything). The resolution only on the title and there (a paused screen would go blank).
//
// THE DIALS: everything the governor can turn, each with its levels (lowest first) and what a level costs (GOVERNOR.md,
// the notes kept beside the game's rigs).
// THE LADDERS: one order for each lane. Each step turns one dial up one level; going up the next step is added, going down
// the last one taken away. A tier is a pair of rungs: potato starts at 0, 0 (bare); normal and gaming at the rungs that
// look as those tiers looked before the governor. Past gaming: more grass, more people, more of everything.
// The reload dials (the land's mesh, the screen's smoothing, the models' pictures, the shadow map itself) follow the BAND
// the scenery rung is in (potato, normal, gaming), chosen at load from the rungs remembered for this graphics card
// (world/quality.js), so the next load starts right.
//
//   const G = makeGovernor({ renderer, quality })   (src/world.js makes it and attaches it: W.governor)
//   G.on(dial, fn), G.limit(dial, most, why, reload), G.level(dial), G.value(dial), G.set(scenery, people, why),
//   G.pin(tier | null), G.work(t0), G.state()   as shared/governor.js says
//   G.scenery, G.people   the two rungs
//   G.scene = () => 'title' | 'play' | 'paused' | 'cabin' | 'away'   set by the game (src/main.js): where the curtains are
//   window.MVGOV          the governor, for rigs and the console
import { governorFor } from '../../shared/governor.js';
import { recall, remember, saveTier, savedTier } from './quality.js';

// ── THE DIALS ────────────────────────────────────────────────────────────────────────────────────────────────────
// lane: 'people' (live, out of sight) or 'scenery' (at a curtain); live: 'live', or 'hook' (the system that owns it
// decides how: a helper wires it)
export const DIALS = {
  ratio: { label: 'Resolution', lane: 'scenery', live: 'live', about: 'pixels drawn per screen pixel (never more than the screen has); only on the title or in the mist',
    levels: [{ name: '0.5x', v: 0.5 }, { name: '0.75x', v: 0.75 }, { name: '1x', v: 1 }, { name: '1.5x', v: 1.5 }, { name: '2x', v: 2 }] },
  shadows: { label: 'Shadows', lane: 'scenery', live: 'live', about: 'the sun\'s real shadows: the map\'s size, how far round you, and whether the plants cast them',
    levels: [{ name: 'off', v: { off: true } }, { name: '512/40 m', v: { size: 512, range: 40, plants: false } }, { name: '1024/60 m', v: { size: 1024, range: 60, plants: false } },
      { name: '2048/70 m', v: { size: 2048, range: 70, plants: false } }, { name: '2048/70 m +plants', v: { size: 2048, range: 70, plants: true } }, { name: '4096/90 m +plants', v: { size: 4096, range: 90, plants: true } }] },
  grass: { label: 'Grass & plants', lane: 'scenery', live: 'live', about: 'the meadow plants (and painted flowers among them): how many, out to how far, meshes out to `near` (imposters past it)',
    levels: [{ name: 'none', v: { count: 0, near: 0, radius: 90, farX: 1.8 } }, { name: '2,900 far', v: { count: 2900, near: 0, radius: 90, farX: 1.8 } },
      { name: '5,000', v: { count: 5000, near: 40, radius: 115, farX: 2.4 } }, { name: '7,000', v: { count: 7000, near: 70, radius: 140, farX: 3.1 } },
      { name: '16,000', v: { count: 16000, near: 85, radius: 210, farX: 3.1 } }, { name: '30,000', v: { count: 30000, near: 100, radius: 290, farX: 3.1 } },
      { name: '45,000 thick', v: { count: 45000, near: 110, radius: 300, farX: 3.1 } }, { name: '60,000 thicker', v: { count: 60000, near: 120, radius: 330, farX: 3.1 } }] },
  lawn: { label: 'Lawn grass', lane: 'scenery', live: 'live', about: 'the short grass tufts on the bare ground near you',
    levels: [{ name: 'none', v: { radius: 0, density: 0 } }, { name: '25 m', v: { radius: 25, density: 0.7 } }, { name: '40 m', v: { radius: 40, density: 1 } },
      { name: '60 m', v: { radius: 60, density: 1 } }, { name: '75 m thick', v: { radius: 75, density: 1.2 } }, { name: '90 m thicker', v: { radius: 90, density: 1.4 } }] },
  stones: { label: 'Stones', lane: 'scenery', live: 'live', about: 'the share of the loose stones drawn (the creeks\' first; more than were laid needs a reload)',
    levels: [{ name: 'none', v: 0 }, { name: 'a quarter', v: 0.25 }, { name: 'half', v: 0.5 }, { name: 'all', v: 1 }] },
  trees: { label: 'Trees up close', lane: 'scenery', live: 'live', about: 'how far out trees are real models (imposters past it)',
    levels: [{ name: 'imposters', v: { at: 0, band: 0 } }, { name: '60 m', v: { at: 60, band: 40 } }, { name: '150 m', v: { at: 150, band: 120 } },
      { name: '260 m', v: { at: 260, band: 140 } }, { name: '350 m', v: { at: 350, band: 160 } }, { name: '450 m', v: { at: 450, band: 180 } }] },
  ground: { label: 'Ground detail', lane: 'scenery', live: 'live', about: 'the ground\'s shader: the anti-repeat tiling, the leaves and twigs painted on it, the far detail, the water\'s waves',
    levels: [{ name: 'plain', v: { hexOn: 0, stampOn: 0, stampFar: 12, farOn: 0, wWaveOn: 0 } }, { name: 'tiled', v: { hexOn: 1, stampOn: 0, stampFar: 12, farOn: 0, wWaveOn: 0 } },
      { name: 'leaves 12 m', v: { hexOn: 1, stampOn: 1, stampFar: 12, farOn: 0, wWaveOn: 0 } }, { name: 'leaves 30 m, waves', v: { hexOn: 1, stampOn: 1, stampFar: 30, farOn: 0, wWaveOn: 1 } },
      { name: 'leaves 73 m, far detail', v: { hexOn: 1, stampOn: 1, stampFar: 73, farOn: 1, wWaveOn: 1 } }] },
  sky: { label: 'Clouds', lane: 'scenery', live: 'live', about: 'the cloud dome (off: a plain sky colour)', levels: [{ name: 'off', v: false }, { name: 'on', v: true }] },
  beams: { label: 'Sunbeams', lane: 'scenery', live: 'live', about: 'shafts of light from a low sun (a full-screen pass)', levels: [{ name: 'off', v: false }, { name: 'on', v: true }] },
  props: { label: 'Decorations', lane: 'scenery', live: 'live', about: 'the town\'s decorative props (barrels, crates, gardens, benches, flower beds)', levels: [{ name: 'off', v: false }, { name: 'on', v: true }] },
  // (the code-built buildings, world/objects/codebuildings.js: past this distance only their outsides are drawn, dark
  // cards in their doorways and windows; inside it their rooms, furniture, goods and props too)
  // (measured from the nearest of its doorways, the camera's or the player's: past it the far look, the wood and one
  // merged trim, objects/codebuild.js FAR TRIM. The insides come and go by the player's distance alone: GOVERNOR.md
  // Interiors)
  outsides: { label: 'Building outsides', lane: 'scenery', live: 'live', about: 'how near a doorway of the code-built buildings their outsides are drawn in full (past it: the wood and one merged trim) and their outdoor props',
    levels: [{ name: '15 m', v: 15 }, { name: '30 m', v: 30 }, { name: '50 m', v: 50 }, { name: '90 m', v: 90 }] },
  // (each inside part's priority: objects/codebuild.js PROP_PRI; potato keeps to the rooms and what a walker goes round)
  insideDetail: { label: 'Inside detail', lane: 'scenery', live: 'live', about: 'the code-built buildings\' insides loaded up to this priority: 1 the rooms, counters, shelves and furniture; 2 the goods, barrels and crates; 3 the clutter and the pictures on the walls',
    levels: [{ name: 'needed', v: 1 }, { name: 'normal', v: 2 }, { name: 'all', v: 3 }] },
  // (a window's view arc, world/objects/codebuildings.js ARC: the room behind the glass loaded, in 3D, as the player
  // comes into the arc in front of it looking that way; else the picture taken of it)
  windowArc: { label: 'Window view', lane: 'scenery', live: 'live', about: 'what the code-built buildings\' see-through windows show in front of them: the picture taken of the room, the room itself with its priority-1 parts, or the whole room',
    levels: [{ name: 'pictures', v: 0 }, { name: 'rooms', v: 1 }, { name: 'full', v: 3 }] },
  // (look: which HORSE_LOOK distances the new horse keeps (src/actors/horses.js); player: the player's own horse, the old
  // pack horse or the new one; pen: how many horses in the pen behind the stable (src/horsepen.js, ~22k triangles each up
  // close), penFar: the pen's horses always in their far look; every: every horse in the valley the new one (the road
  // riders' and the wagon teams' too). The horse helper wires it: GOVERNOR.md, Hooks)
  horse: { label: 'Horses', lane: 'scenery', live: 'hook', about: 'the horses: the player\'s own (old pack horse or the new one), the new horse\'s look distances, the pen behind the stable (how many, far look only), every horse in the valley new (src/actors/horses.js, src/player.js, src/horsepen.js wire it)',
    levels: [{ name: 'old', v: { look: 'potato', player: 'old', pen: 2, penFar: true, every: false } }, { name: 'far', v: { look: 'potato', player: 'new', pen: 3, penFar: true, every: false } },
      { name: 'normal', v: { look: 'normal', player: 'new', pen: 4, penFar: false, every: false } }, { name: 'gaming', v: { look: 'gaming', player: 'new', pen: 4, penFar: false, every: false } },
      { name: 'every', v: { look: 'gaming', player: 'new', pen: 4, penFar: false, every: true } }] },
  fences: { label: 'Fences', lane: 'scenery', live: 'hook', about: 'one: the one plain fence everywhere (fewest draws); plain: the styled fences, half-size pictures, no normal maps; styled; detailed: with normal maps (world/objects/fences.js wires it)',
    levels: [{ name: 'one', v: 'one' }, { name: 'plain', v: 'plain' }, { name: 'styled', v: 'styled' }, { name: 'detailed', v: 'detailed' }] },
  travellers: { label: 'Travellers', lane: 'people', live: 'live', about: 'riders and hikers on the road: on it at once / drawn as real people / made within (m)',
    levels: [{ name: '3', v: { most: 3, made: 2, show: 120 } }, { name: '6', v: { most: 6, made: 3, show: 140 } }, { name: '8', v: { most: 8, made: 4, show: 160 } },
      { name: '10', v: { most: 10, made: 5, show: 240 } }, { name: '14', v: { most: 14, made: 7, show: 270 } }, { name: '20', v: { most: 20, made: 9, show: 290 } },
      { name: '30', v: { most: 30, made: 12, show: 310 } }, { name: '45', v: { most: 45, made: 14, show: 330 } }, { name: '60', v: { most: 60, made: 16, show: 350 } }] },
  wagons: { label: 'Wagons', lane: 'people', live: 'live', about: 'wagons on the road at once / drawn at once',
    levels: [{ name: '4', v: { most: 4, made: 2 } }, { name: '5', v: { most: 5, made: 3 } }, { name: '6', v: { most: 6, made: 4 } }, { name: '7', v: { most: 7, made: 5 } }, { name: '8', v: { most: 8, made: 6 } }] },
  townsfolk: { label: 'Townsfolk', lane: 'people', live: 'live', about: 'the most of the town\'s people out at once (by day)',
    levels: [{ name: '4', v: 4 }, { name: '7', v: 7 }, { name: '10', v: 10 }, { name: '13', v: 13 }, { name: '16', v: 16 }] },
  chickens: { label: 'Chickens', lane: 'people', live: 'live', about: 'chickens about the town', levels: [{ name: '4', v: 4 }, { name: '8', v: 8 }, { name: '12', v: 12 }, { name: '16', v: 16 }] },
  saloon: { label: 'Saloon crowd', lane: 'people', live: 'live', about: 'the townsfolk in the saloon\'s hall at most while the band plays (src/saloonfolk.js: they come and go by its doors)',
    levels: [{ name: '2', v: 2 }, { name: '4', v: 4 }, { name: '6', v: 6 }, { name: '8', v: 8 }, { name: '10', v: 10 }] },
  crowd: { label: 'Far figures', lane: 'people', live: 'live', about: 'travellers and wagons past the drawn ones shown as cheap far figures, out to (m): src/crowd.js',
    levels: [{ name: '320 m', v: 320 }, { name: '450 m', v: 450 }, { name: '600 m', v: 600 }, { name: '850 m', v: 850 }] },
};
// THE RELOAD DIALS: fixed at load by the band (potato, normal, gaming); what each band means is in the systems' own
// tables (world/valley.js TIER_SET and the files named)
export const RELOAD = {
  antialias: { label: 'Screen smoothing', by: ['off', 'on', 'on'], where: 'world/quality.js wantAntialias (src/main.js)' },
  land: { label: 'Land mesh & ground shader', by: ['lite: a quarter of the points, flat colours', 'full', 'full'], where: 'world/valley.js TIER_SET.lite' },
  shadowMap: { label: 'Shadow map at all', by: ['none', 'yes', 'yes, plants built to cast'], where: 'world/valley.js TIER_SET.shadow' },
  treeModels: { label: 'Tree models', by: ['low pine, sparse, 45% of the trees', 'sparse', 'coarse'], where: 'world/valley.js TIER_SET.forest, treeShare' },
  buildings: { label: 'Building pictures', by: ['small; code-built: half-size signs and goods, one wood sheet', 'small', 'full'], where: 'world/objects/village.js lo, world/objects/codebuildings.js' },
  camps: { label: 'Camp pictures', by: ['1024', '1024', 'full'], where: 'src/camps.js' },
  builds: { label: 'Windmill & bridge models', by: ['low', 'lo pictures', 'full'], where: 'src/windmilljob.js, src/bridgejob.js' },
  board: { label: 'Jobs board picture', by: ['half', 'full', 'full'], where: 'src/jobsboard.js' },
  stoneShapes: { label: 'Stone shapes', by: ['20 faces, no pictures, 1,500', '20 faces, 14,000', '80 faces, 26,000'], where: 'world/valley.js stoneShapes, TIER_SET.stones' },
  paving: { label: '3D paving stones', by: ['painted only', '3D near', '3D near'], where: 'world/valley.js TIER_SET.paving3D' },
};

// ── THE LADDERS (the order going up; going down is the same, backwards) ────────────────────────────────────────────
// '|normal' and '|gaming' mark where those tiers start: the rung after every step above it is the tier's own look.
export const LADDERS = {
  // the slow lane: the resolution's big jumps where a band begins (each is most of a fill-bound machine's frame)
  scenery: [
    ['grass', 1], ['ground', 1], ['stones', 1], ['horse', 1], ['fences', 1], ['ratio', 1], ['sky', 1], ['trees', 1], ['lawn', 1],
    ['ratio', 2], ['shadows', 1], ['grass', 2], ['ground', 2], ['stones', 2], ['beams', 1], ['props', 1], ['outsides', 1], ['insideDetail', 1], ['windowArc', 1], ['grass', 3], ['lawn', 2],
    ['ground', 3], ['trees', 2], ['shadows', 2], ['horse', 2], ['fences', 2], ['stones', 3], ['ratio', 3],
    '|normal',
    ['grass', 4], ['trees', 3], ['lawn', 3], ['shadows', 3], ['ground', 4], ['grass', 5], ['shadows', 4], ['horse', 3], ['outsides', 2], ['insideDetail', 2], ['windowArc', 2], ['fences', 3], ['ratio', 4],
    '|gaming',
    ['grass', 6], ['lawn', 4], ['trees', 4], ['shadows', 5], ['grass', 7], ['horse', 4], ['outsides', 3], ['lawn', 5], ['trees', 5],
  ],
  // the fast lane: people first (the game's maker: "Id love to see more pairs of mounted riders and hikers")
  people: [
    ['travellers', 1], ['chickens', 1], ['townsfolk', 1], ['wagons', 1], ['travellers', 2], ['wagons', 2], ['chickens', 2], ['saloon', 1],
    '|normal',
    ['travellers', 3], ['townsfolk', 2], ['wagons', 3], ['crowd', 1], ['saloon', 2],
    '|gaming',
    ['travellers', 4], ['townsfolk', 3], ['crowd', 2], ['chickens', 3], ['saloon', 3], ['travellers', 5], ['townsfolk', 4], ['wagons', 4], ['travellers', 6],
    ['crowd', 3], ['saloon', 4], ['travellers', 7], ['travellers', 8],
  ],
};

// ── MATHWOOD'S GOVERNOR ──────────────────────────────────────────────────────────────────────────────────────────
const K = governorFor({
  // (world/quality.js: where the rungs and a chosen tier are kept; its own functions by name, so a browser still holding an
  // old copy of that file goes on working with this one)
  memory: { lanes: { slow: 'scenery', fast: 'people' }, recall, remember, saveTier },
  dials: DIALS, ladders: LADDERS, reload: RELOAD,
  // THE CURTAINS (src/main.js says the first four): on the title the scenery walks by the frame rate itself, the town's
  // backdrop being the valley without its people
  curtains: { title: { steps: true }, paused: {}, cabin: {}, away: {}, mist: {} },
  // the resolution can't change behind a paused screen: it would go blank
  waits: { ratio: ['title', 'mist'] },
  // deep in the woods' ground fog at the valley's ends (W.fogAt; how deep: GOV.mist)
  place: (said, W, GOV) => (said === 'play' && W && W.fogAt && W.camTarget && W.fogAt(W.camTarget.x, W.camTarget.z) >= GOV.mist ? 'mist' : said),
  rules: { mist: 0.85 },       // how deep in the woods' ground fog at the valley's ends the camera must be to count as a curtain (W.fogAt)
  heardFirst: 'travellers',    // (the road folk in: the game proper is running)
  handle: 'MVGOV', words: { playing: 'riding' },
  overlay: { className: 'mv-gov', short: { ratio: 'res', shadows: 'shadow', grass: 'grass', lawn: 'lawn', stones: 'stones', trees: 'trees', ground: 'ground', sky: 'clouds', beams: 'beams', props: 'props', outsides: 'outsides', insideDetail: 'inside', windowArc: 'windows', horse: 'horse', fences: 'fences', travellers: 'road', wagons: 'wagons', townsfolk: 'town', chickens: 'hens', crowd: 'far' } },
});
export const { makeGovernor, GOV, LANES, STEPS, TOP, START, LADDER_V, bandOf, bandPos, levelsAt, rungWords } = K;
export { savedTier };
