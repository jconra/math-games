// THE DIALS: every costly effect on these screens hangs on one, so a frame-rate governor can turn it down for the best
// speed, and up again when there is time to spare (the game's maker: "every system that we work on has a hook that the
// governor can use to set it for the best framerate"). Each is { name, steps, set(step) }, its lowest step first; at step 0
// of every dial everything still works and still reads. The lab's tiers (potato, normal, gaming) are only a step for each.
//   on(name, fn)      fn(value, step) now and whenever the dial turns (the system that owns the effect listens)
//   DIALS[name].set(step), .step, .value;   setTier('normal');   ORDER: the order to give things up in, first to go first
// How Mathwood's governor would drive them: README.md.
const heard = {};
const dial = (name, label, about, steps, tiers) => {
  const d = { name, label, about, steps: steps.map((s) => s[0]), values: steps.map((s) => s[1]), tiers, step: tiers[1],
    get value() { return d.values[d.step]; },
    set(step) { step = Math.max(0, Math.min(d.steps.length - 1, Math.round(step))); if (step === d.step) return; d.step = step; for (const fn of heard[name] || []) fn(d.value, step); } };
  return d;
};
export const DIALS = Object.fromEntries([
  dial('sharpness', 'Resolution', 'How many dots are drawn for each dot of the screen.', [['1x', 1], ['1.5x', 1.5], ['2x', 2]], [0, 1, 2]),
  dial('shadows', 'Shadows', 'The sun\'s shadows of the people, the crate and the logs.', [['off', 0], ['soft', 1024], ['sharp', 2048]], [0, 1, 2]),
  dial('writing', 'Writing', 'How finely the words and lines on a hologram are drawn.', [['plain', 1], ['fine', 1.5], ['finest', 2]], [0, 1, 2]),
  dial('scan', 'Scan lines', 'The fine lines across a hologram, and the band of light that climbs it.', [['none', [0, 0]], ['still', [1, 0]], ['moving', [1, 1]]], [0, 2, 2]),
  dial('flicker', 'Flicker', 'The hologram\'s small shivers and its slow drift in the air.', [['none', 0], ['slight', 0.5], ['full', 1]], [0, 1, 2]),
  dial('rays', 'Emitter light', 'The light between the emitter and the hologram.', [['plain', [0, 0]], ['rays', [1, 0]], ['rays and dust', [1, 90]]], [0, 1, 2]),
  dial('turning', 'Turning things', 'The things in the slots turn: only the one under the pointer, or all of them.', [['pointer only', 0], ['all', 1]], [0, 1, 1]),
  dial('beam', 'Beam sparks', 'How many sparks fly in the beam as a thing goes into storage.', [['40', 40], ['200', 200], ['600', 600], ['1200', 1200]], [0, 2, 3]),
  dial('grid', 'Planning grid', 'The blue grid on the ground: plain lines, or lines that glow and spread out from the pointer.', [['lines', 0], ['lines and glow', 1]], [0, 1, 1]),
  dial('relief', 'Map relief', 'How finely the map shows the shape of the land.', [['rough', 28], ['fine', 56], ['finest', 96]], [0, 1, 2]),
  dial('plants', 'Plants', 'How many ferns and grass tufts stand about (the stage, not the screens).', [['few', 0.25], ['some', 0.6], ['all', 1]], [0, 1, 2]),
].map((d) => [d.name, d]));
export const ORDER = ['plants', 'shadows', 'beam', 'rays', 'turning', 'relief', 'flicker', 'scan', 'grid', 'writing', 'sharpness'];
export function on(name, fn) { (heard[name] ||= []).push(fn); fn(DIALS[name].value, DIALS[name].step); }
export const TIERS = ['potato', 'normal', 'gaming'];
export function setTier(tier) { const i = TIERS.indexOf(tier); for (const d of Object.values(DIALS)) d.set(d.tiers[i]); }
