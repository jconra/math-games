// HEARTS OVER ONE THAT IS GETTING TO KNOW YOU: five of them, seen when you are close. They fill, each from the bottom up, as it trusts you more; with all five full it is yours. The game's maker, 2027-01-01: "the dinosaurs
// you are taming should just have some hearts above them when you get close to them ... So you need like 5 hearts before it is tamed". A big animal takes more handfuls for a heart than a small one (rules_tame.js).
//   const H = makeHearts(parent)     H.update(dt, camera, high, [{ id, at: over its back (the world's), trust: 0 to 1 }])    each frame: those that have them now; the others' go
import * as THREE from 'three';
import { Panel, keepIn } from '../../labs/holo-ui/holo.js?v=10';
import { pxAt } from '../../labs/holo-ui/prompt.js?v=11';
export const HEARTS = { n: 5, size: 22, gap: 8, fill: 0.9 };          // (pixels: one heart, and between two; seconds for a whole heart to fill)
const W = HEARTS.n * HEARTS.size + (HEARTS.n - 1) * HEARTS.gap, H = HEARTS.size;
function heart(g, x, y, s) { const c = x + s / 2, t = y + s * 0.3; g.beginPath(); g.moveTo(c, y + s * 0.95); g.bezierCurveTo(x - s * 0.22, y + s * 0.52, x + s * 0.06, y - s * 0.08, c, t); g.bezierCurveTo(x + s * 0.94, y - s * 0.08, x + s * 1.22, y + s * 0.52, c, y + s * 0.95); g.closePath(); }
function draw(g, full) {
  for (let i = 0; i < HEARTS.n; i++) { const x = i * (HEARTS.size + HEARTS.gap), s = HEARTS.size, k = Math.max(0, Math.min(1, full - i)); g.save(); g.shadowColor = 'rgba(0,10,20,.7)'; g.shadowBlur = 5; heart(g, x, 0, s); g.fillStyle = 'rgba(10,26,44,.6)'; g.fill(); g.restore();
    if (k > 0) { g.save(); g.beginPath(); g.rect(x - 4, s * (1 - k), s + 8, s * k + 4); g.clip(); heart(g, x, 0, s); g.fillStyle = '#ff6f86'; g.fill(); g.restore(); } heart(g, x, 0, s); g.strokeStyle = k > 0 ? '#ffd3da' : 'rgba(207,234,255,.8)'; g.lineWidth = 1.4; g.stroke(); }
}
export function makeHearts(parent) {
  const all = new Map(), V = new THREE.Vector3(), U = new THREE.Vector3();
  return { all, update(dt, camera, high, list) {
    for (const q of list) { let m = all.get(q.id); if (!m) { m = { full: q.trust * HEARTS.n, P: null }; m.P = new Panel({ w: W, h: H, order: 30, depth: false, items: false, draw: (g) => draw(g, m.full) }); parent.add(m.P.group); all.set(q.id, m); } m.at = q.at; m.on = true;
      const to = q.trust * HEARTS.n, d = to - m.full; if (d) { m.full += Math.sign(d) * Math.min(Math.abs(d), dt / HEARTS.fill); m.P.dirty = true; } }
    for (const [id, m] of all) { const s = pxAt(camera, m.at, high), G = m.P.group; V.copy(m.at).addScaledVector(U.set(0, 1, 0).applyQuaternion(camera.quaternion), (H / 2 + 6) * s); G.position.copy(V); G.quaternion.copy(camera.quaternion); G.scale.setScalar(s); keepIn(m.P, camera, s); m.P.show(!!m.on); m.P.update(dt); if (!m.on && !G.visible) { m.P.dispose(); all.delete(id); } m.on = false; }
  } };
}
