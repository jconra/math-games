// EVERY LEAF PICTURE IS PAINTED HERE, IN CODE, when a page loads: no photo and no image file. A picture is not stored in
// colour. Each pixel holds four numbers:
//   red   = how light it is            green = how far toward the plant's second colour (the lighter, yellower leaf)
//   blue  = the third colour's share (twigs; petals; seed heads)          alpha = solid or clear
// so one painted oak clump is a spring oak, a summer oak or an autumn oak, by the colours the plant brings (flora.js).
// Clear pixels are truly clear: the sky shows between the leaflets of a frond, which is the whole point.
// Leaf clumps, the fir spray and the pine brush follow The Golden Line's painters (MIT, see ../NOTICE).
//   paintAtlas(style, layout) -> { rgba, width, height, cells }     style 'real' | 'low';  layout from packCells()
//   paintBark(style) -> { rgba, width, height, stats }   (bark: red light, green mark, blue height, alpha how open; FLORA BARK)
import { mulberry32 } from './rng.js?v=46';
import { CELL_NAMES, BARK, BARKS, BARK_FINE, packCells, SPROUT_SHAPES, HEADS2 } from './cells.js?v=50';

const TAU = Math.PI * 2;
const c8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
export const enc = (lum, yel = 0, third = 0, a = 1) => `rgba(${c8(lum)},${c8(yel)},${c8(third)},${a})`;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function canvasOf(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return { canvas: c, g: c.getContext('2d', { willReadFrequently: true }) };
}
function bez(p0, p1, p2, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); }
  return out;
}
// a thin woody line; its pixels carry the third colour (the twig colour)
function twig(g, pts, w0, w1, lum = 0.42, third = 1) {
  g.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    g.strokeStyle = enc(lum, 0.2, third); g.lineWidth = w0 + (w1 - w0) * (i / (pts.length - 1));
    g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
  }
}
// a filled ribbon along a line, half as wide as half(t) at each point (a grass blade, a leaflet, a petal)
function ribbon(g, pts, half) {
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const hw = half(i / (n - 1));
    L.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]); R.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
  }
  g.beginPath(); g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath(); g.fill();
}

// ------------------------------------------------------------------ single leaves
// half the leaf's width (0..1) at s along its midrib, base to tip
function leafHalf(shape, s) {
  switch (shape) {
    case 'oak': {          // wider past the middle, round lobes with deep bays between
      const env = Math.pow(Math.sin(Math.PI * Math.pow(s, 1.12)), 0.75) * (0.6 + 0.45 * s);
      return env * (0.5 + 0.5 * Math.pow(Math.abs(Math.sin(Math.PI * (s * 3.5 + 0.28))), 0.75)) * 1.08;
    }
    case 'round': return 2 * Math.sqrt(Math.max(0, s * (1 - s))) * (1 - 0.3 * smooth(0.78, 1, s)) * (1 + 0.03 * Math.sin(s * 70));
    case 'delta': return Math.pow(s < 0.3 ? s / 0.3 : (1 - s) / 0.7, 0.72) * (1 + 0.06 * Math.sin(s * 34));
    case 'narrow': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.75))), 1.15);
    case 'heart': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.52))), 0.85) * (1 - 0.18 * s) * (1 + 0.035 * Math.sin(s * 64));
    case 'oblance': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 1.55))), 0.85);          // widest beyond the middle (a lupine's finger)
    case 'strap': return Math.pow(Math.min(1, s * 9), 0.5) * (1 - 0.85 * smooth(0.86, 1, s));          // parallel sides, a blunt tip
    case 'lance': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.66))), 1.05);
    case 'arrow': return Math.pow(s < 0.1 ? s / 0.1 : (1 - s) / 0.9, 0.8) * (1 + 0.02 * Math.sin(s * 50));          // broad at the foot, straight sides to the point
    case 'holly': { const env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.85))), 0.75), q = s * 4.5 + 0.25, f = q - Math.floor(q); return env * (0.7 + 0.36 * Math.pow(1 - Math.abs(2 * f - 1), 4)); }          // a wavy edge drawn out into sharp spines (FLORA SHRUBS)
    case 'tooth': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.8))), 0.8) * (0.86 + 0.14 * Math.abs(Math.sin(s * 22)));          // an oval with a saw edge (a rose leaflet)
    case 'thistle': { const env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.8))), 0.7), q = s * 6.5, f = q - Math.floor(q); return env * (0.24 + 0.76 * Math.pow(1 - Math.abs(2 * f - 1), 1.4)); }          // deep jagged lobes
    default: return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.82))), 0.8);
  }
}
function leafPath(g, len, wid, shape) {
  const N = shape === 'oak' ? 30 : shape === 'thistle' || shape === 'tooth' || shape === 'holly' ? 52 : shape === 'heart' || shape === 'round' || shape === 'arrow' ? 22 : 12;
  g.beginPath(); g.moveTo(0, 0);
  for (let i = 1; i <= N; i++) { const s = i / N; g.lineTo(s * len, leafHalf(shape, s) * wid * 0.5); }
  for (let i = N - 1; i >= 0; i--) { const s = i / N; g.lineTo(s * len, -leafHalf(shape, s) * wid * 0.5); }
  g.closePath();
}
// one leaf from its stalk at (x, y) along `angle`: a lighter and a darker half, a pale midrib, side veins on the big ones
function drawLeaf(g, rand, x, y, angle, len, wid, shape, lum, yellow, low = false) {
  g.save(); g.translate(x, y); g.rotate(angle);
  const turned = !low && rand() < 0.1;          // a leaf turned over shows its paler, greyer underside
  if (turned) { lum *= 1.16; yellow *= 0.55; }
  const grad = g.createLinearGradient(0, -wid * 0.5, len * 0.25, wid * 0.5), k = low ? 1.25 : 0.8;
  grad.addColorStop(0, enc(lum * (1 + 0.14 * k), yellow)); grad.addColorStop(0.48, enc(lum * 1.02, yellow));
  grad.addColorStop(0.52, enc(lum * (1 - 0.18 * k), yellow * 0.8)); grad.addColorStop(1, enc(lum * (1 - 0.28 * k), yellow * 0.8));
  g.fillStyle = grad; leafPath(g, len, wid, shape); g.fill();
  if (len > 14 && !low) {
    g.save(); g.clip();
    const along = g.createLinearGradient(0, 0, len, 0);          // deeper at the stalk, lighter and a little yellower toward the tip
    along.addColorStop(0, enc(lum * 0.7, yellow * 0.8, 0, 0.42)); along.addColorStop(0.45, enc(lum, yellow, 0, 0)); along.addColorStop(1, enc(lum * 1.2, Math.min(1, yellow + 0.18), 0, 0.3));
    g.fillStyle = along; g.fillRect(0, -wid, len, wid * 2);
    for (let i = 0; i < (len > 30 ? 3 : 1); i++) {          // blotches: no real leaf is one flat colour
      const br = len * (0.1 + rand() * 0.14);
      g.fillStyle = enc(lum * (rand() < 0.5 ? 1.2 : 0.8), clamp01(yellow + (rand() - 0.5) * 0.4), 0, 0.3);
      g.beginPath(); g.ellipse(len * (0.2 + rand() * 0.65), (rand() - 0.5) * wid * 0.6, br, br * 0.6, rand() * 3, 0, TAU); g.fill();
    }
    if (len > 22) {          // the midrib, and side veins curving out to the edge
      g.lineCap = 'round'; g.strokeStyle = enc(lum * (turned ? 0.86 : 1.28), Math.min(1, yellow + 0.2), 0, 0.8); g.lineWidth = Math.max(1, len * 0.024);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.9, 0); g.stroke();
      const n = shape === 'oak' ? 4 : shape === 'heart' ? 7 : 6;
      g.lineWidth = Math.max(0.7, len * 0.011); g.strokeStyle = enc(lum * (turned ? 0.9 : 1.2), Math.min(1, yellow + 0.15), 0, 0.55);
      for (let i = 1; i <= n; i++) {
        const q = 0.08 + 0.74 * (i / (n + 0.5)), hw = leafHalf(shape, Math.min(1, q + 0.14)) * wid * 0.47;
        for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(q * len, 0); g.quadraticCurveTo((q + 0.07) * len, sd * hw * 0.62, (q + 0.17) * len, sd * hw); g.stroke(); }
      }
    }
    g.strokeStyle = enc(lum * 0.84, yellow, 0, 0.5); g.lineWidth = Math.max(1, len * 0.02); leafPath(g, len, wid, shape); g.stroke();     // the edge: a deeper tone of the same colour
    g.restore();
  }
  g.restore();
}

// ------------------------------------------------------------------ leaf clumps (after The Golden Line's broadClump)
// A twig's worth of broad leaves: several overlapping masses with ragged edges, painted back to front, the front leaves
// lighter. Leaves that would cross the cell's edge are left out, so no card ever shows a straight cut.
function broadClump(g, rand, w, h, o) {
  const { shape, aspect, blobs, spread, blobR, yellowBias = 0.35, squash = 1, twigs = true, stalk = 0, low = false } = o;
  const S = Math.min(w, h), cx = w * 0.5, cy = h * 0.5, leaf = o.leaf * (low ? 1.7 : 1), count = Math.round(o.count * (low ? 0.32 : 1));
  const masses = [{ x: cx, y: cy, r: blobR * 1.35 * S }], a0 = rand() * TAU;
  for (let i = 0; i < blobs; i++) {
    const a = a0 + (i / blobs) * TAU + (rand() - 0.5) * 0.9, d = spread * S * (0.7 + 0.5 * rand());
    masses.push({ x: cx + Math.cos(a) * d * (w / S), y: cy + Math.sin(a) * d * squash, r: blobR * S * (0.65 + 0.55 * rand()) });
  }
  if (low) {         // a dark solid heart, so a low-poly card is a mass with a leafy edge and survives being drawn tiny
    g.fillStyle = enc(0.24, 0.15);
    for (const m of masses) { g.beginPath(); g.ellipse(m.x, m.y, m.r * 0.92, m.r * 0.92 * squash, 0, 0, TAU); g.fill(); }
  }
  if (twigs) for (let i = 1; i < masses.length; i++) twig(g, bez([cx + (rand() - 0.5) * 30 * S / 512, h * 0.8], [cx, cy], [masses[i].x, masses[i].y]), 7 * S / 512, 2 * S / 512, 0.4);
  const total = masses.reduce((s, m) => s + m.r * m.r, 0), leaves = [];
  for (const m of masses) {
    const n = Math.round(count * m.r * m.r / total), tone = 0.86 + rand() * 0.28, mYellow = yellowBias + (rand() - 0.5) * 0.35;
    for (let k = 0; k < n; k++) {
      const a = rand() * TAU, q = Math.pow(rand(), 0.55), depth = rand();
      leaves.push({ x: m.x + Math.cos(a) * q * m.r, y: m.y + Math.sin(a) * q * m.r * squash, a: a + (rand() - 0.5) * 1.7 + 0.35 * Math.sin(a), depth,
        lum: (0.3 + 0.58 * Math.pow(depth, 1.15)) * tone + (rand() - 0.5) * 0.14, yellow: clamp01(mYellow + (rand() - 0.5) * 0.5 + depth * 0.18 - 0.08)  });
      if (o.silver && rand() < o.silver) { const L = leaves[leaves.length - 1]; L.lum = Math.min(0.95, L.lum * 1.3 + 0.08); L.yellow *= 0.15; }          // (silver: a share of the leaves turned to show their pale silvery undersides, an olive's: FLORA BROADLEAF 1)
    }
  }
  const rimAt = o.rim ? o.rim[0] * S : Infinity, rimOf = (l) => Math.hypot(l.x - cx, l.y - cy) > rimAt;          // (rim: as palmClump's, FLORA BROADLEAF 2)
  leaves.sort((p, q) => (rimOf(p) - rimOf(q)) || p.depth - q.depth);
  const m = 10 * S / 512;
  for (const l of leaves) {
    const rimK = rimOf(l) ? o.rim[1] : 1; if (rimK > 1) { l.lum = Math.max(l.lum, 0.55 + 0.25 * l.depth); }
    const len = leaf * S * (0.74 + rand() * 0.5) * rimK, sx = l.x + Math.cos(l.a) * len * stalk, sy = l.y + Math.sin(l.a) * len * stalk;
    const tx = sx + Math.cos(l.a) * len, ty = sy + Math.sin(l.a) * len;
    if (tx < m || tx > w - m || ty < m || ty > h - m || l.x < m || l.x > w - m || l.y < m || l.y > h - m) continue;
    if (stalk) { g.strokeStyle = enc(l.lum * 0.9, 0.55); g.lineWidth = Math.max(1, len * 0.03); g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(sx, sy); g.stroke(); }
    drawLeaf(g, rand, sx, sy, l.a, len, len * aspect * (0.85 + rand() * 0.3), shape, l.lum, l.yellow, low);
    if (o.gloss && !low && l.depth > 0.35) { g.save(); g.translate(sx, sy); g.rotate(l.a); g.fillStyle = enc(Math.min(1, l.lum * 1.6 + 0.1), l.yellow * 0.5, 0, o.gloss * l.depth); g.beginPath(); g.ellipse(len * 0.45, -len * aspect * 0.12, len * 0.26, len * aspect * 0.1, 0.08, 0, TAU); g.fill(); g.restore(); }          // (a leathery leaf's shine: FLORA BROADLEAF 2, the banyan)
  }
}

// ------------------------------------------------------------------ needles and scales
function needle(g, x, y, a, len, wd, lum, yellow) { g.strokeStyle = enc(lum, yellow); g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
// a flat fir or spruce branch seen from above: the stem along +x, side shoots swept forward, short dense needles
function sprucePaint(g, rand, w, h, low, variant = 0) {
  const S = w, bend = (rand() - 0.5) * 0.05, stemY = (u) => S * (0.5 + bend * Math.sin(u * Math.PI)), k = S / 512, nw = (low ? 5.5 : 3.1) * k;
  g.lineCap = 'round';
  const shoots = [];
  for (let u = 0.03; u < 0.9; u += low ? 0.075 : variant ? 0.052 : 0.044) for (const side of [-1, 1]) {
    const uu = u + (rand() - 0.5) * 0.03;
    if (rand() < 0.07) continue;
    shoots.push({ u: uu, ang: side * (0.72 + rand() * 0.36 - uu * 0.12), len: S * (0.4 * Math.pow(1 - uu, 0.75) + 0.05) * (0.72 + rand() * 0.45), layer: rand() });
  }
  shoots.sort((a, b) => a.layer - b.layer);
  twig(g, [[S * 0.01, stemY(0)], [S * 0.5, stemY(0.5)], [S * 0.93, stemY(0.93)]], 11 * k, 3 * k, 0.4);
  const needles = (pts, tone, tipLight) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dir = Math.atan2(y1 - y0, x1 - x0), steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / ((low ? 8 : 4.2) * k)));
      for (let s = 0; s < steps; s++) {
        const t = s / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, frac = (i + t) / (pts.length - 1), tip = Math.max(0, (frac - 0.62) / 0.38) * tipLight;
        for (const side of [-1, 1]) {
          const na = dir + side * (0.5 + rand() * 0.75), nl = S * (0.022 + rand() * 0.018) * (1 - frac * 0.3) * (low ? 1.5 : 1), ex = x + Math.cos(na) * nl, ey = y + Math.sin(na) * nl;
          if (ex < 4 || ex > S - 4 || ey < 4 || ey > h - 4) continue;
          needle(g, x, y, na, nl, nw, tone * (0.72 + rand() * 0.55) + tip * 0.22, 0.2 + tip * 0.7 + rand() * 0.15);
        }
      }
    }
  };
  for (const s of shoots) {
    const x = S * s.u, y = stemY(s.u), ex = Math.min(S * 0.975, x + Math.cos(s.ang) * s.len), ey = Math.max(h * 0.03, Math.min(h * 0.97, y + Math.sin(s.ang) * s.len));
    const pts = bez([x, y], [(x + ex) / 2 + s.len * 0.1, (y + ey) / 2], [ex, ey], 7);
    twig(g, pts, 3.4 * k, 1.4 * k, 0.34);
    needles(pts, 0.34 + s.layer * 0.34, 0.9);
    for (let q = 2; q < pts.length - 1; q += 2) {          // side twiglets make the outline jagged
      const [px, py] = pts[q], a = s.ang + (rand() < 0.5 ? -0.8 : 0.8), l2 = s.len * 0.28 * (0.6 + rand() * 0.6);
      const e2 = [Math.min(S * 0.97, px + Math.cos(a) * l2), Math.max(h * 0.03, Math.min(h * 0.97, py + Math.sin(a) * l2))];
      needles([[px, py], [(px + e2[0]) / 2 + 3, (py + e2[1]) / 2], e2], 0.38 + s.layer * 0.34, 1);
    }
  }
  needles([[S * 0.05, stemY(0.05)], [S * 0.5, stemY(0.5)], [S * 0.97, stemY(0.97)]], 0.62, 0.8);
}
// Pine needles: ONE tuft to a card: a short woody shoot from the bottom middle, and round its end needles standing out
// every way like a bottle-brush seen from the side, the outline spiky with sky between the needle tips. `long`
// (ponderosa): fewer, far longer needles in bundles of three, an open starburst.
function pinePaint(g, rand, w, h, low, variant = 0, long = false) {
  // a bough of pine: a twig that forks and forks again, a small upturned tuft of needles at every twig end, sky between
  // the tufts. A crown built of these is a fine speckle of tufts, spiky at its edge, never a broad leaf. `long`: open
  // globes of long needles in threes (ponderosa); otherwise short dense brushes along the last of each twig (Scots pine)
  const S = w, k = S / 512, m = S * (long ? 0.11 : 0.075), lim = (v, mm, hi) => Math.max(mm, Math.min(hi - mm, v)); g.lineCap = 'round';
  const at = (pts, t) => { const f = t * (pts.length - 1), q = Math.min(pts.length - 2, Math.floor(f)), v = f - q; return [pts[q][0] + (pts[q + 1][0] - pts[q][0]) * v, pts[q][1] + (pts[q + 1][1] - pts[q][1]) * v]; };
  const root = [S * 0.5, h * 0.985], top = [S * (0.5 + (rand() - 0.5) * 0.14), h * (0.17 + rand() * 0.05)];
  const main = bez(root, [S * (0.5 + (rand() - 0.5) * 0.16), h * 0.6], top, 14), twigs = [{ pts: main, w: 7 }], forks = low ? 3 : long ? 6 : 7 + variant;
  for (let i = 0; i < forks; i++) {
    const t = 0.1 + 0.74 * (i + rand() * 0.7) / forks, p = at(main, t), side = (i + variant) % 2 ? 1 : -1;
    const len = S * (0.22 + rand() * 0.2) * (1 - 0.35 * t), a = -Math.PI / 2 + side * (0.6 + rand() * 0.6), e = [lim(p[0] + Math.cos(a) * len, m, S), lim(p[1] + Math.sin(a) * len, m, h)];
    const tw = bez(p, [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + S * 0.04], e, 8); twigs.push({ pts: tw, w: 4.5 });
    for (let n2 = low ? 0 : 1 + (rand() < 0.65 ? 1 : 0), jj = 0; jj < n2; jj++) {          // twiglets off it, turning up
      const q = at(tw, 0.3 + 0.45 * rand()), a2 = a + (jj % 2 ? -1 : 1) * side * (0.45 + rand() * 0.5), l2 = len * (0.35 + rand() * 0.3), e2 = [lim(q[0] + Math.cos(a2) * l2, m, S), lim(q[1] + Math.sin(a2) * l2 - S * 0.035, m, h)];
      twigs.push({ pts: bez(q, [(q[0] + e2[0]) / 2, (q[1] + e2[1]) / 2 + S * 0.015], e2, 6), w: 3 });
    }
  }
  for (const t of twigs) twig(g, t.pts, t.w * k, 2.4 * k, 0.34);
  const order = twigs.map((t, i) => i).sort((a, b) => twigs[b].pts[twigs[b].pts.length - 1][1] - twigs[a].pts[twigs[a].pts.length - 1][1]);          // lower tufts first, upper over them
  for (const ti of order) {
    const t = twigs[ti].pts, n = t.length, e = t[n - 1], dir = Math.atan2(e[1] - t[n - 3][1] - S * 0.02, e[0] - t[n - 3][0]), items = [];          // (the tuft turns up a little)
    const count = low ? 7 : long ? 13 : 22, R = S * (long ? 0.082 + rand() * 0.028 : 0.05 + rand() * 0.02);
    for (let i = 0; i < count; i++) {
      const u = long ? 1 - rand() * rand() * 0.1 : 0.45 + 0.55 * Math.pow(i / count, 0.8), q = at(t, u);
      const a = dir + (rand() + rand() - 1) * (long ? 2.25 : 1.2 + 1.1 * Math.pow(u, 4));          // (a brush: out to the sides along the twig, all ways round at its tip)
      items.push({ x: q[0], y: q[1], a, l: R * (0.62 + rand() * 0.38), depth: rand() });
    }
    items.sort((p, q) => p.depth - q.depth);
    // under the needles a few solid tapered spikes, which keep the tuft's starry outline when the picture is seen small
    items.forEach((it, i) => {
      if (i % 2) return;
      const wd = (long ? 5.5 : 4.5) * k, nx = -Math.sin(it.a) * wd, ny = Math.cos(it.a) * wd, l = it.l * 0.96;
      g.fillStyle = enc(0.2 + 0.16 * it.depth, 0.25); g.beginPath(); g.moveTo(it.x + nx, it.y + ny); g.lineTo(lim(it.x + Math.cos(it.a) * l, 3, S), lim(it.y + Math.sin(it.a) * l, 3, h)); g.lineTo(it.x - nx, it.y - ny); g.closePath(); g.fill();
    });
    for (const it of items) {
      const lum = (0.28 + 0.5 * it.depth) * (0.85 + rand() * 0.3), yel = 0.2 + rand() * 0.4, wd = (low ? 8 : long ? 2.6 : 2.6) * k;
      for (const da of long ? [-0.12, 0, 0.12] : [0]) {          // (three needles to a bundle on the long-needled pine)
        const a = it.a + da + (rand() - 0.5) * 0.05, l = it.l * (0.9 + rand() * 0.2), ex = lim(it.x + Math.cos(a) * l, 3, S), ey = lim(it.y + Math.sin(a) * l, 3, h);
        const grad = g.createLinearGradient(it.x, it.y, ex, ey); grad.addColorStop(0, enc(lum * 0.6, yel * 0.8)); grad.addColorStop(1, enc(lum * 1.25, Math.min(1, yel + 0.25)));
        g.strokeStyle = grad; g.lineWidth = wd; g.beginPath(); g.moveTo(it.x, it.y); g.lineTo(ex, ey); g.stroke();
      }
    }
  }
}
// the upright pointed mass at a spruce's tip, and the shaded core of its crown (after The Golden Line's spruceTop)
function spruceTopPaint(g, rand, w, h, low) {
  const S = w, cx = S * 0.5, k = S / 512;
  g.strokeStyle = enc(0.2, 0.2); g.lineWidth = 9 * k; g.beginPath(); g.moveTo(cx, h * 0.97); g.lineTo(cx, h * 0.1); g.stroke();          // (a dark green heart, not a trunk: a painted trunk showed as a seam)
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) {
    const v = Math.pow(i / 74, 0.92), y = h * (0.97 - v * 0.9), half = S * (0.44 * (1 - v) + 0.035) * (0.65 + rand() * 0.5), side = i % 2 ? 1 : -1;
    const pts = bez([cx, y], [cx + side * half * 0.55, y - half * 0.08], [cx + side * half, y + half * (0.22 + rand() * 0.3)], 7);
    for (let q = 0; q < pts.length - 1; q++) {
      const [x0, y0] = pts[q], [x1, y1] = pts[q + 1], dir = Math.atan2(y1 - y0, x1 - x0);
      for (let s = 0; s < (low ? 2 : 4); s++) {
        const t = s / 4, x = x0 + (x1 - x0) * t, yy = y0 + (y1 - y0) * t, tip = q / pts.length;
        for (const sd of [-1, 1]) { const na = dir + sd * (0.6 + rand() * 0.8), nl = S * (0.018 + rand() * 0.018) * (low ? 1.6 : 1); needle(g, x, yy, na, nl, (low ? 5.5 : 3) * k, 0.3 + rand() * 0.34 + tip * 0.24, 0.2 + tip * 0.4); }
      }
    }
  }
}
// birch: thin strands hanging from two twigs, small leaves down each (after The Golden Line's birchStrands)
function birchPaint(g, rand, w, h, low) {
  const S = w, k = S / 512, strands = [];
  for (let i = 0; i < 17; i++) {
    const x = S * (0.14 + 0.72 * ((i + rand()) / 17)), y = h * (0.04 + rand() * 0.26 + Math.abs(x / S - 0.5) * 0.18);
    strands.push({ x, y, len: h * (0.38 + rand() * 0.34), sway: (rand() - 0.5) * 0.24, layer: rand() });
  }
  strands.sort((a, b) => a.layer - b.layer);
  twig(g, bez([S * 0.5, h * 0.02], [S * 0.34, h * 0.06], [S * 0.14, h * 0.25]), 5 * k, 2 * k, 0.35);
  twig(g, bez([S * 0.5, h * 0.02], [S * 0.66, h * 0.06], [S * 0.86, h * 0.25]), 5 * k, 2 * k, 0.35);
  for (const s of strands) {
    const end = [s.x + s.sway * S, Math.min(h * 0.93, s.y + s.len)], pts = bez([s.x, s.y], [s.x + (s.x - S * 0.5) * 0.18, s.y + s.len * 0.4], end, 12);
    twig(g, pts, 2.4 * k, 1 * k, 0.34);
    for (let i = 1; i < pts.length; i++) for (let q = 0; q < (low ? 1 : 3); q++) {
      const [x, y] = pts[i], side = (i + q) % 2 ? 1 : -1, a = Math.PI / 2 + side * (0.35 + rand() * 1.0), len = S * (0.04 + rand() * 0.024) * (low ? 1.8 : 1);
      const lx = x + (rand() - 0.5) * 14 * k, ly = y + (rand() - 0.5) * 20 * k;
      if (lx < 16 * k || lx > S - 16 * k || ly > h - 40 * k || ly < 10 * k) continue;
      drawLeaf(g, rand, lx, ly, a, len, len * 0.74, 'delta', 0.42 + s.layer * 0.34 + rand() * 0.22, 0.3 + rand() * 0.6, low);
    }
  }
}
// bracken: a fan of small fronds from the bottom middle (after The Golden Line's bracken)
function brackenPaint(g, rand, w, h, low) {
  const S = w, k = S / 512, root = [S * 0.5, h * 0.95], fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = ((i + 0.5) / fronds - 0.5) * 2.5 + (rand() - 0.5) * 0.25, len = S * (0.48 + rand() * 0.3);
    const pts = bez(root, [root[0] + Math.sin(a) * len * 0.45, root[1] - Math.cos(a) * len * 0.85], [root[0] + Math.sin(a) * len * 0.75, root[1] - Math.cos(a) * len * 0.72], 14);
    twig(g, pts, 4 * k, 1 * k, 0.5);
    const tone = 0.4 + rand() * 0.45, yel = rand();
    for (let q = 2; q < pts.length; q += low ? 2 : 1) {
      const t = q / pts.length, [x, y] = pts[q], dir = Math.atan2(y - pts[q - 1][1], x - pts[q - 1][0]), l = S * 0.13 * Math.sin(Math.PI * Math.min(0.98, t * 0.92 + 0.06)) * (0.8 + rand() * 0.35);
      for (const side of [-1, 1]) {
        const la = dir + side * (0.95 + rand() * 0.2), ex = x + Math.cos(la) * l, ey = y + Math.sin(la) * l;
        if (ex < 8 || ex > S - 8 || ey < 8 || ey > h - 8) continue;
        drawLeaf(g, rand, x, y, la, l, l * (low ? 0.5 : 0.3), 'oak', tone * (0.85 + rand() * 0.3), yel, true);
      }
    }
  }
}
// juniper: twigs fanning up from the bottom middle, crowded with short cord-like sprigs over a dark solid heart
// (FLORA CONIFERS: `o` makes the cypress's and the sequoia's own sprays from the same painter: o.n sprigs, o.fan how wide
// they spread (radians), o.reach their lengths, o.heart the dark heart's width, o.sprig the sprig lengths, o.berries; the
// juniper's `scale` passes none and is painted exactly as before)
function scalePaint(g, rand, w, h, low, o = {}) {
  const k = w / 512, root = [w * 0.5, h * 0.97];
  g.lineCap = 'round';
  const twigs = [], n = low ? Math.round((o.n ?? 13) * 0.62) : o.n ?? 13, fan = o.fan ?? 2.3, reach = o.reach || [0.56, 0.34];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * fan + (rand() - 0.5) * 0.18, len = h * (reach[0] + rand() * reach[1]) * (1 - 0.32 * Math.abs((i + 0.5) / n - 0.5));
    twigs.push({ a, len, layer: rand(), bow: (rand() - 0.5) * 0.24 });
  }
  twigs.sort((p, q) => p.layer - q.layer);
  const lines = twigs.map((t) => { const end = [root[0] + Math.cos(t.a) * t.len, root[1] + Math.sin(t.a) * t.len]; return bez(root, [(root[0] + end[0]) / 2 + Math.cos(t.a + 1.57) * t.len * t.bow, (root[1] + end[1]) / 2 + Math.sin(t.a + 1.57) * t.len * t.bow], end, 18); });
  // the dark heart: a fat stroke along the inner two thirds of every twig, so the sprigs sit on shaded foliage, not on sky
  for (const pts of lines) { g.strokeStyle = enc(0.2, 0.2); g.lineWidth = (o.heart ?? 46) * k; g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); for (let i = 3; i < 13; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }
  lines.forEach((pts, ti) => {
    const t = twigs[ti], tone = 0.36 + t.layer * 0.36;
    for (let i = 2; i < pts.length; i++) {
      const [x, y] = pts[i], dir = Math.atan2(y - pts[i - 1][1], x - pts[i - 1][0]), f = i / (pts.length - 1);
      for (const side of [-1, 1, side2(rand)]) {
        const sa = dir + side * (0.4 + rand() * 0.55), sl = h * ((o.sprig ? o.sprig[0] : 0.055) + rand() * (o.sprig ? o.sprig[1] : 0.075)) * (1.15 - f * 0.55), sx = x + Math.cos(sa) * sl, sy = y + Math.sin(sa) * sl;
        if (sx < 8 * k || sx > w - 8 * k || sy < 8 * k || sy > h - 8 * k) continue;
        const lum = tone * (0.75 + rand() * 0.5) + f * 0.16, yel = 0.2 + rand() * 0.3 + f * 0.2;
        g.strokeStyle = enc(lum, yel); g.lineWidth = (low ? 10 : 5.6) * k * (0.8 + rand() * 0.4);
        g.beginPath(); g.moveTo(x, y); g.lineTo(sx, sy); g.stroke();
        if (!low) for (let q = 0; q < 3; q++) {          // little side nubs, so a sprig reads as a braided cord
          const u = 0.3 + q * 0.25, bx = x + (sx - x) * u, by = y + (sy - y) * u, na = sa + (q % 2 ? 0.8 : -0.8), nl = sl * 0.32;
          g.strokeStyle = enc(lum * (0.9 + rand() * 0.3), yel + 0.1); g.lineWidth = 3.6 * k;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(na) * nl, by + Math.sin(na) * nl); g.stroke();
        }
      }
    }
    if (!low && o.berries !== false && rand() < 0.6) for (let q = 0; q < 2; q++) {   // a few dusty-blue berries (the third colour)
      const p = pts[6 + Math.floor(rand() * 9)], bx = p[0] + (rand() - 0.5) * 26 * k, by = p[1] + (rand() - 0.5) * 26 * k;
      g.fillStyle = enc(0.55, 0, 1); g.beginPath(); g.arc(bx, by, 5 * k, 0, TAU); g.fill();
      g.fillStyle = enc(0.8, 0, 1); g.beginPath(); g.arc(bx - 1.5 * k, by - 1.5 * k, 1.8 * k, 0, TAU); g.fill();
    }
  });
}
const side2 = (rand) => (rand() < 0.5 ? -1 : 1);
// sagebrush: a sprig of several short shoots off one woody stalk at the bottom middle, each crowded with small narrow
// silver leaves, the shoots of different lengths so the sprig is lopsided, over a darker heart so it is solid
function sagePaint(g, rand, w, h, low) {
  const S = w / 256, root = [w * 0.5, h * 0.985], fork = [w * (0.5 + (rand() - 0.5) * 0.1), h * 0.7], n = low ? 5 : 7, shoots = [];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 2.1 + (rand() - 0.5) * 0.3, len = h * (0.24 + rand() * 0.34) * (i === 1 || i === n - 2 ? 1.15 : 1); shoots.push({ a, len, layer: rand() }); }
  shoots.sort((p, q) => p.layer - q.layer);
  twig(g, [root, fork], 6 * S, 4 * S, 0.36);
  g.lineCap = 'round';
  const lines = shoots.map((sh) => { const end = [Math.max(10 * S, Math.min(w - 10 * S, fork[0] + Math.cos(sh.a) * sh.len)), Math.max(10 * S, fork[1] + Math.sin(sh.a) * sh.len)]; return bez(fork, [(fork[0] + end[0]) / 2 + (rand() - 0.5) * 18 * S, (fork[1] + end[1]) / 2], end, 12); });
  for (const pts of lines) { g.strokeStyle = enc(0.25, 0.2); g.lineWidth = 26 * S; g.beginPath(); g.moveTo(pts[1][0], pts[1][1]); for (let i = 2; i < 10; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }     // the darker heart
  lines.forEach((pts, si) => {
    twig(g, pts, 3 * S, 1.2 * S, 0.34);
    for (let q = 0; q < (low ? 26 : 95); q++) {
      const t = 0.12 + rand() * 0.88, i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), p = pts[i], dir = Math.atan2(pts[i + 1][1] - p[1], pts[i + 1][0] - p[0]);
      const a = dir + (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.75), len = (7 + rand() * 9) * S * (low ? 1.7 : 1), dark = rand() < 0.2, ex = p[0] + Math.cos(a) * len, ey = p[1] + Math.sin(a) * len;
      if (ex < 4 || ex > w - 4 || ey < 4 || ey > h - 4) continue;
      g.strokeStyle = enc((dark ? 0.36 : 0.58 + rand() * 0.2) * (0.8 + 0.3 * shoots[si].layer), dark ? 0.2 : 0.5 + rand() * 0.45); g.lineWidth = (1.7 + rand() * 1.6) * S * (low ? 2 : 1);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(ex, ey); g.stroke();
    }
  });
}
// one big heart-shaped leaf, its stalk at the bottom middle
function heartPaint(g, rand, w, h, low) {
  // (the bottom quarter is its stalk: a big soft leaf stands off its stem and droops from the stalk's end)
  const len = h * 0.72, wid = w * 0.88;
  g.strokeStyle = enc(0.52, 0.6); g.lineWidth = w * 0.028; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.quadraticCurveTo(w * 0.47, h * 0.86, w / 2, h * 0.74); g.stroke();
  drawLeaf(g, rand, w / 2, h * 0.76, -Math.PI / 2, len, wid, 'heart', 0.6, 0.38, low);
  if (!low) {          // the net of veins a big soft leaf has
    g.save(); g.translate(w / 2, h * 0.76); g.rotate(-Math.PI / 2); leafPath(g, len, wid, 'heart'); g.clip();
    g.lineWidth = Math.max(1, w * 0.006);
    for (let i = 0; i < 70; i++) { const x = rand() * len, y = (rand() - 0.5) * wid; g.strokeStyle = enc(0.5 + rand() * 0.3, 0.3, 0, 0.16); g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.12, y + (y > 0 ? 1 : -1) * wid * 0.07); g.stroke(); }
    g.restore();
  }
}
// horsetail: a ring of thin jointed branchlets seen from above
function whorlPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h / 2, n = low ? 12 : 22, k = w / 256;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = (i + rand() * 0.5) / n * TAU, len = w * 0.47 * (0.8 + rand() * 0.2), lum = 0.5 + rand() * 0.28, yel = 0.3 + rand() * 0.4;
    const mid = [cx + Math.cos(a + 0.06) * len * 0.5, cy + Math.sin(a + 0.06) * len * 0.5], end = [cx + Math.cos(a) * len, cy + Math.sin(a) * len];
    g.fillStyle = enc(lum, yel); ribbon(g, bez([cx, cy], mid, end, 6), (t) => (low ? 4.2 : 2.3) * k * (1 - 0.6 * t));
    if (!low) for (const t of [0.3, 0.52, 0.72]) { g.fillStyle = enc(lum * 0.55, yel); g.beginPath(); g.arc(cx + Math.cos(a) * len * t, cy + Math.sin(a) * len * t, 2 * k, 0, TAU); g.fill(); }
  }
  g.fillStyle = enc(0.3, 0.3); g.beginPath(); g.arc(cx, cy, 9 * k, 0, TAU); g.fill();
}
// a small open flower from above: petals in the third colour, a yellow middle
function bloomPaint(g, rand, w, h) {
  const cx = w / 2, cy = h / 2, n = 13;
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) {
    const a = (i + ring * 0.5 + rand() * 0.2) / n * TAU, len = w * (ring ? 0.36 : 0.46) * (0.9 + rand() * 0.1), end = [cx + Math.cos(a) * len, cy + Math.sin(a) * len];
    g.fillStyle = enc(0.72 + ring * 0.12 + rand() * 0.08, 0, 1);
    ribbon(g, bez([cx, cy], [(cx + end[0]) / 2, (cy + end[1]) / 2], end, 8), (t) => w * 0.075 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7));
  }
  for (let i = 0; i < 90; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * w * 0.13; g.fillStyle = enc(0.6 + rand() * 0.35, 1); g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, w * 0.014, 0, TAU); g.fill(); }
}
// a sunflower head: pointed petals in two rings (the third colour), the seed disc laid out by the golden angle
function headPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h / 2, R = w * 0.485, disc = w * 0.2;
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 16 : 21;
    for (let i = 0; i < n; i++) {
      const a = (i + ring * 0.5 + (rand() - 0.5) * 0.25) / n * TAU, len = (ring ? 0.86 : 1) * R * (0.9 + rand() * 0.1), a2 = a + (rand() - 0.5) * 0.1;
      const p0 = [cx + Math.cos(a) * disc * 0.8, cy + Math.sin(a) * disc * 0.8], end = [cx + Math.cos(a2) * len, cy + Math.sin(a2) * len];
      const grad = g.createLinearGradient(p0[0], p0[1], end[0], end[1]);
      grad.addColorStop(0, enc(0.42 + ring * 0.08, 0, 1)); grad.addColorStop(0.35, enc(0.66 + ring * 0.1, 0, 1)); grad.addColorStop(1, enc(0.8 + ring * 0.1, 0, 1));
      g.fillStyle = grad;
      ribbon(g, bez(p0, [(p0[0] + end[0]) / 2, (p0[1] + end[1]) / 2], end, 10), (t) => w * 0.058 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)), 0.8));
      if (!low) { g.strokeStyle = enc(0.56, 0, 1, 0.5); g.lineWidth = Math.max(1, w * 0.005); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(cx + Math.cos(a2) * len * 0.9, cy + Math.sin(a2) * len * 0.9); g.stroke(); }
    }
  }
  g.fillStyle = enc(0.3, 0.2); g.beginPath(); g.arc(cx, cy, disc, 0, TAU); g.fill();
  const seeds = low ? 90 : 420;
  for (let i = 0; i < seeds; i++) {
    const q = Math.sqrt((i + 0.5) / seeds), a = i * 2.39996323, x = cx + Math.cos(a) * q * disc * 0.97, y = cy + Math.sin(a) * q * disc * 0.97;
    g.fillStyle = enc(0.3 + 0.5 * smooth(0.55, 1, q) + rand() * 0.18, smooth(0.5, 0.95, q) * 0.9 + rand() * 0.1);
    g.beginPath(); g.arc(x, y, disc * (low ? 0.085 : 0.042) * (0.7 + 0.5 * q), 0, TAU); g.fill();
  }
}
// small parts in one cell: an upright cone with its scales (left), a spore cone on its stalk (right)
function conePaint(g, rand, w, h) {
  // left half: ONE petal, its foot at the bottom (a flower's ring of petals is built of this, each tilted its own way);
  // right half: a spore cone on its stalk
  { const cx = w * 0.25, grad = g.createLinearGradient(0, h * 0.98, 0, h * 0.04);
    grad.addColorStop(0, enc(0.5, 0, 1)); grad.addColorStop(0.3, enc(0.7, 0, 1)); grad.addColorStop(1, enc(0.92, 0, 1));
    g.fillStyle = grad; ribbon(g, bez([cx, h * 0.985], [cx + w * 0.012, h * 0.5], [cx - w * 0.006, h * 0.03], 12), (t) => w * 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.09)), 0.75));
    g.lineCap = 'round'; for (const dx of [-0.06, 0, 0.06]) { g.strokeStyle = enc(0.6, 0, 1, 0.55); g.lineWidth = Math.max(1, w * 0.006); g.beginPath(); g.moveTo(cx + dx * w * 0.5, h * 0.9); g.quadraticCurveTo(cx + dx * w * 1.2, h * 0.5, cx + dx * w * 0.35, h * 0.12); g.stroke(); } }
  const cx = w * 0.74, cy = h * 0.46, rx = w * 0.11, ry = h * 0.4, rows = 12;
  g.strokeStyle = enc(0.4, 0.3, 1); g.lineWidth = w * 0.022; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, cy + ry * 0.8); g.stroke();
  g.fillStyle = enc(0.3, 0.2, 1); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill();
  for (let j = 0; j < rows; j++) {
    const v = (j + 0.5) / rows, y = cy + ry * (0.92 - v * 1.84), half = rx * Math.sqrt(Math.max(0, 1 - Math.pow(v * 2 - 1, 2))), n = Math.max(1, Math.round(half / (rx * 0.3)));
    for (let i = -n; i <= n; i++) {
      const x = cx + (i + (j % 2) * 0.5) / (n + 0.5) * half;
      if (Math.abs(x - cx) > half) continue;
      g.fillStyle = enc(0.5 + rand() * 0.3, 0.3 + rand() * 0.3, 1); g.beginPath(); g.ellipse(x, y, rx * 0.17, ry * 0.085, 0, 0, TAU); g.fill();
      g.fillStyle = enc(0.3, 0.2, 1); g.beginPath(); g.ellipse(x, y + ry * 0.04, rx * 0.13, ry * 0.03, 0, 0, TAU); g.fill();
    }
  }
}

// ------------------------------------------------------------------ fronds (the rib left to right through the middle)
// One leaflet from the rib: a narrow blade that tapers to a point, a light line down it.
function leaflet(g, x, y, ang, len, wid, lum, yel, bow = 0, stiff = true) {
  const end = [x + Math.cos(ang) * len, y + Math.sin(ang) * len], mid = [(x + end[0]) / 2 + Math.cos(ang + 1.57) * len * bow, (y + end[1]) / 2 + Math.sin(ang + 1.57) * len * bow];
  const grad = g.createLinearGradient(x, y, end[0], end[1]);
  grad.addColorStop(0, enc(lum * 0.78, yel * 0.8)); grad.addColorStop(0.5, enc(lum, yel)); grad.addColorStop(1, enc(lum * 1.16, Math.min(1, yel + 0.15)));
  g.fillStyle = grad;
  ribbon(g, bez([x, y], mid, end, 7), (t) => wid * 0.5 * (stiff ? Math.pow(1 - t, 0.55) * Math.min(1, 0.55 + t * 4) : Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.1)), 0.7)));
  return [mid, end];
}
function cycadPaint(g, rand, w, h, low) {
  const cy = h / 2, k = w / 1024, n = low ? 30 : 74, x0 = w * 0.085, x1 = w * 0.972, H = h * 0.47;
  const ribY = (s) => cy + Math.sin(s * 2.4) * h * 0.012;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const s = (i + (side > 0 ? 0.5 : 0)) / n, x = x0 + (x1 - x0) * s, len = H * Math.min(1, 0.3 + s * 5) * Math.pow(Math.max(0, 1 - Math.pow(s, 3.2)), 0.6) * (0.94 + rand() * 0.08);
    const ang = side * (1.12 - 0.5 * s + (rand() - 0.5) * 0.05);           // near square to the rib at the foot, swept forward at the tip
    const ex = x + Math.cos(ang) * len;
    if (ex > w - 4 * k) continue;
    const lum = 0.46 + rand() * 0.16 + (side > 0 ? 0.05 : -0.03), yel = 0.22 + rand() * 0.22;
    const [, end] = leaflet(g, x, ribY(s), ang, len, (low ? 16 : 9.6) * k, lum, yel, side * 0.02, true);
    if (!low) { g.strokeStyle = enc(lum * 1.45, yel + 0.25, 0, 0.55); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x, ribY(s)); g.lineTo(x + (end[0] - x) * 0.9, ribY(s) + (end[1] - ribY(s)) * 0.9); g.stroke(); }
  }
  g.fillStyle = enc(0.78, 0.85);
  const rib = []; for (let i = 0; i <= 24; i++) { const s = i / 24; rib.push([w * 0.004 + (x1 - w * 0.004) * s, ribY(Math.max(0, (s * (x1 - w * 0.004) + w * 0.004 - x0) / (x1 - x0)))]); }
  ribbon(g, rib, (t) => (7.5 - 5.5 * t) * k);
  if (!low) for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const x = w * (0.012 + i * 0.008); g.fillStyle = enc(0.6, 0.7); ribbon(g, [[x, cy], [x + 5 * k, cy + side * 11 * k]], (t) => 2.2 * k * (1 - t)); }   // small spines on the bare foot
}
function palmPaint(g, rand, w, h, low) {
  const cy = h / 2, k = w / 1024, n = low ? 24 : 64, x0 = w * 0.07, x1 = w * 0.955, H = h * 0.5;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    if (!low && rand() < 0.05) continue;                                     // a leaflet missing here and there
    const s = (i + rand() * 0.6) / n, x = x0 + (x1 - x0) * s, len = H * Math.min(1, 0.42 + s * 3.2) * Math.pow(Math.max(0, 1 - Math.pow(s, 2.4)), 0.5) * (0.9 + rand() * 0.2);
    let ang = side * (0.95 - 0.45 * s + (rand() - 0.5) * 0.16);
    let l = len; const reach = Math.abs(Math.sin(ang)) * l; if (reach > h * 0.47) l *= h * 0.47 / reach;
    if (x + Math.cos(ang) * l > w - 5 * k) continue;
    leaflet(g, x, cy, ang, l, (low ? 20 : 11.5) * k, 0.42 + rand() * 0.24 + (side > 0 ? 0.05 : -0.03), 0.3 + rand() * 0.35, -side * (0.05 + rand() * 0.07), false);
  }
  g.fillStyle = enc(0.74, 0.8);
  ribbon(g, [[w * 0.004, cy], [w * 0.3, cy], [w * 0.7, cy], [x1, cy]], (t) => (9 - 7 * t) * k);
  if (!low) { g.fillStyle = enc(0.5, 0.5); ribbon(g, [[x1 - 4 * k, cy], [w * 0.992, cy]], (t) => 5 * k * (1 - t)); }
}
// a fern frond: side branches (pinnae) each crowded with small rounded leaflets, the frond widest a third of the way up
function fernPaint(g, rand, w, h, low) {
  const cy = h / 2, k = w / 1024, n = low ? 13 : 30, x0 = w * 0.1, x1 = w * 0.985, H = h * 0.485;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const s = (i + (side > 0 ? 0.5 : 0)) / n, x = x0 + (x1 - x0) * s;
    const len = H * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, s * 0.93 + 0.07), 0.62)), 0.85) * (0.93 + rand() * 0.1);
    const ang = side * (1.3 - 0.55 * s + (rand() - 0.5) * 0.06), dx = Math.cos(ang), dy = Math.sin(ang);
    const tone = 0.5 + rand() * 0.2 + (side > 0 ? 0.04 : -0.03), yel = 0.4 + rand() * 0.3;
    g.strokeStyle = enc(tone * 1.1, yel + 0.2); g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(x, cy); g.lineTo(x + dx * len, cy + dy * len); g.stroke();
    const m = Math.max(3, Math.round(len / ((low ? 15 : 7.2) * k)));
    for (let j = 1; j <= m; j++) {
      const t = j / (m + 0.6), px = x + dx * len * t, py = cy + dy * len * t, pl = (low ? 21 : 13.5) * k * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18)), 0.7) * Math.min(1, len / (h * 0.2));
      for (const sd of [-1, 1]) {
        const pa = ang + sd * (1.05 - 0.3 * t);
        g.fillStyle = enc(tone * (0.85 + rand() * 0.3) * (sd * side > 0 ? 1.05 : 0.92), yel);
        ribbon(g, [[px, py], [px + Math.cos(pa) * pl * 0.55, py + Math.sin(pa) * pl * 0.55], [px + Math.cos(pa) * pl, py + Math.sin(pa) * pl]], (u) => pl * (low ? 0.4 : 0.3) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)), 0.6));
      }
    }
  }
  g.fillStyle = enc(0.66, 0.75); ribbon(g, [[w * 0.004, cy], [w * 0.4, cy], [x1, cy]], (t) => (5.5 - 4.3 * t) * k);
}

// FLORA FANTASY 1: a glow fern's frond: widest at its foot (a fern of another world, not the lady fern's, widest a third
// up), its side branches sweeping toward the tip, each crowded with rounded leaflets; its ribs and veins painted pale and
// the last leaflets of each side branch paler (the glow fern glows where the picture is palest), and under each leaflet
// two small round spore dots in the third colour (the plant shows them only from underneath)
// A TRUMPET PITCHER'S VEINS (FLORA NEAR 2): the plain skin (light a little under the middle, the second colour nearly all
// over) and, in the third colour, fine dark lines up the picture, each wavering, some forking and the neighbours joined by
// short slanting cross veins into a net. It is laid once round a tube, so the lines meet themselves
// across the left and right edges; the top and bottom need not. Opaque.
function pitcherVeinsPaint(g, rand, w, h, low) {
  g.fillStyle = enc(0.55, 0.62, 0); g.fillRect(0, 0, w, h);          // (the skin: light and the second colour only; the lines are in the third channel alone, so the wall below the skin, which takes the picture's first row all down it, shows no streaks)
  const n = low ? 12 : 26, lw = (low ? 3 : 2.0) * w / 256, xs = [];
  const line = (pts, width) => { for (const dx of [-w, 0, w]) { g.strokeStyle = enc(0.55, 0.62, 1); g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0] + dx, p[1]); g.stroke(); } };
  for (let k = 0; k < n; k++) {          // the long veins, bottom to top, each wavering a little
    const x0 = (k + 0.5) / n * w + (rand() - 0.5) * w / n * 0.4, ph = rand() * TAU, amp = w / n * (0.12 + rand() * 0.16), pts = [];
    for (let y = -2; y <= h + 2; y += 3) pts.push([x0 + Math.sin(y / h * TAU * (1 + rand() * 0.15) + ph) * amp, y]);
    xs.push(pts); line(pts, lw * (0.8 + rand() * 0.5));
  }
  for (let k = 0; k < n; k++) {          // cross veins joining each to the next, more toward the top (the picture's top is the mouth's)
    const A = xs[k], B = xs[(k + 1) % n], wrap = k === n - 1 ? w : 0, m = low ? 5 : 14;
    for (let q = 0; q < m; q++) { const f = rand(), ia = Math.floor(f * (A.length - 1)), ib = Math.min(B.length - 1, Math.max(0, ia + Math.round((rand() - 0.3) * 4))), pa = A[ia], pb = B[ib];
      line([pa, [(pa[0] + pb[0] + wrap) / 2 + (rand() - 0.5) * 2, (pa[1] + pb[1]) / 2 - 2], [pb[0] + wrap, pb[1]]], lw * 0.7); }
    if (!low && rand() < 0.6) { const ia = Math.floor(rand() * (A.length - 8)), pa = A[ia]; line([pa, [pa[0] + (rand() - 0.5) * w / n * 0.8, pa[1] + h * 0.12]], lw * 0.6); }          // (a short fork)
  }
}
function glowFernPaint(g, rand, w, h, low) {
  const cy = h / 2, k = w / 1024, n = low ? 12 : 26, x0 = w * 0.06, x1 = w * 0.985, H = h * 0.485, dots = [], veins = [];
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const s = (i + (side > 0 ? 0.5 : 0)) / n, x = x0 + (x1 - x0) * s;
    const len = H * Math.pow(Math.max(0, 1 - s), 0.55) * Math.min(1, 0.6 + s * 5) * (0.94 + rand() * 0.08);
    const ang = side * (1.0 - 0.45 * s + (rand() - 0.5) * 0.05), sweep = 0.22 * side;
    const tone = 0.42 + rand() * 0.12 + (side > 0 ? 0.03 : -0.03), yel = 0.25 + rand() * 0.25;
    const m = Math.max(3, Math.round(len / ((low ? 17 : 9) * k))), P = (t) => { const a = ang - sweep * t * t; return [x + Math.cos(ang) * len * t + Math.cos(a) * 0, cy + Math.sin(a) * len * t]; };
    const pts = []; for (let j = 0; j <= 8; j++) pts.push(P(j / 8));
    for (let j = 1; j <= m; j++) {
      const t = j / (m + 0.5), [px, py] = P(t), tip = j >= m - 1, pl = (low ? 22 : 15) * k * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.25)), 0.6) * Math.min(1, len / (h * 0.16));
      for (const sd of [-1, 1]) {
        const pa = ang - sweep * t * t + sd * (1.15 - 0.35 * t), ex = px + Math.cos(pa) * pl, ey = py + Math.sin(pa) * pl;
        g.fillStyle = enc(tip ? 0.86 : tone * (0.88 + rand() * 0.22) * (sd * side > 0 ? 1.05 : 0.92), tip ? yel + 0.2 : yel);
        ribbon(g, [[px, py], [px + Math.cos(pa) * pl * 0.5, py + Math.sin(pa) * pl * 0.5], [ex, ey]], (u) => pl * (low ? 0.46 : 0.4) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1)), 0.5));
        if (!low) veins.push([px, py, px + Math.cos(pa) * pl * 0.8, py + Math.sin(pa) * pl * 0.8]);
        if (!low && !tip && j % 2 === 0) dots.push([px + Math.cos(pa) * pl * 0.5 + Math.cos(pa + 1.57) * pl * 0.17, py + Math.sin(pa) * pl * 0.5 + Math.sin(pa + 1.57) * pl * 0.17], [px + Math.cos(pa) * pl * 0.5 - Math.cos(pa + 1.57) * pl * 0.17, py + Math.sin(pa) * pl * 0.5 - Math.sin(pa + 1.57) * pl * 0.17]);
      }
    }
    g.strokeStyle = enc(0.9, 0.7); g.lineWidth = (low ? 3 : 2.2) * k; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts) g.lineTo(q[0], q[1]); g.stroke();
  }
  g.strokeStyle = enc(0.8, 0.65); g.lineWidth = 1.1 * k; for (const [a, b, c, d] of veins) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  for (const [dx, dy] of dots) { g.fillStyle = enc(0.6, 0.5, 1); g.beginPath(); g.arc(dx, dy, 2.2 * k, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = enc(0.9, 0.75); ribbon(g, [[w * 0.004, cy], [w * 0.4, cy], [x1, cy]], (t) => (7 - 5.5 * t) * k);
}

// ------------------------------------------------------------------ grass tufts (for three crossed cards)
// Pointed blades from one root at the bottom middle, fanned and arching, the back ones darker, every blade dark at the
// root and light at the tip. Seed stems and flowers carry the third colour.
function tuftPaint(g, rand, w, h, o) {
  const { blades, lo, hi, fan = 0.55, width = 7, droop = 0.35, yel = [0.25, 0.6], seeds = 0, stalks = 0, bent = 0, dry = 0.16, thatchShare = 0.22, low = false, rootLight = 0.3 } = o;          // (rootLight: how dark the blades are at the foot; the FLORA NEW 1 grasses lighter, so their crossed cards leave no dark V on the ground)
  const k = w / 384, rootY = h * 0.992, items = [], reach = w * 0.33;          // the feet stand right across a patch two thirds of the card wide
  const count = Math.round(blades * (low ? 0.32 : 0.5));
  for (let i = 0; i < count + Math.round(count * thatchShare); i++) {
    const thatch = i >= count;          // short dead blades splayed low round the foot
    const x0 = w / 2 + (rand() + rand() - 1) * reach * (thatch ? 1.1 : 1), side = (x0 - w / 2) / reach;
    const a = thatch ? (side >= 0 ? 1 : -1) * (0.9 + rand() * 0.55) : (rand() + rand() + rand() - 1.5) / 1.5 * fan * 1.25 + side * fan * 0.6;
    const len = thatch ? h * (0.12 + rand() * 0.16) : h * (lo + (hi - lo) * Math.pow(rand(), 0.7)) * (1 - 0.25 * Math.min(1, Math.abs(a) / (fan * 1.6)));
    items.push({ a, len, depth: thatch ? rand() * 0.5 : rand(), x0, y0: rootY - rand() * rand() * h * 0.07, kind: thatch ? 'dead' : rand() < bent ? 'bent' : 'blade', dead: thatch || rand() < dry });
  }
  items.sort((p, q) => p.depth - q.depth);
  const inside = (p) => [Math.max(6 * k, Math.min(w - 6 * k, p[0])), Math.max(6 * k, Math.min(h - 3 * k, p[1]))];
  for (const b of items) {
    const dir = b.a, sag = droop * (0.5 + rand()) * Math.sign(dir || 1) * (0.4 + Math.abs(dir));
    const p0 = [b.x0, b.y0], p1 = [b.x0 + Math.sin(dir) * b.len * 0.5, b.y0 - Math.cos(dir) * b.len * 0.62];
    let p2 = [b.x0 + Math.sin(dir + sag) * b.len, b.y0 - Math.cos(dir + sag * 0.8) * b.len];
    if (b.kind === 'bent') p2 = [p1[0] + Math.sin(dir + 1.6 * Math.sign(dir || 1)) * b.len * 0.45, p1[1] + b.len * 0.12];   // a dry blade folded over
    p2 = inside(p2);
    // each blade its own tone and its own green; the dead ones carry the third colour (straw); every foot dark, as it is down in the thatch
    const tone = 0.34 + 0.52 * b.depth * (0.75 + rand() * 0.5), y = yel[0] + (yel[1] - yel[0]) * rand(), third = b.dead ? 1 : 0, grad = g.createLinearGradient(0, rootY, 0, rootY - Math.max(b.len, h * 0.2));
    grad.addColorStop(0, enc(tone * rootLight, y * 0.6, third)); grad.addColorStop(0.22, enc(tone * 0.75, y, third)); grad.addColorStop(1, enc(tone * 1.14, Math.min(1, y + 0.18), third));
    const wd = width * k * (low ? 2.6 : 1.75) * (0.6 + rand() * 0.8) * (b.kind === 'dead' ? 0.8 : 1), line = bez(p0, inside(p1), p2, 14), hw = (t) => wd * 0.5 * Math.pow(1 - t, 0.7) * Math.min(1, 0.35 + t * 5);
    g.fillStyle = low ? enc(tone * 0.36, y * 0.6, third) : enc(tone * 0.76, y, third); ribbon(g, line, (t) => hw(t) * (low ? 1.3 : 1.14) + (low ? 1.1 : 0.45) * k * (1 - t));
    g.fillStyle = grad; ribbon(g, line, hw);
    if (!low && wd > 7 * k) { g.fillStyle = enc(tone * 1.25, Math.min(1, y + 0.2), third, 0.35); ribbon(g, line, (t) => hw(t) * 0.22); }
  }
  for (let i = 0; i < seeds + stalks; i++) {
    const a = (rand() - 0.5) * fan * 1.3, len = h * (0.74 + rand() * 0.22), seed = i < seeds, nod = (a >= 0 ? 1 : -1) * (0.5 + rand() * 0.5), p0 = [w / 2 + (rand() + rand() - 1) * reach * 0.7, rootY];
    const p1 = [p0[0] + Math.sin(a * 0.3) * len * 0.55, rootY - len * 0.72], p2 = inside([p0[0] + Math.sin(a) * len * 0.8 + nod * len * 0.2, rootY - Math.cos(a) * len * 0.9]), pts = bez(p0, p1, p2, 16);   // the stalk arcs over under its head
    g.fillStyle = enc(0.55, seed ? 0.9 : 0.5, seed ? 0.6 : 0); ribbon(g, pts, (t) => (1.8 - 1.0 * t) * k * (low ? 1.6 : 1));
    if (!seed) continue;
    g.lineCap = 'round';
    for (let q = 9; q < pts.length; q++) {          // a panicle: fine side branches hanging to the nodding side, a few small spikelets on each
      const p = pts[q], m = 2 + Math.floor(rand() * 2);
      for (let e = 0; e < m; e++) {
        const bl = (9 + rand() * 20) * k * (1.2 - (q - 9) / 9), ba = Math.PI / 2 - nod * (0.3 + rand() * 0.9), end = inside([p[0] + Math.cos(ba) * bl, p[1] + Math.sin(ba) * bl * 0.9]);
        g.strokeStyle = enc(0.5, 0.7, 1, 0.9); g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + Math.cos(ba) * bl * 0.6, p[1], end[0], end[1]); g.stroke();
        for (let z = 0; z < (low ? 2 : 4); z++) { const u = 0.4 + rand() * 0.6, sx = p[0] + (end[0] - p[0]) * u, sy = p[1] + (end[1] - p[1]) * u, sa = ba + (rand() - 0.5) * 0.9, sl = (3.5 + rand() * 3) * k * (low ? 1.5 : 1);
          g.strokeStyle = enc(0.52 + rand() * 0.3, 0.6, 1); g.lineWidth = (1.7 + rand()) * k; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(sa) * sl, sy + Math.sin(sa) * sl); g.stroke(); }
      }
    }
  }
}
// A low weed: broad leaves from one root, each painted like a real leaf: deeper at the stalk and lighter at the tip, a
// pale midrib and side veins, blotches, the paler underside showing where an edge turns over, a worn bite or a hole on
// a few. No border: the edge is a slightly deeper tone of the leaf's own colour.
function weedPaint(g, rand, w, h, low) {
  const k = w / 384, n = low ? 7 : 11, items = [];
  for (let i = 0; i < n; i++) items.push({ a: ((i + 0.5) / n - 0.5) * 2.7 + (rand() - 0.5) * 0.25, depth: rand(), x0: w / 2 + (rand() - 0.5) * w * 0.15 });
  items.sort((p, q) => p.depth - q.depth);
  for (const it of items) {
    const root = [it.x0, h * 0.985], flat = Math.abs(it.a) / 1.35, len = Math.min(h * (0.72 + rand() * 0.3) / Math.max(0.35, Math.cos(it.a)), w * 0.44 / Math.max(0.2, Math.abs(Math.sin(it.a)))) * (0.8 + rand() * 0.2);
    const mid = [root[0] + Math.sin(it.a) * len * 0.5, root[1] - Math.cos(it.a) * len * 0.62 - h * 0.08], tip = [root[0] + Math.sin(it.a * 1.12) * len, root[1] - Math.cos(it.a * 1.12) * len * (1 - 0.35 * flat) + h * 0.1 * flat];
    tip[0] = Math.max(8 * k, Math.min(w - 8 * k, tip[0])); tip[1] = Math.max(8 * k, Math.min(h - 6 * k, tip[1])); mid[1] = Math.max(10 * k, mid[1]);
    const pts = bez(root, mid, tip, 18), wid = (low ? 30 : 21) * k * (0.8 + rand() * 0.4), ph = rand() * 6, tone = 0.42 + 0.4 * it.depth, yel = 0.3 + rand() * 0.35;
    const half = (t) => wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.06)), 0.7) * (1 + 0.14 * Math.sin(t * 17 + ph));
    const { canvas: sheet, g: s } = canvasOf(w, h);          // each leaf on its own sheet first, so a hole cuts only this leaf
    s.fillStyle = low ? enc(tone * 0.45, yel * 0.6) : enc(tone * 0.82, yel); ribbon(s, pts, (t) => half(t) * (low ? 1.16 : 1.05) + (low ? 1.2 : 0.5) * k);
    const grad = s.createLinearGradient(root[0], root[1], tip[0], tip[1]); grad.addColorStop(0, enc(tone * 0.62, yel * 0.8)); grad.addColorStop(0.45, enc(tone, yel)); grad.addColorStop(1, enc(tone * 1.16, Math.min(1, yel + 0.14)));
    s.fillStyle = grad; ribbon(s, pts, half);
    if (!low) {
      s.save(); s.clip(); s.lineCap = 'round';
      const frame = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      for (let q = 0; q < 6; q++) {          // blotches
        const i = 2 + Math.floor(rand() * 14), [tx, ty] = frame(i), off = (rand() - 0.5) * half(i / 18) * 1.2, r = wid * (0.3 + rand() * 0.4);
        s.fillStyle = enc(tone * (rand() < 0.5 ? 1.22 : 0.78), clamp01(yel + (rand() - 0.5) * 0.45), 0, 0.3); s.beginPath(); s.ellipse(pts[i][0] - ty * off, pts[i][1] + tx * off, r, r * 0.55, Math.atan2(ty, tx), 0, TAU); s.fill();
      }
      const sd0 = rand() < 0.5 ? -1 : 1;          // the paler underside, where one edge of the outer half turns over
      s.fillStyle = enc(tone * 1.3, yel * 0.5, 0, 0.6);
      ribbon(s, pts.slice(9).map((p, i) => { const [tx, ty] = frame(i + 9), o = half((i + 9) / 18) * 0.82 * sd0; return [p[0] - ty * o, p[1] + tx * o]; }), (t) => wid * 0.22 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)));
      s.strokeStyle = enc(tone * 1.25, Math.min(1, yel + 0.2), 0, 0.5); s.lineWidth = 1.1 * k;          // side veins
      for (let i = 2; i < 17; i++) { const [tx, ty] = frame(i), hw = half((i + 1.5) / 18) * 0.95; for (const sd of [-1, 1]) { s.beginPath(); s.moveTo(pts[i][0], pts[i][1]); s.quadraticCurveTo(pts[i][0] + tx * hw * 0.5 - ty * sd * hw * 0.45, pts[i][1] + ty * hw * 0.5 + tx * sd * hw * 0.45, pts[i][0] + tx * hw * 0.9 - ty * sd * hw, pts[i][1] + ty * hw * 0.9 + tx * sd * hw); s.stroke(); } }
      s.restore();
      s.fillStyle = enc(tone * 1.42, Math.min(1, yel + 0.3), 0, 0.85); ribbon(s, pts.slice(0, 16), (t) => 1.7 * k * (1 - t * 0.7));          // the midrib
      if (rand() < 0.35) {          // a hole, or a bite out of the edge
        const i = 6 + Math.floor(rand() * 9), [tx, ty] = frame(i), edge = rand() < 0.5, off = half(i / 18) * (edge ? 1 : 0.45) * (rand() < 0.5 ? -1 : 1), r = (edge ? 5 : 3) * k * (0.8 + rand() * 0.7);
        s.globalCompositeOperation = 'destination-out'; s.beginPath(); s.ellipse(pts[i][0] - ty * off, pts[i][1] + tx * off, r, r * 0.75, rand() * 3, 0, TAU); s.fill(); s.globalCompositeOperation = 'source-over';
      }
    }
    g.drawImage(sheet, 0, 0);
  }
}

// Rows of pine sprigs for a low-poly pine's star tiers (the idea is the star pine's on the game's maker's map pages; the
// picture is our own). The star's middle is at the top of the picture, its outer edge at the bottom, cut into sprig
// points. Four sprigs across; the rows lie like roof tiles, each inner row over the one outside it, dark at its root
// and light at its points.
function sprigsPaint(g, rand, w, h, low) {
  const N = 4, rows = 4, sw = w / N, depth = h * 0.2, step = h * 0.86 / rows; g.lineCap = 'round';
  for (let j = 0; j < rows; j++) {          // j = 0: the outermost row (drawn first, so the inner rows lie over it)
    const tipY = h - 3 - j * step, rootY = Math.max(0, tipY - step - depth * 1.2), off = (j % 2) * 0.5;
    for (let i = -1; i <= N; i++) {
      const xc = (i + 0.5 + off) * sw + (rand() - 0.5) * sw * 0.08;
      // the sprig's body: one main point and a smaller one either side
      const pts = [[xc - sw * 0.52, rootY], [xc - sw * 0.52, tipY - depth], [xc - sw * 0.33, tipY - depth * 0.42], [xc - sw * 0.2, tipY - depth * 0.8], [xc, tipY], [xc + sw * 0.2, tipY - depth * 0.8], [xc + sw * 0.33, tipY - depth * 0.42], [xc + sw * 0.52, tipY - depth], [xc + sw * 0.52, rootY]];
      const grad = g.createLinearGradient(0, rootY, 0, tipY); grad.addColorStop(0, enc(0.16, 0.2)); grad.addColorStop(0.55, enc(0.3, 0.3)); grad.addColorStop(1, enc(0.5, 0.5));
      g.fillStyle = grad; g.beginPath(); pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
      // its needles: short strokes fanning from the sprig's stem toward the points, lighter at their ends
      for (let k = 0, n = low ? 16 : 30; k < n; k++) {
        const u = rand(), sx = xc + (rand() - 0.5) * sw * 0.2, sy = rootY + (tipY - depth - rootY) * (0.35 + 0.65 * u), a = Math.PI / 2 + (rand() + rand() - 1) * 0.95;
        const reach = (tipY - sy) * (1 - 0.5 * Math.abs(a - Math.PI / 2) / 0.95) * (0.7 + rand() * 0.3), ex = sx + Math.cos(a) * reach, ey = Math.min(tipY - 1, sy + Math.sin(a) * reach);
        const lum = 0.3 + 0.5 * u * (0.8 + rand() * 0.4), gr = g.createLinearGradient(sx, sy, ex, ey); gr.addColorStop(0, enc(lum * 0.55, 0.2)); gr.addColorStop(1, enc(Math.min(1, lum * 1.25), 0.3 + rand() * 0.4));
        g.strokeStyle = gr; g.lineWidth = (low ? 7 : 4.5) * w / 512; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      }
    }
  }
}
// The Flower class's pictures, six to the cell (three across, two down): a ray, a round petal, a notched petal; a
// pointed petal, a tuft of stamens seen from above, a sepal. Each petal stands on its foot at the bottom of its square.
// Light in the first channel (fine veins); the second runs from the petal's foot (the flower's throat colour) to its
// tip (its own colour); the third marks streaks fanning from the foot (the flower's streak colour).
// FLORA MAKER: the numbers that shape these petal pictures, by name (half: the petal's half-width in its square; tip:
// 'ray' straight with a squared end, 'round', 'notch' a cleft tip, 'point'; streaks: the dark lines fanning from the foot;
// veins: how many fine light veins, and how far they fan). These are the LIBRARY's pictures, one each in the atlas shared
// by every flower: change one here and every flower drawn with it changes. A flower's own petal is chosen by its `petal`
// setting and made wider or longer by its `wide` and `petalLen` (lib/flower.js FLOWER_SETTINGS).
export const PETAL_PICS = {
  ray: { half: 0.19, tip: 'ray', streaks: false, veins: 15, fan: 0.25 },
  round: { half: 0.42, tip: 'round', streaks: true, veins: 15, fan: 1.1 },
  notch: { half: 0.44, tip: 'notch', streaks: true, veins: 15, fan: 1.1 },
  point: { half: 0.3, tip: 'point', streaks: true, veins: 15, fan: 1.1 },
  sepal: { half: 0.24, tip: 'point', streaks: false, veins: 15, fan: 1.1 },
  stamens: { n: 46, from: 0.12, spread: 0.3 },          // (the tuft of stamens from above: threads, reaching out from..from+spread of the square)
  streak: { n: 7, fan: 0.9, len: 0.3, spread: 0.2 },
};
function petalsPaint(g, rand, w, h) {
  const cw = w / 3, ch = h / 2, P = PETAL_PICS;
  const shape = (i, j, key) => {
    const V = P[key], half = V.half, tipKind = V.tip, streaks = V.streaks;
    const x0 = i * cw, y0 = j * ch, cx = x0 + cw / 2, foot = y0 + ch * 0.95, top = y0 + ch * 0.06, L = foot - top, hw = cw * half;
    const edge = (t) => { const b = Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.84)), tipKind === 'point' ? 0.9 : 0.55); return hw * (tipKind === 'ray' ? Math.min(1, 0.45 + t * 2.2) * (t > 0.9 ? 1 - (t - 0.9) * 4 : 1) : b); };
    const path = () => { g.beginPath(); g.moveTo(cx, foot); for (let k = 1; k <= 24; k++) { const t = k / 24; g.lineTo(cx - edge(t), foot - L * t); } if (tipKind === 'notch') g.lineTo(cx, foot - L * 0.86); for (let k = 24; k >= 1; k--) { const t = k / 24; g.lineTo(cx + edge(t), foot - L * t); } g.closePath(); };
    g.save(); path(); g.clip();
    const grad = g.createLinearGradient(0, foot, 0, top); grad.addColorStop(0, enc(0.33, 0)); grad.addColorStop(0.35, enc(0.5, 0.45)); grad.addColorStop(1, enc(0.59, 1)); g.fillStyle = grad; g.fillRect(x0, y0, cw, ch);          // (deeper at the foot; at the tip its own colour, never a glare)
    g.lineCap = 'round';
    for (let k = 0; k < V.veins; k++) { const a = (k / Math.max(1, V.veins - 1) - 0.5) * V.fan, len = L * (0.55 + rand() * 0.4); g.strokeStyle = enc(0.46 + rand() * 0.12, 0.5 + rand() * 0.3, 0, 0.5); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, foot); g.quadraticCurveTo(cx + Math.sin(a) * len * 0.3, foot - len * 0.5, cx + Math.sin(a) * len * 0.9, foot - len); g.stroke(); }
    if (streaks) for (let k = 0; k < P.streak.n; k++) { const a = (k / Math.max(1, P.streak.n - 1) - 0.5) * P.streak.fan, len = L * (P.streak.len + rand() * P.streak.spread); g.strokeStyle = enc(0.5, 0.2, 1, 0.6); g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx + Math.sin(a) * len * 0.8, foot - len); g.stroke(); }
    g.restore();
  };
  for (const [i, j, k] of [[0, 0, 'ray'], [1, 0, 'round'], [2, 0, 'notch'], [0, 1, 'point'], [2, 1, 'sepal']]) shape(i, j, k);
  // the stamens: fine threads from the middle, each ending in a dot
  const cx = cw * 1.5, cy = ch * 1.5; g.lineCap = 'round';
  for (let k = 0; k < P.stamens.n; k++) { const a = rand() * TAU, r = cw * (P.stamens.from + rand() * P.stamens.spread), ex = cx + Math.cos(a) * r, ey = cy + Math.sin(a) * r; g.strokeStyle = enc(0.5, 0.2); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke(); g.fillStyle = enc(0.85 + rand() * 0.15, 1); g.beginPath(); g.arc(ex, ey, cw * 0.035, 0, TAU); g.fill(); }
  g.fillStyle = enc(0.6, 0.5); g.beginPath(); g.arc(cx, cy, cw * 0.09, 0, TAU); g.fill();
}
// ------------------------------------------------------------------ flowers by the cardful, and the leaves of the flowering plants
// one open flower from above: n broad petals (deeper at the foot, their own colour at the tip), a middle in the third colour
function flowerTop(g, rand, x, y, r, o = {}) {
  const n = o.n ?? 5, a0 = rand() * TAU, lum = o.lum ?? 0.58, sq = o.squash ?? 1, tilt = rand() * TAU;
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(1, sq);
  for (let i = 0; i < n; i++) {
    const a = a0 + i / n * TAU, hw = r * Math.sin(Math.PI / n) * (o.wide ?? 1.12), L = r;
    g.save(); g.rotate(a);
    const grad = g.createLinearGradient(0, 0, L, 0); grad.addColorStop(0, enc(lum * 0.6, 0.05)); grad.addColorStop(0.3, enc(lum * 0.86, 0.5)); grad.addColorStop(1, enc(lum * (0.96 + rand() * 0.1), 1)); g.fillStyle = grad;
    g.beginPath(); g.moveTo(r * 0.06, 0); g.bezierCurveTo(L * 0.3, -hw * 1.25, L * 0.96, -hw * 1.1, L * (o.notch ? 0.98 : 1), -hw * 0.18);
    if (o.notch) g.lineTo(L * 0.9, 0);
    g.lineTo(L * (o.notch ? 0.98 : 1), hw * 0.18); g.bezierCurveTo(L * 0.96, hw * 1.1, L * 0.3, hw * 1.25, r * 0.06, 0); g.closePath(); g.fill();
    g.strokeStyle = enc(lum * 0.7, 0.6, 0, 0.35); g.lineWidth = Math.max(0.7, r * 0.035); g.beginPath(); g.moveTo(r * 0.15, 0); g.lineTo(L * 0.8, 0); g.stroke();
    g.restore();
  }
  if (o.middle !== false) {
    g.fillStyle = enc(0.42, 0.3, 1); g.beginPath(); g.arc(0, 0, r * (o.mid ?? 0.2), 0, TAU); g.fill();
    for (let k = 0; k < (o.dots ?? 9); k++) { const a = rand() * TAU, d = r * (o.mid ?? 0.2) * (0.5 + rand() * 1.0); g.fillStyle = enc(0.62 + rand() * 0.2, 1, 1); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(0.8, r * 0.05), 0, TAU); g.fill(); }
  }
  g.restore();
}
// a rose from above, painted to be looked at close (the Garden rose is this picture at every tier): broad outer petals
// that open out with their rims rolled back and lit, rings inside them smaller and more upright, each casting a shadow on
// the one below, and at the heart the petals still wrapped round each other in a tight swirl
function roseTop(g, rand, x, y, R) {
  g.save(); g.translate(x, y); g.lineCap = 'round';
  g.fillStyle = enc(0.2, 0.0); g.beginPath(); g.arc(0, 0, R * 0.98, 0, TAU); g.fill();          // (the shadow down between the outer petals)
  const rings = [[5, 1.0, 0.0], [5, 0.8, 0.6], [4, 0.6, 1.4], [4, 0.45, 2.1]];
  rings.forEach(([n, k, turn], ri) => {
    const r = R * k, a0 = turn + rand() * 0.4;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + (rand() - 0.5) * 0.25) / n * TAU, hw = r * Math.sin(Math.PI / n) * 1.35;
      g.save(); g.rotate(a);
      g.fillStyle = enc(0.14, 0, 0, 0.55); g.beginPath(); g.ellipse(r * 0.52, hw * 0.12, r * 0.5, hw * 1.02, 0, 0, TAU); g.fill();          // (its shadow on the petal below)
      const gr = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r); gr.addColorStop(0, enc(0.24, 0.0)); gr.addColorStop(0.55, enc(0.44 + ri * 0.03, 0.45)); gr.addColorStop(0.9, enc(0.6 + ri * 0.02, 0.95)); gr.addColorStop(1, enc(0.5, 0.8));
      g.fillStyle = gr; g.beginPath(); g.moveTo(r * 0.05, 0); g.bezierCurveTo(r * 0.3, -hw * 1.2, r * 0.98, -hw * 1.05, r, 0); g.bezierCurveTo(r * 0.98, hw * 1.05, r * 0.3, hw * 1.2, r * 0.05, 0); g.closePath(); g.fill();
      g.strokeStyle = enc(0.72, 1, 0, 0.75); g.lineWidth = Math.max(1, r * 0.06); g.beginPath(); g.ellipse(0, 0, r * 0.94, r * 0.94, 0, -Math.PI / n * 0.8, Math.PI / n * 0.8); g.stroke();          // (the rim rolled back, catching the light)
      g.strokeStyle = enc(0.3, 0.2, 0, 0.35); g.lineWidth = Math.max(0.7, r * 0.02); for (let v = -2; v <= 2; v++) { g.beginPath(); g.moveTo(r * 0.2, 0); g.quadraticCurveTo(r * 0.55, v * hw * 0.25, r * 0.85, v * hw * 0.4); g.stroke(); }          // (faint veins)
      g.restore();
    }
  });
  // the heart: petals still wrapped, as crescents round a dark middle, each turned on from the last
  for (let k = 0; k < 9; k++) {
    const rr = R * (0.33 - k * 0.032), a = k * 2.4 + rand() * 0.3, span = 2.6 + rand() * 0.8;
    g.strokeStyle = enc(0.16, 0, 0, 0.7); g.lineWidth = Math.max(1, R * 0.05); g.beginPath(); g.arc(R * 0.012, R * 0.012, rr, a, a + span); g.stroke();
    g.strokeStyle = enc(0.5 + k * 0.012, 0.8 - k * 0.04); g.lineWidth = Math.max(1, R * 0.045); g.beginPath(); g.arc(0, 0, rr, a, a + span); g.stroke();
    g.strokeStyle = enc(0.68, 1, 0, 0.6); g.lineWidth = Math.max(0.6, R * 0.014); g.beginPath(); g.arc(0, 0, rr + R * 0.018, a + 0.3, a + span - 0.2); g.stroke();
  }
  g.fillStyle = enc(0.14, 0); g.beginPath(); g.arc(0, 0, R * 0.04, 0, TAU); g.fill();
  g.restore();
}
// a twig's worth of blossom: open flowers crowding each other, the back ones in shade, a few buds at the rim (the buds
// are the petal's foot colour: deep pink on an apple), clear sky between. Nothing crosses the cell's edge.
function blossomPaint(g, rand, w, h, low, o = {}) {
  const S = Math.min(w, h), n = o.n ?? 17, r = S * (o.r ?? 0.105), list = [];
  for (let i = 0, tries = 0; i < n && tries < 900; tries++) {
    const a = rand() * TAU, d = Math.pow(rand(), 0.62) * S * (o.reach ?? 0.37), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * (o.squash ?? 0.92);
    if (list.some((q) => Math.hypot(q.x - x, q.y - y) < r * (o.apart ?? 1.05))) continue;
    list.push({ x, y, depth: rand(), k: 0.86 + rand() * 0.26 }); i++;
  }
  list.sort((p, q) => p.depth - q.depth);
  for (let k = 0; k < (o.buds ?? 5); k++) { const a = rand() * TAU, d = S * (o.reach ?? 0.37) * (0.8 + rand() * 0.3), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.92, rb = r * (0.3 + rand() * 0.16);
    g.strokeStyle = enc(0.4, 0.3, 1); g.lineWidth = Math.max(1, r * 0.07); g.beginPath(); g.moveTo(x, y); g.lineTo(w / 2 + (x - w / 2) * 0.55, h / 2 + (y - h / 2) * 0.55); g.stroke();
    g.fillStyle = enc(0.5 + rand() * 0.1, 0.02); g.beginPath(); g.ellipse(x, y, rb, rb * 1.25, a + 1.57, 0, TAU); g.fill(); g.fillStyle = enc(0.62, 0.3, 0, 0.5); g.beginPath(); g.ellipse(x - rb * 0.2, y - rb * 0.25, rb * 0.4, rb * 0.55, a + 1.57, 0, TAU); g.fill(); }
  for (const f of list) flowerTop(g, rand, f.x, f.y, r * f.k * (low ? 1.2 : 1), { n: 5, notch: o.notch !== false, lum: ((o.back ?? 0.33) + (0.55 - (o.back ?? 0.33)) * Math.pow(f.depth, 0.8)) * (o.lum ?? 1), squash: 0.72 + 0.28 * rand(), mid: 0.2, dots: low ? 0 : 8 });
}
// a flat head of many tiny flowers packed edge to edge: a shaded layer below, a lit layer on top, each floret five round
// rays and a pale middle
function corymbPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), lobes = [{ x: w / 2, y: h / 2, r: S * 0.27 }], a0 = rand() * TAU;
  for (let i = 0; i < 7; i++) { const a = a0 + i / 7 * TAU + (rand() - 0.5) * 0.5, d = S * (0.24 + rand() * 0.07); lobes.push({ x: w / 2 + Math.cos(a) * d, y: h / 2 + Math.sin(a) * d, r: S * (0.13 + rand() * 0.05) }); }
  const inside = (x, y, shrink) => lobes.some((l) => Math.hypot(x - l.x, y - l.y) < l.r - shrink);
  for (const [layer, n, rr, lum] of [[0, 150, 0.036, 0.32], [1, 190, 0.04, 0.52]]) {
    const pts = [];
    for (let i = 0, tries = 0; i < n && tries < 6000; tries++) { const x = rand() * w, y = rand() * h, r = S * rr * (0.85 + rand() * 0.3); if (!inside(x, y, r * 1.1) || pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < r * (layer ? 1.55 : 1.2))) continue; pts.push([x, y, r]); i++; }
    for (const [x, y, r] of pts) flowerTop(g, rand, x, y, r * (low ? 1.3 : 1), { n: 5, wide: 1.25, lum: lum * (0.92 + rand() * 0.16), mid: 0.34, dots: 0, squash: 1 });
  }
}
// a round leaf on its stalk, drawn round the point where the stalk joins: a heart (a cleft at the stalk, a point at the
// far end) or a kidney (wider than long, no point); a scalloped edge, veins fanning from the stalk, lighter toward the rim
function roundLeafPaint(g, rand, w, h, low, o = {}) {
  const cx = w / 2, cy = h * (o.cy ?? 0.5), R = w * (o.R ?? 0.44), N = 64, lum = o.lum ?? 0.56, yel = o.yel ?? 0.45;
  const rad = (th) => { const d = Math.abs(((th + Math.PI) % TAU + TAU) % TAU - Math.PI);          // (d: how far round from the stalk, 0..pi)
    return R * (0.14 + 0.86 * Math.pow(Math.sin(Math.min(Math.PI / 2, d * (o.cleft ?? 0.9))), 0.7)) * (1 + (o.tip ?? 0) * Math.exp(-Math.pow((Math.PI - d) / 0.42, 2))) * (1 + (o.scallop ?? 0.03) * Math.cos(th * (o.teeth ?? 26))); };
  g.strokeStyle = enc(lum * 0.9, 0.6); g.lineWidth = w * 0.026; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.quadraticCurveTo(w * 0.47, (h + cy) / 2, cx, cy + R * 0.3); g.stroke();
  const path = () => { g.beginPath(); for (let i = 0; i <= N; i++) { const th = i / N * TAU, r = rad(th), x = cx + Math.sin(th) * r * (o.wide ?? 1), y = cy + R * 0.3 - (Math.cos(th) * r - R * 0.0) * -1; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
  // (th = 0 points down the stalk: the cleft; th = pi is the far tip, up the picture)
  g.save(); path(); g.clip();
  const grad = g.createRadialGradient(cx, cy + R * 0.3, R * 0.05, cx, cy - R * 0.1, R * 1.25); grad.addColorStop(0, enc(lum * 0.74, yel * 0.7)); grad.addColorStop(0.55, enc(lum, yel)); grad.addColorStop(1, enc(lum * 1.16, Math.min(1, yel + 0.2))); g.fillStyle = grad; g.fillRect(0, 0, w, h);
  if (!low) {
    for (let i = 0; i < 5; i++) { g.fillStyle = enc(lum * (rand() < 0.5 ? 1.18 : 0.82), clamp01(yel + (rand() - 0.5) * 0.4), 0, 0.28); g.beginPath(); g.ellipse(cx + (rand() - 0.5) * R * 1.4, cy + (rand() - 0.6) * R * 1.2, R * (0.16 + rand() * 0.2), R * 0.14, rand() * 3, 0, TAU); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const th = Math.PI + (i - 4) / 4 * 2.2, r = rad(th) * 0.92, ex = cx + Math.sin(th) * r * (o.wide ?? 1), ey = cy + R * 0.3 + Math.cos(th) * r; g.strokeStyle = enc(lum * 1.3, Math.min(1, yel + 0.25), 0, 0.7); g.lineWidth = Math.max(1, w * (i === 4 ? 0.012 : 0.008)); g.beginPath(); g.moveTo(cx, cy + R * 0.3); g.quadraticCurveTo((cx + ex) / 2 + (ex - cx) * 0.12, (cy + R * 0.3 + ey) / 2, ex, ey); g.stroke(); }
    if (o.gloss) { const gl = g.createRadialGradient(cx - R * 0.25, cy - R * 0.25, 0, cx - R * 0.25, cy - R * 0.25, R * 0.55); gl.addColorStop(0, enc(Math.min(1, lum * 1.75), yel * 0.6, 0, o.gloss)); gl.addColorStop(1, enc(lum * 1.4, yel, 0, 0)); g.fillStyle = gl; g.fillRect(0, 0, w, h); }
    g.strokeStyle = enc(lum * 0.78, yel, 0, 0.55); g.lineWidth = Math.max(1.5, w * 0.014); path(); g.stroke();
  }
  g.restore();
}
// a hand of fingers spread from the top of a stalk (lupine)
function palmatePaint(g, rand, w, h, low) {
  const hx = w / 2, hy = h * 0.56, n = 9;
  g.strokeStyle = enc(0.5, 0.6); g.lineWidth = w * 0.022; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.quadraticCurveTo(w * 0.53, h * 0.8, hx, hy); g.stroke();
  const order = []; for (let i = 0; i < n; i++) order.push(i); order.sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
  for (const i of order) { const a = -Math.PI / 2 + (i - (n - 1) / 2) / ((n - 1) / 2) * 2.35 + (rand() - 0.5) * 0.08, len = w * (0.4 + 0.07 * Math.cos((i - (n - 1) / 2) / ((n - 1) / 2) * 1.5)) * (0.92 + rand() * 0.12);
    drawLeaf(g, rand, hx, hy, a, len, len * 0.27, 'oblance', 0.5 + rand() * 0.14, 0.35 + rand() * 0.3, low); }
  g.fillStyle = enc(0.62, 0.7); g.beginPath(); g.arc(hx, hy, w * 0.022, 0, TAU); g.fill();
}
// three leaflets on a forked stalk, each of three rounded lobes (columbine)
function trefoilPaint(g, rand, w, h, low) {
  const fx = w / 2, fy = h * 0.6;
  g.strokeStyle = enc(0.5, 0.5); g.lineWidth = w * 0.018; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.lineTo(fx, fy); g.stroke();
  for (const da of [-1.05, 1.05, 0]) { const a = -Math.PI / 2 + da, sl = w * (da ? 0.13 : 0.17), bx = fx + Math.cos(a) * sl, by = fy + Math.sin(a) * sl;
    g.strokeStyle = enc(0.5, 0.5); g.lineWidth = w * 0.014; g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx, by); g.stroke();
    for (const db of [-0.75, 0.75, 0]) { const len = w * (db ? 0.2 : 0.235) * (0.94 + rand() * 0.12); drawLeaf(g, rand, bx, by, a + db, len, len * 0.92, 'round', 0.52 + rand() * 0.12, 0.3 + rand() * 0.25, low); } }
}
// a feather of narrow toothed leaflets in pairs up a rib (marigold)
function pinnatePaint(g, rand, w, h, low) {
  const x = w / 2, y0 = h * 0.99, y1 = h * 0.1, pairs = 8;
  g.strokeStyle = enc(0.5, 0.55); g.lineWidth = w * 0.02; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1 + h * 0.1); g.stroke();
  for (let i = 0; i < pairs; i++) { const t = (i + 0.9) / (pairs + 0.6), y = y0 + (y1 - y0) * t, len = w * 0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.72)), 0.7);
    for (const sd of [-1, 1]) drawLeaf(g, rand, x, y, -Math.PI / 2 + sd * (1.02 - 0.3 * t) + (rand() - 0.5) * 0.12, len * (0.92 + rand() * 0.14), len * 0.42, 'tooth', 0.5 + rand() * 0.14, 0.35 + rand() * 0.3, low); }
  drawLeaf(g, rand, x, y1 + h * 0.18, -Math.PI / 2, h * 0.2, w * 0.22, 'tooth', 0.58, 0.5, low);
}
// rose leaves: a spray of compound leaves, each of five or seven toothed oval leaflets, dark and a little glossy
function roseLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h / 2, sprays = 10, a0 = rand() * TAU;
  twig(g, bez([cx - w * 0.3, cy + h * 0.32], [cx, cy], [cx + w * 0.28, cy - h * 0.3]), 4, 2, 0.4);
  for (let k = 0; k < sprays; k++) { const a = a0 + k / sprays * TAU + (rand() - 0.5) * 0.6, d = w * (0.02 + rand() * 0.1), bx = cx + Math.cos(a) * d, by = cy + Math.sin(a) * d, L = w * (0.3 + rand() * 0.07), n = rand() < 0.5 ? 2 : 3, lum = 0.4 + rand() * 0.24, yel = 0.25 + rand() * 0.4;
    const ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L; if (ex < 8 || ex > w - 8 || ey < 8 || ey > h - 8) continue;
    g.strokeStyle = enc(lum * 0.9, 0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * L * 0.7, by + Math.sin(a) * L * 0.7); g.stroke();
    for (let i = 0; i < n; i++) { const t = 0.24 + 0.46 * (i + 0.5) / n, px = bx + Math.cos(a) * L * t, py = by + Math.sin(a) * L * t, ll = L * 0.46; for (const sd of [-1, 1]) drawLeaf(g, rand, px, py, a + sd * 1.0, ll, ll * 0.66, 'tooth', lum * (0.92 + rand() * 0.16), yel, low); }
    drawLeaf(g, rand, bx + Math.cos(a) * L * 0.66, by + Math.sin(a) * L * 0.66, a, L * 0.5, L * 0.33, 'tooth', lum * 1.06, yel + 0.1, low);
  }
}
// one narrow leaf filling its cell from the bottom edge up: a strap, a lance, a spiny thistle leaf
function longLeafPaint(g, rand, w, h, low, o) {
  const lum = o.lum ?? 0.55, yel = o.yel ?? 0.4, len = h * 0.975, wid = w * (o.wide ?? 0.84);
  drawLeaf(g, rand, w / 2, h * 0.99, -Math.PI / 2, len, wid, o.shape, lum, yel, low);
  if (low) return;
  g.save(); g.translate(w / 2, h * 0.99); g.rotate(-Math.PI / 2);
  if (o.line) { leafPath(g, len, wid, o.shape); g.save(); g.clip(); g.strokeStyle = enc(lum * 1.35, yel * 0.6, 0, 0.6); g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(len * 0.02, 0); g.lineTo(len * 0.95, 0); g.stroke();
    for (let i = 0; i < 6; i++) { const y = (i / 5 - 0.5) * wid * 0.8; g.strokeStyle = enc(lum * 0.86, yel, 0, 0.28); g.lineWidth = 1.2; g.beginPath(); g.moveTo(len * 0.04, y); g.lineTo(len * 0.9, y * 0.9); g.stroke(); } g.restore(); }
  if (o.spines) { g.lineCap = 'round'; for (let k = 0; k < 7; k++) { const s = (k + 0.5) / 6.5; if (s > 0.99) break; for (const sd of [-1, 1]) { const hw = leafHalf('thistle', s) * wid * 0.5; g.strokeStyle = enc(0.85, 1, 0, 0.95); g.lineWidth = 1.6; g.beginPath(); g.moveTo(s * len, sd * hw * 0.86); g.lineTo(s * len + len * 0.012, sd * (hw + w * 0.07)); g.stroke(); } }
    g.strokeStyle = enc(0.85, 1, 0, 0.95); g.lineWidth = 1.6; g.beginPath(); g.moveTo(len * 0.985, 0); g.lineTo(len * 1.02, 0); g.stroke(); }
  g.restore();
}
// A seedling's first leaves, one to a column (SPROUT_SHAPES, left to right), each from its stalk at the bottom edge, so a
// young tree or shrub carries single leaves of its own shape before it has twigs for clumps of them (FLORA GROW)
function sproutsPaint(g, rand, w, h, low) {
  const n = SPROUT_SHAPES.length, cw = w / n;
  SPROUT_SHAPES.forEach((shape, i) => {
    const x = cw * (i + 0.5), stalk = h * (shape === 'round' ? 0.2 : 0.1), len = h * 0.97 - stalk, wid = cw * ({ oak: 0.78, oval: 0.72, delta: 0.86, round: 0.9, narrow: 0.4, tooth: 0.66 }[shape]);
    g.strokeStyle = enc(0.46, 0.5); g.lineWidth = cw * 0.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h * 0.995); g.lineTo(x, h * 0.99 - stalk); g.stroke();
    drawLeaf(g, rand, x, h * 0.99 - stalk * 0.9, -Math.PI / 2, len, wid, shape, 0.46, 0.34, low);
  });
}
// a leaf cut into fine threads: a rib, short side ribs in pairs, hairs off each (yarrow)
function featherPaint(g, rand, w, h, low) {
  const x = w / 2, y0 = h * 0.99, y1 = h * 0.03, n = low ? 12 : 22; g.lineCap = 'round';
  g.strokeStyle = enc(0.5, 0.5); g.lineWidth = low ? 4 : 2.6; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
  for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 0.5), y = y0 + (y1 - y0) * t, len = w * 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.6);
    for (const sd of [-1, 1]) { const a = -Math.PI / 2 + sd * (1.15 - 0.35 * t), ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, lum = 0.46 + rand() * 0.2, yel = 0.3 + rand() * 0.4;
      g.strokeStyle = enc(lum, yel); g.lineWidth = low ? 4 : 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      if (!low) for (let k = 1; k <= 4; k++) { const q = k / 4.6, px = x + (ex - x) * q, py = y + (ey - y) * q, hl = len * 0.3 * (1 - q * 0.5); for (const s2 of [-1, 1]) { g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + s2 * 0.9) * hl, py + Math.sin(a + s2 * 0.9) * hl); g.stroke(); } } } }
}
// the Flower class's second sheet, eight to the cell (four across, two down): a ruffled petal, a spoon petal, a lip with
// honey lines, a pea flower's banner; a three-fingered bract, a plain tepal, a green-marked inner petal, spiny scales
function petals2Paint(g, rand, w, h) {
  const cw = w / 4, ch = h / 2;
  const cell = (i, j, o) => {
    const x0 = i * cw, y0 = j * ch, cx = x0 + cw / 2, foot = y0 + ch * 0.95, top = y0 + ch * 0.06, L = foot - top, hw = cw * o.half;
    const edge = (t) => hw * o.edge(t);
    const path = () => { g.beginPath(); g.moveTo(cx, foot); for (let k = 1; k <= 30; k++) { const t = k / 30; g.lineTo(cx - edge(t), foot - L * t * (o.top ? o.top(-1, t) : 1)); } for (let k = 30; k >= 1; k--) { const t = k / 30; g.lineTo(cx + edge(t), foot - L * t * (o.top ? o.top(1, t) : 1)); } g.closePath(); };
    g.save(); path(); g.clip();
    const st = o.stops || [[0, 0.33, 0], [0.35, 0.5, 0.45], [1, 0.59, 1]], grad = g.createLinearGradient(0, foot, 0, top); for (const [at, lum, yel, third] of st) grad.addColorStop(at, enc(lum, yel, third || 0)); g.fillStyle = grad; g.fillRect(x0, y0, cw, ch);
    g.lineCap = 'round';
    for (let k = 0; k < 13; k++) { const a = (k / 12 - 0.5) * (o.fan ?? 1.0), len = L * (0.55 + rand() * 0.4); g.strokeStyle = enc(0.44 + rand() * 0.12, 0.5 + rand() * 0.3, 0, o.veins ?? 0.45); g.lineWidth = 1.1; g.beginPath(); g.moveTo(cx, foot); g.quadraticCurveTo(cx + Math.sin(a) * len * 0.3, foot - len * 0.5, cx + Math.sin(a) * len * 0.9, foot - len); g.stroke(); }
    if (o.over) o.over(cx, foot, top, L, hw);
    g.restore();
  };
  const round = (p) => (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.84)), p);
  // a ruffled petal: broad, its outer edge in waves, a deep heart (marigold, carnation)
  cell(0, 0, { half: 0.46, edge: (t) => Math.min(1, 0.2 + t * 1.5) * (t > 0.93 ? 1 - (t - 0.93) * 9 : 1), top: (sd, t) => 1 - 0.1 * (0.5 + 0.5 * Math.sin(t * 2.2 + sd * 1.3 + 0.4)) * smooth(0.55, 1, t),
    stops: [[0, 0.3, 0], [0.4, 0.52, 0.4], [0.82, 0.62, 0.85], [1, 0.68, 1]], fan: 1.3,
    over: (cx, foot, top, L, hw) => { for (let k = 0; k < 7; k++) { const x = cx + (k / 6 - 0.5) * hw * 1.8; g.fillStyle = enc(0.5, 0.6, 0, 0.5); g.beginPath(); g.ellipse(x, top + L * 0.07, hw * 0.1, L * 0.09, 0, 0, TAU); g.fill(); g.fillStyle = enc(0.74, 1, 0, 0.45); g.beginPath(); g.ellipse(x + hw * 0.14, top + L * 0.1, hw * 0.08, L * 0.08, 0, 0, TAU); g.fill(); } } });
  // a spoon petal: broad and rounded, its foot colour running up the middle in a flush (magnolia)
  cell(1, 0, { half: 0.44, edge: round(0.42), stops: [[0, 0.4, 0], [0.3, 0.52, 0.25], [0.7, 0.62, 0.8], [1, 0.66, 1]], fan: 0.8, veins: 0.3,
    over: (cx, foot, top, L, hw) => { const gr = g.createLinearGradient(0, foot, 0, top); gr.addColorStop(0, enc(0.44, 0, 0, 0.95)); gr.addColorStop(0.75, enc(0.56, 0.3, 0, 0)); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, foot - L * 0.3, hw * 0.5, L * 0.5, 0, 0, TAU); g.fill(); } });
  // a lip: a broad lower petal, a pale throat at its foot with dark honey lines fanning out (violet, pansy)
  cell(2, 0, { half: 0.44, edge: round(0.5), stops: [[0, 0.6, 0.5, 1], [0.16, 0.6, 0.6, 1], [0.36, 0.48, 0.85, 0], [1, 0.56, 1, 0]], veins: 0.2,
    over: (cx, foot, top, L, hw) => { for (let k = 0; k < 7; k++) { const a = (k / 6 - 0.5) * 1.0, len = L * (0.42 + 0.16 * Math.cos(a * 2)); g.strokeStyle = enc(0.14, 1, 0, 0.9); g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.sin(a) * L * 0.12, foot - L * 0.14); g.lineTo(cx + Math.sin(a) * len, foot - len); g.stroke(); } } });
  // a five-petal flower from above, a rose from above, a pompom from above: one card of these is a whole head when it is small on the screen
  flowerTop(g, rand, cw * 3.5, ch * 0.5, cw * 0.46, { n: 5, notch: true, lum: 0.6, mid: 0.2, dots: 12, squash: 1 });
  roseTop(g, rand, cw * 0.5, ch * 1.5, cw * 0.47);
  for (let ring = 0; ring < 6; ring++) { const n = 22 - ring * 3, rr = cw * 0.46 * (1 - 0.16 * ring), a0 = rand() * TAU;          // the pompom: rings of crumpled, frilled petal ends, deep shade in the folds between them
    for (let i = 0; i < n; i++) { const a = a0 + (i + rand() * 0.4) / n * TAU, x = cw * 3.5 + Math.cos(a) * rr * 0.74, y = ch * 1.5 + Math.sin(a) * rr * 0.74, pr = rr * (ring === 5 ? 0.42 : 0.3) * (0.85 + rand() * 0.3), ph = rand() * TAU, k1 = 5 + Math.floor(rand() * 4);
      const frill = (sc, ox, oy) => { g.beginPath(); for (let q = 0; q <= 40; q++) { const th = q / 40 * TAU, r = pr * sc * (1 + 0.2 * Math.sin(k1 * th + ph) + 0.09 * Math.sin(13 * th + ph * 2)), px = Math.cos(th) * r * 1.1, py = Math.sin(th) * r * 0.8; g.lineTo(x + ox + px * Math.cos(a) - py * Math.sin(a), y + oy + px * Math.sin(a) + py * Math.cos(a)); } g.closePath(); };
      g.fillStyle = enc(0.26 + 0.03 * ring, 0.05); frill(1.12, 0, 0); g.fill();
      const gr = g.createRadialGradient(x, y, 0, x, y, pr); gr.addColorStop(0, enc(0.42 + 0.03 * ring, 0.3)); gr.addColorStop(0.7, enc(0.56 + rand() * 0.06, 0.85)); gr.addColorStop(1, enc(0.64 + rand() * 0.06, 1)); g.fillStyle = gr; frill(1, Math.cos(a) * pr * 0.14, Math.sin(a) * pr * 0.14); g.fill();
      g.strokeStyle = enc(0.32, 0.15, 0, 0.6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - Math.sin(a) * pr * 0.5, y + Math.cos(a) * pr * 0.5); g.quadraticCurveTo(x + Math.cos(a) * pr * 0.3, y + Math.sin(a) * pr * 0.3, x + Math.sin(a) * pr * 0.45, y - Math.cos(a) * pr * 0.45); g.stroke(); } }
  // a plain tepal: broad, pointed, softly shaded (yucca, snowdrop's outer petals)
  cell(1, 1, { half: 0.4, edge: (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)), 0.62), stops: [[0, 0.46, 0], [0.5, 0.6, 0.6], [1, 0.66, 1]], veins: 0.22 });
  // an inner petal: short, notched, with a green mark near its tip (snowdrop)
  cell(2, 1, { half: 0.36, edge: (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.6)), 0.5), top: (sd, t) => 1 - 0.07 * smooth(0.8, 1, t) * (1 - Math.abs(sd) * 0), stops: [[0, 0.56, 0.8], [1, 0.64, 1]], veins: 0.15,
    over: (cx, foot, top, L, hw) => { g.strokeStyle = enc(0.5, 0.2, 1); g.lineWidth = L * 0.11; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - hw * 0.62, top + L * 0.3); g.quadraticCurveTo(cx, top + L * 0.02, cx + hw * 0.62, top + L * 0.3); g.stroke(); } });
}
// WHOLE HEADS FROM THE SIDE, for crossed cards: six to the cell, each 1/6 of its width and standing on the middle of its
// bottom edge. Petals in the two petal colours (green: toward the tip colour), green parts in the third colour.
function headsPaint(g, rand, w, h, low) {
  const cw = w / 7, G = (lum, a = 1) => enc(lum, 0.3, 1, a); g.lineCap = 'round';
  const inCell = (i, y0, y1, fn) => { g.save(); g.beginPath(); g.rect(i * cw + 1, y0 + 1, cw - 2, y1 - y0 - 2); g.clip(); g.translate(i * cw, y0); fn(cw, y1 - y0); g.restore(); };
  // 0: a thistle: a round bulb of spiny green scales, and on it a brush of fine purple threads, wider than it is tall
  inCell(0, 0, h, (W, H) => { const cx = W / 2, by = H * 0.7, rx = W * 0.27, ry = H * 0.17;
    g.strokeStyle = G(0.4); g.lineWidth = W * 0.07; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, by); g.stroke();
    { const gr = g.createLinearGradient(0, by - ry, 0, by - ry - H * 0.36); gr.addColorStop(0, enc(0.3, 0.1)); gr.addColorStop(1, enc(0.5, 0.7)); g.fillStyle = gr; g.beginPath(); g.moveTo(cx - rx * 0.7, by - ry * 0.6); g.bezierCurveTo(cx - W * 0.52, by - ry - H * 0.2, cx - W * 0.4, by - ry - H * 0.36, cx, by - ry - H * 0.36); g.bezierCurveTo(cx + W * 0.4, by - ry - H * 0.36, cx + W * 0.52, by - ry - H * 0.2, cx + rx * 0.7, by - ry * 0.6); g.closePath(); g.fill(); }
    for (let k = 0; k < 260; k++) { const a = -Math.PI / 2 + (rand() - 0.5) * 2.5, len = H * (0.3 + rand() * 0.14) * (1 - 0.3 * Math.abs(a + Math.PI / 2) / 1.25), x0 = cx + (rand() - 0.5) * rx * 1.3, y0 = by - ry * 0.7, q = rand();
      g.strokeStyle = enc(0.34 + 0.34 * q, 0.25 + 0.75 * q); g.lineWidth = 1.3 + rand() * 1.2; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.cos(a) * len * 0.35, y0 - len * 0.5, x0 + Math.cos(a) * len * 0.95, y0 + Math.sin(a) * len); g.stroke(); }
    for (let k = 0; k < 40; k++) { const a = -Math.PI / 2 + (rand() - 0.5) * 2.3, len = H * 0.4 * (1 - 0.25 * Math.abs(a + Math.PI / 2) / 1.2), x0 = cx + (rand() - 0.5) * rx, y0 = by - ry * 0.7; g.fillStyle = enc(0.7 + rand() * 0.1, 1); g.beginPath(); g.arc(x0 + Math.cos(a) * len * 0.95, y0 + Math.sin(a) * len, 1.3, 0, TAU); g.fill(); }
    for (let row = 0; row < 7; row++) for (let k = 0; k < 9; k++) { const v = row / 6, u = (k + (row % 2) * 0.5) / 8.5 * 2 - 1, wid = Math.sqrt(Math.max(0, 1 - Math.pow(v * 2 - 1.05, 2) * 0.9)); if (Math.abs(u) > 1.02) continue;
      const x = cx + u * rx * wid, y = by + ry * (1 - v * 2) * 0.95, s = W * 0.075, out = u * 0.9, lum = (0.34 + rand() * 0.2) * (1 - 0.35 * Math.abs(u));
      g.fillStyle = G(lum); g.beginPath(); g.moveTo(x - s, y + s * 0.3); g.lineTo(x + out * s * 1.6, y - s * 1.5); g.lineTo(x + s, y + s * 0.3); g.closePath(); g.fill();
      g.strokeStyle = enc(0.78, 1, 1); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + out * s * 1.2, y - s * 1.1); g.lineTo(x + out * s * 2.6, y - s * 2.3); g.stroke(); }
    g.fillStyle = G(0.3, 0.5); g.beginPath(); g.ellipse(cx, by + ry * 0.2, rx * 0.9, ry * 0.75, 0, 0, TAU); g.fill();
    for (let k = 0; k < 26; k++) { const u = rand() * 2 - 1, v = rand(), x = cx + u * rx * 0.8, y = by + ry * (0.8 - v * 1.5), s = W * 0.06; g.fillStyle = G(0.4 + rand() * 0.22); g.beginPath(); g.moveTo(x - s, y + s * 0.4); g.lineTo(x + u * s, y - s * 1.3); g.lineTo(x + s, y + s * 0.4); g.closePath(); g.fill(); } });
  // 1: a lupine spike: pea flowers in rings up the stem, open and broad below, tight buds to a point above
  inCell(1, 0, h, (W, H) => { const cx = W / 2;
    g.strokeStyle = G(0.42); g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, H * 0.03); g.stroke();
    const rows = 20; for (let r = 0; r < rows; r++) { const t = r / (rows - 1), y = H * (0.955 - 0.92 * t), half = W * 0.43 * Math.pow(1 - t, 0.62) + W * 0.03, per = Math.max(2, Math.round(7 * (1 - t * 0.7))), s = W * 0.1 * (1 - 0.55 * t), bud = t > 0.8;
      for (let k = 0; k < per; k++) { const u = per > 1 ? (k + (r % 2) * 0.5) / per * 2 - 1 + (rand() - 0.5) * 0.15 : 0, x = cx + clamp01(Math.abs(u)) * Math.sign(u) * half * 0.85, yy = y + (rand() - 0.5) * s * 0.6 - Math.abs(u) * s * 0.3, edge = Math.abs(u), lum = (0.44 + rand() * 0.16) * (1 - 0.22 * (1 - edge));
        if (bud) { g.fillStyle = enc(lum * 0.8, 0.55); g.beginPath(); g.ellipse(x, yy, s * 0.75, s * 0.95, u * 0.5, 0, TAU); g.fill(); g.fillStyle = enc(lum * 1.1, 0.2, 0, 0.85); g.beginPath(); g.ellipse(x, yy - s * 0.25, s * 0.5, s * 0.55, u * 0.5, 0, TAU); g.fill(); continue; }          // (the tip: a tight cone of pale buds, not green beads)
        g.fillStyle = enc(lum * 0.72, 1); g.beginPath(); g.ellipse(x + u * s * 0.5, yy + s * 0.5, s * 0.95, s * 0.62, u * 0.7, 0, TAU); g.fill();          // the keel and wings, lower and deeper
        g.fillStyle = enc(lum, 0.95); g.beginPath(); g.ellipse(x, yy - s * 0.25, s * 0.82, s * 0.86, 0, 0, TAU); g.fill();                      // the banner, standing up behind
        if (t > 0.3 + 0.35 * rand()) { g.fillStyle = enc(0.66, 0.0, 0, 0.9); g.beginPath(); g.ellipse(x + u * s * 0.12, yy - s * 0.45, s * 0.46, s * 0.3, 0, 0, TAU); g.fill(); } } } });  // its pale patch: the top of the banner, on the upper flowers only (the lower ones are all colour)
  // 2: an Indian paintbrush: one tight brush of pointed bracts, green at the foot, the colour at the tips, all angled up
  inCell(2, 0, h, (W, H) => { const cx = W / 2;
    g.strokeStyle = G(0.4); g.lineWidth = W * 0.06; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, H * 0.3); g.stroke();
    const n = 34, list = []; for (let k = 0; k < n; k++) list.push({ t: k / (n - 1), z: rand() }); list.sort((a, b) => a.z - b.z);
    for (const b of list) { const y0 = H * (0.97 - 0.62 * b.t), a = (rand() - 0.5) * (1.5 - 0.7 * b.t), len = H * (0.26 + 0.14 * rand()) * (0.75 + 0.4 * b.t), ex = cx + Math.sin(a) * len * 0.75, ey = y0 - Math.cos(a) * len, mx = cx + Math.sin(a) * len * 0.5, my = y0 - len * 0.35, lum = 0.34 + 0.22 * b.z;
      const pts = bez([cx, y0], [mx, my], [ex, ey], 9), green = Math.max(0, 0.56 - b.t * 0.8);
      g.fillStyle = enc(lum * 0.7, 0.2); ribbon(g, pts, (t) => W * 0.085 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.6) + 1);
      g.fillStyle = enc(lum, 0.55 + 0.45 * b.z); ribbon(g, pts, (t) => W * 0.07 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.6));
      if (green > 0.05) { g.fillStyle = G(0.42 + 0.1 * b.z, 0.95); ribbon(g, pts.slice(0, 2 + Math.round(green * 5)), (t) => W * 0.07 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.4)), 0.6)); }
      for (const sd of [-1, 1]) { g.fillStyle = enc(lum * 1.05, 1); ribbon(g, bez(pts[5], [pts[7][0] + sd * W * 0.06, pts[7][1]], [ex + sd * W * 0.1, ey + len * 0.08], 5), (t) => W * 0.03 * (1 - 0.7 * t)); } } });
  // 3: a column of yucca bells: fat globes hanging close, each shaded round, buds at the top
  inCell(3, 0, h, (W, H) => { const cx = W / 2;
    g.strokeStyle = G(0.46); g.lineWidth = W * 0.07; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, H * 0.02); g.stroke();
    const list = []; for (let r = 0; r < 12; r++) { const t = r / 11, per = t > 0.7 ? 2 : 3; for (let k = 0; k < per; k++) { if (t < 0.85 && rand() < 0.22) continue; list.push({ t, u: (k + (r % 2) * 0.5 + rand() * 0.3) / per * 2 - 1.15, z: rand() }); } } list.sort((a, b) => Math.abs(b.u) - Math.abs(a.u) + (a.z - b.z) * 0.3);          // (some gaps between the bells)
    for (const b of list) { const s = W * 0.17 * (1 - 0.6 * Math.pow(b.t, 1.4)), x = cx + b.u * W * 0.32 * (1 - 0.62 * b.t), y = H * (0.9 - 0.84 * b.t) + (rand() - 0.5) * 4;          // (the spike tapers to small buds at its tip)
      g.strokeStyle = G(0.44); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, y - s * 1.3); g.lineTo(x, y - s * 0.9); g.stroke();
      g.fillStyle = enc(0.3, 0.1); g.beginPath(); g.ellipse(x, y + s * 0.08, s * 0.82, s * 1.12, 0, 0, TAU); g.fill();
      const gr = g.createRadialGradient(x - s * 0.25, y - s * 0.3, s * 0.1, x, y, s * 1.1); gr.addColorStop(0, enc(0.6, 1)); gr.addColorStop(0.6, enc(0.48, 0.7)); gr.addColorStop(1, enc(0.3, 0.1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x, y - s); g.bezierCurveTo(x + s * 1.0, y - s * 0.9, x + s * 0.95, y + s * 0.6, x, y + s * 1.12); g.bezierCurveTo(x - s * 0.95, y + s * 0.6, x - s * 1.0, y - s * 0.9, x, y - s); g.fill();
      g.strokeStyle = enc(0.3, 0.2, 0, 0.3); g.lineWidth = 1.2; for (const q of [-0.4, 0.38]) { g.beginPath(); g.moveTo(x + q * s * 0.3, y - s * 0.9); g.quadraticCurveTo(x + q * s * 1.6, y, x + q * s * 0.2, y + s * 1.05); g.stroke(); } } });
  // 4, top half: a flat-topped head from the side: packed florets over a fan of forked stalks
  inCell(4, 0, h / 2, (W, H) => { const cx = W / 2;
    for (let k = 0; k < 9; k++) { const u = k / 8 * 2 - 1, x = cx + u * W * 0.4, y = H * (0.3 + 0.07 * u * u); g.strokeStyle = G(0.42 + rand() * 0.1); g.lineWidth = 2; g.beginPath(); g.moveTo(cx, H); g.quadraticCurveTo(cx + u * W * 0.1, H * 0.62, x, y); g.stroke(); }
    for (const [n, lum, y0] of [[70, 0.36, 0.3], [90, 0.58, 0.22]]) for (let k = 0; k < n; k++) { const u = rand() * 2 - 1, x = cx + u * W * 0.44, y = H * (y0 + 0.1 * u * u + (rand() - 0.5) * 0.14), r = W * 0.05; flowerTop(g, rand, x, y, r, { n: 5, wide: 1.25, lum: lum * (0.9 + rand() * 0.2), mid: 0.34, dots: 0, squash: 0.62 }); } });
  // 4, bottom half: a hanging bell from the side under its green cap, on the hooked end of its stalk
  inCell(4, h / 2, h, (W, H) => { const cx = W / 2;
    g.strokeStyle = G(0.46); g.lineWidth = 3; g.beginPath(); g.moveTo(cx - W * 0.34, H * 0.4); g.quadraticCurveTo(cx - W * 0.3, H * 0.02, cx, H * 0.1); g.stroke();
    g.fillStyle = G(0.5); g.beginPath(); g.ellipse(cx, H * 0.16, W * 0.09, H * 0.085, 0, 0, TAU); g.fill();
    for (const [dx, lum] of [[0, 0.5], [-0.24, 0.62], [0.24, 0.58]]) { const gr = g.createLinearGradient(0, H * 0.2, 0, H * 0.95); gr.addColorStop(0, enc(lum * 0.86, 0.5)); gr.addColorStop(1, enc(lum * 1.06, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx, H * 0.22); g.bezierCurveTo(cx + dx * W * 2.2 + W * 0.2, H * 0.4, cx + dx * W * 1.5 + W * 0.17, H * 0.8, cx + dx * W * 0.9, H * 0.95); g.bezierCurveTo(cx + dx * W * 1.5 - W * 0.17, H * 0.8, cx + dx * W * 2.2 - W * 0.2, H * 0.4, cx, H * 0.22); g.fill(); }
    g.strokeStyle = G(0.5); g.lineWidth = 3; g.beginPath(); g.moveTo(cx - W * 0.06, H * 0.7); g.lineTo(cx, H * 0.66); g.lineTo(cx + W * 0.06, H * 0.7); g.stroke(); });
  // 5, top half: a ball head: small flowers all over a globe
  inCell(5, 0, h / 2, (W, H) => { const cx = W / 2, cy = H * 0.46, R = W * 0.4;
    g.strokeStyle = G(0.44); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, cy); g.stroke();
    for (const [n, lum] of [[60, 0.36], [70, 0.58]]) for (let k = 0; k < n; k++) { const a = rand() * TAU, d = Math.sqrt(rand()) * R; flowerTop(g, rand, cx + Math.cos(a) * d, cy + Math.sin(a) * d, W * 0.06, { n: 5, wide: 1.2, lum: lum * (0.9 + rand() * 0.2) * (1 - 0.25 * d / R), mid: 0.3, dots: 0, squash: 1 - 0.5 * d / R }); } });
  // (FLORA 6) painted last, with their own random numbers, so every picture above stays exactly as it was
  const r6 = mulberry32(6061);
  // 2 again: an Indian paintbrush as the photographs show it: bracts splayed out sideways (the low ones nearly flat out,
  // curling up at their forked tips), shade deep in the head between their feet, the colour only where the light is
  g.clearRect(2 * cw, 0, cw, h); inCell(2, 0, h, (W, H) => brushHead(g, r6, W, H, G));
  // 6, top half: a thistle's tuft alone, a shaving brush of fine threads, dark purple at their feet and deep inside
  inCell(6, 0, h / 2, (W, H) => thistleTuft(g, r6, W, H));
  // 6, bottom half: the spiny ball under it, rows of spined scales, darker underneath
  inCell(6, h / 2, h, (W, H) => thistleBall(g, r6, W, H, G));
}
// a paintbrush head from the side, drawn squeezed across (the card is wider than the cell): sx px across per unit
function brushHead(g, rand, W, H, G) {
  const sx = 0.52, Wv = W / sx, cx = Wv / 2; g.save(); g.scale(sx, 1); g.lineCap = 'round';
  g.strokeStyle = G(0.36); g.lineWidth = Wv * 0.035; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, H * 0.36); g.stroke();
  { const gr = g.createRadialGradient(cx, H * 0.66, 2, cx, H * 0.66, H * 0.3); gr.addColorStop(0, enc(0.1, 0.05, 0.2, 0.95)); gr.addColorStop(1, enc(0.16, 0.2, 0.1, 0)); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, H * 0.66, Wv * 0.2, H * 0.3, 0, 0, TAU); g.fill(); }          // (the shade down in the head)
  const n = 30, list = []; for (let k = 0; k < n; k++) list.push({ t: Math.pow(k / (n - 1), 0.9), z: rand(), sd: k % 2 ? 1 : -1 }); list.sort((a, b) => a.z - b.z);
  for (const b of list) {
    const y0 = H * (0.94 - 0.5 * b.t), front = b.z > 0.5, a = b.sd * ((front ? 0.55 : 1.0) * (1.5 - 1.1 * b.t) + (rand() - 0.5) * 0.35), len = H * (0.3 + 0.12 * rand()) * (1.1 - 0.4 * b.t);
    const dir = [Math.sin(a), -Math.cos(a)], up = [Math.sin(a * 0.5), -Math.cos(a * 0.5)], p0 = [cx + b.sd * Wv * 0.012, y0], p1 = [p0[0] + dir[0] * len * 0.6, p0[1] + dir[1] * len * 0.6], tip = [p1[0] + up[0] * len * 0.45, p1[1] + up[1] * len * 0.45];
    const pts = bez(p0, p1, tip, 10), lum = front ? 0.66 + 0.18 * b.z : 0.3 + 0.2 * b.z, dark = front ? 0.13 : 0.07, half = (t) => Wv * 0.022 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.75)), 0.5) + 0.6, green = b.t < 0.2 ? 0.5 : 0;
    const gr = g.createLinearGradient(p0[0], p0[1], tip[0], tip[1]); gr.addColorStop(0, enc(dark, 0.02, green)); gr.addColorStop(0.32, enc(lum * 0.68, 0.35, green * 0.3)); gr.addColorStop(1, enc(lum, 1));
    g.fillStyle = gr; ribbon(g, pts.slice(0, 9), half);
    for (const f of [-1, 0, 1]) { const q = pts[7], fa = a * 0.5 + f * 0.38, fl = len * (f ? 0.24 : 0.32) * (0.8 + rand() * 0.4), e = [q[0] + Math.sin(fa) * fl, q[1] - Math.cos(fa) * fl];          // its three fingers
      g.fillStyle = enc(lum * (f ? 0.92 : 1.04), 1); ribbon(g, bez(q, [(q[0] + e[0]) / 2 + f * Wv * 0.01, (q[1] + e[1]) / 2], e, 5), (t) => Wv * (f ? 0.009 : 0.012) * (1 - t) + 0.3); }          // (each finger tapering to a point)
  }
  for (let k = 0; k < 7; k++) { const x = cx + (rand() - 0.5) * Wv * 0.14, y = H * (0.4 + rand() * 0.18); g.strokeStyle = enc(0.42, 0.4, 0.9); g.lineWidth = Wv * 0.016; g.beginPath(); g.moveTo(x, y + H * 0.05); g.lineTo(x + (rand() - 0.5) * Wv * 0.04, y - H * 0.03); g.stroke(); }          // (the green-yellow flower beaks among the upper bracts)
  g.restore();
}
// a thistle's tuft from the side: hundreds of threads fanning up and out of a narrow neck at the bottom middle, in three
// layers from the back: the back ones and the feet of all of them in deep shade (the head's own base colour, dark), the
// lit tips the tip colour. Drawn squeezed across (the tuft is wider than tall; its card is a square cell stretched).
function thistleTuft(g, rand, W, H) {
  const sx = 0.8, Wv = W / sx, cx = Wv / 2, neck = Wv * 0.1; g.save(); g.scale(sx, 1); g.lineCap = 'round';
  g.fillStyle = enc(0.08, 0.0, 0, 0.9); g.beginPath(); g.ellipse(cx, H * 0.9, Wv * 0.16, H * 0.12, 0, 0, TAU); g.fill();          // (the dark heart where the threads leave the ball)
  for (const [layer, n] of [[0, 150], [1, 170], [2, 160]]) for (let k = 0; k < n; k++) {
    const a = (rand() + rand() - 1) * 1.45, u = (rand() - 0.5) * 2, x0 = cx + u * neck, y0 = H * 0.97, len = H * (0.58 + 0.3 * rand()) * (1 - 0.22 * Math.abs(a) / 1.45), dark = layer === 2 && rand() < 0.18;          // (dark: a strand from deep in the head, among the lit ones)
    const tx = x0 + Math.sin(a) * len, ty = y0 - Math.cos(a) * len, mx = x0 + Math.sin(a) * len * 0.35, my = y0 - len * 0.55;
    const tipL = [0.32, 0.5, 0.74][layer] * (0.85 + rand() * 0.3) * (dark ? 0.55 : 1), footL = [0.05, 0.08, 0.12][layer];
    const gr = g.createLinearGradient(x0, y0, tx, ty); gr.addColorStop(0, enc(footL, 0)); gr.addColorStop(0.45, enc(tipL * (dark ? 0.6 : 0.62), dark ? 0.15 : 0.45)); gr.addColorStop(1, enc(tipL, dark ? 0.5 : 1));
    g.strokeStyle = gr; g.lineWidth = 0.9 + rand() * 0.9; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, tx, ty); g.stroke();
    if (layer === 2 && !dark && rand() < 0.5) { g.fillStyle = enc(Math.min(0.85, tipL * 1.2), 1); g.beginPath(); g.arc(tx, ty, 0.9, 0, TAU); g.fill(); }          // (the pale tip of a floret)
  }
  g.restore();
}
// the spiny ball under a thistle's tuft: an egg of scales in rows, each scale ending in a stiff spine pointing out and up,
// the outline bristling; lit from above, darker round its sides and underneath. Its neck is at the top middle.
function thistleBall(g, rand, W, H, G) {
  const cx = W / 2, cy = H * 0.5, rx = W * 0.33, ry = H * 0.38; g.lineCap = 'round';
  g.strokeStyle = G(0.3); g.lineWidth = W * 0.07; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, cy + ry * 0.7); g.stroke();          // (its stalk, up into the ball)
  const wid = (v) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.88)), 0.9) * (1 - 0.3 * smooth(0.62, 1, v));          // (v 0 bottom .. 1 neck: round below, drawn in to a neck at the top)
  g.fillStyle = G(0.2); g.beginPath(); for (let i = 0; i <= 40; i++) { const v = i / 40; g.lineTo(cx + rx * wid(v), cy + ry - v * ry * 2); } for (let i = 40; i >= 0; i--) { const v = i / 40; g.lineTo(cx - rx * wid(v), cy + ry - v * ry * 2); } g.closePath(); g.fill();
  const rows = 9; for (let r = 0; r < rows; r++) { const v = (r + 0.5) / rows, per = 11; for (let k = 0; k < per; k++) {
    const u = ((k + (r % 2) * 0.5) / (per - 0.5)) * 2 - 1, wv = wid(v); if (wv < 0.05) continue;
    const x = cx + u * rx * wv + (rand() - 0.5) * W * 0.02, y = cy + ry - v * ry * 2 + (rand() - 0.5) * H * 0.025, s = W * 0.06 * (1 - 0.3 * v) * (0.85 + rand() * 0.3), out = u * 0.9, lum = (0.24 + rand() * 0.16) * (1 - 0.5 * u * u) * (0.55 + 0.5 * v);
    g.fillStyle = G(lum); g.beginPath(); g.moveTo(x - s, y + s * 0.5); g.lineTo(x + out * s * 0.9, y - s * 1.3); g.lineTo(x + s, y + s * 0.5); g.closePath(); g.fill();
    g.fillStyle = G(lum * 0.55, 0.7); g.beginPath(); g.moveTo(x - s * 0.9, y + s * 0.55); g.lineTo(x + s * 0.9, y + s * 0.55); g.lineTo(x, y + s * 0.15); g.closePath(); g.fill();          // (the shade under each scale's lip)
    if (Math.abs(u) > 0.45 || rand() < 0.55) { const sl = W * (0.09 + 0.07 * Math.abs(u)) * (0.8 + rand() * 0.4); g.strokeStyle = enc(0.7 + rand() * 0.14, 0.9, 1); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + out * s * 0.9, y - s * 1.3); g.lineTo(x + out * s * 0.9 + u * sl * 0.9, y - s * 1.3 - sl * (0.75 - 0.3 * Math.abs(u))); g.stroke(); } } }
  for (let k = 0; k < 14; k++) { const a = rand() * TAU, x = cx + Math.cos(a) * rx * 0.6, y = cy + Math.sin(a) * ry * 0.6; g.strokeStyle = enc(0.85, 0.3, 1, 0.22); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 3, x + 8 * Math.cos(a + 1), y + 6 * Math.sin(a + 1)); g.stroke(); }          // (faint cobweb hairs)
}
// ------------------------------------------------------------------ FLORA NEW 1: Mathwood's missing plants and the water plants
// (each from its photographs, reference/flora-new1/<plant>/, kept outside the repository)
// Feather grass (needle-and-thread, Mexican feather grass): a fountain of hair-fine blades, and over it a haze of long
// silky awns that arch out and hang, pale straw in the light (the third colour)
function featherTuftPaint(g, rand, w, h, low) {
  tuftPaint(g, rand, w, h, { blades: 260, lo: 0.3, hi: 0.7, fan: 0.6, width: 1.4, droop: 0.65, yel: [0.08, 0.45], dry: 0.22, thatchShare: 0.05, rootLight: 0.7, low });
  const k = w / 384, rootY = h * 0.99, n = low ? 28 : 90; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const sd = rand() < 0.72 ? 1 : -1, x0 = w / 2 + (rand() + rand() - 1) * w * 0.16, top = rootY - h * (0.45 + rand() * 0.47), a = sd * (0.05 + rand() * 0.6);
    const p0 = [x0 + Math.sin(a) * (rootY - top) * 0.4, top], len = h * (0.12 + rand() * 0.46),          /* (uneven, most blowing one way: FLORA NEW 1 critic) */ hang = 0.6 + rand() * 0.9;
    const p1 = [p0[0] + sd * len * 0.45, p0[1] - len * 0.35 * (1 - hang * 0.4)], p2 = [Math.max(6 * k, Math.min(w - 6 * k, p0[0] + sd * len * (0.6 + 0.3 * rand()))), Math.min(h - 4 * k, p0[1] + len * (hang - 0.5) * 0.8)];
    g.strokeStyle = enc(0.62 + rand() * 0.34, 0.6 + rand() * 0.4, 1, low ? 0.9 : 0.55 + rand() * 0.35); g.lineWidth = (low ? 2.2 : 0.9 + rand() * 0.7) * k;
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); g.stroke();
  }
}
// Bunchgrass (Idaho fescue, bluebunch wheatgrass): a dense round clump of fine blue-green blades, a few dry ones, and thin
// straight seed stalks standing above it, each with a slender spike of spikelets
function bunchTuftPaint(g, rand, w, h, low) {
  tuftPaint(g, rand, w, h, { blades: 520, lo: 0.3, hi: 0.72, fan: 0.95, width: 1.1, droop: 0.55, rootLight: 0.7, yel: [0.12, 0.42], dry: 0.14, thatchShare: 0.08, low });
  const k = w / 384, rootY = h * 0.99; g.lineCap = 'round';
  for (let i = 0; i < (low ? 3 : 6); i++) {
    const x0 = w / 2 + (rand() + rand() - 1) * w * 0.12, a = (rand() - 0.5) * 0.9, len = h * (0.74 + rand() * 0.2), tip = [Math.max(10 * k, Math.min(w - 10 * k, x0 + Math.sin(a) * len)), rootY - Math.cos(a) * len];
    g.strokeStyle = enc(0.5, 0.55, 0.55); g.lineWidth = (low ? 2.6 : 1.4) * k; g.beginPath(); g.moveTo(x0, rootY); g.quadraticCurveTo(x0 + Math.sin(a) * len * 0.3, rootY - len * 0.6, tip[0], tip[1]); g.stroke();
    const sl = len * 0.2, n = low ? 4 : 8;          // the spike: spikelets alternating up the top of the stalk
    for (let q = 0; q < n; q++) { const u = q / n, x = tip[0] - Math.sin(a) * sl * (1 - u), y = tip[1] + Math.cos(a) * sl * (1 - u), sd = q % 2 ? 1 : -1;
      g.fillStyle = enc(0.42 + rand() * 0.2, 0.7, 0.9); g.beginPath(); g.ellipse(x + sd * 4.5 * k, y + 3 * k, 2.2 * k * (low ? 1.5 : 1), 5 * k * (low ? 1.4 : 1), a + sd * 2.4, 0, TAU); g.fill(); }          // (spikelets nodding off the stalk on short stalks, straw: FLORA NEW 1 critic)
  }
}
// Reeds (common reed): stems standing tall, each set with long leaves that leave it to alternate sides, stand out and
// droop at their tips, and at the top a soft plume of fine purple-brown branches hanging to one side (the third colour)
function reedPaint(g, rand, w, h, low) {
  const k = w / 256, rootY = h * 0.995, stems = []; g.lineCap = 'round';
  for (let i = 0; i < (low ? 9 : 16); i++) stems.push({ x: w / 2 + (rand() + rand() - 1) * w * 0.3, a: (rand() - 0.5) * 0.2, len: h * (0.7 + rand() * 0.27), depth: rand(), plume: rand() < 0.8 });
  stems.sort((p, q) => p.depth - q.depth);
  for (const s of stems) {
    const tone = 0.36 + 0.42 * s.depth, top = [s.x + Math.sin(s.a) * s.len, rootY - Math.cos(s.a) * s.len], stem = bez([s.x, rootY], [s.x + Math.sin(s.a) * s.len * 0.5, rootY - s.len * 0.5], top, 10);
    g.fillStyle = enc(tone * 0.8, 0.45); ribbon(g, stem, (t) => (low ? 3.4 : 2.2) * k * (1 - 0.5 * t));
    const nl = low ? 3 : 5;
    for (let q = 0; q < nl; q++) {          // leaves up the stem, to alternate sides, shorter near the top
      const u = 0.14 + 0.72 * (q + rand() * 0.4) / nl, at = stem[Math.round(u * 10)], sd = q % 2 ? 1 : -1, L = h * (0.13 + 0.1 * (1 - u)) * (0.8 + rand() * 0.4), up = 0.12 + rand() * 0.3;
      const mid = [at[0] + sd * L * 0.45, at[1] - L * up * 0.5], end = [at[0] + sd * L * (0.7 + rand() * 0.2), at[1] - L * up * 0.3 + L * (0.15 + rand() * 0.3)];
      end[0] = Math.max(5 * k, Math.min(w - 5 * k, end[0])); mid[0] = Math.max(5 * k, Math.min(w - 5 * k, mid[0]));
      const pts = bez(at, mid, end, 10), wd = (low ? 7 : 4.6) * k, lt = tone * (0.9 + rand() * 0.25), yl = 0.25 + rand() * 0.45;
      const grad = g.createLinearGradient(at[0], at[1], end[0], end[1]); grad.addColorStop(0, enc(lt * 0.75, yl)); grad.addColorStop(1, enc(lt * 1.15, Math.min(1, yl + 0.2), rand() < 0.15 ? 0.6 : 0)); g.fillStyle = grad;
      ribbon(g, pts, (t) => wd * 0.5 * Math.pow(1 - t, 0.75) * Math.min(1, 0.4 + t * 6));
    }
    if (!s.plume) continue;
    const sd = rand() < 0.7 ? -1 : 1, pl = h * 0.15;          // the plume: many fine hanging branches, purple-brown
    for (let q = 0; q < (low ? 20 : 80); q++) {
      const u = rand(), x = top[0] + sd * pl * 0.1 * u, y = top[1] + pl * 0.55 * u, L = pl * (0.35 + rand() * 0.55) * (1 - u * 0.4), aa = sd * (0.35 + rand() * 0.6);
      g.strokeStyle = enc(0.48 + rand() * 0.4, 0.5 + rand() * 0.4, 1, 0.8); g.lineWidth = (low ? 3 : 1.4 + rand()) * k;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.sin(aa) * L * 0.6, y - L * 0.15, Math.max(4 * k, Math.min(w - 4 * k, x + Math.sin(aa) * L)), y + L * 0.55); g.stroke();
    }
  }
}
// Rushes (soft rush): a dense tuft of straight round stems with no leaves, darker inside, a few brown dead ones, and on
// some a small brown flower tuft bursting out of the side about two thirds up (the third colour)
function rushPaint(g, rand, w, h, low) {
  const k = w / 256, rootY = h * 0.995, n = low ? 60 : 160, items = []; g.lineCap = 'round';
  for (let i = 0; i < n; i++) items.push({ x: w / 2 + (rand() + rand() - 1) * w * 0.08, a: (rand() + rand() - 1) * 0.4, len: h * (0.5 + rand() * 0.48), depth: rand(), dead: rand() < 0.24 });          // (FLORA NEW 1 critic: a dense fountain of fine stems, a quarter of them dead straw all through it)
  items.sort((p, q) => p.depth - q.depth);
  for (const s of items) {
    const tone = 0.28 + 0.5 * s.depth, tip = [Math.max(4 * k, Math.min(w - 4 * k, s.x + Math.sin(s.a) * s.len)), rootY - Math.cos(s.a) * s.len], pts = bez([s.x, rootY], [s.x + Math.sin(s.a) * s.len * 0.45, rootY - s.len * 0.5], tip, 8), third = s.dead ? 1 : 0, wd = (low ? 3.0 : 1.4) * k;
    const grad = g.createLinearGradient(0, rootY, 0, tip[1]); grad.addColorStop(0, enc(tone * 0.7, 0.3, third)); grad.addColorStop(0.25, enc(tone * 0.9, 0.45, third)); grad.addColorStop(1, enc(tone * 1.1, 0.75, third)); g.fillStyle = grad;
    ribbon(g, pts, (t) => wd * 0.5 * (t > 0.85 ? (1 - t) / 0.15 : 1) + 0.3 * k);
    if (!low) { g.fillStyle = enc(tone * 1.3, 0.85, third, 0.35); ribbon(g, pts.map((p) => [p[0] - 0.6 * k, p[1]]), (t) => wd * 0.14 * (t > 0.85 ? (1 - t) / 0.15 : 1)); }          // (round: a lit edge down one side)
    if (s.dead || rand() > 0.45) continue;
    const at = pts[5], sd = rand() < 0.5 ? -1 : 1;          // its flower tuft
    for (let q = 0; q < (low ? 5 : 12); q++) { const aa = sd * (0.2 + rand() * 1.1) - Math.PI / 2 * 0, L = (5 + rand() * 9) * k, ex = at[0] + Math.sin(aa) * L, ey = at[1] - Math.cos(aa) * L * 0.6;
      g.strokeStyle = enc(0.3 + rand() * 0.25, 0.4, 1); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(at[0], at[1]); g.lineTo(ex, ey); g.stroke(); g.fillStyle = enc(0.2 + rand() * 0.2, 0.3, 1); g.beginPath(); g.arc(ex, ey, (low ? 3.2 : 2.4) * k, 0, TAU); g.fill(); }
  }
}
// Weeping willow (WILLOW): ONE long hanging strand down the whole cell (the grower's emitStrand lays the cell down a strand,
// top to tip). From the twig at the top middle a few thin shoots part a little and hang, each set all along with narrow
// pointed leaves that hang from it at a narrow angle, mostly left and right in turn, smaller and yellower toward the tips.
// No twig across the top: the strand hangs from the tree's own wood. (About 230 pixels a metre each way on a strand a
// little over a metre wide and four and a half long, so a leaf is its real shape on it.)
function willowPaint(g, rand, w, h, low) {
  const W = w, L = h, k = W / 256, shoots = [], n = low ? 4 : 7;
  for (let i = 0; i < n; i++) shoots.push({ x: W * (0.5 + (i - (n - 1) / 2) / (n - 1) * 0.66 + (rand() - 0.5) * 0.05), len: L * (0.74 + 0.26 * Math.sin(Math.PI * (i + 0.5) / n)) * (0.95 + rand() * 0.05), ph: rand() * TAU, layer: [0.25, 0.7, 1, 0.45, 0.15, 0.85, 0.55][i % 7] });          // (the middle ones longest, as a bunch of strands hangs)
  shoots.sort((a, b) => a.layer - b.layer);
  for (const s of shoots) {
    const N = 48, pts = [];
    for (let i = 0; i <= N; i++) { const f = i / N, y = 2 * k + f * (s.len - 4 * k); pts.push([W / 2 + (s.x - W / 2) * smooth(0, 0.14, f) + Math.sin(f * 4.1 + s.ph) * W * 0.03 * smooth(0.05, 0.3, f), y]); }
    twig(g, pts, 3 * k, 1.3 * k, 0.36 + 0.1 * s.layer, 1);
    const step = (low ? 14 : 8) * k;
    let side = rand() < 0.5 ? 1 : -1;
    for (let y = 9 * k; y < s.len - 6 * k; y += step * (0.6 + rand() * 0.8)) {
      const f = y / s.len, i = Math.min(N - 1, Math.floor(f * N)), q = f * N - i, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q;
      if (rand() < 0.65) side = -side;          // (one side then the other as often as not, never a strict herringbone, the stem showing between)
      const tip = smooth(0.78, 1, f), len = (low ? 36 : 31) * k * (0.75 + rand() * 0.5) * (1 - 0.45 * tip) * (0.6 + 0.4 * smooth(0, 0.08, f)), a = Math.PI / 2 - side * (0.14 + rand() * 0.42);          // (long narrow leaves hanging close to the strand)
      const lum = 0.3 + 0.28 * s.layer + rand() * 0.16 + 0.08 * tip, yel = 0.3 + rand() * 0.4 + 0.25 * tip;
      if (x + Math.cos(a) * len < 5 * k || x + Math.cos(a) * len > W - 5 * k) continue;
      drawLeaf(g, rand, x, y, a, len, len * 0.17, 'narrow', lum, yel, low);
    }
  }
}
// half a leaf's width for the new leaf shapes (leafHalf's own are left as they were)
function leafHalf2(shape, s) {
  if (shape === 'runcinate') {          // a dandelion's: teeth that point back toward the stalk, a broad pointed end lobe
    const env = Math.pow(Math.min(1, s * 3), 0.6) * (1 - 0.15 * s), end = smooth(0.72, 0.8, s), q = s * 4.2, f = q - Math.floor(q);
    return env * lerp2(0.28 + 0.72 * Math.pow(1 - f, 0.9) * (0.6 + 0.4 * s), Math.pow(Math.max(0, (1 - s) / 0.28), 0.8) * 1.05, end);
  }
  return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, 0.82))), 0.8);
}
const lerp2 = (a, b, t) => a + (b - a) * t;
function leafShape2(g, x, y, angle, len, wid, shape, lum, yel, third = 0) {          // filled and shaded like drawLeaf's, for leafHalf2's shapes
  g.save(); g.translate(x, y); g.rotate(angle);
  const N = 60, path = () => { g.beginPath(); g.moveTo(0, 0); for (let i = 1; i <= N; i++) g.lineTo(i / N * len, leafHalf2(shape, i / N) * wid * 0.5); for (let i = N - 1; i >= 0; i--) g.lineTo(i / N * len, -leafHalf2(shape, i / N) * wid * 0.5); g.closePath(); };
  const grad = g.createLinearGradient(0, -wid * 0.5, len * 0.25, wid * 0.5); grad.addColorStop(0, enc(lum * 1.1, yel, third)); grad.addColorStop(0.48, enc(lum, yel, third)); grad.addColorStop(0.52, enc(lum * 0.84, yel * 0.85, third)); grad.addColorStop(1, enc(lum * 0.74, yel * 0.8, third));
  g.fillStyle = grad; path(); g.fill();
  g.save(); g.clip(); const along = g.createLinearGradient(0, 0, len, 0); along.addColorStop(0, enc(lum * 0.7, yel * 0.8, third, 0.4)); along.addColorStop(0.5, enc(lum, yel, third, 0)); along.addColorStop(1, enc(lum * 1.15, Math.min(1, yel + 0.15), third, 0.3)); g.fillStyle = along; g.fillRect(0, -wid, len, wid * 2); g.restore();
  g.restore();
}
function dandelionLeafPaint(g, rand, w, h, low) {
  const len = h * 0.97, wid = w * 0.9;
  leafShape2(g, w / 2, h * 0.99, -Math.PI / 2, len, wid, 'runcinate', 0.52, 0.42);
  if (low) return;
  g.save(); g.translate(w / 2, h * 0.99); g.rotate(-Math.PI / 2); g.lineCap = 'round';
  g.strokeStyle = enc(0.62, 0.55, 0.5, 0.9); g.lineWidth = w * 0.045; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();          // the midrib, pale and a little red toward the foot
  g.strokeStyle = enc(0.6, 0.5, 0, 0.4); g.lineWidth = 1.2;
  for (let i = 1; i < 9; i++) { const s = i / 9.5, hw = leafHalf2('runcinate', Math.min(1, s + 0.03)) * wid * 0.45; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(s * len, 0); g.lineTo((s - 0.03) * len, sd * hw); g.stroke(); } }
  g.restore();
}
// a wild strawberry leaf from above: three toothed oval leaflets from the top of a stalk, each with deep straight veins
function strawberryLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h * 0.5, L = h * 0.44; g.lineCap = 'round';
  g.strokeStyle = enc(0.5, 0.45); g.lineWidth = w * 0.035; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, cy + h * 0.02); g.stroke();
  for (const [a, k, lum] of [[-Math.PI / 2 - 1.25, 0.86, 0.5], [-Math.PI / 2 + 1.25, 0.86, 0.54], [-Math.PI / 2, 1, 0.58]]) {
    drawLeaf(g, rand, cx + Math.cos(a) * L * 0.1, cy + Math.sin(a) * L * 0.1, a, L * k * 0.92, L * k * 0.5, 'tooth', lum, 0.42, low);          // (three leaflets apart on short stalks, each its own toothed oval: FLORA NEW 1 critic)
    if (low) continue;
    g.save(); g.translate(cx, cy); g.rotate(a); g.strokeStyle = enc(lum * 0.72, 0.4, 0, 0.55); g.lineWidth = 1;          // the deep straight side veins, pleated
    for (let i = 1; i < 8; i++) { const s = i / 8.5, hw = leafHalf('tooth', s) * L * k * 0.68 * 0.45; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(s * L * k, 0); g.lineTo((s + 0.07) * L * k, sd * hw); g.stroke(); } }
    g.restore();
  }
}
// a hosta leaf: a broad blade heart-shaped at its foot on a long grooved stalk, deep veins that run from the foot in
// curves to the tip, the blade puckered between them, a little bloom on it (blue-green)
function hostaLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, foot = h * 0.6, len = h * 0.58, wid = w * 0.86; g.lineCap = 'round';
  g.strokeStyle = enc(0.52, 0.5); g.lineWidth = w * 0.05; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, foot); g.stroke();
  drawLeaf(g, rand, cx, foot + len * 0.02, -Math.PI / 2, len, wid, 'heart', 0.54, 0.36, low);
  if (low) return;
  g.save(); g.translate(cx, foot + len * 0.02); g.rotate(-Math.PI / 2);
  leafPath(g, len, wid, 'heart'); g.clip();
  for (let i = 1; i <= 7; i++) for (const sd of [-1, 1]) {          // veins in curves from the foot to the tip, each with a pale ridge and a dark groove beside it
    const q = i / 7.5, pts = []; for (let j = 0; j <= 14; j++) { const t = j / 14, s = lerp2(0.02, 0.95 - 0.18 * q, t); pts.push([s * len, sd * leafHalf('heart', Math.min(1, s * 0.98 + 0.01)) * wid * 0.5 * q * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.95))]); }
    g.strokeStyle = enc(0.36, 0.3, 0, 0.45); g.lineWidth = 2.4; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1] + sd * 1.6); g.stroke();
    g.strokeStyle = enc(0.74, 0.42, 0, 0.5); g.lineWidth = 1.2; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke();
  }
  g.restore();
}
// a water lily pad from above: a round leaf with a slit from its edge to the middle, veins from the middle, a lit shine
// on its wax, the rim a little darker and red underneath where it turns up (the third colour)
function lilyPadPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h * 0.5, R = w * 0.47, slit = 0.11;
  const pad = () => { g.beginPath(); g.moveTo(cx, cy); for (let i = 0; i <= 64; i++) { const a = Math.PI / 2 + slit + i / 64 * (TAU - 2 * slit), r = R * (1 + 0.015 * Math.sin(a * 7 + 1.3)); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
  g.fillStyle = enc(0.38, 0.3, 1); pad(); g.fill();          // (the turned-up rim, red underneath)
  const gr = g.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.05, cx, cy, R * 0.96); gr.addColorStop(0, enc(0.6, 0.62)); gr.addColorStop(0.7, enc(0.5, 0.45)); gr.addColorStop(1, enc(0.4, 0.3));
  g.save(); g.translate(cx, cy); g.scale(0.95, 0.95); g.translate(-cx, -cy); g.fillStyle = gr; pad(); g.fill(); g.restore();
  if (low) return;
  g.save(); pad(); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const a = Math.PI / 2 + slit + (i + 0.5) / 26 * (TAU - 2 * slit); g.strokeStyle = enc(0.66, 0.55, 0, 0.35); g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a + 0.1) * R * 0.5, cy + Math.sin(a + 0.1) * R * 0.5, cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93); g.stroke(); }
  for (let i = 0; i < 9; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * R * 0.8, r = R * (0.08 + rand() * 0.16); g.fillStyle = enc(rand() < 0.5 ? 0.62 : 0.4, 0.3 + rand() * 0.5, 0, 0.22); g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, r * 0.7, rand() * 3, 0, TAU); g.fill(); }
  const sh = g.createRadialGradient(cx - R * 0.3, cy - R * 0.35, 0, cx - R * 0.3, cy - R * 0.35, R * 0.5); sh.addColorStop(0, enc(0.82, 0.5, 0, 0.4)); sh.addColorStop(1, enc(0.82, 0.5, 0, 0)); g.fillStyle = sh; g.fillRect(0, 0, w, h);          // (the shine on its wax)
  g.restore();
}
// more whole heads: a cattail from the side (left, 64 wide, the whole height): the fat brown female spike (the tip
// colour), shaded round, a bare gap of stem, the thin male spike above (the third colour); a dandelion clock (middle, a
// square 160 across): a ball of white seed parachutes on fine threads round a small dark middle, on its stalk; a
// columbine from the front (right, a square 160 across): five pointed coloured sepals (base to tip colour), and inside
// them the five white petals in a cup round a tuft of stamens (the third colour: the flower's white). Where each sits:
// HEADS3 in cells.js (FLORA SHRUBS): three columns, 128 wide. Florets in the flower's colours (the second channel from the
// shaded first colour to the lit second), the stalk and any leaves in the third.
function heads3Paint(g, rand, w, h, low) {
  const cw = w / 3, G = (lum, a = 1) => enc(lum, 0.3, 1, a); g.lineCap = 'round';
  const inCell = (i, y0, y1, fn) => { g.save(); g.beginPath(); g.rect(i * cw + 1, y0 + 1, cw - 2, y1 - y0 - 2); g.clip(); g.translate(i * cw, y0); fn(cw, y1 - y0); g.restore(); };
  const four = (x, y, r, lum, yel) => { g.save(); g.translate(x, y); g.rotate(rand() * TAU); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = enc(lum * (0.9 + rand() * 0.15), yel); g.beginPath(); g.ellipse(r * 0.52, 0, r * 0.5, r * 0.36, 0, 0, TAU); g.fill(); } g.fillStyle = enc(lum * 0.55, yel * 0.4); g.beginPath(); g.arc(0, 0, r * 0.16, 0, TAU); g.fill(); g.restore(); };
  // 0: a lilac's flower cone (a thyrse): a broad rounded foot narrowing to a blunt top, made of little side clusters of
  // tiny four-petal florets on a stalk, the inside shaded, the florets at the edge lit; buds a darker colour at the very top
  inCell(0, 0, h, (W, H) => { const cx = W / 2, top = H * 0.05, foot = H * 0.9;
    g.strokeStyle = G(0.4); g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, top + H * 0.1); g.stroke();
    const half = (y) => { const t = (foot - y) / (foot - top); return W * 0.47 * Math.pow(Math.max(0, 1 - t), 0.62) * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, t * 2.2 + 0.2))) * (0.92 + 0.08 * Math.sin(t * 23)); };
    const pts = []; for (let k = 0; k < (low ? 120 : 420); k++) { const y = top + Math.pow(rand(), 0.8) * (foot - top), hw = half(y), u = rand() * 2 - 1; pts.push({ x: cx + u * hw * (0.95 + 0.08 * Math.sin(y * 0.2)), y, z: rand() * (1 - 0.55 * Math.abs(u)), u }); }
    pts.sort((a, b) => a.z - b.z);
    for (const p of pts) { const t = (foot - p.y) / (foot - top), lum = (0.32 + 0.5 * Math.pow(p.z, 0.8)) * (1 - 0.2 * Math.abs(p.u)), r = W * (low ? 0.085 : 0.06) * (1 - 0.35 * t);
      four(p.x, p.y, r, lum, t > 0.86 ? 0.15 : 0.35 + 0.65 * p.z); } });
  // 1, top half: a hydrangea's dome (a mophead): a ball flattened underneath, packed with broad four-petal florets
  // overlapping, lit on top, shaded under; a short stalk
  inCell(1, 0, h / 2, (W, H) => { const cx = W / 2, cy = H * 0.48, R = W * 0.44;
    g.strokeStyle = G(0.42); g.lineWidth = W * 0.06; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, cy); g.stroke();
    g.fillStyle = enc(0.22, 0.1); g.beginPath(); g.ellipse(cx, cy, R * 0.92, R * 0.8, 0, 0, TAU); g.fill();
    const pts = []; for (let k = 0; k < (low ? 70 : 230); k++) { const a = rand() * TAU, d = Math.sqrt(rand()), x = cx + Math.cos(a) * d * R, y = cy + Math.sin(a) * d * R * 0.82; pts.push({ x, y, d, up: -Math.sin(a) * d }); }
    pts.sort((p, q) => q.d - p.d);
    for (const p of pts) four(p.x, p.y, W * (low ? 0.14 : 0.105) * (1 - 0.25 * p.d), (0.4 + 0.3 * (1 - p.d) + 0.18 * p.up) * (0.9 + rand() * 0.15), clamp01(0.45 + 0.4 * p.up + 0.3 * (1 - p.d))); });
  // 1, bottom half: a rhododendron's truss: a round head of big open trumpets, each with a darker throat, facing out every
  // way, on a short stalk out of a ruff of long leaves
  inCell(1, h / 2, h, (W, H) => { const cx = W / 2, cy = H * 0.42, R = W * 0.4;
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { const a = Math.PI / 2 + sd * (0.9 + k * 0.45); g.fillStyle = G(0.32 + 0.1 * k); g.save(); g.translate(cx, H * 0.78); g.rotate(-a + Math.PI); g.beginPath(); g.ellipse(W * 0.24, 0, W * 0.24, W * 0.07, 0, 0, TAU); g.fill(); g.restore(); }
    g.strokeStyle = G(0.4); g.lineWidth = W * 0.06; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, cy); g.stroke();
    const list = []; for (let k = 0; k < (low ? 14 : 24); k++) { const a = rand() * TAU, d = Math.sqrt(rand()) * R * 0.82; list.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.85, d: d / R, a }); }
    list.sort((p, q) => q.d - p.d);
    for (const p of list) { const r = W * 0.15 * (1 - 0.2 * p.d); flowerTop(g, rand, p.x, p.y, r, { n: 5, wide: 1.25, lum: (0.5 + 0.3 * (1 - p.d)) * (0.9 + rand() * 0.2), mid: 0.3, dots: 0, squash: 0.75 + 0.25 * (1 - p.d) });
      g.fillStyle = enc(0.42, 0.25, 0, 0.5); g.beginPath(); g.arc(p.x, p.y, r * 0.12, 0, TAU); g.fill(); } });
  // 2: a heather spike: a thin leafy shoot (tiny scale leaves along it), crowded from a little above its foot to near its
  // tip with tiny nodding bells on all sides, the top ones still buds
  inCell(2, 0, h, (W, H) => { const cx = W / 2;
    g.strokeStyle = G(0.38); g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, H * 0.04); g.stroke();
    for (let y = H * 0.98; y > H * 0.04; y -= H * 0.02) for (const sd of [-1, 1]) { g.strokeStyle = G(0.3 + rand() * 0.2); g.lineWidth = W * 0.035; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + sd * W * 0.08, y - H * 0.025); g.stroke(); }
    const list = []; for (let k = 0; k < (low ? 30 : 70); k++) { const t = rand(), y = H * (0.82 - 0.74 * t), u = rand() * 2 - 1; list.push({ y, u, t, z: rand() }); }
    list.sort((p, q) => p.z - q.z);
    for (const b of list) { const x = cx + b.u * W * 0.3 * (1 - 0.4 * b.t), r = W * (low ? 0.13 : 0.1) * (1 - 0.35 * b.t), lum = (0.36 + 0.45 * b.z) * (1 - 0.2 * Math.abs(b.u));
      g.fillStyle = enc(lum, b.t > 0.85 ? 0.2 : 0.35 + 0.6 * b.z); g.beginPath(); g.ellipse(x, b.y, r * 0.75, r, b.u * 0.4, 0, TAU); g.fill();
      g.fillStyle = enc(lum * 0.6, 0.2); g.beginPath(); g.ellipse(x, b.y + r * 0.75, r * 0.42, r * 0.22, 0, 0, TAU); g.fill(); } });
}
// HEADS2 in cells.js
function heads2Paint(g, rand, w, h, low) {
  const k = h / 192, cw = 64 * k; g.lineCap = 'round';
  { const cx = cw / 2, y0 = h * 0.99, y1 = h * 0.47, r = cw * 0.24;          // the cattail
    const gr = g.createLinearGradient(cx - r, 0, cx + r, 0); gr.addColorStop(0, enc(0.3, 1)); gr.addColorStop(0.35, enc(0.62, 1)); gr.addColorStop(0.7, enc(0.5, 0.85)); gr.addColorStop(1, enc(0.26, 0.6));
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx - r * 0.82, y0); g.quadraticCurveTo(cx - r * 1.05, (y0 + y1) / 2, cx - r * 0.85, y1 + r * 0.6); g.quadraticCurveTo(cx, y1 - r * 0.3, cx + r * 0.85, y1 + r * 0.6); g.quadraticCurveTo(cx + r * 1.05, (y0 + y1) / 2, cx + r * 0.82, y0); g.closePath(); g.fill();
    if (!low) for (let i = 0; i < 200; i++) { const y = y1 + r * 0.4 + rand() * (y0 - y1 - r * 0.5), x = cx + (rand() * 2 - 1) * r * 0.85; g.fillStyle = enc(0.25 + rand() * 0.4, 0.7 + rand() * 0.3, 0, 0.35); g.fillRect(x, y, 1.4 * k, 2 * k); }          // (velvet: fine flecks)
    g.strokeStyle = enc(0.42, 0.4, 1); g.lineWidth = cw * 0.06; g.beginPath(); g.moveTo(cx, y1 + r * 0.2); g.lineTo(cx, h * 0.42); g.stroke();
    const sy0 = h * 0.42, sy1 = h * 0.04; g.fillStyle = enc(0.56, 0.6, 1); g.beginPath(); g.moveTo(cx - cw * 0.07, sy0); g.lineTo(cx - cw * 0.05, sy1 + h * 0.04); g.lineTo(cx, sy1); g.lineTo(cx + cw * 0.05, sy1 + h * 0.04); g.lineTo(cx + cw * 0.07, sy0); g.closePath(); g.fill();
    if (!low) for (let i = 0; i < 60; i++) { const y = sy1 + h * 0.03 + rand() * (sy0 - sy1 - h * 0.03), x = cx + (rand() * 2 - 1) * cw * 0.07; g.fillStyle = enc(0.45 + rand() * 0.35, 0.8, 1, 0.8); g.fillRect(x, y, 1.5 * k, 1.5 * k); } }
  const S = 160 * k, top = 16 / 192 * h;
  { const x0 = cw, cx = x0 + S / 2, cy = top + S * 0.46, R = S * 0.4;          // the dandelion clock
    g.strokeStyle = enc(0.42, 0.5, 1); g.lineWidth = S * 0.03; g.beginPath(); g.moveTo(cx, top + S); g.lineTo(cx, cy); g.stroke();
    for (let i = 0; i < (low ? 60 : 220); i++) { const a = rand() * TAU, z = rand() * 2 - 1, q = Math.sqrt(1 - z * z), ex = cx + Math.cos(a) * q * R, ey = cy + Math.sin(a) * q * R, lum = 0.62 + 0.36 * (z * 0.5 + 0.5);
      g.strokeStyle = enc(lum * 0.9, 0.8, 0, low ? 0.9 : 0.55); g.lineWidth = (low ? 2 : 0.9) * k; g.beginPath(); g.moveTo(cx + (ex - cx) * 0.12, cy + (ey - cy) * 0.12); g.lineTo(ex, ey); g.stroke();
      if (!low) { g.fillStyle = enc(lum, 0.9, 0, 0.5); g.beginPath(); g.arc(ex, ey, 2.2 * k, 0, TAU); g.fill(); } }
    g.fillStyle = enc(0.3, 0.2); g.beginPath(); g.arc(cx, cy, R * 0.12, 0, TAU); g.fill(); }
  { const cx = cw + S + S / 2, cy = top + S / 2, R = S * 0.48, a0 = -Math.PI / 2 + 0.2;          // the columbine from the front
    for (let i = 0; i < 5; i++) {          // the sepals: long, pointed, a little apart, deeper at the foot
      const a = a0 + i / 5 * TAU, hw = R * 0.2;
      g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, R, 0); gr.addColorStop(0, enc(0.42, 0.85)); gr.addColorStop(0.5, enc(0.62, 0.93)); gr.addColorStop(1, enc(0.7, 1)); g.fillStyle = gr;          // (all violet: the foot of the mix is the yellow of its stamens, below)
      g.beginPath(); g.moveTo(R * 0.12, 0); g.bezierCurveTo(R * 0.35, -hw * 1.3, R * 0.78, -hw * 0.9, R, 0); g.bezierCurveTo(R * 0.78, hw * 0.9, R * 0.35, hw * 1.3, R * 0.12, 0); g.closePath(); g.fill();
      if (!low) { g.strokeStyle = enc(0.5, 0.9, 0, 0.4); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(R * 0.2, 0); g.lineTo(R * 0.85, 0); g.stroke(); }
      g.restore();
    }
    for (let i = 0; i < 5; i++) {          // the white petals: broad, rounded, overlapping in a cup between the sepals
      const a = a0 + (i + 0.5) / 5 * TAU, pr = R * 0.25, d = R * 0.2;
      const gr = g.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 0.5); gr.addColorStop(0, enc(0.5, 0.5, 1)); gr.addColorStop(1, enc(0.72, 0.5, 1)); g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, pr, pr * 0.8, a, 0, TAU); g.fill();
    }
    for (let i = 0; i < (low ? 8 : 26); i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * R * 0.12; g.fillStyle = enc(0.6 + rand() * 0.3, 0, 0);          // (the yellow stamens, as its modelled head has)
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, (low ? 3 : 1.8) * k, 0, TAU); g.fill(); } }          // (its tuft of stamens: a shaded knot in the white)
  { const x0 = 384 * k, W = 128 * k, cx = x0 + W / 2;          // a loose spike of hanging bells (FLORA NEW 1 critic: not a column of balls): short stalks off a green stem, air between, buds at the tip
    g.strokeStyle = enc(0.42, 0.5, 1); g.lineWidth = W * 0.05; g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, h * 0.01); g.stroke();
    const rows = low ? 6 : 9, list = [];
    for (let r = 0; r < rows; r++) { const t = r / (rows - 1), per = t > 0.8 ? 1 : 2; for (let q = 0; q < per; q++) list.push({ t, sd: (r + q) % 2 ? 1 : -1, z: rand() }); }
    list.sort((a, b) => a.z - b.z);
    for (const b of list) {
      const y = h * (0.97 - 0.93 * b.t) + (rand() - 0.5) * 3 * k, bud = b.t > 0.8, reach = W * (bud ? 0.08 : 0.22 + 0.14 * rand()) * (1 - 0.35 * b.t), tx = cx + b.sd * reach, ty = y - h * 0.035;
      g.strokeStyle = enc(0.4, 0.5, 1); g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + b.sd * reach * 0.6, ty - h * 0.02, tx, ty); g.stroke();
      const s = W * (bud ? 0.06 : 0.1) * (1 - 0.3 * b.t), lum = 0.5 + 0.3 * b.z;
      if (bud) { g.fillStyle = enc(lum * 0.9, 0.15); g.beginPath(); g.ellipse(tx, ty + s * 0.6, s * 0.5, s * 0.9, 0, 0, TAU); g.fill(); continue; }
      const gr = g.createLinearGradient(0, ty, 0, ty + s * 1.5); gr.addColorStop(0, enc(lum * 0.75, 0.3)); gr.addColorStop(1, enc(lum * 1.1, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(tx - s * 0.18, ty); g.bezierCurveTo(tx - s * 0.62, ty + s * 0.5, tx - s * 0.7, ty + s * 1.1, tx - s * 0.62, ty + s * 1.5); g.lineTo(tx + s * 0.62, ty + s * 1.5); g.bezierCurveTo(tx + s * 0.7, ty + s * 1.1, tx + s * 0.62, ty + s * 0.5, tx + s * 0.18, ty); g.closePath(); g.fill();
      if (!low) { g.strokeStyle = enc(lum * 0.6, 0.4, 0, 0.5); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(tx, ty + s * 0.2); g.lineTo(tx, ty + s * 1.4); g.stroke(); }
    } }
}

// ------------------------------------------------------------------ FLORA CONIFERS
// ONE PINE SHOOT and its tuft of needles, from the side (for crossed cards along the shoot: the `brush` foliage): a short
// brown shoot from the bottom middle, its bud at the tip, and from along its last part needles in bundles fanning up and
// out, the top ones straight up, the low ones arching out and a little down, a dark heart under them so the tuft is solid
// when small. After TreeGen Studio's pine spray (MIT): needles that spring from a real twig, a bud between the last ones.
//   o: shoot (its share of the height), from (where on it the needles start), n (bundles), per (needles to a bundle),
//      len (a needle's length, a share of the height), spread (how far they fan, radians), droop, wd (needle width), bud
function needleTuftPaint(g, rand, w, h, low, o) {
  const k = w / 256, m = 3 * k, inside = (x, y) => x > m && x < w - m && y > m && y < h - m, foot = [w * 0.5, h * 0.995], N = o.tufts ?? 1;
  g.lineCap = 'round';
  // the shoots: one from the bottom middle, or a short twig forking into N shoots fanning up (the middle one tallest)
  const shoots = [], fork = N > 1 ? [w * (0.5 + (rand() - 0.5) * 0.04), h * (1 - o.fork)] : foot;
  if (N > 1) twig(g, [foot, [w * 0.5, (foot[1] + fork[1]) / 2], fork], 10 * k, 8 * k, 0.36);
  for (let s = 0; s < N; s++) {
    const f = N > 1 ? s / (N - 1) - 0.5 : 0, a = -Math.PI / 2 + f * (o.fan ?? 1.3) + (rand() - 0.5) * 0.15, L = h * o.shoot * (1 - 0.35 * Math.abs(f) * 2) * (0.9 + rand() * 0.15);
    const top = [fork[0] + Math.cos(a) * L, fork[1] + Math.sin(a) * L], mid = [(fork[0] + top[0]) / 2 + Math.cos(a + 1.57) * L * 0.06, (fork[1] + top[1]) / 2 + L * 0.06 * Math.abs(f)];
    shoots.push({ pts: bez(fork, mid, top, 12), k: 1 - 0.3 * Math.abs(f) * 2, layer: N > 1 ? (s === Math.floor(N / 2) ? 1 : rand() * 0.8) : 1 });
  }
  shoots.sort((p, q) => p.layer - q.layer);
  const at = (pts, t) => { const f = t * (pts.length - 1), q = Math.min(pts.length - 2, Math.floor(f)), v = f - q; return [pts[q][0] + (pts[q + 1][0] - pts[q][0]) * v, pts[q][1] + (pts[q + 1][1] - pts[q][1]) * v]; };
  // a needle: a gentle curve from its foot, cut short where it would leave the picture
  const path = (it, da, l) => { const a = it.a + da, b = a + it.bend, pts = [[it.x, it.y]]; let x = it.x, y = it.y;
    for (let s = 1; s <= 8; s++) { const t = s / 8, aa = a + (b - a) * t * t; x += Math.cos(aa) * l / 8; y += Math.sin(aa) * l / 8; if (!inside(x, y)) break; pts.push([x, y]); } return pts; };
  for (const sh of shoots) {
    twig(g, sh.pts, 8 * k * sh.k, 4.5 * k * sh.k, 0.36);
    const e = sh.pts[sh.pts.length - 1], b0 = sh.pts[sh.pts.length - 4], dir = Math.atan2(e[1] - b0[1], e[0] - b0[0]);
    const n = Math.round((low ? 0.4 : 1) * o.n * sh.k), items = [];
    for (let i = 0; i < n; i++) {
      const u = o.from + (1 - o.from) * Math.pow(rand(), o.bias ?? 0.7), p = at(sh.pts, u), side = rand() + rand() - 1;
      items.push({ x: p[0], y: p[1], a: dir + side * o.spread * (1.2 - 0.45 * u) + (rand() - 0.5) * 0.15, L: h * o.len * sh.k * (0.7 + 0.3 * rand()) * (0.75 + 0.25 * u), depth: rand(), bend: (o.droop ?? 0.3) * side });
    }
    items.sort((p, q) => p.depth - q.depth);
    // the dark heart: short thick dark strokes in among the needles, so a small tuft is solid, not lace
    g.strokeStyle = enc(0.18, 0.22); for (let i = 0; i < items.length; i += 3) { const it = items[i], pts = path(it, 0, it.L * 0.45); g.lineWidth = (low ? 11 : 7) * k; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts) g.lineTo(q[0], q[1]); g.stroke(); }
    for (const it of items) {
      const lum = (0.26 + 0.52 * it.depth) * (0.88 + rand() * 0.24) * (0.85 + 0.15 * sh.layer), yel = 0.15 + rand() * 0.35 + 0.25 * it.depth, wd = (low ? 6 : o.wd ?? 2.4) * k;
      for (let j = 0; j < (low ? 1 : o.per); j++) {
        const da = o.per > 1 ? (j - (o.per - 1) / 2) * 0.07 + (rand() - 0.5) * 0.04 : 0, pts = path(it, da, it.L * (0.9 + rand() * 0.2)); if (pts.length < 2) continue;
        const q = pts[pts.length - 1], grad = g.createLinearGradient(it.x, it.y, q[0], q[1]);
        grad.addColorStop(0, enc(lum * 0.55, yel * 0.6)); grad.addColorStop(0.5, enc(lum, yel)); grad.addColorStop(1, enc(Math.min(1, lum * 1.25), Math.min(1, yel + 0.3)));
        g.strokeStyle = grad; g.lineWidth = wd; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const v of pts) g.lineTo(v[0], v[1]); g.stroke();
      }
    }
    if (o.bud) { const bh = o.bud * h * sh.k; g.fillStyle = enc(0.42, 0.3, 1); g.beginPath(); g.ellipse(e[0], e[1] - bh * 0.4, bh * 0.28, bh * 0.6, dir + Math.PI / 2, 0, TAU); g.fill(); }
  }
}
// a palmate leaf (a maple's): five pointed lobes from the top of its stalk, the middle one longest
function palmLeaf(g, rand, x, y, ang, size, lum, yel, low) {
  const sx = x + Math.cos(ang) * size * 0.3, sy = y + Math.sin(ang) * size * 0.3;
  g.strokeStyle = enc(lum * 0.8, yel, 0.5); g.lineWidth = Math.max(1, size * 0.04); g.beginPath(); g.moveTo(x, y); g.lineTo(sx, sy); g.stroke();
  for (const [da, l] of [[-1.35, 0.42], [1.35, 0.42], [-0.7, 0.78], [0.7, 0.78], [0, 1]]) drawLeaf(g, rand, sx, sy, ang + da + (rand() - 0.5) * 0.1, size * 0.72 * l, size * 0.5 * l, 'lance', lum * (0.95 + rand() * 0.1), yel, low);
}
// THE ROUND-CROWNED TREE's bough: the ponderosa's old bough (a twig that forks and forks again, sky between), with a fan
// of broad palmate leaves at every twig end and a few along it, so the crown built of it is the old curled, irregular one
function leafBoughPaint(g, rand, w, h, low) {
  const S = w, k = S / 512, m = S * 0.1, lim = (v, mm, hi) => Math.max(mm, Math.min(hi - mm, v)); g.lineCap = 'round';
  const at = (pts, t) => { const f = t * (pts.length - 1), q = Math.min(pts.length - 2, Math.floor(f)), v = f - q; return [pts[q][0] + (pts[q + 1][0] - pts[q][0]) * v, pts[q][1] + (pts[q + 1][1] - pts[q][1]) * v]; };
  const root = [S * 0.5, h * 0.985], top = [S * (0.5 + (rand() - 0.5) * 0.14), h * (0.17 + rand() * 0.05)];
  const main = bez(root, [S * (0.5 + (rand() - 0.5) * 0.16), h * 0.6], top, 14), twigs = [{ pts: main, w: 7 }], forks = low ? 3 : 6;
  for (let i = 0; i < forks; i++) {
    const t = 0.1 + 0.74 * (i + rand() * 0.7) / forks, p = at(main, t), side = i % 2 ? 1 : -1;
    const len = S * (0.22 + rand() * 0.2) * (1 - 0.35 * t), a = -Math.PI / 2 + side * (0.6 + rand() * 0.6), e = [lim(p[0] + Math.cos(a) * len, m, S), lim(p[1] + Math.sin(a) * len, m, h)];
    const tw = bez(p, [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 + S * 0.04], e, 8); twigs.push({ pts: tw, w: 4.5 });
    if (!low && rand() < 0.7) { const q = at(tw, 0.3 + 0.45 * rand()), a2 = a - side * (0.45 + rand() * 0.5), l2 = len * (0.35 + rand() * 0.3), e2 = [lim(q[0] + Math.cos(a2) * l2, m, S), lim(q[1] + Math.sin(a2) * l2 - S * 0.035, m, h)];
      twigs.push({ pts: bez(q, [(q[0] + e2[0]) / 2, (q[1] + e2[1]) / 2 + S * 0.015], e2, 6), w: 3 }); }
  }
  for (const t of twigs) twig(g, t.pts, t.w * k, 2.4 * k, 0.34);
  const leaves = [];
  for (const t of twigs) { const pts = t.pts, n = pts.length, e = pts[n - 1], dir = Math.atan2(e[1] - pts[n - 3][1], e[0] - pts[n - 3][0]);
    const count = low ? 3 : 6;
    for (let i = 0; i < count; i++) { const u = i < 3 ? 1 : 0.45 + 0.4 * rand(), q = at(pts, u), a = dir + (i < 3 ? (i - 1) * 0.9 : (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.5)) + (rand() - 0.5) * 0.3;
      leaves.push({ x: q[0], y: q[1], a, size: S * (0.09 + rand() * 0.035) * (low ? 1.3 : 1), depth: rand() }); } }
  leaves.sort((p, q) => p.depth - q.depth);
  for (const l of leaves) palmLeaf(g, rand, l.x, l.y, l.a, l.size, 0.3 + 0.42 * l.depth, 0.22 + 0.5 * rand(), low);
}
// THE LARCH's hanging twig (laid down a strand by the grower, as the willow's is): a thin twig from the top middle, down
// it every few centimetres a spur with its soft rosette of short bright needles fanning out, the twig showing between
function larchPaint(g, rand, w, h, low) {
  const k = w / 256, ph = rand() * TAU, pts = [], lines = [];
  for (let i = 0; i <= 40; i++) { const f = i / 40; pts.push([w / 2 + Math.sin(f * 3.3 + ph) * w * 0.04 * smooth(0, 0.3, f), 2 * k + f * (h - 4 * k)]); }
  lines.push({ pts, w0: 4.5, w1: 2 });
  // (side twiglets off the hanging twig, angled down and out, shorter toward its tip, so a strand is a narrow hanging spray)
  for (let y = h * 0.06, side = rand() < 0.5 ? 1 : -1; y < h * 0.88; y += h * (0.05 + rand() * 0.035), side = -side) {
    const f = y / h, i = Math.min(39, Math.floor(f * 40)), x = pts[i][0], L = w * (0.38 + rand() * 0.1) * (1 - 0.35 * f), a = Math.PI / 2 - side * (0.85 + rand() * 0.35);
    const e = [x + Math.cos(a) * L, y + Math.sin(a) * L]; lines.push({ pts: bez([x, y], [(x + e[0]) / 2, (y + e[1]) / 2 - L * 0.08], e, 6), w0: 2.6, w1: 1.2 });
  }
  for (const l of lines) twig(g, l.pts, l.w0 * k, l.w1 * k, 0.36);
  const ros = [], step = (low ? 34 : 24) * k;
  for (const l of lines) for (let q = 1; q < l.pts.length; q++) { const [x0, y0] = l.pts[q - 1], [x1, y1] = l.pts[q], Ls = Math.hypot(x1 - x0, y1 - y0); for (let u = rand() * step; u < Ls; u += step * (0.8 + rand() * 0.4)) { const t = u / Ls; ros.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, depth: rand(), f: (y0 + (y1 - y0) * t) / h }); } }
  ros.sort((p, q) => p.depth - q.depth);
  for (const r of ros) {
    const nn = low ? 10 : 20, R = w * (0.11 + rand() * 0.04) * (low ? 1.25 : 1), lum0 = 0.3 + 0.44 * r.depth;
    g.strokeStyle = enc(0.2, 0.3); g.lineWidth = (low ? 10 : 6) * k; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + R * 0.4); g.stroke();          // (its dark heart)
    for (let j = 0; j < nn; j++) { const a = Math.PI / 2 + (rand() + rand() - 1) * 2.2, l = R * (0.55 + rand() * 0.45), ex = r.x + Math.cos(a) * l, ey = r.y + Math.sin(a) * l;
      if (ex < 3 * k || ex > w - 3 * k || ey > h - 3 * k || ey < 3 * k) continue;
      needle(g, r.x, r.y, a, l, (low ? 4.5 : 2.4) * k, lum0 * (0.85 + rand() * 0.35), 0.3 + rand() * 0.5); }
  }
}

// a tight bunch of round berries on short stalks, each a lit ball with a small dark eye (a snowberry's, as fruit: the
// blossom bunch picture read as flowers, FLORA CONIFERS)
// LAVENDER IN FLOWER (FLORA SHRUBS FIX): a sheaf of thin stalks rising from the bottom middle and fanning a little, each
// ending in a slim spike of small florets in rings (whorls), the rings set apart low on the spike and crowding to a
// pointed tip of buds. Florets in the flower's colours (darker at the foot of a spike, lighter toward its tip), stalks
// in the third. Many spikes to a card, so a bush can carry hundreds within a low shrub's triangles. The lower half of
// the picture is only the stalks' feet: it sits down in the leaves.
function lavSpikesPaint(g, rand, w, h, low) {
  const k = w / 256, list = []; g.lineCap = 'round';
  const n = low ? 12 : 21;
  for (let i = 0; i < n; i++) {
    const x0 = w / 2 + (rand() + rand() - 1) * w * 0.12, a = ((i + 0.5) / n - 0.5) * 0.62 + (rand() - 0.5) * 0.2, len = h * (0.66 + rand() * 0.3);
    list.push({ x0, a, len, depth: rand(), bend: (rand() - 0.5) * 0.12 });
  }
  list.sort((p, q) => p.depth - q.depth);
  for (const s of list) {
    const top = [Math.max(9 * k, Math.min(w - 9 * k, s.x0 + Math.sin(s.a) * s.len)), h * 0.995 - Math.cos(s.a) * s.len], mid = [s.x0 + Math.sin(s.a + s.bend) * s.len * 0.5, h * 0.995 - s.len * 0.5];
    const stalk = bez([s.x0, h * 0.995], mid, top, 10), tone = 0.34 + 0.4 * s.depth;
    const fadeIn = g.createLinearGradient(0, h, 0, h * 0.5); fadeIn.addColorStop(0, enc(tone, 0.35, 1, 0)); fadeIn.addColorStop(1, enc(tone, 0.35, 1, 1));          // (the stalks' feet fade out: down in the leaves they are not seen, and below the leaves' edge they would stand bare)
    g.strokeStyle = fadeIn; g.lineWidth = (low ? 2.6 : 1.5) * k;
    g.beginPath(); g.moveTo(stalk[0][0], stalk[0][1]); for (const p of stalk) g.lineTo(p[0], p[1]); g.stroke();
    // the spike: the top fifth of the stalk, rings of florets
    const sl = s.len * (0.2 + rand() * 0.06), dx = (top[0] - stalk[7][0]), dy = (top[1] - stalk[7][1]), dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, rings = low ? 6 : 9;
    for (let q = 0; q < rings; q++) {
      const u = Math.pow(q / (rings - 1), 0.8), cx = top[0] - ux * sl * (1 - u), cy = top[1] - uy * sl * (1 - u), half = (low ? 4.6 : 3.4) * k * (1 - 0.55 * u), m = low ? 3 : 4;
      for (let j = 0; j < m; j++) {
        const sd = (j / (m - 1)) * 2 - 1, x = cx + (-uy) * sd * half * 0.8, y = cy + ux * sd * half * 0.8, lum = tone * (0.85 + 0.3 * (1 - Math.abs(sd))) * (0.9 + rand() * 0.2);
        g.fillStyle = enc(Math.min(1, lum + 0.08), clamp01(0.15 + 0.85 * u + (rand() - 0.5) * 0.2)); g.beginPath(); g.ellipse(x, y, half * 0.62, half * (u > 0.8 ? 0.8 : 0.62), Math.atan2(uy, ux), 0, TAU); g.fill();
      }
    }
  }
}
function berriesPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), n = 7 + Math.floor(rand() * 4), balls = [];
  for (let i = 0, tries = 0; i < n && tries < 400; tries++) { const a = rand() * TAU, d = S * 0.26 * Math.sqrt(rand()), r = S * (0.1 + rand() * 0.035), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.9;
    if (balls.some((b) => Math.hypot(b.x - x, b.y - y) < (b.r + r) * 0.78)) continue; balls.push({ x, y, r }); i++; }
  g.lineCap = 'round'; g.strokeStyle = enc(0.22, 0.4, 1); g.lineWidth = Math.max(1, S * 0.018);
  for (const b of balls) { g.beginPath(); g.moveTo(w / 2, h * 0.08); g.lineTo(b.x, b.y - b.r * 0.6); g.stroke(); }          // (their stalks, from the twig above)
  balls.sort((p, q) => p.y - q.y);
  for (const b of balls) {
    const gr = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.05, b.x, b.y, b.r * 1.05);
    gr.addColorStop(0, enc(1, 0.25)); gr.addColorStop(0.55, enc(0.86, 0.3)); gr.addColorStop(1, enc(0.5, 0.45));
    g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r * (low ? 1.15 : 1), 0, TAU); g.fill();
    if (!low) { g.fillStyle = enc(0.25, 0.6, 1); g.beginPath(); g.arc(b.x + b.r * 0.15, b.y + b.r * 0.55, b.r * 0.12, 0, TAU); g.fill(); }
  }
}
// ---- FLORA DESERT
// a cholla joint from the side, its foot at the bottom middle: a pale body under a coat of crossing spines that stand out
// past its outline, so crossed along the joint they give it the fuzzy glow of the real plant against the light
function chollaJointPaint(g, rand, w, h, low) {
  const cx = w / 2, y0 = h * 0.97, y1 = h * 0.06, rw = w * 0.2, half = (t) => rw * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 0.45);
  g.fillStyle = enc(0.72, 0.9); g.beginPath();
  for (let i = 0; i <= 20; i++) { const t = i / 20; g.lineTo(cx - half(t), y0 + (y1 - y0) * t); } for (let i = 20; i >= 0; i--) { const t = i / 20; g.lineTo(cx + half(t), y0 + (y1 - y0) * t); } g.fill();
  g.lineCap = 'round';
  const n = low ? 200 : 700;
  for (let i = 0; i < n; i++) {
    const t = rand(), y = y0 + (y1 - y0) * t, hw = half(t), x = cx + (rand() * 2 - 1) * hw * 0.95, a = rand() * TAU, l = (0.45 + rand() * 0.7) * rw;
    const front = rand(), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.8;
    if (ex < 2 || ex > w - 2 || ey < 2 || ey > h - 1) continue;
    g.strokeStyle = enc(0.7 + 0.3 * front, 0.9 + 0.1 * front, 0, 0.92); g.lineWidth = low ? 2.4 : 1.15 + rand() * 0.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
  }
}
// ---- CHOLLA OCOTILLO
// an ocotillo cane in leaf, as the game's maker's photograph shows it after rain: at every spine along the cane a little
// bunch of small, rounded, bright green leaves held up and out close to it, the bunches so close the cane is clothed from
// near its foot to just under its flowering tip, a little dark cane showing between. Foot at the top of the picture (a
// strand's top is where it starts), the cane down the middle. Painted in square units of the strip's width and squeezed
// down the long way, as the strip is far longer than the picture is tall, so the leaves come out round on the plant.
function ocotilloPaint(g, rand, w, h, low) {
  const cx = w / 2, sq = 0.56, H = h / sq, cane = w * 0.14;          // (sq: the picture's height over the strip's length, in its width's units; cane: half the cane's width)
  g.save(); g.scale(1, sq);
  const y0 = H * 0.03, y1 = H * 0.93, step = low ? 30 : 20;          // (a little bunch of leaves at each spine, with clear sky between: the cane shows through)
  let side = rand() < 0.5 ? -1 : 1;
  for (let y = y0; y < y1; y += step * (0.75 + rand() * 0.5)) {
    const f = (y - y0) / (y1 - y0), small = 1 - 0.3 * smooth(0.82, 1, f) - 0.2 * (1 - smooth(0, 0.06, f)), n = 4 + Math.floor(rand() * 3), tone = rand();          // (each bunch its own green)
    if (rand() < 0.7) side = -side;
    const bx = cx + side * cane * (0.8 + 0.25 * rand()), by = y + (rand() - 0.5) * step * 0.3;          // (the bunch springs from the cane's side)
    for (let k = 0; k < n; k++) {
      const a = Math.PI / 2 - side * (0.25 + (k + rand() * 0.6) / n * 1.15), len = w * (0.15 + rand() * 0.09) * small * (low ? 1.2 : 1);          // (fanned up and out toward the tip, which is down the picture)
      if (bx + Math.cos(a) * len < 3 || bx + Math.cos(a) * len > w - 3) continue;
      drawLeaf(g, rand, bx, by, a, len, len * 0.72, 'oval', 0.46 + 0.3 * tone + rand() * 0.18, 0.2 + 0.55 * tone + rand() * 0.2, low);
    }
  }
  g.restore();
}
// an agave leaf, foot at the left, tip at the right, its width across the cell: thick and broad at the foot, a long taper
// to a dark spine; hooked teeth down both edges (the third colour, the plant's brown), and the pale wavy prints the next
// leaf's teeth left on it while they were still folded together in the bud
function agavePaint(g, rand, w, h, low) {
  const cy = h / 2, L = w * 0.93, half = (s) => h * 0.44 * Math.pow(1 - s, 0.82) * Math.min(1, 0.72 + s * 2.2);
  const edge = (sd) => { const pts = []; for (let i = 0; i <= 60; i++) { const s = i / 60; pts.push([s * L, cy + sd * half(s)]); } return pts; };
  const top = edge(-1), bot = edge(1);
  const grad = g.createLinearGradient(0, cy - h * 0.44, 0, cy + h * 0.44);
  grad.addColorStop(0, enc(0.5, 0.35)); grad.addColorStop(0.5, enc(0.66, 0.5)); grad.addColorStop(1, enc(0.44, 0.3));
  g.fillStyle = grad; g.beginPath(); top.forEach((p) => g.lineTo(p[0], p[1])); bot.slice().reverse().forEach((p) => g.lineTo(p[0], p[1])); g.fill();
  if (!low) {
    g.save(); g.beginPath(); top.forEach((p) => g.lineTo(p[0], p[1])); bot.slice().reverse().forEach((p) => g.lineTo(p[0], p[1])); g.clip();
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) {          // (the prints: pale scalloped lines in from each edge)
      g.strokeStyle = enc(0.8, 0.25, 0, 0.32); g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 80; i++) { const s = 0.05 + i / 80 * 0.8, d = half(s) * (0.62 - k * 0.22) + Math.abs(Math.sin(s * 42 + k)) * h * 0.025; g.lineTo(s * L, cy + sd * d); }
      g.stroke();
    }
    for (let i = 0; i < 140; i++) { const x = rand() * L, y = cy + (rand() * 2 - 1) * half(x / L) * 0.9; g.strokeStyle = enc(0.6 + rand() * 0.15, 0.4, 0, 0.12); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + rand() * 60, y); g.stroke(); }
    g.restore();
  }
  // teeth: every 34-50 px, small hooks pointing toward the tip; and the terminal spine
  g.fillStyle = enc(0.3, 0.2, 1);
  for (const sd of [-1, 1]) for (let x = 40 + rand() * 20; x < L * 0.9; x += 34 + rand() * 16) { const s = x / L, y = cy + sd * half(s), t = (low ? 12 : 9) * (1 - s * 0.5);
    g.beginPath(); g.moveTo(x - t * 0.7, y - sd * 2); g.lineTo(x + t * 0.4, y + sd * t * 1.1); g.lineTo(x + t * 0.6, y - sd * 2); g.fill(); }
  g.beginPath(); g.moveTo(L * 0.93, cy - half(0.93) * 0.8); g.lineTo(w * 0.995, cy); g.lineTo(L * 0.93, cy + half(0.93) * 0.8); g.fill();          // (a slim dark needle, a few percent of the leaf)
}
// rabbitbrush: a sheaf of upright felted twigs from the foot, each set with thread-thin leaves angled up
function broomPaint(g, rand, w, h, low) {
  const n = low ? 9 : 16, root = [w / 2, h * 0.99]; g.lineCap = 'round';
  const tw = []; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * 1.5 + (rand() - 0.5) * 0.2, l = h * (0.62 + rand() * 0.34); tw.push({ a, l, layer: rand() }); }
  tw.sort((p, q) => p.layer - q.layer);
  for (const t of tw) {
    const end = [root[0] + Math.cos(t.a) * t.l * 0.85, root[1] + Math.sin(t.a) * t.l], pts = bez(root, [(root[0] + end[0]) / 2 + (rand() - 0.5) * 14, (root[1] + end[1]) / 2], end, 10), k = 0.75 + 0.35 * t.layer;
    twig(g, pts, 3.2, 1.2, 0.6 * k, 1);
    for (let q = 0; q < (low ? 10 : 26); q++) {
      const s = 0.2 + rand() * 0.8, i = Math.min(pts.length - 2, Math.floor(s * (pts.length - 1))), p = pts[i], dir = Math.atan2(pts[i + 1][1] - p[1], pts[i + 1][0] - p[0]), a = dir + (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.35), l = (12 + rand() * 16) * (low ? 1.5 : 1);
      g.strokeStyle = enc((0.45 + rand() * 0.25) * k, 0.55 + rand() * 0.35); g.lineWidth = low ? 3 : 1.6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); g.stroke();
    }
  }
}
// creosote bush: a few thin grey twigs that zigzag up from the foot, forking, with little dark olive leaves in pairs (each
// two leaflets joined at the foot) bunched at every joint; open, the sky between
function creosotePaint(g, rand, w, h, low) {
  g.lineCap = 'round';
  const grow = (x, y, a, l, depth) => {
    let px = x, py = y; const steps = 5;
    for (let i = 0; i < steps; i++) {
      const za = a + (i % 2 ? 0.28 : -0.28), nx = px + Math.cos(za) * l / steps, ny = py + Math.sin(za) * l / steps;
      g.strokeStyle = enc(0.5, 0.2, 1); g.lineWidth = Math.max(1, 3.2 - depth - i * 0.3); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      px = nx; py = ny;
      if (i > 0 || depth > 0) for (let q = 0; q < (low ? 2 : 3); q++) { const la = za + (rand() - 0.5) * 2.6, ll = (8 + rand() * 6) * (low ? 1.4 : 1); for (const sd of [-0.32, 0.32]) drawLeaf(g, rand, px, py, la + sd, ll, ll * 0.5, 'oval', 0.4 + rand() * 0.2, 0.5 + rand() * 0.3, low); }
      if (depth < 2 && i === 2 && rand() < 0.8) grow(px, py, a + (rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.3), l * 0.55, depth + 1);
    }
  };
  for (let k = 0; k < 3; k++) grow(w / 2 + (k - 1) * 6, h * 0.99, -Math.PI / 2 + (k - 1) * 0.42 + (rand() - 0.5) * 0.2, h * (0.72 + rand() * 0.2), 0);
}
// ------------------------------------------------------------------ FLORA PALMS
// a fan palm's leaf, a frond picture (its stalk runs left to right through the middle): a long stalk with small hooked teeth
// along its edges, then a round fan of stiff pleated segments spreading from the stalk's top (the hastula), each segment
// split near its end into two points with fine pale threads hanging from the splits (Washingtonia filifera's threads)
function fanLeafPaint(g, rand, w, h, low) {
  const cy = h / 2, k = w / 1024, xh = w * 0.42, A = w - 6 * k - xh, B = h / 2 - 6 * k, n = low ? 26 : 50;
  g.fillStyle = enc(0.56, 0.5);          // (the stalk, tapering a little toward the fan)
  ribbon(g, [[0, cy], [xh * 0.5, cy], [xh + 4 * k, cy]], (t) => (8 - 3 * t) * k);
  if (!low) for (const sd of [-1, 1]) for (let x = 14 * k; x < xh * 0.8; x += (18 + rand() * 10) * k) {          // (teeth on the stalk's edges, pointing to its foot)
    const y = cy + sd * (8 - 3 * x / xh) * k; g.fillStyle = enc(0.44, 0.35); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * k, y + sd * 5 * k); g.lineTo(x + 3 * k, y); g.fill();
  }
  const segs = [];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, a = -1.52 + 3.04 * f + (rand() - 0.5) * 0.03, E = [xh + A * Math.cos(a) * (0.94 + rand() * 0.06), cy + B * Math.sin(a) * (0.94 + rand() * 0.06)];
    segs.push({ a, E, lit: i % 2 === 0, f });
  }
  segs.sort((p, q) => Math.abs(q.a) - Math.abs(p.a));          // (the side segments first, the middle ones on top)
  for (const s of segs) {
    const base = [xh + Math.cos(s.a) * 6 * k, cy + Math.sin(s.a) * 6 * k], L = Math.hypot(s.E[0] - base[0], s.E[1] - base[1]), along = [(s.E[0] - base[0]) / L, (s.E[1] - base[1]) / L], side = [-along[1], along[0]];
    const sag = (rand() - 0.5) * 0.06 * L, split = 0.6 + rand() * 0.1, wid = Math.min(L * 3.04 / n * 0.62, 30 * k) * (low ? 1.3 : 1);
    const P = (t, o = 0) => [base[0] + along[0] * L * t + side[0] * (sag * Math.sin(Math.PI * t) + o), base[1] + along[1] * L * t + side[1] * (sag * Math.sin(Math.PI * t) + o)];
    const lum = (s.lit ? 0.64 : 0.47) + rand() * 0.08, yel = 0.32 + rand() * 0.3;
    const grad = g.createLinearGradient(base[0], base[1], s.E[0], s.E[1]);
    grad.addColorStop(0, enc(lum * 0.86, yel * 0.8)); grad.addColorStop(0.6, enc(lum, yel)); grad.addColorStop(1, enc(lum * 1.08, Math.min(1, yel + 0.15)));
    g.fillStyle = grad;
    ribbon(g, Array.from({ length: 9 }, (_, j) => P(split * j / 8)), (t) => wid * 0.5 * (0.35 + 0.65 * Math.min(1, t * 2.2)));
    for (const sd of [-1, 1]) ribbon(g, Array.from({ length: 6 }, (_, j) => { const t = split + (1 - split) * j / 5; return P(t, sd * wid * (0.22 + 0.5 * (t - split))); }), (t) => wid * 0.26 * Math.pow(1 - t, 0.6));
    if (!low) {
      g.strokeStyle = enc(lum * (s.lit ? 1.18 : 0.8), yel, 0, 0.55); g.lineWidth = 1.2 * k; g.beginPath(); const p0 = P(0.05), p1 = P(split); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();          // (the pleat's fold)
      if (rand() < 0.7) {          // (a fine thread hanging from the split, curling down)
        const q = P(split), dn = s.a > 0 ? 1 : -1; g.strokeStyle = enc(0.82, 0.25, 0, 0.75); g.lineWidth = 1.1 * k; g.beginPath(); g.moveTo(q[0], q[1]);
        g.quadraticCurveTo(q[0] + along[0] * 30 * k, q[1] + dn * 18 * k, q[0] + along[0] * (40 + rand() * 40) * k + (rand() - 0.5) * 20 * k, Math.max(2, Math.min(h - 2, q[1] + dn * (30 + rand() * 30) * k))); g.stroke();
      }
    }
  }
  g.fillStyle = enc(0.7, 0.55); g.beginPath(); g.moveTo(xh - 6 * k, cy - 7 * k); g.lineTo(xh + 26 * k, cy); g.lineTo(xh - 6 * k, cy + 7 * k); g.fill();          // (the hastula: a pale tongue where the fan meets the stalk)
}
// a banana leaf, a frond picture: a short stalk, then a huge oblong paddle with a pale midrib and fine side veins running out
// to the edge, one half a little lighter; torn: strips torn apart along the side veins by the wind, ragged at the edge
function bananaLeafPaint(g, rand, w, h, low, torn) {
  const cy = h / 2, k = w / 1024, x0 = w * 0.15, x1 = w * 0.992, H = h * 0.47;
  const half = (x) => { const s = (x - x0) / (x1 - x0); return s <= 0 ? 0 : H * Math.pow(Math.min(1, s * 5), 0.8) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, s - 0.55) / 0.45, 2.6)), 0.5); };
  g.fillStyle = enc(0.6, 0.6); ribbon(g, [[0, cy], [x0 * 0.6, cy], [x0 + 20 * k, cy]], (t) => (9 - 2 * t) * k);
  for (const sd of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 90; i++) { const x = x0 + (x1 - x0) * i / 90; pts.push([x, cy + sd * half(x)]); }
    const grad = g.createLinearGradient(0, cy, 0, cy + sd * H); grad.addColorStop(0, enc(sd < 0 ? 0.62 : 0.5, 0.45)); grad.addColorStop(1, enc(sd < 0 ? 0.56 : 0.44, 0.6));
    g.fillStyle = grad; g.beginPath(); g.moveTo(x0, cy); pts.forEach((p) => g.lineTo(p[0], p[1])); g.lineTo(x1, cy); g.closePath(); g.fill();
  }
  if (!low) {          // side veins: fine lines from the midrib, running forward and out to the edge
    g.save(); g.beginPath(); for (let i = 0; i <= 90; i++) { const x = x0 + (x1 - x0) * i / 90; g.lineTo(x, cy - half(x)); } for (let i = 90; i >= 0; i--) { const x = x0 + (x1 - x0) * i / 90; g.lineTo(x, cy + half(x)); } g.clip();
    for (let x = x0 + 10 * k; x < x1 - 20 * k; x += 5 * k) for (const sd of [-1, 1]) { const hw = half(x + 0.3 * half(x)); if (hw < 4) continue; g.strokeStyle = enc(0.7 + rand() * 0.1, 0.5, 0, 0.18 + rand() * 0.12); g.lineWidth = 1; g.beginPath(); g.moveTo(x, cy); g.lineTo(x + hw * 0.32, cy + sd * hw * 0.98); g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = x0 + rand() * (x1 - x0), r = (20 + rand() * 50) * k; g.fillStyle = enc(0.5 + rand() * 0.2, 0.3 + rand() * 0.5, 0, 0.12); g.beginPath(); g.ellipse(x, cy + (rand() - 0.5) * H, r * 2, r * 0.6, 0, 0, TAU); g.fill(); }
    g.restore();
  }
  g.fillStyle = enc(0.82, 0.75); ribbon(g, [[x0, cy], [(x0 + x1) / 2, cy], [x1 - 6 * k, cy]], (t) => (6.5 - 5 * t) * k);          // (the pale midrib)
  if (torn) {          // tears along the side veins, from the edge nearly to the midrib, wider at the edge; ragged bites; a brown edge
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,1)';
    for (const sd of [-1, 1]) for (let x = x0 + (30 + rand() * 30) * k; x < x1 - 30 * k; x += (55 + rand() * 120) * k) {          // (a few tears at odd spacings, some nearly to the midrib, some shallow: a torn paddle, never a feather)
      const hw = half(x + 0.3 * half(x)), deep = 0.2 + rand() * 0.78, gap = (2 + rand() * 9) * k, a = [x + hw * 0.32 * (1 - deep), cy + sd * hw * (1 - deep) * 0.98 + sd * 7 * k], b = [x + hw * 0.32, cy + sd * (hw + 4)];
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] - gap, b[1]); g.lineTo(b[0] + gap, b[1]); g.closePath(); g.fill();
    }
    for (let i = 0; i < 30; i++) { const x = x0 + rand() * (x1 - x0), sd = rand() < 0.5 ? -1 : 1, r = (2 + rand() * 6) * k; g.beginPath(); g.arc(x, cy + sd * half(x), r, 0, TAU); g.fill(); }
    g.restore();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = enc(0.42, 0.9, 0.7, 0.6); g.lineWidth = 5 * k;
    for (const sd of [-1, 1]) { g.beginPath(); for (let i = 0; i <= 90; i++) { const x = x0 + (x1 - x0) * i / 90; g.lineTo(x, cy + sd * half(x)); } g.stroke(); }
    g.restore();
  }
}
// bamboo: a thin twig forking from the foot, each twiglet ending in a fan of long narrow pointed leaves that spread and droop
function bambooPaint(g, rand, w, h, low) {
  const root = [w / 2, h * 0.995], fork = [w / 2 + (rand() - 0.5) * 10, h * 0.62]; g.lineCap = 'round';
  twig(g, [root, fork], 3.2, 2.2, 0.5, 1);
  const tips = [];
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.62 + (rand() - 0.5) * 0.2, l = h * (0.2 + rand() * 0.14), end = [fork[0] + Math.cos(a) * l, fork[1] + Math.sin(a) * l]; twig(g, bez(fork, [(fork[0] + end[0]) / 2, (fork[1] + end[1]) / 2 - 6], end, 5), 2.2, 1.2, 0.5, 1); tips.push({ p: end, a }); }
  tips.push({ p: fork, a: -Math.PI / 2 });
  for (const t of tips) {
    const m = low ? 3 : 5 + Math.floor(rand() * 3);
    for (let j = 0; j < m; j++) {
      const out = t.a + (j / (m - 1) - 0.5) * 2.6 + (rand() - 0.5) * 0.3, droop = 0.9 + rand() * 0.6, a = out + (Math.cos(out) > 0 ? droop : -droop) * 0.55;          // (each leaf turned out from the twiglet, then down)
      const len = h * (0.24 + rand() * 0.1) * (low ? 1.1 : 1), x = t.p[0], y = t.p[1];
      if (x + Math.cos(a) * len < 3 || x + Math.cos(a) * len > w - 3 || y + Math.sin(a) * len > h - 3 || y + Math.sin(a) * len < 3) continue;
      drawLeaf(g, rand, x, y, a, len, len * 0.11 * (low ? 1.4 : 1), 'lance', 0.62 + rand() * 0.2, 0.35 + rand() * 0.35, low);
    }
  }
}
// tumbleweed: a tangle of thin wiry stems curving every way, set with tiny spiny leaves; every stroke in the plant's own two
// colours (no twig colour), so the whole ball turns from green to dry tan with the season
function tumblePaint(g, rand, w, h, low) {
  const c = [w / 2, h / 2], R = w * 0.46; g.lineCap = 'round';
  const inside = (p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < R;
  for (let i = 0; i < (low ? 26 : 54); i++) {
    const a0 = rand() * TAU, r0 = R * Math.sqrt(rand()) * 0.9, p0 = [c[0] + Math.cos(a0) * r0, c[1] + Math.sin(a0) * r0], turn = (rand() - 0.5) * 3, len = R * (0.5 + rand() * 0.9), lum = 0.42 + rand() * 0.3, yel = 0.25 + rand() * 0.6;
    let a = rand() * TAU, p = p0; const pts = [p];
    for (let s = 0; s < 12; s++) { a += turn / 12; const q = [p[0] + Math.cos(a) * len / 12, p[1] + Math.sin(a) * len / 12]; if (!inside(q)) break; pts.push(q); p = q; }
    if (pts.length < 3) continue;
    g.strokeStyle = enc(lum, yel); g.lineWidth = (low ? 2.6 : 1.4) + rand() * 1.1; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); pts.forEach((q) => g.lineTo(q[0], q[1])); g.stroke();
    if (!low) for (let s = 1; s < pts.length; s++) if (rand() < 0.7) { const q = pts[s], b = Math.atan2(q[1] - pts[s - 1][1], q[0] - pts[s - 1][0]) + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6), l = 4 + rand() * 5; g.strokeStyle = enc(lum * 1.08, Math.min(1, yel + 0.1)); g.lineWidth = 1; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + Math.cos(b) * l, q[1] + Math.sin(b) * l); g.stroke(); }
  }
}
// a banana bunch (left half) and the bud on its stalk end (right half), both foot down: the grower hangs them from the
// stalk, so the picture's foot is the top of the bunch in the world, and the bananas, curving toward the foot, curve up
function bananaPaint(g, rand, w, h, low) {
  const W = w / 2; g.lineCap = 'round';
  twig(g, [[W / 2, h], [W / 2, h * 0.06]], 9, 6, 0.42, 1);          // (the bunch's stalk)
  const tiers = low ? 5 : 7;
  for (let t = tiers - 1; t >= 0; t--) {
    const y = h * (0.9 - t * 0.8 / tiers), spread = W * (0.95 - t * 0.09), m = low ? 6 : 9;
    for (let j = 0; j < m; j++) {
      const f = (j + 0.5) / m, x0 = W / 2 + (f - 0.5) * spread * 0.5, dir = (f - 0.5) * 1.4, len = h * (0.11 + rand() * 0.02), lum = (j % 2 ? 0.5 : 0.58) + rand() * 0.08 - t * 0.012, yel = 0.45 + rand() * 0.2;
      const p0 = [x0, y], p2 = [x0 + Math.sin(dir) * len * 0.75, y + len * 0.85], p1 = [x0 + Math.sin(dir) * len * 0.6, y + len * 0.2];          // (out from the stalk, then curving toward the foot)
      const grad = g.createLinearGradient(p0[0] - 10, p0[1], p0[0] + 10, p0[1]); grad.addColorStop(0, enc(lum * 0.8, yel)); grad.addColorStop(0.5, enc(lum * 1.1, yel)); grad.addColorStop(1, enc(lum * 0.85, yel));
      g.fillStyle = grad; ribbon(g, bez(p0, p1, p2, 8), (s) => W * 0.045 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + s * 0.92)), 0.5) * (low ? 1.3 : 1));
      if (!low) { g.fillStyle = enc(0.25, 0.3, 1); g.beginPath(); g.arc(p2[0], p2[1], 2.2, 0, TAU); g.fill(); }          // (the dark tip where the flower was)
    }
  }
  const bx = W + W / 2, top = h * 0.07, wide = h * 0.15;          // (the bud: a teardrop of bracts on a bare stalk end, its point down in the world)
  twig(g, [[bx, h], [bx, h * 0.62]], 5, 4.2, 0.42, 1);
  const shape = (s) => wide * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.7) * (s < 0.55 ? 1 : 1 - 0.25 * (s - 0.55));
  for (let b = 0; b < (low ? 3 : 6); b++) {
    const lift = b === 0 ? 0.35 : 0, k = 1 - b * 0.12, lum = 0.42 + b * 0.05 + rand() * 0.04;
    g.fillStyle = enc(lum, 0.35 + b * 0.04); g.beginPath();
    for (let i = 0; i <= 30; i++) { const s = i / 30, y = h * 0.64 - (h * 0.64 - top) * s * k, x = bx - shape(s) * k * (1 + lift * s); g.lineTo(x - (b === 0 ? lift * s * 30 : 0), y); }
    for (let i = 30; i >= 0; i--) { const s = i / 30, y = h * 0.64 - (h * 0.64 - top) * s * k, x = bx + shape(s) * k; g.lineTo(x, y); }
    g.fill();
  }
  if (!low) { g.strokeStyle = enc(0.6, 0.5, 0, 0.5); g.lineWidth = 1.5; for (let i = 0; i < 4; i++) { g.beginPath(); const y = h * (0.55 - i * 0.1); g.moveTo(bx - wide * 0.8, y); g.quadraticCurveTo(bx, y - 10, bx + wide * 0.8, y); g.stroke(); } }

}
// a burst of stiff narrow spiky leaves from one point (bottom middle), back ones darker: a Joshua tree's leaf ball, a card at a time
function spikesPaint(g, rand, w, h, low) {
  const root = [w / 2, h * 0.99], n = low ? 12 : 24, items = [];
  for (let i = 0; i < n; i++) items.push({ a: -Math.PI / 2 + ((i + rand()) / n - 0.5) * 2.5, l: h * (0.48 + rand() * 0.3), back: rand() });
  items.sort((p, q) => p.back - q.back);
  for (const it of items) {
    const lum = 0.42 + 0.28 * it.back + rand() * 0.06, yel = 0.3 + rand() * 0.35, end = [root[0] + Math.cos(it.a) * it.l * 0.98, root[1] + Math.sin(it.a) * it.l], wd = (low ? 13 : 11) * (0.85 + rand() * 0.3);
    if (end[0] < 3 || end[0] > w - 3 || end[1] < 3) continue;
    const grad = g.createLinearGradient(root[0], root[1], end[0], end[1]); grad.addColorStop(0, enc(lum * 0.92, yel * 0.8)); grad.addColorStop(0.7, enc(lum, yel)); grad.addColorStop(1, enc(lum * 1.1, yel + 0.1));
    g.fillStyle = grad; ribbon(g, [root, [(root[0] + end[0]) / 2, (root[1] + end[1]) / 2], end], (t) => wd * 0.5 * Math.min(1, (1 - t) * 3) * Math.min(1, 0.25 + t * 3));          // (a stiff dagger: full width most of its length, then a short sharp point)
  }
}
// ------------------------------------------------------------------ FLORA BROADLEAF 1
// PALMATE LEAVES: a maple's leaf, its lobes spread from the top of its stalk like fingers, drawn round that point (its
// stalk behind it, along -x). Each shape: lobes [angle from the middle lobe, length (1: the middle lobe's), half-width
// (radians)], `sinus` how far in the bays between lobes reach (a share of the leaf), `point` how sharp a lobe's tip is
// (under 1: pointed), `teeth` [depth, how many along a lobe]. Sugar maple: five lobes, round bays, a few big teeth; Japanese
// maple: seven narrow lobes cut nearly to the middle, finely toothed.
const PALM_SHAPES = {
  maple: { lobes: [[0, 1, 0.55], [-1.05, 0.92, 0.55], [1.05, 0.92, 0.55], [-2.05, 0.5, 0.42], [2.05, 0.5, 0.42]], sinus: 0.42, point: 0.6, teeth: [0.11, 2.2] },
  japMaple: { lobes: [[0, 1, 0.3], [-0.78, 0.96, 0.3], [0.78, 0.96, 0.3], [-1.56, 0.82, 0.28], [1.56, 0.82, 0.28], [-2.3, 0.56, 0.24], [2.3, 0.56, 0.24]], sinus: 0.2, point: 0.55, teeth: [0.06, 5] },
};
const angGap = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
function palmR(th, o) {
  let best = o.sinus * 0.75, near = 1;
  for (const [a, L, w] of o.lobes) {
    const d = Math.abs(angGap(th, a)) / w; if (d >= 1) continue;
    const v = o.sinus + (L - o.sinus) * (1 - Math.pow(d, o.point)) ; if (v > best) { best = v; near = d; }
  }
  const lobeShare = clamp01((best - o.sinus) / (1 - o.sinus)), saw = near * o.teeth[1] - Math.floor(near * o.teeth[1]);
  return best * (1 + o.teeth[0] * lobeShare * (0.5 - saw) * smooth(0.12, 0.3, near));          // (teeth on the lobes, none at their tips' points nor down in the bays)
}
function palmPath(g, size, o) {
  const N = 160; g.beginPath();
  for (let i = 0; i <= N; i++) { const th = -Math.PI + TAU * i / N, r = palmR(th, o) * size; i ? g.lineTo(Math.cos(th) * r, Math.sin(th) * r) : g.moveTo(Math.cos(th) * r, Math.sin(th) * r); }
  g.closePath();
}
// one palmate leaf from the top of its stalk at (x, y), its middle lobe along `angle`, `size` its middle lobe's length; seen
// at a slant (squashed across), a lighter and a darker side, veins out along every lobe, the edge a deeper tone
function palmLeafDraw(g, rand, x, y, angle, size, shape, lum, yellow, low) {
  const o = PALM_SHAPES[shape]; g.save(); g.translate(x, y); g.rotate(angle); g.scale(1, 0.62 + 0.38 * rand());
  const k = low ? 1.25 : 0.8, grad = g.createLinearGradient(0, -size * 0.6, size * 0.3, size * 0.6);
  grad.addColorStop(0, enc(lum * (1 + 0.14 * k), yellow)); grad.addColorStop(0.5, enc(lum, yellow)); grad.addColorStop(1, enc(lum * (1 - 0.26 * k), yellow * 0.82));
  g.fillStyle = grad; palmPath(g, size, o); g.fill();
  if (!low && size > 10) {
    g.save(); g.clip(); g.lineCap = 'round';
    g.strokeStyle = enc(lum * 1.24, Math.min(1, yellow + 0.18), 0, 0.7); g.lineWidth = Math.max(0.8, size * 0.022);
    for (const [a, L] of o.lobes) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * L * size * 0.9, Math.sin(a) * L * size * 0.9); g.stroke(); }
    g.strokeStyle = enc(lum * 0.8, yellow, 0, 0.5); g.lineWidth = Math.max(1, size * 0.02); palmPath(g, size, o); g.stroke();
    g.restore();
  }
  g.restore();
}
// a twig's worth of palmate leaves (a maple's clump), painted as broadClump paints its own: masses of leaves back to
// front, the front ones lighter, none crossing the cell's edge
function palmClump(g, rand, w, h, o) {
  const { shape, blobs, spread, blobR, yellowBias = 0.4, low = false } = o, S = Math.min(w, h), cx = w * 0.5, cy = h * 0.5, size = o.leaf * S * (low ? 1.5 : 1), count = Math.round(o.count * (low ? 0.4 : 1));
  const masses = [{ x: cx, y: cy, r: blobR * 1.35 * S }], a0 = rand() * TAU;
  for (let i = 0; i < blobs; i++) { const a = a0 + (i / blobs) * TAU + (rand() - 0.5) * 0.9, d = spread * S * (0.7 + 0.5 * rand()); masses.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: blobR * S * (0.65 + 0.55 * rand()) }); }
  if (low) { g.fillStyle = enc(0.24, 0.15); for (const m of masses) { g.beginPath(); g.arc(m.x, m.y, m.r * 0.9, 0, TAU); g.fill(); } }
  for (let i = 1; i < masses.length; i++) twig(g, bez([cx + (rand() - 0.5) * 30 * S / 512, h * 0.8], [cx, cy], [masses[i].x, masses[i].y]), (o.twig ?? 6) * S / 512, 1.8 * S / 512, 0.38);
  const total = masses.reduce((s, m) => s + m.r * m.r, 0), leaves = [];
  for (const m of masses) {
    const n = Math.round(count * m.r * m.r / total), tone = 0.86 + rand() * 0.28, mYellow = yellowBias + (rand() - 0.5) * 0.35;
    for (let k = 0; k < n; k++) { const a = rand() * TAU, q = Math.pow(rand(), 0.55), depth = rand();
      leaves.push({ x: m.x + Math.cos(a) * q * m.r, y: m.y + Math.sin(a) * q * m.r, a: rand() * TAU, depth, lum: (0.3 + 0.58 * Math.pow(depth, 1.15)) * tone + (rand() - 0.5) * 0.14, yellow: clamp01(mYellow + (rand() - 0.5) * 0.5 + depth * 0.18 - 0.08) }); }
  }
  const rimAt = o.rim ? o.rim[0] * S : Infinity, rimOf = (l) => Math.hypot(l.x - cx, l.y - cy) > rimAt;          // (rim: the leaves round the clump's edge drawn last, bigger and lit, so the edge shows single leaves, not a lump: FLORA BROADLEAF 2)
  leaves.sort((p, q) => (rimOf(p) - rimOf(q)) || p.depth - q.depth);
  const mg = 8 * S / 512;
  for (const l of leaves) {
    const rimK = rimOf(l) ? o.rim[1] : 1; if (rimK > 1) { l.lum = Math.max(l.lum, 0.55 + 0.25 * l.depth); }
    const sz = size * (0.75 + rand() * 0.45) * rimK, R = sz * 1.05;
    if (l.x - R < mg || l.x + R > w - mg || l.y - R < mg || l.y + R > h - mg) continue;
    if (o.stalk) { const sx = l.x - Math.cos(l.a) * sz * o.stalk, sy = l.y - Math.sin(l.a) * sz * o.stalk; g.strokeStyle = enc(l.lum * 0.8, 0.4, 0.5); g.lineWidth = Math.max(1, sz * 0.05); g.beginPath(); g.moveTo(sx, sy); g.lineTo(l.x, l.y); g.stroke(); }
    if (shape === 'palm5') palmLeaf(g, rand, l.x, l.y, l.a, sz * 1.3, l.lum, l.yellow, low);
    else palmLeafDraw(g, rand, l.x, l.y, l.a, sz, shape, l.lum, l.yellow, low);
  }
}
// THE UMBRELLA ACACIA's feathery leaves, from above: thin grey twigs forking out from the middle, set all along with tiny
// leaves twice divided (a short stalk, pairs of side stalks, each a feather of minute leaflets), so a card is a lace of
// fine green with much sky through it
function acaciaPaint(g, rand, w, h, low) {
  const S = w, k = S / 512, c = [w / 2, h / 2]; g.lineCap = 'round';
  const feather = (x, y, a, L, lum, yel) => {          // one twice-divided leaf
    const pairs = low ? 3 : 5;
    g.strokeStyle = enc(lum * 0.8, yel * 0.7, 0.4); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    for (let i = 1; i <= pairs; i++) for (const sd of [-1, 1]) {
      const t = i / (pairs + 0.6), px = x + Math.cos(a) * L * t, py = y + Math.sin(a) * L * t, b = a + sd * (1.0 + rand() * 0.25), l = L * 0.42 * (1 - 0.35 * t);
      g.strokeStyle = enc(lum, yel); g.lineWidth = (low ? 3.2 : 2.0) * k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke();
      if (!low) { g.lineWidth = 1 * k; for (let j = 1; j <= 6; j++) { const u = j / 7, qx = px + Math.cos(b) * l * u, qy = py + Math.sin(b) * l * u; for (const s2 of [-1, 1]) { const e = b + s2 * 1.35; g.strokeStyle = enc(lum * (0.9 + rand() * 0.25), yel); g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + Math.cos(e) * 3.6 * k, qy + Math.sin(e) * 3.6 * k); g.stroke(); } } }
    }
  };
  const twigs = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + (rand() - 0.5) * 0.6, L = S * (0.26 + rand() * 0.14), bend = (rand() - 0.5) * 0.6; const pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8, aa = a + bend * t; pts.push([c[0] + Math.cos(aa) * L * t, c[1] + Math.sin(aa) * L * t]); } twigs.push(pts); }
  for (const t of twigs) twig(g, t, 4 * k, 1.2 * k, 0.36);
  const leaves = [];
  for (const t of twigs) for (let j = 2; j <= 8; j++) { const p = t[j], q = t[j - 1], dir = Math.atan2(p[1] - q[1], p[0] - q[0]); for (const sd of [-1, 1]) if (rand() < 0.85) leaves.push({ x: p[0], y: p[1], a: dir + sd * (0.5 + rand() * 0.7), L: S * (0.06 + rand() * 0.035), depth: rand() }); }
  leaves.sort((p, q) => p.depth - q.depth);
  for (const l of leaves) { const e = [l.x + Math.cos(l.a) * l.L * 1.4, l.y + Math.sin(l.a) * l.L * 1.4]; if (e[0] < 6 || e[0] > w - 6 || e[1] < 6 || e[1] > h - 6) continue; feather(l.x, l.y, l.a, l.L, 0.36 + 0.4 * l.depth, 0.3 + 0.4 * rand()); }
}
// SPANISH MOSS hanging from a live oak's limb (laid down a strand by the grower, as the willow's is): from the top middle a
// tangle of thin curling grey threads that part and hang, thinning to wisps at the bottom, the sky through them
function mossPaint(g, rand, w, h, low) {
  const k = w / 256; g.lineCap = 'round';
  for (let i = 0; i < (low ? 26 : 60); i++) {          // (a full beard: many threads, broad enough to read from afar)
    const x0 = w / 2 + (rand() - 0.5) * w * 0.34, L = h * (0.45 + 0.53 * rand()), ph = rand() * TAU, sway = w * (0.05 + rand() * 0.16) * (rand() < 0.5 ? -1 : 1), lum = 0.4 + rand() * 0.38, N = 40, pts = [];
    for (let j = 0; j <= N; j++) { const f = j / N, y = 3 * k + f * (L - 6 * k); pts.push([x0 + sway * Math.sin(f * 1.6) + Math.sin(f * 17 + ph) * 5 * k * f + Math.sin(f * 41 + ph * 2) * 2 * k, y]); }
    for (let j = 0; j < N; j++) { const f = j / N; g.strokeStyle = enc(lum * (0.85 + 0.3 * f), 0.15 + 0.2 * rand(), 0); g.lineWidth = ((low ? 6.0 : 4.2) - 2.4 * f) * k; g.beginPath(); g.moveTo(pts[j][0], pts[j][1]); g.lineTo(pts[j + 1][0], pts[j + 1][1]); g.stroke(); }
    if (!low) for (let j = 4; j < N; j += 3) if (rand() < 0.6) { const p = pts[j], a = Math.PI / 2 + (rand() - 0.5) * 2.2, l = (8 + rand() * 18) * k; g.strokeStyle = enc(lum * 1.05, 0.2); g.lineWidth = 1.1 * k; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + Math.cos(a) * l * 0.5 + 3 * k, p[1] + Math.sin(a) * l * 0.5, p[0] + Math.cos(a) * l, p[1] + Math.abs(Math.sin(a)) * l); g.stroke(); }
  }
}
// ------------------------------------------------------------------ FLORA BROADLEAF 2
// a sickle leaf: a long narrow blade along a curve (a eucalyptus's), the stalk at p0; drawn as a ribbon, a lighter and a
// darker half, a pale midrib
function sickle(g, p0, p1, p2, wd, lum, yel, low) {
  const pts = bez(p0, p1, p2, 12), half = (t) => wd * 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.7))), 0.9) * (t < 0.04 ? 0.3 : 1);
  g.fillStyle = enc(lum, yel); ribbon(g, pts, half);
  if (low) return;
  g.fillStyle = enc(lum * 0.8, yel * 0.85, 0, 0.6); ribbon(g, pts.map(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [x + dy / l * half(i / (pts.length - 1)) * 0.5, y - dx / l * half(i / (pts.length - 1)) * 0.5]; }), (t) => half(t) * 0.5);          // (the far half in shade)
  g.strokeStyle = enc(lum * 1.25, Math.min(1, yel + 0.2), 0, 0.7); g.lineWidth = Math.max(0.8, wd * 0.09); g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[1][0], pts[1][1]); for (let i = 2; i < pts.length - 1; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
}
// EUCALYPTUS: a few thin twigs drooping from near the top, long narrow sickle leaves hanging straight down from them,
// edge-on as often as not (a gum's leaves hang to dodge the sun), so a clump is a sparse curtain with sky between
function gumPaint(g, rand, w, h, low) {
  const S = w, k = S / 512; g.lineCap = 'round';
  const twigs = [];
  for (let i = 0; i < (low ? 4 : 6); i++) {
    const x0 = w * (0.5 + (rand() - 0.5) * 0.2), y0 = h * (0.05 + rand() * 0.08), a = (i / ((low ? 4 : 6) - 1) - 0.5) * 2.4 + (rand() - 0.5) * 0.3, L = S * (0.3 + rand() * 0.14);
    const p1 = [x0 + Math.sin(a) * L * 0.6, y0 + L * 0.1], p2 = [x0 + Math.sin(a) * L * 0.95, y0 + L * (0.6 + rand() * 0.3)];
    const pts = bez([x0, y0], p1, p2, 8); twigs.push(pts); twig(g, pts, 4.5 * k, 1.4 * k, 0.4);
  }
  const leaves = [];
  for (const pts of twigs) for (let j = 2; j <= 8; j++) { const n = j === 8 ? 3 : rand() < 0.7 ? 1 : 2; for (let q = 0; q < n; q++) leaves.push({ x: pts[j][0], y: pts[j][1], L: S * (0.2 + rand() * 0.1) * (j === 8 ? 0.9 : 1), a: Math.PI / 2 + (rand() - 0.5) * 0.7, bend: (rand() - 0.5) * 0.5, wd: S * (0.017 + rand() * 0.009), depth: rand() }); }
  leaves.sort((p, q) => p.depth - q.depth);
  for (const l of leaves) {
    const e = [l.x + Math.cos(l.a) * l.L, l.y + Math.sin(l.a) * l.L], m = [l.x + Math.cos(l.a + l.bend) * l.L * 0.55, l.y + Math.sin(l.a + l.bend) * l.L * 0.55];
    if (e[0] < 6 * k || e[0] > w - 6 * k || e[1] > h - 6 * k || m[0] < 6 * k || m[0] > w - 6 * k) continue;
    const edge = rand() < 0.4 ? 0.45 : 1;          // (one in three or so seen edge-on, a sliver)
    sickle(g, [l.x, l.y], m, e, l.wd * edge * (low ? 1.5 : 1), 0.34 + 0.42 * l.depth + (rand() - 0.5) * 0.08, 0.25 + 0.5 * rand(), low);
  }
}
// PEELING BARK hanging from a gum's forks (laid down a strand by the grower): long ribbons of shed bark from the top middle,
// each curling as it hangs, so it shows its pale inside and its brown outside by turns (green: the outside's share)
function peelPaint(g, rand, w, h, low) {
  const k = w / 128;
  for (let i = 0; i < (low ? 4 : 7); i++) {
    const x0 = w / 2 + (rand() - 0.5) * w * 0.3, L = h * (0.5 + 0.48 * rand()), wd = (7 + rand() * 9) * k * (low ? 1.3 : 1), ph = rand() * TAU, turns = 2 + rand() * 3, sway = (rand() - 0.5) * w * 0.3, N = 40;
    for (let j = 0; j < N; j++) {
      const f0 = j / N, f1 = (j + 1) / N, y0 = 2 * k + f0 * L, y1 = 2 * k + f1 * L, x0j = x0 + sway * Math.sin(f0 * 2) , x1j = x0 + sway * Math.sin(f1 * 2);
      const c = Math.cos(f0 * turns * TAU + ph), hw = wd * 0.5 * (0.25 + 0.75 * Math.abs(c)) * (1 - 0.6 * f0), out = c > 0 ? 1 : 0;
      g.fillStyle = enc((out ? 0.42 : 0.66) * (0.85 + 0.3 * Math.abs(c)) + (rand() - 0.5) * 0.04, out ? 0.85 : 0.1);
      g.beginPath(); g.moveTo(x0j - hw, y0); g.lineTo(x1j - hw, y1 + 0.6); g.lineTo(x1j + hw, y1 + 0.6); g.lineTo(x0j + hw, y0); g.closePath(); g.fill();
    }
  }
}
// THE BANYAN's leaves: big oval leathery leaves, glossy (a soft light streak on each), dark, close together
function figPaint(g, rand, w, h, low) { broadClump(g, rand, w, h, { shape: 'oval', leaf: 0.14, aspect: 0.56, count: 190, blobs: 7, spread: 0.25, blobR: 0.15, yellowBias: 0.3, stalk: 0.12, gloss: 0.45, low }); }
// A BANYAN's AERIAL ROOTS (laid down a strand by the grower): a bundle of thin brown cords hanging from the top middle,
// nearly straight, a few splitting into two, thinning to wisps toward the bottom
function aerialRootsPaint(g, rand, w, h, low) {
  const k = w / 128; g.lineCap = 'round';
  for (let i = 0; i < (low ? 8 : 14); i++) {
    const x0 = w / 2 + (rand() - 0.5) * w * 0.36, L = h * (0.55 + 0.43 * rand()), lean = (rand() - 0.5) * w * 0.3, lum = 0.32 + rand() * 0.3, wd = (low ? 9 : 6.5) * k * (0.7 + rand() * 0.6), N = 30;
    const at = (f) => [x0 + lean * f * f + Math.sin(f * 9 + i) * 1.5 * k, 2 * k + f * (L - 4 * k)];
    for (let j = 0; j < N; j++) { const f = j / N, a = at(f), b = at((j + 1) / N); g.strokeStyle = enc(lum * (0.9 + 0.2 * f), 0.3 + 0.4 * f); g.lineWidth = Math.max(0.8 * k, wd * (1 - 0.65 * f)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
    if (rand() < 0.5) { const f0 = 0.4 + rand() * 0.3, a = at(f0), dx = (rand() - 0.5) * w * 0.3; g.strokeStyle = enc(lum, 0.5); g.lineWidth = Math.max(0.8 * k, wd * 0.45); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(a[0] + dx * 0.3, a[1] + (L - a[1]) * 0.4, a[0] + dx, a[1] + (L - a[1]) * 0.85); g.stroke(); }
  }
}
// REDBUD in flower: a bare dark twig crossing the picture and forking, crowded all along with tight clusters of small
// pea-like flowers on short stalks, a few buds (the twig in the third colour, the flowers between the shade and light)
function redbudBloomPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), k = S / 256; g.lineCap = 'round';
  const main = bez([w * 0.04, h * (0.6 + rand() * 0.2)], [w * 0.5, h * (0.4 + (rand() - 0.5) * 0.2)], [w * 0.96, h * (0.3 + rand() * 0.2)], 10), forks = [main];
  for (let i = 0; i < 3; i++) { const p = main[3 + i * 2], a = -0.8 - rand() * 0.9 + (i % 2) * 1.9, L = S * (0.18 + rand() * 0.12); forks.push(bez(p, [p[0] + Math.cos(a) * L * 0.5 + 4 * k, p[1] + Math.sin(a) * L * 0.5], [p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L], 6)); }
  forks.forEach((f, i) => twig(g, f, (i ? 4 : 7) * k, (i ? 1.6 : 3) * k, 0.3));
  const fl = [];
  for (const f of forks) for (let j = 1; j < f.length; j++) { if (rand() < 0.15) continue; const n = low ? 3 : 4 + Math.floor(rand() * 4); for (let q = 0; q < n; q++) { const a = rand() * TAU, d = (3 + rand() * 9) * k; fl.push({ x: f[j][0] + Math.cos(a) * d, y: f[j][1] + Math.sin(a) * d * 0.8, a: a + (rand() - 0.5) * 1.2, r: (5 + rand() * 3) * k * (low ? 1.3 : 1), depth: rand(), bud: rand() < 0.18 }); } }
  fl.sort((p, q) => p.depth - q.depth);
  for (const f of fl) {
    if (f.x < 4 * k || f.x > w - 4 * k || f.y < 4 * k || f.y > h - 4 * k) continue;
    const lum = 0.32 + 0.36 * f.depth;
    g.save(); g.translate(f.x, f.y); g.rotate(f.a);
    if (f.bud) { g.fillStyle = enc(lum * 0.8, 0.15); g.beginPath(); g.ellipse(0, 0, f.r * 0.55, f.r * 0.32, 0, 0, TAU); g.fill(); }
    else {          // a pea flower seen any way: the upright banner behind, two wings and the keel in front
      g.fillStyle = enc(lum * 0.78, 0.45); g.beginPath(); g.ellipse(f.r * 0.1, 0, f.r * 0.62, f.r * 0.5, 0, 0, TAU); g.fill();
      g.fillStyle = enc(lum, 0.95); g.beginPath(); g.ellipse(f.r * 0.32, -f.r * 0.18, f.r * 0.42, f.r * 0.26, -0.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(f.r * 0.32, f.r * 0.18, f.r * 0.42, f.r * 0.26, 0.4, 0, TAU); g.fill();
      g.fillStyle = enc(lum * 1.15, 0.7); g.beginPath(); g.ellipse(f.r * 0.45, 0, f.r * 0.22, f.r * 0.12, 0, 0, TAU); g.fill();
    }
    g.restore();
  }
}
// DOGWOOD in flower from above: open flowers of four broad bracts, each notched at its tip, round a small green knob of the
// true flowers, spaced apart; the back ones in shade
function dogwoodBloomPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), r = S * 0.17, list = [];          // (four flowers, each four bracts with clear gaps between them, so a flower reads as a cross, not a ball: FLORA BROADLEAF 2 critic)
  for (let i = 0, tries = 0; i < 4 && tries < 600; tries++) { const a = rand() * TAU, d = Math.pow(rand(), 0.6) * S * 0.3, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.9; if (list.some((q) => Math.hypot(q.x - x, q.y - y) < r * 1.5)) continue; list.push({ x, y, depth: rand(), k: 0.85 + rand() * 0.3 }); i++; }
  list.sort((p, q) => p.depth - q.depth);
  for (const f of list) flowerTop(g, rand, f.x, f.y, r * f.k * (low ? 1.15 : 1), { n: 4, notch: true, wide: low ? 0.62 : 0.52, lum: 0.4 + 0.22 * Math.pow(f.depth, 0.8), squash: 0.8 + 0.2 * rand(), mid: 0.17, dots: low ? 0 : 7 });
}
// JACARANDA in flower: loose cones of small trumpet flowers, each on its thin stalk off a branched stem, nodding out and
// down, open mouths paler, the sky between
function paniclePaint(g, rand, w, h, low) {
  const S = Math.min(w, h), k = S / 256; g.lineCap = 'round';
  const fl = [];
  for (let c = 0; c < 3; c++) {
    const bx = w * (0.26 + 0.24 * c + (rand() - 0.5) * 0.08), by = h * (0.12 + rand() * 0.06), tx = bx + (rand() - 0.5) * w * 0.14, ty = h * (0.74 + rand() * 0.14);          // (hanging: the cluster's foot at the top, drooping down: FLORA BROADLEAF 2 critic)
    g.strokeStyle = enc(0.3, 0.4, 1); g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
    for (let j = 0; j < (low ? 10 : 18); j++) { const f = j / 17, px = bx + (tx - bx) * f, py = by + (ty - by) * f, wd = S * 0.22 * (1 - f * 0.55) * (0.5 + rand() * 0.6); for (const sd of [-1, 1, 0]) { if (rand() < 0.15) continue; const ex = px + sd * wd, ey = py + (rand() - 0.2) * 10 * k; g.strokeStyle = enc(0.3, 0.4, 1); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke(); fl.push({ x: sd ? ex : px + (rand() - 0.5) * 8 * k, y: ey, a: Math.PI / 2 + (sd || (rand() - 0.5)) * (0.4 + rand() * 0.7), r: S * (0.042 + rand() * 0.015) * (low ? 1.3 : 1), depth: rand() }); } }
  }
  fl.sort((p, q) => p.depth - q.depth);
  for (const f of fl) {
    if (f.x < 5 * k || f.x > w - 5 * k || f.y < 5 * k || f.y > h - 5 * k) continue;
    const lum = 0.34 + 0.34 * f.depth, L = f.r * 1.6;
    g.save(); g.translate(f.x, f.y); g.rotate(f.a);
    g.fillStyle = enc(lum * 0.8, 0.35); g.beginPath(); g.moveTo(0, -f.r * 0.12); g.quadraticCurveTo(L * 0.6, -f.r * 0.18, L, -f.r * 0.5); g.lineTo(L, f.r * 0.5); g.quadraticCurveTo(L * 0.6, f.r * 0.18, 0, f.r * 0.12); g.closePath(); g.fill();          // (the tube, flaring)
    g.fillStyle = enc(lum * 1.05, 0.95); g.beginPath(); g.ellipse(L, 0, f.r * 0.24, f.r * 0.56, 0, 0, TAU); g.fill();          // (its open mouth, five lobes in one soft round)
    if (!low) { g.fillStyle = enc(lum * 1.35, 0.6, 0, 0.6); g.beginPath(); g.ellipse(L, 0, f.r * 0.1, f.r * 0.22, 0, 0, TAU); g.fill(); }
    g.restore();
  }
}
// JACARANDA leaves: fern-like, twice divided: a stalk, pairs of side stalks along it, each set with a row of tiny leaflets,
// several leaves spreading from thin twigs, airy, seen from the side (finer and more leafy than the acacia's lace)
function jacarandaPaint(g, rand, w, h, low) {
  const S = w, k = S / 512, c = [w / 2, h * 0.42]; g.lineCap = 'round';
  const fern = (x, y, a, L, lum, yel) => {
    const pairs = low ? 6 : 12;
    g.strokeStyle = enc(lum * 0.75, yel * 0.6, 0.4); g.lineWidth = 1.4 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    for (let i = 1; i <= pairs; i++) for (const sd of [-1, 1]) {
      const t = i / (pairs + 0.5), px = x + Math.cos(a) * L * t, py = y + Math.sin(a) * L * t, b = a + sd * (0.95 + rand() * 0.2), l = L * 0.3 * (1 - 0.55 * t) * (0.8 + 0.4 * rand());
      if (low) { g.strokeStyle = enc(lum, yel); g.lineWidth = 4.2 * k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); continue; }
      g.strokeStyle = enc(lum * 0.85, yel); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke();
      for (let j = 1; j <= 9; j++) { const u = j / 9.5, qx = px + Math.cos(b) * l * u, qy = py + Math.sin(b) * l * u; for (const s2 of [-1, 1]) { const e = b + s2 * 1.05, ll = (6.5 - 2.5 * u) * k; g.strokeStyle = enc(lum * (0.88 + rand() * 0.28), clamp01(yel + (rand() - 0.5) * 0.2)); g.lineWidth = 1.7 * k; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + Math.cos(e) * ll, qy + Math.sin(e) * ll); g.stroke(); } }
    }
  };
  const twigs = [];
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 4 - 0.5) * 2.6 + (rand() - 0.5) * 0.4, L = S * (0.18 + rand() * 0.1); twigs.push(bez(c, [c[0] + Math.cos(a) * L * 0.5, c[1] + Math.sin(a) * L * 0.5 + 6 * k], [c[0] + Math.cos(a) * L, c[1] + Math.sin(a) * L], 6)); }
  for (const t of twigs) twig(g, t, 4.5 * k, 1.5 * k, 0.38);
  const leaves = [];
  for (const t of twigs) for (let j = 2; j <= 6; j += 1) for (const sd of [-1, 1]) { if (rand() < 0.35) continue; const p = t[j], q = t[j - 1], dir = Math.atan2(p[1] - q[1], p[0] - q[0]), a0 = dir + sd * (0.5 + rand() * 0.6) + 0.25, dn = Math.PI / 2 + Math.sign(Math.cos(a0)) * 0.9; leaves.push({ x: p[0], y: p[1], a: a0 + Math.atan2(Math.sin(dn - a0), Math.cos(dn - a0)) * 0.5,          // (the fronds droop, half way toward hanging: a lacy fall, not a star: FLORA BROADLEAF 2 critic)
 L: S * (0.15 + rand() * 0.07), depth: rand() }); }
  leaves.sort((p, q) => p.depth - q.depth);
  for (const l of leaves) { const e = [l.x + Math.cos(l.a) * l.L * 1.15, l.y + Math.sin(l.a) * l.L * 1.15]; if (e[0] < 10 * k || e[0] > w - 10 * k || e[1] < 10 * k || e[1] > h - 10 * k) continue; fern(l.x, l.y, l.a, l.L, 0.34 + 0.4 * l.depth, 0.3 + 0.4 * rand()); }
}
// a bunch of flat seed pods hanging from one point, each a long thin oblong with the seeds showing as bumps along it
// (a redbud's, as fruit after the flowers: FLORA BROADLEAF 2)
function podsPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), n = low ? 4 : 6; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i / (n - 1) - 0.5) * 1.1 + (rand() - 0.5) * 0.2, L = S * (0.55 + rand() * 0.2), x0 = w / 2, y0 = h * 0.1, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L, wd = S * (low ? 0.11 : 0.085), lum = 0.55 + rand() * 0.35;
    g.strokeStyle = enc(0.3, 0.5, 1); g.lineWidth = Math.max(1, S * 0.015); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * S * 0.08, y0 + Math.sin(a) * S * 0.08); g.stroke();
    const nx = -Math.sin(a), ny = Math.cos(a), sx = x0 + Math.cos(a) * S * 0.08, sy = y0 + Math.sin(a) * S * 0.08;
    g.fillStyle = enc(lum, 0.35); g.beginPath(); g.moveTo(sx, sy);
    g.quadraticCurveTo(sx + (x1 - sx) * 0.5 + nx * wd, sy + (y1 - sy) * 0.5 + ny * wd, x1, y1); g.quadraticCurveTo(sx + (x1 - sx) * 0.5 - nx * wd * 0.8, sy + (y1 - sy) * 0.5 - ny * wd * 0.8, sx, sy); g.fill();
    if (!low) for (let k = 1; k < 6; k++) { const t = k / 6.2; g.fillStyle = enc(lum * 0.78, 0.6); g.beginPath(); g.ellipse(sx + (x1 - sx) * t + nx * wd * 0.12, sy + (y1 - sy) * t + ny * wd * 0.12, wd * 0.26, wd * 0.2, a, 0, TAU); g.fill(); }
  }
}
// ------------------------------------------------------------------ FLORA GROUND: the atlas's second page
// A monkey puzzle shoot from the side: a thick rope, its leaves stiff overlapping triangles in a close spiral, each pointing
// up and out, lit along one edge, the tips standing out past the rope's outline (crossed cards along every branch)
function araucariaPaint(g, rand, w, h, low) {
  const k = w / 128, cx = w / 2, R = w * 0.2, items = [], rows = low ? 14 : 24;
  for (let i = 0; i < rows; i++) for (let j = 0; j < 5; j++) {
    const y = h * (0.98 - 0.94 * (i + (j % 2) * 0.5) / rows), a = (j / 5) * TAU + i * 0.9 + (rand() - 0.5) * 0.3, s = Math.sin(a), c = Math.cos(a);
    items.push({ y, x: cx + s * R * 0.8, z: c, s, len: h / rows * (2.2 + rand() * 0.5) * (i > rows - 3 ? 0.7 : 1), wid: R * (0.75 + rand() * 0.2) * (i > rows - 3 ? 0.7 : 1) });
  }
  items.sort((p, q) => p.z - q.z);
  g.fillStyle = enc(0.18, 0.2); g.beginPath(); g.ellipse(cx, h * 0.5, R * 0.95, h * 0.5, 0, 0, TAU); g.fill();          // (the rope's dark heart, so the leaves never show sky between them)
  for (const it of items) {
    const tilt = it.s * 0.55, tip = [it.x + Math.sin(tilt) * it.len * 0.9 + it.s * R * 0.5, it.y - Math.cos(tilt) * it.len], lum = (0.24 + 0.42 * (it.z * 0.5 + 0.5)) * (0.88 + rand() * 0.24), yel = 0.25 + 0.4 * (it.z * 0.5 + 0.5) * rand();
    const L = [it.x - it.wid * 0.5, it.y], Rr = [it.x + it.wid * 0.5, it.y + it.len * 0.08];
    g.fillStyle = enc(lum, yel); g.beginPath(); g.moveTo(L[0], L[1]); g.quadraticCurveTo((L[0] + tip[0]) / 2 - it.wid * 0.06, (L[1] + tip[1]) / 2, tip[0], tip[1]); g.quadraticCurveTo((Rr[0] + tip[0]) / 2 + it.wid * 0.08, (Rr[1] + tip[1]) / 2, Rr[0], Rr[1]); g.closePath(); g.fill();
    if (low) continue;
    g.strokeStyle = enc(Math.min(1, lum * 1.45), Math.min(1, yel + 0.25), 0, 0.7); g.lineWidth = 1.1 * k; g.beginPath(); g.moveTo(it.x - it.wid * 0.2, it.y - it.len * 0.05); g.lineTo(tip[0], tip[1]); g.stroke();          // (the lit keel)
    g.strokeStyle = enc(lum * 0.55, yel * 0.6, 0, 0.6); g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(Rr[0], Rr[1]); g.lineTo(tip[0], tip[1]); g.stroke();
    g.fillStyle = enc(0.62, 0.55, 1); g.beginPath(); g.arc(tip[0], tip[1], 0.9 * k, 0, TAU); g.fill();          // (the sharp brown tip, the third colour)
  }
}
// Yew: flat sprays of soft needles in two rows along thin green twigs, the sprays overlapping round the middle with the sky
// between them at the edge; most needles dark and glossy from above, a few sprays turned to show the paler two-banded
// underside; the twigs in the third colour
function yewPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), k = S / 512, cx = w / 2, cy = h / 2, sprays = [], n = low ? 9 : 17;
  for (let i = 0; i < n; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * S * 0.18; sprays.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, a: a + (rand() - 0.5) * 1.2, L: S * (0.26 + rand() * 0.14), depth: rand(), turned: rand() < 0.15 }); }
  sprays.sort((p, q) => p.depth - q.depth);
  g.lineCap = 'round';
  const inside = (x, y, m) => x > m && x < w - m && y > m && y < h - m;
  for (const sp of sprays) {
    const twigs = [{ x: sp.x, y: sp.y, a: sp.a, L: sp.L, w: 3.2 }];
    for (let j = 0; j < (low ? 2 : 4); j++) { const u = 0.2 + 0.6 * (j + rand() * 0.5) / 4, sd = j % 2 ? 1 : -1; twigs.push({ x: sp.x + Math.cos(sp.a) * sp.L * u, y: sp.y + Math.sin(sp.a) * sp.L * u, a: sp.a + sd * (0.55 + rand() * 0.3), L: sp.L * (0.45 - 0.2 * u) * (0.8 + rand() * 0.4), w: 2.2 }); }
    const lum0 = (0.24 + 0.36 * sp.depth) * (sp.turned ? 1.45 : 1), yel0 = sp.turned ? 0.62 : 0.18 + 0.25 * sp.depth;
    for (const t of twigs) {
      const steps = Math.max(4, Math.round(t.L / (6.5 * k * (low ? 1.6 : 1))));
      for (let s = 1; s <= steps; s++) {
        const u = s / steps, x = t.x + Math.cos(t.a) * t.L * u, y = t.y + Math.sin(t.a) * t.L * u, nl = S * 0.045 * (1 - 0.45 * Math.pow(u, 3)) * (0.85 + rand() * 0.3) * (low ? 1.3 : 1);
        for (const sd of [-1, 1]) {
          const na = t.a + sd * (1.25 + (rand() - 0.5) * 0.25) - sd * 0.25 * u, ex = x + Math.cos(na) * nl, ey = y + Math.sin(na) * nl; if (!inside(ex, ey, 4 * k)) continue;
          const lum = lum0 * (0.85 + rand() * 0.3), mid = [x + Math.cos(na + sd * -0.15) * nl * 0.5, y + Math.sin(na + sd * -0.15) * nl * 0.5];
          g.fillStyle = enc(lum, yel0 + (rand() - 0.5) * 0.12); ribbon(g, bez([x, y], mid, [ex, ey], 6), (q) => (low ? 3.4 : 2.3) * k * Math.pow(Math.sin(Math.PI * Math.min(1, 0.15 + q * 0.9)), 0.5));
          if (!low && !sp.turned) { g.strokeStyle = enc(Math.min(1, lum * 1.5), yel0 + 0.2, 0, 0.45); g.lineWidth = 0.8 * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mid[0], mid[1], ex, ey); g.stroke(); }          // (the gloss along each needle)
        }
      }
      if (inside(t.x + Math.cos(t.a) * t.L, t.y + Math.sin(t.a) * t.L, 4 * k)) twig(g, [[t.x, t.y], [t.x + Math.cos(t.a) * t.L, t.y + Math.sin(t.a) * t.L]], t.w * k, 1.2 * k, 0.4);
    }
  }
}
// Pampas grass: a bundle of many long thin blades from its foot, nearly parallel, each curving its own way a little, of
// uneven lengths, a pale midrib, the tips fine; a few dry straw ones among them (the third colour), as a real clump keeps
// its old blades (a card the grower lays up from the crown and curls over into the fountain: `arch`, FLORA GROUND FIX)
function pampasPaint(g, rand, w, h, low) {
  const k = w / 128, n = low ? 9 : 22, items = [];
  for (let i = 0; i < n; i++) items.push({ a: ((i + 0.5) / n - 0.5) * 0.3 + (rand() - 0.5) * 0.06, len: h * (0.62 + rand() * 0.37), bow: (rand() - 0.5) * 0.22, depth: rand(), dry: rand() < 0.16 ? 0.55 + rand() * 0.4 : 0, wd: (low ? 8 : 4.2) * k * (0.75 + rand() * 0.45) });
  items.sort((p, q) => p.depth - q.depth);
  for (const b of items) {
    const x0 = w / 2 + (rand() - 0.5) * w * 0.16, p0 = [x0, h * 0.998], p2 = [Math.max(3 * k, Math.min(w - 3 * k, x0 + Math.sin(b.a) * b.len)), h - Math.cos(b.a) * b.len], p1 = [(p0[0] + p2[0]) / 2 + b.bow * w * 0.3, (p0[1] + p2[1]) / 2];
    const line = bez(p0, p1, p2, 18), tone = 0.36 + 0.5 * b.depth, yel = 0.2 + rand() * 0.4, hw = (t) => b.wd * 0.5 * Math.pow(1 - t, 0.85) * Math.min(1, 0.6 + t * 4);
    const grad = g.createLinearGradient(0, h, 0, p2[1]); grad.addColorStop(0, enc(tone * 0.7, yel * 0.7, b.dry)); grad.addColorStop(0.5, enc(tone, yel, b.dry)); grad.addColorStop(1, enc(Math.min(1, tone * 1.15), Math.min(1, yel + 0.15), Math.min(1, b.dry + 0.25)));
    g.fillStyle = enc(tone * 0.72, yel, b.dry); ribbon(g, line, (t) => hw(t) + 0.5 * k * (1 - t));
    g.fillStyle = grad; ribbon(g, line, hw);
    if (!low) { g.fillStyle = enc(Math.min(1, tone * 1.35), Math.min(1, yel + 0.3), b.dry, 0.55); ribbon(g, line, (t) => hw(t) * 0.18); }
  }
}
// Blue fescue: a narrow fan of hair-fine stiff blades from one foot, each a little curved, rolled so it shows a lit edge
// and a shaded one; a few blades a little paler and drier at the tip
function fescuePaint(g, rand, w, h, low) {
  const k = w / 128, n = low ? 18 : 48, items = [];
  for (let i = 0; i < n; i++) items.push({ a: (rand() + rand() - 1) * 0.36, len: h * (0.72 + rand() * 0.27), bow: (rand() - 0.5) * 0.35, depth: rand(), dry: rand() < 0.15 });
  items.sort((p, q) => p.depth - q.depth); g.lineCap = 'round';
  for (const b of items) {
    const p0 = [w / 2 + (rand() - 0.5) * 4 * k, h * 0.995], p2 = [Math.max(3 * k, Math.min(w - 3 * k, w / 2 + Math.sin(b.a) * b.len)), h - Math.cos(b.a) * b.len], p1 = [(p0[0] + p2[0]) / 2 + b.bow * w * 0.2, (p0[1] + p2[1]) / 2];
    const tone = 0.36 + 0.5 * b.depth, line = bez(p0, p1, p2, 12), hw = (t) => (low ? 1.8 : 0.8) * k * Math.pow(1 - t, 0.5) * Math.min(1, 0.7 + t * 3);
    g.fillStyle = enc(tone * 0.6, 0.2); ribbon(g, line, (t) => hw(t) + 0.35 * k);
    const grad = g.createLinearGradient(0, h, 0, p2[1]); grad.addColorStop(0, enc(tone * 0.75, 0.15)); grad.addColorStop(0.6, enc(tone, 0.3)); grad.addColorStop(1, enc(Math.min(1, tone * 1.1), b.dry ? 0.5 : 0.35, b.dry ? 0.8 : 0));
    g.fillStyle = grad; ribbon(g, line, hw);
  }
}
// HEADS4 in cells.js: a pampas plume (left half: a tall soft feather of silky florets round a stiff rachis, widest a third
// of the way up, drawn to a point, the side branches drooping a little; lit on one side), a fescue's seed panicle (the
// third quarter: short branches pressed to the stalk, small tan spikelets) and a clover head (the last quarter's top: a
// round ball of tiny pea florets, the lowest turned down and browning). Florets in the flower's colours, stalks in the third.
function heads4Paint(g, rand, w, h, low) {
  const k = w / 256; g.lineCap = 'round';
  const inCell = (x0, x1, y0, y1, fn) => { g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
  inCell(0, w / 2, 0, h, (W, H) => { const cx = W / 2, foot = H * 0.995, base = H * 0.86, top = H * 0.02;
    g.strokeStyle = enc(0.5, 0.4, 1); g.lineWidth = 3.2 * k; g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx, top + H * 0.08); g.stroke();
    const half = (y) => { const t = (base - y) / (base - top); return W * 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.75))), 0.85) * (t > 0.92 ? (1 - t) / 0.08 * 0.6 + 0.4 : 1); };
    const N = low ? 260 : 900, list = [];
    for (let i = 0; i < N; i++) { const y = top + Math.pow(rand(), 0.9) * (base - top), hw = half(y), u = rand() * 2 - 1; list.push({ y, u, hw, z: rand() }); }
    list.sort((p, q) => p.z - q.z);
    for (const f of list) { const sd = f.u >= 0 ? 1 : -1, x0 = cx + f.u * f.hw * 0.25, l = f.hw * (0.5 + 0.6 * Math.abs(f.u)) + 4 * k, a = -Math.PI / 2 + sd * (0.35 + 0.6 * Math.abs(f.u)), ex = x0 + Math.cos(a) * l, ey = f.y + Math.sin(a) * l * 0.6 + l * 0.25 * Math.abs(f.u);
      const lum = (0.45 + 0.45 * f.z) * (1 - 0.18 * (sd < 0 ? 1 : 0)) * (1 - 0.15 * Math.abs(f.u)); g.strokeStyle = enc(lum, 0.3 + 0.7 * f.z * (sd > 0 ? 1 : 0.6), 0, low ? 1 : 0.55 + 0.4 * f.z); g.lineWidth = (low ? 3.4 : 1.6 + rand() * 1.2) * k;
      g.beginPath(); g.moveTo(x0, f.y); g.quadraticCurveTo(x0 + (ex - x0) * 0.5, f.y - l * 0.3, ex, ey); g.stroke(); }
  });
  inCell(w / 2, w * 0.75, 0, h, (W, H) => { const cx = W / 2, foot = H * 0.995, top = H * 0.04;
    g.strokeStyle = enc(0.5, 0.5, 1); g.lineWidth = 1.8 * k; g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx, top); g.stroke();
    for (let y = top + H * 0.02; y < H * 0.62; y += H * (low ? 0.05 : 0.028)) for (const sd of [-1, 1]) { if (rand() < 0.25) continue; const l = W * (0.12 + rand() * 0.18), ex = cx + sd * l, ey = y - l * 1.4;
      g.strokeStyle = enc(0.48, 0.6, 1); g.lineWidth = 1.1 * k; g.beginPath(); g.moveTo(cx, y); g.lineTo(ex, Math.max(2 * k, ey)); g.stroke();
      g.fillStyle = enc(0.42 + rand() * 0.3, 0.5 + rand() * 0.5); g.beginPath(); g.ellipse(ex, Math.max(4 * k, ey), 2.4 * k * (low ? 1.5 : 1), 5.5 * k * (low ? 1.3 : 1), sd * 0.35, 0, TAU); g.fill(); }
  });
  inCell(w * 0.75, w, 0, h * 0.25, (W, H) => { const cx = W / 2, cy = H * 0.48, R = W * 0.4;
    g.strokeStyle = enc(0.45, 0.5, 1); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, cy); g.stroke();
    const list = []; for (let i = 0; i < (low ? 40 : 130); i++) { const a = rand() * TAU, d = Math.sqrt(rand()); list.push({ a, d, x: cx + Math.cos(a) * d * R, y: cy + Math.sin(a) * d * R * 0.95, low: Math.sin(a) * d }); }
    list.sort((p, q) => q.d - p.d);
    for (const f of list) { const old = f.low > 0.55, lum = (0.5 + 0.35 * (1 - f.d) - 0.15 * f.low) * (0.9 + rand() * 0.2), a = f.a + (old ? 0.6 : 0) + (rand() - 0.5) * 0.5;
      g.fillStyle = old ? enc(lum * 0.75, 0.15, 1) : enc(lum, 0.4 + 0.6 * (1 - f.d)); g.save(); g.translate(f.x, f.y); g.rotate(a); g.beginPath(); g.ellipse(R * 0.12, 0, R * (low ? 0.2 : 0.15), R * (low ? 0.09 : 0.06), 0, 0, TAU); g.fill(); g.restore(); }
  });
}
// A papyrus head from the side: fine green rays burst from one point a third of the way up the picture, more up and out
// than down, each drooping under its own weight the further out it reaches, and ending in a small fork of thread-like
// bracts; the near rays lit, the far ones and those under the mop shaded (the burst's point at 0.33 of the height: a cross
// rule's `sink` of 0.33 sets it on the stalk's tip)
function papyrusPaint(g, rand, w, h, low) {
  const k = w / 256, P = [w / 2, h * 0.67], items = [], n = low ? 60 : 150; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const up = rand(), a = -Math.PI / 2 + (rand() * 2 - 1) * (0.45 + 2.0 * Math.pow(up, 1.2)), z = rand(); items.push({ a, z, len: h * (0.4 + rand() * 0.16) * (1 - 0.25 * Math.max(0, Math.sin(a))) }); }
  items.sort((p, q) => p.z - q.z);
  for (const r of items) {
    const out = Math.abs(Math.cos(r.a)), droop = r.len * (0.18 + 0.42 * out), mid = [P[0] + Math.cos(r.a) * r.len * 0.55, P[1] + Math.sin(r.a) * r.len * 0.55 + droop * 0.2];
    let end = [P[0] + Math.cos(r.a) * r.len, P[1] + Math.sin(r.a) * r.len + droop]; end = [Math.max(4 * k, Math.min(w - 4 * k, end[0])), Math.max(4 * k, Math.min(h - 3 * k, end[1]))];
    const lum = (0.3 + 0.5 * r.z) * (Math.sin(r.a) > 0.2 ? 0.75 : 1), yel = 0.35 + 0.5 * r.z;
    g.strokeStyle = enc(lum, yel); g.lineWidth = (low ? 2.2 : 0.8) * k; g.beginPath(); g.moveTo(P[0], P[1]); g.quadraticCurveTo(mid[0], mid[1], end[0], end[1]); g.stroke();
    const ea = Math.atan2(end[1] - mid[1], end[0] - mid[0]);
    for (let j = 0; j < (low ? 2 : 3); j++) { const ba = ea + (j - 1) * 0.5 + (rand() - 0.5) * 0.3, bl = (low ? 9 : 7 + rand() * 6) * k; g.strokeStyle = enc(Math.min(1, lum * 1.15), Math.min(1, yel + 0.15)); g.lineWidth = (low ? 2.2 : 1) * k;
      g.beginPath(); g.moveTo(end[0], end[1]); g.lineTo(Math.max(2 * k, Math.min(w - 2 * k, end[0] + Math.cos(ba) * bl)), Math.max(2 * k, Math.min(h - 2 * k, end[1] + Math.sin(ba) * bl))); g.stroke(); }
  }
  g.fillStyle = enc(0.3, 0.3); g.beginPath(); g.arc(P[0], P[1], 4 * k, 0, TAU); g.fill();
}
// A white clover leaf from above: three round leaflets from the top of a short stalk, each finely toothed, with the pale
// chevron across it and fine veins out to the edge
function cloverPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h * 0.5, L = h * 0.24; g.lineCap = 'round';
  g.strokeStyle = enc(0.45, 0.45); g.lineWidth = w * 0.035; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, cy); g.stroke();
  for (const [a, lum] of [[-Math.PI / 2 - 2.1, 0.5], [-Math.PI / 2 + 2.1, 0.54], [-Math.PI / 2, 0.58]]) {
    g.save(); g.translate(cx, cy); g.rotate(a);
    const leaflet = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU, r = L * (1 + 0.025 * Math.sin(t * 22)), x = L * 0.95 + Math.cos(t) * r, y = Math.sin(t) * r * 0.86; if (x < L * 0.05) { if (i === 0) g.moveTo(L * 0.05, 0); else g.lineTo(L * 0.05 + (x - L * 0.05) * 0.2, y * 0.3); } else if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.closePath(); };
    const gr = g.createLinearGradient(0, 0, L * 1.9, 0); gr.addColorStop(0, enc(lum * 0.75, 0.35)); gr.addColorStop(1, enc(lum * 1.08, 0.55));
    g.fillStyle = gr; leaflet(); g.fill();
    if (!low) {
      g.save(); leaflet(); g.clip();
      g.strokeStyle = enc(Math.min(1, lum * 1.6), 0.2, 0, 0.55); g.lineWidth = L * 0.16; g.beginPath(); g.moveTo(L * 0.95 - L * 0.12, -L * 0.62); g.lineTo(L * 1.25, 0); g.lineTo(L * 0.95 - L * 0.12, L * 0.62); g.stroke();          // (the pale chevron)
      g.strokeStyle = enc(lum * 0.78, 0.3, 0, 0.45); g.lineWidth = 0.8; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(L * 0.1, 0); g.lineTo(L * 0.95 + Math.cos(i * 0.36) * L * 0.95, Math.sin(i * 0.36) * L * 0.86); g.stroke(); }
      g.restore();
    }
    g.restore();
  }
}
// An ivy leaf: dark and glossy, three to five pointed triangular lobes (the middle one longest), a heart-shaped foot round
// the stalk, pale veins running from the foot of the blade out into each lobe, a little lighter at the rim, a glint
// one ivy leaf, its stalk's top at (cx, foot), the blade up the page, S its length; `tone` a little lighter or darker;
// `five`: five lobes, else three (the two at the foot only small shoulders)   (FLORA GROUND FIX: pointed lobes, not an oak's)
function ivyLeaf(g, cx, foot, S, low, tone = 1, five = true) {
  const body = 0.46, lobes = five ? [[0, 1, 0.9], [-1.05, 0.76, 0.72], [1.05, 0.76, 0.72], [-2.05, 0.54, 0.6], [2.05, 0.54, 0.6]] : [[0, 1, 0.95], [-1.1, 0.7, 0.8], [1.1, 0.7, 0.8], [-2.1, 0.44, 0.6], [2.1, 0.44, 0.6]];
  const rAt = (a) => { let r = body * (0.7 + 0.3 * Math.cos(a * 0.5)); for (const [la, ll, lw] of lobes) { const d = Math.abs(a - la); if (d < lw) r = Math.max(r, ll - (ll - body) * Math.pow(d / lw, 0.85)); } return r; };          // (each lobe a triangle from its point down to the blade's body: shallow notches between, as an ivy's, not a maple's)
  const outline = () => { g.beginPath(); const pts = []; for (let i = 0; i <= 140; i++) { const a = -2.6 + i / 140 * 5.2, r = rAt(a); pts.push([cx + Math.sin(a) * r * S, foot - S * 0.05 - Math.cos(a) * r * S]); }
    pts.push([cx + S * 0.08, foot + S * 0.02], [cx, foot - S * 0.06], [cx - S * 0.08, foot + S * 0.02]); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); };
  const gr = g.createRadialGradient(cx - S * 0.12, foot - S * 0.4, S * 0.05, cx, foot - S * 0.3, S * 0.95); gr.addColorStop(0, enc(0.56 * tone, 0.26)); gr.addColorStop(0.65, enc(0.42 * tone, 0.2)); gr.addColorStop(1, enc(0.52 * tone, 0.42));
  g.fillStyle = gr; outline(); g.fill();
  if (low) return;
  g.save(); outline(); g.clip();
  g.strokeStyle = enc(0.74, 0.45, 0, 0.6); g.lineCap = 'round';
  for (const [la, ll] of lobes) { const ux = Math.sin(la), uy = -Math.cos(la), L = (ll + 0.25) * S * 0.92; g.lineWidth = Math.max(0.8, S * 0.03); g.beginPath(); g.moveTo(cx, foot - S * 0.05); g.lineTo(cx + ux * L, foot - S * 0.05 + uy * L); g.stroke();
    for (const sd of [-1, 1]) for (let q = 1; q <= 2; q++) { const u = q / 3.2, bx = cx + ux * L * u, by = foot - S * 0.05 + uy * L * u, a2 = la + sd * 0.75; g.lineWidth = Math.max(0.5, S * 0.016); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.sin(a2) * S * 0.15, by - Math.cos(a2) * S * 0.15); g.stroke(); } }
  const sh = g.createRadialGradient(cx - S * 0.18, foot - S * 0.5, 0, cx - S * 0.18, foot - S * 0.5, S * 0.42); sh.addColorStop(0, enc(0.95, 0.35, 0, 0.4)); sh.addColorStop(1, enc(0.95, 0.35, 0, 0)); g.fillStyle = sh; g.fillRect(cx - S * 2, foot - S * 2, S * 4, S * 4);          // (the gloss)
  g.strokeStyle = enc(0.3 * tone, 0.2, 0, 0.6); g.lineWidth = Math.max(0.6, S * 0.018); outline(); g.stroke();          // (a dark rim, so leaf stands off leaf where they overlap)
  g.restore();
}
// An ivy leaf: dark, glossy, three to five pointed lobes (the middle one longest), pale veins running from the foot of
// the blade out into each lobe, on its stalk from the bottom middle
function ivyPaint(g, rand, w, h, low) {
  const cx = w / 2, foot = h * 0.66; g.lineCap = 'round';
  g.strokeStyle = enc(0.4, 0.35, 1); g.lineWidth = w * 0.03; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, foot); g.stroke();
  ivyLeaf(g, cx, foot, h * 0.56, low);
}
// A patch of ivy on the ground from above: a dark under-layer of older leaves in shade, thin runners crossing it, and on
// top separate glossy lobed leaves, each on its own stalk turned its own way, overlapping a little, each casting a soft
// shadow on what is under it; the patch's edge broken, clear between the outer leaves (cards held up off the ground in
// layers make the carpet: FLORA GROUND FIX)
function ivyMatPaint(g, rand, w, h, low) {
  const S = Math.min(w, h), k = S / 256, runs = [], top = [], under = []; g.lineCap = 'round';
  const inside = (x, y, m) => Math.hypot(x - w / 2, y - h / 2) < S * 0.5 - 4 * k - m;
  for (let i = 0; i < 26; i++) { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * S * 0.34; under.push({ x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r, a: rand() * Math.PI * 2, S: S * (0.13 + rand() * 0.06), five: rand() < 0.6 }); }
  for (const L of under) { if (!inside(L.x, L.y, L.S * 0.75)) continue; g.save(); g.translate(L.x, L.y); g.rotate(L.a); ivyLeaf(g, 0, L.S * 0.4, L.S, true, 0.5 + rand() * 0.15, L.five); g.restore(); }          // (the shaded layer under: darker, flat, no veins)
  for (let r = 0; r < 3; r++) { const a = rand() * Math.PI, c = [w / 2 + (rand() - 0.5) * S * 0.25, h / 2 + (rand() - 0.5) * S * 0.25], L = S * 0.4; runs.push(bez([c[0] - Math.cos(a) * L, c[1] - Math.sin(a) * L], [c[0] + (rand() - 0.5) * S * 0.3, c[1] + (rand() - 0.5) * S * 0.3], [c[0] + Math.cos(a) * L, c[1] + Math.sin(a) * L], 10)); }
  for (const pts of runs) { g.strokeStyle = enc(0.34, 0.4, 1); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const q of pts) g.lineTo(q[0], q[1]); g.stroke();
    for (let i = 1; i < pts.length - 1; i += 2) { const sd = (i >> 1) % 2 ? 1 : -1, t = Math.atan2(pts[i + 1][1] - pts[i - 1][1], pts[i + 1][0] - pts[i - 1][0]) + sd * (1.0 + rand() * 0.7); top.push({ x: pts[i][0], y: pts[i][1], a: t, S: S * (0.15 + rand() * 0.07), z: rand(), five: rand() < 0.65 }); } }
  top.sort((p, q) => p.z - q.z);
  for (const L of top) { const st = L.S * 0.35, ex = L.x + Math.cos(L.a) * st, ey = L.y + Math.sin(L.a) * st; if (!inside(ex + Math.cos(L.a) * L.S * 0.5, ey + Math.sin(L.a) * L.S * 0.5, L.S * 0.68)) continue;
    g.save(); g.translate(ex + 2.5 * k, ey + 3 * k); g.rotate(L.a + Math.PI / 2); g.globalAlpha = 0.45; ivyLeaf(g, 0, 0, L.S, true, 0.12, L.five); g.restore();          // (its shadow on the layer under)
    g.strokeStyle = enc(0.4, 0.45, 1); g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(ex, ey); g.stroke();
    g.save(); g.translate(ex, ey); g.rotate(L.a + Math.PI / 2); ivyLeaf(g, 0, 0, L.S, low, 0.82 + 0.3 * L.z, L.five); g.restore(); }
}

// HEADS5 in cells.js (FLORA FLOWERS 2): the ten flowers of the Plant list. Each in its own box of the 512 x 256 cell:
// bells hang (stalk at the top middle, mouth at the bottom); petals stand on their foot (bottom middle); faces from above
// are centred. The two colours run from the flower's inner colour (0) to its outer (1); the third is its green (bells,
// spike) or its middle (faces).
function heads5Paint(g, rand, w, h, low) {
  const k = w / 640; g.lineCap = 'round'; g.lineJoin = 'round';
  const box = (a, b, c, e, fn) => { const x0 = a * w, x1 = b * w, y0 = c * h, y1 = e * h; g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
  const stalk = (x0, y0, x1, y1, wd, lum = 0.45) => { g.strokeStyle = enc(lum, 0.45, 1); g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // a body of revolution from the side, hanging: its half width at each height (t 0 top .. 1 mouth), lit from the left
  const hang = (W, H, top, bot, half, o = {}) => {
    const cx = W / 2, N = 28, L = [], R = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = top + (bot - top) * t, hw = half(t), bend = (o.bend ?? 0) * W * t * t; L.push([cx - hw + bend, y]); R.push([cx + hw + bend, y]); }
    const gr = g.createLinearGradient(cx - W * 0.45, 0, cx + W * 0.45, 0); gr.addColorStop(0, enc(o.lum * 0.7, o.yel)); gr.addColorStop(0.35, enc(o.lum * 1.08, o.yel)); gr.addColorStop(0.75, enc(o.lum * 0.85, o.yel)); gr.addColorStop(1, enc(o.lum * 0.55, o.yel));
    g.fillStyle = gr; g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const q of L) g.lineTo(q[0], q[1]); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fill();
    // faint lengthwise ribs, the joins of the petals
    if (!low) for (let j = -2; j <= 2; j++) { g.strokeStyle = enc(o.lum * 0.72, o.yel, 0, 0.35); g.lineWidth = 0.9 * k; g.beginPath(); for (let i = 2; i <= N; i++) { const q = L[i], r = R[i], x = q[0] + (r[0] - q[0]) * (0.5 + j * 0.19); i === 2 ? g.moveTo(x, q[1]) : g.lineTo(x, q[1]); } g.stroke(); }
    return { L, R, cx };
  };
  // 1. a foxglove's tube: long, swelling to a wide mouth whose lower lip juts out; inside the mouth the pale throat,
  // spotted dark (seen as the bell hangs and turns)
  box(0, 1 / 10, 0, 0.5, (W, H) => { stalk(W / 2, 0, W / 2, H * 0.1, 2.2 * k);
    g.fillStyle = enc(0.4, 0.4, 1); for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + sd * W * 0.08, H * 0.12, W * 0.06, H * 0.035, sd * 0.6, 0, TAU); g.fill(); }          // (the green calyx)
    const { L, R } = hang(W, H, H * 0.1, H * 0.86, (t) => W * (0.13 + 0.27 * Math.pow(t, 1.4)), { lum: 0.62, yel: 1, bend: 0.04 });
    const ml = L[L.length - 1], mr = R[R.length - 1], mx = (ml[0] + mr[0]) / 2, mw = (mr[0] - ml[0]) / 2;
    g.fillStyle = enc(0.85, 0.05); g.beginPath(); g.ellipse(mx, ml[1] + H * 0.02, mw * 0.92, H * 0.07, 0, 0, TAU); g.fill();          // the throat
    g.fillStyle = enc(0.55, 1); g.beginPath(); g.ellipse(mx + mw * 0.15, ml[1] + H * 0.075, mw * 0.95, H * 0.05, 0.1, 0, Math.PI); g.fill();          // the jutting lower lip
    for (let i = 0; i < (low ? 6 : 16); i++) { const a = rand() * Math.PI, r = Math.sqrt(rand()); g.fillStyle = enc(0.16, 0.2); g.beginPath(); g.arc(mx + Math.cos(a) * mw * 0.75 * r, ml[1] + H * 0.02 + Math.sin(a) * H * 0.055 * r, (low ? 1.8 : 1.2) * k, 0, TAU); g.fill(); }
    g.strokeStyle = enc(0.5, 1, 0, 0.8); g.lineWidth = 1.2 * k; g.beginPath(); g.ellipse(mx, ml[1] + H * 0.02, mw * 0.95, H * 0.07, 0, Math.PI, TAU); g.stroke(); });
  // 2. a bluebell's slim bell: a narrow tube a little waisted, its six tips curled back at the mouth
  box(1 / 10, 2 / 10, 0, 0.5, (W, H) => { stalk(W / 2, 0, W / 2, H * 0.14, 2 * k);
    const { L, R } = hang(W, H, H * 0.12, H * 0.84, (t) => W * (0.12 + 0.08 * Math.sin(Math.PI * t * 0.9) + 0.06 * t), { lum: 0.6, yel: 0.85 });
    const y = L[L.length - 1][1], xl = L[L.length - 1][0], xr = R[R.length - 1][0];
    for (let i = 0; i < 4; i++) { const x = xl + (xr - xl) * (i + 0.5) / 4, sd = x < W / 2 ? -1 : 1; g.fillStyle = enc(0.66, 1); g.beginPath(); g.moveTo(x - W * 0.07, y - H * 0.02); g.quadraticCurveTo(x + sd * W * 0.12, y + H * 0.04, x + sd * W * 0.16, y - H * 0.04); g.quadraticCurveTo(x + sd * W * 0.05, y + H * 0.02, x + W * 0.07, y - H * 0.02); g.fill(); }
    g.fillStyle = enc(0.9, 0.1, 0); g.beginPath(); g.ellipse(W / 2, y + H * 0.015, W * 0.05, H * 0.02, 0, 0, TAU); g.fill(); });          // (a glimpse of the cream anthers)
  // 3. a bleeding heart's locket: two puffed outer petals making a heart, broad at the top, a point below, a white drop
  // hanging from the point; on an arched thread of a stalk
  box(0, 1 / 10, 0.5, 1, (W, H) => { stalk(W / 2, 0, W / 2, H * 0.12, 1.6 * k, 0.4);
    const cx = W / 2, top = H * 0.14, bot = H * 0.68, R0 = W * 0.36;
    const heart = () => { g.beginPath(); g.moveTo(cx, top + H * 0.08); g.bezierCurveTo(cx - R0 * 0.2, top - H * 0.02, cx - R0 * 1.25, top + H * 0.02, cx - R0 * 1.05, top + H * 0.26); g.bezierCurveTo(cx - R0 * 0.9, top + H * 0.42, cx - R0 * 0.3, bot - H * 0.1, cx, bot); g.bezierCurveTo(cx + R0 * 0.3, bot - H * 0.1, cx + R0 * 0.9, top + H * 0.42, cx + R0 * 1.05, top + H * 0.26); g.bezierCurveTo(cx + R0 * 1.25, top + H * 0.02, cx + R0 * 0.2, top - H * 0.02, cx, top + H * 0.08); g.closePath(); };
    const gr = g.createRadialGradient(cx - R0 * 0.4, top + H * 0.15, R0 * 0.1, cx, top + H * 0.25, R0 * 1.3); gr.addColorStop(0, enc(0.8, 1)); gr.addColorStop(0.6, enc(0.62, 1)); gr.addColorStop(1, enc(0.4, 0.9)); g.fillStyle = gr; heart(); g.fill();
    g.strokeStyle = enc(0.42, 0.9, 0, 0.7); g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(cx, top + H * 0.1); g.quadraticCurveTo(cx + W * 0.02, top + H * 0.3, cx, bot - H * 0.04); g.stroke();
    for (const sd of [-1, 1]) { g.fillStyle = enc(0.72, 1); g.beginPath(); g.ellipse(cx + sd * R0 * 1.02, top + H * 0.28, W * 0.06, H * 0.04, sd * 0.8, 0, TAU); g.fill(); }          // (the outer petals' tips turned out)
    g.fillStyle = enc(0.92, 0); g.beginPath(); g.moveTo(cx - W * 0.09, bot - H * 0.06); g.quadraticCurveTo(cx - W * 0.13, bot + H * 0.12, cx, bot + H * 0.2); g.quadraticCurveTo(cx + W * 0.13, bot + H * 0.12, cx + W * 0.09, bot - H * 0.06); g.closePath(); g.fill();          // the white drop
    g.strokeStyle = enc(0.6, 0, 0, 0.6); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(cx, bot - H * 0.02); g.lineTo(cx, bot + H * 0.17); g.stroke(); });
  // 4. a lily's trumpet from the side, hanging from its stalk: a narrow green-throated tube flaring to six petal tips
  // curling back at the mouth, the anthers just out of it
  box(1 / 10, 2 / 10, 0.5, 1, (W, H) => { stalk(W / 2, 0, W / 2, H * 0.08, 2.4 * k);
    const { L, R } = hang(W, H, H * 0.07, H * 0.8, (t) => W * (0.07 + 0.38 * Math.pow(t, 2.2)), { lum: 0.8, yel: 1 });
    const y = L[L.length - 1][1];
    const gr = g.createLinearGradient(0, H * 0.07, 0, y); gr.addColorStop(0, enc(0.6, 0, 0, 0.9)); gr.addColorStop(0.45, enc(0.75, 0.2, 0, 0.5)); gr.addColorStop(1, enc(0.8, 1, 0, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const q of L) g.lineTo(q[0], q[1]); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.fill();          // (the throat: the inner colour, deeper down)
    for (const sd of [-1, 1]) for (let j = 0; j < 2; j++) { const x0 = W / 2 + sd * W * (0.16 + j * 0.2); g.fillStyle = enc(0.86 - j * 0.1, 1); g.beginPath(); g.moveTo(x0 - W * 0.1, y - H * 0.04); g.quadraticCurveTo(x0 + sd * W * 0.2, y + H * 0.04, x0 + sd * W * 0.26, y - H * 0.08); g.quadraticCurveTo(x0 + sd * W * 0.05, y + H * 0.01, x0 + W * 0.1, y - H * 0.04); g.fill(); }
    for (let i = 0; i < 5; i++) { const x = W * (0.34 + 0.08 * i); g.strokeStyle = enc(0.55, 0.3, 1, 0.9); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(x, y - H * 0.06); g.lineTo(x + (i - 2) * W * 0.03, y + H * 0.08); g.stroke(); g.fillStyle = enc(0.35, 0.2); g.beginPath(); g.ellipse(x + (i - 2) * W * 0.03, y + H * 0.09, 2 * k, 3.4 * k, 0, 0, TAU); g.fill(); } });
  // 5. a fireweed spike: the stem up the middle (green), its lowest part bare but for young seed pods held up close to it,
  // then open flowers of four broad petals held out on short stalks, then ever smaller buds to a nodding tip; the open
  // flowers in the outer colour, the buds in the inner (deeper) one
  box(2 / 10, 3 / 10, 0, 1, (W, H) => { const cx = W / 2;
    g.strokeStyle = enc(0.42, 0.4, 1); g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(cx, H); g.quadraticCurveTo(cx, H * 0.2, cx + W * 0.06, H * 0.02); g.stroke();
    for (let y = H * 0.97; y > H * 0.8; y -= H * 0.025) { const sd = rand() < 0.5 ? -1 : 1; g.strokeStyle = enc(0.4, 0.5, 1, 0.9); g.lineWidth = 1.4 * k; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + sd * W * 0.12, y - H * 0.1); g.stroke(); }          // young pods, slim and upright
    const fl = []; for (let i = 0; i < (low ? 7 : 10); i++) { const t = i / (low ? 6 : 9), y = H * (0.84 - 0.48 * t), sd = i % 2 ? -1 : 1, x = cx + sd * W * (0.24 + 0.1 * rand()) * (1 - 0.25 * t); fl.push({ x, y, t, sd, r: W * (0.2 - 0.05 * t) * (low ? 1.1 : 1), z: rand() }); }          // (spaced loosely up the spike, the stem showing between them: FLORA FLOWERS 2 critics)
    for (const f of fl) { g.strokeStyle = enc(0.4, 0.4, 1); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(cx, f.y + H * 0.02); g.lineTo(f.x, f.y); g.stroke(); }
    fl.sort((a, b) => a.z - b.z);
    for (const f of fl) { g.save(); g.translate(f.x, f.y); g.rotate(f.sd * 0.3 + (rand() - 0.5) * 0.5); g.scale(1, 0.8);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; g.fillStyle = enc((0.52 + 0.25 * f.z) * (i === 1 || i === 2 ? 0.86 : 1), 0.7 + 0.3 * f.z); g.beginPath(); g.ellipse(Math.cos(a) * f.r * 0.52, Math.sin(a) * f.r * 0.52, f.r * 0.52, f.r * 0.42, a, 0, TAU); g.fill(); }
      g.fillStyle = enc(0.85, 0.05); g.beginPath(); g.arc(0, 0, f.r * 0.14, 0, TAU); g.fill(); g.restore(); }
    for (let i = 0; i < (low ? 7 : 12); i++) { const t = i / (low ? 6 : 11), y = H * (0.33 - 0.3 * t), sd = i % 2 ? -1 : 1, x = cx + W * 0.06 * t * t + sd * W * (0.08 + 0.07 * (1 - t)), r = W * (0.06 - 0.03 * t) * (low ? 1.3 : 1);
      g.strokeStyle = enc(0.4, 0.3, 1); g.lineWidth = 1 * k; g.beginPath(); g.moveTo(cx + W * 0.06 * t * t, y + H * 0.01); g.lineTo(x, y); g.stroke();
      g.fillStyle = enc(0.3 + 0.12 * rand(), 0.1 + 0.15 * (1 - t)); g.beginPath(); g.ellipse(x, y, r * 0.45, r * 1.5, sd * 0.4, 0, TAU); g.fill(); } });
  // 6. a tiger lily from above (FLORA FLOWERS 2 FIX: was its face, a star): a ball of six broad petals curled right back,
  // each lit where it rolls over, its spotted tip turned up and in toward the stalk in the middle; painted from its own
  // stream, and the shared one drawn on as many times as the old face drew it, so every picture after it is as it was
  box(3 / 10, 5 / 10, 0, 0.5, (W, H) => { const cx = W / 2, cy = H / 2, R0 = W * 0.47, r6 = mulberry32(6066);
    for (let i = 0; i < 6 * (1 + 2 * (low ? 5 : 11)) + 12; i++) rand();
    const lobe = (a, r0, r1, hw, fill) => { g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = fill(r0, r1); g.beginPath(); g.moveTo(r0, 0); g.bezierCurveTo(r0 + (r1 - r0) * 0.25, -hw * 1.1, r1 - (r1 - r0) * 0.1, -hw * 1.05, r1, 0); g.bezierCurveTo(r1 - (r1 - r0) * 0.1, hw * 1.05, r0 + (r1 - r0) * 0.25, hw * 1.1, r0, 0); g.fill(); g.restore(); };
    const radial = (stops) => (r0, r1) => { const gr = g.createLinearGradient(r0, 0, r1, 0); for (const [t, c] of stops) gr.addColorStop(t, c); return gr; };
    const turns = []; for (let i = 0; i < 6; i++) turns.push(i / 6 * TAU + 0.3 + (r6() - 0.5) * 0.2);
    g.fillStyle = enc(0.2, 0.3); g.beginPath(); g.arc(cx, cy, R0 * 0.9, 0, TAU); g.fill();          // (the shade down in the ball between the petals)
    for (const a of turns) lobe(a, R0 * 0.05, R0, R0 * 0.36, radial([[0, enc(0.28, 0.2)], [0.45, enc(0.55, 0.6)], [0.8, enc(0.72, 0.9)], [1, enc(0.5, 1)]]));          // the petals' backs rolling over, lit at their shoulders
    for (const a of turns) { lobe(a + 0.04, R0 * 0.3, R0 * 0.84, R0 * 0.2, radial([[0, enc(0.82, 1)], [0.5, enc(0.7, 0.85)], [1, enc(0.4, 0.7)]]));          // the tips turned up and back in toward the middle, lit, their inner spotted face up
      g.save(); g.translate(cx, cy); g.rotate(a + 0.04); g.strokeStyle = enc(0.35, 0.5, 0, 0.6); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(R0 * 0.34, 0); g.lineTo(R0 * 0.8, 0); g.stroke();
      for (let j = 0; j < (low ? 6 : 14); j++) { const x = R0 * (0.35 + 0.6 * r6()), y = (r6() - 0.5) * R0 * (x < R0 * 0.82 ? 0.34 : 0.5); g.fillStyle = enc(0.1, 0.2, 1); g.beginPath(); g.ellipse(x, y, (low ? 2.6 : 1.9) * k, (low ? 2 : 1.4) * k, 0, 0, TAU); g.fill(); }
      g.restore(); }
    g.fillStyle = enc(0.32, 0.2); g.beginPath(); g.arc(cx, cy, R0 * 0.16, 0, TAU); g.fill();          // (down in the middle, where the stalk goes in)
    g.fillStyle = enc(0.4, 0.5, 0); g.beginPath(); g.arc(cx, cy, R0 * 0.07, 0, TAU); g.fill(); });
  // 7. an iris from above: three broad falls hanging out, each with its beard (the third colour) down its middle and
  // fine pale veins from its foot; three narrower standards between them cupped up over the middle (paler, lit)
  box(3 / 10, 5 / 10, 0.5, 1, (W, H) => { const cx = W / 2, cy = H / 2, R0 = W * 0.47;
    const petal = (a, L, hw, lum, yel, beard) => { g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, enc(lum * 0.65, 0.1)); gr.addColorStop(0.4, enc(lum * 0.9, yel * 0.7)); gr.addColorStop(1, enc(lum, yel)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.2, -hw * 0.5, L * 0.5, -hw * 1.2, L * 0.88, -hw * 0.9); g.quadraticCurveTo(L * 1.04, 0, L * 0.88, hw * 0.9); g.bezierCurveTo(L * 0.5, hw * 1.2, L * 0.2, hw * 0.5, 0, 0); g.fill();
      if (beard) { if (!low) for (let j = -3; j <= 3; j++) { g.strokeStyle = enc(0.9, 0.0, 0, 0.45); g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(L * 0.1, 0); g.quadraticCurveTo(L * 0.3, j * hw * 0.12, L * 0.5, j * hw * 0.22); g.stroke(); }
        g.strokeStyle = enc(0.85, 0.5, 1); g.lineWidth = (low ? 6 : 4.5) * k; g.beginPath(); g.moveTo(L * 0.1, 0); g.lineTo(L * 0.48, 0); g.stroke(); }
      g.restore(); };
    for (let i = 0; i < 3; i++) petal(i / 3 * TAU + Math.PI / 2, R0, W * 0.21, 0.58, 1, true);
    for (let i = 0; i < 3; i++) petal(i / 3 * TAU + Math.PI / 2 + Math.PI / 3, R0 * 0.52, W * 0.13, 0.78, 0.8, false);
    g.fillStyle = enc(0.6, 0.6); g.beginPath(); g.arc(cx, cy, W * 0.05, 0, TAU); g.fill(); });
  // 8. a cosmos flower from above: eight broad wedge petals, each with three small teeth at its end and fine lines down
  // it, round a small middle of tiny florets (the third colour)
  box(5 / 10, 7 / 10, 0.5, 1, (W, H) => { const cx = W / 2, cy = H / 2, R0 = W * 0.47, n = 8;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (rand() - 0.5) * 0.08, hw = R0 * 0.33, L = R0 * (0.94 + rand() * 0.06);
      g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, enc(0.42, 0)); gr.addColorStop(0.3, enc(0.66, 0.6)); gr.addColorStop(1, enc(0.72 + rand() * 0.06, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(L * 0.1, 0); g.lineTo(L * 0.92, -hw); g.lineTo(L * 0.97, -hw * 0.55); g.lineTo(L * 1.0, -hw * 0.3); g.lineTo(L * 0.97, 0); g.lineTo(L * 1.0, hw * 0.3); g.lineTo(L * 0.97, hw * 0.55); g.lineTo(L * 0.92, hw); g.closePath(); g.fill();
      if (!low) for (let j = -2; j <= 2; j++) { g.strokeStyle = enc(0.5, 0.6, 0, 0.3); g.lineWidth = 0.8 * k; g.beginPath(); g.moveTo(L * 0.2, 0); g.lineTo(L * 0.9, j * hw * 0.32); g.stroke(); }
      g.restore(); }
    g.fillStyle = enc(0.62, 0.8, 1); g.beginPath(); g.arc(cx, cy, R0 * 0.2, 0, TAU); g.fill();
    for (let i = 0; i < (low ? 10 : 30); i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * R0 * 0.18; g.fillStyle = enc(0.4 + 0.4 * rand(), 0.6, 1); g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5 * k, 0, TAU); g.fill(); } });
  // 9. a spotted lily petal (a tepal): long and pointed, its foot narrow, a groove down its middle, dark spots (the third
  // colour) thick on its lower two thirds
  box(5 / 10, 6 / 10, 0, 0.5, (W, H) => { const cx = W / 2, foot = H * 0.98, top = H * 0.03, L = foot - top, hw = W * 0.4;
    const half = (t) => hw * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)), 0.8) * (0.55 + 0.45 * Math.min(1, t * 2.5));
    g.beginPath(); g.moveTo(cx, foot); for (let i = 1; i <= 24; i++) { const t = i / 24; g.lineTo(cx - half(t), foot - L * t); } for (let i = 24; i >= 1; i--) { const t = i / 24; g.lineTo(cx + half(t), foot - L * t); } g.closePath();
    g.save(); g.clip(); const gr = g.createLinearGradient(0, foot, 0, top); gr.addColorStop(0, enc(0.42, 0)); gr.addColorStop(0.4, enc(0.56, 0.5)); gr.addColorStop(1, enc(0.62, 1)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = enc(0.46, 0.3, 0, 0.6); g.lineWidth = 1.4 * k; g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx, top + L * 0.1); g.stroke();
    for (let i = 0; i < (low ? 14 : 34); i++) { const t = 0.1 + 0.55 * Math.pow(rand(), 0.8), x = cx + (rand() * 2 - 1) * half(t) * 0.8, y = foot - L * t; g.fillStyle = enc(0.3, 0.2, 1); g.beginPath(); g.ellipse(x, y, (low ? 2.6 : 1.8) * k, (low ? 3.2 : 2.4) * k, 0, 0, TAU); g.fill(); }
    g.restore(); });
  // 10. an iris fall: a narrow claw at its foot widening to a broad round blade that hangs; its beard (the third colour)
  // a fuzzy line up the claw, fine pale veins fanning from it
  box(6 / 10, 7 / 10, 0, 0.5, (W, H) => { const cx = W / 2, foot = H * 0.98, top = H * 0.03, L = foot - top;
    const half = (t) => W * (0.07 + 0.38 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.62)), 1.6)) * (t > 0.9 ? Math.sqrt(1 - (t - 0.9) / 0.1 * 0.7) : 1);
    g.beginPath(); g.moveTo(cx, foot); for (let i = 1; i <= 28; i++) { const t = i / 28; g.lineTo(cx - half(t), foot - L * t); } for (let i = 28; i >= 1; i--) { const t = i / 28; g.lineTo(cx + half(t), foot - L * t); } g.closePath();
    g.save(); g.clip(); const gr = g.createLinearGradient(0, foot, 0, top); gr.addColorStop(0, enc(0.5, 0)); gr.addColorStop(0.45, enc(0.42, 0.55)); gr.addColorStop(1, enc(0.44, 1)); g.fillStyle = gr; g.fillRect(0, 0, W, H);          // (the falls darker than the standards, as in the photographs: FLORA FLOWERS 2 critics)
    if (!low) for (let j = -5; j <= 5; j++) { g.strokeStyle = enc(0.85, 0, 0, 0.4); g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(cx, foot - L * 0.1); g.quadraticCurveTo(cx + j * W * 0.02, foot - L * 0.35, cx + j * W * 0.06, foot - L * 0.55); g.stroke(); }
    g.strokeStyle = enc(0.85, 0.5, 1); g.lineWidth = (low ? 7 : 5) * k; g.beginPath(); g.moveTo(cx, foot - L * 0.04); g.lineTo(cx, foot - L * 0.45); g.stroke();
    g.restore(); });
  // 11. a black-eyed Susan from above: thirteen broad oval petals with round ends, a faint notch, fine lines down each,
  // round a dark domed eye (the third colour), lit from the upper left so the dome stands up
  box(8 / 10, 1, 0, 0.5, (W, H) => { const cx = W / 2, cy = H / 2, R0 = W * 0.47, n = 13;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + (rand() - 0.5) * 0.1, hw = R0 * 0.16, L = R0 * (0.9 + rand() * 0.1);
      g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, enc(0.4, 0)); gr.addColorStop(0.35, enc(0.62, 0.35)); gr.addColorStop(1, enc(0.74 + rand() * 0.06, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(L * 0.12, -hw * 0.5); g.quadraticCurveTo(L * 0.5, -hw * 1.25, L * 0.86, -hw); g.quadraticCurveTo(L * 1.02, -hw * 0.5, L * 0.97, 0); g.quadraticCurveTo(L * 1.02, hw * 0.5, L * 0.86, hw); g.quadraticCurveTo(L * 0.5, hw * 1.25, L * 0.12, hw * 0.5); g.closePath(); g.fill();
      if (!low) for (let q = -1; q <= 1; q++) { g.strokeStyle = enc(0.5, 0.5, 0, 0.3); g.lineWidth = 0.8 * k; g.beginPath(); g.moveTo(L * 0.25, q * hw * 0.3); g.lineTo(L * 0.9, q * hw * 0.5); g.stroke(); }
      g.restore(); }
    const gr = g.createRadialGradient(cx - R0 * 0.08, cy - R0 * 0.08, R0 * 0.02, cx, cy, R0 * 0.3); gr.addColorStop(0, enc(0.7, 0.5, 1)); gr.addColorStop(0.6, enc(0.45, 0.5, 1)); gr.addColorStop(1, enc(0.22, 0.5, 1));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R0 * 0.3, 0, TAU); g.fill();
    if (!low) for (let i = 0; i < 40; i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * R0 * 0.27; g.fillStyle = enc(0.3 + 0.3 * rand(), 0.5, 1); g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.3 * k, 0, TAU); g.fill(); } });
  // 12. a tiger lily from the side, hanging (FLORA FLOWERS 2 FIX): its stalk in at the top middle; six petals curled right
  // back up over it into a ball (the two at the sides seen as rolled crescents, the front one as a tongue turning up),
  // spotted dark; six long stamens and the pistil hanging below, splayed, dark anthers at their ends. Its own stream.
  box(8 / 10, 1, 0.5, 1, (W, H) => { const cx = W / 2, top = H * 0.3, R0 = W * 0.33, r6 = mulberry32(6067);
    g.strokeStyle = enc(0.42, 0.4, 0); g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(cx, 0); g.quadraticCurveTo(cx + W * 0.02, top * 0.5, cx, top); g.stroke();          // its stalk
    for (let i = 0; i < 5; i++) { const sx = cx + (i - 2) * W * 0.04, ex = cx + (i - 2) * W * 0.11 + (r6() - 0.5) * W * 0.04, ey = H * (0.8 + 0.08 * r6()) * (i === 2 ? 1.06 : 1);          // stamens and the pistil, behind the petals' fronts
      g.strokeStyle = enc(0.62, 0.3, 0, 0.95); g.lineWidth = (i === 2 ? 1.8 : 1.3) * k; g.beginPath(); g.moveTo(sx, top + H * 0.06); g.quadraticCurveTo(sx + (ex - sx) * 0.3, H * 0.62, ex, ey); g.stroke();
      g.fillStyle = enc(i === 2 ? 0.4 : 0.22, 0.4, 1); g.beginPath(); g.ellipse(ex, ey + H * 0.02, (i === 2 ? 2.6 : 2.2) * k, 4.6 * k, 0, 0, TAU); g.fill(); }
    const crescent = (sd, out, up, wd, lum) => {          // a petal seen from the side: out from the foot and down a little, then rolled back up, its tip in over the top
      const x0 = cx + sd * W * 0.03, y0 = top + H * 0.04, xm = cx + sd * out, ym = top + H * 0.17, xt = cx + sd * out * 0.72, yt = top - up;
      const gr = g.createLinearGradient(cx, ym, cx, yt); gr.addColorStop(0, enc(lum * 0.6, 0.5)); gr.addColorStop(0.55, enc(lum, 0.85)); gr.addColorStop(1, enc(lum * 0.78, 1)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(cx + sd * out * 0.55, ym + wd * 0.5, xm + sd * wd * 0.9, ym, xm + sd * wd * 0.55, (ym + yt) / 2); g.quadraticCurveTo(xm + sd * wd * 0.2, yt - wd * 0.2, xt, yt);
      g.quadraticCurveTo(xt + sd * wd * 0.1, yt + wd * 0.6, xm - sd * wd * 0.3, (ym + yt) / 2 + wd * 0.2); g.bezierCurveTo(xm - sd * wd * 0.3, ym - wd * 0.2, cx + sd * out * 0.5, ym - wd * 0.2, x0, y0 - H * 0.02); g.fill();
      for (let j = 0; j < (low ? 5 : 11); j++) { const t = r6(), x = lerp2(xm - sd * wd * 0.1, xt, t * 0.8) + sd * (r6() - 0.5) * wd * 0.5, y = lerp2(ym, yt + wd * 0.4, t * 0.85); g.fillStyle = enc(0.1, 0.2, 1); g.beginPath(); g.ellipse(x, y, (low ? 2.4 : 1.7) * k, (low ? 1.9 : 1.3) * k, 0, 0, TAU); g.fill(); } };
    crescent(-1, R0 * 0.62, H * 0.1, W * 0.13, 0.5); crescent(1, R0 * 0.62, H * 0.12, W * 0.13, 0.48);          // the two behind, in shade
    crescent(-1, R0 * 1.02, H * 0.06, W * 0.16, 0.8); crescent(1, R0 * 1.0, H * 0.08, W * 0.16, 0.72);          // the two at the sides
    { const gr = g.createLinearGradient(cx, top + H * 0.2, cx, top - H * 0.1); gr.addColorStop(0, enc(0.6, 0.6)); gr.addColorStop(0.6, enc(0.82, 0.9)); gr.addColorStop(1, enc(0.7, 1)); g.fillStyle = gr;          // the front one, rolled toward the viewer: a broad tongue whose tip turns up and back
      g.beginPath(); g.moveTo(cx - W * 0.1, top); g.bezierCurveTo(cx - W * 0.16, top + H * 0.2, cx + W * 0.16, top + H * 0.2, cx + W * 0.1, top); g.quadraticCurveTo(cx + W * 0.12, top - H * 0.12, cx, top - H * 0.14); g.quadraticCurveTo(cx - W * 0.12, top - H * 0.12, cx - W * 0.1, top); g.fill();
      for (let j = 0; j < (low ? 6 : 14); j++) { const x = cx + (r6() - 0.5) * W * 0.2, y = top + (r6() - 0.6) * H * 0.26; g.fillStyle = enc(0.1, 0.2, 1); g.beginPath(); g.ellipse(x, y, (low ? 2.4 : 1.7) * k, (low ? 1.9 : 1.3) * k, 0, 0, TAU); g.fill(); } } });
}
// A buttercup leaf from above (FLORA FLOWERS 2): on its stalk at the bottom middle, cut almost to the middle into three
// parts, each cut again into narrow toothed lobes
function cutLeafPaint(g, rand, w, h, low) {
  const fx = w / 2, fy = h * 0.6;
  g.strokeStyle = enc(0.5, 0.5); g.lineWidth = w * 0.022; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.lineTo(fx, fy); g.stroke();
  for (const da of [-1.25, 1.25, -0.6, 0.6, 0]) { const a = -Math.PI / 2 + da, main = da === 0 || Math.abs(da) === 0.6, sl = w * (main ? 0.06 : 0.03), bx = fx + Math.cos(a) * sl, by = fy + Math.sin(a) * sl;
    if (!main && rand() < 0.2) continue;
    for (const db of [-0.42, 0.42, 0]) { const len = w * (main ? 0.33 : 0.26) * (db ? 0.8 : 1) * (0.92 + rand() * 0.14); drawLeaf(g, rand, bx, by, a + db, len, len * 0.36, 'tooth', 0.5 + rand() * 0.14, 0.35 + rand() * 0.25, low); } }
  g.fillStyle = enc(0.5, 0.5); g.beginPath(); g.arc(fx, fy, w * 0.03, 0, TAU); g.fill();
}

// A leaf cut into threads (FLORA FLOWERS 2, a cosmos's): a thin midrib up from the bottom middle, thread-like lobes off
// it in pairs, each forked once or twice, curving up; airy, so the card is mostly clear
function threadLeafPaint(g, rand, w, h, low) {
  g.lineCap = 'round'; const midW = w * 0.02, thr = w * (low ? 0.022 : 0.014);
  const fork = (x, y, a, len, wd, d) => { const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len, bend = (rand() - 0.5) * 0.3;
    g.strokeStyle = enc(0.5 + rand() * 0.08, 0.4 + rand() * 0.25); g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + bend) * len * 0.5, y + Math.sin(a + bend) * len * 0.5, x1, y1); g.stroke();
    if (d > 0) for (const s of [-1, 1]) if (rand() < 0.85) fork(x + (x1 - x) * 0.55, y + (y1 - y) * 0.55, a + s * (0.45 + rand() * 0.2), len * 0.55, wd * 0.85, d - 1); };
  g.strokeStyle = enc(0.5, 0.45); g.lineWidth = midW; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.lineTo(w / 2, h * 0.08); g.stroke();
  for (let i = 0; i < 6; i++) { const t = 0.18 + i * 0.13, y = h * (1 - t), len = w * (0.36 - i * 0.035);
    for (const s of [-1, 1]) fork(w / 2, y, -Math.PI / 2 + s * (1.0 - i * 0.06), len, thr, low ? 1 : 2); }
  fork(w / 2, h * 0.1, -Math.PI / 2, w * 0.1, thr, 1);
}

// ------------------------------------------------------------------ FLORA JUNGLE: the water and jungle plants (page two)
// a smooth closed outline through the given points (Catmull-Rom), n points between each pair
function smoothPts(P, n = 6) {
  const out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))); }
  }
  out.push(P[P.length - 1]); return out;
}
// a frond-style leaf: its midrib along the middle of the cell from left (the foot) to right (the tip); `half` the upper
// outline as [s along (0..1), y across (0..1 of the half height)] from the foot round to the tip; mirrored below
function bladeOutline(g, w, h, half, x0 = 0, x1 = 1, wob = 0, rand = null) {
  const cy = h / 2, H = h * 0.48, up = smoothPts(half, 7), X = (s) => w * (x0 + (x1 - x0) * s);
  const jig = up.map((_, i) => (wob && rand ? 1 + wob * Math.sin(i * 0.9 + 1.3) * (0.6 + 0.4 * Math.sin(i * 0.31)) : 1));
  g.beginPath(); up.forEach(([s, y], i) => (i ? g.lineTo(X(s), cy - y * H * jig[i]) : g.moveTo(X(s), cy - y * H * jig[i])));
  for (let i = up.length - 1; i >= 0; i--) { const [s, y] = up[i]; g.lineTo(X(s), cy + y * H * jig[(i + 7) % jig.length]); }
  g.closePath();
}
// A LOTUS LEAF from above: round, no slit; a pale navel over the stalk; veins out from it, each forking toward a wavy rim;
// blue-green under a waxy grey bloom, a soft shine
function lotusLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h / 2, R = w * 0.475, k = w / 256;
  const rim = (a) => R * (1 - 0.03 + 0.03 * Math.sin(a * 9 + 0.7) + 0.012 * Math.sin(a * 23 + 2.1));
  const path = () => { g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, r = rim(a), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
  const gr = g.createRadialGradient(cx, cy, R * 0.02, cx, cy, R); gr.addColorStop(0, enc(0.74, 0.8)); gr.addColorStop(0.1, enc(0.6, 0.55)); gr.addColorStop(0.6, enc(0.52, 0.42)); gr.addColorStop(1, enc(0.46, 0.34));
  g.fillStyle = gr; path(); g.fill();
  if (low) return;
  g.save(); path(); g.clip(); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = rand() * TAU, d = Math.sqrt(rand()) * R * 0.85, r = R * (0.12 + rand() * 0.2); g.fillStyle = enc(0.62 + rand() * 0.1, 0.2 + rand() * 0.35, 0, 0.2); g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, r * 0.7, rand() * 3, 0, TAU); g.fill(); }          // (the waxy bloom, in patches)
  const n = 19;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.35 * (rand() - 0.5)) / n * TAU, fork = 0.45 + rand() * 0.2, line = (pts, wd, lum, al) => { g.strokeStyle = enc(lum, 0.6, 0, al); g.lineWidth = wd; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    const at = (aa, t) => [cx + Math.cos(aa) * R * t, cy + Math.sin(aa) * R * t], stem = [at(a, 0.04), at(a, fork * 0.5), at(a + 0.02, fork)];
    line(stem.map((p) => [p[0] + k, p[1] + k]), 2.6 * k, 0.36, 0.35); line(stem, 1.9 * k, 0.78, 0.6);          // (a dark groove beside each pale vein)
    for (const sd of [-1, 1]) { const b = a + sd * (0.11 + rand() * 0.06), br = [at(a + 0.02, fork), at(b, (fork + 0.93) / 2), at(b + sd * 0.03, 0.93)]; line(br, 1.2 * k, 0.74, 0.45); }
  }
  for (let i = 0; i < 60; i++) { const a = rand() * TAU, d = R * (0.2 + rand() * 0.7); g.strokeStyle = enc(0.7, 0.5, 0, 0.22); g.lineWidth = 0.7 * k; g.beginPath(); g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.lineTo(cx + Math.cos(a + 0.12) * (d + R * 0.08), cy + Math.sin(a + 0.12) * (d + R * 0.08)); g.stroke(); }          // (fine cross veins)
  const sh = g.createRadialGradient(cx - R * 0.35, cy - R * 0.35, 0, cx - R * 0.35, cy - R * 0.35, R * 0.55); sh.addColorStop(0, enc(0.84, 0.4, 0, 0.3)); sh.addColorStop(1, enc(0.84, 0.4, 0, 0)); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.fillStyle = enc(0.82, 0.85, 0, 0.9); g.beginPath(); g.arc(cx, cy, R * 0.05, 0, TAU); g.fill();          // (the navel)
  g.strokeStyle = enc(0.36, 0.3, 0, 0.7); g.lineWidth = 2.2 * k; path(); g.stroke();
  g.restore();
}
// DUCKWEED from above: a patch of tiny oval fronds, most with a daughter budding from one side, packed edge to edge over
// an even green so no water shows inside, all one mid green within a narrow range (many patches laid over one another read
// as one even skin, with no step in shade where they meet), the edge breaking up into scattered fronds and specks with
// water between, a chink or two of open water near it (FLORA JUNGLE FIX: was hundreds of fronds of mixed greens with dark
// rims, lime at the edges, which a pond of many patches showed as blotches)
function duckweedPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h / 2, k = w / 256, R0 = w * 0.46, E = 22, edge = Array.from({ length: E }, () => 0.8 + rand() * 0.2);
  const rEdge = (a) => { const f = ((a / TAU) * E + E) % E, i = Math.floor(f), t = f - i, u = t * t * (3 - 2 * t); return R0 * (edge[i] + (edge[(i + 1) % E] - edge[i]) * u); };
  const solid = 0.74, inside = (x, y, m) => { const a = Math.atan2(y - cy, x - cx); return Math.hypot(x - cx, y - cy) < rEdge(a) * m; };
  g.fillStyle = enc(0.4, 0.5); g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = rEdge(a) * solid; i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fill();          // (the even green under the fronds)
  const gaps = []; for (let i = 0; i < 5; i++) { const a = rand() * TAU, d = solid * (0.55 + rand() * 0.35); gaps.push([cx + Math.cos(a) * rEdge(a) * d, cy + Math.sin(a) * rEdge(a) * d, (5 + rand() * 6) * k]); }
  const N = low ? 900 : 2600, fronds = [];
  for (let i = 0; i < N; i++) {
    const a = rand() * TAU, d = Math.sqrt(rand()) * 1.04, rr = rEdge(a), s = (low ? 5.2 : 3.2 + rand() * 1.4) * k, x = cx + Math.cos(a) * d * rr, y = cy + Math.sin(a) * d * rr, lum = (0.5 + rand() * 0.18) * (rand() < 0.18 ? 0.84 : 1), yel = 0.5 + rand() * 0.16, kid = rand() < 0.55, rot = rand() * TAU, z = rand(), keep = rand();
    if (d > solid && keep < Math.pow((d - solid) / (1.04 - solid), 0.7) * 0.92) continue;          // (thinning out past the solid middle to scattered fronds and specks at the edge)
    if (gaps.some(([gx, gy, gr]) => Math.hypot(x - gx, y - gy) < gr)) continue;
    fronds.push({ x, y, s: d > solid + 0.12 && keep < 0.5 ? s * 0.6 : s, rot, lum, yel, kid, z });
  }
  if (gaps.length) { g.save(); g.globalCompositeOperation = 'destination-out'; for (const [gx, gy, gr] of gaps) { g.beginPath(); g.arc(gx, gy, gr * 0.85, 0, TAU); g.fill(); } g.restore(); }          // (open water in the chinks)
  fronds.sort((p, q) => p.z - q.z);
  for (const f of fronds) {
    if (Math.hypot(f.x - cx, f.y - cy) + f.s * 2.2 > w * 0.495) continue;
    g.fillStyle = enc(f.lum * 0.78, f.yel * 0.92); g.beginPath(); g.ellipse(f.x, f.y, f.s * 1.08, f.s * 0.8, f.rot, 0, TAU); g.fill();          // (a faint rim, so frond stands off frond up close)
    g.fillStyle = enc(f.lum, f.yel); g.beginPath(); g.ellipse(f.x, f.y, f.s, f.s * 0.72, f.rot, 0, TAU); g.fill();
    if (f.kid) { const b = f.rot + (f.z < 0.5 ? 1 : -1) * 1.1, bx = f.x + Math.cos(b) * f.s * 1.1, by = f.y + Math.sin(b) * f.s * 1.1; g.fillStyle = enc(f.lum * 1.03, f.yel + 0.04); g.beginPath(); g.ellipse(bx, by, f.s * 0.62, f.s * 0.46, b, 0, TAU); g.fill(); }
    if (!low) { g.fillStyle = enc(Math.min(1, f.lum * 1.18), f.yel * 0.9, 0, 0.35); g.beginPath(); g.arc(f.x - f.s * 0.3, f.y - f.s * 0.22, f.s * 0.2, 0, TAU); g.fill(); }
  }
}
// A WATER HYACINTH LEAF from its foot: a short stalk swollen into a pale spongy float a third of the way up, narrowing to a
// neck, then a round glossy blade, a little wider than tall, its fine veins curving up from its foot round to its tip
function hyacinthLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, k = w / 128, yF = h * 0.995, yN = h * 0.52, bulb = (y) => { const t = (yF - y) / (yF - yN); return w * (0.05 + 0.13 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.75)))), 1.3)) * (t > 0.85 ? 0.7 + 0.3 * (1 - t) / 0.15 : 1); };
  const sp = []; for (let i = 0; i <= 30; i++) { const y = yF + (yN - yF) * i / 30; sp.push([cx + (rand() - 0.5) * 0.6 * k, y]); }
  g.fillStyle = enc(0.6, 0.72); ribbon(g, sp, (t) => bulb(yF + (yN - yF) * t));
  if (!low) { g.save(); g.fillStyle = enc(0.6, 0.72); ribbon(g, sp, (t) => bulb(yF + (yN - yF) * t)); g.clip();
    for (let i = 0; i < 70; i++) { const y = yN + rand() * (yF - yN), x = cx + (rand() - 0.5) * 2 * bulb(y); g.fillStyle = enc(0.75 + rand() * 0.15, 0.6, 0, 0.35); g.beginPath(); g.arc(x, y, (0.8 + rand() * 1.2) * k, 0, TAU); g.fill(); }          // (spongy)
    const sg = g.createLinearGradient(cx - w * 0.25, 0, cx + w * 0.25, 0); sg.addColorStop(0, enc(0.42, 0.5, 0, 0.5)); sg.addColorStop(0.4, enc(0.75, 0.75, 0, 0)); sg.addColorStop(1, enc(0.4, 0.5, 0, 0.5)); g.fillStyle = sg; g.fillRect(0, yN, w, yF - yN); g.restore(); }
  const bc = [cx, h * 0.28], RX = w * 0.47, RY = h * 0.25, blade = () => { g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU, notch = Math.exp(-Math.pow((a - Math.PI / 2) / 0.22, 2)) * 0.18, r = 1 - notch; g.lineTo(bc[0] + Math.cos(a) * RX * r, bc[1] + Math.sin(a) * RY * r * (Math.sin(a) > 0 ? 1.05 : 0.95)); } g.closePath(); };
  const gr = g.createRadialGradient(bc[0] - RX * 0.3, bc[1] - RY * 0.3, 2, bc[0], bc[1], RX * 1.05); gr.addColorStop(0, enc(0.66, 0.6)); gr.addColorStop(0.6, enc(0.5, 0.45)); gr.addColorStop(1, enc(0.44, 0.38));
  g.fillStyle = gr; blade(); g.fill();
  g.strokeStyle = enc(0.5, 0.6); g.lineWidth = 4 * k; g.beginPath(); g.moveTo(cx, yN + 4 * k); g.lineTo(cx, bc[1] + RY * 0.8); g.stroke();
  if (low) return;
  g.save(); blade(); g.clip(); g.lineCap = 'round';
  for (let i = -5; i <= 5; i++) { if (!i) continue; const q = i / 5.5; g.strokeStyle = enc(0.7, 0.55, 0, 0.35); g.lineWidth = 0.9 * k; g.beginPath(); g.moveTo(cx, bc[1] + RY * 0.82); g.bezierCurveTo(cx + q * RX * 1.3, bc[1] + RY * 0.3, cx + q * RX * 1.1, bc[1] - RY * 0.6, cx, bc[1] - RY * 0.96); g.stroke(); }
  const sh = g.createRadialGradient(bc[0] - RX * 0.3, bc[1] - RY * 0.35, 0, bc[0] - RX * 0.3, bc[1] - RY * 0.35, RX * 0.55); sh.addColorStop(0, enc(0.95, 0.5, 0, 0.5)); sh.addColorStop(1, enc(0.95, 0.5, 0, 0)); g.fillStyle = sh; g.fillRect(0, 0, w, h);          // (glossy)
  g.strokeStyle = enc(0.34, 0.3, 0, 0.7); g.lineWidth = 1.6 * k; blade(); g.stroke();
  g.restore();
}
// A MONSTERA LEAF along the middle of the cell, foot (left) to tip (right): a piece of stalk in the notch between the two
// round lobes, a glossy dark heart-shaped blade, primary veins from the midrib out toward the tip; grown, the blade is cut
// by deep slits from the edge between the veins and has a row of oval holes each side of the midrib (`young`: whole)
function monsteraPaint(g, rand, w, h, low, young) {
  const cy = h / 2, H = h * 0.48, J = 0.07, X = (s) => w * s, Y = (y) => y * H;
  const half = [[J, 0], [0.03, 0.25], [0.012, 0.5], [0.04, 0.74], [0.12, 0.92], [0.26, 1.0], [0.44, 0.99], [0.62, 0.9], [0.78, 0.72], [0.9, 0.46], [0.97, 0.2], [0.99, 0.04]];          // (a broad, blunt heart)
  g.fillStyle = enc(0.52, 0.55); ribbon(g, [[0, cy], [X(J * 0.6), cy], [X(J + 0.03), cy]], () => h * 0.045);          // (the stalk's end in the notch)
  const grad = g.createLinearGradient(0, cy - H, 0, cy + H); grad.addColorStop(0, enc(0.5, 0.4)); grad.addColorStop(0.5, enc(0.44, 0.34)); grad.addColorStop(1, enc(0.38, 0.3));
  g.fillStyle = grad; bladeOutline(g, w, h, half, 0, 1, 0.012, rand); g.fill();
  const veins = 7, vs = (i) => 0.12 + 0.78 * (i + 0.5) / veins, hwAt = (s) => { let best = 0; for (let i = 0; i + 1 < half.length; i++) { const [a, ya] = half[i], [b, yb] = half[i + 1]; if (s >= Math.min(a, b) && s <= Math.max(a, b) && b !== a) best = Math.max(best, ya + (yb - ya) * (s - a) / (b - a)); } return best; };
  const veinEnd = (s0, sd) => { const hw = hwAt(Math.min(0.98, s0 + 0.16)); return [X(Math.min(0.97, s0 + 0.16 + 0.05 * hw)), cy + sd * Y(hw * 0.98)]; };
  if (!low) {
    g.save(); bladeOutline(g, w, h, half, 0, 1, 0.012, rand); g.clip(); g.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const x = rand() * w, r = h * (0.08 + rand() * 0.14); g.fillStyle = enc(0.44 + rand() * 0.14, 0.25 + rand() * 0.3, 0, 0.18); g.beginPath(); g.ellipse(x, cy + (rand() - 0.5) * H * 1.4, r * 1.6, r, rand() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < veins; i++) for (const sd of [-1, 1]) { const s0 = vs(i), e = veinEnd(s0, sd); g.strokeStyle = enc(0.66, 0.6, 0, 0.55); g.lineWidth = 2.2 * w / 512; g.beginPath(); g.moveTo(X(s0), cy); g.quadraticCurveTo(X(s0 + 0.05), cy + sd * Y(hwAt(s0) * 0.5), e[0], e[1]); g.stroke(); }
    const sh = g.createLinearGradient(0, cy - H, 0, cy + H * 0.2); sh.addColorStop(0, enc(0.9, 0.45, 0, 0)); sh.addColorStop(0.45, enc(0.9, 0.45, 0, 0.22)); sh.addColorStop(0.7, enc(0.9, 0.45, 0, 0)); g.fillStyle = sh; g.fillRect(0, 0, w, h);          // (a glossy sheen across it)
    g.restore();
  }
  g.fillStyle = enc(0.6, 0.62); ribbon(g, [[X(J), cy], [X(0.5), cy], [X(0.95), cy]], (t) => (h * 0.022) * (1 - 0.75 * t));          // (the pale midrib)
  if (!young) {          // the slits: from the edge in toward the midrib between two veins, and the holes beside the midrib
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,1)';
    for (let i = 0; i < veins - 1; i++) for (const sd of [-1, 1]) {
      const s0 = (vs(i) + vs(i + 1)) / 2 + (rand() - 0.5) * 0.015, e = veinEnd(s0, sd), deep = 0.62 + rand() * 0.22, ins = [X(s0) + (e[0] - X(s0)) * deep, cy + (e[1] - cy) * deep], gap = (7 + rand() * 4) * w / 512;          // (wide enough to stay open in the smaller mip pictures)
      if (s0 > 0.85) continue;
      const o = [e[0] + (e[0] - ins[0]) * 0.4, e[1] + (e[1] - cy) * 0.4], nx = -(o[1] - ins[1]), ny = o[0] - ins[0], nl = Math.hypot(nx, ny) || 1;
      g.beginPath(); g.moveTo(ins[0], ins[1]); g.lineTo(o[0] + nx / nl * gap * 2, o[1] + ny / nl * gap * 2); g.lineTo(o[0] - nx / nl * gap * 2, o[1] - ny / nl * gap * 2); g.closePath(); g.fill();
      if (s0 < 0.7 && rand() < 0.8) { const hs = s0 + 0.01, hy = cy + sd * Y(hwAt(hs) * (0.22 + rand() * 0.08)), hl = w * (0.024 + rand() * 0.014); g.beginPath(); g.ellipse(X(hs) + hl * 0.3, hy, hl, hl * 0.42, sd * 0.6, 0, TAU); g.fill(); }
    }
    g.restore();
  }
  g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = enc(0.3, 0.25, 0, 0.6); g.lineWidth = 2.5 * w / 512; bladeOutline(g, w, h, half, 0, 1, 0.012, rand); g.stroke(); g.restore();
}
// AN ELEPHANT EAR (taro) LEAF along the middle of the cell, foot (left) to tip (right): a piece of stalk in the notch, two
// round lobes back beside it, a huge matte arrow-heart blade drawn out to a long point; pale veins: the midrib, two back
// into the lobes, six each side curving out to the edge; a faint velvety mottle, no shine
function elephantEarPaint(g, rand, w, h, low) {
  const cy = h / 2, H = h * 0.48, J = 0.11, X = (s) => w * s, Y = (y) => y * H;
  const half = [[J, 0], [0.06, 0.16], [0.012, 0.36], [0.015, 0.6], [0.07, 0.86], [0.17, 0.98], [0.3, 0.94], [0.48, 0.78], [0.66, 0.56], [0.83, 0.3], [0.99, 0.02]];
  g.fillStyle = enc(0.55, 0.6); ribbon(g, [[0, cy], [X(J * 0.6), cy], [X(J + 0.03), cy]], () => h * 0.04);
  const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, enc(0.5, 0.42)); grad.addColorStop(0.5, enc(0.52, 0.45)); grad.addColorStop(1, enc(0.5, 0.5));
  g.fillStyle = grad; bladeOutline(g, w, h, half, 0, 1, 0.01, rand); g.fill();
  if (!low) {
    g.save(); bladeOutline(g, w, h, half, 0, 1, 0.01, rand); g.clip(); g.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const x = rand() * w, r = h * (0.04 + rand() * 0.1); g.fillStyle = enc(0.46 + rand() * 0.12, 0.3 + rand() * 0.3, 0, 0.14); g.beginPath(); g.ellipse(x, cy + (rand() - 0.5) * H * 1.6, r * 1.5, r, rand() * 3, 0, TAU); g.fill(); }
    const vein = (pts, wd, al) => { g.strokeStyle = enc(0.36, 0.3, 0, al * 0.5); g.lineWidth = wd * 1.8; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1] + 1.2) : g.moveTo(p[0], p[1] + 1.2))); g.stroke(); g.strokeStyle = enc(0.74, 0.62, 0, al); g.lineWidth = wd; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    const S = w / 512;
    for (const sd of [-1, 1]) {
      vein(bez([X(J), cy], [X(0.05), cy + sd * Y(0.3)], [X(0.035), cy + sd * Y(0.62)], 10), 2.6 * S, 0.7);          // (back into each lobe)
      for (let i = 0; i < 6; i++) { const s0 = J + 0.04 + i * 0.12, reach = 0.95 - i * 0.06; vein(bez([X(s0), cy], [X(s0 + 0.04), cy + sd * Y(0.45 * reach)], [X(s0 + 0.14), cy + sd * Y(0.9 * reach * (1 - (s0 - 0.2) * 0.9))], 10), 1.7 * S, 0.55); }
    }
    g.restore();
  }
  g.fillStyle = enc(0.74, 0.65); ribbon(g, [[X(J), cy], [X(0.55), cy], [X(0.97), cy]], (t) => (h * 0.024) * (1 - 0.8 * t));
  g.save(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = enc(0.36, 0.32, 0, 0.6); g.lineWidth = 2 * w / 512; bladeOutline(g, w, h, half, 0, 1, 0.01, rand); g.stroke(); g.restore();
}
// A BIRD OF PARADISE LEAF (a frond picture): a stiff oblong paddle, grey-green under a faint bloom, rounded into its stalk
// at the foot and to a short point at the tip, a pale yellow midrib, fine parallel side veins, a few small tears at the edge
function paddlePaint(g, rand, w, h, low) {
  const cy = h / 2, H = h * 0.48, X = (s) => w * s;
  const half = [[0, 0.06], [0.02, 0.3], [0.07, 0.72], [0.17, 0.95], [0.4, 1], [0.62, 0.98], [0.8, 0.86], [0.92, 0.55], [0.99, 0.04]];
  const grad = g.createLinearGradient(0, cy - H, 0, cy + H); grad.addColorStop(0, enc(0.56, 0.42)); grad.addColorStop(0.5, enc(0.5, 0.38)); grad.addColorStop(1, enc(0.44, 0.34));
  g.fillStyle = grad; bladeOutline(g, w, h, half, 0, 1, 0.008, rand); g.fill();
  if (!low) {
    g.save(); bladeOutline(g, w, h, half, 0, 1, 0.008, rand); g.clip();
    for (let x = 6; x < w - 6; x += 3.2 * w / 512) for (const sd of [-1, 1]) { g.strokeStyle = enc(0.62 + rand() * 0.08, 0.45, 0, 0.18); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, cy); g.lineTo(x + H * 0.45, cy + sd * H); g.stroke(); }
    for (let i = 0; i < 10; i++) { const x = rand() * w, r = h * (0.15 + rand() * 0.2); g.fillStyle = enc(0.62, 0.2, 0, 0.16); g.beginPath(); g.ellipse(x, cy + (rand() - 0.5) * H, r * 2, r * 0.6, 0, 0, TAU); g.fill(); }          // (the grey bloom)
    g.restore();
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,1)';
    for (let i = 0; i < 7; i++) { const s = 0.25 + rand() * 0.6, sd = rand() < 0.5 ? -1 : 1, d = H * (0.25 + rand() * 0.45), x = X(s); g.beginPath(); g.moveTo(x, cy + sd * (H - d)); g.lineTo(x + d * 0.45 + 2, cy + sd * (H + 2)); g.lineTo(x + d * 0.45 - 2, cy + sd * (H + 2)); g.closePath(); g.fill(); }          // (small tears along the side veins)
    g.restore();
  }
  g.fillStyle = enc(0.66, 0.7); ribbon(g, [[0, cy], [X(0.5), cy], [X(0.97), cy]], (t) => h * 0.02 * (1 - 0.7 * t));
}
// A BROMELIAD LEAF from its foot (bottom middle) up: a stiff strap, its sides nearly parallel, drawn to a point; the foot
// in the third colour (the red heart of the vase) fading up into the green; faint pale bands across it
function bromeliadPaint(g, rand, w, h, low) {
  const cx = w / 2, k = w / 128, yF = h * 0.995, yT = h * 0.01, pts = []; for (let i = 0; i <= 40; i++) pts.push([cx, yF + (yT - yF) * i / 40]);
  const half = (t) => w * 0.36 * Math.pow(Math.min(1, t * 12), 0.4) * (1 - 0.18 * t) * (t > 0.72 ? Math.pow((1 - t) / 0.28, 0.75) : 1);
  const grad = g.createLinearGradient(0, yF, 0, yT); grad.addColorStop(0, enc(0.4, 0.45, 1)); grad.addColorStop(0.1, enc(0.45, 0.45, 0.6)); grad.addColorStop(0.22, enc(0.5, 0.45, 0)); grad.addColorStop(1, enc(0.56, 0.55, 0));
  g.fillStyle = grad; ribbon(g, pts, half);
  if (low) return;
  g.save(); ribbon(g, pts, half); g.clip();
  for (let y = yF - 10 * k; y > yT; y -= (7 + rand() * 6) * k) { g.fillStyle = enc(0.7, 0.3, 0, 0.18 + rand() * 0.12); g.fillRect(0, y, w, (1.5 + rand() * 2) * k); }          // (faint pale bands)
  const sg = g.createLinearGradient(cx - w * 0.36, 0, cx + w * 0.36, 0); sg.addColorStop(0, enc(0.3, 0.3, 0, 0.45)); sg.addColorStop(0.45, enc(0.7, 0.5, 0, 0.12)); sg.addColorStop(0.55, enc(0.3, 0.4, 0, 0.25)); sg.addColorStop(1, enc(0.72, 0.5, 0, 0.3)); g.fillStyle = sg; g.fillRect(0, 0, w, h);          // (the channel down its middle, lit on one side)
  g.restore();
}
// THE SIXTH SHEET OF HEADS: a heliconia's chain (left half, the whole height): boat-shaped bracts alternating either side
// of a zigzag stalk, the biggest at the foot (the bottom, where it joins its stem), each red (the first colour) going yellow
// (the second) toward its tip, its upper lip edged green (the third); a water hyacinth's spike (top of the right half):
// lilac flowers in a dense spike, their six petals paler at the tips (the second colour), the top petal of each with a
// purple blotch and a yellow eye (the third), no stalk
function heads6Paint(g, rand, w, h, low) {
  const k = w / 256; g.lineCap = 'round'; g.lineJoin = 'round';
  const inCell = (x0, x1, y0, y1, fn) => { g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
  inCell(0, w / 2, 0, h, (W, H) => {
    const cx = W / 2, n = 8, nodes = [];
    for (let i = 0; i <= n; i++) { const t = i / n, y = H * (0.995 - 0.93 * Math.pow(t, 0.92)); nodes.push([cx + (i % 2 ? 1 : -1) * W * 0.05 * (1 - t * 0.6), y]); }
    g.strokeStyle = enc(0.42, 0.05); g.lineWidth = 5 * k; g.beginPath(); nodes.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    for (let i = n - 1; i >= 0; i--) {
      const [x, y] = nodes[i], sd = i % 2 ? 1 : -1, sz = (1 - 0.45 * i / n), L = W * 0.42 * sz, D = H * 0.15 * sz, tip = [x + sd * L, y - D * 1.15], top = [x + sd * L * 0.3, y - D * 1.25], bot = [x + sd * L * 0.6, y + D * 0.62];
      const boat = () => { g.beginPath(); g.moveTo(x, y - D * 0.15); g.quadraticCurveTo(top[0], top[1], tip[0], tip[1]); g.quadraticCurveTo(bot[0], bot[1], x, y + D * 0.2); g.closePath(); };
      const gr = g.createLinearGradient(x, y, tip[0], tip[1]); gr.addColorStop(0, enc(0.5, 0)); gr.addColorStop(0.55, enc(0.56, 0.05)); gr.addColorStop(0.8, enc(0.6, 0.75)); gr.addColorStop(1, enc(0.6, 1));
      g.fillStyle = gr; boat(); g.fill();
      if (!low) { g.save(); boat(); g.clip(); const sh = g.createLinearGradient(x, y + D * 0.2, x, y - D); sh.addColorStop(0, enc(0.3, 0, 0, 0.5)); sh.addColorStop(1, enc(0.8, 0.2, 0, 0)); g.fillStyle = sh; g.fillRect(-W, y - D * 2, W * 3, D * 3); g.restore();
        g.strokeStyle = enc(0.55, 0.5, 1); g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(x + sd * L * 0.08, y - D * 0.3); g.quadraticCurveTo(top[0], top[1], tip[0] - sd * L * 0.06, tip[1] + D * 0.04); g.stroke();
        g.fillStyle = enc(0.55, 0.7, 1); for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(x + sd * L * (0.18 + 0.08 * j), y - D * (0.55 + 0.1 * j), 2.2 * k, 4 * k, sd * 0.6, 0, TAU); g.fill(); } }          // (the small flowers peeping out of the bract)
    }
  });
  inCell(w / 2, w, 0, h / 2, (W, H) => {
    const cx = W / 2, list = [];          // (the spike in a square: W = H)
    g.strokeStyle = enc(0.34, 0.1); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(cx, H * 0.995); g.lineTo(cx, H * 0.2); g.stroke();          // (its own little stalk, the 3D one stopping where the spike begins)
    for (let i = 0; i < (low ? 5 : 7); i++) { const t = i / (low ? 4 : 6), y = H * (0.78 - 0.56 * t) + (rand() - 0.5) * 6 * k, sd = i % 2 ? 1 : -1; list.push({ x: cx + sd * W * (0.18 + rand() * 0.1) * (1 - 0.4 * t), y, s: W * (0.46 - 0.14 * t), a: (rand() - 0.5) * 0.6 + sd * 0.3, z: rand() }); }
    list.sort((p, q) => p.y - q.y);
    for (const f of list.reverse()) {
      for (let p = 0; p < 6; p++) { const a = f.a - Math.PI / 2 + (p - 2.5) / 6 * TAU, top = p === 2 || p === 3, L = f.s * (top ? 0.55 : 0.5); g.save(); g.translate(f.x, f.y); g.rotate(a + Math.PI / 2);
        const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, enc(0.5, 0.2)); gr.addColorStop(1, enc(0.8, 0.95)); g.fillStyle = gr; g.beginPath(); g.ellipse(0, -L * 0.52, L * 0.25, L * 0.5, 0, 0, TAU); g.fill(); g.restore(); }
      const ex = f.x + Math.cos(f.a - Math.PI / 2) * f.s * 0.28, ey = f.y + Math.sin(f.a - Math.PI / 2) * f.s * 0.28;
      g.fillStyle = enc(0.3, 0); g.beginPath(); g.ellipse(ex, ey, f.s * 0.13, f.s * 0.1, f.a, 0, TAU); g.fill();
      g.fillStyle = enc(0.8, 0.5, 1); g.beginPath(); g.ellipse(ex, ey, f.s * 0.06, f.s * 0.045, f.a, 0, TAU); g.fill();
    }
  });
}

// ------------------------------------------------------------------ FLORA CROPS: the eight crops' own pictures (page two)
// Each from its photographs (reference/flora/<crop>/). A field crop is seen in thousands, so its picture carries a whole
// clump (a wheat or rice card is many stalks), and its leaves are its own shape up close (a pumpkin's rough lobes, a
// cabbage's waxy round leaf with its thick pale rib, a carrot's fine fern, a tomato's cut leaflets, a cotton's maple hand).
const inBox = (w, h, m) => (p) => [Math.max(m, Math.min(w - m, p[0])), Math.max(m, Math.min(h - m, p[1]))];
// WHEAT: a clump of straight stalks standing close, each with a few long narrow blades arching off its lower half, and at
// its top a bearded ear: two rows of plump spikelets set alternately up a flat spike, each with a long fine awn standing
// up and a little out, so the ear wears a brush of whiskers. The ears (and their awns) carry the third colour, so the
// plant's own season turns them gold apart from the stalks; a few ears nod a little.
function wheatPaint(g, rand, w, h, low) {
  const k = w / 256, rootY = h * 0.995, stalks = [], fit = inBox(w, h, 4 * k); g.lineCap = 'round';
  const n = low ? 9 : 17;          // (each ear on its own stalk, spaced so the stalks show between them)
  for (let i = 0; i < n; i++) stalks.push({ x: w / 2 + (rand() + rand() - 1) * w * 0.2, a: (rand() + rand() - 1) * 0.13, len: h * (0.76 + rand() * 0.12), depth: rand(), nod: (rand() - 0.5) * 0.5 });
  stalks.sort((p, q) => p.depth - q.depth);
  const blade = (at, sd, L, up, lum, yel) => {          // a leaf: off the stalk, arching out and over
    const mid = [at[0] + sd * L * 0.3, at[1] - L * up * 0.7], end = fit([at[0] + sd * L * (0.55 + rand() * 0.2), at[1] - L * up * 0.55 + L * (0.05 + rand() * 0.2)]);
    const pts = bez(at, mid, end, 12), wd = (low ? 7 : 4.6) * k * (0.8 + rand() * 0.4);
    g.fillStyle = enc(lum * 0.7, yel * 0.8); ribbon(g, pts, (t) => wd * 0.5 * Math.pow(1 - t, 0.6) * Math.min(1, 0.45 + t * 6) + 0.4 * k);
    const gr = g.createLinearGradient(at[0], at[1], end[0], end[1]); gr.addColorStop(0, enc(lum * 0.85, yel)); gr.addColorStop(1, enc(lum * 1.15, Math.min(1, yel + 0.15))); g.fillStyle = gr;
    ribbon(g, pts, (t) => wd * 0.5 * Math.pow(1 - t, 0.6) * Math.min(1, 0.45 + t * 6));
  };
  for (const s of stalks) {
    const tone = 0.34 + 0.46 * s.depth, yel = 0.3 + rand() * 0.35, top = [s.x + Math.sin(s.a) * s.len, rootY - Math.cos(s.a) * s.len];
    const stem = bez([s.x, rootY], [s.x + Math.sin(s.a) * s.len * 0.5, rootY - s.len * 0.5], top, 12);
    for (let q = 0; q < (low ? 3 : 4); q++) { const u = 0.08 + 0.6 * (q + rand() * 0.6) / 4, at = stem[Math.round(u * 12)]; blade(at, q % 2 ? 1 : -1, h * (0.16 + rand() * 0.1) * (1 - u * 0.3), 0.75 + rand() * 0.5, tone * (0.85 + rand() * 0.2), yel); }
    g.fillStyle = enc(tone * 0.95, yel + 0.1); ribbon(g, stem, (t) => (low ? 3.2 : 2.1) * k * (1 - 0.35 * t));
    if (!low) { g.fillStyle = enc(Math.min(1, tone * 1.3), yel + 0.2, 0, 0.5); ribbon(g, stem.map((p) => [p[0] - 0.5 * k, p[1]]), (t) => 0.6 * k * (1 - 0.3 * t)); }
    // the ear: along the stalk's own line, nodding a little
    const ang = s.a + s.nod * 0.35, L = h * (0.115 + rand() * 0.03), dx = Math.sin(ang), dy = -Math.cos(ang), nx = -dy, ny = dx, ns = low ? 8 : 13, el = Math.min(1, tone * 1.0);
    for (let j = 0; j < ns; j++) {          // the awns first, behind the spikelets: fine whiskers up and out
      const u = (j + 0.5) / ns, sd = j % 2 ? 1 : -1, cx = top[0] + dx * L * u + nx * sd * 1.5 * k, cy = top[1] + dy * L * u + ny * sd * 1.5 * k, aa = ang + sd * (0.1 + 0.05 * (1 - u)), AL = h * (0.035 + rand() * 0.02);          // (short awns held close: a plump spike, not a plume)
      const e = fit([cx + Math.sin(aa) * AL, cy - Math.cos(aa) * AL]); g.strokeStyle = enc(Math.min(1, el * 0.95), 0.6, 1, low ? 0.7 : 0.5); g.lineWidth = (low ? 1.4 : 0.7) * k; g.beginPath(); g.moveTo(cx, cy); g.lineTo(e[0], e[1]); g.stroke();
    }
    g.strokeStyle = enc(el * 0.8, 0.5, 1); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(top[0] + dx * L, top[1] + dy * L); g.stroke();
    for (let j = 0; j < ns; j++) {          // the spikelets: plump, alternate, lit on one side
      const u = (j + 0.5) / ns, sd = j % 2 ? 1 : -1, cx = top[0] + dx * L * u + nx * sd * 1.6 * k, cy = top[1] + dy * L * u + ny * sd * 1.6 * k, r = (low ? 3.6 : 2.8) * k * (1 - 0.25 * u);
      g.fillStyle = enc(el * (sd > 0 ? 0.82 : 1.05), 0.55, 1); g.beginPath(); g.ellipse(cx, cy, r * 0.75, r * 1.25, ang + sd * 0.35, 0, TAU); g.fill();
      if (!low) { g.fillStyle = enc(Math.min(1, el * 1.3), 0.7, 1, 0.6); g.beginPath(); g.ellipse(cx - nx * r * 0.25, cy - ny * r * 0.25, r * 0.3, r * 0.7, ang + sd * 0.35, 0, TAU); g.fill(); }
    }
  }
}
// A YOUNG CEREAL (wheat, rice): a few broad soft blades from one point, some upright, the outer ones arching over
function cerealYoungPaint(g, rand, w, h, low) {
  const k = w / 128, n = low ? 7 : 12, items = []; g.lineCap = 'round';
  for (let i = 0; i < n; i++) items.push({ a: (rand() + rand() - 1) * 0.75, len: h * (0.55 + rand() * 0.43), bow: (rand() - 0.5) * 0.5, depth: rand() });
  items.sort((p, q) => p.depth - q.depth);
  for (const b of items) {
    const p0 = [w / 2 + (rand() - 0.5) * 6 * k, h * 0.995], p2 = [Math.max(4 * k, Math.min(w - 4 * k, w / 2 + Math.sin(b.a) * b.len * 0.8 + b.bow * w * 0.2)), h - Math.cos(b.a * 0.8) * b.len], p1 = [(p0[0] + p2[0]) / 2 - b.bow * w * 0.1, (p0[1] + p2[1]) / 2 - b.len * 0.1];
    const tone = 0.38 + 0.46 * b.depth, yel = 0.25 + rand() * 0.4, line = bez(p0, p1, p2, 14), wd = (low ? 9 : 6.5) * k, hw = (t) => wd * 0.5 * Math.pow(1 - t, 0.7) * Math.min(1, 0.5 + t * 5);
    g.fillStyle = enc(tone * 0.7, yel * 0.8); ribbon(g, line, (t) => hw(t) + 0.5 * k);
    const gr = g.createLinearGradient(0, h, 0, p2[1]); gr.addColorStop(0, enc(tone * 0.7, yel * 0.6)); gr.addColorStop(0.35, enc(tone, yel)); gr.addColorStop(1, enc(Math.min(1, tone * 1.15), Math.min(1, yel + 0.15))); g.fillStyle = gr; ribbon(g, line, hw);
    if (!low) { g.fillStyle = enc(Math.min(1, tone * 1.35), Math.min(1, yel + 0.2), 0, 0.45); ribbon(g, line, (t) => hw(t) * 0.18); }
  }
}
// STUBBLE: what the reaper leaves: short cut straw stalks standing in a tuft, hollow pale cut ends, a few broken over,
// and loose straw lying at their feet (in the plant's two colours: the harvested recipe gives them straw)
function stubblePaint(g, rand, w, h, low) {
  const k = w / 256, rootY = h * 0.99, n = low ? 26 : 60; g.lineCap = 'round';
  for (let i = 0; i < (low ? 5 : 12); i++) {          // a little loose straw at their feet (short: the card stands upright, so long straw would hang in the air)
    const x = w * (0.3 + rand() * 0.4), y = h * (0.93 + rand() * 0.05), a = (rand() - 0.5) * 0.9, L = w * (0.03 + rand() * 0.05);
    g.strokeStyle = enc(0.45 + rand() * 0.35, 0.5 + rand() * 0.4); g.lineWidth = (low ? 3 : 1.8) * k; g.beginPath(); g.moveTo(x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2); g.lineTo(x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2); g.stroke();
  }
  const items = []; for (let i = 0; i < n; i++) items.push({ x: w / 2 + (rand() + rand() - 1) * w * 0.33, a: (rand() + rand() - 1) * 0.2, len: h * (0.35 + rand() * 0.5), depth: rand(), broken: rand() < 0.15 && false });          // (none bent over: a bent straw on an upright card reads as a stick across the air)
  items.sort((p, q) => p.depth - q.depth);
  for (const s of items) {
    const tone = 0.38 + 0.48 * s.depth, yel = 0.45 + rand() * 0.45, top = [s.x + Math.sin(s.a) * s.len, rootY - Math.cos(s.a) * s.len];
    g.strokeStyle = enc(tone * 0.8, yel); g.lineWidth = (low ? 4 : 2.6) * k; g.beginPath(); g.moveTo(s.x, rootY); g.lineTo(top[0], top[1]); g.stroke();
    if (s.broken) { const b = s.a + (rand() < 0.5 ? -1 : 1) * (1.2 + rand() * 0.6), L = s.len * 0.6; g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(Math.max(3 * k, Math.min(w - 3 * k, top[0] + Math.sin(b) * L)), Math.min(rootY, top[1] - Math.cos(b) * L)); g.stroke(); continue; }
    if (!low) { g.fillStyle = enc(Math.min(1, tone * 1.35), Math.min(1, yel + 0.15)); g.beginPath(); g.ellipse(top[0], top[1], 1.6 * k, 1.0 * k, 0, 0, TAU); g.fill(); }
  }
}
// RICE: a dense fountain of long fine bright blades from a tight foot, rising steeply and arching out, and among them
// slim stalks whose loose panicles arch over and hang, each branch strung with small grains (the grains and their
// branches in the third colour, so the plant's season turns them gold apart from its leaves)
function ricePaint(g, rand, w, h, low) {
  const k = w / 256, rootY = h * 0.995, fit = inBox(w, h, 4 * k), items = []; g.lineCap = 'round';
  for (let i = 0; i < (low ? 22 : 50); i++) items.push({ kind: 'leaf', a: (rand() + rand() - 1) * 0.55, len: h * (0.55 + rand() * 0.42), depth: rand() });
  for (let i = 0; i < (low ? 6 : 11); i++) items.push({ kind: 'panicle', a: (rand() + rand() - 1) * 0.3, len: h * (0.66 + rand() * 0.2), depth: 0.3 + rand() * 0.7, sd: rand() < 0.5 ? -1 : 1 });
  items.sort((p, q) => p.depth - q.depth);
  for (const b of items) {
    const tone = 0.36 + 0.48 * b.depth, x0 = w / 2 + (rand() - 0.5) * w * 0.07, p0 = [x0, rootY];
    if (b.kind === 'leaf') {
      const sd = Math.sign(b.a || 1), arch = 0.25 + rand() * 0.5, p1 = [x0 + Math.sin(b.a) * b.len * 0.55, rootY - b.len * 0.78], p2 = fit([x0 + Math.sin(b.a) * b.len * 0.8 + sd * b.len * arch * 0.4, rootY - b.len * (0.86 - arch * 0.5)]);
      const line = bez(p0, p1, p2, 14), wd = (low ? 6 : 3.8) * k * (0.8 + rand() * 0.4), yel = 0.35 + rand() * 0.4, hw = (t) => wd * 0.5 * Math.pow(1 - t, 0.8) * Math.min(1, 0.5 + t * 5);
      g.fillStyle = enc(tone * 0.68, yel * 0.8); ribbon(g, line, (t) => hw(t) + 0.4 * k);
      const gr = g.createLinearGradient(0, rootY, 0, p2[1]); gr.addColorStop(0, enc(tone * 0.65, yel * 0.7)); gr.addColorStop(0.3, enc(tone, yel)); gr.addColorStop(1, enc(Math.min(1, tone * 1.18), Math.min(1, yel + 0.2))); g.fillStyle = gr; ribbon(g, line, hw);
      continue;
    }
    // a culm up, its panicle hooking over and hanging, side branches drooping from it with grains along them
    const top = [x0 + Math.sin(b.a) * b.len, rootY - Math.cos(b.a) * b.len], stem = bez(p0, [x0 + Math.sin(b.a) * b.len * 0.5, rootY - b.len * 0.5], top, 10);
    g.fillStyle = enc(tone * 0.9, 0.55); ribbon(g, stem, (t) => (low ? 2.6 : 1.6) * k);
    const PL = h * (0.2 + rand() * 0.06), hook = bez(top, [top[0] + b.sd * PL * 0.32, top[1] - PL * 0.1], fit([top[0] + b.sd * PL * 0.42, top[1] + PL * 0.72]), 10), gl = Math.min(1, tone * 0.98);          // (bent over at the top and hanging, as the grain fills)
    g.strokeStyle = enc(gl * 0.8, 0.6, 1); g.lineWidth = (low ? 2.4 : 1.3) * k; g.beginPath(); hook.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    for (let j = 2; j < hook.length; j++) {
      const p = hook[j], m = low ? 1 : 2;
      for (let e = 0; e < m; e++) {
        const bl = PL * (0.14 + rand() * 0.16), ba = Math.PI / 2 + (rand() - 0.5) * 0.35, end = fit([p[0] + Math.cos(ba) * bl + b.sd * bl * 0.12, p[1] + Math.sin(ba) * bl]);          // (the side branches hang close along it)
        g.strokeStyle = enc(gl * 0.75, 0.55, 1, 0.9); g.lineWidth = (low ? 1.6 : 0.8) * k; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(end[0], end[1]); g.stroke();
        for (let z = 0; z < (low ? 3 : 6); z++) { const u = 0.15 + 0.85 * z / 5, gx = p[0] + (end[0] - p[0]) * u, gy = p[1] + (end[1] - p[1]) * u, gr = (low ? 2.8 : 2.0) * k;
          g.fillStyle = enc(gl * (0.85 + rand() * 0.3), 0.6 + rand() * 0.3, 1); g.beginPath(); g.ellipse(gx + (rand() - 0.5) * 2 * k, gy, gr * 0.55, gr, Math.atan2(end[1] - p[1], end[0] - p[0]) - Math.PI / 2, 0, TAU); g.fill(); }
      }
    }
  }
}
// CORN'S PARTS, for crossed cards (a recipe's `sub` picks one): the tassel (the left half: a stiff middle spike and a dozen side
// branches spreading and drooping a little, hung with small pale florets and dangling anthers) and an ear's silk (the
// top right: a tuft of fine glossy threads spilling out of the husk's tip, pale green going brown at their ends)
function cornBitsPaint(g, rand, w, h, low) {
  const k = w / 256; g.lineCap = 'round';
  const box = (a, b, c, e, fn) => { const x0 = a * w, x1 = b * w, y0 = c * h, y1 = e * h; g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); g.clip(); g.translate(x0, y0); fn(x1 - x0, y1 - y0); g.restore(); };
  box(0, 0.5, 0, 1, (W, H) => {
    const cx = W / 2, foot = H * 0.995, top = H * 0.03, br = low ? 7 : 12;
    const floret = (x, y, a) => { g.fillStyle = enc(0.6 + rand() * 0.3, 0.6 + rand() * 0.3, 1); g.beginPath(); g.ellipse(x, y, 1.6 * k * (low ? 1.6 : 1), 3.0 * k * (low ? 1.4 : 1), a, 0, TAU); g.fill();
      if (!low && rand() < 0.35) { g.strokeStyle = enc(0.75, 0.9, 1, 0.8); g.lineWidth = 0.7 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 3 * k, y + 5 * k); g.stroke(); } };
    g.strokeStyle = enc(0.5, 0.55, 1); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx, top); g.stroke();
    for (let y = top + 4 * k; y < H * 0.55; y += (low ? 5 : 3.2) * k) floret(cx + (rand() - 0.5) * 4 * k, y, (rand() - 0.5) * 0.4);
    for (let i = 0; i < br; i++) {
      const y0 = H * (0.5 + 0.4 * i / br), sd = i % 2 ? 1 : -1, L = W * (0.32 + rand() * 0.14), droop = 0.25 + rand() * 0.5;
      const pts = bez([cx, y0], [cx + sd * L * 0.55, y0 - L * 0.55], [Math.max(3 * k, Math.min(W - 3 * k, cx + sd * L * 0.95)), y0 - L * (0.6 - droop)], 10);
      g.strokeStyle = enc(0.48, 0.5, 1); g.lineWidth = 1.6 * k; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      for (let j = 3; j < pts.length; j++) floret(pts[j][0] + (rand() - 0.5) * 3 * k, pts[j][1] + 2 * k, Math.atan2(pts[j][1] - pts[j - 1][1], pts[j][0] - pts[j - 1][0]) + Math.PI / 2);
    }
  });
  box(0.5, 1, 0, 0.5, (W, H) => {          // the silk, spilling from the bottom middle
    const cx = W / 2, foot = H * 0.99;
    for (let i = 0; i < (low ? 30 : 90); i++) { const a = (rand() + rand() - 1) * 1.3, L = H * (0.4 + rand() * 0.55), droop = (rand() - 0.3) * 0.8, e = [Math.max(3 * k, Math.min(W - 3 * k, cx + Math.sin(a) * L)), Math.max(3 * k, foot - Math.cos(a) * L * (1 - droop * 0.5))];
      const gr = g.createLinearGradient(cx, foot, e[0], e[1]); gr.addColorStop(0, enc(0.75, 0.85, 0)); gr.addColorStop(0.6, enc(0.7, 0.9, 0.4)); gr.addColorStop(1, enc(0.45, 0.7, 1)); g.strokeStyle = gr; g.lineWidth = (low ? 1.6 : 0.8) * k;
      g.beginPath(); g.moveTo(cx + (rand() - 0.5) * 6 * k, foot); g.quadraticCurveTo(cx + Math.sin(a) * L * 0.5, foot - L * 0.6, e[0], e[1]); g.stroke(); }
  });
}
// A LOBED LEAF from above, on its stalk at the bottom middle: `lobes` points round a heart-shaped foot, `cut` how deep the
// bays between them go, `teeth` small teeth all round; veins from the foot out into each lobe; `mottle` pale blotches
// along the main veins (a pumpkin's silvery flecks), `rough` a speckle of tiny hairs catching the light
function lobedLeafPaint(g, rand, w, h, low, o) {
  const cx = w / 2, cy = h * (o.cy ?? 0.5), R = w * (o.R ?? 0.45), N = 120, lum = o.lum ?? 0.52, yel = o.yel ?? 0.4, nl = o.lobes ?? 5, span = o.span ?? 1.55;
  const lobeAng = (j) => Math.PI + (j - (nl - 1) / 2) / ((nl - 1) / 2) * span;          // (th = pi: the tip, up the picture; th = 0: the cleft at the stalk)
  const rad = (th) => { const d = Math.abs(((th + Math.PI) % TAU + TAU) % TAU - Math.PI); let best = 0;
    for (let j = 0; j < nl; j++) { const da = Math.abs(((th - lobeAng(j) + Math.PI) % TAU + TAU) % TAU - Math.PI), lw = (o.lobeW ?? 0.42) * (j === (nl - 1) / 2 ? 1.1 : 1); best = Math.max(best, Math.exp(-Math.pow(da / lw, 2)) * (j === (nl - 1) / 2 ? 1 : 0.9 - 0.12 * Math.abs(j - (nl - 1) / 2) / ((nl - 1) / 2))); }
    const base = (1 - (o.cut ?? 0.35)) + (o.cut ?? 0.35) * best, heart = 0.2 + 0.8 * Math.pow(Math.sin(Math.min(Math.PI / 2, d * 0.95)), 0.6);
    return R * base * heart * (1 + (o.teeth ?? 0.03) * Math.cos(th * (o.nTeeth ?? 46))); };
  const P = (th, r) => [cx + Math.sin(th) * r, cy - Math.cos(th) * r * -1];          // (th 0: straight down, the stalk)
  g.strokeStyle = enc(lum * 0.95, yel + 0.15); g.lineWidth = w * (o.stalkW ?? 0.03); g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.lineTo(cx, cy + R * 0.05); g.stroke();
  const path = () => { g.beginPath(); for (let i = 0; i <= N; i++) { const th = i / N * TAU, p = P(th, rad(th)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); };
  g.save(); path(); g.clip();
  const gr = g.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 1.1); gr.addColorStop(0, enc(lum * 0.8, yel * 0.8)); gr.addColorStop(0.6, enc(lum, yel)); gr.addColorStop(1, enc(lum * 1.1, Math.min(1, yel + 0.15))); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (!low) {
    for (let i = 0; i < 8; i++) { g.fillStyle = enc(lum * (rand() < 0.5 ? 1.15 : 0.85), clamp01(yel + (rand() - 0.5) * 0.3), 0, 0.25); g.beginPath(); g.ellipse(cx + (rand() - 0.5) * R * 1.5, cy + (rand() - 0.5) * R * 1.5, R * (0.12 + rand() * 0.18), R * 0.12, rand() * 3, 0, TAU); g.fill(); }
    // the veins: one into every lobe from the foot, each with side veins; pale, and blotched along them where asked
    for (let j = 0; j < nl; j++) { const th = lobeAng(j), r = rad(th) * 0.95, e = P(th, r);
      if (o.mottle) for (let q = 0; q < 7; q++) { const u = 0.15 + 0.8 * rand(), p = P(th + (rand() - 0.5) * 0.25, r * u); g.fillStyle = enc(Math.min(1, lum * 1.55), yel * 0.4, 0, 0.35 * o.mottle); g.beginPath(); g.ellipse(p[0], p[1], R * (0.04 + rand() * 0.07), R * 0.035, th + Math.PI / 2, 0, TAU); g.fill(); }
      g.strokeStyle = enc(lum * 1.32, Math.min(1, yel + 0.2), 0, 0.75); g.lineWidth = Math.max(1, w * (o.vein ?? 0.012)); g.beginPath(); g.moveTo(cx, cy); g.lineTo(e[0], e[1]); g.stroke();
      g.lineWidth = Math.max(0.7, w * (o.vein ?? 0.012) * 0.5); g.strokeStyle = enc(lum * 1.2, Math.min(1, yel + 0.15), 0, 0.5);
      for (let q = 1; q <= 4; q++) { const u = q / 5, b = P(th, r * u); for (const sd of [-1, 1]) { const f = P(th + sd * 0.5 * (1 - u * 0.4), r * (u + 0.18)); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(f[0], f[1]); g.stroke(); } } }
    if (o.rough) for (let i = 0; i < 260 * o.rough; i++) { const p = [cx + (rand() - 0.5) * R * 2, cy + (rand() - 0.5) * R * 2]; g.fillStyle = enc(Math.min(1, lum * (rand() < 0.6 ? 1.4 : 0.7)), yel * 0.7, 0, 0.35); g.fillRect(p[0], p[1], 1.2, 1.2); }
    g.strokeStyle = enc(lum * 0.75, yel, 0, 0.6); g.lineWidth = Math.max(1.5, w * 0.012); path(); g.stroke();
  }
  g.restore();
}
// CABBAGE LEAF: broad and round, its edge waved and frilled a little, cupped, a thick pale midrib widening to its foot and
// pale veins forking from it; waxy (a grey bloom: the light colour is the bloom)
function cabbageLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, cy = h * 0.47, R = w * 0.42, N = 96, lum = 0.54, yel = 0.5;
  const rad = (th) => { const d = Math.abs(((th + Math.PI) % TAU + TAU) % TAU - Math.PI); return R * (0.3 + 0.7 * Math.pow(Math.sin(Math.min(Math.PI / 2, d * 1.05)), 0.5)) * (1 + 0.045 * Math.sin(th * 13 + 1) + 0.025 * Math.sin(th * 31)); };
  const P = (th, r) => [cx + Math.sin(th) * r, cy + Math.cos(th) * r];
  g.lineCap = 'round';
  const path = () => { g.beginPath(); for (let i = 0; i <= N; i++) { const th = i / N * TAU, p = P(th, rad(th)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); };
  g.save(); path(); g.clip();
  const gr = g.createRadialGradient(cx, cy + R * 0.3, R * 0.1, cx, cy, R * 1.1); gr.addColorStop(0, enc(lum * 0.85, yel * 0.9)); gr.addColorStop(0.7, enc(lum, yel)); gr.addColorStop(1, enc(lum * 1.12, Math.min(1, yel + 0.2))); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (!low) {
    for (let i = 0; i < 10; i++) { g.fillStyle = enc(lum * (rand() < 0.5 ? 1.15 : 0.85), clamp01(yel + (rand() - 0.5) * 0.3), 0, 0.25); g.beginPath(); g.ellipse(cx + (rand() - 0.5) * R * 1.5, cy + (rand() - 0.5) * R * 1.5, R * (0.1 + rand() * 0.2), R * 0.1, rand() * 3, 0, TAU); g.fill(); }
    for (let i = 1; i <= 6; i++) { const t = i / 7, y = cy + R * 0.7 - t * R * 1.55; for (const sd of [-1, 1]) { const e = P(Math.PI - sd * (0.35 + 1.7 * (1 - t)), rad(Math.PI - sd * (0.35 + 1.7 * (1 - t))) * 0.93);
      g.strokeStyle = enc(Math.min(1, lum * 1.45), yel * 0.6, 0, 0.7); g.lineWidth = w * 0.01; g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + (e[0] - cx) * 0.35, y - R * 0.08, e[0], e[1]); g.stroke();
      const f = [cx + (e[0] - cx) * 0.55, y + (e[1] - y) * 0.55 - R * 0.06]; g.lineWidth = w * 0.006; g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(f[0] + (e[0] - cx) * 0.3, f[1] - R * 0.18); g.stroke(); } }
    // the cupping: lit across the near half, shaded at the foot
    const sh = g.createLinearGradient(0, cy - R, 0, cy + R); sh.addColorStop(0, enc(lum * 1.25, yel, 0, 0.18)); sh.addColorStop(0.6, enc(lum, yel, 0, 0)); sh.addColorStop(1, enc(lum * 0.6, yel, 0, 0.3)); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.strokeStyle = enc(lum * 0.85, yel, 0, 0.3); g.lineWidth = Math.max(1.5, w * 0.01); path(); g.stroke();
  }
  g.restore();
  // the midrib: thick and pale, out from the foot, thinning toward the tip
  const mid = bez([cx, h * 0.995], [cx + w * 0.02, cy + R * 0.2], [cx, cy - R * 0.85], 12);
  g.fillStyle = enc(Math.min(1, lum * 1.45), yel * 0.55); ribbon(g, mid, (t) => w * (0.048 * Math.pow(1 - t, 1.3) + 0.008));
}
// CARROT LEAF: a long bare stalk, then a triangular blade cut three times over into fine narrow segments (a fine fern),
// bright, the segments a little apart so the sky shows through
function carrotLeafPaint(g, rand, w, h, low) {
  const k = w / 128, x = w / 2, y0 = h * 0.995, y1 = h * 0.04, bladeFrom = 0.2; g.lineCap = 'round';          // (the blade starts low: the tops are a feathery tuft, not leaves on bare stalks)
  g.strokeStyle = enc(0.5, 0.5); g.lineWidth = (low ? 3.4 : 2.4) * k; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 3 * k, (y0 + y1) / 2, x, y1); g.stroke();
  const seg = (sx, sy, a, L, lum, yel) => { const e = [sx + Math.cos(a) * L, sy + Math.sin(a) * L]; g.strokeStyle = enc(lum, yel); g.lineWidth = (low ? 2.4 : 1.3) * k; g.beginPath(); g.moveTo(sx, sy); g.lineTo(e[0], e[1]); g.stroke(); };
  const pinna = (sx, sy, a, L, d) => {          // a side branch with its own side branches, each ending in fine segments
    const e = [sx + Math.cos(a) * L, sy + Math.sin(a) * L], lum = 0.46 + rand() * 0.2, yel = 0.3 + rand() * 0.35;
    g.strokeStyle = enc(lum * 0.9, yel); g.lineWidth = (low ? 1.7 : 1.0) * k; g.beginPath(); g.moveTo(sx, sy); g.lineTo(e[0], e[1]); g.stroke();
    const m = d > 0 ? 5 : 3;          // (fine and lacy: thin segments, more of them)
    for (let i = 0; i < m; i++) { const u = 0.25 + 0.7 * i / m, px = sx + (e[0] - sx) * u, py = sy + (e[1] - sy) * u, l = L * (d > 0 ? 0.42 : 0.3) * (1 - u * 0.4);
      for (const sd of [-1, 1]) { const aa = a + sd * (0.8 + rand() * 0.25); if (d > 0) pinna(px, py, aa, l, d - 1); else seg(px, py, aa, l, lum * (0.9 + rand() * 0.2), yel); } }
    if (d === 0) seg(e[0], e[1], a, L * 0.25, lum, yel);
  };
  const pairs = low ? 4 : 6;
  for (let i = 0; i < pairs; i++) { const t = bladeFrom + (1 - bladeFrom) * (i + 0.4) / pairs, y = y0 + (y1 - y0) * t, L = w * 0.42 * (1 - (t - bladeFrom) / (1 - bladeFrom) * 0.7);
    for (const sd of [-1, 1]) pinna(x, y, -Math.PI / 2 + sd * (1.1 - 0.3 * (t - bladeFrom)), L * (0.9 + rand() * 0.15), low ? 0 : 1); }
  pinna(x, y1 + h * 0.06, -Math.PI / 2, h * 0.07, 0);
}
// TOMATO LEAF: a compound leaf: a stalk with three or four pairs of big leaflets, each an oval cut and toothed at its
// edge and a little puckered, small leaflets between them, one at the tip; a soft dull green
function tomatoLeafPaint(g, rand, w, h, low) {
  const x = w / 2, y0 = h * 0.995, y1 = h * 0.06, pairs = 3; g.lineCap = 'round';
  g.strokeStyle = enc(0.5, 0.55); g.lineWidth = w * 0.018; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + w * 0.03, (y0 + y1) / 2, x, y1 + h * 0.12); g.stroke();
  for (let i = 0; i < pairs; i++) { const t = 0.3 + 0.55 * i / pairs, y = y0 + (y1 - y0) * t, len = w * (0.4 - 0.05 * i);          // (big coarse leaflets)
    for (const sd of [-1, 1]) {
      const a = -Math.PI / 2 + sd * (1.15 - 0.15 * i) + (rand() - 0.5) * 0.15; drawLeaf(g, rand, x, y, a, len * (0.9 + rand() * 0.15), len * 0.55, 'oak', 0.48 + rand() * 0.12, 0.3 + rand() * 0.25, low);
      if (!low) { const ty = y + (y0 - y1) * 0.07, ll = len * 0.3; drawLeaf(g, rand, x, ty, -Math.PI / 2 + sd * 1.3, ll, ll * 0.6, 'tooth', 0.46, 0.35, low); }
    } }
  drawLeaf(g, rand, x, y1 + h * 0.13, -Math.PI / 2, h * 0.2, w * 0.2, 'oak', 0.56, 0.45, low);
}
// A TOMATO TRUSS: a zigzag stalk hung with five round fruits of different sizes, each with its green star of a calyx
// on top (the fruit in the plant's fruit colours, green then red; the calyx and stalk in the third colour)
function tomatoTrussPaint(g, rand, w, h, low) {
  const k = w / 128; g.lineCap = 'round';
  const pts = [[w * 0.5, h * 0.03]]; for (let i = 1; i <= 5; i++) pts.push([w * (0.5 + (i % 2 ? 0.2 : -0.2) * (0.6 + rand() * 0.4)), h * (0.03 + 0.15 * i)]);
  g.strokeStyle = enc(0.45, 0.5, 1); g.lineWidth = 2.5 * k; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
  const fr = []; for (let i = 1; i <= 5; i++) { const r = w * (0.17 - 0.012 * i) * (0.85 + rand() * 0.3), p = pts[i], sd = i % 2 ? 1 : -1; fr.push({ x: Math.max(r + 2, Math.min(w - r - 2, p[0] + sd * r * 0.4)), y: Math.min(h - r - 2, p[1] + r * 0.9), r }); }
  fr.sort((a, b) => b.r - a.r);
  for (const f of fr) {
    const gr = g.createRadialGradient(f.x - f.r * 0.35, f.y - f.r * 0.35, f.r * 0.1, f.x, f.y, f.r); gr.addColorStop(0, enc(0.95, 0.8)); gr.addColorStop(0.5, enc(0.68, 0.6)); gr.addColorStop(1, enc(0.38, 0.35));
    g.fillStyle = gr; g.beginPath(); g.ellipse(f.x, f.y, f.r, f.r * 0.92, 0, 0, TAU); g.fill();
    if (!low) { g.fillStyle = enc(1, 0.9, 0, 0.55); g.beginPath(); g.ellipse(f.x - f.r * 0.4, f.y - f.r * 0.4, f.r * 0.16, f.r * 0.1, -0.7, 0, TAU); g.fill(); }
    g.strokeStyle = enc(0.5, 0.6, 1); g.lineWidth = 1.6 * k; for (let s = 0; s < 5; s++) { const a = -Math.PI / 2 + s / 5 * TAU + rand() * 0.3; g.beginPath(); g.moveTo(f.x, f.y - f.r * 0.85); g.lineTo(f.x + Math.cos(a) * f.r * 0.5, f.y - f.r * 0.85 + Math.sin(a) * f.r * 0.3); g.stroke(); }
  }
}
// COTTON BOLLS: four bolls on a twig, each burst open into three or four fat locks of white fluff held in the brown
// pointed husk of its split capsule (the fluff in the fruit colours, white when ripe; the husks and twig in the third)
function cottonBollPaint(g, rand, w, h, low) {
  const k = w / 128; g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = enc(0.3, 0.4, 1); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(w * 0.5, h * 0.99); g.lineTo(w * 0.5, h * 0.5); g.lineTo(w * 0.32, h * 0.72); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.72, h * 0.7); g.moveTo(w * 0.5, h * 0.5); g.lineTo(w * 0.3, h * 0.3); g.moveTo(w * 0.5, h * 0.5); g.lineTo(w * 0.7, h * 0.32); g.stroke();
  const spots = [[0.3, 0.3, 0.2], [0.7, 0.32, 0.19], [0.32, 0.72, 0.2], [0.72, 0.7, 0.18]];
  for (const [u, v, s] of spots) {
    const cx = w * u, cy = h * v, r = w * s, n = rand() < 0.5 ? 4 : 3, a0 = rand() * TAU;
    g.fillStyle = enc(0.35, 0.4, 1);          // the husk: pointed brown bracts showing between and round the locks
    for (let j = 0; j < n; j++) { const a = a0 + (j + 0.5) / n * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - 0.25) * r * 0.6, cy + Math.sin(a - 0.25) * r * 0.6); g.lineTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15); g.lineTo(cx + Math.cos(a + 0.25) * r * 0.6, cy + Math.sin(a + 0.25) * r * 0.6); g.closePath(); g.fill(); }
    for (let j = 0; j < n; j++) { const a = a0 + j / n * TAU, lx = cx + Math.cos(a) * r * 0.45, ly = cy + Math.sin(a) * r * 0.45;          // the locks: soft lumpy balls of fluff
      for (let q = 0; q < (low ? 3 : 9); q++) { const px = lx + (rand() - 0.5) * r * 0.4, py = ly + (rand() - 0.5) * r * 0.4, pr = r * (0.22 + rand() * 0.16), gr = g.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
        gr.addColorStop(0, enc(1, 0.85)); gr.addColorStop(0.7, enc(0.82, 0.6)); gr.addColorStop(1, enc(0.6, 0.4, 0, 0.8)); g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill(); } }
  }
}
// ------------------------------------------------------------------ FLORA VINES (on the second page)
// Each painted from its own seed (never the shared stream's place in the list), so a picture added before them in a merge
// leaves them as they are, and they leave the others as they are.
// A palmate leaf from its foot: the outline r(a) round the point where the stalk meets the blade, five main veins
// out into the lobes; `lobes` [[angle, reach, width]], `body` the blade between them, `teeth` how many and how deep
function lobedLeaf(g, rand, cx, foot, S, o) {
  const { lobes, body, teeth = [0, 0], sinus = 0.2 } = o;
  const rAt = (a) => { let r = body * (0.78 + 0.22 * Math.cos(a * 0.5)); for (const [la, ll, lw] of lobes) { const d = Math.abs(a - la); if (d < lw) r = Math.max(r, ll - (ll - body) * Math.pow(d / lw, o.lobePow ?? 1.4)); } return r * (1 - teeth[1] * Math.pow(Math.abs(Math.sin(a * teeth[0] * 0.5)), 3)); };
  const span = Math.PI - sinus, pts = []; for (let i = 0; i <= 220; i++) { const a = -span + i / 220 * 2 * span, r = rAt(a); pts.push([cx + Math.sin(a) * r * S, foot - Math.cos(a) * r * S]); }
  const outline = () => { g.beginPath(); g.moveTo(cx, foot); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); };
  const gr = g.createRadialGradient(cx - S * 0.15, foot - S * 0.45, S * 0.05, cx, foot - S * 0.3, S * 1.0); gr.addColorStop(0, enc(0.62, 0.42)); gr.addColorStop(0.6, enc(0.5, 0.3)); gr.addColorStop(1, enc(0.56, 0.5));
  g.fillStyle = gr; outline(); g.fill();
  if (o.low) return;
  g.save(); outline(); g.clip();
  for (let i = 0; i < 260; i++) { const a = (rand() * 2 - 1) * span, r = Math.sqrt(rand()) * rAt(a) * S; g.fillStyle = enc(0.4 + rand() * 0.25, 0.25 + rand() * 0.3, 0, 0.12); g.beginPath(); g.arc(cx + Math.sin(a) * r, foot - Math.cos(a) * r, S * (0.02 + rand() * 0.04), 0, TAU); g.fill(); }          // (a soft mottle)
  g.strokeStyle = enc(0.74, 0.55, 0, 0.55); g.lineCap = 'round';
  for (const [la, ll] of lobes) { const ux = Math.sin(la), uy = -Math.cos(la), L = ll * S * 0.95; g.lineWidth = Math.max(0.8, S * 0.022); g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx + ux * L, foot + uy * L); g.stroke();
    for (const sd of [-1, 1]) for (let q = 1; q <= 4; q++) { const u = q / 5, bx = cx + ux * L * u, by = foot + uy * L * u, a2 = la + sd * 0.9, l2 = S * 0.2 * (1 - u * 0.6); g.lineWidth = Math.max(0.5, S * 0.01); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.sin(a2) * l2, by - Math.cos(a2) * l2); g.stroke(); } }
  const sh = g.createLinearGradient(cx - S, foot - S, cx + S, foot); sh.addColorStop(0, enc(0.9, 0.5, 0, 0.12)); sh.addColorStop(1, enc(0.2, 0.2, 0, 0.18)); g.fillStyle = sh; g.fillRect(cx - S * 2, foot - S * 2, S * 4, S * 4);
  g.strokeStyle = enc(0.32, 0.25, 0, 0.55); g.lineWidth = Math.max(0.6, S * 0.012); outline(); g.stroke();
  g.restore();
}
// A grape leaf: big, roundish, three main lobes and two small ones with shallow bays between, a deep heart-shaped notch
// where the stalk joins, coarse teeth all round, five pale veins from the foot (not a maple's: broader, rounder lobes, the
// bays shallow; not a fig's: lobes cut only a third of the way in)
function grapeLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, foot = h * 0.5, S = h * 0.47; g.lineCap = 'round';
  g.strokeStyle = enc(0.45, 0.5, 1); g.lineWidth = w * 0.025; g.beginPath(); g.moveTo(cx, h * 0.995); g.quadraticCurveTo(cx + w * 0.03, h * 0.75, cx, foot); g.stroke();
  lobedLeaf(g, rand, cx, foot, S, { body: 0.5, lobes: [[0, 1, 0.62], [-1.1, 0.92, 0.58], [1.1, 0.92, 0.58], [-2.2, 0.72, 0.55], [2.2, 0.72, 0.55]], teeth: [44, 0.08], sinus: 0.5, lobePow: 1.25, low });          // (the bays between the lobes cut about half way in, the notch at the stalk deep: a grape's, not a pumpkin's shallow-lobed round leaf)
}
// A wisteria leaf: a long midrib with eleven to fifteen narrow pointed oval leaflets in pairs and one at its tip, a little
// drooping (feathery, not a lilac's heart leaf)
function wisteriaLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, y0 = h * 0.97, y1 = h * 0.05, n = low ? 5 : 7; g.lineCap = 'round';
  const mid = (t) => [cx + Math.sin(t * 2.2) * w * 0.03, lerp2(y0, y1, t)];
  g.strokeStyle = enc(0.45, 0.5, 1); g.lineWidth = w * 0.025; g.beginPath(); for (let i = 0; i <= 20; i++) { const p = mid(i / 20); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke();
  const leaflet = (x, y, a, L, Wd, tone) => { g.save(); g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, enc(0.5 * tone, 0.3)); gr.addColorStop(1, enc(0.62 * tone, 0.5)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(Wd, -L * 0.25, Wd * 0.8, -L * 0.75, 0, -L); g.bezierCurveTo(-Wd * 0.8, -L * 0.75, -Wd, -L * 0.25, 0, 0); g.fill();
    if (!low) { g.strokeStyle = enc(0.7, 0.5, 0, 0.5); g.lineWidth = Math.max(0.5, Wd * 0.12); g.beginPath(); g.moveTo(0, -L * 0.05); g.lineTo(0, -L * 0.9); g.stroke(); } g.restore(); };
  for (let i = 0; i < n; i++) { const t = 0.16 + i / n * 0.78, [x, y] = mid(t), L = h * 0.2 * (1 - t * 0.35), Wd = L * 0.24;
    for (const sd of [-1, 1]) leaflet(x, y, sd * (1.15 - t * 0.35) + (rand() - 0.5) * 0.12, L, Wd, 0.9 + rand() * 0.2); }
  const [tx, ty] = mid(0.95); leaflet(tx, ty + h * 0.02, (rand() - 0.5) * 0.1, h * 0.14, h * 0.035, 1.05);
}
// A heart-shaped leaf: a broad heart, a pointed tip, a deep notch at its foot, curved veins from the foot; on its stalk at
// the bottom middle (a morning glory's; drawn bigger and darker, a liana's)
function heartLeafPaint(g, rand, w, h, low) {
  const cx = w / 2, foot = h * 0.56, S = h * 0.52; g.lineCap = 'round';
  g.strokeStyle = enc(0.42, 0.5, 1); g.lineWidth = w * 0.03; g.beginPath(); g.moveTo(cx, h * 0.995); g.lineTo(cx, foot); g.stroke();
  const outline = () => { g.beginPath(); g.moveTo(cx, foot - S * 0.02); g.bezierCurveTo(cx + S * 0.25, foot + S * 0.12, cx + S * 0.62, foot - S * 0.05, cx + S * 0.5, foot - S * 0.45); g.bezierCurveTo(cx + S * 0.4, foot - S * 0.72, cx + S * 0.1, foot - S * 0.85, cx, foot - S * 1.02);
    g.bezierCurveTo(cx - S * 0.1, foot - S * 0.85, cx - S * 0.4, foot - S * 0.72, cx - S * 0.5, foot - S * 0.45); g.bezierCurveTo(cx - S * 0.62, foot - S * 0.05, cx - S * 0.25, foot + S * 0.12, cx, foot - S * 0.02); g.closePath(); };
  const gr = g.createRadialGradient(cx - S * 0.1, foot - S * 0.5, S * 0.05, cx, foot - S * 0.4, S * 0.8); gr.addColorStop(0, enc(0.62, 0.45)); gr.addColorStop(0.7, enc(0.5, 0.32)); gr.addColorStop(1, enc(0.56, 0.52));
  g.fillStyle = gr; outline(); g.fill(); if (low) return;
  g.save(); outline(); g.clip(); g.strokeStyle = enc(0.75, 0.55, 0, 0.5);
  g.lineWidth = Math.max(0.7, S * 0.022); g.beginPath(); g.moveTo(cx, foot); g.lineTo(cx, foot - S * 0.98); g.stroke();
  for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) { const y = foot - S * (0.02 + q * 0.2), l = S * (0.55 - q * 0.1); g.lineWidth = Math.max(0.5, S * 0.012); g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + sd * l * 0.6, y - l * 0.05, cx + sd * l * 0.85, y - l * 0.55); g.stroke(); }
  const sh = g.createRadialGradient(cx - S * 0.2, foot - S * 0.6, 0, cx - S * 0.2, foot - S * 0.6, S * 0.4); sh.addColorStop(0, enc(0.95, 0.45, 0, 0.3)); sh.addColorStop(1, enc(0.95, 0.45, 0, 0)); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  g.strokeStyle = enc(0.3, 0.25, 0, 0.55); g.lineWidth = Math.max(0.6, S * 0.014); outline(); g.stroke(); g.restore();
}
// HEADS7 in cells.js: a wisteria's hanging chain (left quarter, the whole height: its stalk at the top middle, many small pea
// flowers on short stalks all round it, biggest and most open at the top, narrowing to a tip of closed buds, darker); a
// grape bunch (second quarter, top: its stalk at the top middle, a hanging cone of round berries, shoulders at the top, each
// berry lit from the upper left with a bloom; the two colours run from the berry's shade (0) to its light (1))
function heads7Paint(g, rand, w, h, low) {
  const k = w / 512; g.lineCap = 'round';
  const inCell = (x0, x1, y0, y1, fn) => { g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2); g.clip(); g.translate(x0, y1); g.scale(1, -1); fn(x1 - x0, y1 - y0); g.restore(); };          // (painted hanging, then turned over: in the cell each stands on its stalk at the bottom middle, as every head does, and a hanging stem carries it down past its end)
  inCell(0, w * 0.25, 0, h, (W, H) => {          // the wisteria chain
    const cx = W / 2, n = low ? 26 : 70, list = [];
    g.strokeStyle = enc(0.32, 0.2, 1); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(cx, 0); g.quadraticCurveTo(cx + W * 0.04, H * 0.5, cx - W * 0.02, H * 0.97); g.stroke();
    for (let i = 0; i < n; i++) { const t = Math.pow(i / n, 0.9), y = H * (0.03 + 0.93 * t), sp = W * 0.42 * (1 - 0.75 * t) * (0.55 + 0.45 * rand()), a = rand() * TAU; list.push({ x: cx + Math.cos(a) * sp, y: y + rand() * H * 0.012, z: Math.sin(a), t, s: W * (0.17 - 0.1 * t) * (0.85 + 0.3 * rand()) }); }
    list.sort((p, q) => p.z - q.z);
    for (const f of list) {
      const lit = 0.55 + 0.35 * (f.z * 0.5 + 0.5), bud = f.t > 0.72;
      g.strokeStyle = enc(0.35, 0.3, 1, 0.8); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(cx, f.y - f.s * 0.3); g.lineTo(f.x, f.y); g.stroke();
      if (bud) { g.fillStyle = enc(lit * 0.8, 0.05); g.beginPath(); g.ellipse(f.x, f.y, f.s * 0.32, f.s * 0.42, 0, 0, TAU); g.fill(); continue; }
      g.fillStyle = enc(lit, 0.75); g.beginPath(); g.ellipse(f.x, f.y - f.s * 0.12, f.s * 0.55, f.s * 0.5, 0, 0, TAU); g.fill();          // (the standard: the big upper petal, palest)
      g.fillStyle = enc(lit * 0.85, 0.15); g.beginPath(); g.ellipse(f.x, f.y + f.s * 0.2, f.s * 0.34, f.s * 0.3, 0, 0, TAU); g.fill();          // (the keel and wings under it, deeper)
      if (!low) { g.fillStyle = enc(0.95, 0.9, 0, 0.9); g.beginPath(); g.ellipse(f.x, f.y - f.s * 0.05, f.s * 0.09, f.s * 0.12, 0, 0, TAU); g.fill(); }          // (the pale yellow-white blotch at its heart)
    }
  });
  inCell(w * 0.25, w * 0.5, 0, h * 0.6, (W, H) => {          // the grape bunch
    const cx = W / 2, n = low ? 30 : 64, list = [], top = H * 0.08;
    g.strokeStyle = enc(0.35, 0.4, 1); g.lineWidth = 3.4 * k; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, top + H * 0.08); g.stroke();
    for (let i = 0; i < n; i++) { const t = rand(), y = top + H * 0.82 * Math.pow(t, 0.85), half = W * 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)), 0.75) * (1 - 0.55 * t), a = rand() * TAU; list.push({ x: cx + Math.cos(a) * half * Math.sqrt(rand()), y, z: Math.sin(a), r: W * 0.075 * (0.85 + 0.3 * rand()) }); }
    list.sort((p, q) => p.z - q.z);
    for (const b of list) {
      const lit = 0.5 + 0.3 * (b.z * 0.5 + 0.5), gr = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r * 1.05);
      gr.addColorStop(0, enc(Math.min(1, lit + 0.3), 1)); gr.addColorStop(0.55, enc(lit, 0.55)); gr.addColorStop(1, enc(lit * 0.55, 0)); g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill();
      if (!low) { g.fillStyle = enc(0.95, 1, 0, 0.35); g.beginPath(); g.arc(b.x - b.r * 0.38, b.y - b.r * 0.38, b.r * 0.18, 0, TAU); g.fill(); }
    }
  });
}

const PAINTERS = {
  // (FLORA BROADLEAF 1)
  maple: (g, r, w, h, low) => palmClump(g, r, w, h, { shape: 'maple', leaf: 0.075, count: 150, blobs: 6, spread: 0.24, blobR: 0.15, yellowBias: 0.38, stalk: 0.5, rim: low ? null : [0.3, 1.35], low }),
  japMaple: (g, r, w, h, low) => palmClump(g, r, w, h, { shape: 'japMaple', leaf: 0.06, count: 200, blobs: 7, spread: 0.25, blobR: 0.14, yellowBias: 0.4, stalk: 0.45, twig: 4, rim: low ? null : [0.3, 1.4], low }),
  baobab: (g, r, w, h, low) => palmClump(g, r, w, h, { shape: 'palm5', leaf: 0.075, count: 90, blobs: 6, spread: 0.24, blobR: 0.15, yellowBias: 0.45, low }),
  olive: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'narrow', leaf: 0.11, aspect: 0.2, count: 330, blobs: 7, spread: 0.26, blobR: 0.13, yellowBias: 0.3, silver: 0.38, low }),
  acacia: acaciaPaint, moss: mossPaint,
  // (FLORA BROADLEAF 2)
  gum: gumPaint, peel: peelPaint, fig: figPaint, aerialRoots: aerialRootsPaint, redbudBloom: redbudBloomPaint, dogwoodBloom: dogwoodBloomPaint, panicle: paniclePaint, jacaranda: jacarandaPaint, pods: podsPaint,
  redbud: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'heart', leaf: 0.11, aspect: 0.92, count: 120, blobs: 6, spread: 0.25, blobR: 0.15, yellowBias: 0.38, stalk: 0.5, rim: low ? null : [0.3, 1.35], low }),
  holly: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'holly', leaf: 0.21, aspect: 0.6, count: 90, blobs: 6, spread: 0.24, blobR: 0.16, yellowBias: 0.22, stalk: 0.08, gloss: 0.9, low }),          // (FLORA SHRUBS)
  box: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oval', leaf: 0.06, aspect: 0.68, count: 900, blobs: 8, spread: 0.28, blobR: 0.2, yellowBias: 0.3, twigs: false, gloss: 0.35, low }),
  heads3: heads3Paint,
  spikes: spikesPaint,
  fanLeaf: fanLeafPaint, bananaLeaf: (g, r, w, h, low) => bananaLeafPaint(g, r, w, h, low, false), bananaTorn: (g, r, w, h, low) => bananaLeafPaint(g, r, w, h, low, true), bamboo: bambooPaint, tumble: tumblePaint, banana: bananaPaint,          // (FLORA PALMS)
  blossom: (g, r, w, h, low) => blossomPaint(g, r, w, h, low, { n: 12, apart: 1.32, reach: 0.4, back: 0.44 }),          // (FLORA 6: fewer flowers, each apart and open, the back ones less grey: blossom, not cotton)
  corymb: corymbPaint, heads: headsPaint, petals2: petals2Paint, palmate: palmatePaint, trefoil: trefoilPaint, pinnate: pinnatePaint, roseLeaf: roseLeafPaint, feather: featherPaint,
  cordate: (g, r, w, h, low) => roundLeafPaint(g, r, w, h, low, { cy: 0.46, R: 0.46, tip: 0.2, scallop: 0.028, teeth: 30, cleft: 0.85, lum: 0.52, yel: 0.4 }),
  kidney: (g, r, w, h, low) => roundLeafPaint(g, r, w, h, low, { cy: 0.5, R: 0.4, wide: 1.16, tip: 0, scallop: 0.02, teeth: 34, cleft: 1.0, lum: 0.52, yel: 0.5, gloss: 0.55 }),
  arrow: (g, r, w, h, low) => { g.strokeStyle = enc(0.5, 0.55); g.lineWidth = w * 0.026; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.995); g.lineTo(w / 2, h * 0.7); g.stroke(); drawLeaf(g, r, w / 2, h * 0.74, -Math.PI / 2, h * 0.72, w * 0.86, 'arrow', 0.58, 0.4, low); },
  strap: (g, r, w, h, low) => longLeafPaint(g, r, w, h, low, { shape: 'strap', line: true, lum: 0.54, yel: 0.4, wide: 0.7 }),
  lance: (g, r, w, h, low) => longLeafPaint(g, r, w, h, low, { shape: 'lance', lum: 0.54, yel: 0.4, wide: 0.86 }),
  spiny: (g, r, w, h, low) => longLeafPaint(g, r, w, h, low, { shape: 'thistle', spines: true, lum: 0.5, yel: 0.35, wide: 0.82 }),
  sprouts: sproutsPaint,
  // (the leaf clumps' numbers are The Golden Line's: oak A and B, beech, poplar, the two bushes, the dense mass)
  oak: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oak', leaf: 0.118, aspect: 0.62, count: 235, blobs: 6, spread: 0.24, blobR: 0.15, yellowBias: 0.32, low }),
  oak2: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oak', leaf: 0.112, aspect: 0.6, count: 175, blobs: 7, spread: 0.27, blobR: 0.12, yellowBias: 0.46, low }),
  beech: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oval', leaf: 0.092, aspect: 0.64, count: 290, blobs: 7, spread: 0.24, blobR: 0.14, yellowBias: 0.4, low }),
  poplar: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'delta', leaf: 0.074, aspect: 0.82, count: 330, blobs: 6, spread: 0.23, blobR: 0.14, yellowBias: 0.45, squash: 1.2, low }),
  bush: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oval', leaf: 0.066, aspect: 0.62, count: 470, blobs: 8, spread: 0.25, blobR: 0.13, yellowBias: 0.34, low }),
  bush2: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'delta', leaf: 0.062, aspect: 0.7, count: 390, blobs: 8, spread: 0.27, blobR: 0.12, yellowBias: 0.55, low }),
  dense: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oval', leaf: 0.075, aspect: 0.7, count: 520, blobs: 7, spread: 0.23, blobR: 0.17, yellowBias: 0.38, twigs: false, low }),
  // the oak's own shaded mass, behind its clumps and in the heart of its crown: the same lobed leaf as its clumps, painted
  // smaller, so on the bigger cards it is drawn on (a backing card is about 1.6 m) each leaf comes out the clumps' size
  oakDense: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'oak', leaf: 0.066, aspect: 0.62, count: 760, blobs: 7, spread: 0.23, blobR: 0.17, yellowBias: 0.32, twigs: false, low }),
  round: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'round', leaf: 0.06, aspect: 0.98, count: 260, blobs: 7, spread: 0.25, blobR: 0.13, yellowBias: 0.45, squash: 1.1, stalk: 0.55, low }),
  narrow: (g, r, w, h, low) => broadClump(g, r, w, h, { shape: 'narrow', leaf: 0.17, aspect: 0.2, count: 260, blobs: 6, spread: 0.25, blobR: 0.14, yellowBias: 0.4, low }),
  spruce: (g, r, w, h, low) => sprucePaint(g, r, w, h, low, 0), spruce2: (g, r, w, h, low) => sprucePaint(g, r, w, h, low, 1), spruceTop: spruceTopPaint,
  pine: (g, r, w, h, low) => pinePaint(g, r, w, h, low, 0), pine2: (g, r, w, h, low) => pinePaint(g, r, w, h, low, 1), ponderosa: (g, r, w, h, low) => pinePaint(g, r, w, h, low, 0, true),
  birch: birchPaint, bracken: brackenPaint, scale: scalePaint, sage: sagePaint, heart: heartPaint, whorl: whorlPaint, bloom: bloomPaint, head: headPaint, cone: conePaint,
  cycad: cycadPaint, palm: palmPaint, fern: fernPaint, pitcherVeins: pitcherVeinsPaint, glowFern: (g, r, w, h, low) => { const H = w * 320 / 1024; g.save(); g.scale(1, h / H); glowFernPaint(g, r, w, H, low); g.restore(); }, weed: weedPaint, sprigs: sprigsPaint, petals: petalsPaint,
  shoots: (g, r, w, h, low) => tuftPaint(g, r, w, h, { blades: 18, lo: 0.5, hi: 0.97, fan: 0.3, width: 6, droop: 0.12, yel: [0.12, 0.35], dry: 0, thatchShare: 0, low }),          // (a young grass: a few green blades, no seed, no thatch: FLORA GROW)
  tuftShort: (g, r, w, h, low) => tuftPaint(g, r, w, h, { blades: 95, lo: 0.42, hi: 0.93, fan: 0.62, width: 8, droop: 0.3, yel: [0.25, 0.55], low }),
  tuftTall: (g, r, w, h, low) => tuftPaint(g, r, w, h, { blades: 80, lo: 0.4, hi: 0.96, fan: 0.42, width: 7, droop: 0.5, yel: [0.2, 0.5], low }),
  tuftDry: (g, r, w, h, low) => tuftPaint(g, r, w, h, { blades: 70, lo: 0.35, hi: 0.93, fan: 0.48, width: 6, droop: 0.55, yel: [0.7, 1], bent: 0.22, seeds: 3, low }),
  tuftSeed: (g, r, w, h, low) => tuftPaint(g, r, w, h, { blades: 62, lo: 0.3, hi: 0.72, fan: 0.42, width: 6.5, droop: 0.45, yel: [0.3, 0.7], seeds: 9, low }),
  // (FLORA NEW 1)
  tuftFeather: featherTuftPaint, tuftBunch: bunchTuftPaint, reed: reedPaint, rush: rushPaint, willow: willowPaint, dandelion: dandelionLeafPaint, strawberry: strawberryLeafPaint, hosta: hostaLeafPaint, lilypad: lilyPadPaint, heads2: heads2Paint,
  tuftBroad: (g, r, w, h, low) => tuftPaint(g, r, w, h, { rootLight: 0.7, blades: 110, lo: 0.45, hi: 0.9, fan: 0.75, width: 7, droop: 0.62, yel: [0.15, 0.5], dry: 0.05, thatchShare: 0.06, seeds: 3, low }),          // (broad-blade grass: wide flat blades that arch over, a few nodding seed heads)
  // (FLORA CONIFERS)
  needles: (g, r, w, h, low) => needleTuftPaint(g, r, w, h, low, { tufts: 3, fork: 0.14, fan: 1.15, shoot: 0.4, from: 0.5, n: 40, per: 3, len: 0.36, spread: 0.95, droop: 0.4, wd: 2.4, bud: 0.025 }),          // (ponderosa: three shoots off a twig, each an open foxtail of long needles in threes)
  needlesShort: (g, r, w, h, low) => needleTuftPaint(g, r, w, h, low, { tufts: 4, fork: 0.1, fan: 1.4, shoot: 0.68, from: 0.2, n: 70, per: 2, len: 0.15, spread: 1.2, droop: 0.25, wd: 2.2, bias: 0.85, bud: 0.018 }),          // (Scots pine, pinyon: four shoots off a twig, short needles in pairs all along their ends, bottle brushes)
  leafBough: leafBoughPaint, larch: larchPaint,
  cypress: (g, r, w, h, low) => scalePaint(g, r, w, h, low, { n: 19, fan: 1.05, reach: [0.66, 0.3], heart: 54, sprig: [0.04, 0.05], berries: false }),          // (upright flame sprays, fine and dense)
  sequoia: (g, r, w, h, low) => scalePaint(g, r, w, h, low, { n: 15, fan: 2.9, reach: [0.5, 0.36], heart: 50, sprig: [0.05, 0.06], berries: false }),
  berries: berriesPaint,          // (rounded clumps of cord-like scale sprays)
  chollaJoint: chollaJointPaint, agave: agavePaint, broom: broomPaint, creosote: creosotePaint,          // (FLORA DESERT)
  ocotillo: ocotilloPaint,          // (CHOLLA OCOTILLO)
  // (FLORA GROUND: the atlas's second page)
  foxtail: (g, r, w, h, low) => { needleTuftPaint(g, r, w, h, low, { tufts: 2, fork: 0.05, fan: 0.36, shoot: 0.92, from: 0.03, n: 300, per: 3, len: 0.095, spread: 1.15, droop: 0.25, wd: 2.6, bias: 0.9, bud: 0.012 });          // (bristlecone: long dense bottle-brushes of short needles in fives, pressed forward along the shoot)
    if (!low) { const T = g.getTransform(); for (let i = 0; i < 90; i++) { const x = w * (0.25 + r() * 0.5), y = h * (0.06 + r() * 0.84); if (g.getImageData(Math.round(T.e + x), Math.round(T.f + y), 1, 1).data[3] < 200) continue; g.fillStyle = enc(0.95, 0.15, 0, 0.8); g.beginPath(); g.arc(x, y, 0.9 * w / 256, 0, TAU); g.fill(); } } },          // (the white resin flecks on its needles, only where a needle is)
  araucaria: araucariaPaint, yew: yewPaint, pampas: pampasPaint, fescue: fescuePaint, heads4: heads4Paint, papyrus: papyrusPaint, clover: cloverPaint, ivy: ivyPaint, ivyMat: ivyMatPaint,
  lavSpikes: lavSpikesPaint,          // (FLORA SHRUBS FIX)
  heads5: heads5Paint, cutLeaf: cutLeafPaint, threadLeaf: threadLeafPaint,          // (FLORA FLOWERS 2)
  // (FLORA JUNGLE)
  lotusLeaf: lotusLeafPaint, duckweed: duckweedPaint, hyacinthLeaf: hyacinthLeafPaint, monstera: (g, r, w, h, low) => monsteraPaint(g, r, w, h, low, false), monsteraYoung: (g, r, w, h, low) => monsteraPaint(g, r, w, h, low, true),
  elephantEar: elephantEarPaint, paddle: paddlePaint, bromeliad: bromeliadPaint, heads6: heads6Paint,
  // (FLORA CROPS)
  wheat: wheatPaint, cerealYoung: cerealYoungPaint, stubble: stubblePaint, rice: ricePaint, cornBits: cornBitsPaint,
  pumpkinLeaf: (g, r, w, h, low) => lobedLeafPaint(g, r, w, h, low, { lobes: 5, cut: 0.4, span: 1.65, lobeW: 0.4, teeth: 0.05, nTeeth: 60, mottle: 1, rough: 1, lum: 0.5, yel: 0.38, vein: 0.014, stalkW: 0.06, cy: 0.38, R: 0.46 }),
  cottonLeaf: (g, r, w, h, low) => lobedLeafPaint(g, r, w, h, low, { lobes: 5, cut: 0.5, span: 1.5, lobeW: 0.34, teeth: 0.01, nTeeth: 40, lum: 0.52, yel: 0.42, vein: 0.012 }),
  cabbageLeaf: cabbageLeafPaint, carrotLeaf: carrotLeafPaint, tomatoLeaf: tomatoLeafPaint, tomatoTruss: tomatoTrussPaint, cottonBoll: cottonBollPaint,
  // (FLORA VINES: each from its own seed)
  grapeLeaf: (g, r, w, h, low) => grapeLeafPaint(g, mulberry32(9101), w, h, low), wisteriaLeaf: (g, r, w, h, low) => wisteriaLeafPaint(g, mulberry32(9102), w, h, low), heartLeaf: (g, r, w, h, low) => heartLeafPaint(g, mulberry32(9103), w, h, low), heads7: (g, r, w, h, low) => heads7Paint(g, mulberry32(9104), w, h, low),
};
export const PAINTED = Object.keys(PAINTERS);

// The atlas for one style: every picture in the layout painted into its cell. Each picture has its own fixed seed, so
// it is the same picture whichever others share the atlas.
export function paintAtlas(style = 'real', layout = packCells()) {
  const { width, height } = layout, { g } = canvasOf(width, height), low = style === 'low', cells = [];
  for (const name of layout.names) {
    const { x, y, w, h } = layout.px[name];
    cells.push({ name, x, y, w, h });
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    PAINTERS[name](g, mulberry32(1000 + CELL_NAMES.indexOf(name) * 77 + (low ? 5000 : 0)), w, h, low);
    g.restore();
  }
  return { rgba: new Uint8Array(g.getImageData(0, 0, width, height).data.buffer), width, height, cells };
}

// THE GROUND UNDER A MEADOW, from the same blade painter: grass lying flat, swept this way and that, in the same two
// numbers the tufts are painted in (light, yellowness), so ground and tufts take the same colours and a tuft grows out
// of it with no visible foot. It repeats without a seam. -> { rgba, width, height, mean: [light, yellowness] }
export function paintGround(style = 'real', size = 1024) {
  const { g } = canvasOf(size, size), rand = mulberry32(4242), k = size / 1024, low = style === 'low', items = [];
  g.fillStyle = enc(0.4, 0.45); g.fillRect(0, 0, size, size);
  for (let i = 0; i < (low ? 900 : 2600); i++) items.push({ x: rand() * size, y: rand() * size, depth: rand(), len: (38 + rand() * 80) * k * (low ? 1.5 : 1), w: (4.5 + rand() * 4.5) * k * (low ? 1.8 : 1), turn: (rand() - 0.5) * 1.1, bow: (rand() - 0.5) * 0.7, yel: 0.2 + rand() * 0.7 });
  items.sort((p, q) => p.depth - q.depth);
  for (const b of items) {
    const a = 0.5 + 1.1 * Math.sin(b.x / size * 6.2832 + 1.3) * Math.cos(b.y / size * 6.2832) + b.turn, tone = 0.34 + 0.46 * b.depth;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const x = b.x + ox, y = b.y + oy;
      if (x < -130 * k || x > size + 130 * k || y < -130 * k || y > size + 130 * k) continue;
      const end = [x + Math.cos(a) * b.len, y + Math.sin(a) * b.len], mid = [(x + end[0]) / 2 + Math.cos(a + 1.57) * b.len * b.bow * 0.3, (y + end[1]) / 2 + Math.sin(a + 1.57) * b.len * b.bow * 0.3], line = bez([x, y], mid, end, 8);
      const hw = (t) => b.w * 0.5 * Math.pow(1 - t, 0.7) * Math.min(1, 0.4 + t * 5);
      g.fillStyle = enc(tone * 0.5, b.yel * 0.7); ribbon(g, line, (t) => hw(t) * 1.3 + 0.8 * k);
      g.fillStyle = enc(tone, b.yel); ribbon(g, line, hw);
    }
  }
  const rgba = new Uint8Array(g.getImageData(0, 0, size, size).data.buffer); let lum = 0, yel = 0;
  for (let i = 0; i < rgba.length; i += 4) { lum += rgba[i]; yel += rgba[i + 1]; rgba[i + 3] = 255; }
  return { rgba, width: size, height: size, mean: [lum / (size * size * 255), yel / (size * size * 255)] };
}

// ------------------------------------------------------------------ bark
// noise that repeats every px by py steps, so a strip joins up round the trunk and from one repeat to the next
function loopNoise(seed, px, py) {
  const rand = mulberry32(seed), t = new Float32Array(px * py);
  for (let i = 0; i < t.length; i++) t[i] = rand();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = t[y0 * px + x0], b = t[y0 * px + x1], c = t[y1 * px + x0], d = t[y1 * px + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// plates that repeat: the distance to the nearest crack and a number per plate
function loopPlates(seed, cols, rows) {
  const r = mulberry32(seed), pts = [];
  for (let i = 0; i < cols * rows; i++) pts.push([r(), r(), r()]);
  return (u, v) => {
    const x = u * cols, y = v * rows, ix = Math.floor(x), iy = Math.floor(y);
    let f1 = 9, f2 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = pts[((iy + dy + rows * 4) % rows) * cols + (ix + dx + cols * 4) % cols], d = Math.hypot(ix + dx + p[0] - x, (iy + dy + p[1] - y) * 0.62);
      if (d < f1) { f2 = f1; f1 = d; id = p[2]; } else if (d < f2) f2 = d;
    }
    return [f2 - f1, id];
  };
}
// Bark strips: red = how light, green = how far toward the bark's second colour (cracks, marks, spines).
// birch and aspen bark: pale, with thin dark lenticels pinched at their ends and soft-edged dark patches flecked inside
// (after createBarkTexture's birch strip in The Golden Line (MIT, (c) 2026 Prasenjit (StarKnightt)): see ../NOTICE; its
// strip is twice as many texels to a metre as ours, so the marks are half the size here; and our mark colour is the
// wood's darker one, so the marks blend toward it rather than going all the way). The game's maker, 2026-12-12: "I thought we used some
// of the bark drawing from the golden line project? I feel like our aspen textures aren't as good."
function birchBark(SW, H) {
  const n2 = loopNoise(9, 32, 64), n3 = loopNoise(13, 64, 256), n4 = loopNoise(21, 8, 32), n5 = loopNoise(23, 12, 24), rand = mulberry32(41);
  const marks = [], patches = [];
  for (let i = 0; i < 240; i++) marks.push({ x: rand() * SW, y: rand() * H, w: (6 + rand() * 34) / 2, h: (1.5 + rand() * 4) / 2 });
  // (FLORA BARK 3: the dark patches wider than tall, level eyebrow scars as on a real birch or aspen. Drawn true to the
  // strip at last, they were small round spots; they had been taller than wide, but drawn ~1.8 times stretched up the trunk)
  for (let i = 0; i < 13; i++) patches.push({ x: rand() * SW, y: rand() * H, w: (36 + rand() * 60) / 2, h: (9 + rand() * 20) / 2 });
  const wrap = (a, b, p) => { let d = Math.abs(a - b) % p; return d > p / 2 ? p - d : d; };
  return (u, v) => {
    const lx = u * SW, y = v * H;
    let lum = 0.86 + (n2(u * 32, v * 64) - 0.5) * 0.16 + (n4(u * 8, v * 32) - 0.5) * 0.18, mark = 0;
    for (const m of marks) { if (Math.abs(y - m.y) > m.h) continue; if (wrap(lx, m.x, SW) < m.w * 0.5 * (1 - Math.abs(y - m.y) / m.h)) { mark = 0.45; lum *= 0.55; break; } }
    for (const q of patches) { const dx = wrap(lx, q.x, SW) / q.w, dy = wrap(y, q.y, H) / q.h; if (dx * dx + dy * dy < 0.25 + n5(u * 12, v * 24) * 0.7 + (n3(u * 64, v * 256) - 0.5) * 0.6 + (n2(u * 32, v * 64) - 0.5) * 0.4) { mark = 0.6; lum = 0.2 + n3(u * 64, v * 256) * 0.3; break; } }
    return [lum, mark];
  };
}
// cell noise that repeats (Worley): one site in each of cols x rows cells; f1, f2 = the nearest and second-nearest
// distances in cell widths, id = the nearest site's own number (0..1). Where f2 - f1 is small is the edge between two
// cells: drawn as a crack, the edges make a network that splits and rejoins. (FLORA BARK: cell noise for the fissures,
// and warping the coordinates by coarse noise before it is read, so the ridges wander, are ideas from TreeGen's bark
// painter, ThreeJSTreeGen, MIT: rigs/treegen-trial/ptt/src/bark.js and noise.js. This is our own code.)
// (tall: a cell's height over its width on the bark. Which site is nearest is judged in cell units, so the cells stand tall
// and narrow, and `edge` is the true distance on the bark, in cell widths, to the nearest side of its cell, doubled, so a
// crack between cells one above the other is as fine as one between cells side by side; jx: how far a site may stray
// across its cell, 0 none, 1 all the way)
function loopCells(seed, cols, rows, tall = 1, jx = 0.8) {
  const r = mulberry32(seed), P = new Float32Array(cols * rows * 3);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const out = { f1: 0, f2: 0, edge: 0, id: 0 }, sx = new Float32Array(9), sy = new Float32Array(9);
  return (u, v) => {
    const x = u * cols, y = v * rows, ix = Math.floor(x), iy = Math.floor(y);
    let f1 = 9, f2 = 9, id = 0, best = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = (((ix + dx) % cols) + cols) % cols, cy = (((iy + dy) % rows) + rows) % rows, k = (cy * cols + cx) * 3;
      const ex = ix + dx + 0.5 + jx * (P[k] - 0.5) - x, ey = iy + dy + 0.1 + 0.8 * P[k + 1] - y, d = Math.sqrt(ex * ex + ey * ey);
      sx[n] = ex; sy[n] = ey;
      if (d < f1) { f2 = f1; f1 = d; id = P[k + 2]; best = n; } else if (d < f2) f2 = d;
      n++;
    }
    let edge = 9;
    for (let j = 0; j < n; j++) {
      if (j === best) continue;
      const Dx = sx[j] - sx[best], Dy = sy[j] - sy[best], Mx = (sx[j] + sx[best]) / 2, My = (sy[j] + sy[best]) / 2;
      const nx = Dx, ny = Dy / tall, l = Math.hypot(nx, ny); if (l < 1e-6) continue;
      const e = Math.abs(nx * Mx + ny * My * tall) / l;          // (the point is at the origin: its distance on the bark to the line half way between the two sites)
      if (e < edge) edge = e;
    }
    out.f1 = f1; out.f2 = f2; out.edge = 2 * edge; out.id = id; return out;
  };
}
// THE BARK (FLORA BARK): every strip holds four numbers a pixel:
//   red   = how light            green = how far toward the bark's second colour (cracks, marks, spines), as before
//   blue  = how high the bark stands there (0 the bottom of a furrow, 1 the back of a ridge)
//   alpha = how open it is: 0.5 on the whole; lower down in a furrow or a crack where little light reaches, higher on
//           the ridges (the strip's own average is 0.5, so shading by it adds light and shade but no overall darkening)
// A strip is painted so that it joins up round the trunk: the shader reads 94 % of its width (0.03 to 0.97, so a far
// small copy never takes in the next strip), and the picture repeats over exactly that part, the edges carrying on past
// it. (Before this round the whole width held one repeat, so a strip jumped where it wrapped round a trunk.)
// paintBark(style, { before: true }) paints the sheet as it was before FLORA BARK (no height, no cavity, the old oak, pine
// and stringy strips, the old wrap), only so a lab can show the old beside the new.
const BARK_IN = 0.03, BARK_USE = 0.94;
// (each new strip's light and mark shifted so that its average colour, with any two bark colours, is the old strip's to a
// few per cent, shaded and unshaded: measured by rigs/flora-bark/colour.mjs) [red added, mark times]
const BARK_CAL = { oak: [-0.008, 1.0], plates: [-0.128, 0.82], fibre: [-0.109, 0.99], rings: [-0.016, 0.93], gum: [0.004, 0.95] };          // (FLORA BARK FIX: plates, rings, gum set again for their new painting)
// (how strongly each strip's cavity is written: the shader darkens by it, and a strip whose light and cavity go together
// would come out lighter on the whole if it were strong, so a few are written gentler)
const OPEN_GAIN = { oak: 0.45, plates: 0.55, scales: 0.18, rings: 0.3, gum: 0.4 };          // (FLORA BARK FIX: gum gentle, its patches' steps are shallow)
function barkPainters(SW, H, before) {
  const n1 = loopNoise(5, 4, 16), n2 = loopNoise(9, 8, 8), n3 = loopNoise(13, 32, 128), n4 = loopNoise(21, 16, 4), n5 = loopNoise(23, 8, 32), n6 = loopNoise(29, 64, 16);
  const pine = loopPlates(3, 3, 7);
  const rr = mulberry32(77), dia = []; for (let i = 0; i < 16 * 64; i++) dia.push(rr());
  const birch = birchBark(SW, H), bn = loopNoise(43, 64, 256), bn2 = loopNoise(47, 24, 96);
  // OAK (Quercus robur, alba; and the willow and cottonwood, poplar, olive...): long ridges and deep furrows that split
  // and rejoin. The furrows are the edges of tall narrow cells (11 across a strip, 13 down it: on a grown trunk a cell is
  // about 7 cm wide and half a metre long), the coordinates bent first by slow noise so each ridge wanders about one
  // ridge's width; finer cells cut some ridges across into blocks; fine streaks along the grain and grit on top.
  const oC = loopCells(101, 11, 13, (1024 / 13) / (128 / 11), 0.6), oS = loopCells(103, 23, 54, (1024 / 54) / (128 / 23)), oDrift = loopNoise(105, 3, 8), oGrain = loopNoise(107, 9, 30), oStri = loopNoise(109, 24, 10), oFace = loopNoise(111, 14, 36), oGrit = loopNoise(113, 96, 256), oMot = loopNoise(115, 5, 14);
  const oChip = loopNoise(117, 23, 64), oF = loopCells(119, 17, 48, (1024 / 48) / (128 / 17), 0.8), oWid = loopNoise(133, 6, 20), oBump = loopNoise(135, 28, 90), oBreak = loopNoise(137, 7, 26), oDeep = loopNoise(139, 6, 15), oSplit = loopNoise(141, 40, 12);
  const oak = (u, v) => {
    const drift = oDrift(u * 3, v * 8) - 0.5, grain = oGrain(u * 9, v * 30) - 0.5, chip = oChip(u * 23, v * 64) - 0.5;
    const x = u + 0.08 * drift + 0.03 * grain + 0.014 * chip, y = v + 0.01 * grain;
    const c = oC(x, y), edge = c.edge, id = c.id;
    const face = oFace(x * 14, y * 36) - 0.5, stri = oStri(x * 24, y * 10) - 0.5, grit = oGrit(u * 96, v * 256) - 0.5, mot = oMot(u * 5, v * 14) - 0.5, bump = oBump(x * 28, y * 90) - 0.5, wid = oWid(x * 6, y * 20) - 0.5;
    const deep = 0.3 + 0.7 * smooth(-0.3, 0.12, oDeep(x * 6, y * 15) - 0.5);          // (some furrows shallow out, so ridges meet and part again)
    const groove = (1 - smooth(0.12 + 0.12 * wid, 0.66 + 0.24 * wid + 0.1 * face, edge + 0.1 * chip)) * deep;          // the furrow: wide and V-shaped, wider in places
    const back = 1 - groove;
    const s = oS(x + 0.012 * grain, y), cut = (1 - smooth(0.02, 0.22, s.edge)) * smooth(0.0, 0.2, face + 0.12 * grain);          // (a ridge cut across here and there)
    const f = oF(x + 0.006 * chip, y), fault = (1 - smooth(0.03, 0.26, f.edge)) * smooth(-0.15, 0.15, oBreak(x * 7, y * 26) - 0.5 + 0.6 * chip), flake = f.id - 0.5;          // (the ridges broken into scales in places, each scale a little proud of or sunk below the next)
    const splinter = Math.max(1 - smooth(0.0, 0.08, Math.abs(stri + 0.3 * grain)), 0.7 * (1 - smooth(0.0, 0.06, Math.abs(oSplit(x * 40, y * 12) - 0.5))));          // (fine splits along the grain)
    const h = clamp01(0.06 + 0.66 * Math.pow(back, 0.8) + back * (0.08 * face + 0.14 * bump + 0.14 * flake - 0.26 * fault - 0.14 * splinter - 0.12 * cut) + 0.03 * grit);
    const lum = 0.33 + 0.4 * Math.pow(back, 0.85) + back * (0.08 * face + 0.12 * bump + 0.14 * flake - 0.16 * fault - 0.1 * splinter - 0.07 * cut) + 0.1 * grit + 0.12 * mot + 0.05 * (id - 0.5);
    return [lum, clamp01((0.25 + 0.75 * smooth(0.25, 0.75, back)) * (0.92 + 0.3 * face + 0.9 * mot + 0.3 * flake)), h];          // (the furrow floor a quarter of the way to the ridge colour: deep brown, not black; slow patches of the two colours)
  };
  // PLATES (ponderosa and Scots pine, fir, larch, apple, dogwood): big flat plates (four across a strip, twelve down it:
  // about a hand and a half wide and two hands tall on a grown pine) parted by deep dark cracks, each plate built of thin
  // scales that flake off in layers, each scale a step up or down from the next
  // (FLORA BARK FIX: the cracks narrower and the same width whichever way they run (measured on the bark, not in cell
  // units, which made a crack across the trunk nearly three times as thick as one up it), their floor dark brown, not black;
  // the scale edges wider and fainter and each scale's step faded out toward its edge, so close up they no longer show
  // stair-stepped pixels)
  const pC = loopCells(121, 4, 12, (1024 / 12) / (128 / 4)), pF = loopCells(123, 15, 56, (1024 / 56) / (128 / 15)), pDrift = loopNoise(125, 3, 6), pGrain = loopNoise(127, 11, 40), pFine = loopNoise(129, 64, 160), pFace = loopNoise(131, 8, 24);
  const plates = (u, v) => {
    const drift = pDrift(u * 3, v * 6) - 0.5, grain = pGrain(u * 11, v * 40) - 0.5, fine = pFine(u * 64, v * 160) - 0.5;
    const x = u + 0.07 * drift + 0.015 * grain, y = v + 0.008 * grain;
    const c = pC(x, y), edge = c.edge, pid = c.id;
    const f = pF(x + 0.006 * grain, y + 0.002 * fine), fe = f.edge, fid = f.id, face = pFace(x * 8, y * 24) - 0.5;
    const plate = smooth(0.03, 0.16 + 0.05 * grain, edge + 0.05 * fine + 0.03 * grain), lip = (1 - smooth(0.04, 0.34, fe)) * smooth(-0.1, 0.25, face + 0.3 * grain), step = (fid - 0.5) * smooth(0.0, 0.4, fe);          // (scale edges in patches, not a net all over)
    const h = clamp01(0.12 * (1 - plate) + plate * (0.5 + 0.16 * pid + 0.14 * step - 0.09 * lip + 0.08 * face) + 0.05 * fine * plate);
    const lum = 0.3 + 0.12 * (1 - plate) + plate * (0.32 + 0.2 * pid + 0.12 * step - 0.09 * lip + 0.06 * face) + 0.16 * fine * plate + 0.04 * grain;
    return [lum, 0.4 * (1 - plate) + plate * (0.72 + 0.22 * pid + 0.12 * step), h];
  };
  // FIBRE (juniper, cedar, cypress, tree fern; most stalks): long stringy strips that braid and part, drifting a little
  // round the trunk as they climb (a strip's width over its height: a few degrees), the strips' edges shredded
  const fA = loopNoise(141, 22, 3), fB = loopNoise(143, 46, 5), fW = loopNoise(145, 3, 6), fFine = loopNoise(147, 96, 24);
  const fibre = (u, v) => {
    const x = u + v + 0.05 * (fW(u * 3, v * 6) - 0.5), fine = fFine(x * 96, v * 24) - 0.5;
    const s = 1 - Math.abs(2 * fA(x * 22, v * 3) - 1), s2 = 1 - Math.abs(2 * fB(x * 46 + 0.6 * s, v * 5) - 1), str = 0.62 * s + 0.38 * s2;
    const h = clamp01(0.06 + 0.8 * Math.pow(str, 0.8) + 0.1 * fine);
    return [0.28 + Math.pow(str, 0.6) * 0.44 + fine * 0.22, n5(u * 8, v * 32) * 0.8, h];
  };
  // RINGS (FLORA BARK FIX: the palm's rings were half a metre apart on a palm; now 112 to a strip, about 10 cm on a palm,
  // as in the photographs in reference/flora/bark/rings): each ring a low shelf, sunk at its scar with a paler lip above,
  // the rings uneven and wavy; short splits running up the trunk from the scars, a few to a ring; fine fibres along it
  const RN = 112, rCr = mulberry32(151), rCracks = [];
  for (let k = 0; k < RN; k++) { const l = []; for (let j = 0; j < 5; j++) l.push([rCr(), 0.45 + 0.5 * rCr(), 0.45 + 0.4 * rCr()]); rCracks.push(l); }
  const rWav = loopNoise(153, 4, 48), rFib = loopNoise(155, 48, 64);
  const ringsNow = (u, v) => {
    const q = v * RN + 0.5 + (rWav(u * 4, v * 48) - 0.5) * 0.9 + (n5(0.5, v * 32) - 0.5) * 1.6, k = Math.floor(q), f = q - k;
    const line = smooth(0.13, 0, f) + smooth(0.9, 1, f), lip = smooth(0.12, 0.22, f) * smooth(0.5, 0.22, f);
    let crack = 0;
    for (const [cu, len, w] of rCracks[((k % RN) + RN) % RN]) {          // (a split starts at the scar and runs up part of the ring, tapering)
      let d = Math.abs(u - cu); d = Math.min(d, 1 - d); const t = (1 - f) / len;
      if (t < 1) crack = Math.max(crack, (1 - smooth(0.25 * w, 0.9 * w, d * 128 / (1 - 0.6 * t))) * smooth(1, 0.6, t));
    }
    const fib = rFib(u * 48, v * 64) - 0.5;
    return [0.52 + 0.1 * lip - 0.14 * line - 0.11 * crack + fib * 0.1 + (n3(u * 32, v * 128) - 0.5) * 0.1, clamp01(line * 0.55 + crack * 0.35), clamp01(0.42 + 0.12 * lip + 0.22 * smooth(0.12, 0.95, f) - 0.34 * line - 0.3 * crack + 0.07 * fib)];
  };
  // GUM (FLORA BARK FIX: it read as vertical stripes; real gum bark, as in reference/flora/bark/gum, is smooth fresh skin
  // with blotchy patches of the older layer still on it, each patch its own shade, their edges thin and lifting): the
  // patches are where a rounded noise passes a level (a little taller than wide, as the bark splits along the trunk); a
  // second level inside some patches is a still older layer; at a patch's edge the old layer's lip stands up, lit, with a
  // thin shadow on the fresh skin beside it
  const gA = loopNoise(161, 5, 26), gB = loopNoise(163, 11, 60), gC = loopNoise(165, 23, 130), gT = loopNoise(167, 4, 20), gT2 = loopNoise(169, 9, 50), gS = loopNoise(171, 40, 90);
  const gumNow = (u, v) => {
    const a = 0.55 * gA(u * 5, v * 26) + 0.3 * gB(u * 11, v * 60) + 0.15 * gC(u * 23, v * 130), tone = gT(u * 4, v * 20), t2 = gT2(u * 9, v * 50) - 0.5, sk = gS(u * 40, v * 90) - 0.5;
    const L1 = 0.5, L2 = 0.62, old = smooth(L1 - 0.01, L1 + 0.01, a), older = smooth(L2 - 0.01, L2 + 0.01, a);          // (edges a pixel or two soft, so close up they are not stair-stepped)
    const lip = smooth(0.03, 0, Math.abs(a - L1 - 0.008)), shade = smooth(0.04, 0, L1 - a) * (1 - old), lip2 = smooth(0.024, 0, Math.abs(a - L2));
    const fresh = 0.67 + 0.06 * t2 + 0.03 * sk, oldL = 0.64 + 0.16 * (tone - 0.5) + 0.07 * t2 + 0.03 * sk, olderL = 0.54 + 0.1 * t2;
    const lum = fresh + (oldL - fresh) * old + (olderL - oldL) * older + 0.04 * lip + 0.03 * lip2 - 0.16 * shade;          // (round 2: the lips no brighter than a shade, no pale outline)
    const mark = clamp01(0.05 + 0.08 * t2 + old * (0.4 + 0.5 * tone) + older * 0.25 + 0.15 * lip);
    return [lum, mark, clamp01(0.42 + 0.14 * old + 0.08 * older + 0.12 * lip + 0.05 * lip2 - 0.06 * shade + 0.02 * sk)];
  };
  const F = {
    oak, plates, fibre,
    birch: (u, v) => {          // (the marks exactly as the Golden Line round made them; only a shallow relief of their own: the dark
      const [lum, mark] = birch(u, v), b = bn(u * 64, v * 256) - 0.5;          //  lenticels stand a little proud, the dark patches are sunk and rough)
      return [lum, mark, mark > 0.55 ? 0.3 + 0.3 * b : mark > 0.4 ? 0.74 : 0.56 + 0.06 * (bn2(u * 24, v * 96) - 0.5) + 0.03 * b];
    },
    rings: (u, v) => ringsNow(u, v),
    ringsOld: (u, v) => { const q = v * 21 + (n1(u * 4, v * 16) - 0.5) * 0.7 + (n5(0.5, v * 32) - 0.5) * 2.2, f = q - Math.floor(q), line = smooth(0.1, 0, f) + smooth(0.92, 1, f), lip = smooth(0.1, 0.2, f) * smooth(0.42, 0.2, f);          // uneven scars: a thin shaded line with a paler lip above it, not a painted stripe
      const fib = n6(u * 64, v * 16) - 0.5;
      return [0.5 + 0.1 * lip - 0.12 * line + fib * 0.14 + (n3(u * 32, v * 128) - 0.5) * 0.1, line * 0.55, clamp01(0.5 + 0.12 * lip + 0.2 * smooth(0.1, 0.9, f) - 0.4 * line + 0.1 * fib)]; },          // (height: each ring a shelf, sunk at its scar, rising to the next; fine splits along the grain)
    scales: (u, v) => { const a = u * 4 + v * 20, b = u * 4 - v * 20, fa = a - Math.floor(a), fb = b - Math.floor(b), e = Math.min(fa, 1 - fa, fb, 1 - fb);
      const id = dia[(((Math.floor(a) % 16) + 16) % 16) * 64 + (((Math.floor(b) % 64) + 64) % 64)], slope = 1 - (fa + (1 - fb)) / 2;
      return [0.16 + smooth(0, 0.16, e) * (0.34 + 0.3 * id + 0.24 * slope) + (n3(u * 32, v * 128) - 0.5) * 0.14, smooth(0, 0.14, e), clamp01(smooth(0, 0.22, e) * (0.5 + 0.3 * slope + 0.15 * id))]; },          // (each leaf base a low pyramid, higher at its lower lip)
    stem: (u, v) => { const f = v * 8 - Math.floor(v * 8), band = smooth(0.13, 0.1, f), tooth = band * smooth(0.3, 0.7, Math.abs(Math.sin(u * Math.PI * 12)) + (0.1 - f) * 6), node = smooth(0.4, 0, Math.abs(f - 0.16) * 6);
      return [(0.6 + (n6(u * 64, v * 16) - 0.5) * 0.12 + 0.08 * Math.sin(u * Math.PI * 2 * 14)) * (1 - 0.5 * tooth) * (1 - 0.18 * node), tooth, clamp01(0.5 + 0.06 * Math.sin(u * Math.PI * 2 * 14) + 0.14 * node - 0.2 * tooth)]; },          // (a node a low ring, fine ribs along it)
    cactus: (u, v) => { const ridge = 1 - Math.abs(2 * u - 1);
      return [0.3 + 0.36 * Math.pow(ridge, 1.3) + (n3(u * 32, v * 128) - 0.5) * 0.08 + (n1(u * 4, v * 16) - 0.5) * 0.08, 0, 0.3 + 0.3 * Math.pow(ridge, 0.8)]; },
    // (FLORA DESERT) a prickly pear pad's skin: smooth, a little mottled, faintly paler round each spine spot
    pad: (u, v) => [0.5 + (n1(u * 4, v * 16) - 0.5) * 0.12 + (n3(u * 32, v * 128) - 0.5) * 0.05, 0, 0.45 + (n3(u * 32, v * 128) - 0.5) * 0.06],
    // a cholla's skin: knobbly tubercles in a diamond grid, all but hidden by the spine coat drawn over it
    cholla: (u, v) => { const a = u * 3 + v * 24, b = u * 3 - v * 24, fa = a - Math.floor(a), fb = b - Math.floor(b), e = Math.min(fa, 1 - fa, fb, 1 - fb);
      return [0.34 + smooth(0, 0.3, e) * 0.22 + (n3(u * 32, v * 128) - 0.5) * 0.08, 0.55, 0.25 + 0.4 * smooth(0, 0.3, e)]; },
    // a barrel cactus's rib: a ridge, a little woolly along its crest, the spines drawn over it
    barrel: (u, v) => { const ridge = 1 - Math.abs(2 * u - 1);
      return [0.24 + 0.4 * Math.pow(ridge, 1.6) + (n3(u * 32, v * 128) - 0.5) * 0.07 + (n1(u * 4, v * 16) - 0.5) * 0.07, 0, 0.25 + 0.35 * Math.pow(ridge, 0.9)]; },
    // (FLORA BROADLEAF 1) smooth thin bark: faintly mottled in soft patches, with fine creases across it here and there, as
    // a beech's silver skin or a baobab's grey-pink hide (green: the mottling, between the bark's two colours)
    smooth: (u, v) => { const q = v * 34 + (n1(u * 4, v * 16) - 0.5) * 2.4 + (n4(u * 16, v * 4) - 0.5) * 1.6, f = q - Math.floor(q), line = smooth(0.07, 0, f) + smooth(0.93, 1, f), k = smooth(0.48, 0.7, n5(u * 8, v * 32));
      return [0.56 + (n1(u * 4, v * 16) - 0.5) * 0.14 + (n3(u * 32, v * 128) - 0.5) * 0.05 - 0.17 * line * k + 0.04 * smooth(0, 0.2, f) * smooth(0.45, 0.2, f) * k, smooth(0.3, 0.75, n2(u * 8, v * 8)),
        clamp01(0.55 + (n1(u * 4, v * 16) - 0.5) * 0.12 + (n3(u * 32, v * 128) - 0.5) * 0.04 - 0.22 * line * k + 0.05 * smooth(0, 0.2, f) * smooth(0.45, 0.2, f) * k)]; },          // (the creases sunk, a soft swell between)
    // (FLORA BROADLEAF 2) a gum's bark: smooth and pale, shed in long patches and strips that run up the trunk, each patch its own
    // shade between cream and grey-tan (green: the patch, toward the second colour), a thin dark rim where an old layer
    // still clings, faint streaks along the grain
    gum: (u, v) => gumNow(u, v),
    gumOld: (u, v) => { const wu = u * 16 + (n1(u * 4, v * 16) - 0.5) * 3, p = n4(wu, v * 4), patch = smooth(0.42, 0.58, p), rim = smooth(0.05, 0, Math.abs(p - 0.5)) * 0.8, streak = n6(u * 64, v * 16) - 0.5;
      return [0.66 + (n1(u * 4, v * 16) - 0.5) * 0.12 - 0.07 * patch + streak * 0.06 - 0.2 * rim + (n3(u * 32, v * 128) - 0.5) * 0.03, clamp01(patch * (0.55 + 0.45 * n2(u * 8, v * 8)) + rim * 0.5),
        clamp01(0.5 + 0.12 * (1 - patch) - 0.12 * rim + 0.04 * streak)]; },          // (the old layer that still clings a step proud of the fresh skin, its edge a small lip)
    // (FLORA GROUND) a mushroom cap's skin, laid round the cap (u) and out from its middle (v): smooth, faintly streaked
    // out from the middle, a soft sheen; its raised flecks (the second colour) are drawn over it below
    cap: (u, v) => [0.52 + (n6(u * 64, v * 16) - 0.5) * 0.1 + (n1(u * 4, v * 16) - 0.5) * 0.12 + (n3(u * 32, v * 128) - 0.5) * 0.04, 0.04 * n2(u * 8, v * 8), 0.45 + (n6(u * 64, v * 16) - 0.5) * 0.05],
    // moss: a close fuzz of tiny shoot tips (the finest noise), patches a little lighter and yellower, darker hollows
    moss: (u, v) => { const fine = n3(u * 32, v * 128), tip = smooth(0.58, 0.8, fine), patch = n5(u * 8, v * 32);
      return [0.46 + 0.14 * fine + 0.16 * tip + (patch - 0.5) * 0.06, clamp01(0.45 + 0.12 * smooth(0.3, 0.75, patch) + 0.3 * tip), clamp01(0.25 + 0.4 * fine + 0.2 * tip)]; },          // (FLORA GROUND round 2: an even velvet, only fine speckle)
    // (FLORA GROUND) a mushroom's plain flesh: smooth, fine faint lines along it, soft patches toward the second colour
    flesh: (u, v) => [0.6 + (n6(u * 64, v * 2) - 0.5) * 0.04 + (n3(u * 32, v * 128) - 0.5) * 0.03, smooth(0.3, 0.75, n2(u * 8, v * 8)), 0.5 + (n6(u * 64, v * 2) - 0.5) * 0.06],
  };
  if (!before) return F;
  // the strips as they were before FLORA BARK (only for showing old beside new; FLORA BARK FIX: the gum and the rings too)
  return { ...F, gum: F.gumOld, rings: F.ringsOld,
    oak: (u, v) => { const warp = (n1(u * 4, v * 16) - 0.5) * 1.6, ridge = Math.abs(n2(u * 8 + warp, v * 8) - 0.5) * 2, fine = n3(u * 32, v * 128) - 0.5;
      return [0.2 + Math.pow(Math.min(1, ridge * 2.3), 0.7) * 0.56 + fine * 0.24, smooth(0.04, 0.3, ridge)]; },
    plates: (u, v) => { const [edge, id] = pine(u + (n1(u * 4, v * 16) - 0.5) * 0.12, v + (n5(u * 8, v * 32) - 0.5) * 0.03), plate = smooth(0.03, 0.2, edge);
      return [0.22 + plate * (0.42 + id * 0.22) + (n3(u * 32, v * 128) - 0.5) * 0.22 * plate + (n6(u * 64, v * 16) - 0.5) * 0.1, plate * (0.75 + 0.25 * id)]; },
    fibre: (u, v) => { const s = Math.abs(n4(u * 16 + (n1(u * 4, v * 16) - 0.5) * 2, v * 4) - 0.5) * 2, f = n6(u * 64, v * 16) - 0.5;
      return [0.3 + Math.pow(s, 0.6) * 0.42 + f * 0.22, n5(u * 8, v * 32) * 0.8]; },
  };
}
// the strips' red and green (and, from this round, each pixel's height), without the marks drawn over them: plain numbers,
// no canvas (so a test can paint them). -> { rgba (blue 0, alpha 255), heights (0..1 a pixel, NaN outside a strip) }
// (FLORA BARK FIX) strips whose height is softened after painting: the birch's marks sit a little low or proud, and a sharp
// step there lit by the relief drew a hard bright rim on one side of every mark; blurred (passes of a 3 x 3 box, wrapping
// round the strip's repeat) the step becomes a slope and the rim a soft shading. The marks' colours are not touched.
const SOFT = { birch: 3 };
function softHeights(heights, si, passes) {
  const W = BARK.w, H = BARK.h, SW = BARK.strip, P = Math.round(SW * BARK_USE), x0 = si * SW, tmp = new Float32Array(SW * H);
  const at = (x, y) => { if (x < 0) x += P; else if (x >= SW) x -= P; return heights[((y + H) % H) * W + x0 + x]; };
  for (let n = 0; n < passes; n++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += at(x + dx, y + dy); tmp[y * SW + x] = s / 9; }
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) heights[y * W + x0 + x] = tmp[y * SW + x];
  }
}
// (in pieces: each of these is a generator that stops after every strip. run() takes one to its end at a go, which is what the plain names do)
const run = (steps) => { let r; do r = steps.next(); while (!r.done); return r.value; };
export const barkStrips = (style, how) => run(stripSteps(style, how)), bakeDepth = (rgba, heights, how) => run(depthSteps(rgba, heights, how));
function* stripSteps(style = 'real', { before = false } = {}) {
  const W = BARK.w, H = BARK.h, SW = BARK.strip, low = style === 'low', F = barkPainters(SW, H, before), rgba = new Uint8Array(W * H * 4), heights = new Float32Array(W * H).fill(NaN);
  const in0 = before ? 0 : BARK_IN, use = before ? 1 : BARK_USE;
  for (const [si, name] of BARKS.entries()) {
    const f = F[name], [dl, km] = (!before && BARK_CAL[name]) || [0, 1];
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) {
      let u = ((x + 0.5) / SW - in0) / use; u -= Math.floor(u);
      let [lum, gr, h = 0.5] = f(u, (y + 0.5) / H); lum += dl; gr = Math.min(1, gr * km);
      const i = y * W + si * SW + x, o = i * 4;
      rgba[o] = c8(low ? 0.25 + Math.round(lum * 4) / 4 * 0.75 : lum); rgba[o + 1] = c8(gr); rgba[o + 2] = 0; rgba[o + 3] = 255; heights[i] = h;
    }
    if (!before && SOFT[name]) softHeights(heights, si, SOFT[name]); yield;
  }
  return { rgba, heights, width: W, height: H };
}
// blue and alpha from the heights: blue the height; alpha how open (the cavity, how shut in a point is by the bark
// round it, compared at three distances: a pixel, a few, a furrow's width; after TreeGen's bakeCavities, MIT, our own
// code), set so each strip's average is one half. Neighbours wrap round the strip's repeat. -> per strip { name, height, open, spread }
function* depthSteps(rgba, heights, { before = false } = {}) {
  const W = BARK.w, H = BARK.h, SW = BARK.strip, P = Math.round(SW * BARK_USE), stats = [];
  if (before) { for (let i = 0; i < W * H; i++) { rgba[i * 4 + 2] = 0; rgba[i * 4 + 3] = 255; } return stats; }
  const cav = new Float32Array(SW * H), steps = [[1, 0.35, 5], [3, 0.35, 4], [7, 0.3, 3], [13, 0.25, 2]];
  for (const [si, name] of BARKS.entries()) {
    const x0 = si * SW, gain = 1.6 * (OPEN_GAIN[name] ?? 1), hx = (x, y) => { if (x < 0) x += P; else if (x >= SW) x -= P; return heights[((y + H) % H) * W + x0 + x]; };
    let sum = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) {
      const h = heights[y * W + x0 + x]; let c = 0;
      for (const [d, w, g] of steps) { const near = (hx(x - d, y) + hx(x + d, y) + hx(x, y - d) + hx(x, y + d)) * 0.25; c += w * clamp01((near - h) * g); }
      cav[y * SW + x] = c; sum += c;
    }
    // (open = 0.5 less the cavity's departure from the strip's own average; then shifted until the strip's average,
    // after the clamp to 0..1, is one half again)
    let shift = sum / (SW * H);
    for (let pass = 0; pass < 6; pass++) {
      let t = 0; for (let j = 0; j < SW * H; j++) t += clamp01(0.5 - (cav[j] - shift) * gain);
      shift += (0.5 - t / (SW * H)) / gain;
    }
    let hs = 0, os = 0, dev = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) {
      const i = y * W + x0 + x, o = i * 4, h = heights[i], a = clamp01(0.5 - (cav[y * SW + x] - shift) * gain);
      rgba[o + 2] = c8(h); rgba[o + 3] = c8(a); hs += h; os += a; dev += Math.abs(a - 0.5);
    }
    stats.push({ name, height: hs / (SW * H), open: os / (SW * H), spread: dev / (SW * H) }); yield;
  }
  return stats;
}
// barkAhead(style, how): the same painting done ahead, a strip at a step, by a page that is showing something meanwhile; the next paintBark asked for the same finds it done
const AHEAD = new Map(), keyOf = (style = 'real', how) => style + (how?.before ? ' before' : '');
export function* barkAhead(style, how) { AHEAD.set(keyOf(style, how), yield* barkPainting(style, how)); }
export function paintBark(style, how) { const k = keyOf(style, how), got = AHEAD.get(k); AHEAD.delete(k); return got || run(barkPainting(style, how)); }
function* barkPainting(style = 'real', { before = false } = {}) {
  const W = BARK.w, H = BARK.h, SW = BARK.strip, { g } = canvasOf(W, H), img = g.createImageData(W, H);
  const { rgba: plain, heights } = yield* stripSteps(style, { before });
  img.data.set(plain); g.putImageData(img, 0, 0);
  // marks drawn over the top: each strip clipped, laid over the part of the strip the shader reads (squeezed into it) and
  // drawn again a repeat to each side and a height above and below, so a mark that crosses an edge comes back in on the
  // other side
  const in0 = before ? 0 : BARK_IN, use = before ? 1 : BARK_USE, low = style === 'low';
  const marks = (name, fn) => {
    const si = BARKS.indexOf(name), r = mulberry32(300 + si);
    g.save(); g.beginPath(); g.rect(si * SW, 0, SW, H); g.clip(); g.translate(si * SW + in0 * SW, 0); g.scale(use, 1);
    const list = fn(r);
    for (const ox of [-SW, 0, SW]) for (const oy of [-H, 0, H]) { g.save(); g.translate(ox, oy); for (const m of list) m(); g.restore(); }
    g.restore();
  };
  // (FLORA GROUND) the cap's flecks: small round raised warts of the second colour, lit on one side, scattered all over the
  // strip (a fly agaric's white spots; a cap given two alike colours shows them only as a faint bloom)
  marks('cap', (r) => { const out = [];
    for (let i = 0; i < 560; i++) { const x = r() * SW, y = r() * H, rad = (1.3 + Math.pow(r(), 2.2) * 3.8) * (low ? 1.4 : 1), sq = 0.5 + r() * 0.6, rot = r() * 3;
      out.push(() => { g.fillStyle = enc(0.6, 1); g.beginPath(); g.ellipse(x, y, rad, rad * sq, rot, 0, TAU); g.fill(); g.fillStyle = enc(0.78, 1); g.beginPath(); g.ellipse(x - rad * 0.25, y - rad * 0.2, rad * 0.5, rad * sq * 0.5, 0, 0, TAU); g.fill(); }); }
    return out; });
  marks('cactus', (r) => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const y = (i + 0.5) / 14 * H, x = SW / 2;
      out.push(() => { g.fillStyle = enc(0.7, 0.8); g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill();
        g.lineCap = 'round'; g.lineWidth = 1.6;
        for (let q = 0; q < 9; q++) { const a = q / 9 * TAU + 0.3, l = 15 + ((q * 7) % 5) * 3; g.strokeStyle = enc(0.86, 1, 0, 0.95); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 1.15); g.stroke(); } });
    }
    return out;
  });
  // (FLORA DESERT) the pad's spine spots: a diamond grid, each a small brown felt spot with its tuft of fine bristles and two
  // to four pale spines, angled down and out (their colour is the wood's second colour)
  // (the grid of spots bent by a slow wave before they are placed, so the rows wander as on a real pad: the idea of warping
  // the coordinates by coarse layers before the fine ones read them is TreeGen's bark painter's, MIT, rigs/treegen-trial)
  const warp = (x, y) => [x + 7 * Math.sin(TAU * (y / H * 3 + 0.3)) + 4 * Math.sin(TAU * (y / H * 7 + x / SW)), y + 6 * Math.sin(TAU * (x / SW + y / H * 2))];
  marks('pad', (r) => {
    const out = [], cols = 3, rows = 24;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const [x0, y0] = warp((i + 0.5 + (j % 2) * 0.5) / cols * SW, (j + 0.5) / rows * H), x = x0 + (r() - 0.5) * 6, y = y0 + (r() - 0.5) * 8, ns = 1 + Math.floor(r() * 3.2), sp = [];
      for (let q = 0; q < ns; q++) sp.push([Math.PI / 2 + (r() - 0.5) * 2.2, 10 + r() * 20]);
      out.push(() => { g.fillStyle = enc(0.62, 0, 0, 0.35); g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();          // (the paler ring round the spot)
        g.fillStyle = enc(0.2, 0.35); g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill();
        g.lineCap = 'round'; g.lineWidth = 0.8; for (let q = 0; q < 7; q++) { const a = q / 7 * TAU; g.strokeStyle = enc(0.5, 0.8, 0, 0.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5); g.stroke(); }
        g.lineWidth = 1.5; for (const [a, l] of sp) { g.strokeStyle = enc(0.92, 1, 0, 0.95); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l); g.stroke(); } });
    }
    return out;
  });
  // the cholla's coat: from every tubercle a star of stiff spines, so many that they cross and hide the skin
  marks('cholla', (r) => {
    const out = [];
    for (let j = 0; j < 48; j++) for (let i = 0; i < 3; i++) {
      const [x, y] = warp((i + 0.5 + (j % 2) * 0.5) / 3 * SW, (j + 0.5) / 48 * H), sp = [];
      for (let q = 0; q < 11; q++) sp.push([r() * TAU, 14 + r() * 26, 0.75 + r() * 0.25]);
      out.push(() => { g.lineCap = 'round'; g.lineWidth = 1.3; for (const [a, l, k] of sp) { g.strokeStyle = enc(0.9 * k, 1, 0, 0.9); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l * 0.7, y + Math.sin(a) * l); g.stroke(); }
        g.fillStyle = enc(0.75, 0.9); g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); });
    }
    return out;
  });
  // the barrel's spines: down the rib's crest, each spot a grey felt pad, a ring of thin radial spines and one stout hooked
  // central spine curving down, long enough to reach across to the next rib, as the real plant's cage of spines
  marks('barrel', (r) => {
    const out = [];
    for (let i = 0; i < 16; i++) {
      const y = (i + 0.5) / 16 * H, x = SW / 2, rad = [], hook = (r() - 0.5) * 0.8;
      for (let q = 0; q < 14; q++) rad.push([q / 14 * TAU + r() * 0.4, 30 + r() * 34]);
      out.push(() => { g.fillStyle = enc(0.62, 0.4); g.beginPath(); g.ellipse(x, y, 7, 10, 0, 0, TAU); g.fill();
        g.lineCap = 'round'; g.lineWidth = 3; for (const [a, l] of rad) { g.strokeStyle = enc(0.12, 0.2, 0, 0.45); g.beginPath(); g.moveTo(x + 3, y + 5); g.lineTo(x + 3 + Math.cos(a) * l * 1.5, y + 5 + Math.sin(a) * l); g.stroke(); }          // (each spine's shadow on the skin below it, so the spines seem to stand off it)
        g.lineWidth = 2.6; for (const [a, l] of rad) { g.strokeStyle = enc(0.88, 1, 0, 0.95); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l * 1.5, y + Math.sin(a) * l); g.stroke(); }
        g.lineWidth = 4.2; g.strokeStyle = enc(0.62, 1); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + hook * 40, y + 60, x + hook * 30 - 14, y + 84); g.stroke();
        g.lineWidth = 2.2; g.strokeStyle = enc(0.95, 1); g.beginPath(); g.moveTo(x - 1, y); g.quadraticCurveTo(x + hook * 40 - 1, y + 58, x + hook * 30 - 14, y + 82); g.stroke(); });
    }
    return out;
  });
  const rgba = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer);
  // what the marks drew stands up from the skin: a spine, a wart, a felt spot is raised by how much it lightened the
  // pixel and moved it toward the second colour (the barrel's painted spine shadows sink a little)
  if (!before) for (const name of ['cap', 'cactus', 'pad', 'cholla', 'barrel']) {
    const x0 = BARKS.indexOf(name) * SW;
    for (let y = 0; y < H; y++) for (let x = x0; x < x0 + SW; x++) {
      const i = y * W + x, o = i * 4, dg = (rgba[o + 1] - plain[o + 1]) / 255, dr = (rgba[o] - plain[o]) / 255;
      if (dg || dr) heights[i] = clamp01(heights[i] + 0.45 * Math.max(0, dg) + 0.3 * dr + (Math.abs(dg) + Math.abs(dr) > 0.04 ? 0.12 : 0));
    }
  }
  const stats = yield* depthSteps(rgba, heights, { before });
  return { rgba, width: W, height: H, stats };
}

// ---- FLORA BARK 2: A KIND'S OWN FINER STRIP (cells.js BARK_FINE) ----
// Each is painted for the same stretch of bark as the shared strip it stands in for, at twice the detail (256 x 2048
// where the shared sheet has 128 x 1024), with the same four numbers a pixel (light, colour mix, height, how open) and
// the same calibration, so a far tree's picture, made from it, is the same colour as the near tree.
// THE OAK'S (Quercus robur, set against the game's maker's TreeGen picture, reference/flora/bark/treegen_oak_his.jpg, and the oak
// photographs in reference/flora/bark/oak): ridges about 6 cm wide warped along the grain as round one's, but SHORTER
// AND BLOCKIER (cells a third as tall), cut ACROSS every 10 to 15 cm here and not there, each block crazed by a SECOND,
// FINER LAYER OF CRACKS into scales a couple of centimetres across, stringy fibres along the grain on the faces, and two
// HEALED BRANCH SCARS a strip: a sunken core with growth rings, a smooth raised rim (the callus roll), the fibres and
// furrows bending round it. (Ideas after TreeGen's bark painter, MIT, rigs/treegen-trial/ptt/src/bark.js: the second
// cell layer that splits a plate into scales, the branch-scar sockets with raised rims, sunken cores and rings and the
// fibres bending round them; our own code.)
function oakFine() {
  const Cl = loopCells(201, 14, 10, 8 * 14 / 10, 0.9), Fc = loopCells(205, 36, 70, 8 * 36 / 70, 0.95), brk = loopNoise(239, 30, 12), brkOn = loopNoise(241, 14, 30), tone = loopNoise(243, 3, 9);
  const drift = loopNoise(207, 3, 10), grain = loopNoise(209, 9, 36), chip = loopNoise(211, 31, 120), deepN = loopNoise(213, 6, 22), wid = loopNoise(215, 7, 26), face = loopNoise(217, 18, 70);
  const crumbN = loopNoise(245, 110, 880), crumbM = loopNoise(247, 40, 300), thread = loopNoise(219, 110, 30), splitN = loopNoise(235, 46, 9), bumpN = loopNoise(237, 40, 130), grit = loopNoise(221, 90, 300), mot = loopNoise(223, 5, 16), crackM = loopNoise(225, 10, 40), rough = loopNoise(227, 60, 200), flakeN = loopNoise(229, 24, 80), ringN = loopNoise(233, 40, 40);
  // two healed scars a strip, at their own heights (metres: the strip is 0.75 round and 6 tall): lens-shaped, taller than wide
  const R = mulberry32(231), scars = [];
  for (let i = 0; i < 2; i++) scars.push({ x: 0.15 + 0.7 * R(), y: (i + 0.2 + 0.6 * R()) / 2, r: 0.05 + 0.03 * R(), s: 1.8 + 0.8 * R() });
  const wrap = (d) => d - Math.round(d);
  return (u, v) => {
    // the scar nearest: its own coordinates (in its radii), and the push that bends the fibres and furrows round it
    let sd = 9, sX = 0, sY = 0, wx = 0, wy = 0;
    for (const S of scars) {
      const dx = wrap(u - S.x) * 0.75, dy = wrap(v - S.y) * 6, X = dx / S.r, Y = dy / (S.r * S.s), d = Math.hypot(X, Y);
      if (d < sd) { sd = d; sX = X; sY = Y; }
      if (d < 2.4) { const b = 1 - smooth(0.6, 2.4, d); wx += dx / 0.75 * b * 0.6; wy += dy / 6 * b * 0.1; }
    }
    const dr = drift(u * 3, v * 10) - 0.5, gr = grain(u * 9, v * 36) - 0.5, ch = chip(u * 31, v * 120) - 0.5, ro = rough(u * 60, v * 200) - 0.5;
    const x = u + 0.09 * dr + 0.03 * gr + 0.016 * ch + 0.005 * ro - wx, y = v + 0.006 * gr - wy;          // (the ridges wander and interweave)
    const c = Cl(x, y), edge = c.edge, id = c.id;
    const w = wid(x * 7, y * 26) - 0.5, f = face(x * 18, y * 70) - 0.5, mo = mot(u * 5, v * 16) - 0.5;
    const deep = 0.55 + 0.45 * smooth(-0.32, 0.12, deepN(x * 6, y * 22) - 0.5);          // (some furrows shallower: plates meet and part)
    // the furrow: long, up the trunk (the cells are tall), its width wandering a lot, its edges ragged (the plates' broken edges)
    const groove = (1 - smooth(0.14 + 0.2 * w, 0.72 + 0.3 * w + 0.12 * f, edge + 0.16 * ch + 0.08 * ro)) * deep;          // (wide, deep fissures: nearly half the bark, the ridges between them narrow)
    // and each plate broken ACROSS every 8 to 18 cm at its own heights (so the breaks of two plates side by side never
    // line up): the bark in short blocks, as an old oak's is
    const per = (0.07 + 0.13 * id) / 6, yy = (y + id * 0.37 + 0.006 * (brk(x * 30, y * 12) - 0.5) + 0.004 * ch) / per, fy = yy - Math.floor(yy), dy = Math.min(fy, 1 - fy) * per * 6;
    const across = (1 - smooth(0.003, 0.012 + 0.006 * w, dy)) * smooth(-0.2, 0.1, brkOn(x * 14, Math.floor(yy) * 0.37 + y * 3) - 0.5 + 0.25 * (id - 0.5)) * deep;          // (about half the plates broken, the rest running on as long ridges that split and rejoin)
    let back = (1 - groove) * (1 - 0.9 * across);
    // the second, finer layer of cracks: in patches, each plate crazed into scales a few centimetres across, each scale a
    // little proud of or sunk below the next (flaking)
    const fc = Fc(x + 0.006 * ch, y), crackF = (1 - smooth(0.02, 0.2, fc.edge + 0.06 * ro + 0.05 * ch)) * smooth(-0.2, 0.1, crackM(x * 10, y * 40) - 0.5 + 0.3 * f) * smooth(0.35, 0.75, back), flake = (fc.id - 0.5) * smooth(0.0, 0.3, fc.edge);
    const thr = thread(x * 110, y * 30) - 0.5, gt = grit(u * 90, v * 300) - 0.5, fl = flakeN(x * 24, y * 80) - 0.5, bm = bumpN(x * 40, y * 130) - 0.5;
    // long thin splits up the plates along the grain (TreeGen's oak is full of them), in places
    const split = (1 - smooth(0.0, 0.07, Math.abs(splitN(x * 46 + 0.3 * ch, y * 9) - 0.5))) * smooth(-0.05, 0.25, crackM(x * 10 + 5.3, y * 40) - 0.5 + 0.3 * fl) * smooth(0.4, 0.8, back);
    // (the ridge tops crumbly: lumps a centimetre or two, lighter and darker, as in the photographs)
    const crumb = 0.55 * (rough(x * 60 + 3.7, y * 200) - 0.5) + 0.45 * (crumbN(x * 110, y * 880) - 0.5) + 0.35 * (crumbM(x * 40, y * 300) - 0.5);
    const dome = smooth(0.08, 0.9, edge + 0.1 * ch);          // (each plate rounded across, high in its middle, not a flat board)
    let h = 0.04 + 0.5 * Math.pow(back, 0.7) + 0.18 * dome * back + back * (0.09 * f + 0.1 * flake + 0.07 * fl + 0.08 * bm - 0.26 * crackF - 0.2 * split + 0.1 * ro + 0.16 * crumb) + 0.05 * thr * back + 0.03 * gt;
    const tn = tone(x * 3, y * 9) - 0.5;          // (slow patches of a greyer and a browner bark, as in the photographs)
    let lum = 0.31 + 0.4 * Math.pow(back, 0.8) + back * (0.1 * f + 0.1 * flake + 0.07 * fl + 0.06 * bm - 0.16 * crackF - 0.16 * split + 0.08 * thr + 0.12 * ro + 0.22 * crumb + 0.06 * dome + 0.1 * (id - 0.5)) + 0.06 * gt + 0.1 * mo + 0.08 * tn;
    let g = (0.25 + 0.75 * smooth(0.2, 0.8, back)) * (0.9 + 0.3 * f + 0.8 * mo + 0.3 * flake + 0.5 * tn) - 0.2 * crackF - 0.15 * split;
    lum += 0.06 * smooth(0.6, 1, back) * smooth(-0.1, 0.3, f);          // (the worn faces of the plates a little paler)
    if (sd < 1.35) {          // the healed scar: a split down its middle, two rolled lips of new bark either side of it, wrinkled
      const ax = Math.abs(sX), lens = 1 - smooth(0.85, 1.35, sd), slit = (1 - smooth(0.05, 0.16, ax)) * (1 - smooth(0.6, 0.95, Math.abs(sY)));
      const lip = Math.pow(Math.max(0, Math.sin(Math.min(1, ax / 0.9) * Math.PI)), 0.7) * (1 - smooth(0.7, 1.0, Math.abs(sY))), wr = Math.sin(Math.atan2(sY, sX) * 22 + 4 * (ringN(u * 40, v * 40) - 0.5)) * 0.5 + 0.5;
      const sh = 0.5 + 0.32 * lip + 0.02 * wr * lip - 0.42 * slit, sl = 0.56 + 0.1 * lip + 0.025 * wr - 0.28 * slit + 0.05 * thr;
      h = h * (1 - lens) + lens * sh; lum = lum * (1 - lens) + lens * sl; g = g * (1 - lens) + lens * (0.78 + 0.1 * lip - 0.5 * slit);
    }
    return [lum, clamp01(g), clamp01(h)];
  };
}
// THE BEECH'S (Fagus sylvatica): smooth, thin, silver-grey skin, faintly mottled in slow patches, with fine creases across
// it here and there and short pale-dark breathing pores (lenticels) lying across the trunk; and its HEALED BRANCH SCARS,
// the beech's own mark: where a branch was shed a round knob with a sunken centre, the skin round it wrinkled, and above
// it a dark fold running out and down on both sides like a drooping moustache (the bark pushed up and creased by the
// collar of the lost branch). (After TreeGen's branch-scar sockets, MIT, rigs/treegen-trial/ptt/src/bark.js: an idea
// only, our own code.)
function beechFine() {
  const n1 = loopNoise(301, 4, 16), n2 = loopNoise(303, 8, 8), n4 = loopNoise(305, 16, 4), n5 = loopNoise(307, 8, 32), n3 = loopNoise(309, 32, 128), skin = loopNoise(311, 90, 500);
  const fold = loopNoise(313, 24, 60), lent = loopNoise(315, 60, 520), lentOn = loopNoise(317, 20, 140), ringN = loopNoise(319, 40, 40), craze = loopCells(323, 46, 280, 8 * 46 / 280, 0.9), crazeOn = loopNoise(325, 6, 30), pits = loopCells(327, 9, 50, 8 * 9 / 50, 0.9);
  const R = mulberry32(321), scars = [];
  for (let i = 0; i < 3; i++) scars.push({ x: 0.12 + 0.76 * R(), y: (i + 0.15 + 0.7 * R()) / 3, r: 0.018 + 0.022 * R(), w: 0.09 + 0.08 * R(), drop: 0.035 + 0.04 * R() });
  const wrap = (d) => d - Math.round(d);
  return (u, v) => {
    // (the creases across: gentle, nearly level wrinkles a few centimetres long, not the shared strip's zigzag)
    const q = v * 46 + (n1(u * 4, v * 16) - 0.5) * 0.8 + (n4(u * 16, v * 4) - 0.5) * 0.6 + (fold(u * 24, v * 60) - 0.5) * 0.5, f = q - Math.floor(q), line = smooth(0.05, 0, f) + smooth(0.95, 1, f), k = smooth(0.58, 0.75, n5(u * 8, v * 32)) * smooth(0.4, 0.7, lentOn(u * 20 + 7.1, v * 140));
    const sk = skin(u * 90, v * 500) - 0.5, mott = n1(u * 4, v * 16) - 0.5, grit = n3(u * 32, v * 128) - 0.5;
    let lum = 0.56 + mott * 0.14 + grit * 0.05 + sk * 0.035 - 0.035 * line * k + 0.04 * smooth(0, 0.2, f) * smooth(0.45, 0.2, f) * k;
    let g = smooth(0.3, 0.75, n2(u * 8, v * 8));
    let h = 0.55 + mott * 0.12 + grit * 0.04 + sk * 0.05 - 0.07 * line * k + 0.05 * smooth(0, 0.2, f) * smooth(0.45, 0.2, f) * k;
    // lenticels: short marks lying across the trunk, a few millimetres tall and one to two centimetres long, in loose rows
    const le = lent(u * 60, v * 520), dash = smooth(0.8, 0.9, le) * smooth(0.45, 0.7, lentOn(u * 20, v * 140));
    lum -= 0.07 * dash; h -= 0.05 * dash; lum += 0.025 * smooth(0.7, 0.8, le) * (1 - dash) * smooth(0.45, 0.7, lentOn(u * 20, v * 140));
    // the skin finely crazed into little plates a centimetre or two across, more in places (the photographs' "elephant skin")
    const cz = craze(u + 0.004 * (fold(u * 24, v * 60) - 0.5), v), czK = 0.15 + 0.85 * smooth(0.45, 0.75, crazeOn(u * 6, v * 30)), czL = (1 - smooth(0.03, 0.16, cz.edge)) * czK;
    lum -= 0.025 * czL - 0.012 * (cz.id - 0.5) * czK; h -= 0.04 * czL - 0.012 * (cz.id - 0.5) * czK;
    // small dark pits (old buds), one here and there
    const pt = pits(u, v), pit = (1 - smooth(0.05, 0.12, pt.f1)) * smooth(0.94, 0.97, pt.id);
    lum -= 0.3 * pit; h -= 0.25 * pit; g = Math.max(g, pit * 0.8);
    for (const S of scars) {
      const X = wrap(u - S.x) * 0.75, Y = wrap(v - S.y) * 6, ax = Math.abs(X);          // (metres from the scar, up the trunk +)
      if (ax > S.w * 1.25 || Math.abs(Y) > S.drop * 2.5 + 0.12) continue;
      // the knob: a raised ring with a darker sunken centre, the skin round it wrinkled in rings
      const d = Math.hypot(X, Y * 0.85) / S.r, ring = Math.exp(-Math.pow((d - 0.95) / 0.3, 2)), core = 1 - smooth(0.35, 0.75, d), halo = (1 - smooth(1.1, 4.5, d)) * (0.5 + 0.5 * Math.sin(d * 7 + 3 * (ringN(u * 40, v * 40) - 0.5))) * (0.4 + 0.6 * smooth(0.2, 0.8, Math.abs(Y) / (Math.hypot(X, Y) + 1e-6)));          // (the wrinkles in rings round it, plainest above and below)
      h += 0.3 * ring - 0.22 * core + 0.07 * halo; lum += 0.05 * ring - 0.2 * core - 0.05 * halo + 0.03 * (1 - smooth(1.1, 4.5, d)) * (1 - halo);
      // the moustache: from above the knob a dark fold falling away to both sides, thinning out
      const t = ax / S.w, yc = S.r * 0.9 + 0.012 - S.drop * t * t * (1 + 0.25 * (fold(u * 24, v * 60) - 0.5)), dd = Math.abs(Y - yc), thick = (0.0065 + 0.004 * (1 - t)) * (1 - 0.6 * t);
      const on = smooth(S.r * 0.4, S.r * 1.3, ax) * (1 - smooth(0.7, 1.15, t)), crease = (1 - smooth(thick * 0.35, thick, dd)) * on, lip = Math.exp(-Math.pow((Y - yc - thick * 1.4) / (thick * 1.2), 2)) * on;
      h += -0.3 * crease + 0.12 * lip; lum += -0.3 * crease + 0.04 * lip;
    }
    return [lum, clamp01(g), clamp01(h)];
  };
}
// THE PONDEROSA'S (Pinus ponderosa, FLORA BARK 3; set against the photographs in reference/flora/bark/ponderosa): an old
// tree's big flat plates, each a forearm to a hand-and-a-half across and two to three times as tall, uneven in size,
// between dark furrows with ragged edges that wander and pinch; each plate made of thin curly scales like jigsaw pieces, a few centimetres across, laid over
// one another, each a little proud of the next, the freshly bared ones paler and yellower; the plates each their own
// shade of orange, tan or red-brown (TreeGen's lesson: the colour shifts patch to patch, not one tone over the trunk).
// The strip is about 0.55 m round and 4.4 m tall on the trunk's lower half (grow.js barkLay).
function ponderosaFine() {
  const Pl = loopCells(401, 2, 6, 8 * 2 / 6, 1.0), Fl = loopCells(403, 22, 120, 8 * 22 / 120, 0.95), Fs = loopCells(405, 44, 240, 8 * 44 / 240, 0.95);
  const drift = loopNoise(407, 3, 9), warp = loopNoise(409, 12, 44), warp2 = loopNoise(411, 44, 170), rag = loopNoise(413, 64, 250), tone = loopNoise(415, 4, 12), grit = loopNoise(417, 110, 800), cur = loopNoise(419, 40, 170), dent = loopNoise(421, 8, 40), curl = loopNoise(423, 110, 470), stagP = loopNoise(425, 2, 2), soot = loopNoise(427, 16, 80);
  return (u, v) => {
    const dr = drift(u * 3, v * 9) - 0.5, w1 = warp(u * 12, v * 44) - 0.5, w2 = warp2(u * 44, v * 170) - 0.5, rg = rag(u * 64, v * 250) - 0.5, gt = grit(u * 110, v * 800) - 0.5;
    const x = u + 0.06 * dr + 0.035 * w1, y = v + 0.008 * w1;          // (the plates' edges wander a lot: no straight sides)
    // (round 2, after the blind critic: the plates were an even honeycomb, like flagstones: now each column of plates slid
    // its own way up or down, sites anywhere in their cell, furrows wider and more uneven)
    const c = Pl(x + 0.008 * rg + 0.006 * w2, y + 0.002 * rg + 0.7 / 6 * (stagP(x * 2, v * 2) - 0.5)), pid = c.id;
    // the furrow between plates: dark, deep, its edges broken by the scales (ragged), in places opening wide
    const fw = 0.1 + 0.14 * smooth(-0.15, 0.35, dent(x * 8, y * 40) - 0.5) + 0.04 * w1 + 0.04 * (pid - 0.5);
    const fur = 1 - smooth(fw, fw + 0.08, c.edge + 0.07 * rg + 0.06 * w2), back = 1 - fur;
    // the jigsaw scales, a couple of centimetres across: cells bent hard by two fine noises so their edges wander in curls
    // and lobes; a second, smaller layer in places; each scale a little proud of or sunk below its neighbours (so the
    // relief lights one edge and shades the other), its own shade
    const cu = cur(x * 40, y * 170) - 0.5, cl = curl(x * 110, y * 470) - 0.5, fx = x + 0.012 * w2 + 0.018 * cu + 0.008 * cl, fy = y + 0.0025 * w2 + 0.0034 * cu + 0.0016 * cl;
    const f = Fl(fx, fy), s = Fs(fx + 0.004 * rg, fy + 0.001 * rg), sOn = smooth(0.0, 0.25, tone(x * 4 + 1.7, y * 12) - 0.5 + 0.35 * (f.id - 0.5));
    const fLine = 1 - smooth(0.02, 0.12, f.edge + 0.03 * rg), sLine = (1 - smooth(0.02, 0.11, s.edge)) * sOn;
    // (a scale's edge lifts: pale where it curls up, a thin shadow just below it on the scale beneath; round 1's dark
    // lines all round each scale read as crackle glaze, small even tiles)
    const fB = Fl(fx, fy + 0.0022), fLineB = (1 - smooth(0.02, 0.12, fB.edge + 0.03 * rg)) * (1 - fLine);
    const sooty = smooth(0.1, 0.35, soot(x * 16, y * 80) - 0.5) * (1 - smooth(fw + 0.02, fw + 0.3, c.edge));          // (dark sooty patches bleeding out of the furrows onto the plates)
    const fDome = smooth(0.0, 0.45, f.edge), lift = (f.id - 0.5), sLift = (s.id - 0.5) * sOn, bare = smooth(0.86, 0.93, f.id) * smooth(0.25, 0.5, c.edge);          // (now and then a scale freshly shed: the layer under it paler, yellower)
    const plateDome = smooth(0.05, 0.8, c.edge);          // (each plate a little rounded across)
    const rim = smooth(fw, fw + 0.05, c.edge) * (1 - smooth(fw + 0.06, fw + 0.2, c.edge));          // (the plate's broken edge: darker, curling scales)
    let h = 0.04 + 0.04 * gt + back * (0.42 + 0.12 * plateDome + 0.1 * (pid - 0.5) + 0.22 * lift * fDome + 0.1 * sLift + 0.05 * fDome + 0.04 * fLine - 0.12 * fLineB - 0.07 * sLine - 0.06 * bare + 0.04 * rg - 0.08 * rim);
    const tn = tone(x * 4, y * 12) - 0.5;
    let lum = 0.06 + 0.04 * rg + back * (0.42 + 0.18 * (pid - 0.5) + 0.2 * tn + 0.28 * lift * fDome + 0.15 * sLift + 0.05 * fDome + 0.1 * fLine - 0.2 * fLineB - 0.06 * sLine + 0.12 * bare + 0.06 * gt + 0.04 * w2 - 0.12 * rim - 0.22 * sooty);
    let g = 0.08 + 0.08 * rg + back * (0.62 + 0.45 * (pid - 0.5) + 0.4 * tn + 0.14 * lift - 0.1 * fLineB + 0.2 * bare - 0.25 * rim - 0.2 * sooty);          // (each plate its own: tan, pinkish orange or rust)
    return [lum, clamp01(g), clamp01(h)];
  };
}
// THE COTTONWOOD'S (Populus deltoides, FLORA BARK 3; set against reference/flora/bark/cottonwood): an old trunk's thick
// rounded corky ridges, like ropes, that lean, split and merge, between furrows that are the continuous part: they run up
// the trunk and join one another round long diamonds of uneven size (so here the ridges are the cells and the furrows the
// net between them). A ridge's sides slope down into the furrow in a V, grey on top, warm brown down the slope (the
// shader's warm furrows, BARK_FINE.warm, by height), dark only at the very bottom; no cut edges. Some stretches of furrow
// are shallow, so two ridges run together there. The ridge tops are cracked across at uneven places and flake in long
// corky splinters along the grain; the grey shifts patch to patch, warmer in places.
// (Earlier tries this round, set aside: furrows as closed lenses inside a net of ridges read as black slots punched through
// a sheet of pebbled leather, the ridges one flat level.)
function cottonwoodFine() {
  const ROWS = 5, Rg = loopCells(501, 7, ROWS, 8 * 7 / ROWS, 1.0), Sp = loopCells(503, 9, 11, 8 * 9 / 11, 0.9);
  const lean = loopNoise(505, 2, 3), grain = loopNoise(507, 9, 30), wid = loopNoise(511, 6, 18), shal = loopNoise(513, 7, 16), tone = loopNoise(517, 3, 8), tone2 = loopNoise(519, 7, 20), warmP = loopNoise(521, 4, 12);
  const spl = loopNoise(523, 64, 36), spl2 = loopNoise(525, 120, 70), chip = loopNoise(527, 40, 160), brkOn = loopNoise(529, 10, 22), stag = loopNoise(531, 7, 3), brkJ = loopNoise(533, 24, 12);
  return (u, v) => {
    const ln = lean(u * 2, v * 3) - 0.5, gr = grain(u * 9, v * 30) - 0.5, ch = chip(u * 40, v * 160) - 0.5;
    // (the ropes lean: the cells read through a gentle sideways drift that changes up the trunk; gentle, as a fold in the
    // warp draws contour lines)
    const x = u + 0.035 * ln + 0.01 * gr, y = v + 0.004 * gr;
    const c = Rg(x, y + 0.8 / ROWS * (stag(x * 7, v * 3) - 0.5)), w = wid(x * 6, y * 18) - 0.5;          // (each column of ridges slid its own way: the joins at scattered heights)
    // the furrow: a V down to the cell border; its width (the slope's reach) its own here and there; stretches of it
    // shallow, where the ridges either side run together
    const reach = 0.85 + 0.3 * w + 0.2 * (c.id - 0.5), sh = smooth(0.12, 0.32, shal(x * 7, y * 16) - 0.5);
    const e = c.edge + 0.03 * ch, s = smooth(0, reach, e), slope = Math.pow(s, 1.1);          // (0 at the furrow's floor, 1 on the ridge: a straight-sided V, its dark floor wide enough to still read as a dark line at
    // 4.5 m once the picture is filtered down)
    const depth = 1 - 0.75 * sh;          // (a shallow stretch: the furrow only a dip)
    // a shallower split down a broad ridge, now and then (a rope about to divide)
    const sp = Sp(x, y), split = (1 - smooth(0.0, 0.3, sp.edge + 0.05 * ch)) * smooth(0.1, 0.3, wid(x * 6 + 3.1, y * 18) - 0.5) * s;
    // the ridge tops cracked across at uneven places: a short dark break with one side a little higher
    const per = 1 / Math.round(1 / (0.04 + 0.05 * c.id)), yy = (y + c.id * 0.37 + 0.003 * (brkJ(x * 24, y * 12) - 0.5)) / per, seg = Math.floor(yy), fy = yy - seg, dy = Math.min(fy, 1 - fy) * per;
    const on = smooth(0.05, 0.2, brkOn(x * 10, seg * per * 22) - 0.5) * smooth(0.12, 0.4, s), across = (1 - smooth(0.002, 0.008, dy + 0.002 * ch)) * on;
    const step = (c.id * 7.3 + seg * 0.618) % 1 - 0.5;
    // long corky splinters along the grain on the ridge tops (narrow, tall noise: no round pebbles)
    const sl = 0.6 * (spl(x * 64, y * 36) - 0.5) + 0.4 * (spl2(x * 120, y * 70) - 0.5), splinter = smooth(0.12, 0.3, sl), groove = 1 - smooth(-0.3, -0.12, sl);
    const R = slope * depth + (1 - depth);          // (how high the bark stands here, 0 at a furrow's floor)
    let h = 0.03 + 0.58 * R - 0.14 * split + s * (0.14 * splinter - 0.16 * groove + 0.08 * step * on - 0.3 * across) + 0.05 * ch;          // (round 2: the ridge tops rough with splinters and chips, not smooth)
    const tn = tone(x * 3, y * 8) - 0.5, tn2 = tone2(x * 7, y * 20) - 0.5, wm = smooth(0.05, 0.3, warmP(x * 4, y * 12) - 0.5);
    let lum = 0.05 + 0.55 * R + s * (0.12 * splinter - 0.16 * groove - 0.26 * across - 0.1 * split + 0.16 * tn + 0.08 * tn2) - 0.08 * wm * s + 0.03 * ch;
    let g = 0.2 + 0.55 * R + 0.3 * tn * s + 0.15 * tn2 - 0.35 * wm - 0.1 * split - 0.1 * across;          // (warm brown patches: toward the bark's darker, warmer colour)
    return [lum, clamp01(g), clamp01(h)];
  };
}
const FINE_PAINTERS = { oak: oakFine, beech: beechFine, ponderosa: ponderosaFine, cottonwood: cottonwoodFine };
// (each fine strip's light and colour mix moved to the shared strip's own averages, measured: FINE_CAL [light added, mix times, mix added])
const FINE_CAL = { oak: [0.0079, 1.0, 0.159], beech: [0.0098, 0.9595], ponderosa: [0.1706, 1, 0.1302], cottonwood: [0.2410, 1, 0.2781] };
// (FLORA BARK 3: the bark is now laid as long as it is wide all the way up a stem (grow.js barkLay), so a fine strip is
// painted once up its length; until then a trunk was drawn about twice as tall as wide and the strip painted twice over)
const FINE_UP = 1;
// the cavity of a fine strip, as bakeDepth's at twice the pixels (so the same distances on the bark)
function fineDepth(rgba, heights, W, H, x0, SW, gain) {
  const P = Math.round(SW * BARK_USE), cav = new Float32Array(SW * H), steps = [[2, 0.35, 5], [6, 0.35, 4], [14, 0.3, 3], [26, 0.25, 2]];
  const hx = (x, y) => { if (x < 0) x += P; else if (x >= SW) x -= P; return heights[((y + H) % H) * W + x0 + x]; };
  let sum = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) {
    const hh = heights[y * W + x0 + x]; let c = 0;
    for (const [d, w, g] of steps) { const near = (hx(x - d, y) + hx(x + d, y) + hx(x, y - d) + hx(x, y + d)) * 0.25; c += w * clamp01((near - hh) * g); }
    cav[y * SW + x] = c; sum += c;
  }
  let shift = sum / (SW * H);
  for (let pass = 0; pass < 6; pass++) { let t = 0; for (let j = 0; j < SW * H; j++) t += clamp01(0.5 - (cav[j] - shift) * gain); shift += (0.5 - t / (SW * H)) / gain; }
  let os = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) { const i = y * W + x0 + x, o = i * 4, a = clamp01(0.5 - (cav[y * SW + x] - shift) * gain); rgba[o + 2] = c8(heights[i]); rgba[o + 3] = c8(a); os += a; }
  return os / (SW * H);
}
// the fine strips' sheet (no canvas: plain numbers) -> { rgba, width, height, slots, stats }; only: paint just those slots
// (the rest left as they are in 'into', a sheet painted before, or empty), so a kind's strip is only painted once it is shown
export function paintBarkFine(style = 'real', { names = BARK_FINE.slots, only = null, into = null } = {}) {
  const SW = BARK_FINE.strip, H = BARK_FINE.h, W = SW * names.length, rgba = into || new Uint8Array(W * H * 4), heights = new Float32Array(W * H), low = style === 'low', stats = [];
  names.forEach((name, si) => {
    if (only && !only.includes(si)) return;
    const f = FINE_PAINTERS[name](), [dl, km, dg = 0] = FINE_CAL[name] || [0, 1]; let ls = 0, gs = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < SW; x++) {
      let u = ((x + 0.5) / SW - BARK_IN) / BARK_USE; u -= Math.floor(u);
      let vv = (y + 0.5) / H * FINE_UP; vv -= Math.floor(vv);
      let [lum, gr, h] = f(u, vv); lum += dl; gr = Math.min(1, gr * km + dg);
      const i = y * W + si * SW + x, o = i * 4;
      rgba[o] = c8(low ? 0.25 + Math.round(lum * 4) / 4 * 0.75 : lum); rgba[o + 1] = c8(gr); heights[i] = h; ls += rgba[o]; gs += rgba[o + 1];
    }
    const open = fineDepth(rgba, heights, W, H, si * SW, SW, 1.6 * (OPEN_GAIN[name] ?? 1));
    stats.push({ name, lum: ls / (SW * H * 255), green: gs / (SW * H * 255), open });
  });
  return { rgba, width: W, height: H, slots: names.length, stats };
}
