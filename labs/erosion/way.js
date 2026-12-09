// A WAY UP ONTO THE HIGH MESA (island round three; Shapes: "Way up"). The game's maker, 2026-12-08: "It would be nice if
// the upper Mesa was accessible. I want it to also be realistic. Maybe we can get a shallow area were the top mesa can be
// accessed." A big animal walks ground up to 35 degrees, and the island's table mountain stands on cliffs all round.
//
// What nature leaves on a rainy table mountain is a side valley: a stream off the top cuts back into the rim (on the real
// tepuis and on Table Mountain the ways up are such gorges), and the rock it brings down lies below its mouth as a fan of
// rubble, a slope that runs out onto the ground beneath. So the way up is that valley and its fan, made by the Rivers
// stage as its last work (on the land the rivers have finished, so the valleys it comes down into are where they will be)
// and then worked on by every later stage like any other ground (the rain gullies it, the weather and the crumbling wear
// its walls, the lakes stage runs the top's stream down it): a floor that climbs gently from the ground below, through a
// notch cut back into the rim, onto the top; steep walls where it is cut into the mesa; the rubble's own slope at its
// sides where it stands out over the ground. (Laid in the Big shapes stage instead, the rivers cut the top's water down
// it into a gorge a hundred metres deep, and its foot came out in a river canyon.)
//
// pickWay (plain JavaScript, on the rivers' finished land at half size or coarser) finds where: of every place on the rim
// of the biggest high top, and every way out from it, the one where the valley and its fan move the least ground, whose
// foot lies on the biggest stretch of ground a big animal can walk below, never over the sea. The shader (shaders.js,
// WAY) then cuts and lays it.
//   pickWay({ h, n, world, height, sea, slope, wide }) -> { A: [x, z] the foot, B: [x, z] the head (metres from the
//   middle), lo, hi: the floor's height there (m), wide: the floor's half width at the head (m), rim (0..1: where along
//   from the foot the way passes the top's rim), bend (m), notch (m: how
//   deep the valley is cut where it passes the rim), len (m), top: { km2, height }, foot: { height } } or null
export const WAY_PROFILE = 1.15;   // the floor's height along the way: lo + (hi - lo) * t ^ this (a stream's bed, steeper toward its head)
export const WAY_WALL = 1.43;      // the walls where the valley is cut into the mesa: this much up for each metre out (55 degrees,
                                   // what the soft rock stands at: steeper, the crumbling brings them down onto the floor)
export const WAY_FAN = 0.58;       // the rubble's slope at the sides of the fan: this much down for each metre out (30 degrees)
export const WAY_WIDEN = 1.6;      // the floor is this much wider at the foot than at the head: the fan spreads

export function pickWay({ h, n, world, height, sea = 0, slope = 20, wide = 50, why = null }) {
  const N = n * n, cell = world / n, seaL = sea == null ? -1e9 : sea;
  let maxH = -1e9; for (let c = 0; c < N; c++) maxH = Math.max(maxH, h[c]);
  // THE HIGH TOP: ground within a fifth of the land's height of its highest point that is gentle (under 20 degrees at this
  // size: steeper, two tops can seem joined over a ridge no animal could walk), joined; the biggest piece is the mesa's
  // top. (Its own rocky spots and the edge of its cliffs, two cells round it, count as inside it, for the valley's head.)
  const thr = maxH - 0.2 * height, tf = Math.tan(20 * Math.PI / 180), top = new Uint8Array(N), comp = new Int32Array(N).fill(-1), st = new Int32Array(N), size = [];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; top[c] = h[c] > thr && Math.hypot(h[c + 1] - h[c - 1], h[c + n] - h[c - n]) / (2 * cell) < tf ? 1 : 0; }
  let nc = 0;
  for (let s = 0; s < N; s++) { if (!top[s] || comp[s] >= 0) continue; let sp = 0, sz = 0; st[sp++] = s; comp[s] = nc;
    while (sp) { const c = st[--sp], x = c % n, y = (c / n) | 0; sz++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = yy * n + xx; if (top[q] && comp[q] < 0) { comp[q] = nc; st[sp++] = q; } } }
    size.push(sz); nc++; }
  if (!nc) return null;
  let tb = 0; for (let k = 1; k < nc; k++) if (size[k] > size[tb]) tb = k;
  if (size[tb] * cell * cell < 30000) return null;
  const isTop = (c) => comp[c] === tb, near = new Uint8Array(N);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = y * n + x; if (h[c] <= thr) continue;
    let k = false; for (let dy = -2; dy <= 2 && !k; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n && isTop(yy * n + xx)) { k = true; break; } } near[c] = k ? 1 : 0; }
  const inTop = (c) => near[c] === 1;
  const topH = []; for (let c = 0; c < N; c++) if (isTop(c)) topH.push(h[c]); topH.sort((a, b) => a - b);
  const hi = topH[Math.floor(topH.length * 0.5)];
  // THE GROUND BELOW: land under the top that a big animal can walk (gentler than 30 degrees at this size, which smooths
  // the ground a little: 35 on the finished land's cells), joined; the biggest piece is where the foot must be
  const tg = Math.tan(30 * Math.PI / 180), gnd = new Uint8Array(N), gc = new Int32Array(N).fill(-1), gs = [];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const c = y * n + x; if (h[c] <= seaL + 1 || h[c] > thr) continue;
    if (Math.hypot(h[c + 1] - h[c - 1], h[c + n] - h[c - n]) / (2 * cell) < tg) gnd[c] = 1; }
  let ng = 0;
  for (let s = 0; s < N; s++) { if (!gnd[s] || gc[s] >= 0) continue; let sp = 0, sz = 0; st[sp++] = s; gc[s] = ng;
    while (sp) { const c = st[--sp], x = c % n, y = (c / n) | 0; sz++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = yy * n + xx; if (gnd[q] && gc[q] < 0) { gc[q] = ng; st[sp++] = q; } } }
    gs.push(sz); ng++; }
  if (!ng) return null;
  let gb = 0; for (let k = 1; k < ng; k++) if (gs[k] > gs[gb]) gb = k;
  // (a foot on another big stretch, at least two fifths of the biggest, is taken when none on the biggest can be had: it
  // costs twice as much, and the stretches may still join down below)
  const bigOK = (k) => k >= 0 && gs[k] >= 0.4 * gs[gb];
  // (the heights between cells; x, z in metres)
  const H = (x, z) => { const fx = Math.max(0, Math.min(n - 1.001, (x + world / 2) / cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + world / 2) / cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i;
    return (h[c] * (1 - u) + h[c + 1] * u) * (1 - v) + (h[c + n] * (1 - u) + h[c + n + 1] * u) * v; };
  const cellOf = (x, z) => { const i = Math.floor((x + world / 2) / cell), j = Math.floor((z + world / 2) / cell); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
  // THE PLACES TRIED: every rim cell of the top (a top cell beside one that is not), each looking out the way the land
  // falls there, and 15 and 30 degrees either side; for each, the valley cut back into the top by none to nine tenths of
  // the drop. First along the middle line alone, to keep the forty cheapest; then each of those along its whole width,
  // bent one way and the other.
  const tanA = Math.tan(slope * Math.PI / 180), ds = cell / 2, maxRun = 2400, keep = [];
  for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
    const c = y * n + x; if (!isTop(c) || (isTop(c - 1) && isTop(c + 1) && isTop(c - n) && isTop(c + n))) continue;
    // (the way out: away from the top's cells round here)
    let ox = 0, oy = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; if (isTop(yy * n + xx)) { ox -= dx; oy -= dy; } }
    const ol = Math.hypot(ox, oy); if (ol < 1e-6) continue;
    const rx = (x + 0.5) * cell - world / 2, rz = (y + 0.5) * cell - world / 2;
    for (const turn of [-30, -15, 0, 15, 30]) {
      const a = Math.atan2(oy, ox) + turn * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a);
      // the ground along the way out (s: metres out from the rim), and back into the top (s < 0)
      const g = [], gIn = [];
      for (let s = 0; s <= maxRun; s += ds) g.push(H(rx + ux * s, rz + uz * s));
      for (let s = ds; s <= maxRun * 0.6; s += ds) { const cc = cellOf(rx - ux * s, rz - uz * s); gIn.push(cc >= 0 && inTop(cc) ? H(rx - ux * s, rz - uz * s) : NaN); }
      // how far it falls within the run: the drop the valley must climb
      let low = Infinity; for (const v of g) low = Math.min(low, v);
      const drop = hi - low; if (drop < 20) { if (why) why.noDrop = (why.noDrop || 0) + 1; continue; }
      for (const share of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
        const notch = share * drop, sh = notch / tanA;          // (how far back into the top the valley's head lies)
        if (sh > 0 && Math.floor(sh / ds) - 1 >= gIn.length) continue;
        // the head must lie inside the top all the way back
        let inside = true; for (let k = 0; k < Math.floor(sh / ds); k++) if (!(gIn[k] === gIn[k])) { inside = false; break; }
        if (!inside) { if (why) why.headOut = (why.headOut || 0) + 1; continue; }
        // the floor: hi - notch at the rim, falling tanA a metre outward; the foot where it meets the ground again
        let fill = 0, cut = 0, foot = -1, overSea = false, off = false;
        for (let k = 0; k < g.length; k++) { const z = hi - notch - k * ds * tanA, gv = g[k];
          if (gv < seaL + 3 && z > gv) { overSea = true; break; }
          if (z > gv + 3) off = true; else if (off && gv >= z) { foot = k; break; }
          if (z > gv) fill += (z - gv) * ds; else cut += (gv - z) * ds; }
        if (overSea || foot < 0) { if (why) why[overSea ? 'overSea' : 'noFoot'] = (why[overSea ? 'overSea' : 'noFoot'] || 0) + 1; continue; }
        for (let k = 0; k < Math.floor(sh / ds); k++) { const z = hi - notch + (k + 1) * ds * tanA; cut += Math.max(0, gIn[k] - z) * ds; }
        const fx = rx + ux * foot * ds, fz = rz + uz * foot * ds, fc = cellOf(fx, fz); if (fc < 0) continue;
        // (the foot on the main ground itself, and the ground on past it too: not on the edge of a drop)
        const q0 = cellOf(fx, fz), on = q0 >= 0 ? gc[q0] : -1; let onMain = bigOK(on);
        for (let e = 1; e <= 4 && onMain; e++) { const q = cellOf(fx + ux * e * cell, fz + uz * e * cell); if (q < 0 || gc[q] !== on) onMain = false; }
        if (!onMain) { if (why) why.footOff = (why.footOff || 0) + 1; continue; }
        keep.push({ cost: (3 * fill + cut) * (on === gb ? 1 : 2), other: on !== gb, A: [fx, fz], B: [rx - ux * sh, rz - uz * sh], rim: foot * ds / (foot * ds + sh), lo: hi - notch - foot * ds * tanA, notch });
      }
    }
  }
  keep.sort((p, q) => p.cost - q.cost);
  // THE WHOLE WIDTH: along the way (its bend as the shader lays it), every half cell, the floor at five places across;
  // never over the sea. The cost: the ground moved, the rubble laid counting three times (and inside the rim, where a
  // gully crossing the floor must be choked with rubble, five times: a valley seldom crosses a gorge).
  let best = null;
  const tried = new Set();
  for (const k0 of keep) {
    if (tried.size >= 40) break;
    const key = k0.A.map((v) => Math.round(v / 40)).join() + '/' + k0.B.map((v) => Math.round(v / 40)).join(); if (tried.has(key)) continue; tried.add(key);
    const len = Math.hypot(k0.A[0] - k0.B[0], k0.A[1] - k0.B[1]), d = [(k0.B[0] - k0.A[0]) / len, (k0.B[1] - k0.A[1]) / len], nr = [-d[1], d[0]];
    for (const bend of [0.06 * len, -0.06 * len, 0]) {
      let fill = 0, cut = 0, lost = 0, bad = false;
      const steps = Math.ceil(len / ds);
      for (let k = 0; k <= steps && !bad; k++) { const t = k / steps, z = k0.lo + (hi - k0.lo) * Math.pow(t, WAY_PROFILE), hw = wide * (WAY_WIDEN + (1 - WAY_WIDEN) * t);
        const px = k0.A[0] + (k0.B[0] - k0.A[0]) * t + nr[0] * bend * Math.sin(Math.PI * t), pz = k0.A[1] + (k0.B[1] - k0.A[1]) * t + nr[1] * bend * Math.sin(Math.PI * t);
        for (const f of [-1, -0.5, 0, 0.5, 1]) { const gv = H(px + nr[0] * hw * f, pz + nr[1] * hw * f), q = cellOf(px + nr[0] * hw * f, pz + nr[1] * hw * f);
          if (q >= 0 && isTop(q) && gv > z + 2) lost += ds * hw * 2 / 5;
          if (gv < seaL + 3 && z > gv) { bad = true; break; }
          if (z > gv) fill += (z - gv) * ds / 5 * (t > k0.rim + 0.03 ? 5 / 3 : 1); else cut += (gv - z) * ds / 5; } }
      // (and the share of the top the valley takes away: a small top gets a ramp of rubble rather than lose itself to a notch)
      const share = lost / (size[tb] * cell * cell);
      if (bad || share > 0.3) { if (why) why[bad ? 'wideOverSea' : 'eatsTop'] = (why[bad ? 'wideOverSea' : 'eatsTop'] || 0) + 1; continue; }
      const cost = (3 * fill + cut) * (1 + 3 * share) * (k0.other ? 2 : 1);
      if (!best || cost < best.cost) best = { ...k0, bend, len, cost, fill, cut };
    }
  }
  if (why) why.kept = keep.length;
  if (!best) return null;
  return { A: best.A, B: best.B, lo: best.lo, hi, wide, footOnBiggest: !best.other, rim: best.rim, bend: best.bend, notch: best.notch, len: best.len, cost: best.cost, fill: best.fill, cut: best.cut,
    top: { km2: size[tb] * cell * cell / 1e6, height: hi }, foot: { height: best.lo } };
}
