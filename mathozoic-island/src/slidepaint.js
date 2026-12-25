// HOW A SLIDE LOOKS: painted flat on a sheet twice as wide as it is high (slides.js has the words), then thrown on the wall by the projector. Big
// letters: on a phone held upright the whole picture is as wide as a thumb is long. Nothing on it moves, so it is painted once a slide, and again
// when a choice is lit or the last slide's number changes. LOOKS: ways it could look, side by side for the game's maker (?look=B)
//   const P = makePainter({ make: (w, h) => canvas })   P.paint(canvas, slide, state) -> the places that can be pressed: [{ k: 0 | 1 | 'back' | 'on', x, y, w, h }], shares of the sheet from its top left
//   state: { chosen, lit, fixed, share, ready, nr, of, touch, look }
import { HINTS } from './slides.js?v=1';
export const SHEET = [1600, 800];
const [W, H] = SHEET, FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif', TAU = Math.PI * 2;
export const LOOKS = {
  // A: the wormhole itself behind white letters, deep blue
  A: { ink: '#f4fbff', soft: '#a9d8f2', line: '#5cc4ff', hot: '#ffffff', card: 'rgba(70,160,220,.16)', cardOn: 'rgba(110,205,255,.34)', back(g) { const q = g.createRadialGradient(W * 0.72, H * 0.5, 30, W * 0.6, H * 0.5, W * 0.75); q.addColorStop(0, '#1d5f92'); q.addColorStop(0.35, '#0f3558'); q.addColorStop(1, '#07182b'); g.fillStyle = q; g.fillRect(0, 0, W, H); tunnel(g, W * 0.784, H * 0.478, ['#7fd6ff', '#8f8cff'], 0.5); } },
  // B: a light sheet, one bold bar of colour, dark letters
  B: { ink: '#0a1f33', soft: '#24465f', foot: '#ffffff', line: '#0b7fc4', hot: '#0b7fc4', card: 'rgba(11,127,196,.12)', cardOn: 'rgba(11,127,196,.32)', back(g) { g.fillStyle = '#dfeaf2'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.moveTo(W * 0.72, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * 0.62, H); g.clip(); const q = g.createLinearGradient(W * 0.6, H, W, 0); q.addColorStop(0, '#0b4f86'); q.addColorStop(1, '#19a5dd'); g.fillStyle = q; g.fillRect(0, 0, W, H); tunnel(g, W * 0.784, H * 0.478, ['#d8f3ff', '#ffffff'], 0.55); g.restore(); } },
  // C: nothing but light on the dark: thin lines, as an instrument draws
  C: { ink: '#d9f6ff', soft: '#7fc9dc', line: '#49e0ff', hot: '#ffffff', card: 'rgba(73,224,255,.06)', cardOn: 'rgba(73,224,255,.22)', thin: true, back(g) { g.fillStyle = '#04141c'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(73,224,255,.13)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 80) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y <= H; y += 80) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); tunnel(g, W * 0.784, H * 0.478, ['#49e0ff', '#49e0ff'], 0.6); g.strokeStyle = 'rgba(73,224,255,.7)'; g.lineWidth = 4; for (const [x, y, a, b] of [[34, 34, 1, 1], [W - 34, 34, -1, 1], [34, H - 34, 1, -1], [W - 34, H - 34, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 90, y); g.lineTo(x + a * 24, y); g.lineTo(x, y + b * 24); g.lineTo(x, y + b * 90); g.stroke(); } } },
};
// the wormhole: rings going in, each turned a little, and the lines that run down it
function tunnel(g, x, y, [near, far], k) {
  g.save(); g.lineCap = 'round'; const R = (t) => 70 + 640 * t ** 2.1, at = (t, a) => { const r = R(t), b = a + (1 - t) * 1.5; return [x + Math.cos(b) * r * 0.94 + (1 - t) * 26, y + Math.sin(b) * r - (1 - t) * 14]; };
  for (let i = 0; i < 15; i++) { const t = i / 14; g.globalAlpha = k * (0.95 - 0.72 * t); g.strokeStyle = i < 5 ? far : near; g.lineWidth = 2 + 3.2 * t; g.beginPath(); for (let j = 0; j <= 72; j++) { const p = at(t, j / 72 * TAU); g[j ? 'lineTo' : 'moveTo'](...p); } g.stroke(); }
  for (let j = 0; j < 28; j++) { g.globalAlpha = k * 0.42; g.strokeStyle = near; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 24; i++) g[i ? 'lineTo' : 'moveTo'](...at(i / 24, j / 28 * TAU)); g.stroke(); }
  g.globalAlpha = Math.min(1, k * 1.8); const q = g.createRadialGradient(x + 26, y - 14, 4, x + 26, y - 14, 120); q.addColorStop(0, '#ffffff'); q.addColorStop(0.3, 'rgba(190,235,255,.75)'); q.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x + 26, y - 14, 120, 0, TAU); g.fill(); g.restore();
}
export function makePainter({ make }) {
  const sheets = {};                                       // (a look's background is drawn once)
  const back = (look) => { if (!sheets[look]) { const c = sheets[look] = make(W, H); LOOKS[look].back(c.getContext('2d')); } return sheets[look]; };
  function paint(canvas, S, st) {
    const L = LOOKS[st.look] || LOOKS.A, g = canvas.getContext('2d'), areas = [], area = (k, x, y, w, h) => areas.push({ k, x: x / W, y: y / H, w: w / W, h: h / H });
    const text = (s, x, y, px, { c = L.ink, bold = false, align = 'left', wide = 1e4 } = {}) => { const w = L.thin ? 300 : bold ? 600 : 400; g.font = `${w} ${px}px ${FONT}`; const m = g.measureText(s).width; if (m > wide) g.font = `${w} ${px * wide / m}px ${FONT}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    g.globalAlpha = 1; g.drawImage(back(L === LOOKS[st.look] ? st.look : 'A'), 0, 0);
    const left = 96, big = S.waits && st.ready ? S.then : S.big, lines = S.waits && st.ready ? S.thenLines : S.lines || [];
    // (one size for all that stand side by side: the largest at which the longest still fits)
    const fits = (list, px, wide, bold = false) => { g.font = `${L.thin ? 300 : bold ? 600 : 400} ${px}px ${FONT}`; const m = Math.max(...list.map((s) => g.measureText(s).width)); return m > wide ? px * wide / m : px; };
    if (S.choices) {
      text(big, left, 176, 112, { bold: true, wide: W - 2 * left }); const n = S.choices.length, gap = 44, w = (W - 2 * left - gap * (n - 1)) / n, y = 250, h = 420;
      const sw = Math.min(210, w * 0.32), room = w - sw - 116, bigs = fits(S.choices.map((c) => c.big), 128, room, true), smalls = fits(S.choices.map((c) => c.small), 58, room);
      S.choices.forEach((c, i) => {
        const x = left + i * (w + gap), on = i === st.lit; g.globalAlpha = st.fixed && !on ? 0.4 : 1; g.fillStyle = L === LOOKS.B ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.82)'; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); g.fillStyle = on ? L.cardOn : L.card; g.fill(); g.strokeStyle = on ? L.hot : L.line; g.lineWidth = on ? 9 : 3; g.stroke();
        sign(g, c.sign, x + 40 + sw / 2, y + h / 2, 300, L === LOOKS.B ? L.line : on ? L.hot : L.line);
        text(c.big, x + sw + 84, y + 218, bigs, { bold: true }); text(c.small, x + sw + 88, y + 304, smalls, { c: L.soft }); g.globalAlpha = 1; if (!st.fixed || on) area(i, x, y, w, h);
      });
    } else if (S.steps) {
      text(big, left, 176, 112, { bold: true });
      S.steps.forEach((s, i) => { const y = 306 + i * 106; g.strokeStyle = L.line; g.lineWidth = 5; g.beginPath(); g.arc(left + 36, y - 20, 36, 0, TAU); g.stroke(); text(String(i + 1), left + 36, y - 3, 46, { bold: true, align: 'center' }); text(s, left + 104, y, 62, { wide: 760 }); });
    } else {
      const title = S.id === 'title', y0 = title ? 420 : 330; if (S.over) text(S.over.split('').join('\u2009'), left + 6, y0 - 190, 50, { c: L.soft, bold: true });
      text(big, left, y0, title ? 210 : 112, { bold: true, wide: title ? 900 : 1000 }); lines.forEach((s, i) => text(s, left + 6, y0 + 104 + i * 78, 64, { c: L.soft, wide: 900 }));
      if (S.waits && !st.ready) { const p = Math.floor(st.share * 100); text(p + '%', left, y0 + 300, 170, { bold: true }); }
    }
    // (the foot: what goes on, which slide this is, back)
    const fy = H - 52, small = st.touch ? 54 : 40; text(`${st.nr} / ${st.of}`, W - left, fy, small, { c: L.foot || L.soft, align: 'right' });
    if (!(S.waits && !st.ready)) text(S.choices ? (st.touch ? HINTS.chooseTouch : HINTS.choose) : st.touch ? HINTS.touch : HINTS.keys, W / 2, fy, small, { c: L.soft, align: 'center' });
    if (st.nr > 1) { arrow(g, left + 22, fy - 14, -1, L.soft); area('back', 0, H - 130, 240, 130); }
    return areas;
  }
  return { paint };
}
const arrow = (g, x, y, way, c) => { g.strokeStyle = c; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - way * 11, y - 20); g.lineTo(x + way * 11, y); g.lineTo(x - way * 11, y + 20); g.stroke(); };
// the small pictures on the choices, about `h` high round (x, y)
function sign(g, kind, x, y, h, c) {
  g.save(); g.translate(x, y); g.scale(h / 300, h / 300); g.strokeStyle = g.fillStyle = c; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
  if (kind === 'man' || kind === 'woman') {
    g.beginPath(); g.ellipse(0, -62, 46, 56, 0, 0, TAU); g.stroke(); g.beginPath();
    if (kind === 'man') { g.moveTo(-46, -76); g.quadraticCurveTo(-52, -132, 0, -134); g.quadraticCurveTo(54, -132, 46, -76); g.quadraticCurveTo(20, -104, -46, -76); g.fill(); } else { g.moveTo(-46, -52); g.quadraticCurveTo(-64, -138, 4, -136); g.quadraticCurveTo(66, -130, 48, -52); g.quadraticCurveTo(34, -100, -6, -104); g.quadraticCurveTo(-38, -92, -46, -52); g.fill(); g.beginPath(); g.moveTo(40, -112); g.quadraticCurveTo(98, -84, 74, 16); g.lineWidth = 20; g.stroke(); g.lineWidth = 9; }
    g.beginPath(); g.moveTo(-98, 136); g.quadraticCurveTo(-96, 34, -24, 20); g.lineTo(0, 52); g.lineTo(24, 20); g.quadraticCurveTo(96, 34, 98, 136); g.stroke(); g.beginPath(); g.moveTo(0, 52); g.lineTo(0, 136); g.stroke();
  } else {                                                 // ('sums'; 'none': the same, struck through)
    if (kind === 'none') g.globalAlpha *= 0.5; for (const [a, b, s] of [[-52, -52, '+'], [52, -52, '−'], [-52, 58, '×'], [52, 58, '÷']]) { g.font = `600 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, a, b); }
    if (kind === 'none') { g.globalAlpha *= 2; g.lineWidth = 14; g.beginPath(); g.moveTo(-104, 108); g.lineTo(104, -104); g.stroke(); }
  }
  g.restore();
}
