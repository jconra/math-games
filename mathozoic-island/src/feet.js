// FOOTSTEPS, yours and your partner's, each heard as the foot lands. When a foot lands in the walking and running clips, how loud and how far a
// step is heard are Pi Nebula's own (src/sounds.js: LANDS, STEPS, crossed); its footsteps.js itself is not used, for it brings Pi Nebula's own
// player of sounds with it, and this game has one engine (sounds.js).
import { LANDS, STEPS, crossed } from '../../pi-nebula/src/sounds.js';
export function makeFeet({ play, rand = Math.random }) {
  const was = new WeakMap(), log = [];
  // walkers: [{ who, c (a crew kit person), at (its feet), surface() -> a name of sounds.js UNDERFOOT, or null: nothing underfoot }]
  return { log, update(walkers) {
    for (const w of walkers) {
      if (w.who?.landed) { w.who.landed = false; const on = w.surface(); if (on) play(on, { at: w.at, k: STEPS.loud[0] * 0.55, values: { tone: (rand() * 2 - 1) * STEPS.tone } }); }        // (a foot put down in turning on the spot, steps.js)
      const p = w.c.person, name = p.curName, lands = LANDS[name], a = p.cur; let k = was.get(w.c); if (!k) was.set(w.c, (k = { clip: '', ph: -1 })); if (!a || !lands) { k.clip = name; k.ph = -1; continue; }
      const D = a.getClip().duration || 1, ph = ((a.time / D) % 1 + 1) % 1, from = k.clip === name ? k.ph : -1; k.clip = name; k.ph = ph; if (from < 0 || from === ph) continue;
      if (lands.some((at) => crossed(from, ph, at))) { const surface = w.surface(); if (!surface) continue; const loud = STEPS.loud[0] + rand() * (STEPS.loud[1] - STEPS.loud[0]); play(surface, { at: w.at, k: loud * (/^Run/.test(name) ? STEPS.run : 1), values: { tone: (rand() * 2 - 1) * STEPS.tone } }); log.push({ t: performance.now() / 1000, who: w.id, surface }); if (log.length > 200) log.shift(); }
    }
  } };
}
// what is underfoot: up on the lookout its boards, on a bridge that hangs (boards: 'hanging') its planks; indoors the lab's floor; in more than a hand's depth of water, wading; sand by the sea; bare earth where the ground was
// torn by the ball's edge and on steep ground; else grass. (ground: { depth, inside, sand, bare })
export const surfaceOf = ({ inside, boards = false, depth = 0, sand = false, bare = false }) => (boards ? (boards === 'hanging' ? 'planks' : 'wood') : inside ? 'metal' : depth > 0.08 ? 'splash' : sand ? 'sand' : bare ? 'dirt' : 'grass');
