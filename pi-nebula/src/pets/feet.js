// A PET'S FEET HOLD THE FLOOR (PETS 2). The clips are straight walks and runs; a pet turning swings its body round
// while they play, so without help a paw that is down skates sideways over the floor (the game's maker saw the Boston
// Terrier's feet slide as it turned round in a hallway; measured, a paw that was down slid about 19 cm a second turning,
// 1 to 3 walking straight). So each paw, while its clip has it down, is held where it was put down, in the world; the
// leg is bent to reach it (src/pets/pets.js: the thigh and shin turned as two stiff pieces, src/onbed.js twoBone, the
// knee or elbow kept the way the clip bends it, the paw as the clip turns it). When the clip lifts the paw it is let go
// and swings on to where the clip has it next. A paw left too far behind (a sharp turn, a body shoved) is let go early
// and stepped across, lifted a little, never slid. Plain numbers, no three.js: the rules are tested headless.
//
//   const F = makeFoot()
//   each frame, after the clip's pose: const at = footStep(F, toe, { h, lo, hi, leg, dt, on })
//     toe: where the clip puts the paw now (world, [x, y, z]); h: its height over the floor; lo, hi: the paw's lowest and
//     highest over the floor in the pet's walk (m); leg: the leg's length (m); on: false when the pet is lying, getting up
//     or not drawn (every hold let go at once); reach(at): can the leg reach that point with its knee still bent (else the
//     paw is stepped across); side: the body's sideways way on the floor ([x, z], unit), so a paw held too far across
//     the body, or left trailing behind it, is stepped too; stay: true while the pet stands still (PETS 7: the Sniff clip
//     has small steps of its own in it, made for walking with the nose down, so a standing pet's paws went up and down on
//     the spot: standing, every paw stays down).   -> where the paw is to be ([x, y, z]; the clip's own when not held)
//   F.held: true while it is held; F.lock: where
export const FEET = {
  down: 0.16,     // a paw is down when it is in the lowest share of its own height range in the walk ...
  up: 0.26,       // ... and up again once over this share (the gap keeps it from flicking)
  far: 0.2,       // a held paw further than this share of the leg's length from where the clip has it is stepped across
  side: 0.1,      // ... or this far across the body (a paw held wide or under the body splays or crosses the legs: in a turn a
                  // small dog takes more, shorter steps with its paws under it)
  trail: 0.1,     // ... or this far behind where the clip has it, along the body (a paw left trailing stretches the legs
                  // into a lunge, front ones far forward and hind ones far back)
  swing: 0.16,    // s: a paw let go goes from where it was held to where the clip has it over this long
  lift: 0.3,      // a paw stepped across is lifted this share of the way it goes (at most a fifth of the leg)
  stepUp: 0.7,    // ... and at least this share of its own height range in the walk, when its clip still has it down
  upFirst: 0.2,   // the first and last share of a step the paw only goes up (and down), not across
  settle: 0.6,    // s: a pet come to stand puts its paws right for this long; then each stays where it is ...
  stood: 0.45,    // ... unless it is this share of the leg's length from where the clip has it
  jump: 0.9,      // a held paw this share of the leg's length away at once (the pet was put somewhere new): let go, no step
};

export function makeFoot() { return { lock: null, from: null, t: 1, down: false, held: false, early: false }; }

const smooth = (k) => k * k * (3 - 2 * k);

export function footStep(F, toe, { h, lo, hi, leg, dt, on = true, reach = null, side = null, stay = false }) {
  if (!on) { F.lock = null; F.from = null; F.t = 1; F.down = false; F.held = false; return toe; }
  const range = Math.max(1e-4, hi - lo), share = (h - lo) / range;
  F.down = F.down ? share < FEET.up : share < FEET.down;
  // (standing, stay: the paw is down whatever the clip does with it; one up in the air as it comes to stand is set down)
  F.stood = stay ? (F.stood || 0) + dt : 0;
  const settled = F.stood > FEET.settle;
  if (stay) {
    if (!F.lock && F.t >= 1 && !F.down) { F.from = [toe[0], toe[1], toe[2]]; F.t = 0; F.early = false; F.set = true; }
    if (share > 0) toe = [toe[0], toe[1] - (h - lo), toe[2]];
    F.down = true;
  }
  if (F.lock) {
    const off = Math.hypot(F.lock[0] - toe[0], F.lock[2] - toe[2]);
    if (off > FEET.jump * leg) { F.lock = null; F.t = 1; }
    // (or the leg could only reach it stretched out straight: reach(lock) false)
    else if (settled && off < FEET.stood * leg) { /* (settled: the body sways over it as it sniffs or looks round; the paw stays) */ }
    else if (!F.down || off > FEET.far * leg || (side && (Math.abs((F.lock[0] - toe[0]) * side[0] + (F.lock[2] - toe[2]) * side[1]) > FEET.side * leg || (toe[0] - F.lock[0]) * -side[1] + (toe[2] - F.lock[2]) * side[0] > FEET.trail * leg)) || (reach && !reach(F.lock))) { F.from = F.lock; F.lock = null; F.t = 0; F.early = F.down; F.set = false; }
  }
  // (put down: held where it is, once the last swing is over)
  if (!F.lock && F.down && F.t >= 1) F.lock = [toe[0], toe[1], toe[2]];
  F.held = !!F.lock;
  if (F.lock) return F.lock;
  if (F.t < 1 && F.from) {
    F.t = Math.min(1, F.t + dt / FEET.swing);
    // (as a step: the paw up first, then across, then down; one stepped across while its clip still has it down is lifted
    // clear: never dragged low over the floor)
    const k = smooth(Math.min(1, Math.max(0, (F.t - FEET.upFirst) / (1 - 2 * FEET.upFirst)))), d = Math.hypot(toe[0] - F.from[0], toe[2] - F.from[2]);
    const up = Math.max((F.early ? FEET.stepUp : FEET.stepUp * 0.4) * range, Math.min(leg * 0.2, d * FEET.lift)) * (F.set ? 0 : Math.sin(Math.PI * F.t));
    const at = [F.from[0] + (toe[0] - F.from[0]) * k, F.from[1] + (toe[1] - F.from[1]) * k + up, F.from[2] + (toe[2] - F.from[2]) * k];
    // (never a leg flung out after a paw it cannot reach: the pet was moved, or turned hard, under it)
    if (d > FEET.jump * leg || (reach && !reach(at))) { F.t = 1; F.from = null; return toe; }
    // (a paw stepped across early lands again: held where it comes down)
    if (F.t >= 1) { F.from = null; if (F.down) F.lock = [toe[0], toe[1], toe[2]]; }
    return at;
  }
  return toe;
}
