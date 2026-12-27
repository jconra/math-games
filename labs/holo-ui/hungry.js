// HUNGER SAID IN THE WORLD (the game's maker: "Maybe for hunger you can get a popup that is in the 3d world over the fire pit, or some part of
// your camp"): food asked for in light over a place of your camp's: how hungry, the food you have left as a number, and what it does to you.
// Used by this lab (marks.js, over the fire pit) and by the game (mathozoic-island/), so nothing of a page's own is asked for here.
//   const H = makeHungry(parent)      H.panel: the hologram (holo.js Panel)
//   H.place(camera, screenH, { at, lift, bob })   before anything is hung round it: over the point `at` (its light rises from there), its foot
//                                     `lift` metres over that (0.55); never smaller on the screen than it can be read
//   H.update(dt, { food, on, at })    shown while food (0 to 100) is under logic.js HUNGRY and `on`
import * as THREE from 'three';
import { Panel, makeCone } from './holo.js?v=10';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write } from './type.js?v=3';
import { hungerWord, pace } from './logic.js?v=9';
import { faceYaw } from './inventory.js?v=18';
import { pxAt } from './prompt.js?v=10';

export function makeHungry(parent) {
  let word = '', food = -1, now = 100; const V = new THREE.Vector3();
  const panel = new Panel({ w: 268, h: 128, order: 28, draw: (g, P) => { const w = P.w, h = P.h; drawFrame(g, 0, 0, w, h, { cut: [14, 14, 30, 30], steps: { top: [[40, 120, 6]], bottom: [[90, -90, 6]] }, lit: ['top0', 'bottom0'], film: 0.55 }); write(g, word, 104, 36, 15, { colour: '#ffffff', weight: 1.15 }); const a = write(g, String(food), 104, 66, 19, { colour: '#ffffff', weight: 1.1 }); write(g, 'food', 104 + a + 9, 66, 11, { colour: INK.soft }); write(g, pace(now) < 1 ? 'You walk slower' : 'Time to eat', 104, 90, 10.5, { colour: INK.text });
    g.save(); g.beginPath(); g.ellipse(56, 88, 34, 8, 0, 0, 7); glow(g, 1.6, INK.line, 1); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(56, 88, 25, 5.6, 0, 0, 7); glow(g, 1, INK.line, 1); g.restore(); P.items([{ key: 'f', id: 'berries', x: 56, y: 54, size: 58, hot: false, lively: 0.9 }]); } }), cone = makeCone({ soft: 0.8 }); parent.add(panel.group, cone.group);
  return { panel, cone,
    place(camera, H, { at, lift = 0.55, bob = 0 }) { if (!panel.group.visible) return; V.set(at.x, at.y + lift + 0.6, at.z); const k = Math.max(0.004, pxAt(camera, V, H) * 0.95); panel.group.scale.setScalar(k); panel.group.position.set(at.x, at.y + lift + panel.h / 2 * k + bob, at.z); panel.group.rotation.set(0, faceYaw(at, camera), 0); },
    update(dt, { food: f, on, at }) { now = f; const w = hungerWord(f); if (w && (w !== word || Math.round(f) !== food)) { word = w; food = Math.round(f); panel.dirty = true; } panel.show(on && !!w); panel.update(dt); cone.set(at, panel, 0.1); } };
}
