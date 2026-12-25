// DRAWING THE MAP from above: the land's picture (one pixel a cell, stretched), the night's shade, and every animal
// DRAWN FROM ITS OWN GENES: its size, the length of its neck, legs, tail and head, its skin colour and stripes. So a
// group that has drifted long-necked and pale looks it on the map. A species' record only says how many legs it walks
// on, how wide its body is, and what it wears (frill and horns, plates, a club, a crest, a sail, wings).
// The view: `cam.x, cam.y` is the map point at the middle of the screen, `cam.s` how many screen pixels a map unit is.
// THE REAL-TIME LAB: a map unit is a metre. Each animal is drawn moving smoothly between its steps: the engine sends where it
// stood when its step began and its speed, and the page moves it along by the run's time since, at any frame rate. With
// "True size" on, every animal is drawn at its real length however far out you zoom (no enlarging), and a 1 km bar shows the scale.
import { SPECIES } from './species.js?v=35';
import { STRIDE } from './animals.js?v=35';
import { PALETTE } from './charts.js?v=34';
import { makeDrawClock, makeTracks } from './drawclock.js?v=34';

const skinCache = new Map();
// (skin colour from the three colour genes; `shade` darker or lighter for legs, stripes and the things it wears)
export function skin(h, l, sat, shade = 0) {
  const hq = Math.round(Math.max(0, Math.min(1, h)) * 60), lq = Math.round(Math.max(0, Math.min(1, l)) * 12), sq = Math.round(Math.max(0, Math.min(1, sat)) * 5), key = ((hq * 13 + lq) * 6 + sq) * 5 + (shade + 2);
  let c = skinCache.get(key);
  if (!c) { c = 'hsl(' + Math.round(hq * 5) + ',' + Math.round(14 + sq * 12) + '%,' + Math.round(Math.max(6, Math.min(92, 22 + lq * 4.2 + shade * 13))) + '%)'; skinCache.set(key, c); }
  return c;
}
const TICK = 0.5;
const DOING_INK = ['#9d8f83', '#9d8f83', '#0aac23', '#338ced', '#338ced', '#9887ef', '#d28e05', '#e76624', '#eb6263', '#eb6263', '#e24d8b', '#e24d8b', '#00a888', '#00a888', '#00a888', '#0aac23', '#338ced', '#0aac23', '#eb6263', '#338ced', '#e8a33d', '#eb6263', '#f2d16b'];

// ---- one animal in full, in its own frame: x forward, the whole animal `px` screen pixels long ----
// (round fourteen: the real species inside a kind, in "species" colours: the first in the kind's colour, the others lighter, darker,
// lighter still, so a mixed herd shows its families apart. A '#rrggbb' colour in, a colour out)
const SHADES = [0, 0.45, -0.4, 0.75], shadeMemo = new Map();
export function formShade(col, f) {
  if (!f || typeof col !== 'string' || col[0] !== '#' || col.length !== 7) return col;
  const key = col + f; let v = shadeMemo.get(key); if (v) return v;
  const t = SHADES[f & 3], ch = (i) => { const x = parseInt(col.slice(i, i + 2), 16), y = t > 0 ? x + (255 - x) * t : x * (1 + t); return Math.round(y).toString(16).padStart(2, '0'); };
  v = '#' + ch(1) + ch(3) + ch(5); shadeMemo.set(key, v); return v;
}
export function drawBody(ctx, px, sp, neckG, legsG, tailG, headG, bulk, pattern, col, dark, lite, phase, young) {
  const sh = sp.shape, t = 0.35 + 1.0 * tailG, n = 0.05 + 1.0 * Math.pow(neckG, 1.5), hd = (0.2 + 0.4 * headG) * (young ? 1.2 : 1), total = 1 + t + n + hd * 0.8, u = px / total;
  const x0 = -total / 2, bx = x0 + t + 0.5, front = bx + 0.5, bw = sh.body * (1.0 + 0.5 * bulk), hx = front + n + hd * 0.32, legLen = (sh.legs === 4 ? 0.12 : 0.2) + 0.32 * legsG;
  ctx.scale(u, u); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // legs, under the body, swinging as it walks (two-legged animals have small arms too)
  ctx.strokeStyle = dark; ctx.lineWidth = 0.11 + 0.06 * bulk; ctx.beginPath();
  const sw = Math.sin(phase) * 0.16;
  const leg = (lx, side, s, len) => { ctx.moveTo(lx, side * bw * 0.6); ctx.lineTo(lx + s, side * (bw + len)); ctx.lineTo(lx + s + 0.08, side * (bw + len)); };
  if (sh.wings) { /* wings are drawn over the body */ }
  else if (sh.legs === 4) { leg(bx + 0.28, 1, sw, legLen); leg(bx + 0.28, -1, -sw, legLen); leg(bx - 0.28, 1, -sw, legLen); leg(bx - 0.28, -1, sw, legLen); }
  else { leg(bx - 0.06, 1, sw, legLen); leg(bx - 0.06, -1, -sw, legLen); leg(bx + 0.34, 1, -sw * 0.5, 0.05); leg(bx + 0.34, -1, sw * 0.5, 0.05); }
  ctx.stroke();
  // tail and neck
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(bx - 0.28, bw * 0.6); ctx.quadraticCurveTo(bx - 0.62, bw * 0.16, x0, 0); ctx.quadraticCurveTo(bx - 0.62, -bw * 0.16, bx - 0.28, -bw * 0.6); ctx.closePath();
  ctx.moveTo(front - 0.16, bw * 0.42); ctx.lineTo(front + n, hd * 0.2); ctx.lineTo(front + n, -hd * 0.2); ctx.lineTo(front - 0.16, -bw * 0.42); ctx.closePath();
  ctx.fill();
  if (sh.feathers) { ctx.strokeStyle = lite; ctx.lineWidth = 0.05; ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(x0 + 0.25, 0); ctx.lineTo(x0 - 0.02, k * 0.14); } ctx.stroke(); }
  if (sh.wings) { ctx.fillStyle = lite; ctx.beginPath(); const fl = 0.75 + 0.2 * Math.sin(phase * 2); for (const s of [1, -1]) { ctx.moveTo(bx + 0.3, s * bw * 0.5); ctx.lineTo(bx + 0.1, s * 1.5 * fl); ctx.lineTo(bx - 0.35, s * bw * 0.5); ctx.closePath(); } ctx.fill(); }
  if (sh.frill) { ctx.fillStyle = lite; ctx.beginPath(); ctx.ellipse(hx - hd * 0.42, 0, hd * 0.3, hd * 0.78, 0, 0, 6.283); ctx.fill(); }
  // the body, its stripes and what it carries on its back
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(bx, 0, 0.5, bw, 0, 0, 6.283); ctx.fill();
  if (pattern > 0.12) {
    ctx.strokeStyle = dark; ctx.globalAlpha = Math.min(0.9, pattern * 1.1); ctx.lineWidth = 0.06; ctx.beginPath();
    for (let k = -2; k <= 2; k++) { const sx = bx + k * 0.17, hw = bw * Math.sqrt(Math.max(0, 1 - (k * 0.17 / 0.5) ** 2)) * 0.88; ctx.moveTo(sx, -hw); ctx.lineTo(sx - 0.05, hw); }
    for (let k = 1; k <= 3; k++) { const sx = bx - 0.42 - k * t * 0.2, hw = bw * 0.36 * (1 - k * 0.26); ctx.moveTo(sx, -hw); ctx.lineTo(sx, hw); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  // (a darker line along the spine gives the back its shape)
  ctx.strokeStyle = dark; ctx.globalAlpha = 0.3; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(x0 + t * 0.4, 0); ctx.lineTo(front + n * 0.9, 0); ctx.stroke(); ctx.globalAlpha = 1;
  if (sh.plates) { ctx.fillStyle = lite; ctx.beginPath(); for (let k = -2; k <= 3; k++) { const sx = bx + k * 0.19, r = 0.1 - Math.abs(k - 0.5) * 0.015; ctx.moveTo(sx + r, 0); ctx.lineTo(sx, r * 1.5); ctx.lineTo(sx - r, 0); ctx.lineTo(sx, -r * 1.5); ctx.closePath(); } ctx.fill(); }
  if (sh.sail) { ctx.fillStyle = lite; ctx.beginPath(); ctx.ellipse(bx, 0, 0.46, bw * 0.22, 0, 0, 6.283); ctx.fill(); }
  if (sh.studs) { ctx.fillStyle = dark; ctx.beginPath(); for (let k = -2; k <= 2; k++) for (const s of [0.5, -0.5]) { ctx.moveTo(bx + k * 0.18 + 0.04, s * bw); ctx.arc(bx + k * 0.18, s * bw, 0.04, 0, 6.283); } ctx.fill(); }
  if (sh.club) { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x0 + 0.02, 0, 0.13, 0, 6.283); ctx.fill(); }
  if (sh.spikes) { ctx.strokeStyle = lite; ctx.lineWidth = 0.05; ctx.beginPath(); for (const s of [1, -1]) { ctx.moveTo(x0 + 0.1, 0); ctx.lineTo(x0 - 0.02, s * 0.2); ctx.moveTo(x0 + 0.22, 0); ctx.lineTo(x0 + 0.12, s * 0.22); } ctx.stroke(); }
  // the head and what it wears
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(hx, 0, hd * 0.5, hd * 0.33, 0, 0, 6.283); ctx.fill();
  if (sh.horns) { ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 0.05; ctx.beginPath(); for (const s of [1, -1]) { ctx.moveTo(hx - hd * 0.05, s * hd * 0.22); ctx.lineTo(hx + hd * 0.62, s * hd * 0.3); } ctx.moveTo(hx + hd * 0.4, 0); ctx.lineTo(hx + hd * 0.7, 0); ctx.stroke(); }
  if (sh.crest) { ctx.strokeStyle = lite; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(hx + hd * 0.2, 0); ctx.lineTo(hx - hd * 0.75, 0); ctx.stroke(); }
  if (sh.dome) { ctx.fillStyle = lite; ctx.beginPath(); ctx.arc(hx - hd * 0.05, 0, hd * 0.22, 0, 6.283); ctx.fill(); }
  // eyes
  ctx.fillStyle = '#16100c'; ctx.beginPath(); ctx.arc(hx + hd * 0.12, hd * 0.2, hd * 0.06, 0, 6.283); ctx.arc(hx + hd * 0.12, -hd * 0.2, hd * 0.06, 0, 6.283); ctx.fill();
}

export function makeView(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const land = document.createElement('canvas'), lctx = land.getContext('2d');
  const cam = { x: 0, y: 0, s: 1 };
  let world = null, dpr = 1, vw = 0, vh = 0;
  // (a speckle of tufts and stones laid over the land close up, fixed to the map so the ground is seen to move)
  const tex = document.createElement('canvas'); tex.width = tex.height = 256;
  { const t = tex.getContext('2d'); let r = 7; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < 900; i++) { const dark = rnd() < 0.6; t.fillStyle = dark ? 'rgba(20,40,10,' + (0.25 + rnd() * 0.5) + ')' : 'rgba(235,230,190,' + (0.2 + rnd() * 0.4) + ')'; const x = rnd() * 256, y = rnd() * 256, w = 0.6 + rnd() * 1.8; t.beginPath(); t.ellipse(x, y, w, w * (0.5 + rnd()), rnd() * 3, 0, 6.283); t.fill(); } }
  const speckle = ctx.createPattern(tex, 'repeat');
  const V = {
    cam, ctx, topPad: 44, colourBy: 'skin', lineStyle: (lin) => PALETTE[lin % 8], drawn: 0, picked: -1, mapKm: 0, trueSize: false,
    get world() { return world; }, get size() { return [vw, vh]; },
    setWorld(w) { world = w; land.width = w.W; land.height = w.H; V.fit(); },
    setLand(img) { if (world) lctx.putImageData(new ImageData(img, world.W, world.H), 0, 0); },
    resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1); vw = innerWidth; vh = innerHeight;
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    },
    // (the whole map in view, clear of the strip along the top)
    fit() { if (!world) return; const top = V.topPad; cam.s = Math.min(vw / world.width, (vh - top) / world.height) * 0.985; cam.x = world.width / 2; cam.y = world.height / 2 - top / 2 / cam.s; },
    toMap: (px, py) => [cam.x + (px - vw / 2) / cam.s, cam.y + (py - vh / 2) / cam.s],
    toScreen: (x, y) => [(x - cam.x) * cam.s + vw / 2, (y - cam.y) * cam.s + vh / 2],
    zoomAt(px, py, k) {
      if (!world) return;
      const [mx, my] = V.toMap(px, py), min = Math.min(vw / world.width, vh / world.height) * 0.5;
      cam.s = Math.max(min, Math.min(14, cam.s * k)); cam.x = mx - (px - vw / 2) / cam.s; cam.y = my - (py - vh / 2) / cam.s; V.clamp();
    },
    pan(dx, dy) { cam.x -= dx / cam.s; cam.y -= dy / cam.s; V.clamp(); },
    clamp() { if (!world) return; cam.x = Math.max(0, Math.min(world.width, cam.x)); cam.y = Math.max(0, Math.min(world.height, cam.y)); },
    // (how long an animal `len` map units long is drawn: true to scale close up, never too small to see from afar)
    // (with True size on, its real length at this zoom whatever that is; else never too small to see from afar)
    pxFor(len) { const p = len * cam.s; if (V.trueSize) return p < 0.8 ? 0.8 : p; const min = 4.5 + 1.9 * Math.sqrt(len); return p < min ? min : p; },
    // (DINO SOUND 2: the run's time the animals are drawn at, from the drawing clock (drawclock.js): a little behind the newest
    // tick, so each animal glides along the stretch it is walking; it never goes back and a frame sent again changes nothing.
    // main.js tells it of each frame: clock.frame, tracks.take)
    clock: makeDrawClock(), tracks: makeTracks({ stride: STRIDE, tick: TICK }),
    simNow() { return V.clock.now(performance.now()); },
    // (where the animal at `o` is at tick `t`: along the stretch it walks then, kept a few frames back; read the answer at once)
    at(b, o, t) { return V.tracks.at(b, o, t); },
    // (the animal nearest a point on the screen, as its place in the engine's list, or -1)
    pick(st, px, py) {
      const b = st.buf; if (!b) return -1; const t = V.simNow(st); let best = -1, bd = 1e9;
      for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) {
        const [x, y] = V.at(b, o, t), sx = (x - cam.x) * cam.s + vw / 2, sy = (y - cam.y) * cam.s + vh / 2, d = Math.hypot(sx - px, sy - py) - V.pxFor(b[o + 5]) * 0.5;
        if (d < bd) { bd = d; best = i; }
      }
      return bd < 14 ? best : -1;
    },
    // (what lies on the ground: nests as a ring of pale eggs, carcasses as bones with what meat is left in red)
    ground(st) {
      const s = cam.s, N = st.nests, D = st.dead;
      if (N) for (let o = 0; o < N.length; o += 4) {
        if (N[o + 2] < 1) continue; const sx = (N[o] - cam.x) * s + vw / 2, sy = (N[o + 1] - cam.y) * s + vh / 2; if (sx < -20 || sy < -20 || sx > vw + 20 || sy > vh + 20) continue;
        const r = Math.max(2.2, 2.2 * s);
        ctx.fillStyle = 'rgba(70,52,34,0.8)'; ctx.beginPath(); ctx.arc(sx, sy, r * 1.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#efe6d2'; ctx.beginPath(); const n = Math.min(8, N[o + 2]); for (let k = 0; k < n; k++) { const a = k * 6.283 / n, ex = sx + Math.cos(a) * r * 0.75, ey = sy + Math.sin(a) * r * 0.75; ctx.moveTo(ex + r * 0.4, ey); ctx.arc(ex, ey, Math.max(0.7, r * 0.4), 0, 6.283); } ctx.fill();
      }
      if (D) for (let o = 0; o < D.length; o += 4) {
        const sx = (D[o] - cam.x) * s + vw / 2, sy = (D[o + 1] - cam.y) * s + vh / 2; if (sx < -30 || sy < -30 || sx > vw + 30 || sy > vh + 30) continue;
        // (round two, THE CARCASS IN STAGES: drawn whole, opened, half eaten, then bones, each stage held until the meat left falls
        // below the next, so it never shrinks faster than the bites a player sees (each bite counts the day's multiple))
        const len = 0.8 * Math.pow(D[o + 3] / 0.6, 1 / 3), px = Math.max(3, len * s) * 0.5, raw = Math.min(1, D[o + 2] / D[o + 3]), left = raw > 0.7 ? 1 : raw > 0.4 ? 0.6 : raw > 0.15 ? 0.3 : raw > 0.02 ? 0.12 : 0;
        if (px < 2.2 && left < 0.15) continue;
        ctx.strokeStyle = 'rgba(232,224,204,0.85)'; ctx.lineWidth = Math.max(1, px * 0.18); ctx.beginPath(); ctx.moveTo(sx - px, sy - px * 0.4); ctx.lineTo(sx + px, sy + px * 0.4); ctx.moveTo(sx - px * 0.5, sy + px * 0.5); ctx.lineTo(sx + px * 0.4, sy - px * 0.6); ctx.stroke();
        if (left > 0.1) { ctx.fillStyle = 'rgba(150,34,28,' + (0.35 + 0.5 * left).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(sx, sy, px * 0.8 * Math.sqrt(left), px * 0.5 * Math.sqrt(left), 0.4, 0, 6.283); ctx.fill(); }
      }
    },
    // (round two: the island's trees and boulders, close up only: a boulder a grey stone, a tree its crown's shade with its trunk
    // in the middle, the trunks that stop a big body drawn darker. Filed in 32 m squares so only those in view are looked at)
    obst: null, setObstacles(O) {
      if (!O) { V.obst = null; return; } const G = 32, gw = Math.ceil(world.width / G), cnt = new Int32Array(gw * gw + 1), at = (i) => Math.max(0, Math.min(gw - 1, (O.y[i] / G) | 0)) * gw + Math.max(0, Math.min(gw - 1, (O.x[i] / G) | 0));
      for (let i = 0; i < O.n; i++) cnt[at(i) + 1]++; for (let c = 0; c < gw * gw; c++) cnt[c + 1] += cnt[c];
      const list = new Int32Array(O.n), f = cnt.slice(0, gw * gw); for (let i = 0; i < O.n; i++) list[f[at(i)]++] = i; V.obst = { ...O, G, gw, start: cnt, list };
    },
    obstacles() {
      const O = V.obst, s = cam.s; if (!O || s < 0.9) return;
      const [x0, y0] = V.toMap(0, 0), [x1, y1] = V.toMap(vw, vh), i0 = Math.max(0, Math.floor(x0 / O.G) - 1), i1 = Math.min(O.gw - 1, Math.floor(x1 / O.G) + 1), j0 = Math.max(0, Math.floor(y0 / O.G) - 1), j1 = Math.min(O.gw - 1, Math.floor(y1 / O.G) + 1);
      const fade = Math.min(1, (s - 0.9) / 0.8);
      ctx.globalAlpha = 0.28 * fade; ctx.fillStyle = '#1d3a1a'; ctx.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if (O.kind[o] !== 0) continue; const cr = Math.max(0.6, O.tall[o] * 0.22) * s, sx = (O.x[o] - cam.x) * s + vw / 2, sy = (O.y[o] - cam.y) * s + vh / 2; ctx.moveTo(sx + cr, sy); ctx.arc(sx, sy, cr, 0, 6.283); } }
      ctx.fill(); ctx.globalAlpha = fade;
      ctx.fillStyle = '#3b2a1c'; ctx.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if (O.kind[o] !== 0) continue; const r = Math.max(0.8, O.r[o] * s), sx = (O.x[o] - cam.x) * s + vw / 2, sy = (O.y[o] - cam.y) * s + vh / 2; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, 6.283); } }
      ctx.fill();
      ctx.fillStyle = '#8d877d'; ctx.strokeStyle = 'rgba(40,36,30,0.7)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if (O.kind[o] !== 1) continue; const r = Math.max(1, O.r[o] * s), sx = (O.x[o] - cam.x) * s + vw / 2, sy = (O.y[o] - cam.y) * s + vh / 2; ctx.moveTo(sx + r, sy); ctx.ellipse(sx, sy, r, r * 0.86, (o % 7) * 0.4, 0, 6.283); } }
      ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    },
    animals(st) {
      const b = st.buf; if (!b) return; const s = cam.s, t = V.simNow(st), mode = V.colourBy, crowd = V.drawn > 3500; let drawn = 0;
      for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) {
        const [x, y] = V.at(b, o, t), sx = (x - cam.x) * s + vw / 2, sy = (y - cam.y) * s + vh / 2;
        const px = V.pxFor(b[o + 5]);
        if (sx < -px || sy < -px || sx > vw + px || sy > vh + px) continue;
        drawn++;
        const sp = SPECIES[b[o + 6]], marks = b[o + 20], h = b[o + 4];
        let col, dark, lite;
        if (mode === 'skin' || mode === 'scent') { col = skin(b[o + 8], b[o + 9], b[o + 10]); dark = skin(b[o + 8], b[o + 9], b[o + 10], -1); lite = skin(b[o + 8] + 0.06, b[o + 9], b[o + 10] + 0.3, 1); }
        else {
          col = mode === 'species' ? formShade(V.lineStyle(b[o + 7]), b[o + 24] | 0) : mode === 'doing' ? DOING_INK[b[o + 16]] : mode === 'hunger' ? 'hsl(' + Math.round(120 - 120 * Math.min(1, b[o + 21] * 1.25)) + ',70%,50%)' : 'hsl(' + Math.round(120 * b[o + 19]) + ',70%,48%)';
          dark = 'rgba(20,12,8,0.75)'; lite = col;
        }
        if (px < 3) {
          // (True size from far out: a dot as long as the animal, still in its colour)
          ctx.fillStyle = col; ctx.fillRect(sx - 0.7, sy - 0.7, Math.max(1.4, px), Math.max(1.4, px * 0.5));
        } else if (px < 16 && crowd) {
          // a packed map from afar: just a body in its colour, so tens of thousands still draw
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(sx, sy, px * 0.4, Math.max(1.3, px * 0.5 * sp.shape.body), h, 0, 6.283); ctx.fill();
        } else if (px < 16) {
          // from afar: a body, a head and a tail, enough to tell kinds and colours apart
          const c = Math.cos(h), sn = Math.sin(h), bw = sp.shape.body * (0.85 + 0.5 * b[o + 18]), hd = 0.14 + 0.1 * b[o + 15], nk = 0.26 + 0.2 * b[o + 12];
          const tx = sx - c * px * 0.5, ty = sy - sn * px * 0.5, nx = sx + c * px * nk, ny = sy + sn * px * nk, bx = sx - c * px * 0.06, by = sy - sn * px * 0.06, rb = Math.max(1.7, px * 0.5 * bw), rh = Math.max(1.1, px * hd);
          // (a dark rim first, then the skin over it, so it reads against grass and water alike)
          ctx.strokeStyle = 'rgba(16,10,6,0.6)'; ctx.lineWidth = Math.max(1.2, px * 0.14) + 1.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(nx, ny); ctx.stroke();
          ctx.fillStyle = 'rgba(16,10,6,0.6)'; ctx.beginPath(); ctx.ellipse(bx, by, px * 0.3 + 0.7, rb + 0.7, h, 0, 6.283); ctx.moveTo(nx + rh + 0.6, ny); ctx.arc(nx, ny, rh + 0.6, 0, 6.283); ctx.fill();
          ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, px * 0.14); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(nx, ny); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(bx, by, px * 0.3, rb, h, 0, 6.283); ctx.moveTo(nx + rh, ny); ctx.arc(nx, ny, rh, 0, 6.283); ctx.fill();
        } else {
          const c = Math.cos(h) * dpr, sn = Math.sin(h) * dpr, moving = Math.abs(b[o + 2]) + Math.abs(b[o + 3]) > 0.05;
          ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(sx + px * 0.04, sy + px * 0.06, px * 0.26, px * 0.17 * sp.shape.body / 0.3, h, 0, 6.283); ctx.fill();
          ctx.setTransform(c, sn, -sn, c, sx * dpr, sy * dpr);
          // (its legs swing a stride for each few metres it goes, by its length)
          drawBody(ctx, px, sp, b[o + 12], b[o + 13], b[o + 14], b[o + 15], b[o + 18], mode === 'skin' || mode === 'scent' ? b[o + 11] : 0, col, dark, lite, moving ? (Math.abs(x) + Math.abs(y)) * 6.283 / Math.max(0.5, b[o + 5] * 0.35) : 0, marks & 1);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        if (marks & 6 && px > 5) { ctx.fillStyle = marks & 4 ? '#b8e04a' : '#ff5a4d'; ctx.beginPath(); ctx.arc(sx, sy - px * 0.5 - 3, 2, 0, 6.283); ctx.fill(); }
        if (i === V.picked) { ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, px * 0.62 + 5, 0, 6.283); ctx.stroke(); }
      }
      V.drawn = drawn;
    },
    draw(st) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#14100d'; ctx.fillRect(0, 0, vw, vh);
      if (!world) return;
      const [x0, y0] = V.toScreen(0, 0), w = world.width * cam.s, h = world.height * cam.s;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(land, x0, y0, w, h);
      if (cam.s > 1.2 && speckle.setTransform) {
        const k = 0.5 * dpr * cam.s / 2.5; speckle.setTransform(new DOMMatrix([k / dpr, 0, 0, k / dpr, x0, y0]));
        ctx.globalAlpha = Math.min(0.5, (cam.s - 1.2) * 0.22); ctx.fillStyle = speckle; ctx.fillRect(Math.max(0, x0), Math.max(0, y0), Math.min(vw, x0 + w) - Math.max(0, x0), Math.min(vh, y0 + h) - Math.max(0, y0)); ctx.globalAlpha = 1;
      }
      if (st.layers) for (const f of st.layers) f(ctx, V, st);
      V.obstacles(); V.ground(st); V.animals(st);
      // the night: a blue shade, lighter the faster the clock runs so fast-forward doesn't flicker
      const dark = (1 - st.light) * (st.speed === 0 ? 0 : st.speed <= 10 ? 0.36 : st.speed <= 60 ? 0.24 : 0.1);
      if (dark > 0.01) { ctx.fillStyle = 'rgba(8, 14, 44, ' + dark.toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h); }
      ctx.strokeStyle = 'rgba(224, 144, 94, 0.35)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x0) - 0.5, Math.round(y0) - 0.5, Math.round(w) + 1, Math.round(h) + 1);
      if (st.over) for (const f of st.over) f(ctx, V, st);
      V.scaleBar();
    },
  };
  // (THE SCALE: a bar of 1 km, or of 100 or 10 m close up, bottom left above the hint line)
  V.scaleBar = () => {
    let m = 1000; while (m * cam.s > Math.min(420, vw * 0.45) && m > 1) m /= 10;
    // (bottom right, above the hint line, clear of the windows that open down the left)
    const px = m * cam.s, x = vw - px - 84, y = vh - 52;
    ctx.fillStyle = 'rgba(20,14,10,0.55)'; ctx.fillRect(x - 6, y - 16, px + 12 + 60, 26);
    ctx.strokeStyle = '#f2e6cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + px, y); ctx.lineTo(x + px, y - 5); ctx.stroke();
    ctx.fillStyle = '#f2e6cf'; ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText(m >= 1000 ? (m / 1000) + ' km' : m + ' m', x + px + 8, y - 3);
  };
  V.resize();
  return V;
}
