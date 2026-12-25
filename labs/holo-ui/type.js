// THE LETTERS: a typeface of single lines, cut at 45 degrees as the frames are, drawn as light the way an old instrument's
// beam draws them (no font file: each letter is a few strokes on a small grid, below).
//   write(g, text, x, y, size, { colour, weight, align, alpha })   y: the line it stands on; size: how high a capital is
//   widthOf(text, size), wrap(text, size, width) -> lines
// A stroke is pairs of digits, x then y; y 2 is the line letters stand on, 6 the top of small letters, 8 of capitals.
const G = {
  A: '020718384742 0545', B: '02083847463505 3544433202', C: '4738180703123243', D: '02082846442202', E: '48080242 0535', F: '480802 0535', G: '47381807031232434525', H: '0208 4248 0545', I: '0222 0828 1218', J: '48433212 0312',
  K: '0208 481542 0515', L: '080242', M: '0208254842', N: '02084248', O: '180703123243473818', P: '02083847463505', Q: '180703123243473818 2442', R: '02083847463505 2542', S: '473818070615354443321203', T: '0848 2822',
  U: '080312324348', V: '0805224548', W: '0812263248', X: '0842 4802', Y: '082548 2522', Z: '08480242',
  a: '0636454212031444', b: '0802 063645433202', c: '461605031242', d: '4842 461605031242', e: '044445361605031242', f: '38281712 0636', g: '461605031242 46413000', h: '0802 06364542', i: '0602 0807', j: '161100 1817', k: '0802 3604 1432', l: '080312',
  m: '0206566562 3632', n: '0206364542', o: '160503123243453616', p: '0006 063645433202', q: '4640 461605031242', r: '0206 041636', s: '4616051434433202', t: '18131232 0636', u: '06031242 4642', v: '062246', w: '0612365266', x: '0642 4602', y: '06031242 46413000', z: '06460242',
  0: '180703123243473818', 1: '071812 0222', 2: '07183847460242', 3: '07183847463515 354443321203', 4: '32380444', 5: '480805354443321203', 6: '4738180703123243443505', 7: '08484712', 8: '150607183847463515 1504031232434435', 9: '0312324347381807061545',
  '.': '0203', ',': '1301', ':': '0203 0506', '?': '07183847463524 2322', '!': '0804 0302', '+': '0545 2327', '-': '0535', '/': '0238', '×': '0347 0743', '=': '0444 0646', "'": '0807', '(': '18070312', ')': '08171302', '%': '0248 0817 3342', '>': '072403', '<': '270423', '·': '0405', ';': '1301 1615', '−': '0545', '÷': '0545 2728 2322',
};
const PARTS = {}, WIDE = {};
for (const [c, s] of Object.entries(G)) { PARTS[c] = s.split(' ').map((q) => { const p = []; for (let i = 0; i + 1 < q.length; i += 2) p.push([+q[i], +q[i + 1] - 2]); return p; }); WIDE[c] = Math.max(...PARTS[c].flat().map((p) => p[0])); }
const GAP = 1.75, SPACE = 2.6;
export const has = (c) => c === ' ' || c in PARTS;
export const strokes = (c) => PARTS[c];
export const widthOf = (text, size) => { let w = 0; for (const c of String(text)) w += c === ' ' ? SPACE : (WIDE[c] ?? 4) + GAP; return Math.max(0, w - GAP) * size / 6; };
export function write(g, text, x, y, size, o = {}) {
  const u = size / 6, w = widthOf(text, size); let at = x - (o.align === 'right' ? w : o.align === 'center' ? w / 2 : 0);
  const p = new Path2D();
  for (const c of String(text)) {
    if (c === ' ') { at += SPACE * u; continue; }
    for (const s of PARTS[c] || PARTS['?']) s.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](at + q[0] * u, y - q[1] * u));
    at += ((WIDE[c] ?? 4) + GAP) * u;
  }
  const lw = (o.weight ?? 1) * Math.max(1.15, size * 0.105), a = g.globalAlpha * (o.alpha ?? 1);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = o.colour || '#cfeaff';
  for (const [m, al] of [[4.2, 0.10], [2.3, 0.2], [1, 1]]) { g.lineWidth = lw * m; g.globalAlpha = a * al; g.stroke(p); }
  g.restore(); return w;
}
export function wrap(text, size, width) {
  const out = []; let line = '';
  for (const word of String(text).split(' ')) { const t = line ? line + ' ' + word : word; if (line && widthOf(t, size) > width) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out;
}
