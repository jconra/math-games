// WHAT KEEPS THE NIGHT OFF THE BASE (a system, systems.js): the campfire (campfire.js), the floodlight and the sensor tower (lights.js), the electric fence (wire.js), the lookout (lookout.js), the sonic turret
// (turret.js). Each is a building of stations.js, but the wire, which goes on a piece of fence that stands. How the animals mind them is the simulation's: isle.minds (labs/dino/minding.js).
// FOR THE REST OF THE GAME (G.of.defence, asked with a ? since it may not be there yet):
//   lamps          the light at night that falls on things (labs/dino/lamps.js): lamps.put(id, { x, y, z, reach, power, colour, ... }), take(id): a muzzle flash, a torch in a hand
//   dark()         how dark it is outside, 0 day to 1 night, a storm by day in between          on(fn) -> off     fn({ what: 'alarm', side, H }), ({ what: 'spark', id, piece }), ({ what: 'sonic', b, ids })
//   live(piece)    is there power in the wire on that piece of fence          high(P)   how high over the ground someone stands (the lookout), or 0
import { makeLamps } from '../../labs/dino/lamps.js?v=3';
import { dark as darkAt } from './powersum.js?v=5';
import { passed } from './rules_defence.js?v=4';
import { makeCampfire } from './campfire.js?v=11';
import { makeFloods, makeTowers } from './lights.js?v=9';
import { makeWire } from './wire.js?v=12';
import { makeSwitchOn } from './switchon.js?v=1';
import { makeLookout } from './lookout.js?v=10';
import { makeTurrets } from './turret.js?v=10';
import { makeTorch } from './torch.js?v=7';
import { makeShutIn } from './shutin.js?v=3';

export async function make(G) {
  const S = G.of.stations, { isle, camera, lab, gather } = G; if (!S) return {}; const fns = [], had = G.had || {}; let hour = null;
  // (what a building shuts off of a lamp's light: a crate all that is behind it; a lookout its four legs; a fire and a lamp post nothing)
  const built = (L) => { const out = [], seen = new Set(); for (const s of L) { const b = S.recs.get(s.id), K = b?.K; if (!K || !['fire', 'floodlight', 'lookout'].includes(b.kind)) { out.push(s); continue; } if (seen.has(b.id)) continue; seen.add(b.id); if (K.legs) for (const [x, z] of K.legs()) { const p = b.to(x, 0, z); out.push({ x: p.x, z: p.z, r: 0.1, top: s.top }); } } return out; };
  const D = { G, S, had, lamps: makeLamps({ isle, more: () => [{ x: lab.x, z: lab.z, r: lab.r - 0.6, top: lab.y + 4 }], built }), hours: 0, dark: () => D.k, k: 0, tell: (e) => { for (const f of fns) try { f(e); } catch (x) { console.error(x); } } };
  const fire = makeCampfire(D), wire = makeWire(D), look = makeLookout(D), turret = makeTurrets(D), torch = makeTorch(D), shut = makeShutIn(D), parts = [look, fire, makeFloods(D), makeTowers(D), wire, turret, torch, shut];
  const starts = makeSwitchOn({ all: S.all, power: () => G.of.power });
  function clock() { const h = isle.hour ?? 12; D.hours = hour == null ? 0 : passed(hour, h); hour = h; D.k = darkAt(isle.sunHour ?? h, isle.weather?.open ?? 1); } clock();          // (Friendly: it stays day, whatever the island's own clock says)
  // (your partner: the first part that has something for them)
  gather.more.push({ use() {}, here() {}, before: () => null, busy: false, mate(dt) { for (const p of parts) { const g = p.mate?.(dt); if (g) return g; } return null; } });
  return { D, lamps: D.lamps, dark: D.dark, on(fn) { fns.push(fn); return () => fns.splice(fns.indexOf(fn), 1); }, fire, wire, lookout: look, turret, torch, shut, live: (piece) => wire.live(piece), high: (P) => look.high(P),
    step(dt) { clock(); starts(dt); for (const p of parts) p.step?.(dt); D.lamps.step(dt, camera.position); }, above(dt) { for (const p of parts) p.above?.(dt); D.lamps.step(dt, camera.position); }, plain: () => Object.assign({}, ...parts.map((p) => p.plain?.() || {})) };
}
