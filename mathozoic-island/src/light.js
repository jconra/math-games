// THE LIGHT ON THE PEOPLE. The rooms carry their own light painted on them; people take the page's lamps, which outdoors are the island's sun and
// sky. So indoors, once the power has failed, each person is drawn darker and redder by how deep in the dark they are: a share of the battery
// lamps' red, and what of the day comes in at the door. Plain numbers in partOf (tests/light.test.mjs); the rest colours the people by it.
export const DARK = { red: [0.2, 0.075, 0.055], room: 0.55 };
// what share of the light outdoors falls on someone: [r, g, b]. inside: in a room of the lab; door: how far open; d: metres from the door,
// inward; day: how bright the day is (0 to 1); power: the lamps are on
export function partOf({ inside, door = 0, d = 9, day = 1, power = false }) {
  if (!inside || power) return [1, 1, 1];
  const k = Math.min(1, door) * Math.max(0, 1 - Math.max(0, d) / 5) ** 1.5 * DARK.room; return DARK.red.map((r) => Math.min(1, r * (1 - k) + k * (0.25 + 0.75 * day)));
}
// each person's own materials, coloured by their share, eased (`secs`)
export function makeShade(c) {
  const mats = new Map(), now = [1, 1, 1]; c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !mats.has(m)) mats.set(m, { col: m.color.clone(), env: m.userData.baseShine ?? m.envMapIntensity ?? 1 }); });
  let last = '';
  return { now, mats, set(part, { env = 1, dt = 1, secs = 0.35 } = {}) { const k = secs > 0 ? 1 - Math.exp(-dt / secs) : 1; for (let i = 0; i < 3; i++) now[i] += (part[i] - now[i]) * k; const key = now.map((v) => v.toFixed(3)).join() + env.toFixed(2); if (key === last) return; last = key; for (const [m, B] of mats) { m.color.setRGB(B.col.r * now[0], B.col.g * now[1], B.col.b * now[2]); if ('envMapIntensity' in m) m.envMapIntensity = B.env * env; } } };
}
// seen through your own eyes: your body is not drawn, but its shadow is
export function ghost(c, on) { if (c.isGhost === on) return; c.isGhost = on; c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) { m.colorWrite = !on; m.depthWrite = !on; } }); }
