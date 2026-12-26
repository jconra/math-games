// THE SLIDES THAT ASK WHO YOU ARE, AND WHO IS WITH YOU, drawn on the same sheet as the others by the same pen (slidepaint.js calls this): everyone's page (their pictures, side by
// side), one person's page (their name and title, and what can be changed about them), and the page of names. Big enough to be pressed by a thumb when the whole sheet is as
// wide as a phone: nothing to press is under a tenth of its width but the skins. The game's maker: "adjust their skin color or rotate through some face and hair options"
//   paintPick(kit, slide, st) -> nothing: it lays its places with kit.area(what, x, y, w, h). what: { go: id }, 'take', { tone: k }, { head: 1 | -1 }, { hair: 1 | -1 }, { set: 'head' | 'hair', to: id }, 'names', { name: 'Sam' }, 'box', 'done', { tab: 'hair' }
//   st.pick: { P (pick.js), picture(id, look) -> something drawImage takes, or null while it is fetched, beside: the person themselves is seen beside the sheet, typing: what
//   is in the box, or null, layout: 'A' | 'B' | 'C', tab, keys: say which keys do what }
import { toneOf } from './cast.js?v=1';
export const LAYOUTS = ['A', 'B', 'C'];
export function paintPick(kit, S, st) {
  const { g, L, text, fits, area, W } = kit, { P, picture, beside, typing = null, tab = 'hair', keys = false } = st.pick, layout = LAYOUTS.includes(st.pick.layout) ? st.pick.layout : 'A', bright = L === kit.LOOKS.B;
  const me = P.look(), said = (s) => s.replace('{me}', P.look(P.who.me).name).replace('{name}', me.name), key = (s, x, y) => { if (keys) text(s, x, y, 34, { c: L.soft, bold: true, align: 'center' }); };
  const box = (x, y, w, h, { on = false, r = 24, strong = false } = {}) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = bright ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.8)'; g.fill(); g.fillStyle = on || strong ? L.cardOn : L.card; g.fill(); g.strokeStyle = on ? L.hot : L.line; g.lineWidth = on ? 8 : 3; g.stroke(); };
  const chevron = (x, y, way, s = 34) => { g.strokeStyle = bright ? L.line : L.ink; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - way * s * 0.5, y - s); g.lineTo(x + way * s * 0.5, y); g.lineTo(x - way * s * 0.5, y + s); g.stroke(); };
  // (someone's picture, whole in its place, standing on its lower edge)
  const face = (id, look, x, y, w, h, r = 20) => { g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = bright ? 'rgba(11,127,196,.16)' : 'rgba(150,215,255,.13)'; g.fillRect(x, y, w, h); const p = picture(id, look); if (p) { const k = Math.max(w / p.width, h / p.height), pw = p.width * k, ph = p.height * k; g.drawImage(p, x + (w - pw) / 2, y + h - ph, pw, ph); } g.restore(); };
  const swatches = (x, y, w, h, n, gap) => { const T = P.tones, now = toneOf(me), one = (w - gap * (n - 1)) / n, rows = Math.ceil(T.length / n), hh = (h - gap * (rows - 1)) / rows; T.forEach((c, i) => { const a = x + (i % n) * (one + gap), b = y + Math.floor(i / n) * (hh + gap), on = i === now; g.beginPath(); g.roundRect(a + 6, b + 6, one - 12, hh - 12, 18); g.fillStyle = c; g.fill(); if (on) { g.strokeStyle = bright ? L.line : '#ffffff'; g.lineWidth = 9; g.beginPath(); g.roundRect(a - 1, b - 1, one + 2, hh + 2, 24); g.stroke(); } area({ tone: i }, a - gap / 2, b - gap / 2, one + gap, hh + gap); }); };
  // (another head is shown in the skin they have now, as pick.js would give it)
  const as = (what, q) => ({ ...me, [what]: q, ...(what === 'head' && q !== me.head ? { tone: toneOf(me) } : {}) });
  const turner = (what, label, x, y, w, h) => { const all = what === 'head' ? P.heads() : P.hairs(), i = Math.max(0, all.indexOf(me[what])), a = Math.min(200, w * 0.28); box(x, y, w, h); chevron(x + a * 0.5, y + h / 2, -1); chevron(x + w - a * 0.5, y + h / 2, 1); text(label, x + w / 2, y + h / 2 + 4, 62, { bold: true, align: 'center', wide: w - 2 * a }); text(`${i + 1} / ${all.length}`, x + w / 2, y + h / 2 + 58, 38, { c: L.soft, align: 'center' }); area({ [what]: -1 }, x, y, w / 2, h); area({ [what]: 1 }, x + w / 2, y, w / 2, h); };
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
    text(said(S.big), 64, 132, 96, { bold: true, wide: W - 128 }); const ids = P.list(), n = ids.length, gap = 24, w = 276, x0 = (W - n * w - (n - 1) * gap) / 2, y = 186, h = 396, names = fits(ids.map((id) => P.look(id).name), 56, w - 28, true), titles = fits(ids.map((id) => P.look(id).title), 38, w - 24);
    ids.forEach((id, i) => { const x = x0 + i * (w + gap), on = id === P.id; box(x, y, w, h, { on }); face(id, P.look(id), x + 10, y + 10, w - 20, 270); text(P.look(id).name, x + w / 2, y + 334, names, { bold: true, align: 'center' }); text(P.look(id).title, x + w / 2, y + 378, titles, { c: L.soft, align: 'center' }); key(String(i + 1), x + w / 2, y + h + 44); area({ go: id }, x, y, w, h); });
    take(440, 646, 720, 126); return;
  }
  // ── one person ──
  // (their picture only until they are there themselves)
  const x0 = beside ? 64 : 452, wide = W - 64 - x0; if (!beside) face(P.id, me, 56, 36, 360, layout === 'C' ? 536 : 336, 26);
  text(said(S.big), x0, 66, 42, { c: L.soft, wide }); text(me.name, x0, 168, beside ? 112 : 92, { bold: true, wide: beside ? 720 : 620 }); const nw = g.measureText(me.name).width; pencil(g, x0 + nw + 52, 134, bright ? L.line : L.soft); key('N', x0 + nw + 118, 150); area('names', x0 - 20, 76, nw + 130, 118);
  if (beside) text(me.title, W - 64, 162, 58, { c: L.soft, align: 'right', wide: 620 }); else text(me.title, x0, 226, 48, { c: L.soft, wide });
  if (layout === 'A') { swatches(beside ? 74 : x0, beside ? 220 : 256, beside ? W - 148 : wide, beside ? 142 : 118, 8, beside ? 16 : 12); key('C', beside ? 40 : W - 34, beside ? 304 : 328); turner('head', 'Face', 74, 398, 700, 166); key('F', 40, 494); turner('hair', 'Hair', 826, 398, 700, 166); key('H', W - 40, 494); }
  else if (layout === 'B') {
    // (everything to be seen at once: the picture of each)
    const row = (what, list, x, y, w, h) => list.forEach((q, i) => { const n = list.length, one = Math.min(h, (w - 12 * (n - 1)) / n), a = x + i * (one + 12); face(P.id, as(what, q), a, y, one, h, 16); g.strokeStyle = me[what] === q ? (bright ? L.line : '#ffffff') : L.line; g.lineWidth = me[what] === q ? 9 : 2; g.beginPath(); g.roundRect(a, y, one, h, 16); g.stroke(); area({ set: what, to: q }, a - 6, y, one + 12, h); });
    swatches(beside ? 74 : x0, beside ? 206 : 252, beside ? W - 148 : wide, 96, 8, 14); row('head', P.heads(), 74, beside ? 320 : 384, 620, beside ? 270 : 206); row('hair', P.hairs(), beside ? 760 : 760, beside ? 320 : 384, 770, beside ? 270 : 206);
  } else {
    // (one thing at a time, large)
    const tabs = [['tone', 'Skin'], ['head', 'Face'], ['hair', 'Hair']], tw = 280; tabs.forEach(([k, s], i) => { const x = x0 + i * (tw + 20); box(x, beside ? 204 : 250, tw, 92, { on: tab === k, r: 46 }); text(s, x + tw / 2, (beside ? 204 : 250) + 62, 48, { bold: true, align: 'center' }); area({ tab: k }, x, beside ? 204 : 250, tw, 92); });
    const y = beside ? 322 : 362, h = beside ? 262 : 212; if (tab === 'tone') swatches(x0 + 10, y + 6, wide - 20, h - 12, beside ? 8 : 4, 14); else { const list = tab === 'head' ? P.heads() : P.hairs(), n = list.length, one = Math.min(h * 1.05, (wide - 12 * (n - 1)) / n); list.forEach((q, i) => { const a = x0 + i * (one + 12); face(P.id, as(tab, q), a, y, one, h, 18); g.strokeStyle = me[tab] === q ? (bright ? L.line : '#ffffff') : L.line; g.lineWidth = me[tab] === q ? 9 : 2; g.beginPath(); g.roundRect(a, y, one, h, 18); g.stroke(); area({ set: tab, to: q }, a - 6, y, one + 12, h); }); }
  }
  take(330, 612, 940, 152);
}
// (a pencil, in the slides' own thin line)
function pencil(g, x, y, c) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeStyle = c; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-10, -34); g.lineTo(10, -34); g.lineTo(10, 18); g.lineTo(0, 36); g.lineTo(-10, 18); g.closePath(); g.moveTo(-10, 18); g.lineTo(10, 18); g.moveTo(-10, -22); g.lineTo(10, -22); g.stroke(); g.restore(); }
