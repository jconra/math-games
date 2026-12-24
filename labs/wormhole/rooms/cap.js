// THE CAPACITOR ROOM: two rows of capacitors, a bench, and the machine's copper bars going through the wall. (A room's file:
// README.md.)

export function furnish({ P, on, N, W, S, E, BENCH, BOX }) {
  return [
    ...[-4.4, -3.2, -2.0, -0.8, 0.4, 1.6, 2.8, 4.0].map((z) => P('labCap', 6.39, z + 0.2, W, 'bank')),
    ...[-4.9, -3.7, -2.5, 2.5, 3.7, 4.9].map((z) => P('labCap', 12.45, z, E, 'bank')),
    P('breaker', 9, -6, N, 'switches', { off: [0, 1.15, 0] }), P('jbox', 11, -6, N, 'plain', { off: [0.3, 1.2, 0] }), P('extinguisher', 9.4, 6, S, 'red', { off: [0, 0.85, 0] }), P('labSign', 10.6, 6, S, 'HIGH VOLTAGE', { off: [0, 1.95, 0.02] }), P('labGland', 6.22, 0, W, 'three'),
    P('cabinet', 8.2, 5.58, S, 'double'), P('crate', 10.6, 5.2, S, 'cart'), P('crate', 8.0, -5.2, N, 'small'), on(BOX, 'crate', 8.0, -5.2, W, 'small'), P('labBench', 10.2, -5.58, N, 'drawers'), on(BENCH, 'labThing', 9.75, -5.3, N, 'supply'), on(BENCH, 'labThing', 10.3, -5.26, N, 'meter -30'), on(BENCH, 'labThing', 10.75, -5.22, N, 'clipboard 14'),
  ];
}
// (no ribs where the machine's copper bars go through the wall)
export const shell = { bare: { 1: [[-0.7, 0.7]] } };

// ── the parts only this room has ──
// one capacitor of the bank: a tall can on a plinth, two ceramic posts with copper rings on it, a copper bar joining it to
// the next (1.2 m apart), a charge light and a gauge strip on its front. Its back at z = 0
function capacitor(p, v, { COPPER, CERAMIC }) {
  p.slab('black', -0.52, 0.52, 0, 0.16, 0.02, 0.98, { r: 0.012 });
  p.slab('white', -0.48, 0.48, 0.16, 1.62, 0.06, 0.94, { r: 0.03, seg: 2, cell: 0.6 });
  // (two straps round it, each four thin bars: one box through the middle would show as a shelf where the ball cuts it)
  for (const y of [0.42, 1.36]) { for (const s of [-1, 1]) p.slab('black', s > 0 ? 0.475 : -0.5, s > 0 ? 0.5 : -0.475, y - 0.035, y + 0.035, 0.04, 0.96, { r: 0.006, cell: 1 }); for (const [a, b] of [[0.04, 0.065], [0.935, 0.96]]) p.slab('black', -0.475, 0.475, y - 0.035, y + 0.035, a, b, { r: 0.006, cell: 1 }); }
  p.slab('dark', -0.2, 0.2, 0.55, 1.24, 0.94, 0.96, { r: 0.006 });
  for (let i = 0; i < 7; i++) p.glowSlab(i < 6 ? 'blue' : 'soft', -0.13, 0.13, 0.61 + i * 0.09, 0.66 + i * 0.09, 0.96, 0.966);
  p.slab('yellow', -0.48, 0.48, 0.2, 0.3, 0.94, 0.946, { r: 0.002, cell: 1 });
  p.slab('gun', -0.42, 0.42, 1.62, 1.7, 0.12, 0.88, { r: 0.012 });
  for (const x of [-0.2, 0.2]) for (const z of [0.3, 0.7]) { p.cyl(COPPER, 0.15, 1.16, [x, 0.84, z], null, 18); p.cyl('black', 0.16, 0.08, [x, 0.27, z], null, 18); p.cyl('black', 0.16, 0.08, [x, 1.42, z], null, 18); }   // (wound inside: seen only where the ball cuts one open)
  for (const z of [0.3, 0.7]) {
    p.lathe(CERAMIC, [[0.001, 1.7], [0.1, 1.7], [0.1, 1.73], [0.06, 1.75], [0.1, 1.79], [0.06, 1.82], [0.1, 1.86], [0.06, 1.89], [0.09, 1.93], [0.05, 1.97], [0.05, 2.0], [0.001, 2.0]], 18, [0, 0, z]);
    p.cyl(COPPER, 0.07, 0.05, [0, 2.02, z], null, 18);
    p.slab(COPPER, -0.6, 0.6, 2.045, 2.075, z - 0.045, z + 0.045, { r: 0.004, cell: 1 });
  }
  p.light([0, 0.95, 1.15], 0.35, [0.35, 0.65, 1], [0, 0, 1], 3);
}
// the capacitor room's end of the machine's power: three copper bars up from the bank's own and through the wall behind it.
// Its back at z = 0 (the panel's face), the bank's bars at z = 0.47 and 2.06 m up
function gland(p, v, { COPPER, CERAMIC, PI }) {
  p.slab('black', -0.62, 0.62, 2.28, 2.5, 0, 0.12, { r: 0.02 }); p.slab('yellow', -0.58, 0.58, 2.3, 2.33, 0.12, 0.126, { r: 0.002 });
  for (const x of [-0.24, 0, 0.24]) { p.slab(COPPER, x - 0.03, x + 0.03, 2.07, 2.43, 0.42, 0.52, { r: 0.008 }); p.slab(COPPER, x - 0.03, x + 0.03, 2.35, 2.43, 0.1, 0.52, { r: 0.008 }); p.cyl(CERAMIC, 0.07, 0.1, [x, 2.39, 0.15], [PI / 2, 0, 0], 14); }
}
export const parts = {
  labCap: { name: 'Capacitor', variants: ['bank'], foot: [1.2, 2.1, 1], sizes: { bank: [-0.6, 0.6, 0.02, 0.98, 0, 2.08] }, build: capacitor },
  labGland: { name: 'Copper bars through the wall', variants: ['three'], foot: [1.3, 2.4, 0.6], hung: true, build: gland },
};
