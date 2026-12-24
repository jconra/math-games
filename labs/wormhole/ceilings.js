// THE CEILING LAMPS. The kit's own lamp tile has its lamp in the middle of a 2 m square, and in this building most squares have a wall
// at one side or two, whose slant comes 0.7 m out over them: the lamps ran in under it (the game's maker: "The light looks bad
// though, it is disappearing into the wall"). So each square's lamp is set here where the ceiling is flat and free: clear of the
// slants, the ribs, the beams, the machine and what hangs beside it. All the low rooms' lamps are one size, the machine room's another.
//   fit(x, z, room, tall)   the lamp of the square whose middle is x, z: its frame's edges, from that middle [x0, x1, z0, z1]
//   lowLamp, highLamp       how the two are drawn (parts.js: labCeiling, labCeilbig; variant 'light x0 x1 z0 z1', or 'coffer ...')
// The numbers at the top are plain, no three.js. What may not cross a lamp is asked by stands.js (overLamps).
export const SLANT = 0.7, LAMP = { low: [0.94, 0.62], tall: [0.96, 0.96] };
// free: how far a frame keeps from a wall's line, from the square's own edge (a rib's end or a beam is on it), from what is overhead
const FROM_WALL = SLANT + 0.13, FROM_EDGE = 0.23, TALL_EDGE = 0.2;
// (`edge`: another distance from the square's edge, for the hallway, which has no beams)
export function fit(x, z, room, tall = false, edge = tall ? TALL_EDGE : FROM_EDGE) {
  const e = edge, [w, d] = tall ? LAMP.tall : LAMP.low, span = (at, [from, to]) => [at - 1 < from + 0.01 ? -1 + FROM_WALL : -1 + e, at + 1 > to - 0.01 ? 1 - FROM_WALL : 1 - e];
  const X = span(x, room.x), Z = span(z, room.z);
  // (the machine room's middle two rows: the copper bars' and the cable tray's hangers come up along z = 0)
  if (tall && Math.abs(z) < 2) { if (z > 0) Z[0] = Math.max(Z[0], 0.52 - z); else Z[1] = Math.min(Z[1], -0.52 - z); }
  const mid = ([a, b], s) => { const m = (a + b) / 2; if (b - a < s - 1e-6) throw new Error(`no room for a lamp at ${x}, ${z}`); return [m - s / 2, m + s / 2]; };
  return [...mid(X, w), ...mid(Z, d)].map((v) => +v.toFixed(3));
}
// is a square of the machine room's ceiling under the machine's own wide head? (a lamp there would be behind it)
export const underHead = (x, z) => Math.abs(x) < 2 && Math.abs(z) < 2;
export const rectOf = (variant) => (variant || '').split(' ').slice(1).map(Number);
export const VARIANT = /^(light|coffer)( -?[\d.]+){4}$/;

const G = 0.007, TOP = 3, TALL = 7;
const round4 = (x0, x1, z0, z1) => [[-1 + G, 1 - G, -1 + G, z0], [-1 + G, 1 - G, z1, 1 - G], [-1 + G, x0, z0 + G, z1 - G], [x1, 1 - G, z0 + G, z1 - G]];
// a low room's: white panels round a panel of light let into them, in a charcoal rim
export function lowLamp(p, v, { rrect, rectLoop, PI }) {
  const [x0, x1, z0, z1] = rectOf(v), o = { r: 0.01, skip: ['+y'] }, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, e = 0.07, q0 = 0.02;   // (the rim's outer edge is the frame's; the panels go in under it)
  p.slab('dark', -1, 1, TOP + 0.1, TOP + 0.12, -1, 1, { r: 0, skip: ['+y'], cell: 9 });
  for (const q of round4(x0 + q0, x1 - q0, z0 + q0, z1 - q0)) p.slab('white', q[0], q[1], TOP, TOP + 0.06, q[2], q[3], o);
  p.slab('dark', x0 + q0, x1 - q0, TOP + 0.03, TOP + 0.08, z0 + q0, z1 - q0, { r: 0.004, skip: ['+y'] });
  p.sweep('black', rrect(0.06, 0.05, 0.01, 2, 0.03, -0.012), rectLoop(w - 0.12, d - 0.12, 0.05, { z: 0 }), { closed: true }).rotateX(PI / 2).translate(cx, TOP + 0.005, cz);
  p.glowSlab('soft', x0 + e, x1 - e, TOP + 0.012, TOP + 0.03, z0 + e, z1 - e);
  for (const x of [-0.27, 0.27]) for (const z of [-0.2, 0.2]) p.light([cx + x * w, TOP - 0.06, cz + z * d], 1.6, [1, 0.98, 0.95], [0, -1, 0], 8);
}
// the machine room's: grey panels round a deep square recess, with a panel of light at the bottom of it, or none
export function highLamp(p, v) {
  const [x0, x1, z0, z1] = rectOf(v), Y = TALL, o = { r: 0, skip: ['+y'], cell: 1.0, loops: [] }, e = { r: 0, cell: 2, loops: [] }, t = 0.03, g = 0.08;
  p.slab('dark', -1, 1, Y + 0.3, Y + 0.32, -1, 1, { r: 0, skip: ['+y'], cell: 9, loops: [] });
  for (const q of round4(x0, x1, z0, z1)) p.slab('grey2', q[0], q[1], Y, Y + 0.06, q[2], q[3], o);
  for (const [a, b, c, d] of [[x0, x1, z0, z0 + t], [x0, x1, z1 - t, z1], [x0, x0 + t, z0, z1], [x1 - t, x1, z0, z1]]) p.slab('black', a, b, Y + 0.01, Y + 0.26, c, d, e);
  if (v.startsWith('coffer')) { p.slab('grey', x0 + t, x1 - t, Y + 0.22, Y + 0.26, z0 + t, z1 - t, { ...o, cell: 0.7 }); return; }
  p.slab('dark', x0 + t, x1 - t, Y + 0.24, Y + 0.27, z0 + t, z1 - t, { ...e, skip: ['+y'] }); p.glowSlab('soft', x0 + g, x1 - g, Y + 0.2, Y + 0.22, z0 + g, z1 - g);
  p.light([(x0 + x1) / 2, Y - 0.1, (z0 + z1) / 2], 20, [1, 0.98, 0.95], [0, -1, 0], 10);
}
