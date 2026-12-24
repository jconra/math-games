// THE CONTROL ROOM: the low console under the window, a desk, a bench of instruments. (A room's file: README.md.)

export function furnish({ P, on, N, W, S, E, TABLE, BENCH }) {
  return [
    P('labConsole', 0, 6.42, N, 'window'), P('desk', -1.58, 8.52, W), P('chair', -0.62, 8.57, E, 'desk'), P('breaker', 2, 7, E, 'switches', { off: [0, 1.15, 0] }),
    P('screen', 2, 9, E, 'status', { off: [0, 1.35, 0] }), P('extinguisher', 1.5, 10, S, 'red', { off: [0, 0.85, 0.02] }), P('chair', 0.66, 7.85, E, 'stool'),
    P('labBench', 1.58, 8.3, E, 'drawers'), on(BENCH, 'labThing', 1.32, 8.78, E, 'scope 8'), on(BENCH, 'labThing', 1.22, 8.3, E, 'tablet -12'), on(BENCH, 'labThing', 1.24, 7.96, E, 'meter 8'), on(BENCH, 'labThing', 1.36, 7.55, E, 'cable'),
    on(TABLE, 'labThing', -1.2, 9.04, W, 'mug 40'), on(TABLE, 'labThing', -1.3, 8.05, W, 'clipboard -10'),
  ];
}
export const shell = { mix: ['plain', 'dark', 'plain'] };
export const views = {
  control: { label: 'Window', tip: 'In the control room, at the window onto the machine.', from: () => [[0.6, 1.65, 8.0], [0, 2.6, 0], 66] },
  door: { label: 'Door', tip: 'In the control room, looking out of its open door.', from: () => [[-0.35, 1.65, 8.0], [0.1, 1.5, 14], 66] },
};

// ── the parts only this room has ──
// a low console under a window: a cabinet, a sloped top of screens and buttons that stays under the glass. Its back at z = 0
function lowConsole(p, v, { THREE, SCREEN_RECT }) {
  const hl = 1.35;
  p.slab('white', -hl, hl, 0.1, 0.66, 0.02, 0.4, { r: 0.012, cell: 0.7 }); p.slab('black', -hl + 0.03, hl - 0.03, 0, 0.1, 0.04, 0.36, { r: 0.01, cell: 1 });
  for (const s of [-1, 1]) p.slab('white2', s * hl - 0.03, s * hl + 0.03, 0, 0.712, 0, 0.62, { r: 0.012 });
  p.slab('black', -hl, hl, 0.66, 0.7, 0.02, 0.66, { r: 0.008, cell: 0.8 });
  const tilt = -1.05, c = Math.cos(tilt), s = Math.sin(tilt), at = (y, z) => [0.8 + y * c - z * s, 0.32 + y * s + z * c];
  p.box('black', [2 * hl - 0.08, 0.56, 0.05], [0, 0.8, 0.32], [tilt, 0, 0], { r: 0.012, cell: 0.8 });
  for (const [x, r] of [[-0.85, 'status'], [0, 'radar'], [0.85, 'terminal']]) { const [y, z] = at(0.07, 0.027); p.screen(SCREEN_RECT[r], 0.66, 0.33, [x, y, z], [tilt, 0, 0], 1.1); }
  for (let i = 0; i < 18; i++) { if (i % 7 === 3) continue; const [y, z] = at(-0.2, 0.03), g = new THREE.BoxGeometry(0.055, 0.035, 0.012); g.rotateX(tilt); g.translate(-1.13 + i * 0.133, y, z); p.add('glow', g, ['soft', 'green', 'soft', 'amber', 'blue', 'soft', 'red'][(i * 5) % 7]); }
  p.light([0, 1.05, 0.6], 0.5, [0.45, 0.72, 1], [0, 0.4, 0.9], 3);
}
export const parts = {
  labConsole: { name: 'Low console', variants: ['window'], foot: [2.8, 1, 0.7], sizes: { window: [-1.38, 1.38, 0, 0.66, 0, 0.95] }, build: lowConsole },
};
