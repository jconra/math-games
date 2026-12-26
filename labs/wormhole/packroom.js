// ONE ROOM AS SEEN FROM ONE PLACE, SAVED (made in the lab's own page by tools/remake.mjs, opened by roomfile.js and drawn by oneroom.js, README.md "One room first").
// What is kept is what a camera standing at `eye` (or within `sway` metres of it) and looking down `look` can see at all: no back of anything, nothing
// behind it. Every zone's parts of one material are laid together, so the room is one draw a material. Each number is kept as finely as it is seen
// (places to a tenth of a millimetre or so, the light in the very steps light/*.bake keeps it in), and the lot is packed.
import { MAGIC, LIGHTLOG } from './roomfile.js?v=2';
import { signature } from '../../pi-nebula/kit/bakefile.js';

const LISTS = ['solid', 'floor', 'decal', 'screen', 'glow', 'glass'];
const gzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
// THREE, renderer: the page's; built: the lab's (lab.built); env: the picture its rooms mirror (lab.sets.rooms.solid.envMap); zones: their names
export async function packRoom({ THREE, renderer, built, env, zones, eye, look, sway = 0.45, info = {} }) {
  // (light: what the room's own shapes were when this was made, as light/*.bake has them: the two must match, or this is an old room: tests/oneroom.test.mjs)
  const light = Object.fromEntries(built.zones.filter((z) => zones.includes(z.id)).map((z) => [z.id, Object.fromEntries(['solid', 'floor', 'decal'].filter((k) => z.merged[k]).map((k) => [k, signature(z.merged[k]).h]))]));
  const head = { v: 1, ...info, eye, look, light, meshes: {} }, runs = []; let off = 0; const put = (b) => { const at = off; runs.push(b); off += b.length; return at; };
  const bytes = (n, from) => { const b = new Uint8Array(n); let was = 0; for (let i = 0; i < n; i++) { const v = from(i) & 255; b[i] = (v - was) & 255; was = v; } return put(b); };
  // (two bytes a number: the step from the one before, small ones near nought whichever way they go; all the low bytes, then all the high ones)
  const words = (n, from) => { const b = new Uint8Array(n * 2); let was = 0; for (let i = 0; i < n; i++) { const v = from(i) & 65535, d = ((v - was) << 16) >> 16, z = ((d << 1) ^ (d >> 15)) & 65535; b[i] = z & 255; b[n + i] = z >> 8; was = v; } return put(b); };
  const lightAt = (x) => Math.max(0, Math.min(255, Math.round(255 * Math.log2(1 + Math.min(LIGHTLOG.most, Math.max(0, x)) * LIGHTLOG.k) / LIGHTLOG.top)));
  for (const k of LISTS) {
    const from = built.zones.filter((z) => zones.includes(z.id) && z.merged[k]).map((z) => z.merged[k]); if (!from.length) continue;
    const used = [], at = new Map(), ix = [];
    from.forEach((g, gi) => {
      const P = g.attributes.position.array, I = g.index.array;
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-12) continue;
        if (k !== 'glass' && ((eye[0] - P[a]) * n[0] + (eye[1] - P[a + 1]) * n[1] + (eye[2] - P[a + 2]) * n[2]) / l < -sway) continue;
        if (![a, b, c].some((q) => (P[q] - eye[0]) * look[0] + (P[q + 1] - eye[1]) * look[1] + (P[q + 2] - eye[2]) * look[2] > -sway)) continue;
        for (let j = 0; j < 3; j++) { const id = gi * 1e7 + I[t + j]; let m = at.get(id); if (m == null) { at.set(id, m = used.length); used.push([gi, I[t + j]]); } ix.push(m); }
      }
    });
    const n = used.length, M = head.meshes[k] = { n, i: ix.length, at: {} }; let seen = 0; if (!n) { delete head.meshes[k]; continue; }
    // (a corner new to the list is nought, one had before is how far back)
    M.index = words(ix.length, (() => { return (i) => { const v = seen - ix[i]; if (ix[i] === seen) seen++; return v; }; })()); if (n > 65535) throw new Error('one room: too many corners in ' + k);
    for (const name of Object.keys(from[0].attributes)) {
      const A = from.map((g) => g.attributes[name]), s = A[0].itemSize, val = (i, c) => { const [g, v] = used[i]; return A[g].array[v * s + c]; }, E = M.at[name] = { s };
      if (name === 'aAO') { E.how = 'share'; E.off = [bytes(n, (i) => Math.round(Math.max(0, Math.min(1, val(i, 0))) * 255))]; }
      else if (name === 'aBake') { E.how = 'light'; E.off = [0, 1, 2].map((c) => bytes(n, (i) => lightAt(val(i, c)))); }
      else if (A[0].array instanceof Uint8Array) { E.how = 'bytes'; E.norm = A[0].normalized; E.off = Array.from({ length: s }, (_, c) => bytes(n, (i) => val(i, c))); }
      else if (name === 'normal') { E.how = 'way'; const by = A[0].array instanceof Int16Array ? 32767 : 1; E.off = [0, 1, 2].map((c) => bytes(n, (i) => Math.round(val(i, c) / by * 127))); }
      else { E.how = 'range'; E.lo = []; E.hi = []; E.off = Array.from({ length: s }, (_, c) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const v = val(i, c); if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo < 1e-9) hi = lo + 1; E.lo.push(lo); E.hi.push(hi); return words(n, (i) => Math.round((val(i, c) - lo) / (hi - lo) * 65535)); }); }
    }
  }
  if (env) { const e = smallEnv(THREE, renderer, env), p = e.rgbe; head.env = { w: e.w, h: e.h, off: [0, 1, 2, 3].map((c) => bytes(e.w * e.h, (i) => p[i * 4 + c])) }; }
  const hj = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(8 + hj.length + off); out.set(new TextEncoder().encode(MAGIC), 0); new DataView(out.buffer).setUint32(4, hj.length, true); out.set(hj, 8);
  let o = 8 + hj.length; for (const r of runs) { out.set(r, o); o += r.length; } return gzip(out);
}
// (the mirrored picture made over at the least size three.js takes, and read back: a colour and how many times to double it)
function smallEnv(THREE, renderer, env) {
  const sc = new THREE.Scene(); sc.background = env; const rt = new THREE.WebGLCubeRenderTarget(32, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.1, 10, rt), was = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, sc);
  const G = new THREE.PMREMGenerator(renderer), P = G.fromCubemap(rt.texture), { width: w, height: h } = P, F = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthBuffer: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: P.texture } }, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'uniform sampler2D t; out vec4 o; void main() { o = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); }', depthTest: false, depthWrite: false })); q.frustumCulled = false;
  const s2 = new THREE.Scene(); s2.add(q); renderer.setRenderTarget(F); renderer.render(s2, new THREE.Camera()); const px = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(F, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.toneMapping = was;
  const rgbe = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = [0, 1, 2].map((c) => Math.max(0, px[i * 4 + c])), m = Math.max(r, g, b); if (m < 1e-9) continue; const e = Math.ceil(Math.log2(m) + 1e-9), k = 255 / 2 ** e; rgbe[i * 4] = Math.round(r * k); rgbe[i * 4 + 1] = Math.round(g * k); rgbe[i * 4 + 2] = Math.round(b * k); rgbe[i * 4 + 3] = e + 128; }
  for (const d of [rt, P, F, G, q.material, q.geometry]) d.dispose(); return { w, h, rgbe };
}
