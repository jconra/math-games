// A SMALL MARK OF LIGHT over the animal you look at (Mathozoic Island, slice 5; one of the ways to tell that it trusts you, taming.js tell('light')): a thin eight-sided ring that fills, from the
// bottom and round, as it trusts you more; full, it closes and holds a small steady light in the middle. It comes and goes softly, always faces the eye, keeps about the same size on the screen,
// and lies behind whatever stands before the animal. Loaded when it is first wanted. No number, no word.
import * as THREE from 'three';
export const MARK = { size: 0.046, least: 0.16, most: 0.9, fade: 0.35, fill: 1.4, dim: [0.5, 0.78, 0.9], lit: [1, 0.78, 0.36] };
const VERT = `varying vec2 vQ; uniform float uS; void main() { vQ = position.xy * 1.35; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * 1.35 * uS; gl_Position = projectionMatrix * p; }`;
const FRAG = `varying vec2 vQ; uniform float uA, uT, uFull, uPx; uniform vec3 uDim, uLit;
float oct(vec2 p) { p = abs(p); return max(max(p.x, p.y), (p.x + p.y) * 0.7071); }
void main() {
  float d = oct(vQ), e = max(uPx, 0.012), ring = smoothstep(0.86 - e, 0.86, d) * (1.0 - smoothstep(1.0 - e, 1.0, d));
  float a = atan(vQ.x, -vQ.y) / 6.28318; a = a < 0.0 ? a + 1.0 : a; float on = 1.0 - smoothstep(uT - 0.004, uT + 0.004, a); on = max(on, uFull);
  float thin = smoothstep(0.90 - e, 0.90, d) * (1.0 - smoothstep(0.96 - e * 0.5, 0.96 + e * 0.5, d)), core = uFull * (1.0 - smoothstep(0.30 - e, 0.30 + e, oct(vQ * mat2(0.7071, -0.7071, 0.7071, 0.7071)))), glow = exp(-6.0 * abs(d - 0.93)) * on * 0.22 + uFull * exp(-3.2 * d) * 0.25;
  vec3 c = uDim * thin * 0.55 * (1.0 - on) + uLit * (ring * on + core * 0.9 + glow); float al = max(max(thin * 0.5 * (1.0 - on), ring * on), max(core * 0.9, glow)); gl_FragColor = vec4(c * uA, al * uA * 0.55);
  if (al * uA < 0.004) discard;
  #include <colorspace_fragment>
}`;
export function makeMark() {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, uniforms: { uS: { value: 0.3 }, uA: { value: 0 }, uT: { value: 0 }, uFull: { value: 0 }, uPx: { value: 0.03 }, uDim: { value: new THREE.Color(...MARK.dim) }, uLit: { value: new THREE.Color(...MARK.lit) } } });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.visible = false; o.renderOrder = 8; const U = m.uniforms; let k = 0, shown = null, was = null;
  return { o, step(dt, at, trust, camera) {
    if (at) { if (k <= 0) { o.position.set(at.x, at.y, at.z); shown = trust; } else { const s = 1 - Math.exp(-dt * 7); o.position.x += (at.x - o.position.x) * s; o.position.y += (at.y - o.position.y) * s; o.position.z += (at.z - o.position.z) * s; } was = trust; }
    k = Math.max(0, Math.min(1, k + (at ? dt : -dt) / MARK.fade)); o.visible = k > 0; if (!o.visible) return; const to = was ?? 0; shown += (to - shown) * (1 - Math.exp(-dt * 3 / MARK.fill)); if (Math.abs(to - shown) < 0.003) shown = to;
    const d = camera ? camera.position.distanceTo(o.position) : 8, size = Math.max(MARK.least, Math.min(MARK.most, d * MARK.size * Math.tan((camera?.fov || 60) * Math.PI / 360) / Math.tan(33 * Math.PI / 180))); U.uS.value = size * (0.9 + 0.1 * k); U.uPx.value = 0.0024 * d / size; U.uA.value = k * k * (3 - 2 * k); U.uT.value = shown; U.uFull.value += ((shown >= 0.995 ? 1 : 0) - U.uFull.value) * Math.min(1, dt * 3);
  } };
}
