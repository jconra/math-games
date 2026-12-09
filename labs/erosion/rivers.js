// THE ISLAND'S FRESH WATER, worked out on the land itself (plain JavaScript, run by the Lakes stage, pipeline.js):
//   shrinkLakes(...)  "Biggest lake": a lake bigger than that drains down through a cut in its rim until it is no bigger
//   riverBeds(...)    "Rivers as water": each river in a bed cut below the land, with banks, its water lying in the bed
//                     and running downhill; the picture the view draws the water from
// The game's maker, 2026-12-08: "I think some of those lakes are a bit too large ... I just think that we need to improve
// the look of the rivers for the game." Round one painted each river flat on the grass; now the ground is cut.
// (The way a lake is lowered is Mathwood's "THE OUTLET WORN DOWN" (world/valley.js): the overflow wears its way out
// through the lowest point of the rim, and the lake shrinks but stays.)

const DX = [1, -1, 0, 0, 1, -1, 1, -1], DY = [0, 0, 1, -1, 1, 1, -1, -1], DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

// (the ground at cell c taken down to `to`: the loose ground first, then the rock under it; px is the land's RGBA
// (rock, loose, ...) as the stage holds it, hgt their sum)
function cutTo(px, hgt, c, to) {
  if (!(hgt[c] > to)) return false;
  const cut = hgt[c] - to, es = Math.min(px[c * 4 + 1], cut); px[c * 4 + 1] -= es; px[c * 4] -= cut - es; hgt[c] = to; return true;
}

// SMALLER LAKES ("Biggest lake", hectares; 0: as big as the hollows make them). fd is fillAndDrain of the land as it is:
// every hollow it fills (deeper than `depth`, not the sea) covering more than maxHa is lowered to the level that leaves
// about maxHa under water. A channel is cut from its deepest place along the way its water leaves, through the lowest
// point of its rim (where it spills), and on down outside, falling 1 in 100, until the land outside is lower than the
// channel: a river runs out through it. Where that level would be under the sea's (a lagoon behind a beach whose floor
// lies under sea level), the level stays just over the sea and the lagoon's outer floor is silted up to it.
// Returns how many lakes were lowered and how many cells were cut or silted.
export function shrinkLakes({ hgt, px, N, cell, sea = null, inSea = null, depth = 1, maxHa = 0, fd }) {
  const NN = N * N, maxCells = Math.max(4, Math.round(maxHa * 1e4 / (cell * cell))), W = fd.W, A = fd.A;
  const seen = new Uint8Array(NN), st = new Int32Array(NN), part = [];
  let lowered = 0, cells = 0; const lakes = [];
  for (let s0 = 0; s0 < NN; s0++) {
    if (seen[s0] || W[s0] <= hgt[s0] + 1e-3 || (inSea && inSea[s0])) continue;
    let sp = 0, deepest = 0, low = s0, out = s0; part.length = 0; st[sp++] = s0; seen[s0] = 1;
    while (sp) {
      const c = st[--sp]; part.push(c); if (W[c] - hgt[c] > deepest) { deepest = W[c] - hgt[c]; low = c; } if (A[c] > A[out]) out = c;
      const x = c % N, y = (c / N) | 0;
      for (let d = 0; d < 4; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const q = yy * N + xx; if (seen[q] || W[q] <= hgt[q] + 1e-3 || (inSea && inSea[q])) continue; seen[q] = 1; st[sp++] = q; }
    }
    if (part.length <= maxCells || deepest <= depth) continue;
    // the level that leaves maxCells under water
    const hs = Float32Array.from(part, (c) => hgt[c]).sort(), L0 = W[out];
    let L2 = hs[maxCells - 1]; if (sea != null) L2 = Math.max(L2, sea + 0.6);
    // (a lagoon lying so near the sea's level that it cannot be lowered (island round three): it silts up instead, its
    // shallowest part beyond the size built up just over its water, a marsh by the shore, so it is no bigger)
    if (L2 >= L0 - 0.1) {
      const sorted = part.slice().sort((a, b) => hgt[b] - hgt[a]);
      for (let k = 0; k < sorted.length - maxCells; k++) { const c = sorted[k]; px[c * 4 + 1] += L0 + 0.15 - hgt[c]; hgt[c] = L0 + 0.15; cells++; }
      lakes.push({ cells: part.length, from: +L0.toFixed(2), to: +L0.toFixed(2), silted: true }); lowered++;
      continue;
    }
    lakes.push({ cells: part.length, from: +L0.toFixed(2), to: +L2.toFixed(2) });
    lowered++;
    // (a floor under the sea's level: the shallowest of its cells under L2, past maxCells, silted up to just over it)
    const under = part.filter((c) => hgt[c] < L2);
    if (under.length > maxCells) { under.sort((a, b) => hgt[b] - hgt[a]); for (let k = 0; k < under.length - maxCells; k++) { const c = under[k]; px[c * 4 + 1] += L2 + 0.15 - hgt[c]; hgt[c] = L2 + 0.15; cells++; } }
    // the channel: from the deepest place down the water's way (W falling), through the spill, on until the land outside
    // has been under it for three cells in a row (or the sea)
    let c = low, dist = 0, outside = 0, below = 0;
    for (let step = 0; step < 6000; step++) {
      const inLake = W[c] > hgt[c] + 1e-3 && seen[c];
      if (!inLake) outside = 1;
      const t = outside ? L2 - 0.1 - 0.01 * dist : L2 - 0.1;
      if (outside && hgt[c] < t - 0.5) below++; else below = 0;
      if (below >= 3 || (inSea && inSea[c])) break;
      if (cutTo(px, hgt, c, t)) cells++;
      const x = c % N, y = (c / N) | 0;
      for (let d = 0; d < 4; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 1 || yy < 1 || xx >= N - 1 || yy >= N - 1) continue; if (cutTo(px, hgt, yy * N + xx, t + 0.4)) cells++; }
      // (the next cell: the lowest neighbour on the filled surface, lower than here)
      let nx = -1, nw = W[c];
      for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx; if (W[q] < nw) { nw = W[q]; nx = q; } }
      if (nx < 0) break;
      if (outside) dist += cell * DD[Math.max(0, [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1].indexOf(nx - c))];
      c = nx;
    }
  }
  return { lowered, cells, lakes };
}

// RIVER BEDS ("Rivers as water"). Wherever at least `thr` m² of land drains through a cell (A, the lab's own water count),
// off the lakes and the sea, a river runs. Its water lies a little under the land round it (the banks stand over it),
// following the filled surface W down the valley so it only ever runs downhill; its bed is cut below the water, deepest
// in the middle. The more land drains to it the wider and deeper: one cell across at the smallest, three at four times
// that, five at sixteen; the water 0.45 to 1.65 m deep in the middle, the banks 0.25 to 0.65 m over it. A river's water
// never lies lower than the lake or sea it runs into (`order`: fillAndDrain's cells from the lowest up, so each cell
// knows the level of the water its own runs into), so it comes into them level, without a step, and never runs uphill.
// Returns:
//   mask   1 on every cell under the river's water
//   lvl    the water's surface (m) on those cells, -1e6 elsewhere
//   tex    for the view, four floats a cell: the water's surface (m; on the river and two cells round it, so the
//          drawn water meets the banks wherever they rise through it; -1000 elsewhere), which way it flows (x, z: a unit
//          direction) and how steeply its surface falls (rise over run; white water past about 0.1, falling water past 0.5)
//   cut    how many cells were cut
export function riverBeds({ hgt, px, N, cell, A, W, order, lake, inSea = null, sea = 0, thr, carve = true }) {
  const NN = N * N, mask = new Uint8Array(NN), lvl = new Float32Array(NN).fill(-1e6), bed = new Float32Array(NN).fill(1e9), best = new Float32Array(NN).fill(1e9);
  const wet = (c) => lake[c] > -1e5 || (inSea && inSea[c]);
  let cut = 0;
  // (the level of the lake or sea each cell's water runs into: from the lowest cell up, each takes its receiver's)
  const term = new Float32Array(NN).fill(-1e6);
  for (let t = 0; t < NN; t++) { const c = order[t];
    if (wet(c)) { term[c] = lake[c] > -1e5 ? lake[c] : sea; continue; }
    const x = c % N, y = (c / N) | 0; let lo = W[c], r = -1;
    for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx; if (W[q] < lo) { lo = W[q]; r = q; } }
    term[c] = r >= 0 ? term[r] : -1e6; }
  for (let i = 0; i < NN; i++) {
    if (A[i] < thr || wet(i)) continue;
    const k = Math.log2(A[i] / thr), kk = Math.min(4, k), r = k >= 4 ? 2 : k >= 2 ? 1 : 0, x = i % N, y = (i / N) | 0;
    const fb = 0.25 + 0.1 * kk, ws = Math.max(W[i] - fb, Math.min(term[i], W[i])), deep = 0.45 + 0.3 * kk;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + 1) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const q = yy * N + xx; if (wet(q)) continue;
      // (a cell up the valley's side is no part of the channel)
      if (q !== i && hgt[q] > ws + fb + 0.6) continue;
      const dd = Math.hypot(dx, dy);
      if (dd < best[q] || (dd === best[q] && ws < lvl[q])) { best[q] = dd; lvl[q] = ws; }
      bed[q] = Math.min(bed[q], ws - deep * (1 - (dd / (r + 1)) ** 2));
      mask[q] = 1;
    }
  }
  for (let q = 0; q < NN; q++) if (mask[q]) { if (carve && cutTo(px, hgt, q, bed[q])) cut++; if (!(lvl[q] > hgt[q])) lvl[q] = hgt[q] + 0.05; }
  // which way each river cell flows, and how steeply: down its own water to the river cells round it that lie lower
  const tex = new Float32Array(NN * 4);
  for (let c = 0; c < NN; c++) tex[c * 4] = -1000;
  for (let c = 0; c < NN; c++) {
    if (!mask[c]) continue;
    const x = c % N, y = (c / N) | 0; let fx = 0, fz = 0, st = 0;
    for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx;
      const to = mask[q] ? lvl[q] : wet(q) ? lvl[c] - 0.05 : null; if (to == null) continue;
      const s = (lvl[c] - to) / (cell * DD[d]); if (s <= 0) continue; fx += DX[d] / DD[d] * s; fz += DY[d] / DD[d] * s; if (mask[q]) st = Math.max(st, s); }
    // (no lower river cell round it: the way the water goes on the filled surface)
    if (fx === 0 && fz === 0) { let lo = W[c], bd = -1; for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx; if (W[q] < lo) { lo = W[q]; bd = d; } }
      if (bd >= 0) { fx = DX[bd]; fz = DY[bd]; st = Math.max(st, (W[c] - lo) / (cell * DD[bd])); } }
    const l = Math.hypot(fx, fz) || 1;
    tex[c * 4] = lvl[c]; tex[c * 4 + 1] = fx / l; tex[c * 4 + 2] = fz / l; tex[c * 4 + 3] = st;
  }
  // (the way it flows smoothed once along the river, so the water turns with the bends and not in eighths)
  { const f = tex.slice();
    for (let c = 0; c < NN; c++) { if (!mask[c]) continue; const x = c % N, y = (c / N) | 0; let sx = 2 * f[c * 4 + 1], sz = 2 * f[c * 4 + 2];
      for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx; if (!mask[q]) continue; sx += f[q * 4 + 1]; sz += f[q * 4 + 2]; }
      const l = Math.hypot(sx, sz); if (l > 1e-6) { tex[c * 4 + 1] = sx / l; tex[c * 4 + 2] = sz / l; } } }
  // the band round the river: two cells out, each the water of the river cell next to it (the drawn water's edge lies
  // where the bank rises through it)
  let front = []; for (let c = 0; c < NN; c++) if (mask[c]) front.push(c);
  const band = new Uint8Array(NN);
  for (let ring = 0; ring < 2; ring++) {
    const next = [];
    for (const c of front) { const x = c % N, y = (c / N) | 0;
      for (let d = 0; d < 8; d++) { const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = yy * N + xx;
        if (mask[q] || band[q] || wet(q)) continue; band[q] = 1; for (let j = 0; j < 3; j++) tex[q * 4 + j] = tex[c * 4 + j]; tex[q * 4 + 3] = -Math.abs(tex[c * 4 + 3]) - 1e-3; next.push(q); } }
    front = next;
  }
  return { mask, lvl, tex, cut };
}
