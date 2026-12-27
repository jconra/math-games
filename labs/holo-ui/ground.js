// LOOSE THINGS ON THE GROUND: stones, sticks and vines lying in the clearing (spots.js), and three ways for one to say that it can be taken,
// to choose from. All three have the trees' small sign once you stand by the thing (prompt.js, through main.js findTarget); they differ in what
// is seen from further off:
//   'sign'    nothing more
//   'glint'   a band of the hologram's light runs over the thing itself every few seconds, and as it passes a spark of light stands over it, above the ferns
//   'wire'    as you come near, the thing's own wire rises out of it to the ferns' height and turns there on a thread of light
// and two ways to take it: 'hand' (you go to it, bend down, and it goes up the beam as your hand touches it) or 'light' (up the beam where it lies,
// and you never stop walking).
//   const G = makeLoose(A, worker)   G.on(true | false)   G.show, G.take (the two choices)   G.near(x, z) -> the nearest within reach
//   G.lift(p)   take it    G.update(dt, camera)     G.list: [{ id, x, z, state: 'lying' | 'going' | 'gone' }]
import * as THREE from 'three';
import { modelOf, solidMaterial, ItemView } from './items.js?v=6';
import { LIGHT, HU } from './holo.js?v=10';
import { heightAt } from './stage.js?v=8';
import { room } from './logic.js?v=9';
import { LOOSE } from './spots.js?v=1';
import { on as dial } from './dials.js?v=2';

// (metres across, and how deep it is sunk: a stone sits in the ground, a stick lies on it)
export const LIE = { stone: { size: 0.235, sink: 0.3 }, stick: { size: 0.86, sink: 0.42 }, vine: { size: 0.42, sink: 0.36 } };
export const REACH = 1.6, SEES = { glint: 11, wire: 4.6 }, EVERY = 2.6, RISE = 0.62;
const ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), V = () => new THREE.Vector3();
// how a thing lies: its model turned and sunk so that it rests on the ground
export function lay(mesh, id, x, z, turn, size = LIE[id].size) { const L = LIE[id]; mesh.scale.setScalar(size); mesh.rotation.set(0, turn, 0); if (id === 'stick') mesh.rotation.set(-Math.PI / 2 + 0.05, 0, turn, 'YXZ'), mesh.rotation.set(-Math.PI / 2 + 0.05, turn, 0, 'YXZ'); if (id === 'vine') mesh.rotation.set(-0.42, turn, -0.08, 'YXZ'); mesh.position.set(x, heightAt(x, z) + (id === 'stick' ? 0.035 : id === 'vine' ? 0.05 : size * (0.5 - L.sink) * 0.9), z); }

const SHINE = new THREE.ShaderMaterial({ ...LIGHT, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uAt: { value: 0 }, uK: { value: 1 } },
  vertexShader: 'varying float vS; varying vec3 vN, vE; void main() { vS = dot( position, normalize( vec3( 0.8, 0.45, 0.4 ) ) ) + 0.5; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = -e.xyz; gl_Position = projectionMatrix * e; }',
  fragmentShader: 'varying float vS; varying vec3 vN, vE; uniform float uAt, uK; void main() { float d = ( vS - uAt ) * 5.0, b = exp( -d * d ), rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.0 ), k = ( b * ( 0.75 + rim ) + rim * 0.22 * smoothstep( 0.0, 0.3, b + 0.2 ) ) * uK; gl_FragColor = vec4( mix( vec3( 0.2, 0.62, 1.0 ), vec3( 0.85, 0.97, 1.0 ), b ) * k, k * 0.25 ); }' });
const SPARK = new THREE.ShaderMaterial({ ...LIGHT, depthTest: false, uniforms: { uK: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying vec2 vU; uniform float uK; void main() { vec2 a = abs( vU ); float d = length( vU ), core = exp( -d * d * 60.0 ), arm = exp( -a.y * 42.0 ) * pow( max( 0.0, 1.0 - a.x ), 3.0 ) + exp( -a.x * 42.0 ) * pow( max( 0.0, 1.0 - a.y ), 3.0 ), halo = exp( -d * d * 7.0 ) * 0.16 * smoothstep( 1.0, 0.7, d ); float k = ( core * 1.2 + arm * 0.9 + halo ) * uK; gl_FragColor = vec4( mix( vec3( 0.25, 0.66, 1.0 ), vec3( 1.0 ), clamp( core + arm * 0.5, 0.0, 1.0 ) ) * k, k * 0.35 ); }' });
const THREAD = new THREE.ShaderMaterial({ ...LIGHT, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uTime: HU.uTime },
  vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying vec2 vU; uniform float uK, uTime; void main() { float s = 1.0 - abs( vU.x * 2.0 - 1.0 ), run = pow( fract( vU.y * 1.6 - uTime * 0.8 ), 6.0 ), k = s * s * ( 0.35 + run * 0.9 ) * uK * smoothstep( 1.0, 0.75, vU.y ); gl_FragColor = vec4( mix( vec3( 0.2, 0.62, 1.0 ), vec3( 0.85, 0.97, 1.0 ), run ) * k, k * 0.2 ); }' });
const RING = new THREE.ShaderMaterial({ ...LIGHT, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying vec2 vU; uniform float uK; void main() { float d = length( vU ), r = exp( -pow( ( d - 0.82 ) * 26.0, 2.0 ) ) + 0.4 * exp( -pow( ( d - 0.62 ) * 40.0, 2.0 ) ), k = ( r + 0.1 * smoothstep( 0.85, 0.2, d ) ) * uK; gl_FragColor = vec4( vec3( 0.35, 0.75, 1.0 ) * k, k * 0.2 ); }' });

export function makeLoose(A) {
  const list = [], group = new THREE.Group(), v = V(); let on = false, seed = 0, turning = 1; group.name = 'loose things'; A.scene.add(group); dial('turning', (n) => { turning = n; }); let far = SEES.glint; dial('beam', (n, step) => { far = step ? SEES.glint : 6; });      // (on a slow computer only what is near glints, and the wires stand still)
  function one(L) {
    const g = new THREE.Group(), m = new THREE.Mesh(modelOf(L.id), solidMaterial()), p = { ...L, g, m, state: 'lying', k: 0, near: 0, beat: (seed++ * 0.618) % 1, shine: null, spark: null, wire: null };
    lay(m, L.id, L.x, L.z, L.turn); p.y = m.position.y; m.castShadow = m.receiveShadow = true; g.add(m); group.add(g); list.push(p); return p;
  }
  const shut = (p) => { for (const k of ['shine', 'spark', 'thread', 'ring']) if (p[k]) { group.remove(p[k]); p[k].material.dispose(); p[k] = null; } if (p.wire) { group.remove(p.wire.group); p.wire.dispose(); p.wire = null; } };
  const lit = (mat, geo) => { const u = {}; for (const k in mat.uniforms) u[k] = k === 'uTime' ? HU.uTime : { value: 0 }; const m = mat.clone(); m.uniforms = u; const q = new THREE.Mesh(geo, m); q.renderOrder = 30; group.add(q); return q; }, FLAT = new THREE.PlaneGeometry(1, 1), STRIP = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const G = { list, group, show: 'glint', take: 'hand', get isOn() { return on; },
    on(v2) { on = v2; if (v2 && !list.length) LOOSE.forEach(one); for (const p of list) if (v2) { p.state = 'lying'; p.k = 0; p.g.visible = true; } else shut(p); group.visible = v2; },
    put(id, x, z, turn = 0) { const p = one({ id, x, z, turn }); p.own = true; return p; }, clear() { for (let i = list.length; i--;) if (list[i].own) { shut(list[i]); group.remove(list[i].g); list.splice(i, 1); } },
    // (the nearest, what lies ahead of them before what lies behind)
    near(x, z, yaw = null, far = REACH) { let best = null, d = 9; if (on) for (const p of list) { const q = Math.hypot(p.x - x, p.z - z), k = q + (yaw == null ? 0 : 0.35 * (1 - ((p.x - x) * Math.sin(yaw) + (p.z - z) * Math.cos(yaw)) / Math.max(0.1, q))); if (p.state === 'lying' && p.k > 0.9 && q < far && k < d) { d = k; best = p; } } return best; },
    // it goes up the beam: gone from the ground as its light leaves it
    lift(p) { if (p.state !== 'lying') return false; if (room(A.inv, p.id) - A.beam.coming(p.id) < 1) { A.beam.flash('No room: too heavy'); return false; } p.state = 'going'; p.t = 0; A.beam.send({ id: p.id, n: 1, secs: 0.35, size: LIE[p.id].size * 0.8, spread: [0.16, 0.06, 0.16], from: (u, o) => o.set(p.x, p.y + 0.06, p.z), onLift: () => { p.state = 'gone'; }, done: () => {} }); return true; },
    update(dt, camera) {
      if (!on) return; const y = A.people.you; let i = 0;
      for (const p of list) {
        // (put back: it rises out of the ground; taken: it is gone at the moment its light leaves it)
        p.k = clamp(p.k + (p.state === 'gone' ? -dt / 0.12 : dt / 0.6)); p.g.visible = p.k > 0; p.m.scale.setScalar(LIE[p.id].size * Math.max(0.02, ease(p.k))); if (!p.g.visible) { shut(p); continue; }
        const d = Math.hypot(p.x - y.x, p.z - y.z), glint = G.show === 'glint' && p.state === 'lying' && d < far, wire = G.show === 'wire' && p.state === 'lying' && d < SEES.wire + (p.near > 0 ? 0.5 : 0);
        if (glint) {
          // (each keeps its own time: no two go together)
          const t = ((A.t / EVERY + p.beat) % 1) * EVERY, u = t / 0.85, fade = clamp((far - d) / 2); if (!p.shine) { p.shine = lit(SHINE, p.m.geometry); p.spark = lit(SPARK, FLAT); p.spark.renderOrder = 64; }
          p.shine.visible = u < 1.15; p.shine.position.copy(p.m.position); p.shine.quaternion.copy(p.m.quaternion); p.shine.scale.copy(p.m.scale).multiplyScalar(1.015); p.shine.material.uniforms.uAt.value = -0.3 + 1.6 * u; p.shine.material.uniforms.uK.value = 1.5 * fade;
          const s = Math.exp(-Math.pow((t - 0.5) * 4.2, 2)); p.spark.visible = s > 0.02; if (p.spark.visible) { v.set(p.x, p.y + 0.1 + LIE[p.id].size * 0.16, p.z); const px = camera.position.distanceTo(v) * Math.tan(camera.fov * Math.PI / 360) * 2 / A.H; p.spark.position.copy(v); p.spark.quaternion.copy(camera.quaternion); p.spark.rotateZ(0.5 * (t - 0.5)); p.spark.scale.setScalar(px * (40 + 26 * clamp(1 - d / 8)) * (0.55 + 0.45 * s)); p.spark.material.uniforms.uK.value = s * fade; }
        } else if (p.shine) { group.remove(p.shine, p.spark); p.shine.material.dispose(); p.spark.material.dispose(); p.shine = p.spark = null; }
        p.near = clamp(p.near + (wire ? dt / 0.55 : -dt / 0.4)); if (p.near > 0) {
          if (!p.wire) { p.wire = new ItemView(p.id, { order: 32 }); group.add(p.wire.group); p.thread = lit(THREAD, STRIP); p.ring = lit(RING, FLAT); p.wire.turn = p.beat * 6; }
          const e = ease(p.near), h = RISE * e, s = { stone: 0.3, stick: 0.52, vine: 0.4 }[p.id]; p.wire.size = LIE[p.id].size + (s - LIE[p.id].size) * e; p.wire.group.position.set(p.x, p.y + h + 0.012 * A.drift * Math.sin(A.t * 1.6 + i), p.z); p.wire.dim = 1.9; p.wire.lively = turning ? 0.9 : 0; p.wire.update(dt, Math.min(1, e * 2.5));
          p.thread.position.set(p.x, p.y, p.z); p.thread.rotation.set(0, Math.atan2(camera.position.x - p.x, camera.position.z - p.z), 0); p.thread.scale.set(0.05, Math.max(0.01, h), 1); p.thread.material.uniforms.uK.value = e; p.ring.position.set(p.x, heightAt(p.x, p.z) + 0.03, p.z); p.ring.rotation.set(-Math.PI / 2, 0, 0); p.ring.scale.setScalar(Math.min(0.62, LIE[p.id].size * 1.9) * (0.6 + 0.4 * e)); p.ring.material.uniforms.uK.value = e;
        } else if (p.wire) { group.remove(p.wire.group, p.thread, p.ring); p.wire.dispose(); p.thread.material.dispose(); p.ring.material.dispose(); p.wire = p.thread = p.ring = null; }
        i++;
      }
    } };
  return G;
}
