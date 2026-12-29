// THE WEATHER'S RULES, in plain JavaScript, no three.js (tested headless: tests/weather.test.mjs); weather.js lays them on the island, rainwork.js draws the rain and the bolts.
//
// The game's maker: "If it is on scary then I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking around your base."
//
// ONE NUMBER, s, goes smoothly from clear (0) to a full storm (1) over minutes, and everything takes its look from it (partsOf). Beside it `q`, how much thunder is
// in it: rain can come without any. At s = 0 every part is exactly what the island was before there was weather.
//   const W = makeWeatherRules({ seed })
//   W.want('storm', 240)        the weather goes over to that kind in so many seconds (clear, cloudy, rain, storm)
//   W.put(s, q)                 or it is put there each frame by whoever has a timetable (the game: mathozoic-island/src/weather.js)
//   W.step(dt)                  -> the bolts that strike in this step, each { x, z, km, a, near, strokes, seed } from the eye's place (weather.js moves them there)
//   W.parts, W.wet, W.flash     what the look is made of; how wet things are (0 .. 1); how bright the lightning is this moment
// What was gone by (photographs and films of tropical thunderstorms, and the plain numbers of the trade): a storm cloud's underside is darker than the strip of sky
// left at the horizon; in a downpour one sees about a kilometre; a raindrop falls at 6 to 9 m a second; a bolt is one crooked path with thinner branches that all point
// down, and flickers two to four times along that same path; the wind comes before the rain; the thunder takes 3 seconds a kilometre.

export const KINDS = { clear: 0, cloudy: 0.34, rain: 0.68, storm: 1 };
export const kindOf = (s) => (s < 0.14 ? 'clear' : s < 0.52 ? 'cloudy' : s < 0.86 ? 'rain' : 'storm');
// THUNDER: seconds a kilometre (sound goes 343 m a second)
export const SOUND_KM = 2.915;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// WHAT THE ONE NUMBER IS MADE OF. cover: how much of the sky is closed; grey: how far the light has gone grey and even; dark: how much of it is gone; low: the ragged undersides;
// rain: how hard it falls; thick: how many times as thick the air is; wind: the plants' wind (0.6 a fine day's: the game's maker wanted it "calmer still", MI-126; 1 a breeze); gusts; blow: metres a second at a person's height, which slants the rain;
// thunder: how often it strikes (0 never), near: the share of it that is near
export function partsOf(s, q = 0, out = {}) {
  const r = clamp((s - 0.5) / 0.5);
  out.s = s; out.cover = ss(0.02, 0.46, s); out.grey = ss(0.1, 0.62, s); out.dark = ss(0.5, 1, s); out.low = ss(0.3, 0.8, s);
  out.rain = r > 0 ? Math.pow(r, 0.7) * ss(0, 0.12, r) : 0; out.thick = Math.exp(Math.log(6.5) * (0.12 * out.grey + 0.88 * out.rain));
  out.wind = 0.6 + 1.7 * ss(0.3, 1, s); out.gusts = mix(0.7, 1, ss(0.25, 0.7, s)); out.storm = ss(0.3, 0.9, s); out.blow = mix(1.2, 7.5, ss(0.35, 1, s));
  out.thunder = clamp(q) * ss(0.24, 0.92, s); out.near = clamp(q) * ss(0.66, 1, s); return out;
}

// HOW WET: all of it after about a minute of hard rain, dry again some minutes after it (slower by night)
export const WETS = 55, DRIES = [270, 420];
export const wetStep = (wet, rain, dt, night = 0) => (rain > 0.02 ? Math.min(Math.max(wet, 0.35 + 0.65 * Math.min(1, rain * 2)), wet + dt / WETS * (0.4 + rain)) : Math.max(0, wet - dt / mix(DRIES[0], DRIES[1], night)));

// GUSTS THAT TRAVEL (0 a lull .. 1 a gust): broad fronts some 100 to 200 m apart that roll down the wind at about ten metres a second, bent and uneven, so that one patch of jungle
// heaves while the next stands. The same sum in the plants' shader (GUST_GLSL) and here, for the rain's slant and the wind's sound where the eye is
export const GUST = { along: 27, across: 61, speed: 10 };
export function gustAt(x, z, dir, t) {
  const u = (x * dir[0] + z * dir[1] - t * GUST.speed) / GUST.along, v = (x * -dir[1] + z * dir[0]) / GUST.across, w = v + 0.6 * Math.sin(v * 1.7 + u * 0.13);
  return clamp(0.42 + 0.34 * Math.sin(u + 1.4 * Math.sin(w)) + 0.24 * Math.sin(u * 0.413 + w * 1.9 + 2) + 0.16 * Math.sin(u * 2.17 - w * 0.8));
}
export const GUST_GLSL = `
uniform vec4 uStorm;          // (x: how much of the wind is the storm's fronts, y: its clock)
float stormGust(vec2 p, vec2 d) {
  float u = (dot(p, d) - uStorm.y * ${GUST.speed.toFixed(1)}) / ${GUST.along.toFixed(1)}, v = dot(p, vec2(-d.y, d.x)) / ${GUST.across.toFixed(1)}, w = v + 0.6 * sin(v * 1.7 + u * 0.13);
  return clamp(0.42 + 0.34 * sin(u + 1.4 * sin(w)) + 0.24 * sin(u * 0.413 + w * 1.9 + 2.0) + 0.16 * sin(u * 2.17 - w * 0.8), 0.0, 1.0);
}`;

// LIGHTNING. SAFE FOR CHILDREN'S EYES: never more than three flashes in any one second, and none of them white all over: a bolt is one or two strokes and a glow that dies away (between
// strokes it stays half lit, so they are one flicker), no two bolts nearer than GAP seconds, and `flash` never over MOST
export const GAP = 6, EVERY = [10, 40], MOST = 1, STROKE = { rise: 0.02, falls: 0.085, tail: 0.32 };
export const strokeLight = (t) => (t <= 0 ? 0 : t < STROKE.rise ? t / STROKE.rise : 0.72 * Math.exp(-(t - STROKE.rise) / STROKE.falls) + 0.28 * Math.exp(-(t - STROKE.rise) / STROKE.tail));
export const boltLight = (strokes, t) => { let v = 0; for (const [at, k] of strokes) v = Math.max(v, k * strokeLight(t - at)); return Math.min(MOST, v); };
export const boltLasts = 1.6;
export function makeDice(seed = 1) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// THE BOLT'S PATH: a list of lines [x0, y0, z0, x1, y1, z1, strength] from the cloud (0, high, 0) to the ground (tx, 0, tz) and its branches. No drawn zigzag: each stretch is bent at every size
// from hundreds of metres down to a few (a line halved again and again, its middle pushed aside by a share of its own length, a different share each time), so it wanders and is crooked at once;
// the branches leave it at 20 to 45 degrees, always on down, are thinner and dimmer, wander more, and end in the air
export function boltPath(dice, { high = 800, tx = 0, tz = 0, branches = 7, steps = 7, most = 900 } = {}) {
  const lines = [], bend = (a, b, n, wild, out) => { if (n === 0) { out.push(b); return; } const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), k = l * wild * (0.25 + 0.75 * dice()), t = dice() * 6.2832, m = 0.5 + (dice() - 0.5) * 0.3;
    const c = [mix(a[0], b[0], m) + Math.cos(t) * k, mix(a[1], b[1], m) + (dice() - 0.5) * k * 0.5, mix(a[2], b[2], m) + Math.sin(t) * k]; bend(a, c, n - 1, wild, out); bend(c, b, n - 1, wild, out); };
  const run = (a, b, n, wild, k, fade, deep) => {
    const p = [a]; bend(a, b, n, wild, p);
    for (let i = 1; i < p.length && lines.length < most; i++) lines.push([...p[i - 1], ...p[i], k * (fade ? Math.pow(1 - (i - 1) / p.length, 0.7) : 1)]);
    const many = deep === 0 ? branches : deep === 1 ? (dice() < 0.6 ? 2 : 1) : 0;
    for (let j = 0; j < many; j++) {
      const i = Math.floor((0.08 + 0.75 * dice()) * p.length), o = p[Math.min(p.length - 2, i)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * (deep ? 0.35 : 0.42) * (0.35 + 0.65 * dice()), way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], wl = Math.hypot(...way) || 1, t = dice() * 6.2832, lean = Math.tan(mix(0.35, 0.8, dice()));
      const d = [way[0] / wl + Math.cos(t) * lean, way[1] / wl, way[2] / wl + Math.sin(t) * lean], dl = Math.hypot(...d); run(o, [o[0] + d[0] / dl * l, Math.max(20, o[1] + d[1] / dl * l), o[2] + d[2] / dl * l], Math.max(3, n - 2), wild * 1.15, k * mix(0.28, 0.5, dice()), true, deep + 1);
    }
  };
  run([0, high, 0], [tx, 0, tz], steps, 0.17, 1, false, 0); return lines;
}

export function makeWeatherRules({ seed = 1, s = 0, q = 0, wet = 0 } = {}) {
  const dice = makeDice(seed), P = partsOf(s, q); let from = [s, q], to = [s, q], t = 1, secs = 1, kind = kindOf(s), clock = 0, strike = null, since = 1e9, last = null, hold = false;
  const W = {
    get s() { return s; }, get q() { return q; }, parts: P, get kind() { return kind; }, get wet() { return wet; }, set wet(v) { wet = clamp(v); }, get clock() { return clock; }, get going() { return t < 1; }, dice,
    want(k, over = 180) { if (!(k in KINDS)) throw new Error('weather: there is no such weather as ' + k); kind = k; hold = false; from = [s, q]; to = [KINDS[k], k === 'storm' ? 1 : 0]; secs = Math.max(0, over); t = 0; if (!secs) { t = 1; [s, q] = to; partsOf(s, q, P); if (P.rain > 0.1) wet = 1; } return W; },
    put(a, b = 0) { hold = true; t = 1; s = clamp(a); q = clamp(b); kind = kindOf(s); return W; },
    // (the bolt lit just now: how bright, and which: { bolt, light })
    get flash() { return last && since < boltLasts ? boltLight(last.strokes, since) : 0; }, get bolt() { return last && since < boltLasts ? last : null; }, get since() { return since; },
    // (one bolt asked for: far or near, for a rig, or for a moment that wants one)
    // way: the angle it stands at (atan2(z, x)), else any
    strike(near = dice() < P.near * 0.45, km = null, way = null) { if (since < GAP / 2) return null; return fire(near, km, way); },
    // night: 0 by day .. 1 by night
    step(dt, night = 0) {
      clock += dt; since += dt; if (!hold && t < 1) { t = Math.min(1, t + dt / Math.max(1e-6, secs)); const e = t * t * (3 - 2 * t); s = mix(from[0], to[0], e); q = mix(from[1], to[1], e); } partsOf(s, q, P); wet = wetStep(wet, P.rain, dt, night);
      const out = []; if (P.thunder <= 0.01) strike = null; else { if (strike === null) strike = clock + mix(2, 8, dice()); strike += dt * (1 - Math.max(0.4, P.thunder)); if (clock >= strike && since >= GAP) { out.push(fire(dice() < P.near * 0.45)); strike = clock + wait(); } } return out;
    },
  };
  // (10 to 40 seconds from one to the next in a full storm, oftener short than long, never the same; `strike` is pushed back while there is less thunder in it: seldomer at the storm's edges, but the first, far off, is heard before the wind and the rain)
  const wait = () => mix(EVERY[0], EVERY[1], Math.pow(dice(), 1.6));
  function fire(near, km = null, way = null) {
    const a = way ?? dice() * 6.2832, d = km ?? (near ? mix(0.35, 1.1, dice()) : mix(1.4, 6, dice())), n = dice() < 0.55 ? 2 : 1, strokes = [[0, mix(0.8, 1, dice())]]; if (n > 1) strokes.push([mix(0.13, 0.24, dice()), mix(0.35, 0.6, dice())]);
    since = 0; last = { a, km: d, x: Math.cos(a) * d * 1000, z: Math.sin(a) * d * 1000, near: d < 1.3, strokes, seed: Math.floor(dice() * 1e9), secs: d * SOUND_KM }; return last;
  }
  return W;
}

// THE LIGHT UNDER THE CLOUDS: the day's light (daylight.js's own curve, untouched) gone over to what comes through them: colours as { r, g, b } in light. night: 0 .. 1
// DARK: how much of the sky's light is left in a full storm by day, and by night; LAND: how much of the light on the land (by night the moon's share, lost, comes back from all over: what is
// near must be seen well enough to walk by, trunks, animals and the ground within some 15 m; the far land goes black in the air between, THICK_NIGHT); sun: how much of the sun's, lost by day, comes back so. STAND-INS
export const DARK = { day: 0.6, night: 0.28 }, LAND = { day: 0.86, night: 1, sun: 0.4, moon: 1.15 }, THICK_NIGHT = 6.5;
// (the cold grey-green of it by day, a cold blue-grey by night)
const GREYS = [{ r: 0.93, g: 1.0, b: 1.0 }, { r: 0.72, g: 1.0, b: 1.42 }], lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const toward = (c, l, tint, k) => { c.r = mix(c.r, l * tint.r, k); c.g = mix(c.g, l * tint.g, k); c.b = mix(c.b, l * tint.b, k); }, times = (c, k) => { c.r *= k; c.g *= k; c.b *= k; };
export function underClouds(DL, P, night = 0) {
  if (P.s <= 0) return DL;
  const GREY = { r: mix(GREYS[0].r, GREYS[1].r, night), g: mix(GREYS[0].g, GREYS[1].g, night), b: mix(GREYS[0].b, GREYS[1].b, night) }, g = P.grey, left = mix(1, mix(DARK.day, DARK.night, night), P.dark), land = mix(1, mix(LAND.day, LAND.night, night), P.dark), sky = lum(DL.horizon) * 0.72 + lum(DL.zenith) * 0.28, clear = 1 - ss(0.08, 0.6, P.s);
  // (the sun: weak through the first clouds, then not at all; what it no longer gives comes evenly from the whole sky, some of it)
  const lost = DL.sunI * (1 - clear), moon = DL.moonI * (1 - clear * clear); DL.sunI *= clear; DL.moonI *= clear * clear; DL.glow *= clear; DL.stars *= Math.pow(1 - P.cover, 2);
  toward(DL.hemiSky, lum(DL.hemiSky), GREY, 0.85 * g); toward(DL.hemiGround, lum(DL.hemiGround), GREY, mix(0.4, 0.8, night) * g); DL.hemiI = (DL.hemiI + LAND.sun * lost + LAND.moon * moon) * land;
  // (the horizon the palest of it, the clouds' undersides darker than it, darkest overhead)
  toward(DL.horizon, sky * 0.92, GREY, g); toward(DL.toward, sky * mix(lum(DL.toward) / Math.max(1e-6, lum(DL.horizon)) * 0.92, 0.92, P.dark), GREY, g); toward(DL.zenith, sky * 0.5, GREY, g); toward(DL.cloud, sky * 0.78, GREY, g); toward(DL.cloudAway, sky * 0.7, GREY, g);
  times(DL.horizon, left); times(DL.toward, left); times(DL.zenith, left * mix(1, 0.7, P.dark)); times(DL.cloud, left * mix(1, 0.72, P.dark)); times(DL.cloudAway, left * mix(1, 0.72, P.dark)); return DL;
}
