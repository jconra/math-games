// The lab's own words painted over the station kit's two sheets of screens and stencils (this page only: the kit draws its
// sheets anew for every page). Import before anything is built: a sign finds its place on the sheet when its piece is made.
import { kitTextures } from '../../pi-nebula/kit/materials.js';
import { SCREENS, STENCILS, LETTERS } from './words.js?v=2';

const F = (px, mono) => `${mono ? '' : 'bold '}${px}px ${mono ? '"DejaVu Sans Mono", monospace' : '"DejaVu Sans", Arial, sans-serif'}`, PALE = '#d8f1ff', BLUE = '#59c3ff', SOFT = '#9fd8ff';
function panel(g, x, y) {
  const gr = g.createLinearGradient(x, y, x, y + 256); gr.addColorStop(0, '#24627f'); gr.addColorStop(1, '#173f57'); g.fillStyle = gr; g.fillRect(x, y, 512, 256);
  g.strokeStyle = 'rgba(120,200,255,0.14)'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 512; k += 32) { g.moveTo(x + k, y); g.lineTo(x + k, y + 256); } for (let k = 0; k < 256; k += 32) { g.moveTo(x, y + k); g.lineTo(x + 512, y + k); } g.stroke();
  g.strokeStyle = BLUE; g.lineWidth = 4; g.strokeRect(x + 8, y + 8, 496, 240);
}
const text = (g, s, x, y, px, col = PALE, mono = false, align = 'left') => { g.font = F(px, mono); g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); };
const T = kitTextures();
{
  const g = T.screen.map.image.getContext('2d'); g.save(); g.textBaseline = 'middle';
  // the countdown (the kit's sum), the field's bars, the list of checks, the field round the column's gap
  panel(g, 0, 0); { const S = SCREENS.math; text(g, S.title, 28, 40, 30); text(g, S.foot, 484, 40, 24, SOFT, false, 'right'); text(g, S.clock, 256, 136, 96, '#ffffff', false, 'center'); for (let k = 0; k < 6; k++) { g.fillStyle = k < 4 ? BLUE : 'rgba(89,195,255,0.25)'; g.fillRect(28 + k * 76, 214, 60, 14); } }
  panel(g, 512, 0); { const S = SCREENS.status; text(g, S.title, 540, 40, 28); S.bars.forEach(([n, v], k) => { const y = 82 + k * 42; text(g, n, 540, y + 12, 20, SOFT); g.fillStyle = 'rgba(89,195,255,0.25)'; g.fillRect(660, y, 270, 24); g.fillStyle = v < 0.6 ? '#ffb347' : BLUE; g.fillRect(660, y, 270 * v, 24); text(g, Math.round(v * 100) + '%', 940, y + 12, 22, '#ffffff'); }); }
  panel(g, 0, 256); SCREENS.terminal.lines.forEach((s, k) => text(g, s, 26, 286 + k * 27, 20, k === 7 ? '#ffffff' : '#7fcfff', true));
  panel(g, 512, 256); {
    const S = SCREENS.radar, cx = 730, cy = 392; text(g, S.title, 540, 290, 24); g.save(); g.beginPath(); g.rect(522, 266, 490, 236); g.clip(); g.lineWidth = 2;
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { g.strokeStyle = `rgba(89,195,255,${0.95 - k * 0.12})`; g.beginPath(); g.ellipse(cx + s * k * 17, cy, k * 17, k * 15 + 8, 0, 0, 7); g.stroke(); }
    g.fillStyle = '#c98a56'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.fillRect(cx - 18 - k * 5, cy + s * (30 + k * 16) - 5, 36 + k * 10, 10); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill(); g.restore();
    S.side.forEach((s, k) => text(g, s, 890, cy - 62 + k * 62, 16, k === 1 ? '#ffd35a' : SOFT));
  }
  g.restore(); T.screen.map.needsUpdate = true;
}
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
  T.decal.map.image = c; T.decal.map.anisotropy = 16; T.decal.map.needsUpdate = true;
}
// how the letters are drawn, on a material for stencils: laid over what is behind them by how much of each pixel they cover, so
// that they stay whole however small they are seen (the kit draws a pixel or leaves it out: thin strokes went first)
export function smoothLetters(mat) { mat.transparent = true; mat.alphaTest = 0.02; mat.depthWrite = false; mat.needsUpdate = true; return mat; }
