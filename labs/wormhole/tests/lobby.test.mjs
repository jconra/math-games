// The lobby: for looks, seen through its glass on the walk, and none of it left after the experiment (node --test
// labs/wormhole/tests/*.test.mjs). How it looks is looked at, not tested.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, FOOT, inFoot, roomOf, sideOf, walkAt, walkTimes } from '../plan.js';
import { building } from '../building.js';
import { PORTALS, seen, roomAt } from '../see.js';
import { crowded } from '../stands.js';
import { parts } from '../rooms/lobby.js';
const B = building(), at = (id) => B.rooms.find((r) => r.id === id).pieces, L = roomOf('lobby'), S = PLAN.sphere, [IN, OUT] = PLAN.fronts, MID = (IN.from + IN.to) / 2;

test('the whole of it is outside the ball, its roof, its floor, its canopy and its path too: nothing of it is left to float', () => {
  assert.equal(sideOf(S, L.x[0] - 0.25, -6, L.z[0] - 0.25, L.x[1] + 20, 9, L.z[1] + 0.25), -1); const far = (p) => Math.hypot(p.cell[0], p.cell[1]) - S.r;
  for (const id of ['lobby', 'ceil:lobby', 'front']) { assert.ok(at(id).length > 0, id); for (const p of at(id)) assert.ok(far(p) > 5, `${id}: ${p.piece} at ${p.cell}`); }
  // (and with a metre and more to spare for the hallway's own glass doors and sign)
  for (const p of at('hall').filter((q) => /^(lobby|hallOver)/.test(q.piece))) assert.ok(far(p) > 5, p.piece);
});
test('two glass fronts in line, one at the end of the first hallway and one to the yard, each drawn once from either side, and nothing of a wall in their glass', () => {
  assert.deepEqual([IN.a, IN.b, OUT.a, OUT.b], ['hall', 'lobby', 'lobby', 'out']); assert.deepEqual([IN.from, IN.to], [OUT.from, OUT.to]); assert.equal(IN.at, PLAN.hall.outer.x[1]); assert.equal(OUT.at, L.x[1]);
  for (const w of PLAN.fronts) for (const [id, turn] of [[w.a, 3], [w.b === 'out' ? 'front' : w.b, 1]]) {
    const here = at(id).filter((p) => Math.abs(p.cell[0] - w.at) < 0.01 && p.cell[1] > w.from + 0.01 && p.cell[1] < w.to - 0.01), glass = here.filter((p) => ['lobbyGlass', 'lobbyFront'].includes(p.piece)); assert.equal(glass.length, 1, id + ' at ' + w.at); assert.equal(glass[0].turn, turn); assert.deepEqual(glass[0].cell, [w.at, MID]);
    assert.deepEqual(here.filter((p) => ['wall', 'labWall1', 'rib', 'labCore', 'labSkin'].includes(p.piece)).map((p) => id + ' ' + p.piece + ' at ' + p.cell), []);
  }
  // (the outside of the building goes on round it without a gap: a skin or the front on every two metres of its three free sides, none between it and the hallway)
  const skin = at('skin').filter((p) => p.piece === 'labSkin').map((p) => p.cell.join()); for (const x of [19, 21, 23]) for (const z of L.z) assert.ok(skin.includes([x, z].join()), [x, z].join()); assert.ok(skin.includes([24, -5].join())); for (const z of [-9, -7, -5]) assert.ok(!skin.includes([18, z].join())); assert.ok(skin.includes([18, -3].join()));
});
test('it has its counter, its mat, a plant, its picture and the lab\'s name inside; the name, a canopy and a path outside; and its own name over the end of the hallway', () => {
  for (const k of ['lobbyCounter', 'lobbyMat', 'confPlant', 'lobbyName', 'lobbySofa', 'lobbyPicture', 'lobbyModel']) assert.equal(at('lobby').filter((p) => p.piece === k).length, 1, k); assert.deepEqual(at('front').map((p) => p.piece).sort(), ['lobbyCanopy', 'lobbyFront', 'lobbyPath']);
  const o = at('hall').filter((p) => p.piece === 'hallOver'); assert.equal(o.length, 1); assert.deepEqual([o[0].cell, o[0].turn, o[0].variant], [[18, MID], 3, 'lobby']); assert.ok(FOOT.length === 3 && inFoot(21, -7) && !inFoot(21, -3)); assert.equal(roomAt(21, -7).id, 'lobby');
  for (const k of Object.keys(parts)) assert.ok(B.rooms.some((r) => r.pieces.some((p) => p.piece === k)), k + ' is used');
});
test('nothing stands before its glass doors, inside or in the hallway, and a thing that did would be found', () => {
  for (const [id, room, x, turn] of [['lobby', L, 19.2, 1], ['lobby', L, 22.8, 3], ['hall', PLAN.hall, 17.2, 3]]) { const said = (more) => crowded(room, [...at(id), ...more]).filter((s) => /glass doors/.test(s)); assert.deepEqual(said([]), []); assert.equal(said([{ piece: 'crate', cell: [x, -8], turn, variant: 'small' }]).length, 1, id + ' ' + x); }
});
// a camera's view, 16 numbers by columns: from `e` toward `a`, 66 degrees high
const view = (e, a) => { const nm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], z = nm(e.map((v, i) => v - a[i])), x = nm(cr([0, 1, 0], z)), y = cr(z, x), f = 1 / Math.tan(66 * Math.PI / 360), n = 0.05, r = 200, R = [x, y, z].map((q) => [...q, -dt(q, e)]), rows = [R[0].map((v) => v * f / 1.78), R[1].map((v) => v * f), R[2].map((v, i) => v * (n + r) / (n - r) + (i === 3 ? 2 * n * r / (n - r) : 0)), R[2].map((v) => -v)], M = []; for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) M.push(rows[q][c]); return M; };
const look = (e, a, o = {}) => { const v = seen({ eye: { x: e[0], y: e[1], z: e[2] }, pm: view(e, a), shut: () => true, ...o }); return { out: v.out, yard: !!v.yard, rooms: [...v.rooms].sort().join() }; };
test('what shows through its glass is drawn, and only then: from the hallway the lobby and the yard, from the yard the lobby and the hallway', () => {
  assert.equal(PORTALS.filter((p) => p.b === 'lobby' || p.a === 'lobby').length, 2);
  const on = look([0, 1.65, -8], [18, 1.4, -8]); assert.ok(on.out && on.yard && /hall,lobby/.test(on.rooms), JSON.stringify(on)); const back = look([0, 1.65, -8], [-18, 1.4, -8]); assert.ok(!back.out && !/lobby/.test(back.rooms), JSON.stringify(back));
  const south = look([16, 1.65, 2], [16, 1.4, 12]); assert.ok(!south.out && !/lobby/.test(south.rooms)); const yard = look([34, 1.7, -8], [20, 1.6, -8]); assert.ok(yard.out && !yard.yard && /hall/.test(yard.rooms) && /lobby/.test(yard.rooms), JSON.stringify(yard));
  for (const e of [[-30, 2, 0], [0, 2, 40], [10, 2, -30]]) assert.equal(look(e, [0, 2, 0]).rooms, '', e.join()); assert.ok(!/out/.test(look([20, 1.65, -8], [24, 1.6, -8]).rooms));
});
test('on the walk its doors come nearer for ten seconds and more, straight ahead, and nobody goes in', () => {
  const T = walkTimes(); let n = 0; for (let t = 0; t <= T.end; t += 0.1) { const { pos: [x, , z], yaw } = walkAt(t); assert.ok(x < IN.at - 1, 'at ' + t); if (Math.abs(z - MID) < 0.6 && x < 17) { const to = [IN.at - x, MID - z], d = Math.hypot(...to); if ((-Math.sin(yaw) * to[0] - Math.cos(yaw) * to[1]) / d > 0.95) n += 0.1; } } assert.ok(n > 9.5, n.toFixed(1) + ' s');
});
