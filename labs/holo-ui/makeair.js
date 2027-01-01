// MAKING, WAY C: OUT OF THE AIR, where the thing is wanted. At a tree without an axe the sign says "Make an axe": the light on the left wrist throws its wire up before
// them, the storage bar comes down as it does when something is picked up, and the beam runs the other way: the stone, the stick and the vines fly out of the bar
// into the wire, each filling its own part. The right hand takes it out of the air, and the tree is there to be cut.
//   (a fabricator: the same wire over its bed, the beam from its own store)
import * as THREE from 'three';
import { HU, LIGHT, HASH } from './holo.js?v=10';
import { ItemView } from './items.js?v=6';
import { Assembly } from './things.js?v=13';
import { TOOLS } from './swing.js?v=3';
import { segsOf } from './inventory.js?v=19';
import { widthOf } from './type.js?v=4';
import { ITEMS } from './logic.js?v=9';
import { units, there } from './recipes.js?v=6';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
export const STEP = 0.5, FLIGHT = 0.85, FILL = 0.5;
const way = (a, e, r, t, v) => { const u = 1 - t, b = [a.x, a.y - 0.1, a.z], c = [e.x + (a.x - e.x) * 0.3 + r.x * 0.3, e.y + 0.45, e.z + (a.z - e.z) * 0.3 + r.z * 0.3]; return v.set(a.x * u * u * u + b[0] * 3 * u * u * t + c[0] * 3 * u * t * t + e.x * t * t * t, a.y * u * u * u + b[1] * 3 * u * u * t + c[1] * 3 * u * t * t + e.y * t * t * t, a.z * u * u * u + b[2] * 3 * u * u * t + c[2] * 3 * u * t * t + e.z * t * t * t); };
export function makeAir(X) {
  const { A, hands, page } = X, spot = V3(), end = V3(), right = V3(), P = V3(), Q = V3(); let up = false, asm = null, k = 0, gone = false, flights = [], base = {}, sway = 1; const U = { uA: { value: V3() }, uE: { value: V3() }, uR: { value: V3() }, uK: { value: 0 }, uTime: HU.uTime };
  // the braid of light, from the bar into the wire: the beam's own look, its pulses running down (beam.js keeps its shader to itself)
  const N = 36, g = new THREE.BufferGeometry(), at = [], ix = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= N; i++) { const b = (q * (N + 1) + i) * 2; at.push(i / N, -1, q, i / N, 1, q); if (i < N) ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix);
  const braid = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, ...LIGHT, side: THREE.DoubleSide, vertexShader: `uniform vec3 uA, uE, uR; uniform float uTime; varying vec3 vP;
vec3 way( float t ) { float u = 1.0 - t; vec3 b = uA - vec3( 0.0, 0.1, 0.0 ), c = vec3( uE.x + ( uA.x - uE.x ) * 0.3 + uR.x * 0.3, uE.y + 0.45, uE.z + ( uA.z - uE.z ) * 0.3 + uR.z * 0.3 ); return uA * u * u * u + b * 3.0 * u * u * t + c * 3.0 * u * t * t + uE * t * t * t; }
vec3 thread( float t, float k ) { float a = k * 1.57 + t * 6.0 + uTime * 2.4, r = ( 0.07 * sin( t * 3.1416 ) + 0.012 ) * ( 0.6 + 0.4 * sin( k * 3.0 + uTime ) ); return way( t ) + uR * cos( a ) * r + vec3( 0.0, 1.0, 0.0 ) * sin( a ) * r; }
void main() { vP = position; vec3 p = thread( position.x, position.z ), q = thread( position.x + 0.012, position.z ); vec4 a = viewMatrix * vec4( p, 1.0 ), b = viewMatrix * vec4( q, 1.0 ); vec2 d = normalize( b.xy / max( -b.z, 0.1 ) - a.xy / max( -a.z, 0.1 ) + 1e-6 ); a.xy += vec2( -d.y, d.x ) * position.y * 0.0055 * max( -a.z, 0.5 ) * ( position.z < 0.5 ? 2.4 : 1.0 ); gl_Position = projectionMatrix * a; }`,
    fragmentShader: `uniform float uTime, uK; varying vec3 vP; ${HASH} void main() { float s = 1.0 - abs( vP.y ), run = fract( vP.x * 2.0 - uTime * 1.9 + h1( vP.z ) ), pulse = pow( run, 7.0 ), k = s * s * ( 0.2 + pulse * 1.1 ) * uK * smoothstep( 1.0, 0.9, vP.x ); gl_FragColor = vec4( mix( vec3( 0.16, 0.58, 1.0 ), vec3( 0.8, 0.96, 1.0 ), pulse ) * k * 1.4, k * 0.25 ); }` })); braid.frustumCulled = false; braid.visible = false; braid.renderOrder = 65; A.scene.add(braid);
  // where a kind's own piece ends in the bar, brought into the world a little before the eyes (the numbers of beam.js's own drawing)
  function barAt(id, camera, v) { const bar = A.beam.bar, w = bar.w, L = w - 44 - widthOf('of ' + A.inv.limit + ' lb', 10) - widthOf('100', 19) - 22 - 16, q = segsOf(A.beam.shown, A.inv.limit).find((s) => s.id === id); bar.group.updateMatrixWorld(true); bar.group.localToWorld(bar.spot(30 + (q ? q.to : 0) * L, 24, 0, v)); v.project(A.hudCam); v.z = 0.5; v.unproject(camera).sub(camera.position).normalize().multiplyScalar(1.5).add(camera.position); return v; }
  const place = () => hands.at([-0.3, 1.24, 0.56]);
  const drop = () => { for (const f of flights) if (f) { f.v.group.removeFromParent(); f.v.dispose(); } flights = []; }, away = () => { if (asm) { asm.group.removeFromParent(); asm.dispose(); asm = null; } drop(); };
  const build = () => { away(); const R = X.recipe(); asm = new Assembly(X.chosen, { order: 34, n: units(R.of).length }); asm.size = TOOLS[X.chosen].k; asm.have = there(A.inv, R.of); A.scene.add(asm.group); gone = false; };
  const W = { get up() { return up; }, get ready() { return up && !!asm && k >= 1 && !gone; }, get secs() { return X.job ? 0.2 + STEP * (X.job.units.length - 1) + FLIGHT + FILL : 3; }, spot, card: { up: 0.02, wide: 0.3 }, ring: { up: 0.0, wide: 0.16 }, sign: { up: -0.2, aside: 60 }, choices: { up: 0.02, aside: 60 }, get still() { return (up && k > 0.2) || hands.busy; },
    open() { if (hands.busy) return; up = true; A.people.hold(null); const y = A.people.you, back = page.mode() === 'walk' ? A.walk.yaw : Math.atan2(A.camera.position.x - y.x, A.camera.position.z - y.z), a = back - Math.PI - 0.5; A.walk.goTo(y.x, y.z, [y.x + Math.sin(a), y.z + Math.cos(a)], () => { if (!up) return; A.walk.stop(); hands.out(true); build(); }); },
    shut() { if (!up) return; up = false; hands.out(false); A.beam.bar.show(false); }, chose() { if (up && asm) { build(); k = 0.35; } }, undo() { if (asm) { asm.clear(); asm.have = there(A.inv, X.recipe().of); } drop(); A.beam.bar.show(false); },
    begin() { A.beam.flash(''); base = {}; for (const id of new Set(X.job.units)) base[id] = [A.beam.shown[id] || 0, 0]; },
    run(t, dt) {
      const j = X.job, out = [], cam = A.camera; A.beam.bar.show(true); right.set(1, 0, 0).applyQuaternion(cam.quaternion); let live = 0; j.units.forEach((id, i) => {
        const u = (t - 0.2 - i * STEP) / FLIGHT; if (u <= 0) return; let f = flights[i]; if (u >= 1) { if (f && !f.in) { f.in = true; f.v.group.removeFromParent(); asm.fill(i); out.push(i); } else if (!f) { flights[i] = { in: true, v: new ItemView(id) }; asm.fill(i); out.push(i); } return; }
        if (!f) { f = flights[i] = { v: new ItemView(id, { order: 67 }), a: barAt(id, cam, V3()), size: { stone: 0.22, stick: 0.6, vine: 0.26, handaxe: 0.2 }[id] || 0.3 }; f.v.dim = 2.1; A.scene.add(f.v.group); base[id][1]++; }
        const e = ease(u), g2 = asm.pieces[i].group; g2.getWorldPosition(Q); way(f.a, Q, right, e, f.v.group.position); f.v.size = f.size * (0.12 + 0.88 * Math.pow(e, 0.8)) * (1 - 0.35 * ease(clamp((e - 0.85) / 0.15))); f.v.turn += dt * 5; f.v.update(dt, Math.min(1, u * 6)); live = 1; U.uA.value.copy(f.a); U.uE.value.copy(Q); });
      // (its piece of the bar runs down as each leaves)
      for (const id in base) { const to = Math.max(0, base[id][0] - base[id][1] * ITEMS[id].lb), was = A.beam.shown[id] || 0, now = was + (to - was) * (1 - Math.exp(-dt * 9)); if (Math.abs(now - was) > 1e-4) { A.beam.shown[id] = now < 0.01 ? 0 : now; A.beam.bar.dirty = true; } } U.uR.value.copy(right); W.live = live; return out;
    },
    // the right hand takes it out of the air
    finish(id) { up = false; gone = true; drop(); A.beam.bar.show(false); asm.group.updateWorldMatrix(true, false); const p = asm.group.getWorldPosition(V3()), q = asm.group.getWorldQuaternion(new THREE.Quaternion()); if (page.first()) { A.people.hold(id); hands.out(false); return; } hands.grasp(id, p, q); W.taking = { p, q }; hands.hand.R.air.then = () => { A.people.hold(id); W.taking = null; away(); hands.out(false); }; },
    update(dt, camera) {
      U.uK.value += (((X.job && X.way === 'C' && W.live) ? 0.8 : 0) - U.uK.value) * (1 - Math.exp(-dt * 8)); braid.visible = U.uK.value > 0.01; if (!X.job) W.live = 0;
      k = clamp(k + (up && asm ? dt / 0.55 : gone ? 0 : -dt / 0.35)); if (!asm) return; if (!up && k <= 0) { away(); return; } if (gone && !W.taking && page.first()) { k -= dt / 0.3; if (k <= 0) { away(); return; } }
      const e = ease(k), h = place(); hands.frame.yaw = A.people.you.yaw; if (!W.taking) { asm.group.position.copy(A.people.wrist(P)).lerp(h, e); const yaw = Math.atan2(camera.position.x - h.x, camera.position.z - h.z); asm.group.rotation.set(0.05, yaw + 0.35 * Math.sin(A.t * 0.8) * (sway += ((X.job && X.job.t > W.secs - 1 ? 0 : 1) - sway) * (1 - Math.exp(-dt * 6))), -0.32, 'YXZ'); asm.group.position.y += -0.1 + 0.01 * A.drift * Math.sin(A.t * 1.4); }
      asm.size = TOOLS[asm.id].k * (0.15 + 0.85 * e); asm.dim = 1.5; if (!X.job && !gone) asm.have = there(A.inv, X.recipe(asm.id).of || []); asm.update(dt, e); spot.copy(h); spot.y += 0.12;
    } };
  return W;
}
