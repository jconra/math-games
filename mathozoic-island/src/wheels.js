// THE WATER WHEELS (power.js joins them): the Water Wheel Lab's own wheel (labs/waterwheel/lib), as it is: the first one lashed together from poles and split planks, the later one sawn, with iron.
// It stands in the river on its own legs, down to the river's own bed, its axle just over the water, turned right into the way the water runs there, and goes round as fast as the river falls
// (riverspot.js). Nothing is dug and no pond is made. In the plan the good places along the rivers near by are marked in light, and the wheel goes to the nearest by itself.
// A copper cable joins it to the lab (cable.js); the small lamp on its frame is lit once that lies.
import * as THREE from 'three';
import { BUILDINGS } from './rules_things.js?v=11';
import { POWER } from './rules_power.js?v=2';
import { makeLamp } from './powerlamp.js?v=1';
import { dark, sunOf } from './powersum.js?v=7';
import { sits, finds, runs } from './riverspot.js?v=3';
import { footOn } from './glow.js?v=6';

// (the two, in the lab's own settings. flow: how hard it runs, from how much the river falls there)
export const WHEELS = {
  wheel: { kind: 'undershot', build: 'rough', diameter: 2.7, width: 0.8, arms: 6, felloes: 6, layers: 1, depth: 0.28, buckets: 12, lean: 0, reach: 0.2, axle: 'wood', iron: 'none', stand: 'logs', flume: 0, seed: 1 },
  goodwheel: { kind: 'undershot', build: 'sawn', diameter: 3.1, width: 1.0, arms: 8, armStyle: 'compass', felloes: 8, layers: 2, depth: 0.26, buckets: 24, lean: 0, reach: 0.06, axle: 'wood', iron: 'straps', stand: 'trestle', flume: 0, seed: 2 },
};
export const flowFor = (falls) => Math.max(0.2, Math.min(1, 0.12 + 1.9 * Math.sqrt(Math.max(0, falls))));
export function makeWheels(G, P, S) {
  const { isle, scene, camera, me, sounds } = G, V = new THREE.Vector3(), land = { L: isle.L, over: isle.waterOver, ground: isle.heightAt, wet: isle.waterDepthAt, kind: (x, z) => isle.waterAt(x, z)?.kind || null }; let lib = null, coming = null;
  const load = () => (coming ||= import('../../labs/waterwheel/lib/waterwheel.js?v=3').then((m) => { lib = m; m.shared(); }).catch((e) => { coming = null; throw e; } /* (it did not come: it is asked for again) */));
  const at = (id, q) => sits(land, { x: q.x, z: q.z, turn: q.turn || 0, w: BUILDINGS[id].foot[0], d: BUILDINGS[id].foot[1] });
  const kind = (id) => ({
    tall: 2.9, load, allows: ['water', 'cliff'], can: (q) => { const s = at(id, q); return s.ok ? null : s.say; }, snaps: (p) => near(id, p),
    seat(q) { const y = land.over(q.x, q.z), lv = y > -1e8 ? y : isle.heightAt(q.x, q.z); let low = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = Math.max(low, lv - isle.heightAt(q.x + a * 1.2, q.z + b * 1.2)); return { y: lv, low }; },
    model(foot) {
      const b = foot.b || foot.at, s = b ? at(id, b) : null, off = s?.off ?? 0, c = Math.cos(off), n = Math.sin(off), g = new THREE.Group(), into = new THREE.Group(); into.rotation.y = off; g.add(into);
      const W = lib.makeWaterWheel({ ...WHEELS[id], flow: flowFor(s?.falls ?? 0.05), quality: P.dials.wheel(), age: id === 'wheel' ? 0.2 : 0.1, wet: 0.65, moss: 0.25 }, { ground: (x, z) => (b ? isle.heightAt(...own(b, x * c + z * n, -x * n + z * c)) - land.over(b.x, b.z) : -0.9), shadows: true }); into.add(W.group); W.water.removeFromParent();
      const l = makeLamp({ r: 0.06 }), side = b && land.wet(...own(b, -n * 2, -c * 2)) < land.wet(...own(b, n * 2, c * 2)) ? -1 : 1; l.group.position.set(0, W.Z.axleY + 0.42, side * W.Z.zb); into.add(l.group); g.userData.wheel = { W, lamp: l, into, off, side }; return g;
    },
    at(b) { const w = b.obj.userData.wheel; w.W.group.add(w.W.water); w.lamp.set(0, true); }, gone(b) { b.obj?.userData.wheel?.W.dispose(); },
    step(b, dt) { const w = b.obj.userData.wheel, d = Math.hypot(b.x - camera.position.x, b.z - camera.position.z); b.obj.visible = d < 420; if (d > 160) return; shade(); w.W.update(Math.min(dt, 0.05)); w.lamp.set(P.joined(b) ? 1 : 0); w.lamp.step(dt, dark(sunOf(isle), isle.weather?.open ?? 1)); if (d < POWER.sounds) sounds.keep?.(b.id, 'wheel turns', { at: b.to(0, 1, 0, V).clone(), k: 0.8 }); },
  });
  const own = (b, x, z) => { const h = (b.turn || 0) * Math.PI / 2, c = Math.cos(h), s = Math.sin(h); return [b.x + x * c + z * s, b.z - x * s + z * c]; };
  // (where its cable begins: on its frame, on the side of the nearer bank, and the first dry ground on that side)
  function lead(b) { const w = b.obj?.userData.wheel; if (!w) return null; const c = Math.cos(w.off), n = Math.sin(w.off), out = (z) => own(b, w.side * z * n, w.side * z * c), zb = w.W.Z.zb; let z = zb + 0.5; while (z < zb + 4.5 && isle.waterDepthAt(...out(z)) > 0.02) z += 0.25; const f = out(zb + 0.05); return { from: V.set(f[0], b.y + 0.55, f[1]).clone(), foot: out(z + 0.3) }; }
  // (the lab's wheel water has its own light: here the day's)
  let shaded = -1; function shade() { const h = sunOf(isle), k = 0.06 + 0.94 * Math.max(0, Math.min(1, Math.sin((h - 6) / 12 * Math.PI) * 2.2)) * (0.4 + 0.6 * (isle.weather?.open ?? 1)); if (Math.abs(k - shaded) < 0.01) return; shaded = k; lib.shared().WU.uLight.value.setRGB(k, k, k * (1.15 - 0.15 * k)); }

  // ── the places, while one is in your hand in the plan ── looked for round the middle of what you see, again as that moves on
  let spots = [], marks = [], from = null, for_ = null, seek = null, mark = null, stood = 0; const near = (id, p) => { let best = null, least = 5; for (const s of spots) { const d = Math.hypot(s.x - p[0], s.z - p[1]); if (d < least) { least = d; best = s; } } return for_ === id ? best : null; };
  function clear() { for (const m of marks) m.dispose(); marks = []; spots = []; from = null; for_ = seek = null; }
  // (all of them at once take a tenth of a second: three thousandths a frame, and the nearest come up first)
  function look() { if (!seek) return; const t0 = performance.now(); while (performance.now() - t0 < 3) { const q = seek.next(); if (q.done) { seek = null; return; } if (q.value) { spots.push(q.value); marks.push(mark(q.value)); } } }
  function above() {
    const L = S.placing, id = L?.on && G.base.open ? (L.held?.kind || L.pick) : null; if (!id || !WHEELS[id]) { if (for_) clear(); return; } const c = G.base.above.S, x = c?.x ?? me.pos.x, z = c?.z ?? me.pos.z; if (for_ === id && stood === S.recs.size && Math.hypot(x - from[0], z - from[1]) < 35) { look(); return; }
    clear(); for_ = id; from = [x, z]; stood = S.recs.size;          // (put down or taken away: the places are others now)
     const [w, d] = BUILDINGS[id].foot; seek = finds({ ...land, may: (q) => S.can(id, q.x, q.z, q.turn, L.held?.id).ok }, x, z, POWER.wheel.looks, { w, d, most: 14 }); mark = (s) => { const f = footOn({ x: s.x, z: s.z, turn: s.turn, w, d }, (a, b) => Math.max(isle.heightAt(a, b), land.over(a, b))); f.set({ k: 0.8, hue: 'fits' }); scene.add(f.group); return f; }; look();
  }
  return { land, kind, lead, above, clear, get spots() { return spots; }, makes: (b) => ({ makes: BUILDINGS[b.kind].makes, note: '' }) };
}
