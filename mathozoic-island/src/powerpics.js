// TWO PICTURES FOR THE POWER BOARD'S QUESTIONS, drawn in light on its card (labs/holo-ui/askpics.js, which this adds to when it is loaded, as fencepics.js does):
//   { type: 'lamps', used, made }                          the board's own lamps: lit ones in use, dim ones free, ten to a row
//   { type: 'watts', parts, total, each, gone, last }      a bar in equal parts, the watts in each; gone: so many of them in use; given: the whole is said over it; last: the whole is what is asked for
// lamp(g, x, y, r, lit) is the board's lamp too (powerboard.js)
import { DRAW } from '../../labs/holo-ui/askpics.js?v=4';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=3';
import { comma } from './powersum.js?v=3';

const line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
export function lamp(g, x, y, r, lit, k = 1) {
  if (lit) { const f = g.createRadialGradient(x, y, 0, x, y, r * 2.3); f.addColorStop(0, `rgba(255, 236, 170, ${0.62 * k})`); f.addColorStop(1, 'rgba(255, 214, 120, 0)'); g.fillStyle = f; g.fillRect(x - r * 2.3, y - r * 2.3, r * 4.6, r * 4.6); }
  g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = lit ? `rgba(255, 243, 200, ${0.35 + 0.6 * k})` : 'rgba(20, 74, 122, 0.55)'; g.fill(); glow(g, lit ? 1.1 : 1, lit ? '#ffe9b0' : 'rgba(110, 190, 240, 0.75)', lit ? 0.8 : 0.35);
}
DRAW.lamps = (g, p, x, y, w, h) => {
  const n = p.made, a = Math.min(10, n), R = Math.ceil(n / 10), step = Math.min(26, (w - 16) / (a + (a > 5 ? 0.5 : 0)), (h - 4) / R), r = step * 0.33, five = (i) => i + (i > 4 ? 0.5 : 0), X = x + w / 2 - five(a - 1) * step / 2, Y = y + h / 2 - (R - 1) * step / 2;
  for (let i = 0; i < n; i++) lamp(g, X + five(i % 10) * step, Y + Math.floor(i / 10) * step, r, i < p.used);
};
DRAW.watts = (g, p, x, y, w, h, k) => {
  const m = k == null ? p.parts : Math.min(p.parts, k), W = w - 16, X = x + 8, H = 28, Y = y + (p.each && !p.given ? 12 : 30), u = W / p.parts, S = Math.max(6.5, Math.min(11, u * 0.27)), free = p.parts - (p.gone || 0);
  if (!p.each || p.given) { line(g, [[X, Y - 5], [X, Y - 11], [X + W, Y - 11], [X + W, Y - 5]], 1, INK.soft); say(g, comma(p.total) + ' watts', X + W / 2, Y - 17, 10.5); }
  for (let i = 0; i < p.parts; i++) { const gone = i >= free, on = p.each ? i < m : gone; g.beginPath(); g.rect(X + i * u, Y, u, H); g.fillStyle = on ? (p.gone ? 'rgba(255, 226, 150, 0.6)' : 'rgba(96, 186, 250, 0.5)') : 'rgba(40, 120, 190, 0.22)'; g.fill(); if (p.each && on) say(g, comma(p.each), X + (i + 0.5) * u, Y + H / 2 + S / 2, S); }
  g.beginPath(); for (let i = 1; i < p.parts; i++) { g.moveTo(X + i * u, Y); g.lineTo(X + i * u, Y + H); } glow(g, 1, INK.soft, 0.5); g.beginPath(); g.rect(X, Y, W, H); glow(g, 1.5, INK.line, 0.8);
  if (p.gone) say(g, 'in use', X + W - p.gone * u / 2, Y + H + 15, 9, { colour: INK.soft }); if (p.each && !p.given) { const b = X + m * u; line(g, [[X, Y + H + 5], [X, Y + H + 10], [b, Y + H + 10], [b, Y + H + 5]], 1, '#ffffff'); say(g, p.last && m === p.parts ? '?' : comma(m * p.each), (X + b) / 2, Y + H + 25, 11); }
};
