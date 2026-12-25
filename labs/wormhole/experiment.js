// THE EXPERIMENT, as steps a game runs: the walk's own (plan.js FLASH: up, held white while the world is changed under it, and
// gone), started when the game chooses. Plain numbers, no three.js.
//   const E = makeExperiment({ swap })    swap(): the one moment, called once, on a frame that is wholly white
//   E.start()                             the flash begins to rise (does nothing if it has begun)
//   E.step(dt)                            each frame, before drawing -> how white the picture is, 0 to 1
//   E.white, E.stage                      'before', 'flash' (rising), 'swap' (the white frames), 'fading', 'after'; E.since: seconds since the change
//   E.reset(after)                        back to before it, or put straight to after it, with no flash
// However slow a frame is, the change never shows: the frame it happens on is the moment itself, and the slow frame that follows
// (a world is being changed) counts as no more than SLOW, so the white is not skipped.
import { FLASH, whiteAt } from './plan.js?v=4';

export const SLOW = 0.05;
export function makeExperiment({ swap = () => {} } = {}) {
  let d = null;                                            // (seconds from the moment itself; null: not begun)
  const E = {
    white: 0, stage: 'before', get since() { return d == null ? 0 : Math.max(0, d); }, get done() { return E.stage === 'after'; },
    start() { if (E.stage !== 'before') return false; d = -FLASH.up; E.stage = 'flash'; return true; },
    step(dt) {
      if (E.stage === 'before' || E.stage === 'after') { E.white = 0; if (E.stage === 'after') d += dt; return 0; }
      if (E.stage === 'flash') { d += dt; if (d >= 0) { d = 0; E.stage = 'swap'; E.white = 1; swap(); return 1; } }
      else { d += Math.min(dt, SLOW); if (d >= FLASH.hold) E.stage = 'fading'; if (d >= FLASH.hold + FLASH.down) E.stage = 'after'; }
      return (E.white = whiteAt(d));
    },
    reset(after = false) { d = after ? 1e3 : null; E.white = 0; E.stage = after ? 'after' : 'before'; },
  };
  return E;
}
