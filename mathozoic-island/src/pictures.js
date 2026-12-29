// EVERYONE'S PICTURE, for the slides that ask who you are: what stands on the screen until the people themselves are at the table, and the small ones on everyone's page. They
// are photographs of those very people, taken beforehand in this very room by tools/portraits.mjs with the crew kit that makes them, so the picture and the person are the same.
//   ../assets/who/all.webp          everyone who can be picked, as they are before anyone changes them, side by side in the order of rules.js `who.pick`
//   ../assets/who/<id>_<head>.webp  someone with that head: their hairs side by side in the order of rules.js `who.hairs`: a row in their own skin, then in the
//                                   lightest, a middle and the darkest of the tones; any other tone lies between two of them, and is worked out here. Asked for when it is first shown, never before
//   const P = makePictures({ onHere })     P.get(id, look) -> a canvas, or null while it is fetched (onHere() when it has come)      P.first(): the ones of everyone's page, asked for
import { CAST } from './cast.js?v=8';
import { RULES } from './rules.js?v=13';
// (CELL: dots across one of them; twice what it was since they are shown large, a face at a time)
export const CELL = 600, ROWS = [0, 3, 7];
// THE SCREEN TAKES LIGHT AWAY: what is thrown on it goes through the lens a second time (three.js ACES), and the darkest suffers most: brown hair came out black (29 of 255 as photographed, 8 on
// the screen, 30 on the head beside it). So a picture's dark half is made lighter by as much before it is put there, dark skin with it; what is bright stays, or a white coat would be one white
const STEPS = [[0, 0], [4, 13], [10, 26], [16, 36], [29, 56], [41, 74], [70, 103], [110, 138], [150, 170], [200, 209], [255, 255]];
export const LIT = Uint8ClampedArray.from({ length: 256 }, (_, c) => { const i = Math.max(1, STEPS.findIndex(([x]) => x >= c)), [a, p] = STEPS[i - 1], [b, q] = STEPS[i]; return p + (q - p) * (c - a) / (b - a); });
export function lighter(d) { for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { d[i] = LIT[d[i]]; d[i + 1] = LIT[d[i + 1]]; d[i + 2] = LIT[d[i + 2]]; } return d; }
const at = (f) => new URL('../assets/who/' + f + '.webp', import.meta.url).href, lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), back = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const c = i / 4096; return (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255; });
const hex = (h) => [1, 3, 5].map((i) => lin[parseInt(h.slice(i, i + 2), 16)]);
export function makePictures({ rules = RULES.who, onHere = () => {} } = {}) {
  const sheets = new Map(), made = new Map(), sheet = (f) => { let s = sheets.get(f); if (!s) { s = { im: new Image(), ok: false }; sheets.set(f, s); s.im.onload = () => (s.im.decode?.() ?? Promise.resolve()).catch(() => {}).then(() => { s.ok = true; onHere(); }); s.im.src = at(f); } return s.ok ? s.im : null; };
  const lit = (g) => { const I = g.getImageData(0, 0, CELL, CELL); lighter(I.data); g.putImageData(I, 0, 0); };
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = CELL; return c; };
  const P = {
    first() { sheet('all'); },
    get(id, look) {
      const C = CAST[id], asMade = look.head === C.head && look.hair === C.hair && look.tone == null, key = [id, look.head, look.hair, asMade ? 'as made' : look.tone ?? 'own'].join('|'); if (made.has(key)) return made.get(key);
      if (made.size > 160) made.clear(); const c = canvas(), g = c.getContext('2d', { willReadFrequently: true });
      if (asMade) { const im = sheet('all'); if (!im) return null; g.drawImage(im, rules.pick.indexOf(id) * CELL, 0, CELL, CELL, 0, 0, CELL, CELL); lit(g); made.set(key, c); return c; }
      const im = sheet(id + '_' + look.head); if (!im) return null; const x = Math.max(0, rules.hairs[C.body].indexOf(look.hair)) * CELL; if (look.tone == null) { g.drawImage(im, x, 0, CELL, CELL, 0, 0, CELL, CELL); lit(g); made.set(key, c); return c; }
      const t = look.tone, hi = Math.max(1, ROWS.findIndex((r) => r >= t)), row = (r) => { g.clearRect(0, 0, CELL, CELL); g.drawImage(im, x, (r + 1) * CELL, CELL, CELL, 0, 0, CELL, CELL); return g.getImageData(0, 0, CELL, CELL); };
      // (between the two rows on either side of it, channel by channel, as far as the skin itself lies between theirs)
      const A = row(hi - 1), B = row(hi), a = hex(rules.tones[ROWS[hi - 1]]), b = hex(rules.tones[ROWS[hi]]), q = hex(rules.tones[t]), k = q.map((v, i) => Math.max(0, Math.min(1, (v - a[i]) / (b[i] - a[i] || 1)))), d = A.data, e = B.data; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; for (let j = 0; j < 3; j++) d[i + j] = back[(lin[d[i + j]] * (1 - k[j]) + lin[e[i + j]] * k[j]) * 4096 + 0.5 | 0]; }
      lighter(d); g.putImageData(A, 0, 0); made.set(key, c); return c;
    },
  };
  return P;
}
