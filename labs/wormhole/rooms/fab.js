// THE FABRICATOR LAB: his two Fabricators, each on its stand, and the console along the far wall, the ball going through the
// first and its stand; his LargeFabricator straight ahead of the door; his lab equipment on the long table and along the near
// wall by our cabinets. (A room's file: README.md says what each export is.)
const STAND = 0.62;                                       // how high the machine stands are

export function furnish({ P, on, N, W, S, E, TABLE, BENCH, BOX }) {
  return [
    P('labStand', -11.52, -5.16, N, 'steel'), on(STAND, 'makerFab', -11.52, -5.16, N, 'Fabricator'), P('labStand', -9.35, -5.16, N, 'steel'), on(STAND, 'makerFab', -9.35, -5.16, N, 'Fabricator'), P('makerLab', -7.25, -5.08, N, 'ComputerConsole'), P('makerLarge', -7.66, -0.4, E, 'LargeFabricator'),
    P('labShelf', -13.23, -2.95, W, 'three'), P('crate', -13.2, -5.2, W, 'small'), on(BOX, 'crate', -13.2, -5.2, N, 'small'),
    P('bench', -11.75, 3.0, N, 'packing'), P('table', -8.85, 3.0, N, 'long'), P('chair', -8.6, 2.15, S, 'stool'), P('chair', -11.0, 3.9, S, 'stool'),
    on(TABLE, 'makerLab', -9.5, 3.08, S, 'RobotArm -12'), on(TABLE, 'makerLab', -9.0, 3.05, S, 'Centrifuge'), on(TABLE, 'makerLab', -8.55, 3.0, S, 'PipetteStation 8'), on(TABLE, 'makerLab', -8.15, 3.05, S, 'Microscope 12'),
    P('labBench', -6.42, 3.2, E, 'drawers'), P('screen', -6, 3, E, 'terminal', { off: [0, 1.5, 0] }), P('chair', -7.42, 3.4, W, 'desk'),
    on(BENCH, 'labThing', -6.72, 2.62, E, 'supply 6'), on(BENCH, 'labThing', -6.68, 3.12, E, 'scope -5'), on(BENCH, 'labThing', -6.72, 3.66, E, 'solder'), on(BENCH, 'labThing', -6.86, 4.0, E, 'mug 150'), on(BENCH, 'labThing', -10.6, 3.05, N, 'meter 25'),
    P('makerLab', -7.55, 5.1, S, 'SpecimenTank'), P('makerLab', -8.7, 5.05, S, 'Freezer'), P('cabinet', -9.9, 5.58, S, 'double'), P('cabinet', -11.15, 5.58, S, 'double'), P('crate', -6.62, 5.35, S, 'small'), on(BOX, 'labThing', -6.62, 5.35, S, 'cable 30'),
    P('crate', -12.65, 5.0, S, 'large'), on(1.1, 'crate', -12.6, 5.1, W, 'small'),
  ];
}
export const views = { fab: { label: 'Fabricators', tip: 'The fabricator lab: the two fabricators, the large one and the lab equipment; after the experiment, sliced by the ball.',
  from: (after) => (after ? [[-14.9, 1.6, -3.6], [-11.2, 0.8, -5.0], 46] : [[-12.5, 1.7, 1.5], [-9.3, 0.95, -2.7], 74]) } };

// ── the parts only this room has ──
// a machine stand 1.3 m wide, 0.62 m high: a top 7 cm thick on four square steel legs with feet, rails under it, a low shelf,
// and two drawers. Its middle at z = 0
function stand(p) {
  const L = 0.65, D = 0.38, h = 0.62, leg = 0.09;
  p.slab('grey', -L, L, h - 0.07, h, -D, D, { r: 0.012, cell: 1 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = s * (L - 0.03 - leg / 2), z = t * (D - 0.03 - leg / 2); p.slab('black', x - leg / 2, x + leg / 2, 0.03, h - 0.07, z - leg / 2, z + leg / 2, { r: 0.008, cell: 1 }); p.cyl('gun', 0.055, 0.03, [x, 0.015, z], null, 12); }
  const a = L - 0.03 - leg, b = D - 0.03 - leg;
  for (const s of [-1, 1]) { p.slab('black', -a, a, h - 0.15, h - 0.07, s > 0 ? b + 0.03 : -b - 0.06, s > 0 ? b + 0.06 : -b - 0.03, { r: 0.004, cell: 1 }); p.slab('black', s > 0 ? a + 0.03 : -a - 0.06, s > 0 ? a + 0.06 : -a - 0.03, h - 0.15, h - 0.07, -b, b, { r: 0.004, cell: 1 }); }
  p.slab('gun', -a - 0.02, a + 0.02, 0.13, 0.16, -b - 0.04, b + 0.04, { r: 0.005, cell: 1 });
  p.slab('white', -0.2, a - 0.01, 0.16, h - 0.07, -b, b + 0.01, { r: 0.01, cell: 0.8 });
  // (the drawers stand on a plinth of their own, bolted to the floor: what the stand rests on when the ball has taken its other legs)
  p.slab('black', -0.2, a - 0.01, 0, 0.13, -b, b + 0.01, { r: 0, cell: 1 }); p.slab('rail', -0.24, a - 0.01, 0, 0.012, b + 0.01, b + 0.09, { r: 0, cell: 1 }); for (const x of [-0.16, 0.12, 0.4]) p.cyl('chrome', 0.014, 0.016, [x, 0.02, b + 0.05], null, 6);
  for (const [y0, y1] of [[0.175, 0.32], [0.335, 0.465]]) { p.slab('white2', -0.185, a - 0.025, y0, y1, b + 0.01, b + 0.028, { r: 0.004, cell: 1 }); p.slab('black', 0.07, 0.25, y1 - 0.05, y1 - 0.03, b + 0.028, b + 0.04, { r: 0 }); }
}
export const parts = {
  labStand: { name: 'Machine stand', variants: ['steel'], foot: [1.3, 0.62, 0.76], sizes: { steel: [-0.65, 0.65, -0.38, 0.38, 0, 0.62] }, top: STAND, build: stand },
};
