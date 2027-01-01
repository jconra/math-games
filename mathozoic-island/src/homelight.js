// WHAT IS SEEN OF THE WAY HOME, IN LIGHT (home.js says when): the radio's living line, the crack in the wormhole, the words that fly into it, the ball of light that fills in what was
// sliced away, and the small parcel that comes back. Each is one mesh and one draw, moved by its shader; nothing is made while it plays. The colours are the lab's own machine's
// (labs/wormhole/charge.js: its blue, its white), so it reads as the same machine run small.
//   makeWave()    the line of static over the desk: W.set({ on, call, near })   call: 0 static .. 1 somebody is there (the line beats)
//   makeTear()    T.set({ open: 0..1, snap: 0..1, k }), T.at(point), it turns to whoever looks: T.face(camera)
//   makeWords(text, { size })   the message as strokes of light, letter by letter: M.lay(at, right, up), M.to(point), M.run(t) seconds, M.secs
//   makeFill(geometry, ball)    the rooms that are gone, drawn in light outside of the ball: F.set({ r: how far out the light has got, k })
//   makeFilm(ball)              the ball's own skin where one walks through it: S.set({ k, picture })
import * as THREE from 'three';
import { strokes, widthOf } from '../../labs/holo-ui/type.js?v=4';
import { HOME } from './rules_home.js?v=13';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const NOISE = `float h1( float n ) { return fract( sin( n * 91.345 ) * 47453.545 ); } float n1( float x ) { float i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f ); return mix( h1( i ), h1( i + 1.0 ), f ); }`;
const T = { value: 0 }; export const tick = (dt) => { T.value = (T.value + dt) % 1000; };

export function makeWave({ w = 1.5, h = 0.3 } = {}) {
  const u = { uT: T, uOn: { value: 0 }, uCall: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uOn, uCall; ${NOISE}
float wave( float x ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 4; i++ ) { s += a * ( n1( x * 26.0 * pow( 2.1, float( i ) ) + uT * ( 7.0 + 5.0 * float( i ) ) + float( i ) * 17.0 ) - 0.5 ); a *= 0.62; }
  float swell = 0.35 + 0.65 * n1( x * 3.0 - uT * 1.3 ), beat = exp( - pow( ( fract( x * 1.5 - uT * 0.75 ) - 0.5 ) * 7.0, 2.0 ) ) * sin( x * 90.0 - uT * 26.0 ); return mix( s * swell * 1.25, s * 0.14 + beat * 0.85, uCall ); }
void main() { float x = vU.x, ends = smoothstep( 0.0, 0.12, x ) * smoothstep( 1.0, 0.88, x ), y = ( vU.y - 0.5 ) * 2.0, v = wave( x ) * ends * uOn, px = fwidth( x ) + 1e-5, sl = ( wave( x + px ) * ends * uOn - v ) / px, d = abs( y - v ) / sqrt( 1.0 + sl * sl * 0.018 ), w = fwidth( vU.y ) * 2.0;
  float k = exp( - d * d / ( w * w * 1.6 + 0.0006 ) ) + 0.16 * exp( - d * 9.0 ); k *= ends * uOn; gl_FragColor = vec4( mix( vec3( 0.18, 0.55, 1.0 ), vec3( 0.75, 0.94, 1.0 ), min( 1.0, k ) ) * k * 1.15, 1.0 ); ${END} }` })); m.renderOrder = 19; m.name = 'radio line'; m.frustumCulled = false;
  return { mesh: m, set({ on, call }) { u.uOn.value = on; u.uCall.value = call; m.visible = on > 0.003; } };
}

// THE CRACK: a tear standing on end, its edges ragged and burning, and in it the wormhole's own rings going in. Never brighter than a lamp: the one great flash was the experiment's
export function makeTear() {
  const u = { uT: T, uOpen: { value: 0 }, uSnap: { value: 0 }, uTall: { value: HOME.crack.tear } }, S = 6, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, ...ADD, depthTest: true, vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; uniform float uT, uOpen, uSnap; ${NOISE}
void main() {
  // (its own measure: the tear is 1 high, from -0.5 to 0.5)
  float y = vP.y, a = max( 0.0, 1.0 - 4.0 * y * y ), rag = 0.72 + 0.7 * n1( y * 15.0 + uT * 2.3 ) + 0.3 * n1( y * 47.0 - uT * 9.0 ), w = 0.2 * uOpen * pow( a, 0.8 ) * rag, lean = 0.05 * ( n1( y * 5.0 + 3.0 ) - 0.5 ) * uOpen;
  float d = abs( vP.x - lean ) - w, up = max( 0.0, abs( y ) - 0.5 * uOpen ), e = sqrt( max( d, 0.0 ) * max( d, 0.0 ) + up * up );
  // inside: rings going in, dark blue between them and white far down
  vec2 q = vec2( ( vP.x - lean ) * 1.8, y ); float r = length( q ), ring = pow( 0.5 + 0.5 * sin( 34.0 * pow( r + 0.02, 0.6 ) + uT * 9.0 ), 3.0 ), in_ = smoothstep( 0.012, - 0.012, d ) * step( abs( y ), 0.5 * uOpen );
  vec3 c = in_ * ( vec3( 0.05, 0.16, 0.4 ) + vec3( 0.25, 0.7, 1.5 ) * ring + vec3( 1.7, 2.0, 2.2 ) * exp( - r * 9.0 ) );
  float edge = exp( - pow( d * 60.0, 2.0 ) ) * step( abs( y ), 0.5 * uOpen + 0.01 ), halo = exp( - e * 7.0 ) * 0.34 + exp( - e * 2.6 ) * 0.07; c += uOpen * ( vec3( 1.5, 2.1, 2.6 ) * edge + vec3( 0.3, 0.62, 1.25 ) * halo );
  // hairs of light that run off it
  float an = atan( vP.y, vP.x ), hair = pow( n1( an * 9.0 + floor( uT * 12.0 ) * 3.7 ), 9.0 ) * exp( - e * 5.0 ); c += uOpen * vec3( 0.6, 1.0, 1.7 ) * hair;
  // shut: one thin ring that runs out and is gone
  if ( uSnap > 0.0 && uSnap < 1.0 ) { float R = length( vP ), f = 1.0 - uSnap; c += vec3( 0.7, 1.1, 1.6 ) * exp( - pow( ( R - 2.6 * ( 1.0 - f * f ) ) * ( 9.0 + 14.0 * f ), 2.0 ) ) * f * f + vec3( 2.0, 2.3, 2.6 ) * exp( - R * R * 60.0 ) * max( 0.0, 1.0 - uSnap * 4.0 ); }
  c *= smoothstep( 3.0, 1.6, length( vP ) ); gl_FragColor = vec4( c, 1.0 ); ${END} }` })); m.renderOrder = 24; m.name = 'crack'; m.visible = false; m.frustumCulled = false; m.scale.setScalar(HOME.crack.tear * S);
  return { mesh: m, u, size(tall) { m.scale.setScalar(tall * S); }, set({ open = 0, snap = 0 }) { u.uOpen.value = open; u.uSnap.value = snap; m.visible = open > 0.002 || (snap > 0 && snap < 1); }, face(camera) { m.quaternion.copy(camera.quaternion); } };
}

// THE WORDS: each stroke of the holograms' own letters a thin four-sided bar of light. They stand in the air where they were written, then go, a letter after a letter, in an arc and into the crack
export function makeWords(text, { size = 0.1, secs = HOME.crack } = {}) {
  const P = [], C = [], N = [], I = [], unit = size / 6, W = widthOf(text, size), r = size * 0.042; let x = -W / 2, nr = 0; const V = (a, b, c) => { P.push(...a); C.push(...b); N.push(c); };
  for (const ch of text) {
    if (ch === ' ') { x += 2.6 * unit; continue; } const S = strokes(ch) || strokes('?'), wide = Math.max(...S.flat().map((p) => p[0])) * unit, mid = [x + wide / 2, size / 2, 0];
    for (const s of S) for (let i = 1; i < s.length; i++) { const a = [x + s[i - 1][0] * unit, s[i - 1][1] * unit], b = [x + s[i][0] * unit, s[i][1] * unit], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ex = dx / l * r, ey = dy / l * r, nx = -dy / l * r, ny = dx / l * r, o = P.length / 3;
      for (const [q, k] of [[a, -1], [b, 1]]) for (const [m, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) V([q[0] + ex * k + nx * m, q[1] + ey * k + ny * m, z * r], mid, nr); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; I.push(o + k, o + j, o + 4 + k, o + j, o + 4 + j, o + 4 + k); } I.push(o, o + 2, o + 1, o, o + 3, o + 2, o + 4, o + 5, o + 6, o + 4, o + 6, o + 7); }
    x += wide + 1.75 * unit; nr++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aNr', new THREE.Float32BufferAttribute(N, 1)); g.setIndex(I);
  const u = { uT: T, uRun: { value: -1 }, uCome: { value: 0 }, uTo: { value: new THREE.Vector3() }, uGap: { value: secs.letter }, uFly: { value: secs.flies } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, ...ADD, depthTest: false, vertexShader: `attribute vec3 aMid; attribute float aNr; uniform float uRun, uGap, uFly, uCome, uT; uniform vec3 uTo; varying float vK; varying float vIn;
void main() { float s = clamp( ( uRun - aNr * uGap ) / uFly, 0.0, 1.0 ), e = s * s * ( 1.6 - 0.6 * s ), come = clamp( uCome * 1.6 - aNr * 0.05, 0.0, 1.0 ); vIn = come;
  vec3 local = position - aMid; float a = e * 5.0, c = cos( a ), z = sin( a ); local = vec3( local.x * c + local.z * z, local.y, - local.x * z + local.z * c ) * ( 1.0 - 0.9 * e ) * mix( 0.6, 1.0, come );
  // (up over the desk first, then into it)
  vec3 up = mix( aMid, uTo, 0.35 ) + vec3( 0.0, 0.42, 0.0 ), at = mix( mix( aMid, up, e ), mix( up, uTo, e ), e ); at.y += ( 1.0 - e ) * 0.006 * sin( uT * 2.2 + aNr * 0.8 );
  vK = smoothstep( 1.0, 0.93, s ) * come * ( 1.0 + 1.4 * e ); gl_Position = projectionMatrix * modelViewMatrix * vec4( at + local, 1.0 ); }`,
    fragmentShader: `varying float vK; varying float vIn; void main() { gl_FragColor = vec4( vec3( 0.62, 0.95, 1.25 ) * vK, 1.0 ); ${END} }` })); m.renderOrder = 26; m.frustumCulled = false; m.name = 'message';
  const inv = new THREE.Matrix4(); return { mesh: m, letters: nr, secs: (nr - 1) * secs.letter + secs.flies, wide: W, come(k) { u.uCome.value = k; }, run(t) { u.uRun.value = t; }, to(p) { m.updateWorldMatrix(true, false); u.uTo.value.copy(p).applyMatrix4(inv.copy(m.matrixWorld).invert()); }, dispose() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}

// WHAT WAS SLICED AWAY, FILLED IN WITH LIGHT: the lab's own walls as they were (its plain shapes, labs/wormhole/walk.js), only outside of the ball: every corner a line, the sheets a breath of blue.
// ball: { x, y, z, r } in the plan. r: how far out from the gap the light has got (it grows out of the machine)
export function makeFill(shapes, ball) {
  const pos = [], bary = []; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = (p) => `${Math.round(p.x * 50)},${Math.round(p.y * 50)},${Math.round(p.z * 50)}`, edges = new Map(), tris = [];
  for (const g of shapes) { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { const [A, B, C] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); a.fromBufferAttribute(p, A); b.fromBufferAttribute(p, B); c.fromBufferAttribute(p, C); const far = (q) => Math.hypot(q.x - ball.x, q.y - ball.y, q.z - ball.z) > ball.r; if (!far(a) && !far(b) && !far(c)) continue; if (b.clone().sub(a).cross(c.clone().sub(a)).length() < 0.02) continue; tris.push([a.clone(), b.clone(), c.clone()]); } }
  // (a line only where two sheets meet at an angle, not across a flat one)
  const nrm = tris.map(([p, q, r]) => q.clone().sub(p).cross(r.clone().sub(p)).normalize()), eOf = (p, q) => { const k = key(p), l = key(q); return k < l ? k + '|' + l : l + '|' + k; }; tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { const e = eOf(t[k], t[(k + 1) % 3]), was = edges.get(e); if (was) was.push(i); else edges.set(e, [i]); } });
  tris.forEach((t, i) => { const show = [0, 1, 2].map((k) => { const L = edges.get(eOf(t[k], t[(k + 1) % 3])); return L.length === 1 || L.some((j) => j !== i && Math.abs(nrm[j].dot(nrm[i])) < 0.97); }); for (let k = 0; k < 3; k++) { pos.push(t[k].x, t[k].y, t[k].z); const w = [0, 0, 0]; w[k] = 1; for (let e = 0; e < 3; e++) if (!show[(e + 1) % 3]) w[e] = 1; bary.push(...w); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bary, 3));
  const u = { uT: T, uR: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Vector4(ball.x, ball.y, ball.z, ball.r) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: 'attribute vec3 aB; varying vec3 vB, vP; void main() { vB = aB; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 vB, vP; uniform float uT, uR, uK; uniform vec4 uC; void main() { float d = distance( vP, uC.xyz ); if ( d < uC.w || d > uR ) discard; vec3 w = vB / max( fwidth( vB ), vec3( 1e-5 ) ); float e = min( min( w.x, w.y ), w.z ), line = 1.0 - smoothstep( 0.4, 1.7, e ), front = exp( - ( uR - d ) * 1.6 ) * step( uR, 39.0 ), scan = 0.5 + 0.5 * sin( vP.y * 24.0 - uT * 2.0 ), near = exp( - ( d - uC.w ) * 0.16 );
  float k = ( line * 0.62 + 0.028 + 0.018 * scan ) * mix( 0.45, 1.0, near ) + front * ( 0.25 + line ); gl_FragColor = vec4( mix( vec3( 0.16, 0.5, 1.0 ), vec3( 0.6, 0.88, 1.0 ), min( 1.0, line + front ) ) * k * uK, 1.0 ); ${END} }` })); m.renderOrder = 14; m.frustumCulled = false; m.visible = false; m.name = 'what is gone';
  return { mesh: m, triangles: tris.length, set({ r, k }) { u.uR.value = r; u.uK.value = k; m.visible = k > 0.003 && r > ball.r; }, dispose() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}

// THE SKIN OF THE BALL, the place one walks through: a piece of the ball's own surface across the room it cuts, rings running over it from its middle, and through it, once there is one, a picture
// of the other side. ball: as above; box: { x: [a, b], y: [a, b], north: true } the piece of it that is drawn, the plan's metres
export function makeFilm(ball, { x, y, side = -1 }, inside = false) {
  const NX = 40, NY = 16, P = [], U = [], I = [], z = (X, Y) => ball.z + side * Math.sqrt(Math.max(0, ball.r ** 2 - (X - ball.x) ** 2 - (Y - ball.y) ** 2)); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const X = x[0] + (x[1] - x[0]) * i / NX, Y = y[0] + (y[1] - y[0]) * j / NY; P.push(X, Y, z(X, Y)); U.push(i / NX, j / NY); if (i < NX && j < NY) { const o = j * (NX + 1) + i; I.push(o, o + 1, o + NX + 1, o + 1, o + NX + 2, o + NX + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const u = { uT: T, uK: { value: 0 }, uPic: { value: 0 }, uMap: { value: null }, uWide: { value: new THREE.Vector2(x[1] - x[0], y[1] - y[0]) }, uFlip: { value: inside ? -1 : 1 }, uPush: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: 'varying vec2 vU; varying vec3 vN, vE; void main() { vU = uv; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = - e.xyz; gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec2 vU; varying vec3 vN, vE; uniform float uT, uK, uPic, uFlip, uPush; uniform vec2 uWide; uniform sampler2D uMap; ${NOISE}
void main() { vec2 p = ( vU - vec2( 0.5, 0.42 ) ) * uWide; float r = length( p ), run = sin( r * 9.0 - uT * 3.4 ), ring = pow( 0.5 + 0.5 * run, 6.0 ) * exp( - r * 0.42 ), rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.0 ); vec2 edge = min( vU, 1.0 - vU ) * uWide; float border = exp( - min( edge.x, edge.y ) * 14.0 );
  vec2 q = vec2( 0.5 + ( vU.x - 0.5 ) * uFlip, vU.y ) + normalize( p + 1e-4 ) * run * 0.012 * exp( - r * 0.4 ); vec3 pic = texture2D( uMap, clamp( q, 0.0, 1.0 ) ).rgb; float haze = 0.07 + 0.09 * n1( p.x * 1.7 + uT * 0.5 ) * n1( p.y * 2.3 - uT * 0.4 );
  vec3 light = vec3( 0.18, 0.5, 1.0 ) * ( haze + 0.5 * ring + 0.5 * rim ) + vec3( 0.7, 1.0, 1.35 ) * ( 0.32 * ring * ring + 0.9 * border ) + vec3( 0.9, 1.1, 1.25 ) * uPush; float a = mix( 0.3, 0.96, uPic ); gl_FragColor = vec4( light, 1.0 ); ${END} gl_FragColor.rgb = mix( gl_FragColor.rgb, pic * 0.96 + gl_FragColor.rgb * 0.32, uPic ); gl_FragColor = vec4( gl_FragColor.rgb, a ) * uK; }` })); m.renderOrder = 16; m.frustumCulled = false; m.visible = false; m.name = 'the way';
  return { mesh: m, zAt: z, set({ k, picture = null, push = 0 }) { u.uK.value = k; u.uPush.value = push; if (picture) u.uMap.value = picture; u.uPic.value = u.uMap.value ? 1 : 0; m.visible = k > 0.003; }, dispose() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}

// THE PARCEL: what comes back out of the crack: a small box of light with a ribbon, turning; it swells as it comes near
export function makeParcel() {
  const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 0.8, 1)), pts = [...g.attributes.position.array, 0, -0.4, 0.5, 0, 0.4, 0.5, 0, 0.4, 0.5, 0, 0.4, -0.5, 0, 0.4, -0.5, 0, -0.4, -0.5, 0.5, -0.4, 0, 0.5, 0.4, 0, 0.5, 0.4, 0, -0.5, 0.4, 0, -0.5, 0.4, 0, -0.5, -0.4, 0, 0, 0.4, 0, 0.25, 0.68, 0, 0.25, 0.68, 0, 0.34, 0.46, 0, 0.34, 0.46, 0, 0, 0.4, 0, 0, 0.4, 0, -0.25, 0.68, 0, -0.25, 0.68, 0, -0.34, 0.46, 0, -0.34, 0.46, 0, 0, 0.4, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const group = new THREE.Group(), line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfe9ff, ...ADD, toneMapped: false })), body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), new THREE.MeshBasicMaterial({ color: 0x2a7fd0, opacity: 0.16, ...ADD, toneMapped: false })), dot = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({ ...ADD, vertexShader: 'varying vec2 vU; void main() { vU = uv - 0.5; vec4 e = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); float s = length( modelMatrix[0].xyz ); e.xy += position.xy * s; gl_Position = projectionMatrix * e; }', uniforms: { uK: { value: 0.22 } }, fragmentShader: `varying vec2 vU; uniform float uK; void main() { float r = length( vU ) * 2.0; gl_FragColor = vec4( vec3( 0.3, 0.6, 1.0 ) * exp( - r * r * 7.0 ) * uK * smoothstep( 1.0, 0.7, r ), 1.0 ); ${END} }` }));
  group.add(body, line, dot); group.visible = false; for (const o of group.children) { o.renderOrder = 27; o.frustumCulled = false; } return { group };
}

// A LIGHT OVER SOMETHING FAR OFF: a thin shaft that stands up from it into the sky, faint near to, so that a child can walk toward it over the treetops
export function makeBeacon() {
  const u = { uT: T, uK: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: u, ...ADD, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec2 vU; uniform float uT, uK; void main() { float x = abs( vU.x - 0.5 ) * 2.0, k = ( exp( - x * x * 26.0 ) + 0.3 * exp( - x * x * 5.0 ) ) * smoothstep( 1.0, 0.25, vU.y ) * smoothstep( 0.0, 0.04, vU.y ) * ( 0.8 + 0.2 * sin( vU.y * 60.0 - uT * 5.0 ) ); gl_FragColor = vec4( vec3( 0.12, 0.62, 1.3 ) * k * uK, 1.0 ); ${END} gl_FragColor.a = min( 0.85, k * uK * 0.9 ); }` })); m.renderOrder = 13; m.frustumCulled = false; m.visible = false; let want = 0, tall = 20;
  return { mesh: m, get on() { return want > 0; }, at(x, y, z, h) { m.position.set(x, y + h * 0.5, z); tall = h * 0.5 + 60; }, show(on) { want = on ? 1 : 0; }, step(dt, camera) { u.uK.value += (want - u.uK.value) * (1 - Math.exp(-dt * 2)); m.visible = u.uK.value > 0.01; if (!m.visible) return; const d = Math.hypot(camera.position.x - m.position.x, camera.position.z - m.position.z); m.scale.set(Math.max(2.4, d * 0.05), tall, 1); m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z); } };
}

// THE BALL OF LIGHT as it grows out of the gap and over you: its skin alone, thin, with the wormhole's rings running over it; seen from within once it is past you
export function makeShell() {
  const u = { uT: T, uK: { value: 0 } }, m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ uniforms: u, ...ADD, vertexShader: 'varying vec3 vN, vE, vP; void main() { vP = position; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = - e.xyz; gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec3 vN, vE, vP; uniform float uT, uK; void main() { float rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.2 ), ring = pow( 0.5 + 0.5 * sin( vP.y * 46.0 - uT * 9.0 ), 8.0 ), mer = pow( 0.5 + 0.5 * cos( atan( vP.x, vP.z ) * 18.0 ), 40.0 ); vec3 c = vec3( 0.16, 0.46, 1.0 ) * ( 0.1 + rim * 0.9 ) + vec3( 0.5, 0.85, 1.2 ) * ( 0.22 * ring + 0.16 * mer ) * ( 0.4 + rim ); gl_FragColor = vec4( c * uK * smoothstep( 0.15, 1.2, length( vE ) ), 1.0 ); ${END} }` })); m.renderOrder = 15; m.frustumCulled = false; m.visible = false; m.name = 'the ball of light';
  return { mesh: m, set({ r, k }) { m.scale.setScalar(Math.max(0.01, r)); u.uK.value = k; m.visible = k > 0.003; } };
}
