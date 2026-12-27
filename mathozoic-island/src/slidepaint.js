// HOW A SLIDE LOOKS: painted flat on a sheet twice as wide as it is high (slides.js has the words), then thrown on the wall by the projector. Big
// letters: on a phone held upright the whole picture is as wide as a thumb is long. Nothing on it moves, so it is painted once a slide, and again
// when a choice is lit or the last slide's number changes. LOOKS: ways it could look, side by side for the game's maker (?look=B)
//   const P = makePainter({ make: (w, h) => canvas })   P.paint(canvas, slide, state) -> the places that can be pressed: [{ k: 0 | 1 | 'back' | 'on', x, y, w, h }], shares of the sheet from its top left
//   (on the slides that ask who you are the places are pickpaint.js's own; games: gamespaint.js paintGames, if more than one island is kept)
//   state: { chosen, lit, fixed, share, ready, nr, of, back, touch, look, pick, words: what stands for {day} and the like }
import { HINTS } from './slides.js?v=3';
import { paintPick } from './pickpaint.js?v=3';
import { drawSign } from './risksigns.js?v=1';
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
export function makePainter({ make, games = null }) {
  const sheets = {};                                       // (a look's background is drawn once)
  const back = (look) => { if (!sheets[look]) { const c = sheets[look] = make(W, H); LOOKS[look].back(c.getContext('2d')); } return sheets[look]; };
  function paint(canvas, S, st) {
    const L = LOOKS[st.look] || LOOKS.A, g = canvas.getContext('2d'), areas = [], area = (k, x, y, w, h) => areas.push({ k, x: x / W, y: y / H, w: w / W, h: h / H });
    const text = (s, x, y, px, { c = L.ink, bold = false, align = 'left', wide = 1e4 } = {}) => { const w = L.thin ? 300 : bold ? 600 : 400; g.font = `${w} ${px}px ${FONT}`; const m = g.measureText(s).width; if (m > wide) g.font = `${w} ${px * wide / m}px ${FONT}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    g.globalAlpha = 1; g.drawImage(back(L === LOOKS[st.look] ? st.look : 'A'), 0, 0);
    const left = 96, big = S.waits && st.ready ? S.then : S.big, lines = S.waits && st.ready ? S.thenLines : S.lines || [];
    // (one size for all that stand side by side: the largest at which the longest still fits)
    const fits = (list, px, wide, bold = false) => { g.font = `${L.thin ? 300 : bold ? 600 : 400} ${px}px ${FONT}`; const m = Math.max(...list.map((s) => g.measureText(s).width)); return m > wide ? px * wide / m : px; };
    if (S.picks) paintPick({ g, L, LOOKS, text, fits, area, W, H, FONT }, S, st);
    else if (S.games && games) games({ g, L, LOOKS, text, fits, area, W, H }, S, st);
    else if (S.choices) {
      // (a card for each: its sign above, what it is called, and in a few words what it means)
      const n = S.choices.length, gap = 32, side = n > 2 ? 56 : 150, w = (W - 2 * side - gap * (n - 1)) / n, y = 160, h = 494, word = (s) => s.replace(/\{(\w+)\}/g, (_, k) => st.words?.[k] ?? ''); text(big, side + 8, 124, 92, { bold: true, wide: S.aside ? 900 : W - 2 * side }); if (S.aside) text(S.aside, W - side - 8, 122, 46, { c: L.soft, align: 'right', wide: 600 });
      const bigs = fits(S.choices.map((c) => c.big), 88, w - 60, true), smalls = fits(S.choices.flatMap((c) => c.small.map(word)), 56, w - 50);
      S.choices.forEach((c, i) => {
        const x = side + i * (w + gap), on = i === st.lit, own = L === LOOKS.B ? L.line : c.colour || L.line; g.globalAlpha = st.fixed && !on ? 0.4 : 1; g.fillStyle = L === LOOKS.B ? (on ? '#ffffff' : 'rgba(255,255,255,.72)') : 'rgba(4,18,32,.82)'; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); g.fillStyle = on ? L.cardOn : L.card; g.fill(); g.strokeStyle = on ? (c.colour && L !== LOOKS.B ? c.colour : L.hot) : L.line; g.lineWidth = on ? 9 : 3; g.stroke();
        const tall = c.small.length; drawSign(g, c.sign, x + w / 2, y + 122, 190, on || c.colour ? own : L.line, L === LOOKS.B ? '#ffffff' : 'rgba(6,26,44,.96)'); text(c.big, x + w / 2, y + 294, bigs, { bold: true, align: 'center' }); c.small.forEach((s, j) => text(word(s), x + w / 2, y + 362 + j * 53 - (tall > 2 ? 5 : 0), smalls, { c: L.soft, align: 'center' })); g.globalAlpha = 1; if (!st.fixed || on) area(i, x, y, w, h);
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
    const fy = H - 52, small = st.touch ? 54 : 40; if (st.of) text(`${st.nr} / ${st.of}`, W - left, fy, small, { c: L.foot || L.soft, align: 'right' });
    if (!(S.waits && !st.ready) && !S.picks && !S.goes) text(S.choices ? (st.touch ? HINTS.chooseTouch : HINTS.choose) : st.touch ? HINTS.touch : HINTS.keys, W / 2, fy, small, { c: L.soft, align: 'center' });
    if (st.back ?? st.nr > 1) { arrow(g, left + 22, fy - 14, -1, L.soft); area('back', 0, H - 130, 240, 130); }
    return areas;
  }
  return { paint };
}
const arrow = (g, x, y, way, c) => { g.strokeStyle = c; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - way * 11, y - 20); g.lineTo(x + way * 11, y); g.lineTo(x - way * 11, y + 20); g.stroke(); };
