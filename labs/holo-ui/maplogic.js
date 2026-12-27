// THE MAP'S SUMS, with nothing drawn in them (the tests run them): the land read smoothly out of a grid of heights, which way the small map
// is turned and where a place comes out on it, and the names on the large one kept clear of each other. map.js draws by these.
//
// A GREAT LAND IS A GRID: { n, cell, data, wet? }: n places a side, `cell` metres apart, the land's middle at 0, 0; data (Float32Array) has one number
// a place: the height of what is seen from above there (the ground, or the water's own surface), and WET more where that is water.
export const WET = 4096;
export const isWet = (v) => v > WET / 2, highOf = (v) => (v > WET / 2 ? v - WET : v);
// how much each of the four places round a point counts, f (0 to 1) of the way from the second to the third: a bell, so nothing in the land has a corner.
// (map.js has the same sum in the graphics card's words: BELL there)
export function bell(f) { const g = 1 - f; return [g * g * g / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (3 * g * g * g - 6 * g * g + 4) / 6, f * f * f / 6]; }
// the land at a point: [its height, how much of it is water (0 to 1: the shore is where it is SHORE)]
export const SHORE = 0.42;               // (a river one place wide still shows, also where it runs aslant)
export function landAt(G, x, z) {
  const n = G.n, half = n * G.cell / 2, cx = (x + half) / G.cell - 0.5, cz = (z + half) / G.cell - 0.5, i = Math.floor(cx), j = Math.floor(cz), a = bell(cx - i), b = bell(cz - j), at = (v) => Math.max(0, Math.min(n - 1, v)); let h = 0, w = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const v = G.data[at(j + q - 1) * n + at(i + p - 1)], k = a[p] * b[q]; h += k * highOf(v); if (isWet(v)) w += k; }
  return [h, w];
}

// WHERE SOMEBODY HAS BEEN, if a page keeps that: a coarser grid over the same land, { n, cell, data }: data (Uint8Array) 0 where nobody has been to 255 where the land is known. How much of the land
// shows at a point, 0 to 1, by the same smooth sum; off its edge nothing does. (map.js has it in the graphics card's words: seenAt there)
export function seenAt(G, x, z) {
  const n = G.n, half = n * G.cell / 2, cx = (x + half) / G.cell - 0.5, cz = (z + half) / G.cell - 0.5, i = Math.floor(cx), j = Math.floor(cz), a = bell(cx - i), b = bell(cz - j); let s = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const u = i + p - 1, v = j + q - 1; if (u >= 0 && v >= 0 && u < n && v < n) s += a[p] * b[q] * G.data[v * n + u]; } return s / 255;
}
// (land nobody has seen lies flat on the table, so not even its shape is told; it stands up as the light comes over it: how much of its height, by how much it shows)
export const UP = 0.7; export const standing = (seen) => { const t = Math.max(0, Math.min(1, seen / UP)); return t * t * (3 - 2 * t); };

// THE SMALL MAP TURNS AS YOU TURN: what is before you is up. yaw: the camera's turn about straight up as three.js has it (0 looks along -z, which is north)
export const turnOf = (yaw) => -yaw;
// where north is on the rim: an angle from the right hand, clockwise as a page has it (y down), so the other way round from the table's own turn, seen from above it
export const northOf = (yaw) => yaw - Math.PI / 2;
// where a place comes out on the table before it is tipped: [to the right of you, before you], in metres
export function landsAt(x, z, you, yaw) { const a = turnOf(yaw), dx = x - you.x, dz = z - you.z; return [dx * Math.cos(a) + dz * Math.sin(a), dx * Math.sin(a) - dz * Math.cos(a)]; }

// (your partner walks an arm's length from you, which on a map of a great land is no distance at all: their mark is kept `room` metres from yours, on the side
// where they are, and is where they are once they are further off than that) -> [x, z]
export function besideYou(p, you, room) { const dx = p.x - you.x, dz = p.z - you.z, d = Math.max(1e-3, Math.hypot(dx, dz)), k = (d ** 4 + room ** 4) ** 0.25 / d; return [you.x + dx * k, you.z + dz * k]; }

// THE NAMES, each on a line up from its place, higher until it is clear of the others and of the others' marks. names: [{ x, y (its place on the drawing), t }]
// wide(t): how wide its letters are. byPlace: the furthest back first, else in the turn they had, from the right (inTurn), so that none changes places with another over a hair's breadth. A name whose `left` is true is written to the left of its place.
// Sets each one's `up`
export function apart(names, wide, byPlace = true) {
  const put = []; for (const q of byPlace ? names.slice().sort((a, b) => a.y - b.y) : inTurn(names)) { const w = wide(q.t) + 34, x0 = q.left ? q.x - w : q.x, a = x0 + (q.left ? 0 : 8), b = x0 + w - (q.left ? 8 : 0); q.up = 28; while (q.up < 160 && (put.some((p) => Math.abs(p.y - (q.y - q.up)) < 19 && x0 < p.x + p.w && p.x < x0 + w || (!byPlace && a + 6 < p.at && p.at < b && p.y - 8 < q.y - q.up && q.y - q.up < p.foot + 4)) || names.some((p) => p !== q && Math.abs(p.y - (q.y - q.up)) < 17 && a < p.x + 10 && p.x - 10 < b))) q.up += 6; put.push({ x: x0, y: q.y - q.up, w, at: q.x, foot: q.y }); }
}
// (as they come: the one furthest right is put first and the others go over it, so that no line up goes through another's letters; two change turns only when they are clearly past one another)
function inTurn(names) {
  const L = names.slice().sort((a, b) => (a.nth ?? 1e9) - (b.nth ?? 1e9)), after = (a, b) => (!!a.left !== !!b.left ? a.left : a.left ? a.x > b.x + 12 : b.x > a.x + 12);
  for (let n = L.length; n > 0; n--) for (let i = 0; i + 1 < L.length; i++) if (after(L[i], L[i + 1])) [L[i], L[i + 1]] = [L[i + 1], L[i]]; L.forEach((q, i) => { q.nth = i; }); return L;
}
// how large the full map's page is in a window of W by H points: nearly all of a narrow window; in a wide one 1000 by 640, and from there on with the window: 78 in a hundred of its width, and no wider than its height is good for
export function largeOf(W, H) {
  if (W < 700) return [Math.min(1000, W - 56), Math.min(640, H - 330)];
  const w = Math.min(W - 56, Math.max(1000, Math.min(W * 0.78, (H - 130) * 1.75))); return [w, Math.min(H - 130, Math.max(640, w * 0.64))];
}
