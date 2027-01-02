// THE WEATHER OF THE GAME (systems.js): when it rains and storms (rules_weather.js, by the day and how scary the game is), laid on the island (labs/dino/weather.js, isle.weather), and
// what of it is heard. Others may ask, at G.of.weather:
//   storm(secs)      a thunderstorm now, for so long (it gathers in under a minute and goes as slowly); storm(0): let it go
//   now              what the weather is made of (isle.weather.now: s, rain, wind, dark, thunder ...)       kind   'clear', 'cloudy', 'rain', 'storm'
//   wet              how wet things are out there, 0 to 1 (a fire in the rain)
//   lamp(name, { x, y, z, reach, colour })   a light the rain is seen falling in (a floodlight, a fire); null: out
//   onBolt(fn)       each bolt: { x, z, km, secs, near } (what hunts you may be seen by its light)
import { weatherAt, wetAt, HUSH, thunderK, GROWS, FALLBACK } from './rules_weather.js?v=4';
import { LIGHT } from '../../labs/wormhole/emergency.js?v=5';

export async function make(G) {
  const { isle, sounds, address: Q } = G, W = isle.weather, had = G.had && typeof G.had === 'object' ? G.had : {}, num = (v, or) => (Number.isFinite(v) ? v : or);
  // (the game's own weather, thrown once and kept: the same days are wet each time it is opened. ?wseed= for a rig)
  const seed = num(+(Q.get('wseed') || NaN), num(had.seed, Math.floor(Math.random() * 1e9))) >>> 0; let asked = Math.max(0, Math.min(3600, num(had.storm, 0))), pushed = Math.max(0, Math.min(1, num(had.pushed, 0))), s = 0, first = true, t = 0; const claps = [];
  const KIND = { clear: [0, 0], cloudy: [0.34, 0], rain: [0.72, 0], storm: [1, 1] }; const day = () => G.carry.needs.day, scare = () => G.scare() || FALLBACK;
  let fixed = KIND[Q.get('weather')] || null;          // (?weather=storm: always that, for a look; and a rig's own word)
  // the lab's roof, for the rain to stop at: over a spot of its floor, the top of the round room the ball left
  const C = G.lab, roof = { x: C.x, z: C.z, r: 13.5, topAt(x, z) { const B = G.building.S.ball, p = G.planOf({ x, y: C.y, z }); if (!B || !B.r) return null; const dx = p[0] - B.x, dz = p[1] - B.z, h = B.r * B.r - dx * dx - dz * dz, y = C.y + 1; return h > 0 && G.indoors({ x, y, z }) ? C.y + Math.min(4.2, B.y + Math.sqrt(h)) : null; } };
  W.roof('lab', roof); W.grows = GROWS;
  // (the battery lamps that still burn in the cut lab, as strong as they are: the rain by its open sides falls red)
  LIGHT.at.value.reduce((n, _, i, A) => { if (i % 4 || !(A[i + 3] > 1)) return n; const p = G.worldOf([A[i], A[i + 1], A[i + 2]]), k = Math.min(1, 0.25 + A[i + 3] / 40); W.lamp('lab' + n, { x: p.x, y: p.y, z: p.z, reach: 6 + 8 * k, colour: { r: 0.5 * k, g: 0.04 * k, b: 0.015 * k } }); return n + 1; }, 0);
  W.onBolt((b) => { claps.push({ at: t + b.secs, name: b.near ? 'thunder near' : 'thunder far', k: thunderK(b.km) }); });
  let risk = scare(), calms = 0;          // (made friendly in the middle of a storm, on the settings page: that sky is gone in seconds, and its thunder with it)
  const S = {
    storm(secs = 240) { asked = Math.max(0, secs); }, get now() { return W.now; }, get kind() { return W.kind; }, get wet() { return W.wet; }, onBolt: (fn) => W.onBolt(fn), lamp: (name, q) => W.lamp(name, q), get seed() { return seed; }, at: (d, h) => weatherAt(seed, d, h, scare()), claps, hold(kind) { fixed = KIND[kind] || null; first = !!fixed; },
    step(dt) {
      t += dt; const h = isle.hour, k = fixed ? { s: fixed[0], q: fixed[1] } : weatherAt(seed, day(), h, scare());
      if (scare() !== risk) { risk = scare(); if (risk === 'friendly' && !fixed) { calms = 20; asked = pushed = 0; claps.length = 0; } } calms = Math.max(0, calms - dt);
      asked = Math.max(0, asked - dt); pushed = Math.max(0, Math.min(1, pushed + dt / (asked > 0 ? 45 : -60))); const e = pushed * pushed * (3 - 2 * pushed), want = Math.max(k.s, e), q = Math.max(k.q, e > 0.05 ? 1 : 0);
      // (never quicker than a sky can turn, whatever the hour does: only when the game is opened is it there at once)
      if (first) { first = false; s = want; W.wet = fixed ? (fixed[0] > 0.5 ? 1 : 0) : Math.max(wetAt(seed, day(), h, scare()), num(had.wet, 0)); } else s += Math.max(-dt / (calms > 0 ? 5 : 60), Math.min(dt / 40, want - s)); W.put(s, q);
      // (at home, through the way there: none of it is heard, and the sky turns on for when you are back)
      if (G.building?.S.after === false) { claps.length = 0; return; }
      // THE EARS: the rain all round, or on the roof; the wind in the gusts; each thunder when its sound has come
      const P = W.now, inside = G.indoors(G.camera.position), door = Math.min(1, G.door.at * 1.4), out = inside ? 0.18 + 0.5 * door : 1, rain = Math.pow(P.rain, 0.7), wind = P.storm * (0.35 + 0.65 * W.gust);
      if (rain * out > 0.01) sounds.keep('weather rain', 'rain', { k: rain * out }); if (inside && rain > 0.01) sounds.keep('weather roof', 'rain on roof', { k: rain * 0.7 }); if (wind * out > 0.02) sounds.keep('weather wind', 'storm wind', { k: wind * out });
      for (let i = claps.length - 1; i >= 0; i--) if (t >= claps[i].at) { const c = claps.splice(i, 1)[0]; sounds.play(c.name, { k: c.k * (inside ? 0.6 + 0.4 * door : 1) }); }
      sounds.hush = 1 - (1 - HUSH) * Math.min(1, P.rain * 1.1);
    },
    above(dt) { S.step(dt); },          // (planning a fence from above: it rains on)
    plain: () => ({ seed, storm: Math.round(asked), pushed: +pushed.toFixed(2), wet: +W.wet.toFixed(2) }),
  };
  return S;
}
