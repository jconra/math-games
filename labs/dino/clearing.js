// A CLEARING ON THE ISLAND (Mathozoic Island, slice 1): a round piece of the land given over to something a page stands there
// (the game's cut laboratory): { x, z, y, r }, its middle and its level in the island's own metres, and its radius. Plain
// JavaScript, no three.js (tested headless). What asking for one does:
//   the ground   drawn at y at r from the middle, sunk UNDER below it inside r - LIP (what stands there brings its own floor),
//                and eased back to the land's own height by r + EASE (terrain.js draws that round as its own fine piece of ground)
//   the plants   none stands within r + PLANT of the middle (jungle.js, plants.js)
//   the animals  none walks within r + 1 (labs/ecosystem-rt/physics.js clearingPosts, in the simulation itself)
// Asked for nothing, nothing is any different.
//   inClearing(L, C)      the land with the clearing in it: the same land file, never written to, whose heightAt is the
//                         ground as cleared; L.clearing is C, with C.lower(h, x, z): the land's own height h at a spot, as cleared
//   levelFor(L, x, z, r)  a level for it: the middle one of the heights over the round, so as much is dug away as filled in
//   landingPlaces(L)      where the laboratory could come down, by rule (PLACE), best first; LANDING: the three found on the
//                         dinosaur island, kept here so no page has to look for them (a test finds them again)
export const UNDER = 0.35, LIP = 0.5, EASE = 4, PLANT = 1.5;
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// the ground's height at d metres from the middle where the land's own is h
export function clearedAt(C, h, d) {
  if (d >= C.r + EASE) return h; if (d >= C.r) return C.y + (h - C.y) * ease((d - C.r) / EASE);
  return d <= C.r - LIP ? C.y - UNDER : C.y - UNDER * (C.r - d) / LIP;
}
export function inClearing(L, C) {
  if (!C) return L; const { x, z, y, r } = C; if (![x, z, y, r].every(Number.isFinite) || !(r > LIP)) throw new Error('A clearing is asked for as { x, z, y, r }, four numbers in metres');
  const own = { x, z, y, r, lower: (h, px, pz) => clearedAt(C, h, Math.hypot(px - x, pz - z)), plantAt: (px, pz) => Math.hypot(px - x, pz - z) >= r + PLANT }, M = Object.create(L);
  M.clearing = own; M.heightAt = (px, pz) => own.lower(L.heightAt(px, pz), px, pz); return M;
}
// (the land's own heights over the round, each square metre; the middle one)
export function levelFor(L, x, z, r) { const H = []; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r) H.push(L.heightAt(x + a, z + b)); H.sort((a, b) => a - b); return Math.round(H[H.length >> 1] * 100) / 100; }

// THE RULE FOR A LANDING PLACE, in metres and degrees (his words: "the player will leave the lab through the control room door. And the
// jungle will be right there. So the area around the cut lab should be able to be developed, such as cutting trees and building
// walls and things"): level ground under the laboratory, woods beside it, level walkable ground round it to build on
export const PLACE = {
  flat: 16, rise: 1.6,          // across 32 m the ground rises and falls no more than this
  fresh: 34, sea: 90,          // nothing of a river or a lake within this, nor of the sea
  sand: 30, cliff: 45, steep: 32,          // no sand within; no cliff, and nothing steeper than this, within
  room: 60, roomShare: 0.9, roomSlope: 18,          // room to build: this share of the ground within 60 m walkable and gentle
  wood: 45, trees: [40, 170],          // trunks within 45 m (to 16 m from the middle): at least so many, and by so many no better
  drink: 300,          // fresh water no further to walk than this, if it can be had
  apart: 600,          // the three stand this far apart, so they are three different places
};
export function landingPlaces(L, { many = 3, rule = PLACE } = {}) {
  const n = L.n, c = L.cell, half = L.world / 2, K = L.kind, S = L.slope, R = rule, out = [];
  // (the stretch of walkable ground every place must be on: the biggest one, joined eight ways)
  const comp = new Int32Array(n * n).fill(-1), st = []; let big = -1, most = 0, nc = 0;
  for (let s = 0; s < n * n; s++) { if (!L.walk[s] || comp[s] >= 0) continue; let size = 0; st.push(s); comp[s] = nc; while (st.length) { const q = st.pop(), i = q % n, j = (q / n) | 0; size++; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= n) continue; const k = v * n + u; if (L.walk[k] && comp[k] < 0) { comp[k] = nc; st.push(k); } } } if (size > most) { most = size; big = nc; } nc++; }
  // (the trunks, by squares of 16 m)
  const Q = 16, gn = Math.ceil(L.world / Q), count = new Uint16Array(gn * gn), T = L.trees; for (let t = 0; t < T.length; t += 6) if (T[t + 4] >= 0.08) count[Math.min(gn - 1, Math.floor((T[t + 1] + half) / Q)) * gn + Math.min(gn - 1, Math.floor((T[t] + half) / Q))]++;
  const rim = Math.ceil(Math.max(R.sea, R.room, R.cliff) / c);
  for (let j = rim; j < n - rim; j += 2) for (let i = rim; i < n - rim; i += 2) {
    const m = j * n + i; if (comp[m] !== big || K[m] !== 2 || S[m] > 8) continue; let lo = 1e9, hi = -1e9, ok = true, all = 0, good = 0;
    for (let b = -rim; b <= rim && ok; b++) for (let a = -rim; a <= rim; a++) {
      const d = Math.hypot(a, b) * c, k = m + b * n + a, w = K[k];
      if ((w === 0 && d < R.sea) || ((w === 5 || w === 6) && d < R.fresh) || (w === 1 && d < R.sand) || ((w === 4 || S[k] > R.steep) && d < R.cliff)) { ok = false; break; }
      if (d <= R.flat) { if (comp[k] !== big) { ok = false; break; } lo = Math.min(lo, L.height[k]); hi = Math.max(hi, L.height[k]); if (hi - lo > R.rise) { ok = false; break; } }
      if (d <= R.room) { all++; if (comp[k] === big && S[k] <= R.roomSlope) good++; }
    }
    if (!ok || good / all < R.roomShare) continue;
    const x = (i + 0.5) * c - half, z = (j + 0.5) * c - half; let trees = 0, sides = 0;
    // (woods beside it, and on how many of its eight sides)
    const by = new Uint8Array(8), g = Math.ceil(R.wood / Q), gi = Math.floor((x + half) / Q), gj = Math.floor((z + half) / Q);
    for (let b = -g; b <= g; b++) for (let a = -g; a <= g; a++) { const px = (gi + a + 0.5) * Q - half - x, pz = (gj + b + 0.5) * Q - half - z, d = Math.hypot(px, pz); if (d > R.wood || d < 12) continue; const v = count[(gj + b) * gn + gi + a]; trees += v; if (v >= 3) by[Math.floor(((Math.atan2(pz, px) / Math.PI + 1) * 4) % 8)] = 1; }
    for (const s of by) sides += s; if (trees < R.trees[0]) continue;
    const drink = L.drink[m] === 65535 ? 9999 : L.drink[m];
    const score = Math.min(1, trees / R.trees[1]) + 0.6 * sides / 8 + 0.8 * (1 - (hi - lo) / R.rise) + 1.2 * (good / all - R.roomShare) / (1 - R.roomShare) + (drink <= R.drink ? 0.8 : 0);
    out.push({ x, z, score, rise: hi - lo, trees, sides, room: good / all, drink });
  }
  out.sort((a, b) => b.score - a.score); const pick = [];
  for (const p of out) { if (pick.length >= many) break; if (pick.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= R.apart)) pick.push({ ...p, y: levelFor(L, p.x, p.z, 12.5) }); }
  pick.looked = out.length; return pick;
}
// the three the rule finds on the dinosaur island (labs/ecosystem-rt/lands/dino-island-seed7), best first, each with the level its ground is cut to
export const LANDING = [
  { x: 791.015625, z: 9.765625, y: 25.33 },
  { x: -560.546875, z: -279.296875, y: 4.7 },
  { x: 400.390625, z: 947.265625, y: 339.97 },
];
