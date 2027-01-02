// WHAT A BUILDING COVERS (Mathozoic Island): a whole footprint on the island's own ground, turned any way (the game's maker, 2027-01-01: "I find myself wishing they could be placed at any angle"). Plain sums, no page (tests/built.test.mjs); built.js puts them up.
//   A building here is { id, x, z, turn: 0 to 4 (in quarter turns, and anything between), w, d (metres, across and deep before it is turned), tall }; heading = turn * PI / 2, a three.js rotation.y.
//   canStand(b, land) -> { ok, why: ['water' | 'cliff' | 'tree' | 'boulder' | 'bush' | 'fence' | 'building' | 'lab' | 'edge' | 'animal'], ids }     land: { heightAt, depthAt, around(x, z, r), others, lab: { x, z, r }, half }
//   bars(b, ground)   what someone on foot meets (walk.js things): rounded bars with the height of their tops        solids(b)   the same for the simulation (labs/ecosystem-rt/fence.js)
//   seatOf(b, ground) -> { y, low }   the height it sits level at (the highest ground under it: nothing is dug away), and how far the ground falls under it, for its legs and footing
export const SITS = { knee: 0.45, slope: 0.62, rise: 0.8, clear: 0.05, bush: 0.35 };          // (metres of water it stands in at the most; metres up for each across it; and in all; metres kept free round it)
const Q = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const headingOf = (b) => (b.turn || 0) * Q;
// a place in the building's own frame (x across, z deep) in the world, and back
export function toWorld(b, x, z) { const c = Math.cos(headingOf(b)), s = Math.sin(headingOf(b)); return [b.x + x * c + z * s, b.z - x * s + z * c]; }
export function toOwn(b, X, Z) { const c = Math.cos(headingOf(b)), s = Math.sin(headingOf(b)), dx = X - b.x, dz = Z - b.z; return [dx * c - dz * s, dx * s + dz * c]; }
export const corners = (b, grow = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => toWorld(b, i * (b.w / 2 + grow), j * (b.d / 2 + grow)));
// how far (X, Z) is from the footprint's side: under 0 inside it
export function apart(b, X, Z) { const [x, z] = toOwn(b, X, Z), dx = Math.abs(x) - b.w / 2, dz = Math.abs(z) - b.d / 2; return dx > 0 || dz > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dz)) : Math.max(dx, dz); }
// (its box along the land's own lines: at a slant, the box round its corners)
const box = (b) => { if (!Number.isInteger(b.turn || 0)) { const c = corners(b), X = c.map((p) => p[0]), Z = c.map((p) => p[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; } const t = b.turn % 2 ? [b.d, b.w] : [b.w, b.d]; return [b.x - t[0] / 2, b.z - t[1] / 2, b.x + t[0] / 2, b.z + t[1] / 2]; };
export function overlap(a, b, gap = 0) { const A = box(a), B = box(b); if (!(A[0] < B[2] + gap && B[0] < A[2] + gap && A[1] < B[3] + gap && B[1] < A[3] + gap)) return false;
  // (one of them at a slant: two boxes are apart if there is a gap between them seen along a side of either)
  if (Number.isInteger(a.turn || 0) && Number.isInteger(b.turn || 0)) return true; const P = corners(a), R = corners(b); for (const q of [a, b]) for (const k of [0, Q]) { const c = Math.cos(headingOf(q) + k), s = -Math.sin(headingOf(q) + k), u = P.map((p) => p[0] * c + p[1] * s), v = R.map((p) => p[0] * c + p[1] * s); if (Math.min(...u) >= Math.max(...v) + gap || Math.min(...v) >= Math.max(...u) + gap) return false; } return true; }
const grid = (b, f) => { const n = Math.max(2, Math.ceil(b.w / 0.5)), m = Math.max(2, Math.ceil(b.d / 0.5)); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) f(...toWorld(b, (i / n - 0.5) * b.w, (j / m - 0.5) * b.d)); };
export function seatOf(b, ground) { let hi = -Infinity, lo = Infinity; grid(b, (x, z) => { const y = ground(x, z); hi = Math.max(hi, y); lo = Math.min(lo, y); }); return { y: hi, low: hi - lo }; }
// a shape of walk.js's ({ x, z, r, heading, half }) reaches into the footprint grown by `gap`
export function touches(b, s, gap = 0) { const n = s.half ? Math.max(1, Math.ceil(s.half / 0.25)) : 0; for (let i = -n; i <= n; i++) { const k = n ? s.half * i / n : 0; if (apart(b, s.x + Math.sin(s.heading || 0) * k, s.z + Math.cos(s.heading || 0) * k) < s.r + gap) return true; } return false; }
export function canStand(b, land) {
  const why = [], ids = [], say = (w, id) => { if (!why.includes(w)) why.push(w); if (id != null && !ids.includes(id)) ids.push(id); }, r = Math.hypot(b.w, b.d) / 2;
  if (land.half && Math.max(Math.abs(b.x), Math.abs(b.z)) + r > land.half) say('edge'); if (land.lab && apart(b, land.lab.x, land.lab.z) < land.lab.r) say('lab');
  let deep = 0; grid(b, (x, z) => { deep = Math.max(deep, land.depthAt(x, z)); }); if (deep > SITS.knee) say('water'); const { low } = seatOf(b, land.heightAt); if (low > Math.min(SITS.rise, SITS.slope * Math.max(b.w, b.d))) say('cliff');
  for (const o of land.others || []) if (o.id !== b.id && overlap(b, o, SITS.clear)) say('building', o.id);
  const N = land.around(b.x, b.z, r + 1); for (const t of N.trunks || []) if (!t.young && touches(b, t, SITS.clear)) say('tree', t.id); for (const t of N.fallen || []) if (touches(b, t, SITS.clear)) say('tree', t.id); for (const s of N.boulders || []) if (touches(b, s, SITS.clear)) say('boulder', s.id); for (const s of N.pieces || []) if (touches(b, s, 0)) say('boulder', s.of || s.id);
  for (const s of N.bushes || []) if (touches(b, { x: s.x, z: s.z, r: SITS.bush }, 0)) say('bush', s.id); for (const f of N.fences || []) if (touches(b, f, SITS.clear)) say('fence', f.id); return { ok: !why.length, why, ids };
}
// (two bars side by side fill a footprint to its corners; in: how far what is drawn stands in from the footprint's edge)
function pair(b, into) { const w = b.w - 2 * into, d = b.d - 2 * into, long = Math.max(w, d), deep = Math.min(w, d), r = b.round ? deep / 2 : deep / 4, half = long / 2 - r, across = w >= d; return (b.round ? [0] : [-1, 1]).map((s) => { const off = s * deep / 4; return across ? { a: [-half, off], b: [half, off], r } : { a: [off, -half], b: [off, half], r }; }); }
export const IN = 0.06;
export function solids(b) { return pair(b, IN).map((p, i) => { const A = toWorld(b, ...p.a), B = toWorld(b, ...p.b); return [b.id + '.' + i, A[0], A[1], B[0], B[1], p.r, false]; }); }
export function bars(b, ground) { const top = seatOf(b, ground).y + b.tall; return solids(b).map(([, ax, az, bx, bz, r]) => { const dx = bx - ax, dz = bz - az; return { id: b.id, x: (ax + bx) / 2, z: (az + bz) / 2, r, heading: Math.atan2(dx, dz), half: Math.hypot(dx, dz) / 2, top, built: true }; }); }
// is somebody (a point r metres round) on it?
export const on = (b, x, z, r = 0) => apart(b, x, z) < r;
// the nearest place off it for someone at (x, z), `r` clear of its side: [x, z], or null if they stand clear already
export function off(b, X, Z, r) { const [x, z] = toOwn(b, X, Z), hw = b.w / 2 + r, hd = b.d / 2 + r; if (Math.abs(x) >= hw || Math.abs(z) >= hd) return null; const ex = hw - Math.abs(x), ez = hd - Math.abs(z); return ex < ez ? toWorld(b, (x < 0 ? -1 : 1) * (hw + 0.02), z) : toWorld(b, x, (z < 0 ? -1 : 1) * (hd + 0.02)); }
// as it is saved: [id, x, z, turn, w, d, tall, round]; and read again (what makes no sense is left out)
export const plain = (b) => [b.id, +b.x.toFixed(3), +b.z.toFixed(3), +(b.turn || 0).toFixed(4), b.w, b.d, b.tall, b.round ? 1 : 0];
export const read = (q) => (Array.isArray(q) && typeof q[0] === 'string' && q.slice(1, 7).every((v) => Number.isFinite(v)) && q[4] > 0 && q[5] > 0 ? { id: q[0], x: q[1], z: q[2], turn: +(((q[3] % 4) + 4) % 4).toFixed(4), w: q[4], d: q[5], tall: q[6], round: !!q[7] } : null);
