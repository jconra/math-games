// THE ISLAND'S DIALS: every costly thing the island draws hangs on one, so a frame-rate governor can turn it down for the best speed
// and up again when there is time to spare (the game's maker: "every system that we work on has a hook that the governor can use to
// set it for the best framerate ... Any settings that are expensive should be able to be sacrificed, like shadows, if needed"). The
// same shape as the holograms' (labs/holo-ui/dials.js): each is { name, steps, set(step) }, its lowest step first; at step 0 of every
// dial the island still works and still reads. The lab's qualities (potato, normal, gaming) are only a step for each, and mean what
// they always have.
//   on(name, fn)      fn(value, step) now and whenever the dial turns (the system that owns the thing listens: island.js; the
//                     sharpness is the page's own to set, its renderer's); gives back a function that stops listening
//   DIALS[name].set(step), .step, .value;   setTier('normal', { keep: ['shadows'] });   ORDER: what to give up first
// No turn makes a plant pop: grass sinks and grows again, far plants sink into the ground, the trees change over a kind a frame.
import { BUDGET } from './lod.js?v=1';
const heard = {};
const dial = (name, label, about, steps, tiers) => {
  const d = { name, label, about, steps: steps.map((s) => s[0]), values: steps.map((s) => s[1]), tiers, step: tiers[1],
    get value() { return d.values[d.step]; },
    set(step) { step = Math.max(0, Math.min(d.steps.length - 1, Math.round(step))); if (step === d.step) return; d.step = step; for (const fn of [...(heard[name] || [])]) fn(d.value, step); } };
  return d;
};
const Q = ['potato', 'normal', 'gaming'];
export const DIALS = Object.fromEntries([
  dial('sharpness', 'Resolution', 'How many dots are drawn for each dot of the screen (never more than the screen has).', [['0.75x', 0.75], ['1x', 1], ['1.5x', 1.5], ['2x', 2]], [1, 2, 3]),
  dial('shadows', 'Shadows', 'The sun\'s and the moon\'s shadows: how fine the shadow picture is.', [['off', 0], ['soft', 1024], ['sharp', 2048]], [0, 1, 2]),
  dial('reach', 'How far plants show', 'A plant sinks into the ground where it would stand this few pixels tall on the screen: many pixels, and the far woods are bare.', [['near', 5], ['further', 2.2], ['all', 1]], [2, 2, 2]),
  dial('plants', 'Plants, how fine', 'The plants near the eye and the pictures they change to further off: how fine, and so how far off they stay whole.', [['simple', Q[0]], ['fine', Q[1]], ['finest', Q[2]]], [0, 1, 2]),
  dial('undergrowth', 'Plants between the trees', 'The ferns, bushes and long grass that grow between the land\'s own trees.', [['a few', 0], ['all', 1]], [0, 1, 1]),
  dial('boulders', 'Boulders', 'The land\'s boulders: from how far off they show (a stone comes up out of the ground where it stands this many pixels long on the screen), and how finely they are shaped.', [['near', { px: 14, fine: 2.2 }], ['further', { px: 9, fine: 1.5 }], ['far', { px: 6, fine: 1 }], ['furthest', { px: 4, fine: 0.7 }]], [1, 2, 3]),
  dial('grass', 'Grass', 'Grass and small plants round the eye: how far out and how thick.', [['none', Q[0]], ['near', Q[1]], ['far and thick', Q[2]]], [0, 1, 2]),
  dial('bark', 'Bark', 'The trunks\' bark: its furrows shaded, lit, or shading one another.', [['plain', 1], ['lit', 2], ['deep', 3]], [0, 1, 2]),
  dial('animals', 'Animals drawn in full', 'How many animals are the full moving model; the rest move a few times a second, then are flat pictures.', [['a handful', { ...BUDGET.potato, full: 4, mid: 6 }], ['few', BUDGET.potato], ['some', BUDGET.normal], ['many', BUDGET.gaming]], [1, 2, 3]),
  dial('looks', 'Animals that look at you', 'A plant eater that a person comes near lifts its head and watches, then goes on eating (notice.js): how many may be looking at once. Costs next to nothing.', [['off', 0], ['a few at once', 3], ['all', 99]], [1, 2, 2]),
  dial('ground', 'Shape of the ground', 'How finely the ground is shaped, and how far off.', [['rough', Q[0]], ['fine', Q[1]], ['fine and further', Q[2]]], [0, 1, 2]),
  dial('soil', 'Ground close up', 'The soil, stones, litter and sand painted on the ground.', [['plain', Q[0]], ['fine', Q[1]], ['deep', Q[2]]], [0, 1, 2]),
  dial('water', 'Sea, rivers and lakes', 'The ripples, the hills mirrored in the water, spray and rings.', [['plain', Q[0]], ['mirrors the hills', Q[1]], ['finest', Q[2]]], [0, 1, 2]),
  dial('rain', 'Rain', 'How many streaks of rain are drawn, the veils of it further off, the splashes, the mist after it (nothing at all in dry weather). The dark sky, the haze and the lightning are there whatever this says.', [['a little', { streaks: 800, veils: 0, splashes: 0, wisps: 0 }], ['more', { streaks: 3600, veils: 180, splashes: 120, wisps: 20 }], ['all of it', { streaks: 9000, veils: 420, splashes: 260, wisps: 40 }]], [0, 1, 2]),
  dial('clouds', 'Clouds', 'Clouds in the sky (worked out dot by dot).', [['none', 0], ['clouds', 1]], [1, 1, 1]),
].map((d) => [d.name, d]));
// WHAT A PAGE BUILDS ON THE ISLAND has dials of its own (slice 3: a fence, fencework.js), turned with the others by setTier. They stand apart because they are nothing till something is
// built: a page that builds hands them to its governor beside DIALS. (Slice 4: so do what lies loose on the ground, loosework.js, and its glint: nothing till a page asks for them)
export const BUILT = Object.fromEntries([
  dial('fenceFine', 'Fences, how fine', 'A fence near the eye: how round its logs are, its rope, its bark in relief.', [['plain', 0], ['fine', 1], ['finest', 2]], [0, 1, 2]),
  dial('fenceFull', 'Fences in full', 'From how far off a fence is drawn in full; further off it is the same fence in fewer corners.', [['near', 12], ['further', 26], ['far', 45]], [0, 1, 2]),
  dial('loose', 'Loose stones, sticks and vines', 'How far off they come up out of the ground, and how finely they are shaped. They lie in the same places whatever this says.', [['near', { reach: 15, fine: 0 }], ['further', { reach: 26, fine: 1 }], ['far', { reach: 40, fine: 1 }]], [0, 1, 2]),
  dial('looseGlint', 'The glint on them', 'Where a page has the glint on: how far off it is seen.', [['near', 7], ['further', 11], ['far', 14]], [0, 1, 2]),
  dial('lamps', 'Lamps at night', 'How many lamps really light what is round them (lamps.js): the nearest; the rest only glow. And whether walls and trunks shut their light off.', [['two', { n: 2, shade: true }], ['four', { n: 4, shade: true }], ['six', { n: 6, shade: true }]], [0, 1, 2]),
  dial('garden', 'What you planted, close up', 'The dug earth round what somebody planted, and the fruit on a fruit tree: from how far off they are drawn (planted.js). The plants themselves are the forest\'s, by its own dials.', [['near', 24], ['further', 48], ['far', 80]], [0, 1, 2]),
].map((d) => [d.name, d]));
export const ORDER = ['bark', 'soil', 'rain', 'animals', 'water', 'boulders', 'grass', 'undergrowth', 'plants', 'shadows', 'reach', 'clouds', 'ground', 'looks', 'sharpness'];
export function on(name, fn) { const d = DIALS[name] || BUILT[name]; (heard[name] ||= []).push(fn); fn(d.value, d.step); return () => { heard[name] = heard[name].filter((f) => f !== fn); }; }
export const TIERS = Q;
export function setTier(tier, { keep = [] } = {}) { const i = Math.max(0, TIERS.indexOf(tier)); for (const d of [...Object.values(DIALS), ...Object.values(BUILT)]) if (!keep.includes(d.name)) d.set(d.tiers[i]); }
