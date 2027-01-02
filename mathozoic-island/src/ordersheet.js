// THE SMALL SHEET OF LIGHT BESIDE YOUR PARTNER: what can be asked of them, each a figure in lines with a word under it; Gather opens a second row, the things themselves. It hangs on the outer side of them, never over the middle
// of the picture; on an upright phone along the top. The pieces are the Hologram UI Lab's (labs/holo-ui/holo.js, frame.js, type.js, items.js).
//   const H = makeSheet({ camera, name })      H.show(cells | null)      cells: [{ id, word, draws: 'come' | 'wait' | 'gather' | 'build' | 'watch' | 'what' | 'back' | null, item: a thing's id | null, dull: '' | why not }]
//   H.update(dt, { W, H, at: over their head (the world's), touch, tall })      H.hit(x, y) -> a cell's id or null      H.over(x, y) -> true on the sheet at all      H.hot(id)      H.draw(renderer)      H.open
import * as THREE from 'three';
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, drawButton, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { sheetAt } from './jobrules.js?v=13';
import './goodslook.js?v=18';

const CELL = 92, HIGH = 90, GAP = 6, SIDE = 14, FOOT = 12, TAU = Math.PI * 2;
// the figures, each in a square of 48 round its middle (0, 0), y down: strokes of light
const line = (g, ...p) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const head = (g, x, y, r = 4.2) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
export const FIGURES = {
  // someone walking after someone
  come(g) { head(g, 9, -17); line(g, 9, -12, 7, 2); line(g, 7, 2, 14, 11, 12, 20); line(g, 7, 2, 1, 11, -4, 19); line(g, 8.5, -9, 15, -2, 19, -5); line(g, 8.5, -9, 1, -3, 2, 3); line(g, -20, -3, -8, -3); line(g, -12, -7, -8, -3, -12, 1); },
  // someone standing, a hand held up
  wait(g) { head(g, -2, -17); line(g, -2, -12, -2, 3); line(g, -2, 3, -6, 20); line(g, -2, 3, 3, 20); line(g, -2, -9, -9, -1, -8, 6); line(g, -2, -9, 8, -7, 10, -17); line(g, -16, 21, 13, 21); },
  // an axe over a log
  gather(g) { line(g, -14, 13, 10, -17); line(g, 3, -19, 12, -21, 19, -13, 16, -6); line(g, 3, -19, 16, -6); g.moveTo(-7, 13); g.ellipse(-12, 15, 4, 6, 0, 0, TAU); line(g, -12, 9, 14, 9); line(g, -12, 21, 14, 21); g.moveTo(14, 9); g.ellipse(14, 15, 4, 6, 0, -Math.PI / 2, Math.PI / 2); },
  // pointed logs side by side, the next one coming down
  build(g) { for (const [x, y] of [[-15, 0], [-5, 0]]) line(g, x - 4, 20, x - 4, y - 8, x, y - 14, x + 4, y - 8, x + 4, 20); line(g, 6, 6, 6, -13, 10, -19, 14, -13, 14, 6); line(g, 10, 9, 10, 19); line(g, 6, 15, 10, 19, 14, 15); line(g, -19, 5, -1, 5); },
  // an eye, and the way round it looks
  watch(g) { g.moveTo(-18, 0); g.quadraticCurveTo(0, -17, 18, 0); g.quadraticCurveTo(0, 17, -18, 0); g.moveTo(6, 0); g.arc(0, 0, 6, 0, TAU); line(g, -13, -13, -17, -18); line(g, 0, -15, 0, -21); line(g, 13, -13, 17, -18); },
  // a question mark
  what(g) { g.moveTo(-9, -9); g.bezierCurveTo(-9, -24, 11, -24, 11, -9); g.bezierCurveTo(11, 0, 0, 0, 0, 10); g.moveTo(1.6, 18); g.arc(0, 18, 1.6, 0, TAU); },
  back(g) { line(g, 10, 0, -10, 0); line(g, -3, -7, -10, 0, -3, 7); },
};
// (way B, ?ask=B, for him to compare: a row along the bottom, over what you carry)
export function makeSheet({ camera, name, way = 'A' }) {
  const front = new THREE.Scene(); let cells = null, was = null, cols = 5, keys = true, short = false, how = '', title = '', V = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), at = [0, 0], size = [1, 1];
  const C = () => (short ? 112 : CELL);          // (short: by thumb on a phone on its side. Its words were 6 to 8 points high there: wider ones, and why it can't be on two lines)
  const top0 = () => (keys ? 46 : 32), place = (i) => [SIDE + (i % cols) * (C() + GAP), top0() + Math.floor(i / cols) * (HIGH + (keys ? 18 : GAP))];
  const P = new Panel({ w: 480, h: 130, order: 74, depth: false, draw(g, P) {
    const L = cells || was || []; drawFrame(g, 0, 0, P.w, P.h, { cut: [16, 6, 16, 6], steps: { top: [[P.w * 0.36, P.w * 0.64, 6]], bottom: [[24, 84, -5]] }, lit: ['top0'], film: 0.6, inner: 0, grid: 0 }); write(g, title, SIDE + 2, 21, 13, { colour: '#ffffff', weight: 1.1 }); const items = [];
    L.forEach((c, i) => {
      const [x, y] = place(i), hot = P.hit(c.id, x, y, C(), HIGH) && !c.dull; drawButton(g, x, y, C(), HIGH, c.dull ? 'off' : hot ? 'hot' : ''); const cx = x + C() / 2, why = short && c.dull && widthOf(c.dull, 9.2) > C() - 10 ? wrap(c.dull, 9.5, C() - 10).slice(0, 2) : null; if (c.item) items.push({ key: c.id, id: c.item, x: cx, y: y + (why ? 27 : 34), size: why ? 38 : 44, hot, dim: !!c.dull }); else if (FIGURES[c.draws]) { g.save(); g.translate(cx, y + (why ? 25 : c.draws === 'what' ? 25 : 32)); if (c.draws === 'what') g.scale(0.72, 0.72); if (why) g.scale(0.82, 0.82); if (c.dull) g.globalAlpha *= 0.4; g.beginPath(); FIGURES[c.draws](g); glow(g, hot ? 2 : 1.5, hot ? '#ffffff' : '#a9dcff', hot ? 1 : 0.7); g.restore(); }
      const two = !c.dull && widthOf(c.word, 11) > (C() - 10) * 1.3 ? wrap(c.word, 10, C() - 8) : null /* (two lines, or three) */, s = Math.min(11, 11 * (C() - (short ? 10 : 16)) / Math.max(1, widthOf(c.word, 11))); if (two) two.forEach((t, j) => write(g, t, cx, y + HIGH - 9 - (two.length - 1 - j) * 13, 10, { align: 'center', colour: '#ffffff', weight: 1.05 })); else write(g, c.word, cx, y + HIGH - (why ? 34 : c.dull ? 23 : 12), s, { align: 'center', colour: c.dull ? INK.soft : '#ffffff', weight: 1.05 }); if (why) why.forEach((t, j) => write(g, t, cx, y + HIGH - 21 + j * 13, 9.5, { align: 'center', colour: INK.soft })); else if (c.dull) { const most = short ? 9.5 : 8.5, q = Math.min(most, most * (C() - (short ? 10 : 14)) / Math.max(1, widthOf(c.dull, most))); write(g, c.dull, cx, y + HIGH - 9, q, { align: 'center', colour: INK.soft }); }
      // (the key for it stands over the button, never on it)
      if (keys && !c.dull) write(g, String(i + 1), cx, y - 3, 9.5, { align: 'center', colour: INK.soft });
    }); P.items(items);
  } }); P.speed = 4.5; front.add(P.group);
  const fit = () => { const n = (cells || was || []).length, rows = Math.ceil(n / cols), c = Math.min(cols, n); const w = SIDE * 2 + c * C() + (c - 1) * GAP, h = top0() + rows * HIGH + (rows - 1) * (keys ? 18 : GAP) + FOOT; if (P.w !== w || P.h !== h) P.size(w, h); P.dirty = true; };
  // (before the eyes as they are at that moment. Once more as it is drawn: in the room by the way home the view is held off the skin after everything else has been told, homeroom.js hold)
  let put = null; const hang = () => { if (!put) return; const [W, T, s] = put, d = 3, half = Math.tan(camera.fov * Math.PI / 360) * d, g = P.group; g.position.set((at[0] / W * 2 - 1) * half * camera.aspect, (1 - at[1] / T * 2) * half, -d).applyMatrix4(camera.matrixWorld); g.quaternion.copy(camera.quaternion); g.scale.setScalar(2 * half / T * s); g.updateMatrixWorld(true); };
  const H = {
    front, panel: P, get open() { return !!cells; }, get cells() { return cells; }, at: () => at, box: () => [at[0] - P.w * size[0] / 2, at[1] - P.h * size[0] / 2, P.w * size[0], P.h * size[0]],
    show(list, says = title) { if (list && !cells) how = ''; if (list) was = cells = list; else cells = null; title = says; P.setHot(null); if (list) fit(); P.show(!!list); },
    // where it hangs: points of the screen. Beside them, their face in sight, clear of the middle; upright: at the foot of the picture, their face over it
    update(dt, { W, H: T, at: over, touch = false, tall = W < 700 }) {
      if (touch && T < 520 && W > T) tall = false;      // (a small phone on its side is not an upright one: the sheet stood half over the screen's top there)
      const low = way === 'B', c = low ? (tall ? 3 : 6) : tall || T < 520 || (cells || was || []).length > 5 ? 3 : 5, k = !touch, l = touch && !tall && T < 520 && !low; if (c !== cols || k !== keys || l !== short) { cols = c; keys = k; short = l; if (cells) fit(); } if (P.group.visible) {
        const s = Math.min(low ? 0.8 * Math.max(1, T / 760) : tall ? 1.15 : Math.max(1, Math.min(1.6, T / 760)), (W - 16) / P.w), w = P.w * s, h = P.h * s, q = V.copy(over).project(camera), seen = q.z < 1 && Math.abs(q.x) < 1.1, sx = (q.x + 1) / 2 * W, sy = (1 - q.y) / 2 * T; size = [s];
        const px = T / (2 * Math.tan(camera.fov * Math.PI / 360) * Math.max(0.5, camera.position.distanceTo(over))), to = sheetAt({ W, T, w, h, sx, sy, px, seen, tall, low: touch && T < 520, how, open: P.open > 0.05 }); let { x, y } = to; how = to.how;
        if (low) { x = W / 2; y = T - h / 2 - (tall ? 150 : 96) * Math.max(1, T / 760); } if (P.open < 0.05 || !at[2]) at = [x, y, 1]; else { const e = 1 - Math.exp(-dt * 7); at[0] += (x - at[0]) * e; at[1] += (y - at[1]) * e; }
        put = [W, T, s]; hang();
      } else at = [at[0], at[1], 0]; P.update(dt); }, meet(x, y, W, T) { ndc.set(x / W * 2 - 1, 1 - y / T * 2); ray.setFromCamera(ndc, camera); return P.meet(ray); },
    hit(x, y, W, T, pad = 0) { const m = cells && H.meet(x, y, W, T), r = m && P.at(m.x, m.y, pad); return r ? r.id : null; }, over(x, y, W, T) { const m = cells && H.meet(x, y, W, T); return !!m && m.x > -4 && m.y > -4 && m.x < P.w + 4 && m.y < P.h + 4; },
    hot(id) { P.setHot(id); }, name(n) { title = n; P.dirty = true; }, draw(R) { if (!P.group.visible) return; hang(); const auto = R.autoClear; R.autoClear = false; R.clearDepth(); R.render(front, camera); R.autoClear = auto; },
  }; title = name; return H;
}
