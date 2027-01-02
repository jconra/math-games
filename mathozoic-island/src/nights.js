// WHAT A NIGHT BRINGS, by the day, the same every time for the same game, the same day and as much food about that smells. Plain arithmetic, no page (tests/danger.test.mjs).
//   nightOf(seed, day, scare, { storm, smell }) -> { kind, from, to, n, day }     the night that begins on the evening of that day (day 1 is the first)
//     kind   'quiet'; 'raptors': a pack comes to the fence; 'storm': a big one goes round the base while it thunders (Scary; storm(day): { from, to } the hours the thunder is over you, or null)
//     smell(day)  how much smells of meat about the base that evening, kg (danger.js keeps it from the hour rules_danger.js says); left out: nothing does. Whether they come is a throw of that day alone: how the nights before it were says nothing
//     from, to   hours counted from that day's midnight: 21 is nine in the evening, 25.5 half past one in the night        n   how many        pack   in a storm: so many raptors come as well (0: none)
//   visitOf(seed, day, scare) -> null, or { kind, n, from, to, day }     hunters that come about the base by day, on Scary only
//   nowOf(seed, day, hour, scare, o)     the night it is just now (after midnight it is still the day before's), with `on`: it is that time, `soon`: within `ahead` hours of it, `over`
//   comesIn(day, since, fence)           do they come at you and the fence (true), or only watch: fence: is there a finished one; since: the day the danger began
//   smellOf(list, { lab, off, inside })          how much that is: [{ x, z, s }] things that smell, kg; off(x, z): metres to the nearest piece of wall; inside(x, z): is it behind a closed one
// Friendly has only quiet nights: it is the first line, and nothing after it is asked.
import { DANGER } from './rules_danger.js?v=12';
const N = DANGER.nights, dice = (seed, day, k) => { let h = (Math.imul((seed >>> 0) + 1, 2654435761) ^ Math.imul(day + 3, 1597334677) ^ Math.imul(k + 5, 374761393)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, mix = ([a, b], t) => a + (b - a) * t;
export const chance = (scare, kg = 0) => Math.min(1, (N.raptors[scare] || 0) * mix([N.smell.none, N.smell.full], Math.min(1, Math.max(0, kg) / N.smell.kg)));
export const smellOf = (list, { lab, off = () => Infinity, inside = () => false }) => list.reduce((t, f) => t + (Math.hypot(f.x - lab.x, f.z - lab.z) > N.smell.far ? 0 : f.s * (inside(f.x, f.z) && off(f.x, f.z) > N.smell.by ? N.smell.inside : 1)), 0);
export function nightOf(seed, day, scare, { storm = () => null, smell = () => 0 } = {}) {
  const quiet = { kind: 'quiet', from: 24, to: 24, n: 0, day }; if (!(scare === 'adventure' || scare === 'scary') || day < 1) return quiet;
  const s = scare === 'scary' ? storm(day) : null; if (s) return { kind: 'storm', from: s.from, to: s.to, n: 1, pack: dice(seed, day, 5) < N.scary.pack.share ? Math.round(mix(N.scary.pack.n, dice(seed, day, 6))) : 0, day };
  // (the first night they come for sure, so that a child knows what the fence is for)
  if (day !== 1 && dice(seed, day, 1) >= chance(scare, smell(day))) return quiet; const from = mix(N.from, dice(seed, day, 2)); return { kind: 'raptors', from, to: Math.min(24 + N.dawn, from + mix(N.long, dice(seed, day, 3))), n: day === 1 ? N.n.first : Math.round(mix(N.n.then, dice(seed, day, 4))) + (scare === 'scary' ? N.scary.more : 0), day };
}
export const comesIn = (day, since, fence) => fence || day - since >= N.grace;
export function visitOf(seed, day, scare) {
  const V = N.scary.visit; if (scare !== 'scary' || day < 2 || dice(seed, day, 7) >= V.share) return null; const from = mix(V.from, dice(seed, day, 8)), [kind, n] = V.who[Math.min(V.who.length - 1, Math.floor(dice(seed, day, 9) * V.who.length))];
  return { kind, n: Math.round(mix(n, dice(seed, day, 10))), from, to: from + mix(V.long, dice(seed, day, 11)), day };
}
export function nowOf(seed, day, hour, scare, o = {}) {
  const late = hour < 12, n = nightOf(seed, late ? day - 1 : day, scare, o), h = late ? hour + 24 : hour; return { ...n, h, on: n.kind !== 'quiet' && h >= n.from && h < n.to, soon: n.kind !== 'quiet' && h >= n.from - N.ahead && h < n.to, over: h >= n.to };
}
