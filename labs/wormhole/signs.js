// The lab's own words painted over the station kit's two sheets of screens and stencils (this page only: the kit draws its
// sheets anew for every page). Import before anything is built: a sign finds its place on the sheet when its piece is made.
import { kitTextures } from '../../pi-nebula/kit/materials.js';
import { SCREENS, STENCILS, LETTERS, ROOM_SIGNS, LAB_NAME, TESTS, POSTERS, NOTICES } from './words.js?v=5';
import { PLAN } from './plan.js?v=5';

const F = (px, mono) => `${mono ? '' : 'bold '}${px}px ${mono ? '"DejaVu Sans Mono", monospace' : '"DejaVu Sans", Arial, sans-serif'}`, PALE = '#d8f1ff', BLUE = '#59c3ff', SOFT = '#9fd8ff';
function panel(g, x, y) {
  const gr = g.createLinearGradient(x, y, x, y + 256); gr.addColorStop(0, '#24627f'); gr.addColorStop(1, '#173f57'); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
  g.strokeStyle = 'rgba(120,200,255,0.14)'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 512; k += 32) { g.moveTo(x + k, y); g.lineTo(x + k, y + 256); } for (let k = 0; k < 256; k += 32) { g.moveTo(x, y + k); g.lineTo(x + 512, y + k); } g.stroke();
  g.strokeStyle = BLUE; g.lineWidth = 4; g.strokeRect(x + 8, y + 8, 496, 240);
}
const text = (g, s, x, y, px, col = PALE, mono = false, align = 'left') => { g.font = F(px, mono); g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); };
const T = kitTextures();
// the four screens: the countdown (the kit's sum), the field's bars, the list of checks, the field round the column's gap. clock: what the
// countdown says; held: it is not running; done: how much of the charge is done, 0 to 1 (charge.js)
export function paintScreens({ clock = SCREENS.math.clock, held = true, done = 0 } = {}, all = true) {
  const g = T.screen.map.image.getContext('2d'), up = (a, b) => a + (b - a) * done; g.save(); g.textBaseline = 'middle';
  panel(g, 0, 0); { const S = SCREENS.math; text(g, S.title, 28, 40, 30); text(g, S.foot, 484, 40, 24, SOFT, false, 'right'); text(g, clock, 256, 136, 96, '#ffffff', false, 'center'); for (let k = 0; k < 6; k++) { g.fillStyle = k < (held ? 4 : 4 + done * 2) ? BLUE : 'rgba(89,195,255,0.25)'; g.fillRect(28 + k * 76, 214, 60, 14); } }
  panel(g, 512, 0); { const S = SCREENS.status, full = { FIELD: 1, COILS: 1 }; text(g, S.title, 540, 40, 28); S.bars.forEach(([n, v0], k) => { const y = 82 + k * 42, v = up(v0, full[n] ?? v0); text(g, n, 540, y + 12, 20, SOFT); g.fillStyle = 'rgba(89,195,255,0.25)'; g.fillRect(660, y, 270, 24); g.fillStyle = v < 0.6 ? '#ffb347' : BLUE; g.fillRect(660, y, 270 * v, 24); text(g, Math.round(v * 100) + '%', 940, y + 12, 22, '#ffffff'); }); }
  panel(g, 0, 256); SCREENS.terminal.lines.forEach((s, k) => { const run = !held && s.includes(SCREENS.terminal.waits); text(g, run ? s.replace(SCREENS.terminal.waits, clock) : !held && s.includes(SCREENS.terminal.field) ? s.replace(SCREENS.terminal.field, Math.round(up(11, 19)) + ' T') : s, 26, 286 + k * 27, 20, k === 7 || run ? '#ffffff' : '#7fcfff', true); });
  if (all) { panel(g, 512, 256);
    const S = SCREENS.radar, cx = 730, cy = 392; text(g, S.title, 540, 290, 24); g.save(); g.beginPath(); g.rect(522, 266, 490, 236); g.clip(); g.lineWidth = 2;
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { g.strokeStyle = `rgba(89,195,255,${0.95 - k * 0.12})`; g.beginPath(); g.ellipse(cx + s * k * 17, cy, k * 17, k * 15 + 8, 0, 0, 7); g.stroke(); }
    g.fillStyle = '#c98a56'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.fillRect(cx - 18 - k * 5, cy + s * (30 + k * 16) - 5, 36 + k * 10, 10); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill(); g.restore();
    S.side.forEach((s, k) => text(g, s, 890, cy - 62 + k * 62, 16, k === 1 ? '#ffd35a' : SOFT));
  }
  g.restore(); T.screen.map.needsUpdate = true;
}
paintScreens();
{
  // the stencils: the kit's sheet drawn over on one twice as fine, each of this lab's words in its place there: whole letters
  // (the kit cuts a stencil's two thin bridges across its own; from a few metres those took half of every letter with them),
  // as large as their place allows
  const was = T.decal.map.image, rect = T.decal.rect, S = was.width * 2, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.imageSmoothingQuality = 'high'; g.drawImage(was, 0, 0, S, S);
  for (const [old, now] of STENCILS) {
    const r = rect['label:' + old], x = Math.round(r[0] * S), y = Math.round((1 - r[3]) * S), w = 512, h = 128;
    g.clearRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const L = LETTERS, set = (px) => { g.font = `bold ${px}px "DejaVu Sans", Verdana, Arial, sans-serif`; return g.measureText(now); }; let px = L.most, m = set(px);
    // (a long word: smaller letters, never squeezed thinner than L.thin of their own width)
    if (m.width * L.thin > w - L.edge) m = set(px = Math.floor(px * (w - L.edge) / (m.width * L.thin)));
    const thin = Math.min(1, (w - L.edge) / m.width), tall = set(px) && g.measureText('H').actualBoundingBoxAscent; g.translate(x + w / 2, y + h / 2 + tall / 2); g.scale(thin, 1); g.fillText(now, 0, 0); g.restore();
    rect['label:' + now] = r;
  }
  // (what is clear on the sheet is clear WHITE: the picture made smaller for a sign far off would else mix black into the letters' edges)
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(255, 255, 255, 0.005)'; g.fillRect(0, 0, S, S);
  pictures(g, rect, S);
  T.decal.map.image = c; T.decal.map.anisotropy = 16; T.decal.map.needsUpdate = true;
}
// how the letters are drawn, on a material for stencils: laid over what is behind them by how much of each pixel they cover, so
// that they stay whole however small they are seen (the kit draws a pixel or leaves it out: thin strokes went first)
export function smoothLetters(mat) { mat.transparent = true; mat.alphaTest = 0.02; mat.depthWrite = false; mat.needsUpdate = true; return mat; }

// THE HALLWAY'S PICTURES, on the part of the sheet where the kit has a ship cabin's print (cells 24 to 55: nothing in this lab uses
// them): a name plate for every room ('name:control'), the posters ('poster:rail'), the noticeboard ('notices'), the clock's
// face ('clock'). Each covers all of its place, so it is laid on a thing whole, tinted white
function pictures(g, rect, S) {
  g.globalCompositeOperation = 'source-over'; const top = S * 0.375, BOLD = '"DejaVu Sans", Verdana, Arial, sans-serif', INK = '#1b1d20', PAPER = '#d9d6cc';
  const place = (name, x, y, w, h, draw) => { y += top; rect[name] = [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; draw(w, h); g.restore(); };
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, round = (c, x, y, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, dot = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const stroke = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  // a line of capitals `cap` high (their own height, not the type's) at most, no wider than `wide`: squeezed to 0.78 of its width first, then smaller
  const line = (s, x, y, cap, wide, c) => { let px = cap / 0.729; g.font = `bold ${px}px ${BOLD}`; let w = g.measureText(s).width; if (w * 0.78 > wide) { px *= wide / (w * 0.78); g.font = `bold ${px}px ${BOLD}`; w = g.measureText(s).width; } g.save(); g.translate(x, y); g.scale(Math.min(1, wide / w), 1); g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
  // (eight of them in two rows; the ninth, the lobby's, in the strip under the posters, a little smaller)
  Object.entries(ROOM_SIGNS).forEach(([id, { lines, c }], i) => place('name:' + id, ...(i < 8 ? [(i % 4) * S / 4, (i >> 2) * 192, S / 4, 192] : [840, 864, 416, 156]), (w, h) => {
    if (h < 192) { g.scale(156 / 192, 156 / 192); w = S / 4; h = 192; }
    box('#1a1c1f', 0, 0, w, h); box(c, 0, h - 18, w, 18); if (lines.length > 1) { line(lines[0], w / 2, 86, 68, w - 28, '#efeee8'); line(lines[1], w / 2, 160, 58, w - 28, '#efeee8'); } else line(lines[0], w / 2, 124, 84, w - 24, '#efeee8');
  }));
  // the lab's name: white letters on nothing, to be tinted
  place('labname', 1264, 864, 780, 156, (w, h) => { g.clearRect(0, 0, w, h); box('rgba(255, 255, 255, 0.005)', 0, 0, w, h); line(LAB_NAME, w / 2, 124, 92, w - 16, '#ffffff'); });
  place('tests', 0, 950, 560, 73, (w, h) => { g.clearRect(0, 0, w, h); box('rgba(255, 255, 255, 0.005)', 0, 0, w, h); line(TESTS, w / 2, 60, 46, w - 16, '#ffffff'); });
  const POSTER = {
    goggles(w, y) {                                       // a pair of goggles, their strap, a glint in each glass
      stroke(INK, 20, [[14, y - 14], [66, y]]); stroke(INK, 20, [[w - 14, y - 14], [w - 66, y]]); round(INK, 46, y - 62, w - 92, 124, 46); round('#a9c9d2', 62, y - 46, 86, 90, 30); round('#a9c9d2', w - 148, y - 46, 86, 90, 30); box(INK, w / 2 - 12, y - 6, 24, 30);
      for (const x of [84, w - 126]) { stroke('#eef6f7', 9, [[x, y + 14], [x + 34, y - 26]]); stroke('#eef6f7', 5, [[x + 22, y + 20], [x + 48, y - 10]]); }
    },
    rail(w, y) {                                          // the column of coils, a yellow line on the floor, a person behind it
      for (let k = 0; k < 4; k++) { round('#a9643a', 208 - k * 5, y - 104 + k * 21, 60 + k * 10, 14, 6); round('#a9643a', 208 - (3 - k) * 5, y + 22 + k * 21, 60 + (3 - k) * 10, 14, 6); } dot('#5fa9d0', 238, y - 1, 11);
      box(INK, 24, y + 104, w - 48, 7); g.save(); g.beginPath(); g.rect(140, y + 88, 22, 23); g.clip(); box('#d6a21f', 140, y + 88, 22, 23); g.restore();
      dot(INK, 84, y - 62, 19); round(INK, 62, y - 38, 44, 76, 16); stroke(INK, 17, [[75, y + 34], [73, y + 94]]); stroke(INK, 17, [[94, y + 34], [97, y + 94]]); stroke(INK, 13, [[100, y - 26], [126, y - 2], [122, y - 30]]);
    },
    lamps(w, y) {                                         // three red lamps along a dark way to a door standing open, a person walking to it
      box('#24272b', 24, y - 104, w - 48, 214); g.fillStyle = '#d9d6cc'; g.fillRect(w - 104, y - 34, 56, 126); box('#1b1d20', w - 104, y + 92, 56, 18);
      for (const [x, r] of [[66, 15], [130, 13], [186, 11]]) { dot('rgba(196,57,29,0.25)', x, y - 64, r * 2.4); dot('#d8432a', x, y - 64, r); }
      dot('#e8e5db', 116, y - 6, 14); round('#e8e5db', 101, y + 12, 30, 46, 12); stroke('#e8e5db', 11, [[111, y + 54], [98, y + 94]]); stroke('#e8e5db', 11, [[121, y + 54], [138, y + 92]]); stroke('#e8e5db', 9, [[126, y + 20], [148, y + 38]]);
    },
  };
  Object.entries(POSTERS).forEach(([id, { over, under, c }], i) => place('poster:' + id, 840 + i * 320, 392, 312, 468, (w, h) => {
    box(PAPER, 0, 0, w, h); box(c, 0, 0, w, 92); line(over, w / 2, 66, 40, w - 36, '#f4f2ea'); POSTER[id](w, 226); box(INK, 0, h - 116, w, 116); line(under[0], w / 2, h - 68, 28, w - 36, '#f4f2ea'); line(under[1], w / 2, h - 24, 28, w - 36, '#f4f2ea');
  }));
  place('clock', 1804, 392, 240, 240, (w) => {
    box('#e6e4dc', 0, 0, w, w); g.translate(w / 2, w / 2); for (let k = 0; k < 60; k++) { g.save(); g.rotate(k * Math.PI / 30); box(INK, k % 5 ? -1 : -3, -112, k % 5 ? 2 : 6, k % 5 ? 8 : 17); g.restore(); }
    for (let k = 1; k < 13; k++) line(String(k), Math.sin(k * Math.PI / 6) * 78, -Math.cos(k * Math.PI / 6) * 78 + 10, 20, 40, INK);
  });
  place('notices', 0, 392, 828, 552, (w, h) => {
    box('#77716a', 0, 0, w, h); for (let k = 0; k < 900; k++) box(k % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)', (k * 197) % w, (k * 331) % h, 5, 2);   // (grey felt)
    const sheet = (x, y, sw, sh, turn, c, draw) => { g.save(); g.translate(x + sw / 2, y + sh / 2); g.rotate(turn); box('rgba(0,0,0,0.28)', -sw / 2 + 4, -sh / 2 + 5, sw, sh); box(c, -sw / 2, -sh / 2, sw, sh); draw(sw, sh); dot('#e3661c', 0, -sh / 2 + 10, 7); g.restore(); };
    const [T1, L1] = NOTICES.test, [T2, L2] = NOTICES.shifts, [T3, L3] = NOTICES.glove, [T4, L4] = NOTICES.cake;
    // the map: the plan itself, north up, each room in its colour, and where this board hangs
    sheet(24, 30, 408, 330, 0, '#e4e1d8', (sw, sh) => {
      line('WHERE IS WHAT', 0, -sh / 2 + 40, 18, sw - 40, INK); const k = 8.0, X = (x) => x * k, Y = (z) => z * k + 47; const F = PLAN.hall.outer; box('#b9b7af', X(F.x[0]), Y(F.z[0]), X(F.x[1]) - X(F.x[0]), (F.z[1] - F.z[0]) * k);
      for (const r of PLAN.rooms) { box(INK, X(r.x[0]) - 1, Y(r.z[0]) - 1, (r.x[1] - r.x[0]) * k + 2, (r.z[1] - r.z[0]) * k + 2); box(ROOM_SIGNS[r.id].c, X(r.x[0]) + 2, Y(r.z[0]) + 2, (r.x[1] - r.x[0]) * k - 4, (r.z[1] - r.z[0]) * k - 4); const L = ROOM_SIGNS[r.id].lines, wide = (r.x[1] - r.x[0]) * k - 10; if (wide > 36) line(L[0], X((r.x[0] + r.x[1]) / 2), Y((r.z[0] + r.z[1]) / 2) + 5, 11, wide, INK); }
      for (const [x, z, o] of PLAN.doors) box('#f4f2ea', X(x) - (o === 'h' ? 6 : 3), Y(z) - (o === 'h' ? 3 : 6), o === 'h' ? 12 : 6, o === 'h' ? 6 : 12); dot('#f4f2ea', X(3), Y(-8.6), 9); dot('#d8432a', X(3), Y(-8.6), 6); line('YOU ARE HERE', X(10.8), Y(-7.5), 9, 96, INK);
    });
    sheet(456, 24, 346, 214, 0.012, '#f0eee6', (sw, sh) => { box('#e3661c', -sw / 2, -sh / 2 + 24, sw, 54); line(T1, 0, -sh / 2 + 64, 28, sw - 30, '#ffffff'); L1.forEach((s, i) => line(s, 0, -sh / 2 + 112 + i * 38, 22, sw - 40, INK)); });
    sheet(462, 262, 196, 262, -0.02, '#dfe3e2', (sw, sh) => { line(T2, 0, -sh / 2 + 50, 22, sw - 30, INK); box(INK, -sw / 2 + 16, -sh / 2 + 62, sw - 32, 3); g.textAlign = 'left'; L2.forEach((s, i) => { const [a, b] = s.split('  '); line(a, -sw / 2 + 16, -sh / 2 + 100 + i * 42, 15, 56, INK); line(b, -sw / 2 + 80, -sh / 2 + 100 + i * 42, 15, 102, '#2f6f8c'); }); g.textAlign = 'center'; });
    sheet(682, 268, 122, 150, 0.05, '#e6c85c', (sw, sh) => { line(T3, 0, -sh / 2 + 52, 23, sw - 20, INK); L3.forEach((s, i) => line(s, 0, -sh / 2 + 88 + i * 30, 14, sw - 20, INK)); });
    sheet(52, 386, 250, 142, -0.025, '#f0eee6', (sw, sh) => { line(T4, -44, -sh / 2 + 62, 28, 130, '#b5321f'); L4.forEach((s, i) => line(s, -30, -sh / 2 + 94 + i * 28, 13, 160, INK)); const x = 82, y = 14; box('#8a5a35', x - 28, y - 4, 56, 30); box('#efe6d8', x - 28, y - 14, 56, 12); box('#e3661c', x - 2, y - 34, 4, 20); dot('#d6a21f', x, y - 38, 5); });
    sheet(326, 392, 106, 132, 0.03, '#cfd8dc', (sw) => { for (let k = 0; k < 6; k++) box('#5b6166', -sw / 2 + 14, -30 + k * 14, sw - 28 - (k * 23) % 30, 4); });
  });
}
