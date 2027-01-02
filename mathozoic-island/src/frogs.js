// FROGS ROUND THE LAB BY NIGHT (a system, systems.js; the game's maker, 2027-01-02: "more noises like frogs that can go quiet"). Each sits in its own place among the ferns and croaks a few times, rests, and croaks again, no two alike.
// WHERE SOMETHING THAT HUNTS STANDS, THE FROGS ARE QUIET, and for a while after it has gone: a side with no frogs is a side to look at. It is always so, never a throw of the dice; and where you walk yourself they are quiet too.
// Only heard, never seen. Numbers: rules_danger.js `frogs`. G.of.frogs: list (each { x, z, kind, hushed }). Plain but for make (tests/frogs.test.mjs)
import { DANGER } from './rules_danger.js?v=12';
const F = DANGER.frogs, KINDS = ['frog low', 'frog high', 'frog high', 'frog rattle'], mix = ([a, b], t) => a + (b - a) * t;
// where they sit: evenly round, each a little off its place, at dry or wet spots alike; the same each time for the same lab
export function places(L, n = F.n) { const own = (i, k) => { const s = Math.sin(L.x * 0.37 + L.z * 0.73 + i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }; return Array.from({ length: n }, (_, i) => { const th = (i + 0.7 * (own(i, 1) - 0.5)) / n * 2 * Math.PI, r = mix(F.far, own(i, 2)); return { x: L.x + Math.cos(th) * r, z: L.z + Math.sin(th) * r, kind: KINDS[Math.floor(own(i, 3) * KINDS.length)], tone: own(i, 4) * 1.6 - 0.8, k: mix(F.k, own(i, 5)) }; }); }
// one frog, by the clock: step(dt, near) -> true as it croaks. near: 0 nobody, 1 something by it
export function frog(dice = Math.random) {
  let wait = mix(F.rest, dice()), left = 1 + Math.round(mix(F.rounds, dice())), hush = 0;
  return { get hushed() { return hush > 0; }, step(dt, near) { if (near) { hush = mix(F.after, dice()); return false; } if (hush > 0) { hush -= dt; if (hush <= 0) { wait = mix(F.every, dice()); left = 2; } return false; } if ((wait -= dt) > 0) return false; if (--left <= 0) { left = Math.round(mix(F.rounds, dice())); wait = mix(F.rest, dice()); } else wait = mix(F.every, dice()); return true; } };
}
export async function make(G) {
  const { isle, sounds, me, partner, lab: L } = G, list = places(L).map((p) => ({ ...p, y: isle.heightAt(p.x, p.z) + 0.3, it: frog() })); let look = 0, hunters = [];
  return {
    get list() { return list.map((f) => ({ x: f.x, z: f.z, kind: f.kind, hushed: f.it.hushed })); },
    step(dt) {
      const dark = sounds.nightAir; if (dark < F.dark) return; if ((look -= dt) <= 0) { look = 0.4; hunters = isle.hunters(L.x, L.z, F.far[1] + F.hunter + 5); }
      const by = (f, p, r) => Math.hypot(p.x - f.x, p.z - f.z) < r; for (const f of list) if (f.it.step(dt, hunters.some((h) => by(f, h, F.hunter)) || by(f, me.pos, F.you) || by(f, partner.pos, F.you))) sounds.play(f.kind, { at: f, k: f.k * dark, values: { tone: f.tone + Math.random() * 0.2 } });
    },
  };
}
