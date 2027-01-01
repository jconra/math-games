// THE FIRE'S SUMS, with no three.js in them (shared/fire/fire.js draws them; the tests read them here): its states as a
// "life" number, what each life looks like (heat, flames, char, ash), the ready-made sizes and how the logs are laid.
//   life 0 laid cold .. 1 burning (catching on the way) .. 2 embers (dying on the way) .. 3 gone out
export const FIRE_STATES = ['cold', 'catching', 'burning', 'dying', 'embers'];
export const LIFE = { cold: 0, catching: 1, burning: 1, dying: 2, embers: 2 };

// THE SIZES: a few ready-made fires. Settings any fire can take: a furnace mouth or a smelter would be a 'heap' with few
// flames and a high `hot` (none of those props built here).
export const FIRE_SIZES = {
  camp: { label: 'Small campfire', tip: 'A camp\'s cooking fire in a ring of stones: four split logs leaning in to a point, a little under a metre across.', s: { width: 0.9, logs: 4, lay: 'tent', lean: 38, sides: 7, hot: 1, flames: 1, sparks: 1 } },
  star: { label: 'Cowboy star fire', tip: 'Five logs lying flat on the ground with their ends pushed together in the middle, pushed in further as they burn: the trail\'s way to make a few logs last the night.', s: { width: 1.4, logs: 5, lay: 'star', lean: 0, sides: 6, hot: 0.9, flames: 0.7, sparks: 0.8 } },
  hearth: { label: 'Hearth fire', tip: 'Logs laid across a fireplace\'s andirons: two side by side and one across them, about 60 centimetres across.', s: { width: 0.6, logs: 3, lay: 'across', lean: 0, sides: 6, hot: 1, flames: 0.9, sparks: 0.6 } },
  big: { label: 'Big fire', tip: 'A bonfire: seven heavy logs leaning in, nearly two metres across, more flames and sparks.', s: { width: 1.8, logs: 7, lay: 'tent', lean: 46, sides: 7, hot: 1.25, flames: 1.4, sparks: 1.6 } },
  cabin: { label: 'Log-cabin lay', tip: 'Logs crossed in pairs, each pair on the last, square like a cabin\'s corner: burns evenly, a good bed of coals.', s: { width: 0.9, logs: 6, lay: 'cabin', lean: 0, sides: 4, hot: 1, flames: 0.9, sparks: 1 } },
  coals: { label: 'Bed of coals', tip: 'Short pieces in a low pile, hardly a flame: what a furnace mouth or a smelter\'s hearth would hold.', s: { width: 0.8, logs: 9, lay: 'heap', lean: 0, sides: 5, hot: 1.4, flames: 0.25, sparks: 0.5 } },
};
// (blaze: 1 the few small flames; 2 to 3 a fire with a body of flame, that many times as many and as tall)
export const FIRE_DEFAULTS = { blaze: 1, width: 0.9, logs: 4, lay: 'tent', lean: 38, sides: 7, hot: 1, flames: 1, sparks: 1, seed: 0, quality: 'normal' };

// THE SUMS from a life number (the same in the shaders, LEVELS_GLSL): how much heat in the cracks, how big the flames,
// how much of the wood has charred, how much ash lies over it
export const EMBER = 0.42;   // the embers' heat, against the burning fire's 1
export function fireLevels(L, out = {}) {
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  out.life = L;
  out.heat = L < 1 ? ss(0.05, 1, L) : L < 2 ? 1 + (EMBER - 1) * ss(1, 2, L) : EMBER * (1 - ss(2, 3, L));
  out.flames = L < 1 ? ss(0.03, 0.45, L) * (1 + 0.45 * Math.sin(Math.min(1, L) * Math.PI)) : 1 - ss(1, 1.65, L);
  out.char = Math.min(1, Math.max(0, L * 1.4));
  out.ash = ss(1.15, 2, L);
  return out;
}
export function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ── THE LOGS LAID: [{ a, b, r }] for each lay (a the outer end, b the end toward the heart), and where the heart is ──
export function layLogs(S, rnd) {
  const W = S.width, n = Math.max(1, Math.round(S.logs)), out = [], jit = (k) => (rnd() - 0.5) * k;
  const r0 = Math.max(0.025, W * 0.085) * (S.thick || 1);
  let heart = [0, 0, 0];
  if (S.lay === 'star') {
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 + jit(0.35)) / n * Math.PI * 2, r = r0 * (0.9 + rnd() * 0.25), inR = W * 0.05 + rnd() * W * 0.04;
      out.push({ a: [Math.cos(a) * W * 0.5, r, Math.sin(a) * W * 0.5], b: [Math.cos(a) * inR, r * (1 + rnd() * 0.6), Math.sin(a) * inR], r });
    }
    heart = [0, r0 * 1.3, 0];
  } else if (S.lay === 'cabin') {
    const layers = Math.max(1, Math.ceil(n / 2)), half = W * 0.36;
    let y = r0; let k = 0;
    for (let l = 0; l < layers; l++) {
      const along = l % 2 === 0, r = r0 * (0.95 - l * 0.06);
      for (const s of [-1, 1]) {
        if (k++ >= n) break;
        const off = s * half * (1 - l * 0.08), len = W * 0.42 * (1 - l * 0.05);
        out.push(along ? { a: [-len, y, off + jit(0.02)], b: [len, y, off + jit(0.02)], r } : { a: [off + jit(0.02), y, -len], b: [off + jit(0.02), y, len], r });
      }
      y += r * 1.8;
    }
    heart = [0, r0 * 0.9, 0];
  } else if (S.lay === 'across') {
    // two side by side across the fire (as on andirons), the rest laid slantwise over them
    const len = W * 0.5;
    for (let i = 0; i < n; i++) {
      const r = r0 * (1.05 - i * 0.08) * (0.95 + rnd() * 0.1);
      if (i < 2) { const z = (i ? -1 : 1) * W * 0.17; out.push({ a: [-len, r + W * 0.02, z + jit(0.03)], b: [len, r + W * 0.02, z + jit(0.03)], r }); }
      else { const t = 0.5 + i * 0.2, y = r0 * 2.6 + (i - 2) * r0 * 1.7; out.push({ a: [-len * 0.85, y + jit(0.02), Math.sin(t) * W * 0.2], b: [len * 0.85, y + jit(0.02), -Math.sin(t) * W * 0.2], r }); }
    }
    heart = [0, r0 * 0.6, 0];
  } else if (S.lay === 'heap') {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * W * 0.28, yaw = rnd() * Math.PI, len = W * (0.16 + rnd() * 0.14), r = r0 * (0.55 + rnd() * 0.5);
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, y = r + (1 - d / (W * 0.3)) * r0 * 1.3 * rnd();
      const dx = Math.cos(yaw) * len / 2, dz = Math.sin(yaw) * len / 2, tilt = jit(0.4) * r;
      out.push({ a: [cx - dx, y - tilt, cz - dz], b: [cx + dx, y + tilt, cz + dz], r });
    }
    heart = [0, r0 * 0.5, 0];
  } else {   // tent: leaning in to a point over the middle
    const lean = Math.max(15, Math.min(75, S.lean || 38)) * Math.PI / 180, foot = W * 0.46;
    let top = 0;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 + jit(0.45)) / n * Math.PI * 2, r = r0 * (0.85 + rnd() * 0.35), f = foot * (0.88 + rnd() * 0.2), tipR = W * (0.02 + rnd() * 0.05);
      const l = lean * (0.9 + rnd() * 0.2), h = Math.tan(l) * (f - tipR);
      out.push({ a: [Math.cos(a) * f, r * 0.7, Math.sin(a) * f], b: [Math.cos(a + jit(0.5)) * tipR, h + r, Math.sin(a + jit(0.5)) * tipR], r });
      top = Math.max(top, h);
    }
    heart = [0, top * 0.32 + r0, 0];
  }
  return { logs: out, heart };
}

