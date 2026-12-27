// FINDS THE PLACES WHERE ORE IS DUG (ore.js SITES), by its rule: node labs/dino/tools/ore_sites.mjs   prints the list to be kept there. About two minutes. The same land gives the same list.
import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { LANDING } from '../clearing.js?v=2';
import { drain } from '../steps.js?v=1';
import { stoneSteps, stoneAt, SPAN } from '../rock.js?v=2';
import { seamOf, withSites, SEAM } from '../ore.js?v=1';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), n = L.n, c = L.cell, half = L.world / 2, cell = (x, z) => Math.floor((z + half) / c) * n + Math.floor((x + half) / c), say = (...a) => console.error(...a);
let seed = 5; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, mix = (a, b) => a + (b - a) * rnd(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// (how far one walks to a place: no steeper than a person climbs, no deeper than the waist: mathozoic-island/src/stops.js OUT)
const wet = (k) => (L.kind[k] === 0 ? L.sea - L.height[k] : L.water[k] === L.water[k] ? L.water[k] - L.height[k] : 0), ok = (k) => L.slope[k] <= 40 && wet(k) < 0.8;
function walks(x, z, most = 1200) { const D = new Float32Array(n * n).fill(1e9), b = [[cell(x, z)]]; D[b[0][0]] = 0; for (let d = 0; d < b.length; d++) for (const k of b[d] || []) { if (Math.floor(D[k] / c) !== d) continue; const i = k % n, j = (k / n) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = k + v * n + u; if ((!u && !v) || i + u < 0 || i + u >= n || j + v < 0 || j + v >= n || !ok(q)) continue; const e = D[k] + c * Math.hypot(u, v); if (e < D[q] && e < most) { D[q] = e; (b[Math.floor(e / c)] ||= []).push(q); } } } return D; }
const used = LANDING.map((p, i) => ({ ...p, i })).filter((p) => !p.lacks), way = used.map((p) => walks(p.x, p.z));
const T = L.trees, trees = []; for (let o = 0; o < T.length; o += 6) if (T[o + 4] > 0.04) trees.push([T[o], T[o + 1], T[o + 4], T[o + 3]]);
const Q = 32, G = new Map(); for (const t of trees) { const k = Math.floor((t[0] + half) / Q) * 1000 + Math.floor((t[1] + half) / Q); if (!G.has(k)) G.set(k, []); G.get(k).push(t); } const treesBy = (x, z) => { const a = Math.floor((x + half) / Q), b = Math.floor((z + half) / Q), out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(G.get((a + i) * 1000 + b + j) || [])); return out; };
const all = drain(stoneSteps(L)), about = (s, R, f) => { let m = 0, t = 0; const r = Math.ceil(R / c), k0 = cell(s.x, s.z); for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (Math.hypot(u, v) * c <= R) { t++; if (f(k0 + v * n + u)) m++; } return m / t; };
// ---- the stones that could be the middle of one ----
const cand = all.filter((s) => s.size >= 2.5 && s.size <= 7 && s.top - s.ground[0] > 0.85 && Math.hypot(s.ground[1], s.ground[2]) < 0.4 && LANDING.every((p) => Math.hypot(p.x - s.x, p.z - s.z) > 110)).map((s) => { const d = way.map((D) => { let m = 1e9; for (let a = 0; a < 16; a++) { const r = s.size * SPAN + 3; m = Math.min(m, D[cell(s.x + Math.cos(a / 8 * Math.PI) * r, s.z + Math.sin(a / 8 * Math.PI) * r)]); } return m; }); return { s, d }; }).filter((q) => Math.min(...q.d) < 1100);
for (const q of cand) { q.cliff = about(q.s, 26, (k) => L.kind[k] === 4); q.rock = about(q.s, 20, (k) => L.kind[k] === 3 || L.kind[k] === 4); q.water = about(q.s, 34, (k) => L.kind[k] === 5 || L.kind[k] === 6 || L.kind[k] === 0); q.trees = treesBy(q.s.x, q.s.z).filter((t) => Math.hypot(t[0] - q.s.x, t[1] - q.s.z) < 22).length; q.high = L.heightAt(q.s.x, q.s.z); }
const fit = { iron: (q) => 1.2 * Math.min(1, q.cliff / 0.25) - 0.03 * q.trees, copper: (q) => 1.2 * Math.min(1, q.rock / 0.5) - 0.03 * q.trees, sulfur: (q) => 1.2 * Math.max(Math.min(1, q.water / 0.12), (q.high > 60 ? 1 : q.high > 40 ? 0.5 : 0) * Math.max(0, 1 - q.trees / 14)) - 0.03 * q.trees };
say('could be', cand.length);
// ---- the way its face looks, and the stones that lean on it ----
const FRONTS = 16; function lay(q) {
  if (q.laid !== undefined) return q.laid; const s = q.s, near = treesBy(s.x, s.z), others = all.filter((o) => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 16); let best = null;
  for (let i = 0; i < FRONTS; i++) {
    const front = i / FRONTS * 2 * Math.PI, C = Math.cos(front), F = Math.sin(front), at = (a, o) => [s.x + a * C + o * F, s.z - a * F + o * C], r = s.size * 0.42; let bad = 0;
    // (level enough to stand all along it, nothing in the way there, and open before it)
    let g0 = L.heightAt(...at(0, r + 1.2)), lo = 1e9, hi = -1e9; for (let a = -3; a <= 3; a += 1) for (const o of [r + 0.6, r + 1.3, r + 2.2]) { const h = L.heightAt(...at(a, o)), k = cell(...at(a, o)); lo = Math.min(lo, h); hi = Math.max(hi, h); if (!ok(k) || wet(k) > 0.15) bad++; } if (bad || hi - lo > 1.5) continue;
    const inWay = [...near.map((t) => [t[0], t[1], t[2] + 0.35]), ...others.map((o) => [o.x, o.z, o.size * 0.45])].filter(([x, z, w]) => { const dx = x - s.x, dz = z - s.z, a = dx * C - dz * F, o = dx * F + dz * C; return Math.abs(a) < 4 + w && o > -r - w && o < r + 3.4 + w; }).length; if (inWay > 1) continue;
    const open = near.filter((t) => { const dx = t[0] - s.x, dz = t[1] - s.z, o = dx * F + dz * C, a = dx * C - dz * F; return o > 0 && o < 26 && Math.abs(a) < 3 + o * 0.7; }).length, down = L.heightAt(s.x, s.z) - g0, score0 = 2 - 0.12 * open - 0.8 * inWay + 0.9 * clamp(down, -0.8, 0.8) - 0.8 * (hi - lo);
    for (let k = 0; k < 26; k++) {
      const more = [], side = (sgn) => { let a = 0; for (let j = 0; j < 2; j++) { const size = s.size * mix(0.66, 1.02) * (j ? 0.85 : 1); a += sgn * (j ? 0.4 : 0.5) * (size + (j ? 0 : s.size * 0.2)) * mix(0.75, 0.95); more.push([a, -mix(-0.05, 0.3) * size + (s.size - size) * 0.25, size, rnd()]); } }; side(1); side(-1); more.push([mix(-0.4, 0.4) * s.size, -mix(0.5, 0.8) * s.size, s.size * mix(0.8, 1.1), rnd()]);
      const site = { n: s.n, ore: 'iron', front, long: 6.2, at: 0, face: r, more }, M = withSites(L, [site]), S = M.sites[0], W = seamOf(M, S); let was = null, jump = 0, gone = 0, low = 0, far = 0, near1 = 9, foot = 0; for (let a = -3.1; a <= 3.11; a += 0.1) { const y = W.mid(a), o = W.rock(a, y); if (o < -8) { gone++; continue; } if (was != null) jump = Math.max(jump, Math.abs(o - was)); was = o; foot = Math.max(foot, Math.abs(y - L.heightAt(...W.spot(a, o + 0.75)) - 0.7)); far = Math.max(far, o); near1 = Math.min(near1, o); if (W.rock(a, y + 0.42) < -8) low++; if (W.rock(a, y - 0.35) - o > 0.35 || W.rock(a, y - 0.55) - o > 0.45) low += 0.5; }
      const stray = more.filter(([a, o, size]) => near.some((t) => Math.hypot(t[0] - at(a, o)[0], t[1] - at(a, o)[1]) < size * 0.42 + t[2])).length, stone = stoneAt(M, S.stones[1]); void stone; const score = score0 - gone * 0.6 - low * 0.12 - 1.6 * Math.max(0, jump - 0.22) - 0.7 * (far - near1) - 0.5 * stray - 2 * Math.max(0, foot - 0.12); if (!best || score > best.score) best = { score, site: { ...site, face: Math.round(far * 100) / 100 }, gone, jump, low, open, foot, spread: far - near1, rise: W.rise };
    }
  }
  return (q.laid = best && best.gone === 0 && best.jump < 0.6 && best.foot < 0.32 && best.low < 14 && Math.abs(best.rise) < 0.2 ? best : null);
}
// ---- chosen: for each landing place one of each, a place that serves two of them before one that serves one, and none near another ----
const FROM = { iron: [150, 330], copper: [320, 680], sulfur: [520, 1000] }, kept = [];
for (const ore of ['iron', 'copper', 'sulfur']) { const [lo, hi] = FROM[ore]; const want = new Set(used.map((_, i) => i)); while (want.size) {
  const L1 = cand.map((q) => { const serves = [...want].filter((i) => q.d[i] >= lo && q.d[i] <= hi); return { q, serves, pre: 1.8 * fit[ore](q) + 1.3 * serves.length - 2 * Math.max(0, 3.2 - q.s.size) - 0.0012 * Math.min(...serves.map((i) => q.d[i])) }; }).filter((e) => e.serves.length && kept.every((k) => Math.hypot(k.s.x - e.q.s.x, k.s.z - e.q.s.z) > 80) && e.serves.every((i) => ore === 'iron' || kept.some((k) => k.q.d[i] < e.q.d[i] - 60 && k.serves.includes(used[i].i))) && used.every((_, i) => ore === 'iron' || e.q.d[i] > 190)).sort((a, b) => b.pre - a.pre).slice(0, 24);
  if (!L1.length) { say(ore, 'none for landing places', [...want].map((i) => used[i].i).join(' ')); break; }
  let pick = null; for (const e of L1) { const l = lay(e.q); if (!l) continue; const v = e.pre + 0.6 * l.score; if (!pick || v > pick.v) pick = { v, e, l }; } if (!pick) { say(ore, 'none that can be laid for', L1[0].serves.map((i) => used[i].i)); for (const i of L1[0].serves) want.delete(i); continue; }
  const { e, l } = pick; for (const i of e.serves) want.delete(i); kept.push({ s: e.q.s, ore, l, q: e.q, serves: e.serves.map((i) => used[i].i) }); say(ore, 'n', e.q.s.n, 'for', e.serves.map((i) => `${used[i].i}: ${Math.round(e.q.d[i])} m`).join(', '), 'size', e.q.s.size.toFixed(1), 'cliff', e.q.cliff.toFixed(2), 'rock', e.q.rock.toFixed(2), 'water', e.q.water.toFixed(2), 'high', e.q.high.toFixed(0), 'trees', e.q.trees, 'face', l.score.toFixed(2), 'jump', l.jump.toFixed(2), 'spread', l.spread.toFixed(2), 'low', l.low, 'open', l.open, 'rise', l.rise.toFixed(2), 'foot', l.foot.toFixed(2));
} }
// ---- the broken pieces at its foot ---- small ones close in under the face, larger ones past its ends
const R = (v, k = 100) => Math.round(v * k) / k; for (const { ore, l, s } of kept) {
  const S = l.site, M = withSites(L, [S]), W = seamOf(M, M.sites[0]), bits = []; for (let k = 0; k < 13; k++) { const far = k >= 8, a = far ? (k % 2 ? 1 : -1) * mix(3.3, 4.8) : mix(-3.1, 3.1), size = far ? mix(0.5, 1.15) : mix(0.28, 0.46), o = W.rock(clamp(a, -3.1, 3.1), W.foot(a) + 0.2), out = far ? mix(-0.4, 1.4) + (o > -8 ? o * 0.5 : 0) : (o > -8 ? o : S.face) + size * 0.08 + mix(-0.05, 0.06); bits.push([R(a), R(out), R(size), R(rnd(), 1e4)]); }
  console.log(`  { ore: '${ore}', n: ${s.n}, front: ${R(S.front, 1e4)}, long: ${S.long}, at: 0, face: ${S.face}, more: ${JSON.stringify([...S.more.map(([a, o, z, q]) => [R(a), R(o), R(z), R(q, 1e4)]), ...bits])} },`);
}
