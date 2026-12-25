// WHAT IS SAID IN THE WORLD, not on the screen: a marker over your partner (who, and what they are doing), which shrinks to
// a tick with the distance when they are far off and shows as a faint tick through trees; and, when you are hungry, food
// asked for over the fire pit.
import * as THREE from 'three';
import { Panel, makeCone } from './holo.js?v=3';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write } from './type.js?v=2';
import { hungerWord, pace } from './logic.js?v=4';
import { faceYaw } from './inventory.js?v=4';
import { PARTNER } from './people.js?v=4';
import { heightAt, SPOT } from './stage.js?v=4';
import { pxAt } from './prompt.js?v=2';
import { makeOver, FAR } from './over.js?v=2';

export { FAR };

export function makeMarks(A) {
  const over = makeOver(A.scene, PARTNER), { label, tick } = over;
  // hunger, over the fire
  let word = ''; const hungry = new Panel({ w: 268, h: 128, order: 28, draw: (g, P) => { const f = Math.round(A.vital.food), w = P.w, h = P.h; drawFrame(g, 0, 0, w, h, { cut: [14, 14, 30, 30], steps: { top: [[40, 120, 6]], bottom: [[90, -90, 6]] }, lit: ['top0', 'bottom0'], film: 0.55 }); write(g, word, 104, 36, 15, { colour: '#ffffff', weight: 1.15 }); const a = write(g, String(f), 104, 66, 19, { colour: '#ffffff', weight: 1.1 }); write(g, 'food', 104 + a + 9, 66, 11, { colour: INK.soft }); write(g, pace(A.vital.food) < 1 ? 'You walk slower' : 'Time to eat', 104, 90, 10.5, { colour: INK.text });
    g.save(); g.beginPath(); g.ellipse(56, 88, 34, 8, 0, 0, 7); glow(g, 1.6, INK.line, 1); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(56, 88, 25, 5.6, 0, 0, 7); glow(g, 1, INK.line, 1); g.restore(); P.items([{ key: 'f', id: 'berries', x: 56, y: 54, size: 58, hot: false, lively: 0.9 }]); } }), cone = makeCone({ soft: 0.8 }); A.scene.add(hungry.group, cone.group);
  const V = new THREE.Vector3(), D = new THREE.Vector3(), foot = new THREE.Vector3(SPOT.fire[0], heightAt(...SPOT.fire) + 0.5, SPOT.fire[1]); let food = -1, lift = 0;
  return { label, tick, hungry, tap() { hungry.dirty = true; },
    update(dt, camera, H, on) {
      if (hungry.group.visible) { V.set(foot.x, foot.y + 1.15, foot.z); const k = Math.max(0.004, pxAt(camera, V, H) * 0.95); hungry.group.scale.setScalar(k); hungry.group.position.set(foot.x, foot.y + 0.55 + hungry.h / 2 * k + 0.012 * A.drift * Math.sin(A.t * 0.9), foot.z); hungry.group.rotation.set(0, faceYaw(foot, camera), 0); }
      const p = A.people.partner; V.set(p.x, heightAt(p.x, p.z) + 2.0, p.z);
      // (by the fire they would stand in front of the hunger sign: the marker goes up until it is clear of it)
      let up = 0; if (hungry.group.visible && on.partner) { const k = hungry.group.scale.y, px = (v) => { v.project(camera); return [v.x * H * camera.aspect / 2, v.y * H / 2]; }, [mx, my] = px(D.copy(V)), [hx, hy] = px(D.copy(hungry.group.position)), [, top] = px(D.copy(hungry.group.position).setY(hungry.group.position.y + hungry.h / 2 * k)); if (Math.abs(mx - hx) < (hungry.w * (top - hy) * 2 / hungry.h + label.w) / 2 + 6 && my > 2 * hy - top - 70 && my < top + 10) up = top + 10 - my; }
      lift += (up - lift) * (1 - Math.exp(-dt * 7)); over.update(dt, camera, H, { at: V, doing: p.doing, on: on.partner, close: on.close, up: lift, bob: 0.004 * A.drift * Math.sin(A.t * 2) });
      const w = hungerWord(A.vital.food); if (w && (w !== word || Math.round(A.vital.food) !== food)) { word = w; food = Math.round(A.vital.food); hungry.dirty = true; } hungry.show(on.hunger && !!w);
      hungry.update(dt); cone.set(foot, hungry, 0.1);
    } };
}

