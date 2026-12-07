// THE PICTURES, painted in code when the page opens (no picture files): the wood and iron sheet (atlas.js lays it out:
// Mathwood's windmill boards from wood.js, end grain, iron, rope, bark, laid stone) and the water sheet (a falling sheet,
// foam, ripples, drips; brightness in red, solidness in green, so the browser keeps both exactly).
import { boardTexture, rng } from './wood.js';
import { SIZE, BOARDS, BOARD_TINTS, ENDS, IRON, ROPE, BARK, STONE } from './atlas.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function paintAtlas(seed = 1) {
  const cv = canvas(SIZE, SIZE), g = cv.getContext('2d');
  g.fillStyle = '#6b5440'; g.fillRect(0, 0, SIZE, SIZE);
  // boards: the windmill's own grain; the rough ones split and darker at the edges
  BOARDS.forEach((sl, i) => {
    const [x, y, w, h] = sl.px, img = boardTexture(seed * 31 + i * 7 + 3, BOARD_TINTS[i]).image;
    g.drawImage(img, x, y, w, h);
    const r = rng(seed * 101 + i);
    // the board's arrises a shade darker, so boards side by side read apart
    const edge = g.createLinearGradient(0, y, 0, y + h);
    edge.addColorStop(0, 'rgba(40,24,12,0.35)'); edge.addColorStop(0.09, 'rgba(40,24,12,0)'); edge.addColorStop(0.91, 'rgba(40,24,12,0)'); edge.addColorStop(1, 'rgba(40,24,12,0.35)');
    g.fillStyle = edge; g.fillRect(x, y, w, h);
    if (i >= 12) {
      // split planks: long shallow checks along the grain, a rougher face
      for (let k = 0; k < 5; k++) {
        const y0 = y + 6 + r() * (h - 12), x0 = x + r() * w * 0.5, L = 80 + r() * 260;
        g.strokeStyle = `rgba(30,20,12,${0.35 + r() * 0.3})`; g.lineWidth = 0.8 + r() * 1.2; g.beginPath(); g.moveTo(x0, y0);
        for (let s = 0; s < L; s += 12) g.lineTo(x0 + s, y0 + Math.sin(s * 0.03 + k) * 2.5);
        g.stroke();
      }
    } else if (i >= 8) {
      // hewn timbers: faint broad adze facets across the grain
      for (let s = x; s < x + w; s += 18 + r() * 22) { g.fillStyle = `rgba(${r() < 0.5 ? '255,230,200' : '40,25,12'},${0.04 + r() * 0.05})`; g.fillRect(s, y, 10 + r() * 14, h); }
    }
  });
  // end grain: rings round a pith a little off the middle, a check or two, darker than the faces
  ENDS.forEach((sl, i) => {
    const [x, y, w, h] = sl.px, r = rng(seed * 57 + i * 13 + 1), cx = x + w / 2 + (r() - 0.5) * 18, cy = y + h / 2 + (r() - 0.5) * 18;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = `rgb(${132 + i * 6},${94 + i * 4},${60 + i * 3})`; g.fillRect(x, y, w, h);
    for (let rad = 2; rad < w; rad += 2.5 + r() * 3.5) {
      g.strokeStyle = `rgba(70,42,20,${0.18 + r() * 0.25})`; g.lineWidth = 0.7 + r() * 1.2; g.beginPath();
      g.ellipse(cx, cy, rad * (1 + (r() - 0.5) * 0.05), rad * (0.95 + (r() - 0.5) * 0.05), 0, 0, Math.PI * 2); g.stroke();
    }
    for (let k = 0; k < 2 + (r() * 2 | 0); k++) {
      const a = r() * Math.PI * 2, L = 20 + r() * 40;
      g.strokeStyle = 'rgba(28,16,8,0.75)'; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L); g.stroke();
    }
    g.restore();
  });
  // iron: dark, pitted, rust coming through
  speckle(g, IRON.px, [56, 52, 48], 22, seed * 3 + 1);
  { const [x, y, w, h] = IRON.px, r = rng(seed * 9 + 2); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${105 + r() * 30 | 0},${55 + r() * 15 | 0},${28},${0.15 + r() * 0.3})`; g.beginPath(); g.arc(x + r() * w, y + r() * h, 2 + r() * 9, 0, 7); g.fill(); } }
  // rope: strands twisting along it
  { const [x, y, w, h] = ROPE.px; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgb(150,128,92)'; g.fillRect(x, y, w, h);
    for (let k = -h; k < w + h; k += 14) { g.strokeStyle = 'rgba(70,52,30,0.65)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + h * 0.8, y + h); g.stroke(); g.strokeStyle = 'rgba(210,190,150,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + k + 6, y); g.lineTo(x + k + 6 + h * 0.8, y + h); g.stroke(); }
    g.restore(); speckle(g, ROPE.px, null, 14, seed * 5 + 3); }
  // bark: furrows along the pole, grey lichen here and there
  { const [x, y, w, h] = BARK.px, r = rng(seed * 11 + 5); g.fillStyle = 'rgb(84,68,52)'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 70; k++) { const y0 = y + r() * h; g.strokeStyle = r() < 0.6 ? `rgba(35,26,18,${0.3 + r() * 0.4})` : `rgba(150,132,110,${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y0); for (let s = 0; s <= w; s += 16) g.lineTo(x + s, y0 + Math.sin(s * 0.05 + k) * 3 + (r() - 0.5) * 2); g.stroke(); }
    for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(${140 + r() * 30 | 0},${146 + r() * 30 | 0},${120},${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 3 + r() * 8, 2 + r() * 4, 0, 0, 7); g.fill(); }
    speckle(g, BARK.px, null, 16, seed * 13 + 7); }
  // laid stone: courses of squared blocks, mortar between, each block its own shade
  { const [x, y, w, h] = STONE.px, r = rng(seed * 17 + 9); g.fillStyle = 'rgb(96,90,80)'; g.fillRect(x, y, w, h);
    const rows = []; let yy = 0; while (yy < h - 30) { const ch = 46 + r() * 26; rows.push([yy, Math.min(ch, h - yy)]); yy += ch; } rows[rows.length - 1][1] = h - rows[rows.length - 1][0];
    for (const [ry, rh] of rows) {
      let xx = -r() * 60;
      while (xx < w) {
        const bw = 80 + r() * 100, v = 0.82 + r() * 0.3, tone = [138 * v, 130 * v, 116 * v * (0.95 + r() * 0.1)];
        g.fillStyle = `rgb(${tone[0] | 0},${tone[1] | 0},${tone[2] | 0})`; g.fillRect(x + Math.max(0, xx) + 2, y + ry + 2, Math.min(bw, w - xx) - 4 + Math.min(0, xx), rh - 4);
        g.fillStyle = 'rgba(255,250,235,0.08)'; g.fillRect(x + Math.max(0, xx) + 2, y + ry + 2, Math.min(bw, w - xx) - 4 + Math.min(0, xx), 3);
        g.fillStyle = 'rgba(30,26,20,0.18)'; g.fillRect(x + Math.max(0, xx) + 2, y + ry + rh - 6, Math.min(bw, w - xx) - 4 + Math.min(0, xx), 4);
        xx += bw;
      }
    }
    speckle(g, STONE.px, null, 26, seed * 19 + 4); }
  return cv;
}
function speckle(g, [x, y, w, h], base, amt, seed) {
  if (base) { g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(x, y, w, h); }
  const img = g.getImageData(x, y, w, h), d = img.data, r = rng(seed);
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
  g.putImageData(img, x, y);
}

// ── the water sheet: four 256 x 256 pictures side by side, each repeating seamlessly ──
const hash = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// value noise repeating every px by py cells
function pnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (i, j) => hash(((i % px) + px) % px, ((j % py) + py) % py, s);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function paintWater() {
  const N = 256, cv = canvas(N * 4, N), g = cv.getContext('2d'), img = g.createImageData(N * 4, N), d = img.data;
  const put = (tile, x, y, b, a) => { const i = (y * N * 4 + tile * N + x) * 4; d[i] = Math.max(0, Math.min(255, b * 255)); d[i + 1] = Math.max(0, Math.min(255, a * 255)); d[i + 2] = 0; d[i + 3] = 255; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // 0 the falling sheet: fine streaks down its length
    { const n = 0.55 * pnoise(u * 28, v * 3, 28, 3, 1) + 0.3 * pnoise(u * 64, v * 6, 64, 6, 2) + 0.15 * pnoise(u * 9, v * 2, 9, 2, 3);
      put(0, x, y, 0.35 + 0.65 * Math.pow(n, 2.2), 0.42 + 0.58 * n); }
    // 1 foam: lumps and lacing
    { const n = 0.55 * pnoise(u * 7, v * 7, 7, 7, 4) + 0.3 * pnoise(u * 19, v * 19, 19, 19, 5) + 0.15 * pnoise(u * 47, v * 47, 47, 47, 6);
      put(1, x, y, 0.82 + 0.18 * n, sm(0.4, 0.68, n)); }
    // 2 ripples: light streaks along the flow (u), glints
    { const n = 0.6 * pnoise(u * 3, v * 14, 3, 14, 7) + 0.4 * pnoise(u * 7, v * 31, 7, 31, 8);
      const b = 0.06 + 0.3 * sm(0.55, 0.85, n) + 0.25 * sm(0.8, 0.9, n); put(2, x, y, b, 0.72 + 0.25 * b); }
    // 3 drips: a thin run down the middle of each quarter, broken into drops
    { const xq = (u * 4) % 1, col = Math.exp(-Math.pow((xq - 0.5) / 0.09, 2)), k = Math.floor(u * 4);
      const drop = sm(0.55, 0.7, pnoise(v * 9, k * 3.1, 9, 64, 9)); put(3, x, y, 0.9, col * (0.18 + 0.82 * drop)); }
  }
  g.putImageData(img, 0, 0);
  return cv;
}
