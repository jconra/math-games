// THE GOVERNOR'S TABLES FOR THIS GAME (shared/governor.js, shared/GOVERNOR.md): every costly thing of the three labs the game stands on
// hangs on one dial of one table, so what this machine can't carry is given up and comes back when there is room. The game's
// maker: "Any settings that are expensive should be able to be sacrificed, like shadows, if needed."
//   animals   the lane that may change while you play: how many animals are the full moving model (they change over far off, or as they
//             are out of view: labs/dino/bodies.js)
//   scenery   everything else: only at a moment that hides it. Two here: the white of the experiment's flash, and standing in the
//             control room with its door shut (HIDDEN, below)
// A number in the address (?q=potato|normal|gaming) pins a tier, as in the labs.
import { memoryFor } from '../../shared/quality.js';
import { governorFor, dialsFrom } from '../../shared/governor.js';
import { DIALS as ISLAND, BUILT } from '../../labs/dino/dials.js?v=7';
import { DIALS as LAB } from '../../labs/wormhole/dials.js?v=3';
import { DIALS as HOLO } from '../../labs/holo-ui/dials.js?v=2';

export const MEMORY = memoryFor({ rungs: 'mathozoic.governor', choice: 'mathozoic.quality', lanes: { slow: 'scenery', fast: 'animals' } });

// A LAB'S DIAL AS THIS GAME TURNS IT. The governor's potato is every dial at its lowest step, so a dial whose lab has it higher than
// that on potato is either cut from below (from: the lab's step that is this game's lowest) or let go lower (its tiers given)
const as = (d, { from = 0, tiers = d.tiers.map((t) => Math.max(0, t - from)) } = {}) => ({ name: d.name, label: d.label, about: d.about, steps: d.steps.slice(from), values: d.values.slice(from), tiers, get step() { return d.step - from; }, get value() { return d.value; }, set: (s) => d.set(s + from) });
// (the planning view's own: from how far off the middle of the picture the sunk trees are left as light)
export const PLANNED = { name: 'planMarks', label: 'Trees in light while you plan', about: 'The trees that make way while you plan a fence from above: how far out each is left standing as lines of light.', steps: ['near', 'all'], values: [36, 72], tiers: [0, 1, 1], step: 1, get value() { return PLANNED.values[PLANNED.step]; }, set(s) { PLANNED.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (what burns at the base, works.js: a fire is made once, with so many logs and flames; the smoke follows at once)
export const FIRES = { name: 'baseFire', label: 'Fire and smoke at the base', about: 'The coals and flames in the smelter and under the still, and the smoke over them.', steps: ['coals, a little smoke', 'flames and smoke'], values: ['potato', 'normal'], tiers: [0, 1, 1], step: 1, get value() { return FIRES.values[FIRES.step]; }, set(s) { FIRES.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (the start menu's own, table.js: how near someone at the table must be, metres, to be drawn with all their triangles, not with the crew kit's far copies)
const AT_TABLE = { name: 'atTable', label: 'People at the table', about: 'How finely the people round the conference table are drawn when they are further off', steps: ['plain further off', 'whole'], values: [1.9, Infinity], tiers: [0, 1, 1], step: 1, get value() { return AT_TABLE.values[AT_TABLE.step]; }, set(s) { AT_TABLE.step = Math.max(0, Math.min(1, s)); } };
// (the base's power, power.js: how finely the next water wheel is made; the ones that stand stay as they are)
export const POWERED = { name: 'wheelFine', label: 'Water wheels', about: 'How finely a water wheel is made: the rope and the pegs on it.', steps: ['plain', 'whole'], values: ['potato', 'normal'], tiers: [0, 1, 1], step: 1, get value() { return POWERED.values[POWERED.step]; }, set(s) { POWERED.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (the canoe, canoelook.js: the two lines of broken water behind it; the rings of the paddles are always there)
export const WAKE = { name: 'canoeWake', label: 'Behind the canoe', about: 'The lines of broken water a canoe leaves behind it.', steps: ['none', 'all of it'], values: [0, 1], tiers: [0, 1, 1], step: 1, get value() { return WAKE.values[WAKE.step]; }, set(s) { WAKE.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (the way home, homeroom.js: what the experiment sliced away, drawn in again as lines of light while the way stands open: how far past the cut, metres from the machine)
export const WAY = { name: 'wayLines', label: 'The way home', about: 'The rooms that were sliced away, drawn in again in light while the way home is open: how far out.', steps: ['near the cut', 'all of them'], values: [17, 40], tiers: [0, 1, 1], step: 1, get value() { return WAY.values[WAY.step]; }, set(s) { WAY.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (the weapons', weapons.js: how many arrows stay where they stuck, and the thin line of light behind one that flies)
export const ARROWS = { name: 'arrowsStay', label: 'Arrows that stay', about: 'How many arrows stay where they stuck, and the thin trail behind one that flies.', steps: ['a few, no trail', 'some, a short trail', 'many, a whole trail'], values: [0, 1, 2], tiers: [0, 1, 2], step: 1, get value() { return ARROWS.step; }, set(s) { ARROWS.step = Math.max(0, Math.min(2, Math.round(s))); } };
// (the water's, fish.js: how many fish are seen by the bank you stand at; none anywhere else)
export const SHOAL = { name: 'fishSeen', label: 'Fish by the bank', about: 'How many fish are seen in the water by the bank you stand at. There are none to be seen anywhere else.', steps: ['three', 'four', 'six'], values: [3, 4, 6], tiers: [0, 1, 2], step: 1, get value() { return SHOAL.values[SHOAL.step]; }, set(v) { SHOAL.step = Math.max(0, Math.min(2, Math.round(v))); } };
// (the nights, danger.js: how many come at once. Two are a pack still)
export const PACK = { name: 'nightPack', label: 'Hunters at the fence', about: 'How many raptors come to the fence at once, at the most. Each is a whole animal close by.', steps: ['two', 'three', 'four'], values: [2, 3, 4], tiers: [0, 1, 2], step: 2, get value() { return PACK.values[PACK.step]; }, set(s) { PACK.step = Math.max(0, Math.min(2, Math.round(s))); } };
// (an egg that hatches, hatch.js: the hatchling cut off at its shell, by a stencil that is there only while one hatches; without it the hatchling is kept small till the shell is open. Looked at as an egg begins)
export const SHELLED = { name: 'shellCut', label: 'Hatching', about: 'A hatchling in its egg is drawn only where a piece of the shell has gone.', steps: ['kept small', 'cut at the shell'], values: [false, true], tiers: [0, 1, 1], step: 1, get value() { return SHELLED.values[SHELLED.step]; }, set(s) { SHELLED.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (a rope that hangs, lead.js, bridge.js: how many pieces it bends in, and on the coarse step the bridge's thin ropes are left out)
export const ROPED = { name: 'ropeFine', label: 'Ropes', about: 'In how many pieces a rope bends as it hangs; on the plain step a rope bridge has no thin ropes in its sides.', steps: ['plain', 'whole'], values: [14, 24], tiers: [0, 1, 1], step: 1, get value() { return ROPED.values[ROPED.step]; }, set(s) { ROPED.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (a throwing net, net.js: how many ropes there are along a side of it; looked at as one is thrown)
export const NETTED = { name: 'netFine', label: 'Throwing net', about: 'How fine the meshes of a thrown net are.', steps: ['wide', 'fine'], values: [11, 17], tiers: [0, 1, 1], step: 1, get value() { return NETTED.values[NETTED.step]; }, set(s) { NETTED.step = Math.max(0, Math.min(1, Math.round(s))); } };
// (the music, music.js: at most so many notes sounding at once; 0 no limit)
export const BAND = { name: 'musicNotes', label: 'Music', about: 'How many notes of the music may sound at once.', steps: ['some', 'all'], values: [36, 0], tiers: [0, 1, 1], step: 1, get value() { return BAND.values[BAND.step]; }, set(s) { BAND.step = Math.max(0, Math.min(1, Math.round(s))); } };
export const DIALS = {
  atTable: as(AT_TABLE),
  // the island's own (labs/dino/dials.js)
  sharpness: as(ISLAND.sharpness, { from: 1 }),           // (never blurrier than the screen's own dots at 1x)
  shadows: as(ISLAND.shadows), plants: as(ISLAND.plants), grass: as(ISLAND.grass), bark: as(ISLAND.bark), ground: as(ISLAND.ground), soil: as(ISLAND.soil), water: as(ISLAND.water), undergrowth: as(ISLAND.undergrowth),
  reach: as(ISLAND.reach, { from: 1, tiers: [0, 1, 1] }),   // (potato: plants a little less far off; never the bare far woods)
  clouds: as(ISLAND.clouds, { tiers: [0, 1, 1] }), rain: as(ISLAND.rain),           // (rain: nothing at all in dry weather)
  boulders: as(ISLAND.boulders, { from: 1 }),             // (never shown from less far off than on the Dino Lab's own lowest quality)
  looks: as(ISLAND.looks, { from: 1 }),                   // (never quite off: it costs next to nothing)
  animals: as(ISLAND.animals, { tiers: [0, 2, 3] }),      // (the one lane that may turn as you play: all the room there is)
  // the lab's (labs/wormhole/dials.js; its labYard is only for a page that hands it no sun)
  labShade: as(LAB.labShade, { from: 1 }),                // (off would let no sun in at the door)
  labProjector: as(LAB.labProjector), labMirror: as(LAB.labMirror), labCharge: as(LAB.labCharge, { from: 1 }),      // (the charge always lights the room: it is what there is to see)
   labLamps: as(LAB.labLamps, { tiers: [0, 1, 1] }), labInsides: as(LAB.labInsides, { tiers: [0, 1, 1] }), labRoof: as(LAB.labRoof, { tiers: [0, 1, 1] }), labEdge: as(LAB.labEdge),
  // the holograms' (labs/holo-ui/dials.js; its plants, shadows and sharpness are its own little stage's)
  beam: as(HOLO.beam), rays: as(HOLO.rays), turning: as(HOLO.turning), relief: as(HOLO.relief), flicker: as(HOLO.flicker), scan: as(HOLO.scan), grid: as(HOLO.grid), writing: as(HOLO.writing),
  // what is planned and built: the fences' own two (labs/dino/dials.js BUILT), and the view from above
  fenceFine: as(BUILT.fenceFine), fenceFull: as(BUILT.fenceFull), planMarks: as(PLANNED),
  // the stations' fires and smoke
  baseFire: as(FIRES),
  // the hatching
  shellCut: as(SHELLED),
  // what lies loose to be picked up, and the glint that runs over it (labs/dino/dials.js BUILT)
  loose: as(BUILT.loose), looseGlint: as(BUILT.looseGlint),
  // lamps at night: how many really light what is round them (labs/dino/lamps.js)
  lamps: as(BUILT.lamps),
  // the dug earth round what you planted, and the fruit on your trees
  garden: as(BUILT.garden),
  // the base's power
  wheelFine: as(POWERED), arrowsStay: as(ARROWS),
  // ropes that hang
  ropeFine: as(ROPED), netFine: as(NETTED),
  // the water's fish
  fishSeen: as(SHOAL),
  // the way home
  wayLines: as(WAY), canoeWake: as(WAKE),
  // the nights
  nightPack: as(PACK),
  musicNotes: as(BAND),
};
// what to give up first: what is missed least at its head
export const ORDER = ['atTable', 'beam', 'turning', 'relief', 'grid', 'planMarks', 'wayLines', 'canoeWake', 'wheelFine', 'arrowsStay', 'ropeFine', 'netFine', 'fishSeen', 'baseFire', 'shellCut', 'looseGlint', 'musicNotes', 'nightPack', 'rays', 'fenceFine', 'bark', 'soil', 'rain', 'labRoof', 'labInsides', 'labProjector', 'labMirror', 'labCharge', 'water', 'boulders', 'fenceFull', 'loose', 'garden', 'lamps', 'animals', 'grass', 'undergrowth', 'plants', 'shadows', 'labShade', 'labEdge', 'reach', 'clouds', 'ground', 'labLamps', 'flicker', 'scan', 'writing', 'looks', 'sharpness'];
export const FAST = ['animals'];

// WHEN THE SCENERY MAY CHANGE. now: { white (0 to 1), after (the experiment is over), inControl (you are in the control room), door (0 shut
// .. 1 open), eyeIn (the camera is in that room too) }. The picture is all white, or nothing of the outside can be seen
export const HIDDEN = { white: {}, shut: {} };
export function sceneOf({ white = 0, after = false, inControl = false, door = 0, eyeIn = true }) {
  if (white >= 1) return 'white';
  if (after && inControl && eyeIn && door <= 0) return 'shut';
  return 'play';
}
export const TABLES = dialsFrom({ dials: DIALS, order: ORDER, lanes: { scenery: ORDER.filter((k) => !FAST.includes(k)), animals: FAST } });
export const K = governorFor({ memory: MEMORY, dials: TABLES.dials, ladders: TABLES.ladders, curtains: HIDDEN, heardFirst: 'animals', handle: 'ISLANDGOV', overlay: { className: 'mi-perf', short: {} } });
// (every dial put at a tier's step before anything is made, so that the labs build what will be shown)
export function setDials(tier) { const i = Math.max(0, ['potato', 'normal', 'gaming'].indexOf(tier)); for (const d of Object.values(DIALS)) d.set(d.tiers[i]); }
