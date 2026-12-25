// WHAT STANDS BETWEEN THE EYE AND HIM (Mathozoic Island, slice 2): a camera that follows him passes behind trees. A trunk between the two goes away
// whole, in a moment, and comes back in one when the way is clear: by the clock, not by how near it is, so nobody can stand where it is half there.
// (Leaves make way on their own, and a limb close to the eye is cut away: kinds.js.) Pure, no three.js:
//   const S = makeSight(); S.update(dt, trunks, eye, him) -> S.gone, SIGHTS times [x, z, share]: which trees, and how much of each is away
//   trunks: [{ x, z, r }]; eye, him: { x, z } and [x, y, z]. No `him`: his own eyes, and nothing is taken away
export const SIGHTS = 4;          // (as many at once)
const TAKES = 0.25, ROOM = 0.3, KEEP = 0.12;          // (seconds to go or to come; metres kept clear beside the way from the eye to him; and so much more before one comes back, so none flickers)
// between them, and in the way? A tree beyond him, or as near him as he can stand to it, is not: it may be the one he is chopping
export function inTheWay(t, ex, ez, hx, hz, gone = false) {
  const dx = hx - ex, dz = hz - ez, L = Math.hypot(dx, dz); if (L < 0.3) return false; const k = gone ? KEEP : 0;
  const along = ((t.x - ex) * dx + (t.z - ez) * dz) / L, off = Math.abs((t.x - ex) * dz - (t.z - ez) * dx) / L; return along > -t.r - k && along < L - t.r - 0.45 + k && off < t.r + ROOM + k;
}
export function makeSight() {
  const gone = Array.from({ length: SIGHTS }, () => [0, 0, 0]);
  function update(dt, trunks, eye, him) {
    const step = Math.max(0, dt) / TAKES, same = (g, t) => Math.abs(g[0] - t.x) < 0.01 && Math.abs(g[1] - t.z) < 0.01, held = new Set();
    if (him) for (const t of trunks) {
      let g = gone.find((q) => q[2] > 0 && same(q, t)); if (!inTheWay(t, eye.x, eye.z, him[0], him[2], !!g)) continue;
      if (!g) { g = gone.find((q) => q[2] <= 0 && !held.has(q)); if (!g) continue; g[0] = t.x; g[1] = t.z; } held.add(g); g[2] = Math.min(1, g[2] + step);
    }
    for (const g of gone) if (!held.has(g)) g[2] = Math.max(0, g[2] - step); return gone;
  }
  return { update, gone };
}
