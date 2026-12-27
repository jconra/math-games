// WHAT A NIGHT BRINGS, by the day, the same every time for the same game and the same day. Plain arithmetic, no page (tests/danger.test.mjs).
//   nightOf(seed, day, scare, { storm }) -> { kind, from, to, n, day }     the night that begins on the evening of that day (day 1 is the first)
//     kind   'quiet'; 'raptors': a pack comes to the fence; 'storm': a big one goes round the base while it thunders (Scary; storm(day): { from, to } the hours the thunder is over you, or null)
//     from, to   hours counted from that day's midnight: 21 is nine in the evening, 25.5 half past one in the night        n   how many
//   nowOf(seed, day, hour, scare, o)     the night it is just now (after midnight it is still the day before's), with `on`: it is that time, `soon`: within `ahead` hours of it, `over`
// Friendly has only quiet nights: it is the first line, and nothing after it is asked.
import { DANGER } from './rules_danger.js?v=8';
const N = DANGER.nights, dice = (seed, day, k) => { let h = (Math.imul((seed >>> 0) + 1, 2654435761) ^ Math.imul(day + 3, 1597334677) ^ Math.imul(k + 5, 374761393)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, mix = ([a, b], t) => a + (b - a) * t;
const pack = (seed, day, scare) => dice(seed, day, 1) < (N.raptors[scare] || 0);
export function nightOf(seed, day, scare, { storm = () => null } = {}) {
  const quiet = { kind: 'quiet', from: 24, to: 24, n: 0, day }; if (!(scare === 'adventure' || scare === 'scary') || day < 1) return quiet;
  const s = scare === 'scary' ? storm(day) : null; if (s) return { kind: 'storm', from: s.from, to: s.to, n: 1, day };
  // (the first night they come for sure, so that a child knows what the fence is for; and after so many quiet nights they come as well)
  let come = day === 1 || pack(seed, day, scare); if (!come) { let q = 0; for (let d = day - 1; d >= 1 && !(d === 1 || pack(seed, d, scare)); d--) q++; come = q >= N.quietMost; }
  if (!come) return quiet; const from = mix(N.from, dice(seed, day, 2)); return { kind: 'raptors', from, to: Math.min(24 + N.dawn, from + mix(N.long, dice(seed, day, 3))), n: day === 1 ? N.n.first : Math.round(mix(N.n.then, dice(seed, day, 4))), day };
}
export function nowOf(seed, day, hour, scare, o = {}) {
  const late = hour < 12, n = nightOf(seed, late ? day - 1 : day, scare, o), h = late ? hour + 24 : hour; return { ...n, h, on: n.kind !== 'quiet' && h >= n.from && h < n.to, soon: n.kind !== 'quiet' && h >= n.from - N.ahead && h < n.to, over: h >= n.to };
}
