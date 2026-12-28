// THE LIGHT ON THE PEOPLE. Outdoors they take the page's lamps, the island's sun and sky; in the lab's rooms the light is the lab's own, worked out in
// its own materials, and the people are given the same (labs/wormhole/onpeople.js): the red battery lamps, the day at the open door, the machine
// as it charges, each on the side it comes from. Here: how much of the page's light still reaches someone, by where they stand (partOf, plain
// numbers, tests/rules.test.mjs), eased as they walk; and how they are dissolved when the view comes too close behind them.
// from: a little outside the door; deep: so many metres in, where none does; through: what the doorway itself lets by; roof: the same under the
// roof of a room the experiment cut open, by how far in from the cut (all of it at the edge, a fifth at 1.1 m, none at 5)
export const DARK = { from: -0.9, deep: 2.4, through: 0.6, roof: [1.1, 5], under: 0.2 };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// inside: in a room of the lab; cut: metres in from where it was cut; door: how far open; d: metres in from the door (less than 0: not in there); power: the lamps are on (lamps: what is left of them as the machine charges)
// -> { share: of the page's light, dark: how much they are in the dark room's own light instead }
export function partOf({ inside, cut = 9, door = 0, d = -9, power = false, lamps = 1 }) {
  if (power) return { share: lamps, dark: 0 }; if (!inside) return { share: 1, dark: 0 };
  const roof = ss(0, DARK.roof[0], cut), hall = (1 - (1 - DARK.under) * roof) * (1 - ss(...DARK.roof, cut));
  const at = Math.min(hall, DARK.through * Math.min(1, door)); return { share: d <= 0 ? hall + (at - hall) * ss(DARK.from, 0, d) : at * (1 - ss(0, DARK.deep, d)), dark: Math.max(roof, ss(DARK.from, 0.3, d)) };
}
// each person's own materials, given the lab's light (lit: the lab's own, lab.lit) and told their share of the page's, eased (`secs`)
// (once for each: someone made at the slides' table has theirs already, table.js)
export function makeShade(c, lit = () => {}) {
  if (c.shade) return c.shade;
  const mats = new Map(), L = { share: { value: 1 }, dark: { value: 0 }, gone: { value: 0 } }; c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !mats.has(m)) { mats.set(m, m.userData.baseShine ?? m.envMapIntensity ?? 1); if (m.isMeshStandardMaterial) lit(m, L); } }); c.labLight = L;
  let last = null;
  return c.shade = { L, mats, set(part, { env = 1, dt = 1, secs = 0.35 } = {}) { const k = secs > 0 ? 1 - Math.exp(-dt / secs) : 1; L.share.value += (part.share - L.share.value) * k; L.dark.value += (part.dark - L.dark.value) * k; if (env === last) return; last = env; for (const [m, B] of mats) if ('envMapIntensity' in m) m.envMapIntensity = B * env; } };
}
// how much of someone is drawn, 0 to 1 (the view coming close behind you, or your own eyes): dissolved, never gone between two pictures. Not
// drawn at all their shadow still is
// how much of somebody is drawn who stands right before the lens (eye: the camera, p: their feet): nothing nearer than LENS[0] metres from the middle of them, all of them from LENS[1]. By the river your partner's jacket filled the picture
export const LENS = [0.45, 0.85];
export function pastLens(eye, p) { const up = Math.max(0, p.y - eye.y, eye.y - p.y - 1.8), d = Math.hypot(eye.x - p.x, eye.z - p.z, up); return Math.max(0, Math.min(1, (d - LENS[0]) / (LENS[1] - LENS[0]))); }
export function ghost(c, body) { const gone = 1 - body; if (c.labLight) c.labLight.gone.value = gone; const on = gone >= 1; if (c.isGhost === on) return; c.isGhost = on; c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.colorWrite = !on; m.depthWrite = !on; } }); }
