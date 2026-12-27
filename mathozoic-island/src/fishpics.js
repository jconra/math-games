// THE PICTURES FOR THE QUESTIONS AT THE WATER (fishsum.js), drawn in light on the card: they join labs/holo-ui/askpics.js's own when this is loaded.
//   { type: 'reachdown', out, down, squares }     the bank, your hand, the fish under the water: so far out, so far down, and the spear's own slanting way      a thing to count: 'fish'
import { DRAW, SHAPE, FILL } from '../../labs/holo-ui/askpics.js?v=4';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=3';

const HOT = '#e6f7ff', line = (g, pts, w = 1.2, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
// (nose to the left: a body that comes to a point at the tail, and the tail's two lobes)
SHAPE.fish = (g, x, y, s) => { const l = s * 0.56, h = s * 0.27; g.moveTo(x - l, y); g.quadraticCurveTo(x - l * 0.35, y - h * 1.5, x + l * 0.45, y - h * 0.22); g.lineTo(x + l, y - h); g.lineTo(x + l * 0.78, y); g.lineTo(x + l, y + h); g.lineTo(x + l * 0.45, y + h * 0.22); g.quadraticCurveTo(x - l * 0.35, y + h * 1.5, x - l, y); g.closePath(); };
FILL.fish = ['rgba(96, 186, 250, 0.75)', INK.line];
DRAW.reachdown = (g, p, x, y, w, h) => {
  const u = Math.min((w - 150) / p.out, (h - 30) / p.down, 22), X = x + (w - p.out * u) / 2 - 10, Y = y + 14, fx = X + p.out * u, fy = Y + p.down * u, top = Y + p.down * u * 0.62;
  // (the water, and the bank under your feet)
  g.beginPath(); g.rect(X + 10, top, w - (X + 10 - x) - 8, y + h - top); g.fillStyle = 'rgba(40, 120, 190, 0.25)'; g.fill(); line(g, [[X + 10, top], [x + w - 8, top]], 1, INK.soft, 0.5); line(g, [[x + 6, top - 3], [X + 6, top - 3], [X + 12, y + h]], 1.2, INK.soft, 0.5);
  g.setLineDash?.([4, 4]); line(g, [[X, Y], [fx, Y], [fx, fy]], 1, INK.soft, 0.5); g.setLineDash?.([]); line(g, [[X, Y], [fx, fy]], 2, HOT, 0.9); g.beginPath(); g.arc(X, Y, 3.4, 0, 7); g.fillStyle = HOT; g.fill(); g.beginPath(); SHAPE.fish(g, fx, fy, 22); g.fillStyle = FILL.fish[0]; g.fill(); glow(g, 1, INK.line, 0.6);
  say(g, p.squares ? `${p.out} × ${p.out} = ${p.out * p.out}` : p.out + ' ft', (X + fx) / 2, Y - 5, 9.5); write(g, p.squares ? `${p.down} × ${p.down} = ${p.down * p.down}` : p.down + ' ft', fx + 9, (Y + fy) / 2 + 2, 9.5, { colour: '#ffffff' }); say(g, '?', (X + fx) / 2 - 9, (Y + fy) / 2 + 9, 11);
};
