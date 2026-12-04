// THE SKY LAB'S TEST LAND (the lab's own, small): rolling ground, a few rock towers (tall pointed fins, as in a garden of
// red rock, and capped columns), and a ring of far flat-topped mesas for a horizon, lit only by what the sky gives: the
// sun's colour where each point stands (with the clouds' shadows), the sky's fill toward each face, and the haze toward
// each direction. The sun casts the towers' shadows (a depth map seen from the sun). Sizes in metres.
import { LAND_GLSL, mul, perspective, viewRot, invert } from './sky.js';

const VS = `#version 300 es
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNrm; layout(location = 2) in vec3 aCol;
uniform mat4 uVP; out vec3 vW, vN, vC;
void main() { vW = aPos; vN = aNrm; vC = aCol; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
` + LAND_GLSL + `
uniform sampler2DShadow uShadowMap; uniform mat4 uShadowVP; uniform vec3 uEye; uniform float uHasShadow, uShadowTexel;
in vec3 vW, vN, vC; out vec4 o;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 alb = vC * (0.86 + 0.28 * vnoise(vW.xz * 0.21 + vW.y * 0.13) * vnoise(vW.zx * 0.05 + vW.y * 0.4));
  float sh = 1.0;
  if (uHasShadow > 0.5) {
    vec4 lp = uShadowVP * vec4(vW + n * 0.6, 1.0); vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
    if (all(greaterThan(c, vec3(0.0))) && all(lessThan(c, vec3(1.0)))) {
      sh = 0.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) sh += texture(uShadowMap, vec3(c.xy + vec2(i, j) * uShadowTexel, c.z - 0.0004));
      sh /= 9.0;
    }
  }
  vec3 sun = skySun(vW) * sh * max(dot(n, uSkySunDir), 0.0) / 3.14159265;
  vec3 col = alb * (sun + skyFill(n));
  vec3 v = vW - uEye;
  o = vec4(skyHaze(col, normalize(v), length(v)), 1.0);
}`;
const DEPTH_VS = `#version 300 es
layout(location = 0) in vec3 aPos; uniform mat4 uVP; void main() { gl_Position = uVP * vec4(aPos, 1.0); }`;
const DEPTH_FS = `#version 300 es
precision mediump float; out vec4 o; void main() { o = vec4(1.0); }`;

// small seeded noise for the shapes
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct = 5) { let t = 0, a = 0.5, f = 1; for (let k = 0; k < oct; k++) { t += a * vnoise(x * f, y * f, s + k * 17); a *= 0.5; f *= 2; } return t; }
const lin = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255].map((c) => Math.pow(c, 2.2)); };

// the ground's height (m) at x, z
export function groundAt(x, z) {
  const r = Math.hypot(x, z);
  return (fbm(x / 900, z / 900, 3) - 0.5) * 60 + (fbm(x / 160, z / 160, 9, 3) - 0.5) * 8 - Math.max(0, 1 - r / 1800) * 12;
}

function build(lite) {
  const P = [], N = [], C = [], I = [];
  const add = (p, n, c) => { P.push(...p); N.push(...n); C.push(...c); return P.length / 3 - 1; };
  // the ground: a grid, finer in the middle (its rows spaced by a curve)
  const G = 300, L = 80000, soil = lin('#a9694a'), dust = lin('#c4946c'), scrub = lin('#5e6a34'), dark = lin('#44502a');
  // (about 26 m apart in the middle, 60 m round the garden, kilometres apart toward the edge 40 km out)
  const at = (k) => { const s = k / G * 2 - 1, a = Math.abs(s); return Math.sign(s) * (0.1 * a + 0.9 * a * a * a * a) * L / 2; };
  const base = P.length / 3;
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
    const x = at(i), z = at(j), y = groundAt(x, z), e = 3;
    const nx = groundAt(x - e, z) - groundAt(x + e, z), nz = groundAt(x, z - e) - groundAt(x, z + e), nl = Math.hypot(nx, 2 * e, nz);
    const g = fbm(x / 140, z / 140, 21, 4), w = fbm(x / 600, z / 600, 31, 3);
    let c = soil.map((v, k) => v + (dust[k] - v) * w);
    const green = Math.max(0, Math.min(1, (g - 0.45) * 4));
    c = c.map((v, k) => v + ((g > 0.6 ? dark : scrub)[k] - v) * green * 0.85);
    add([x, y, z], [nx / nl, 2 * e / nl, nz / nl], c);
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = base + j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  // a tower: rings up its height, its outline an ellipse roughened by noise, narrowing to a point or under a cap
  const R = rng(7);
  const bandsA = [lin('#d4774c'), lin('#e39466'), lin('#c2603e'), lin('#ecc09a'), lin('#d98454')];
  function tower(x, z, h, rx, rz, rot, kind, seed, M = 46, S = 40) {
    const y0 = groundAt(x, z) - 6, ring0 = P.length / 3;
    const pos = (i, j) => {
      const t = j / M, th = i / S * Math.PI * 2;
      let R0;
      if (kind === 'fin') R0 = Math.pow(1 - t, 0.75) * (0.75 + 0.35 * Math.sin(t * 7 + seed)) + 0.02;
      else if (kind === 'spire') R0 = Math.pow(1 - t, 1.1) * 1.05 + 0.03;
      else if (kind === 'dome') R0 = Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.08 * Math.sin(t * 9 + seed)) + 0.01;
      else { const cap = t > 0.84 ? 1.0 - (t - 0.84) * 2.5 : 0.66 + 0.14 * Math.sin(t * 18 + seed) + 0.1 * Math.sin(t * 41 + seed * 2); R0 = Math.max(0.02, cap * (t > 0.95 ? Math.sqrt(Math.max(0, (1 - t) / 0.05)) : 1)); }
      const nn = 0.7 + 0.6 * fbm(Math.cos(th) * 2 + seed, t * h / 22 + Math.sin(th) * 2, seed, 4);
      const cx = Math.cos(th) * rx * R0 * nn, cz = Math.sin(th) * rz * R0 * nn;
      // (the fins lean and wander a little as they rise)
      const lean = kind === 'fin' ? Math.sin(t * 2.3 + seed) * rx * 0.25 : 0;
      return [x + Math.cos(rot) * (cx + lean) - Math.sin(rot) * cz, y0 + t * (h + 6), z + Math.sin(rot) * (cx + lean) + Math.cos(rot) * cz];
    };
    const grid = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= S; i++) grid.push(pos(i % S, j));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= S; i++) {
      const p = grid[j * (S + 1) + i], pa = grid[j * (S + 1) + ((i + 1) % S)], pb = grid[j * (S + 1) + ((i + S - 1) % S)];
      const pu = grid[Math.min(M, j + 1) * (S + 1) + i], pd = grid[Math.max(0, j - 1) * (S + 1) + i];
      const tx = [pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]], ty = [pu[0] - pd[0], pu[1] - pd[1], pu[2] - pd[2]];
      let n = [ty[1] * tx[2] - ty[2] * tx[1], ty[2] * tx[0] - ty[0] * tx[2], ty[0] * tx[1] - ty[1] * tx[0]];
      const nl = Math.hypot(...n) || 1; n = n.map((v) => v / nl);
      const hy = p[1] - y0, band = bandsA[Math.floor(hy / 9 + fbm(p[0] / 30, p[2] / 30, seed, 2) * 2 + seed) % bandsA.length];
      const pale = kind === 'hoodoo' && j / M > 0.84 ? 0.3 : 0;
      add(p, n, band.map((v) => v + (0.75 - v) * pale));
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < S; i++) { const a = ring0 + j * (S + 1) + i, b = a + 1, c = a + S + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  }
  // the garden: tall fins in front and to the sides, columns further off
  const towers = [
    [-380, -520, 150, 42, 13, 0.4, 'fin'], [-250, -640, 95, 30, 10, 0.2, 'fin'], [-470, -380, 70, 22, 9, 0.6, 'fin'],
    [220, -900, 190, 55, 16, -0.3, 'fin'], [330, -820, 120, 30, 12, -0.1, 'fin'], [90, -1150, 80, 18, 9, 0.3, 'spire'],
    [-60, -760, 62, 10, 10, 0, 'spire'], [600, -560, 85, 24, 10, -0.7, 'fin'], [-720, -900, 110, 28, 12, 0.9, 'fin'],
    [480, -1300, 140, 40, 14, -0.2, 'fin'], [-150, -1500, 70, 14, 14, 0, 'hoodoo'], [-30, -1480, 55, 11, 11, 0, 'hoodoo'],
    [120, -1560, 64, 12, 12, 0, 'hoodoo'], [750, -1050, 48, 10, 10, 0, 'hoodoo'], [-900, -600, 58, 12, 12, 0, 'hoodoo'],
    [-600, 300, 120, 34, 12, 1.2, 'fin'], [500, 420, 90, 26, 10, -1.0, 'fin'], [100, 700, 75, 14, 14, 0, 'spire'],
    [900, -100, 100, 30, 11, 1.5, 'fin'], [-1000, -150, 85, 24, 10, 1.3, 'fin'],
  ];
  towers.forEach((t, k) => tower(t[0], t[1], t[2], t[3], t[4], t[5], t[6], k * 3.7 + R()));
  // a field of small hoodoos and rounded domes (fewer sides each), so the ground has faces that catch a low sun and
  // throw shadows; none within 150 m of the places the ready-made views stand
  const keep = [[0, 500], [0, 600], [0, 700], [0, 900], [-150, 300], [0, -60], [0, -90], [-60, -170], [-147, 349], [0, -110]];
  for (let k = 0, made = 0; made < (lite ? 160 : 320) && k < 4000; k++) {
    const a = R() * Math.PI * 2, r = 180 + Math.pow(R(), 0.8) * 2600, x = Math.sin(a) * r, z = -Math.cos(a) * r * (R() < 0.7 ? 1 : -0.6) - 300;
    if (keep.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < 150)) continue;
    const dome = R() < 0.45, h = dome ? 6 + R() * 16 : 10 + R() * 34, w = dome ? h * (1.1 + R() * 0.8) : 3 + R() * 6;
    tower(x, z, h, w, w * (0.7 + R() * 0.5), R() * 3, dome ? 'dome' : 'hoodoo', 50 + k * 1.3, lite ? 9 : 14, lite ? 9 : 14);
    made++;
  }
  // and a packed field of hoodoos north of the views, as the rock fills his photos
  for (let k = 0, made = 0; made < (lite ? 350 : 700) && k < 6000; k++) {
    const x = (R() - 0.5) * 1900, z = -200 - R() * 1500;
    if (keep.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < 120) || towers.some((t) => Math.hypot(x - t[0], z - t[1]) < t[3] + 12)) continue;
    const h = 12 + Math.pow(R(), 1.5) * 38, w = 3.5 + R() * 6;
    tower(x, z, h, w, w * (0.7 + R() * 0.5), R() * 3, R() < 0.2 ? 'dome' : 'hoodoo', 900 + k * 0.7, lite ? 8 : 12, lite ? 8 : 12);
    made++;
  }
  // the far mesas: flat tops, cliffs, a skirt of slope at the foot, in a ring 8-30 km off
  const mesaCol = lin('#b87454'), capCol = lin('#d4b08c');
  for (let m = 0; m < 26; m++) {
    const ang = m / 26 * Math.PI * 2 + R() * 0.2, dist = 9000 + R() * 20000, cx = Math.sin(ang) * dist, cz = -Math.cos(ang) * dist;
    const H = 120 + R() * 420 * (dist / 20000), W = 1500 + R() * 4500, K = 28, ring0 = P.length / 3;
    const out = [];
    for (let i = 0; i < K; i++) { const th = i / K * Math.PI * 2, rr = W * (0.55 + 0.45 * fbm(Math.cos(th) * 1.5 + m, Math.sin(th) * 1.5, 40 + m, 3)); out.push([Math.cos(th) * rr * 1.6, Math.sin(th) * rr]); }
    const rows = [[1.35, -30, mesaCol], [1.08, H * 0.35, mesaCol], [1.0, H, capCol], [0.0, H, capCol]];
    const turn = R() * Math.PI;
    for (const [s, y, c] of rows) for (let i = 0; i <= K; i++) {
      const o = out[i % K], ox = o[0] * s, oz = o[1] * s;
      add([cx + Math.cos(turn) * ox - Math.sin(turn) * oz, y, cz + Math.sin(turn) * ox + Math.cos(turn) * oz], [0, 1, 0], c);
    }
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < K; i++) { const a = ring0 + r * (K + 1) + i, b = a + 1, c = a + K + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    // (the sides' normals: from the faces)
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i <= K; i++) {
      const k = ring0 + r * (K + 1) + i, k2 = ring0 + (r + 1) * (K + 1) + i, kn = ring0 + r * (K + 1) + ((i + 1) % K);
      const a = P.slice(k * 3, k * 3 + 3), b = P.slice(k2 * 3, k2 * 3 + 3), c = P.slice(kn * 3, kn * 3 + 3);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const nl = Math.hypot(...n) || 1; n = n.map((x) => -x / nl);
      if (r < rows.length - 2) N.splice(k * 3, 3, ...n);
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), I: new Uint32Array(I) };
}

// (lite: a phone's land, half the small hoodoos, fewer sides each)
export function makeScene(gl, { shadowSize = 2048, lite = false } = {}) {
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Land shader: ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Land program: ' + gl.getProgramInfoLog(p));
    p.u = {}; return p;
  }
  const U = (p, n) => (n in p.u ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)));
  const main = prog(VS, FS), depthP = prog(DEPTH_VS, DEPTH_FS);
  const M = build(lite);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  [[M.P, 0], [M.N, 1], [M.C, 2]].forEach(([a, loc]) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); });
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.I, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const count = M.I.length;
  // the sun's depth map
  const sm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sm);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const smFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, smFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sm, 0);
  let shadowVP = null, shadowKey = '';
  function shadows(sunDir) {
    const key = sunDir.map((v) => v.toFixed(4)).join();
    if (key === shadowKey) return; shadowKey = key;
    if (sunDir[1] < 0.004) { shadowVP = null; return; }
    // (a box round the garden seen from the sun: its turn, then a flat projection fitted to the garden, 1.6 km each
    // way across the sun and only as tall as the garden looks from the sun, so a low sun keeps sharp shadows)
    const yaw = Math.atan2(-sunDir[0], sunDir[2]), pitch = -Math.asin(sunDir[1]), cosE = Math.sqrt(1 - sunDir[1] * sunDir[1]);
    const Rx = 1650, Ry = 1650 * sunDir[1] + 260 * cosE + 60, V = viewRot(yaw, pitch);
    const Pm = new Float32Array([1 / Rx, 0, 0, 0, 0, 1 / Ry, 0, 0, 0, 0, -1 / 3000, 0, 0, 0, -1, 1]);
    // (the box's eye 3 km back toward the sun from the garden's middle, 450 m north of the start)
    const Tc = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -sunDir[0] * 3000, -sunDir[1] * 3000, -sunDir[2] * 3000 + 450, 1]);
    shadowVP = mul(Pm, mul(V, Tc));
    gl.bindFramebuffer(gl.FRAMEBUFFER, smFb); gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.colorMask(false, false, false, false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(depthP); gl.uniformMatrix4fv(U(depthP, 'uVP'), false, shadowVP);
    gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindVertexArray(null);
  }
  // the land into the bound target, with depth
  function draw(cam, sky, firstUnit = 8) {
    gl.useProgram(main); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(U(main, 'uVP'), false, cam.vp); gl.uniform3fv(U(main, 'uEye'), cam.pos);
    const u = sky.bindLand(main, firstUnit);
    gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, sm); gl.uniform1i(U(main, 'uShadowMap'), u);
    gl.uniform1f(U(main, 'uHasShadow'), shadowVP ? 1 : 0); gl.uniform1f(U(main, 'uShadowTexel'), 1 / shadowSize);
    if (shadowVP) gl.uniformMatrix4fv(U(main, 'uShadowVP'), false, shadowVP);
    gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
  }
  return { draw, shadows, count, camera };
}

// a camera in metres: its turn and place, its projection
export function camera(pos, yaw, pitch, fovY, aspect) {
  const V = viewRot(yaw, pitch);
  const T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -pos[0], -pos[1], -pos[2], 1]);
  const vp = mul(perspective(fovY, aspect, 2, 90000), mul(V, T));
  return { vp, inv: invert(vp), pos };
}
