// THE LETTERS: a typeface of single lines, cut at 45 degrees as the frames are, drawn as light the way an old instrument's
// beam draws them (no font file: each letter is a few strokes on a small grid, below).
//   write(g, text, x, y, size, { colour, weight, align, alpha })   y: the line it stands on; size: how high a capital is
//   widthOf(text, size), wrap(text, size, width) -> lines
// A stroke is pairs of digits, x then y; y 2 is the line letters stand on, 6 the top of small letters, 8 of capitals.
// A NAME can be typed in any letters a phone has (Zoë, Łucja, Søren): one with a mark is its plain letter and the mark, put over or under it (MARKS);
// words in letters that are not here at all (Мила, さくら) are the browser's own, at the same height and in the same light.
const G = {
  A: '020718384742 0545', B: '02083847463505 3544433202', C: '4738180703123243', D: '02082846442202', E: '48080242 0535', F: '480802 0535', G: '47381807031232434525', H: '0208 4248 0545', I: '0222 0828 1218', J: '48433212 0312',
  K: '0208 481542 0515', L: '080242', M: '0208254842', N: '02084248', O: '180703123243473818', P: '02083847463505', Q: '180703123243473818 2442', R: '02083847463505 2542', S: '473818070615354443321203', T: '0848 2822',
  U: '080312324348', V: '0805224548', W: '0812263248', X: '0842 4802', Y: '082548 2522', Z: '08480242',
  a: '0636454212031444', b: '0802 063645433202', c: '461605031242', d: '4842 461605031242', e: '044445361605031242', f: '38281712 0636', g: '461605031242 46413000', h: '0802 06364542', i: '0602 0807', j: '161100 1817', k: '0802 3604 1432', l: '080312',
  m: '0206566562 3632', n: '0206364542', o: '160503123243453616', p: '0006 063645433202', q: '4640 461605031242', r: '0206 041636', s: '4616051434433202', t: '18131232 0636', u: '06031242 4642', v: '062246', w: '0612365266', x: '0642 4602', y: '06031242 46413000', z: '06460242',
  0: '180703123243473818', 1: '071812 0222', 2: '07183847460242', 3: '07183847463515 354443321203', 4: '32380444', 5: '480805354443321203', 6: '4738180703123243443505', 7: '08484712', 8: '150607183847463515 1504031232434435', 9: '0312324347381807061545',
  '.': '0203', ',': '1301', ':': '0203 0506', '?': '07183847463524 2322', '!': '0804 0302', '+': '0545 2327', '-': '0535', '/': '0238', '×': '0347 0743', '=': '0444 0646', "'": '0807', '(': '18070312', ')': '08171302', '%': '0248 0817 3342', '>': '072403', '→': '0545 274523', '<': '270423', '·': '0405', ';': '1301 1615', '−': '0545', '÷': '0545 2728 2322',
};
Object.assign(G, {
  'ß': '02071838474635 354443321202', 'æ': '0636444212031444 4474756656 445362 6273', 'Æ': '0208 0888 0545 4842 4575 4282 0205', 'ø': '160503123243453616 0147', 'Ø': '180703123243473818 0149', 'œ': '160503123243453616 4474756656454352 5273', 'Œ': '180703123243473818 4888 4575 4282',
  'đ': '4842 461605031242 2757', 'Đ': '02082846442202 0525', 'ð': '3645433212031415354638 1738', 'Ð': '02082846442202 0525', 'ł': '080312 0416', 'Ł': '080242 0426', 'þ': '0800 063645433202', 'Þ': '0208 0636454333 3303', 'ı': '0602', 'ȷ': '161100', 'ŋ': '0206 0436454130', '"': '0807 1817', '&': '4214172838360503122244', '_': '0141', '#': '1218 3238 0444 0646', '*': '2428 0547 0745', '@': '3536261614243444464728180703123242',
});
const PARTS = {}, WIDE = {};
for (const [c, s] of Object.entries(G)) { PARTS[c] = s.split(' ').map((q) => { const p = []; for (let i = 0; i + 1 < q.length; i += 2) p.push([+q[i], +q[i + 1] - 2]); return p; }); WIDE[c] = Math.max(...PARTS[c].flat().map((p) => p[0])); }
const GAP = 1.75, SPACE = 2.6;
// (each mark: strokes from the middle of its letter's top, or, `under`, from the middle of the line it stands on)
const MARKS = { '\u0301': [[-0.3, 1, 0.9, 2.2]], '\u0300': [[0.3, 1, -0.9, 2.2]], '\u0302': [[-1.2, 1, 0, 2.1, 1.2, 1]], '\u030c': [[-1.2, 2.1, 0, 1, 1.2, 2.1]], '\u0308': [[-1, 1.3, -1, 1.6], [1, 1.3, 1, 1.6]], '\u0307': [[0, 1.3, 0, 1.6]], '\u0303': [[-1.4, 1.1, -0.6, 1.8, 0.6, 1.1, 1.4, 1.8]],
  '\u030a': [[0, 0.8, -0.7, 1.5, 0, 2.2, 0.7, 1.5, 0, 0.8]], '\u0304': [[-1.3, 1.4, 1.3, 1.4]], '\u0306': [[-1.2, 2.1, -0.5, 1.1, 0.5, 1.1, 1.2, 2.1]], '\u030b': [[-1, 1, -0.2, 2.2], [0.4, 1, 1.2, 2.2]], '\u0309': [[-0.6, 2.2, 0.5, 2.2, 0.5, 1.5, -0.1, 0.9]], '\u031b': [[1.4, 0, 2.4, 0.6, 2.4, 1.4]], '\u0313': [[0.3, 2, -0.3, 1]], '\u0312': [[0.3, 2, -0.3, 1]] };
const UNDER = { '\u0327': [[0, 0, 0.6, -0.8, 0, -1.5, -0.7, -1.4]], '\u0328': [[1.2, 0, 0.6, -0.9, 1.5, -1.5]], '\u0326': [[0.2, -0.8, -0.4, -1.8]], '\u0323': [[0, -1, 0, -1.3]], '\u0331': [[-1.2, -1, 1.2, -1]] };
const AS = { '\u2019': "'", '\u2018': "'", '\u02bc': "'", '\u00b4': "'", '`': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2011': '-', '\u00a0': ' ' }, MARK = /\p{M}/u;
// a letter with its marks -> its strokes, or null: not one of ours (kept once found)
function letter(c) {
  if (c in PARTS) return PARTS[c]; const d = [...c.normalize('NFD')], base = d[0], marks = d.slice(1); if (!marks.length || !marks.every((m) => MARKS[m] || UNDER[m])) return (PARTS[c] = null);
  const over = marks.some((m) => MARKS[m]), own = PARTS[over && base === 'i' ? 'ı' : over && base === 'j' ? 'ȷ' : base]; if (!own) return (PARTS[c] = null);
  const top = Math.max(...own.flat().map((p) => p[1])), mid = WIDE[base] / 2, out = own.slice(); let up = top;
  for (const m of marks) { const at = MARKS[m] ? up : 0; for (const s of MARKS[m] || UNDER[m]) { const p = []; for (let i = 0; i < s.length; i += 2) p.push([mid + s[i], at + s[i + 1]]); out.push(p); } if (MARKS[m]) up += 1.5; }
  WIDE[c] = WIDE[base]; return (PARTS[c] = out);
}
// a text's words, each a list of our letters or, where one is not ours, the words as they are for the browser's own font (words of that kind side by side stay one, so that those written from right to left keep their order)
const READ = new Map();
function read(text) {
  text = String(text); let r = READ.get(text); if (r) return r; r = [];
  for (const word of text.normalize('NFC').replace(/[\u2018\u2019\u02bc\u00b4`\u201c\u201d\u2013\u2014\u2011\u00a0]/g, (c) => AS[c]).split(' ')) {
    const cs = []; for (const c of word) if (cs.length && MARK.test(c)) cs[cs.length - 1] += c; else cs.push(c);
    if (cs.every((c) => letter(c))) r.push(cs); else if (typeof r.at(-1) === 'string') r[r.length - 1] += ' ' + word; else r.push(word);
  }
  if (READ.size > 600) READ.clear(); READ.set(text, r); return r;
}
const FONT = (size) => `500 ${size * 1.36}px system-ui, "Noto Sans", sans-serif`; let ruler = null;          // (1.36: a capital of these fonts is as high as one of ours)
const wide = (w) => { if (ruler === null) ruler = typeof document === 'undefined' ? false : document.createElement('canvas').getContext('2d'); if (!ruler) return [...w].length * 5; ruler.font = FONT(60); return ruler.measureText(w).width / 10; };
export const has = (c) => c === ' ' || !!letter(c);
export const strokes = (c) => letter(c) || undefined;
const wordWide = (w) => { if (typeof w === 'string') return wide(w) + GAP; let n = 0; for (const c of w) n += WIDE[c] + GAP; return n; };
export const widthOf = (text, size) => { const W = read(text); let w = (W.length - 1) * SPACE; for (const x of W) w += wordWide(x); return Math.max(0, w - GAP) * size / 6; };
export function write(g, text, x, y, size, o = {}) {
  const u = size / 6, w = widthOf(text, size), left = x - (o.align === 'right' ? w : o.align === 'center' ? w / 2 : 0); let at = left;
  const p = new Path2D(), plain = [];
  read(text).forEach((word, i) => {
    if (i) at += SPACE * u; if (typeof word === 'string') plain.push([word, at]);
    else { let to = at; for (const c of word) { for (const s of PARTS[c]) s.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](to + q[0] * u, y - q[1] * u)); to += (WIDE[c] + GAP) * u; } }
    at += wordWide(word) * u;
  });
  const lw = (o.weight ?? 1) * Math.max(1.15, size * 0.105), a = g.globalAlpha * (o.alpha ?? 1);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = o.colour || '#cfeaff'; if (plain.length) { g.font = FONT(size); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
  for (const [m, al] of [[4.2, 0.10], [2.3, 0.2], [1, 1]]) { g.lineWidth = lw * m; g.globalAlpha = a * al; g.stroke(p); for (const [word, to] of plain) if (m > 1) { g.lineWidth = lw * (m - 1); g.strokeText(word, to, y); } else g.fillText(word, to, y); }
  g.restore(); return w;
}
export function wrap(text, size, width) {
  const out = []; let line = '';
  for (const word of String(text).split(' ')) { const t = line ? line + ' ' + word : word; if (line && widthOf(t, size) > width) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out;
}
// (how large a line is written to go into so much room: never under 8, so what is said is kept short enough for that: sayings are tested by it)
export const fitted = (t, size, room) => Math.max(8, Math.min(size, size * room / Math.max(1, widthOf(t || '', size))));
