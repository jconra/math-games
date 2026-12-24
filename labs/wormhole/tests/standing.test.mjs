// CUT THINGS STAND: what the ball leaves of a thing in the closet, the store room, the pump room, the fabricator lab, the
// capacitor room and the conference room stands believably, half its foot and more still under it, or it is fixed to the wall or
// to its neighbour (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, kept, sideOf } from '../plan.js';
import { building } from '../building.js';
import { boxOf, isHung } from '../stands.js';
import { GAS } from '../rooms/store.js';
const S = PLAN.sphere, B = building(), here = (id) => B.rooms.find((r) => r.id === id).pieces, kind = (p) => p.piece + ':' + (p.variant || '').split(' ')[0];
// a box the ball passes through: how much of its foot it keeps, and whether the middle of what is left is over what is left of the foot
export function left([x0, x1, z0, z1, y0, y1], n = 24) {
  let foot = 0, all = 0, cx = 0, cz = 0; const at = (a, b, i) => a + (b - a) * (i + 0.5) / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const x = at(x0, x1, i), z = at(z0, z1, k); if (kept(S, x, y0, z)) foot++; for (let j = 0; j < n; j++) if (kept(S, x, at(y0, y1, j), z)) { all++; cx += x; cz += z; } }
  return { foot: foot / n / n, over: all > 0 && kept(S, cx / all, y0, cz / all) };
}
// (flat on the floor; and what holds each of the others)
const FLAT = new Set(['confRug:grey', 'labDrain:long']), HELD = { 'storeShelf:coils': 'storeBracket on the wall, a rail on the floor, its own near posts', 'storeGas:four': 'chained to the rail on the wall', 'labStand:steel': 'the plinth under its drawers', 'confTable:long': 'the whole foot at its near end' };
test('every cut thing has half its foot left and its weight over it, or something that holds it', () => {
  let seen = 0; for (const id of ['closet', 'store', 'pump', 'fab', 'cap', 'conf']) for (const p of here(id)) {
    const b = boxOf(p); if (!b || isHung(p) || FLAT.has(kind(p)) || HELD[kind(p)] || sideOf(S, b[0], b[4], b[2], b[1], b[5], b[3]) !== 0) continue;
    const q = left(b); seen++; assert.ok(q.foot >= 0.5 && q.over, `${id}: ${kind(p)} at ${p.cell} keeps ${Math.round(q.foot * 100)}% of its foot`);
  }
  assert.ok(seen >= 8, 'some are cut: ' + seen);
});
test('the coil shelf is held by the wall where the ball took its far posts', () => {
  const shelf = here('store').find((p) => p.variant === 'coils'), hold = here('store').find((p) => p.piece === 'storeBracket'), c = (p) => p.cell[0] + (p.off?.[0] || 0); assert.ok(Math.abs(c(shelf) - c(hold)) < 1e-6);
  // (the near upright whole from its foot up; the far one still there under the top shelf)
  const x = c(hold); assert.ok(kept(S, x - 0.31, 0.42, 6.25) && kept(S, x + 0.31, 1.9, 6.25)); assert.ok(kept(S, x - 0.28, 0.74, 7), 'an arm under the shelf\'s whole depth');
});
test('no bottle\'s top is left hanging with no foot, and one of them is cut open', () => {
  const g = here('store').find((p) => p.piece === 'storeGas'), cx = g.cell[0] - (g.off?.[0] || 0), z = 10 - 0.22 - 0.165; let cut = 0; assert.equal(GAS.length, 4);
  for (const u of GAS) { const x = cx - u, ring = (y, r) => Array.from({ length: 48 }, (_, i) => kept(S, x + Math.cos(i * Math.PI / 24) * r, y, z + Math.sin(i * Math.PI / 24) * r)).filter(Boolean).length / 48; const foot = ring(0.05, 0.115), any = [0.3, 0.6, 0.9, 1.2, 1.26].some((y) => ring(y, 0.115) > 0) || ring(1.5, 0.03) > 0; assert.ok(foot > 0.5 || !any, `the bottle at ${x.toFixed(2)}: foot ${foot}`); if (foot > 0 && foot < 1) cut++; }
  assert.equal(cut, 1);
});
test('the end of the conference table the ball keeps has a whole foot under it', () => {
  const t = here('conf').find((p) => p.piece === 'confTable'), b = boxOf(t), mid = (b[2] + b[3]) / 2 + 2.6; for (const x of [-0.5, 0.5]) for (const z of [mid - 0.26, mid + 0.26]) assert.ok(kept(S, x, 0, z), `${x},${z}`);
});
test('the drawers under the cut fabricator stand on the floor', () => {
  const s = here('fab').filter((p) => p.piece === 'labStand').map(boxOf).sort((a, b) => a[0] - b[0])[0], cx = (s[0] + s[1]) / 2, cz = (s[2] + s[3]) / 2; let n = 0; for (let i = 0; i < 20; i++) for (let k = 0; k < 20; k++) n += kept(S, cx - 0.2 + 0.72 * (i + 0.5) / 20, 0, cz - 0.26 + 0.53 * (k + 0.5) / 20); assert.ok(n > 200, n / 4 + '% of the plinth');
});
