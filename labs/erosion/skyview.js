// THE SKY LAB'S SKY IN THE EROSION LAB ("Sky", Light): the Sky Lab's own sky (labs/sky/sky.js: the sky's colour worked
// out from the sun through the air, heaped clouds lit by it) made on this lab's own WebGL2 context and baked once into a
// picture of the whole sky (equirectangular, 8 samples mixed, toned as the Sky Lab shows it). The land is then drawn in
// front of that picture each frame, so the sky costs one texture read a pixel, not a cloud march: the clouds hold still.
// It is baked again only when the sun or the sky's settings change. Nothing in the Sky Lab is changed or copied: its
// makeSky, forceSun and bakeEquirect are used as they are.
// What the land takes from it: the sun's colour and the sky's fill colour (its light numbers), the colour of the sky
// just over the horizon all the way round (64 directions: the haze on far land is the horizon colour that way, so far
// rock fades into the very sky behind it), and the clouds' shadow map (the sky's own, seen from the sun).
//   const B = makeSkyBake(gl, { width }); const r = B.bake(settings); r.tex, r.horizon (Float32Array 64 x 3, 0-1),
//   r.light ({ sun, fill, fog, ... } linear), r.shadow (the sky's shadow texture, 24 km across, centred on the land), r.ms
import { makeSky, SKY_DEFAULTS, merge } from '../sky/sky.js';

// (the settings from the lab's sliders: the sun where the land's sun is, heaped clouds of the cover and size asked for,
// no wind, so the baked clouds and their shadows are where the sky put them)
export function skySettings(o) {
  const S = merge(JSON.parse(JSON.stringify(SKY_DEFAULTS)), {
    air: { haze: o.skyHaze ?? 0.7, blue: 1.1, ozone: 1 },
    cumulus: { on: (o.skyCloud ?? 0) > 0.001, cover: o.skyCloud ?? 0.18, density: 1, height: 1.6, depth: 1.4, size: o.skyCloudSize ?? 0.8, wind: 0, dir: 80, towers: 0.45, seed: 3 },
    alto: { on: false }, cirrus: { on: false }, storm: { on: false }, rays: { on: false }, look: { exposure: 0, vivid: 1.15, contrast: 0.2, balance: 0 },
    land: { haze: 1, cloudShadows: true },
  });
  return S;
}
export const HORIZON_N = 64;

export function makeSkyBake(gl, { width = 2048 } = {}) {
  const sky = makeSky(gl, { quality: 'normal' });
  let tex = null;
  function bake(o) {
    const t0 = performance.now();
    const S = skySettings(o);
    // (the lab's sun points along (cos el cos az, sin el, cos el sin az); the Sky Lab's compass along (sin a cos el, sin el,
    // -cos a cos el): the same direction is a = az + 90)
    sky.forceSun(o.sunEl, (o.sunAz + 90) % 360);
    sky.update(S, 0);
    const img = sky.bakeEquirect(width, 8), light = sky.light();
    if (!tex) tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    // (the sky just over the horizon, all round: the rows from half a degree to three degrees up, in 64 directions;
    // the picture's first row is straight up, its middle row the horizon)
    const w = img.width, h = img.height, hz = new Float32Array(HORIZON_N * 3), r0 = Math.round(h * (0.5 - 3 / 180)), r1 = Math.round(h * (0.5 - 0.5 / 180));
    for (let k = 0; k < HORIZON_N; k++) {
      let s0 = 0, s1 = 0, s2 = 0, c = 0;
      for (let y = r0; y <= r1; y++) for (let x = Math.floor(k * w / HORIZON_N); x < Math.floor((k + 1) * w / HORIZON_N); x += 2) { const i = (y * w + x) * 4; s0 += img.data[i]; s1 += img.data[i + 1]; s2 += img.data[i + 2]; c++; }
      hz[k * 3] = s0 / c / 255; hz[k * 3 + 1] = s1 / c / 255; hz[k * 3 + 2] = s2 / c / 255;
    }
    return { tex, horizon: hz, light, shadow: sky.tex.shadow.t, ms: Math.round(performance.now() - t0) };
  }
  return { bake };
}
