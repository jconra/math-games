// THE WEATHER OVER THE ISLAND: `isle.weather` (island.js makes one). It goes smoothly from clear to a thunderstorm and back, over minutes, and lays it on everything there is:
//   the light and the sky   the sky closes over, its undersides go dark, the sun and its shadows and the moon go out, the haze comes nearer and greyer (weatherrules.js underClouds, stormsky.js, air.js)
//   the rain                streaks, veils, splashes, the drops that fall from the leaves after it, mist (rainwork.js: asked for when the first cloud comes); rings on every water (wet.js RAIN_GLSL)
//   everything wet          ground, bark, rock, leaves, animals: darker, with a shine; puddles where it lies level (wet.js, groundTex.js)
//   the wind                stronger, in fronts that travel over the jungle (wet.js: the plants' shader)
//   lightning               a bolt near or far off, the land lit from ITS side for a tenth of a second or two, the clouds from inside
// In clear weather it changes nothing: every picture is what it was before there was any.
//   W.want('storm', 240)      clear, cloudy, rain, storm: gone over to in so many seconds (0: at once)     W.put(s, q): put there each frame by a timetable
//   W.now                     what it is made of now (weatherrules.js partsOf): s, rain, wind, dark, thunder ...   W.kind   W.wet: how wet things are, 0 to 1 (a fire, a berry bush may ask)
//   W.gust                    how much of a gust is on you this moment, 0 to 1     W.flash: how bright the lightning is     W.night: 0 by day to 1 by night
//   W.onBolt(fn)              each bolt, as it is seen: { x, z, km, secs, near }: where it struck, how far off, and how many seconds later its thunder is heard (2.9 a kilometre)
//   W.strike(near, km, way)   a bolt this moment (not oftener than every three seconds)      W.shiver(k)  standing water trembles so much, 0 to 1 (a heavy foot coming down)
//   W.roof(name, { x, z, r, topAt(x, z) })   a roof the rain stops at: the height of its top at a spot, or null where there is none. Asked again with the same name it is made anew; null: gone
//   W.lamp(name, { x, y, z, reach, colour })  a lamp the falling rain is seen in, the four nearest of them (a floodlight, a fire): reach metres, colour { r, g, b } as light; null: out
//   W.ready                   a promise: the rain's programs are made (a rig waits for it)
import * as THREE from 'three';
import { DARK, THICK_NIGHT, makeWeatherRules, underClouds, gustAt, boltPath, makeDice, ss, KINDS } from './weatherrules.js?v=2';
import { WET, STORM } from './wet.js?v=2';
import { hazeShares, HAZE } from './air.js?v=3';
import * as dials from './dials.js?v=6';
export { KINDS };
const FLASH = new THREE.Color(0.6, 0.76, 1.0), CLOUD = 850, ROOF_N = 96, ROOF_WIDE = 48;

export function makeWeather({ L, group, sky, renderer, camera, scene, heightAt, waterDepthAt, trunks, onTrouble = () => {}, seed = 1 }) {
  const rules = makeWeatherRules({ seed }), P = rules.parts, heard = [], eye = new THREE.Vector3(), wind = [0.86, 0.51], vel = new THREE.Vector3(0, -8.5, 0), light = new THREE.Color(), SW = { on: false, dir: new THREE.Vector3(0, 1, 0), colour: FLASH, k: 0 }, c1 = new THREE.Color(), bolt = { way: new THREE.Vector3(0, 1, 0), k: 0, seen: false };
  let work = null, coming = null, gust = 0.4, night = 0, extra = 0, clock = 0, wetWas = -1, exposure = 1, lamps = [], under = false, drops = dials.DIALS.rain ? dials.DIALS.rain.value : null;
  // the roofs, seen from above: a picture ROOF_WIDE metres each way round the first of them (the lab), r the height over `base` in twelfths of a metre
  const shining = new Map(), roofs = new Map(), bytes = new Uint8Array(ROOF_N * ROOF_N * 4), map = new THREE.DataTexture(bytes, ROOF_N, ROOF_N, THREE.RGBAFormat, THREE.UnsignedByteType); map.magFilter = map.minFilter = THREE.NearestFilter; map.needsUpdate = true;
  const roof = { map: { value: map }, at: { value: new THREE.Vector4(0, 0, ROOF_WIDE, 0) }, topAt(x, z) { let top = null; for (const r of roofs.values()) if (Math.hypot(x - r.x, z - r.z) <= r.r) { const y = r.topAt(x, z); if (y != null && (top == null || y > top)) top = y; } return top; } };
  function drawRoofs() {
    bytes.fill(0); const first = roofs.values().next().value; if (!first) { map.needsUpdate = true; return; } const base = heightAt(first.x, first.z) - 4; roof.at.value.set(first.x, first.z, ROOF_WIDE, base);
    for (let j = 0; j < ROOF_N; j++) for (let i = 0; i < ROOF_N; i++) { const y = roof.topAt(first.x + ((i + 0.5) / ROOF_N * 2 - 1) * ROOF_WIDE, first.z + ((j + 0.5) / ROOF_N * 2 - 1) * ROOF_WIDE); if (y != null) bytes[(j * ROOF_N + i) * 4] = Math.max(1, Math.min(255, Math.round((y - base) * 12))); } map.needsUpdate = true;
  }
  const off = dials.DIALS.rain ? dials.on('rain', (v) => { drops = v; work?.set(v); }) : () => {};
  // (the rain itself, asked for when there is a first cloud: its programs are made then, a good while before a drop falls)
  function fetchRain() { return coming ||= import('./rainwork.js?v=2').then(async (m) => { const R = m.makeRainwork({ roof, heightAt, waterDepthAt, trunks }); R.set(drops); await R.ready(renderer, camera, scene); group.add(R.group); work = R; }).catch((e) => { onTrouble('The rain could not be drawn: ' + (e.message || e)); }); }
  function struck(b) {
    const x = eye.x + b.x, z = eye.z + b.z, y = Math.max(L.sea, heightAt(x, z)), said = { x, z, km: b.km, secs: b.secs, near: b.near }, dice = makeDice(b.seed), high = CLOUD + 250 * dice();
    bolt.way.set(b.x, (b.near ? 0.45 : 0.3) * high + y - eye.y, b.z).normalize(); bolt.k = b.near ? 1 : 0.62 / (1 + (b.km / 3.2) ** 2); bolt.seen = b.near || dice() < 0.5;
    if (work) { const lines = bolt.seen ? boltPath(dice, { high, tx: 0, tz: 0, branches: b.near ? 9 : 6, steps: b.near ? 7 : 6 }) : null, off2 = 260 * (dice() - 0.5); if (lines) for (const l of lines) { const lean = (h) => off2 * (h / high) ** 2; l[0] += lean(l[1]); l[3] += lean(l[4]); }
      const share = hazeShares([b.x, 300, b.z], eye.y, L.sea, HAZE.amount * P.thick)[1]; work.bolt(lines, [x, y, z], b.near ? 0.5 : 0.9, (b.near ? 6 : 3.5) * Math.max(0.25, 1 - 0.8 * share)); }
    for (const fn of [...heard]) fn(said);
  }
  const W = {
    want(kind, secs = 180) { rules.want(kind, secs); if (rules.s > 0 || kind !== 'clear') fetchRain(); return W; }, put(s, q) { rules.put(s, q); if (s > 0.02) fetchRain(); return W; },
    get now() { return P; }, get kind() { return rules.kind; }, get s() { return rules.s; }, get wet() { return rules.wet; }, set wet(v) { rules.wet = v; }, get rain() { return P.rain; }, get gust() { return gust; }, get flash() { return SW.k; }, get night() { return night; }, get wind() { return wind; },
    onBolt(fn) { heard.push(fn); return () => { const i = heard.indexOf(fn); if (i >= 0) heard.splice(i, 1); }; }, shiver(k) { WET.uStep.value = k; }, strike(near, km, way) { const b = rules.strike(near, km, way); if (b) struck(b); return b; },
    roof(name, r) { if (r) roofs.set(name, r); else roofs.delete(name); drawRoofs(); }, roofAt: (x, z) => roof.topAt(x, z), lamp(name, q) { if (q) shining.set(name, q); else shining.delete(name); lamps = [...shining.values()]; }, get ready() { return fetchRain(); }, get work() { return work; }, rules, dispose() { off(); work?.dispose(); },
    grows: 1,          // (how much faster things grow while it rains: a page's own to say)
    // (open: how much of the day's light still comes through, 1 in clear weather, a flash and all: for a page's own things, a building's inside say)
    get open() { return P.s > 0 ? (1 - P.dark * (1 - DARK.day + (DARK.day - DARK.night) * night)) * (1 - 0.15 * P.grey) + 0.5 * SW.k : 1; },
    // (for the haze, air.js setAir: by night the far land is lost in the dark, and lightning shows it)
    get thick() { return P.thick * (1 + THICK_NIGHT * night * P.rain * Math.max(0, 1 - 1.4 * SW.k)); }, get grey() { return P.s > 0 ? Math.min(1, P.grey) : 0; },
    // THE LIGHT, each frame, from the day's own (island.js applyLight): DL changed in place, elev the sun's height. -> null, or the light of the lightning, in place of the sun's or the moon's
    light(DL, elev, dt) {
      // (the weather goes on here, first of all, so that a bolt and its light are of one frame)
      night = ss(2, -8, elev); clock += dt; camera.getWorldPosition(eye); for (const b of rules.step(dt, night)) struck(b); if (P.s > 0) underClouds(DL, P, night); exposure = DL.exposure; const f = rules.flash * bolt.k, k = f / Math.max(0.6, exposure); SW.k = f; SW.on = false;
      const su = sky.uniforms; su.cloudCover.value = 0.42 + 0.62 * P.cover; su.cloudSoft.value = 0.18 + 0.1 * P.cover; su.stormLow.value.set(P.low, clock, 0, 0); if (P.s > 0) su.skyTime.value += dt * 2.2 * P.storm; su.stormBolt.value.set(bolt.way.x, bolt.way.y, bolt.way.z, k); su.stormBoltCol.value.copy(FLASH).multiplyScalar(2.6);
      WET.uFlash.value = 0; if (k <= 0.002) return null;
      // (lit from the bolt's own side, and a little from the whole sky, which passes it on; never white: about as bright as a dull day, for a moment)
      const h = DL.hemiI, add = 0.5 * k; c1.copy(FLASH).multiplyScalar(add); DL.hemiSky.multiplyScalar(h).add(c1); DL.hemiI = h + add; DL.hemiSky.multiplyScalar(1 / DL.hemiI); for (const c of [DL.horizon, DL.toward]) c.add(c1.copy(FLASH).multiplyScalar(0.2 * k)); DL.toward.add(c1.copy(FLASH).multiplyScalar(0.22 * k));
      WET.uFlash.value = Math.min(1, f); SW.on = 4 * k > Math.max(DL.sunI, DL.moonI) * 1.1; SW.dir.copy(bolt.way); if (SW.dir.y < 0.5) { const l = Math.hypot(SW.dir.x, SW.dir.z) || 1; SW.dir.set(SW.dir.x / l * 0.866, 0.5, SW.dir.z / l * 0.866); } SW.strength = 4 * k; return SW.on ? SW : null;
    },
    // each frame, after the light. persons' eye: the camera. plants: the island's (their wind)
    frame(dt, { plants, wet: below = false, DL, now }) {
      under = below; const f = Math.min(1, P.storm); gust = gustAt(eye.x, eye.z, wind, clock);
      if (plants) { const F = plants.flora; if (P.s > 0 || extra) { extra += dt * 0.55 * P.storm; F.uniforms.windTime.value = now + extra; } F.uniforms.uWind.value.z = P.wind; F.uniforms.uWind.value.w = P.gusts; } STORM.uStorm.value.set(f, clock, 0, 0);
      const w = rules.wet, sunK = DL ? Math.max(0, 1 - P.grey) : 0; WET.uWet.value.set(w, P.rain, clock % 3600, sunK); if (DL) WET.uWetSky.value.copy(DL.horizon).multiplyScalar(1.1).add(c1.copy(FLASH).multiplyScalar(0.7 * SW.k / Math.max(0.6, exposure)));
      if (work) {
        const blow = P.blow * (0.55 + 0.9 * gust * f); vel.set(wind[0] * blow, -(6.6 + 2.2 * Math.min(1, P.rain * 1.4)), wind[1] * blow); if (DL) light.copy(DL.horizon).multiplyScalar(1.2).add(c1.copy(DL.hemiSky).multiplyScalar(DL.hemiI * 0.16 * night)).add(c1.copy(FLASH).multiplyScalar(0.55 * SW.k / Math.max(0.6, exposure))); for (const q of lamps) q.d = (q.x - eye.x) ** 2 + (q.y - eye.y) ** 2 + (q.z - eye.z) ** 2;
        work.update({ dt, P, wet: w, vel, light, camera, renderer, lamps: lamps.length > 4 ? [...lamps].sort((a, b) => a.d - b.d) : lamps, dry: under, gusts: f, flash: rules.flash ** 1.6, mist: w * (1 - Math.min(1, P.rain * 3)) * ss(0.15, 0.6, w) * (1 - 0.6 * night) });
      }
    },
    // (how much darker a wet animal's hide is, and how much smoother: asked by island.js when it has changed)
    hide() { const w = Math.round(rules.wet * 20) / 20; if (w === wetWas) return null; wetWas = w; return w; },
  };
  return W;
}
