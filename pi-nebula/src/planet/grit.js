// THE GROUND UNDERFOOT: what a person standing on a planet sees at their feet. Two blind critics (2026-11-26) found it
// a blurry smear of blotches, or one flat colour, on every kind of planet: no stones, cracks, tufts or ripples. This is
// a small picture of that grain, made here in code, that repeats; the ground's picture (src/planet/ground.js) lays it
// over the ground near the camera only (it fades out by GRIT.far metres), twice, at two sizes and turned against each
// other so it does not repeat in a pattern you can see, and each kind of ground takes what fits it (GRIT.kinds).
// Plain numbers, no THREE: the tests read it in node.
//
//   gritData(size)    Uint8Array size x size x 4, repeating at its edges:
//                     R  small stones: 0 none, else the stone (its shade: 1 .. 255, darker toward its edge)
//                     G  cracks: how dark (thin lines between the cells of dried ground)
//                     B  tufts: short blades of grass and dry stalks (how much)
//                     A  ripples: wind ripples in sand (128 the middle, lighter and darker either side)
//   GRIT.kinds[id]    how much of each a kind of ground shows: [stones, cracks, tufts, ripples], and where (tufts where
//                     something grows, ripples on the loose ground, cracks on the hard)
export const GRIT = {
  size: 512,
  far: 26,                // metres: gone by here (only on the best quality: on a phone's it read as polka dots)
  // one layer of it, no stones, on the medium level too (a phone's: a touch screen gets medium, src/station.js) on the
  // alien worlds (not the moon or the Earth worlds: src/planet/ground.js): PLANETS 3, measured within +0.2 ms on the
  // phone view slowed 4x (rigs/planets-3/cost: on foot -0.1 to +0.1 over seven worlds)
  medium: true,
  scales: [1.9, 0.62],    // metres across one repeat of the picture, the two layers
  kinds: {
    moon: [0.6, 0.2, 0.0, 0.0],
    meadow: [0.35, 0.15, 1.0, 0.0],
    canyon: [0.4, 0.45, 0.35, 1.0],
  },
};

function rand(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function gritData(S = GRIT.size) {
  const out = new Uint8Array(S * S * 4), R = rand(7331);
  // ── STONES: round-ish pebbles of many sizes, scattered (a jittered grid, each cell maybe a stone) ──
  const stone = new Float32Array(S * S);
  const placeStones = (cells, chance, rMin, rMax) => {
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      if (R() > chance) continue;
      const cx = (i + R()) / cells * S, cy = (j + R()) / cells * S, r = (rMin + (rMax - rMin) * R() ** 2) * S, sq = 0.6 + 0.5 * R(), a = R() * Math.PI, shade = 0.35 + 0.65 * R();
      const ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(r * 1.6);
      for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
        const u = (x * ca + y * sa) / r, v = (-x * sa + y * ca) / (r * sq), d = u * u + v * v;
        if (d >= 1) continue;
        const px = ((Math.floor(cx + x) % S) + S) % S, py = ((Math.floor(cy + y) % S) + S) % S, k = py * S + px;
        // (lit from one side, a darker rim where it meets the ground)
        const lit = shade * (0.75 + 0.35 * (-u * 0.6 - v * 0.5)) * (1 - 0.45 * d * d);
        stone[k] = Math.max(stone[k], Math.max(0.02, Math.min(1, lit)));
      }
    }
  };
  placeStones(26, 0.45, 0.004, 0.012); placeStones(12, 0.35, 0.010, 0.026); placeStones(5, 0.4, 0.022, 0.045);
  // ── CRACKS: the edges between cells of dried ground (the gap between nearest and second-nearest of scattered points) ──
  const C = 9, pts = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + 0.7 * R()) / C, (j + 0.15 + 0.7 * R()) / C]);
  const crack = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, ci = Math.floor(u * C), cj = Math.floor(v * C); let d1 = 9, d2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ((ci + di) % C + C) % C, jj = ((cj + dj) % C + C) % C, p = pts[jj * C + ii];
      const px = p[0] + Math.floor((ci + di) / C), py = p[1] + Math.floor((cj + dj) / C);
      const dx = px - u, dy = py - v, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const e = (d2 - d1) * S;      // (pixels from the edge between two cells)
    crack[y * S + x] = Math.max(0, 1 - e / 1.6);
  }
  // ── TUFTS: short blades, leaning every way, in small clumps ──
  const tuft = new Float32Array(S * S);
  for (let c = 0; c < 260; c++) {
    const cx = R() * S, cy = R() * S, blades = 3 + Math.floor(R() * 7), lean0 = R() * Math.PI * 2;
    for (let b = 0; b < blades; b++) {
      const a = lean0 + (R() - 0.5) * 2.2, len = (0.012 + 0.03 * R()) * S, ox = (R() - 0.5) * 6, oy = (R() - 0.5) * 6, w = 0.5 + 0.6 * R();
      for (let t = 0; t <= 1; t += 0.5 / len) {
        const x = cx + ox + Math.cos(a) * len * t, y = cy + oy + Math.sin(a) * len * t, k = (((Math.floor(y) % S) + S) % S) * S + (((Math.floor(x) % S) + S) % S);
        tuft[k] = Math.max(tuft[k], w * (1 - 0.5 * t));
      }
    }
  }
  // ── RIPPLES: wind ripples, wavy, a few to the picture's width, their crests sharper on one side ──
  const rip = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, warp = 0.035 * Math.sin(2 * Math.PI * (u * 2 + 0.3)) + 0.02 * Math.sin(2 * Math.PI * (u * 5 + v * 1));
    const ph = (v + warp) * 11, f = ph - Math.floor(ph);
    rip[y * S + x] = f < 0.7 ? f / 0.7 : (1 - f) / 0.3;     // (a long gentle side and a short steep one)
  }
  for (let k = 0; k < S * S; k++) {
    out[k * 4] = Math.round(stone[k] * 255);
    out[k * 4 + 1] = Math.round(crack[k] * 255);
    out[k * 4 + 2] = Math.round(Math.min(1, tuft[k]) * 255);
    out[k * 4 + 3] = Math.round(rip[k] * 255);
  }
  return out;
}

// ── DRIED MUD, CRACKED INTO PLATES (PLANETS 3, the dry beds; the game's maker, 2026-11-30: "Can we use a cracked desert
// texture for dry lake areas?", with his picture, and "if you can create something similar with code that is even
// better"). Made like his picture: plates of uneven sizes, five to seven sided with curved sides (a weighted Voronoi,
// some plates split again), cracks that wander in width, fork and now and then end short inside a plate, a lighter lip
// along each plate's edge where it curls up, a shade of its own for each plate, fine grit on the plates. It carries no
// colour (each world's bed colour is laid over it) and no light from a side (the planet's sun lights it), and repeats
// exactly at its edges.
//   crackData(size)   Uint8Array size x size x 4: R the plate's shade (0 deep in a crack .. lip lighter), G each plate's
//                     own tone (128 the middle), B and A which way the mud faces (the slope of its height across and
//                     down the picture, 128 level: plates up, cracks sunk, the lip curled up; CRACKS.slope its gain);
//                     CRACKS.plates plates across, about
export const CRACKS = { size: 512, plates: 9, mean: 0.66, slope: 3 };
export function crackData(S = CRACKS.size) {
  const out = new Uint8Array(S * S * 4), R = rand(9127), height = new Float32Array(S * S);
  // the plates' middles: one in each cell of a grid, jittered, each with a weight (bigger and smaller plates), and here and
  // there a second in the same cell (a plate split in two)
  const C = CRACKS.plates, pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const p = [(i + 0.15 + 0.7 * R()) / C, (j + 0.15 + 0.7 * R()) / C, (R() - 0.5) * 0.006, R()]; pts.push(p);
    // (a split: its second middle well apart from the first, so the crack between them is a whole crack)
    if (R() < 0.3) { const a = R() * Math.PI * 2, d = (0.3 + 0.12 * R()) / C; pts.push([p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, 0, R()]); }
  }
  // the finer cracks (forks and ones that end short): a second, finer net, only where a slow wave lets it through
  const C2 = C * 3, fine = []; for (let j = 0; j < C2; j++) for (let i = 0; i < C2; i++) fine.push([(i + 0.15 + 0.7 * R()) / C2, (j + 0.15 + 0.7 * R()) / C2]);
  // (a grid of the plate middles by cell, wrapped, to find the nearest two quickly)
  const G = C, cells = Array.from({ length: G * G }, () => []);
  pts.forEach((p, k) => cells[Math.min(G - 1, Math.floor(p[1] * G)) * G + Math.min(G - 1, Math.floor(p[0] * G))].push(k));
  const wave = (u, v, a, b, c) => Math.sin(2 * Math.PI * (a * u + b * v) + c);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // (the place looked up wanders a few pixels, so the cracks wander rather than run straight)
    const wx = 4.5 * (valueNoise(x / 16, y / 16, S / 16) - 0.5) + 2 * (valueNoise(x / 8 + 3, y / 8, S / 8) - 0.5), wy = 4.5 * (valueNoise(x / 16 + 11, y / 16 + 5, S / 16) - 0.5) + 2 * (valueNoise(x / 8, y / 8 + 7, S / 8) - 0.5);
    const u = (x + wx) / S, v = (y + wy) / S, ci = Math.floor(u * G), cj = Math.floor(v * G);
    let d1 = 9, d2 = 9, n1 = 0, q1x = 0, q1y = 0, q2x = 0, q2y = 0;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const ii = ((ci + di) % G + G) % G, jj = ((cj + dj) % G + G) % G, ox = Math.floor((ci + di) / G), oy = Math.floor((cj + dj) / G);
      for (const k of cells[jj * G + ii]) {
        const p = pts[k], dx = p[0] + ox - u, dy = p[1] + oy - v, d = Math.sqrt(dx * dx + dy * dy) - p[2];
        if (d < d1) { d2 = d1; q2x = q1x; q2y = q1y; d1 = d; n1 = k; q1x = dx; q1y = dy; } else if (d < d2) { d2 = d; q2x = dx; q2y = dy; }
      }
    }
    // (pixels from the crack between the two nearest plates: the distance to the line half way between their middles)
    const e = ((q2x * q2x + q2y * q2y) - (q1x * q1x + q1y * q1y)) / (2 * Math.hypot(q2x - q1x, q2y - q1y) + 1e-9) * S;
    // the crack's width wanders along it (1 to 4 pixels: a fortieth to a tenth of a plate)
    const w = 0.7 + 1.1 * (0.5 + 0.3 * wave(u, v, 3, 1, 0.4) + 0.2 * wave(u, v, -2, 5, 1.9)) + 0.5 * (0.5 + 0.5 * wave(u, v, 9, -7, 2.7));
    let crack = 1 - smooth01((e - w * 0.5) / (w * 0.7));
    // the finer cracks, only in places, thinner
    { const fi = Math.floor(u * C2), fj = Math.floor(v * C2); let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = ((fi + di) % C2 + C2) % C2, jj = ((fj + dj) % C2 + C2) % C2, p = fine[jj * C2 + ii], dx = p[0] + Math.floor((fi + di) / C2) - u, dy = p[1] + Math.floor((fj + dj) / C2) - v, d = Math.sqrt(dx * dx + dy * dy); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
      // (forks: they leave a crack and end a little way into the plate)
      const ef = (f2 - f1) * 0.5 * S, let_ = smooth01((0.5 * wave(u, v, 4, 3, 0.7) + 0.5 * wave(u, v, -5, 2, 2.2) - 0.45) / 0.3) * (1 - smooth01((e - 4) / 8)), wf = 0.5 + 0.5 * (0.5 + 0.5 * wave(u, v, 7, 6, 1.1));
      crack = Math.max(crack, 0.85 * let_ * (1 - smooth01((ef - wf * 0.5) / (wf * 0.6)))); }
    // the lip: lighter where the plate's edge curls up, just past the crack; the plate a touch darker toward its middle
    const lip = smooth01((e - w) / 1.5) * (1 - smooth01((e - w - 2.5) / 5));
    const dish = smooth01((e - 6) / 18) * 0.06;
    // fine grit on the plates: specks a pixel or two across
    const h = hashPx(x, y), h2 = hashPx(x >> 1, y >> 1), h3 = hashPx((x + 1) >> 2, (y + 3) >> 2);
    const grit = (h2 > 0.9 ? -0.1 : h2 < 0.07 ? 0.1 : 0) + (h3 > 0.94 ? 0.08 : h3 < 0.04 ? -0.08 : 0) + (h - 0.5) * 0.08;
    // (and a rough, pitted surface: a mottle a few pixels across)
    const rough = 0.05 * (valueNoise(x / 7, y / 7, S / 7) - 0.5) + 0.04 * (valueNoise(x / 3, y / 3, S / 3) - 0.5);
    const shade = 0.7 + 0.16 * lip - dish + grit + rough;
    out[(y * S + x) * 4] = Math.round(255 * Math.max(0, Math.min(1, shade * (1 - crack) + 0.1 * crack)));
    out[(y * S + x) * 4 + 1] = Math.round(255 * (0.5 + 0.22 * (pts[n1][3] - 0.5)));
    // (the mud's height, for which way it faces: a plate up, a crack sunk, its lip curled up, its middle a little dished,
    // its surface a little rough; no grit: specks a pixel across would read as noise in the light)
    height[y * S + x] = (1 - crack) * (1 + 0.35 * lip - dish + 0.6 * rough);
  }
  // WHICH WAY THE MUD FACES (the game's maker, 2026-12-01, asked whether the planets' textures get normal maps, and offered
  // one for the cracked mud only: "Yes please"): its height's slope across (B) and down (A) the picture, a pixel each way,
  // wrapping, times CRACKS.slope, 128 level; worked out here once so the ground reads it with the shade, no extra look-up
  // (the height softened first over the pixels round each, so a crack's edge a pixel or two wide does not step like a comb)
  const soft = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let t = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) t += height[((y + j + S) % S) * S + ((x + i + S) % S)]; soft[y * S + x] = t / 9; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const sx = (soft[y * S + ((x + 1) % S)] - soft[y * S + ((x + S - 1) % S)]) / 2, sy = (soft[((y + 1) % S) * S + x] - soft[((y + S - 1) % S) * S + x]) / 2;
    out[(y * S + x) * 4 + 2] = Math.round(128 + 127 * Math.max(-1, Math.min(1, sx * CRACKS.slope)));
    out[(y * S + x) * 4 + 3] = Math.round(128 + 127 * Math.max(-1, Math.min(1, sy * CRACKS.slope)));
  }
  return out;
}
// (a smooth value noise that repeats every `per` units)
const valueNoise = (x, y, per) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, w = (a) => ((a % per) + per) % per, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), h = (a, b) => hashPx(w(a) + 7919, w(b) + 104729);
  return (h(i, j) * (1 - sx) + h(i + 1, j) * sx) * (1 - sy) + (h(i, j + 1) * (1 - sx) + h(i + 1, j + 1) * sx) * sy; };
const smooth01 = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const hashPx = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
