// HOW THE GAME'S NEW TOOLS ARE HELD: the numbers of labs/holo-ui/swing.js TOOLS for each of them (there: what each number is), after the game's maker's own models. Plain, nothing drawn (tests/ore.test.mjs swings the
// pick by them); goodslook.js draws them, labs/holo-ui/histools.js has his models in the same frames.
import { TOOLS } from '../../labs/holo-ui/swing.js?v=3';

// (Nobody has said how large they are, and one thing decided it: his hafts are stout, and a hand must be able to close round one, so his picks and his hatchet are two feet
// long in the hand and no more. The gauss gun is held by its own grip: its frame is turned so that the grip is the handle and the muzzle where a blade would be)
const straight = (x = 0) => [[x, -0.5], [x, -0.2], [x, 0.12], [x, 0.47]];
Object.assign(TOOLS, {
  pick: { k: 0.68, way: 'pick', mid: straight(), edge: [0.459, 0.182], back: -0.416, high: 0.1, low: -0.34, carry: 0.07, thick: (y) => (y < -0.17 ? 0.05 : 0.045) },
  ironpick: { k: 0.72, way: 'pick', mid: straight(), edge: [0.518, 0.274], back: -0.479, high: 0.12, low: -0.34, carry: 0.13, thick: (y) => (y < -0.17 ? 0.049 : 0.043) },
  ironaxe: { k: 0.66, mid: straight(0.002), edge: [0.336, 0.342], back: -0.116, high: 0.02, low: -0.34, carry: 0.03, thick: (y) => (y < -0.17 ? 0.056 : 0.047) },
  bow: { k: 1.12, mid: straight(-0.008), edge: [0.25, 0], back: -0.05, high: 0.1, low: -0.1, carry: 0, thick: () => 0.031 },
  rifle: { k: 1.12, mid: straight(-0.012), edge: [-0.04, 0.5], back: -0.06, high: 0.1, low: -0.2, carry: 0.02, thick: () => 0.026 },
  gauss: { k: 0.98, turned: true, mid: [[-0.245, -0.2], [-0.225, -0.14], [-0.21, -0.1], [-0.19, -0.03]], edge: [0.5, 0.05], back: -0.5, high: -0.06, low: -0.15, carry: -0.115, thick: () => 0.028 },
});
// (a machete: one hand at the low end of it, its blade a forearm long; edge: where it cuts)
TOOLS.machete = { k: 0.66, mid: straight(), edge: [0.05, 0.2], back: -0.04, high: -0.3, low: -0.42, carry: -0.36, thick: () => 0.019 };
// (the spear: as his two sticks are; a rope is held by nobody, but it is made in the hand: a ring of turns, a unit a metre, the hand where the ring's side is)
Object.assign(TOOLS.spear, { mid: straight(0.006), thick: () => 0.026 });
// (a torch, held in the left hand: as long as a stick is; low: where the left hand has it while it is made, carry: while it is carried, set: right under its head, as it is put in the ground)
TOOLS.torch = { k: 1.05, mid: straight(), edge: [0, 0.5], back: 0, high: 0.1, low: -0.24, carry: -0.2, set: 0.27, thick: () => 0.0195 };
// (a net, gathered into a ring of turns as a rope is, thicker: the hand where the ring's side is)
TOOLS.net = { k: 1, mid: straight(), edge: [0.3, 0], back: 0, high: 0.1, low: 0, carry: 0, thick: () => 0.036 };
TOOLS.rope = { k: 1, mid: straight(), edge: [0.3, 0], back: 0, high: 0.1, low: 0, carry: 0, thick: () => 0.028 };
