// A FAR PLACE ON FOOT, for whoever goes there by themselves (your partner leading you to iron, or sent for ore, some hundred metres off): first roughly over the land, in large squares (water, steep
// ground and the lab count, what stands there does not), then leg by leg as going.js does it, round trunks and through gates. A place near by is a plain way. The same calls and the same states as
// makeGoing's. Plain numbers, no page (tests/trek.test.mjs).
//   const G = makeTrek({ ...what makeGoing takes })      G.to([x, z], { near })      G.step(dt, [x, z], { v, turning }) -> { to, v, face }      G.stop()      G.state, G.goal; G.legs: the places it goes by, or null
import { makeGoing, makeLook, GO } from './going.js?v=1';

// from: metres off from which it is looked at roughly first; cell: metres between two places of that look, reach: how far it looks, most: places looked at before it is given up, a: how many of them in one picture, greedy: how much rather toward it than about;
// by: this near a leg's end the next one begins (and its own way ends so near it: at); on: so many seconds they walk on as they went while the next is looked for; tries: so often a leg that cannot be walked is gone round, `round` metres off
export const FAR = { from: 75, cell: 4, reach: 460, most: 20000, a: 240, greedy: 1.15, by: 5, at: 3, on: 0.5, tries: 4, round: 9 };
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function makeTrek(o, F = FAR) {
  const near = makeGoing(o), rough = makeLook({ land: o.land, shapes: () => [], lab: o.lab, R: { ...GO, cell: F.cell, reach: F.reach, most: F.most, greedy: F.greedy } }), NO = { to: null, v: 0, face: null };
  let goal = null, close = 0, legs = null, k = 0, bars = [], tries = 0, state = 'there', last = null, on = 0;
  const G = {
    get state() { return state; }, get goal() { return goal; }, get legs() { return legs; }, get leg() { return k; }, get way() { return near.way; }, get looks() { return near.looks; }, get rounds() { return near.rounds; },
    to(p, { near: n = 0.12 } = {}) { if (goal && len(goal, p) < 0.05 && state !== 'lost') { close = n; return; } goal = [...p]; close = n; bars = []; tries = 0; again(); near.stop(); },
    stop() { goal = null; legs = null; last = null; rough.on = false; near.stop(); state = 'there'; },
    step(dt, me, { v = 1.6, turning = false } = {}) {
      if (!goal || state === 'lost') return NO;
      if (!legs) {
        if (len(me, goal) <= F.from) legs = [goal]; else {
          if (!rough.on) rough.begin(me, goal, { near: Math.max(close, F.cell * 1.5), bars }); const w = rough.work(F.a); if (w === null) return on_(dt) || { ...NO, face: Math.atan2(goal[0] - me[0], goal[1] - me[1]) };
          if (!w) { state = 'lost'; return NO; } legs = [...w.slice(0, -1).map((q) => q.at), goal];
        } k = 0;
      }
      while (k < legs.length - 1 && len(me, legs[k]) <= F.by) k++; const end = k === legs.length - 1; near.to(legs[k], { near: end ? close : F.at }); const g = near.step(dt, me, { v, turning });
      // (this leg cannot be walked: another way altogether, clear of where it ended)
      if (near.state === 'lost') { if (end || ++tries > F.tries) { state = 'lost'; return NO; } bars.push([...legs[k], F.round]); again(); return NO; }
      state = end ? near.state : 'walks'; if (g.to) { last = end ? null : { to: g.to, v: g.v, face: null }; on = 0; return g; } return near.state === 'looks' ? on_(dt) || g : g;
    },
  };
  const again = () => { legs = null; k = 0; last = null; rough.on = false; state = 'looks'; }, on_ = (dt) => (last && (on += dt) < F.on ? last : null);
  return G;
}
