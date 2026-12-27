// A LUMP KNOCKED OUT OF THE ROCK: it jumps out of the seam, falls before it, hops once or twice and lies still. Plain arithmetic, no page (tests/ore.test.mjs).
//   const L = hop({ from: [x, y, z], out, i, n, size, floor, boots })     the i-th of n, `out` the way the rock faces; L.step(dt): L.x, L.y, L.z, L.turn (three turns), L.t; boots: [{ x, z }] nobody's feet are lain on
export const HOP = { lie: 1.05, fall: 9.8 };          // (seconds from the last blow till they lie and the light comes for them; metres a second a second)
const part = (v) => v - Math.floor(v);
export function hop({ from, out, i, n, size, floor, boots = [] }) {
  const u = part(i * 0.618 + 0.21), w = part(i * 0.414 + 0.37), side = ((i + 0.5) / n - 0.5) * 1.5, a = out + side * 0.75, wait = 0.02 * i, v = 0.75 + 0.55 * u; let vx = Math.sin(a) * v, vz = Math.cos(a) * v, vy = 0.5 + 0.8 * w, spin = [(u - 0.5) * 9, (w - 0.5) * 6, (part(u * 7.1) - 0.5) * 9];
  const L = { x: from[0] + Math.cos(out) * side * 0.22, y: from[1] + (w - 0.5) * 0.16, z: from[2] - Math.sin(out) * side * 0.22, turn: [u * 6, w * 6, u * 4], t: 0, size, gone: 0, still: false, step(dt) {
    for (let left = dt; left > 1e-6;) {
      const d = Math.min(left, 1 / 120); left -= d; if ((L.t += d) < wait || L.still) continue; vy -= HOP.fall * d; L.x += vx * d; L.y += vy * d; L.z += vz * d; for (let k = 0; k < 3; k++) L.turn[k] += spin[k] * d;
      // (off anyone's boots, never on them)
      for (const b of boots) { const dx = L.x - b.x, dz = L.z - b.z, far = Math.hypot(dx, dz), room = 0.34 + size * 0.4; if (far < room && L.y - floor(L.x, L.z) < 0.5) { const ux = far > 1e-6 ? dx / far : Math.cos(out), uz = far > 1e-6 ? dz / far : -Math.sin(out); L.x = b.x + ux * room; L.z = b.z + uz * room; const on = vx * ux + vz * uz; if (on < 0) { vx -= ux * on; vz -= uz * on; } } }
      const g = floor(L.x, L.z) + size * 0.36; if (L.y < g) { L.y = g; if (Math.abs(vy) < 0.5) { L.still = true; continue; } vy *= -0.26; vx *= 0.45; vz *= 0.45; spin = spin.map((s) => s * 0.4); }
    }
  } }; return L;
}
