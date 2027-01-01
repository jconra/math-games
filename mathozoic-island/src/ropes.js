// THE ROPE THINGS, one of systems.js's: the lead rope (lead.js) and the rope bridge (bridge.js). Every number is rules_ropes.js's; how a rope hangs is ropesum.js's, how one is drawn rope.js's.
//   the system: step(dt), above(dt), busy, aside(), plain()          G.of.ropes.lead: what is led and what is tied up; G.of.ropes.bridge: the bridges
import { makeLead } from './lead.js?v=8';
import { makeBridge } from './bridge.js?v=11';

export async function make(G) {
  if (!G.of.tame?.S) return {}; const had = G.had || {}, lead = makeLead(G, had.lead || {}), parts = { lead, bridge: makeBridge(G, had.bridge || {}) }, all = Object.values(parts);
  return {
    ...parts, get busy() { return all.some((p) => p.busy); }, step(dt) { for (const p of all) p.step(dt); }, above(dt) { for (const p of all) p.above?.(dt); }, aside() { let some = false; for (const p of all) some = !!p.aside?.() || some; return some; },
    plain() { const o = {}; for (const [n, p] of Object.entries(parts)) if (p.plain) o[n] = p.plain(); return o; },
  };
}
