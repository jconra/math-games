// THE SKY (a shared tool, not part of either game): the sky's colour worked out from the sun through the air, clouds
// in layers lit by the sun, sun rays, the light a scene's land needs to match, and the sky baked to a skybox. Plain
// WebGL2 and no library, so the Erosion Lab (plain WebGL2 too) can draw the same sky on its own context.
//
//   import { makeSky, SKY_DEFAULTS, sunPath } from '../sky/sky.js';
//   const sky = makeSky(gl, { quality: 'normal' });          // 'phone' | 'normal' | 'high'
//   each frame:
//     sky.update(settings, seconds)                           // the sun, the air, the layers; the light is redone here
//     sky.clouds(view)                                         // the clouds, at a lower size, smoothed over frames
//     <bind your HDR target (RGBA16F) with a depth texture>; sky.drawSky(view)
//     <draw your land: sky.LAND_GLSL in its shader, sky.bindLand(prog, firstUnit) for its textures and numbers>
//     sky.post(view, hdrTex, depthTex, width, height)        // rays, glow, exposure, tone, to the screen
//   sky.light()      -> { sunDir, sun, sunClear, fill, fog, cloudShade, exposure } as numbers (linear colour)
//   sky.bakeCube(size), sky.bakeEquirect(width) -> pictures (8 bit, tone as on screen) and the light that goes with them
//   view = skyView(yaw, pitch, fovY, aspect)  (yaw: compass degrees as radians, 0 north = -z, east = +x; y up)
//
// How it works. The air: three small tables worked out on the graphics card whenever the sun or the air changes (as in
// Hillaire's 2020 sky): how much light gets through the air along any line (transmittance), the light scattered many
// times over, and the sky's colour in every direction seen from the ground. The clouds: each volume layer (small puffs,
// heaped clouds, the storm deck) is a shell round the earth between its base and its top, its density made from 3D noise
// (cells for the puffs, billows for the heaped ones) under a 2D "weather" pattern that says where the layer is thick or
// clear; marched from the eye, each step lit by the sun through the cloud toward it (a few steps toward the sun), with
// the light scattered forward round the sun (bright edges toward it), several bounces cheaply (Wrenninge's octaves),
// and the sky's light from above and from the horizon below (warm undersides when the sun is low and the horizon glows).
// The sunlight reaching a cloud is the sun through the air to that point, so a low sun lights clouds orange and red,
// and clouds high up stay lit after the sun has set on the ground. The high wisps are one thin sheet, worked out per
// pixel. Far clouds fade into the haze. The land gets: the sun's colour where it stands (through the air and under the
// clouds' shadows, a map seen from the sun), the sky's fill from every direction (a small map of the whole sky with its
// clouds, blurred into the light a surface facing each way gets), and the haze colour toward every direction.

const D2R = Math.PI / 180;

// ---- settings (heights and sizes in km, wind in m/s, directions compass degrees) ----
export const SKY_DEFAULTS = {
  sun: { time: 12, turn: 0, size: 1, glow: 1 },
  air: { haze: 1, blue: 1, ozone: 1, ground: 1.6 },
  cirrus: { on: false, cover: 0.45, density: 0.6, height: 8.5, size: 4, wind: 25, dir: 250, streak: 0.6 },
  alto: { on: false, cover: 0.5, density: 1, height: 4.2, depth: 0.45, size: 0.7, wind: 12, dir: 250, gap: 0, seed: 0, rows: 0.35, patches: 0.6 },
  cumulus: { on: true, cover: 0.3, density: 1, height: 1.4, depth: 2.2, size: 1.6, wind: 8, dir: 250, gap: 0, seed: 0, towers: 0.5 },
  storm: { on: false, cover: 0.9, density: 1, height: 2.0, depth: 2.6, size: 4.5, wind: 10, dir: 250, gap: 0, seed: 0, lumps: 0.6 },
  rays: { on: true, strength: 1, length: 0.9 },
  look: { exposure: 0, vivid: 1.1, contrast: 0.25, balance: 0 },
  land: { haze: 1, cloudShadows: true },
};
export const LAYERS = ['cirrus', 'alto', 'cumulus', 'storm'];

// the sun's path through a day (38° north, early summer: highest 70° at noon in the south, up at 5:01 in the
// north-east, down at 18:58 in the north-west). `turn` turns the whole path round, so the sun can be put in any direction at any time.
const LAT = 38 * D2R, DEC = 18 * D2R;
export function sunPath(time, turn = 0) {
  const H = (time - 12) / 12 * Math.PI;
  const el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H));
  const az = Math.atan2(-Math.cos(DEC) * Math.sin(H), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H));
  return { el: el / D2R, az: (((az / D2R + turn) % 360) + 360) % 360 };
}
// the time of day the sun stands at a height (morning or afternoon side)
export function timeForHeight(el, afternoon) {
  const c = (Math.sin(el * D2R) - Math.sin(LAT) * Math.sin(DEC)) / (Math.cos(LAT) * Math.cos(DEC));
  const H = Math.acos(Math.max(-1, Math.min(1, c))) * 12 / Math.PI;
  return afternoon ? 12 + H : 12 - H;
}
export const NOON_HEIGHT = sunPath(12).el;
export function dirFrom(el, az) { const e = el * D2R, a = az * D2R; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }
export function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; }

// ---- small matrices (column-major, as WebGL takes them) ----
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
}
// the camera's turn alone (no position), looking along yaw/pitch (yaw 0 = north = -z, clockwise from above)
export function viewRot(yaw, pitch) {
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
}
export function invert(m) {
  const a = m, o = new Float32Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5];
  const b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12];
  const b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return o; det = 1 / det;
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
  return o;
}
export function skyView(yaw, pitch, fovY, aspect) {
  const vp = mul(perspective(fovY, aspect, 0.1, 10), viewRot(yaw, pitch));
  return { vp, inv: invert(vp), fwd: [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)] };
}

// ---- the shaders ----
const HEADER = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
`;
const FULL_VS = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

// the air: densities, the tables' layouts, the ways in from a direction
const ATMO = `
const float PI = 3.14159265, RG = 6360.0, RT = 6460.0;
uniform vec3 uRay, uOzo, uSunDir, uSunE; uniform float uMie, uMieG, uH0;
void densities(float h, out vec3 sR, out float sM, out vec3 ext) {
  h = max(h, 0.0);
  float dR = exp(-h / 8.0), dM = exp(-h / 1.2), dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  sR = uRay * dR; sM = uMie * dM; ext = sR + vec3(sM * 1.11) + uOzo * dO;
}
// the nearest hit ahead of o (from the sphere's centre) on a sphere of radius R; -1 when none
float sphereHit(vec3 o, vec3 d, float R) {
  float b = dot(o, d), c = dot(o, o) - R * R, q = b * b - c;
  if (q < 0.0) return -1.0;
  float s = sqrt(q), t0 = -b - s, t1 = -b + s;
  return t0 > 0.0 ? t0 : (t1 > 0.0 ? t1 : -1.0);
}
vec2 transUv(float r, float mu) {
  float H = sqrt(RT * RT - RG * RG), rho = sqrt(max(r * r - RG * RG, 0.0));
  float q = r * r * (mu * mu - 1.0) + RT * RT, d = max(0.0, -r * mu + sqrt(max(q, 0.0)));
  float dMin = RT - r, dMax = rho + H;
  vec2 uv = vec2((d - dMin) / (dMax - dMin), rho / H);
  return vec2(0.5 / 256.0, 0.5 / 64.0) + uv * vec2(255.0 / 256.0, 63.0 / 64.0);
}
// the sunlight through the air to a point at radius r, the sun at cos mu from its up; dark below its horizon (softly,
// over the sun's own width)
vec3 transmit(sampler2D T, float r, float mu) {
  float muH = -sqrt(max(1.0 - (RG * RG) / (r * r), 0.0));
  return texture(T, transUv(r, mu)).rgb * smoothstep(muH - 0.0045, muH + 0.0045, mu);
}
vec2 msUv(float h, float muS) { return vec2(0.5 / 32.0, 0.5 / 32.0) + vec2(muS * 0.5 + 0.5, clamp(h / (RT - RG), 0.0, 1.0)) * (31.0 / 32.0); }
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5)); }
// the sky table: x round the compass (from north, clockwise), y up from straight down to straight up, finer near the horizon
vec2 svUv(vec3 d) {
  float A = atan(d.x, -d.z) / (2.0 * PI), el = asin(clamp(d.y, -1.0, 1.0));
  float s = sign(el) * sqrt(abs(el) / (0.5 * PI));
  return vec2(fract(A), 0.5 + 0.5 * s * (127.0 / 128.0));
}
vec3 svDir(vec2 uv) {
  float A = uv.x * 2.0 * PI, s = (uv.y - 0.5) * 2.0 * (128.0 / 127.0), el = sign(s) * s * s * 0.5 * PI;
  return vec3(sin(A) * cos(el), sin(el), -cos(A) * cos(el));
}
// three.js's equirectangular layout (u = 0.5 looks along +x), so a baked picture loads there as it is
vec3 eqDir(vec2 uv) { float ph = (uv.x - 0.5) * 2.0 * PI, el = (uv.y - 0.5) * PI; return vec3(cos(ph) * cos(el), sin(el), sin(ph) * cos(el)); }
vec2 eqUv(vec3 d) { return vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

// ray directions for a pass: 0 the screen (inverse view), 1 the sky table, 2 equirectangular, 3 a cube face (as three.js
// shows a cube of six pictures: GL's face layout, the x mirrored)
const RAYDIR = `
uniform int uMode, uFace; uniform mat4 uInv; uniform vec2 uRes;
vec3 rayDir(vec2 uv) {
  if (uMode == 1) return svDir(uv);
  if (uMode == 2) return eqDir(uv);
  if (uMode == 3) {
    float sc = uv.x * 2.0 - 1.0, tc = (1.0 - uv.y) * 2.0 - 1.0;
    vec3 e = uFace == 0 ? vec3(1.0, -tc, -sc) : uFace == 1 ? vec3(-1.0, -tc, sc) : uFace == 2 ? vec3(sc, 1.0, tc) : uFace == 3 ? vec3(sc, -1.0, -tc) : uFace == 4 ? vec3(sc, -tc, 1.0) : vec3(-sc, -tc, -1.0);
    e = normalize(e); return vec3(-e.x, e.y, e.z);
  }
  vec4 c = uInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return normalize(c.xyz / c.w);
}`;

// ---- making the noise (once) ----
const NOISE_LIB = `
uint h32(uint x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
vec3 hash3(ivec3 c, uint s) { uint h = h32(uint(c.x) + h32(uint(c.y) + h32(uint(c.z) + s * 1013u))); uint g = h32(h ^ 0x9e3779b9U);
  return vec3(float(h & 65535u), float(h >> 16), float(g & 65535u)) / 65535.0; }
ivec3 wrap(ivec3 c, int P) { return ((c % P) + P) % P; }
ivec3 wrap3(ivec3 c, ivec3 P) { return ((c % P) + P) % P; }
// (gradient noise that repeats every P cells along each axis)
float perlin3(vec3 p, ivec3 P, uint s) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float v[8];
  for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2); vec3 g = normalize(hash3(wrap3(i + o, P), s) * 2.0 - 1.0 + 1e-4); v[k] = dot(g, f - vec3(o)); }
  return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y), mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z);
}
float perlin(vec3 p, int P, uint s) { return perlin3(p, ivec3(P), s); }
float worley(vec3 p, int P, uint s) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec3 o = ivec3(x, y, z); vec3 q = vec3(o) + hash3(wrap(i + o, P), s) - f; d = min(d, dot(q, q));
  }
  return clamp(1.0 - sqrt(d), 0.0, 1.0);
}
float wfbm(vec3 p, int P, uint s) { return worley(p * float(P), P, s) * 0.625 + worley(p * float(P * 2), P * 2, s + 1u) * 0.25 + worley(p * float(P * 4), P * 4, s + 2u) * 0.125; }
float pfbm(vec3 p, int P, int oct, uint s) { float a = 1.0, t = 0.0, n = 0.0; int q = P; for (int k = 0; k < 8; k++) { if (k >= oct) break; t += perlin(p * float(q), q, s + uint(k)) * a; n += a; a *= 0.5; q *= 2; } return t / n; }
float remap(float v, float a, float b, float c, float d) { return c + (v - a) * (d - c) / (b - a); }
`;
const SHAPE_FS = HEADER + NOISE_LIB + `
uniform float uZ, uN; uniform int uKind; out vec4 o;
void main() {
  vec3 p = vec3(gl_FragCoord.xy / uN, (uZ + 0.5) / uN);
  if (uKind == 0) {
    float pf = clamp(pfbm(p, 4, 5, 11u) * 0.9 + 0.5, 0.0, 1.0);
    float w4 = wfbm(p, 4, 21u);
    o = vec4(clamp(remap(pf, w4 - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0), w4, wfbm(p, 8, 31u), wfbm(p, 16, 41u));
  } else o = vec4(wfbm(p, 2, 51u), wfbm(p, 4, 61u), wfbm(p, 8, 71u), 1.0);
}`;
// the weather pattern (2D, tiles): r where heaped clouds gather, g where they tower, b the wisps' fibres, a where the
// small puffs lie in patches
const WEATHER_FS = HEADER + NOISE_LIB + `
uniform float uN; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uN; vec3 p = vec3(uv, 0.37);
  float r = pfbm(p, 4, 6, 101u) * 1.3 + 0.5;
  float g = pfbm(p, 8, 4, 111u) * 1.3 + 0.5;
  // fibres: ridged noise stretched 1:6, bent by a slower noise
  vec2 w = vec2(pfbm(p + 0.13, 3, 3, 121u), pfbm(p + 0.71, 3, 3, 131u)) * 0.12;
  vec3 q = vec3(uv + w, 0.61);
  float f = 0.0, a = 0.5, n = 0.0;
  for (int k = 0; k < 5; k++) { int P = 2 << k; float v = 1.0 - abs(perlin3(vec3(q.x * float(P), q.y * float(P * 6), 0.5 + float(k)), ivec3(P, P * 6, 64), 141u + uint(k))); f += v * v * a; n += a; a *= 0.55; }
  // (each octave repeats every P cells across and 6P along, so the pattern tiles)
  float pa = pfbm(p + 0.29, 6, 5, 151u) * 1.3 + 0.5;
  o = vec4(clamp(r, 0.0, 1.0), clamp(g, 0.0, 1.0), clamp(f / n, 0.0, 1.0), clamp(pa, 0.0, 1.0));
}`;

// ---- the air's tables ----
const TRANS_FS = HEADER + ATMO + `
out vec4 o;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / vec2(255.0, 63.0);
  float H = sqrt(RT * RT - RG * RG), rho = H * uv.y, r = sqrt(rho * rho + RG * RG);
  float dMin = RT - r, dMax = rho + H, d = dMin + uv.x * (dMax - dMin);
  float mu = d <= 0.0 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  vec3 ro = vec3(0.0, r, 0.0), dir = vec3(sqrt(1.0 - mu * mu), mu, 0.0);
  float tMax = sphereHit(ro, dir, RT); vec3 od = vec3(0.0);
  for (int i = 0; i < 40; i++) { float t = tMax * (float(i) + 0.5) / 40.0; vec3 sR; float sM; vec3 e; densities(length(ro + dir * t) - RG, sR, sM, e); od += e; }
  o = vec4(exp(-od * tMax / 40.0), 1.0);
}`;
const MS_FS = HEADER + ATMO + `
uniform sampler2D uTrans; out vec4 o;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / 31.0;
  float muS = uv.x * 2.0 - 1.0, h = uv.y * (RT - RG);
  vec3 ro = vec3(0.0, RG + max(h, 0.01), 0.0), sun = vec3(sqrt(1.0 - muS * muS), muS, 0.0);
  vec3 L = vec3(0.0), F = vec3(0.0);
  const int SQ = 8;
  for (int a = 0; a < SQ; a++) for (int b = 0; b < SQ; b++) {
    float z = 1.0 - 2.0 * (float(a) + 0.5) / float(SQ), ph = 2.0 * PI * (float(b) + 0.5) / float(SQ), s = sqrt(1.0 - z * z);
    vec3 d = vec3(s * cos(ph), z, s * sin(ph));
    float tG = sphereHit(ro, d, RG), tT = sphereHit(ro, d, RT), tM = tG > 0.0 ? tG : tT;
    vec3 T = vec3(1.0), Li = vec3(0.0), Fi = vec3(0.0); float dt = tM / 20.0;
    for (int i = 0; i < 20; i++) {
      vec3 p = ro + d * (float(i) + 0.5) * dt; float r = length(p);
      vec3 sR; float sM; vec3 e; densities(r - RG, sR, sM, e);
      vec3 sc = sR + vec3(sM), Ts = transmit(uTrans, r, dot(p / r, sun));
      vec3 ex = exp(-e * dt), Sint = (sc * Ts / (4.0 * PI)) * (1.0 - ex) / max(e, vec3(1e-6)), Fint = sc * (1.0 - ex) / max(e, vec3(1e-6));
      Li += T * Sint; Fi += T * Fint; T *= ex;
    }
    if (tG > 0.0) { vec3 p = ro + d * tG, n = normalize(p); Li += T * transmit(uTrans, RG, dot(n, sun)) * max(dot(n, sun), 0.0) * 0.3 / PI; }
    L += Li; F += Fi;
  }
  L /= float(SQ * SQ); F /= float(SQ * SQ);
  o = vec4(L / max(1.0 - F, vec3(1e-3)), 1.0);
}`;
// the sky as seen from the ground, every direction (and the hazy ground below the horizon)
const SKYVIEW_FS = HEADER + ATMO + `
uniform sampler2D uTrans, uMS; out vec4 o;
void main() {
  vec3 d = svDir(gl_FragCoord.xy / vec2(256.0, 128.0));
  vec3 ro = vec3(0.0, RG + uH0, 0.0);
  float tG = sphereHit(ro, d, RG), tT = sphereHit(ro, d, RT), tM = tG > 0.0 ? tG : tT;
  float c = dot(d, uSunDir), pR = 3.0 / (16.0 * PI) * (1.0 + c * c), pM = hg(c, uMieG);
  vec3 L = vec3(0.0), T = vec3(1.0); float tp = 0.0; const int N = 36;
  for (int i = 1; i <= N; i++) {
    float t = tM * pow(float(i) / float(N), 2.0), dt = t - tp, tm = (t + tp) * 0.5; tp = t;
    vec3 p = ro + d * tm; float r = length(p), muS = dot(p / r, uSunDir);
    vec3 sR; float sM; vec3 e; densities(r - RG, sR, sM, e);
    vec3 Ts = transmit(uTrans, r, muS), ms = texture(uMS, msUv(r - RG, muS)).rgb;
    vec3 S = Ts * (sR * pR + sM * pM) + ms * (sR + vec3(sM));
    vec3 ex = exp(-e * dt); L += T * S * (1.0 - ex) / max(e, vec3(1e-6)); T *= ex;
  }
  if (tG > 0.0) { vec3 p = ro + d * tG, n = normalize(p); float mu = dot(n, uSunDir);
    L += T * (transmit(uTrans, RG, mu) * max(mu, 0.0) + texture(uMS, msUv(0.0, mu)).rgb * 0.6) * 0.18 / PI; }
  o = vec4(L * uSunE, 1.0);
}`;

// ---- the clouds ----
// layers in uLa/uLb/uLc/uLd, lowest first: a (cover, extinction /km, base km above sea, depth km), b (size km, drift x,
// drift z, on), c (kind 0 puffs 1 heaped 2 deck, steps, patches|towers|lumps, rows), d (wind dir cos, sin, clear past
// km toward the sun (0: no end), -)
const CLOUD_LIB = `
uniform sampler2D uTrans, uSV, uWeather; uniform highp sampler3D uShape, uDetail;
uniform vec4 uLa[3], uLb[3], uLc[3], uLd[3];
uniform vec4 uCi, uCiB, uCiC;    // wisps: (cover, density, height km above sea, size km), (drift x, drift z, wind angle, on), (streak, -, -, -)
uniform float uHazeKm;
vec3 C0() { return vec3(0.0, -(RG + uH0), 0.0); }
float remap(float v, float a, float b, float c, float d) { return c + (v - a) * (d - c) / (b - a); }
vec3 skyAt(vec3 d) { return texture(uSV, svUv(d)).rgb; }
float hazeDist(float d, float se) { return 2.0 / se * (1.0 - exp(-d * se / 2.0)); }
float density(int k, vec3 p, float h, bool full) {
  vec4 A = uLa[k], B = uLb[k], Cc = uLc[k], Dd = uLd[k];
  float hf = (h - A.z) / A.w;
  if (hf <= 0.0 || hf >= 1.0) return 0.0;
  int kind = int(Cc.x + 0.5);
  vec2 xz = p.xz + B.yz; float size = B.x;
  // (the wind's frame: x along it)
  vec2 wx = vec2(Dd.x * xz.x + Dd.y * xz.y, -Dd.y * xz.x + Dd.x * xz.y);
  float d, gapK = 1.0;
  // (a layer that ends this far off toward the sun, its edge ragged, so a low sun shines in under it)
  if (Dd.z > 0.0) { vec2 sx = normalize(uSunDir.xz + 1e-5); float g = dot(p.xz, sx) + (texture(uWeather, p.xz / 90.0 + 0.17).g - 0.5) * 40.0; gapK = smoothstep(Dd.z + 10.0, Dd.z - 6.0, g); if (gapK <= 0.0) return 0.0; }
  if (kind == 0) {
    // small puffs in rows (a mackerel sky), in patches
    float pa = texture(uWeather, xz / (size * 40.0) + 0.31).a;
    float lc = clamp(A.x + (pa - 0.5) * 2.2 * Cc.z, 0.0, 1.0) * gapK;
    if (lc < 0.01) return 0.0;
    vec3 q = vec3(wx.x * (1.0 - 0.55 * Cc.w), hf * 0.35, wx.y) / size;
    vec4 s = texture(uShape, q * 0.25);
    float cells = s.g * 0.75 + s.b * 0.25;
    float grad = smoothstep(0.0, 0.4, hf) * smoothstep(1.0, 0.5, hf);
    d = remap(cells * grad, 1.0 - lc, 1.0, 0.0, 1.0);
    if (d <= 0.0) return 0.0;
    if (full) { vec4 n = texture(uDetail, q * 1.8); float f = n.r * 0.625 + n.g * 0.25 + n.b * 0.125; d = remap(d, f * 0.45, 1.0, 0.0, 1.0); }
  } else if (kind == 1) {
    // heaped clouds: flat bases, rounded towering tops, gathered in groups
    vec4 w = texture(uWeather, xz / (size * 18.0));
    float lc = clamp(A.x + (w.r - 0.5) * 0.7, 0.0, 1.0) * gapK;
    if (lc < 0.01) return 0.0;
    vec3 q = vec3(xz.x, h - A.z, xz.y) / size;
    vec4 s = texture(uShape, q * 0.25);
    float wf = s.g * 0.625 + s.b * 0.25 + s.a * 0.125, base = clamp(remap(s.r, wf - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0);
    float top = mix(0.3, 1.0, clamp(lc * 0.8 + (w.g - 0.5) * 1.6 * Cc.z + 0.2 * Cc.z, 0.0, 1.0));
    float grad = smoothstep(0.0, 0.05, hf) * smoothstep(top, top * 0.45, hf);
    d = remap(base * grad, 1.0 - lc, 1.0, 0.0, 1.0) * lc;
    if (d <= 0.0) return 0.0;
    if (full) { vec4 n = texture(uDetail, q * 2.6); float f = n.r * 0.625 + n.g * 0.25 + n.b * 0.125; f = mix(f, 1.0 - f, clamp(hf * 5.0, 0.0, 1.0)); d = remap(d, f * 0.4, 1.0, 0.0, 1.0); }
  } else {
    // the storm deck: nearly all cover, a lumpy underside, an edge toward the sun when it has a gap
    vec4 w = texture(uWeather, xz / (size * 12.0) + 0.53);
    float lc = clamp(A.x + (w.r - 0.5) * 0.9, 0.0, 1.0) * gapK;
    if (lc < 0.01) return 0.0;
    vec3 q = vec3(xz.x, (h - A.z) * 1.6, xz.y) / size;
    vec4 s = texture(uShape, q * 0.25);
    float wf = s.g * 0.625 + s.b * 0.25 + s.a * 0.125, base = clamp(remap(s.r, wf - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0);
    float hb = (1.0 - s.g) * 0.4 * Cc.z;
    float grad = smoothstep(hb, hb + 0.1, hf) * smoothstep(1.0, 0.7, hf);
    d = remap(mix(base, 1.0, 0.45) * grad, 1.0 - lc, 1.0, 0.0, 1.0) * lc;
    if (d <= 0.0) return 0.0;
    if (full) { vec4 n = texture(uDetail, q * 1.4); float f = n.r * 0.625 + n.g * 0.25 + n.b * 0.125; d = remap(d, f * 0.3, 1.0, 0.0, 1.0); }
  }
  return max(d, 0.0) * A.y;
}
// the wisps: one thin sheet, fibres streaked along the wind
vec4 wisps(vec3 dir, vec3 sky, vec3 ambTop) {
  if (uCiB.w < 0.5 || dir.y < -0.01) return vec4(0.0);
  vec3 o = vec3(0.0, RG + uH0, 0.0); float t = sphereHit(o, dir, RG + uCi.z);
  if (t <= 0.0) return vec4(0.0);
  vec3 p = dir * t; vec2 xz = p.xz + uCiB.xy;
  float ca = cos(uCiB.z), sa = sin(uCiB.z); vec2 q = vec2(ca * xz.x + sa * xz.y, -sa * xz.x + ca * xz.y) / uCi.w;
  // (the fibres lie along x in the pattern; more streak: longer fibres)
  vec2 qs = q * vec2(mix(2.2, 0.45, uCiC.x), 1.0) * 0.035;
  float big = texture(uWeather, xz / (uCi.w * 30.0) + 0.77).g;
  float n = texture(uWeather, qs).b * 0.75 + texture(uWeather, qs * 2.7 + 0.4).b * 0.25;
  float lc = clamp(uCi.x + (big - 0.5) * 1.2, 0.0, 1.0);
  float d = clamp(remap(n, 1.0 - lc, 1.0, 0.0, 1.0), 0.0, 1.0); d *= d * uCi.y;
  float a = 1.0 - exp(-d * 2.5);
  vec3 up = normalize(p - C0());
  vec3 sun = transmit(uTrans, RG + uCi.z, dot(up, uSunDir)) * uSunE;
  float c = dot(dir, uSunDir);
  vec3 L = sun * (hg(c, 0.75) * 0.55 + hg(c, 0.1) * 0.45) * 2.2 + ambTop * 0.8;
  float f2 = exp(-hazeDist(t, max(dir.y, 0.0) + 0.002) / uHazeKm);
  return vec4(mix(sky * 0.85, L, f2) * a, a);
}
`;
const CLOUD_FS = HEADER + ATMO + RAYDIR + CLOUD_LIB + `
uniform sampler2D uLightA; uniform float uFrame, uStepMul; uniform int uLightSteps; out vec4 o;
float lightOD(int k, vec3 p) {
  float depth = uLa[k].w, st = depth * 0.05, od = 0.0; vec3 q = p;
  for (int j = 0; j < 8; j++) {
    if (j >= uLightSteps) break;
    q += uSunDir * st * 0.5;
    od += density(k, q, length(q - C0()) - RG, false) * st;
    q += uSunDir * st * 0.5; st *= 1.75;
  }
  return od;
}
float phase(float c, float k) { return mix(hg(c, 0.8 * k), hg(c, -0.25 * k), 0.35); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; vec3 dir = rayDir(uv);
  vec3 col = vec3(0.0); float T = 1.0;
  if (dir.y < -0.03) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float jit = fract(ign(gl_FragCoord.xy) + uFrame * 0.618034);
  vec3 sky = skyAt(dir), ro = vec3(0.0, RG + uH0, 0.0);
  float cosT = dot(dir, uSunDir);
  vec3 ambTop = texelFetch(uLightA, ivec2(4, 0), 0).rgb, ambBot = texelFetch(uLightA, ivec2(5, 0), 0).rgb;
  for (int k = 0; k < 3; k++) {
    if (uLb[k].w < 0.5) continue;
    float base = uLa[k].z, depth = uLa[k].w;
    float t0 = sphereHit(ro, dir, RG + base), t1 = sphereHit(ro, dir, RG + base + depth);
    if (t0 <= 0.0 || t1 <= t0) continue;
    float tG = sphereHit(ro, dir, RG); if (tG > 0.0 && tG < t0) continue;
    if (t0 > 260.0) continue;
    t1 = min(t1, t0 + max(depth * 30.0, 18.0));
    // (more steps where the path through the layer is long, toward the horizon: up to three times as many)
    float span = t1 - t0;
    int n = max(4, int(uLc[k].y * uStepMul * clamp(span / (depth * 5.0), 1.0, 3.0)));
    float dt = span / float(n);
    float t = t0 + dt * jit;
    vec3 lc = vec3(0.0); float Tl = 1.0, dw = 0.0, ws = 0.0;
    for (int i = 0; i < 300; i++) {
      if (i >= n || T * Tl < 0.01) break;
      vec3 p = dir * t; float h = length(p - C0()) - RG;
      float d = density(k, p, h, true);
      if (d > 0.002) {
        float hf = clamp((h - base) / depth, 0.0, 1.0);
        float od = lightOD(k, p);
        vec3 up = normalize(p - C0());
        vec3 sun = transmit(uTrans, RG + h, dot(up, uSunDir)) * uSunE;
        float ms = 0.0, a = 1.0, b = 1.0, c = 1.0;
        for (int m = 0; m < 3; m++) { ms += a * exp(-b * od) * phase(cosT, c); a *= 0.5; b *= 0.45; c *= 0.5; }
        // (light from the sky above and from the horizon and ground below, less the deeper in from each side)
        float sh = d / max(uLa[k].y, 1e-3);
        // (diffusing light: a thick cloud still lets a share of the sky's light through, about 1 / (1 + 0.11 x its depth in it))
        float tauUp = (1.0 - hf) * depth * uLa[k].y * 0.5, tauDn = hf * depth * uLa[k].y * 0.5;
        vec3 amb = ambTop / (1.0 + 0.11 * tauUp) + ambBot / (1.0 + 0.11 * tauDn);
        float powder = 1.0 - 0.5 * exp(-d * 0.6);
        vec3 S = (sun * ms * 3.2 * powder + amb) * d;
        float ex = exp(-d * dt);
        lc += Tl * S * (1.0 - ex) / d;
        dw += Tl * (1.0 - ex) * t; ws += Tl * (1.0 - ex);
        Tl *= ex;
      }
      t += dt;
    }
    if (ws > 0.0) {
      // (the haze between: the low hazy air the line passes through, not its whole length; most haze lies in the
      // lowest two kilometres, so a high cloud overhead is clear and one far off near the horizon fades)
      float dist = dw / ws, se = max(dir.y, 0.0) + 0.002, f = exp(-hazeDist(dist, se) / uHazeKm);
      lc = lc * f + sky * (1.0 - Tl) * (1.0 - f);
      col += T * lc; T *= Tl;
    }
  }
  o = vec4(col, T);
}`;
// the clouds smoothed over frames: this frame's (each pixel's steps start at a different point every frame) mixed into
// what was there, found where this direction was on the last frame's screen, kept within this frame's neighbours
const RESOLVE_FS = HEADER + `
uniform sampler2D uCur, uHist; uniform mat4 uInv, uPrevVP; uniform vec2 uRes; uniform float uBlend; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 cur = texelFetch(uCur, c, 0), lo = cur, hi = cur;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec4 s = texelFetch(uCur, clamp(c + ivec2(i, j), ivec2(0), ivec2(uRes) - 1), 0); lo = min(lo, s); hi = max(hi, s); }
  vec4 w = uInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w);
  vec4 pc = uPrevVP * vec4(d, 0.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5;
  if (uBlend >= 1.0 || pc.w <= 0.0 || any(lessThan(pu, vec2(0.0))) || any(greaterThan(pu, vec2(1.0)))) { o = cur; return; }
  vec4 h = clamp(texture(uHist, pu), lo, hi);
  o = mix(h, cur, uBlend);
}`;
// the whole sky in one pass: the air, the sun's disc, the wisps, the clouds
const SKY_FS = HEADER + ATMO + RAYDIR + CLOUD_LIB + `
uniform sampler2D uClouds, uLightA; uniform float uSunR, uDisc, uCloudsOn; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; vec3 d = rayDir(uv);
  vec3 col = skyAt(d);
  float c = dot(d, uSunDir), ang = acos(clamp(c, -1.0, 1.0));
  if (uDisc > 0.5 && ang < uSunR * 1.2) {
    vec3 Ts = transmit(uTrans, RG + uH0 + 0.05, uSunDir.y) * uSunE;
    float x = clamp(ang / uSunR, 0.0, 1.0), limb = 0.4 + 0.6 * sqrt(1.0 - x * x);
    col += Ts * limb * smoothstep(uSunR * 1.04, uSunR * 0.96, ang) / (PI * uSunR * uSunR);
  }
  vec3 ambTop = texelFetch(uLightA, ivec2(4, 0), 0).rgb;
  vec4 w = wisps(d, col, ambTop); col = col * (1.0 - w.a) + w.rgb;
  if (uCloudsOn > 0.5) { vec4 cl = texture(uClouds, uv); col = col * cl.a + cl.rgb; }
  o = vec4(col, 1.0);
}`;
// the clouds' shadow on the land: from each point of the ground (as seen from above, around the eye), how much sun
// gets through every layer toward the sun
const SHADOW_FS = HEADER + ATMO + CLOUD_LIB + `
uniform float uRange; uniform vec2 uRes; out vec4 o;
void main() {
  vec2 xz = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uRange;
  vec3 g = vec3(xz.x, 0.0, xz.y), ro = g - C0();
  float T = 1.0;
  if (uSunDir.y > 0.0) {
    for (int k = 0; k < 3; k++) {
      if (uLb[k].w < 0.5) continue;
      float base = uLa[k].z, depth = uLa[k].w;
      float t0 = sphereHit(ro, uSunDir, RG + base), t1 = sphereHit(ro, uSunDir, RG + base + depth);
      if (t0 <= 0.0 || t1 <= t0) continue;
      t1 = min(t1, t0 + 60.0);
      float dt = (t1 - t0) / 14.0, od = 0.0;
      for (int i = 0; i < 14; i++) { vec3 p = g + uSunDir * (t0 + (float(i) + 0.5) * dt); od += density(k, p, length(p - C0()) - RG, false) * dt; }
      T *= exp(-od * 0.6);
    }
    vec4 w = wisps(uSunDir, vec3(0.0), vec3(0.0)); T *= 1.0 - 0.4 * w.a;
  }
  o = vec4(T, T, T, 1.0);
}`;
// the light, from the air alone (0 the sun on the ground, 4 the sky above as clouds see it, 5 the horizon and ground below)
const LIGHTA_FS = HEADER + ATMO + `
uniform sampler2D uTrans, uSV; out vec4 o;
vec3 skyAt(vec3 d) { return texture(uSV, svUv(d)).rgb; }
vec3 dirOf(float az, float el) { return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); }
void main() {
  int i = int(gl_FragCoord.x); vec3 r = vec3(0.0);
  if (i == 0) r = transmit(uTrans, RG + uH0 + 0.05, uSunDir.y) * uSunE;
  else if (i == 4) { for (int a = 0; a < 12; a++) for (int e = 0; e < 4; e++) r += skyAt(dirOf(float(a) * PI / 6.0, radians(12.0 + 22.0 * float(e)))); r /= 48.0; }
  else if (i == 5) {
    // (what a cloud's underside sees: mostly the ground, lit by the sun and the sky, and some of the horizon round it)
    vec3 hz = vec3(0.0), up = vec3(0.0);
    for (int a = 0; a < 12; a++) for (int e = 0; e < 4; e++) { hz += skyAt(dirOf(float(a) * PI / 6.0, radians(-2.0 + 3.0 * float(e)))); up += skyAt(dirOf(float(a) * PI / 6.0, radians(15.0 + 20.0 * float(e)))); }
    hz /= 48.0; up /= 48.0;
    vec3 ground = 0.2 * (transmit(uTrans, RG + uH0 + 0.05, uSunDir.y) * uSunE * max(uSunDir.y, 0.0) / PI + up);
    r = hz * 0.3 + ground * 0.7;
  }
  o = vec4(r, 1.0);
}`;
// the light for the land, from the sky with its clouds (the small map) and the clouds' shadow:
// 1 the sun under the clouds (a: the share that gets through, over the land), 2 the fill from the sky above, 3 the haze
// colour, 6 the exposure, 7 the share of the sun the eye sees through the clouds
const LIGHTB_FS = HEADER + ATMO + `
uniform sampler2D uLightA, uEnv, uShadow; uniform float uRange, uLandKm; out vec4 o;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  int i = int(gl_FragCoord.x);
  vec3 r = texelFetch(uLightA, ivec2(i, 0), 0).rgb; float a = 1.0;
  float share = 0.0;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) share += texture(uShadow, vec2(0.5) + vec2(float(x), float(y)) / 3.0 * (uLandKm / uRange) * 0.5).r;
  share /= 49.0;
  vec3 sun = texelFetch(uLightA, ivec2(0, 0), 0).rgb;
  vec3 fill = vec3(0.0);
  for (int y = 16; y < 32; y++) for (int x = 0; x < 64; x++) {
    float el = (float(y) + 0.5) / 32.0 * PI - 0.5 * PI;
    fill += texelFetch(uEnv, ivec2(x, y), 0).rgb * sin(el) * cos(el) * (PI / 32.0) * (2.0 * PI / 64.0);
  }
  fill /= PI;
  if (i == 1) { r = sun * share; a = share; }
  else if (i == 2) r = fill;
  else if (i == 3) { r = vec3(0.0); for (int x = 0; x < 64; x++) r += texture(uEnv, vec2((float(x) + 0.5) / 64.0, 0.5 + 2.0 / 180.0)).rgb; r /= 64.0; }
  else if (i == 6) {
    // a grey card's brightness under this light (part sun, part sky), brought most of the way to mid-grey on screen
    // (a noon grey card, about 0.045, lands at 0.3, a little brighter than mid-grey, as his photos are exposed; dimmer
    // light a little darker, as a camera keeps it)
    float grey = 0.18 * (lum(fill) + lum(sun * share) * 0.3);
    r = vec3(0.3 / pow(0.045, 0.22) / pow(max(grey, 1e-7), 0.78));
  }
  else if (i == 7) r = vec3(texture(uShadow, vec2(0.5)).r);
  o = vec4(r, a);
}`;
// the fill a surface facing each way gets (the small sky map, cosine-weighted round each direction)
const IRR_FS = HEADER + ATMO + `
uniform sampler2D uEnv; out vec4 o;
void main() {
  vec3 n = eqDir(gl_FragCoord.xy / vec2(16.0, 8.0)), s = vec3(0.0);
  for (int y = 0; y < 32; y++) { float el = (float(y) + 0.5) / 32.0 * PI - 0.5 * PI, dO = cos(el) * (PI / 32.0) * (2.0 * PI / 64.0);
    for (int x = 0; x < 64; x++) { vec3 d = eqDir((vec2(x, y) + 0.5) / vec2(64.0, 32.0)); s += texelFetch(uEnv, ivec2(x, y), 0).rgb * max(dot(n, d), 0.0) * dO; } }
  o = vec4(s / PI, 1.0);
}`;
// sun rays: the bright sky round the sun smeared along lines from the sun (half size); land and clouds in the way
// leave gaps, so the light comes through them as rays
const RAYS_FS = HEADER + `
uniform sampler2D uHDR, uDepth, uLight; uniform vec2 uSunUv, uRes; uniform float uLen, uFade, uAspect; out vec4 o;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  const int N = 56;
  vec2 dl = (uSunUv - uv) * uLen / float(N);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec2 q = uv + dl * j; vec3 acc = vec3(0.0); float w = 1.0;
  float uClampL = max(lum(texelFetch(uLight, ivec2(0, 0), 0).rgb) * 0.35, 1e-4);
  for (int i = 0; i < N; i++) {
    if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && texture(uDepth, q).r > 0.99999) {
      // (only the brightest sky, close round the sun: the part above a share of the sunlight, held to a ceiling)
      vec3 s = texture(uHDR, q).rgb; float l = lum(s), b = max(l - uClampL * 0.12, 0.0);
      s *= min(b, uClampL) / max(l, 1e-6);
      vec2 r = (q - uSunUv) * vec2(uAspect, 1.0);
      acc += s * w * exp(-dot(r, r) * 22.0);
    }
    w *= 0.965; q += dl;
  }
  o = vec4(acc / float(N) * uFade, 1.0);
}`;
// to the screen: rays and the sun's glow added, the exposure, a filmic tone curve, vividness and contrast, dithered
const POST_FS = HEADER + `
uniform sampler2D uHDR, uDepth, uRays, uLight; uniform mat4 uInv; uniform vec2 uRes, uSunUv; uniform vec3 uSunDir;
uniform float uRaysOn, uRayK, uGlow, uEV, uVivid, uContrast, uSunIn, uBake, uBalance; out vec4 o;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 aces(vec3 c) {
  const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = A * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return B * c;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = texture(uHDR, uv).rgb;
  if (uRaysOn > 0.5) c += texture(uRays, uv).rgb * uRayK;
  // the glow round the sun (as a lens sees it), less when clouds or land cover the sun
  vec4 w = uInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w);
  float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  float vis = 0.15 + 0.85 * texelFetch(uLight, ivec2(7, 0), 0).r;
  if (uBake < 0.5 && uSunIn > 0.5) {
    float sky = 0.0;
    for (int i = 0; i < 9; i++) { vec2 q = uSunUv + vec2(float(i % 3 - 1), float(i / 3 - 1)) * 3.0 / uRes; sky += texture(uDepth, q).r > 0.99999 ? 1.0 : 0.0; }
    vis *= sky / 9.0;
  }
  vec3 sun = texelFetch(uLight, ivec2(0, 0), 0).rgb;
  c += sun * vis * uGlow * (6.0 / (1.0 + pow(ang / 0.007, 2.0)) + 0.6 * exp(-ang / 0.045) + 0.08 * exp(-ang / 0.25));
  c *= texelFetch(uLight, ivec2(6, 0), 0).r * exp2(uEV);
  // (the colour balance, as a camera's: below 0 takes out some of a low sun's warmth, above 0 warms)
  c *= exp2(vec3(0.5, 0.0, -0.5) * uBalance);
  c = clamp(aces(c), 0.0, 1.0);
  float l = lum(c); c = max(mix(vec3(l), c, uVivid), 0.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`;

// ---- the land's side (for a scene's own shader): the sun where a point stands, the fill toward its face, the haze ----
// uniforms it needs are set by sky.bindLand(prog, unit): uSkyLight, uSkyIrr, uSkyEnv, uSkyShadow (textures), uSkySunDir,
// uSkyShadowRange (km), uSkyHazeKm, uSkyCloudShadows
export const LAND_GLSL = `
uniform sampler2D uSkyLight, uSkyIrr, uSkyEnv, uSkyShadow; uniform vec3 uSkySunDir; uniform float uSkyShadowRange, uSkyHazeKm, uSkyCloudShadows;
vec2 skyEqUv(vec3 d) { return vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5); }
// the sunlight on a point (world position in metres), clouds' shadows included: linear colour, as irradiance
vec3 skySun(vec3 wpos) {
  vec3 s = texelFetch(uSkyLight, ivec2(0, 0), 0).rgb;
  if (uSkyCloudShadows > 0.5) { vec2 q = wpos.xz / 1000.0 / uSkyShadowRange * 0.5 + 0.5; s *= texture(uSkyShadow, q).r; }
  return s;
}
// the fill from the sky (and the ground's bounce) on a surface facing n: radiance from a white surface (times albedo)
vec3 skyFill(vec3 n) { return texture(uSkyIrr, skyEqUv(n)).rgb; }
// the haze: the colour toward a direction (from the sky near the horizon that way) and how much of it at a distance (m)
vec3 skyHaze(vec3 col, vec3 viewDir, float dist) {
  vec3 d = normalize(vec3(viewDir.x, clamp(viewDir.y, -0.02, 0.06), viewDir.z));
  vec3 f = texture(uSkyEnv, skyEqUv(d)).rgb;
  float T = exp(-dist / 1000.0 / uSkyHazeKm);
  return col * T + f * (1.0 - T);
}`;

// "Covers" is the share of the sky a layer covers, seen from straight below: the noise's own setting is far from that
// (heaped clouds go from a third covered to two thirds between 0.3 and 0.4), so it goes through these tables, measured
// once with the sun overhead (the share of the ground in the layer's shadow, rigs/sky-1/cover.json): [share, setting]
const COVER = {cumulus:[[0,0],[0.001,0],[0.006,0.05],[0.019,0.1],[0.045,0.15],[0.1,0.2],[0.205,0.25],[0.354,0.3],[0.531,0.35],[0.697,0.4],[0.816,0.45],[0.889,0.5],[0.936,0.55],[0.972,0.6],[0.993,0.65],[1,0.7]],alto:[[0,0.2],[0.001,0.25],[0.003,0.3],[0.008,0.35],[0.017,0.4],[0.032,0.45],[0.058,0.5],[0.094,0.55],[0.147,0.6],[0.216,0.65],[0.301,0.7],[0.393,0.75],[0.492,0.8],[0.587,0.85],[0.678,0.9],[0.759,0.95],[0.83,1],[1.0,1.25]],storm:[[0,0],[0.033,0],[0.128,0.05],[0.281,0.1],[0.45,0.15],[0.59,0.2],[0.696,0.25],[0.768,0.3],[0.839,0.35],[0.899,0.4],[0.941,0.45],[0.984,0.5],[1,0.55]]};
export function coverSetting(id, share) {
  const t = COVER[id]; if (!t) return share;
  if (share <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (share <= t[i][0]) { const [f0, c0] = t[i - 1], [f1, c1] = t[i]; return c0 + (c1 - c0) * (share - f0) / (f1 - f0); }
  return t[t.length - 1][1];
}

// ---- the GL side ----
export function makeSky(gl, { quality = 'normal' } = {}) {
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This browser cannot draw into float pictures (EXT_color_buffer_float), which the sky needs.');
  gl.getExtension('OES_texture_float_linear');
  const vao = gl.createVertexArray();
  const Q = { phone: { cloudDiv: 4, stepMul: 0.5, lightSteps: 4, env: 0.5, lightEvery: 6 }, normal: { cloudDiv: 2, stepMul: 1, lightSteps: 6, env: 0.5, lightEvery: 2 }, high: { cloudDiv: 1, stepMul: 1.5, lightSteps: 7, env: 0.5, lightEvery: 1 } };
  let q = Q[quality] || Q.normal;

  function compile(fs, vs = FULL_VS) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s), lines = src.split('\n');
        const m = /0:(\d+)/.exec(log || ''), at = m ? +m[1] : 0;
        throw new Error('Sky shader: ' + log + '\n' + lines.slice(Math.max(0, at - 3), at + 2).join('\n'));
      }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Sky program: ' + gl.getProgramInfoLog(p));
    p.u = {};
    return p;
  }
  const U = (p, n) => (n in p.u ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)));
  function tex(w, h, fmt, { linear = true, repeat = false, repeatS = false } = {}) {
    const F = { rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT] }[fmt];
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], null);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat || repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h, fmt };
  }
  function freeTex(T) { if (T) { gl.deleteTexture(T.t); gl.deleteFramebuffer(T.fb); } }
  function tex3(n) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, n, n, n);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { t, n };
  }
  // a pass: a program, a target (null: whatever is bound), textures by uniform name, numbers by name
  function run(p, target, texs = {}, set = null) {
    gl.useProgram(p); gl.bindVertexArray(vao);
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.w, target.h); }
    let unit = 0;
    for (const k in texs) {
      const T = texs[k]; gl.activeTexture(gl.TEXTURE0 + unit);
      if (T.n) gl.bindTexture(gl.TEXTURE_3D, T.t); else gl.bindTexture(gl.TEXTURE_2D, T.t || T);
      gl.uniform1i(U(p, k), unit); unit++;
    }
    common(p);
    if (set) set(p);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
  }

  // ---- startup: the noise and the air's first tables ----
  const P = {};
  P.shape = compile(SHAPE_FS); P.weather = compile(WEATHER_FS);
  P.trans = compile(TRANS_FS); P.ms = compile(MS_FS); P.sv = compile(SKYVIEW_FS);
  P.cloud = compile(CLOUD_FS); P.resolve = compile(RESOLVE_FS); P.sky = compile(SKY_FS); P.shadow = compile(SHADOW_FS);
  P.lightA = compile(LIGHTA_FS); P.lightB = compile(LIGHTB_FS); P.irr = compile(IRR_FS); P.rays = compile(RAYS_FS); P.post = compile(POST_FS);
  const T = {
    trans: tex(256, 64, 'rgba16f'), ms: tex(32, 32, 'rgba16f'), sv: tex(256, 128, 'rgba16f', { repeatS: true }),
    weather: tex(512, 512, 'rgba8', { repeat: true }), lightA: tex(8, 1, 'rgba16f', { linear: false }), light: tex(8, 1, 'rgba32f', { linear: false }),
    envClouds: tex(64, 32, 'rgba16f'), env: tex(64, 32, 'rgba16f', { repeatS: true }), irr: tex(16, 8, 'rgba16f', { repeatS: true }),
    shadow: tex(192, 192, 'rgba8'),
  };
  T.shape = tex3(128); T.detail = tex3(32);
  {
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (const [T3, kind] of [[T.shape, 0], [T.detail, 1]]) {
      gl.viewport(0, 0, T3.n, T3.n); gl.useProgram(P.shape); gl.bindVertexArray(vao);
      gl.uniform1f(U(P.shape, 'uN'), T3.n); gl.uniform1i(U(P.shape, 'uKind'), kind);
      for (let z = 0; z < T3.n; z++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T3.t, 0, z);
        gl.uniform1f(U(P.shape, 'uZ'), z); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.deleteFramebuffer(fb);
    gl.useProgram(P.weather); gl.bindFramebuffer(gl.FRAMEBUFFER, T.weather.fb); gl.viewport(0, 0, 512, 512);
    gl.uniform1f(U(P.weather, 'uN'), 512); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- the numbers every pass shares, from the settings ----
  const st = { S: null, t: 0, sunDir: [0, 1, 0], el: 45, az: 180, frame: 0, airKey: '', svKey: '', layers: [], wisp: null, hazeKm: 60, ground: 1.6, reset: true, lightDirty: true };
  function common(p) {
    const S = st.S; if (!S) return;
    const A = S.air;
    gl.uniform3f(U(p, 'uRay'), 5.802e-3 * A.blue, 13.558e-3 * A.blue, 33.1e-3 * A.blue);
    gl.uniform3f(U(p, 'uOzo'), 0.65e-3 * A.ozone, 1.881e-3 * A.ozone, 0.085e-3 * A.ozone);
    gl.uniform1f(U(p, 'uMie'), 3.996e-3 * A.haze); gl.uniform1f(U(p, 'uMieG'), 0.8);
    gl.uniform1f(U(p, 'uH0'), st.ground);
    gl.uniform3fv(U(p, 'uSunDir'), st.sunDir); gl.uniform3f(U(p, 'uSunE'), 1.0, 1.0, 1.0);
    gl.uniform1f(U(p, 'uHazeKm'), st.hazeKm);
    const la = U(p, 'uLa[0]');
    if (la) {
      const a = new Float32Array(12), b = new Float32Array(12), c = new Float32Array(12), d = new Float32Array(12);
      st.layers.forEach((L, i) => { a.set(L.a, i * 4); b.set(L.b, i * 4); c.set(L.c, i * 4); d.set(L.d, i * 4); });
      gl.uniform4fv(la, a); gl.uniform4fv(U(p, 'uLb[0]'), b); gl.uniform4fv(U(p, 'uLc[0]'), c); gl.uniform4fv(U(p, 'uLd[0]'), d);
    }
    if (U(p, 'uCi')) { gl.uniform4fv(U(p, 'uCi'), st.wisp.a); gl.uniform4fv(U(p, 'uCiB'), st.wisp.b); gl.uniform4fv(U(p, 'uCiC'), st.wisp.c); }
  }

  // ---- each frame: read the settings, redo what changed ----
  const KIND = { alto: 0, cumulus: 1, storm: 2 }, EXT = { alto: 18, cumulus: 22, storm: 16 }, STEPS = { alto: 24, cumulus: 64, storm: 48 };
  function update(S, seconds) {
    st.S = S; st.t = seconds;
    const sp = st.forceSun || sunPath(S.sun.time, S.sun.turn);
    st.el = sp.el; st.az = sp.az; st.sunDir = dirFrom(sp.el, sp.az);
    st.ground = S.air.ground; st.hazeKm = 60 / Math.max(0.05, S.air.haze);
    const airKey = [S.air.haze, S.air.blue, S.air.ozone].join(), svKey = airKey + [st.ground, sp.el, sp.az].join();
    if (airKey !== st.airKey) {
      run(P.trans, T.trans); run(P.ms, T.ms, { uTrans: T.trans }); st.airKey = airKey; st.svKey = '';
    }
    if (svKey !== st.svKey) { run(P.sv, T.sv, { uTrans: T.trans, uMS: T.ms }); run(P.lightA, T.lightA, { uTrans: T.trans, uSV: T.sv }); st.svKey = svKey; st.lightDirty = true; }
    // the volume layers, lowest first
    const ls = ['alto', 'cumulus', 'storm'].map((id) => {
      const L = S[id], wind = L.wind * seconds / 1000, a = L.dir * D2R;
      // (wind from the compass direction it blows toward)
      // (a seed moves the whole pattern far off: other clouds, the same kind)
      const vx = Math.sin(a) * wind + (L.seed || 0) * 37.3, vz = -Math.cos(a) * wind + (L.seed || 0) * 61.7;
      return { id, base: L.height, a: [st.rawCover ? L.cover : coverSetting(id, L.cover), L.density * EXT[id], st.ground + L.height, L.depth], b: [L.size, -vx, -vz, L.on ? 1 : 0],
        c: [KIND[id], STEPS[id], id === 'alto' ? L.patches : id === 'cumulus' ? L.towers : L.lumps, id === 'alto' ? L.rows : 0],
        d: [Math.sin(a), -Math.cos(a), L.gap || 0, 0] };
    }).sort((x, y) => x.base - y.base);
    st.layers = ls;
    const C = S.cirrus, ca = C.dir * D2R, cw = C.wind * seconds / 1000;
    st.wisp = { a: [C.cover, C.density, st.ground + C.height, C.size], b: [-Math.sin(ca) * cw, Math.cos(ca) * cw, Math.atan2(-Math.cos(ca), Math.sin(ca)), C.on ? 1 : 0], c: [C.streak, 0, 0, 0] };
    // (a setting changed: the light is redone now; the clouds only drifting: every few frames, as they move slowly)
    const key = JSON.stringify([S.cirrus, S.alto, S.cumulus, S.storm, S.land]) + svKey;
    if (key !== st.cloudKey) { st.cloudKey = key; st.lightDirty = true; }
    st.tick = (st.tick || 0) + 1;
    if (anyWind(S) && seconds !== st.lightT && st.tick - (st.lightTick || 0) >= q.lightEvery) st.lightDirty = true;
    if (st.lightDirty) { lightPasses(); st.lightDirty = false; st.lightT = seconds; st.lightTick = st.tick; }
  }
  const anyWind = (S) => LAYERS.some((id) => S[id].on && S[id].wind > 0);
  const SHADOW_RANGE = 12, LAND_KM = 2.5;
  function lightPasses() {
    // the clouds' shadow map, the small sky map with its clouds, then the light from them
    run(P.shadow, T.shadow, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail },
      (p) => { gl.uniform1f(U(p, 'uRange'), SHADOW_RANGE); gl.uniform2f(U(p, 'uRes'), T.shadow.w, T.shadow.h); });
    run(P.cloud, T.envClouds, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uLightA: T.lightA },
      (p) => { gl.uniform1i(U(p, 'uMode'), 2); gl.uniform2f(U(p, 'uRes'), 64, 32); gl.uniform1f(U(p, 'uFrame'), 0); gl.uniform1f(U(p, 'uStepMul'), q.env); gl.uniform1i(U(p, 'uLightSteps'), 3); });
    run(P.sky, T.env, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uClouds: T.envClouds, uLightA: T.lightA },
      (p) => { gl.uniform1i(U(p, 'uMode'), 2); gl.uniform2f(U(p, 'uRes'), 64, 32); gl.uniform1f(U(p, 'uDisc'), 0); gl.uniform1f(U(p, 'uCloudsOn'), 1); });
    run(P.lightB, T.light, { uLightA: T.lightA, uEnv: T.env, uShadow: T.shadow }, (p) => { gl.uniform1f(U(p, 'uRange'), SHADOW_RANGE); gl.uniform1f(U(p, 'uLandKm'), LAND_KM); });
    run(P.irr, T.irr, { uEnv: T.env });
    st.lightRead = null;
  }

  // ---- the clouds for a view: at a lower size, this frame mixed into the last ----
  let cur = null, hist = [null, null], hi = 0, prevVP = null, cw = 0, ch = 0;
  function sizeClouds(w, h) {
    const nw = Math.max(8, Math.ceil(w / q.cloudDiv)), nh = Math.max(8, Math.ceil(h / q.cloudDiv));
    if (nw === cw && nh === ch) return;
    freeTex(cur); freeTex(hist[0]); freeTex(hist[1]);
    cur = tex(nw, nh, 'rgba16f'); hist = [tex(nw, nh, 'rgba16f'), tex(nw, nh, 'rgba16f')]; cw = nw; ch = nh; st.reset = true;
  }
  function anyCloud() { return st.layers.some((L) => L.b[3] > 0.5); }
  function clouds(view, w, h) {
    sizeClouds(w, h);
    st.frame = (st.frame + 1) % 4096;
    if (!anyCloud()) { st.reset = true; return; }
    run(P.cloud, cur, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uLightA: T.lightA },
      (p) => { gl.uniform1i(U(p, 'uMode'), 0); gl.uniformMatrix4fv(U(p, 'uInv'), false, view.inv); gl.uniform2f(U(p, 'uRes'), cw, ch);
        gl.uniform1f(U(p, 'uFrame'), st.frame); gl.uniform1f(U(p, 'uStepMul'), q.stepMul); gl.uniform1i(U(p, 'uLightSteps'), q.lightSteps); });
    const out = hist[hi ^ 1];
    run(P.resolve, out, { uCur: cur, uHist: hist[hi] }, (p) => {
      gl.uniformMatrix4fv(U(p, 'uInv'), false, view.inv); gl.uniformMatrix4fv(U(p, 'uPrevVP'), false, prevVP || view.vp);
      gl.uniform2f(U(p, 'uRes'), cw, ch); gl.uniform1f(U(p, 'uBlend'), st.reset ? 1 : 0.12);
    });
    hi ^= 1; prevVP = view.vp; st.reset = false;
  }
  // the whole sky into the bound target (an HDR picture), at w x h
  function drawSky(view, w, h, { disc = true } = {}) {
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    run(P.sky, null, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uClouds: hist[hi], uLightA: T.lightA }, (p) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.uniform1i(U(p, 'uMode'), 0); gl.uniformMatrix4fv(U(p, 'uInv'), false, view.inv); gl.uniform2f(U(p, 'uRes'), w, h);
      gl.uniform1f(U(p, 'uSunR'), 0.00465 * st.S.sun.size * 1.6); gl.uniform1f(U(p, 'uDisc'), disc ? 1 : 0); gl.uniform1f(U(p, 'uCloudsOn'), anyCloud() ? 1 : 0);
    });
  }

  // ---- rays and the last step to the screen ----
  let rays = null;
  function sunScreen(view) {
    const s = st.sunDir, v = view.vp, x = v[0] * s[0] + v[4] * s[1] + v[8] * s[2], y = v[1] * s[0] + v[5] * s[1] + v[9] * s[2], w = v[3] * s[0] + v[7] * s[1] + v[11] * s[2];
    return { uv: [x / w * 0.5 + 0.5, y / w * 0.5 + 0.5], front: w > 0, facing: s[0] * view.fwd[0] + s[1] * view.fwd[1] + s[2] * view.fwd[2] };
  }
  function post(view, hdr, depth, w, h, { target = null, bake = false } = {}) {
    const S = st.S, ss = sunScreen(view), raysOn = !bake && S.rays.on && ss.front && ss.facing > 0;
    if (raysOn) {
      const rw = Math.max(8, w >> 1), rh = Math.max(8, h >> 1);
      if (!rays || rays.w !== rw || rays.h !== rh) { freeTex(rays); rays = tex(rw, rh, 'rgba16f'); }
      run(P.rays, rays, { uHDR: hdr, uDepth: depth, uLight: T.light }, (p) => {
        gl.uniform2f(U(p, 'uSunUv'), ss.uv[0], ss.uv[1]); gl.uniform2f(U(p, 'uRes'), rw, rh); gl.uniform1f(U(p, 'uLen'), S.rays.length);
        gl.uniform1f(U(p, 'uFade'), Math.min(1, ss.facing / 0.35)); gl.uniform1f(U(p, 'uAspect'), w / h);
      });
    }
    run(P.post, null, { uHDR: hdr, uDepth: depth, uRays: rays || hdr, uLight: T.light }, (p) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h);
      gl.uniformMatrix4fv(U(p, 'uInv'), false, view.inv); gl.uniform2f(U(p, 'uRes'), w, h); gl.uniform2f(U(p, 'uSunUv'), ss.uv[0], ss.uv[1]);
      gl.uniform1f(U(p, 'uRaysOn'), raysOn ? 1 : 0); gl.uniform1f(U(p, 'uRayK'), S.rays.strength * 2.5); gl.uniform1f(U(p, 'uGlow'), S.sun.glow);
      gl.uniform1f(U(p, 'uEV'), S.look.exposure); gl.uniform1f(U(p, 'uVivid'), S.look.vivid); gl.uniform1f(U(p, 'uContrast'), S.look.contrast); gl.uniform1f(U(p, 'uBalance'), S.look.balance || 0);
      gl.uniform1f(U(p, 'uSunIn'), ss.front && ss.uv[0] > 0 && ss.uv[0] < 1 && ss.uv[1] > 0 && ss.uv[1] < 1 ? 1 : 0); gl.uniform1f(U(p, 'uBake'), bake ? 1 : 0);
    });
  }

  // ---- the light as numbers ----
  function readLight() {
    if (st.lightRead) return st.lightRead;
    const px = new Float32Array(32);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.light.fb); gl.readPixels(0, 0, 8, 1, gl.RGBA, gl.FLOAT, px);
    const c = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]].map((v) => +v.toFixed(5));
    st.lightRead = { sunDir: st.sunDir.map((v) => +v.toFixed(5)), sunHeight: +st.el.toFixed(2), sunDirection: +st.az.toFixed(1),
      sunClear: c(0), sun: c(1), cloudShade: +(1 - px[7]).toFixed(3), fill: c(2), fog: c(3), skyAbove: c(4), horizon: c(5), exposure: +px[24].toFixed(4), sunSeen: +px[28].toFixed(3),
      hazeKm: +st.hazeKm.toFixed(1) };
    return st.lightRead;
  }
  function bindLand(p, unit) {
    const tx = [['uSkyLight', T.light], ['uSkyIrr', T.irr], ['uSkyEnv', T.env], ['uSkyShadow', T.shadow]];
    tx.forEach(([n, X], i) => { gl.activeTexture(gl.TEXTURE0 + unit + i); gl.bindTexture(gl.TEXTURE_2D, X.t); gl.uniform1i(U(p, n), unit + i); });
    gl.uniform3fv(U(p, 'uSkySunDir'), st.sunDir); gl.uniform1f(U(p, 'uSkyShadowRange'), SHADOW_RANGE);
    gl.uniform1f(U(p, 'uSkyHazeKm'), st.hazeKm / Math.max(0.05, st.S.land.haze)); gl.uniform1f(U(p, 'uSkyCloudShadows'), st.S.land.cloudShadows ? 1 : 0);
    return unit + tx.length;
  }

  // ---- baking: the sky alone (no land, no rays), every direction, finer than on screen, many samples mixed ----
  function bakeTo(mode, face, w, h, samples) {
    const acc = tex(w, h, 'rgba16f'), one = tex(w, h, 'rgba16f'), hdr = tex(w, h, 'rgba16f'), out = tex(w, h, 'rgba8');
    const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, acc.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const setDir = (p) => { gl.uniform1i(U(p, 'uMode'), mode); gl.uniform1i(U(p, 'uFace'), face); gl.uniform2f(U(p, 'uRes'), w, h); };
    if (anyCloud()) for (let s = 0; s < samples; s++) {
      run(P.cloud, one, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uLightA: T.lightA },
        (p) => { setDir(p); gl.uniform1f(U(p, 'uFrame'), s * 7 + 3); gl.uniform1f(U(p, 'uStepMul'), 1.5); gl.uniform1i(U(p, 'uLightSteps'), 7); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, acc.fb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      blit(one, 1 / samples); gl.disable(gl.BLEND);
    }
    run(P.sky, hdr, { uTrans: T.trans, uSV: T.sv, uWeather: T.weather, uShape: T.shape, uDetail: T.detail, uClouds: acc, uLightA: T.lightA },
      (p) => { setDir(p); gl.uniform1f(U(p, 'uSunR'), 0.00465 * st.S.sun.size * 1.6); gl.uniform1f(U(p, 'uDisc'), 1); gl.uniform1f(U(p, 'uCloudsOn'), anyCloud() ? 1 : 0); });
    run(P.post, out, { uHDR: hdr, uDepth: { t: depth }, uRays: hdr, uLight: T.light }, (p) => {
      gl.uniform2f(U(p, 'uRes'), w, h); gl.uniform1f(U(p, 'uRaysOn'), 0); gl.uniform1f(U(p, 'uGlow'), 0);
      gl.uniform1f(U(p, 'uEV'), st.S.look.exposure); gl.uniform1f(U(p, 'uVivid'), st.S.look.vivid); gl.uniform1f(U(p, 'uContrast'), st.S.look.contrast); gl.uniform1f(U(p, 'uBalance'), st.S.look.balance || 0);
      gl.uniform1f(U(p, 'uSunIn'), 0); gl.uniform1f(U(p, 'uBake'), 1); gl.uniformMatrix4fv(U(p, 'uInv'), false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    });
    const px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const X of [acc, one, hdr, out]) freeTex(X); gl.deleteTexture(depth);
    // (read bottom row first: turned so the first row is the picture's top)
    const img = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) img.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    return new ImageData(img, w, h);
  }
  const BLIT_FS = HEADER + `uniform sampler2D uSrc; uniform float uK; uniform vec2 uRes; out vec4 o; void main() { o = texture(uSrc, gl_FragCoord.xy / uRes) * uK; }`;
  P.blit = compile(BLIT_FS);
  function blit(src, k) {
    gl.useProgram(P.blit); gl.bindVertexArray(vao); gl.viewport(0, 0, src.w, src.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(U(P.blit, 'uSrc'), 0);
    gl.uniform1f(U(P.blit, 'uK'), k); gl.uniform2f(U(P.blit, 'uRes'), src.w, src.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // six faces in three.js's order (px, nx, py, ny, pz, nz), as THREE.CubeTextureLoader takes them
  function bakeCube(size, samples = 8) { return ['px', 'nx', 'py', 'ny', 'pz', 'nz'].map((name, f) => ({ name, image: bakeTo(3, f, size, size, samples) })); }
  function bakeEquirect(width, samples = 8) { return bakeTo(2, 0, width, width >> 1, samples); }

  function setQuality(name) { q = Q[name] || Q.normal; cw = ch = 0; st.reset = true; }
  return {
    update, clouds, drawSky, post, light: readLight, bindLand, bakeCube, bakeEquirect, setQuality, sunScreen,
    resetHistory() { st.reset = true; },
    // (for the rigs: the sun held at a height and direction, or let go with null)
    rawCover(on) { st.rawCover = !!on; },
    forceSun(el, az) { st.forceSun = el == null ? null : { el, az }; st.svKey = ''; },
    get sun() { return { dir: st.sunDir, el: st.el, az: st.az }; },
    get quality() { return q; },
    tex: T, LAND_GLSL,
  };
}
