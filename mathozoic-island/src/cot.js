// THE COT in the control room (danger.js): the game maker's own model (assets/danger/cot.glb, a light copy of his Cot.glb, its shape untouched), set up under the window once the ball has come through. You wake
// on it, and at night a press on it passes the hours till morning. const C = await makeCot(G);  C.at (its middle), C.pillow, C.step(dt, night)          The numbers: rules_danger.js `cot`
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeShade } from './light.js?v=4';
import { BED } from '../../labs/wormhole/emergency.js?v=5';
import { DANGER } from './rules_danger.js?v=11';

const load = async (name) => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); return (await L.loadAsync(new URL(`../assets/danger/${name}.glb`, import.meta.url).href)).scene; };
// ITS LAMP, a small one on the wall over the pillow with a battery of its own: on from dusk to dawn, so that the cot is found in the dark room (on the first night nobody saw that there was one). Its light is worked out in the lab's own
// materials (labs/wormhole/emergency.js BED), and falls on the wall, the cot, the console and whoever stands there. In its own frame the wall is at x = 0, the room at +x
function makeLamp(G, D, half, lies) {
  const { building: lab, worldOf } = G, q = D.lamp, g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: 0x3a3e42, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }), glass = new THREE.MeshBasicMaterial({ color: 0x000000 }), put = (geo, m, x, y) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); g.add(o); };
  put(new THREE.BoxGeometry(0.018, 0.09, 0.12), body, 0.009, 0); put(new THREE.CylinderGeometry(0.007, 0.007, q.arm - 0.02, 8).rotateZ(Math.PI / 2), body, q.arm / 2, 0.012); put(new THREE.CylinderGeometry(0.036, 0.036, 0.2, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), body, q.arm, 0); put(new THREE.BoxGeometry(0.056, 0.008, 0.186), glass, q.arm, -0.001);
  g.name = 'cot lamp'; g.position.copy(worldOf([q.wall, q.up, D.at[1]])); g.rotation.y = lab.heading(0); G.scene.add(g); makeShade({ root: g }, lab.lit).set({ share: 0, dark: 1 }, { env: 0.35, secs: 0 }); BED.by.value = [D.at[0], D.at[1], half[0], half[1]]; BED.high.value = lies; let k = 0;
  return { root: g, get on() { return k; }, step(dt, night) { const to = night ? 1 : 0; if (k === to && BED.at.value[3] === q.k * k) return; k = to > k ? Math.min(1, k + dt / q.secs) : Math.max(0, k - dt / q.secs); BED.at.value = [q.wall + q.arm, q.up - 0.01, D.at[1], q.k * k]; glass.color.setRGB(...q.glass.map((c) => 0.03 + c * k)); } };
}
export async function makeCot(G) {
  const { scene, building: lab, walls } = G, D = DANGER.cot, P = (x, z, y = 0) => G.worldOf([x, y, z]), foot = await load('cot'), g = new THREE.Group(), box = new THREE.Box3().setFromObject(foot), long = box.max.z - box.min.z, k = D.long / long;
  // (its picture is his; the canvas and the frame of it take no shine)
  foot.scale.multiplyScalar(k); foot.position.multiplyScalar(k); g.add(foot); g.name = 'cot'; g.position.copy(P(D.at[0], D.at[1])); g.rotation.y = lab.heading(D.turn); scene.add(g); g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.material.roughness = Math.max(0.85, o.material.roughness); } });
  const shade = makeShade({ root: g }, lab.lit); shade.set({ share: 0, dark: 1 }, { env: 0.35, secs: 0 }); const tall = (box.max.y - box.min.y) * k, wide = (box.max.x - box.min.x) * k; g.updateMatrixWorld(true);
  walls.add('cot', { solid: [new THREE.BoxGeometry(wide, tall, D.long).translate(0, tall / 2, 0).applyMatrix4(g.matrixWorld)], up: [], when: () => lab.S.after });
  const lies = tall * D.lies, lamp = makeLamp(G, D, [D.long / 2, wide / 2], lies); let t = 0; return { root: g, lamp, at: g.position.clone(), lies, step(dt, night = false) { lamp.step(dt, night); if ((t -= dt) > 0) return; t = 0.5; const p = G.me.pos; g.visible = lamp.root.visible = Math.hypot(p.x - g.position.x, p.z - g.position.z) < 40; }, get where() { return P(D.at[0], D.at[1]); } };
}
export { load as loadDanger };
