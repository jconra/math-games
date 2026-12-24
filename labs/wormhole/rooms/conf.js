// THE CONFERENCE ROOM: the long table, the big wall screen, a bench, lockers. (A room's file: README.md.)

export function furnish({ P, on, N, W, S, E, TABLE, BENCH }) {
  return [
    // (the long table runs from near the door to the big screen, so the ball's edge goes straight across it, about a metre
    // in, and through the first chair on either side)
    ...[-12.7, -14.7, -16.7].flatMap((z) => [P('table', -0.45, z, 1, 'long'), P('table', 0.45, z, 1, 'long')]),
    ...[-12.4, -13.95, -15.5, -17.0].flatMap((z, i) => [P('chair', -1.3 - (i % 2) * 0.08, z, W, 'desk'), P('chair', 1.3 + ((i + 1) % 2) * 0.07, z - 0.04, E, 'desk')]),
    on(TABLE, 'labThing', -0.62, -12.7, W, 'tablet 6'), on(TABLE, 'labThing', -0.5, -12.25, W, 'mug 200'), on(TABLE, 'labThing', 0.62, -12.45, E, 'clipboard 12'), on(TABLE, 'labThing', 0.6, -12.05, E, 'mug 30'),
    on(TABLE, 'labThing', -0.62, -13.95, W, 'clipboard -7'), on(TABLE, 'labThing', 0.62, -14.05, E, 'tablet -10'), on(TABLE, 'labThing', 0.5, -13.6, E, 'mug 100'), on(TABLE, 'labThing', -0.6, -15.5, W, 'tablet'), on(TABLE, 'labThing', 0.6, -15.6, E, 'clipboard 5'), on(TABLE, 'labThing', -0.55, -16.6, W, 'mug 310'), on(TABLE, 'labThing', 0.0, -13.2, N, 'tubes 24'),
    P('labScreen', 0, -19.78, N, 'wall'), P('planter', -5.0, -19.1, N, 'tall'), P('planter', 5.0, -19.1, N, 'tall'),
    P('labBench', -5.58, -15.9, W, 'drawers'), on(BENCH, 'labThing', -5.26, -15.4, W, 'microscope 10'), on(BENCH, 'labThing', -5.26, -15.95, W, 'tubes -8'), on(BENCH, 'labThing', -5.2, -16.45, W, 'clipboard 8'),
    P('cabinet', 5.58, -14.4, E, 'double'), P('cabinet', 5.58, -15.65, E, 'double'),
    P('dispenser', 3.4, -10.42, S, 'drinks'), P('cabinet', 4.75, -10.42, S, 'double'), P('chair', -3.15, -10.75, S, 'bench'), P('planter', -4.9, -10.75, S, 'long'), P('screen', -6, -13, W, 'status', { off: [0, 1.35, 0] }),
  ];
}
// (no ribs behind the big screen)
export const shell = { bare: { 0: [[-2.3, 2.3]] } };
export const views = { table: { label: 'Table', tip: 'What came through of the conference room: the end of its long table and two chairs.', from: () => [[-3.2, 1.7, -16.4], [0.1, 1.0, -11.6], 50] } };

// ── the parts only this room has ──
// a wall screen 4.2 m wide: the experiment's page in the middle, two readouts either side. Its back at z = 0 (on the panels)
function bigScreen(p, v, { SCREEN_RECT }) {
  p.slab('black', -2.16, 2.16, 0.92, 2.36, 0, 0.12, { r: 0.02, cell: 0.8 }); p.slab('white2', -2.22, 2.22, 0.86, 0.92, 0, 0.16, { r: 0.012, cell: 0.8 });
  p.screen(SCREEN_RECT.radar, 2.0, 1.32, [0, 1.64, 0.1215], null, 1.25);
  for (const s of [-1, 1]) { p.screen(SCREEN_RECT.status, 1.0, 0.63, [s * 1.56, 1.985, 0.1215], null, 1.15); p.screen(SCREEN_RECT[s < 0 ? 'terminal' : 'math'], 1.0, 0.63, [s * 1.56, 1.295, 0.1215], null, 1.15); }
  for (const x of [-1.4, 0, 1.4]) p.light([x, 1.6, 0.5], 1.0, [0.4, 0.68, 1], [0, 0, 1], 5);
}
export const parts = {
  labScreen: { name: 'Big wall screen', variants: ['wall'], foot: [4.4, 1.5, 0.2], sizes: { wall: [-2.22, 2.22, 0, 0.16, 0.86, 2.36] }, hung: true, build: bigScreen },
};
