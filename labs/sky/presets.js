// THE SKY LAB'S SETTINGS: every control's starting value (the sky's own from sky.js, the lab's on top), and the
// ready-made skies, each only what it changes from these, with the view that looks as its photo does. A sky's sun is
// a time of day and where its path is turned to, so the time slider still moves it through that day.
import { SKY_DEFAULTS, sunPath, timeForHeight, merge } from './sky.js';

export const LAB_DEFAULTS = merge(JSON.parse(JSON.stringify(SKY_DEFAULTS)), {
  land: { on: true, haze: 1, cloudShadows: true },
  play: { on: true, speed: 20 },
  quality: 'normal',
});
// (the sun at this height, morning or evening, standing in this compass direction)
const at = (el, az, evening) => { const time = +timeForHeight(el, evening).toFixed(3); return { time, turn: +(az - sunPath(time).az).toFixed(2) }; };

// the views: yaw is the compass direction looked along (0 north), pitch up from level, fov the camera's height in degrees
export const PRESETS = [
  { id: 'sunrise', name: 'Sunrise', note: 'A mackerel sky of small puffs, the sun just up and bursting through low, rays over the land, a pale gold horizon (as his Bryce sunrise).',
    view: { pos: [0, 150, -60], yaw: 1, pitch: -21, fov: 62 },
    set: { sun: { ...at(3, 22, false), size: 1.2, glow: 1.4 }, air: { haze: 0.6, blue: 1.2, ozone: 1.2 },
      alto: { on: true, cover: 0.62, density: 2, height: 4.0, depth: 0.5, size: 0.75, wind: 10, dir: 70, gap: 60, rows: 0.3, patches: 0.75 },
      cirrus: { on: true, cover: 0.25, density: 0.4, height: 8.5, size: 5, wind: 20, dir: 70, streak: 0.5 },
      cumulus: { on: false }, storm: { on: false }, rays: { on: true, strength: 1.2, length: 0.95 }, look: { exposure: -0.3, vivid: 1.25, contrast: 0.4, balance: -0.25 } } },
  { id: 'midday', name: 'Midday cumulus', note: 'Heaped white clouds with flat grey bases on a deep blue sky, smaller toward the horizon (as his Bryce fins at midday).',
    view: { pos: [0, 45, -90], yaw: -5, pitch: -7, fov: 66 }, views: { spires: { pos: [-60, 12, -170], yaw: -10, pitch: 16, fov: 55 } },
    set: { sun: { ...at(62, 230, true), size: 1, glow: 1 }, air: { haze: 0.7, blue: 1.1, ozone: 1 },
      cumulus: { on: true, cover: 0.3, density: 1, height: 1.7, depth: 1.3, size: 0.8, wind: 8, dir: 80, towers: 0.4, seed: 3 },
      alto: { on: false }, cirrus: { on: false }, storm: { on: false }, rays: { on: true, strength: 0.6, length: 0.8 }, look: { exposure: 0, vivid: 1.15, contrast: 0.2 } } },
  { id: 'golden', name: 'Golden hour', note: 'The sun low behind the camera\'s shoulder, the rock lit warm and its shadows long and blue, thin streaks of high cloud on a pale blue sky (as his banded spires).',
    view: { pos: [-60, 12, -170], yaw: -10, pitch: 16, fov: 55 },
    set: { sun: { ...at(9, 250, true), size: 1, glow: 1 }, air: { haze: 1.6, blue: 0.85, ozone: 1 },
      cirrus: { on: true, cover: 0.8, density: 0.55, height: 8, size: 5, wind: 20, dir: 30, streak: 0.85 },
      alto: { on: true, cover: 0.22, density: 0.6, height: 5.5, depth: 0.4, size: 1.2, wind: 12, dir: 30, gap: 20, rows: 0.6, patches: 0.6 },
      cumulus: { on: false }, storm: { on: false }, rays: { on: true, strength: 0.8, length: 0.9 }, look: { exposure: 0.4, vivid: 1.1, contrast: 0.2, balance: -0.15 } } },
  { id: 'stormy', name: 'Stormy sunset', note: 'A dark blue-violet deck of storm cloud, the sun under its edge lighting its underside orange and pink, a gold band at the horizon (as his Garden of the Gods and White Rim).',
    view: { pos: [-147, 25, 349], yaw: 4, pitch: -1, fov: 62 }, views: { whiterim: { pos: [0, 220, -60], yaw: 280, pitch: -13, fov: 62 } },
    set: { sun: { ...at(2, 345, true), size: 1.2, glow: 1.2 }, air: { haze: 1.4, blue: 1, ozone: 2.4 },
      storm: { on: true, cover: 0.55, density: 1, height: 2.4, depth: 2.6, size: 4.5, wind: 8, dir: 80, lumps: 0.7, gap: 30 },
      alto: { on: true, cover: 0.45, density: 0.9, height: 4.8, depth: 0.6, size: 1.6, wind: 10, dir: 80, gap: 45, rows: 0.1, patches: 0.8 },
      cumulus: { on: false }, cirrus: { on: false }, rays: { on: true, strength: 1, length: 0.9 }, look: { exposure: -0.15, vivid: 1.45, contrast: 0.35, balance: -0.4 } } },
  { id: 'overcast', name: 'Overcast', note: 'One grey deck over everything: soft light with no shadows, the far land hazy.',
    view: { pos: [0, 40, 600], yaw: -5, pitch: 5, fov: 62 },
    set: { sun: { ...at(45, 200, true), size: 1, glow: 1 }, air: { haze: 1.6, blue: 1, ozone: 1 },
      storm: { on: true, cover: 1, density: 0.9, height: 1.2, depth: 2.2, size: 5, wind: 6, dir: 80, lumps: 0.4, gap: 0 },
      cumulus: { on: false }, alto: { on: false }, cirrus: { on: false }, rays: { on: false }, look: { exposure: 0, vivid: 1.05, contrast: 0.2 } } },
  { id: 'dusk', name: 'Dusk', note: 'Soft and pale: the sun at the horizon behind, the sky cream and pale blue, a few thin bands of cloud, the rock warm and the shadows soft (as his Needles at dusk).',
    view: { pos: [0, 70, -110], yaw: 0, pitch: -16, fov: 50 },
    set: { sun: { ...at(6, 140, true), size: 1, glow: 1 }, air: { haze: 2.8, blue: 0.9, ozone: 1 },
      cirrus: { on: true, cover: 0.75, density: 0.45, height: 7, size: 6, wind: 15, dir: 90, streak: 0.95 },
      alto: { on: false }, cumulus: { on: false }, storm: { on: false }, rays: { on: false }, look: { exposure: 0.5, vivid: 0.95, contrast: 0.15, balance: -0.2 } } },
];
export function settingsFor(id) {
  const S = JSON.parse(JSON.stringify(LAB_DEFAULTS));
  const p = PRESETS.find((q) => q.id === id);
  if (p) merge(S, JSON.parse(JSON.stringify(p.set)));
  return S;
}
export { merge };
