// FINDS WHERE THE OLD SKELETONS LIE (src/rules_armour.js BONES.sites), by its rule: node mathozoic-island/tools/bone_sites.mjs   prints the list to be kept there. The same land gives the same list.
// THE RULE: for every place where a new game may land (labs/dino/clearing.js LANDING, those that lack nothing) three of them, 70 to 260 metres' walk from it and in three different directions as far as the land lets them:
// open ground (no trunk within 4 m, no boulder, few trees about), dry and a metre and a half over the sea at the least, nearly level under all of it, never near a place where ore is dug, and 45 m from one another. A place that serves two landings is kept once.
import { fileURLToPath } from 'node:url';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34';
import { LANDING } from '../../labs/dino/clearing.js?v=2';
import { drain } from '../../labs/dino/steps.js?v=2';
import { stoneSteps } from '../../labs/dino/rock.js?v=4';
import { withSites } from '../../labs/dino/ore.js?v=2';
const L = withSites(await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url)))), n = L.n, c = L.cell, half = L.world / 2, cell = (x, z) => Math.floor((z + half) / c) * n + Math.floor((x + half) / c), say = (...a) => console.error(...a);
let seed = 11; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const wet = (k) => (L.kind[k] === 0 ? L.sea - L.height[k] : L.water[k] === L.water[k] ? L.water[k] - L.height[k] : 0), ok = (k) => L.slope[k] <= 34 && wet(k) < 0.5;
function walks(x, z, most = 420) { const D = new Float32Array(n * n).fill(1e9), b = [[cell(x, z)]]; D[b[0][0]] = 0; for (let d = 0; d < b.length; d++) for (const k of b[d] || []) { if (Math.floor(D[k] / c) !== d) continue; const i = k % n, j = (k / n) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = k + v * n + u; if ((!u && !v) || i + u < 0 || i + u >= n || j + v < 0 || j + v >= n || !ok(q)) continue; const e = D[k] + c * Math.hypot(u, v); if (e < D[q] && e < most) { D[q] = e; (b[Math.floor(e / c)] ||= []).push(q); } } } return D; }
const Q = 16, G = new Map(), put = (x, z, r) => { const k = Math.floor((x + half) / Q) * 4000 + Math.floor((z + half) / Q); if (!G.has(k)) G.set(k, []); G.get(k).push([x, z, r]); }, by = (x, z, R) => { const out = [], a = Math.floor((x + half) / Q), b = Math.floor((z + half) / Q), m = Math.ceil(R / Q); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (const t of G.get((a + i) * 4000 + b + j) || []) if (Math.hypot(t[0] - x, t[1] - z) < R + t[2]) out.push(t); return out; };
const T = L.trees; for (let o = 0; o < T.length; o += 6) if (T[o + 4] > 0.04) put(T[o], T[o + 1], T[o + 4]); for (const s of drain(stoneSteps(L))) put(s.x, s.z, s.size * 0.5); for (const s of L.sites) put(s.x, s.z, 14);
const used = LANDING.map((p, i) => ({ ...p, i })).filter((p) => !p.lacks), kept = [], per = [];
for (const p of used) {
  const D = walks(p.x, p.z), cand = [], own = [];
  for (let k = 0; k < 9000; k++) {
    const a = rnd() * Math.PI * 2, r = 60 + 190 * Math.sqrt(rnd()), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (Math.abs(x) > half - 20 || Math.abs(z) > half - 20) continue; const d = D[cell(x, z)]; if (d < 70 || d > 260) continue; if (by(x, z, 4).length) continue;
    const h0 = L.heightAt(x, z); if (h0 < L.sea + 1.5) continue; let lo = h0, hi = h0, bad = 0; for (let i = 0; i < 12; i++) for (const q of [1.4, 2.8]) { const u = x + Math.sin(i / 6 * Math.PI) * q, v = z + Math.cos(i / 6 * Math.PI) * q, h = L.heightAt(u, v), e = cell(u, v); lo = Math.min(lo, h); hi = Math.max(hi, h); if (wet(e) > 0 || !ok(e) || L.kind[e] === 0) bad++; } if (bad || hi - lo > 0.85) continue;
    // (seen from the way there: few trees within ten and twenty metres of it)
    cand.push({ x, z, a: Math.atan2(x - p.x, z - p.z), d, v: 1.4 - (hi - lo) - 0.07 * by(x, z, 10).length - 0.02 * by(x, z, 20).length - 0.0022 * d });
  }
  const far = (q, L2, m) => L2.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > m); for (const o of kept) { const d = D[cell(o.x, o.z)]; if (d > 60 && d < 270) own.push({ ...o, a: Math.atan2(o.x - p.x, o.z - p.z), d, was: true }); }
  while (own.length < 3) { let best = null; for (const q of cand) { if (!far(q, own, 45) || !far(q, kept, 45) || LANDING.some((e) => Math.hypot(e.x - q.x, e.z - q.z) < 55)) continue; const turn = own.length ? Math.min(...own.map((o) => Math.abs(Math.atan2(Math.sin(o.a - q.a), Math.cos(o.a - q.a))))) : 2, v = q.v + 0.5 * Math.min(1.9, turn); if (!best || v > best.v2) best = { ...q, v2: v }; } if (!best) break; own.push(best); kept.push({ x: best.x, z: best.z }); }
  per.push(own.length); say('landing', p.i, own.map((o) => `${Math.round(o.d)} m${o.was ? ' (shared)' : ''}`).join(', '));
}
say('kept', kept.length, 'the least for one', Math.min(...per)); const R = (v) => Math.round(v * 10) / 10;
// (each on its side, on its belly or on its back in turn, so long, turned some way)
console.log(kept.map((k, i) => `[${R(k.x)}, ${R(k.z)}, ${R(rnd() * 6.28)}, ${(i * 2 + (i / 3 | 0)) % 3}, ${R(3.4 + rnd() * 1.6)}]`).join(', '));
