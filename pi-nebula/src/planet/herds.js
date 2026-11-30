// HERDS OF DEER ON SOME OF THE WORLDS, DRAWN (the rules, where they live and what they do: src/planet/herdsplan.js).
// The game's maker, 2026-11-30: "Some could even have some deer or something too", and of Mathwood Valley's deer and
// stag in small herds, recoloured for each world, grazing, looking up when you come near and trotting off: "Yeah the deer
// idea sounds good." And of these worlds: "We don't have to put a ton of work into them."
//
// MATHWOOD'S OWN ANIMALS, NOT COPIES: its deer and stag (mathwood-valley/models/animals/deer.glb, stag.glb), loaded and
// made by its own code (mathwood-valley/src/actors/animals.js loadAnimals, makeAnimal: the skinned models, their clips,
// and the gaits that keep the hooves planted at any pace), fetched only on a world that has herds (the code too: it is
// imported then, not before). The does tinted a little apart, as Mathwood's are (DOE_TINTS).
//
// THE PLANET'S OWN, as its rocks, plants and trees have it (src/planet/cover.js onGround, followed here for a skinned
// body): the planet's curve, the ground's own light where each stands (its long shadows, its hollows), the haze; the
// coat turned to one of the world's leaf colours, the way the plants and trees are (cover.js planetTurn), keeping its
// light and dark (a pale belly and tail stay pale, the dark nose and hooves dark); the Earth-coloured meadow's deer as
// they are. Each herd is drawn at the copy of the repeating ground nearest the camera; each deer stands on the ground
// under its middle, tipped along a slope so the front and back hooves keep to it.
//
// CHEAP, Mathwood's way: a herd past `far` is hidden and nothing of it worked out; past `mid` its clips step every third
// frame; only a herd within `shadow` metres casts a shadow (the planet's one kind of shadow: groundshadow.js, as the
// rocks' and plants' are, so not on the lowest level); the lowest level draws the nearest herd only. They are never
// solid: nobody's walking is told of them.
//
//   const herds = await makeHerds({ land, look, ground, quality, sky })   (null on a world without herds)
//   herds.update(camera, dt, { walker, ship })   each frame: walker the player on foot ({ pos, speed }, or null), ship
//                                    where the ship is ({ x, y, z } or an array, or null)
//   herds.on(yes)                   shown and stepped, or hidden and left alone (the Planet Lab's row)
//   herds.startle(x, z)             the nearest herd to (x, z) bolts away from it (the Planet Lab's row, the rigs)
//   herds.plan, herds.group, herds.stats, herds.state(), herds.dispose()
//   preloadHerds(seed, kind)        a world with herds: its animals fetched now (while its ground is made)
import * as THREE from 'three';
import { makeHerdsPlan, herdWorld } from './herdsplan.js';
import { TURN_GLSL, HAZE_SKY_GLSL } from './cover.js';
import { SKY_GLSL } from './cloudSky.js';
import { HAZE_GLSL } from './ground.js';
import { wrapD } from './land.js';
import { kindOf } from './kinds.js';
import { DOE_TINTS } from '../../../mathwood-valley/src/deerways.js';

const MATHWOOD = new URL('../../../mathwood-valley/', import.meta.url).href;
// the coat's own hue (degrees: the deer's brown), turned round to the world's leaf colour; how vivid the coat is made
// (a deer's coat is muted: about as it is) and how light (a shade lighter: turned from brown, it read as a dark shape)
export const COAT = { hue: 30, sat: 1.2, light: 1.3 };

let animalsP = null;
function loadDeer() {
  if (!animalsP) animalsP = import('../../../mathwood-valley/src/actors/animals.js')
    .then((A) => A.loadAnimals(MATHWOOD, { kinds: ['deer', 'stag'] }).then((lib) => ({ A, lib })))
    .catch((e) => { animalsP = null; throw e; });
  return animalsP;
}
export function preloadHerds(seed, kind = kindOf(seed)) {
  try { if (herdWorld(seed, kind)) loadDeer().catch(() => {}); } catch (e) { /* loaded when needed instead */ }
}

// THE COAT ON THE PLANET: a skinned body lit and placed as the cover is (src/planet/cover.js onGround, which is for
// instanced things: here the body's own place is where it stands)
function onPlanet(material, { ground, sky, turn }) {
  const U = ground.U;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uL: U.uL, uP: U.uP, uN: U.uN, uCam: U.uCam, uCurve: U.uCurve, uHaze: U.uHaze, uHazeH: U.uHazeH, uHazeBase: U.uHazeBase });
    if (sky) Object.assign(sh.uniforms, sky.uniforms);
    if (turn) Object.assign(sh.uniforms, { uHue: { value: turn.hue }, uSat: { value: turn.sat }, uLight: { value: turn.light } });
    sh.vertexShader = 'uniform sampler2D uL; uniform float uP, uN, uCurve; uniform vec3 uCam;\nvarying float vSun, vSky; varying vec3 vPlace;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 at = modelMatrix[3].xz; vec4 ls = texture2D(uL, (at + 0.5 * uP) / uP + 0.5 / uN); vSun = ls.r; vSky = ls.g; }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = modelMatrix * vec4(transformed, 1.0); vec2 d = wp.xz - uCam.xz; vPlace = wp.xyz;
          mvPosition.xyz -= (viewMatrix * vec4(0.0, dot(d, d) * uCurve, 0.0, 0.0)).xyz; gl_Position = projectionMatrix * mvPosition; }`);
    let f = 'varying float vSun, vSky; varying vec3 vPlace;\n' + (turn ? 'uniform float uHue, uSat, uLight;\n' + TURN_GLSL + '\n' : '') + (sky ? SKY_GLSL + HAZE_GLSL : '') + sh.fragmentShader;
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
      .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vSun;')
      .replace(/irradiance \+= getHemisphereLightIrradiance/g, 'irradiance += vSky * getHemisphereLightIrradiance'));
    if (turn) f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = planetTurn(diffuseColor.rgb, uHue, uSat, uLight);');
    if (sky) {
      f = f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeSky(vPlace), hazeAmt(cameraPosition, vPlace));\n#include <tonemapping_fragment>');
      f = f.replace('void main() {', HAZE_SKY_GLSL + '\nvoid main() {');
    }
    sh.fragmentShader = f;
  };
  material.customProgramCacheKey = () => 'planet-herd-1' + (turn ? '-turn' : '') + (sky ? '-air' : '');
  return material;
}

export async function makeHerds({ land, look, ground, quality = 'medium', sky = null }) {
  const entry = herdWorld(land.seed, land.kind); if (!entry) return null;
  const t0 = performance.now(), plan = makeHerdsPlan(land);
  if (!plan.herds.length) return null;
  const tPlan = performance.now() - t0;
  const { A, lib } = await loadDeer();
  const P = land.width, group = new THREE.Group(); group.name = 'planet:herds';
  // the coat's turn: to the world's leaf colour the table names
  const leaf = entry.coat != null && look.leaves ? look.leaves[entry.coat] || look.leaves[0] : null;
  // (Earth's: the coat's own hue and how vivid, only the same shade lighter, so they look alike on every world)
  const turn = leaf ? { hue: (leaf.hue - COAT.hue) * Math.PI / 180, sat: COAT.sat, light: COAT.light } : { hue: 0, sat: 1, light: COAT.light };
  // one material for each kind and tint (all the herds share them)
  const mats = new Map();
  const matFor = (kind, tint, base) => {
    const key = kind + ':' + (tint || '');
    if (!mats.has(key)) { const m = onPlanet(base.clone(), { ground, sky, turn }); if (tint) m.color.set(tint); mats.set(key, m); }
    return mats.get(key);
  };
  const S = ground.shadows || null;
  const drawn = plan.herds.map((H) => {
    const g = new THREE.Group(); g.name = 'herd:' + H.id; g.visible = false; group.add(g);
    const animals = H.deer.map((d) => {
      const a = A.makeAnimal(lib, d.kind, { shadows: false });
      const tint = d.kind === 'deer' ? DOE_TINTS[d.i % DOE_TINTS.length] : null;
      a.model.traverse((o) => { if (o.isSkinnedMesh) { o.material = matFor(d.kind, tint, o.material); o.castShadow = false; o.receiveShadow = false; } });
      a.root.rotation.order = 'YXZ';
      a.play('Eating', { fade: 0 }); a.mixer.update(Math.random() * 5);
      g.add(a.root);
      return a;
    });
    return { H, g, animals, acc: 0, shade: null };
  });
  let on = true;
  const stats = { herds: plan.herds.length, deer: plan.herds.reduce((s, H) => s + H.deer.length, 0), shown: 0, planMs: Math.round(tPlan), buildMs: 0 };
  const eye = new THREE.Vector3();
  const shipAt = (s) => (!s ? null : Array.isArray(s) ? { x: s[0], y: s[1], z: s[2] } : { x: s.x, y: s.y, z: s.z });

  function update(camera, dt, { walker = null, ship = null } = {}) {
    if (!on) return;
    camera.getWorldPosition(eye);
    const at = walker && walker.pos ? { x: walker.pos.x, z: walker.pos.z } : null;
    plan.step(dt, { at, speed: walker ? walker.speed || 0 : 0, eye: { x: eye.x, z: eye.z }, ship: shipAt(ship), quality });
    let shown = 0;
    for (const R of drawn) {
      const { H, g } = R;
      if (g.visible !== H.show) { g.visible = H.show; g.matrixWorldAutoUpdate = H.show; R.acc = 0; }
      R.acc += dt;
      if (!H.show) continue;
      shown++;
      // (the copy of the repeating ground nearest the camera)
      const ox = eye.x + wrapD(H.mid.x - eye.x, P) - H.mid.x, oz = eye.z + wrapD(H.mid.z - eye.z, P) - H.mid.z;
      H.deer.forEach((d, k) => {
        const a = R.animals[k], half = a.length * 0.4, sx = Math.sin(d.h) * half, sz = Math.cos(d.h) * half;
        // (stood on the ground under its middle, tipped along the slope it faces: front and back hooves on the ground)
        const y = land.heightAt(d.x, d.z), pitch = Math.atan2(land.heightAt(d.x + sx, d.z + sz) - land.heightAt(d.x - sx, d.z - sz), 2 * half);
        a.root.position.set(d.x + ox, y, d.z + oz);
        a.root.rotation.set(-pitch, d.h, 0);
        if (H.animate) a.pace(d.v, d.task === 'walk' ? 'Idle' : d.task);
      });
      if (H.animate) { for (const a of R.animals) a.update(R.acc); R.acc = 0; }
      // (its shadow only near, on the levels that draw the cover's: groundshadow.js 'animal')
      if (S && H.shadows && !R.shade) R.shade = S.add(g, { kind: 'animal' });
      if (R.shade) R.shade.show(H.shadows);
    }
    stats.shown = shown;
  }
  stats.buildMs = Math.round(performance.now() - t0);
  return {
    group, plan, stats, update,
    get herds() { return plan.herds; },
    on(yes) { on = !!yes; for (const R of drawn) { R.g.visible = on && R.H.show; if (R.shade) R.shade.show(on && R.H.shadows); } },
    get isOn() { return on; },
    startle(x, z) { const H = plan.nearest({ x, z }); if (H) plan.scare(H, x, z); return H ? H.id : null; },
    state: () => plan.state(),
    dispose() {
      for (const R of drawn) { if (R.shade) R.shade.dispose(); for (const a of R.animals) a.dispose(); }
      for (const m of mats.values()) m.dispose();
      group.removeFromParent();
    },
  };
}
