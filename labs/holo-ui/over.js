// OVER SOMEONE'S HEAD: a marker of light in the world, so you can find your partner: who, and what they are doing; far off it
// shrinks to a tick with the distance, and the tick shows faintly through whatever hides them. Used by this lab (marks.js) and by the
// game (mathozoic-island/), so nothing of a page's own is asked for here.
//   const M = makeOver(parent, name, { whole })      M.label, M.away (holo.js Panels), M.tick; whole: the name is never cut into by what is in
//     front of it (among rooms: a door's lintel); the page then says when it is in sight (`words`)
//   M.update(dt, camera, H, { at, doing, on, close, up, bob })    each frame: at: over their head (the world's); doing: a few words, or a few lines of them (\n)
//     ('' for the name alone); close: the words whatever the distance; up: metres higher up the screen (to clear another sign);
//     bob: metres it drifts just now; words: false for the tick alone      M.named(name): somebody else, or called something else, from now on
import * as THREE from 'three';
import { Panel, LIGHT, keepIn, covered } from './holo.js?v=10';
import { drawFrame, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=4';
import { pxAt } from './prompt.js?v=11';

export const FAR = 13;                     // metres past which the marker is a tick alone
export function makeOver(parent, name, { whole = false } = {}) {
  let doing = null, far = '', tall = 46;   // null: not sized yet (a name alone is a shorter label)
  const label = new Panel({ w: 170, h: 46, order: 30, depth: !whole, draw: (g, P) => { const w = P.w; drawFrame(g, 0, 0, w, P.h - 4, { cut: [12, 0, 12, 0], steps: { bottom: [[w / 2 - 22, w / 2 + 22, 5]] }, lit: ['bottom0'], inner: 0, grid: 0, film: 0.5, line: 1.1 }); write(g, name, 14, 18, 12.5, { colour: '#ffffff', weight: 1.1 }); if (doing) { const L = doing.split('\n'); L.forEach((q, i) => write(g, q, 14, 34 + i * 16, L.length > 1 ? 11 : 9.5, { colour: L.length > 1 ? '#ffffff' : INK.text })); } } }); label.speed = 5; parent.add(label.group);
  const away = new Panel({ w: 70, h: 20, order: 31, depth: false, draw: (g) => write(g, far, 35, 15, 11, { align: 'center', colour: INK.hot }) }); away.speed = 5; parent.add(away.group);
  // the tick: a small arrowhead of light over their head, drawn twice: bright where it is seen, faint through whatever hides it
  const shape = (() => { const g = new THREE.BufferGeometry(), a = [[-9, 13], [0, 4], [9, 13], [9, 8], [0, -1], [-9, 8]]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4].flatMap((i) => [...a[i], 0]), 3)); return g; })();
  const mk = (k, depth) => { const m = new THREE.Mesh(shape, new THREE.ShaderMaterial({ uniforms: { uK: { value: k } }, ...LIGHT, side: THREE.DoubleSide, depthTest: depth, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4( vec3( 0.55, 0.86, 1.0 ) * uK, uK * 0.6 ); }' })); m.renderOrder = 32; return m; };
  const tick = new THREE.Group(); tick.add(mk(0.32, false), mk(0.9, true)); parent.add(tick);
  const V = new THREE.Vector3(), D = new THREE.Vector3();
  // (never read through a page that is up: g: what hangs there, so many of its own points wide and high)
  const hidden = (g, camera, H, s, w, h) => { D.copy(g.position).applyMatrix4(camera.matrixWorldInverse); if (D.z > -0.2) return false; const k = H / (-2 * D.z * Math.tan(camera.fov * Math.PI / 360)); return covered(D.x * k, D.y * k, w / 2 * s * k, h / 2 * s * k); };
  return { label, away, tick, named(n) { if (n === name) return; name = n; doing = null; label.dirty = true; },
    update(dt, camera, H, { at, doing: does = '', on = true, close = false, up = 0, bob = 0, words = true }) {
      V.copy(at); const s = pxAt(camera, V, H), d = camera.position.distanceTo(V), near = d < FAR || close; V.addScaledVector(D.set(0, 1, 0).applyQuaternion(camera.quaternion), up * s);
      tick.visible = on; tick.position.copy(V); tick.quaternion.copy(camera.quaternion); tick.scale.setScalar(s * (near ? 1 : 1.25)); tick.position.y += bob;
      if (does !== doing) { doing = does; const L = doing.split('\n'), size = L.length > 1 ? 11 : 9.5; tall = doing ? 46 + (L.length - 1) * 16 : 30; label.size(Math.max(doing ? 96 : 30 + widthOf(name, 12.5), doing ? Math.max(...L.map((q) => widthOf(q, size))) + 30 : 0), tall); label.dirty = true; } label.group.quaternion.copy(camera.quaternion); label.group.scale.setScalar(s); label.group.position.copy(V).addScaledVector(D.set(0, 1, 0).applyQuaternion(camera.quaternion), (21 + tall / 2) * s);
      const t = Math.round(d) + ' m'; if (t !== far) { far = t; away.dirty = true; } away.group.quaternion.copy(camera.quaternion); away.group.scale.setScalar(s); away.group.position.copy(V).addScaledVector(D, 27 * s); keepIn(label, camera, s);
      label.show(on && near && words && !hidden(label.group, camera, H, s, label.w, label.h)); away.show(on && !near && !hidden(away.group, camera, H, s, away.w, away.h)); if (on) tick.visible = !hidden(tick, camera, H, s, 18, 14);
      label.update(dt); away.update(dt);
    } };
}
