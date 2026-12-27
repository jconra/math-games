// HOW A PLACE WHERE ORE IS DUG LOOKS (Mathozoic Island): what the island's own boulders (boulders.js) wear more where they are a site's (ore.js): a seam along the face, drawn in the site's own frame, so it runs from stone to
// stone as a bed of rock does. Nothing new is painted: it is the island's own bed, noise and dirt pictures, in the colours such rock has. Gone by, from what is known of real outcrops: iron is a rusty cap, red-brown and ochre in
// bands, that bleeds down the rock under it and into the earth; copper weathers green and a little blue, in crusts and drips on plain grey rock; sulfur is a pale yellow crust on rock gone dark, thickest in the cracks.
// Dug, the seam is a groove along the face from its left end: the corners of the stone are pushed in there (ore.js carve, the same sum), fresh dark broken rock behind, with the richest ore where the digging has got to.
//   const O = oreLook(L)     O.vert .frag .place .colour, O.uniforms, O.of(n) the site's number of a stone;  O.set(k, share) how far site k is dug;  O.update(dt): it is eaten back over EAT seconds, not at once
import * as THREE from 'three';
import { SEAM, seamOf } from './ore.js?v=1';
const f3 = (v) => v.toFixed(3), lin = (h) => `vec3(${[1, 3, 5].map((o) => Math.pow(parseInt(h.slice(o, o + 2), 16) / 255, 2.2).toFixed(4)).join(', ')})`, EAT = 0.5;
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
    colour: `{
  float a = vO.x, up = vO.y, l = vOK.z * 0.5, kind = vOK.x, s = vOK.w; vec2 q = vec2(a + s * 3.7, up);
  vec3 o1 = texture2D(tNoise, q / vec2(3.4, 2.1)).rgb - 0.5, o2 = texture2D(tNoise, q / vec2(0.9, 0.62) + 0.37).rgb - 0.5, o3 = texture2D(tNoise, vec2(q.x / 0.75, q.y / 7.0) + 0.11).rgb - 0.5; float bed = texture2D(tStrata, vec2(q.x / 7.0, q.y / 1.7)).a - 0.5, gr = texture2D(tDirt, q / 0.8).g * 3.0;
  float ends = 1.0 - smoothstep(l - 0.5, l + 0.7, abs(a) + 1.6 * o1.g), front = smoothstep(-0.5, 0.4, vO.z), y = up + 0.34 * o1.r + 0.12 * o2.r, dug = smoothstep(0.02, 0.2, vO.w), below = max(0.0, -up);
  float seam = (1.0 - smoothstep(0.17, 0.27, abs(y))) * ends * front, round1 = exp(-2.2 * max(0.0, abs(y) - 0.2)) * ends * front, runs = smoothstep(0.0, 0.16, o3.r + 0.5 * o3.g + 0.05) * exp(-1.1 * below) * step(up, 0.0) * ends * front;
  vec3 ore; float cover, stain; vec3 wash;
  if (kind < 0.5) { // iron: bands, dark red to ochre, and rust run down over the rest
    float b = sin(y * 38.0 + 7.0 * bed + 5.0 * o1.b), t = smoothstep(-0.6, 0.7, b + 2.0 * o2.g); ore = mix(mix(${lin('#3d1a12')}, ${lin('#7d3019')}, t), ${lin('#b5702f')}, smoothstep(0.55, 0.95, b * 0.6 + 2.2 * o2.b + 0.25));
    float thin = (1.0 - smoothstep(0.02, 0.06, abs(abs(y) - 0.42 - 0.2 * o1.b))) * ends * front * smoothstep(-0.12, 0.1, o1.g); cover = max(seam, 0.75 * thin); wash = ${lin('#9a5230')}; stain = clamp(0.75 * round1 + 0.8 * runs + 0.25 * ends * front * smoothstep(-0.1, 0.2, o1.b), 0.0, 0.9);
  } else if (kind < 1.5) { // copper: crusts of green, blue in their middles, on plain grey; drips under them
    float p = smoothstep(-0.02, 0.10, o1.r * 0.9 + 0.7 * o2.g + 0.16 - 0.55 * max(0.0, abs(up) - 0.16)), blue = smoothstep(0.06, 0.2, o2.b + 0.6 * o1.b); ore = mix(mix(${lin('#2c7a5e')}, ${lin('#6fb59a')}, smoothstep(-0.1, 0.25, o2.r + 0.5 * o3.b)), ${lin('#2f64a0')}, 0.85 * blue);
    cover = p * ends * front * (1.0 - smoothstep(0.35, 0.75, abs(up))); cover = max(cover, 0.55 * seam); wash = ${lin('#7fae98')}; stain = clamp(0.35 * round1 + 0.85 * runs, 0.0, 0.8);
  } else { // sulfur: a pale crust, thick in the seam and in cracks and spots round it, on rock gone dark
    float spot = smoothstep(0.05, 0.16, o2.r + 0.6 * o1.b - 0.35 * max(0.0, abs(up) - 0.3)); ore = mix(${lin('#c9a92a')}, ${lin('#ece08a')}, smoothstep(-0.15, 0.25, o2.g + 0.5 * o1.g)); cover = max(seam * smoothstep(-0.32, -0.1, o2.b + o1.b), 0.9 * spot * round1); col *= mix(1.0, 0.62, round1); wash = ${lin('#b7a457')}; stain = clamp(0.4 * round1 + 0.45 * runs, 0.0, 0.7);
  }
  float lum = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(col, wash * (lum / 0.16), stain * (1.0 - 0.7 * moss)); col = mix(col, ore * (0.62 + 0.38 * gC) * (0.6 + 0.4 * gr) * mix(1.0, 0.75 + 1.0 * nB.r * 0.5, near1), clamp(cover, 0.0, 1.0) * (1.0 - 0.5 * moss));
  // (dug: dark broken rock at the back of the groove, veined with what is left; bright where the digging has got to)
  float edge = 1.0 - smoothstep(0.1, 0.6, abs(a - vOK.y)); vec3 raw = mix(${lin('#4a443c')}, ore, 0.25 + 0.65 * edge * smoothstep(-0.15, 0.1, o2.g) + 0.2 * smoothstep(0.02, 0.12, o2.b)) * (0.45 + 0.75 * gr); col = mix(col, raw, dug * front); col *= 1.0 - 0.5 * smoothstep(0.12, ${f3(SEAM.deep)}, vO.w); oreRaw = dug * front;
}` };
}
