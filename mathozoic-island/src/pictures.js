// EVERYONE'S PICTURE, for the slides that ask who you are: what stands on the screen until the people themselves are at the table, and the small ones on everyone's page. They
// are photographs of those very people, taken beforehand in this very room by tools/portraits.mjs with the crew kit that makes them, so the picture and the person are the same.
//   ../assets/who/all.webp          everyone who can be picked, as they are before anyone changes them, side by side in the order of rules.js `who.pick`
//   ../assets/who/<id>_<head>.webp  someone with that head: their hairs side by side in the order of rules.js `who.hairs`: a row in their own skin, then in the
//                                   lightest, a middle and the darkest of the tones; any other tone lies between two of them, and is worked out here. Asked for when it is first shown, never before
//                                   Their hair is black in all of those. Two rows more: how much light the hair gives back for its colour, and how much the brows and the beard do: the colour picked is laid on by them
//   const P = makePictures({ onHere })     P.get(id, look) -> a canvas, or null while it is fetched (onHere() when it has come)      P.first(): the ones of everyone's page, asked for
import { CAST } from './cast.js?v=8';
import { RULES } from './rules.js?v=13';
const FACE_HAIR = { light: 0.55, from: 0.03, to: 0.4 };          // (crew.js FACE_HAIR's: tests/who.test.mjs holds the two together)
// (CELL: dots across one of them; twice what it was since they are shown large, a face at a time)
export const CELL = 600, ROWS = [0, 3, 7], HAIR = ROWS.length + 1, BROWS = HAIR + 1;
// THE COLOUR OF THE HAIR. The room's light is added up before the lens (three.js ACES), so a photograph is taken back through it (before), the hair's light added, and sent through again (through).
// What a row of light holds: the light given back by hair of the colour 1, its root, MATTE of it being all of 255. FACE: the brows' and beard's own share of the colour, as crew.js FACE_HAIR has it
export const MATTE = 6;
export function through(p) { const [r, g, b] = p, v = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b]; for (let i = 0; i < 3; i++) v[i] = (v[i] * (v[i] + 0.0245786) - 0.000090537) / (v[i] * (0.983729 * v[i] + 0.432951) + 0.238081); p[0] = 1.60475 * v[0] - 0.53108 * v[1] - 0.07367 * v[2]; p[1] = -0.10208 * v[0] + 1.10813 * v[1] - 0.00605 * v[2]; p[2] = -0.00327 * v[0] - 0.07276 * v[1] + 1.07602 * v[2]; for (let i = 0; i < 3; i++) p[i] = Math.max(0, Math.min(1, p[i])); return p; }
export function before(p) { const [r, g, b] = p, v = [0.6430383 * r + 0.3111868 * g + 0.0457755 * b, 0.0592687 * r + 0.9314365 * g + 0.0092949 * b, 0.0059619 * r + 0.0639290 * g + 0.9301186 * b]; for (let i = 0; i < 3; i++) { const y = Math.min(0.985, Math.max(0, v[i])), A = 1 - 0.983729 * y, B = 0.0245786 - 0.432951 * y; v[i] = (-B + Math.sqrt(B * B + 4 * A * (0.000090537 + 0.238081 * y))) / (2 * A); } p[0] = 1.7647410 * v[0] - 0.6757778 * v[1] - 0.0889632 * v[2]; p[1] = -0.1470279 * v[0] + 1.1602515 * v[1] - 0.0132236 * v[2]; p[2] = -0.0363368 * v[0] - 0.1624364 * v[1] + 1.1987732 * v[2]; return p; }
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const browOf = (c, F = FACE_HAIR) => { const k = ease(F.from, F.to, Math.max(...c)); return [1.08, 1, 0.86].map((w, i) => c[i] * (1 + (F.light * w - 1) * k)); };
// THE SCREEN TAKES LIGHT AWAY: what is thrown on it goes through the lens a second time (three.js ACES), and the darkest suffers most: brown hair came out black (29 of 255 as photographed, 8 on
// the screen, 30 on the head beside it). So a picture's dark half is made lighter by as much before it is put there, dark skin with it; what is bright stays, or a white coat would be one white
const STEPS = [[0, 0], [4, 13], [10, 26], [16, 36], [29, 56], [41, 74], [70, 103], [110, 138], [150, 170], [200, 209], [255, 255]];
export const LIT = Uint8ClampedArray.from({ length: 256 }, (_, c) => { const i = Math.max(1, STEPS.findIndex(([x]) => x >= c)), [a, p] = STEPS[i - 1], [b, q] = STEPS[i]; return p + (q - p) * (c - a) / (b - a); });
export function lighter(d) { for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { d[i] = LIT[d[i]]; d[i + 1] = LIT[d[i + 1]]; d[i + 2] = LIT[d[i + 2]]; } return d; }
const at = (f) => new URL('../assets/who/' + f + '.webp?v=2', import.meta.url).href, lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), back = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const c = i / 4096; return (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255; });
export const hex = (h) => [1, 3, 5].map((i) => lin[parseInt(h.slice(i, i + 2), 16)]);
// the hair's light for this colour, laid on a photograph with black hair: d the picture, T the hair's row, W the brows' and beard's (dots, as getImageData gives them)
export function dye(d, T, W, col) { const f = browOf(col), p = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3] || T[i] + T[i + 1] + T[i + 2] + W[i] + W[i + 1] + W[i + 2] < 4) continue; for (let j = 0; j < 3; j++) p[j] = lin[d[i + j]]; before(p); for (let j = 0; j < 3; j++) p[j] = Math.max(0, p[j] + MATTE * (col[j] * (T[i + j] / 255) ** 2 + f[j] * (W[i + j] / 255) ** 2)); through(p); for (let j = 0; j < 3; j++) d[i + j] = back[p[j] * 4096 + 0.5 | 0]; } return d; }
export function makePictures({ rules = RULES.who, onHere = () => {} } = {}) {
  const sheets = new Map(), made = new Map(), sheet = (f) => { let s = sheets.get(f); if (!s) { s = { im: new Image(), ok: false }; sheets.set(f, s); s.im.onload = () => (s.im.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => { s.ok = true; onHere(); }); s.im.src = at(f); } return s.ok ? s.im : null; };
  const lit = (g) => { const I = g.getImageData(0, 0, CELL, CELL); lighter(I.data); g.putImageData(I, 0, 0); };
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = CELL; return c; };
  // (a skin between two of the rows, channel by channel, as far as it lies between theirs itself)
  const skinned = (t, row) => { const hi = Math.max(1, ROWS.findIndex((r) => r >= t)), A = row(hi), B = row(hi + 1), a = hex(rules.tones[ROWS[hi - 1]]), b = hex(rules.tones[ROWS[hi]]), k = hex(rules.tones[t]).map((v, i) => Math.max(0, Math.min(1, (v - a[i]) / (b[i] - a[i] || 1)))), d = A.data, e = B.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) for (let j = 0; j < 3; j++) d[i + j] = back[(lin[d[i + j]] * (1 - k[j]) + lin[e[i + j]] * k[j]) * 4096 + 0.5 | 0]; return A; };
  const P = {
    first() { sheet('all'); },
    get(id, look) {
      const C = CAST[id], asMade = look.head === C.head && look.hair === C.hair && look.tone == null && look.tint == null, key = [id, look.head, look.hair, asMade ? 'as made' : (look.tone ?? 'own') + ' ' + (look.tint ?? 'own')].join('|'); if (made.has(key)) return made.get(key);
      if (made.size > 160) made.clear(); const c = canvas(), g = c.getContext('2d', { willReadFrequently: true });
      if (asMade) { const im = sheet('all'); if (!im) return null; g.drawImage(im, rules.pick.indexOf(id) * CELL, 0, CELL, CELL, 0, 0, CELL, CELL); lit(g); made.set(key, c); return c; }
      const im = sheet(id + '_' + look.head); if (!im) return null; const x = Math.max(0, rules.hairs[C.body].indexOf(look.hair)) * CELL, row = (r) => { g.clearRect(0, 0, CELL, CELL); g.drawImage(im, x, r * CELL, CELL, CELL, 0, 0, CELL, CELL); return g.getImageData(0, 0, CELL, CELL); };
      const T = row(HAIR).data, W = row(BROWS).data, I = look.tone == null ? row(0) : skinned(look.tone, row); dye(I.data, T, W, hex(rules.tints[look.tint] || C.colours.hair)); lighter(I.data); g.putImageData(I, 0, 0); made.set(key, c); return c;
    },
  };
  return P;
}
