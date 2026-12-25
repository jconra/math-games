// WHAT IS SAID IN THE WORLD, not on the screen: a marker over your partner (who, and what they are doing), which shrinks to
// a tick with the distance when they are far off and shows as a faint tick through trees; and, when you are hungry, food
// asked for over the fire pit.
import * as THREE from 'three';
import { Panel, makeCone, LIGHT, keepIn } from './holo.js?v=3';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=1';
import { hungerWord, pace } from './logic.js?v=3';
import { faceYaw } from './inventory.js?v=3';
import { PARTNER } from './people.js?v=3';
import { heightAt, SPOT } from './stage.js?v=3';

const pxAt = (camera, p, H) => 2 * camera.position.distanceTo(p) * Math.tan(camera.fov * Math.PI / 360) / H;
export const FAR = 13;                     // metres past which the marker is a tick alone

export function makeMarks(A) {
  let doing = '', far = '';
  const label = new Panel({ w: 170, h: 46, order: 30, draw: (g, P) => { const w = P.w; drawFrame(g, 0, 0, w, 42, { cut: [12, 0, 12, 0], steps: { bottom: [[w / 2 - 22, w / 2 + 22, 5]] }, lit: ['bottom0'], inner: 0, grid: 0, film: 0.5, line: 1.1 }); write(g, PARTNER, 14, 18, 12.5, { colour: '#ffffff', weight: 1.1 }); write(g, doing, 14, 34, 9.5, { colour: INK.text }); } }); label.speed = 5; A.scene.add(label.group);
  const away = new Panel({ w: 70, h: 20, order: 31, depth: false, draw: (g) => write(g, far, 35, 15, 11, { align: 'center', colour: INK.hot }) }); away.speed = 5; A.scene.add(away.group);
  // the tick: a small arrowhead of light over their head, drawn twice: bright where it is seen, faint through whatever hides it
  const shape = (() => { const g = new THREE.BufferGeometry(), a = [[-9, 13], [0, 4], [9, 13], [9, 8], [0, -1], [-9, 8]]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4].flatMap((i) => [...a[i], 0]), 3)); return g; })();
  const mk = (k, depth) => { const m = new THREE.Mesh(shape, new THREE.ShaderMaterial({ uniforms: { uK: { value: k } }, ...LIGHT, side: THREE.DoubleSide, depthTest: depth, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4( vec3( 0.55, 0.86, 1.0 ) * uK, uK * 0.6 ); }' })); m.renderOrder = 32; return m; };
  const tick = new THREE.Group(); tick.add(mk(0.32, false), mk(0.9, true)); A.scene.add(tick);
  // hunger, over the fire
  let word = ''; const hungry = new Panel({ w: 268, h: 128, order: 28, draw: (g, P) => { const f = Math.round(A.vital.food), w = P.w, h = P.h; drawFrame(g, 0, 0, w, h, { cut: [14, 14, 30, 30], steps: { top: [[40, 120, 6]], bottom: [[90, -90, 6]] }, lit: ['top0', 'bottom0'], film: 0.55 }); write(g, word, 104, 36, 15, { colour: '#ffffff', weight: 1.15 }); const a = write(g, String(f), 104, 66, 19, { colour: '#ffffff', weight: 1.1 }); write(g, 'food', 104 + a + 9, 66, 11, { colour: INK.soft }); write(g, pace(A.vital.food) < 1 ? 'You walk slower' : 'Time to eat', 104, 90, 10.5, { colour: INK.text });
    g.save(); g.beginPath(); g.ellipse(56, 88, 34, 8, 0, 0, 7); glow(g, 1.6, INK.line, 1); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(56, 88, 25, 5.6, 0, 0, 7); glow(g, 1, INK.line, 1); g.restore(); P.items([{ key: 'f', id: 'berries', x: 56, y: 54, size: 58, hot: false, lively: 0.9 }]); } }), cone = makeCone({ soft: 0.8 }); A.scene.add(hungry.group, cone.group);
  const V = new THREE.Vector3(), D = new THREE.Vector3(), foot = new THREE.Vector3(SPOT.fire[0], heightAt(...SPOT.fire) + 0.5, SPOT.fire[1]); let food = -1, lift = 0;
  return { label, tick, hungry, tap() { hungry.dirty = true; },
    update(dt, camera, H, on) {
      if (hungry.group.visible) { V.set(foot.x, foot.y + 1.15, foot.z); const k = Math.max(0.004, pxAt(camera, V, H) * 0.95); hungry.group.scale.setScalar(k); hungry.group.position.set(foot.x, foot.y + 0.55 + hungry.h / 2 * k + 0.012 * A.drift * Math.sin(A.t * 0.9), foot.z); hungry.group.rotation.set(0, faceYaw(foot, camera), 0); }
      const p = A.people.partner; V.set(p.x, heightAt(p.x, p.z) + 2.0, p.z); const s = pxAt(camera, V, H), d = camera.position.distanceTo(V), near = d < FAR || on.close;
      // (by the fire they would stand in front of the hunger sign: the marker goes up until it is clear of it)
      let up = 0; if (hungry.group.visible && on.partner) { const k = hungry.group.scale.y, px = (v) => { v.project(camera); return [v.x * H * camera.aspect / 2, v.y * H / 2]; }, [mx, my] = px(D.copy(V)), [hx, hy] = px(D.copy(hungry.group.position)), [, top] = px(D.copy(hungry.group.position).setY(hungry.group.position.y + hungry.h / 2 * k)); if (Math.abs(mx - hx) < (hungry.w * (top - hy) * 2 / hungry.h + label.w) / 2 + 6 && my > 2 * hy - top - 70 && my < top + 10) up = top + 10 - my; }
      lift += (up - lift) * (1 - Math.exp(-dt * 7)); V.addScaledVector(D.set(0, 1, 0).applyQuaternion(camera.quaternion), lift * s);
      tick.visible = on.partner; tick.position.copy(V); tick.quaternion.copy(camera.quaternion); tick.scale.setScalar(s * (near ? 1 : 1.25)); tick.position.y += 0.004 * A.drift * Math.sin(A.t * 2);
      if (p.doing !== doing) { doing = p.doing; label.size(Math.max(96, widthOf(doing, 9.5) + 30), 46); } label.show(on.partner && near); label.group.quaternion.copy(camera.quaternion); label.group.scale.setScalar(s); label.group.position.copy(V).addScaledVector(D.set(0, 1, 0).applyQuaternion(camera.quaternion), 44 * s);
      const t = Math.round(d) + ' m'; if (t !== far) { far = t; away.dirty = true; } away.show(on.partner && !near); away.group.quaternion.copy(camera.quaternion); away.group.scale.setScalar(s); away.group.position.copy(V).addScaledVector(D, 27 * s); keepIn(label, camera, s);
      const w = hungerWord(A.vital.food); if (w && (w !== word || Math.round(A.vital.food) !== food)) { word = w; food = Math.round(A.vital.food); hungry.dirty = true; } hungry.show(on.hunger && !!w);
      label.update(dt); away.update(dt); hungry.update(dt); cone.set(foot, hungry, 0.1);
    } };
}

