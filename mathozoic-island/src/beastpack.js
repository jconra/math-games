// WHAT ONE OF YOURS CARRIES: its pack opened beside yours, the Hologram UI Lab's own board for a crate (labs/holo-ui/inventory.js makeCrate): press a thing and it goes over. As much as its
// weight says (rules_tame.js loadOf); it is kept with the animal (its note: `load` [[id, n], ...]) and saved with it, and it is to be seen on its back: two packs, one each side, that fill
// out as it is loaded, or bundles of logs.
//   const C = makeBeastPack(G, S)     S: tame.js's own handle       C.show(id), C.shut(), C.open       C.of(id) its store       C.step(dt), C.draw(renderer)
import * as THREE from 'three';
import { makeCrate } from '../../labs/holo-ui/inventory.js?v=7';
import { store, add, count, weight } from '../../labs/holo-ui/logic.js?v=7';
import { ITEMS } from './goods.js?v=1';
import { LOAD, loadOf } from './rules_tame.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
export function boxOf(list, lb) { const s = store(lb, LOAD.slots); for (const [id, n] of list || []) if (ITEMS[id]) add(s, id, n); return s; }
export const listOf = (s) => { const by = new Map(); for (const q of s.slots) if (q) by.set(q.id, (by.get(q.id) || 0) + q.n); return [...by]; };

export function makeBeastPack(G, S) {
  const { isle, carry, camera, canvas, input, me, sounds } = G, T = isle.tame, boxes = new Map(), front = new THREE.Scene(), emitter = new THREE.Vector3(), lens = { material: { emissiveIntensity: 0 } }, EMPTY = store(1, LOAD.slots), at3 = new THREE.Vector3(); let cur = 0, mouse = null, wore = false;
  const can = (id) => loadOf(T.of(id)?.kg || 0), of = (id) => { let b = boxes.get(id); if (!b) { b = boxOf(T.note(id).load, can(id) || LOAD.least); boxes.set(id, b); } return b; };
  const play = (n) => sounds.play(n, { at: at3.clone() }), name = () => { const m = T.of(cur); return m ? (m.called || m.name) : ''; };
  const A = Object.create(carry.A, { scene: { value: front }, box: { get: () => (cur ? of(cur) : EMPTY) }, boxName: { get: name }, stage: { value: { emitter, lens } }, vital: { value: carry.vital }, top: { value: 20 }, beside: { value: () => false }, eyes: { value: () => true }, changed: { value: () => { carry.A.changed(); if (cur) { const L = listOf(of(cur)); T.note(cur, { load: L.length ? L : null }); G.saved(); play('piece down'); } } } }), H = makeCrate(A);
  function show(id) { if (!can(id)) return false; if (S.page?.open) S.page.show(false); cur = id; H.layout(carry.A.W < 700 && carry.A.H > carry.A.W); H.P.dirty = true; H.P.show(true); place(); play('crate opens'); return true; }
  function shut() { if (!H.P.want) return; H.P.show(false); H.P.setHot(null); play('crate shuts'); }
  function place() { const m = T.of(cur); if (!m || m.x == null) return; const a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === cur), dx = me.pos.x - m.x, dz = me.pos.z - m.z, d = Math.hypot(dx, dz) || 1, r = a ? a.wide / 2 + 0.2 : 1; emitter.set(m.x + dx / d * r, (a ? a.y : me.pos.y) + 0.75, m.z + dz / d * r); at3.copy(emitter); }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); function find(x, y, pad = 0) { ndc.set(x / carry.A.W * 2 - 1, 1 - y / carry.A.H * 2); ray.setFromCamera(ndc, camera); const m = H.P.meet(ray); return m ? { r: H.P.at(m.x, m.y, pad), on: m.x > 0 && m.y > 0 && m.x < H.P.w && m.y < H.P.h } : null; }
  const pressed0 = carry.pressed; carry.pressed = (x, y, touch) => { if (!H.P.want) return pressed0.call(carry, x, y, touch); const h = find(x, y, touch ? 6 : 0); if (h && h.r) H.click(h.r); else if (!h || !h.on) shut(); return true; }; canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'touch' ? null : e; });

  // ── on its back ── two packs, or logs: made in code, in the maker's saddle's own colours; as full as they are
  const SKIN = new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.92 }), STRAP = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 0.95 }), BARK = new THREE.MeshStandardMaterial({ color: '#5a4634', roughness: 1 }), CUT = new THREE.MeshStandardMaterial({ color: '#c9a26c', roughness: 0.9 }), worn = new Map();
  // (a soft bag: a box whose corners are drawn in and whose sides belly out)
  const bag = () => { const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2; const l = Math.hypot(x, y, z) || 1, k = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), m = 0.62 + 0.38 * k / l; x *= m; y *= m; z *= m; if (y < 0) { x *= 1.05; z *= 1.12; } else x *= 0.94; p.setXYZ(i, x / 2, y / 2 - 0.03 * Math.cos(x * 1.5), z / 2); } g.computeVertexNormals(); return g; }, BAG = bag(), FLAP = new THREE.BoxGeometry(0.96, 0.4, 0.14), LOG = new THREE.CylinderGeometry(0.5, 0.5, 1, 9, 1).rotateX(Math.PI / 2), BAND = new THREE.TorusGeometry(0.5, 0.05, 5, 14);
  const mesh = (g, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.frustumCulled = false; return o; };
  function wear(id) {
    const B = S.bodyOf(id), L = T.note(id).load, lb = L ? weight(of(id)) : 0, most = can(id), wood = L && L[0] && ['wood', 'board'].includes(L.slice().sort((a, b) => b[1] * ITEMS[b[0]].lb - a[1] * ITEMS[a[0]].lb)[0][0]), full = most ? clamp(lb / most) : 0, key = !lb ? '' : (wood ? 'w' : 'b') + Math.ceil(full * 4), w = worn.get(id); if (w && w.body === B && w.key === key) return; if (w) { w.group.removeFromParent(); worn.delete(id); } if (!key || !B) return;
    const F = S.mount.backOf(B.M); if (!F) return; let bone = null; B.o.traverse((o) => { if (o.isBone && o.name === F.bone) bone = o; }); if (!bone) return; const g = new THREE.Group(), s = B.s, big = clamp(Math.cbrt((T.of(id).kg || 1000) / 5500), 0.4, 1.8), size = 0.95 * big * (0.72 + 0.28 * full), saddled = !!S.mount.saddleOf(id), z = 0;
    for (const side of [1, -1]) { const down = 0.52 * big, x = (F.wide(down / s) * s + size * 0.2) * side, q = new THREE.Group(); q.position.set(x, -down - size * 0.12, z); q.rotation.z = side * 0.14; if (wood) { const n = 2 + Math.ceil(full * 4), r = 0.2 * big; for (let i = 0; i < n; i++) { const row = Math.floor(i / 2), col = i % 2, a = mesh(LOG, BARK, side * col * r * 0.95, row * r * 0.92 - r * 0.6, (i * 0.37 % 0.2 - 0.1) * big, r, r, 1.7 * big), e = mesh(LOG, CUT, 0, 0, 0, 0.9, 0.9, 1.012); a.add(e); q.add(a); } for (const k of [-0.45, 0.45]) q.add(mesh(BAND, STRAP, side * r * 0.45, r * (0.46 * Math.ceil(n / 2) - 1.05), k * big, r * 2.5, r * (1.1 + Math.ceil(n / 2) * 0.98), 0.9)); }
      else { q.add(mesh(BAG, SKIN, 0, 0, 0, size * 0.5, size * 0.86, size * 1.15)); const flap = mesh(BAG, SKIN, side * size * 0.045, size * 0.2, 0, size * 0.52, size * 0.5, size * 1.17); q.add(flap); for (const k of [-0.3, 0.3]) q.add(mesh(FLAP, STRAP, side * size * 0.25, -size * 0.02, k * size, 0.05 * size, size * 1.35, size * 0.5)); }
      g.add(q); }
    // (the strap that holds the two together, over its back)
    const strap = (zz) => { const pts = []; for (let i = 0; i <= 12; i++) { const a = -1 + i / 6, d = 0.5 * big * a * a, x = Math.sign(a) * Math.min(Math.abs(a) * F.wide(0.5 * big / s) * s, F.wide(Math.max(0.01, d / s)) * s) * 1.02; pts.push(new THREE.Vector3(Math.abs(a) < 0.01 ? 0 : x, -d + 0.03, zz)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035 * big, 4), STRAP); }; for (const k of [-0.3, 0.3]) { const o = strap(z + k * size); o.frustumCulled = false; g.add(o); } void saddled;
    const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(F.of).multiply(new THREE.Matrix4().makeScale(1 / s, 1 / s, 1 / s)); holder.add(g); bone.add(holder); worn.set(id, { body: B, key, group: holder, in: g, t: w ? 1 : 0 });
  }

  S.seconds.push((id) => (can(id) ? { text: 'Its pack', act: () => show(id) } : null)); S.acts.push((id, m) => (can(id) ? { text: 'Its pack', dull: !(m.x != null && Math.hypot(m.x - me.pos.x, m.z - me.pos.z) < 9), act: () => show(id) } : null));
  return {
    show, shut, of, can, worn, get open() { return !!H.P.want; }, get busy() { return !!H.P.want; }, H,
    keys() { if (H.P.want && (input.tap('Escape') | input.tap('KeyI') | input.tap('Tab') | input.tap('KeyE'))) shut(); },
    step(dt) {
      for (const m of S.mine()) wear(m.id); for (const [id, w] of worn) { if (w.body !== S.bodyOf(id)) { w.group.removeFromParent(); worn.delete(id); continue; } if (w.t < 1) { w.t = Math.min(1, w.t + dt / 0.4); w.in.scale.setScalar(0.2 + 0.8 * smooth(w.t)); } }
      if (!H.P.group.visible) return; const m = T.of(cur), a = m && m.x != null ? Math.hypot(m.x - me.pos.x, m.z - me.pos.z) : 99; if (H.P.want && (!m || a > 14 || carry.open || S.mount.on === cur && false)) shut(); if (H.P.want) place(); H.layout(carry.A.W < 700 && carry.A.H > carry.A.W);
      const b = canvas.getBoundingClientRect(), h = H.P.want && mouse && !mouse.buttons ? find(mouse.clientX - b.left, mouse.clientY - b.top) : null; H.P.setHot(h && h.r ? h.r.id : null); if (H.P.want) canvas.style.cursor = h && h.r ? 'pointer' : ''; H.update(dt, camera);
    },
    draw(r) { if (!H.P.group.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(front, camera); r.autoClear = auto; },
  };
  void wore; void count;
}
