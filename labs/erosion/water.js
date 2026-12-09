// THE RIVERS' WATER, drawn as its own surface (round two of the dinosaur island; the game's maker, 2026-12-08: "I just
// think that we need to improve the look of the rivers for the game"). Round one painted each river flat on the grass.
// Now the Lakes stage cuts each river a bed below the land (rivers.js) and keeps, for every river cell and two cells
// round it, the water's surface, which way it flows and how steeply (K.riverTex). This draws that surface once more
// over the whole land grid, after the land: where the banks rise through it the land hides it, so the water's edge is
// a true waterline along the bank, and the water sits in its bed.
//   - It moves: ripples and foam carried downstream at a speed set by how steeply the water falls (two phases of the
//     same pattern, each sliding along the flow and fading in and out by turns, so nothing stretches).
//   - The sky in it: the same sky function as Mathwood's water (cloudSky.js SKY_GLSL, skyAt, its LITE form: no clouds,
//     stars or moon), with the lab's own sky colours, so the water mirrors the sky behind the land; the sun's glint.
//   - See-through where shallow (the dark bed shows), dark green-brown where deep, shaded with the land's own baked light.
//   - White water where it runs steep, and falling water down a steep face: the Water Wheel Lab's water pictures
//     (paintWater below, a copy of ML/waterwheel/lib/paint.js) for the foam and the falling sheet, and Mathwood's froth
//     streaks that run downhill (world/valley.js WHITE WATER).
// Raw WebGL2 on the lab's own context, like the rest of the view.
import { HEADER } from './gpu.js';
import { NOISE } from './shaders.js?v=12';

// ── the water sheet: a copy of the Water Wheel Lab's paintWater (ML/waterwheel/lib/paint.js), unchanged below, so the
// lab needs nothing from another lab's files at run time. Four 256 x 256 pictures side by side, each repeating
// seamlessly: 0 the falling sheet, 1 foam, 2 ripples, 3 drips; brightness in red, solidness in green.
const hash = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// value noise repeating every px by py cells
function pnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (i, j) => hash(((i % px) + px) % px, ((j % py) + py) % py, s);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// (as paint.js, but filling a byte array instead of a canvas: the lab uploads it straight to the graphics card)
export function paintWater() {
  const N = 256, d = new Uint8Array(N * 4 * N * 4);
  const put = (tile, x, y, b, a) => { const i = (y * N * 4 + tile * N + x) * 4; d[i] = Math.max(0, Math.min(255, b * 255)); d[i + 1] = Math.max(0, Math.min(255, a * 255)); d[i + 2] = 0; d[i + 3] = 255; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // 0 the falling sheet: fine streaks down its length
    { const n = 0.55 * pnoise(u * 28, v * 3, 28, 3, 1) + 0.3 * pnoise(u * 64, v * 6, 64, 6, 2) + 0.15 * pnoise(u * 9, v * 2, 9, 2, 3);
      put(0, x, y, 0.35 + 0.65 * Math.pow(n, 2.2), 0.42 + 0.58 * n); }
    // 1 foam: lumps and lacing
    { const n = 0.55 * pnoise(u * 7, v * 7, 7, 7, 4) + 0.3 * pnoise(u * 19, v * 19, 19, 19, 5) + 0.15 * pnoise(u * 47, v * 47, 47, 47, 6);
      put(1, x, y, 0.82 + 0.18 * n, sm(0.4, 0.68, n)); }
    // 2 ripples: light streaks along the flow (u), glints
    { const n = 0.6 * pnoise(u * 3, v * 14, 3, 14, 7) + 0.4 * pnoise(u * 7, v * 31, 7, 31, 8);
      const b = 0.06 + 0.3 * sm(0.55, 0.85, n) + 0.25 * sm(0.8, 0.9, n); put(2, x, y, b, 0.72 + 0.25 * b); }
    // 3 drips: a thin run down the middle of each quarter, broken into drops
    { const xq = (u * 4) % 1, col = Math.exp(-Math.pow((xq - 0.5) / 0.09, 2)), k = Math.floor(u * 4);
      const drop = sm(0.55, 0.7, pnoise(v * 9, k * 3.1, 9, 64, 9)); put(3, x, y, 0.9, col * (0.18 + 0.82 * drop)); }
  }
  return { data: d, w: N * 4, h: N };
}

// (the ripples' heights as a small repeating picture, made with the same repeating noise: read four times a pixel it costs
// far less than working out the noise there)
export function paintRipples() {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N;
    const n = 0.55 * pnoise(u * 6, v * 6, 6, 6, 21) + 0.3 * pnoise(u * 13, v * 13, 13, 13, 22) + 0.15 * pnoise(u * 29, v * 29, 29, 29, 23);
    d[(y * N + x) * 4] = Math.round(n * 255); d[(y * N + x) * 4 + 3] = 255; }
  return { data: d, w: N, h: N };
}

// the water's surface over every vertex of the land's grid: where any of the four cells round a corner holds river
// water, their surface (averaged over those that do); elsewhere deep under the ground, where it is never seen
export const RIVER_VS = HEADER + `
uniform sampler2D uLand, uRiv; uniform float uM, uL, uExag; uniform mat4 uVP;
out vec2 vUv; out vec3 vPos; out float vValid, vDepth, vSteep; out vec2 vFlow;
float hAt(ivec2 c, int n) { c = clamp(c, ivec2(0), ivec2(n - 1)); vec4 l = texelFetch(uLand, c, 0); return l.r + l.g; }
void main() {
  int M = int(uM), i = gl_VertexID % M, j = gl_VertexID / M;
  vec2 uv = vec2(float(i), float(j)) / (uM - 1.0);
  int n = textureSize(uLand, 0).x;
  vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q);
  float h = mix(mix(hAt(b, n), hAt(b + ivec2(1, 0), n), f.x), mix(hAt(b + ivec2(0, 1), n), hAt(b + ivec2(1, 1), n), f.x), f.y);
  float ws = 0.0, lv = 0.0, st = 0.0, real = 0.0; vec2 fl = vec2(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1); vec4 r = texelFetch(uRiv, clamp(b + o, ivec2(0), ivec2(n - 1)), 0);
    float w = max((o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y), 1e-3);
    if (r.r > -500.0) { ws += w; lv += w * r.r; fl += w * r.gb; st += w * abs(r.a); real += r.a >= 0.0 ? w : 0.0; }
  }
  // (no water here: the vertex goes well under the ground, where the land hides it before it is shaded; no fragment is
  // thrown away in the shader, so the graphics card can skip hidden ones early)
  float y = ws > 0.0 ? lv / ws : h - 40.0;
  vValid = ws > 0.0 ? 1.0 : 0.0; vDepth = y - h; vFlow = ws > 0.0 ? fl / ws : vec2(0.0); vSteep = ws > 0.0 ? st / ws : 0.0;
  vUv = uv; vPos = vec3((uv.x - 0.5) * uL, y * uExag, (uv.y - 0.5) * uL);
  // (falling water leaps out from the face it falls down, up to 3 m: on a cliff the water's surface and the rock are
  // otherwise only a hand's breadth apart, and the rock hid it; up close the rough rock still may: the rock is painted
  // with the fall too, view.js)
  if (ws > 0.0 && real > 0.0) vPos.xz += vFlow * (real / ws) * min(3.0, 0.3 * vSteep);
  gl_Position = uVP * vec4(vPos, 1.0);
}`;

export const RIVER_FS = HEADER + NOISE + `
uniform sampler2D uLgt, uWaterPic, uRip; uniform vec3 uSun, uEye, uSunCol, uHaze, uSkyTop, uSkyLow; uniform float uTime, uL, uExag, uWarm, uSat; uniform int uMode;
in vec2 vUv; in vec3 vPos; in float vValid, vDepth, vSteep; in vec2 vFlow; out vec4 o;
// (Mathwood's skyAt, cloudSky.js SKY_GLSL, as its LITE form draws it: from the horizon's colour up to the zenith's)
vec3 skyAt(vec3 dir) { float up = pow(clamp(dir.y, 0.0, 1.0), 0.55); return mix(uSkyLow, uSkyTop, up); }
// (a picture of the Water Wheel Lab's water sheet: tile 0 falling sheet, 1 foam, 2 ripples; x brightness, y solidness)
vec2 pic(float tile, vec2 uv) { vec2 t = fract(uv); return texture(uWaterPic, vec2((tile + 0.004 + t.x * 0.992) * 0.25, t.y)).rg; }
// (the ripples' height in metres: long low swells and finer wrinkles on them; the finest left out where a pixel is wider)
float ripH(vec2 p, float fine) { return 0.06 * texture(uRip, p / 9.0).r + fine * 0.012 * texture(uRip, p / 2.3 + 0.37).r; }
void main() {
  vec3 P = vec3(vPos.x, vPos.y / uExag, vPos.z);
  float fp = length(fwidth(P)), d = vDepth;
  vec2 fl = vFlow; float fll = length(fl); fl = fll > 1e-3 ? fl / fll : vec2(0.0);
  float s = vSteep, speed = clamp(0.45 + 3.2 * sqrt(s), 0.45, 4.5);
  // two phases of the pattern, each carried downstream for 1.6 s and faded out as the other fades in
  float T = 1.6, t0 = fract(uTime / T), t1 = fract(uTime / T + 0.5), w0 = 1.0 - abs(2.0 * t0 - 1.0), w1 = 1.0 - w0;
  vec2 p0 = P.xz - fl * speed * T * t0, p1 = P.xz - fl * speed * T * t1 + vec2(3.7, 1.9);
  // ripples: a normal from the pattern (lost with distance, where a pixel is wider than the ripples)
  float e = 0.08, fine = 1.0 - smoothstep(0.01, 0.05, fp), k = (1.0 - smoothstep(0.1, 0.8, fp)) * (0.8 + 1.6 * smoothstep(0.0, 0.3, s));
  float a0 = ripH(p0, fine), a1 = ripH(p1, fine);
  vec2 g = w0 * vec2(ripH(p0 + vec2(e, 0.0), fine) - a0, ripH(p0 + vec2(0.0, e), fine) - a0) + w1 * vec2(ripH(p1 + vec2(e, 0.0), fine) - a1, ripH(p1 + vec2(0.0, e), fine) - a1);
  vec3 N = normalize(vec3(-g.x / e * k, 1.0, -g.y / e * k));
  vec3 V = normalize(uEye - vPos), sunD = normalize(uSun);
  vec2 L = texture(uLgt, vUv).rg;
  // the water's own colour: dark green-brown, lit by the land's baked sun and sky where it lies; shallow water lets its
  // dark bed show (the land under it is drawn already, wet and dark)
  float lit = 0.35 + 0.65 * (0.55 * L.g + 0.45 * L.r * max(sunD.y, 0.0) * 1.4);
  vec3 body = mix(vec3(0.17, 0.25, 0.21), vec3(0.06, 0.13, 0.13), smoothstep(0.2, 1.6, d)) * lit;
  // white water where it runs steep, falling water down a face; a little foam where it is shallow and quick
  float white = smoothstep(0.06, 0.3, s), fall = smoothstep(0.45, 1.1, s);
  // (the foam picture smeared along the flow, four looks a metre apart, so the foam lies in streaks down the river)
  float sf0 = 0.0, sf1 = 0.0;
  for (int k = 0; k < 4; k++) { vec2 dk = fl * float(k) * 1.1; sf0 += pic(1.0, (p0 + dk) / 5.0).y; sf1 += pic(1.0, (p1 + dk) / 5.0).y; }
  float fv = smoothstep(0.15, 0.85, (w0 * sf0 + w1 * sf1) * 0.25);
  float foam = fv * clamp(white * 1.2 + 0.3 * (1.0 - smoothstep(0.0, 0.12, d)) * smoothstep(0.02, 0.1, s), 0.0, 1.0) * 0.85;
  // (the falling sheet: streaks down the face, sliding down as the water falls; Mathwood's froth streaks)
  float st = 0.6 * gnoise(vec2((P.x + P.z) * 0.9, P.y * 0.8 + uTime * 3.0), 861u) + 0.4 * gnoise(vec2((P.x - P.z) * 2.1, P.y * 2.0 + uTime * 5.0), 862u);
  vec2 sh = pic(0.0, vec2((P.x + P.z) / 2.2, P.y / 3.0 + uTime * 1.2));
  float froth = clamp(fall * (0.65 + 0.35 * sh.x + 0.25 * st) + foam, 0.0, 1.0);
  // the sky and the sun mirrored in it (none in the froth)
  float fres = (0.03 + 0.97 * pow(1.0 - max(dot(V, N), 0.0), 5.0)) * (1.0 - froth);
  // (low down the river mirrors its own banks and the forest, not the sky: a valley's sides stand up round it. How much
  // sky it sees is the land's baked sky light where it lies)
  vec3 R = reflect(-V, N), refl = mix(vec3(0.06, 0.09, 0.05) * (0.5 + 0.5 * lit), skyAt(vec3(R.x, max(R.y, 0.02), R.z)), smoothstep(0.03, 0.35, R.y) * (0.35 + 0.65 * L.g));
  float glint = pow(max(dot(R, sunD), 0.0), 260.0) * 2.5 * L.r * (1.0 - froth) * (1.0 - smoothstep(60.0, 600.0, length(uEye - vPos)));
  vec3 col = mix(body, refl, fres) + uSunCol * glint;
  col = mix(col, vec3(0.86, 0.90, 0.92) * (0.55 + 0.45 * lit), froth);
  // how much of the bed shows through: shallow edges clear, deep or white water solid
  float a = max(mix(0.62, 0.95, smoothstep(0.05, 1.0, d)), max(froth, fres));
  a *= smoothstep(0.004, 0.05, d);
  if (uMode == 1) { col = mix(vec3(0.16, 0.24, 0.20), vec3(0.88), froth); }
  // the same haze with distance as the land
  float dist = length(uEye - vPos), hzF = 1.0 - exp(-max(0.0, dist - uL * (uWarm > 0.5 ? 0.4 : 0.9)) / (uL * (uWarm > 0.5 ? 2.0 : 2.5)));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.35 * hzF);
  col = mix(col, uHaze, (uWarm > 0.5 ? 0.7 : 0.75) * hzF);
  if (uSat != 1.0 && uMode == 0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, a);
}`;

// (only the squares of the land's grid with river water in them or round them are drawn: drawing the whole grid a second
// time cost as much as the land itself up close, nearly all of it hidden under the ground)
export function riverQuads(data, n, m) {
  const q = [], s = n / (m - 1);
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) {
    let wet = false;
    for (let y = Math.floor(j * s); y < Math.max(Math.floor(j * s) + 1, Math.floor((j + 1) * s)) && !wet; y++) for (let x = Math.floor(i * s); x < Math.max(Math.floor(i * s) + 1, Math.floor((i + 1) * s)); x++) if (data[(y * n + x) * 4] > -500) { wet = true; break; }
    if (!wet) continue;
    const a = j * m + i, b = a + 1, c = a + m, d = c + 1; q.push(a, c, b, b, c, d);
  }
  return new Uint32Array(q);
}

// the water drawn: makeRiverWater(G, setU) once; then draw(d, o, m) after the land with its depth kept
export function makeRiverWater(G, setU) {
  const gl = G.gl, prog = G.prog(RIVER_FS, RIVER_VS);
  let pic = null, rip = null, ibo = null, iboOf = null, iboM = 0, count = 0;
  return function draw(d, o, m) {
    if (!d.river || !d.riverData || !(o.mode === 0 || o.mode === 1)) return 0;
    if (iboOf !== d.riverData || iboM !== m) { const idx = riverQuads(d.riverData, d.n, m); if (!ibo) ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); count = idx.length; iboOf = d.riverData; iboM = m; }
    if (!count) return 0;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    if (!pic) { const p = paintWater(); pic = G.tex(p.w, p.h, 'rgba8', { linear: true, data: p.data, wrap: true }); const r = paintRipples(); rip = G.tex(r.w, r.h, 'rgba8', { linear: true, data: r.data, wrap: true }); }
    gl.useProgram(prog.p);
    setU(prog, { uLand: d.land, uRiv: d.river, uLgt: d.lgt, uWaterPic: pic, uRip: rip, uM: m, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: o.sun, uEye: o.cam.eye, uSunCol: o.sunCol || [1, 0.93, 0.84],
      uHaze: o.haze || [0.68, 0.70, 0.86], uSkyTop: [0.66, 0.75, 0.84], uSkyLow: [0.83, 0.87, 0.90], uTime: o.time || 0, uWarm: o.warm === false ? 0 : 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1, uMode: o.mode });
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    return 1;
  };
}
