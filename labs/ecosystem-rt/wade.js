// WATER A YOUNG FISHER IS SAFE IN (round twenty-seven). The game's maker's pick: "A young fisher keeps near the water and wades in
// when hunted; hunters do not follow it into deep water". This module knows the water: how deep the sea and the lakes are, the way from anywhere to water
// deep enough, and the way back out. Rivers are not refuges: every animal here walks through them.
//   How deep a land hunter follows: behaviour.js followDepth, by its own hip.
// (No kinds are read here: world.js uses this module, and the kinds' own tables use world.js.)
//   A refuge: water a little deeper than the hunter follows, and out of its jaws' reach: MARGIN deeper, and CORE metres of such water all round.
//   How deep a young fisher goes: SWIM metres and no more. The shores here drop fast (half of them are two metres deep at the first step), so it swims
//   the last of the way; the map holds only water it may go into, or it would turn about at the edge of water too deep for it.
// Nothing here is worked out until a rule asks (every number of the group at 0 never does).
const MARGIN = 0.15, CORE = 1, NO = 1e9, STEP = 0.25, DEEPEST = 2.5;
export const SWIM = 3;
export function makeWade(land, open) {
  const n = land.n, fc = land.cell, K = land.kind, N = n * n, dep = new Float32Array(N), maps = new Map(), outs = [null, null, null], passed = [null, null, null], clsOf = (kg) => kg > 1000 ? 2 : kg > 100 ? 1 : 0;
  for (let f = 0; f < N; f++) dep[f] = K[f] === 0 ? Math.max(0.01, land.sea - land.height[f]) : K[f] === 6 ? Math.max(0.01, land.water[f] - land.height[f]) : 0;
  const cell = (x, y) => { const i = Math.floor(x / fc), j = Math.floor(y / fc); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
  const level = (d) => Math.min(DEEPEST, Math.ceil((d + MARGIN) / STEP) * STEP);
  // (metres to walk, over ground a big body can walk and through water, to the nearest cell in `seed`; `pass` says which cells may be walked)
  function spread(seed, pass) {
    const D = new Float32Array(N).fill(NO), L = []; let q = [];
    for (let f = 0; f < N; f++) if (seed(f)) { D[f] = 0; q.push(f); }
    // (cells in rings of half a cell's width: near enough in order for a walk eight ways)
    const w = fc / 2; L[0] = q;
    for (let b = 0; b < L.length; b++) { const B = L[b]; if (!B) continue; for (let i = 0; i < B.length; i++) { const f = B[i]; if (Math.floor(D[f] / w) !== b) continue; const x = f % n, y = (f / n) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const g = Y * n + X; if (!pass[g] || (dx && dy && (!pass[y * n + X] || !pass[Y * n + x]))) continue;
        const d = D[f] + (dx && dy ? 1.4142 : 1) * fc; if (d < D[g] - 1e-3) { D[g] = d; const bb = Math.floor(d / w); (L[bb] || (L[bb] = [])).push(g); } } } L[b] = null; }
    return D; }
  // (only the ground all the rest is joined to (`comp`, `big`): a patch cut off by cliffs and lakes is no way to the water and no place to come out at.)
  // (for the three sizes of body the ground's own maps are kept for, world.js maskFor: a small one goes between trunks a big one cannot)
  const passes = (c) => { let P = passed[c]; if (P) return P; const m = open(c); P = passed[c] = new Uint8Array(N); for (let f = 0; f < N; f++) P[f] = (dep[f] > 0 && dep[f] <= SWIM) || (m[f] === 1 && m.comp[f] === m.big) ? 1 : 0; return P; };
  // (the way in, for a body of `kg`, to water safe from a hunter that follows to depth d)
  const inTo = (d, kg) => { const lv = level(d), c = clsOf(kg), key = Math.round(lv / STEP) * 3 + c; let M = maps.get(key); if (M) return M;
    M = spread((f) => { if (dep[f] < lv || dep[f] > SWIM) return false; const x = f % n, y = (f / n) | 0; if (x < CORE || y < CORE || x >= n - CORE || y >= n - CORE) return false; for (let dy = -CORE; dy <= CORE; dy++) for (let dx = -CORE; dx <= CORE; dx++) if (dep[(y + dy) * n + x + dx] < lv) return false; return true; }, passes(c)); M.pass = passes(c);
    maps.set(key, M); return M; };
  // (the way out, to ground a grown fisher can walk from)
  const out = (kg) => { const c = clsOf(kg); if (outs[c]) return outs[c]; const m = open(2), M = outs[c] = spread((f) => m[f] === 1 && m.comp[f] === m.big, passes(c)); M.pass = passes(c); return M; };
  // (where the map does not reach (a cell half filled by a trunk), from the best cell within two of it)
  const near = (M, f) => { let b = -1; const cx = f % n, cy = (f / n) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const g = Y * n + X; if (M[g] < NO && (b < 0 || M[g] < M[b])) b = g; } return b; };
  const at = (M, x, y) => { const f = cell(x, y); if (f < 0) return NO; if (M[f] < NO) return M[f]; const b = near(M, f); return b < 0 ? NO : M[b] + fc; };
  // (the point `ahead` metres on down map M from x, y, as [x, y], or null where the map does not reach)
  function on(M, x, y, ahead) { let f = cell(x, y); if (f < 0) return null; if (M[f] >= NO) { f = near(M, f); return f < 0 ? null : [(f % n + 0.5) * fc, (((f / n) | 0) + 0.5) * fc]; }
    const P = M.pass, from = M[f];
    while (M[f] > 0 && from - M[f] < ahead) { const cx = f % n, cy = (f / n) | 0; let b = f; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const g = Y * n + X; if (dx && dy && (!P[cy * n + X] || !P[Y * n + cx])) continue; if (M[g] < M[b]) b = g; } if (b === f) break; f = b; }
    return [(f % n + 0.5) * fc, (((f / n) | 0) + 0.5) * fc]; }
  return { depth: (x, y) => { const f = cell(x, y); return f < 0 ? 0 : dep[f]; }, inTo, out, at, on, level, dep, cell, n, fc, NO };
}
