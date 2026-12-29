// THE ANIMALS IN three.js: the game's maker's rigged models (models/, his rigs with 22 shared clips), one clone and
// one animation mixer an animal near the eye; flat pictures of each model from eight sides for the middle distance (all
// in one draw); coloured dots far off; rings and glows for the Highlight window. The driver (driver.js) says which clip
// at what time and weight; this only puts that pose on the model, when the level of detail says it is worth posing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js'; export { MeshoptDecoder };          // (for whoever opens a model beside these: one copy of it)
import { drain, nextFrame } from './steps.js?v=2';
import { known, programs } from './gpuwait.js?v=1';

// ---- the models ----
// A model re-made since it was first served carries a version on its address, so a returning visitor's browser fetches
// the new file (2026-12-13: the Ankylosaurus's knees and elbows, the runners' long-necked reach to the ground; then the
// tyrants' eating, the duck-bills' heads ahead of their feet, the Gallimimus's drinking, the deaths kept out of the ground;
// 2026-12-14: the other two-legged animals reach the ground with the neck and a crouch instead of folding over at the hips;
// 2026-12-15: stiff arms that bend only at the shoulder, elbow and wrist on the Gallimimus, its baby and the Dilophosaurus,
// then on the Corythosaurus and the Coelophysis;
// 2026-12-19: the upper legs' skin no longer carried by the tail, neck and head on the four-legged animals).
export const MODEL_VERSION = { Archelon: 2, Ankylosaurus: 4, Gallimimus: 9, GallimimusBaby: 7, 'Tyrannosaurus-Smart': 6, Giganotosaurus: 5, TrexBaby: 5,
  Parasaurolophus: 3, ParasaurolophusBaby: 3, Edmontosaurus: 4, VelociraptorBaby: 4, Repenomamus: 2,
  Therizinosaurus: 2, TherizinosaursBaby: 3, Microraptor: 3, Oviraptor: 4, OviraptorBaby: 5,
  Pachycephalosaurus: 5, PachycephalosaurusBaby: 4, Deinonychus: 5, SpinosaurusBaby: 5, Coelophysis: 5,
  Compsognathus: 5, Spinosaurus: 5, Carnotaurus: 5, Ceratosaurus: 4, Albertosaurus: 5, Troodon: 3,
  Velociraptor: 6, Dilophosaurus: 4, 'Tyrannosaurus-HD3.5': 3, Corythosaurus: 3,
  Triceratops: 3, Brachiosaurus: 2, Stegosaurus: 3, Mammal: 2, Diplodocus: 3, Ouranosaurus: 3, TriceratopsBaby: 2,
  LongNeckBaby: 3, StegosaurusBaby: 2, AnkylosaurusBaby: 2,
  Allosaurus: 2 };
export const modelVersion = (name) => (MODEL_VERSION[name] ? '?v=' + MODEL_VERSION[name] : '');
// (`breathe`: handed a function that waits for the next frame when this one has had enough (island.js), the models are fetched together and
// made one after another with room for frames between, else all at once)
// (modelFiles: their files asked for, by name: called early, they come over the line while something else is being made: `files`)
export function modelFiles(names, base) { const files = new Map(names.map((n) => [n, fetch(base + n + '.glb' + modelVersion(n)).then((r) => { if (!r.ok) throw new Error(n + ': ' + r.status); return r.arrayBuffer(); })])); for (const f of files.values()) f.catch(() => {}); return files; }
export async function loadModels(names, base, { lambert = false, onEach = () => {}, breathe = null, files = null } = {}) {
  // (round eleven: the Models Lab's small copies are meshopt-packed; three r0.158's own decoder, copied beside the page)
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), out = new Map();
  const make = async (name, file = null) => {
    const g = await (file ? file.then((b) => loader.parseAsync(b, base)) : loader.loadAsync(base + name + '.glb' + modelVersion(name))), m = g.scene; let tris = 0;
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      // (a phone's cheaper light: the same picture, lit without the shine)
      if (lambert && o.material && o.material.map) { const old = o.material; o.material = new THREE.MeshLambertMaterial({ map: old.map, color: old.color, side: old.side }); old.dispose(); }
    });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
    out.set(name, { name, scene: m, clips: Object.fromEntries(g.animations.map((a) => [a.name, a])), len: Math.max(sz.x, sz.z), height: sz.y, box, tris });
    onEach(name);
  };
  if (!breathe) { await Promise.all(names.map((n) => make(n))); return out; }
  // (three at a time: most of a model's making is its pictures being unpacked elsewhere, which went one after another; and handed back in the order asked for, whichever is there first)
  files ||= modelFiles(names, base); const line = names.slice(); await Promise.all([0, 1, 2].map(async () => { while (line.length) { const n = line.shift(), f = files.get(n); files.delete(n); /* (36 MB in all: let go one by one, as each animal is made) */ await make(n, f); await breathe(); } }));
  return new Map(names.map((n) => [n, out.get(n)]));
}

// ---- one animal's rig ----
// (round eleven: `scale` is how many times the model's own size it is drawn: models.js drawScale, by the real sizes)
export class Body {
  constructor(M, scale) {
    this.M = M; this.o = SkeletonUtils.clone(M.scene); this.s = scale; this.o.scale.setScalar(this.s);
    this.mixer = new THREE.AnimationMixer(this.o); this.actions = new Map(); this.meshes = [];
    this.o.traverse((c) => { if (c.isMesh) this.meshes.push(c); });
    this.yaw = null; this.shadow = true;
  }
  action(name) {
    let a = this.actions.get(name);
    if (!a) { const clip = this.M.clips[name] || this.M.clips.Idle; a = this.mixer.clipAction(clip); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); a.enabled = false; this.actions.set(name, a); }
    return a;
  }
  // the driver's pose: clip a at its time and weight, fading out of clip b (and now and then a third, c: notice.js); every other clip off
  pose(o) {
    const A = this.action(o.a.clip); A.enabled = true; A.time = o.a.t; A.setEffectiveWeight(o.a.w); A.setEffectiveTimeScale(1);
    let B = null; if (o.b && o.b.clip !== o.a.clip) { B = this.action(o.b.clip); B.enabled = true; B.time = o.b.t; B.setEffectiveWeight(o.b.w); B.setEffectiveTimeScale(1); }
    let C = null; if (o.c && o.c.clip !== o.a.clip && !(B && o.c.clip === o.b.clip)) { C = this.action(o.c.clip); C.enabled = true; C.time = o.c.t; C.setEffectiveWeight(o.c.w); C.setEffectiveTimeScale(1); }
    for (const a of this.actions.values()) if (a !== A && a !== B && a !== C) a.enabled = false;
    this.mixer.update(0);
  }
  castShadow(on) { if (on === this.shadow) return; this.shadow = on; for (const m of this.meshes) m.castShadow = on; }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.o); }
}

// ---- the flat pictures: each model from 8 sides, drawn once into one picture; far animals are one draw ----
const FLAT_VS = /* glsl */`
attribute vec3 aInfo;   // the model's turn (radians, as the rig's rotation.y), its row in the picture, how bright
uniform float uRows; varying vec2 vUv; varying float vLit;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 C = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sz = length(instanceMatrix[0].xyz);
  vec3 toCam = cameraPosition - C;
  float rel = atan(toCam.x, toCam.z) - aInfo.x;
  float k = mod(floor(rel / (PI / 4.0) + 0.5), 8.0);
  vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(1e-5, 0.0, 0.0));
  vec3 p = C + right * position.x * sz + vec3(0.0, 1.0, 0.0) * position.y * sz;
  vUv = vec2((k + uv.x) / 8.0, (aInfo.y + uv.y) / uRows); vLit = aInfo.z;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FLAT_FS = /* glsl */`
uniform sampler2D uMap; uniform vec3 uLight; varying vec2 vUv; varying float vLit;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard;
  gl_FragColor = vec4(c.rgb / max(c.a, 0.001) * uLight * vLit, 1.0);
  #define LAMP_ALB (c.rgb / max(c.a, 0.001))
  #define LAMP_N normalize(-vAirWay)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// (flatSteps: the same a model at a time, steps.js; the renderer is handed back as it was between models)
export const makeFlats = (renderer, models, how) => drain(flatSteps(renderer, models, how));
// (kept: the pictures as they were made here before, for a page that has them (mathozoic-island/src/keeping.js): nothing is drawn then, they are the very same)
export function* flatSteps(renderer, models, { cell = 64, cap = 600, kept = null } = {}) {
  const names = [...models.keys()], rows = names.length, W = cell * 8, H = cell * rows;
  let had = null; const sign = kept && kept.sign(names, cell); if (kept) yield kept.had.then((q) => { if (q && q.sign === sign && q.value.a.length === W * H * 4) had = q.value; });
  let info = new Map(), pic; if (had) { info = new Map(had.info); pic = new THREE.DataTexture(had.a, W, H, THREE.RGBAFormat, THREE.UnsignedByteType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter); pic.needsUpdate = true; } else { pic = yield* drawFlats(); }
  function* drawFlats() {
  const rt = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xdde8ff, 0x4a3f30, 1.3)); const key = new THREE.DirectionalLight(0xfff2dc, 2.2); key.position.set(0.4, 1, 0.3); scene.add(key);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  let oldT, oldA, oldTM; const oldC = new THREE.Color();
  const mine = () => { oldT = renderer.getRenderTarget(); renderer.getClearColor(oldC); oldA = renderer.getClearAlpha(); oldTM = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); };
  const back = () => { renderer.setRenderTarget(oldT); renderer.setClearColor(oldC, oldA); renderer.toneMapping = oldTM; };
  mine(); renderer.clear(); back();
  // (the two or three programs all of them are drawn by, asked for ahead and waited for: at its first use the page stands still till the card has made it)
  { const list = []; for (const M of models.values()) M.scene.traverse((o) => { if (o.isMesh) list.push(o); }); mine(); let got; try { got = programs(renderer, list, cam, scene, rt); } finally { back(); } yield got.then(() => known(renderer, nextFrame)).catch(() => {}); }
  for (let row = 0; row < names.length; row++) {
    const name = names[row]; yield; mine();
    const M = models.get(name), body = new Body(M, 1); body.pose({ a: { clip: 'Idle', t: 0.3, w: 1 } }); scene.add(body.o); body.o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body.o), c = box.getCenter(new THREE.Vector3()), R = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) * 0.56;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 0.01; cam.far = R * 8; cam.updateProjectionMatrix();
    for (let k = 0; k < 8; k++) {
      const th = k * Math.PI / 4; cam.position.set(c.x + Math.sin(th) * R * 3, c.y, c.z + Math.cos(th) * R * 3); cam.lookAt(c); cam.updateMatrixWorld();
      rt.viewport.set(k * cell, row * cell, cell, cell); rt.scissor.set(k * cell, row * cell, cell, cell); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(scene, cam);
    }
    rt.scissorTest = false; scene.remove(body.o); body.dispose();
    info.set(name, { row, R: R / M.len, cy: c.y / M.len });   // (the picture's half-size and middle's height, as shares of the model's length)
    back();
  }
  if (kept) kept.later(() => kept.keep(sign, rt, info)); return rt.texture;
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: FLAT_VS, fragmentShader: FLAT_FS, fog: true, uniforms: { uMap: { value: pic }, uRows: { value: rows }, uLight: { value: new THREE.Color(1, 1, 1) }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) } });
  const geo = new THREE.PlaneGeometry(2, 2), aInfo = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); geo.setAttribute('aInfo', aInfo);
  const mesh = new THREE.InstancedMesh(geo, mat, cap); mesh.count = 0; mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(); let n = 0;
  return {
    mesh, info, texture: pic,
    begin() { n = 0; },
    add(name, x, y, z, len, rotY, lit = 1) {
      const f = info.get(name); if (!f || n >= cap) return; const R = f.R * len;
      m4.makeScale(R, R, R).setPosition(x, y + f.cy * len, z); mesh.setMatrixAt(n, m4); aInfo.setXYZ(n, rotY, f.row, lit); n++;
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; aInfo.needsUpdate = true; return n; },
    setLight(c) { mat.uniforms.uLight.value.copy(c); },
  };
}

// ---- dots, rings and glows (one draw each) ----
export function makeDots(cap = 2000) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), cap);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 2;
  const m4 = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col.set(1, 1, 1));
  return { mesh, begin() { n = 0; }, add(x, y, z, r, c, k = 1) { if (n >= cap) return; m4.makeScale(r, r, r).setPosition(x, y + r, z); mesh.setMatrixAt(n, m4); mesh.setColorAt(n, col.set(c).multiplyScalar(k)); n++; }, end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; return n; } };
}
const GLOW_VS = /* glsl */`
varying vec2 vUv; varying vec3 vCol;
void main() {
  vec3 C = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float sz = length(instanceMatrix[0].xyz);
  vec4 mv = viewMatrix * vec4(C, 1.0); mv.xy += position.xy * sz; vUv = uv;
  #ifdef USE_INSTANCING_COLOR
    vCol = instanceColor;
  #else
    vCol = vec3(1.0);
  #endif
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FS = /* glsl */`
varying vec2 vUv; varying vec3 vCol;
void main() { float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6) * 1.1 + smoothstep(0.62, 0.55, d) * smoothstep(0.42, 0.5, d) * 0.6; if (a < 0.01) discard; gl_FragColor = vec4(vCol * a, a); }`;
export function makeMarks(cap = 400) {
  const ringGeo = new THREE.RingGeometry(0.88, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, fog: false }), cap);
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), cap);
  for (const m of [rings, glows]) { m.count = 0; m.frustumCulled = false; m.renderOrder = 3; m.setColorAt(0, new THREE.Color(1, 1, 1)); }
  const m4 = new THREE.Matrix4(), col = new THREE.Color(); let nr = 0, ng = 0;
  return {
    rings, glows,
    begin() { nr = 0; ng = 0; },
    ring(x, y, z, r, c) { if (nr >= cap) return; m4.makeScale(r, 1, r).setPosition(x, y + 0.25, z); rings.setMatrixAt(nr, m4); rings.setColorAt(nr, col.set(c)); nr++; },
    glow(x, y, z, r, c) { if (ng >= cap) return; m4.makeScale(r, r, r).setPosition(x, y, z); glows.setMatrixAt(ng, m4); glows.setColorAt(ng, col.set(c)); ng++; },
    end() { for (const [m, n] of [[rings, nr], [glows, ng]]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } },
  };
}
// a plain stand-in for a kind with no model of his yet: a rounded box its length, at its size
export function standInGeometry() { const g = new THREE.CapsuleGeometry(0.18, 0.6, 3, 8); g.rotateX(Math.PI / 2); g.translate(0, 0.25, 0); return g; }
