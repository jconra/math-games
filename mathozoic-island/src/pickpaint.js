// THE SLIDES THAT ASK WHO YOU ARE, AND WHO IS WITH YOU, drawn on the same sheet as the others by the same pen (slidepaint.js calls this). The people at the table ARE the choice (the
// game's maker: "if you can select the model at the table then you dont need it on the projector"), so while everyone is looked at the sheet has the question and how to, no more; gone up to
// someone, it has what can be changed about them: their name, their title, and their skin, face or hair, one at a time, in large pictures of just that ("C"); and a page of names. Big
// enough to be pressed by a thumb when the whole sheet is as wide as a phone: nothing to press is under a tenth of its width but the skins and the colours of the hair, a row under its styles.
//   paintPick(kit, slide, st) -> nothing: it lays its places with kit.area(what, x, y, w, h). what: 'take', { tone: k }, { tint: k }, { set: 'head' | 'hair', to: id }, 'names', { name: 'Sam' }, 'box', 'done', { tab: 'hair' }
//   st.pick: { P (pick.js), picture(id, look) -> something drawImage takes, or null while it is fetched, beside: the person themselves is seen beside the sheet, there: they are at the table
//   and can be taken, tall: the window is held upright, typing: what is in the box, or null, tab, keys: say which keys do what }
import { toneOf, tintOf } from './cast.js?v=7';
import { HINTS } from './slides.js?v=5';
export function paintPick(kit, S, st) {
  const { g, L, text, area, W } = kit, { P, picture, beside, there = true, coming = false, tall = false, typing = null, tab = 'hair', keys = false } = st.pick, bright = L === kit.LOOKS.B;
  const me = P.look(), said = (s) => s.replace('{me}', P.look(P.who.me).name).replace('{name}', me.name), key = (s, x, y) => { if (keys) text(s, x, y, 34, { c: L.soft, bold: true, align: 'center' }); };
  const box = (x, y, w, h, { on = false, r = 24, strong = false } = {}) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = bright ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.8)'; g.fill(); g.fillStyle = on || strong ? L.cardOn : L.card; g.fill(); g.strokeStyle = on ? L.hot : L.line; g.lineWidth = on ? 8 : 3; g.stroke(); };
  const chevron = (x, y, way, s = 34) => { g.strokeStyle = bright ? L.line : L.ink; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - way * s * 0.5, y - s); g.lineTo(x + way * s * 0.5, y); g.lineTo(x - way * s * 0.5, y + s); g.stroke(); };
  // (someone's picture, whole in its place, standing on its lower edge)
  const face = (id, look, x, y, w, h, r = 20) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = bright ? 'rgba(11,127,196,.16)' : 'rgba(150,215,255,.13)'; g.fillRect(x, y, w, h); const p = picture(id, look); if (p) { const k = Math.max(w / p.width, h / p.height), pw = p.width * k, ph = p.height * k; g.drawImage(p, x + (w - pw) / 2, y + h - ph, pw, ph); } g.restore(); };
  const swatches = (x, y, w, h, n, gap, T = P.tones, now = toneOf(me), what = 'tone', more = gap / 2) => { const one = (w - gap * (n - 1)) / n, rows = Math.ceil(T.length / n), hh = (h - gap * (rows - 1)) / rows; T.forEach((c, i) => { const a = x + (i % n) * (one + gap), b = y + Math.floor(i / n) * (hh + gap), on = i === now; g.beginPath(); g.roundRect(a + 6, b + 6, one - 12, hh - 12, 18); g.fillStyle = c; g.fill(); if (on) { g.strokeStyle = bright ? L.line : '#ffffff'; g.lineWidth = 9; g.beginPath(); g.roundRect(a - 1, b - 1, one + 2, hh + 2, 24); g.stroke(); } area({ [what]: i }, a - gap / 2, b - gap / 2, one + gap, hh + gap / 2 + more); }); };
  // (another head is shown in the skin they have now, as pick.js would give it)
  const as = (what, q) => ({ ...me, [what]: q, ...(what === 'head' && q !== me.head ? { tone: toneOf(me) } : {}) });
  const take = (x, y, w, h) => { box(x, y, w, h, { on: true, r: h / 2, strong: true }); text(said(S.take), x + w / 2, y + h * 0.66, h * 0.5, { bold: true, align: 'center', wide: w - 90 }); area('take', x, y, w, h); };

  if (P.page === 'names') {
    text(said(S.asks), 110, 116, 78, { bold: true, wide: W - 220 }); const N = P.names(), w = 420, h = 150; g.font = `600 70px ${kit.FONT}`;
    N.forEach((n, i) => { const x = 110 + (i % 3) * 480, y = 170 + Math.floor(i / 3) * 176; box(x, y, w, h, { on: n === me.name && typing == null }); text(n, x + w / 2, y + 99, 70, { bold: true, align: 'center', wide: w - 50 }); key(String(i + 1), x - 30, y + 88); area({ name: n }, x, y, w, h); });
    // (the box: it takes typing only when it is itself pressed)
    box(110, 526, 1000, 138, { on: typing != null }); if (typing == null) text('Another name', 156, 616, 60, { c: L.soft }); else { text(typing, 156, 618, 68, { bold: true, wide: 880 }); const x = 156 + Math.min(880, g.measureText(typing).width) + 8; g.fillStyle = L.hot; g.fillRect(x, 558, 6, 74); }
    area('box', 110, 526, 1000, 138); if (typing != null) { box(1150, 526, 340, 138, { on: true, strong: true }); text('Done', 1320, 616, 62, { bold: true, align: 'center' }); area('done', 1150, 526, 340, 138); }
    return;
  }
  if (P.page === 'all') {
    const x = 96; text(said(S.big), x, 236, 132, { bold: true, wide: W - 2 * x }); if (coming || tall) { if (coming) text(HINTS.coming, x + 4, 372, 66, { c: L.soft }); return; }     // (tall: held upright the view goes straight up to the one offered)
    // (how: a click or a tap on a person, or the arrows; and one press for the one whose name is lit over their head)
    const how = keys ? HINTS.person : HINTS.personTouch; text(how, x + 4, 372, 66, { c: L.soft }); if (keys) { const a0 = x + 44 + g.measureText(how).width; [-1, 1].forEach((way, i) => { const a = a0 + i * 108; g.strokeStyle = L.line; g.lineWidth = 4; g.beginPath(); g.roundRect(a, 306, 92, 86, 16); g.stroke(); chevron(a + 46, 349, way, 20); }); }
    if (there) take(x, 480, 900, 160); if (there && keys) text('Space', x + 936, 580, 50, { c: L.soft }); return;
  }
  // ── one person ──
  // (their picture only until they are there themselves)
  const x0 = beside ? 64 : 452, wide = W - 64 - x0; if (!beside) face(P.id, me, 56, 36, 360, 536, 26);
  text(said(S.big), x0, 66, 42, { c: L.soft, wide }); text(me.name, x0, 168, beside ? 112 : 92, { bold: true, wide: beside ? 720 : 620 }); const nw = g.measureText(me.name).width; pencil(g, x0 + nw + 52, 134, bright ? L.line : L.soft); key('N', x0 + nw + 118, 150); area('names', x0 - 20, 76, nw + 130, 118);
  if (beside) text(me.title, W - 64, 162, 58, { c: L.soft, align: 'right', wide: 620 }); else text(me.title, x0, 226, 48, { c: L.soft, wide });
  // (one thing at a time, large)
  const tabs = [['tone', 'Skin'], ['head', 'Face'], ['hair', 'Hair']], tw = 280, ty = beside ? 204 : 250; tabs.forEach(([k, s], i) => { const x = x0 + i * (tw + 20); box(x, ty, tw, 92, { on: tab === k, r: 46 }); text(s, x + tw / 2, ty + 62, 48, { bold: true, align: 'center' }); area({ tab: k }, x, ty, tw, 92); });
  // (the hair: its styles, and under them the row of its colours, as the skins are; its places reach a little further down than they are drawn)
  const y = beside ? 322 : 362, h = tab === 'hair' ? (beside ? 160 : 118) : beside ? 262 : 212; if (tab === 'hair') swatches(x0, y + h + 14, wide, beside ? 90 : 82, P.tints.length, beside ? 14 : 8, P.tints, tintOf(P.id, me), 'tint', 22); if (tab === 'tone') swatches(x0 + 10, y + 6, wide - 20, h - 12, beside ? 8 : 4, 14); else { const list = tab === 'head' ? P.heads() : P.hairs(), n = list.length, one = Math.min(h * 1.05, (wide - 12 * (n - 1)) / n); list.forEach((q, i) => { const a = x0 + i * (one + 12), on = me[tab] === q; face(P.id, as(tab, q), a, y, one, h, 18); g.strokeStyle = on ? (bright ? L.line : '#ffffff') : L.line; g.lineWidth = on ? 9 : 2; g.beginPath(); g.roundRect(a, y, one, h, 18); g.stroke(); area({ set: tab, to: q }, a - 6, y, one + 12, h); }); }
  take(330, 612, 940, 152);
}
// (a pencil, in the slides' own thin line)
function pencil(g, x, y, c) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeStyle = c; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-10, -34); g.lineTo(10, -34); g.lineTo(10, 18); g.lineTo(0, 36); g.lineTo(-10, 18); g.closePath(); g.moveTo(-10, 18); g.lineTo(10, 18); g.moveTo(-10, -22); g.lineTo(10, -22); g.stroke(); g.restore(); }
