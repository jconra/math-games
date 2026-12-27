// THE PROMPT: a small sign of light at a thing you can use: its key in a box, and what it does. Its size on the screen is
// always the same; it hangs where the thing is, to the right of it, whole on the screen. Used by this lab (chop.js) and by the
// game (mathozoic-island/), so nothing of a page's own is asked for here.
//   const Q = makePrompt(parent)      Q.panel: the hologram (holo.js Panel): Q.panel.show(on), .update(dt), .meet(ray)
//   Q.set(key, text, dull)            'E' or 'Tap', and what it does (a line end in it: a second line, for a narrow screen); dull (or no key): nothing to do
//                                     just now, it only tells you something, so no key is drawn: a key is shown only where it does something
//   Q.hang(camera, at, up, H, aside, below)  each frame: up metres over the point `at`, on a screen H pixels high, `aside` pixels to its right; below: so many points of other signs hang under it, and stay on the screen too
import * as THREE from 'three';
import { Panel, keepIn } from './holo.js?v=10';
import { drawFrame, outline, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=3';

// (metres to a pixel of the screen, at a point)
export const pxAt = (camera, p, H) => 2 * camera.position.distanceTo(p) * Math.tan(camera.fov * Math.PI / 360) / H;

export function makePrompt(parent) {
  let label = '', key = 'E', kw = 40, off = false, wide = 100, high = 40; const V = new THREE.Vector3(), R = new THREE.Vector3();
  const panel = new Panel({ w: 150, h: 40, depth: false, order: 50, draw: (g, P) => {
    const hot = P.hit('go', 0, -4, P.w, P.h + 8, { go: true }) && kw > 0, words = (x) => label.split('\n').forEach((t, i) => write(g, t, x, 26 + 20 * i, 14, { colour: off ? INK.text : INK.hot }));
    if (!kw) { drawFrame(g, 0, 3, P.w, P.h - 6, { cut: [10, 10, 10, 10], inner: 0, grid: 0, film: 0.58, line: 0.9 }); words(16); return; }
    drawFrame(g, kw - 10, 3, P.w - kw + 10, P.h - 6, { cut: [0, 10, 0, 10], inner: 0, grid: 0, film: hot ? 0.8 : 0.58, line: hot ? 1.8 : 1.2 }); g.beginPath(); outline(0, 0, kw, 40, { cut: [11, 0, 11, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = hot ? 'rgba(110, 200, 255, 0.75)' : 'rgba(28, 104, 168, 0.8)'; g.fill(); glow(g, 1.6, '#bfe9ff', 1);
    write(g, key, kw / 2, 28, key.length > 1 ? 13 : 17, { align: 'center', colour: '#ffffff', weight: 1.25 }); words(kw + 12); } }); parent.add(panel.group); panel.speed = 7;
  return { panel, get key() { return key; },
    set(k, text, dull = false) { if (k === key && text === label && dull === off) return; key = k; label = text; off = dull; kw = dull || !k ? 0 : k.length > 1 ? widthOf(k, 13) + 24 : 40; const L = text.split('\n'), w = (kw ? kw + 12 : 16) + Math.max(...L.map((t) => widthOf(t, 14))) + 18, h = 40 + 20 * (L.length - 1); if (Math.abs(w - wide) > 0.5 || h !== high) { wide = w; high = h; panel.size(w, h); } panel.dirty = true; },
    hang(camera, at, up, H, aside = 0, below = 0) { V.set(at.x, at.y + up, at.z); const s = pxAt(camera, V, H) * 1.05; R.set(1, 0, 0).applyQuaternion(camera.quaternion); panel.group.position.copy(V).addScaledVector(R, (panel.w / 2 + aside) * s); const k = keepIn(panel, camera, s, below); panel.group.quaternion.copy(camera.quaternion); panel.group.scale.setScalar(s * k); } };
}
