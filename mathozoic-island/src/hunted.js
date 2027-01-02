// A SMALL ANIMAL BROUGHT DOWN IS FOOD (danger.js; Adventure and Scary, never Friendly): one press beside it, and it goes up in the light into your pack. No blood, no cutting up; a big one is left to the
// island, which eats it. What brought it down is others' (isle.hit).          const H = makeHunted(G, { M, may, tell })          H.on(e) 'falls', of isle.minds      the rest is gather.js's `more`      meatOf(kg) how much it gives
import * as THREE from 'three';
import { DANGER } from './rules_danger.js?v=12';

export const meatOf = (kg, R = DANGER.meat) => (kg > R.big ? 0 : Math.max(1, Math.min(R.most, Math.round(kg / R.kg))));
export function makeHunted(G, { M, may, tell, had = null }) {
  const { isle, carry } = G; let next = 1; const L = (Array.isArray(had) ? had : []).filter((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite) && q[2] > 0).slice(0, 6).map(([x, z, n]) => ({ id: next++, x, z, n, t: -1e9 }));          // (what still lay there when the page was closed)
  const H = {
    list: L, on(e) { const n = meatOf(e.kg); if (n && may()) { L.push({ id: next++, x: e.x, z: e.z, n, t: performance.now() }); if (L.length > 6) L.shift(); G.saved(); } },
    plain: () => L.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2), q.n]),
    here(p, out) { for (const q of L) if (performance.now() - q.t > 1600 /* (it has lain down) */ && Math.hypot(q.x - p.x, q.z - p.z) < 5) out.push({ kind: 'meat', id: 'meat ' + q.id, q, x: q.x, z: q.z, r: 0.35, reach: 1.8, last: 0, use: true, by: H }); },
    sign(t, S) { S.text = 'Take the meat'; S.at = new THREE.Vector3(t.q.x, isle.heightAt(t.q.x, t.q.z) + 0.75, t.q.z); return S; },
    use(t) { const i = L.indexOf(t.q), n = carry.fits('meat', t.q.n); if (i < 0) return; if (!n) { carry.full(); return; } t.q.n -= n; if (t.q.n <= 0) L.splice(i, 1);          // (what did not fit lies there still)
      carry.take('meat', n, [new THREE.Vector3(t.q.x, isle.heightAt(t.q.x, t.q.z) + 0.3, t.q.z)]); if (t.q.n <= 0) M.taken(t.q.x, t.q.z); tell({ what: 'meat', n }); G.saved(); },
    before() { return null; }, mate() { return null; }, update() {}, busy: false,
  }; return H;
}
