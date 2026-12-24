// PICKING UP: the thing leaves the world as light and goes into the storage bar at the top of the screen. The bar flashes
// up, made of see-through blues, a piece for each kind of thing by its weight; the beam runs from the thing to the end of
// its own piece, which grows as each one lands while the total counts up; "+4 wood" comes as the beam fades and goes a second
// later, and the bar after it.
//   setBeam('A' | 'B'):  A  a stream: the thing comes apart into sparks that run up a braid of light
//                        B  each one lifts out as a wireframe of itself and flies up, drawing a thread of light after it
//   const B = makeBeam(A); B.send({ id, n, from(k, v): where the beam rises from, 0 .. 1 through the take, spread, secs })
import * as THREE from 'three';
import { Panel, HU, LIGHT, HASH } from './holo.js?v=1';
import { drawFrame, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=1';
import { drawStore, segsOf } from './inventory.js?v=1';
import { ITEMS, ORDER, count, add } from './logic.js?v=1';
import { DIALS, on } from './dials.js?v=1';
import { ItemView } from './items.js?v=1';

let LOOK = 'A'; export const setBeam = (k) => { LOOK = k; }; export const beamNow = () => LOOK;
export const FLY = 0.85;                   // seconds from the thing to the bar
// the way the beam goes: up out of the thing, then over to the bar
const PATH = `uniform vec3 uFrom, uEnd, uRight; vec3 way( vec3 a, float t ) { vec3 b = a + vec3( 0.0, 0.9 + 0.12 * distance( a, uEnd ), 0.0 ), c = mix( a, uEnd, 0.72 ) + vec3( 0.0, 0.25, 0.0 ) + uRight * 0.35; float u = 1.0 - t; return a * u * u * u + b * 3.0 * u * u * t + c * 3.0 * u * t * t + uEnd * t * t * t; }`;
const wayAt = (a, end, right, t, v) => { const b = [a.x, a.y + 0.9 + 0.12 * a.distanceTo(end), a.z], c = ['x', 'y', 'z'].map((k, i) => a[k] + (end[k] - a[k]) * 0.72 + (i === 1 ? 0.25 : 0) + right[k] * 0.35), u = 1 - t, e = end.toArray(), p = a.toArray(); return v.set(...[0, 1, 2].map((i) => p[i] * u * u * u + b[i] * 3 * u * u * t + c[i] * 3 * u * t * t + e[i] * t * t * t)); };

export function makeBeam(A) {
  const W = { w: 620, h: 58 }; let shown = {}, lit = null, tip = [0, 0], big = 1, word = '', wordA = 0, wordAt = 0, hold = 0;
  const bar = new Panel({ w: W.w, h: W.h, draw, depth: false, order: 70 }); bar.speed = 4; A.hud.add(bar.group);
  function draw(g) {
    const w = bar.w, h = bar.h, total = Object.values(shown).reduce((a, b) => a + b, 0); drawFrame(g, 0, 0, w, h, { cut: [4, 4, 22, 22], steps: { top: [[w * 0.5 - 70, w * 0.5 + 70, 6]], bottom: [[w * 0.3, w * 0.7, -5]] }, lit: ['top0'], inner: 0, film: 0.5 });
    const t = String(Math.round(total)), r = 'of ' + A.inv.limit + ' lb', rw = widthOf(r, 10), tw = widthOf('100', 19), bx = 22, bw = w - 44 - rw - tw - 22; const L = bw - 16;
    const list = drawStore(g, bx, 13, bw, 16, A.inv, { shown, lit }); const q = list.find((s) => s.id === lit); if (q) tip = [bx + 8 + q.to * L, 21];
    write(g, t, w - 22 - rw - 9, 32, 19, { align: 'right', colour: lit ? '#ffffff' : INK.hot, weight: lit ? 1.35 : 1.05 }); write(g, r, w - 22, 32, 10, { align: 'right', colour: INK.soft });
    for (const s of list) { const n = ITEMS[s.id].name, a = bx + s.from * L, b = bx + s.to * L; if (s.id === lit || (b - a > widthOf(n, 8) + 14)) write(g, n, a + 4, 49, 8, { colour: s.id === lit ? INK.hot : INK.soft }); }
  }
  // the words that say what came: beside the bar, under it
  const say = new Panel({ s: 1, w: 200, h: 34, draw: (g) => { write(g, word, 100, 25, 19, { align: 'center', colour: '#ffffff', weight: 1.1 }); }, depth: false, order: 72 }); A.hud.add(say.group); say.speed = 8;

  // ── the light ── (sparks: one draw, each with its own start, moment and pace, moved by the graphics card)
  const U = { uFrom: { value: new THREE.Vector3() }, uEnd: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uT: { value: 0 }, uK: { value: 0 }, uPx: { value: 1 }, uTime: HU.uTime };
  let sparks = null, NS = 0; const smat = new THREE.ShaderMaterial({ uniforms: U, ...LIGHT, vertexShader: `attribute vec3 aGo; attribute vec4 aS; uniform float uT, uPx; varying float vK; ${PATH}
void main() { float t = ( uT - aS.x ) / aS.y; vK = t < 0.0 || t > 1.0 ? 0.0 : 1.0; t = clamp( t, 0.0, 1.0 ); float e = t * t * ( 2.2 - 1.2 * t ); vec3 p = way( aGo, e ); float r = ( 1.0 - e ) * 0.16 + 0.018, a = aS.z * 6.28 + e * 11.0; p += uRight * cos( a ) * r + vec3( 0.0, 1.0, 0.0 ) * sin( a ) * r * 0.8;
  vK *= smoothstep( 0.0, 0.08, t ) * ( 0.55 + 0.45 * aS.w ); vec4 m = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = uPx * mix( 15.0, 26.0, aS.w ) / max( -m.z, 0.6 ) * ( 1.0 - 0.35 * e ); }`,
    fragmentShader: `varying float vK; void main() { if ( vK < 0.01 ) discard; float d = length( gl_PointCoord - 0.5 ) * 2.0, k = exp( -d * d * 5.0 ) * vK; gl_FragColor = vec4( mix( vec3( 0.2, 0.62, 1.0 ), vec3( 0.85, 0.97, 1.0 ), exp( -d * d * 22.0 ) ) * k * 1.3, k * 0.35 ); }`, depthTest: true });
  on('beam', (n) => { NS = n; if (sparks) { A.scene.remove(sparks); sparks.geometry.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aGo', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(n * 4).fill(-9), 4)); sparks = new THREE.Points(g, smat); sparks.frustumCulled = false; sparks.visible = false; sparks.renderOrder = 66; A.scene.add(sparks); });
  // the braid: five threads of light from the thing to the bar, pulses running up them
  const N = 40, T = 5, rg = new THREE.BufferGeometry(), at = [], ix = []; for (let k = 0; k < T; k++) for (let i = 0; i <= N; i++) { const b = (k * (N + 1) + i) * 2; at.push(i / N, -1, k, i / N, 1, k); if (i < N) ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } rg.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); rg.setIndex(ix);
  const braid = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: U, ...LIGHT, side: THREE.DoubleSide, vertexShader: `uniform float uTime; varying vec3 vP; ${PATH}
vec3 thread( float t, float k ) { float a = k * 1.2566 + t * 7.0 - uTime * 2.6, r = ( 0.11 * sin( min( t * 1.25, 1.0 ) * 3.1416 ) + 0.02 ) * ( 0.6 + 0.4 * sin( k * 3.0 + uTime ) ); return way( uFrom, t ) + uRight * cos( a ) * r + vec3( 0.0, 1.0, 0.0 ) * sin( a ) * r; }
void main() { vP = position; vec3 p = thread( position.x, position.z ), q = thread( position.x + 0.012, position.z ); vec4 a = viewMatrix * vec4( p, 1.0 ), b = viewMatrix * vec4( q, 1.0 ); vec2 d = normalize( b.xy / max( -b.z, 0.1 ) - a.xy / max( -a.z, 0.1 ) + 1e-6 ); a.xy += vec2( -d.y, d.x ) * position.y * 0.0065 * max( -a.z, 0.5 ) * ( position.z < 0.5 ? 2.6 : 1.0 ); gl_Position = projectionMatrix * a; }`,
    fragmentShader: `uniform float uTime, uK; varying vec3 vP; ${HASH} void main() { float s = 1.0 - abs( vP.y ), run = fract( vP.x * 2.4 - uTime * 2.1 + h1( vP.z ) ), pulse = pow( run, 7.0 ), k = s * s * ( 0.22 + pulse * 1.1 ) * uK * smoothstep( 0.0, 0.05, vP.x ); gl_FragColor = vec4( mix( vec3( 0.16, 0.58, 1.0 ), vec3( 0.8, 0.96, 1.0 ), pulse ) * k * 1.4, k * 0.25 ); }` })); braid.frustumCulled = false; braid.visible = false; braid.renderOrder = 65; A.scene.add(braid);
  // where it is drawn from: a soft foot of light on the thing
  const jobs = []; let job = null; const V = new THREE.Vector3(), Q = new THREE.Vector3();

  function next() {
    job = jobs.shift(); if (!job) return; const n = job.units = Math.min(12, job.n), step = job.secs / n; job.t = 0; job.landed = 0; job.lots = 0; lit = job.id; hold = 0; wordAt = 0;
    shown = {}; for (const id of ORDER) { const c = count(A.inv, id); if (c) shown[id] = c * ITEMS[id].lb; } job.base = shown[job.id] || 0; shown[job.id] = job.base; bar.dirty = true; bar.show(true); job.look = LOOK; job.flown = [];
    const go = sparks.geometry.attributes.aGo, s = sparks.geometry.attributes.aS, share = job.look === 'A' ? 1 : 0.3; for (let i = 0; i < NS; i++) { const u = i / NS / share; if (u >= 1) { s.setXYZW(i, -99, 1, 0, 0); continue; } job.from(u, V); const p = job.spread; V.x += (Math.random() - 0.5) * p[0]; V.y += (Math.random() - 0.5) * p[1]; V.z += (Math.random() - 0.5) * p[2]; go.setXYZ(i, V.x, V.y, V.z); s.setXYZW(i, 0.25 + u * job.secs + Math.random() * step * 0.3, FLY * (0.8 + 0.4 * Math.random()), Math.random(), Math.random()); } go.needsUpdate = s.needsUpdate = true; sparks.visible = true;
  }
  return { bar, say, get busy() { return !!job || jobs.length > 0; }, get job() { return job; },
    // (what is on its way counts already: `coming` keeps a second take from promising the same room twice)
    coming: (id) => (job && job.id === id ? job.n - job.landed : 0) + jobs.reduce((a, j) => a + (j.id === id ? j.n : 0), 0),
    send(o) { jobs.push({ spread: [0.3, 0.2, 0.3], secs: 0.35 * o.n + 0.3, ...o }); if (!job) next(); },
    // the bar just shown, as when a thing does not fit
    flash(text) { if (job) return; shown = {}; for (const id of ORDER) { const c = count(A.inv, id); if (c) shown[id] = c * ITEMS[id].lb; } lit = null; bar.dirty = true; bar.show(true); word = text; say.dirty = true; say.show(true); wordAt = 1.3; hold = 1.7; },
    layout(w, top) { const n = Math.min(620, w - 24); if (n !== bar.w) bar.size(n, W.h); bar.group.position.set(0, A.H / 2 - top - W.h / 2 - 8, 0); bar.group.rotation.x = -0.12; bar.group.scale.setScalar(1); say.group.scale.setScalar(1); },
    update(dt, camera) {
      if (job) {
        job.t += dt; const n = job.units, step = job.secs / n, u = Math.min(1, Math.max(0, (job.t - 0.25) / job.secs));
        // where the piece's end is on the screen, taken into the world a little before the eyes
        bar.group.updateMatrixWorld(true); bar.group.localToWorld(bar.spot(tip[0], tip[1], 0, V)); V.project(A.hudCam); V.z = 0.5; V.unproject(camera).sub(camera.position).normalize().multiplyScalar(1.5).add(camera.position); U.uEnd.value.copy(V); U.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion);
        job.from(u, U.uFrom.value); U.uT.value = job.t; const inK = Math.min(1, Math.max(0, (job.t - 0.2) * 5)), end = 0.25 + job.secs + FLY * 0.75, outK = Math.max(0, 1 - Math.max(0, job.t - end) / 0.45); U.uK.value = inK * outK * (job.look === 'A' ? 1 : 0.75); braid.visible = U.uK.value > 0.01; job.onRun?.(u);
        if (job.look === 'B') for (let i = 0; i < n; i++) { const t0 = 0.15 + i * step, t = (job.t - t0) / (FLY + 0.25); let f = job.flown[i]; if (t > 0 && t < 1 && !f) { f = job.flown[i] = new ItemView(job.id, { order: 67 }); job.from((i + 0.5) / n, Q); f.a = Q.clone(); f.dim = 2.1; A.scene.add(f.group); } if (!f || f.gone) continue; if (t >= 1) { A.scene.remove(f.group); f.dispose(); f.gone = true; continue; } const e = t * t * (3 - 2 * t); wayAt(f.a, U.uEnd.value, U.uRight.value, e, f.group.position); f.size = (job.look === 'B' ? 1.35 : 1) * (job.size || 0.6) * Math.pow(1 - e, 0.7) + 0.05; f.turn += dt * 5; f.update(dt, Math.min(1, t * 6)); }
        // each one lands: into the store, and the piece grows to it
        while (job.lots < n && job.t > 0.25 + (job.lots + 0.75) * step + FLY) { job.lots++; const to = Math.round(job.lots * job.n / n); add(A.inv, job.id, to - job.landed); job.landed = to; A.changed(); }
        const want = job.base + job.landed * ITEMS[job.id].lb, was = shown[job.id]; shown[job.id] = was + (want - was) * (1 - Math.exp(-dt * 14)); if (want - shown[job.id] < 0.02) shown[job.id] = want; if (shown[job.id] !== was || job.t < 0.5) bar.dirty = true;
        // (the words come as the beam goes)
        if (job.lots >= n && !job.said && job.t > end) { job.said = true; word = '+' + job.n + ' ' + ITEMS[job.id].name.toLowerCase(); say.dirty = true; say.show(true); wordAt = 1.0 + 0.45; }
        if (job.said && outK <= 0) { sparks.visible = false; braid.visible = false; job.done?.(); lit = null; hold = 1.6; bar.dirty = true; job = null; if (jobs.length) next(); }
      }
      if (wordAt > 0 && (wordAt -= dt) <= 0) say.show(false); if (!job && hold > 0 && (hold -= dt) <= 0) bar.show(false);
      say.alpha += ((wordAt > 0 ? 1 : 0) - say.alpha) * (1 - Math.exp(-dt * 9)); bar.localTip = tip; const x = Math.max(-A.W / 2 + 90, Math.min(A.W / 2 - 90, tip[0] - bar.w / 2)); say.group.position.set(x, bar.group.position.y - W.h / 2 - 30, 0);
      bar.update(dt); say.update(dt);
      // (switched off: everything lands just the same, unseen)
      if (!A.on.bar) { bar.group.visible = say.group.visible = braid.visible = sparks.visible = false; if (job) for (const f of job.flown) if (f && !f.gone) f.group.visible = false; }
    }, segsOf, dial: DIALS.beam, get shown() { return shown; } };
}
