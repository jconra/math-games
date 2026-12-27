// THE LAB'S MACHINE AS A HOLOGRAM, standing in the air before the big screen on the slides that ask for it (slides.js `machine`). The game's maker:
// "maybe 3d graphics that look like holograms can be used." Its coils are the machine's own (labs/wormhole/charge.js: how many, how wide, how far
// apart), as rings of thin light, turning slowly; on the last slide they light one after another as the lab gets ready, as they do when it charges.
// One mesh, one draw, about eight thousand triangles, and nothing is counted for it but a clock.
//   const M = makeMachine()    M.group: hang it on the lab's root (the plan's metres)
//   M.show(on)  it comes and goes in a third of a second;   M.charge(k)  how many of its coils are lit, 0 to 1 (null: all, quietly)
//   M.seenFrom([x, y, z])  where it is looked at from, in the plan      M.step(dt), M.open (0 to 1), M.dispose()
import * as THREE from 'three';
import { COILS, WHEN, GAP } from '../../labs/wormhole/charge.js?v=4';
import { STANDS, standsFor } from './screen.js?v=2';
export function makeMachine() {
  const P = [], N = [], A = [], I = []; const add = (g, coil) => { const p = g.attributes.position, n = g.attributes.normal, o = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i) - GAP[1], p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); A.push(coil); } for (let i = 0; i < g.index.count; i++) I.push(o + g.index.getX(i)); g.dispose(); };
  const ring = (r, tube, y, coil, seg = 56, sides = 5) => add(new THREE.TorusGeometry(r, tube, sides, seg).rotateX(Math.PI / 2).translate(0, y, 0), coil), bar = (r, h, x, y, z, coil) => add(new THREE.CylinderGeometry(r, r, h, 5, 1, true).translate(x, y, z), coil);
  for (const s of [-1, 1]) {
    for (let k = 0; k < COILS; k++) { const y = GAP[1] + s * (1.2 + k * 0.33), r = 0.97 + k * 0.1, at = WHEN.coil(COILS - 1 - k); ring(r, 0.032, y - 0.1, at); ring(r, 0.032, y + 0.1, at); }
    ring(2.05, 0.04, GAP[1] + s * 1.15, WHEN.ring, 72); ring(0.42, 0.03, GAP[1] + s * 0.86, WHEN.ring); for (let a = 0; a < 4; a++) { const x = Math.cos((a + 0.5) * Math.PI / 2) * 1.62, z = Math.sin((a + 0.5) * Math.PI / 2) * 1.62; bar(0.03, 1.9, x, GAP[1] + s * 2.1, z, 0.1); }
  }
  ring(2.35, 0.03, GAP[1] - 3.05, 0, 72); ring(2.35, 0.03, GAP[1] + 3.05, 0, 72); add(new THREE.SphereGeometry(0.2, 18, 12).translate(...GAP), WHEN.arc);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aCoil', new THREE.BufferAttribute(new Float32Array(A), 1)); g.setIndex(I);
  const U = { uTime: { value: 0 }, uOpen: { value: 0 }, uLit: { value: 1.2 }, uCalm: { value: 1 } }, mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aCoil; varying vec3 vN; varying vec3 vV; varying float vY; varying float vCoil; void main() { vec4 v = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = - v.xyz; vY = position.y; vCoil = aCoil; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying float vY; varying float vCoil; uniform float uTime; uniform float uOpen; uniform float uLit; uniform float uCalm;
void main() {
  float up = ( vY + 3.2 ) / 6.4, edge = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ), lit = smoothstep( vCoil, vCoil + 0.09, uLit );
  // (it is drawn from the foot up as it comes, with a bright line where it has got to; thin lines run up through it)
  float front = uOpen * 1.15; if ( up > front ) discard; float line = smoothstep( 0.09, 0.0, front - up ) * step( uOpen, 0.995 ), scan = 0.86 + 0.14 * sin( vY * 60.0 - uTime * 5.0 );
  float run = uCalm < 0.5 ? 0.6 * smoothstep( 0.1, 0.0, abs( vCoil - uLit + 0.05 ) ) : 0.0;
  vec3 c = mix( vec3( 0.05, 0.2, 0.42 ), vec3( 0.42, 1.05, 1.9 ), lit ) * ( 0.55 + 0.9 * edge ) * scan + vec3( 0.6, 1.1, 1.6 ) * ( line * 1.6 + run );
  gl_FragColor = vec4( c * min( 1.0, uOpen * 2.0 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, mat), group = new THREE.Group(); mesh.renderOrder = 22; mesh.frustumCulled = false; mesh.scale.setScalar(STANDS.size); group.position.set(...STANDS.at); group.add(mesh); group.visible = false; group.name = 'machine in light'; let want = 0, to = null;
  return { group, get open() { return U.uOpen.value; }, show(on) { want = on ? 1 : 0; }, charge(k) { to = k; U.uCalm.value = k == null ? 1 : 0; },
    seenFrom(eye) { const s = standsFor(eye); group.position.set(...s.at); mesh.scale.setScalar(s.size); },
    // (real: the seconds that have really gone by, where dt is held down after a long frame: it folds away with its slide, by the clock)
    step(dt, real = dt) { U.uTime.value += dt; mesh.rotation.y += dt * 2 * Math.PI / STANDS.turn; const o = U.uOpen.value; U.uOpen.value = o < want ? Math.min(want, o + dt / 0.55) : Math.max(want, o - real / 0.25); group.visible = U.uOpen.value > 0; const l = to == null ? 1.2 : to * 0.95; U.uLit.value += (l - U.uLit.value) * (1 - Math.exp(-dt * 3)); },
    dispose() { group.removeFromParent(); g.dispose(); mat.dispose(); } };
}
