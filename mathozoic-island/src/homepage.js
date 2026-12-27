// WHAT STANDS IN LIGHT OVER THE RADIO DESK: the desk's page, in the holograms' own letters and frame, and the slides from home, in the opening's own look (slidepaint.js A: deep blue, the wormhole's
// rings behind white letters). What is on the page is worked out by contentOf, plain data (tests/home.test.mjs); how it looks is below it.
//   contentOf(S) -> { title, big, nums: [{ n, label, hot }], lines, options: [{ id, text, off }], keys }
//       S: { page: 'main' | 'pick' | 'way' | 'letters' | 'names', step, have, job, ready, sent, days, wayOpen, name, typed, letters }
//   const D = makeDesk({ tall })    D.page, D.sheet: holo.js Panels     D.show(content), D.slide(slide, { nr, of, old, words, picture })
import { Panel } from '../../labs/holo-ui/holo.js?v=4';
import { drawFrame, drawButton, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=2';
import { LOOKS, SHEET } from './slidepaint.js?v=2';
import { HOME } from './rules_home.js?v=1';
import { READY, JOBS, NAMES } from './letters.js?v=1';

const N = HOME.power, num = (n, label, hot = false) => ({ n, label, hot });
export function contentOf(S) {
  const opt = (id, text, off = false) => ({ id, text, off }), more = (need) => Math.max(0, need - S.have), needs = (need, what) => [num(need, what), num(S.have, 'your base makes', S.have >= need), ...(more(need) ? [num(more(need), 'more to go', true)] : [])];
  if (S.typed != null) return { title: S.page === 'names' ? 'A name for your lab' : 'Your message', big: '', typed: S.typed, lines: [], options: [opt('done', 'Done', !S.typed.trim()), opt('untype', 'Back')] };
  if (S.page === 'pick') return { title: 'Send a message home', big: 'What do we say?', lines: [], options: [...READY.map((r) => opt('say:' + r.id, r.text)), opt('write', 'Write your own')] };
  if (S.page === 'names') return { title: 'A name for your lab', big: 'What is it called?', lines: [], options: [...NAMES.map((n, i) => opt('name:' + i, n)), opt('write', 'Another name')] };
  if (S.page === 'letters') return { title: 'Letters from home', big: '', lines: [], options: [...S.letters.map((l) => opt('read:' + l.id, l.text)), opt('back', 'Back')] };
  if (S.page === 'way') {
    if (S.wayOpen) return { title: 'The way home', big: more(N.way) ? 'The way is asleep' : 'The way is open', nums: more(N.way) ? needs(N.way, 'it needs') : [], lines: more(N.way) ? [] : ['Out of this room and through the door across the hall.'], options: [...(S.name ? [] : [opt('stay', 'We are staying')]), opt('back', 'Back')] };
    return { title: 'The way home', big: '', nums: needs(N.way, 'the way home needs'), lines: ['You can always come back.'], options: [opt('open', 'Open the way', more(N.way) > 0), opt('stay', S.name ? 'Change the name' : 'We are staying'), opt('back', 'Back')] };
  }
  // (the first page, by how far the story has come)
  if (S.step === 'quiet') return more(N.message) ? { title: 'Radio desk', big: 'Is anybody there?', nums: needs(N.message, 'a message needs'), lines: ['Make more power, and we can ask.'], options: [] } : { title: 'Radio desk', big: 'Is anybody there?', nums: needs(N.message, 'a message needs'), lines: [], options: [...READY.map((r) => opt('say:' + r.id, r.text)), opt('write', 'Write your own')] };
  if (S.step === 'waiting') return { title: 'Radio desk', big: 'Message sent', sent: S.sent, lines: ['Listen again in the morning.'], options: [] };
  const rest = [opt('way', 'The way home'), opt('letters', 'Letters')]; if (S.step === 'free') return { title: S.name || 'Radio desk', big: 'All is well', lines: [], options: rest };
  const J = JOBS.find((j) => j.id === S.job); return S.ready ? { title: 'Home is waiting', big: J.does, done: true, nums: needs(N.small, 'a small message needs'), lines: [], options: [opt('send', J.there, more(N.small) > 0), ...rest] } : { title: 'Home asks', big: J.does, lines: J.ask.lines, options: rest };
}

// ── drawn ── everything goes one under another, so that one drawing serves a wide screen and a phone held upright
export function makeDesk({ tall = false, touch = false } = {}) {
  const W = tall ? 330 : 470, PAD = tall ? 20 : 26; let C = null, hotKey = 0, S = null, O = {};
  const parts = (c) => {
    const L = [], b = tall ? 19 : 24, w = W - 2 * PAD; let y = 52; for (const t of c.big ? wrap(c.big, b, w) : []) { y += b; L.push(['big', t, y]); y += b * 0.62; } if (c.done) L[0].push(true);
    if (c.typed != null) { L.push(['box', c.typed, y + 4]); y += 62; } if (c.sent) { L.push(['sent', c.sent, y + 22]); y += 40; }
    if (c.nums?.length) { L.push(['nums', c.nums, y + 6]); y += tall ? 92 : 88; } for (const l of c.lines || []) for (const t of wrap(l, 12.5, w)) { y += 15; L.push(['line', t, y]); y += 7; }
    // (what one can press: side by side where there is room)
    const two = !tall && c.options.length > 1, bw = two ? (w - 14 - (touch ? 0 : 44)) / 2 : w - (touch ? 0 : 22), bh = 38; if (c.options.length) y += 12; c.options.forEach((o, i) => { const k = touch ? 0 : 22, x = PAD + k + (two ? (i % 2) * (bw + 14 + k) : 0), Y = y + (two ? Math.floor(i / 2) : i) * (bh + 10); L.push(['opt', o, Y, x, bw, bh, i]); }); if (c.options.length) y += Math.ceil(c.options.length / (two ? 2 : 1)) * (bh + 10) - 10; return { L, h: y + 26 };
  };
  const page = new Panel({ w: W, h: 200, depth: false, order: 40, items: false, draw: (g, P) => {
    if (!C) return; const { L, h } = parts(C); drawFrame(g, 0, 0, W, h, { cut: [20, 12, 20, 12], steps: { top: [[20, 150, 7]], right: [[-90, -24, 5]], bottom: [[-140, -26, 6]] }, lit: ['top0', 'right0'], film: 0.74 }); write(g, C.title, PAD, 32, 13, { colour: INK.soft });
    for (const [kind, v, y, x, w, bh, i] of L) {
      if (kind === 'big') { write(g, v, PAD, y, tall ? 19 : 24, { colour: '#ffffff', weight: 1.05 }); if (x === true) { const X = PAD + widthOf(v, tall ? 19 : 24) + 14; if (X < W - 30) { g.beginPath(); g.moveTo(X, y - 9); g.lineTo(X + 6, y - 2); g.lineTo(X + 18, y - 18); glow(g, 2, '#c8f4ff', 1); } } }
      else if (kind === 'line') write(g, v, PAD, y, 12.5, { colour: INK.text }); else if (kind === 'sent') write(g, v, PAD, y, 17, { colour: '#8fe0ff' });
      else if (kind === 'nums') { const n = v.length, cw = (W - 2 * PAD) / Math.max(2, n); v.forEach((q, j) => { const X = PAD + cw * j; write(g, q.n, X, y + 38, tall ? 32 : 36, { colour: q.hot ? '#ffffff' : '#9fdcff', weight: 1.1 }); wrap(q.label, tall ? 10 : 11.5, cw - 10).forEach((t, r) => write(g, t, X, y + 56 + r * 14, tall ? 10 : 11.5, { colour: INK.soft })); }); }
      else if (kind === 'box') { drawFrame(g, PAD, y, W - 2 * PAD, 44, { cut: [10, 0, 10, 0], inner: 0, film: 0.5, grid: 0 }); P.hit('box', PAD, y, W - 2 * PAD, 44, { id: 'write' }); let s = tall ? 15 : 18; while (widthOf(v, s) > W - 2 * PAD - 30 && s > 8) s -= 0.5; write(g, v, PAD + 12, y + 29, s, { colour: '#ffffff' }); const X = PAD + 14 + widthOf(v, s) + (v ? 5 : 0); g.beginPath(); g.moveTo(X, y + 11); g.lineTo(X, y + 33); glow(g, 1.4, '#bfe9ff', 0.8); }
      else if (kind === 'opt') { const hot = !v.off && (P.hit('o:' + v.id, x, y, w, bh, { opt: v.id }) || hotKey === i + 1); drawButton(g, x, y, w, bh, v.off ? 'off' : hot ? 'hot' : ''); let s = 14; while (widthOf(v.text, s) > w - 18 && s > 8) s -= 0.5; write(g, v.text, x + w / 2, y + bh / 2 + s * 0.42, s, { align: 'center', colour: v.off ? INK.dim : '#ffffff' }); if (!touch) write(g, String(i + 1), x - 9, y + bh / 2 + 5, 11, { align: 'right', colour: v.off ? INK.dim : INK.soft }); }
    }
  } }); page.speed = 3.2;

  // ── a slide ── the opening's own sheet, cut at its corners as every page of light here is
  const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif', L = LOOKS.A, SW = tall ? 400 : 700, SH = tall ? 330 : 350; let back = null, says = null;
  const sheet = new Panel({ w: SW, h: SH, depth: false, order: 40, items: false, draw: (g, P) => {
    if (!says) return; const { slide: s, nr, of, old, words, picture } = says; if (!back) { back = document.createElement('canvas'); [back.width, back.height] = SHEET; L.back(back.getContext('2d')); }
    const pts = outline(0, 0, SW, SH, { cut: [22, 14, 22, 14], steps: { top: [[26, 170, 7]], bottom: [[-170, -30, 6]] } }), path = () => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); }; g.save(); path(); g.clip(); g.globalAlpha = 0.9; if (tall) g.drawImage(back, 600, 0, 1000, 800, 0, -8, SW, SH + 16); else g.drawImage(back, 0, 0, 1600, 800, 0, -8, SW, SH + 16); g.globalAlpha = 1; if (tall) { g.fillStyle = 'rgba(4, 18, 36, 0.38)'; g.fillRect(0, -10, SW, SH + 20); } g.restore(); path(); glow(g, 1.6, L.line, 0.9);
    const left = tall ? 24 : 38, room = (picture ? SW * 0.56 : s.face && !tall ? SW * 0.66 : SW - left) - left * 0.6, put = (t, x, y, px, { c = L.ink, bold = false, wide = room } = {}) => { const w = bold ? 600 : 400; g.font = `${w} ${px}px ${FONT}`; const m = g.measureText(t).width; if (m > wide) { px *= wide / m; g.font = `${w} ${px}px ${FONT}`; } g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); }, folds = (t, px, bold) => { g.font = `${bold ? 600 : 400} ${px}px ${FONT}`; const out = []; let l = ''; for (const w of t.split(' ')) { const q = l ? l + ' ' + w : w; if (l && g.measureText(q).width > room) { out.push(l); l = w; } else l = q; } if (l) out.push(l); return out; };
    let y = tall ? 46 : 58; if (s.over) { put(words(s.over).split('').join('\u2009'), left, y, tall ? 16 : 20, { c: L.soft, bold: true }); y += tall ? 8 : 10; } else y -= tall ? 14 : 12;
    const B = tall ? 37 : 47; for (const t of folds(words(s.big), B, true)) { y += B * 1.08; put(t, left, y, B, { bold: true }); } y += tall ? 8 : 12; const M = tall ? 22 : 27; for (const l of s.lines || []) for (const t of folds(words(l), M)) { y += M * 1.28; put(t, left, y, M, { c: '#d6ecfa' }); }
    if (old && s.more) { y += tall ? 12 : 16; const m = tall ? 16 : 19; for (const t of folds(words(s.more), m)) { y += m * 1.32; put(t, left, y, m, { c: L.soft }); } }
    if (picture) { const pw = SW * 0.36, ph = pw * 0.625, px = SW - pw - 30, py = SH / 2 - ph / 2; g.save(); g.translate(px + pw / 2, py + ph / 2); g.rotate(0.03); g.fillStyle = '#eef6fb'; g.fillRect(-pw / 2 - 7, -ph / 2 - 7, pw + 14, ph + 26); g.drawImage(picture, -pw / 2, -ph / 2, pw, ph); g.restore(); }
    g.font = `400 ${tall ? 15 : 16}px ${FONT}`; g.fillStyle = L.soft; g.textAlign = 'right'; if (of > 1) g.fillText(`${nr} / ${of}`, SW - 30, SH - 20); g.textAlign = 'left'; g.fillText(touch ? 'Tap to go on' : 'Click, or press E', left, SH - 20); P.hit('on', 0, 0, SW, SH, { on: true });
  } }); sheet.speed = 2.8;

  const D = {
    page, sheet, tall, get content() { return C; }, get slide() { return says && says.slide; },
    show(c) { const key = JSON.stringify(c); if (key === O.key && page.want) return; O.key = key; C = c; hotKey = 0; const h = Math.round(parts(c).h); if (Math.abs(h - page.h) > 0.5) page.size(W, h); page.dirty = true; page.show(true); sheet.show(false); },
    paint(o) { says = o; sheet.dirty = true; sheet.show(true); page.show(false); }, hide() { page.show(false); sheet.show(false); },
    // (the one the arrow keys are on)
    move(d) { if (!C?.options.length) return; const n = C.options.length; let k = hotKey || (d > 0 ? 0 : n + 1); for (let i = 0; i < n; i++) { k = ((k - 1 + d + n) % n) + 1; if (!C.options[k - 1].off) break; } hotKey = k; page.dirty = true; }, get lit() { return C?.options[hotKey - 1]?.off ? null : C?.options[hotKey - 1]?.id || null; }, pick: (n) => { const o = C?.options[n - 1]; return o && !o.off ? o.id : null; },
    update(dt) { page.update(dt); sheet.update(dt); }, dispose() { page.dispose(); sheet.dispose(); },
  };
  return D;
}
