// The lab's own words painted over the station kit's two sheets of screens and stencils (this page only: the kit draws its
// sheets anew for every page). Import before anything is built: a sign finds its place on the sheet when its piece is made.
import { kitTextures } from '../../pi-nebula/kit/materials.js';
import { SCREENS, STENCILS } from './words.js?v=1';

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
  const c = T.decal.map.image, g = c.getContext('2d'), rect = T.decal.rect, S = c.width;
  for (const [was, now] of STENCILS) {
    const r = rect['label:' + was], x = Math.round(r[0] * S), y = Math.round((1 - r[3]) * S);
    g.clearRect(x, y, 256, 64); g.save(); g.beginPath(); g.rect(x, y, 256, 64); g.clip(); g.fillStyle = '#fff'; g.font = 'bold 46px "DejaVu Sans Mono", "Consolas", "Menlo", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const sx = Math.min(1, 240 / g.measureText(now).width); g.translate(x + 128, y + 34); g.scale(sx, 1); g.fillText(now, 0, 0); g.restore();
    g.clearRect(x, y + 22, 256, 2.5); g.clearRect(x, y + 41, 256, 2.5);     // (the stencil's bridges, as the kit's)
    rect['label:' + now] = r;
  }
  T.decal.map.needsUpdate = true;
}
