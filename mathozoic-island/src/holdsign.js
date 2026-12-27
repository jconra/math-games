// A PRESS ON A SIGN THAT SAYS "HOLD" (gather.js, the game without its questions; mouse or finger): is it the work, or the start of a look round? The sign stands in the middle of the picture, just where a hand
// goes to turn the view, and whoever turned it from there walked up to the tree instead and began to chop. So the work begins a moment after the press; and a press that goes off to a side in its first half
// second lets go of it again and turns the view from there on. Plain numbers, no page (tests/holdsign.test.mjs).
//   const H = makeHold({ use, drags })      use(): begin it;  drags(e): this pointer turns the view from here on (shared/input.js)
//   H.down(e, begun)  pressed (begun: something is going on already, it is the ring that is held)      H.move(e)      H.up(e, off)  let go (off: taken away, not let go)      H.step(dt)  each frame
//   H.on              it is held down
export const HOLD = { wait: 0.12, until: 0.5, mouse: 10, touch: 22 };          // seconds, and points on the screen

export function makeHold({ use, drags, R = HOLD }) {
  let P = null; const begin = () => { if (P && !P.begun) { P.begun = true; use(); } };
  return {
    get on() { return !!P; }, get id() { return P ? P.id : null; },
    down(e, begun = false) { P = { id: e.pointerId, x: e.clientX, y: e.clientY, far: e.pointerType === 'touch' ? R.touch : R.mouse, t: 0, begun }; },
    move(e) { if (!P || e.pointerId !== P.id || P.t >= R.until || Math.hypot(e.clientX - P.x, e.clientY - P.y) <= P.far) return false; P = null; drags(e); return true; },
    // (a short tap: what it stands for is begun all the same)
    up(e, off = false) { if (!P || e.pointerId !== P.id) return; if (!off) begin(); P = null; },
    step(dt) { if (!P) return; P.t += dt; if (P.t >= R.wait) begin(); },
  };
}
