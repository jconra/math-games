// THE PICTURES ON A QUESTION'S CARD, drawn in light: a trunk cut across, a slab and its blocks, bushes, and the counting pictures
// of its Help (rows with the count beside them, counters, a bar in parts, a ruler, Mathwood's worked sum). Each is told by the
// question itself as plain data (mathwood-valley/src/math/gathering.js: `pic`), so a new question needs no new drawing here.
//   drawPic(g, pic, x, y, w, h, k)   in a box; k: how many of its parts are shown so far (Help builds it up), or null: all
//   heightOf(pic)                    how high a box it wants in Help      isWide(pic)   a strip under the words, or a square beside them
// A picture of Help's last step (pic.last) never says the answer: a ? stands where it goes.
//   onCard(pic)                      the same as the QUESTION itself shows it (ask.js). No counts stand in it, for they would say the answer, and leading there is Help's; and no number that is not
//                                    the question's own: what is too much to count out one by one is a bar in parts, each with its number (never as many blocks as happen to fit); where the rows
//                                    are what is asked for, all of it, with the first row marked off. pic.total: how much it is in all when the last row is not a full one
import { glow, outline, INK } from './frame.js?v=1';
import { write, wrap, widthOf } from './type.js?v=4';
import { workOf } from '../../mathwood-valley/src/math/longwork.js';

const HOT = '#ffffff', LIT = 'rgba(150, 222, 255, 0.9)', FAINT = 'rgba(60, 140, 205, 0.2)', DEEP = 'rgba(16, 66, 112, 0.92)';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = 6.2832;
const line = (g, pts, w, c = INK.line, k = 0.7) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); glow(g, w, c, k); };
const say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: HOT, ...o });
// with g see-through by a
const faint = (g, a, f) => { g.save(); g.globalAlpha *= a; f(); g.restore(); };

// ── the things that are counted ── (many at once: one path, one fill, one line of light round them all)
const SHAPE = {
  chop: (g, x, y, s) => { g.moveTo(x - s * 0.34, y - s * 0.4); g.lineTo(x + s * 0.42, y); g.lineTo(x - s * 0.34, y + s * 0.4); g.lineTo(x - s * 0.14, y); g.closePath(); },
  block: (g, x, y, s) => { outline(x - s * 0.39, y - s * 0.39, s * 0.78, s * 0.78, { cut: [s * 0.2, 0, s * 0.2, 0] }).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); },
  berry: (g, x, y, s) => { g.moveTo(x + s * 0.36, y); g.arc(x, y, s * 0.36, 0, TAU); },
};
const FILL = { chop: ['rgba(190, 236, 255, 0.92)', '#bfe9ff'], block: ['rgba(96, 186, 250, 0.72)', '#bfe9ff'], berry: ['rgba(224, 34, 48, 0.94)', '#ffb4ac'] };
function things(g, thing, at, s, mode = 'on') {
  if (!at.length) return; const [fill, edge] = FILL[thing] || FILL.block; g.beginPath(); for (const [x, y] of at) (SHAPE[thing] || SHAPE.block)(g, x, y, s);
  if (mode === 'on') { g.fillStyle = fill; g.fill(); glow(g, clamp(s * 0.05, 0.5, 1), edge, 0.7); } else { g.fillStyle = FAINT; g.fill(); g.strokeStyle = 'rgba(88, 170, 230, 0.4)'; g.lineWidth = 0.7; g.stroke(); }
}
// how wide n things stand, a little gap after every five; and where the i-th of them is
const five = (i) => i + Math.floor(i / 5) * 0.45, wideOf = (n) => five(n - 1) + 1;

// what is gone from a bar, hatched over
const crossed = (g, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(3, 14, 30, 0.6)'; g.fill(); g.beginPath(); for (let q = x - h; q < x + w; q += 9) { g.moveTo(q, y + h); g.lineTo(q + h, y); } g.strokeStyle = 'rgba(127, 192, 238, 0.45)'; g.lineWidth = 1; g.stroke(); g.restore(); };

const DRAW = {
  // ── a trunk cut across ── its radius, or right across it, marked
  trunk(g, p, x, y, w, h) {
    const foot = p.show === 'd' || p.show === 'both' || p.show === 'half' ? 20 : p.show === 'round' ? 0 : 4, cx = x + w / 2, r = Math.min((h - foot) / 2 - 3, w / 2 - (p.show === 'round' ? 24 : 6), 62), cy = y + (h - foot) / 2, u = ' ' + p.unit;
    for (let i = 1; i <= 4; i++) faint(g, i === 4 ? 1 : 0.35, () => { g.beginPath(); for (let a = 0; a <= 48; a++) { const t = a / 48 * TAU, k = r * i / 4 * (1 + 0.025 * Math.sin(t * 3 + i) + 0.012 * Math.sin(t * 7)); g[a ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * k, cy + Math.sin(t) * k); } glow(g, i === 4 ? 1.7 : 0.8, INK.line, 0.7); });
    const S = clamp(r * 0.24, 9, 11.5), under = (t) => { const v = cy + r + 5; line(g, [[cx - r, v - 3], [cx - r, v + 3]], 1, INK.hot); line(g, [[cx + r, v - 3], [cx + r, v + 3]], 1, INK.hot); say(g, t, cx, cy + r + 19, S, { colour: HOT }); };
    if (p.show === 'round') { g.beginPath(); g.arc(cx, cy, r + 6, -2.7, 2.3); glow(g, 1.6, HOT, 1); const a = 2.3, ax = cx + Math.cos(a) * (r + 6), ay = cy + Math.sin(a) * (r + 6); line(g, [[ax + 7, ay + 4], [ax, ay], [ax + 1, ay - 8]], 1.6, HOT); say(g, p.label, cx, cy + S / 2, S + 1); return; }
    const mid = () => { g.beginPath(); g.arc(cx, cy, 2.6, 0, TAU); g.fillStyle = HOT; g.fill(); };
    if (p.show === 'd') { line(g, [[cx - r, cy], [cx + r, cy]], 1.6, HOT, 1); if (p.ticks) for (let i = 0; i <= p.d && p.d <= 24; i++) { const q = cx - r + 2 * r * i / p.d; line(g, [[q, cy - 5], [q, cy + 5]], 1.1, HOT, 0.5); if (p.d <= 12 && i < p.d) say(g, i + 1, q + r / p.d, cy - 8, clamp(r / p.d * 0.95, 4.5, 9)); } under((p.label || p.d + u)); return; }
    line(g, [[cx, cy], [cx + r, cy]], 1.6, HOT, 1); const t = p.show === 'half' ? '?' : p.label || p.r + u; say(g, t, cx + r / 2, cy - 6, S);
    if (p.show === 'both' || p.show === 'half') { line(g, [[cx - r, cy], [cx, cy]], 1.6, '#8ad6ff', 1); say(g, t, cx - r / 2, cy - 6, S, { colour: INK.hot }); under(p.d + u); } mid();
  },
  // ── a tree chopped from both sides ──
  chops(g, p, x, y, w, h) {
    const s = Math.min(25, h / 3.15 - 2), cx = x + w / 2, tw = 40, rows = (n) => Math.min(3, n); for (const k of [-1, 1]) line(g, [[cx + k * tw / 2 + k * 3, y], [cx + k * tw / 2, y + h * 0.3], [cx + k * tw / 2, y + h * 0.75], [cx + k * tw / 2 + k * 8, y + h]], 1.7);
    faint(g, 0.4, () => { for (const [a, b, c] of [[-9, 0.1, 0.5], [4, 0.3, 0.8], [11, 0.05, 0.3], [-3, 0.62, 0.95]]) line(g, [[cx + a, y + h * b], [cx + a, y + h * c]], 0.8); });
    const side = (n, k) => { const R = rows(n), at = []; for (let i = 0; i < n; i++) { const r = i % R, c = Math.floor(i / R); at.push([(tw / 2 + 17 + c * (s + 3)), y + h / 2 + (r - (R - 1) / 2) * (s + 2)]); } g.save(); g.translate(cx, 0); g.scale(k, 1); g.scale(-1, 1); things(g, 'chop', at.map(([a, b]) => [-a, b]), s); g.restore(); }; side(p.a, -1); side(p.b, 1);
  },
  // ── loose blocks to count ──
  blocks(g, p, x, y, w, h) { const top = Math.ceil(p.n / 2), low = p.n - top, s = clamp(Math.min(h / 2.15, w / (top * 1.3)), 12, 34), at = []; for (let i = 0; i < p.n; i++) { const up = i >= top, n = up ? low : top, j = up ? i - top : i; at.push([x + w / 2 + (j - (n - 1) / 2) * s * 1.3 + Math.sin(i * 2.7) * s * 0.1, y + h / 2 + (low ? (up ? -0.55 : 0.55) : 0) * s + Math.cos(i * 1.9) * s * 0.06]); } things(g, 'block', at, s * 1.08); },
  // ── counters ── one pile then the other, counted on; or some crossed out and the rest counted
  counters(g, p, x, y, w, h, k) {
    const n = p.a + (p.mode === 'add' ? p.b : 0), all = k == null, across = Math.min(10, n), R = Math.ceil(n / 10), s = clamp(Math.min(w / (wideOf(across) * 1.12), h / (R * 1.75)), 9, 30), pitch = s * 1.12, x0 = x + w / 2 - wideOf(across) * pitch / 2 + pitch / 2, y0 = y + h / 2 - (R - 1) * s * 0.87 - (p.given ? 0 : s * 0.25), at = (i) => [x0 + five(i % 10) * pitch, y0 + Math.floor(i / 10) * s * 1.74];
    const L = Array.from({ length: n }, (_, i) => i), num = (i, t, c) => { if (p.given) return; const q = at(i); say(g, t, q[0], q[1] + s * 0.98, clamp(s * 0.34, 5.5, 9.5), { colour: c || INK.hot }); };
    if (p.mode === 'count') { const m = all ? n : k; things(g, p.thing, L.slice(m).map(at), s, 'off'); things(g, p.thing, L.slice(0, m).map(at), s); L.slice(0, m).forEach((i) => num(i, i === n - 1 && p.last ? '?' : i + 1)); return; }
    if (p.mode === 'add') { const two = p.b > 0 && (all || k > 1); things(g, p.thing, L.slice(0, p.a).map(at), s, 'on'); if (two) { things(g, p.thing, L.slice(p.a).map(at), s, 'on'); const q = at(p.a), z = at(n - 1); if (q[1] === z[1]) faint(g, 0.9, () => line(g, [[q[0] - pitch * 0.42, q[1] - s * 0.62], [z[0] + pitch * 0.42, z[1] - s * 0.62]], 1.2, HOT, 0.8)); } else if (p.b) things(g, p.thing, L.slice(p.a).map(at), s, 'off'); L.slice(0, two ? n : p.a).forEach((i) => num(i, i === n - 1 && p.last && two ? '?' : i + 1, i < p.a ? INK.soft : HOT)); return; }
    const cut = p.b && (all || k > 1) ? p.b : 0, left = n - cut; things(g, p.thing, L.slice(0, left).map(at), s); faint(g, 0.5, () => things(g, p.thing, L.slice(left).map(at), s, 'off')); for (const i of L.slice(left)) { const q = at(i); line(g, [[q[0] - s * 0.4, q[1] + s * 0.4], [q[0] + s * 0.4, q[1] - s * 0.4]], 1.4, INK.hot, 0.6); } if (cut || !p.b) L.slice(0, left).forEach((i) => num(i, i === left - 1 && p.last ? '?' : i + 1)); else L.forEach((i) => num(i, i + 1));
  },
  // ── rows, the count beside each ── (its last count a ? on the last step; find: the rows are what is being found; plain: no counts; total: the last row holds only what is left of it)
  rows(g, p, x, y, w, h, k) {
    const m = k == null ? p.rows : k, all = p.total ?? p.rows * p.per, long = p.per > 24, side = p.plain ? 0 : 34, across = long ? 12 : p.per, s = clamp(Math.min((w - side) / (wideOf(across) * 1.06), h / p.rows), 7, 24), pitch = Math.min(s * 1.06, 25), W = wideOf(across) * pitch, x0 = x + (w - side - W) / 2 + pitch / 2, H = p.rows * s, y0 = y + (h - H) / 2 + s / 2, S = clamp(s * 0.5, 6.2, 10.5), on = [], off = [];
    // (more in a row than can be told apart: the row is one long piece with its number in it)
    if (long) for (let r = 0; r < p.rows; r++) { if (r >= m && p.find === 'rows') continue; const n = Math.min(p.per, all - r * p.per); g.beginPath(); g.rect(x0 - pitch / 2, y0 + r * s - s * 0.42, W * n / p.per, s * 0.84); g.fillStyle = r < m ? FILL.block[0] : FAINT; g.fill(); if (r < m) { glow(g, 0.8, FILL.block[1], 0.7); say(g, n, x0 - pitch / 2 + W * n / p.per / 2, y0 + r * s + S / 2, S, { colour: '#06304f' }); } }
    else { for (let r = 0; r < p.rows; r++) for (let i = 0; i < Math.min(p.per, all - r * p.per); i++) (r < m ? on : off).push([x0 + five(i) * pitch, y0 + r * s]); if (p.find !== 'rows') things(g, p.thing, off, s * 0.9, 'off'); things(g, p.thing, on, s * 0.9); }
    if (!p.plain) for (let r = 0; r < m; r++) { const now = r === m - 1, end = p.last && r === p.rows - 1; say(g, end && p.find !== 'rows' ? '?' : Math.min(all, (r + 1) * p.per), x0 + W - pitch / 2 + 16, y0 + r * s + S / 2, now ? S * 1.12 : S, { colour: now ? HOT : INK.soft }); }
  },
  // ── a whole in its parts ── a bar, each part about as long as it is, with its own number in it. at: [[how much, what is written in it, 'lit' | 'gone' | '']]; total: what stands over all of it; under: a word below
  whole(g, p, x, y, w, h) {
    const W = Math.min(w - 16, 420), X = x + (w - W) / 2, H = Math.min(30, h * 0.4), Y = y + (h - H) / 2 + (p.under ? 2 : 8), n = p.at.length, all = p.at.reduce((v, q) => v + q[0], 0), S = clamp(W / n * 0.34, 7, 12), least = p.at.map((q) => widthOf(String(q[1]), S) + 10);
    // (every part long enough for its number: the long ones give what the short ones need)
    const wish = p.at.map((q) => q[0] / all * W), short = wish.map((v, i) => v < least[i]), need = least.reduce((v, q, i) => v + (short[i] ? q : 0), 0), rest = wish.reduce((v, q, i) => v + (short[i] ? 0 : q), 0), L = rest > 0 && need < W ? wish.map((v, i) => (short[i] ? least[i] : v * (W - need) / rest)) : wish;
    line(g, [[X, Y - 5], [X, Y - 11], [X + W, Y - 11], [X + W, Y - 5]], 1, INK.soft); say(g, p.total, X + W / 2, Y - 16, p.total === '?' ? 12 : 11); let a = X;
    p.at.forEach(([, t, how], i) => { g.beginPath(); g.rect(a, Y, L[i], H); g.fillStyle = how === 'lit' ? 'rgba(96, 186, 250, 0.45)' : 'rgba(40, 120, 190, 0.2)'; g.fill(); if (how === 'gone') crossed(g, a, Y, L[i], H); if (i) line(g, [[a, Y], [a, Y + H]], 1, INK.soft, 0.5); say(g, t, a + L[i] / 2, Y + H / 2 + S / 2, t === '?' ? S * 1.15 : S, { colour: how === 'gone' ? INK.hot : HOT }); a += L[i]; });
    g.beginPath(); g.rect(X, Y, W, H); glow(g, 1.6, INK.line, 0.8); if (p.under) say(g, p.under, X + W / 2, Y + H + 15, 9.5, { colour: INK.hot });
  },
  // ── a slab and the blocks it is cut into ── stage a: along it; b: down it. over: what is left at its ends, in blocks
  slab(g, p, x, y, w, h, k) {
    const over = p.over || [0, 0], asp = p.asp || 1, A = (p.a + over[0]) * asp, B = p.b + over[1], left = p.hl ? widthOf(p.hl, 9.5) + 10 : 4, top = p.wl ? 17 : 3, u = Math.min((w - left - 8) / A, (h - top - 4) / B, p.stage ? 42 : 30), W = A * u, H = B * u, X = x + left + (w - left - W) / 2, Y = y + top + (h - top - H) / 2, cw = asp * u;
    g.beginPath(); g.rect(X, Y, W, H); g.fillStyle = 'rgba(40, 120, 190, 0.28)'; g.fill(); const done = p.stage === 'b' ? k ?? p.b : p.stage === 'a' ? 1 : 0, inRow = p.stage === 'a' ? k ?? p.a : p.a;
    if (done) { g.beginPath(); g.rect(X, Y, inRow * cw, done * u); g.fillStyle = 'rgba(96, 186, 250, 0.42)'; g.fill(); }
    const cut = p.cut || p.stage; if (cut) { g.beginPath(); for (let i = 1; i <= (p.stage === 'a' ? inRow : p.a); i++) if (i * cw < W - 0.5) { g.moveTo(X + i * cw, Y); g.lineTo(X + i * cw, Y + H); } if (p.stage !== 'a') for (let j = 1; j <= (p.stage === 'b' ? done : p.b); j++) if (j * u < H - 0.5) { g.moveTo(X, Y + j * u); g.lineTo(X + W, Y + j * u); } glow(g, 0.9, INK.soft, 0.5); }
    if (p.stage && (over[0] || over[1])) { faint(g, 0.55, () => { g.beginPath(); g.fillStyle = 'rgba(3, 14, 30, 0.75)'; if (over[0]) g.rect(X + p.a * cw, Y, W - p.a * cw, H); if (over[1] && p.stage === 'b') g.rect(X, Y + p.b * u, p.a * cw, H - p.b * u); g.fill(); }); }
    g.beginPath(); g.rect(X, Y, W, H); glow(g, 1.6, INK.line, 0.8); if (p.wl) say(g, p.wl, X + W / 2, Y - 6, 9.5); if (p.hl) write(g, p.hl, X - 7, Y + H / 2 + 4.5, 9.5, { align: 'right', colour: HOT });
    if (p.stage === 'a') for (let i = 0; i < inRow; i++) say(g, i + 1, X + (i + 0.5) * cw, Y + u / 2 + 3.4, clamp(u * 0.34, 5, 8.5)); if (p.stage === 'b') for (let j = 0; j < done; j++) say(g, j + 1, X + cw / 2, Y + (j + 0.5) * u + 3.4, clamp(u * 0.34, 5, 8.5));
  },
  // ── a boulder and the cubes it is cut into ── row, layer (rows going back), marks (its height), all (layer on layer)
  cubes(g, p, x, y, w, h, k) {
    const bx = 0.5, by = 0.36, u = Math.min((w - 52) / (p.a + p.b * bx), (h - 26) / (p.c + p.b * by), 27), X = x + 34 + (w - 52 - (p.a + p.b * bx) * u) / 2, Y = y + h - 18, P = (i, j, m) => [X + (i + j * bx) * u, Y - (m + j * by) * u];
    const face = (q, f, lw = 0.8, c = INK.soft) => { g.beginPath(); q.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](...v)); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } glow(g, lw, c, 0.45); };
    const box = (i, j, m, a, b, c, on) => { face([P(i, j + 0, m), P(i + a, j, m), P(i + a, j, m + c), P(i, j, m + c)], on ? 'rgba(52, 132, 200, 0.95)' : DEEP); face([P(i + a, j, m), P(i + a, j + b, m), P(i + a, j + b, m + c), P(i + a, j, m + c)], on ? 'rgba(30, 92, 152, 0.95)' : DEEP); face([P(i, j, m + c), P(i + a, j, m + c), P(i + a, j + b, m + c), P(i, j + b, m + c)], on ? 'rgba(110, 196, 250, 0.95)' : DEEP); };
    const cubes = (rows, layers, n = p.a) => { for (let m = 0; m < layers; m++) for (let j = rows - 1; j >= 0; j--) for (let i = 0; i < n; i++) box(i, j, m, 1, 1, 1, true); }, ghost = () => faint(g, 0.55, () => { for (const q of [[P(0, 0, 0), P(p.a, 0, 0), P(p.a, 0, p.c), P(0, 0, p.c), P(0, 0, 0)], [P(p.a, 0, 0), P(p.a, p.b, 0), P(p.a, p.b, p.c), P(p.a, 0, p.c)], [P(0, 0, p.c), P(0, p.b, p.c), P(p.a, p.b, p.c)]]) line(g, q, 1); });
    if (p.stage === 'whole') box(0, 0, 0, p.a, p.b, p.c, true); if (p.stage === 'row') { ghost(); cubes(1, 1, k ?? p.a); } if (p.stage === 'layer') { ghost(); cubes(k ?? p.b, 1); } if (p.stage === 'marks') { cubes(p.b, 1); ghost(); for (let m = 1; m <= p.c; m++) { const q = P(0, 0, m - 0.5); line(g, [P(-0.14, 0, m), P(0.14, 0, m)], 1.2, HOT); say(g, m, q[0] + 7, q[1] + 3.4, 8); } } if (p.stage === 'all') { ghost(); cubes(p.b, k ?? p.c); }
    const f = P(p.a / 2, 0, 0), e = P(p.a, p.b / 2, 0), l = P(0, 0, p.c / 2); say(g, p.ll, f[0], f[1] + 15, 9.5); write(g, p.wl, e[0] + 7, e[1] + 9, 9.5, { colour: HOT }); write(g, p.hl, l[0] - 7, l[1] + 4.5, 9.5, { align: 'right', colour: HOT });
  },
  // ── feet in inches ── every: cut every so many
  ruler(g, p, x, y, w, h, k) {
    const n = 12 * p.ft, W = Math.min(w - 20, 300), X = x + (w - W) / 2, Y = y + h / 2 - 12, H = 26, u = W / n; g.beginPath(); g.rect(X, Y, W, H); g.fillStyle = 'rgba(40, 120, 190, 0.3)'; g.fill(); if (p.every) { const m = k ?? n / p.every; g.beginPath(); g.rect(X, Y, m * p.every * u, H); g.fillStyle = 'rgba(96, 186, 250, 0.4)'; g.fill(); for (let i = 0; i < m; i++) say(g, p.every + ' in', X + (i + 0.5) * p.every * u, Y + H + 17, 9.5); for (let i = 1; i < m + 1 && i * p.every < n; i++) line(g, [[X + i * p.every * u, Y - 4], [X + i * p.every * u, Y + H + 4]], 1.6, HOT, 1); }
    g.beginPath(); for (let i = 1; i < n; i++) { g.moveTo(X + i * u, Y + H); g.lineTo(X + i * u, Y + H - (i % 12 ? 8 : 26)); } glow(g, 0.9, INK.soft, 0.5); g.beginPath(); g.rect(X, Y, W, H); glow(g, 1.5, INK.line, 0.8);
    const whole = Math.floor(p.ft); for (let f = 0; f < whole; f++) { say(g, '1 foot', X + (f * 12 + 6) * u, Y - 7, 9.5); if (!p.every) say(g, '12', X + (f * 12 + 6) * u, Y + H + 17, 10.5); } if (p.ft % 1) { say(g, '1/2', X + (whole * 12 + 3) * u, Y - 7, 9.5); say(g, '6', X + (whole * 12 + 3) * u, Y + H + 17, 10.5); }
  },
  // ── a bar in equal parts ── lit: how many of them are what is asked for; gone: how many are taken
  bar(g, p, x, y, w, h, k) {
    const m = k ?? p.parts, W = w - 16, X = x + 8, H = 30, Y = y + 32, u = W / p.parts, un = p.unit ? ' ' + p.unit : '', gone = p.gone || 0, build = k != null && k < p.parts && !p.last; line(g, [[X, Y - 5], [X, Y - 11], [X + W, Y - 11], [X + W, Y - 5]], 1, INK.soft); say(g, p.total + un, X + W / 2, Y - 17, 10.5);
    const from = p.parts - gone; g.beginPath(); g.rect(X, Y, W, H); g.fillStyle = 'rgba(40, 120, 190, 0.22)'; g.fill(); const on = p.lit ? p.lit : gone ? from : 0; if (on) { g.beginPath(); g.rect(X, Y, on * u, H); g.fillStyle = 'rgba(96, 186, 250, 0.5)'; g.fill(); } if (gone) crossed(g, X + from * u, Y, gone * u, H);
    if (p.parts > 1) { g.beginPath(); for (let i = 1; i < p.parts; i++) { g.moveTo(X + i * u, Y); g.lineTo(X + i * u, Y + H); } glow(g, 1, INK.soft, 0.5); } g.beginPath(); g.rect(X, Y, W, H); glow(g, 1.6, INK.line, 0.8);
    const one = p.last && p.parts > 1 && ((p.lit || 0) === 1 || p.parts - gone === 1); if (p.parts > 1) for (let i = 0; i < (build ? m : p.parts); i++) { if (i + 1 > from && i < from) continue; const S = clamp(u * 0.3, 6.5, 11); say(g, one ? '?' : p.each, X + (i + 0.5) * u, Y + H / 2 + S / 2, S, { colour: i < from ? HOT : INK.soft }); }
    if (gone) say(g, 'eaten', X + W - gone * u / 2, Y + H + 14, 8.5, { colour: INK.soft }); if (p.last && !one) { const a = X, b = X + on * u; line(g, [[a, Y + H + 5], [a, Y + H + 10], [b, Y + H + 10], [b, Y + H + 5]], 1, HOT); say(g, '?', (a + b) / 2, Y + H + 25, 11); } else if (p.lit && !p.last) say(g, 'iron', X + on * u / 2, Y + H + 14, 8.5, { colour: INK.hot }); if (p.percent && !p.last && !gone) say(g, '10%', X + u / 2, Y + H + 14, 8.5, { colour: INK.hot });
  },
  // ── the sum itself, written out ── for a question of two steps or more (the game's maker, 2027-01-01: "Just showing the math question makes it clear and they still need to do the math").
  // top: the sum; under: what it is all divided by, under a line; head: a triceratops beside it
  sum(g, p, x, y, w, h) {
    const side = p.head ? 74 : 0, room = w - side - 16, S = Math.min(20, 20 * room / Math.max(1, widthOf(p.top, 20))), W = widthOf(p.top, S), cx = x + (w - side) / 2, mid = y + h / 2; if (p.under) { say(g, p.top, cx, mid - 9, S); line(g, [[cx - W / 2 - 10, mid], [cx + W / 2 + 10, mid]], 1.5, HOT); say(g, p.under, cx, mid + S + 7, S); } else say(g, p.top, cx, mid + S * 0.36, S);
    if (p.head) triceratops(g, x + w - 38, mid + 2, 27);
  },
  // ── bushes and who eats from them ──
  bushes(g, p, x, y, w, h) {
    const L = p.groups ? p.groups.map((v) => [v, 0]) : [...Array(p.n).fill([p.each, 0]), ...Array(p.m || 0).fill([p.more, 1])], side = p.eat || p.baskets ? 76 : 0, n = L.length, u = Math.min((w - side) / n, 62), X = x + (w - side - n * u) / 2, b = y + h - 17, big = Math.min(u * 0.92, h - 18);
    L.forEach(([v, kind], i) => { const cx = X + (i + 0.5) * u, s = big * (kind ? 0.94 : 1), y0 = b - s * 0.5; g.beginPath(); for (let j = 0; j <= 40; j++) { const t = j / 40 * TAU, q = s * 0.46 * (1 + 0.09 * Math.sin(t * (kind ? 5 : 7) + i)); g[j ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * q, y0 + Math.sin(t) * q * 0.88); } g.closePath(); g.fillStyle = kind ? 'rgba(30, 80, 140, 0.55)' : 'rgba(30, 110, 160, 0.5)'; g.fill(); glow(g, 1.1, INK.line, 0.6); line(g, [[cx, b - s * 0.1], [cx, b]], 1.4);
      const few = typeof v === 'number' && v <= 10, m = few ? v : 7, at = Array.from({ length: m }, (_, j) => { const row = m <= 3 ? 0 : j < Math.ceil(m / 2) ? 0 : 1, c = row ? m - Math.ceil(m / 2) : m <= 3 ? m : Math.ceil(m / 2), q = row ? j - Math.ceil(m / 2) : j; return [cx + (q - (c - 1) / 2) * s * 0.165, y0 + (m <= 3 ? 0 : row ? 0.13 : -0.13) * s]; }); if (few) things(g, 'berry', at, clamp(s * 0.17, 5, 11)); else say(g, v, cx, y0 + 5, clamp(s * 0.25, 7, 12)); if (few && !p.groups) say(g, v, cx, b + 13, 8.5, { colour: INK.hot }); });
    const sx = x + w - side / 2 + 4; if (p.eat) { triceratops(g, sx, y + h * 0.36, 27); say(g, 'eats ' + p.eat, sx, b + 10, 9.5); } if (p.baskets) { const c = Math.min(3, p.baskets), R = Math.ceil(p.baskets / c); for (let i = 0; i < p.baskets; i++) { const q = sx + (i % c - (Math.min(c, p.baskets - Math.floor(i / c) * c) - 1) / 2) * 23, v = y + h / 2 - 8 + (Math.floor(i / c) - (R - 1) / 2) * 27; line(g, [[q - 9, v - 4], [q - 6.5, v + 9], [q + 6.5, v + 9], [q + 9, v - 4], [q - 9, v - 4]], 1.2); say(g, '?', q, v + 6, 6.5); } say(g, p.baskets + ' baskets', sx, b + 10, 8.5); }
  },
  // ── the area of a circle ── a square on its radius; three of those are about the whole of it
  area(g, p, x, y, w, h, k) {
    const r = Math.min(h / 2 - 6, 50), cx = x + r + 10, cy = y + h / 2, sq = (X, Y, s, t, on) => { g.beginPath(); g.rect(X, Y, s, s); g.fillStyle = on ? 'rgba(96, 186, 250, 0.42)' : FAINT; g.fill(); g.beginPath(); for (let i = 1; i < p.r; i++) { g.moveTo(X + s * i / p.r, Y); g.lineTo(X + s * i / p.r, Y + s); g.moveTo(X, Y + s * i / p.r); g.lineTo(X + s, Y + s * i / p.r); } faint(g, 0.55, () => glow(g, 0.7, INK.soft, 0.4)); g.beginPath(); g.rect(X, Y, s, s); glow(g, 1.4, on ? HOT : INK.line, 0.7); if (t) say(g, t, X + s / 2, Y + s / 2 + 6, 12); };
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = 'rgba(40, 120, 190, 0.25)'; g.fill(); glow(g, 1.7, INK.line, 0.8); line(g, [[cx, cy], [cx + r, cy]], 1.6, HOT, 1); if (p.stage === 1) { sq(cx, cy - r, r, p.r * p.r, true); say(g, p.r + ' in', cx + r / 2, cy + 14, 9.5); write(g, p.r + ' in', cx + r + 7, cy - r / 2 + 4, 9.5, { colour: HOT }); return; }
    say(g, p.r + ' in', cx + r / 2, cy - 5, 9); const m = k ?? 3, s = Math.min(r * 0.96, (w - 2 * r - 62) / 3); for (let i = 0; i < 3; i++) { const X = cx + r + 26 + i * (s + 10); if (i < m) sq(X, cy - s / 2, s, p.r * p.r, true); if (i < 2) say(g, '+', X + s + 5, cy + 4, 8, { colour: INK.soft }); }
  },
  // ── Mathwood's Work it out ── the sum written out, a step at a time, what is being worked said beside it
  board(g, p, x, y, w, h, k) {
    const W = workOf(p.sum), n = W.steps.length, m = k ?? n, last = p.last && m >= n, at = last ? n - 1 : m, B = W.board, s = Math.min(h / B.rows, 23), S = s * 0.56, L = B.cols * s * 0.86, X = x + 14, Y = y + (h - B.rows * s) / 2, slot = W.steps[m - 1].slot, cx = (c) => X + (c + 0.5) * s * 0.86, cy = (r) => Y + (r + 0.5) * s + S / 2;
    { const a = cx(slot.c) - s * 0.44, b = cx(slot.c + slot.w - 1) + s * 0.44; g.beginPath(); g.rect(a, Y + slot.r * s + 1, b - a, s - 2); g.fillStyle = 'rgba(80, 180, 250, 0.35)'; g.fill(); glow(g, 1, '#bfe9ff', 0.8); if (last) say(g, '?', (a + b) / 2, cy(slot.r), S); }
    for (const c of B.cells) { if (at < c.from || !c.ch.trim()) continue; const off = c.off != null && at >= c.off, small = c.kind === 'carry'; say(g, c.ch, cx(c.c), cy(c.r) + (small ? s * 0.1 : 0), small ? S * 0.72 : S, { colour: off ? INK.dim : c.from === at && at > 0 ? HOT : INK.hot, alpha: off ? 0.6 : 1 }); if (off) line(g, [[cx(c.c) - s * 0.3, cy(c.r)], [cx(c.c) + s * 0.3, cy(c.r) - S]], 0.9, INK.soft, 0.3); }
    for (const r of B.rules) { if (at < r.from) continue; const a = cx(r.c0) - s * 0.44, b = cx(r.c1) + s * 0.44, v = Y + (r.kind === 'bracket' ? r.r : r.r + 1) * s; if (r.kind === 'bracket') line(g, [[b, v], [a, v], [a - 1, v + s * 0.6], [a - 4, v + s]], 1.3, INK.hot, 0.6); else line(g, [[a, v], [b, v]], 1.3, INK.hot, 0.6); }
    return X + L + 16;                                                   // (where the words beside it may start)
  },
};
// a small triceratops's head, side on, in a few strokes
function triceratops(g, x, y, s) { const q = (L) => L.map(([a, b]) => [x + a * s, y + b * s]); line(g, q([[0.1, 0.52], [-0.45, 0.5], [-0.86, 0.34], [-0.95, 0.12], [-0.78, -0.02], [-0.42, -0.12], [-0.2, -0.26], [0.02, -0.62], [0.42, -0.86], [0.78, -0.72], [0.96, -0.36], [0.92, 0.08], [0.7, 0.42], [0.4, 0.5], [0.1, 0.52]]), 1.3); line(g, q([[-0.2, -0.24], [-0.62, -0.78], [-0.02, -0.52]]), 1.2); line(g, q([[-0.72, -0.04], [-0.84, -0.32], [-0.56, -0.09]]), 1.1); line(g, q([[0.02, -0.5], [0.2, 0], [0.12, 0.5]]), 0.9, INK.soft); line(g, q([[-0.9, 0.2], [-0.5, 0.26], [-0.28, 0.2]]), 0.9, INK.soft); g.beginPath(); g.arc(x - 0.2 * s, y - 0.03 * s, 0.05 * s, 0, TAU); g.fillStyle = HOT; g.fill(); }

export { DRAW, SHAPE, FILL };          // (a file of its own may add a picture, or a thing to count: makepics.js)
export const drawPic = (g, p, x, y, w, h, k = null) => DRAW[p.type](g, p, x, y, w, h, k);
// (the most that is counted out one by one on a card: rows, in a row, one pile)
const COUNTED = { rows: 8, per: 12, pile: 30, loose: 24 };
export function onCard(p) {
  if (p.type === 'rows') {
    const all = p.total ?? p.rows * p.per;
    if (p.count) return { ...p, plain: true };          // (the very rows are to be counted: all of them, however small)
    if (p.find === 'rows') return { type: 'whole', total: all, at: all > p.per ? [[p.per, p.per, 'lit'], [all - p.per, '...', '']] : [[all, all, 'lit']] };
    if (p.rows > COUNTED.rows || p.per > COUNTED.per) return times(p.rows, p.per);
    return { ...p, plain: true };
  }
  if (p.type === 'counters') {
    if (p.a + (p.mode === 'add' ? p.b : 0) <= COUNTED.pile) return { ...p, given: true };
    if (p.mode === 'add') return { type: 'whole', total: '?', at: [[p.a, p.a, 'lit'], [p.b, p.b, 'lit']] };
    return { type: 'whole', total: p.a, at: [[p.b, p.b, 'gone'], [p.a - p.b, '?', 'lit']].filter((q) => q[0] > 0) };
  }
  if (p.type === 'blocks' && p.n > COUNTED.loose) return { type: 'whole', total: '', at: [[p.n, p.n, 'lit']] };
  // (a sum for the worked board: its two numbers as they are in the words, and nothing worked)
  if (p.type === 'board') {
    const { op, a, b } = p.sum; if (op === 'add') return { type: 'whole', total: '?', at: [[a, a, 'lit'], [b, b, 'lit']] }; if (op === 'sub') return { type: 'whole', total: a, at: [[b, b, 'gone'], [a - b, '?', 'lit']] };
    if (op === 'div') return { type: 'whole', total: a, at: [[b, b, 'lit'], [a - b, '...', '']].filter((q) => q[0] > 0) }; return times(a, b);
  }
  if (p.type === 'bar' && p.parts > COUNTED.per && p.each) return p.total === '?' ? times(p.parts, p.each) : { type: 'whole', total: p.total + (p.unit ? ' ' + p.unit : ''), at: [[1, p.each, 'lit'], [p.parts - 1, '...', '']] };
  return p;
}
// n times as much: each with its number, and with many of them the first few and the last
function times(n, each) { const one = [1, each, 'lit'], many = n > COUNTED.rows; return { type: 'whole', total: '?', at: many ? [one, one, one, [1.4, '...', ''], one] : Array(n).fill(one), under: many ? n + ' times' : '' }; }
export const isWide = (p) => !['trunk', 'cubes', 'slab'].includes(p.type);
export const heightOf = (p) => { switch (p.type) {
  case 'rows': return clamp(p.rows * 17, 62, 158); case 'board': return clamp(workOf(p.sum).board.rows * 21, 80, 132); case 'counters': return p.a + (p.mode === 'add' ? p.b : 0) > 10 ? 96 : 62; case 'cubes': return 122; case 'slab': return clamp(20 + (p.b + (p.over?.[1] || 0)) * 36, 96, 138); case 'trunk': return p.d > 6 && p.ticks ? 124 : 112; case 'area': return 108; case 'bar': return 92; default: return p.high ?? 76; } };
// a sentence in lines: a number keeps its unit, its fraction and its "=" with it, and no line is one tiny word left over
export function flow(text, size, width) {
  const out = wrap(String(text).replace(/(\d) (?=\d+\/\d|(?:ft|in|lb)\b)/g, '$1_').replace(/= (?=[\d?])/g, '=_'), size, width), n = out.length, cut = n > 1 ? out[n - 2].lastIndexOf(' ') : -1;
  if (cut > 0 && out[n - 1].length < 5) { out[n - 1] = out[n - 2].slice(cut + 1) + ' ' + out[n - 1]; out[n - 2] = out[n - 2].slice(0, cut); }
  return out.map((t) => t.replace(/_/g, ' '));
}
// the words said beside a worked sum: [text lines] at x, no wider than w
export const beside = (g, t, x, y, w, S = 10.5) => { flow(t, S, w).forEach((q, i) => write(g, q, x, y + i * S * 1.6, S, { colour: HOT })); };
