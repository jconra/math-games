// THE PICTURES FOR THE QUESTIONS AT THE SIGHT (aimsum.js), drawn in light on the card: they join labs/holo-ui/askpics.js's own when this is loaded, as the fence's do (fencepics.js).
//   { type: 'flight', per, far, by, last, cm, count }     from you to it along the ground (count: the marks are counted, over them), a mark every `per` (or `by`) metres; per: the arrow's own way, bent, under the straight line, with what it has fallen at each mark
//   { type: 'reach', far, sure, part }             how far it is good to and how far it is, one over the other        { type: 'angles', table, on, and, last }   the table of angles, and one line of it lit
//   { type: 'weigh', lb, per, n, last }           how heavy it is as a bar, cut where each dart's share of it ends; the last piece not full where it does not come out even
//   things to count: 'arrow'
import { DRAW, SHAPE, FILL } from '../../labs/holo-ui/askpics.js?v=3';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=3';

const HOT = '#e6f7ff', line = (g, pts, w = 1.2, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
SHAPE.arrow = (g, x, y, s) => { const h = s * 0.62; g.moveTo(x - 1, y + h); g.lineTo(x - 1, y - h * 0.5); g.lineTo(x - 3.4, y - h * 0.5); g.lineTo(x, y - h * 1.15); g.lineTo(x + 3.4, y - h * 0.5); g.lineTo(x + 1, y - h * 0.5); g.lineTo(x + 1, y + h); g.closePath(); g.moveTo(x - 1, y + h * 0.55); g.lineTo(x - 3.4, y + h); g.lineTo(x - 1, y + h); g.closePath(); g.moveTo(x + 1, y + h * 0.55); g.lineTo(x + 3.4, y + h); g.lineTo(x + 1, y + h); g.closePath(); };
FILL.arrow = ['rgba(120, 200, 250, 0.9)', INK.line];
// a small person, and a small runner of a dinosaur, standing on y
const person = (g, x, y, h) => { g.beginPath(); g.arc(x, y - h * 0.9, h * 0.1, 0, 7); glow(g, 1.1, INK.line, 0.6); line(g, [[x, y - h * 0.8], [x, y - h * 0.42], [x - h * 0.12, y]], 1.2); line(g, [[x, y - h * 0.42], [x + h * 0.13, y]], 1.2); line(g, [[x, y - h * 0.68], [x + h * 0.26, y - h * 0.66]], 1.2); };
const dino = (g, x, y, h) => { line(g, [[x + h * 0.95, y - h * 0.74], [x + h * 0.35, y - h * 0.62], [x - h * 0.08, y - h * 0.62], [x - h * 0.3, y - h * 0.94], [x - h * 0.58, y - h * 0.88], [x - h * 0.34, y - h * 0.78], [x - h * 0.2, y - h * 0.46], [x + h * 0.12, y - h * 0.4], [x + h * 0.36, y - h * 0.5], [x + h * 0.95, y - h * 0.74]], 1.2); line(g, [[x + h * 0.14, y - h * 0.42], [x + h * 0.24, y - h * 0.2], [x + h * 0.1, y]], 1.2); };
DRAW.flight = (g, p, x, y, w, h, k) => {
  const X = x + 24, X1 = x + w - 34, Y = y + h - 22, by = p.per || p.by, n = Math.max(1, Math.floor(p.far / by + 1e-6)), even = n * by === p.far, at = (m) => X + (X1 - X) * m / p.far, all = k == null, done = all ? n : Math.min(n, k), rise = p.per ? Math.min(h - 52, 40) : 0;
  person(g, X - 12, Y, 24); dino(g, X1 + 10, Y, 22); line(g, [[X, Y], [X1, Y]], 1, INK.soft, 0.4); const few = n <= 12;
  // (a way that ends between two marks says how long it is where it ends, and the last mark before it nothing if the two would run together)
  if (few && !even) say(g, p.far, X1, Y + 16, n > 8 ? 7.4 : 8.6);
  if (few) for (let i = 1; i <= n; i++) { const q = at(i * by), on = i <= done, end = even && i === n, room = even || i < n || X1 - q > 22; if (p.count && on) say(g, end && p.last ? '?' : i, q, Y - 9, 9); line(g, [[q, Y - 4], [q, Y + 4]], on ? 1.6 : 1, on ? HOT : INK.soft, on ? 0.8 : 0.3); if (on && room && !p.plain && (!p.per || n <= 6 || end)) say(g, end && p.last && !p.per && !p.count ? '?' : i * by, q, Y + 16, n > 8 ? 7.4 : 8.6, { colour: end ? '#ffffff' : INK.soft }); else if (on && p.plain && !all) say(g, end && p.last ? '?' : i, q, Y + 16, 8.6); } else say(g, (p.last && !p.per ? '?' : p.far) + ' m', (X + X1) / 2, Y + 16, 9);
  if (!p.per) return;
  // the straight line it is let go along, over it; and its own way down to it
  const y0 = Y - 15, top = y0 - rise, line0 = (m) => y0 + (top - y0) * m / p.far, drop = (m) => (y0 - top) * (m / p.far) ** 2, U = 24; g.setLineDash?.([4, 4]); line(g, [[X - 5, y0], [X1, top]], 1, INK.soft, 0.4); g.setLineDash?.([]); g.beginPath(); for (let i = 0; i <= U; i++) { const m = p.far * i / U; g[i ? 'lineTo' : 'moveTo'](at(m), line0(m) + drop(m)); } glow(g, 1.5, HOT, 0.8);
  line(g, [[X1, top + 2], [X1, y0 - 2]], 1.2, HOT, 0.8); say(g, p.counted ? n : '?', X1 + 10, (top + y0) / 2 + 4, 10); if (few && !all) for (let i = 1; i <= done; i++) if (!(i === n && p.last)) say(g, i + ' m', at(i * by) - (X1 - X) / n / 2, Y - 3, 7.2, { colour: HOT }); if (p.cm) say(g, `${p.cm} cm every metre`, (X + X1) / 2 - 20, y + 10, 8.4, { colour: INK.soft });
};
DRAW.reach = (g, p, x, y, w, h) => {
  const m = Math.max(p.far, p.sure), W = w - 72, X = x + 8, bar = (v, Y, on, t) => { const l = W * v / m; g.beginPath(); g.rect(X, Y, l, 13); g.fillStyle = on ? 'rgba(96, 186, 250, 0.45)' : 'rgba(40, 120, 190, 0.3)'; g.fill(); glow(g, 1.2, INK.line, 0.6); write(g, t, X + l + 8, Y + 11, 10, { colour: '#ffffff' }); };
  bar(p.sure, y + 12, false, p.sure + ' m'); bar(p.far, y + 36, true, p.far + ' m'); if (p.part) { g.beginPath(); for (let i = 1; i < 4; i++) { g.moveTo(X + W * i / 4, y + 12); g.lineTo(X + W * i / 4, y + 25); } glow(g, 1, INK.soft, 0.5); return; } const a = X + W * Math.min(p.far, p.sure) / m, b = X + W, Y = p.far < p.sure ? y + 50 : y + 26; line(g, [[a, Y - 14], [a, Y + 14]], 1, INK.soft, 0.4); if (p.far !== p.sure) say(g, '?', (a + b) / 2, (p.far < p.sure ? y + 47 : y + 23), 10);
};
DRAW.weigh = (g, p, x, y, w, h, k) => {
  const all = p.n * p.per, W = w - 40, X = x + 20, at = (v) => X + W * v / all, Y = y + 24, H = 20, done = k == null ? 0 : Math.min(p.n, k), S = (v) => v.toLocaleString('en-US'); g.beginPath(); g.rect(X, Y, W * p.lb / all, H); g.fillStyle = 'rgba(40, 120, 190, 0.35)'; g.fill(); glow(g, 1.2, INK.line, 0.6);
  if (done) { g.beginPath(); g.rect(X, Y, Math.min(at(done * p.per), at(p.lb)) - X, H); g.fillStyle = 'rgba(96, 186, 250, 0.45)'; g.fill(); } for (let i = 1; i <= p.n; i++) { const on = i <= done, q = at(i * p.per); if (i > 1 && k == null) break; line(g, [[q, Y - 5], [q, Y + H + 5]], on || i === 1 ? 1.5 : 1, on ? HOT : INK.soft, on || i === 1 ? 0.8 : 0.3); }
  say(g, S(p.lb) + ' pounds', X + W * p.lb / all / 2, Y - 9, 9.5); if (k == null) { say(g, S(p.per), (X + at(p.per)) / 2, Y + H + 14, 8.2, { colour: INK.soft }); say(g, '1 dart', (X + at(p.per)) / 2, Y + 13.5, W / p.n > 44 ? 8.4 : 0.01, { colour: '#ffffff' }); } else for (let i = 1; i <= done; i++) say(g, i === p.n && p.last ? '?' : i, at((i - 0.5) * p.per), Y + H + 14, 8.6);
};
DRAW.angles = (g, p, x, y, w, h) => {
  const n = p.table.length, r = Math.min(15.5, (h - 4) / n), X = x + 14, bx = x + w - 92, by = y + h - 10, on = p.table.find((q) => q[0] === p.on); p.table.forEach(([d, a], i) => { const Y = y + r * (i + 0.8), lit = d === p.on || d === p.and; if (lit) { g.beginPath(); g.rect(X - 8, Y - r * 0.74, 128, r); g.fillStyle = 'rgba(96, 186, 250, 0.35)'; g.fill(); } write(g, d + ' m', X + 38, Y, r * 0.6, { align: 'right', colour: lit ? '#ffffff' : INK.soft }); write(g, lit && p.last ? '?' : a + ' degrees', X + 56, Y, r * 0.6, { colour: lit ? '#ffffff' : INK.text }); });
  const A = (on ? on[1] : 14) * Math.PI / 180 * 1.6; line(g, [[bx, by], [bx + 78, by]], 1, INK.soft, 0.4); line(g, [[bx, by], [bx + Math.cos(A) * 74, by - Math.sin(A) * 74]], 1.8, HOT, 0.9); g.beginPath(); g.arc(bx, by, 34, -A, 0); glow(g, 1.1, INK.line, 0.6); say(g, p.last || !on ? '?' : on[1], bx + 44, by - 34 * Math.sin(A / 2), 9.5);
};
