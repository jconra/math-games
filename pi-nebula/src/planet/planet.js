// A PLANET, ready to look at and fly over: its ground made from a seed (src/planet/land.js, in a worker when it
// can be), its sky, its sun and sky light, its ground's picture (src/planet/ground.js) and what stands on it
// (src/planet/cover.js), and on the worlds with plants its trees (src/planet/trees.js). The Planet Lab shows it by
// itself; the medical and exploring runs will come out of the wormhole above one.
//
//   const land = await makeLandAsync(seed, kind)            the ground's numbers, made away from the page
//   const planet = await makePlanet({ renderer, scene, land, quality })
//   planet.update(camera, dt, { shadows }) each frame (shadows false: planet.drawShadows(camera) after the rest has moved); planet.relayNow(camera) after the camera jumps;  planet.dispose()
//   planet.update(camera, dt, { walker, ship }): the player on foot and the ship, for the herds (src/planet/herds.js)
//   planet.update(camera, dt, { hearAt }): where she is ({ x, z }) while the animals may be heard (src/planet/animalsounds.js
//     hearAnimals: for now only outside on foot), else null (left out: not heard)
//   planet.land, planet.ground, planet.cover, planet.trees, planet.herds (null on most worlds), planet.calls (the hens',
//   sheep's or cows' sounds, or null), planet.sky, planet.exposure (for the renderer), planet.stats
//
// THE SKY: no air (the moon), the game's own sky (world/sky.js: the ringed planet, the nebulae, the stars) and its
// sun; with air, the Terrain Lab's cloud sky in the planet's own colours (src/planet/cloudSky.js), its sun where the
// seed put it, and the ground fading into it with distance.
import * as THREE from 'three';
import { makeLand, finishLand } from './land.js';
import { makeGround } from './ground.js';
import { makeWater } from './water.js';
import { makeCloudSky } from './cloudSky.js';
import { makeCover, preloadPlants } from './cover.js';
import { makeTrees, preloadTrees } from './trees.js';
import { makeHerds, preloadHerds } from './herds.js';
import { makeAnimalSounds } from './animalsounds.js';
import { sound } from '../sound.js';
import { kindById, kindOf, coverOf } from './kinds.js';
import { createSky } from '../../world/sky.js';

// the ground's numbers for a seed, made in a worker (the page keeps drawing); here on the page if workers can't
let worker = null, asks = 0;
const waiting = new Map();
export function makeLandAsync(seed, kind = null) {
  // (the plants' sheet and the trees' models start loading now, while the ground is made, not after it)
  try { const K = (kind && kindById(kind)) || kindOf(seed); const C = coverOf(seed, K); preloadPlants(C); preloadTrees(C); preloadHerds(seed, K); } catch (e) { /* loaded when needed instead */ }
  try {
    if (!worker) {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (!w) return; waiting.delete(e.data.id); if (e.data.error) w.bad(new Error(e.data.error)); else w.ok(finishLand(e.data.land)); };
      worker.onerror = (e) => { for (const w of waiting.values()) w.bad(e); waiting.clear(); worker = null; };
    }
    const id = ++asks;
    return new Promise((ok, bad) => { waiting.set(id, { ok, bad }); worker.postMessage({ id, seed, kind }); })
      .catch(() => makeLand(seed, { kind }));
  } catch (e) { return Promise.resolve(makeLand(seed, { kind })); }
}

const _ears = new THREE.Vector3();
const srgb = (c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);

export async function makePlanet({ renderer, scene, land, quality = 'medium' }) {
  const t0 = performance.now(), P = land.palette, look = { ...P }, parts = [];
  // ── the sky ────────────────────────────────────────────────────────────────────────────────────────────────────
  let sky = null, dome = null;
  if (!land.kind.air) {
    sky = createSky(renderer, { quality }); scene.add(sky.object); parts.push(sky.object);
    look.sun = sky.DIR.sun.toArray();
  } else {
    const A = P.air;
    dome = makeCloudSky({ radius: 9000 });
    const u = dome.uniforms, sun = new THREE.Vector3(...P.sun).normalize();
    u.skyZenith.value.copy(srgb(A.zenith)); u.skyHorizon.value.copy(srgb(A.horizon)); u.skyToward.value.copy(srgb(A.toward));
    u.glowCol.value.copy(srgb(A.glow)); u.sunDirSky.value.copy(sun); u.sunDisc.value.copy(srgb(P.sunColor)).multiplyScalar(9);
    u.cloudLit.value.copy(srgb(A.cloud)); u.cloudLitAway.value.copy(srgb(A.cloud)).multiplyScalar(0.82);
    u.cloudCover.value = A.clouds; u.cloudHeight.value = 1800; u.cloudScale.value = 1100;
    scene.add(dome.mesh); parts.push(dome.mesh);
    look.sun = P.sun;
  }
  // ── the sun and the sky's light, for what stands on the ground (lit as the ground is: src/planet/ground.js) ─────
  const sunDir = new THREE.Vector3(...look.sun).normalize();
  const sunLight = new THREE.DirectionalLight(srgb(P.sunColor), P.sunPower * Math.PI);
  sunLight.position.copy(sunDir).multiplyScalar(100); sunLight.target.position.set(0, 0, 0);
  const skyLight = new THREE.HemisphereLight(srgb(P.ambient.sky), srgb(P.ambient.ground), P.ambient.power * Math.PI);
  scene.add(sunLight, sunLight.target, skyLight); parts.push(sunLight, sunLight.target, skyLight);
  // ── the ground ─────────────────────────────────────────────────────────────────────────────────────────────────
  const ground = makeGround({ renderer, land, look, quality, sky: dome });
  scene.add(ground.mesh); parts.push(ground.mesh);
  // ── the water (PLANETS 3: the pond, lake and oasis worlds; src/planet/water.js), one draw ─────────────────────────
  const water = makeWater({ land, look, ground, quality });
  if (water) { scene.add(water.mesh); parts.push(water.mesh); }
  // ── what stands on it ──────────────────────────────────────────────────────────────────────────────────────────
  const cover = await makeCover({ land, look, ground, quality, sky: dome });
  scene.add(cover.group); parts.push(cover.group);
  // the trees (only a world that has them: their models are loaded only then)
  const trees = await makeTrees({ renderer, land, look, ground, quality, sky: dome });
  if (trees) { scene.add(trees.group); parts.push(trees.group); }
  // the herds of deer (only a world that has them: src/planet/herds.js; Mathwood's animals are fetched only then)
  let herds = null;
  try { herds = await makeHerds({ land, look, ground, quality, sky: dome }); } catch (e) { console.warn('planet: the herds did not come', e); }
  if (herds) { scene.add(herds.group); parts.push(herds.group); }
  // and heard (Mathwood's own clips and ways, through the game's sound player: src/planet/animalsounds.js; the deer are
  // silent): their clips fetched now, only on a world with hens, sheep or cows
  const calls = herds ? makeAnimalSounds({ sound, animal: herds.animal, quality, width: land.width, ground: (x, z) => land.heightAt(x, z), curve: ground.U.uCurve ? ground.U.uCurve.value : 0 }) : null;

  const stats = { landMs: land.ms, waterMs: water ? water.stats.buildMs : 0, groundMs: ground.stats.buildMs, lightMs: ground.stats.lightMs, coverMs: cover.stats.buildMs, treesMs: trees ? trees.stats.buildMs : 0, herdsMs: herds ? herds.stats.buildMs : 0, ms: 0 };
  stats.ms = Math.round(performance.now() - t0);
  let clock = 0;
  return {
    land, ground, water, cover, trees, herds, calls, sky, dome, stats, sunDir, exposure: P.exposure,
    // (shadows: false when the caller moves more things after this and draws the shadows itself, last: drawShadows)
    // (walker: the player on foot ({ pos, speed }) and ship: where the ship is ({ x, y, z }), for the herds)
    // (hearAt: where she is while the animals may be heard, src/planet/animalsounds.js; null: not heard)
    update(camera, dt, { shadows = true, walker = null, ship = null, hearAt = null } = {}) {
      clock += dt;
      ground.update(camera);
      if (water) water.update(camera, dt);
      cover.update(camera, dt);
      if (trees) trees.update(camera);
      if (herds) herds.update(camera, dt, { walker, ship });
      if (calls) calls.update(dt, { herds: herds.isOn ? herds.plan.herds : null, at: hearAt, ears: camera.getWorldPosition(_ears) });
      if (sky) sky.update(dt);
      if (dome) dome.update(camera, dt);
      if (shadows) ground.shadows.update(camera);
    },
    // the shadows' pictures, after everything that casts has moved this frame (src/planet/groundshadow.js)
    drawShadows(camera) { ground.shadows.update(camera); },
    // (lays out the rocks, plants and near trees round the camera now, after a jump)
    relayNow(camera) { cover.relayNow(camera); if (trees) trees.relayNow(camera); },
    dispose() { for (const p of parts) scene.remove(p); ground.dispose(); if (water) water.dispose(); cover.dispose(); if (trees) trees.dispose(); if (herds) herds.dispose(); if (sky) sky.dispose(); if (dome) { dome.mesh.geometry.dispose(); dome.mesh.material.dispose(); } },
  };
}
