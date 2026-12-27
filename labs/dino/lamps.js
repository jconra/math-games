// LAMPS: light at night that falls on everything of the island (Mathozoic Island: a campfire, floodlights, the sensor tower's turning lamp). Not three.js's own lights: one more of those and every material
// there is has to be made again (seconds of a picture standing still), and the plants, which have a light of their own (labs/flora/lib/flora.js), would not take it. So it is written into three.js's
// own lines once, before any material is made, as the air is, and after it (island.js prepare; a page of its own calls installAir, then installLamps): the ground, rock, walls, people, animals and buildings take it in their own light (their own colour,
// their own facing), leaves, grass and far trees by the words flora.js gives (LAMP_ALB, LAMP_N; LAMP_SOFT: 1 a leaf, lit from both sides, 0 bark, lit on one). With no lamp lit it costs one question a pixel.
// A LAMP'S SHADOW: a wall shuts its light off, and so does a trunk. For each lit lamp a row of a small picture says, all round it (LAMP.rays ways), how far off the nearest wall stands and how high its
// top is, and the same for the nearest trunk or boulder: one sum in the shader, no scene drawn again. A light over a wall lands behind it as far off as it really would. Animals and people throw none.
//
//   const L = makeLamps({ isle, more, built })     more(lamp) -> [shapes]: what else stands in its light (the page's own: a house); built(shapes) -> what shuts light off of the page's own buildings (left out: all of them)
//   L.put(id, { x, y, z, reach, power, colour: [r, g, b], dir: [x, y, z], half, soft, skip })     a lamp: reach: nothing past it (metres); power: how bright (a face d metres off gets power / (d * d + near * reach * reach), near: LAMP.near: a wide even pool, not a white spot at its foot); colour as light (linear);
//                 dir and half (radians): a cone that way, soft: how wide its edge fades (radians); left out: all round. The same id again: moved, dimmed, turned. skip: shapes this near it (metres) do not shade it (its own post)
//   L.take(id)    it is gone          L.dim(id, k)    so much of its light (0: out, and it takes no place)
//   L.step(dt, eye)    each frame: the nearest to the eye are lit, as many as the dial `lamps` says (dials.js BUILT); a new one comes up over half a second, never at once
//   L.at(x, y, z)      how bright they make it there (for a figure, and tests)          L.stale()   what stands has changed: the shadows are worked out again          L.lit   how many are lit now
// Plain sums, tested with no page: rowOf(shapes, lamp), past(row, dx, dy, dz), glowAt(lamp, x, y, z). No three.js import: installLamps is handed it.
import { BUILT, on as onDial } from './dials.js?v=7';

// (most1: what lies in its light sends back no more than about so much: beside a fire dark earth is lit up without a pale trunk burning out; comesOn: behind a trunk its shadow comes on over so many metres;
// round: how far light reaches round a face turned off it, on what stands and on what lies: ground a lamp only skims takes more of it, a trunk, a wall and an animal keep their dark side;
// over: what is higher over a lamp than about so much of its reach is in the night again: a trunk beside a fire is lit at its foot, not to its top; goes, often: one that is carried has its shadows worked out again
// each so many metres, no oftener than so many seconds; jump: put somewhere else, at once)
export const LAMP = { most: 6, rays: 512, bias: 0.3, edge: 0.12, near: 0.06, again: 2.5, comes: 0.5, far: 130, high: 200, full: 9, most1: 0.34, comesOn: 0.9, round: [0.12, 0.35], over: 0.17, goes: 0.1, jump: 1, often: 0.06 };
const TAU = Math.PI * 2, f = (v) => (Number.isInteger(v) ? v + '.0' : String(v)), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// what every shader reads: [how many, 0, 0, 0], and for each: [x, y, z, reach], [r, g, b, soft], [way x, y, z, cos of the half angle (-2: all round)]
export const LAMPS = { all: new Float32Array(4 * (1 + 3 * LAMP.most)), walls: null };

let done = false;
export function installLamps(THREE) {
  if (done) return; done = true; const C = THREE.ShaderChunk, n = LAMP.rays, d = new Float32Array(n * LAMP.most * 4).fill(1e6);
  // (one picture for every material: a copy of a material's settings copies a picture too, so this one gives itself)
  const T = new THREE.DataTexture(d, n, LAMP.most, THREE.RGBAFormat, THREE.FloatType); T.wrapS = THREE.RepeatWrapping; T.minFilter = T.magFilter = THREE.NearestFilter; T.generateMipmaps = false; T.needsUpdate = true; T.clone = () => T; T.name = 'lamps-walls'; LAMPS.walls = T;
  const add = (u) => { u.lampAll = { value: LAMPS.all }; u.lampWall = { value: T }; }; add(THREE.UniformsLib.fog); for (const k of Object.keys(THREE.ShaderLib)) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) add(u); }
  C.fog_pars_fragment += '\n' + GLSL; const LIT = '#ifdef USE_FOG\n  if (lampAll[0].x > 0.5) reflectedLight.directDiffuse += lampOn(lampLight(cameraPosition + vAirWay, inverseTransformDirection(normal, viewMatrix), 0.0) * 0.31831 * material.diffuseColor);\n#endif\n';
  C.lights_fragment_end = LIT + C.lights_fragment_end;
  C.tonemapping_fragment = '#if defined( LAMP_ALB ) && defined( USE_FOG )\n#ifndef LAMP_SOFT\n#define LAMP_SOFT 1.0\n#endif\n  if (lampAll[0].x > 0.5) gl_FragColor.rgb += lampOn(lampLight(cameraPosition + vAirWay, LAMP_N, LAMP_SOFT) * 0.31831 * LAMP_ALB);\n#endif\n' + C.tonemapping_fragment;
}
export const GLSL = `#ifdef USE_FOG
uniform vec4 lampAll[${1 + 3 * LAMP.most}]; uniform highp sampler2D lampWall;
float lampPast(vec2 w, vec3 d, float r) { return r < w.x + ${f(LAMP.bias)} ? 1.0 : smoothstep(${f(-LAMP.edge)}, ${f(LAMP.edge)}, d.y * w.x / r - w.y); }
// (a trunk's: a trunk leans and is never quite the round thing it is taken for, so its shadow begins behind it and comes on softly; at once, it cut its own lit side off in a jagged line)
float lampRound(vec2 w, vec3 d, float r) { return r < w.x + ${f(LAMP.bias)} ? 1.0 : mix(1.0, lampPast(w, d, r), smoothstep(0.0, ${f(LAMP.comesOn)}, r - w.x - ${f(LAMP.bias)})); }
// (two ways side by side, by how near the spot is to each: the shadow's edge has no steps)
float lampClear(int i, vec3 d) {
  float r = length(d.xz), a = atan(d.x, d.z) * ${f(LAMP.rays / TAU)} - 0.5, a0 = floor(a), v = (float(i) + 0.5) / ${f(LAMP.most)};
  vec4 p = texture2D(lampWall, vec2((a0 + 0.5) / ${f(LAMP.rays)}, v)), q = texture2D(lampWall, vec2((a0 + 1.5) / ${f(LAMP.rays)}, v));
  return mix(lampPast(p.xy, d, r) * lampRound(p.zw, d, r), lampPast(q.xy, d, r) * lampRound(q.zw, d, r), a - a0);
}
// (what comes back of it from there: bright things less than their share, dark ones all of it)
vec3 lampOn(vec3 c) { float m = max(c.r, max(c.g, c.b)) / ${f(LAMP.most1)}; return c / sqrt(1.0 + m * m); }
// soft: a leaf (0 a thing with one face, 1 a leaf: lit from behind too)
vec3 lampLight(vec3 p, vec3 n, float soft) {
  vec3 sum = vec3(0.0); float wrap = mix(${f(LAMP.round[0])}, ${f(LAMP.round[1])}, smoothstep(0.55, 0.9, n.y)); int many = int(lampAll[0].x + 0.5);
  for (int i = 0; i < ${LAMP.most}; i++) {
    if (i >= many) break; vec4 A = lampAll[1 + i * 3], B = lampAll[2 + i * 3], C = lampAll[3 + i * 3]; vec3 d = p - A.xyz; float q = dot(d, d); if (q > A.w * A.w) continue;
    float r = sqrt(q), o = max(d.y, 0.0) / (${f(LAMP.over)} * A.w); vec3 l = d / max(r, 0.01); float c = C.w > -1.5 ? smoothstep(C.w, C.w + B.w, dot(l, C.xyz)) : 1.0; if (c <= 0.0) continue;
    float e = q / (A.w * A.w), w = 1.0 - e * e, face = -dot(n, l), k = c * w * w / ((q + ${f(LAMP.near)} * A.w * A.w) * (1.0 + o * o * o * o)) * mix(max((face + wrap) / (1.0 + wrap), 0.0), 0.3 + 0.7 * abs(face), soft); if (k * max(B.r, B.g) < 0.002) continue;
    sum += B.rgb * k * lampClear(i, d);
  }
  // (close to a lamp it does not burn out to white, as an eye would not see it so: what is dim stays as it is)
  float m = max(sum.r, max(sum.g, sum.b)) / ${f(LAMP.full)}; return sum / sqrt(1.0 + m * m);
}
#endif`;

// ---- the plain sums ----
// what stands round a lamp, all ways: [how far the nearest wall is, its top over the lamp, how far the nearest trunk or boulder, its top] for each. shapes: { walls: [...], trunks: [...] }, each as
// labs/dino/walk.js has them: { x, z, r, heading, half, top (left out: as high as you like) }
export function rowOf({ walls = [], trunks = [] }, { x, y, z, reach, skip = 0.35 }, out = new Float32Array(LAMP.rays * 4)) {
  const n = LAMP.rays; out.fill(1e6); const put = (i, d, top, k) => { i = ((i % n) + n) % n; if (d < out[i * 4 + k]) { out[i * 4 + k] = d; out[i * 4 + k + 1] = top; } }, ray = (a) => a / TAU * n - 0.5;
  for (const [L, k] of [[walls, 0], [trunks, 2]]) for (const s of L) {
    const dx = s.x - x, dz = s.z - z, h = s.half || 0, r = Math.max(0.02, s.r || 0), top = s.top == null ? LAMP.high : s.top - y; if (Math.hypot(dx, dz) > reach + h + r) continue;
    const ux = h ? Math.sin(s.heading || 0) : 0, uz = h ? Math.cos(s.heading || 0) : 0, t0 = Math.max(-h, Math.min(h, -(dx * ux + dz * uz))), least = Math.hypot(dx + ux * t0, dz + uz * t0); if (least < r + skip) continue;
    // (a wall by the side it turns to the lamp; a trunk or a boulder by its far side: what of it the lamp shines on is lit by its own facing, and its shadow lies behind it)
    const side = k ? 1 : -1;
    // (a round thing, or a bar as the two rounds at its ends and the band between them, as seen from the lamp)
    const round = (cx, cz) => { const D = Math.hypot(cx, cz), half = Math.asin(Math.min(1, r / D)), a = Math.atan2(cx, cz), i0 = Math.ceil(ray(a - half)), i1 = Math.floor(ray(a + half)); for (let i = i0; i <= i1; i++) { const o = (i + 0.5) / n * TAU - a; put(i, D * Math.cos(o) + side * Math.sqrt(Math.max(0, r * r - (D * Math.sin(o)) ** 2)), top, k); } if (i1 < i0) put(Math.round(ray(a)), D + side * r, top, k); };
    round(dx - ux * h, dz - uz * h); if (!h) continue; round(dx + ux * h, dz + uz * h);
    const ax = dx - ux * h, az = dz - uz * h, a0 = Math.atan2(ax, az), da = Math.atan2(Math.sin(Math.atan2(dx + ux * h, dz + uz * h) - a0), Math.cos(Math.atan2(dx + ux * h, dz + uz * h) - a0)), lo = Math.min(a0, a0 + da), hi = Math.max(a0, a0 + da), off = Math.abs(dx * uz - dz * ux);
    for (let i = Math.ceil(ray(lo)); i <= Math.floor(ray(hi)); i++) { const a = (i + 0.5) / n * TAU, across = Math.abs(Math.sin(a) * uz - Math.cos(a) * ux); if (across > 1e-3) put(i, Math.max(0.05, (off - r) / across), top, k); }
  }
  return out;
}
// how much of its light gets past what stands round it, to a spot that far from it (1: all; the shader's lampClear)
export function past(row, dx, dy, dz) {
  const r = Math.hypot(dx, dz), a = Math.atan2(dx, dz) / TAU * LAMP.rays - 0.5, a0 = Math.floor(a), soft = (v) => v * v * (3 - 2 * v), one = (d, t, on = 0) => { if (r < d + LAMP.bias) return 1; const v = soft(clamp((dy * d / r - t + LAMP.edge) / (2 * LAMP.edge))); return on ? 1 + (v - 1) * soft(clamp((r - d - LAMP.bias) / on)) : v; }, at = (i) => { i = (((i % LAMP.rays) + LAMP.rays) % LAMP.rays) * 4; return one(row[i], row[i + 1]) * one(row[i + 2], row[i + 3], LAMP.comesOn); }; return at(a0) * (1 - a + a0) + at(a0 + 1) * (a - a0);
}
// how bright one lamp makes a face turned to it there, all in all (its shadow too, when it has a row)
export function glowAt(q, x, y, z) {
  const dx = x - q.x, dy = y - q.y, dz = z - q.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > q.reach * q.reach) return 0; const r = Math.sqrt(d2) || 0.01; let c = 1;
  if (q.half) { const D = q.dir, l = Math.hypot(...D) || 1, cos = (dx * D[0] + dy * D[1] + dz * D[2]) / (r * l), e = Math.cos(q.half + (q.soft || 0.15)), i = Math.cos(q.half), v = clamp((cos - e) / Math.max(1e-4, i - e)); c = v * v * (3 - 2 * v); }
  const e = d2 / (q.reach * q.reach), w = 1 - e * e, o = Math.max(dy, 0) / (LAMP.over * q.reach); return c * w * w / ((d2 + LAMP.near * q.reach * q.reach) * (1 + o ** 4)) * q.power * (q.k ?? 1) * (q.row ? past(q.row, dx, dy, dz) : 1);
}

export function makeLamps({ isle, more = null, built = null }) {
  const all = new Map(), A = LAMPS.all; let slots = [], n = LAMP.most, shade = true, age = 0, lit = 0; const off = onDial('lamps', (v) => { n = v.n; shade = v.shade; age++; });
  const around = (q) => { const N = isle.near(q.x, q.z, q.reach); return { walls: [...N.fences.filter((f) => !f.seen), ...(built ? built(N.built) : N.built), ...(more ? more(q) : [])], trunks: [...N.trunks, ...N.boulders] }; };
  const row = (q) => { q.row = rowOf(shade ? around(q) : {}, q, q.row || undefined); q.old = 0; q.age = age; q.put = true; q.at = [q.x, q.y, q.z]; q.goes = false; };
  const L = {
    get lit() { return lit; }, all, gain: 1,          // (gain: all of them brighter or dimmer at once, for trying)
    get many() { return n; },
    put(id, o) { const q = all.get(id) || { id, k: 1, up: 0, row: null, old: 1e9, colour: [1, 1, 1], power: 10, reach: 10, soft: 0.15 }, was = q.reach; Object.assign(q, o); if (q.row) { const d = Math.hypot(q.x - q.at[0], q.y - q.at[1], q.z - q.at[2]); if (d > LAMP.jump || q.reach > was + 0.5) q.age = -1; else if (d > LAMP.goes) q.goes = true; } all.set(id, q); return q; },
    take(id) { all.delete(id); }, dim(id, k) { const q = all.get(id); if (q) q.k = k; }, stale() { age++; },
    at: (x, y, z) => { let s = 0; for (const q of all.values()) if (q.k > 0) s += glowAt(q, x, y, z); return s; },
    step(dt, eye) {
      // (the ones that matter: the nearest, and one that is lit keeps its place against another hardly nearer)
      const want = []; for (const q of all.values()) { q.old += dt; if (q.k * q.power <= 0.01) { q.up = 0; continue; } q.d = Math.hypot(q.x - eye.x, q.z - eye.z) - q.reach * 0.6 - (slots.includes(q) ? 3 : 0); if (q.d < LAMP.far) want.push(q); } want.sort((a, b) => a.d - b.d); const on = want.slice(0, n);
      // (one that has lost its place goes down first, and only then another takes it)
      for (const q of slots) if (q && !on.includes(q)) { q.up = Math.max(0, q.up - dt / LAMP.comes); if (q.up > 0 && all.has(q.id) && on.length >= n) on[on.length - 1] = q; }
      const next = []; for (const q of on) { const i = slots.indexOf(q); if (i >= 0) next[i] = q; } for (const q of on) if (!next.includes(q)) { let i = 0; while (next[i]) i++; next[i] = q; q.put = true; } slots = next.filter(Boolean); if (slots.some((q, i) => next[i] !== q)) for (const q of slots) q.put = true;
      // (its shadows: at once for a new one, else one a frame, now and then: gates swing, trees fall)
      let one = false, up = false; for (const q of slots) { if (!q.row || q.age < 0) row(q); else if (!one && (q.age !== age || q.old > LAMP.again || (q.goes && q.old > LAMP.often))) { row(q); one = true; } }
      slots.forEach((q, i) => { if (want.includes(q) && on.includes(q)) q.up = Math.min(1, q.up + dt / LAMP.comes); if (q.put) { LAMPS.walls.image.data.set(q.row, i * LAMP.rays * 4); q.put = false; up = true; } const o = 4 + i * 12, p = q.power * q.k * q.up * L.gain, c = q.colour, D = q.dir, l = D ? Math.hypot(...D) || 1 : 1; A[o] = q.x; A[o + 1] = q.y; A[o + 2] = q.z; A[o + 3] = q.reach; A[o + 4] = c[0] * p; A[o + 5] = c[1] * p; A[o + 6] = c[2] * p; if (q.half) { const e = Math.cos(q.half + (q.soft || 0.15)); A[o + 7] = Math.max(1e-3, Math.cos(q.half) - e); A[o + 8] = D[0] / l; A[o + 9] = D[1] / l; A[o + 10] = D[2] / l; A[o + 11] = e; } else { A[o + 7] = 1; A[o + 11] = -2; } });
      if (up) LAMPS.walls.needsUpdate = true; lit = A[0] = slots.length;
    },
    dispose() { off(); all.clear(); slots = []; A[0] = 0; },
  };
  return L;
}
export { BUILT };
