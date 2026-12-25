// THE CONFERENCE ROOM'S PROJECTOR: the picture on the big screen, and its light seen in the air on the way there. The thing itself, on the ceiling,
// is an ordinary part (rooms/conf.js confProjector); here is only its light. The air shows the picture's own colours, blurred: each spot of the
// beam is lit by the dot of the picture it is on the way to, so the light falls apart in shafts from the lens, as sun does through leaves, and
// changes as the picture does. Counted a pixel at a time, along the line of sight through the beam only, so there is nothing to build again when
// the picture changes. Its dial is labProjector (dials.js): how many places along that line are looked at, and whether dust is seen drifting in it.
//   const B = makeProjector()                B.group: hang it on the lab's root (everything is in the plan's metres)
//   B.show(texture, { rect, secs })          another picture: laid over the last in so many seconds. rect: its part of a sheet (the kit's own screens)
//   B.power(on), B.light(k), B.fine(step), B.step(dt)
//   B.hit(ray)                               where a line in the plan ({ o, d }) meets the picture: [across, down], shares of it from its top left, or null
import * as THREE from 'three';
import { STAND, STAND_GLSL } from './stand.js?v=1';

// where the lens is, and the picture (rooms/conf.js: the big screen's own picture, a finger before it)
export const LENS = [0, 2.5, -18.3], PICTURE = { x: [-1.48, 1.48], y: [0.91, 2.39], z: -19.674 };
export const STEPS = [3, 8, 14], MOTES = 150;
const VS = `varying vec3 vP; varying vec2 vUv;\n${STAND_GLSL}\nvoid main() { vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
const SHOWN = `uniform sampler2D uA; uniform sampler2D uB; uniform vec4 uRa; uniform vec4 uRb; uniform float uMix; uniform float uLight; uniform float uTime;
vec3 shown( vec2 q, float lod ) { return mix( textureLod( uA, uRa.xy + q * uRa.zw, lod ).rgb, textureLod( uB, uRb.xy + q * uRb.zw, lod ).rgb, uMix ); }`;
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const v3 = (a) => `vec3( ${a.map((v) => v.toFixed(4)).join(', ')} )`, D = LENS[2] - PICTURE.z, X = PICTURE.x.map((v) => v - LENS[0]), Y = PICTURE.y.map((v) => v - LENS[1]);
const beamGlsl = (n) => `varying vec3 vP;\n${STAND_GLSL}\n${SHOWN}
void main() {
  vec3 L = ${v3(LENS)}, o = cutEye, d = normalize( vP - o ); o -= L;
  // (how far along the beam a point is, s: 0 at the lens, 1 at the picture; inside, each of these is above nought, and each is a straight line along the sight)
  float s0 = - o.z / ${D.toFixed(4)}, s1 = - d.z / ${D.toFixed(4)}, t0 = 0.0, t1 = 1e3; vec2 f[ 6 ];
  f[ 0 ] = vec2( o.x - s0 * ${X[0].toFixed(4)}, d.x - s1 * ${X[0].toFixed(4)} ); f[ 1 ] = vec2( s0 * ${X[1].toFixed(4)} - o.x, s1 * ${X[1].toFixed(4)} - d.x );
  f[ 2 ] = vec2( o.y - s0 * ( ${Y[0].toFixed(4)} ), d.y - s1 * ( ${Y[0].toFixed(4)} ) ); f[ 3 ] = vec2( s0 * ( ${Y[1].toFixed(4)} ) - o.y, s1 * ( ${Y[1].toFixed(4)} ) - d.y );
  f[ 4 ] = vec2( s0 - 0.015, s1 ); f[ 5 ] = vec2( 0.998 - s0, - s1 );
  for ( int i = 0; i < 6; i ++ ) { if ( abs( f[ i ].y ) < 1e-6 ) { if ( f[ i ].x < 0.0 ) discard; continue; } float t = - f[ i ].x / f[ i ].y; if ( f[ i ].y > 0.0 ) t0 = max( t0, t ); else t1 = min( t1, t ); }
  if ( t1 <= t0 ) discard;
  float dt = ( t1 - t0 ) / ${n.toFixed(1)}, at = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ); vec3 sum = vec3( 0.0 );
  for ( int i = 0; i < ${n}; i ++ ) {
    vec3 p = o + d * ( t0 + ( float( i ) + at ) * dt ); float s = max( 0.015, - p.z / ${D.toFixed(4)} );
    vec2 q = ( p.xy / s - vec2( ${X[0].toFixed(4)}, ${Y[0].toFixed(4)} ) ) / vec2( ${(X[1] - X[0]).toFixed(4)}, ${(Y[1] - Y[0]).toFixed(4)} ), e = smoothstep( vec2( 0.0 ), vec2( 0.05 ), q ) * smoothstep( vec2( 0.0 ), vec2( 0.05 ), 1.0 - q );
    // (the air is not even: slow drifts of finer and thicker dust)
    float dust = 0.72 + 0.2 * sin( p.x * 3.1 + p.y * 4.7 + uTime * 0.21 + 1.7 * sin( p.z * 2.3 - uTime * 0.13 ) ) + 0.14 * sin( p.y * 9.1 - p.z * 6.3 + uTime * 0.17 );
    vec3 c = shown( clamp( q, 0.02, 0.98 ), 4.0 ); sum += c * ( 0.35 + 0.65 * dot( c, vec3( 0.3, 0.5, 0.2 ) ) * 2.0 ) * e.x * e.y * dust / ( s * s * 0.9 + 0.1 );
  }
  // (light coming toward the eye is seen more than light going away from it)
  float to = max( 0.0, - dot( d, normalize( o + d * ( t0 + t1 ) * 0.5 ) ) );
  gl_FragColor = vec4( sum * dt * uLight * uAir * ( 0.75 + 1.6 * to * to ) * uGain + ( at - 0.5 ) / 400.0, 1.0 );
  ${OUT}
}`;
export function makeProjector() {
  const blank = new THREE.DataTexture(new Uint8Array([20, 60, 90, 255]), 1, 1); blank.needsUpdate = true; const V4 = () => new THREE.Vector4(0, 0, 1, 1);
  const U = { uA: { value: blank }, uB: { value: blank }, uRa: { value: V4() }, uRb: { value: V4() }, uMix: { value: 0 }, uLight: { value: 1 }, uTime: { value: 0 }, uAir: { value: 0.2 }, uPx: { value: 1 }, ...STAND };
  const group = new THREE.Group(); group.name = 'projector'; const { x, y, z } = PICTURE;
  const own = (o) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, ...o });
  // the picture on the sheet: brightest in the middle, as a lens throws it
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x[1] - x[0], y[1] - y[0]).translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z), own({ fragmentShader: `varying vec2 vUv;\n${STAND_GLSL}\n${SHOWN}\nvoid main() { vec2 e = vUv - 0.5; vec4 a = texture2D( uA, uRa.xy + vUv * uRa.zw ), b = texture2D( uB, uRb.xy + vUv * uRb.zw ); gl_FragColor = vec4( mix( a.rgb, b.rgb, uMix ) * uLight * ( 1.42 - 0.5 * dot( e, e ) ) * uGain, 1.0 );\n${OUT}\n}` })); sheet.name = 'picture';
  // the beam's own shape, its far side: one layer a pixel, wherever the eye is
  const P = [LENS, [x[0], y[0], z], [x[1], y[0], z], [x[1], y[1], z], [x[0], y[1], z]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flat()), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(10), 2)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 4, 3, 1, 3, 2]);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, kinds = STEPS.map((n) => own({ ...add, side: THREE.BackSide, fragmentShader: beamGlsl(n).replace('uniform float uTime;', 'uniform float uTime; uniform float uAir;') })), beam = new THREE.Mesh(g, kinds[1]); beam.frustumCulled = false; beam.renderOrder = 20; beam.name = 'beam';
  // dust in it: each speck somewhere along the light, drifting, lit by its own dot of the picture
  const M = new Float32Array(MOTES * 3), rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }; for (let i = 0; i < MOTES; i++) { M[i * 3] = rnd(i, 1); M[i * 3 + 1] = rnd(i, 2); M[i * 3 + 2] = Math.cbrt(0.004 + 0.996 * rnd(i, 3)); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(M, 3));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ ...add, uniforms: U, vertexShader: `varying vec3 vC; uniform float uPx;\n${STAND_GLSL}\n${SHOWN}
void main() { float n = position.x * 57.0 + position.y * 23.0, s = position.z; vec2 q = fract( position.xy + vec2( sin( uTime * 0.05 + n ) * 0.06, uTime * ( 0.004 + 0.006 * fract( n ) ) + 0.05 * sin( uTime * 0.07 + n * 2.0 ) ) );
  vec3 p = ${v3(LENS)} + vec3( s * mix( ${X[0].toFixed(4)}, ${X[1].toFixed(4)}, q.x ), s * mix( ${Y[0].toFixed(4)}, ${Y[1].toFixed(4)}, q.y ), - s * ${D.toFixed(4)} ); vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v;
  float near = uPx * projectionMatrix[ 1 ][ 1 ] / max( 0.2, - v.z ); gl_PointSize = clamp( near * 0.006, 1.5, 7.0 ); vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.12 ), q ) * smoothstep( vec2( 0.0 ), vec2( 0.12 ), 1.0 - q );
  vC = shown( q, 3.0 ) * uLight * uGain * e.x * e.y * ( 0.5 + 0.5 * sin( uTime * ( 0.4 + fract( n * 3.0 ) ) + n * 5.0 ) ) * 0.55 / ( s * s * 0.8 + 0.2 ); }`,
    fragmentShader: `varying vec3 vC; void main() { float r = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( vC * smoothstep( 0.5, 0.1, r ), 1.0 );\n${OUT}\n}` })); motes.frustumCulled = false; motes.renderOrder = 21; motes.name = 'motes';
  motes.onBeforeRender = (r) => { U.uPx.value = r.getDrawingBufferSize(size).y * 0.5; }; const size = new THREE.Vector2();
  group.add(sheet, beam, motes); let fade = 0, on = true, step = 1;
  const seen = () => { group.visible = on; beam.material = kinds[Math.min(step, kinds.length - 1)]; motes.visible = step > 1; };
  const B = {
    group, sheet, beam, motes, uniforms: U, get mixing() { return fade > 0; },
    show(texture, { rect = null, secs = 0 } = {}) {
      if (U.uMix.value > 0.5 || !secs) { U.uA.value = U.uB.value; U.uRa.value.copy(U.uRb.value); } const R = U.uRb.value; U.uB.value = texture; if (rect) R.set(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]); else R.set(0, 0, 1, 1);
      if (secs) { U.uMix.value = 0; fade = 1 / secs; } else { U.uA.value = texture; U.uRa.value.copy(R); U.uMix.value = 1; fade = 0; }
    },
    power(v) { on = v; seen(); }, light(k) { U.uLight.value = k; }, fine(v) { step = v; seen(); },
    // (real: the seconds that have really gone by, where the page holds dt down after a long frame: a melt keeps to the clock, the dust doesn't jump)
    step(dt, real = dt) { U.uTime.value += dt; if (fade) { U.uMix.value = Math.min(1, U.uMix.value + real * fade); if (U.uMix.value >= 1) fade = 0; } },
    hit({ o, d }) { if (Math.abs(d[2]) < 1e-6) return null; const t = (z - o[2]) / d[2]; if (t <= 0) return null; const a = (o[0] + d[0] * t - x[0]) / (x[1] - x[0]), b = 1 - (o[1] + d[1] * t - y[0]) / (y[1] - y[0]); return a >= 0 && a <= 1 && b >= 0 && b <= 1 ? [a, b] : null; },
    dispose() { for (const m of [sheet, beam, motes]) m.geometry.dispose(); for (const m of [sheet.material, motes.material, ...kinds]) m.dispose(); },
  };
  seen(); return B;
}
