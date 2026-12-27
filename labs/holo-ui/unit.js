// HOW LARGE A POINT IS. Every sign, page, bar and card of light is measured in points. In a window of 1280 by 720, and in anything smaller, a point is one pixel. In a larger one it is more
// than one, so that what is written grows with the picture; but slower than the picture does, so that a large screen is the clearer one and shows more of the world.
//   [W, H] = sized(innerWidth, innerHeight)     how many points the window is (and from then on UNIT.k: pixels a point)
//   spotOf(event, canvas), spotAt(x, y, canvas) -> [x, y]     where a pointer is over the picture, in points from its top left
//   onSized(f): told when a point's size has changed (holo.js: its drawings are made finer then)
export const UNIT = { k: 1, wide: 1280, high: 720, grows: 0.7 };
const told = new Set();
export const unitFor = (w, h) => Math.max(1, Math.min(w / UNIT.wide, h / UNIT.high)) ** UNIT.grows;
export function sized(w, h) { const k = unitFor(w, h); if (k !== UNIT.k) { UNIT.k = k; for (const f of told) f(k); } return [w / k, h / k]; }
export const onSized = (f) => { told.add(f); return () => told.delete(f); };
export function spotAt(x, y, canvas) { const b = canvas.getBoundingClientRect(); return [(x - b.left) / UNIT.k, (y - b.top) / UNIT.k]; }
export const spotOf = (e, canvas) => spotAt(e.clientX, e.clientY, canvas);
