// WHAT STOPS A WALKER, indoors and out: the lab's walls, doors and furniture (pi-nebula/src/walls.js, as the station's), the trunks and
// the animals (labs/dino/walk.js), water deeper than the waist and ground too steep. The land file's boulders do not: nothing draws
// them yet, and nobody is stopped by what cannot be seen. Plain arithmetic, no page (tests/stops.test.mjs).
//   const W = makeWays({ walls, land })   land(): the island, or null while the lab is still in its yard: { near(x, z, r), waterDepthAt, heightAt }
//   W: the walls as they are, but W.move(pos, dx, dz, r) meets the things outside too, and W.reach(from, dir, len) (a camera's line)
//   stops at a trunk and at an animal; W.wading(x, z): how deep the water stands (m); W.clear(ax, az, bx, bz): could someone walk straight there
import { step, things, inside, BODY } from '../../labs/dino/walk.js?v=1';
// waist: metres of water that stop you; slow: how much of your pace is left at that depth; steep: metres up for each metre along
export const OUT = { waist: 1.0, slow: 0.45, steep: 1.15, round: 4, tall: 0.45 };
export const paceIn = (depth) => 1 - (1 - OUT.slow) * Math.max(0, Math.min(1, (depth - 0.08) / (OUT.waist - 0.08)));
// may a step end here? from, to: [x, z]; both read off the land
export function mayStand(land, x0, z0, x, z) {
  const up = land.heightAt(x, z) - land.heightAt(x0, z0), l = Math.hypot(x - x0, z - z0), deep = land.waterDepthAt(x, z);
  if (deep > OUT.waist && deep > land.waterDepthAt(x0, z0) - 1e-6) return false;       // (someone too deep already may always go back to the shallows)
  return up <= l * OUT.steep + 0.02;
}
// how far a line goes before a thing stops it: s { x, z, r, heading, half, top (its height, the world's; left out: as high as you like) }
export function lineTo(s, from, dir, len) {
  const flat = Math.hypot(dir.x, dir.z); if (flat < 1e-4) return len;
  if (inside(s, from.x, from.z, 0)[0] > 0) return len;                               // (a head brushing it: not counted)
  const n = Math.ceil(len / 0.1); for (let i = 1; i <= n; i++) { const t = len * i / n; if (s.top != null && from.y + dir.y * t > s.top) continue; if (inside(s, from.x + dir.x * t, from.z + dir.z * t, 0.12)[0] > 0) return len * (i - 1) / n; }
  return len;
}
export function makeWays({ walls, land }) {
  // (what is near, asked once a frame for each place it is asked of)
  let kept = []; const near = (L, x, z) => { for (const k of kept) if (Math.hypot(k.x - x, k.z - z) < 1.5) return k; const n = L.near(x, z, OUT.round + 3), s = things(n); n.animals.filter((a) => a.air < 2).forEach((a, i) => { s[n.trunks.length + i].top = a.y + Math.max(0.3, a.long * OUT.tall); }); const k = { x, z, shapes: s }; kept.push(k); return k; };
  const W = Object.create(walls);
  W.newFrame = () => { kept = []; };
  W.near = (x, z) => { const L = land(); return L ? near(L, x, z).shapes : []; };
  W.wading = (x, z) => { const L = land(); return L ? Math.max(0, L.waterDepthAt(x, z)) : 0; };
  W.move = (pos, dx, dz, r, doorsOpen) => {
    const L = land(); if (!L) return walls.move(pos, dx, dz, r, doorsOpen);
    const x0 = pos.x, z0 = pos.z, y0 = pos.y, k = paceIn(L.waterDepthAt(x0, z0)); dx *= k; dz *= k;
    const [x, z] = step(x0, z0, dx, dz, near(L, x0, z0).shapes);
    // (the whole step; if water or a slope stops it, its two halves one at a time, so a walker slides along a bank)
    for (const [ax, az] of [[x - x0, z - z0], [x - x0, 0], [0, z - z0]]) {
      if (Math.abs(ax) + Math.abs(az) < 1e-7) continue;
      const got = walls.move(pos, ax, az, r, doorsOpen);
      if (mayStand(outsideOf(L, walls, y0), x0, z0, pos.x, pos.z)) return got;
      pos.set(x0, y0, z0);
    }
    return 0;
  };
  // (indoors the lab's floor is what is stood on, not the land under it)
  const outsideOf = (L, w, y) => ({ waterDepthAt: L.waterDepthAt, heightAt: (x, z) => w.floorAt(x, z, y + 0.6, 1.6) ?? L.heightAt(x, z) });
  W.reach = (from, dir, len) => { let t = walls.reach(from, dir, len); const L = land(); if (!L) return t; for (const s of near(L, from.x, from.z).shapes) t = Math.min(t, lineTo(s, from, dir, t)); return t; };
  // could someone walk straight from a to b? felt every 30 cm at the height of the floor there. y: how high the feet are at a (left out: on
  // the ground; inside the lab it must be given, for the highest floor there is the roof)
  W.clear = (ax, az, bx, bz, y = null) => {
    const L = land(), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.3)); if (l > 14) return false;
    let f = y ?? (L ? L.heightAt(ax, az) : walls.floorAt(ax, az, Infinity, Infinity)), px = ax, pz = az; const shapes = L ? near(L, ax, az).shapes : [];
    for (let i = 1; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, g = walls.floorAt(x, z, (f ?? 0) + 0.7, 1.6);
      if (g == null || !walls.free(x, g, z)) return false; f = g;
      if (L) { if (L.waterDepthAt(x, z) > OUT.waist * 0.8 || !mayStand(outsideOf(L, walls, g), px, pz, x, z)) return false; if (shapes.some((s) => inside(s, x, z, BODY)[0] > 0)) return false; }
      px = x; pz = z;
    }
    return true;
  };
  return W;
}
// the nearest spot to (x, z) where someone can stand (a saved game: an animal may have come to stand where you were): ok(x, z) says; or null
export function spotNear(x, z, ok, far = 8) { if (ok(x, z)) return [x, z]; for (let r = 0.4; r <= far; r += 0.4) for (let k = 0, n = Math.ceil(r * 8); k < n; k++) { const a = k / n * Math.PI * 2, p = [x + Math.sin(a) * r, z + Math.cos(a) * r]; if (ok(...p)) return p; } return null; }
export const roomFor = (W, land, y = null) => (x, z) => { const f = y ?? land.heightAt(x, z); return land.waterDepthAt(x, z) < OUT.waist * 0.9 && !W.near(x, z).some((s) => inside(s, x, z, BODY + 0.05)[0] > 0) && W.free(x, W.floorAt(x, z, f + 0.6, 1.6) ?? f, z); };
