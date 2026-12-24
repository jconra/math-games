// THE FRAME every hologram panel shares: thin glowing lines that step in and out along the edge, every step and corner cut
// at 45 degrees (the game's maker: "I do like the style of the lines that go in and out along the border with the 45 degree
// angles"). One function makes the outline from a few numbers; the panels, tabs, buttons, slots and the storage bar all
// come from it, so they are one family.
//   outline(x, y, w, h, spec) -> [[x, y], ...] closed, clockwise from the top left, only level, upright and 45 degree lines
//     spec.cut    how much each corner is cut: one number or [top left, top right, bottom right, bottom left]
//     spec.steps  { top, right, bottom, left }: each a list of [from, to, d], along the edge in pixels (less than 0: from
//                 its far end; top and bottom run left to right, left and right run top to bottom); d: how far the line
//                 steps out (+) or in (-) there
//   drawFrame(g, x, y, w, h, spec)  fills it with see-through blue and strokes it: a soft wide glow, a bright thin line,
//     a second fainter line inside, and a thick bright bar along the steps named in spec.lit ('top0', 'left1', ...)

export const INK = { line: '#58bdff', hot: '#e6f7ff', text: '#cfeaff', soft: '#7fc0ee', dim: '#3d86bd', film: [5, 26, 52] };

export function outline(x, y, w, h, spec = {}) {
  const c = Array.isArray(spec.cut) ? spec.cut : Array(4).fill(spec.cut ?? 14), S = spec.steps || {};
  const pts = [];
  // one edge in its own terms: t along it (0 .. L), o outward
  const edge = (L, a, b, steps, put, back) => {
    const list = (steps || []).map(([f, t, d]) => [f < 0 ? L + f : f, t <= 0 ? L + t : t, d]).sort((p, q) => p[0] - q[0]);
    const line = [[a, 0]];
    for (const [f, t, d] of list) { const k = Math.abs(d); line.push([f, 0], [f + k, d], [t - k, d], [t, 0]); }
    line.push([L - b, 0]); if (back) line.reverse(); for (const [t, o] of line) pts.push(put(t, o));
  };
  edge(w, c[0], c[1], S.top, (t, o) => [x + t, y - o]);
  edge(h, c[1], c[2], S.right, (t, o) => [x + w + o, y + t]);
  edge(w, c[3], c[2], S.bottom, (t, o) => [x + t, y + h + o], true);
  edge(h, c[0], c[3], S.left, (t, o) => [x - o, y + t], true);
  return pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.abs(p[0] - q[0]) > 1e-6 || Math.abs(p[1] - q[1]) > 1e-6; });
}
const trace = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
// a line of light: wide and faint, then thin and bright (cheaper than a blur, and it keeps its corners)
export function glow(g, w = 1.4, colour = INK.line, k = 1) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = colour; const a = g.globalAlpha;
  for (const [m, al] of [[8, 0.07], [4.5, 0.13], [2.4, 0.26], [1, 1]]) { g.lineWidth = w * m; g.globalAlpha = a * al * (m > 1 ? k : 1); g.stroke(); }
  g.restore();
}
export function drawFrame(g, x, y, w, h, spec = {}) {
  const pts = outline(x, y, w, h, spec), f = INK.film, film = spec.film ?? 0.6;
  if (film) {
    trace(g, pts); const G = g.createLinearGradient(0, y, 0, y + h);
    G.addColorStop(0, `rgba(${f}, ${film * 0.86})`); G.addColorStop(0.55, `rgba(${f}, ${film})`); G.addColorStop(1, `rgba(${f[0] + 8}, ${f[1] + 34}, ${f[2] + 62}, ${film})`);
    g.fillStyle = G; g.fill();
    // (a fine graticule in the film, as an instrument's glass has)
    if (spec.grid !== 0) { g.save(); g.clip(); g.strokeStyle = 'rgba(88, 189, 255, 0.055)'; g.lineWidth = 1; g.beginPath(); const s = spec.grid || 22; for (let i = x + s; i < x + w; i += s) { g.moveTo(i, y - 40); g.lineTo(i, y + h + 40); } for (let j = y + s; j < y + h; j += s) { g.moveTo(x - 40, j); g.lineTo(x + w + 40, j); } g.stroke(); g.restore(); }
  }
  trace(g, pts); glow(g, spec.line ?? 1.5, INK.line);
  // the second line, inside, fainter: the same outline drawn smaller, broken where the lit bars are
  if (spec.inner !== 0 && w > 90 && h > 60) {
    const m = spec.inner ?? 7, c = Array.isArray(spec.cut) ? spec.cut : Array(4).fill(spec.cut ?? 14), shift = (l) => (l || []).map(([a, b, d]) => [a < 0 ? a + m : a - m + (d > 0 ? 3 : -3), b <= 0 ? b + m : b - m + (d > 0 ? -3 : 3), d]), S = spec.steps || {};
    trace(g, outline(x + m, y + m, w - 2 * m, h - 2 * m, { cut: c.map((v) => Math.max(0, v - m * 0.4)), steps: { top: shift(S.top), right: shift(S.right), bottom: shift(S.bottom), left: shift(S.left) } }));
    g.save(); g.globalAlpha *= 0.42; g.strokeStyle = INK.dim; g.lineWidth = 1; g.stroke(); g.restore();
  }
  for (const name of spec.lit || []) {
    const m = /^(top|right|bottom|left)(\d+)$/.exec(name), st = m && spec.steps[m[1]][+m[2]]; if (!st) continue;
    const across = m[1] === 'top' || m[1] === 'bottom', L = across ? w : h, k = Math.abs(st[2]), a = (st[0] < 0 ? L + st[0] : st[0]) + k + 3, b = (st[1] <= 0 ? L + st[1] : st[1]) - k - 3, o = st[2];
    const P = (t) => (m[1] === 'top' ? [x + t, y - o] : m[1] === 'bottom' ? [x + t, y + h + o] : m[1] === 'left' ? [x - o, y + t] : [x + w + o, y + t]);
    trace(g, [P(a), P(b)], false); glow(g, 3.4, '#8ad6ff', 1.2);
  }
}
// a tab over a panel's top edge, its right side running down at 45 degrees; `on`: the one that is open
export function drawTab(g, x, y, w, h, on) {
  const pts = [[x, y + h], [x, y + 9], [x + 9, y], [x + w - h, y], [x + w, y + h]];
  trace(g, pts); g.fillStyle = on ? 'rgba(38, 120, 185, 0.62)' : 'rgba(5, 26, 52, 0.5)'; g.fill();
  trace(g, pts, false); g.save(); if (!on) g.globalAlpha *= 0.55; glow(g, on ? 1.6 : 1, INK.line, on ? 1 : 0.5); g.restore();
}
// a button: two opposite corners cut. state: 'hot' under the pointer, 'off' nothing to do
export function drawButton(g, x, y, w, h, state = '') {
  const c = Math.min(11, h * 0.34), pts = outline(x, y, w, h, { cut: [c, 0, c, 0] });
  trace(g, pts); g.fillStyle = state === 'hot' ? 'rgba(80, 180, 250, 0.5)' : state === 'off' ? 'rgba(5, 26, 52, 0.25)' : 'rgba(26, 92, 150, 0.45)'; g.fill();
  trace(g, pts); g.save(); if (state === 'off') g.globalAlpha *= 0.35; glow(g, state === 'hot' ? 1.8 : 1.1, state === 'hot' ? '#bfe9ff' : INK.line, state === 'hot' ? 1 : 0.6); g.restore();
}
// a slot: no box, a pad of light at its foot with the thing standing over it, and its corners marked
export function drawSlot(g, x, y, s, state = '') {
  const c = s * 0.13, full = state !== 'empty', hot = state === 'hot', on = state === 'on';
  if (full) { const G = g.createLinearGradient(0, y + s, 0, y); G.addColorStop(0, `rgba(70, 170, 245, ${hot ? 0.5 : on ? 0.4 : 0.2})`); G.addColorStop(0.55, `rgba(40, 120, 200, ${hot ? 0.2 : 0.07})`); G.addColorStop(1, 'rgba(40, 120, 200, 0)'); g.fillStyle = G; trace(g, outline(x, y, s, s, { cut: [c, 0, c, 0] })); g.fill(); }
  g.save(); g.globalAlpha *= hot || on ? 1 : full ? 0.7 : 0.26;
  const pts = outline(x, y, s, s, { cut: [c, 0, c, 0] }); trace(g, pts);
  if (hot || on) glow(g, 1.3, hot ? '#bfe9ff' : INK.line, 0.9); else { g.strokeStyle = INK.dim; g.lineWidth = 0.9; g.stroke(); }
  if (full) { g.beginPath(); g.moveTo(x + s * 0.24, y + s - 1.5); g.lineTo(x + s * 0.76, y + s - 1.5); glow(g, 1.6, hot ? '#e6f7ff' : '#8ad6ff', 0.9); }
  g.restore();
}
