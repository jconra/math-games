// THE EROSION LAB'S VIEW: the land drawn as a block (its top a grid of vertices lifted by the height texture, its four
// sides cut through the rock bands), lakes as flat water, a pale sky. Plain WebGL2 on the same context as the passes.
// The views (as his reference pictures' toolbar): Shaded, Albedo (colour alone), Height, Slope, Rivers (where water
// gathers), Light (the baked sun and sky alone). While a run is going the land is drawn "live" from whatever the
// current stage holds (its own quick colour and light), then with the baked colour and light when it is done.
import { HEADER } from './gpu.js';
import { NOISE } from './shaders.js';

export const VIEWS = ['Shaded', 'Albedo', 'Height', 'Slope', 'Rivers', 'Light'];

const LAND_VS = HEADER + `
uniform sampler2D uLand, uLake; uniform float uM, uL, uExag, uHmin, uHmax; uniform mat4 uVP; uniform int uLakes;
out vec2 vUv; out float vH; out float vWater; out vec3 vPos;
float hAt(ivec2 c, int n) { c = clamp(c, ivec2(0), ivec2(n - 1)); vec4 l = texelFetch(uLand, c, 0); return l.r + l.g; }
float wAt(ivec2 c, int n) { ivec2 s = textureSize(uLake, 0); if (s.x != n) return -1e6; c = clamp(c, ivec2(0), ivec2(n - 1)); return texelFetch(uLake, c, 0).r; }
void main() {
  int M = int(uM), i = gl_VertexID % M, j = gl_VertexID / M;
  vec2 uv = vec2(float(i), float(j)) / (uM - 1.0);
  int n = textureSize(uLand, 0).x;
  vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q);
  float h = mix(mix(hAt(b, n), hAt(b + ivec2(1, 0), n), f.x), mix(hAt(b + ivec2(0, 1), n), hAt(b + ivec2(1, 1), n), f.x), f.y);
  float w = -1e6;
  if (uLakes == 1) w = max(max(wAt(b, n), wAt(b + ivec2(1, 0), n)), max(wAt(b + ivec2(0, 1), n), wAt(b + ivec2(1, 1), n)));
  float top = max(h, w);
  vUv = uv; vH = h; vWater = w - h;
  vPos = vec3((uv.x - 0.5) * uL, top * uExag, (uv.y - 0.5) * uL);
  gl_Position = uVP * vec4(vPos, 1.0);
}`;

// (the faces: on ground steeper than about 35°, the rock bands are drawn from each pixel's own height, so a cliff shows
// its stripes however few cells it spans; the cracks between columns drawn as fine as the pixels; and the light turned
// up on the top of a hard band and down under it, so the bands read as ledges)
const LAND_FS = HEADER + NOISE + `
uniform sampler2D uLand, uAlb, uNrm, uLgt, uArea, uWet, uLutC, uLutH, uRockf; uniform vec2 uLutZ;
uniform int uMode, uBaked, uFaces; uniform float uL, uExag, uHmin, uHmax, uCellArea, uJoints, uJointSize; uniform uint uRockSeed; uniform vec3 uSun, uEye, uSky;
in vec2 vUv; in float vH; in float vWater; in vec3 vPos;
out vec4 o;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 ramp(float t) {   // height: low green, tan, brown, pale top
  t = clamp(t, 0.0, 1.0);
  vec3 a = vec3(0.16, 0.36, 0.22), b = vec3(0.62, 0.60, 0.36), c = vec3(0.55, 0.36, 0.22), d = vec3(0.93, 0.90, 0.86);
  return t < 0.33 ? mix(a, b, t / 0.33) : t < 0.66 ? mix(b, c, (t - 0.33) / 0.33) : mix(c, d, (t - 0.66) / 0.34);
}
void main() {
  int n = textureSize(uLand, 0).x;
  vec3 nrm; float sun = 1.0, sky = 1.0; vec3 alb;
  // the ground's normal: baked, or from the heights as they are now
  if (uBaked == 1) {
    nrm = normalize(texture(uNrm, vUv).xyz * 2.0 - 1.0); vec2 L = texture(uLgt, vUv).rg; sun = L.r; sky = L.g;
    alb = texture(uAlb, vUv).rgb;
  } else {
    vec2 q = vUv * float(n) - 0.5; ivec2 c = clamp(ivec2(floor(q + 0.5)), ivec2(1), ivec2(n - 2));
    vec4 a = texelFetch(uLand, c + ivec2(1, 0), 0), b = texelFetch(uLand, c - ivec2(1, 0), 0), d = texelFetch(uLand, c + ivec2(0, 1), 0), e = texelFetch(uLand, c - ivec2(0, 1), 0);
    float cell = uL / float(n);
    nrm = normalize(vec3(-((a.r + a.g) - (b.r + b.g)) * uExag, 2.0 * cell, -((d.r + d.g) - (e.r + e.g)) * uExag));
    vec4 l = texelFetch(uLand, c, 0);
    alb = texture(uLutC, vec2(clamp((l.r - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb;
    alb = mix(alb, vec3(0.80, 0.68, 0.52), smoothstep(0.2, 2.0, l.g) * 0.6);
    sky = 0.6 + 0.4 * nrm.y;
  }
  if (uFaces == 1 && uBaked == 1) {
    float face = smoothstep(0.82, 0.55, nrm.y);
    if (face > 0.0) {
      // the wobble at this spot (bilinear between cells), then the band at this pixel's own height
      vec2 q = vUv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
      float off = mix(mix(texelFetch(uRockf, clamp(b, ivec2(0), hi), 0).r, texelFetch(uRockf, clamp(b + ivec2(1, 0), ivec2(0), hi), 0).r, f.x),
                      mix(texelFetch(uRockf, clamp(b + ivec2(0, 1), ivec2(0), hi), 0).r, texelFetch(uRockf, clamp(b + ivec2(1, 1), ivec2(0), hi), 0).r, f.x), f.y);
      float z = vPos.y / uExag + off, t = (z - uLutZ.x) * uLutZ.y, dz = 1.2 * uLutZ.y;
      vec3 band = texture(uLutC, vec2(clamp(t, 0.0, 1.0), 0.5)).rgb;
      float hd = texture(uLutH, vec2(t, 0.5)).r, ledge = texture(uLutH, vec2(t + dz, 0.5)).r - texture(uLutH, vec2(t - dz, 0.5)).r;
      vec2 wxz = vPos.xz;
      float grain = gnoise(vec2(wxz.x + wxz.y, z * 3.0) * 0.35, uRockSeed + 41u) * 0.08 + gnoise(vec2(wxz.x - wxz.y, z) * 0.08, uRockSeed + 43u) * 0.08;
      band *= 1.0 + grain;
      if (uJoints > 0.0) {
        float d = crackDist(wxz / uJointSize, uRockSeed + 300u) * uJointSize;
        // (only on the steepest faces of hard bands, where they read as the grooves between upright columns)
        float crack = (1.0 - smoothstep(0.0, uJointSize * 0.09, d)) * smoothstep(0.45, 0.25, nrm.y) * smoothstep(0.8, 2.0, hd);
        band *= 1.0 - uJoints * 0.5 * crack;
        sky *= 1.0 - uJoints * 0.35 * crack;
      }
      alb = mix(alb, band, face * 0.85);
      // a hard band's top a ledge (lit from above), its underside in shade
      nrm = normalize(nrm + vec3(0.0, clamp(ledge, -2.0, 2.0) * 0.45 * face, 0.0));
      sky *= 1.0 - 0.25 * face * smoothstep(0.0, -1.5, ledge);
    }
  }
  float slope = sqrt(max(0.0, 1.0 - nrm.y * nrm.y)) / max(nrm.y, 0.05) / uExag;   // as built (not exaggerated)
  float diff = max(dot(nrm, normalize(uSun)), 0.0);
  vec3 col;
  if (uMode == 1) col = alb;
  else if (uMode == 5) col = tone(vec3(1.0, 0.97, 0.92) * diff * sun * 1.6 + vec3(0.55, 0.62, 0.72) * sky * 0.55);
  else {
    vec3 base = lin(alb);
    if (uMode == 2) {
      float t = (vH - uHmin) / max(uHmax - uHmin, 1.0);
      base = lin(ramp(t));
      float lines = abs(fract(vH / 25.0 + 0.5) - 0.5) / fwidth(vH / 25.0);
      base *= mix(0.72, 1.0, smoothstep(0.0, 1.2, lines));
    } else if (uMode == 3) {
      float deg = degrees(atan(slope));
      base = lin(deg < 20.0 ? mix(vec3(0.25, 0.55, 0.3), vec3(0.85, 0.82, 0.35), deg / 20.0) : deg < 45.0 ? mix(vec3(0.85, 0.82, 0.35), vec3(0.85, 0.35, 0.2), (deg - 20.0) / 25.0) : mix(vec3(0.85, 0.35, 0.2), vec3(0.35, 0.08, 0.12), clamp((deg - 45.0) / 30.0, 0.0, 1.0)));
    } else if (uMode == 4) {
      float A = uBaked == 1 ? texture(uArea, vUv).r : uCellArea;
      float r = smoothstep(2.0, 10.0, log(max(A, uCellArea) / uCellArea));
      float w = uBaked == 1 ? smoothstep(1.0, 30.0, texture(uWet, vUv).r) : 0.0;
      base = mix(vec3(0.05, 0.055, 0.06), vec3(0.15, 0.55, 1.0), r);
      base = mix(base, vec3(0.5, 0.85, 1.0), w * (1.0 - r) * 0.8);
    }
    vec3 lit = base * (vec3(1.0, 0.95, 0.86) * diff * sun * 1.55 + vec3(0.52, 0.60, 0.74) * sky * 0.5);
    if (uMode == 4) lit = base * (0.35 + 0.65 * (diff * sun * 0.7 + sky * 0.5)) + base * step(0.5, base.b) * 0.3;
    col = tone(lit);
  }
  // water: deeper bluer, a glint of sun
  if (vWater > 0.0 && uMode != 2 && uMode != 3) {
    float d = vWater;
    vec3 shallow = vec3(0.30, 0.55, 0.62), deep = vec3(0.05, 0.20, 0.38);
    vec3 wc = mix(shallow, deep, smoothstep(0.0, 12.0, d));
    vec3 v = normalize(uEye - vPos), hv = normalize(v + normalize(uSun));
    float spec = pow(max(hv.y, 0.0), 120.0) * 0.8;
    float fres = 0.04 + 0.5 * pow(1.0 - max(v.y, 0.0), 5.0);
    vec3 w = mix(wc, uSky, fres) + spec;
    col = mix(col, w, smoothstep(0.0, 1.2, d));
  }
  // haze with distance
  float dist = length(uEye - vPos);
  col = mix(col, uSky, clamp((dist - uL * 0.6) / (uL * 6.0), 0.0, 0.5));
  o = vec4(col, 1.0);
}`;

// the block's sides: a strip down from the land's edge, cut through the rock bands
const SIDE_VS = HEADER + `
uniform sampler2D uLand; uniform float uM, uL, uExag, uFloor; uniform int uSide; uniform mat4 uVP;
out float vZ; out vec3 vN; out float vTop;
void main() {
  int M = int(uM), k = gl_VertexID >> 1, top = 1 - (gl_VertexID & 1);
  float t = float(k) / (uM - 1.0);
  vec2 uv = uSide == 0 ? vec2(t, 0.0) : uSide == 1 ? vec2(1.0, t) : uSide == 2 ? vec2(1.0 - t, 1.0) : vec2(0.0, 1.0 - t);
  vN = uSide == 0 ? vec3(0, 0, -1) : uSide == 1 ? vec3(1, 0, 0) : uSide == 2 ? vec3(0, 0, 1) : vec3(-1, 0, 0);
  int n = textureSize(uLand, 0).x; ivec2 c = clamp(ivec2(uv * float(n)), ivec2(0), ivec2(n - 1));
  vec4 l = texelFetch(uLand, c, 0); float h = l.r + l.g;
  float y = top == 1 ? h : uFloor;
  vZ = y; vTop = h - y;
  gl_Position = uVP * vec4((uv.x - 0.5) * uL, y * uExag, (uv.y - 0.5) * uL, 1.0);
}`;
const SIDE_FS = HEADER + `
uniform sampler2D uLutC; uniform vec2 uLutZ; uniform vec3 uSun; uniform int uStrata;
in float vZ; in vec3 vN; in float vTop;
out vec4 o;
void main() {
  vec3 c = uStrata == 1 ? texture(uLutC, vec2(clamp((vZ - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb * 0.62 : vec3(0.36, 0.31, 0.27);
  c *= 0.92 + 0.08 * sin(vZ * 0.9);
  float l = 0.55 + 0.45 * max(dot(vN, normalize(uSun)), 0.0);
  o = vec4(c * l, 1.0);
}`;
const SKY_FS = HEADER + `
uniform vec3 uTop, uLow; uniform float uH; out vec4 o;
void main() { float t = gl_FragCoord.y / uH; o = vec4(mix(uLow, uTop, smoothstep(0.0, 1.0, t)), 1.0); }`;

export function makeView(G) {
  const gl = G.gl;
  const land = G.prog(LAND_FS, LAND_VS), side = G.prog(SIDE_FS, SIDE_VS), sky = G.prog(SKY_FS);
  let M = 0, ibo = null, count = 0;
  function grid(m) {
    if (m === M) return;
    M = m; if (ibo) gl.deleteBuffer(ibo);
    const idx = new Uint32Array((m - 1) * (m - 1) * 6); let k = 0;
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) {
      const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    count = idx.length;
  }
  // (the sky is drawn with its own small routine: the pass helper draws into textures only)
  function drawSky(w, h) {
    gl.useProgram(sky.p);
    gl.uniform3fv(sky.u.uTop.loc, [0.66, 0.75, 0.84]); gl.uniform3fv(sky.u.uLow.loc, [0.83, 0.87, 0.90]); gl.uniform1f(sky.u.uH.loc, h);
    gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function setU(P, U) {
    let unit = 0;
    for (const k in U) {
      const d = P.u[k]; if (!d) continue; const v = U[k];
      if (d.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(d.loc, unit++); }
      else if (d.type === gl.FLOAT) gl.uniform1f(d.loc, v);
      else if (d.type === gl.INT) gl.uniform1i(d.loc, v);
      else if (d.type === gl.UNSIGNED_INT) gl.uniform1ui(d.loc, v >>> 0);
      else if (d.type === gl.FLOAT_VEC2) gl.uniform2fv(d.loc, v);
      else if (d.type === gl.FLOAT_VEC3) gl.uniform3fv(d.loc, v);
      else if (d.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(d.loc, false, v);
    }
  }
  function render(o) {
    const d = o.out; if (!d || !d.land) return;
    const n = d.n, m = Math.min(n, o.meshMax || 1024) + 1;
    grid(m);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    drawSky(o.w, o.h);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const sun = o.sun, skyC = [0.74, 0.80, 0.86];
    // the land's top
    gl.useProgram(land.p);
    const baked = d.baked ? 1 : 0, dummy = d.land;
    setU(land, { uLand: d.land, uLake: d.lake || dummy, uAlb: d.alb || dummy, uNrm: d.nrm || dummy, uLgt: d.lgt || dummy, uArea: d.area || dummy, uWet: d.wet || dummy, uLutC: o.lutC,
      uLutH: o.lutH, uRockf: o.rockf || dummy, uFaces: o.faces && o.rockf ? 1 : 0, uJoints: o.joints, uJointSize: o.jointSize, uRockSeed: o.rockSeed >>> 0,
      uLutZ: o.lutZ, uM: m, uL: o.L, uExag: o.exag, uHmin: o.hmin, uHmax: o.hmax, uVP: o.cam.vp, uMode: o.mode, uBaked: baked, uLakes: d.lake && d.baked ? 1 : 0,
      uCellArea: (o.L / n) ** 2, uSun: sun, uEye: o.cam.eye, uSky: skyC });
    gl.bindVertexArray(G.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    // the four sides
    gl.useProgram(side.p);
    setU(side, { uLand: d.land, uLutC: o.lutC, uLutZ: o.lutZ, uM: m, uL: o.L, uExag: o.exag, uFloor: o.floor, uVP: o.cam.vp, uSun: sun, uStrata: o.strata ? 1 : 0 });
    for (let s = 0; s < 4; s++) { gl.uniform1i(side.u.uSide.loc, s); gl.drawArrays(gl.TRIANGLE_STRIP, 0, m * 2); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  }
  return { render };
}

// ---- small matrix helpers (column-major, as WebGL wants) ----
export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function lookDir(eye, yaw, pitch) {
  // forward from yaw (about the up axis, 0 = toward -z) and pitch (up positive)
  const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
  const r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
}
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
