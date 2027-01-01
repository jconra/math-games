// THE SOLAR PANELS (power.js joins them): the game's maker's own model (assets/built/solar.glb, every triangle as he made it), standing on its feet on the ground as it lies. Each makes its 2 while the
// sun is up; nothing at night or under a storm (isle.weather, if there is one). The amber lights in his picture are lit while it makes, and dead when it does not.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Maker } from '../../labs/holo-ui/items.js?v=6';
import { real, stones } from './kinds.js?v=6';
import { BUILDINGS } from './rules_things.js?v=10';
import { sunOf } from './powersum.js?v=6';
import { POWER } from './rules_power.js?v=2';
const K = 1.92, FEET = [[-0.24, -0.21], [0.25, 0.2], [-0.23, 0.25], [0.23, -0.25]].map((p) => p.map((v) => v * K));
let file = null; const load = () => (file ||= new GLTFLoader().loadAsync(new URL('../assets/built/solar.glb?v=1', import.meta.url).href).then((g) => { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { o.geometry.userData.kept = true; if (o.material.map) o.material.map.anisotropy = 4; file.M = o; } }); }).catch((e) => { file = null; throw e; } /* (it did not come: it is asked for again) */));
// is the sun on them: by the island's hour, and no storm
export const shines = (hour, weather = null) => hour > POWER.solar.from && hour < POWER.solar.to && !(weather && (weather.storm || weather.kind === 'storm'));
export function makePanels(G) {
  const lit = { value: 0 }; let mat = null;
  // (his picture's amber, red and green without blue: as bright as `lit` says)
  function look() { if (mat) return mat; mat = file.M.material.clone(); mat.roughness = 0.55; mat.onBeforeCompile = (sh) => { sh.uniforms.uLit = lit; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat amber = smoothstep( 0.16, 0.42, diffuseColor.r - 1.7 * diffuseColor.b ) * smoothstep( 0.28, 0.45, diffuseColor.r ); totalEmissiveRadiance += diffuseColor.rgb * amber * 1.6 * uLit; diffuseColor.rgb *= 1.0 - 0.55 * amber * ( 1.0 - uLit );'); }; mat.customProgramCacheKey = () => 'solar-lit'; return mat; }
  const now = () => shines(sunOf(G.isle), G.isle.weather);
  return {
    now, makes: () => (now() ? { makes: BUILDINGS.solar.makes, note: '' } : { makes: 0, note: 'Dark: no sun' }), step(dt) { lit.value += ((now() ? 1 : 0) - lit.value) * (1 - Math.exp(-dt * 1.5)); },
    kind: { tall: 1.9, load, model(foot) { const g = new THREE.Group(), o = new THREE.Mesh(file.M.geometry, look()), h = new THREE.Group(); o.applyMatrix4(file.M.matrixWorld); o.castShadow = o.receiveShadow = true; h.scale.setScalar(K); h.add(o); g.add(h); const m = new Maker(); m.dark = true; if (stones(m, FEET, foot, { r: 0.12 })) g.add(real(m)); return g; } },
  };
}
