// WHEN IT RAINS: the island's weather by the day and the hour, the same every time for the same game and the same day (weather.js lays it on; labs/dino/weatherrules.js says what each kind is).
//   spellsOf(seed, day, scare)         the spells of weather that begin on that day (day 1 is the first): [{ from, up, till, down, s, q }], hours counted from that day's midnight
//   weatherAt(seed, day, hour, scare)  -> { s, q } how much weather there is that moment (0 clear .. 1 a full storm) and how much thunder is in it
//   wetAt(seed, day, hour, scare)      -> how wet things would be by then (a game opened again in the rain is opened wet)
//
// The game's maker: "If it is on scary then I'd like to go all out with having a thunderstorm at night with a Tyrannosaurus stalking around your base. But if it's a small child playing
// then it can stay day time with all the dinosaurs being friendly." Friendly: "Always day". Adventure: "Day and night". Scary: "Day and night, thunderstorms".
import { makeDice, ss, partsOf, wetStep } from '../../labs/dino/weatherrules.js?v=3';

// HOW OFTEN. All stand-ins but the thunderstorms by night on scary. An hour of the island is 75 seconds of play
export const OFTEN = {
  // friendly: fair weather, now and then a cloud over the sun; no rain worth the name (STAND-IN)
  friendly: { cloud: 0.6, cloudS: [0.1, 0.18], shower: 0, night: 0, storm: 0 },
  // adventure: a shower now and then by day, a rainy night one in three; no thunder ("thunderstorms" is said of scary only) (STAND-IN: how often)
  adventure: { cloud: 0.5, cloudS: [0.12, 0.3], shower: 0.4, night: 0.33, storm: 0 },
  // scary: a thunderstorm nearly every night ("a thunderstorm at night"; always the first), and by day too: "if you switch it to scary then it should just be more scary. More thunderstorms" (2027-01-01).
  // thunder: that share of the days a thunderstorm comes over by day, in the place of a shower (STAND-IN: how often)
  scary: { cloud: 0.5, cloudS: [0.12, 0.34], shower: 0.4, night: 0, storm: 0.92, thunder: 0.5 },
};
// a game from before there was a choice of how scary it is
export const FALLBACK = 'adventure';
// THE HOURS (STAND-IN). A shower: between these hours of the day, this long; it comes and goes over `ease` hours. A storm: the first clouds and far thunder at dusk, all of it by 21, over before dawn
export const HOURS = { shower: [9, 16], showerLong: [1.6, 3.2], ease: 1.1, first: 11, dusk: [17.2, 18.4], full: 2.8, dawn: [2.6, 3.8], clears: 1.7, rainNight: [19, 23], rainLong: [3, 5.5], dayStorm: [9, 12], dayLong: [1.6, 3], dayEase: 1.7 };          // (a storm by day is over well before the one of the night gathers)
const mix = (a, b, t) => a + (b - a) * t;
const seedOf = (seed, day) => (Math.imul((seed >>> 0) + 1, 2654435761) ^ Math.imul(day + 7, 1597334677)) >>> 0;

export function spellsOf(seed, day, scare = FALLBACK) {
  if (day < 1) return []; const O = OFTEN[scare] || OFTEN[FALLBACK], d = makeDice(seedOf(seed, day)), H = HOURS, r = Array.from({ length: 16 }, d), out = [];
  if (r[0] < O.cloud) { const a = mix(7, 14, r[1]); out.push({ from: a, up: 0.8, till: a + mix(1.2, 3, r[2]), down: 0.9, s: mix(O.cloudS[0], O.cloudS[1], r[3]), q: 0 }); }
  // (none in the first morning: you come out to fair weather. STAND-IN)
  if (O.thunder && day > 1 && r[15] < O.thunder) { const a = mix(H.dayStorm[0], H.dayStorm[1], r[5]); out.push({ from: a, up: H.dayEase, till: a + H.dayEase + mix(H.dayLong[0], H.dayLong[1], r[6]), down: H.dayEase, s: 1, q: 1 }); }
  else if (r[4] < O.shower) { const a = mix(H.shower[0], H.shower[1], r[5]); if (day > 1 || a > H.first) out.push({ from: a, up: H.ease, till: a + H.ease + mix(H.showerLong[0], H.showerLong[1], r[6]), down: H.ease, s: mix(0.64, 0.8, r[7]), q: 0 }); }
  if (r[8] < O.night) { const a = mix(H.rainNight[0], H.rainNight[1], r[9]); out.push({ from: a, up: H.ease, till: a + H.ease + mix(H.rainLong[0], H.rainLong[1], r[10]), down: 1.4, s: mix(0.66, 0.84, r[11]), q: 0 }); }
  if (O.storm && (r[12] < O.storm || day === 1)) out.push({ from: mix(H.dusk[0], H.dusk[1], r[13]), up: H.full, till: 24 + mix(H.dawn[0], H.dawn[1], r[14]), down: H.clears, s: 1, q: 1 });
  return out;
}
// (a storm breathes: heavier and lighter, never the same for long, and never gone)
const breath = (h, seed) => 0.93 + 0.07 * Math.sin(h * 2.3 + seed % 7) * Math.sin(h * 0.9 + seed % 5);
export function weatherAt(seed, day, hour, scare = FALLBACK) {
  let s = 0, q = 0; for (const o of [-1, 0]) { const h = hour - o * 24; for (const p of spellsOf(seed, day + o, scare)) { const k = ss(p.from, p.from + p.up, h) * (1 - ss(p.till, p.till + p.down, h)); if (k <= 0) continue; s = Math.max(s, p.s * k * (p.s > 0.5 ? breath(h, seed) : 1)); q = Math.max(q, p.q * Math.min(1, k * 4)); } } return { s, q };
}
export const HOUR_SECS = 75;          // (an hour of the island's day, in seconds of play: 30 minutes a day)
export function wetAt(seed, day, hour, scare = FALLBACK) { let wet = 0; for (let t = -7; t <= 0; t += 0.1) { const h = hour + t, d = day + Math.floor(h / 24), P = partsOf(weatherAt(seed, d, ((h % 24) + 24) % 24, scare).s); wet = wetStep(wet, P.rain, 0.1 * HOUR_SECS, h < 6 || h > 18.5 ? 1 : 0); } return wet; }
// what is heard: how much of the animals and of the island's own air is left under the hardest rain (STAND-IN), and how loud a thunder is by how far off it struck
export const HUSH = 0.35, thunderK = (km) => Math.max(0.12, Math.min(1, km < 1.3 ? 1.1 - 0.35 * km : 1.05 / (1 + km * 0.45)));
// how much faster what was picked and felled grows back while it rains (STAND-IN; labs/dino/island.js islandDays reads it from isle.weather.grows)
export const GROWS = 1.25;
