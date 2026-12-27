// HOW A PLACE WHERE ORE IS DUG LOOKS (Mathozoic Island): what the island's own boulders (boulders.js) wear more where they are a site's (ore.js): a seam along the face, drawn in the site's own frame, so it runs from stone to
// stone as a bed of rock does. Nothing new is painted: it is the island's own bed, noise and dirt pictures, in the colours such rock has. Gone by, from what is known of real outcrops: iron is a rusty cap, red-brown and ochre in
// bands, that bleeds down the rock under it and into the earth; copper weathers green and a little blue, in crusts and drips on plain grey rock; sulfur is a pale yellow crust on rock gone dark, thickest in the cracks.
// Dug, the seam is a groove along the face from its left end: the corners of the stone are pushed in there (ore.js carve, the same sum), fresh dark broken rock behind, with the richest ore where the digging has got to.
//   const O = oreLook(L)     O.vert .frag .place .colour, O.uniforms, O.of(n) the site's number of a stone;  O.set(k, share) how far site k is dug;  O.update(dt): it is eaten back over EAT seconds, not at once
import * as THREE from 'three';
import { SEAM, seamOf } from './ore.js?v=1';
const f3 = (v) => v.toFixed(3), lin = (h) => `vec3(${[1, 3, 5].map((o) => Math.pow(parseInt(h.slice(o, o + 2), 16) / 255, 2.2).toFixed(4)).join(', ')})`, EAT = 0.5;
// the colours: 0, 1, 2 the ore's own (dark, plain, the odd bright one), W what it stains the rock, F the whole of it from far off, S how strongly, C how much of the rock it covers
export const TONE = { IRON0: '#45281f', IRON1: '#6e3f2c', IRON2: '#8c6242', IRONW: '#8a5c46', IRONF: '#8c4a30', IRONS: 0.8, COPPER0: '#4a6b46', COPPER1: '#8fab80', COPPER2: '#4f7a80', COPPERC: 0.0, COPPERW: '#9aa886', COPPERF: '#6c9878', COPPERS: 0.7, SULFUR0: '#ab9546', SULFUR1: '#dcd28e', SULFURC: 0.85, SULFURW: '#a89c6c', SULFURF: '#c2b058', WHOLE0: 16, WHOLE1: 62 };
// (the numbers of each kind stand together: how much of the rock the ore covers, how far it stains it, and its colours. None is brighter than the rock it lies on by much: a loud one looks painted on)
export const colourOf = (TONE) => `{
  float a = vO.x, up = vO.y, l = vOK.z * 0.5, kind = vOK.x, s = vOK.w; vec2 q = vec2(a + s * 3.7, up);
  vec3 o1 = texture2D(tNoise, q / vec2(3.4, 2.1)).rgb - 0.5, o2 = texture2D(tNoise, q / vec2(0.9, 0.62) + 0.37).rgb - 0.5, o3 = texture2D(tNoise, vec2(q.x / 0.75, q.y / 7.0) + 0.11).rgb - 0.5; float bed = texture2D(tStrata, vec2(q.x / 7.0, q.y / 1.7)).a - 0.5, gr = texture2D(tDirt, q / 0.8).g * 3.0;
  float ends = 1.0 - smoothstep(l - 0.05, l + 0.75, abs(a) + 1.1 * o1.g), front = smoothstep(-0.5, 0.4, vO.z), y = up + 0.34 * o1.r + 0.12 * o2.r, dug = smoothstep(0.02, 0.2, vO.w), below = max(0.0, -up), lum = dot(col, vec3(0.3, 0.59, 0.11));
  float seam = (1.0 - smoothstep(0.15, 0.27, abs(y))) * ends * front, round1 = exp(-2.4 * max(0.0, abs(y) - 0.2)) * ends * front, runs = smoothstep(0.02, 0.2, o3.r + 0.5 * o3.g + 0.02) * exp(-1.2 * below) * step(up, 0.05) * ends * front;
  vec3 ore, wash; float cover, stain;
  if (kind < 0.5) { // iron: beds of dark red and brown, a little ochre in them; thinner ones above and below; rust run down under it
    float b = sin(y * 38.0 + 7.0 * bed + 5.0 * o1.b), t = smoothstep(-0.7, 0.8, b + 1.6 * o2.g); ore = mix(mix(IRON0, IRON1, t), IRON2, 0.55 * smoothstep(0.7, 1.15, b * 0.6 + 2.0 * o2.b + 0.25));
    float thin = (1.0 - smoothstep(0.015, 0.05, abs(abs(y) - 0.42 - 0.2 * o1.b))) * ends * front * smoothstep(-0.05, 0.12, o1.g); cover = max(seam * smoothstep(-0.42, -0.2, o2.r + 0.8 * o1.g), 0.7 * thin); wash = IRONW; stain = clamp(IRONS * (0.55 * round1 * smoothstep(-0.2, 0.15, o1.r + 0.6 * o2.b) + 0.75 * runs), 0.0, 0.85);
  } else if (kind < 1.5) { // copper: crusts of green on plain grey, a little blue in the middle of some, and pale runs under them
    float p = smoothstep(0.0, 0.09, o1.r * 0.8 + 0.75 * o2.g + COPPERC - 0.5 * max(0.0, abs(up) - 0.14)), blue = smoothstep(0.12, 0.22, o2.b + 0.5 * o1.b); ore = mix(mix(COPPER0, COPPER1, smoothstep(-0.1, 0.25, o2.r + 0.5 * o3.b)), COPPER2, 0.7 * blue);
    cover = 0.9 * p * ends * front * (1.0 - smoothstep(0.3, 0.65, abs(up))); col *= mix(1.0, 0.78, seam); wash = COPPERW; stain = clamp(COPPERS * (0.25 * round1 + 0.7 * runs), 0.0, 0.8);
  } else { // sulfur: a pale crust, thick in the seam and in spots round it, on rock gone dark
    float spot = smoothstep(0.08, 0.17, o2.r + 0.6 * o1.b - 0.35 * max(0.0, abs(up) - 0.25)); ore = mix(SULFUR0, SULFUR1, smoothstep(-0.15, 0.2, o2.g + 0.5 * o1.g)); cover = SULFURC * max(seam * smoothstep(-0.2, 0.0, o2.b + o1.b), 0.9 * spot * round1); col *= mix(1.0, 0.6, round1); wash = SULFURW; stain = clamp(0.22 * round1 + 0.3 * runs, 0.0, 0.6);
  }
  // (from far off the seam is a few dots high: there the whole outcrop has its colour, more and more of it from WHOLE0 to WHOLE1 metres, so that it is seen for what it is; walking up to it that draws back into the seam)
  float whole = smoothstep(WHOLE0, WHOLE1, far) * (1.0 - smoothstep(l + 0.6, l + 2.4, abs(a))) * (0.75 + 0.5 * o1.r); vec3 all1 = kind < 0.5 ? IRONF : kind < 1.5 ? COPPERF : SULFURF;
  col = mix(col, wash * (lum / 0.24), stain * (1.0 - 0.7 * moss)); col = mix(col, all1 * (0.55 + 0.45 * lum / 0.24), clamp(0.8 * whole, 0.0, 0.85) * (1.0 - 0.4 * top)); col = mix(col, ore * (0.6 + 0.4 * gC) * (0.5 + 0.5 * gr) * mix(1.0, 0.7 + 0.6 * nB.r, near1), clamp(cover, 0.0, 1.0) * (1.0 - 0.5 * moss));
  // (dug: dark broken rock at the back of the groove, veined with what is left; more of it where the digging has got to)
  float edge = 1.0 - smoothstep(0.1, 0.6, abs(a - vOK.y)); vec3 raw = mix(${lin('#4a443c')}, ore, 0.2 + 0.6 * edge * smoothstep(-0.15, 0.1, o2.g) + 0.2 * smoothstep(0.02, 0.12, o2.b)) * (0.45 + 0.75 * gr); col = mix(col, raw, dug * front); col *= 1.0 - 0.5 * smoothstep(0.12, ${f3(SEAM.deep)}, vO.w); oreRaw = dug * front;
}`.replace(/\b(IRON|COPPER|SULFUR|WHOLE)[0-9A-Z]\b/g, (k) => (typeof TONE[k] === 'string' ? lin(TONE[k]) : TONE[k].toFixed(3)));
const KIND = { iron: 0, copper: 1, sulfur: 2 };
export function oreLook(L) {
  const S = L.sites, N = S.length, W = [], v4 = () => Array.from({ length: N }, () => new THREE.Vector4()), A = v4(), B = v4(), C = v4(), want = new Float32Array(N), now = new Float32Array(N);
  const lay = (s, k) => { W[k] = seamOf(L, s); A[k].set(s.x, s.z, Math.sin(s.front), Math.cos(s.front)); B[k].set(W[k].base, W[k].rise, s.long, -s.long / 2 - 1); C[k].set(KIND[s.ore], s.k, s.at, 0); end(k); };
  const end = (k) => { B[k].w = now[k] > 0 ? W[k].end(now[k]) : -S[k].long / 2 - 1; };
  return {
    seams: W, *steps() { for (let k = 0; k < N; k++) if (!W[k]) { lay(S[k], k); yield; } },          // (each read off its stones by itself, a step each: steps.js)
    of: (n) => (L.siteOf.has(n) ? L.siteOf.get(n).k : -1), uniforms: { oreA: { value: A }, oreB: { value: B }, oreC: { value: C } },
    set(k, share, atOnce = false) { want[k] = share; if (atOnce) { now[k] = share; if (W[k]) end(k); } }, shown: (k) => now[k], update(dt) { for (let k = 0; k < N; k++) if (now[k] !== want[k]) { const d = want[k] - now[k], m = Math.max(0.02, Math.abs(d)) * dt / EAT * 1.6; now[k] = Math.abs(d) <= m ? want[k] : now[k] + Math.sign(d) * m; end(k); } },
    vert: `attribute float oreN; uniform vec4 oreA[${N}], oreB[${N}], oreC[${N}]; uniform float oreFull; varying vec4 vO; varying vec4 vOK;
float oreEase(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float oreCarve(float a, float up, float e, float l, float s) { float w = ${f3(SEAM.tall)} * (0.5 + 0.1 * sin(a * 2.7 + s * 40.0)), band = 1.0 - oreEase(w * 0.75, w * 1.35, abs(up)); return ${f3(SEAM.deep)} * band * (1.0 - oreEase(e - ${f3(SEAM.soft)}, e + ${f3(SEAM.soft)}, a + 0.12 * sin(up * 9.0 + s * 17.0))) * oreEase(-l * 0.5 - 0.25, -l * 0.5 + 0.1, a); }`,
    // (after the corner is where the stone has it, before it is where the page draws it: pushed in along the way the face looks)
    place: `{ int k = int(oreN + 0.5); vec4 a4 = oreA[k], b4 = oreB[k], c4 = oreC[k]; vec4 w = rockM * vec4(transformed, 1.0); vec2 d = w.xz - a4.xy; float a = d.x * a4.w - d.y * a4.z - c4.z, o = d.x * a4.z + d.y * a4.w, up = w.y - rockDown - b4.x - b4.y * a - ${f3(SEAM.up)} - ${f3(SEAM.wave)} * sin(a * 1.15 + c4.y * 2.1);
  float cut = o > 0.0 ? oreCarve(a, up, b4.w, b4.z, c4.y * 0.37) * oreFull * (1.0 - rockMorph) : 0.0; vec3 inw = vec3(-a4.z, 0.0, -a4.w) * cut; transformed += vec3(dot(rockM[0].xyz, inw) / dot(rockM[0].xyz, rockM[0].xyz), dot(rockM[1].xyz, inw) / dot(rockM[1].xyz, rockM[1].xyz), dot(rockM[2].xyz, inw) / dot(rockM[2].xyz, rockM[2].xyz)); vO = vec4(a, up, o, cut); vOK = vec4(c4.x, b4.w, b4.z, c4.y); }`,
    frag: `varying vec4 vO; varying vec4 vOK;`,
    colour: colourOf(TONE) };
}
