// WHO IS PLAYING: "Welcome back" when more than one island is kept (slides.js backFor): a card for each, the one played last first: who you are in it and who goes with you, their pictures (pictures.js),
// the name, the day, and the sign of how risky it is; and a last, smaller card for a new game. A small x in a card's corner asks whether that island is to be given up: the
// card then holds the question itself as something to press, and "Keep it". Painted flat, as every slide is (slidepaint.js); asked for only when there is more than one. No page here.
//   placesFor(n)       -> where the cards lie on the sheet, n games and then the new one: [{ x, y, w, h }]; .cols how many stand in a row (tests/players.test.mjs)
//   paintGames(tools, slide, state)     state.games: { sure: { id, lit: 'give' | 'keep' } or null (the question is up on that card), says: true (told that there is no more room),
//                                       picture(id, look) }. What can be pressed: a card's number, { x: id }, { give: id }, { keep: id }
import { SEVERAL } from './slides.js?v=4';
import { drawSign } from './risksigns.js?v=1';
const W = 1600, SIDE = 56, GAP = 26, RED = '#ff9a8a'; export const MOST = 7;          // (more than that can only have been made by an address: the ones played last are shown)
export function placesFor(n) {
  const out = [], one = n <= 3, y0 = one ? 160 : 122, high = one ? 494 : 542; out.cols = one ? n + 1 : Math.ceil((n + 1) / 2);
  if (one) { const last = n === 2 ? 320 : 266, w = (W - 2 * SIDE - GAP * n - last) / n; for (let i = 0; i < n; i++) out.push({ x: SIDE + i * (w + GAP), y: y0, w, h: high }); out.push({ x: W - SIDE - last, y: y0 + 74, w: last, h: high - 148 }); return out; }
  const w = (W - 2 * SIDE - GAP * (out.cols - 1)) / out.cols, h = (high - GAP) / 2; for (let i = 0; i <= n; i++) { const c = i % out.cols, r = Math.floor(i / out.cols), s = i === n ? [w * 0.14, h * 0.14] : [0, 0]; out.push({ x: SIDE + c * (w + GAP) + s[0], y: y0 + r * (h + GAP) + s[1], w: w - 2 * s[0], h: h - 2 * s[1] }); } return out;
}
const put = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
export function paintGames({ g, L, LOOKS, text, fits, area, W, H }, S, st) {
  const bright = L === LOOKS.B, { sure, says, picture } = st.games, places = placesFor(S.games.length), ink = bright ? '#ffffff' : 'rgba(6,26,44,.96)';
  text(S.big, SIDE + 8, S.games.length <= 3 ? 124 : 92, S.games.length <= 3 ? 92 : 74, { bold: true, wide: W - 2 * SIDE });
  const sheet = (p, on, c, dull) => { g.globalAlpha = 1; g.fillStyle = bright ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.82)'; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 24); g.fill(); g.fillStyle = on ? L.cardOn : L.card; g.fill(); g.strokeStyle = c || (on ? L.hot : L.line); g.lineWidth = on ? 9 : 3; if (dull) g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; };
  const face = (who, x, y, w, h, r) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = bright ? 'rgba(11,127,196,.16)' : 'rgba(150,215,255,.13)'; g.fillRect(x, y, w, h); const q = picture(who.id, who); if (q) { const k = Math.max(w / q.width, h / q.height), a = q.width * k, b = q.height * k; g.drawImage(q, x + (w - a) / 2, y + h - b, a, b); } g.restore(); };
  // (one size for all the names, so that the longest still fits)
  const P0 = places[0], tall = P0.h > 400, room = tall ? P0.w - 56 : P0.w - 44, names = Math.max(34, fits(S.games.map((q) => q.name), tall ? 68 : 58, room, true));
  S.games.forEach((q, i) => {
    const p = places[i], on = i === st.lit, asked = sure && sure.id === q.id; sheet(p, on, asked ? RED : null);
    if (asked) {
      // (the question is what is pressed: a second press, never one)
      const a = 20, big = p.h * (tall ? 0.6 : 0.56), way = [['give', p.y + a, big - a, RED], ['keep', p.y + big + a * 0.6, p.h - big - a * 1.6, L.line]];
      for (const [k, y, h, c] of way) { const lit = sure.lit === k; g.fillStyle = lit ? (k === 'give' ? 'rgba(255,110,90,.42)' : L.cardOn) : k === 'give' ? 'rgba(255,110,90,.16)' : L.card; g.beginPath(); g.roundRect(p.x + a, y, p.w - 2 * a, h, 16); g.fill(); g.strokeStyle = lit ? '#ffffff' : c; g.lineWidth = lit ? 7 : 3; g.stroke(); area({ [k]: q.id }, p.x + a, y, p.w - 2 * a, h);
        const lines = k === 'keep' ? [SEVERAL.keep] : SEVERAL.give.map((s) => put(s, q)), px = Math.min(k === 'keep' ? 52 : 60, h / lines.length * 0.62), s = fits(lines, px, p.w - 2 * a - 36, true); lines.forEach((t, j) => text(t, p.x + p.w / 2, y + h / 2 + s * 0.34 + (j - (lines.length - 1) / 2) * s * 1.22, s, { bold: true, align: 'center' })); }
      return;
    }
    const day = put(SEVERAL.day, q), sign = !!q.scare; let xs;
    if (tall) {
      const F = Math.min(236, p.w * 0.6), f = F * 0.5, x = p.x + (p.w - F - f - 10) / 2; face(q.me, x, p.y + 20, F, F, 20); face(q.partner, x + F + 10, p.y + 20 + F - f, f, f, 14); const m = p.x + p.w / 2;
      text(q.name, m, p.y + 326, names, { bold: true, align: 'center' }); g.font = `700 60px sans-serif`; const w = sign ? 126 : 0; text(day, m + w / 2, p.y + 397, 60, { bold: true, align: 'center', wide: room - w }); if (sign) { const dw = Math.min(room - w, g.measureText(day).width); drawSign(g, q.scare, m - dw / 2, p.y + 375, 64, L.line, ink); }
      text(put(SEVERAL.with, { name: q.partner.name }), m, p.y + 460, 42, { c: L.soft, align: 'center', wide: room }); xs = 42;
    } else {
      // (smaller: the two pictures and the sign in one row, the name under them as wide as the card, so that it can be read on a phone)
      const F = 114, f = 76, x = p.x + 16, y = p.y + 14; face(q.me, x, y, F, F, 16); face(q.partner, x + F + 10, y + F - f, f, f, 12); if (sign) drawSign(g, q.scare, Math.min(p.x + p.w - 56, x + F + f + 72), y + F - 26, 52, L.line, ink);
      text(q.name, x + 4, p.y + 180, names, { bold: true, wide: room }); text(day, x + 4, p.y + 240, 56, { bold: true, wide: room }); xs = 36;
    }
    // (its x: a good deal larger to press than to see: an upright phone shows the whole slide not much over three hundred dots wide. The day is as large as it is for the same reason)
    const cx = p.x + p.w - xs - 8, cy = p.y + xs + 8, r = xs * 0.42; if (says) { g.strokeStyle = RED; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, xs * 0.86, 0, 7); g.stroke(); } g.strokeStyle = says ? RED : L.soft; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke();
    area({ x: q.id }, p.x + p.w - 176, p.y, 176, tall ? 160 : 128); area(i, p.x, p.y, p.w, p.h);
  });
  // a new one, or that there is no more room
  const n = S.games.length, p = places[n], on = st.lit === n, m = p.x + p.w / 2, small = S.full ? SEVERAL.full : SEVERAL.fresh, hi = p.h > 300; sheet(p, on, S.full && says ? RED : null, S.full && !on); g.globalAlpha = S.full && !says ? 0.62 : 1;
  if (hi) { drawSign(g, 'room', m, p.y + (S.full ? 78 : 104), S.full ? 104 : 140, L.line, ink); text(S.choices[n].big, m, p.y + (S.full ? 186 : 240), 58, { bold: true, align: 'center', wide: p.w - 60 }); const s = fits(small, 44, p.w - 60); small.forEach((t, j) => text(t, m, p.y + (S.full ? 238 : 300) + j * 48, s, { c: S.full && says ? RED : L.soft, align: 'center' })); }
  else { const s = fits(small, 36, p.w - 44); if (!S.full) drawSign(g, 'room', m, p.y + 50, 76, L.line, ink); text(S.choices[n].big, m, p.y + (S.full ? 58 : 128), 46, { bold: true, align: 'center', wide: p.w - 44 }); small.forEach((t, j) => text(t, m, p.y + (S.full ? 102 : 168) + j * 38, s, { c: S.full && says ? RED : L.soft, align: 'center' })); }
  g.globalAlpha = 1; area(n, p.x, p.y, p.w, p.h);
}
