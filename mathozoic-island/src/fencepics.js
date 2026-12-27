// THE PICTURES FOR THE FENCE'S QUESTION, drawn in light on its card (labs/holo-ui/askpics.js, which this adds to when it is loaded, as the making questions' makepics.js does):
//   { type: 'fence', posts, pieces, look, long, gaps, last }   a side of it seen from in front, as it is built: a tall one where two pieces meet, each counted under it (gaps: each gap), its length over
//                                                       it. pieces: how many bays each is (2: a wide gate, with nothing in its middle); look: 'palisade' (pointed logs) | 'stone' | 'iron' | 'rails'
//   { type: 'fence', takes: 3, id: 'wood', plain }     one piece of it, 2 m (plain: not said), and the logs or stones that go into it: nine pointed logs from three, each cut in three
//   { type: 'fence', part: [8, 12], u: ' m' }          what stands of it, and what is to come, each with its length
//   { type: 'plan', points, closed, lit, says, last }   the whole of it from above: the sides spoken of bright, each side's number beside it (last: the number not said yet)
import { DRAW } from '../../labs/holo-ui/askpics.js?v=4';
import { glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=3';
import { sides, long, postsAlong } from '../../labs/holo-ui/logic.js?v=8';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); }, say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });
const MID = 'rgba(52, 122, 186, 0.6)', TALL = 'rgba(96, 186, 250, 0.85)', LIT = 'rgba(190, 236, 255, 0.95)';
// a log stood on end, x its middle, Y its foot; a stone
const log = (g, x, Y, r, H) => { const t = Math.min(H * 0.3, r * 2.6); g.moveTo(x - r, Y); g.lineTo(x - r, Y - H + t); g.lineTo(x, Y - H); g.lineTo(x + r, Y - H + t); g.lineTo(x + r, Y); g.closePath(); }, stone = (g, x, y, w, h) => { const c = Math.min(w, h) * 0.24; g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath(); };
// what stands between two tall ones, from x0 to x1
function fill(g, look, x0, x1, Y, H, bright = false) {
  const w = x1 - x0; if (w < 3) return; const c = bright ? TALL : MID; if (look === 'rails') { for (const f of [0.28, 0.58, 0.88]) line(g, [[x0 - 2, Y - H * f], [x1 + 2, Y - H * f]], 1.1, INK.line, 0.5); return; }
  if (look === 'iron') { for (const f of [0.2, 0.74]) line(g, [[x0 - 2, Y - H * f], [x1 + 2, Y - H * f]], 1.1, INK.line, 0.5); g.beginPath(); const n = clamp(Math.round(w / 5), 2, 9); for (let i = 0; i < n; i++) log(g, x0 + w * (i + 0.5) / n, Y, 0.8, H * 0.86); g.fillStyle = c; g.fill(); return; }
  g.beginPath(); if (look === 'stone') { for (let r = 0; r < 3; r++) { const n = Math.max(1, Math.round(w / (H * 0.42))) + (r % 2), h = H * 0.27; for (let i = 0; i < n; i++) stone(g, x0 + w * i / n + 0.6, Y - h * (r + 1), w / n - 1.2, h - 1); } } else { const n = clamp(Math.round(w / 6.5), 2, 7), u = w / n; for (let i = 0; i < n; i++) log(g, x0 + u * (i + 0.5), Y, u * 0.42, H * 0.8); }
  g.fillStyle = c; g.fill(); glow(g, 0.7, INK.line, 0.4);
}
// a wide gate: two leaves, a frame and a brace each
const gate = (g, x0, x1, Y, H) => { const m = (x0 + x1) / 2; for (const [a, b] of [[x0 + 2, m - 1], [x1 - 2, m + 1]]) { line(g, [[a, Y - 2], [a, Y - H * 0.76], [b, Y - H * 0.76], [b, Y - 2], [a, Y - 2]], 1.1, INK.line, 0.6); line(g, [[a, Y - 2], [b, Y - H * 0.76]], 0.9, INK.line, 0.4); } };
const tall = (g, look, x, Y, H, r, on) => { g.beginPath(); if (look === 'stone') stone(g, x - r * 1.5, Y - H, r * 3, H); else if (look === 'rails' || look === 'iron') g.rect(x - r, Y - H, r * 2, H); else log(g, x, Y, r * 1.25, H); g.fillStyle = on ? LIT : TALL; g.fill(); glow(g, 0.8, on ? '#ffffff' : INK.line, 0.7); };
const over = (g, a, b, t, text) => { line(g, [[a, t + 4], [a, t - 2], [b, t - 2], [b, t + 4]], 1, INK.soft); say(g, text, (a + b) / 2, t - 7, 10.5); };

DRAW.fence = (g, p, x, y, w, h, k) => {
  const look = p.look || 'palisade';
  if (p.part) {
    const [a, b] = p.part, W = w - 30, X = x + 15, H = clamp(h * 0.42, 26, 36), Y = y + 20 + H, m = X + W * a / (a + b); g.save(); fill(g, look === 'rails' ? 'palisade' : look, X, m - 2, Y, H, true); g.globalAlpha *= 0.45; fill(g, look === 'rails' ? 'palisade' : look, m + 2, X + W, Y, H); g.restore(); over(g, X, m - 3, Y - H - 5, a + p.u); over(g, m + 3, X + W, Y - H - 5, b + p.u); say(g, 'stands', (X + m) / 2, Y + 15, 8.5, { colour: INK.soft }); say(g, 'to build', (m + X + W) / 2, Y + 15, 8.5, { colour: INK.soft }); return;
  }
  if (p.takes) {
    const W = 74, X = x + w * 0.16, H = clamp(h * 0.52, 30, 42), Y = y + (p.plain ? 10 : 22) + H; if (p.id === 'wood') { const n = p.takes * 3, u = W / n; g.beginPath(); for (let i = 1; i < n; i++) log(g, X + u * (i + 0.5), Y, u * 0.43, H * 0.86); g.fillStyle = TALL; g.fill(); glow(g, 0.7, INK.line, 0.5); tall(g, look, X + u * 0.5, Y, H, u * 0.36); } else { fill(g, look, X + 4, X + W - 4, Y, H, true); tall(g, look, X, Y, H, 3.6); tall(g, look, X + W, Y, H, 3.6); } if (!p.plain) over(g, X, X + W, Y - H - 6, '2 m'); say(g, '=', X + W + 28, Y - H / 2 + 6, 15);
    const n = p.takes, cx = X + W + 52, r = 5.2; g.beginPath(); for (let i = 0; i < n; i++) if (p.id === 'wood') { const q = Y - 3 - r - i * (r * 2 + 1.5); g.moveTo(cx, q - r); g.lineTo(cx + 40, q - r); g.lineTo(cx + 40, q + r); g.lineTo(cx, q + r); g.closePath(); } else stone(g, cx + (i % 2) * 21, Y - 17 - Math.floor(i / 2) * 18, 19, 16); g.fillStyle = TALL; g.fill(); glow(g, 0.9, '#bfe9ff', 0.6); if (p.id === 'wood') for (let i = 0; i < n; i++) for (const c of [1, 2]) { const q = Y - 3 - r - i * (r * 2 + 1.5); line(g, [[cx + 40 * c / 3, q - r], [cx + 40 * c / 3, q + r]], 1, '#ffffff', 0.5); } write(g, `${n} ${p.id === 'wood' ? 'logs' : 'big stones'}`, cx + 52, Y - H / 2 + 5, 11.5, { colour: '#ffffff' }); return;
  }
  const n = p.posts, P = p.pieces || Array(Math.max(0, n - 1)).fill(1), all = P.reduce((a, b) => a + b, 0) || 1, step = Math.min((w - 24) / all, 58), X = x + (w - step * all) / 2, H = clamp(h * 0.5, 28, 40), Y = y + (p.long ? 24 : 12) + H, m = k == null ? 0 : k, at = [X]; for (const b of P) at.push(at[at.length - 1] + b * step); const post = clamp(step * 0.1, 1.8, 3.6), S = clamp(step * 0.32, 6.5, 10.5);
  P.forEach((b, i) => { const a = at[i] + post * 1.4, c = at[i + 1] - post * 1.4; if (b > 1) gate(g, a, c, Y, H); else fill(g, look, a, c, Y, H); });
  for (let i = 0; i < n; i++) { const on = !p.gaps && i < m; tall(g, look, at[i], Y, H, post, on); if (on) say(g, p.last && i === n - 1 ? '?' : i + 1, at[i], Y + 14, S, { colour: i === m - 1 ? '#ffffff' : INK.hot }); }
  if (p.gaps) for (let i = 0; i < (k == null ? n - 1 : Math.min(m, n - 1)); i++) { line(g, [[at[i] + post + 2, Y + 5], [at[i + 1] - post - 2, Y + 5]], 1.2, '#ffffff', 0.8); say(g, k == null ? '2 m' : i + 1, (at[i] + at[i + 1]) / 2, Y + 18, k == null ? Math.min(S, 8) : S); }
  if (p.long) over(g, at[0], at[n - 1], Y - H - 8, p.long + ' m');
};
DRAW.plan = (g, p, x, y, w, h, k) => {
  const S = sides(p.points, p.closed).filter((s) => long(s) >= 0.05), xs = p.points.map((q) => q[0]), zs = p.points.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), f = Math.min((w - 120) / Math.max(1, x1 - x0), (h - 34) / Math.max(1, z1 - z0)), at = (q) => [x + w / 2 + (q[0] - (x0 + x1) / 2) * f, y + h / 2 + (q[1] - (z0 + z1) / 2) * f], mid = at([(x0 + x1) / 2, (z0 + z1) / 2]);
  S.forEach((s, i) => { const on = p.lit.includes(i), [a, b] = s.map(at), ps = postsAlong(s).map(at); line(g, [a, b], on ? 1.8 : 1, on ? '#e6f7ff' : INK.dim, on ? 0.9 : 0.35); for (const q of ps) { g.beginPath(); g.arc(q[0], q[1], on ? 2 : 1.4, 0, 6.29); g.fillStyle = on ? '#ffffff' : INK.dim; g.fill(); } });
  // (each number out from the middle, clear of the line)
  S.forEach((s, i) => { if (!p.lit.includes(i)) return; const [a, b] = s.map(at), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (nx * (cx - mid[0]) + ny * (cy - mid[1]) < 0) { nx = -nx; ny = -ny; } if (S.length === 1) { nx = 0; ny = -1; } say(g, p.says[i], cx + nx * 24, cy + ny * 13 + 4, 10.5, { colour: i === p.lit[p.lit.length - 1] ? '#ffffff' : INK.hot }); });
};
