// THE POSE FOR A HAND REACHING DOWN TO A PET (PETS 5): the numbers and the plan, pure (no three.js: tests/petreach.test.mjs).
// Worn by src/pets/petreach.js, which tells what it is for.
export const REACH = {
  down: 0.75, up: 0.6, off: 0.18,   // s: bending down, standing up, letting go walking off
  arm: 0.35,                         // s: the hand comes down after the body has started
  margin: 0.9,                       // the hand's place at most this share of the arm's whole length from the shoulder
  rest: 0.004,                       // m: the hand's lowest point kept this far above the fur (resting on it)
  palm: [0.07, 0.022],               // m (a 1.75 m person): the palm's middle ahead of the wrist's joint, and under it
  stroke: 1.5,                       // s: a stroke along the back and back again
  ahead: [0.05, 0.6], side: 0.5,    // m (a 1.75 person): the stretch of a pet's back in reach, ahead of the feet and out to the side
  low: 0.85, palmLong: 0.09,         // the part of a back stroked: at least this share of its height; m under the hand looked along
  lift: 0.12,                        // m: most the hand's measure may raise or lower its place
  // how far along the back the hand strokes (0 the shoulders, 1 the hips), and how much each may bend:
  // lean (rad, the body forward about the hips), drop (m, the hips down), and how the two are weighed
  // knees: each knee's way out to its side (the pet's side, the far side); aside: the hips moved away from the pet (m)
  // soft, deepCost: a crouch deeper than soft costs deepCost more a metre squared (a tall body bows as far as it may first,
  // then bends its knees deeper only as far as it must to reach)
  // roll: how far (rad) the body may lean sideways toward the pet, and what that costs against the rest
  rub: { along: [0.15, 0.55], lean: [0, 0.95], drop: [0, 0.3], dropCost: 25, soft: 0.08, deepCost: 200, roll: [0, 0.4], rollCost: 1.2, knees: [-0.1, 0.15], aside: 0.03 },
  // (the small dog up on the leg: a bow from the hips, at least lean[0], the hips and legs left where the clip has them, so
  // the leg its paws are on stays under them)
  paws: { along: [0, 0], lean: [0.4, 1.05], drop: [0, 0], dropCost: 30, roll: [0, 0.15], rollCost: 3, knees: [0, 0.1], aside: 0, hipsStay: true },
  cat: { along: [0.1, 0.6], lean: [0, 0.75], drop: [0, 0.55], dropCost: 0.6, roll: [0, 0.2], rollCost: 3, knees: [-0.15, 0.45], aside: 0.07 },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (k) => k * k * (3 - 2 * k);

// THE POSE (pure). body: { hs (the hip joints' height), sh (the shoulder's height over them), sx (the shoulder's way out
// to the side, +: the reaching side), a, b (thigh, shin), u, f (upper arm, forearm), ft (the feet's middle ahead of the
// ankles) }; T: the wrist's place { x (out to the reaching side), y, z }. The least bending that brings it within
// REACH.margin of the arm's length, weighing the hips' drop by the how's dropCost; the hips put back until the middle of
// the weight is over the feet (the upper body about 62% of it, its middle 0.45 of the way up the trunk; the legs' middle
// between the hips and the knee's way forward).
export function planPose(body, T, how = 'rub') {
  const H = REACH[how] || REACH.rub, R = (body.u + body.f) * REACH.margin, roll1 = H.roll ? H.roll[1] : 0;
  let best = null;
  for (let i = 0; i <= 24; i++) {
    const lean = H.lean[0] + (H.lean[1] - H.lean[0]) * i / 24;
    for (let j = 0; j <= 14; j++) {
      const drop = H.drop[0] + (H.drop[1] - H.drop[0]) * j / 14;
      const back = balance(body, lean, drop), hy = body.hs - drop, hz = -back;
      for (let r = 0; r <= 6; r++) {
        // (leaned sideways toward the pet `roll` rad about the person's forward, the hips moved the other way as far as
        // the upper body's weight goes over: its middle 0.45 of the way up, 62% of the whole)
        const roll = roll1 * r / 6, away = 0.62 * 0.45 * body.sh * Math.sin(roll);
        const cl = Math.cos(lean), sx = body.sx * Math.cos(roll) + body.sh * cl * Math.sin(roll) - away, sy = hy - body.sx * Math.sin(roll) + body.sh * cl * Math.cos(roll), sz = hz + body.sh * Math.sin(lean);
        const d = Math.hypot(T.x - sx, T.y - sy, T.z - sz);
        const deep = H.soft != null && drop > H.soft ? (H.deepCost || 0) * (drop - H.soft) ** 2 : 0;
        const cost = lean * lean + H.dropCost * drop * drop + deep + (H.rollCost || 1.5) * roll * roll + (d > R ? 50 + (d - R) * 100 : 0) + (d < R * 0.45 ? (R * 0.45 - d) * 20 : 0);
        if (!best || cost < best.cost) best = { lean, drop, back, roll, away, reach: d / ((body.u + body.f) || 1), cost };
      }
    }
  }
  return best;
}
// how far back the hips go for the middle of the weight to be over the feet (bisection: the further back, the further
// back the weight)
export function balance(body, lean, drop) {
  const comZ = (back) => {
    const hy = body.hs - drop, hz = -back;
    // (the knee: the two-bone bend from the hip down to the ankle, forward)
    const dy = hy - 0.08, dz = 0 - hz, L = Math.min(body.a + body.b - 1e-4, Math.hypot(dy, dz)), ca = clamp((body.a * body.a + L * L - body.b * body.b) / (2 * body.a * L), -1, 1);
    const ux = dz / L, uy = -dy / L, ang = Math.acos(ca), kz = hz + body.a * (ux * Math.cos(ang) + uy * Math.sin(ang));
    const upper = hz + body.sh * 0.45 * Math.sin(lean) * 1.1, legs = (hz + Math.max(hz, kz)) / 2;
    return 0.62 * upper + 0.38 * legs;
  };
  const want = body.ft || 0.04;
  let lo = -0.1, hi = 0.6;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (comZ(m) > want) lo = m; else hi = m; }
  return Math.max(0, (lo + hi) / 2);
}

