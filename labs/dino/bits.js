// LEAVES AND DUST THROWN UP where a tree strikes the ground or a stone breaks (Mathozoic Island, slice 2): one draw for all of them, each
// given its place, its throw and its colour once; the shader works out where it is by its age (as spray.js does the water's). A leaf goes up,
// turns over and comes down slowly, swinging, to lie a moment; dust swells and thins away.
//   const B = makeBits({ flora }); scene.add(B.points); B.thud({ ... }) a tree's fall (felled.js); B.puff({ at, r, n, colour, chips }); B.step(dt)
// It is lit by the plants' own light (the library's sun and sky).
import * as THREE from 'three';
const N = 720, LIVE = 5;
const VERT = `attribute vec4 aFrom, aThrow, aLook; attribute float aLow; uniform float bNow, bHigh; varying float vA, vDust, vTurn; varying vec3 vC;
#include <common>
#include <fog_pars_vertex>
void main() {
  float t = bNow - aFrom.w, dust = step(aLook.w, 1.5) * step(0.5, aLook.w), chip = step(1.5, aLook.w), size = aThrow.w; vA = 0.0; vDust = dust; vC = pow(aLook.rgb, vec3(2.2)); vTurn = aFrom.w * 9.0 + aThrow.x * 5.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;
  vec4 mvPosition = vec4(0.0);
  if (t >= 0.0 && t < ${LIVE.toFixed(1)}) {
    float k = chip > 0.5 ? 0.25 : dust > 0.5 ? 2.2 : 2.6, sink = chip > 0.5 ? 39.0 : dust > 0.5 ? 0.12 : 1.15, e = (1.0 - exp(-k * t)) / k; vec3 p = aFrom.xyz + aThrow.xyz * e; p.y -= sink * (t - e);
    float own = fract(aThrow.x * 13.7) * 6.28; if (dust < 0.5 && chip < 0.5) p.xz += 0.22 * sin(vec2(own + t * 2.6, own * 1.7 + t * 2.1)) * smoothstep(0.2, 1.0, t);
    float rest = step(p.y, aLow + 0.02); if (dust < 0.5) p.y = max(p.y, aLow + 0.02); vTurn += (dust > 0.5 ? 0.3 : 5.0) * t * (1.0 - rest);
    float live = dust > 0.5 ? 2.6 : ${LIVE.toFixed(1)}, out1 = 1.0 - smoothstep(0.45, 1.0, t / live), s = size * (dust > 0.5 ? 0.5 + 1.6 * (1.0 - exp(-1.6 * t)) : 1.0);
    mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; s *= bHigh * projectionMatrix[1][1] / max(0.4, -mvPosition.z);
    vA = dust > 0.5 ? 0.34 * out1 * smoothstep(0.0, 0.12, t) * smoothstep(0.4, 1.6, -mvPosition.z) : 1.0; if (dust < 0.5) s *= smoothstep(0.0, 0.25, out1); gl_PointSize = clamp(s, 0.0, 420.0); if (s < 0.6) vA *= s / 0.6;
  }
  #include <fog_vertex>
}`;
const FRAG = `uniform vec3 uSunCol, uSkyCol; varying float vA, vDust, vTurn; varying vec3 vC;
#include <common>
#include <fog_pars_fragment>
float bitN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 4375.85); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  if (vA <= 0.0) discard; vec2 q = gl_PointCoord * 2.0 - 1.0; float a;
  if (vDust > 0.5) { float r = length(q); a = vA * (1.0 - smoothstep(0.1, 1.0, r + 0.55 * (bitN(q * 2.2 + vTurn) - 0.5))); }
  else { float c = cos(vTurn), s = sin(vTurn); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.y *= 2.1 + 1.6 * sin(vTurn * 0.7); a = vA * step(dot(q, q), 0.9); }
  if (a < 0.012) discard;
  gl_FragColor = vec4(vC * (uSunCol * 0.55 + uSkyCol), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function makeBits({ flora }) {
  const g = new THREE.BufferGeometry(), att = (n) => new THREE.BufferAttribute(new Float32Array(N * n), n), from = att(4), thrown = att(4), look = att(4), low = att(1); from.array.fill(-99);
  g.setAttribute('position', att(3)); g.setAttribute('aFrom', from); g.setAttribute('aThrow', thrown); g.setAttribute('aLook', look); g.setAttribute('aLow', low);
  const fog = THREE.UniformsLib.fog, U = { ...THREE.UniformsUtils.clone(fog), ...(fog.airAll ? { airAll: fog.airAll, airShade: fog.airShade } : {}), bNow: { value: 0 }, bHigh: { value: 500 }, uSunCol: flora.uniforms.uSunCol, uSkyCol: flora.uniforms.uSkyCol };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true })); points.frustumCulled = false; points.visible = false; points.name = 'bits'; points.renderOrder = 3;
  const v = new THREE.Vector2(); points.onBeforeRender = (r) => { U.bHigh.value = r.getDrawingBufferSize(v).y / 2; };
  let next = 0, now = 0, last = -99, seed = 5; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // kind: 0 a leaf, 1 dust, 2 a chip of stone or wood
  const add = (x, y, z, wait, vx, vy, vz, size, c, kind, ground) => { const i = next; next = (next + 1) % N; from.array.set([x, y, z, now + wait], i * 4); thrown.array.set([vx, vy, vz, size], i * 4); look.array.set([c[0], c[1], c[2], kind], i * 4); low.array[i] = ground; };
  const sent = () => { for (const a of [from, thrown, look, low]) a.needsUpdate = true; last = now; points.visible = true; };
  const SOIL = [0.40, 0.34, 0.26], shaded = (c, a, b) => { const k = mix(a, b, rnd()); return c.map((v2) => v2 * k); };          // (lighter or darker, never another colour)
  return {
    points, get busy() { return points.visible; },
    // a tree's trunk and crown striking: F its fall (fall.js), crown its half width, from how high up it starts, leaf its leaves' colours
    thud({ F, s, crown, from: up, leaf }) {
      const a = hex(leaf.a), b = hex(leaf.b), L = s.height, big = Math.min(1, L / 16), n = Math.round(150 * big + 40);
      for (let i = 0; i < n; i++) { const d = mix(up, L, rnd()), side = (rnd() * 2 - 1) * crown * 0.95, x = F.foot[0] + F.dx * d - F.dz * side, z = F.foot[2] + F.dz * d + F.dx * side, y = F.under(x, z), k = rnd(), h = rnd() * crown * 0.7; add(x, y + 0.1 + h, z, rnd() * 0.25, F.dx * mix(-1.5, 3, rnd()) - F.dz * Math.sign(side) * 2.4 * rnd(), mix(1.5, 8.5, rnd() * rnd()), F.dz * mix(-1.5, 3, rnd()) + F.dx * Math.sign(side) * 2.4 * rnd(), mix(0.03, 0.075, rnd()), a.map((v2, j) => mix(v2, b[j], k)), 0, y); }
      for (let i = 0; i < 54 * big + 10; i++) { const d = mix(0.12, 1, rnd()) * L, side = rnd() < 0.5 ? -1 : 1, w = d > up ? crown * (0.3 + 0.7 * rnd()) : 0.4, x = F.foot[0] + F.dx * d - F.dz * side * w, z = F.foot[2] + F.dz * d + F.dx * side * w, y = F.under(x, z); add(x, y + 0.12, z, rnd() * 0.12, -F.dz * side * mix(0.8, 3.6, rnd()) + F.dx * rnd(), mix(0.3, 1.5, rnd()), F.dx * side * mix(0.8, 3.6, rnd()) + F.dz * rnd(), mix(0.35, 0.95, rnd()) * (0.5 + 0.5 * big), SOIL.map((v2) => v2 * mix(0.85, 1.1, rnd())), 1, y); }
      sent();
    },
    // dust round a place, and chips flying from it
    puff({ at, r = 0.5, n = 16, colour = SOIL, chips = 0, chip = colour, ground = at[1], push = 1 }) {
      for (let i = 0; i < n; i++) { const t = rnd() * 6.283, q = r * (0.4 + 0.6 * rnd()); add(at[0] + Math.cos(t) * q, at[1] + rnd() * r * 0.6, at[2] + Math.sin(t) * q, rnd() * 0.1, Math.cos(t) * mix(0.5, 2.2, rnd()) * push, mix(0.2, 1.4, rnd()) * push, Math.sin(t) * mix(0.5, 2.2, rnd()) * push, mix(0.3, 0.8, rnd()) * Math.min(2, 0.5 + r * 0.6), shaded(colour, 0.85, 1.1), 1, ground); }
      for (let i = 0; i < chips; i++) { const t = rnd() * 6.283, q = r * rnd(); add(at[0] + Math.cos(t) * q, at[1] + rnd() * r, at[2] + Math.sin(t) * q, rnd() * 0.05, Math.cos(t) * mix(1, 4.5, rnd()) * push, mix(1.5, 5.5, rnd()) * push, Math.sin(t) * mix(1, 4.5, rnd()) * push, mix(0.02, 0.07, rnd()), shaded(chip, 0.7, 1.15), 2, ground); }
      sent();
    },
    step(dt) { now += dt; U.bNow.value = now; if (points.visible && now - last > LIVE + 0.5) { points.visible = false; if (now > 3000) { now = 0; last = -99; from.array.fill(-99); from.needsUpdate = true; } } },
  };
}
