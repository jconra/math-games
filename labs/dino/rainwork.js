// THE RAIN, THE SPLASHES, THE MIST AFTER IT AND THE BOLTS, DRAWN (weather.js says how much of each; asked for when the first cloud comes, and its programs made ready then: never at the first
// drop, in the middle of play). What gives false rain away is a sheet stuck to the screen, so here every streak has a place of its own in the world:
//   STREAKS   thin quads, each a drop's path in the twentieth of a second an eye holds on to. A box of them goes with the eye, but where each is in it is worked out from the world's own places
//             (fract of place over box), so walk or turn and you go past them, and they slant the more the faster you go. Two boxes: close round you, and out to some twenty metres.
//   VEILS     from there to about sixty metres, where one drop is finer than a pixel: tall see-through strips of many, falling and drifting as the drops do, thicker in a gust. Past that the
//             rain is in the air itself (air.js: the haze comes nearer and greyer).
//   SPLASHES  where drops strike the ground, or a roof, within some twelve metres; and after the rain the drops that still fall from the leaves, each with its own small splash.
//   MIST      soft wisps that lift off wet jungle once it stops.   BOLT   weatherrules.js boltPath, its lines as wide as a pixel at the least, a pale glow round them.
// None under a roof: `roof`, a small picture from above of how high the roofs are (weather.js roof), is looked at for each drop. All of it is five draws.
//   const R = makeRainwork({ camera, heightAt, waterDepthAt }); group.add(R.group); await R.ready(renderer, scene); R.set(dial value); R.update({...}); R.bolt(path, at); R.dispose()
import * as THREE from 'three';
import { airOn } from './air.js?v=2';
export const BOX = [[15, 12, 15], [46, 30, 46]], VEIL = [130, 44, 130], LAMPS = 4, HOLDS = 0.05, SPLASHES = 700, WISPS = 44, LINES = 900;
const F16 = 16, v3 = (a) => `vec3(${a.map((n) => n.toFixed(1)).join(', ')})`;
// (a drop's place: it falls at 14 to 18 sixteenths of the pace, so what has fallen can start again every 16 boxes with nobody the wiser)
const PLACE = `
uniform vec3 rEye, rVel, rCam, rLight; uniform float rMuch, rPx; uniform sampler2D rRoof; uniform vec4 rRoofAt; uniform vec4 rLampAt[${LAMPS}]; uniform vec3 rLampCol[${LAMPS}];
float paceOf(float r) { return 0.875 + floor(r * 4.999) / 16.0; }
vec3 placeOf(vec3 own, vec3 moved, vec3 box, float pace) { return rEye + (fract(own + moved * pace / box - rEye / box) - 0.5) * box; }
float under(vec3 p) { vec2 q = (p.xz - rRoofAt.xy) / rRoofAt.z; if (abs(q.x) >= 1.0 || abs(q.y) >= 1.0) return 0.0; float h = texture2D(rRoof, q * 0.5 + 0.5).r * 255.0 / 12.0; return h > 0.0 && p.y < rRoofAt.w + h ? 1.0 : 0.0; }
vec3 lampsAt(vec3 p) { vec3 c = vec3(0.0); for (int i = 0; i < ${LAMPS}; i++) { if (rLampAt[i].w <= 0.0) continue; float d = distance(p, rLampAt[i].xyz) / rLampAt[i].w; c += rLampCol[i] * max(0.0, 1.0 - d) / (0.08 + d * d * 6.0); } return c; }
`;
const STREAK_V = `attribute vec4 aR; uniform vec3 rMoved, rMoved2; varying float vA, vS, vL; varying vec3 vC;${PLACE}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vS = position.x; vL = position.y; vC = vec3(0.0); if (fract(aR.w * 7.13 + aR.x * 3.1) >= rMuch) return;
  float out_ = step(0.56, aR.w), k = paceOf(fract(aR.w * 23.7)); vec3 box = out_ > 0.5 ? ${v3(BOX[1])} : ${v3(BOX[0])}, p = placeOf(aR.xyz, out_ > 0.5 ? rMoved2 : rMoved, box, k);
  if (under(p) > 0.5) return;
  vec3 seen = (rVel * k - rCam) * ${HOLDS} * (0.75 + 0.5 * fract(aR.w * 91.3)), a = (viewMatrix * vec4(p, 1.0)).xyz, b = (viewMatrix * vec4(p - seen, 1.0)).xyz; if (a.z > -0.25 || b.z > -0.25) return;
  vec3 m = mix(a, b, position.y), side = cross(b - a, m); float sl = length(side), d = length(m); if (sl < 1e-5) return; side /= sl;
  float wide = (out_ > 0.5 ? 0.0065 : 0.0036) * (0.7 + 0.6 * fract(aR.w * 37.9)), px = rPx * d, w = max(wide, px * 1.15); m += side * position.x * w * 0.5;
  vec3 e = abs(p - rEye) / box; float r = length(e.xz), edge = 1.0 - smoothstep(0.36, 0.5, max(r, e.y));
  vA = min(1.0, pow(wide / w, 0.72)) * edge * (out_ > 0.5 ? smoothstep(4.0, 8.0, d) * 0.85 : smoothstep(0.4, 1.3, d) * 0.62); vC = rLight + lampsAt(p); gl_Position = projectionMatrix * vec4(m, 1.0);
}`;
const STREAK_F = `varying float vA, vS, vL; varying vec3 vC;
void main() { float a = vA * (1.0 - vS * vS) * smoothstep(0.0, 0.2, vL) * (1.0 - smoothstep(0.45, 1.0, vL)); if (a < 0.004) discard; gl_FragColor = vec4(vC, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VEIL_V = `attribute vec4 aR; uniform vec3 rMoved; uniform vec2 rGust; varying vec2 vQ; varying float vA; varying vec3 vC;${PLACE}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vQ = vec2(position.x * 0.8 + floor(aR.w * 8.0) * 0.37, position.y * 1.2 + aR.x); vC = vec3(0.0); if (fract(aR.w * 7.13 + aR.x * 3.1) >= rMuch) return;
  float k = paceOf(fract(aR.w * 23.7)); vec3 p = placeOf(aR.xyz, rMoved, ${v3(VEIL)}, k); if (under(p) > 0.5) return;
  vec3 way = normalize(rVel * k), at = p - way * (position.y - 0.5) * 13.0, to = p - rEye, side = cross(way, to); float d = length(to); side /= max(length(side), 1e-4); at += side * position.x * 3.4;
  float gust = 0.5 + 0.5 * sin(dot(p.xz, rVel.xz) * 0.022 + rGust.x + sin(p.x * 0.03 - p.z * 0.021) * 1.7); vec3 e = abs(p - rEye) / ${v3(VEIL)};
  vA = smoothstep(9.0, 24.0, d) * (1.0 - smoothstep(0.38, 0.5, length(e.xz))) * (1.0 - smoothstep(0.35, 0.5, e.y)) * mix(1.0, 0.35 + 1.1 * gust, rGust.y) * 0.2; vC = rLight + lampsAt(p); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const VEIL_F = `uniform sampler2D rDrops; varying vec2 vQ; varying float vA; varying vec3 vC; varying vec2 vE;
void main() { float a = vA * texture2D(rDrops, vQ).r * smoothstep(0.0, 0.42, vE.x) * smoothstep(1.0, 0.58, vE.x) * smoothstep(0.0, 0.42, vE.y) * smoothstep(1.0, 0.58, vE.y); if (a < 0.003) discard; gl_FragColor = vec4(vC, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// a splash: aFrom its place and moment, aOwn its size, how high it still has to fall (0: struck), a number of its own
const SPLASH_V = `attribute vec4 aFrom; attribute vec3 aOwn; uniform float rNow, rHigh, rTilt; varying float vT, vN, vFall, vFlat; varying vec3 vC;${PLACE}
void main() {
  float t = rNow - aFrom.w, fall = aOwn.y > 0.0 ? sqrt(aOwn.y / 4.9) : 0.0, live = 0.24; vT = (t - fall) / live; vN = aOwn.z; vFall = t < fall ? 1.0 : 0.0; vC = vec3(0.0); vFlat = rTilt; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0;
  if (t < 0.0 || vT > 1.0) return; vec3 p = aFrom.xyz; if (vFall > 0.5) p.y += aOwn.y - 4.9 * t * t; else p.y += aOwn.x * 0.22;
  vec4 mv = viewMatrix * vec4(p, 1.0); if (mv.z > -0.3) return; gl_Position = projectionMatrix * mv; gl_PointSize = clamp((vFall > 0.5 ? 0.05 : aOwn.x) * rHigh * projectionMatrix[1][1] / -mv.z, vFall > 0.5 ? 2.0 : 0.0, 90.0); vC = (rLight + lampsAt(p)) * (1.0 - smoothstep(9.0, 15.0, -mv.z));
}`;
const SPLASH_F = `varying float vT, vN, vFall, vFlat; varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y; float a = 0.0;
  if (vFall > 0.5) a = 0.5 * (1.0 - smoothstep(0.1, 0.35, abs(q.x))) * (1.0 - smoothstep(0.3, 1.0, abs(q.y)));
  else {          // (a ring thrown out along the ground, and four or five beads up out of it that fall back)
    vec2 e = vec2(q.x, (q.y + 0.62) / max(0.22, vFlat)); float r = length(e), R = 0.15 + 0.7 * sqrt(vT); a = 0.5 * (1.0 - smoothstep(0.0, 0.16, abs(r - R))) * (1.0 - vT);
    for (int i = 0; i < 5; i++) { float h = fract(vN * (3.7 + float(i) * 5.1)), an = 6.2832 * (float(i) + h) / 5.0, up = 1.1 + 1.5 * fract(h * 7.3); vec2 b = vec2(cos(an) * (0.12 + 0.75 * vT), -0.62 + 0.25 * sin(an) * vFlat * vT + up * vT * (1.0 - vT) * 1.9); a = max(a, 0.75 * (1.0 - smoothstep(0.05, 0.13, length(q - b))) * (1.0 - vT * vT)); }
  }
  if (a < 0.02) discard; gl_FragColor = vec4(vC, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const MIST_V = `attribute vec4 aFrom; attribute vec4 aOwn; uniform float rNow, rMist; uniform vec3 rDrift, rLight; varying vec2 vQ; varying float vA, vN; varying vec3 vC;
void main() {
  float t = (rNow - aFrom.w) / aOwn.y; vQ = position.xy; vN = aOwn.z; vC = rLight; vA = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (t < 0.0 || t > 1.0) return;
  vec3 p = aFrom.xyz + vec3(rDrift.x, 0.0, rDrift.z) * t * aOwn.y * 0.35; p.y += t * aOwn.y * 0.42; vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z, s = aOwn.x * (0.6 + 0.8 * t);
  mv.xy += vec2(position.x * s, position.y * s * 0.5); gl_Position = projectionMatrix * mv; vA = rMist * smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.55, 1.0, t)) * smoothstep(12.0, 40.0, d) * 0.34;
}`;
const MIST_F = `uniform float rNow; varying vec2 vQ; varying float vA, vN; varying vec3 vC;
float mh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + 1.0), f.x), f.y); }
void main() { if (vA <= 0.0) discard; vec2 q = vQ * vec2(1.6, 1.1) + vN * 40.0; q.x += rNow * 0.03; float n = mn(q * 1.3) * 0.5 + mn(q * 2.9 + 3.0) * 0.3 + mn(q * 6.1 + rNow * 0.05) * 0.2, r = length(vQ), a = vA * smoothstep(0.0, 0.55, n + 0.42 - r * 1.05) * (1.0 - smoothstep(0.7, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(vC, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const BOLT_V = `attribute vec3 aTo; attribute vec3 aLook; uniform float rPx, rWide; varying float vS, vK, vHalo;
void main() { vec3 a = (modelViewMatrix * vec4(position, 1.0)).xyz, b = (modelViewMatrix * vec4(aTo, 1.0)).xyz; vS = aLook.x; vK = aLook.z; vHalo = 0.0; if (a.z > -1.0 || b.z > -1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float e = abs(aLook.y) - 1.0; vHalo = step(aLook.y, 0.0); vec3 m = mix(a, b, e), d = normalize(b - a), side = normalize(cross(d, m)); float w = vHalo > 0.5 ? rWide * 40.0 * (0.4 + 0.6 * vK) : max(rWide * (0.2 + 0.8 * vK) * (0.6 + 0.8 * fract(sin(dot(position, vec3(12.99, 78.23, 37.7))) * 4375.85)), rPx * -m.z * (0.75 + 0.35 * vK)); m += side * vS * w + d * (e * 2.0 - 1.0) * w * (vHalo > 0.5 ? 0.1 : 0.35); gl_Position = projectionMatrix * vec4(m, 1.0); }`;
const BOLT_F = `uniform vec3 rCol; uniform float rLit; varying float vS, vK, vHalo;
void main() { float q = 1.0 - abs(vS), a = vHalo > 0.5 ? q * q * q * q * q * 0.013 * vK * vK : q * q * q * vK * (0.3 + 0.7 * vK); vec3 c = (vHalo > 0.5 ? vec3(0.42, 0.52, 1.0) : vec3(0.92, 0.95, 1.0)) * rCol * a * rLit; if (c.b < 0.002) discard; gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the veils' picture: many fine streaks, side by side and one over another, that meets itself at every edge; its smaller copies keep it an even grey far off
function dropsPicture() {
  const w = 128, h = 256, A = new Float32Array(w * h); let s = 77; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 460; i++) { const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), n = 12 + Math.floor(rnd() * 22), k = 0.35 + 0.65 * rnd(); for (let j = 0; j < n; j++) { const e = Math.sin(Math.PI * j / n) * k, o = ((y + j) % h) * w; A[o + x] = Math.max(A[o + x], e); A[o + (x + 1) % w] = Math.max(A[o + (x + 1) % w], e * 0.35); } }
  const B = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { B[i * 4] = Math.round(A[i] * 255); B[i * 4 + 3] = 255; } const t = new THREE.DataTexture(B, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const quad = (y0) => new THREE.BufferAttribute(new Float32Array([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0]), 3), QUAD = [0, 1, 2, 0, 2, 3];

export function makeRainwork({ roof, heightAt, waterDepthAt, trunks = () => [] }) {
  const group = new THREE.Group(); group.name = 'rain'; let seed = 3; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const U = { rEye: { value: new THREE.Vector3() }, rVel: { value: new THREE.Vector3(0, -8.5, 0) }, rCam: { value: new THREE.Vector3() }, rLight: { value: new THREE.Color() }, rMuch: { value: 0 }, rPx: { value: 0.001 }, rRoof: roof.map, rRoofAt: roof.at, rNow: { value: 0 }, rHigh: { value: 500 }, rTilt: { value: 0.4 },
    rLampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, rLampCol: { value: Array.from({ length: LAMPS }, () => new THREE.Color(0, 0, 0)) } };
  const moved = [0, 1, 2].map(() => ({ value: new THREE.Vector3() })), boxes = [...BOX, VEIL];
  const mat = (vertexShader, fragmentShader, more = {}, how = {}) => new THREE.ShaderMaterial({ uniforms: airOn({ ...U, ...more }), vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...how });
  const many = (n, y0, name, m, order) => { const g = new THREE.InstancedBufferGeometry(), R = new Float32Array(n * 4); for (let i = 0; i < R.length; i++) R[i] = rnd(); g.setAttribute('position', quad(y0)); g.setIndex(QUAD); g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4)); g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.visible = false; o.renderOrder = order; group.add(o); return o; };
  const streaks = many(9000, 0, 'streaks', mat(STREAK_V, STREAK_F, { rMoved: moved[0], rMoved2: moved[1] }), 6);
  const gust = { value: new THREE.Vector2() }, veils = many(420, 0, 'veils', mat(VEIL_V.replace('varying vec2 vQ;', 'varying vec2 vQ; varying vec2 vE;').replace('vC = vec3(0.0); if', 'vC = vec3(0.0); vE = vec2(position.x * 0.5 + 0.5, position.y); if'), VEIL_F, { rMoved: moved[2], rGust: gust, rDrops: { value: dropsPicture() } }), 5);
  // the splashes: a ring of places, the oldest given up for the newest
  const att = (n, k, C = THREE.BufferAttribute) => new C(new Float32Array(n * k), k), sg = new THREE.BufferGeometry(), sFrom = att(SPLASHES, 4), sOwn = att(SPLASHES, 3); sFrom.array.fill(-99); sg.setAttribute('position', att(SPLASHES, 3)); sg.setAttribute('aFrom', sFrom); sg.setAttribute('aOwn', sOwn);
  const splashes = new THREE.Points(sg, mat(SPLASH_V, SPLASH_F)); splashes.name = 'splashes'; splashes.frustumCulled = false; splashes.visible = false; splashes.renderOrder = 4; group.add(splashes);
  const mg = new THREE.InstancedBufferGeometry(), mFrom = att(WISPS, 4, THREE.InstancedBufferAttribute), mOwn = att(WISPS, 4, THREE.InstancedBufferAttribute), mistK = { value: 0 }, drift = { value: new THREE.Vector3() }; mFrom.array.fill(-999); mg.setAttribute('position', quad(-1)); mg.setIndex(QUAD); mg.setAttribute('aFrom', mFrom); mg.setAttribute('aOwn', mOwn); mg.instanceCount = WISPS;
  const wisps = new THREE.Mesh(mg, mat(MIST_V, MIST_F, { rMist: mistK, rDrift: drift })); wisps.name = 'wisps'; wisps.frustumCulled = false; wisps.visible = false; wisps.renderOrder = 3; group.add(wisps); const wispEnds = new Float32Array(WISPS);
  // the bolt: a core and a glow for each of its lines
  const bg = new THREE.BufferGeometry(), N = LINES * 8, bA = att(N, 3), bB = att(N, 3), bL = att(N, 3), ix = []; for (let i = 0; i < LINES * 2; i++) for (const k of QUAD) ix.push(i * 4 + k); bg.setAttribute('position', bA); bg.setAttribute('aTo', bB); bg.setAttribute('aLook', bL); bg.setIndex(ix); bg.setDrawRange(0, 0);
  const lit = { value: 0 }, wide = { value: 1 }, col = { value: new THREE.Color(1, 1, 1) }, bolt = new THREE.Mesh(bg, mat(BOLT_V, BOLT_F, { rLit: lit, rWide: wide, rCol: col }, { blending: THREE.AdditiveBlending })); bolt.name = 'bolt'; bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = 7; group.add(bolt);
  let how = { streaks: 0, veils: 0, splashes: 0, wisps: 0 }, next = 0, owed = 0, drips = 0, wisp = 0, trees = [], treesAt = 0, now = 0, lastSplash = -9, was = null, pace = new THREE.Vector3(); const size = new THREE.Vector2();
  function splash(x, z, fall, big) {
    const r = roof.topAt(x, z), deep = r == null ? waterDepthAt(x, z) : 0, y = deep > 0.02 ? heightAt(x, z) + deep : Math.max(heightAt(x, z), r ?? -1e9); if (r != null && fall) return; if (deep > 0.02) big *= 0.8;
    const i = next; next = (next + 1) % SPLASHES; sFrom.array.set([x, y + 0.012, z, now + rnd() * 0.02], i * 4); sOwn.array.set([big, fall, rnd()], i * 3); lastSplash = now + 1; sFrom.needsUpdate = sOwn.needsUpdate = true;
  }
  const R = {
    group, meshes: { streaks, veils, splashes, wisps, bolt }, get busy() { return group.children.some((o) => o.visible); },
    // (each program made, and each thing drawn once on one dot of the screen, so that the first drop is a frame like any other)
    async ready(renderer, camera, scene) { const was = group.children.map((o) => o.visible); for (const o of group.children) o.visible = true; await renderer.compileAsync(group, camera, scene);
      for (const o of group.children) o.visible = true; const dot = new THREE.WebGLRenderTarget(1, 1), had = renderer.getRenderTarget(), sh = renderer.shadowMap, auto = sh.autoUpdate, due = sh.needsUpdate; for (const [g, n] of [[streaks.geometry, 1], [veils.geometry, 1]]) g.instanceCount = n; sh.autoUpdate = sh.needsUpdate = false; renderer.setRenderTarget(dot); renderer.render(group, camera); renderer.setRenderTarget(had); sh.autoUpdate = auto; sh.needsUpdate = due; dot.dispose();
      group.children.forEach((o, i) => { o.visible = was[i]; }); },
    set(v) { how = v; },
    // each frame. P: weatherrules.js parts; wet; vel: how the rain goes (m a second); light: its colour; lamps: [{ x, y, z, reach, colour }]; dry: nothing of it is seen (under water)
    update({ dt, P, wet, vel, light, camera, renderer, lamps, dry = false, gusts = 0, flash = 0, mist = 0, night = 0 }) {
      now += dt; U.rNow.value = now; const eye = camera.getWorldPosition(U.rEye.value), v = U.rVel.value.copy(vel); renderer.getDrawingBufferSize(size); U.rHigh.value = size.y / 2; U.rPx.value = 2 / (camera.projectionMatrix.elements[5] * size.y); U.rLight.value.copy(light);
      for (let i = 0; i < 3; i++) for (const [a, k] of [['x', 0], ['y', 1], ['z', 2]]) { const m = boxes[i][k] * F16; moved[i].value[a] = (moved[i].value[a] + vel[a] * dt) % m; }
      // (the eye's own pace, evened out; a jump of the view is not a pace)
      if (was && dt > 0) { const s = Math.hypot(eye.x - was.x, eye.y - was.y, eye.z - was.z) / dt; if (s < 14) { const e = 1 - Math.exp(-dt * 12); pace.x += ((eye.x - was.x) / dt - pace.x) * e; pace.y += ((eye.y - was.y) / dt - pace.y) * e; pace.z += ((eye.z - was.z) / dt - pace.z) * e; } else pace.set(0, 0, 0); } was = (was || new THREE.Vector3()).copy(eye); U.rCam.value.copy(pace);
      const e = camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10]; U.rTilt.value = Math.min(1, Math.abs(fy) + 0.16);
      for (let i = 0; i < LAMPS; i++) { const q = lamps[i]; U.rLampAt.value[i].set(q ? q.x : 0, q ? q.y : 0, q ? q.z : 0, q ? q.reach : 0); if (q) U.rLampCol.value[i].copy(q.colour); }
      const rain = dry ? 0 : P.rain; U.rMuch.value = Math.min(1, rain); streaks.geometry.instanceCount = how.streaks; veils.geometry.instanceCount = how.veils; streaks.visible = rain > 0.004 && how.streaks > 0; veils.visible = rain > 0.03 && how.veils > 0; gust.value.x -= dt * 0.9; gust.value.y = gusts;
      if (dt > 0 && dt < 0.5 && !dry) {
        // (most of them before the eye, where they are seen; the ground's own height under each)
        if (rain > 0.02 && how.splashes) { owed += dt * how.splashes * rain * 3.2; for (; owed > 1; owed--) { const a = rnd() * 6.2832, r = 0.6 + 11 * Math.sqrt(rnd()) * (0.4 + 0.6 * rnd()), hf = Math.hypot(fx, fz) || 1; splash(eye.x + fx / hf * 5.5 + Math.cos(a) * r, eye.z + fz / hf * 5.5 + Math.sin(a) * r, 0, 0.05 + 0.075 * rnd() * rnd()); } }
        // (the leaves let go of theirs: under the trees near you, fewer and fewer)
        if (how.splashes && wet > 0.25 && rain < 0.25) { if ((treesAt -= dt) <= 0) { treesAt = 1.5; trees = trunks(eye.x, eye.z, 13); } drips += dt * Math.min(26, trees.length * 3) * (wet - 0.2) * (how.splashes / 220); for (; drips > 1; drips--) { const q = trees[Math.floor(rnd() * trees.length)]; if (!q) continue; const a = rnd() * 6.2832, r = 0.5 + rnd() * Math.min(4.5, (q.height || 8) * 0.28); splash(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, 2.5 + rnd() * Math.min(7, (q.height || 8) * 0.5), 0.07 + 0.06 * rnd()); } }
      }
      splashes.visible = now - lastSplash < 2.5;
      // the mist: a new wisp now and then where the last has gone, over land, out where a wood is seen and not walked in
      mistK.value += ((dry ? 0 : mist) - mistK.value) * Math.min(1, dt * 0.4); drift.value.copy(vel);
      if (mistK.value > 0.01 && how.wisps) { wisp -= dt; if (wisp <= 0) { wisp = 0.45; let i = 0; while (i < how.wisps && wispEnds[i] > now) i++; if (i < how.wisps) { const a = Math.atan2(fz, fx) + (rnd() - 0.5) * 2.6, r = 35 + 210 * Math.sqrt(rnd()), x = eye.x + Math.cos(a) * r, z = eye.z + Math.sin(a) * r; if (waterDepthAt(x, z) <= 0) { const life = 22 + 20 * rnd(); mFrom.array.set([x, heightAt(x, z) + 3 + 7 * rnd(), z, now], i * 4); mOwn.array.set([9 + 15 * rnd(), life, rnd(), 0], i * 4); wispEnds[i] = now + life; mFrom.needsUpdate = mOwn.needsUpdate = true; } } } }
      wisps.visible = mistK.value > 0.01 && how.wisps > 0; lit.value = flash; bolt.visible = flash > 0.004 && bg.drawRange.count > 0 && !dry;
    },
    // a bolt's lines (weatherrules.js boltPath), standing at [x, y, z]; wide: half its width, metres; bright: its colour's strength. null: none to be seen
    bolt(lines, at = [0, 0, 0], w = 1, bright = 5) {
      // (the glow goes round longer stretches of it, eight of its lines to one, or it would pile up on itself into a thick white band)
      const n = lines ? Math.min(LINES, lines.length) : 0, all = [], glow = []; for (let i = 0; i < n; i++) { const l = lines[i], g = glow[glow.length - 1]; all.push([l, 0]); if (g && g.n < 8 && g.k > 0.6 * l[6] && g[3] === l[0] && g[4] === l[1] && g[5] === l[2]) { g[3] = l[3]; g[4] = l[4]; g[5] = l[5]; g.n++; } else glow.push(Object.assign([...l], { n: 1, k: l[6] })); } for (const g of glow) if (all.length < LINES * 2) all.push([g, 1]);
      for (let i = 0; i < all.length; i++) { const [l, h] = all[i], k = l[6]; for (let c = 0; c < 4; c++) { const o = (i * 4 + c) * 3; bA.array.set([l[0], l[1], l[2]], o); bB.array.set([l[3], l[4], l[5]], o); bL.array.set([c === 0 || c === 3 ? -1 : 1, (c < 2 ? 1 : 2) * (h ? -1 : 1), k], o); } }
      bA.needsUpdate = bB.needsUpdate = bL.needsUpdate = true; bg.setDrawRange(0, all.length * 6); bolt.position.set(...at); bolt.updateMatrixWorld(); wide.value = w; col.value.setScalar(bright);
    },
    dispose() { group.removeFromParent(); for (const o of group.children) { o.geometry.dispose(); o.material.dispose(); } },
  };
  return R;
}
