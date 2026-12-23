// THE SEA, SEEN (round twelve; its surface and colours since DINO SEA 1 are water.js's): what changes when the camera goes under.
//   - Everything under the sea (a swimmer, the sea's floor) wears the water's colour by its own depth, so from above one near the
//     surface shows clearly and one deep down only as a shadow (water.js `seen`).
//   - Under the surface: the camera sees a few dozen metres through blue-green water (the fog, its colour darker the deeper
//     the camera is), the sky is gone, and the surface overhead is bright with the light coming down through it.
// One `makeSeaLook` a page: patch(material) on each swimmer's material once; update(...) each frame.
import * as THREE from 'three';

// the water's colours (sRGB) as the camera sees them from under it: near the surface, and deep down
export const WATER = { shallow: 0x2f8ea3, deep: 0x05202b };
// (how far the camera sees under water, by quality)
export const SEE = { potato: 45, normal: 70, gaming: 90 };

export function makeSeaLook({ scene, sky, land, sea, tier = 'normal' }) {
  const shallow = new THREE.Color(WATER.shallow), deep = new THREE.Color(WATER.deep), col = new THREE.Color(), bg = new THREE.Color();
  let see = SEE[tier] || SEE.normal, under = false;
  // each frame, after the day's light is set: `eye` the camera, `lightK` how bright the day is (0 night .. 1 noon), `day` what
  // water.js's update asks for ({ renderer, dt, dir, sun, hemi })
  function update(eye, lightK, fog, day) {
    const d = sea - eye.y; under = d > 0.05;
    land.water.update({ ...day, eye, under });
    land.water.deepColour(land.abyss.material.color);
    // (the water's colour where the camera is: lighter near the top, darker down, dimmer at night)
    if (under) {
      col.copy(shallow).lerp(deep, Math.min(1, Math.max(0, d) / 60)).multiplyScalar(0.25 + 0.75 * lightK);
      fog.color.copy(col); fog.near = 1; fog.far = see * (0.55 + 0.45 * Math.min(1, lightK + 0.3));
      bg.copy(col); scene.background = bg; sky.visible = false;
    } else { if (scene.background) scene.background = null; sky.visible = true; }
    return under;
  }
  return { patch: (m) => land.water.seen(m), update, get under() { return under; }, setTier(t) { see = SEE[t] || SEE.normal; } };
}
