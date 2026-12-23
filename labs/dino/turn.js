// THE DRAWN TURN (DINO SOUND 4): how far a land animal's drawn body turns toward the heading the run gives it, each frame.
// Plain JavaScript, no page: tests/turn.test.mjs checks it.
//
// WHY. The game's maker, 2026-12-20, on a film of a bitten duck-bill: "Did you notice the duck bill spinning around 100
// times? That's a problem." The run's heading is a plain number that it never brings back into one turn: an animal that has
// turned left all its life carries 278 radians (44 turns) for a heading of 124 degrees. The page eased toward it with
// ((want - yaw + 3 pi) % 2 pi) - pi, which is the short way round only while want - yaw is above -3 pi: JavaScript's % keeps
// the sign, so below that it came out between -3 pi and -pi, and the drawn body went round and round, a fifth of a turn a
// frame, until it had wound down to the run's number. After every skip (every film starts with one) and after the fast
// speeds, every animal whose number had grown since spun so: the duck-bill of that film 38 times in 10 seconds, its heading
// in the run steady the whole time.
//
// WHAT IT DOES.
//   - wrap(x): any angle brought into -pi..pi, for any size of x.
//   - turnStep(yaw, want, dt, runDt, most): the drawn body eases toward the run's heading the short way round (as before:
//     most of the way in a quarter second), but never turns faster than `most` radians a second of the run's time (`runDt`
//     the run's seconds this frame covers: none while paused). A frame covering time enough to turn half round (a skip, a
//     new run, 600x) faces it the run's way at once. It returns the new drawn heading, kept within one turn.
//   - mostTurn(kg, T): the fastest an animal of kg turns, radians a second: the run's own turning rate for it
//     (ecosystem-rt costs.js turnRate, with no long neck to slow it) times TURN_FLEE, the run's quickest (an animal running
//     for its life spins round 2.2 times faster: behaviour.js steer). A smaller one turns faster, as in the run.
import { turnRate } from '../ecosystem-rt/costs.js?v=30';
export const TURN_FLEE = 2.2;    // (behaviour.js steer: the run's quickest turn, fleeing)
export const EASE = 4;           // (a second's share of the way the drawn body closes on the run's heading, as before)
const TAU = Math.PI * 2;
export function wrap(x) { x = (x + Math.PI) % TAU; if (x < 0) x += TAU; return x - Math.PI; }
export function turnStep(yaw, want, dt, runDt, most) {
  const d = wrap(want - yaw), cap = most * Math.max(0, runDt);
  // (a frame that covers time enough to turn half round (a skip, a new run, 600x): it faces the run's way at once, as it is
  // put at the run's place at once)
  if (cap >= Math.PI) return wrap(want);
  let s = d * Math.min(1, dt * EASE);
  if (s > cap) s = cap; else if (s < -cap) s = -cap;
  return wrap(yaw + s);
}
const NO_GENES = new Float32Array(64);
export const mostTurn = (kg, T) => TURN_FLEE * turnRate(Math.max(0.05, kg), NO_GENES, T);
