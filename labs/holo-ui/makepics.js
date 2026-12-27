// THE PARTS IN LIGHT, for the making questions (making.js): a stone, a stick, a vine as small shapes to count, and three pictures of a
// recipe. They join the card's own pictures (askpics.js) when this file is loaded.
//   { type: 'parts', of, in, mark, pile, two, name, twoName }   what one takes, as it stands on the screen: each kind with how many; in: that many are in
//                                    already; mark: the kind asked about, or a list of them (only it says how many); plain: none does, they are there to be counted; pile: how many of each there are; two: a second thing's
//   { type: 'tally', of, upto, from, skip, last }   its parts in one row, counted one by one (from: counted before; skip: left out)
//   { type: 'kits', of, rows, mark, find, last }    a row of its parts for each one made, the count beside each
import { DRAW, SHAPE, FILL } from './askpics.js?v=4';
import { glow, outline, INK } from './frame.js?v=1';
import { write } from './type.js?v=3';
import { MANY, units } from './recipes.js?v=6';

const TAU = 6.2832, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), path = (g, x, y, s, L) => { L.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s)); g.closePath(); };
SHAPE.stone = (g, x, y, s) => path(g, x, y, s, [[-0.4, 0.06], [-0.24, -0.27], [0.12, -0.33], [0.39, -0.1], [0.36, 0.2], [0.06, 0.32], [-0.3, 0.28]]);
SHAPE.handaxe = (g, x, y, s) => path(g, x, y, s, [[0, -0.42], [0.2, -0.14], [0.3, 0.16], [0.14, 0.36], [-0.14, 0.36], [-0.3, 0.16], [-0.2, -0.14]]);
SHAPE.stick = (g, x, y, s) => path(g, x, y, s, [[-0.42, 0.31], [-0.31, 0.42], [0.1, 0.06], [0.33, 0.02], [0.35, -0.06], [0.19, -0.05], [0.42, -0.31], [0.33, -0.4], [-0.06, -0.02]]);
SHAPE.vine = (g, x, y, s) => { g.moveTo(x + s * 0.3, y + s * 0.03); g.arc(x, y + s * 0.03, s * 0.3, 0, TAU); g.moveTo(x + s * 0.15, y + s * 0.03); g.arc(x, y + s * 0.03, s * 0.15, 0, -TAU, true); path(g, x, y, s, [[0.14, -0.2], [0.24, -0.42], [0.44, -0.42], [0.38, -0.22]]); };
SHAPE.part = (g, x, y, s) => { outline(x - s * 0.34, y - s * 0.34, s * 0.68, s * 0.68, { cut: [s * 0.2, s * 0.2, s * 0.2, s * 0.2] }).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); };
Object.assign(FILL, { stone: ['rgba(110, 176, 236, 0.85)', '#cfeaff'], handaxe: ['rgba(110, 176, 236, 0.85)', '#cfeaff'], stick: ['rgba(170, 222, 255, 0.85)', '#e2f4ff'], vine: ['rgba(110, 226, 224, 0.75)', '#c4fbf6'], part: ['rgba(96, 186, 250, 0.72)', '#bfe9ff'] });
// one shape: lit, or only its outline (still to come, or not the one asked about)
export function shape(g, id, x, y, s, k = 1) { const [fill, edge] = FILL[id] || FILL.part; g.save(); g.globalAlpha *= k ? 1 : 0.55; g.beginPath(); (SHAPE[id] || SHAPE.part)(g, x, y, s); g.fillStyle = k ? fill : 'rgba(60, 140, 205, 0.16)'; g.fill(); glow(g, clamp(s * 0.04, 0.6, 1.2), k ? edge : INK.soft, k ? 0.7 : 0.3); g.restore(); }
const asked = (p, id) => !p.mark || [].concat(p.mark).includes(id);
const say = (g, t, x, y, s, o = {}) => write(g, String(t), x, y, s, { align: 'center', colour: '#ffffff', ...o });

DRAW.parts = (g, p, x, y, w, h) => {
  const groups = p.two ? [[p.of, p.name], [p.two, p.twoName]] : [[p.of, null]], gw = w / groups.length; let seen = 0;
  groups.forEach(([of, name], i) => {
    const L = of.flatMap(([id, n]) => [...Array(n).fill(id), null]).slice(0, -1), n = L.length, gapless = L.filter(Boolean).length + (of.length - 1) * 0.55, s = Math.min(gw * 0.94 / gapless, h * (p.pile || name ? 0.56 : 0.66), 42), y0 = y + s * 0.55 + (h - s - 26) / 2, W = gapless * s; let at = x + gw * (i + 0.5) - W / 2; const mids = {};
    for (let j = 0; j < n; j++) { const id = L[j]; if (!id) { say(g, '+', at + s * 0.275, y0 + 4, 9, { colour: INK.soft }); at += s * 0.55; continue; } const on = p.in ? seen < p.in : asked(p, id); seen++; shape(g, id, at + s / 2, y0, s, on ? 1 : 0); (mids[id] ||= []).push(at + s / 2); at += s; }
    of.forEach(([id, c], j) => { const m = mids[id], cx = (m[0] + m[m.length - 1]) / 2, low = y0 + s * 0.5 + 13; if (p.pile) say(g, p.pile[j], cx, low + 2, 12.5); else if (p.plain) { if (c > 1 && s * c > 40) say(g, MANY[id] || id, cx, low, 9, { colour: INK.hot }); } else if (asked(p, id)) say(g, c > 1 && s * c > 40 ? `${c} ${MANY[id] || id}` : String(c), cx, low, 9, { colour: INK.hot }); });
    if (name) say(g, name, x + gw * (i + 0.5), y + 9, 9.5, { colour: INK.hot }); });
  if (p.pile) write(g, 'you have', x + 2, y + 9, 8.5, { colour: INK.soft });
};
DRAW.tally = (g, p, x, y, w, h, k) => {
  const L = units(p.of), n = L.length, s = clamp(Math.min(w / (n * 1.08), h / 1.5), 12, 40), x0 = x + w / 2 - (n - 1) / 2 * s * 1.08, y0 = y + h / 2 - s * 0.18, m = Math.min(p.upto, (p.skip ?? p.from) + (k ?? 99));
  L.forEach((id, i) => { const cx = x0 + i * s * 1.08, out = p.skip && i < p.skip, on = !out && i < m; shape(g, id, cx, y0, s, on ? 1 : 0); if (out) { g.beginPath(); g.moveTo(cx - s * 0.4, y0 + s * 0.4); g.lineTo(cx + s * 0.4, y0 - s * 0.4); glow(g, 1.3, INK.hot, 0.6); } if (on) say(g, p.last && i === p.upto - 1 ? '?' : i + 1 - (p.skip || 0), cx, y0 + s * 0.5 + 13, clamp(s * 0.34, 8, 11.5), { colour: i >= p.from ? '#ffffff' : INK.soft }); });
};
DRAW.kits = (g, p, x, y, w, h, k) => {
  const L = units(p.of), n = L.length, m = k ?? p.rows, s = clamp(Math.min((w - 40) / n, h / p.rows), 7, 26), pitch = Math.min(s * 1.1, 30), x0 = x + (w - 34 - n * pitch) / 2 + pitch / 2, y0 = y + (h - p.rows * s) / 2 + s / 2, S = clamp(s * 0.5, 6.2, 10.5);
  for (let r = 0; r < p.rows; r++) { if (p.find === 'rows' && r >= m) break; L.forEach((id, i) => shape(g, id, x0 + i * pitch, y0 + r * s, s * 0.96, r < m && asked(p, id) ? 1 : 0)); if (r < m) say(g, p.last && r === p.rows - 1 && p.find !== 'rows' ? '?' : (r + 1) * n, x0 + n * pitch - pitch / 2 + 14, y0 + r * s + S / 2, r === m - 1 ? S * 1.12 : S, { colour: r === m - 1 ? '#ffffff' : INK.soft }); }
};
