// PICKING UP WHAT LIES LOOSE: a stone, a stick or a vine on the island's own ground (labs/dino/lying.js: which lie where, how they look, what is gone). Near one the game's one sign
// says "Take the stone"; E, a click or a tap, and it goes: it leaves the ground, the wire of that very thing stands where it lay, and the beam takes it up into the bar. You never stop
// walking, and nothing is ever asked.
//   const L = makePicking({ ... })     one of gather.js's `more`: L.here(p, out), L.sign(t, S), L.use(t); L.update(dt) each frame, after the beam's own
//   L.bend = (t, touched) => bool      set by craft.js: you step up and bend down to it first (rules.js make.pick 'A'); false: not now, it goes as it lies
// THE SAME SIGN is on a stone you put down yourself (ground.js), which looks as the others do. rules.js make.lies: how one shows from further off that it can be taken.
import * as THREE from 'three';
import { LIGHT, HU } from '../../labs/holo-ui/holo.js?v=10';
import { BUILT } from '../../labs/dino/dials.js?v=7';
import { CHOSEN, LOOSE } from './parts.js?v=12';

const SECS = 0.34, FULL = 'Full: drop something first', NEAR = 3, RISE = 0.6, WIRES = 6, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
// A FIGURE OF A THING IN LINES: its few telling lines (pairs of corners, metres), each as wide on the screen near as far
const LINES = { vertexShader: `attribute vec3 aTo; attribute float aSide; uniform float uWide; varying float vS;
void main() { vec4 a = modelViewMatrix * vec4( position, 1.0 ), b = modelViewMatrix * vec4( aTo, 1.0 ); vec2 d = normalize( b.xy / max( -b.z, 0.05 ) - a.xy / max( -a.z, 0.05 ) + 1e-6 ); a.xy += vec2( -d.y, d.x ) * aSide * uWide * max( -a.z, 0.4 ); vS = aSide; gl_Position = projectionMatrix * a; }`,
fragmentShader: `uniform float uK; varying float vS; void main() { float s = 1.0 - abs( vS ), k = ( s * s * 1.25 + 0.12 * s ) * uK; gl_FragColor = vec4( mix( vec3( 0.24, 0.66, 1.0 ), vec3( 0.86, 0.97, 1.0 ), s * s ) * k, k * 0.35 ); }` };
export function figureOf(lines) {
  const n = lines.length / 6, P = new Float32Array(n * 12), T = new Float32Array(n * 12), S = new Float32Array(n * 4), I = new (n * 4 > 65535 ? Uint32Array : Uint16Array)(n * 6);
  for (let i = 0; i < n; i++) { const a = lines.subarray(i * 6, i * 6 + 3), b = lines.subarray(i * 6 + 3, i * 6 + 6); [[a, b, -1], [a, b, 1], [b, a, 1], [b, a, -1]].forEach(([p, t, s], k) => { P.set(p, (i * 4 + k) * 3); T.set(t, (i * 4 + k) * 3); S[i * 4 + k] = s; }); I.set([0, 1, 2, 2, 1, 3].map((v) => v + i * 4), i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aTo', new THREE.BufferAttribute(T, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(S, 1)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, ...LINES, side: THREE.DoubleSide, depthTest: true, uniforms: { uK: { value: 0 }, uWide: { value: 0.0021 } } })); m.frustumCulled = false; m.renderOrder = 66; return m;
}
const nothing = (m) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); };

export function makePicking({ scene, camera, ways, lab, isle, carry, sounds, view, me, partner, input, saved = () => {} }) {
  const going = [], stood = new Map(), V = new THREE.Vector3(); let looked = 0; isle.loose.glint = CHOSEN.lies === 'B';
  // it leaves the ground (it is in the save as taken from this call on, and in the pack as on its way in), its wire standing where it lay until the beam comes for it
  function go(t) {
    const got = t.got ? t.got() : isle.take(t.id, { secs: SECS });          /* (t.got: an old bone, oldbones.js: not the island's own to know) */
    if (!got) return false; const at = new THREE.Vector3(...got.at), T = { m: figureOf(got.lines), at, t: 0, up: false, f: null, from: 1 }; T.m.position.copy(at); scene.add(T.m); going.push(T); const w = stood.get(t.id); if (w) { nothing(w.m); stood.delete(t.id); }
    sounds.play('taken', { at }); carry.take(got.kind, 1, [[at.x, at.y + 0.02, at.z], [at.x, at.y + 0.02, at.z]], { spread: [0.16, 0.05, 0.16], secs: 0.35, onLift: () => { T.up = true; } }); saved(); return true;
  }
  // THE SPARK over a loose thing is drawn over the leaves, so that it is found; through the lab's walls, a trunk, a boulder or a person it is not to be seen. One with any of them
  // between it and the eye is sent far below
  // (labs/dino/loosework.js has a spark's place in `sAt`, and writes it anew whenever what is drawn changes; so this is looked at every frame, a sixth of them felt for anew)
  const walled = new Map(), solid = []; let sparks = null, beat = 0;
  // (a thing that stands: does the line to the eye go through it, lower than its top)
  const stands = (x, y, z) => { const e = camera.position, dx = x - e.x, dz = z - e.z, l2 = dx * dx + dz * dz || 1; for (const s of solid) { const k = clamp(((s.x - e.x) * dx + (s.z - e.z) * dz) / l2); if (k > 0.02 && k < 0.97 && Math.hypot(e.x + dx * k - s.x, e.z + dz * k - s.z) < s.r && e.y + (y - e.y) * k < s.top) return true; } return false; };
  const wall = (x, y, z) => { if (stands(x, y, z)) return true; const e = camera.position, dx = x - e.x, dy = y - e.y, dz = z - e.z, l = Math.hypot(dx, dy, dz) || 1, n = Math.ceil(l / 0.3); for (let i = 1; i < n; i++) { const q = i / n, a = e.x + dx * q, b = e.z + dz * q; if (Math.hypot(a - lab.x, b - lab.z) < lab.r && ways.solidAt(a, e.y + dy * q, b)) return true; } return false; };
  function behindWalls() {
    beat++; if (!sparks) { if (beat % 30 === 1) sparks = scene.getObjectByName('loose sparks') || null; if (!sparks) return; } if (!sparks.visible) return; if (walled.size > 400) walled.clear();
    if (beat % 6 === 1) { const e = camera.position, N = isle.near(e.x, e.z, 13); solid.length = 0; for (const t of N.trunks) solid.push({ x: t.x, z: t.z, r: t.r * 0.9, top: t.y != null ? t.y + 30 : 1e9 }); for (const b of N.boulders || []) solid.push({ x: b.x, z: b.z, r: b.r * 0.85, top: (b.y ?? isle.heightAt(b.x, b.z)) + (b.high || b.r) }); if (!view.own) solid.push({ x: me.pos.x, z: me.pos.z, r: 0.26, top: me.pos.y + 1.7 }); solid.push({ x: partner.pos.x, z: partner.pos.z, r: 0.26, top: partner.pos.y + 1.7 }); }
    const at = sparks.geometry.attributes.sAt, A = at.array; let moved = false;
    for (let i = 0; i < sparks.geometry.instanceCount; i++) { const o = i * 4, x = A[o], z = A[o + 2], y = A[o + 1] < -500 ? A[o + 1] + 1000 : A[o + 1], key = x * 8192 + z; let w = walled.get(key); if (w === undefined || (i + beat) % 6 === 0) walled.set(key, (w = wall(x, y + 0.2, z))); if (w !== A[o + 1] < -500) { A[o + 1] = w ? y - 1000 : y; moved = true; } }
    if (moved) at.needsUpdate = true;
  }
  const L = {
    going, bend: null, busy: false, go,
    here(p, out) {
      // (what you put down yourself of these three has the same sign. One there is no room for gives way to whatever else can be done there)
      const last = {}; for (const k of LOOSE) last[k] = carry.fits(k, 1) === 0 ? 1.2 : -0.15; out.forEach((t, i) => { if (t.kind === 'heap' && LOOSE.includes(t.p.id)) out[i] = { ...t, kind: 'loose', what: t.p.id, heap: t.p, y: t.p.y, high: 0.2, ...(last[t.p.id] > 0 ? { last: 1.2 } : {}), use: true, by: L }; });
      for (const q of isle.near(p.x, p.z, NEAR).loose || []) { const long = q.kind === 'stick'; out.push({ kind: 'loose', what: q.kind, id: q.id, x: q.x, y: q.y, z: q.z, r: long ? 0.06 : q.size * 0.4, heading: q.turn + Math.PI / 2, half: long ? q.size / 2 - 0.06 : 0, high: q.high || 0.1, reach: 1.55, last: last[q.kind], use: true, by: L }); }
    },
    sign(t, S) { S.text = carry.fits(t.what, 1) === 0 ? FULL : 'Take the ' + t.what; S.at = new THREE.Vector3(t.x, t.y + t.high + 0.24, t.z); S.aside = 14; return S; },
    use(t) { if (carry.fits(t.what, 1) === 0) { carry.room(); return; } if (t.heap) { carry.ground.lift(t.heap); return; } if (CHOSEN.pick === 'A' && !view.own && L.bend?.(t, () => go(t))) return; go(t); },
    before: () => null, mate: () => null, stop() {},
    update(dt) {
      for (let i = going.length; i--;) {
        const T = going[i]; T.t += dt; const u = T.m.material.uniforms; let k = Math.min(1, T.t / 0.14);
        // (the beam has it: beam.js carries a wire of its own up to the bar; this very thing's goes in its place)
        if (T.up && !T.f) { const f = carry.beam.job?.flown?.[0]; if (f && !f.gone) { T.f = f; f.wire.visible = false; T.from = f.size || 1; T.up0 = T.t; } else if ((T.lost = (T.lost || 0) + dt) > 0.5) T.over = true; }
        if (T.f) { if (T.f.gone || T.over) { nothing(T.m); going.splice(i, 1); continue; } T.f.wire.visible = false; T.m.position.copy(T.f.group.position); T.m.scale.setScalar(Math.min(1, T.f.size / T.from)); T.m.rotation.y += dt * 5 * Math.min(1, (T.t - T.up0) * 2); k = 1; }
        else if (T.over) { nothing(T.m); going.splice(i, 1); continue; } else { const w = ease(Math.min(1, T.t / 0.7)); T.m.position.y = T.at.y + 0.1 * w * (T.up ? 0 : 1) + 0.008 * Math.sin(HU.uTime.value * 2.2); }
        u.uK.value = k;
      }
      if (CHOSEN.lies === 'C') wires(dt); if (CHOSEN.lies === 'B') behindWalls();
    },
  };
  // the third way to show it: as you come near, its wire rises off it and turns there
  function wires(dt) {
    if ((looked -= dt) <= 0) { looked = 0.15; const far = BUILT.looseGlint.step ? 4.6 : 3.2, now = isle.near(me.pos.x, me.pos.z, far).loose || []; for (const w of stood.values()) w.on = false; for (const q of now.slice(0, WIRES)) { let w = stood.get(q.id); if (!w) { const s = isle.loose.shape(q.id); if (!s) continue; w = { m: figureOf(s.lines), y: s.at[1], k: 0 }; w.m.position.set(...s.at); scene.add(w.m); stood.set(q.id, w); } w.on = true; } }
    for (const [id, w] of stood) { w.k = clamp(w.k + (w.on ? dt / 0.7 : -dt / 0.4)); if (w.k <= 0 && !w.on) { nothing(w.m); stood.delete(id); continue; } const e = ease(w.k); w.m.position.y = w.y + RISE * e; w.m.rotation.y += dt * 0.6 * e; w.m.material.uniforms.uK.value = 0.8 * e; }
  }
  return L;
}
