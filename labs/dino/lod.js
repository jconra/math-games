// THE LEVEL-OF-DETAIL PICKER: how each animal is drawn this frame, from how big it shows on the screen. Plain
// JavaScript (tested headless). The options round (SM/DINO_VIEW_OPTIONS.md) measured it: 200 of the game's maker's rigged
// dinosaurs all fully animated cost 11-13 ms a frame on the desktop; with the nearest 20 every frame, the next 40 every
// third frame and the rest as flat stand-ins, 5 ms. So:
//   FULL   the rig, posed every frame (the biggest on the screen, up to a number for the quality)
//   MID    the rig, posed every few frames (the next ones)
//   FLAT   a flat picture of the model from the nearest of 8 sides, all in one draw (small on the screen)
//   DOT    a coloured dot, made big enough to see (specks: the whole island at once)
//   OFF    not drawn at all (behind the camera or off the screen); its clip keeps time, so it comes back in step
// A tier is kept a little past its line (15%), so an animal at the edge does not flick between two each frame.
export const FULL = 0, MID = 1, FLAT = 2, DOT = 3, OFF = 4;
export const TIER_NAMES = ['full', 'mid', 'flat', 'dot', 'off'];
// each quality's numbers: how many full and mid rigs, the least size on the screen (pixels tall) for each, and how
// often a mid rig is posed
export const BUDGET = {
  potato: { full: 8, mid: 12, fullPx: 40, midPx: 16, flatPx: 4, every: 3 },
  normal: { full: 16, mid: 32, fullPx: 28, midPx: 12, flatPx: 3, every: 3 },
  gaming: { full: 40, mid: 80, fullPx: 18, midPx: 8, flatPx: 2, every: 2 },
};
// how tall an animal of `size` metres shows on the screen at distance `d` (pixels), for a view `fovY` radians tall
// and `h` pixels tall
export const pxOf = (size, d, fovY, h) => size / Math.max(0.01, d) * (h / 2) / Math.tan(fovY / 2);

// list: [{ size (m), d (m from the eye), seen (in view: true/false) }]; prev: last frame's tiers (or null)
// returns a Uint8Array of tiers in the list's order
export function pickTiers(list, { fovY, h, budget = BUDGET.normal, prev = null, keep = 0.15 } = {}) {
  const n = list.length, tier = new Uint8Array(n), px = new Float32Array(n), order = [];
  for (let i = 0; i < n; i++) {
    const a = list[i]; px[i] = pxOf(a.size, a.d, fovY, h);
    if (!a.seen) { tier[i] = OFF; continue; }
    // (last frame's tier counts for a little more, so the edge is sticky)
    const bonus = prev && prev[i] !== undefined && prev[i] <= MID ? 1 + keep : 1;
    order.push([px[i] * bonus, i]);
  }
  order.sort((p, q) => q[0] - p[0]);
  let full = 0, mid = 0;
  for (const [p, i] of order) {
    const k = prev && prev[i] !== undefined ? prev[i] : DOT, give = (t) => (k <= t ? 1 - keep : 1);   // (a lower line for one already there)
    if (full < budget.full && p >= budget.fullPx * give(FULL)) { tier[i] = FULL; full++; }
    else if (mid < budget.mid && p >= budget.midPx * give(MID)) { tier[i] = MID; mid++; }
    else if (p >= budget.flatPx * give(FLAT)) tier[i] = FLAT;
    else tier[i] = DOT;
  }
  return tier;
}
// a dot's radius in metres at distance d: its own size, or big enough to show `px` pixels across, whichever is more
export const dotRadius = (size, d, fovY, h, px = 5) => Math.max(size * 0.35, px * 0.5 * d * 2 * Math.tan(fovY / 2) / h);
