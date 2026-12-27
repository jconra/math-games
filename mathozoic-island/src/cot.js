// THE COT in the control room (danger.js): the game maker's own model (assets/danger/cot.glb, a light copy of his Cot.glb, its shape untouched), set up under the window once the ball has come through. You wake
// on it, and at night a press on it passes the hours till morning. const C = await makeCot(G);  C.at (its middle), C.pillow, C.step(dt)          The numbers: rules_danger.js `cot`
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeShade } from './light.js?v=3';
import { DANGER } from './rules_danger.js?v=1';

const load = async (name) => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); return (await L.loadAsync(new URL(`../assets/danger/${name}.glb`, import.meta.url).href)).scene; };
export async function makeCot(G) {
  const { scene, building: lab, walls } = G, D = DANGER.cot, P = (x, z, y = 0) => G.worldOf([x, y, z]), foot = await load('cot'), g = new THREE.Group(), box = new THREE.Box3().setFromObject(foot), long = box.max.z - box.min.z, k = D.long / long;
  // (its picture is his; the canvas and the frame of it take no shine)
  foot.scale.multiplyScalar(k); foot.position.multiplyScalar(k); g.add(foot); g.name = 'cot'; g.position.copy(P(D.at[0], D.at[1])); g.rotation.y = lab.heading(D.turn); scene.add(g); g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.material.roughness = Math.max(0.85, o.material.roughness); } });
  const shade = makeShade({ root: g }, lab.lit); shade.set({ share: 0, dark: 1 }, { env: 0.35, secs: 0 }); const tall = (box.max.y - box.min.y) * k, wide = (box.max.x - box.min.x) * k; g.updateMatrixWorld(true);
  walls.add('cot', { solid: [new THREE.BoxGeometry(wide, tall, D.long).translate(0, tall / 2, 0).applyMatrix4(g.matrixWorld)], up: [], when: () => lab.S.after });
  const lies = tall * D.lies; let t = 0; return { root: g, at: g.position.clone(), lies, step(dt) { if ((t -= dt) > 0) return; t = 0.5; const p = G.me.pos; g.visible = Math.hypot(p.x - g.position.x, p.z - g.position.z) < 40; }, get where() { return P(D.at[0], D.at[1]); } };
}
export { load as loadDanger };
