// THE SPRAY ROUND A BIG SEA ANIMAL COMING UP (DINO VIEW 4): drops and rags of white water thrown up where it breaks the surface (stir.js says
// when, and how much: by its drawn length, none round a small one). One draw for all of them: each drop is given its place, its throw and its
// size once, and the shader works out where it is by its age. At most DROPS[quality] at once, room for two of the biggest bursts whole (DINO
// VIEW 5: a bigger splash, twice the drops, thrown from wider round it); a new burst takes the oldest ones' places.
//   const P = makeSpray('normal'); scene.add(P.points); P.light(uniform)   the light on the water (water.js wLight)
//   P.burst(x, y, z, len, k)   len the animal's drawn length, k how strong; P.step(dt), P.setTier(quality), P.clear()
import * as THREE from 'three';
import { bigness } from './stir.js?v=2';
export const DROPS = { potato: 0, normal: 480, gaming: 960 }, LIVE = 2.2;
const VERT = `attribute vec4 aFrom, aThrow; uniform float pNow, pHigh; varying float vA, vSoft, vOwn;
#include <common>
#include <fog_pars_vertex>
void main() {
  float t = pNow - aFrom.w, live = aThrow.w; vA = 0.0; vSoft = 1.0; vOwn = fract(aFrom.w * 7.31 + aThrow.x * 3.7); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;
  vec4 mvPosition = vec4(0.0);
  if (t >= 0.0 && t < ${LIVE.toFixed(1)}) {
    vec3 p = aFrom.xyz + aThrow.xyz * t; p.y -= 4.9 * t * t;
    if (p.y > aFrom.y - 0.1) {
      mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      float s = live * (0.7 + 1.1 * t) * pHigh * projectionMatrix[1][1] / max(0.5, -mvPosition.z); gl_PointSize = clamp(s, 1.5, 90.0);
      vSoft = smoothstep(0.1, 0.3, live); vA = min(1.0, s / 1.5) * (1.0 - smoothstep(0.35, mix(1.7, 1.05, vSoft), t)) * 0.88;
    }
  }
  #include <fog_vertex>
}`;
const FRAG = `uniform vec3 pLight; varying float vA, vSoft, vOwn;
#include <common>
#include <fog_pars_fragment>
float bit(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 4375.85); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  // (a drop is a dot; a rag of white water is torn: full in the middle, holes and strings toward its edge, more as it falls apart)
  float r = length(gl_PointCoord - 0.5) * 2.0, a = 1.0 - smoothstep(0.6, 1.0, r);
  if (vSoft > 0.02) { vec2 q = gl_PointCoord * vec2(4.0, 5.0) + vOwn * 41.0; float n = bit(q) * 0.55 + bit(q * 2.3 + 3.1) * 0.45; a = mix(a, smoothstep(0.35, 0.75, n + 0.55 - r * 0.95) * 0.8, vSoft); }
  a *= vA; if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.78, 0.8, 0.8) * pLight * 0.95, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function makeSpray(tier = 'normal') {
  let most = DROPS[tier] ?? DROPS.normal, next = 0, now = 0, last = -99, seed = 11;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const g = new THREE.BufferGeometry(), N = DROPS.gaming, from = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-99), 4), thrown = new THREE.BufferAttribute(new Float32Array(N * 4), 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aFrom', from); g.setAttribute('aThrow', thrown);
  const fog = THREE.UniformsLib.fog, U = { ...THREE.UniformsUtils.clone(fog), ...(fog.airAll ? { airAll: fog.airAll, airShade: fog.airShade } : {}), pNow: { value: 0 }, pHigh: { value: 500 }, pLight: { value: new THREE.Color(1, 1, 1) } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true }));
  points.frustumCulled = false; points.visible = false; points.renderOrder = 2; points.name = 'spray';
  const v = new THREE.Vector2(); points.onBeforeRender = (r) => { U.pHigh.value = r.getDrawingBufferSize(v).y / 2; };
  return {
    points, get most() { return most; }, light(u) { U.pLight = points.material.uniforms.pLight = u; },
    burst(x, y, z, len, k = 1) {
      const big = bigness(len) * k, n = Math.min(most, Math.round(most * 0.5 * big)); if (n < 6) return 0;
      const R = 0.13 * len, near = 1 + 0.1 * big, wide = 1 + 0.5 * big;
      for (let i = 0; i < n; i++) {
        const o = next * 4; next = (next + 1) % most; const a = rnd() * 6.2832, r = R * (i % 3 ? near : wide) * (0.5 + 0.6 * rnd()), up = (2 + 4.6 * rnd() * rnd()) * (0.5 + 0.6 * big), out = 0.5 + 1.7 * rnd(), rag = rnd() < 0.5;
        from.array.set([x + Math.cos(a) * r, y, z + Math.sin(a) * r, now + rnd() * 0.35], o);
        thrown.array.set([Math.cos(a) * out, rag ? up * 0.6 : up, Math.sin(a) * out, rag ? 0.32 + 0.45 * rnd() : 0.04 + 0.05 * rnd()], o);
      }
      from.needsUpdate = thrown.needsUpdate = true; last = now; points.visible = true; return n;
    },
    step(dt) { now += dt; U.pNow.value = now; if (points.visible && now - last > LIVE + 0.4) { points.visible = false; if (now > 3000) { now = 0; last = -99; from.array.fill(-99); from.needsUpdate = true; } } },
    clear() { last = -99; points.visible = false; },
    setTier(t) { most = DROPS[t] ?? DROPS.normal; next = 0; from.array.fill(-99); from.needsUpdate = true; g.setDrawRange(0, most); this.clear(); },
  };
}
