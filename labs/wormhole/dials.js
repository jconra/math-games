// THE DIALS: every costly thing of the lab hangs on one, so a frame-rate governor can turn it down for the best speed, and up
// again when there is time to spare (labs/holo-ui/dials.js has the shape and the maker's words for it). Each is { name, steps,
// set(step) }, its lowest step first; at step 0 of every dial the lab still stands, is lit, is dark when its power is out, and is
// walked the same (nothing here touches where a person can walk). A tier (potato, normal, gaming) is only a step for each.
//   on(name, fn)      fn(value, step) now and whenever the dial turns (the part of the lab that owns the cost listens)
//   DIALS[name].set(step), .step, .value;   setTier('normal');   ORDER: the order to give things up in, first to go first
// (No three.js, so the tests read it as it is. The names all begin with `lab`, to stand beside a page's own.)
const heard = {};
const dial = (name, label, about, steps, tiers) => {
  const d = { name, label, about, steps: steps.map((s) => s[0]), values: steps.map((s) => s[1]), tiers, step: tiers[1],
    get value() { return d.values[d.step]; },
    set(step) { step = Math.max(0, Math.min(d.steps.length - 1, Math.round(step))); if (step === d.step) return; d.step = step; for (const fn of heard[name] || []) fn(d.value, step); } };
  return d;
};
export const DIALS = Object.fromEntries([
  dial('labShade', 'The lab\'s shadow', 'What of the lab stops the page\'s sun: nothing (then none of the sun is let indoors at all), its walls, floors and big things, or every small thing too. Drawn again each time the page draws its shadow map.', [['off', 0], ['big', 1], ['all', 2]], [1, 1, 2]),
  dial('labYard', 'The yard\'s shadows', 'How finely the building\'s shadow lies on its own yard before the experiment, on a page that hands the lab no sun of its own.', [['off', 0], ['1024', 1024], ['2048', 2048], ['4096', 4096]], [1, 2, 3]),
  dial('labMirror', 'Mirrored rooms', 'How finely shiny things indoors mirror their room. Turning it takes the room\'s picture again: at a hidden moment.', [['64', 64], ['128', 128], ['256', 256]], [0, 1, 2]),
  dial('labLamps', 'Battery lamps\' light', 'With the power out: the red lamps glow, or glow and light the walls near them.', [['glow', 0], ['light', 1]], [1, 1, 1]),
  dial('labCharge', 'The charge\'s light', 'While the machine charges: it glows and lights nothing, or lights the machine room and comes in at the window, or glints on what shines too.', [['glow', 0], ['light', 1], ['glints', 2]], [1, 2, 2]),
  dial('labProjector', 'The projector\'s light', 'In the conference room: how many places along your line of sight the projector\'s beam is looked at, and whether dust drifts in it.', [['plain', 0], ['shafts', 1], ['dust', 2]], [0, 1, 2]),
  dial('labInsides', 'Inside cut things', 'What is in the cabinets and crates the ball cut open.', [['empty', 0], ['full', 1]], [1, 1, 1]),
  dial('labRoof', 'On the roof', 'The tanks, ducts, mast and stair huts on the roof.', [['bare', 0], ['all', 1]], [1, 1, 1]),
  dial('labEdge', 'The ball\'s edge', 'How finely the torn ground round the ball lies on the land.', [['rough', [120, 4]], ['fine', [420, 9]]], [0, 1, 1]),
].map((d) => [d.name, d]));
export const ORDER = ['labRoof', 'labInsides', 'labProjector', 'labEdge', 'labMirror', 'labYard', 'labCharge', 'labLamps', 'labShade'];
export function on(name, fn) { (heard[name] ||= []).push(fn); fn(DIALS[name].value, DIALS[name].step); }
export const TIERS = ['potato', 'normal', 'gaming'];
export function setTier(tier) { const i = TIERS.indexOf(tier); for (const d of Object.values(DIALS)) d.set(d.tiers[i]); }
