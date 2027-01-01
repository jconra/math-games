// A NOTE WRITTEN ON A PAGE OF LIGHT: the letters go into a text box of the page's own that nobody sees (Mathwood's own, mathwood-valley/src/ui/flag.js: it keeps every key typed in it from the game), and are
// drawn here in the game's light. The keyboard of a phone comes up when the box is tapped, never before.
//   const N = makeNote(form, changed)      form: an element with a <textarea data-bmfb-type> in it (and a [data-bmfb-send] button: Ctrl and Enter press it); changed(): draw again
//   N.text, N.on (it has the keys now), N.press() (tapped: it takes them), N.leave(), N.clear()
//   N.draw(g, P, { x, y, w, h }, { id, does, size, empty })      the box itself on a Panel; empty: the words in it while nothing is written
//   linesOf(text, size, width) -> [{ t, from }], where(lines, i) -> { line, x: letters before }      plain, no page (tests/tellus.test.mjs)
import { drawFrame, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=4';

// (each line: its words and the place in the text of its first letter. A word longer than the box goes over the edge of nothing: it is cut)
export function linesOf(text, size, width) {
  const out = [], s = String(text); let from = 0, room = null, i = 0; const wide = (a, b) => widthOf(s.slice(a, b), size);
  for (; i <= s.length; i++) {
    const c = s[i]; if (i === s.length || c === '\n') { out.push({ t: s.slice(from, i), from }); from = i + 1; room = null; continue; }
    if (c === ' ') { room = i; continue; } if (wide(from, i + 1) <= width) continue;
    if (room != null && room >= from) { out.push({ t: s.slice(from, room), from }); from = room + 1; room = null; if (wide(from, i + 1) <= width) continue; } if (i > from) { out.push({ t: s.slice(from, i), from }); from = i; }
  }
  return out;
}
export function where(L, i) { let k = 0; while (k + 1 < L.length && L[k + 1].from <= i) k++; return { line: k, n: Math.max(0, Math.min(L[k].t.length, i - L[k].from)) }; }

export function makeNote(form, changed = () => {}) {
  const area = form.querySelector('textarea'); let at = 0; area.classList.add('mi-typed'); Object.assign(area.style, { minHeight: '0', resize: 'none' }); for (const b of form.querySelectorAll('button')) b.tabIndex = -1;
  // (unseen, but there: a box that is not on the page takes no letters. Nothing on it can be pressed but by us)
  Object.assign(form.style, { position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', padding: '0', border: '0', overflow: 'visible', opacity: '0', pointerEvents: 'none' }); form.setAttribute('aria-label', 'Note'); document.body.append(form);
  for (const t of ['input', 'focus', 'blur', 'keyup', 'select']) area.addEventListener(t, () => changed()); document.addEventListener('selectionchange', () => { if (N.on) changed(); });
  const take = () => { try { area.focus({ preventScroll: true }); } catch (e) { /* (no page) */ } }; area.addEventListener('blur', () => { if (at && performance.now() - at < 600) setTimeout(() => { if (at) take(); }, 0); });
  const N = {
    area, form, get text() { return area.value; }, get on() { return document.activeElement === area; },
    // (a tap's own mouse events come after it and would take the keys away again: it is given them once more)
    press() { at = performance.now(); take(); changed(); },
    leave() { at = 0; if (N.on) area.blur(); changed(); }, clear() { area.value = ''; changed(); },
    draw(g, P, { x, y, w, h }, { id = 'note', does, act, size = 12, empty = '' } = {}) {
      const hot = P.hit(id, x, y, w, h, does ? { does } : { act, note: true }), on = N.on, step = size * 1.62, X = x + 13, L = linesOf(area.value, size, w - 26), most = Math.max(1, Math.floor((h - 14) / step)), i = area.selectionEnd ?? area.value.length, c = where(L, i), top = Math.max(0, Math.min(L.length - most, on ? c.line - most + 1 : L.length - most));
      drawFrame(g, x, y, w, h, { cut: 9, inner: 0, grid: 0, film: on || hot ? 0.85 : 0.5, line: on ? 2 : 1.2 }); if (!area.value && !on) { linesOf(empty, size, w - 34).forEach((q, k) => write(g, q.t, X, y + 10 + size + k * step, size, { colour: INK.soft })); return; }
      L.slice(top, top + most).forEach((q, k) => write(g, q.t, X, y + 10 + size + k * step, size, { colour: '#ffffff' })); if (!on) return;
      const cx = X + widthOf(L[c.line].t.slice(0, c.n), size) + (c.n ? size * 0.3 : 0), cy = y + 10 + size + (c.line - top) * step; g.beginPath(); g.moveTo(cx, cy + 2); g.lineTo(cx, cy - size * 1.35 - 1); glow(g, 1.4, '#ffffff', 0.9);
    },
  };
  return N;
}
