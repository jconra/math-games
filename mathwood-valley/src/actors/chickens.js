// THE CHICKENS' MODELS, loaded and made (moved here from src/townlife.js as they were, so that Pi Nebula's planets can
// load the hens without the town's flock and everything it reads: townlife.js re-exports both, and the town and the
// homestead make their hens as before). The chickens are Tripo models (models/animals/chicken_white|gold|black.glb),
// rigged and given their clips in Blender (~/pw/bandit-math/rigs/animals/chicken_rig.py): Idle, Walk, Peck, Run.
//   loadChickens(base) -> Promise<lib>;  makeChicken(lib, kind, { shadows }) -> { root, model, mixer, actions, kind,
//     play(name, fade, speed), update(dt), clip, setShadow(on) }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const GAME = new URL('../../', import.meta.url).href;   // (src/actors/ -> the game's own folder)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export function loadChickens(base = GAME, kinds = ['white', 'gold', 'black']) {
  let b = String(base); if (!b.endsWith('/')) b += '/';
  const dir = /animals\/$/.test(b) ? b : b + 'models/animals/';
  const lib = { kinds: {} };
  return Promise.all(kinds.map((k) => loader.loadAsync(dir + 'chicken_' + k + '.glb').then((g) => { lib.kinds[k] = { scene: g.scene, clips: g.animations }; })))
    .then(() => lib);
}

export function makeChicken(lib, kind, { shadows = true } = {}) {
  const k = lib.kinds[kind] || Object.values(lib.kinds)[0];
  const root = new THREE.Group(); root.name = 'chicken-' + kind;
  const model = cloneSkinned(k.scene); root.add(model);
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = false; meshes.push(o); } });
  const mixer = new THREE.AnimationMixer(model), actions = {};
  for (const c of k.clips) actions[c.name] = mixer.clipAction(c);
  let cur = null, curName = '';
  const ch = {
    root, model, mixer, actions, kind, shadow: shadows,
    get clip() { return curName; },
    // its shadow on or off (only changed when it changes)
    setShadow(on) { if (on === ch.shadow) return; ch.shadow = on; for (const m of meshes) m.castShadow = on; },
    play(name, fade = 0.2, speed = 1) {
      const act = actions[name]; if (!act) return false;
      if (cur === act) { act.setEffectiveTimeScale(speed); return true; }
      act.reset(); act.setEffectiveTimeScale(speed).setEffectiveWeight(1); if (fade > 0) act.fadeIn(fade); act.play();
      if (cur) { if (fade > 0) cur.fadeOut(fade); else cur.stop(); }
      cur = act; curName = name; return true;
    },
    update(dt) { mixer.update(dt); },
  };
  ch.play('Idle', 0); mixer.update(Math.random() * 3);     // (a flock shouldn't move in step)
  return ch;
}
