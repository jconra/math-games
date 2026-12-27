// LONG WORK IN PIECES (Mathozoic Island, slice 1): the island takes some seconds to make, and a game makes it while something
// else is on the screen, so the work stops now and then to let a frame through. Every long job here is written once, as a
// function that yields between its pieces (function*), and run one of two ways, with the very same result:
//   drain(steps)                          all at once (the Dino Lab's page, the tests)
//   gently(steps, { ms, frame, onStep })  until `ms` milliseconds of a frame are gone, then on with the next frame. What a step
//                                         yields may be a promise (a file on its way): it is waited for
// Plain JavaScript, no three.js.
export function drain(steps) { let r; do r = steps.next(); while (!r.done); return r.value; }
// (the next frame; where the page is hidden and draws none, a moment)
// (WAITS.while: a page's own call, true while its picture is wanted for something else: all work done in pieces then waits, and looks again a few hundredths of a second later)
export const WAITS = { while: null };
export const nextFrame = () => new Promise((go) => { let done = false; const on = () => { if (done) return; if (WAITS.while?.()) { setTimeout(on, 30); return; } done = true; go(); }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(on, 0)); setTimeout(on, 100); });
export async function gently(steps, { ms = 5, frame = nextFrame, now = () => performance.now(), onStep = null } = {}) {
  let t0 = now(), r;
  for (;;) {
    r = steps.next(); if (r.done) return r.value;
    if (r.value && typeof r.value.then === 'function') { await r.value; t0 = now(); }
    if (onStep) onStep(r.value);
    if (now() - t0 >= ms) { await frame(); t0 = now(); }
  }
}
