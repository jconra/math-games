// THE PACK YOU LEFT WHERE YOU FELL (danger.js): the game maker's own Backpack (assets/danger/backpack.glb), standing in the grass with the raw things you carried in it ("raw materials only, left in a marked
// pack where you fell; tools are kept"). It waits for good: on both maps, and by a thin light over it that is seen from far off. One press takes all of it back that you can carry; what does not go in stays.
//   const B = makeLeft(G, had, { load, on })      B.leave(at)  what is raw goes out of your inventory and into it (a second fall puts the new things to the old, at the new place)       B.here(p, out), B.sign, B.use: gather.js's `more`
//   B.list [[id, n], ...]       B.at { x, z } or null       B.step(dt)       B.plain()         rawOf(slots, ITEMS) what of an inventory is raw: nothing you hold, eat, drink or have only one of
import * as THREE from 'three';
import { ITEMS } from './goods.js?v=13';
import { DANGER } from './rules_danger.js?v=12';

export const isRaw = (id, I = ITEMS) => { const q = I[id]; return !!q && !q.use && !q.tool && !q.one && !DANGER.stays.includes(id); };
export function rawOf(slots, I = ITEMS) { const M = new Map(); for (const q of slots) if (q && isRaw(q.id, I)) M.set(q.id, (M.get(q.id) || 0) + q.n); return [...M]; }
export function makeLeft(G, had, { load, on = () => {} }) {
  const { scene, carry, isle, sounds, camera } = G, R = DANGER.pack; let at = null, list = [], obj = null, beam = null, coming = null, t = 0;
  if (had && Number.isFinite(had.x) && Number.isFinite(had.z) && Array.isArray(had.list)) { at = { x: had.x, z: had.z, turn: had.turn || 0 }; list = had.list.filter((q) => Array.isArray(q) && ITEMS[q[0]] && q[1] > 0); if (!list.length) at = null; }
  const y = () => isle.heightAt(at.x, at.z), mark = () => { if (at) carry.map?.mark?.('left pack', { x: at.x, z: at.z, kind: 'pack', name: 'Your pack' }); else carry.map?.unmark?.('left pack'); };
  function line() {          // (a thin light standing over it, brightest low down, fading upward: laid in the air, no cloud)
    const g = new THREE.PlaneGeometry(1, R.light, 1, 24).translate(0, R.light / 2, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uK: { value: 0 }, uW: { value: 0.05 } }, vertexShader: `uniform float uW; varying vec2 vU; void main() { vU = uv; vec4 o = modelMatrix * vec4( 0.0, position.y, 0.0, 1.0 ); float d = distance( cameraPosition, o.xyz ); vec3 r = normalize( vec3( viewMatrix[0][0], 0.0, viewMatrix[2][0] ) ); o.xyz += r * position.x * max( uW, d * 0.0045 ); gl_Position = projectionMatrix * viewMatrix * o; }`, fragmentShader: 'uniform float uK; varying vec2 vU; void main() { float a = 1.0 - abs( vU.x * 2.0 - 1.0 ), v = pow( 1.0 - vU.y, 1.6 ) * smoothstep( 0.0, 0.02, vU.y ); gl_FragColor = vec4( vec3( 0.42, 0.78, 1.0 ) * pow( a, 1.8 ) * v * uK, 1.0 ); }' }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
  }
  async function show() { if (!at) { if (obj) obj.visible = beam.visible = false; return; } coming ||= load('backpack').then((m) => { obj = new THREE.Group(); m.scale.multiplyScalar(R.tall); m.position.multiplyScalar(R.tall); obj.add(m); obj.name = 'your pack'; m.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; q.material.roughness = Math.max(0.85, q.material.roughness); } }); beam = line(); scene.add(obj, beam); }).catch((e) => { coming = null; throw e; }); await coming; if (!at) return; const h = y(); obj.position.set(at.x, h - 0.03, at.z); obj.rotation.set(-0.12, at.turn, 0.07); beam.position.set(at.x, h + R.tall * 0.8, at.z); obj.visible = beam.visible = true; }
  const B = {
    get list() { return list; }, get at() { return at; }, get obj() { return obj; },
    leave(p, turn = 0, { later = false } = {}) { const raw = rawOf(carry.inv.slots); if (!raw.length) return 0; const M = new Map(list); let n = 0; for (const [id, k] of raw) { M.set(id, (M.get(id) || 0) + k); n += k; } carry.inv.slots.forEach((q, i) => { if (q && isRaw(q.id)) carry.inv.slots[i] = null; }); list = [...M]; at = { x: p.x, z: p.z, turn }; carry.own.dirty(); mark(); if (!later) show().catch((e) => console.error(e)); return n; }, show: () => show().catch((e) => console.error(e)),          // (later: written down now, seen when show() is said)
    here(p, out) { if (at && Math.hypot(at.x - p.x, at.z - p.z) < 6) out.push({ kind: 'left pack', id: 'left pack', x: at.x, z: at.z, r: 0.28, reach: R.reach, last: 0, use: true, by: B }); },
    sign(q, S) { const n = list.reduce((s, [, k]) => s + k, 0); S.text = list.length > 1 ? 'Take your things back' : `Take your ${n} ${(ITEMS[list[0][0]].name).toLowerCase()} back`; S.at = new THREE.Vector3(at.x, y() + R.tall + 0.25, at.z); return S; },
    use() { const from = new THREE.Vector3(at.x, y() + R.tall * 0.6, at.z), left = []; let took = 0; for (const [id, n] of list) { const k = carry.fits(id, n); if (k > 0) { const r = carry.take(id, k, [from]), m = r && Number.isFinite(r.took) ? r.took : k; took += m; if (n > m) left.push([id, n - m]); } else left.push([id, n]); } list = left; if (!took) { carry.word('No room: too heavy', 3); return; } if (!list.length) { at = null; mark(); show(); } on(took, list.length); G.saved(); },
    before() { return null; }, mate() { return null; }, update() {}, busy: false,
    step(dt) { t += dt; if (!at || !beam) return; const d = Math.hypot(camera.position.x - at.x, camera.position.z - at.z), h = isle.hour ?? 12, night = h < 6 || h > 19 ? 1 : 0; beam.material.uniforms.uK.value = Math.min(1, Math.max(0, (d - 2.5) / 6)) * (night ? 0.5 : 0.85) * (0.9 + 0.1 * Math.sin(t * 1.4)); },
    plain: () => (at ? { ...at, list } : null),
  };
  if (at) { mark(); show().catch((e) => console.error(e)); } return B;
}
