// WHERE A BIG ONE CAN WADE. The game's maker, 2026-12-28, of the rope bridge: "your small animals come over behind you, the big ones wait", and "Big ones could ford the river". A wild one walks
// through any river, as deep as it is; one of yours that is too heavy for a bridge and goes with you (tame.js waters) keeps its feet on the river's bed: it goes round by a place low enough for its legs.
// Plain sums over the land's own squares; nothing is worked out until somebody asks.
//   const F = makeFord(land, { cells(kg), line(x0, y0, x1, y1, kg) })     cells: world.js's map of open ground for a body of that weight (ways8, links: the way out of each square, and through a gate); line: is the straight way open for it
//   F.depth(x, y)                          metres of river over its bed there; 0 on land
//   F.free(x0, y0, x1, y1, deep)           the straight line meets no river deeper than that
//   F.way(x0, y0, x1, y1, kg, deep)        -> { pts: [[x, y], ...], long } the shortest way to that place, or to the open ground beside it, that keeps out of such water; null: there is none; 'wet': that place is itself out in the water
//   F.bank(x0, y0, x1, y1, kg, deep, keep) -> [x, y] how far it gets on the straight line before the water is too deep, its own front `keep` metres back from there
import { findFine } from './physics.js?v=36';

const BAND = 0.05, MOST = 250;          // (metres of depth to a step of the map, and how many steps there are)
export function makeFord(land, { cells, line }) {
  const n = land.n, fc = land.cell, K = land.kind, bands = new Uint8Array(n * n), oks = new Map();
  for (let f = 0; f < n * n; f++) if (K[f] === 5) bands[f] = Math.min(MOST, Math.max(1, Math.ceil((land.water[f] - land.height[f]) / BAND)));
  const at = (v) => Math.max(0, Math.min(n - 1, Math.floor(v / fc))), cell = (x, y) => at(y) * n + at(x), mid = (f) => [(f % n + 0.5) * fc, (((f / n) | 0) + 0.5) * fc], bandOf = (deep) => Math.min(MOST, Math.floor(deep / BAND + 1e-6));
  const ok = (b) => { let A = oks.get(b); if (!A) { A = new Uint8Array(256); for (let i = 0; i <= b; i++) A[i] = 1; oks.set(b, A); } return A; };
  const depth = (x, y) => { const f = cell(x, y); return K[f] === 5 ? Math.max(0, land.water[f] - land.height[f]) : 0; };
  function free(x0, y0, x1, y1, deep) { const b = bandOf(deep), d = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.ceil(d / (fc * 0.12))); for (let i = 0; i <= k; i++) if (bands[cell(x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k)] > b) return false; return true; }
  // (the nearest square to a place that it can stand on, no more than `most` squares off)
  function near(m, b, x, y, most) { const i0 = at(x), j0 = at(y); let best = -1, bd = 1e9; for (let r = 0; r <= most && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= n || j >= n) continue; const f = j * n + i; if (!m[f] || bands[f] > b) continue; const [px, py] = mid(f), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = f; } } return best; }
  function way(x0, y0, x1, y1, kg, deep) {
    const m = cells(kg), b = bandOf(deep), s = near(m, b, x0, y0, 4), g = near(m, b, x1, y1, 2); if (s < 0) return null; if (g < 0) return bands[cell(x1, y1)] > b ? 'wet' : null;
    const p = findFine(n, m.ways8, s % n, (s / n) | 0, g % n, (g / n) | 0, { goalR: 0.5, links: m.links, piece: bands, allow: ok(b), tag: 1 }); if (p === null || !p.reached) return null;
    // (thinned: from each point to the farthest it can walk to straight, never through water that deep)
    const P = Array.from(p, mid), pts = []; let a = [x0, y0], long = 0, k = 0;
    while (k < P.length) { let far = k; for (let j = Math.min(P.length - 1, k + 40); j > k; j--) if (free(a[0], a[1], P[j][0], P[j][1], deep) && line(a[0], a[1], P[j][0], P[j][1], kg)) { far = j; break; } pts.push(P[far]); long += Math.hypot(P[far][0] - a[0], P[far][1] - a[1]); a = P[far]; k = far + 1; }
    return { pts, long };
  }
  function bank(x0, y0, x1, y1, kg, deep, keep = 0) { const b = bandOf(deep), m = cells(kg), d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d; let s = 0; for (; s < d; s += 0.5) { const f = cell(x0 + ux * (s + 0.5), y0 + uy * (s + 0.5)); if (bands[f] > b || !m[f]) break; } s = Math.max(0, s - keep); return [x0 + ux * s, y0 + uy * s]; }
  return { depth, free, way, bank };
}
