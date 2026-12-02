// THE MEDIC'S RAMP, FOLDING: how far each of its hinges has turned at a time of its door (0 up .. 1 down). Plain numbers,
// no three.js: kit/ships/medic-built.js rampFoot poses the foot section with them, and tests/rampfold.test.mjs checks them.
//
// The ramp is two leaves of one door: the main section (A) turns about its hinge on the sill; the foot section (B) is
// carried on A's end and unfolds about the joint there. A is posed by the kit's own door code: a heavy door's t smoothed
// (kit/layout.js setLeaf), then eased again as each hinge turns (leafMatrix). B must be carried by A's turn EXACTLY, or
// its joint leaves A's end: the foot section floated off its hinge and swung through the main section mid-way (the game's
// maker, 2026-12-02: "the outer piece that touches the ground rotates in more than 90 degrees and goes through the inner
// ramp panel ... at one point in it's rotation it is floating in air half a meter above the point where it looks like it
// should be rotating around"): it was carried at the door's t eased once, A at it smoothed and eased (up to 0.42 m apart
// at a third and two thirds of the way, the two the same only at the start, the middle and the end).
export const smooth = (t) => t * t * (3 - 2 * t);
// A's turn (0..1 of its swing), as the kit's door code gives it
export const mainTurn = (t, heavy = true) => smooth(heavy ? smooth(t) : t);
// B's two: [its turn with A (A's own, exactly), its own unfolding (0 folded on A's tread .. 1 in line with A)]: it stays
// folded until A has turned `unfold` of its swing (its top well outside the hull), then unfolds, eased, over the rest
export function footTurns(t, { heavy = true, unfold = 0.4 } = {}) {
  const a = mainTurn(Math.max(0, Math.min(1, t)), heavy), u = Math.max(0, Math.min(1, (a - unfold) / (1 - unfold)));
  return [a, smooth(u)];
}
