// THE MACHINE CHARGES: what is seen of it in the seconds before the flash, from the control room's window and anywhere else before the
// experiment. The light climbs from coil to coil toward the gap, from the floor up and from the ceiling down; pulses run in along the copper
// bars from the capacitors; lamps come on up the four posts, one after another; the bead in the gap swells; and all of it throws its light round the
// machine room and in at the window, while the rooms' own lamps sink a little. The countdown clock runs, and the screens say so.
//   told how many seconds it still is to the flash (lab.charge(5), lab.js; null: held), it does the rest. Costs one uniform and a comparison a
//   pixel while it rests; its dial is labCharge (dials.js). After the experiment there is no power and none of it.
// Plain numbers and shader text above the line, so the tests read them; three.js is handed to makeCharge.
import { PLAN } from './plan.js?v=5';
import { SCREENS } from './words.js?v=5';

// secs: how long it charges; spin: the clock runs down from what it was held at to the last of them in this long; ease: how quickly the light
// follows (a charge broken off sinks away); dim: what is left of the rooms' own lamps at its end (never under a half: cut.js takes that for the power being out)
export const CHARGE = { secs: 5, spin: 1.6, ease: 0.22, dim: 0.62 };
// THE LAST THREE ARE SAID ALOUD, over the speaker (the Sound Lab's DINO — LEAD OPENING IN: "Opening in three, two, one."): how long the line is, and when in it
// each number begins. It ends as the flash comes, and every clock that shows the numbers shows them at those moments, not at its own even seconds
export const COUNT = { secs: 3.81, at: { 3: 0.7, 2: 2.02, 1: 3.5 } }, saidAt = (n) => COUNT.secs - COUNT.at[n];
const lastOf = (t) => { if (t <= 1e-6) return 0; for (const n of [1, 2, 3]) if (t <= saidAt(n) + 1e-6) return n; return t <= (CHARGE.secs + saidAt(3)) / 2 ? 4 : 5; };
// how much of it is done, 0 to 1, t seconds before the flash
export const doneAt = (t) => (t == null ? 0 : Math.max(0, Math.min(1, 1 - t / CHARGE.secs)));
const HELD = SCREENS.math.clock, SECS = HELD.split(':').reduce((a, b) => a * 60 + +b, 0), two = (n) => String(n).padStart(2, '0');
// what the clock says t seconds before the flash: held (null), run down quickly to the last seconds (from: what t was when it was let go), then each of them as it is said
export function readAt(t, from = CHARGE.secs + CHARGE.spin) {
  if (t == null) return HELD; let s = lastOf(t); if (t > CHARGE.secs) { const k = Math.max(0, Math.min(1, (from - t) / Math.max(1e-3, from - CHARGE.secs))); s = Math.round(CHARGE.secs + (SECS - CHARGE.secs) * (1 - k) ** 2.2); }
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(two).join(':');
}
// the light it gives, by how much is done: little for a long time, then more and more
export const lightAt = (k) => 0.1 * Math.min(1, k * 6) + 0.25 * k + 0.65 * k ** 3;
// when each thing begins to light, as a share of the charge. Coils are counted from the far end of their stack to the gap, lamps from the floor up
export const WHEN = { bars: 0.0, coil: (i) => 0.05 + i * 0.09, ring: 0.6, arc: 0.68, lamp: (i) => 0.06 + i * 0.1 };
export const COILS = 6, LAMPS = 9;

// ITS LIGHT ON THINGS: from the gap in the machine's middle; past the coils over and under it, which keep it off what stands close below; and
// through the control room's window as far as a straight line goes. No other room has any
export const GAP = [0, 3.5, 0], POWER = 240;
const { x: [wx0, wx1], y: [wy0, wy1], z: wz } = PLAN.window, f3 = (v) => v.toFixed(3), step3 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// (the same sum as the shader's, for the tests: how much of it comes to a point, 0 to 1)
export function comesTo([x, y, z]) {
  if (z > wz) { if (Math.abs(x) > 2 || z > 10) return 0; const t = (z - wz) / z, a = x * (1 - t), b = y + (GAP[1] - y) * t; return step3(wx0 + 0.24, wx0 + 0.4, a) * (1 - step3(wx1 - 0.4, wx1 - 0.24, a)) * step3(wy0 + 0.04, wy0 + 0.16, b) * (1 - step3(wy1 - 0.16, wy1 - 0.04, b)); }
  if (Math.abs(x) > 6 || z < -6) return 0; const h = Math.abs(y - GAP[1]); return 1 - step3(1.1, 1.5, h) * (1 - step3(0.75, 1.15, Math.hypot(x, z) / (h + 0.01)));
}
export const CHARGE_GLSL = `uniform vec3 uCharge;
const vec3 CHARGEBLUE = vec3( 0.46, 0.70, 1.0 );
// x: what falls on a surface at p that faces n; y: what shines back off it to an eye toward v
vec2 chargeOn( vec3 p, vec3 n, vec3 v ) {
  vec2 e = vec2( 0.0 ); if ( uCharge.x <= 0.0 || uCharge.y < 0.5 || p.z < -6.0 || p.z > 10.0 || abs( p.x ) > ( p.z > ${f3(wz)} ? 2.0 : 6.0 ) ) return e;
  vec3 to = vec3( ${GAP.map(f3).join(', ')} ) - p; float d2 = dot( to, to ), s = 1.0, soft = 0.12; to /= sqrt( d2 ) + 1e-4;
  if ( p.z > ${f3(wz)} ) { float t = ( p.z - ${f3(wz)} ) / p.z, a = p.x * ( 1.0 - t ), b = mix( p.y, ${f3(GAP[1])}, t ); s = smoothstep( ${f3(wx0 + 0.24)}, ${f3(wx0 + 0.4)}, a ) * ( 1.0 - smoothstep( ${f3(wx1 - 0.4)}, ${f3(wx1 - 0.24)}, a ) ) * smoothstep( ${f3(wy0 + 0.04)}, ${f3(wy0 + 0.16)}, b ) * ( 1.0 - smoothstep( ${f3(wy1 - 0.16)}, ${f3(wy1 - 0.04)}, b ) ); soft = 0.05; e.x = uCharge.x * 0.16 * ( 1.0 - 0.18 * ( p.z - ${f3(wz)} ) ); }
  else { float h = abs( p.y - ${f3(GAP[1])} ); s = 1.0 - smoothstep( 1.1, 1.5, h ) * ( 1.0 - smoothstep( 0.75, 1.15, length( p.xz ) / ( h + 0.01 ) ) ); e.x = uCharge.x * 0.22; }
  float k = uCharge.x * ${f3(POWER)} * s / ( d2 + 3.0 ); e.x += k * ( soft + ( 1.0 - soft ) * max( 0.0, dot( n, to ) ) ); if ( uCharge.y > 1.5 ) { vec3 hv = to + v; e.y = k * pow( max( 0.0, dot( n, hv ) / max( length( hv ), 1e-3 ) ), 22.0 ); }
  return e;
}`;
// x: how much light it gives just now; y: its dial's step (0: it glows and lights nothing, 1: it lights what is near, 2: and glints on it); z: seconds, for the hum
export const LIT = { value: { x: 0, y: 1, z: 0 } };
export function chargeUniforms(sh) { sh.uniforms.uCharge = LIT; }
// in one of the lab's lit indoor materials (after daylight.js: vDayW is where the pixel is)
export function chargelight(sh) {
  chargeUniforms(sh);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${CHARGE_GLSL}`)
    .replace('#include <opaque_fragment>', '{ vec2 chE = chargeOn( vDayW, planDir( inverseTransformDirection( normal, viewMatrix ) ), normalize( cutEye - vDayW ) ) * vAO; outgoingLight += CHARGEBLUE * ( chE.x * BRDF_Lambert( material.diffuseColor ) + chE.y * 0.5 * material.specularColor ); }\n#include <opaque_fragment>');
}

// ── what glows: one mesh for all of it on the machine, one for the clock's strokes ──
// steady: seconds since something moved are not counted: it moves by the lab's own clock (lab.clock)
export function makeCharge({ THREE, held, face, screens = () => {} }) {
  const V = THREE.Vector3, P = [], N = [], C = [], A = [], I = [], BLUE = [0.5, 1.5, 3.4], WHITE = [2.6, 3.2, 4.2], AMBER = [3.2, 1.3, 0.12];
  // (a power of anything below nothing is no number at all, and one such pixel, at a coil's edge, blackened the whole picture where the lab's own
  // page spreads the bright parts: so every one of them is held at nothing first)
  // kinds: 0 glows all over; 1 a skin, bright at its rim; 2 the bead, swelling about the gap; 3 an arc, shaking; 4 a pulse running along
  const add = (g, colour, at, kind, phase = () => 0) => { const p = g.attributes.position, n = g.attributes.normal, o = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...colour); A.push(at, kind, phase(p.getX(i), p.getY(i), p.getZ(i))); } const x = g.index; for (let i = 0; i < (x ? x.count : p.count); i++) I.push(o + (x ? x.getX(i) : i)); g.dispose(); };
  const ring = (r, tube, y, seg = 56, sides = 6) => new THREE.TorusGeometry(r, tube, sides, seg).rotateX(Math.PI / 2).translate(0, y, 0);
  for (const s of [-1, 1]) {
    for (let k = 0; k < COILS; k++) { const y = GAP[1] + s * (1.2 + k * 0.33), r = 0.97 + k * 0.1, at = WHEN.coil(COILS - 1 - k); add(ring(r, 0.162, y, 48, 10), BLUE, at, 1, (x, q, z) => Math.atan2(z, x) * 3); add(ring(r + 0.1, 0.016, y + s * 0.165, 56, 5), WHITE, at, 0); }
    add(ring(2.05, 0.182, GAP[1] + s * 1.15, 64, 10), BLUE, WHEN.ring, 1, (x, q, z) => Math.atan2(z, x) * 4);
    for (const z of [-0.24, 0, 0.24]) { const y = s < 0 ? 1.62 : 5.38; for (const [w, h, d, dy, dz] of [[4.2, 0.008, 0.05, 0.094, 0], [4.2, 0.15, 0.008, 0, 0.034]]) add(new THREE.BoxGeometry(w, h, d, 20, 1, 1).translate(3.62, y + dy, z + dz), BLUE, WHEN.bars, 4, (x) => x * 5 + z * 4); }
  }
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.014 + 0.012 * (i === 0), 0.014 + 0.012 * (i === 0), 1.44, 6, 18, true).translate(0, GAP[1], 0), WHITE, WHEN.arc + i * 0.08, 3, () => i * 2.1);
  add(new THREE.SphereGeometry(0.2, 28, 18).translate(0, GAP[1], 0), WHITE, 0.02, 2); add(new THREE.SphereGeometry(0.4, 28, 18).translate(0, GAP[1], 0), BLUE, 0.3, 2);
  // (a lamp: a small bar of light on a post's outer face)
  for (let q = 0; q < 4; q++) for (let i = 0; i < LAMPS; i++) { const a = q / 4 * Math.PI * 2 + Math.PI / 4, g = new THREE.BoxGeometry(0.012, 0.09, 0.15).rotateY(-a), r = 2.05 + 0.128; add(g.translate(Math.cos(a) * r, 0.95 + i * 0.64, Math.sin(a) * r), AMBER, WHEN.lamp(i), 0); }
  const geo = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['aCharge', A, 3]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); geo.setIndex(I);
  const u = { uDone: { value: 0 }, uT: { value: 0 }, uBead: { value: 1 } }, mat = held(Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), {
    onBeforeCompile(sh) {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aCharge; uniform float uDone; uniform float uT; uniform float uBead; varying float vOn; varying float vRim; varying float vKind;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vKind = aCharge.y; float on = smoothstep( aCharge.x, aCharge.x + 0.07, uDone ); vOn = on * ( 0.55 + 0.75 * uDone * uDone );
  if ( vKind > 0.5 && vKind < 1.5 ) vOn *= 0.8 + 0.2 * sin( uT * 11.0 + aCharge.z );
  if ( vKind > 1.5 && vKind < 2.5 ) { float g = 0.5 + 1.5 * uDone * uDone + 0.05 * sin( uT * 31.0 ) * uDone; g *= uBead; transformed = vec3( 0.0, ${f3(GAP[1])}, 0.0 ) + ( transformed - vec3( 0.0, ${f3(GAP[1])}, 0.0 ) ) * g; vOn = on * ( 0.35 + 0.9 * uDone ); }
  if ( vKind > 2.5 && vKind < 3.5 ) { float y = transformed.y - ${f3(GAP[1])}, w = on * 0.12 * ( 1.0 - y * y / 0.52 ); transformed.x += w * ( sin( y * 9.0 + uT * 27.0 + aCharge.z ) + 0.6 * sin( y * 23.0 - uT * 41.0 + aCharge.z * 3.0 ) ); transformed.z += w * ( sin( y * 11.0 - uT * 33.0 + aCharge.z * 2.0 ) + 0.5 * sin( y * 19.0 + uT * 37.0 ) ); vOn = on * ( 0.7 + 0.5 * sin( uT * 53.0 + aCharge.z * 5.0 ) ) * uBead; }
  if ( vKind > 3.5 ) vOn = on * ( 0.12 + 1.1 * pow( max( 0.0, 0.5 + 0.5 * sin( uT * ( 9.0 + 9.0 * uDone ) + aCharge.z ) ), 5.0 ) ) * ( 0.5 + 0.5 * uDone );
  vRim = abs( normalize( normalMatrix * normal ).z );`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn; varying float vRim; varying float vKind;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  { float k = vOn; if ( vKind > 0.5 && vKind < 1.5 ) k *= 0.1 + 0.55 * pow( max( 0.0, 1.0 - vRim ), 1.6 ); else if ( vKind > 1.5 && vKind < 2.5 ) k *= vRim * vRim * vRim; if ( k < 0.002 ) discard; diffuseColor.rgb *= k; }');
    }, customProgramCacheKey: () => 'charge' }));
  const glow = new THREE.Mesh(geo, mat); glow.name = 'charge'; glow.visible = false; glow.frustumCulled = false; glow.renderOrder = 5;
  // the clock: every stroke of every place, lit or not (rooms/control.js clockFace)
  const S = face.strokes, cp = [], cc = new Float32Array(S.length * 12), ci = []; S.forEach((s, i) => { const [x0, x1, y0, y1] = s.at; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) cp.push(...face.put(x, y)); ci.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); cg.setIndex(ci); const clock = new THREE.Mesh(cg, held(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); clock.name = 'countdown'; clock.renderOrder = 5;
  let said = ''; function say(words, hold) { const key = words + hold; if (key === said) return false; said = key; S.forEach((s, i) => { const on = s.word ? hold : s.place == null || face.lit(words.replace(/:/g, '')[s.place], s.seg), c = s.word ? face.colours.word : face.colours.clock; for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) cc[i * 12 + q * 3 + j] = on ? c[j] : 0; }); cg.attributes.color.needsUpdate = true; return true; }
  say(HELD, true);
  const E = { group: [glow, clock], glow, clock, say, done: 0, toGo: null, from: 0, light: 1, reading: HELD,
    mute: false,                                            // (after the experiment the machine runs without a countdown: the clock and the screens are left as they are: lab.js crack)
    // (what glows in the gap, the bead and its arcs: how large. 1, or less where something else stands there: lab.js crack)
    bead(k) { u.uBead.value = k; },
    // how many seconds to the flash; null: held
    set(t) { if (t != null && E.toGo == null) E.from = Math.max(t, CHARGE.secs); E.toGo = t; },
    // each frame: -> does the light of the rooms want telling (E.light: what is left of their lamps)
    step(dt, time) {
      const want = doneAt(E.toGo), was = E.light; E.done = want >= E.done && E.toGo != null ? want : E.done + (want - E.done) * (1 - Math.exp(-dt / CHARGE.ease)); if (want === 0 && E.done < 0.004) E.done = 0;
      u.uDone.value = E.done; u.uT.value = time % 1000; const hum = 1 + 0.07 * Math.sin(time * 37) + 0.05 * Math.sin(time * 23.3); LIT.value.x = lightAt(E.done) * (E.done > 0 ? hum : 0); if (E.done === 0) LIT.value.x = 0; LIT.value.z = time;
      E.light = 1 - (1 - CHARGE.dim) * E.done ** 1.5 * (1 + 0.12 * Math.sin(time * 37)); const r = readAt(E.toGo, E.from); if (!E.mute && (r !== E.reading || (E.toGo == null) !== E.idle)) { E.reading = r; E.idle = E.toGo == null; say(r, E.idle); if (E.toGo == null || E.toGo <= CHARGE.secs + 0.05) screens(r, E.idle, E.done); }
      return Math.abs(was - E.light) > 1e-4;
    },
    show({ machine, control }) { glow.visible = machine && E.done > 0; clock.visible = control; },
  };
  E.idle = true; return E;
}
