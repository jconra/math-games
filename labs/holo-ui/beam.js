// PICKING UP: the thing leaves the world as light and goes into the storage bar at the top of the screen. The bar flashes
// up, made of see-through blues, a piece for each kind of thing by its weight; the beam runs from the thing to the end of
// its own piece, which grows as each one lands while the total counts up; "+4 wood" comes as the beam fades and goes a second
// later, and the bar after it.
//   Each one lifts out as a wireframe of itself and flies up, drawing a thread of light after it, with a few sparks (his
//   pick of the two looks tried, 2026-12-24).
//   Berries are many and tiny: each goes as one round bead of light, a loose string of them (BEADS); a whole model of a bunch
//   for every berry read as twelve bunches.
//   const B = makeBeam(A); B.send({ id, n, from(k, v): where the beam rises from, 0 .. 1 through the take, spread, secs })
//     onRun(u): how far through the taking it is, 0 to 1; onLift(k, n): the k-th of its n lights has just lifted out; done(): the last is
//     in; then: a word said after "+4 wood" (why the rest stayed). B.onWay: what is still in the air, [{ id, n }]; B.flash(word)
//   Used by this lab and by the game (mathozoic-island/). A: scene, hud, hudCam, W, H, inv, on.bar, changed(), film
import * as THREE from 'three';
import { Panel, HU, LIGHT, HASH } from './holo.js?v=10';
import { drawFrame, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=4';
import { drawStore, segsOf } from './inventory.js?v=19';
import { ITEMS, ORDER, count, add } from './logic.js?v=9';
import { DIALS, on } from './dials.js?v=2';
import { ItemView } from './items.js?v=6';

export const FLY = 0.85;                   // seconds from the thing to the bar
// the things that go as beads: how big one is (metres across), and the most in one take (past that a bead is more than one of them)
export const BEADS = { berries: { size: 0.085, most: 60 } };
export const ONE = { berries: 'berry' };   // ("+1 berry")
// a dark film behind a word that may stand before a bright sky, its ends cut at 45 degrees and fading (A.film: how dark; left out: none)
export function film(g, x, y, w, h, k) { const a = x - w / 2 - 14, b = x + w / 2 + 14, c = h / 2; g.save(); const G = g.createLinearGradient(a, 0, b, 0); G.addColorStop(0, 'rgba(4, 20, 42, 0)'); G.addColorStop(0.16, `rgba(4, 20, 42, ${k})`); G.addColorStop(0.84, `rgba(4, 20, 42, ${k})`); G.addColorStop(1, 'rgba(4, 20, 42, 0)'); g.fillStyle = G; g.beginPath(); g.moveTo(a + c, y - c); g.lineTo(b, y - c); g.lineTo(b - c, y + c); g.lineTo(a, y + c); g.fill(); g.restore(); }
// the scene that is drawn flat on the screen, one unit a pixel: how far off its camera stands (half: half the view's height over that)
export function fitHud(cam, W, H, half = Math.min(0.268, 0.364 * H / W)) { const d = H / 2 / half; cam.fov = 2 * Math.atan(half) * 180 / Math.PI; cam.position.z = d; cam.near = d * 0.1; cam.far = d * 3; cam.aspect = W / H; cam.updateProjectionMatrix(); return d; }
// the way the beam goes: up out of the thing, then over to the bar
const PATH = `uniform vec3 uFrom, uEnd, uRight; vec3 way( vec3 a, float t ) { vec3 b = a + vec3( 0.0, 0.9 + 0.12 * distance( a, uEnd ), 0.0 ), c = mix( a, uEnd, 0.72 ) + vec3( 0.0, 0.25, 0.0 ) + uRight * 0.35; float u = 1.0 - t; return a * u * u * u + b * 3.0 * u * u * t + c * 3.0 * u * t * t + uEnd * t * t * t; }`;
const wayAt = (a, end, right, t, v) => { const b = [a.x, a.y + 0.9 + 0.12 * a.distanceTo(end), a.z], c = ['x', 'y', 'z'].map((k, i) => a[k] + (end[k] - a[k]) * 0.72 + (i === 1 ? 0.25 : 0) + right[k] * 0.35), u = 1 - t, e = end.toArray(), p = a.toArray(); return v.set(...[0, 1, 2].map((i) => p[i] * u * u * u + b[i] * 3 * u * u * t + c[i] * 3 * u * t * t + e[i] * t * t * t)); };

export function makeBeam(A) {
  const W = { w: 620, h: 58 }; let shown = {}, lit = null, tip = [0, 0], big = 1, word = '', wordAt = 0, hold = 0, wordX = null; const words = [];
  const bar = new Panel({ w: W.w, h: W.h, draw, depth: false, order: 70 }); bar.speed = 4; A.hud.add(bar.group);
  function draw(g) {
    const w = bar.w, h = bar.h, total = Object.values(shown).reduce((a, b) => a + b, 0); drawFrame(g, 0, 0, w, h, { cut: [4, 4, 22, 22], steps: { top: [[w * 0.5 - 70, w * 0.5 + 70, 6]], bottom: [[w * 0.3, w * 0.7, -5]] }, lit: ['top0'], inner: 0, film: 0.5 });
    const t = String(Math.round(total)), r = 'of ' + A.inv.limit + ' lb', rw = widthOf(r, 10), tw = widthOf('100', 19), bx = 22, bw = w - 44 - rw - tw - 22; const L = bw - 16;
    const list = drawStore(g, bx, 13, bw, 16, A.inv, { shown, lit }); const q = list.find((s) => s.id === lit); if (q) tip = [bx + 8 + q.to * L, 21];
    write(g, t, w - 22 - rw - 9, 32, 19, { align: 'right', colour: lit ? '#ffffff' : INK.hot, weight: lit ? 1.35 : 1.05 }); write(g, r, w - 22, 32, 10, { align: 'right', colour: INK.soft });
    for (const s of list) { const n = ITEMS[s.id].name, a = bx + s.from * L, b = bx + s.to * L; if (s.id === lit || (b - a > widthOf(n, 8) + 14)) write(g, n, a + 4, 49, 8, { colour: s.id === lit ? INK.hot : INK.soft }); }
  }
  // the words that say what came: beside the bar, under it
  const say = new Panel({ s: 1, w: 340, h: 34, draw: (g) => { if (A.film) film(g, 170, 17, widthOf(word, 19), 30, A.film); write(g, word, 170, 25, 19, { align: 'center', colour: '#ffffff', weight: 1.1 }); }, depth: false, order: 72 }); A.hud.add(say.group); say.speed = 8;

  // (a word up for so many seconds, or after the one that is up; at: where along the bar, else where the growing piece ends, moving with it)
  const speak = (text, secs, at = null) => { if (wordAt > 0 && say.want) { words.push([text, secs, at]); return; } word = text; wordAt = secs; wordX = at; say.dirty = true; say.show(true); };
  const fill = () => { shown = {}; for (const id of ORDER) { const c = count(A.inv, id); if (c) shown[id] = c * ITEMS[id].lb; } };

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
  // the beads: each a round berry of light, bright at its rim, moved by the graphics card along the same way
  const UB = { ...U, uFly: { value: FLY + 0.25 }, uSize: { value: 0.07 }, uScreen: { value: 800 } }, MB = Math.max(...Object.values(BEADS).map((b) => b.most)), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MB * 3), 3)); bg.setAttribute('aGo', new THREE.BufferAttribute(new Float32Array(MB * 3), 3)); bg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(MB * 4).fill(-9), 4));
  const beads = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: UB, ...LIGHT, vertexShader: `attribute vec3 aGo; attribute vec4 aS; uniform float uT, uFly, uSize, uScreen; varying float vK, vSpin; ${PATH}
void main() { float t = ( uT - aS.x ) / uFly; vK = t < 0.0 || t > 1.0 ? 0.0 : min( 1.0, t * 6.0 ); t = clamp( t, 0.0, 1.0 ); float e = t * t * ( 3.0 - 2.0 * t ), a = aS.z * 6.28 + e * 5.0, r = ( 1.0 - e ) * ( 0.05 + 0.09 * aS.w ) * smoothstep( 0.0, 0.3, t ); vec3 p = way( aGo, e ) + uRight * cos( a ) * r + vec3( 0.0, 1.0, 0.0 ) * sin( a ) * r; vSpin = a;
  vec4 m = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = max( 7.0, 1.7 * uSize * ( 0.85 + 0.3 * aS.w ) * mix( 1.0, 0.55, e ) * uScreen / max( -m.z, 0.4 ) ); }`,
    fragmentShader: `varying float vK, vSpin; void main() { if ( vK < 0.01 ) discard; vec2 q = ( gl_PointCoord - 0.5 ) * 3.4; float d = length( q ), z = sqrt( max( 0.0, 1.0 - d * d ) ), in1 = 1.0 - smoothstep( 0.94, 1.04, d ), rim = in1 * pow( 1.0 - z, 1.6 ), halo = exp( -max( 0.0, d - 0.9 ) * 4.2 ) * 0.42 * step( 0.9, d ) * smoothstep( 1.7, 1.3, d );
  float c = cos( vSpin ), s = sin( vSpin ), x = q.x * c + z * s, line = in1 * ( 1.0 - smoothstep( 0.05, 0.16, abs( x ) ) ) * 0.55, shine = in1 * exp( -dot( q - vec2( -0.34, -0.38 ), q - vec2( -0.34, -0.38 ) ) * 16.0 );
  float k = ( in1 * ( 0.42 + 0.34 * z ) + rim * 0.55 + line * 0.5 + halo + shine * 1.1 ) * vK; gl_FragColor = vec4( mix( vec3( 0.22, 0.55, 1.0 ), vec3( 0.82, 0.96, 1.0 ), clamp( rim * 0.8 + shine + line * 0.4, 0.0, 1.0 ) ) * k, ( in1 * 0.72 + k * 0.2 ) * vK ); }`, depthTest: true }));
  beads.onBeforeRender = (R, s_, cam) => { UB.uScreen.value = R.getDrawingBufferSize(SZ).y / 2 * cam.projectionMatrix.elements[5]; }; beads.frustumCulled = false; beads.visible = false; beads.renderOrder = 67; A.scene.add(beads); const SZ = new THREE.Vector2();
  // where it is drawn from: a soft foot of light on the thing
  const jobs = []; let job = null; const V = new THREE.Vector3(), Q = new THREE.Vector3();

  function next() {
    // (a word still up stays where it is, though another piece begins to grow)
    if (wordAt > 0) wordX ??= tip[0]; job = jobs.shift(); if (!job) return; const bead = job.bead = BEADS[job.id] || null, n = job.units = Math.min(bead ? bead.most : 12, job.n), step = job.secs / n; job.t = 0; job.landed = 0; job.lots = 0; lit = job.id; hold = 0; job.up = 0; fill(); job.base = shown[job.id] || 0; shown[job.id] = job.base; bar.dirty = true; bar.show(true); job.flown = [];
    const go = sparks.geometry.attributes.aGo, s = sparks.geometry.attributes.aS; for (let i = 0; i < NS; i++) { const u = i / NS; job.from(u, V); const p = job.spread; V.x += (Math.random() - 0.5) * p[0]; V.y += (Math.random() - 0.5) * p[1]; V.z += (Math.random() - 0.5) * p[2]; go.setXYZ(i, V.x, V.y, V.z); s.setXYZW(i, 0.25 + u * job.secs + Math.random() * step * 0.3, FLY * (0.8 + 0.4 * Math.random()), Math.random(), Math.random()); } go.needsUpdate = s.needsUpdate = true; sparks.visible = true;
    if (bead) { const bgo = bg.attributes.aGo, bs = bg.attributes.aS, p = job.spread; UB.uSize.value = bead.size; for (let i = 0; i < MB; i++) { if (i >= n) { bs.setX(i, 1e6); continue; } job.from((i + 0.5) / n, V); bgo.setXYZ(i, V.x + (Math.random() - 0.5) * p[0], V.y + (Math.random() - 0.5) * p[1], V.z + (Math.random() - 0.5) * p[2]); bs.setXYZW(i, 0.15 + (i + Math.random() * 0.6 - 0.3) * step, 0, Math.random(), Math.random()); } bgo.needsUpdate = bs.needsUpdate = true; } beads.visible = !!bead;
  }
  return { bar, say, get busy() { return !!job || jobs.length > 0; }, get job() { return job; },
    // (what is on its way counts already: `coming` keeps a second take from promising the same room twice)
    coming: (id) => (job && job.id === id ? job.n - job.landed : 0) + jobs.reduce((a, j) => a + (j.id === id ? j.n : 0), 0),
    get onWay() { return [...(job && job.n > job.landed ? [{ id: job.id, n: job.n - job.landed }] : []), ...jobs.map((j) => ({ id: j.id, n: j.n }))]; },
    send(o) { jobs.push({ spread: [0.3, 0.2, 0.3], secs: 0.35 * o.n + 0.3, ...o }); if (!job) next(); },
    // the bar just shown, as when a thing does not fit
    // (at the end of what is in it: `end`); while something is on its way in, the word waits for that to be over
    flash(text, { end = false } = {}) { if (job) { (jobs[jobs.length - 1] || job).then = text; return; } fill(); lit = null; bar.dirty = true; bar.show(true); const all = Object.values(shown).reduce((a, b) => a + b, 0), over = 44 + widthOf('of ' + A.inv.limit + ' lb', 10) + widthOf('100', 19) + 22; words.length = 0; wordAt = 0; speak(text, 1.3, end ? 30 + Math.min(1, all / A.inv.limit) * (bar.w - over - 16) : null); hold = 1.7; },
    // drawn once, all of it, where nobody sees (behind a loading picture), so that nothing is made ready in the middle of play: warm(true), a picture, warm(false)
    warm(on) { if (on) { A.warmed = ['wood', 'stone', 'berries'].map((id) => { const v = new ItemView(id, { order: 67 }); A.scene.add(v.group); v.update(0, 1); return v; }); fill(); bar.open = say.open = 1; bar.show(true); say.show(true); bar.update(0); say.update(0); } else { for (const v of A.warmed || []) { A.scene.remove(v.group); v.dispose(); } A.warmed = null; bar.open = say.open = 0; bar.show(false); say.show(false); bar.group.visible = say.group.visible = false; } sparks.visible = braid.visible = beads.visible = on; },
    layout(w, top) { const n = Math.min(620, w - 24); if (n !== bar.w) bar.size(n, W.h); bar.group.position.set(0, A.H / 2 - top - W.h / 2 - 8, 0); bar.group.rotation.x = -0.12; bar.group.scale.setScalar(1); say.group.scale.setScalar(1); },
    update(dt, camera) {
      if (job) {
        job.t += dt; const n = job.units, step = job.secs / n, u = Math.min(1, Math.max(0, (job.t - 0.25) / job.secs));
        // where the piece's end is on the screen, taken into the world a little before the eyes
        bar.group.updateMatrixWorld(true); bar.group.localToWorld(bar.spot(tip[0], tip[1], 0, V)); V.project(A.hudCam); V.z = 0.5; V.unproject(camera).sub(camera.position).normalize().multiplyScalar(1.5).add(camera.position); U.uEnd.value.copy(V); U.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion);
        job.from(u, U.uFrom.value); U.uT.value = job.t; const inK = Math.min(1, Math.max(0, (job.t - 0.2) * 5)), end = 0.25 + job.secs + FLY * 0.75, outK = Math.max(0, 1 - Math.max(0, job.t - end) / 0.45); U.uK.value = inK * outK * 0.75; braid.visible = U.uK.value > 0.01; job.onRun?.(u);
        for (; job.up < n && job.t > 0.15 + job.up * step; job.up++) job.onLift?.(job.up, n);
        if (!job.bead) for (let i = 0; i < n; i++) { const t0 = 0.15 + i * step, t = (job.t - t0) / (FLY + 0.25); let f = job.flown[i]; if (t > 0 && t < 1 && !f) { f = job.flown[i] = new ItemView(job.id, { order: 67 }); job.from((i + 0.5) / n, Q); f.a = Q.clone(); f.dim = 2.1; A.scene.add(f.group); } if (!f || f.gone) continue; if (t >= 1) { A.scene.remove(f.group); f.dispose(); f.gone = true; continue; } const e = t * t * (3 - 2 * t); wayAt(f.a, U.uEnd.value, U.uRight.value, e, f.group.position); f.size = 1.35 * (job.size || 0.6) * Math.pow(1 - e, 0.7) + 0.05; f.turn += dt * 5; f.update(dt, Math.min(1, t * 6)); }
        // each one lands: into the store, and the piece grows to it
        while (job.lots < n && job.t > 0.25 + (job.lots + 0.75) * step + FLY) { job.lots++; const to = Math.round(job.lots * job.n / n); add(A.inv, job.id, to - job.landed); job.landed = to; A.changed(); }
        const want = job.base + job.landed * ITEMS[job.id].lb, was = shown[job.id]; shown[job.id] = was + (want - was) * (1 - Math.exp(-dt * 14)); if (want - shown[job.id] < 0.02) shown[job.id] = want; if (shown[job.id] !== was || job.t < 0.5) bar.dirty = true;
        // (the words come as the beam goes)
        if (job.lots >= n && !job.said && job.t > end) { job.said = true; words.length = 0; wordAt = 0; speak('+' + job.n + ' ' + (job.n === 1 && ONE[job.id] || ITEMS[job.id].name.toLowerCase()), 1.0 + 0.45); if (job.then) speak(job.then, 1.3); }
        if (job.said && outK <= 0) { sparks.visible = braid.visible = beads.visible = false; job.done?.(); lit = null; hold = job.then ? 2.9 : 1.6; bar.dirty = true; job = null; if (jobs.length) next(); }
      }
      if (wordAt > 0 && (wordAt -= dt) <= 0) { say.show(false); if (words.length) speak(...words.shift()); } if (!job && hold > 0 && (hold -= dt) <= 0) bar.show(false);
      say.alpha += ((wordAt > 0 ? 1 : 0) - say.alpha) * (1 - Math.exp(-dt * 9)); bar.localTip = tip; const half = Math.max(90, widthOf(word, 19) / 2 + 12), x = Math.max(-A.W / 2 + half, Math.min(A.W / 2 - half, (wordX ?? tip[0]) - bar.w / 2)); /* (the whole word on the screen, however long, on a narrow one too) */ say.group.position.set(x, bar.group.position.y - W.h / 2 - 30, 0);
      bar.update(dt); say.update(dt);
      // (switched off: everything lands just the same, unseen)
      if (!A.on.bar) { bar.group.visible = say.group.visible = braid.visible = sparks.visible = beads.visible = false; if (job) for (const f of job.flown) if (f && !f.gone) f.group.visible = false; }
    }, segsOf, dial: DIALS.beam, get shown() { return shown; } };
}
