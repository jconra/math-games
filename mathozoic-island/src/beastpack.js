// WHAT ONE OF YOURS CARRIES: its pack opened beside yours on the crates' own board (crates.js S.crate, the Hologram UI Lab's): press a thing and it goes over, drag it and some of it does, "Put
// all" gives it the raw things. As much as its kind can (rules_tame.js BEASTS, holdsOf); it is kept with the animal (its note: `load` [[id, n], ...]) and saved with it, and it is to be seen on its
// back: two packs, one each side, that fill out as it is loaded, or bundles of logs.
//   const C = makeBeastPack(G, S)     S: tame.js's own handle       C.show(id), C.shut(), C.open       C.of(id) its store: { slots, limit } (logic.js)       C.can(id) pounds       C.step(dt)
import * as THREE from 'three';
import { store, add, weight } from '../../labs/holo-ui/logic.js?v=9';
import { listOf } from './batch.js?v=11';
import { ITEMS } from './goods.js?v=11';
import { LOAD, holdsOf } from './rules_tame.js?v=10';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
// (all that it was given is in it, whatever it can carry now: an older game let some kinds carry more; it takes no more till it is under its limit again)
export function packOf(list, lb) { const s = store(Infinity, LOAD.slots); for (const [id, n] of list || []) if (ITEMS[id]) add(s, id, n); s.limit = lb; return s; }

// how far from its body's nearest point (flank) its pack stays open: wherever its sign shows, at its head too. a: { half, wide }, its body's half length and width; [dx, dz]: you from its middle, ahead and to its side
export const packReach = (wide) => wide / 2 + LOAD.near;
export const flank = (a, ahead, side) => [clamp(ahead, -a.half, a.half), clamp(side, -a.wide / 2 - 0.15, a.wide / 2 + 0.15)];

export function makeBeastPack(G, S) {
  const { isle, carry, input, me } = G, T = isle.tame, packs = new Map(), C = () => G.of.stations?.crate || null;
  const can = (id) => holdsOf(T.of(id)), name = (id) => { const m = T.of(id); return m ? (m.called || m.name) : ''; };
  // (its side nearest to you, where its pack hangs: the hologram rises there)
  function side(id, out) { const m = T.of(id); if (!m || m.x == null) return out.copy(me.pos); const a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === id), dx = me.pos.x - m.x, dz = me.pos.z - m.z; if (!a) return out.set(m.x, me.pos.y, m.z); const s = Math.sin(a.heading), c = Math.cos(a.heading), [along, across] = flank(a, dx * s + dz * c, dx * c - dz * s); return out.set(m.x + s * along + c * across, isle.heightAt(m.x, m.z), m.z + c * along - s * across); }
  function of(id) { let p = packs.get(id); if (p) { p.box.limit = can(id) || p.box.limit; /* (it grows, and holds more) */ return p; } const at = new THREE.Vector3(), box = packOf(T.note(id).load, can(id) || LOAD.least); packs.set(id, p = { guest: true, box, get reach() { return reachOf(id); }, flash: 0, name: () => name(id), changed() { const L = listOf(box); T.note(id, { load: L.length ? L : null }); }, b: { id: 'beast' + id, built: true, data: {}, get x() { return side(id, at).x; }, get z() { return at.z; }, to(x, y, z, out = new THREE.Vector3()) { side(id, out).y += y; const dx = out.x - me.pos.x, dz = out.z - me.pos.z, d = Math.hypot(dx, dz); if (d > LOAD.off) { out.x = me.pos.x + dx / d * LOAD.off; out.z = me.pos.z + dz / d * LOAD.off; } return out; } } }); return p; }
  const reachOf = (id) => { const m = T.of(id), a = m && m.x != null && isle.near(m.x, m.z, 1).animals.find((q) => q.id === id); return packReach(a ? a.wide : 0); };
  const nearIt = (id) => { const m = T.of(id); if (!m || m.x == null) return false; const b = of(id).b; return Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < reachOf(id) - 0.2; };          // (from farther off the board would shut again at once)
  const open = () => { const c = C(); return !!c && c.up && !!c.at?.guest; };
  function show(id) { if (!C() || !can(id)) return false; if (S.herd?.open) S.herd.show(false); C().guest(of(id)); return true; }
  function shut() { if (open()) C().shut(); }

  // ── on its back ── two packs, or logs: made in code, in the maker's saddle's own colours; as full as they are
  const SKIN = new THREE.MeshStandardMaterial({ color: '#5d5340', roughness: 0.95, vertexColors: true }), HIDE = new THREE.MeshStandardMaterial({ color: '#46301f', roughness: 0.85, vertexColors: true }), STRAP = new THREE.MeshStandardMaterial({ color: '#2e2118', roughness: 0.9 }), BUCKLE = new THREE.MeshStandardMaterial({ color: '#8d8674', roughness: 0.4, metalness: 0.7 }), BARK = new THREE.MeshStandardMaterial({ color: '#5a4634', roughness: 1 }), CUT = new THREE.MeshStandardMaterial({ color: '#c9a26c', roughness: 0.9 }), worn = new Map();
  // (a soft bag: a box with round corners, full below and drawn in under its flap, a few folds in it; its colour darker in the folds and under the flap)
  const bag = (n, folds, fall) => { const g = new THREE.BoxGeometry(2, 2, 2, 14, 14, 10), p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, 1 / n) || 1; x /= l; y /= l; z /= l; const f = folds * (Math.sin(z * 7 + y * 3.1) * 0.6 + Math.sin(z * 12.7 - y * 5.3 + 1) * 0.4) * (1 - y * y * 0.6), w = fall ? 1 + 0.1 * (0.4 - y) - 0.16 * Math.max(0, y - 0.35) : 1; x = x * w + Math.sign(x) * f; z = z * (fall ? 1 + 0.05 * (0.2 - y) : 1); const k = 0.82 + 0.18 * (0.5 + f / (folds || 1) * 0.5) - (fall ? 0.3 * Math.max(0, 1 - Math.abs(y - 0.02) / 0.16) : 0); col.set([k, k, k], i * 3); p.setXYZ(i, x / 2, y / 2, z / 2); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }, BAG = bag(5, 0.035, true), TOP = bag(4, 0.02, false), FLAP = new THREE.BoxGeometry(0.96, 0.4, 0.14), LOG = new THREE.CylinderGeometry(0.5, 0.5, 1, 9, 1).rotateX(Math.PI / 2), BAND = new THREE.TorusGeometry(0.5, 0.05, 5, 14);
  const mesh = (g, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.frustumCulled = false; return o; };
  let made = 0;          // (what draws them is made ready with the first animal that is yours, 1, and then they are put on, 2)
  function wear(id) {
    const B = S.bodyOf(id), L = T.note(id).load, lb = L ? weight(of(id).box) : 0, most = can(id), wood = L && L[0] && ['wood', 'board'].includes(L.slice().sort((a, b) => b[1] * ITEMS[b[0]].lb - a[1] * ITEMS[a[0]].lb)[0][0]), full = most ? clamp(lb / most) : 0, key = !lb ? '' : (wood ? 'w' : 'b') + Math.ceil(full * 4), w = worn.get(id); if (w && w.body === B && w.key === key) return; if (w) { w.group.removeFromParent(); worn.delete(id); } if (!key || !B) return;
    const F = S.mount.backOf(B.M); if (!F) return; let bone = null; B.o.traverse((o) => { if (o.isBone && o.name === F.bone) bone = o; }); if (!bone) return; const g = new THREE.Group(), s = B.s, big = clamp(Math.cbrt((T.of(id).kg || 1000) / 5500), 0.4, 1.8), size = 0.95 * big * (0.72 + 0.28 * full), z = 0;
    const top = (G.address?.get('load') || LOAD.looks) === 'top'; if (top) { const q = new THREE.Group(), h = wood ? 0.32 * big : size * 0.4; q.position.set(0, h, z); if (wood) { const n = 3 + Math.ceil(full * 4), r = 0.22 * big; for (let i = 0; i < n; i++) { const row = i < 4 ? 0 : 1, a = mesh(LOG, BARK, (row ? i - 5 : i - 1.5) * r * 0.97, row * r * 0.86 - r * 0.4, (i * 0.37 % 0.2 - 0.1) * big, r, r, 2 * big); a.add(mesh(LOG, CUT, 0, 0, 0, 0.9, 0.9, 1.012)); q.add(a); } } else q.add(mesh(BAG, SKIN, 0, 0, 0, size * 1.05, size * 0.75, size * 1.05), mesh(TOP, HIDE, 0, size * 0.27, 0, size * 1.1, size * 0.34, size * 1.1)); g.add(q); }
    for (const side of top ? [] : [1, -1]) { const down = 0.52 * big, x = (F.wide(down / s) * s + size * 0.2) * side, q = new THREE.Group(); q.position.set(x, -down - size * 0.12, z); q.rotation.z = side * 0.14; if (wood) { const n = 2 + Math.ceil(full * 4), r = 0.2 * big; for (let i = 0; i < n; i++) { const row = Math.floor(i / 2), col = i % 2, a = mesh(LOG, BARK, side * col * r * 0.95, row * r * 0.92 - r * 0.6, (i * 0.37 % 0.2 - 0.1) * big, r, r, 1.7 * big), e = mesh(LOG, CUT, 0, 0, 0, 0.9, 0.9, 1.012); a.add(e); q.add(a); } for (const k of [-0.45, 0.45]) q.add(mesh(BAND, STRAP, side * r * 0.45, r * (0.46 * Math.ceil(n / 2) - 1.06), k * big, r * 2.12, r * (0.2 + Math.ceil(n / 2) * 0.96), 0.9)); }
      else { q.add(mesh(BAG, SKIN, 0, 0, 0, size * 0.46, size * 0.84, size * 1.1), mesh(TOP, HIDE, side * size * 0.02, size * 0.27, 0, size * 0.52, size * 0.4, size * 1.14)); for (const k of [-0.3, 0.3]) q.add(mesh(FLAP, STRAP, side * size * 0.235, size * 0.02, k * size, 0.035 * size, size * 1.1, size * 0.42), mesh(FLAP, BUCKLE, side * size * 0.255, size * 0.06, k * size, 0.03 * size, size * 0.16, size * 0.5)); }
      g.add(q); }
    // (the strap that holds the two together, over its back)
    const strap = (zz) => { const pts = []; for (let i = 0; i <= 12; i++) { const a = -1 + i / 6, d = 0.5 * big * a * a, x = Math.sign(a) * Math.min(Math.abs(a) * F.wide(0.5 * big / s) * s, F.wide(Math.max(0.01, d / s)) * s) * 1.02; pts.push(new THREE.Vector3(Math.abs(a) < 0.01 ? 0 : x, -d + 0.03, zz)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035 * big, 4), STRAP); }; for (const k of [-0.3, 0.3]) { const o = strap(z + k * size); o.frustumCulled = false; g.add(o); }
    const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(F.of).multiply(new THREE.Matrix4().makeScale(1 / s, 1 / s, 1 / s)); holder.add(g); bone.add(holder); worn.set(id, { body: B, key, group: holder, in: g, t: w ? 1 : 0 });
  }

  S.seconds.push((id) => (can(id) && C() ? { text: 'Its pack', act: () => show(id) } : null)); S.acts.push((id, m) => { if (!can(id) || !C()) return null; const up = !!S.mount?.on, by = nearIt(id); return { text: 'Its pack' + (up ? ' (get down first)' : by ? '' : ' (too far)'), dull: up || !by, act: () => show(id) }; });
  return {
    show, shut, of: (id) => of(id).box, can, worn, get open() { return open(); },
    // (while it is open: E puts all in, as at a crate; the key that opened it shuts it)
    keys() { if (!open()) return; if (input.tap('KeyE')) C().all(); if (input.tap('KeyG') | input.tap('KeyF') | input.tap('KeyI') | input.tap('Tab')) shut(); },
    step(dt) { if (made < 2) { if (!made && S.mine().length) { made = 1; Promise.resolve(isle.hangs?.(mesh(BAG, SKIN, 0, 0, 0, 1, 1, 1), mesh(TOP, HIDE, 0, 0, 0, 1, 1, 1), ...[STRAP, BUCKLE, BARK, CUT].map((m) => mesh(FLAP, m, 0, 0, 0, 1, 1, 1)))).then(() => { made = 2; }); } return; } for (const m of S.mine()) wear(m.id); for (const [id, w] of worn) { if (w.body !== S.bodyOf(id)) { w.group.removeFromParent(); worn.delete(id); continue; } if (w.t < 1) { w.t = Math.min(1, w.t + dt / 0.4); w.in.scale.setScalar(0.2 + 0.8 * smooth(w.t)); } } },
  };
}
