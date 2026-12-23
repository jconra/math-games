// A SEA ANIMAL STIRS THE WATER (DINO VIEW 4), in plain JavaScript, no three.js (tested headless); water.js draws it.
//
// The game's maker, 2026-12-22, asked what the water should do where a sea animal comes up, picked "Rings, and a splash of white
// water around a big one".
//
// When a breathing swimmer's drawn body breaks the surface (breath.js makeBreaches, the very moment that starts its breath's sound: there is
// no second guess at it here), rings of ripples set out from where it broke: a few crests, a long wave for a long animal and a short
// one for a small, that spread at the speed such waves go, and die out. Round a big one the water also turns white for a moment.
//   - It is up, and stays up: a faint ring every AGAIN seconds, not a burst a frame. It breaks the surface again soon after (its
//     Surface clip goes round): fainter each time, until it has been quiet for QUIET seconds.
//   - It dives: nothing more is made, and the rings there are go on and die out by themselves.
//   - How big is big: by the length it is DRAWN at, gradually: no white water under BIG[0] metres, all of it from BIG[1].
//   - HOW MUCH (DINO VIEW 5): shown three amounts, the game's maker picked "C: a bigger splash, and stronger rings": the rings LOUD times as
//     strong (the first number for a small animal, the second for a big one), and round a big one all of it wider, by up to WIDER.
//   - THE BUDGET: at most MOST[quality] rings' centres at once, whatever number of animals come up: a new one past that takes the
//     place of the faintest, or is left out if it would be the faintest itself. The water's shader goes through only those there are.
//
//   const S = makeStirs('normal')
//   S.up(id, x, z, len, far)        it breaks the surface at x, z; len its drawn length, far how far it is from the eye (metres)
//   S.at(id, x, z, len, far)        each frame it is over the water
//   S.step(dt)                      the animals' own clock: rings stand still when the run is paused
//   S.fill(A, B) -> how many        for the shader: A x, z, age, strength; B wave length, the animal's half width, white water, a number of its own
//   S.setMost(quality), S.forget(id), S.list
export const MOST = { potato: 4, normal: 8, gaming: 12 };
export const BIG = [4.5, 11], FAR = 450, AGAIN = 2.4, QUIET = 20, LEAST = 0.02, LOUD = [1.25, 1.5], WIDER = 1.45;
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const bigness = (len) => step(BIG[0], BIG[1], len);
export const loudness = (len) => LOUD[0] + (LOUD[1] - LOUD[0]) * bigness(len);
// an animal's rings: the length of the waves (m), the half width of the water it breaks (m), how long till they are gone (s)
export const ringOf = (len) => { const w = len * (1 + (WIDER - 1) * bigness(len)); return { wave: Math.max(0.55, Math.min(3, 0.24 * w)), body: 0.13 * w, life: 7 + 5 * bigness(len) }; };
// how fast a wave's crests go (m a second), and how strong a ring still is at an age, 1 at the start
export const speedOf = (wave) => 1.25 * Math.sqrt(wave);
export const fade = (age, life) => Math.exp(-2.6 * age / life) * (1 - step(0.75, 1, age / life));
export function makeStirs(quality = 'normal') {
  let most = MOST[quality] ?? MOST.normal, now = 0, n = 0; const list = [], seen = new Map();
  const left = (s) => s.amp * fade(now - s.t, s.life) / (30 + s.far);
  function add(x, z, len, far, amp, white) {
    if (far > FAR || amp < LEAST) return false;
    const r = ringOf(len), s = { x, z, t: now, amp: amp * loudness(len), white, far, wave: r.wave, body: r.body, life: r.life, own: (n++ * 0.618034) % 1 };
    if (list.length >= most) { let k = 0; for (let i = 1; i < list.length; i++) if (left(list[i]) < left(list[k])) k = i; if (left(list[k]) >= left(s)) return false; list.splice(k, 1); }
    list.push(s); return true;
  }
  return {
    list, get now() { return now; }, get most() { return most; },
    setMost(q) { most = MOST[q] ?? MOST.normal; while (list.length > most) { let k = 0; for (let i = 1; i < list.length; i++) if (left(list[i]) < left(list[k])) k = i; list.splice(k, 1); } },
    up(id, x, z, len, far = 0) {
      const m = seen.get(id), times = m && now - m.t < QUIET ? m.times + 1 : 0, k = Math.pow(0.6, Math.min(times, 3));
      seen.set(id, { t: now, last: now, times }); return add(x, z, len, far, k, bigness(len) * k) ? k : 0;
    },
    at(id, x, z, len, far = 0) { const m = seen.get(id); if (!m || now - m.last < AGAIN) return false; m.last = now; return add(x, z, len, far, 0.3, 0); },
    step(dt) { now += dt; for (let i = list.length - 1; i >= 0; i--) if (now - list[i].t >= list[i].life) list.splice(i, 1); if (seen.size > 64) for (const [id, m] of seen) if (now - m.last > QUIET) seen.delete(id); },
    fill(A, B) { list.forEach((s, i) => { const o = i * 4, age = now - s.t; A[o] = s.x; A[o + 1] = s.z; A[o + 2] = age; A[o + 3] = s.amp * fade(age, s.life); B[o] = s.wave; B[o + 1] = s.body; B[o + 2] = s.white; B[o + 3] = s.own; }); return list.length; },
    forget: (id) => seen.delete(id), clear() { list.length = 0; },
  };
}
// THE SHADER'S PART (water.js): each ring's tilt added to the ripples' at a spot, how white the water is there, and how much a crest
// is lit through (`shows` times as much: water.js). A lot of crests travels out
// at a little less than the crests' own speed, spreading as it goes; lost where a pixel is as long as a wave
export const STIR_GLSL = `
uniform vec4 wStirA[WATER_STIRS], wStirB[WATER_STIRS]; uniform float wStirs;
// (a smooth noise of a few sizes about 0.5, for the white water: only worked out where there is some)
float froth1(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 4375.85); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float frothy(vec2 p) { float v = froth1(p) * 0.5 + froth1(mat2(1.5, 1.4, -1.4, 1.5) * p + 5.3) * 0.3;
#if WATER_TIER > 0
  return v + froth1(mat2(0.3, 4.2, -4.2, 0.3) * p + 2.7) * 0.2;
#else
  return v + 0.1;
#endif
}
void stirred(vec2 p, float px, float shows, inout vec2 g, inout float foam, inout float lit) {
  for (int i = 0; i < WATER_STIRS; i++) {
    if (float(i) >= wStirs) break;
    vec4 a = wStirA[i], b = wStirB[i]; vec2 r = p - a.xy; float q = length(r), c = 1.25 * sqrt(b.x), at = b.y + 0.7 * c * a.z, wide = b.x * (0.4 + 0.5 * min(1.0, 1.4 * a.z) + 0.22 * a.z);
    if (abs(q - at) > wide * 2.4 && q > b.y * 3.0) continue;
    float e = (q - at) / wide, on = 1.0 - smoothstep(0.12, 0.5, px / b.x);
    // (the first crest is there the moment the body is)
    float ph = 6.2832 * (q - b.y - c * a.z) / b.x, k0 = exp(-e * e) * a.w * on * smoothstep(0.0, b.y * 0.6 + 0.05, q);
    g += r / max(q, 0.05) * cos(ph) * k0 * 0.42;
    // (light through the crests: looked down on from high up, water mirrors next to nothing, and a ring is a line of paler water)
    float cr = max(0.0, sin(ph)); lit += 1.6 * shows * cr * cr * k0 * mix(smoothstep(0.3, 0.75, texture2D(wRip, p / 5.3).b), 0.3, 0.8 * min(1.0, (shows - 1.0) * 0.5));   // (in patches near by; where it has to show the ring alone, a line, not beads)
    if (b.z > 0.01) {
      // WHITE WATER: a ragged patch thrown out round the body, its middle clearing first, breaking into rags and lace as it thins; under
      // it the water full of bubbles, pale, a little longer (all in half widths of the body, from its middle)
      vec2 s = r / b.y; float qs = q / b.y; if (qs > 3.6) continue;
      float n = frothy(s * 1.1 + b.w * 37.0), R = 1.0 + 1.0 * (1.0 - exp(-1.5 * a.z)), qn = qs + (n - 0.5) * 1.9;
      float m = b.z * exp(-0.42 * a.z) * smoothstep(-0.03, 0.1, a.z) * (1.0 - smoothstep(R * 0.65, R + 0.35, qn)) * mix(1.0, smoothstep(0.1, R * 0.8, qn), smoothstep(0.2, 1.6, a.z));
      float fine = clamp((frothy(s * vec2(4.3, 3.9) * (1.0 - 0.06 * a.z) + b.w * 11.0 + 0.12 * a.z) - 0.24) * 2.0, 0.0, 1.0), soft = 0.42 + min(0.5, px * 1.2 / b.y);
      float w = smoothstep(0.96 - 1.2 * m, 0.96 - 1.2 * m + soft, fine);
      foam = max(foam, w * min(1.0, 0.5 + m) * (0.72 + 0.5 * froth1(s * 9.0 + b.w * 5.0))); lit += 3.6 * m * (0.35 + n);
    }
  }
}`;
