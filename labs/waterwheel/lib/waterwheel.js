// THE WATER WHEEL for a game: one call makes the whole thing from numbers, a group to put in the scene.
//   import { makeWaterWheel } from '.../labs/waterwheel/lib/waterwheel.js';
//   const W = makeWaterWheel({ kind: 'overshot', diameter: 5 }, { ground: (x, z) => y });   // or PRESETS.mill.s
//   scene.add(W.group); W.group.position.set(...);                        // y = 0 in the group is the tail water's surface
//   each frame: W.update(dt);       when done: W.dispose()
// Four draw calls: the turning wheel, the stand with its trough, the water's cards, the water in the buckets (five with
// stone piers: both piers are one more mesh, laid stone by stone with Mathwood's Stone Lab wall maker, piers.js). The wood
// and the stand share one material and one painted sheet (the windmill's boards, end grain, iron, rope, bark, stone).
// W.look({ age, wet, moss }) changes the wear without building again. W.info: triangles, draws, turns a minute.
import * as THREE from 'three';
import { buildAll, WGeo, TILE, ribbon } from './build.js';
import { makeSim } from './sim.js';
import { turning, water } from './rules.js';
import { paintAtlas, paintWater } from './paint.js';
import { makePiers, stoneLook } from './piers.js';

// ── the shared pictures and materials (made once for the page, shared by every wheel on it) ──
let SHARED = null;
const NOISE = `
float wwHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wwNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wwHash(i), wwHash(i + vec3(1,0,0)), f.x), mix(wwHash(i + vec3(0,1,0)), wwHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wwHash(i + vec3(0,0,1)), wwHash(i + vec3(1,0,1)), f.x), mix(wwHash(i + vec3(0,1,1)), wwHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
export function shared() {
  if (SHARED) return SHARED;
  const t0 = performance.now();
  const atlas = new THREE.CanvasTexture(paintAtlas(1));
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8;
  const wtex = new THREE.CanvasTexture(paintWater());
  wtex.generateMipmaps = false; wtex.minFilter = THREE.LinearFilter; wtex.wrapS = wtex.wrapT = THREE.ClampToEdgeWrapping;
  const U = { uAge: { value: 0.35 }, uWet: { value: 0.7 }, uMoss: { value: 0.5 } };
  const wood = new THREE.MeshLambertMaterial({ map: atlas });
  wood.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec2 wm;\nvarying vec2 vWm;\nvarying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWm = wm; vObj = position;');
    sh.fragmentShader = 'uniform float uAge, uWet, uMoss;\nvarying vec2 vWm;\nvarying vec3 vObj;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      // weathering: toward silver-grey; wet: darker; moss and weed in patches where it stays wet
      float wwLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wwLum) * vec3(1.0, 0.97, 0.92) * 1.06 + 0.02, uAge * 0.7);
      float wwN = wwNoise(vObj * 4.0) * 0.6 + wwNoise(vObj * 15.0) * 0.4;
      float wwWet = clamp(vWm.x * uWet, 0.0, 1.0);
      diffuseColor.rgb *= 1.0 - 0.45 * wwWet * (0.7 + 0.6 * wwN);
      float wwP = wwNoise(vObj * 2.2) * 0.65 + wwNoise(vObj * 9.0) * 0.35;
      float wwCover = clamp(vWm.y * uMoss, 0.0, 1.0) * 0.6;
      float wwM = smoothstep(1.0 - wwCover - 0.05, 1.0 - wwCover + 0.22, wwP) * step(0.01, wwCover);
      vec3 wwMoss = mix(vec3(0.13, 0.16, 0.07), vec3(0.24, 0.27, 0.12), wwNoise(vObj * 31.0)) * (0.8 + 0.4 * wwLum);
      diffuseColor.rgb = mix(diffuseColor.rgb, wwMoss, wwM * 0.7);`);
  };
  wood.customProgramCacheKey = () => 'waterwheel-wood-1';
  const WU = { uTex: { value: wtex }, uTime: { value: 0 }, uDeep: { value: new THREE.Color(0.030, 0.048, 0.045) }, uFoam: { value: new THREE.Color(0.72, 0.76, 0.74) }, uLight: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 1 } };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: WU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float tile; attribute vec2 flow; attribute float alpha; uniform float uTime;
      varying vec2 vUv; varying float vTile; varying float vA;
      void main(){ vUv = uv - flow * uTime; vTile = tile; vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uTex; uniform vec3 uDeep; uniform vec3 uFoam; uniform vec3 uLight; uniform float uOpacity;
      varying vec2 vUv; varying float vTile; varying float vA;
      void main(){ vec2 t = fract(vUv); vec4 s = texture2D(uTex, vec2((vTile + 0.004 + t.x * 0.992) * 0.25, t.y));
        float a = s.g * vA * uOpacity; if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uDeep, uFoam, s.r) * uLight, a);
        #include <colorspace_fragment>
      }`,
  });
  SHARED = { atlas, wtex, wood, water: waterMat, U, WU, ms: performance.now() - t0, canvas: atlas.image, waterCanvas: wtex.image };
  return SHARED;
}

function toGeo(g) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setAttribute('wm', new THREE.Float32BufferAttribute(g.wm, 2));
  geo.setIndex(g.idx);
  geo.computeBoundingSphere();
  return geo;
}
function toWGeo(w, cap = 0) {
  const geo = new THREE.BufferGeometry(), nv = Math.max(cap ? cap * 4 : 0, w.pos.length / 3), ni = Math.max(cap ? cap * 6 : 0, w.idx.length);
  const attr = (n, size) => new THREE.BufferAttribute(new Float32Array(n * size), size);
  const P = attr(nv, 3), UV = attr(nv, 2), T = attr(nv, 1), F = attr(nv, 2), A = attr(nv, 1), I = new THREE.BufferAttribute(new Uint32Array(ni), 1);
  for (const a of [P, UV, T, F, A, I]) a.setUsage(cap ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
  geo.setAttribute('position', P); geo.setAttribute('uv', UV); geo.setAttribute('tile', T); geo.setAttribute('flow', F); geo.setAttribute('alpha', A); geo.setIndex(I);
  fillW(geo, w);
  return geo;
}
function fillW(geo, w) {
  const a = geo.attributes, nv = Math.min(w.pos.length / 3, a.position.count), ni = Math.min(w.idx.length, geo.index.count);
  a.position.array.set(w.pos.slice(0, nv * 3)); a.uv.array.set(w.uv.slice(0, nv * 2)); a.tile.array.set(w.tile.slice(0, nv)); a.flow.array.set(w.flow.slice(0, nv * 2)); a.alpha.array.set(w.alpha.slice(0, nv));
  geo.index.array.set(w.idx.slice(0, ni));
  for (const k of ['position', 'uv', 'tile', 'flow', 'alpha']) a[k].needsUpdate = true;
  geo.index.needsUpdate = true;
  geo.setDrawRange(0, ni);
  return ni / 3;
}

export { stoneReady } from './piers.js';

export function makeWaterWheel(settings = {}, { ground = null, shadows = true, detail = null } = {}) {
  const t0 = performance.now();
  const B = buildAll(settings, { ground, detail }), { S, Z } = B, M = shared();
  const group = new THREE.Group(); group.name = 'water wheel';
  const wheel = new THREE.Mesh(toGeo(B.wheel), M.wood); wheel.name = 'wheel'; wheel.position.y = Z.axleY;
  const stand = new THREE.Mesh(toGeo(B.stand), M.wood); stand.name = 'stand';
  // stone piers: laid stone by stone with Mathwood's Stone Lab wall maker, both in one mesh (piers.js)
  const piers = B.stand.piers ? makePiers(S, B.stand.piers) : null;
  for (const m of [wheel, stand, piers && piers.mesh]) if (m) { m.castShadow = shadows; m.receiveShadow = shadows; group.add(m); }
  const cards = new THREE.Mesh(toWGeo(B.water), M.water); cards.name = 'water'; cards.renderOrder = 2;
  if (B.water.triangles) group.add(cards);
  // the water in the buckets and the spill under them: written every frame
  const cap = S.buckets + 120, live = new THREE.Mesh(toWGeo(new WGeo(), cap), M.water); live.name = 'water in the buckets'; live.renderOrder = 3; live.frustumCulled = false;
  const sim = makeSim(S, Z), T = turning(S, Z), W = water(S);
  if (S.water && Z.K.buckets) group.add(live);
  sim.settle();
  wheel.rotation.z = sim.angle;
  let liveTris = 0;
  const zi = Z.hw - Z.ts - 0.008;
  function writeLive() {
    const w = new WGeo();
    for (const [x0, x1, h] of sim.surfaces()) {
      const y = Z.axleY + h;
      w.quad([[x0, y, -zi], [x1, y, -zi], [x1, y, zi], [x0, y, zi]], [[x0 / 0.8, -zi / 0.8], [x1 / 0.8, -zi / 0.8], [x1 / 0.8, zi / 0.8], [x0 / 0.8, zi / 0.8]], TILE.ripple, [0.04, 0.02], 0.9);
    }
    // the water pouring out of the buckets near the bottom, falling clear of the rim to the tail water
    const share = sim.inflow > 0 ? Math.min(1, sim.spill.rate / sim.inflow) : 0;
    if (share > 0.03) {
      const sp = sim.spill, rl = Math.hypot(sp.x, sp.y) || 1, out = 1.3;
      const vx = sp.vx + sp.x / rl * out, vy = sp.vy + sp.y / rl * out, pts = [];
      for (let t = 0, i = 0; i < 8; i++) { const x = sp.x + vx * t, y = Z.axleY + sp.y + vy * t - 4.905 * t * t; pts.push([x, Math.max(0, y)]); if (y <= 0) break; t += 0.07; }
      if (pts.length > 2) ribbon(w, pts, zi * 0.9, 0.05, 3, Math.min(0.85, share * 1.1), 0.5);
    }
    liveTris = fillW(live.geometry, w);
  }
  if (S.water) writeLive();

  const tris = { wheel: B.wheel.triangles, stand: B.stand.triangles, water: B.water.triangles, piers: piers ? piers.triangles : 0 };
  const info = {
    S, Z, detail: B.k.d, triangles: tris.wheel + tris.stand + tris.water + tris.piers, parts: tris, stones: piers ? piers.stones : 0, piersMs: piers ? piers.ms : 0, rpm: T.rpm, rim: T.rim, driving: T.driving,
    flow: W, draws: 2 + (piers ? 1 : 0) + (B.water.triangles ? 1 : 0) + (S.water && Z.K.buckets ? 1 : 0), ms: 0, paintMs: M.ms, outer: B.stand.outer,
    get liveTriangles() { return liveTris; },
  };
  info.ms = performance.now() - t0;
  let time = 0;
  return {
    group, wheel, stand, water: cards, live, sim, info, S, Z,
    update(dt) {
      time = (time + dt) % 600; M.WU.uTime.value = time;
      sim.step(dt); wheel.rotation.z = sim.angle;
      if (S.water && Z.K.buckets) writeLive();
    },
    look({ age, wet, moss } = {}) { if (age != null) M.U.uAge.value = age; if (wet != null) M.U.uWet.value = wet; if (moss != null) M.U.uMoss.value = moss; if (piers) stoneLook({ moss: M.U.uMoss.value, wet: M.U.uWet.value }); },
    dispose() { for (const m of [wheel, stand, cards, live, piers && piers.mesh]) if (m) m.geometry.dispose(); group.clear(); },
  };
}
