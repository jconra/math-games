// TWO PICTURES FOR THE FENCE'S QUESTION, drawn in light on its card (labs/holo-ui/askpics.js, which this adds to when it is loaded, as the making questions' makepics.js does):
//   { type: 'fence', posts, long, gaps, makes, last }   a side of it, seen from in front: each post counted under it (gaps: each gap), its length over it; makes: a log beside it, and what it makes
//   { type: 'plan', points, closed, lit, says, last }   the whole of it from above: the sides spoken of bright, each side's number beside it (last: the number not said yet)
import { DRAW } from '../../labs/holo-ui/askpics.js?v=2';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=2';
import { sides, long, postsAlong } from '../../labs/holo-ui/logic.js?v=7';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
DRAW.fence = (g, p, x, y, w, h, k) => {
  const n = p.posts, W = p.makes ? w * 0.52 : w - 20, step = Math.min(W / Math.max(1, n - 1), 64), X = x + (p.makes ? 14 : (w - step * (n - 1)) / 2), H = clamp(h * 0.5, 28, 40), Y = y + (p.long ? 24 : 12) + H, m = k == null ? 0 : k, at = (i) => X + i * step, post = clamp(step * 0.12, 1.6, 4), S = clamp(step * 0.32, 6.5, 10.5);
  for (const f of [0.28, 0.58, 0.88]) line(g, [[at(0) - 5, Y - H * f], [at(n - 1) + 5, Y - H * f]], 1.1, INK.line, 0.5);
  for (let i = 0; i < n; i++) { const on = !p.gaps && i < m; g.beginPath(); g.rect(at(i) - post, Y - H, post * 2, H); g.fillStyle = on ? 'rgba(190, 236, 255, 0.95)' : 'rgba(70, 150, 215, 0.75)'; g.fill(); glow(g, 0.8, on ? '#ffffff' : INK.line, 0.7); if (on) say(g, p.last && i === n - 1 ? '?' : i + 1, at(i), Y + 14, S, { colour: i === m - 1 ? '#ffffff' : INK.hot }); }
  if (p.gaps) for (let i = 0; i < Math.min(m, n - 1); i++) { line(g, [[at(i) + post + 2, Y + 5], [at(i + 1) - post - 2, Y + 5]], 1.2, '#ffffff', 0.8); say(g, i + 1, at(i) + step / 2, Y + 18, S); }
  if (p.long) { const a = at(0), b = at(n - 1), t = Y - H - 8; line(g, [[a, t + 4], [a, t - 2], [b, t - 2], [b, t + 4]], 1, INK.soft); say(g, p.long + ' m', (a + b) / 2, t - 7, 10.5); }
  if (p.makes) { const a = x + w * 0.62, r = 8, L = 34, row = (cy, c, words) => { g.beginPath(); g.rect(a, cy - r, L, 2 * r); g.fillStyle = 'rgba(70, 150, 215, 0.55)'; g.fill(); glow(g, 1, INK.line, 0.6); write(g, '= ' + words, a + L + 12, cy + 5, 11, { colour: INK.hot }); }; row(y + h * 0.3, 2, '2 posts'); row(y + h * 0.72, 3, '3 rails'); }
};
DRAW.plan = (g, p, x, y, w, h, k) => {
  const S = sides(p.points, p.closed).filter((s) => long(s) >= 0.05), xs = p.points.map((q) => q[0]), zs = p.points.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), f = Math.min((w - 120) / Math.max(1, x1 - x0), (h - 34) / Math.max(1, z1 - z0)), at = (q) => [x + w / 2 + (q[0] - (x0 + x1) / 2) * f, y + h / 2 + (q[1] - (z0 + z1) / 2) * f], mid = at([(x0 + x1) / 2, (z0 + z1) / 2]);
  S.forEach((s, i) => { const on = p.lit.includes(i), [a, b] = s.map(at), ps = postsAlong(s).map(at); line(g, [a, b], on ? 1.8 : 1, on ? '#e6f7ff' : INK.dim, on ? 0.9 : 0.35); for (const q of ps) { g.beginPath(); g.arc(q[0], q[1], on ? 2 : 1.4, 0, 6.29); g.fillStyle = on ? '#ffffff' : INK.dim; g.fill(); } });
  // (each number out from the middle, clear of the line)
  S.forEach((s, i) => { if (!p.lit.includes(i)) return; const [a, b] = s.map(at), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (nx * (cx - mid[0]) + ny * (cy - mid[1]) < 0) { nx = -nx; ny = -ny; } if (S.length === 1) { nx = 0; ny = -1; } say(g, p.says[i], cx + nx * 24, cy + ny * 13 + 4, 10.5, { colour: i === p.lit[p.lit.length - 1] ? '#ffffff' : INK.hot }); });
};
