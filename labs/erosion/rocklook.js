// THE ISLAND'S ROCK (DINO VIEW 4): one rock for the two labs that show the dinosaur island, the Dino Lab (labs/dino/land.js,
// terrain.js, waterland.js) and this one (presets.js, pipeline.js, shaders.js, view.js), so it is the same rock in the same places in both.
//
// The game's maker, 2026-12-22, shown the Erosion Lab's island with its dark rock and with the Dino Lab's pale limestone: "Dang, I
// think both look good. I wonder if somewhere in between might look better? I kind of want to see some variance too, like
// some large scale noise that blends those colors". So the rock is a blend of the two, by a TONE (0 the dark rock, 1 the pale) and
// a VARIANCE: how far a broad noise over the land, hundreds of metres across, takes it to either side of that tone (at 1: half way from the
// dark to the pale, each way). The tone stays the rock's mean, so more variance makes the island neither darker nor paler.
//
//   PALE            the pale limestone's four colours (hard and soft beds, stripes, cap), as DINO VIEW 3 measured them against photographs
//   DARK            what turns each of them into the dark rock (a share of its sRGB red, green, blue): the Erosion Lab's old rock
//   LIGHT           how much each lab's own light brightens rock: the same rock is given a darker colour under a stronger light
//   ROCK            what both labs show unless a dial is moved: { tone, vary }
//   colours(lab)    the pale rock's colours for a lab: { hard, soft, stripe, cap } as sRGB hex
//   rockNoise(seed) -> (x, z, h) => 0..1: the broad noise at a place (metres from the island's middle) and a height. By whole
//                   numbers, so it is the same on every machine; it never repeats. A place's height moves where it is read, so a
//                   tall cliff changes up its face as well as along it
//   paleness(u, tone, vary)  how pale the rock is there: the tone, more or less by the noise u; 0 the dark rock, 1 the pale, up to MOST a
//                   little paler still, so the pale rock has its paler stretches too
//   shade(p)        what to multiply an sRGB colour by, at that paleness: [r, g, b]
//   noiseMap(seed, world)    the noise as a small picture, for a shader: { data (RGBA bytes), size, span (metres across) }; read at
//                   (x + HIGH[0] h, z + HIGH[1] h) / span + 0.5
export const PALE = { hard: '#afaca1', soft: '#8a8880', stripe: '#605e59', cap: '#b6b3a8' };
export const DARK = [0.466, 0.445, 0.44];
export const LIGHT = { dino: 1, erosion: 0.726 };
export const ROCK = { tone: 1, vary: 0.5 };
export const HIGH = [0.55, -0.4];

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function colours(lab) { const o = {}; for (const k in PALE) o[k] = '#' + hex(PALE[k]).map((v) => Math.round(v * LIGHT[lab]).toString(16).padStart(2, '0')).join(''); return o; }

const hash = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return (h ^ (h >>> 16)) >>> 0; };
// (a gradient noise, about -0.7 .. 0.7: smooth, and its slope smooth too, so nothing it drives ever shows an edge)
// (the last directions worked out, by their hash: neighbours ask for the same few, and a piece of ground is made in the middle of a frame)
const WAS = new Float64Array(1024).fill(-1), COS = new Float64Array(1024), SIN = new Float64Array(1024);
function gnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = (t) => t * t * t * (t * (t * 6 - 15) + 10), a = q(u), b = q(v);
  const g = (di, dj) => { const h = hash(i + di, j + dj, s), o = h & 1023; if (WAS[o] !== h) { const t = h / 4294967296 * 6.283185307; WAS[o] = h; COS[o] = Math.cos(t); SIN[o] = Math.sin(t); } return COS[o] * (u - di) + SIN[o] * (v - dj); };
  return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b;
}
// (three sizes, each turned its own way so no line of the squares they are made on shows, the widest pulled about by a fourth)
const SIZES = [[700, 1, 0.4], [320, 0.52, 1.5], [140, 0.2, 2.7]];
export function rockNoise(seed) {
  const s = (seed >>> 0) * 31 + 4001, turn = SIZES.map(([, , a]) => [Math.cos(a), Math.sin(a)]);
  return (x, z, h = 0) => {
    const px = x + HIGH[0] * h, pz = z + HIGH[1] * h, wx = px + 180 * gnoise(px / 700, pz / 700, s + 7), wz = pz + 180 * gnoise(px / 700 + 40, pz / 700, s + 8);
    let v = 0; for (let k = 0; k < 3; k++) { const [L, a] = SIZES[k], [c, n] = turn[k]; v += a * gnoise((c * wx - n * wz) / L, (n * wx + c * wz) / L, s + k); }
    return 0.5 + 0.5 * Math.tanh(v * 2.3);
  };
}
// the same noise read off a lattice EVERY metres apart (its smallest swing is 140 m wide, so it is the same picture), each point worked
// out the first time it is asked for: a piece of ground made in the middle of a frame then costs next to nothing. Within span / 2 of
// the middle; past that the edge's
const EVERY = 16;
export function rockField(seed, span = 8192) {
  const f = rockNoise(seed), n = Math.round(span / EVERY) + 1, half = (n - 1) / 2, T = new Float32Array(n * n).fill(-1);
  const at = (i, j) => { const o = j * n + i; return T[o] >= 0 ? T[o] : (T[o] = f((i - half) * EVERY, (j - half) * EVERY)); };
  return (x, z, h = 0) => {
    const a = Math.max(0, Math.min(n - 1.001, (x + HIGH[0] * h) / EVERY + half)), b = Math.max(0, Math.min(n - 1.001, (z + HIGH[1] * h) / EVERY + half)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
export const MOST = 1.25;
export const paleness = (u, tone, vary) => Math.max(0, Math.min(MOST, tone + (u - 0.5) * vary));
export const shade = (p) => DARK.map((d) => d + (1 - d) * p);
// (the same two for a shader: K the tone and the variance; a colour in sRGB is multiplied by it)
export const SHADE_GLSL = `vec3 rockShade(float u, vec2 K) { return mix(vec3(${DARK.join(', ')}), vec3(1.0), clamp(K.x + (u - 0.5) * K.y, 0.0, ${MOST})); }\n`;
export function noiseMap(seed, world, size = 256) {
  const span = world * 1.6, f = rockNoise(seed), data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const v = Math.round(255 * f(((i + 0.5) / size - 0.5) * span, ((j + 0.5) / size - 0.5) * span)), o = (j * size + i) * 4; data[o] = data[o + 1] = data[o + 2] = v; data[o + 3] = 255; }
  return { data, size, span };
}
