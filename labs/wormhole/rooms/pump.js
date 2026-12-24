// THE PUMP ROOM: three pump pairs along the inner wall, shelving, lockers and cases. (A room's file: README.md.)

export function furnish({ P, N, W, S, E }) {
  return [
    P('labPump', -5.4, 6.95, N, 'pair'), P('labPump', -9.0, 6.95, N, 'pair'), P('labPump', -12.2, 6.95, N, 'pair'), P('jbox', -14, 9, W, 'plain', { off: [0, 1.2, 0] }), P('breaker', -3, 10, S, 'switches', { off: [0, 1.15, 0] }), P('crate', -2.9, 7.0, E, 'small'),
    P('labShelf', -11.4, 9.23, S, 'three'), P('cabinet', -5.2, 9.58, S, 'double'), P('crate', -6.5, 9.25, S, 'cart'), P('crate', -4.1, 9.2, S, 'small'),
  ];
}
export const shell = { floor: () => 'tread' };

// ── the parts only this room has ──
// two pumps on a skid, a pipe up from each into a header along the wall. Its back at z = 0
function pump(p, v, { circle, line, PI }) {
  p.slab('gun', -1.1, 1.1, 0, 0.12, 0.05, 1.15, { r: 0.012, cell: 0.8 }); p.slab('yellow', -1.1, 1.1, 0.03, 0.09, 1.15, 1.156, { r: 0.002, cell: 1 });
  for (const x of [-0.55, 0.55]) {
    p.cyl('orange', 0.24, 0.62, [x, 0.42, 0.72], [PI / 2, 0, 0], 24); p.cyl('black', 0.26, 0.06, [x, 0.42, 0.46], [PI / 2, 0, 0], 24); p.cyl('black', 0.2, 0.07, [x, 0.42, 1.05], [PI / 2, 0, 0], 20);
    p.slab('black', x - 0.2, x + 0.2, 0.12, 0.24, 0.5, 0.95, { r: 0.01 }); p.lathe('grey', [[0.001, 0.12], [0.3, 0.12], [0.3, 0.5], [0.2, 0.62], [0.11, 0.66], [0.11, 0.8], [0.001, 0.8]], 24, [x, 0, 0.32]);
    p.sweep('white2', circle(0.085, 16), line([x, 0.78, 0.32], [x, 2.25, 0.32], [0, 0, 1], 0.5)); p.cyl('black', 0.12, 0.05, [x, 0.86, 0.32], null, 18); p.cyl('black', 0.12, 0.05, [x, 1.9, 0.32], null, 18);
    p.cyl('dark', 0.07, 0.05, [x, 1.4, 0.42], [PI / 2, 0, 0], 16); p.cyl('white2', 0.055, 0.052, [x, 1.4, 0.424], [PI / 2, 0, 0], 16);
  }
  p.sweep('white2', circle(0.14, 18), line([-1.4, 2.32, 0.32], [1.4, 2.32, 0.32], [0, 1, 0], 0.6), { caps: true });
  for (const x of [-1.2, 0, 1.2]) p.slab('black', x - 0.03, x + 0.03, 2.14, 2.5, 0.0, 0.48, { r: 0.008 });
}
export const parts = {
  labPump: { name: 'Pumps', variants: ['pair'], foot: [2.8, 2.5, 1.2], sizes: { pair: [-1.4, 1.4, 0, 1.16, 0, 2.5] }, build: pump },
};
