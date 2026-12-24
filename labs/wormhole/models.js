// THE GAME'S MAKER'S OWN MODELS IN THE LAB: his Fabricator, his LargeFabricator and his seven pieces of lab equipment, as
// light web copies (models/*.glb: every triangle as he made it, his picture smaller and split in two, the paint and what
// glows, so the glow can go out with the power). They are pieces of the kit like everything else here: placed by
// building.js, merged with their room, lit by its saved light, sliced by the ball (cut.js: a thin skin, dark inside).
//   await loadModels()          before the rooms are built: the files fetched, the pieces and their materials known to the kit
//   modelMaterials(set)         their materials added to one of the kit's sets (makeMaterials()), before anything changes it
//   glowing(set, on)            their screens and lights on or out
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PIECES } from '../../pi-nebula/kit/catalog.js';
import { MAT_KEYS, BAKED } from '../../pi-nebula/kit/materials.js';
import { MODELS, GLOW } from './things.js?v=2';
import { turned } from './small.js?v=1';

// a file each (the lab equipment shares one, and one picture), and the material it is drawn with
const FILES = { makerFab: 'models/fabricator.glb?v=1', makerLarge: 'models/large-fabricator.glb?v=1', makerLab: 'models/lab-equipment.glb?v=1' };
export const MODEL_MATS = Object.keys(FILES);
const got = {};
for (const k of MODEL_MATS) if (!MAT_KEYS.includes(k)) { MAT_KEYS.push(k); BAKED.add(k); }

// WHERE EACH IS SOLID, for the ball's cut face: models/solid.bake has, for a coarse grid of points through every model, how
// deep inside or how far outside its surface the point is (made once from his files). cutFace(kind) is that as a picture in depth
let depths = null;
async function loadSolid() {
  const r = await fetch(new URL('models/solid.bake?v=2', import.meta.url)); if (!r.ok) throw new Error('solid.bake: ' + r.status);
  const B = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(B.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + n)));
  depths = {};
  for (const [kind, h] of Object.entries(head)) {
    const m = h.d[0] * h.d[1] * h.d[2], from = 4 + n + h.off, d = new Uint8Array(m); for (let i = 0, was = 0; i < m; i++) { was = (was + B[from + i]) & 255; d[i] = Math.round(was * 8.5); }
    const t = new THREE.Data3DTexture(d, ...h.d); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    depths[kind] = { tex: t, d: h.d, o: h.o, s: h.s, reach: h.reach };
  }
}
export const cutFace = (kind) => depths[kind];
// where a placed piece of his stands: { kind, at: [x, y, z], turn (radians), scale }
export function standing(pl) { const M = MODELS[pl.piece]; if (!M) return null; const [kind, deg] = pl.variant.split(' '), o = pl.off || [0, 0, 0], a = pl.turn * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return { kind, at: [pl.cell[0] + o[0] * c + o[2] * s, o[1], pl.cell[1] - o[0] * s + o[2] * c], turn: a + (+deg || 0) * Math.PI / 180, scale: M.kinds[kind].scale }; }

export async function loadModels() {
  await Promise.all([loadSolid(), ...MODEL_MATS].map(async (key) => { if (typeof key !== 'string') return key;
    const g = await new GLTFLoader().loadAsync(new URL(FILES[key], import.meta.url).href), nodes = {}; let mat = null;
    g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { nodes[o.name] = plain(o); mat = o.material; } });
    mat.map.anisotropy = 4; got[key] = { nodes, mat };
  }));
  for (const [id, M] of Object.entries(MODELS)) {
    const names = Object.keys(M.kinds);
    PIECES[id] = { name: M.name, group: 'Wormhole lab', at: 'free', variants: names, accepts: (v) => names.includes(v.split(' ')[0]), foot: [2, 2, 2], build: (p, v) => {
      const [kind, deg] = v.split(' '), K = M.kinds[kind], g = got[id].nodes[kind].clone(); g.scale(K.scale, K.scale, K.scale); g.userData = { cut: 'whole' }; p.add(id, g);
      for (const L of K.lights || []) p.light(...L); turned(p, +deg || 0);
    } };
  }
}
// a mesh of the file as plain numbers in his own units (the file keeps them small)
function plain(o) {
  const src = o.geometry, g = new THREE.BufferGeometry(), v = new THREE.Vector3(), n = src.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); T[i * 2] = src.attributes.uv.getX(i); T[i * 2 + 1] = src.attributes.uv.getY(i); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1)); return g;
}
export function modelMaterials(set) {
  for (const key of MODEL_MATS) {
    const { map, emissiveMap } = got[key].mat, m = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: GLOW.on, roughness: 0.62, metalness: 0.12, side: THREE.DoubleSide });
    // (the room's saved light and corner darkening, the way the kit's own decals take them)
    m.onBeforeCompile = set.decal.onBeforeCompile; m.customProgramCacheKey = set.decal.customProgramCacheKey; m.name = key; set[key] = m;
  }
  return set;
}
export function glowing(set, on) { for (const key of MODEL_MATS) if (set[key]) set[key].emissiveIntensity = on ? GLOW.on : GLOW.off; }
