// THE CONTROL ROOM: the low console under the window, the countdown clock over it, a desk with the start control, a bench of
// instruments. Nothing stands in front of the window, nor in the way from the door to it: the chair is drawn up to its desk, the stool in
// the corner. (A room's file: README.md.)

export function furnish({ P, on, N, W, S, E, TABLE, BENCH }) {
  return [
    P('labConsole', 0, 6.42, N, 'window'), P('desk', -1.58, 8.52, W), P('chair', -1.1, 8.58, E, 'desk'), P('breaker', 2, 7, E, 'switches', { off: [0, 1.15, 0] }),
    P('screen', 2, 9, E, 'status', { off: [0, 1.35, 0] }), P('extinguisher', 1.24, 10, S, 'red', { off: [0, 0.85, 0] }), P('chair', -1.36, 9.46, S, 'stool'),
    P('labBench', 1.58, 8.3, E, 'drawers'), on(BENCH, 'labThing', 1.32, 8.78, E, 'scope 8'), on(BENCH, 'labThing', 1.22, 8.3, E, 'tablet -12'), on(BENCH, 'labThing', 1.24, 7.96, E, 'meter 8'), on(BENCH, 'labThing', 1.36, 7.55, E, 'cable'),
    on(TABLE, 'labThing', -1.1, 9.08, W, 'mug 40'), on(TABLE, 'labThing', -1.36, 9.03, W, 'clipboard -8'),
    on(TABLE, 'labStart', -1.4, 8.0, W, 'covered'), P('labClock', 0, 6, N, 'hold'),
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
  // (its two ends: whole under the top, and cut back to the cabinet under that, for whoever sits at it, or for what is pushed in under it: a cot in the game)
  for (const s of [-1, 1]) { p.slab('white2', s * hl - 0.03, s * hl + 0.03, 0, 0.52, 0, 0.405, { r: 0.012 }); p.slab('white2', s * hl - 0.03, s * hl + 0.03, 0.52, 0.712, 0, 0.62, { r: 0.012 }); }
  p.slab('black', -hl, hl, 0.66, 0.7, 0.02, 0.66, { r: 0.008, cell: 0.8 });
  const tilt = -1.05, c = Math.cos(tilt), s = Math.sin(tilt), at = (y, z) => [0.8 + y * c - z * s, 0.32 + y * s + z * c];
  p.box('black', [2 * hl - 0.08, 0.56, 0.05], [0, 0.8, 0.32], [tilt, 0, 0], { r: 0.012, cell: 0.8 });
  for (const [x, r] of [[-0.85, 'status'], [0, 'radar'], [0.85, 'terminal']]) { const [y, z] = at(0.07, 0.027); p.screen(SCREEN_RECT[r], 0.66, 0.33, [x, y, z], [tilt, 0, 0], 1.1); }
  for (let i = 0; i < 18; i++) { if (i % 7 === 3) continue; const [y, z] = at(-0.2, 0.03), g = new THREE.BoxGeometry(0.055, 0.035, 0.012); g.rotateX(tilt); g.translate(-1.13 + i * 0.133, y, z); p.add('glow', g, ['soft', 'green', 'soft', 'amber', 'blue', 'soft', 'red'][(i * 5) % 7]); }
  p.light([0, 1.05, 0.6], 0.5, [0.45, 0.72, 1], [0, 0.4, 0.9], 3);
}
// THE START CONTROL: a low box with striped edges, a big red button in a lit ring on it, a key beside it; over the button a
// clear cover in an orange frame, hinged at its back and standing open. Its middle at x, z = 0, its front toward +z
function start(p, v, { THREE, PI }) {
  const o = { r: 0 }, top = 0.07, bx = -0.045;
  p.slab('black', -0.17, 0.17, 0, top - 0.008, -0.14, 0.14, { r: 0.006 }); p.slab('white2', -0.158, 0.158, top - 0.008, top, -0.128, 0.128, o);
  p.decal('hazard', 0.32, 0.05, [0, 0.033, 0.1405], null, '#c9a032');
  p.cyl('black', 0.09, 0.016, [bx, top + 0.008, 0], null, 18); p.lathe('red', [[0.064, 0], [0.064, 0.026], [0.05, 0.04], [0.001, 0.045]], 18, [bx, top + 0.014, 0]);
  const g = new THREE.RingGeometry(0.068, 0.084, 24); g.rotateX(-PI / 2); g.translate(bx, top + 0.0168, 0); p.add('glow', g, [2.2, 0.62, 0.08]);
  p.cyl('chrome', 0.02, 0.016, [0.105, top + 0.008, 0.045], null, 12); p.box('chrome', [0.007, 0.04, 0.03], [0.105, top + 0.034, 0.045], [0, 0.5, 0], o); p.glowSlab([0.35, 2.2, 0.7], 0.092, 0.118, top, top + 0.005, -0.05, -0.024);
  // (the cover: drawn shut over the button, then swung up on its hinge)
  const from = p.parts.length, w = 0.1, d = 0.1, h = 0.062, t = 0.009;
  for (const s of [-1, 1]) { p.slab('orange', bx + s * w - t / 2, bx + s * w + t / 2, h - t, h, -d, d, o); p.slab('orange', bx + s * w - t / 2, bx + s * w + t / 2, 0, h - t, d - t, d, o); p.slab('orange', bx + s * w - t / 2, bx + s * w + t / 2, 0, t, -d, d - t, o); }
  p.slab('orange', bx - w, bx + w, h - t, h, d - t, d, o); p.slab('orange', bx - w, bx + w, h - t, h, -d, -d + t, o); p.slab('orange', bx - 0.03, bx + 0.03, h * 0.35, h * 0.6, d, d + 0.022, o);
  p.glass(2 * w, 2 * d, [bx, h - t / 2, 0], [-PI / 2, 0, 0]); p.glass(2 * w, h, [bx, h / 2, d - t / 2]); for (const s of [-1, 1]) p.glass(2 * d, h, [bx + s * w, h / 2, 0], [0, s * PI / 2, 0]);
  for (const { geo } of p.parts.slice(from)) { geo.translate(0, 0, d + 0.012); geo.rotateX(-1.0); geo.translate(0, top + 0.012, -d - 0.012); }
  p.cyl('chrome', 0.008, 0.2, [bx, top + 0.011, -d - 0.012], [0, 0, PI / 2], 8);
}
// THE COUNTDOWN CLOCK, up on the slant over the window, tipped down to the room: held at the time on the conference room's screen (words.js)
// in lit strokes, and HOLD, until the test runs. Here its dark case is made; its strokes are lit by charge.js, which runs it. Dark with the power
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', H: 'bcefg', O: 'abcdef', L: 'def', D: 'abcdef' }, UP = [2.757, 0.457], R2 = Math.SQRT1_2;
// every stroke of its face: { at: [x0, x1, y0, y1], place: which of the six figures, seg } or { at, word: true } (HOLD's own) or { at } (the dots between)
export const clockFace = (() => {
  const strokes = [], sign = (x, y, w, h, t, of, more) => { const a = w / 2, b = h / 2, e = t * 0.3, at = { a: [-a + e, a - e, b - t, b], g: [-a + e, a - e, -t / 2, t / 2], d: [-a + e, a - e, -b, -b + t], f: [-a, -a + t, e, b - e], b: [a - t, a, e, b - e], e: [-a, -a + t, -b + e, -e], c: [a - t, a, -b + e, -e] }; for (const k of of) { const [x0, x1, y0, y1] = at[k], side = 'fbec'.includes(k) ? 0 : t; strokes.push({ at: [x + x0 + side, x + x1 - side, y + y0, y + y1], seg: k, ...more }); } };
  let x = -0.535; for (let i = 0; i < 6; i++) { sign(x + 0.05, 0, 0.082, 0.165, 0.018, 'abcdefg', { place: i }); x += 0.11; if (i % 2 && i < 5) { for (const s of [-1, 1]) strokes.push({ at: [x + 0.004, x + 0.026, s * 0.034 - 0.011, s * 0.034 + 0.011] }); x += 0.05; } }
  'HOLD'.split('').forEach((c, i) => sign(0.335 + i * 0.062, 0, 0.044, 0.075, 0.011, STROKES[c], { word: true }));
  return { strokes, lit: (c, seg) => STROKES[c].includes(seg), colours: { clock: [2.3, 0.46, 0.03], word: [1.7, 1.75, 1.85] }, put: (x, y, out = 0.0565) => [x, UP[0] + (y - out) * R2, 6 + UP[1] + (y + out) * R2] };
})();
function clock(p, v, { PI }) {
  const o = { r: 0 }, from = p.parts.length;
  p.slab('black', -0.6, 0.6, -0.135, 0.135, 0, 0.05, { r: 0.008 }); p.slab('rubber', -0.575, 0.575, -0.112, 0.112, 0.05, 0.053, o);
  p.light([0, 0, 0.12], 0.35, [1, 0.5, 0.12], [0, 0, 1], 2.5); const l = p.lights.at(-1);
  for (const { geo } of p.parts.slice(from)) { geo.rotateX(PI / 4); geo.translate(0, ...UP); } l.at = [0, UP[0] - 0.085, UP[1] + 0.085]; l.dir = [0, -R2, R2];
}
export const parts = {
  labStart: { name: 'Start control', variants: ['covered'], foot: [0.4, 0.3, 0.3], sizes: { covered: [-0.17, 0.17, -0.16, 0.14, 0, 0.3] }, build: start },
  labClock: { name: 'Countdown clock', variants: ['hold'], foot: [1.2, 0.3, 0.3], hung: true, build: clock },
  labConsole: { name: 'Low console', variants: ['window'], foot: [2.8, 1, 0.7], sizes: { window: [-1.38, 1.38, 0, 0.66, 0, 0.95] }, build: lowConsole },
};
