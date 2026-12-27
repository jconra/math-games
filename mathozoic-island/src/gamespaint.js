// WHO IS PLAYING: "Welcome back" when more than one island is kept (slides.js backFor): a card for each, the one played last first: who you are in it and who goes with you, their pictures (pictures.js),
// the name, the day, and the sign of how risky it is; and a last, smaller card for a new game. A small x in a card's corner asks whether that island is to be given up: the
// question comes up over them all, with whose it is and two buttons, "Give it up" and "Keep it". Painted flat, as every slide is (slidepaint.js); asked for only when there is more than one. No page here.
// HELD UPRIGHT a phone shows the whole sheet not much over three hundred dots wide: the cards then lie two and two in the middle half of it, MIDDLE, and the view goes nearer, to just that (picking.js).
//   placesFor(n, up)   -> where the cards lie on the sheet, n games and then the new one: [{ x, y, w, h }]; .cols how many stand in a row; up: held upright (tests/players.test.mjs)
//   paintGames(tools, slide, state)     state.games: { sure: { id, lit: 'give' | 'keep' } or null (the question about that one is up), says: true (told that there is no more room), up,
//                                       picture(id, look) }. What can be pressed: a card's number, { x: id }; while the question is up { give: id }, { keep: id } and nothing else
import { SEVERAL } from './slides.js?v=4';
import { drawSign } from './risksigns.js?v=1';
const W = 1600, SIDE = 56, GAP = 26, RED = '#ff9a8a'; export const MOST = 7;          // (more than that can only have been made by an address: the ones played last are shown)
export const MIDDLE = [396, 1204];
export function placesFor(n, up = false) {
  if (up) { const out = [], gap = 18, x0 = MIDDLE[0] + 6, w = (MIDDLE[1] - MIDDLE[0] - 12 - gap) / 2, y0 = 108, high = 584, low = n % 2 ? 0 : 92, rows = Math.ceil(n / 2), h = (high - (low ? low + gap : 0) - gap * (rows - 1)) / rows; out.cols = 2; for (let i = 0; i < n + (low ? 0 : 1); i++) out.push({ x: x0 + (i % 2) * (w + gap), y: y0 + Math.floor(i / 2) * (h + gap), w, h }); if (low) out.push({ x: x0, y: y0 + high - low, w: 2 * w + gap, h: low }); else { const p = out[n], s = p.h > 200 ? 0.1 : 0.06; p.x += p.w * s; p.w *= 1 - 2 * s; p.y += p.h * s; p.h *= 1 - 2 * s; } return out; }
  const out = [], one = n <= 3, y0 = one ? 160 : 122, high = one ? 494 : 542; out.cols = one ? n + 1 : Math.ceil((n + 1) / 2);
  if (one) { const last = n === 2 ? 320 : 266, w = (W - 2 * SIDE - GAP * n - last) / n; for (let i = 0; i < n; i++) out.push({ x: SIDE + i * (w + GAP), y: y0, w, h: high }); out.push({ x: W - SIDE - last, y: y0 + 74, w: last, h: high - 148 }); return out; }
  const w = (W - 2 * SIDE - GAP * (out.cols - 1)) / out.cols, h = (high - GAP) / 2; for (let i = 0; i <= n; i++) { const c = i % out.cols, r = Math.floor(i / out.cols), s = i === n ? [w * 0.14, h * 0.14] : [0, 0]; out.push({ x: SIDE + c * (w + GAP) + s[0], y: y0 + r * (h + GAP) + s[1], w: w - 2 * s[0], h: h - 2 * s[1] }); } return out;
}
const put = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
export function paintGames({ g, L, LOOKS, text, fits, area, W, H }, S, st) {
  const bright = L === LOOKS.B, { sure, says, picture, up = false } = st.games, places = placesFor(S.games.length, up), ink = bright ? '#ffffff' : 'rgba(6,26,44,.96)', high = !up && S.games.length <= 3, press = sure ? () => {} : area;
  text(S.big, up ? MIDDLE[0] + 12 : SIDE + 8, high ? 124 : up ? 84 : 92, high ? 92 : 74, { bold: true, wide: up ? MIDDLE[1] - MIDDLE[0] - 24 : W - 2 * SIDE });
  const sheet = (p, on, c, dull) => { g.globalAlpha = 1; g.fillStyle = bright ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.82)'; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 24); g.fill(); g.fillStyle = on ? L.cardOn : L.card; g.fill(); g.strokeStyle = c || (on ? L.hot : L.line); g.lineWidth = on ? 9 : 3; if (dull) g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; };
  const face = (who, x, y, w, h, r) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = bright ? 'rgba(11,127,196,.16)' : 'rgba(150,215,255,.13)'; g.fillRect(x, y, w, h); const q = picture(who.id, who); if (q) { const k = Math.max(w / q.width, h / q.height), a = q.width * k, b = q.height * k; g.drawImage(q, x + (w - a) / 2, y + h - b, a, b); } g.restore(); };
  // (one size for all the names, so that the longest still fits. tall: the pictures over the name; side: beside it, where a card is low, and the x has a strip of its own at the end of it)
  const P0 = places[0], tall = P0.h > 400, side = P0.h < 200, FACE = Math.min(112, P0.h - 26), room = side ? P0.w - FACE - 31 - 74 : tall ? P0.w - 56 : P0.w - 44, names = Math.max(30, fits(S.games.map((q) => q.name), tall ? 68 : side ? 54 : 58, room, true));
  S.games.forEach((q, i) => {
    const p = places[i], on = i === st.lit, asked = sure && sure.id === q.id; sheet(p, on, asked ? RED : null);
    const day = put(SEVERAL.day, q), sign = !!q.scare; let xs;
    if (tall) {
      const F = Math.min(236, p.w * 0.6), f = F * 0.5, x = p.x + (p.w - F - f - 10) / 2; face(q.me, x, p.y + 20, F, F, 20); face(q.partner, x + F + 10, p.y + 20 + F - f, f, f, 14); const m = p.x + p.w / 2;
      text(q.name, m, p.y + 326, names, { bold: true, align: 'center' }); g.font = `700 60px sans-serif`; const w = sign ? 126 : 0; text(day, m + w / 2, p.y + 397, 60, { bold: true, align: 'center', wide: room - w }); if (sign) { const dw = Math.min(room - w, g.measureText(day).width); drawSign(g, q.scare, m - dw / 2, p.y + 375, 64, L.line, ink); }
      text(put(SEVERAL.with, { name: q.partner.name }), m, p.y + 460, 42, { c: L.soft, align: 'center', wide: room }); xs = 42;
    } else if (side) {
      const x = p.x + 13 + FACE + 18, y = p.y + p.h / 2; face(q.me, p.x + 13, p.y + (p.h - FACE) / 2, FACE, FACE, 16); text(q.name, x, y - 8, names, { bold: true, wide: room }); text(day, x, y + 46, 46, { bold: true, wide: sign ? room - 24 : room }); if (sign) drawSign(g, q.scare, p.x + p.w - 46, y + 30, 46, L.line, ink); xs = 30;
    } else {
      // (smaller: the two pictures and the sign in one row, the name under them as wide as the card, so that it can be read on a phone)
      const z = Math.min(1, p.h / 258), F = 114 * z, f = 76 * z, x = p.x + 16, y = p.y + 14 * z; face(q.me, x, y, F, F, 16); face(q.partner, x + F + 10, y + F - f, f, f, 12); if (sign) drawSign(g, q.scare, p.x + p.w - 58, p.y + 220 * z, 58, L.line, ink);
      text(q.name, x + 4, p.y + 182 * z, Math.min(names, 58 * z), { bold: true, wide: room }); text(day, x + 4, p.y + 240 * z, 56 * z, { bold: true, wide: room - 84 }); xs = 36;
    }
    // (its x: a good deal larger to press than to see: an upright phone shows the whole slide not much over three hundred dots wide. The day is as large as it is for the same reason)
    const cx = p.x + p.w - xs - (side ? 8 : 14), cy = p.y + xs + (side ? 8 : 12), r = xs * 0.42; if (says) { g.strokeStyle = RED; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, xs * 0.86, 0, 7); g.stroke(); } g.strokeStyle = says ? RED : L.soft; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke();
    press({ x: q.id }, p.x + p.w - (side ? 92 : 176), p.y, side ? 92 : 176, tall ? 160 : side ? p.h * 0.62 : 128); press(i, p.x, p.y, p.w, p.h);
  });
  // a new one, or that there is no more room
  const n = S.games.length, p = places[n], on = st.lit === n, m = p.x + p.w / 2, small = S.full ? SEVERAL.full : SEVERAL.fresh, hi = p.h > 300, flat = p.h < 100; sheet(p, on, S.full && says ? RED : null, S.full && !on); g.globalAlpha = S.full && !says ? 0.62 : 1;
  if (hi) { drawSign(g, 'room', m, p.y + (S.full ? 78 : 104), S.full ? 104 : 140, L.line, ink); text(S.choices[n].big, m, p.y + (S.full ? 186 : 240), 58, { bold: true, align: 'center', wide: p.w - 60 }); const s = fits(small, 44, p.w - 60); small.forEach((t, j) => text(t, m, p.y + (S.full ? 238 : 300) + j * 48, s, { c: S.full && says ? RED : L.soft, align: 'center' })); }
  else if (flat) { const s = [small.join(' ')], x = p.x + (S.full ? 24 : 96); if (!S.full) drawSign(g, 'room', p.x + 52, p.y + p.h / 2, 58, L.line, ink); text(S.choices[n].big, x, p.y + p.h / 2 + 16, S.full ? 44 : 48, { bold: true, wide: 260 }); if (S.full) text(s[0], p.x + p.w - 24, p.y + p.h / 2 + 13, 34, { c: says ? RED : L.soft, align: 'right', wide: p.w - 320 }); }
  else if (p.h < 150) { const s = fits(small, 34, p.w - 40); text(S.choices[n].big, m, p.y + (S.full ? 38 : p.h / 2 + 16), S.full ? 36 : 48, { bold: true, align: 'center', wide: p.w - 40 }); if (S.full) small.forEach((t, j) => text(t, m, p.y + 66 + j * 24, Math.min(24, s), { c: says ? RED : L.soft, align: 'center' })); }
  else { const s = fits(small, 36, p.w - 44); if (!S.full) drawSign(g, 'room', m, p.y + 50, 76, L.line, ink); text(S.choices[n].big, m, p.y + (S.full ? 58 : 128), 46, { bold: true, align: 'center', wide: p.w - 44 }); if (S.full || p.h > 176) small.forEach((t, j) => text(t, m, p.y + (S.full ? 102 : 168) + j * 38, s, { c: S.full && says ? RED : L.soft, align: 'center' })); }
  g.globalAlpha = 1; press(n, p.x, p.y, p.w, p.h);
  // is one to be given up? whose it is, and the two answers, both of them buttons
  const q = sure && S.games.find((o) => o.id === sure.id); if (!q) return; const w = up ? MIDDLE[1] - MIDDLE[0] - 36 : 960, h = up ? 500 : 460, x = (W - w) / 2, y = up ? 146 : 176, a = 34, F = 200;
  g.fillStyle = bright ? 'rgba(255,255,255,.7)' : 'rgba(3,14,26,.74)'; g.fillRect(up ? MIDDLE[0] : 0, 0, up ? MIDDLE[1] - MIDDLE[0] : W, 706); g.fillStyle = bright ? '#ffffff' : '#05182a'; g.beginPath(); g.roundRect(x, y, w, h, 28); g.fill(); g.strokeStyle = L.line; g.lineWidth = 5; g.stroke();
  face(q.me, x + a, y + a, F, F, 20); const tx = x + a + F + 32, tw = w - 2 * a - F - 32, lines = SEVERAL.ask.map((s) => put(s, q)), s = fits(lines, 72, tw, true); lines.forEach((t, j) => text(t, tx, y + a + 58 + j * 76, s, { bold: true })); text(put(SEVERAL.day, q), tx, y + a + F - 4, 46, { c: L.soft, wide: tw });
  const bw = (w - 2 * a - 28) / 2, bh = up ? 190 : 150, by = y + h - a - bh; [['give', SEVERAL.give, RED, 'rgba(255,110,90,'], ['keep', SEVERAL.keep, L.line, 'rgba(88,189,255,']].forEach(([k, says, c, fill], j) => { const lit = sure.lit === k, bx = x + a + j * (bw + 28); g.fillStyle = fill + (lit ? '.46)' : '.2)'); g.beginPath(); g.roundRect(bx, by, bw, bh, 22); g.fill(); g.strokeStyle = lit ? L.hot : c; g.lineWidth = lit ? 9 : 4; g.stroke(); text(says, bx + bw / 2, by + bh / 2 + 22, 62, { bold: true, align: 'center', wide: bw - 30 }); area({ [k]: q.id }, bx, by, bw, bh); });
}
