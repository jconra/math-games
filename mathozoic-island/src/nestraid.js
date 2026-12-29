// STEALING A HUNTER'S EGG (eggs.js asks this one): what the game makes of the two parents (isle.nests.two; labs/ecosystem-rt/parents.js). A blow from a hunter while you carry an egg, and it falls and breaks and is gone; your partner waits
// outside, where the parents do not call yet; on Scary one of them comes to your fence that night. On Friendly they only watch, and none of this is asked.
//   const R = makeRaid(G, { arms, lose, fear })      arms(): the egg you carry, or null; lose(): it leaves your arms, and gives { kind, mesh }
//   R.took(nest)  an egg of that nest is in your arms      R.done()  it lies warm at home      R.step(dt)      R.mate(me, partner) -> where your partner stands, or null: not here
//   R.owed(day) -> { kind, nest } or null: whose parent comes that night      R.plain()
import * as THREE from 'three';
import { EGGS } from '../../labs/dino/eggkinds.js?v=2';
import { PARENT } from '../../labs/ecosystem-rt/parentrules.js?v=1';
import { makeShell } from './shell.js?v=3';
import { RAID } from './rules_nests.js?v=1';

export const nightOver = (o, day) => !!o && o.day === day;
// (where your partner stands: on their own side of the nest, so far from its middle; and are you in there at all)
export function outside(n, keep, you, them) { const d = Math.hypot(you.x - n.x, you.z - n.z), m = Math.hypot(them.x - n.x, them.z - n.z); if (d > keep) return null; const q = m > 0.5 ? them : you, l = Math.hypot(q.x - n.x, q.z - n.z) || 1; return m >= keep - 0.4 ? { to: null } : { to: [n.x + (q.x - n.x) / l * (keep + 0.6), n.z + (q.z - n.z) / l * (keep + 0.6)] }; }

export function makeRaid(G, { arms, lose, had = null }) {
  const { isle, me, scene, sounds, carry, partner } = G; let hooked = false, owed = had && had.kind ? had : null, D = [];
  const meat = (kind) => !!EGGS[kind]?.meat, friendly = () => (G.scare?.() || 'friendly') === 'friendly', keepOf = (kind) => PARENT.kinds[kind].warns + RAID.waits;
  // ---- the egg falls ---- out of your arms, before you; its own shell breaks where it comes down
  const wet = (() => { let m = null; return () => (m ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), blot = (x, y, r, col) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, col); f.addColorStop(0.72, col); f.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }; for (const [x, y, r] of [[64, 64, 46], [40, 52, 26], [88, 80, 28], [76, 36, 20], [48, 92, 18]]) blot(x, y, r, 'rgba(214, 200, 168, 0.5)'); blot(68, 62, 22, 'rgba(224, 150, 40, 0.95)'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })()); })();
  function falls() {
    const q = lose(); if (!q) return; const h = me.heading, v = new THREE.Vector3(Math.sin(h) * RAID.falls, 0.5, Math.cos(h) * RAID.falls); D.push({ ...q, v, t: 0, on: 'air', w: 3 }); owed = null; isle.nests.thief(null); carry.word('The egg broke'); G.saved();
  }
  function lands(d) {
    const e = isle.nests.egg(d.kind), E = EGGS[d.kind], p = d.mesh.position, up = new THREE.Vector3(0, 1, 0).applyQuaternion(d.mesh.quaternion.clone().invert()), front = new THREE.Vector3(Math.sin(me.heading), 0.9, Math.cos(me.heading)).applyQuaternion(d.mesh.quaternion.clone().invert()), S = makeShell(e.geometry, e.material, { long: E.long, wide: E.wide, up: up.toArray(), front: front.toArray() });
    S.group.position.copy(p); S.group.quaternion.copy(d.mesh.quaternion); scene.add(S.group); d.mesh.removeFromParent(); S.crack(1); const floor = (x, z) => isle.heightAt(x, z); for (const o of S.tops) S.burst(scene, o, floor); d.S = S; d.on = 'lies'; d.t = 0;
    const n = 6, r = E.long * 1.15, g = new THREE.PlaneGeometry(r * 2, r * 2, n, n).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, isle.heightAt(p.x + P.getX(i), p.z + P.getZ(i)) + 0.025); g.computeVertexNormals(); d.wet = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wet(), transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); d.wet.position.set(p.x, 0, p.z); d.wet.receiveShadow = true; d.wet.scale.set(0.3, 1, 0.3); scene.add(d.wet);
    sounds.play('egg cracks', { at: p.clone(), k: 1 });
  }
  const hook = () => { if (hooked || !G.of.danger?.on) return; hooked = true; G.of.danger.on((e) => { if (e.what === 'hit' && e.who === 0 && e.hunter && arms()) falls(); }); };
  return {
    took(nest, kind) { if (!meat(kind)) return; if (!friendly()) { owed = { kind, nest, day: carry.needs?.day ?? 1 }; isle.nests.thief(nest); } }, done() { isle.nests.thief(null); }, falls,
    owed: (day) => (G.scare?.() === 'scary' && nightOver(owed, day) ? owed : null), plain: () => owed || undefined,
    // (the one nest you are at)
    at() { if (friendly()) return null; let b = null, bd = Infinity; for (const n of isle.nests.all) if (meat(n.kind) && isle.nests.two(n.id)?.length) { const d = Math.hypot(n.x - me.pos.x, n.z - me.pos.z); if (d < bd) { bd = d; b = n; } } return b && bd < keepOf(b.kind) ? b : null; },
    mate() { const n = this.at(); if (!n) return null; const o = outside(n, keepOf(n.kind), me.pos, partner.pos); if (!o) return null; const face = Math.atan2(me.pos.x - partner.pos.x, me.pos.z - partner.pos.z); return { to: o.to, v: o.to ? RAID.goes : 0, face: o.to ? null : face, look: o.to ? null : me.pos }; },
    step(dt) {
      hook(); for (const d of D) { d.t += dt; if (d.on === 'air') { const m = d.mesh; d.v.y -= 9.8 * dt; m.position.addScaledVector(d.v, dt); m.rotateZ(d.w * dt); const y = isle.heightAt(m.position.x, m.position.z) + EGGS[d.kind].wide * 0.4; if (m.position.y <= y) { m.position.y = y; lands(d); } continue; } d.S.step(dt); const k = Math.min(1, d.t / 0.7), s = 0.3 + 0.7 * (1 - (1 - k) ** 3); d.wet.scale.set(s, 1, s); if (d.t > RAID.lies) { const f = (d.t - RAID.lies) / RAID.fades; d.S.fade(f); d.wet.material.opacity = Math.max(0, 1 - f); if (f >= 1) { d.S.dispose(); d.wet.removeFromParent(); d.wet.geometry.dispose(); d.wet.material.dispose(); d.gone = true; } } } if (D.some((d) => d.gone)) D = D.filter((d) => !d.gone);
    },
  };
}
