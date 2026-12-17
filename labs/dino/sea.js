// THE SEA, SEEN (round twelve): how the water looks with the sea's animals in it, from above and from under the surface.
// Not a whole ocean: three plain things, each cheap.
//   - The light fades with depth: a swimmer (and the sea floor, terrain.js) takes on the deep water's colour the deeper it is,
//     so from above one near the surface shows clearly through the see-through sea and one deep down only as a shadow.
//   - Under the surface: the camera sees a few dozen metres through blue-green water (the fog, its colour darker the deeper
//     the camera is), the sky is gone, and the surface overhead is bright with the light coming down through it.
//   - The surface itself is terrain.js's sea sheet, see-through enough to show what swims just under it; it shines only
//     under a low sun.
// One `makeSeaLook` a page: patch(material) on each swimmer's material once; update(...) each frame.
import * as THREE from 'three';

// the water's colours (sRGB): near the surface, and deep down; how many metres of water take half the light (from above the
// light crosses the water twice, down to the animal and back up; under the surface the fog does the distance)
export const WATER = { shallow: 0x2f8ea3, deep: 0x05202b };
export const FADE_ABOVE = 9, FADE_UNDER = 28;
// (how far the camera sees under water, by quality)
export const SEE = { potato: 45, normal: 70, gaming: 90 };
// the sea sheet's shine: a flat sea mirrors a high sun as one pale disc, so it shines only under a low sun (and the moon), when
// the light lies along the water as a soft path; it fades out gradually as the sun climbs (`sunY` the light's height, 0 at the
// horizon, 1 overhead: full shine below SHEEN_FULL, none above SHEEN_FROM)
export const SHEEN = 0x6d8a99, SHEEN_FROM = 0.42, SHEEN_FULL = 0.12;

export function makeSeaLook({ scene, sky, land, sea, tier = 'normal' }) {
  const U = { uSeaY: { value: sea }, uDeep: { value: new THREE.Color(WATER.deep) }, uFade: { value: FADE_ABOVE } };
  const shallow = new THREE.Color(WATER.shallow), deep = new THREE.Color(WATER.deep), col = new THREE.Color(), bg = new THREE.Color();
  let see = SEE[tier] || SEE.normal, under = false;
  // (a swimmer's material: its colour drawn toward the deep water's by how far under the surface each point of it is)
  function patch(m) {
    if (!m || m.userData.seaLook) return; m.userData.seaLook = true;
    // (DINO GROUND 1: a look already laid on the material, the ground's texture, is kept: it runs first, this after it)
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, own = prevKey !== THREE.Material.prototype.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSeaWorldY;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSeaWorldY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSeaWorldY; uniform float uSeaY; uniform vec3 uDeep; uniform float uFade;')
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uDeep, 1.0 - exp(-max(0.0, uSeaY - vSeaWorldY) * 0.693 / uFade));\n#include <fog_fragment>');
    };
    m.customProgramCacheKey = () => 'seaLook' + (own ? '|' + prevKey.call(m) : '');
    m.needsUpdate = true;
  }
  // each frame, after the day's light is set: `eye` the camera, `lightK` how bright the day is (0 night .. 1 noon)
  function update(eye, lightK, fog, sunY = 1) {
    const d = sea - eye.y; under = d > 0.05;
    land.sea.material.specular.setHex(SHEEN).multiplyScalar(Math.min(1, Math.max(0, (SHEEN_FROM - sunY) / (SHEEN_FROM - SHEEN_FULL))));
    // (the water's colour where the camera is: lighter near the top, darker down, dimmer at night)
    col.copy(shallow).lerp(deep, Math.min(1, Math.max(0, d) / 60)).multiplyScalar(0.25 + 0.75 * lightK);
    U.uDeep.value.copy(deep).multiplyScalar(0.3 + 0.7 * lightK);
    if (land.abyss) land.abyss.material.color.copy(U.uDeep.value);
    if (under) {
      U.uFade.value = FADE_UNDER;
      fog.color.copy(col); fog.near = 1; fog.far = see * (0.55 + 0.45 * Math.min(1, lightK + 0.3));
      bg.copy(col); scene.background = bg; sky.visible = false;
      // (the surface overhead, lit from above: bright where it is near, lost in the water's colour further off)
      land.sea.material.emissive.setRGB(0.32, 0.55, 0.6).multiplyScalar(0.15 + 0.85 * lightK);
      land.sea.material.side = THREE.DoubleSide;
    } else {
      U.uFade.value = FADE_ABOVE;
      if (scene.background) scene.background = null; sky.visible = true;
      land.sea.material.emissive.setRGB(0, 0, 0);
    }
    return under;
  }
  return { patch, update, uniforms: U, get under() { return under; }, setTier(t) { see = SEE[t] || SEE.normal; } };
}
