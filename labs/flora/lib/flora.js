// THE FLORA LIBRARY for three.js: any plant from a recipe, drawn with one material and one painted atlas per style.
//
//   const flora = new Flora({ plants: ['oak', 'cycad', 'tuftTall'] });      // paints the leaf pictures those plants use
//   scene.add(flora.plant('oak', { quality: 'normal', seed: 7 }));           // one plant (a Mesh); or flora.field(...)
//   flora.update(clock.elapsedTime);                                          // each frame: the wind
//
//   new Flora({ style: 'real' | 'low', plants: [ids] | null (all), scale: 1 | 0.5 (the atlas's size), coverage: true })
//   flora.plant(id | recipe, { seed, growth, quality | triangles, shadow })   -> THREE.Mesh (its .userData.plant: the numbers)
//   flora.field(id | recipe, count, { seed, quality | triangles, shadow })     -> THREE.InstancedMesh with .place(i, x, y, z, turn, size)
//   flora.setSun(direction, colour), flora.setSky(sky, ground), flora.setWind(dirX, dirZ, strength), flora.lessons.*
//   flora.memory() -> bytes of texture
//
// What a game gets without asking: leaves that are truly see-through between (cut-out, edges smoothed where the screen
// is multisampled), small copies of the pictures that keep thin needles and blades, normals that point out of the crown
// instead of along each card, the inside and underside darker, light through the leaves when you look toward the sun, a
// soft shadow on the ground shaped like the plant, cards that fade when seen edge-on, wind, and a different tint per copy.
import * as THREE from 'three';
import { packCells, BARK, BARKS } from './cells.js';
import { paintAtlas, paintBark, paintGround } from './paint.js';
import { mipChain } from './mips.js';
import { growPlant, cellsOf } from './grow.js';
import { RECIPE, RECIPES } from './recipes.js';

const VERT = /* glsl */`
attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aColC; attribute vec4 aWind;
#ifdef USE_INSTANCING
attribute vec4 aVary;
#endif
uniform float uTime; uniform vec4 uWind;
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix; vVary = aVary;
  #else
    vVary = vec4(0.0);
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vec3 base = m[3].xyz; float sc = length(m[1].xyz);
  // wind: the whole plant leans, more the higher up, harder in a gust; each leaf shivers on its own
  float phase = base.x * 0.13 + base.z * 0.17;
  float gust = 0.5 + 0.5 * sin(uTime * 0.43 - dot(base.xz, uWind.xy) * 0.09) * sin(uTime * 0.17 + phase * 0.3);
  float lean = (sin(uTime * 1.12 + phase) * 0.5 + sin(uTime * 2.37 + phase * 1.7) * 0.2 + gust * 0.9) * 0.0075 * uWind.z;
  float push = lean * aWind.x * aWind.x * 32.0 * sc;
  float shiver = sin(uTime * 5.1 + phase + dot(wp.xyz, vec3(2.7, 1.9, 3.1)) + aWind.z * 6.2832) * aWind.y * 2.0 * (gust * 0.05 + 0.016) * uWind.z * min(1.0, sc);
  wp.xyz += vec3(uWind.x * push + shiver * 0.6, shiver, uWind.y * push + shiver * 0.5);
  vW = wp.xyz; vN = normalize(mat3(m) * normal); vUv = uv;
  vA = pow(aColA.rgb, vec3(2.2)); vB = pow(aColB.rgb, vec3(2.2)); vC = pow(aColC.rgb, vec3(2.2));
  vData = vec4(aColA.a, aColB.a, aColC.a, aWind.w);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
uniform sampler2D uAtlas; uniform sampler2D uBark;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGroundCol; uniform vec3 uSoil;
uniform vec4 uLessons;      // crown normals, darker inside, light through leaves, a tint per copy
uniform vec4 uMore;         // self-shade, edge-on fade, cut-off, (spare)
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary;
#include <common>
#include <fog_pars_fragment>
void main() {
  float bark = step(0.75, vData.w), fade = uMore.y * (1.0 - step(0.25, vData.w));
  vec4 t;
  if (bark > 0.5) {          // the bark strip: repeats round the trunk and along it
    float strip = floor(vUv.x / 16.0); vec2 q = vec2(vUv.x - strip * 16.0, vUv.y);
    vec2 uvb = vec2((strip + 0.03 + 0.94 * fract(q.x)) / ${BARKS.length}.0, q.y);
    #if __VERSION__ >= 300
      t = textureGrad(uBark, uvb, dFdx(vec2(q.x / ${BARKS.length}.0, q.y)), dFdy(vec2(q.x / ${BARKS.length}.0, q.y)));
    #else
      t = texture2D(uBark, uvb);
    #endif
    t.a = 1.0;
  } else t = texture2D(uAtlas, vUv);
  vec3 V = normalize(cameraPosition - vW);
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
  float facing = abs(dot(fn, V));
  if (dot(fn, V) < 0.0) fn = -fn;
  float a = t.a;
  #ifdef FLORA_COVERAGE
    a = clamp((a - uMore.z) / max(fwidth(a), 0.0001) + 0.5, 0.0, 1.0);
    a *= mix(1.0, smoothstep(0.1, 0.3, facing), fade);       // a card seen edge-on fades instead of showing as a line
    if (a < 0.02) discard;
  #else
    a *= mix(1.0, smoothstep(0.0, 0.3, facing) * 0.6 + 0.4 + 0.6 * step(0.3, facing), fade);
    if (a < uMore.z) discard;
    a = 1.0;
  #endif
  vec3 Nc = normalize(vN);
  vec3 N = normalize(mix(fn, Nc, uLessons.x));
  float ndl = dot(N, uSunDir);
  float ao = mix(1.0, vData.x, uLessons.y);
  float diff = clamp((ndl + 0.3) / 1.3, 0.0, 1.0);
  diff *= mix(1.0, smoothstep(-0.75, 0.25, dot(Nc, uSunDir)), uMore.x);          // the far side of the crown is in the crown's own shade
  vec4 vary = vVary * uLessons.w;
  vec3 leafCol = mix(vA, vB, clamp(t.g + vary.y, 0.0, 1.0)) * (t.r * 1.55 + 0.14);
  leafCol = mix(leafCol, vC * (t.r * 1.4 + 0.2), smoothstep(0.3, 0.7, t.b));
  vec3 barkCol = mix(vA, vB, t.g) * (t.r * 1.25 + 0.22);
  vec3 alb = mix(leafCol, barkCol, bark) * mix(0.5, 1.0, ao) * (1.0 + vary.x) * mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);
  float root = vData.z * (1.0 - bark);
  alb *= 1.0 - 0.45 * root * root;                                               // a tuft is dark at its roots
  vec3 sky = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * (ao * 0.7 + 0.3);
  float toSun = clamp(dot(-V, uSunDir), 0.0, 1.0);
  float through = (pow(toSun, 3.0) + clamp(-ndl * 0.7 + 0.3, 0.0, 1.0) * 0.22) * (vData.y * 0.65 + 0.35) * 0.42 + pow(toSun, 5.0) * vData.y * 0.25;
  vec3 col = alb * (uSunCol * diff + sky) + alb * vec3(1.5, 1.2, 0.42) * uSunCol * through * (1.0 - bark) * uLessons.z * ao;
  col = mix(col, uSoil, smoothstep(0.8, 1.0, root));                             // and takes the ground's own colour at the very foot, so no card shows a straight bottom edge
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const SHADOW_VERT = /* glsl */`
varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 mvPosition = viewMatrix * m * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SHADOW_FRAG = /* glsl */`
uniform sampler2D uMap; uniform float uDark; uniform vec3 uTint; varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  float d = texture2D(uMap, vUv).r * uDark;
  gl_FragColor = vec4(uTint, d);
  #include <fog_fragment>
}`;

export class Flora {
  constructor({ style = 'real', plants = null, scale = 1, coverage = true, anisotropy = 4, recipes = null } = {}) {
    this.style = style; this.recipes = { ...RECIPE, ...(recipes || {}) };
    const ids = plants || Object.keys(this.recipes), names = new Set();
    for (const id of ids) for (const c of cellsOf(this.recipeOf(id))) names.add(c);
    if (!plants) this.layout = packCells(undefined, scale); else this.layout = packCells([...names], scale);
    const t0 = performance.now();
    const art = paintAtlas(style, this.layout), t1 = performance.now();
    this.atlasCells = art.cells; this.atlasChain = mipChain(art.rgba, art.width, art.height, art.cells, { cutoff: 0.45 });
    const t2 = performance.now();
    this.atlas = dataTexture(this.atlasChain, anisotropy, false);
    const bark = paintBark(style); this.barkChain = mipChain(bark.rgba, bark.width, bark.height, [], { keep: false });
    this.bark = dataTexture(this.barkChain, anisotropy, true);
    this.times = { paint: t1 - t0, mips: t2 - t1, bark: performance.now() - t2 };
    this.uniforms = {
      uAtlas: { value: this.atlas }, uBark: { value: this.bark }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(0.86, 0.51, 1, 1) },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.72, 0.53).normalize() }, uSunCol: { value: new THREE.Color(1.0, 0.95, 0.86).multiplyScalar(0.98) },
      uSkyCol: { value: new THREE.Color(0.36, 0.43, 0.55) }, uGroundCol: { value: new THREE.Color(0.2, 0.18, 0.13) }, uSoil: { value: new THREE.Color(0.1, 0.085, 0.055) },
      uLessons: { value: new THREE.Vector4(1, 1, 1, 1) }, uMore: { value: new THREE.Vector4(1, style === 'low' ? 0.35 : 1, 0.45, 0) },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    };
    this.coverage = coverage;
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, defines: coverage ? { FLORA_COVERAGE: 1 } : {} });
    this.material.alphaToCoverage = !!coverage; this.material.extensions = { derivatives: true };
    this.shadowUniforms = { uDark: { value: 0.5 }, uTint: { value: new THREE.Color(0.03, 0.035, 0.05) } };
    this._shadows = new Set(); this._sunBaked = new THREE.Vector3();
    // the lighting lessons, each a switch (1 on, 0 off) a lab or a game can turn
    const L = this.uniforms.uLessons.value, M = this.uniforms.uMore.value, self = this;
    this.lessons = {
      get crownNormals() { return L.x; }, set crownNormals(v) { L.x = +v; }, get innerDark() { return L.y; }, set innerDark(v) { L.y = +v; },
      get lightThrough() { return L.z; }, set lightThrough(v) { L.z = +v; }, get tintPerCopy() { return L.w; }, set tintPerCopy(v) { L.w = +v; },
      get selfShade() { return M.x; }, set selfShade(v) { M.x = +v; }, get edgeFade() { return M.y; }, set edgeFade(v) { M.y = +v; },
      get groundShadow() { return self.shadowUniforms.uDark.value > 0 ? 1 : 0; }, set groundShadow(v) { self.shadowUniforms.uDark.value = v ? 0.5 : 0; },
    };
  }
  recipeOf(id) { const r = typeof id === 'string' ? this.recipes[id] : id; if (!r) throw new Error('Flora: no plant called "' + id + '"'); return r; }
  // the plant as plain arrays (grow.js), with this atlas's picture corners
  grow(id, opts = {}) { return growPlant(this.recipeOf(id), { ...opts, uv: this.layout.uv }); }
  geometry(id, opts = {}) {
    const p = this.grow(id, opts), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
    g.setAttribute('aColA', new THREE.BufferAttribute(p.colA, 4, true)); g.setAttribute('aColB', new THREE.BufferAttribute(p.colB, 4, true)); g.setAttribute('aColC', new THREE.BufferAttribute(p.colC, 4, true)); g.setAttribute('aWind', new THREE.BufferAttribute(p.wind, 4, true));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    const r = Math.max(p.radius, p.height) * 1.1;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, p.height / 2, 0), r); g.boundingBox = new THREE.Box3(new THREE.Vector3(-p.radius, p.floor, -p.radius), new THREE.Vector3(p.radius, p.height, p.radius));
    g.userData.plant = { id: this.recipeOf(id).id, triangles: p.triangles, vertices: p.vertices, height: p.height, radius: p.radius, detail: p.detail, stats: p.stats, crown: p.crown };
    return g;
  }
  plant(id, opts = {}) {
    const g = this.geometry(id, opts), mesh = new THREE.Mesh(g, this.material);
    mesh.userData.plant = g.userData.plant; mesh.frustumCulled = true;
    if (opts.shadow !== false) { const s = this.shadowOf(g); if (s) mesh.add(s); }
    return mesh;
  }
  // many copies of one plant in one draw call (and one more for their shadows): place each with .place()
  field(id, count, opts = {}) {
    const g = this.geometry(id, opts), mesh = new THREE.InstancedMesh(g, this.material, count), vary = new Float32Array(count * 4);
    g.setAttribute('aVary', new THREE.InstancedBufferAttribute(vary, 4));
    mesh.userData.plant = g.userData.plant; mesh.frustumCulled = false;
    const sh = opts.shadow !== false ? this.shadowOf(g, count) : null; if (sh) { sh.frustumCulled = false; mesh.userData.shadow = sh; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ID = new THREE.Quaternion();
    // turn: radians round the stem; size: 1 = the plant as grown; tint: a number 0..1 that picks this copy's own shade
    mesh.place = (i, x, y, z, turn = 0, size = 1, tint = Math.random()) => {
      mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, turn), S.set(size, size, size)));
      const h = (n) => { const v = Math.sin((tint + n) * 127.1) * 43758.5453; return v - Math.floor(v); };
      vary[i * 4] = (h(1) - 0.5) * 0.3; vary[i * 4 + 1] = (h(2) - 0.5) * 0.3; vary[i * 4 + 2] = h(3) * h(3); vary[i * 4 + 3] = 0;
      if (sh) sh.setMatrixAt(i, M.compose(P.set(x, y, z), ID, S.set(size, 1, size)));
    };
    mesh.placed = () => { mesh.instanceMatrix.needsUpdate = true; g.attributes.aVary.needsUpdate = true; if (sh) sh.instanceMatrix.needsUpdate = true; };
    return mesh;
  }
  // A soft shadow on the ground in the plant's own shape: its triangles dropped along the sun's rays onto a small picture
  // and blurred. No shadow map. Made again when the sun moves (setSun).
  shadowOf(geometry, count = 0) {
    const tex = new THREE.DataTexture(new Uint8Array(SH * SH * 4), SH, SH, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: tex }, ...this.shadowUniforms, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.uniforms.uDark = this.shadowUniforms.uDark; mat.uniforms.uTint = this.shadowUniforms.uTint;
    const mesh = count ? new THREE.InstancedMesh(plane, mat, count) : new THREE.Mesh(plane, mat);
    mesh.renderOrder = -1; mesh.userData.flora = { geometry, tex, plane, isShadow: true };
    this._shadows.add(mesh); this._bakeShadow(mesh);
    mesh.addEventListener('removed', () => {});
    return mesh;
  }
  _bakeShadow(mesh) {
    const { geometry, tex, plane } = mesh.userData.flora, L = this.uniforms.uSunDir.value, ly = Math.max(0.2, L.y), sx = -L.x / ly, sz = -L.z / ly;
    const pos = geometry.attributes.position.array, idx = geometry.index.array, kind = geometry.attributes.aWind.array, uvs = geometry.attributes.uv.array, A = new Float32Array(SH * SH);
    const lv = this.atlasChain[Math.min(3, this.atlasChain.length - 1)], la = lv.data, lw = lv.width, lh = lv.height;      // (a small copy of the atlas: is this spot of the card leaf or sky?)
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < pos.length; i += 3) { const y = Math.max(0, pos[i + 1]), x = pos[i] + sx * y, z = pos[i + 2] + sz * y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const pad = Math.max(x1 - x0, z1 - z0) * 0.1 + 0.05; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
    const w = x1 - x0, h = z1 - z0, px = Math.max(w, h) / SH, cell = px * px;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, P = [];
      for (const o of [a, b, c]) { const y = Math.max(0, pos[o + 1]); P.push((pos[o] + sx * y - x0) / w * SH, (pos[o + 2] + sz * y - z0) / h * SH); }
      const area = Math.abs((P[2] - P[0]) * (P[5] - P[1]) - (P[4] - P[0]) * (P[3] - P[1])) * 0.5, wood = kind[idx[t] * 4 + 3] > 200;
      const ia = idx[t] * 2, ib = idx[t + 1] * 2, ic = idx[t + 2] * 2;
      const edge = Math.max(Math.hypot(P[2] - P[0], P[3] - P[1]), Math.hypot(P[4] - P[0], P[5] - P[1]), Math.hypot(P[4] - P[2], P[5] - P[3])), n = Math.min(10, Math.max(1, Math.ceil(edge / 0.8)));
      const each = Math.max(area, wood ? edge * 0.35 : 0) / (n * (n + 1) / 2);
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
        const u = (i + 1 / 3) / n, v = (j + 1 / 3) / n, x = P[0] + (P[2] - P[0]) * u + (P[4] - P[0]) * v - 0.5, y = P[1] + (P[3] - P[1]) * u + (P[5] - P[1]) * v - 0.5, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        if (xi < 0 || yi < 0 || xi >= SH - 1 || yi >= SH - 1) continue;
        let k = 1;
        if (!wood) { const tu = uvs[ia] + (uvs[ib] - uvs[ia]) * u + (uvs[ic] - uvs[ia]) * v, tv = uvs[ia + 1] + (uvs[ib + 1] - uvs[ia + 1]) * u + (uvs[ic + 1] - uvs[ia + 1]) * v; k = la[(Math.min(lh - 1, Math.max(0, Math.floor(tv * lh))) * lw + Math.min(lw - 1, Math.max(0, Math.floor(tu * lw)))) * 4 + 3] / 255 * 0.8; if (k < 0.05) continue; }
        k *= each;
        A[yi * SH + xi] += k * (1 - fx) * (1 - fy); A[yi * SH + xi + 1] += k * fx * (1 - fy); A[(yi + 1) * SH + xi] += k * (1 - fx) * fy; A[(yi + 1) * SH + xi + 1] += k * fx * fy;
      }
    }
    const B = new Float32Array(SH * SH);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < SH; y++) for (let x = 0; x < SH; x++) B[y * SH + x] = (A[y * SH + Math.max(0, x - 1)] + A[y * SH + x] * 2 + A[y * SH + Math.min(SH - 1, x + 1)]) / 4;
      for (let y = 0; y < SH; y++) for (let x = 0; x < SH; x++) A[y * SH + x] = (B[Math.max(0, y - 1) * SH + x] + B[y * SH + x] * 2 + B[Math.min(SH - 1, y + 1) * SH + x]) / 4;
    }
    const d = tex.image.data;
    for (let i = 0; i < SH * SH; i++) { const v = Math.round(255 * (1 - Math.exp(-A[i] * 1.6))); d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    tex.needsUpdate = true;
    const p = plane.attributes.position, uv = plane.attributes.uv, C = [[x0, z0, 0, 0], [x1, z0, 1, 0], [x0, z1, 0, 1], [x1, z1, 1, 1]];
    for (let i = 0; i < 4; i++) { p.setXYZ(i, C[i][0], 0.012, C[i][1]); uv.setXY(i, C[i][2], C[i][3]); }
    p.needsUpdate = true; uv.needsUpdate = true; plane.computeBoundingSphere(); plane.computeBoundingBox();
    void cell;
  }
  // free a plant made by plant() or field()
  dispose(mesh) {
    const kids = [...mesh.children, mesh.userData.shadow].filter(Boolean);
    for (const k of kids) if (k.userData.flora && k.userData.flora.isShadow) { this._shadows.delete(k); k.userData.flora.tex.dispose(); k.geometry.dispose(); k.material.dispose(); }
    mesh.geometry.dispose();
  }
  setSun(dir, colour) {
    this.uniforms.uSunDir.value.copy(dir).normalize(); if (colour) this.uniforms.uSunCol.value.copy(colour);
    if (this._sunBaked.distanceTo(this.uniforms.uSunDir.value) > 0.01) { this._sunBaked.copy(this.uniforms.uSunDir.value); for (const s of this._shadows) this._bakeShadow(s); }
  }
  setSky(sky, ground, soil) { if (sky) this.uniforms.uSkyCol.value.copy(sky); if (ground) this.uniforms.uGroundCol.value.copy(ground); if (soil) this.uniforms.uSoil.value.copy(soil); }
  // The ground under a meadow, painted with the same blades as the tufts (repeats without a seam): colour it in a ground
  // shader as mix(A, B, green) * (red * 1.55 + 0.14) * groundLight(), with the meadow's own two leaf colours A and B.
  groundTexture(size = 1024) {
    if (!this._ground) { const g = paintGround(this.style, size), chain = mipChain(g.rgba, g.width, g.height, [], { keep: false }); this._ground = dataTexture(chain, 8, true); this._ground.wrapS = THREE.RepeatWrapping; this._ground.userData.mean = g.mean; this.groundChain = chain; }
    return this._ground;
  }
  // the light a level piece of ground gets (a tuft's cards get the same, so they never flash as they turn)
  groundLight() { const u = this.uniforms; return new THREE.Color().copy(u.uSunCol.value).multiplyScalar(Math.min(1, Math.max(0, (u.uSunDir.value.y + 0.3) / 1.3))).add(u.uSkyCol.value); }
  // the colour the painted ground shows on the whole with leaf colours a and b: tuft roots take it (setSky's soil)
  groundColour(a, b) { const m = this.groundTexture().userData.mean; return new THREE.Color().copy(a).lerp(b, m[1]).multiplyScalar(m[0] * 1.55 + 0.14).multiply(this.groundLight()); }
  setWind(x, z, strength, gusts = 1) { const l = Math.hypot(x, z) || 1; this.uniforms.uWind.value.set(x / l, z / l, strength, gusts); }
  update(time) { this.uniforms.uTime.value = time; }
  // bytes of texture on the graphics card (every level of both pictures)
  memory() { const sum = (chain) => chain.reduce((n, l) => n + l.width * l.height * 4, 0); return { atlas: sum(this.atlasChain), bark: sum(this.barkChain), total: sum(this.atlasChain) + sum(this.barkChain), size: [this.layout.width, this.layout.height] }; }
}
const SH = 128;

function dataTexture(chain, anisotropy, repeat) {
  const tex = new THREE.DataTexture(chain[0].data, chain[0].width, chain[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = chain; tex.generateMipmaps = false; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; tex.flipY = false; tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}
export { RECIPES, RECIPE };
