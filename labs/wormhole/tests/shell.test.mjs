// The shell, the cut's small faults and the page: the roof tanks, the stair huts, the signs' letters, the windows' places, the walk's
// turn (node --test labs/wormhole/tests/*.test.mjs). What needs a screen (what is inside a cut cabinet) is looked at, not tested here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, kept, TURN, walkAt, walkTimes } from '../plan.js';
import { building, TANK, TANKS, waterLeft, WELL } from '../building.js';
import { LETTERS, STENCILS } from '../words.js';
import { freeSpot } from '../windows.js';
const S = PLAN.sphere, src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('no water stands in a tank higher than the lowest place its side is gone, and none where its floor is open', () => {
  assert.equal(TANKS.length, 3); assert.equal(waterLeft(S, ...TANKS[0]), null, 'the plan\'s ball opens the first tank to its floor: empty'); for (const t of TANKS.slice(1)) assert.equal(waterLeft(S, ...t), TANK.full);
  let some = 0; for (let r = 8; r <= 17; r += 0.3) for (let y = 0; y <= 7; y += 1.7) for (const x of [-6, 0, 5]) for (const [tx, tz] of TANKS) {
    const B = { r, x, y, z: x / 2 }, w = waterLeft(B, tx, tz), side = Array.from({ length: 72 }, (_, i) => [tx + TANK.r * Math.cos(i * Math.PI / 36), tz + TANK.r * Math.sin(i * Math.PI / 36)]);
    const open = []; for (let h = TANK.floor; h <= TANK.full; h += 0.05) if (side.some(([a, b]) => !kept(B, a, h, b))) open.push(h);
    if (w != null) { assert.ok(!open.some((h) => h < w - 0.06), `r ${r} y ${y}: water at ${w}, open at ${open[0]}`); if (w < TANK.full) some++; } else assert.ok(open.length, `r ${r} y ${y}: a tank whose side is whole keeps its water`);
  }
  assert.ok(some > 5, 'some of them part full: ' + some);
});
test('the stairs of both huts go down through a hole in the roof as large as their well, and nowhere else is there one', () => {
  const B = building(), huts = B.rooms.find((r) => r.id === 'top').pieces.filter((p) => p.variant === 'hut'), holes = B.rooms.find((r) => r.id === 'roof').pieces.filter((p) => p.variant.includes(' ')).map((p) => { const [a, b, c, d] = p.variant.split(' ').slice(1).map(Number); assert.ok(a >= -1 && b <= 1 && c >= -1 && d <= 1 && a < b && c < d); return [p.cell[0] + a, p.cell[0] + b, p.cell[1] + c, p.cell[1] + d]; });
  assert.equal(huts.length, 2); let area = 0; for (const [a, b, c, d] of holes) area += (b - a) * (d - c);
  const [x0, x1, z0, z1] = WELL.at; assert.ok(Math.abs(area - 2 * (x1 - x0) * (z1 - z0)) < 0.01, 'the holes come to ' + area);
  for (const h of huts) { const t = h.turn === 2 ? -1 : 1, x = h.cell[0] + t * (h.off?.[0] || 0), z = h.cell[1] + t * (h.off?.[2] || 0); for (const [u, v] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) { const e = 0.01, k = h.turn === 2 ? -1 : 1, qx = x + k * (u + (u === x0 ? e : -e)), qz = z + k * (v + (v === z0 ? e : -e)); assert.ok(holes.some(([a, b, c, d]) => qx > a && qx < b && qz > c && qz < d), `${u},${v}`); } }
  // (five steps a person can walk, over the ceiling of the room below and inside the hut's walls)
  const rise = (4 - WELL.y) / 5; assert.ok(rise > 0.13 && rise < 0.2 && WELL.go >= 0.24 && WELL.go < 0.35); assert.ok(WELL.y > 3.155 && x0 > -1.44 && x1 < 1.44 && z0 > -1.34 && z1 < 1.34 && x1 - x0 > 5 * WELL.go + 0.6, 'and room to stand at the foot');
});
test('the signs\' letters are whole: nothing is cut out of them, no word is squeezed thin, and they are drawn by how much they cover', () => {
  const s = src('signs.js'); assert.equal((s.match(/clearRect/g) || []).length, 1, 'only the word that was there before is cleared'); assert.ok(!/bridges, as the kit/.test(s)); assert.match(s, /mat\.transparent = true; mat\.alphaTest = 0\.0\d/); assert.match(src('main.js'), /smoothLetters\(set\.decal\); smoothLetters\(set\.decalInst\)/);
  assert.ok(LETTERS.thin >= 0.7 && LETTERS.thin <= 1 && LETTERS.most > 92 && LETTERS.most <= 128); for (const [, w] of STENCILS) assert.ok(w.length <= 13, w);
});
test('a window opens clear of the strip, the menu and the windows already open, at every width; or it is told there is no room', () => {
  let seed = 5; const R = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; }, clear = (a, b) => a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h; let put = 0, none = 0;
  for (let i = 0; i < 1500; i++) {
    const W = Math.round(R(720, 1950)), H = Math.round(R(480, 1100)), boxes = [{ x: 0, y: 0, w: W - 262, h: R(43, 150) }, { x: W - 244, y: 8, w: 236, h: 130 }];
    for (let k = 0; k < 4; k++) { const h = R(120, 460), q = freeSpot(340, h, boxes, W, H); if (!q) { none++; break; } const mine = { x: q.x, y: q.y, w: 340, h: Math.min(h, q.h) }; put++; assert.ok(q.x >= 0 && q.x + 340 <= W && q.y >= 0 && q.y + mine.h <= H + 0.01); assert.ok(q.h >= Math.min(h, 200)); for (const b of boxes) assert.ok(clear(mine, b), `${W} x ${H}: ${JSON.stringify([mine, b])}`); boxes.push(mine); }
  }
  assert.ok(put > 3000 && none > 20, put + ' / ' + none); assert.equal(freeSpot(340, 300, [], 300, 700), null, 'wider than the screen');
  // (a box lower down: the window is told how high it may be over it)
  assert.deepEqual(freeSpot(340, 400, [{ x: 0, y: 300, w: 400, h: 400 }], 360, 700), { x: 8, y: 8, h: 284 });
});
test('turning round from the window takes nearly five seconds: never faster than 60 degrees a second, and it starts and ends gently', () => {
  const s = src('main.js'), long = +s.match(/const TURN_FOR = ([\d.]+);/)[1]; assert.match(s, /walk\.t \+= dt \* pace\(walk\.t\)/); assert.match(s, /t >= T\.turn && t < T\.door \? TURN \/ TURN_FOR : 1/);
  for (const after of [false, true]) { const T = walkTimes(after), speed = []; for (let t = 0; t < long; t += 1 / 60) { const a = walkAt(T.turn + t * TURN / long, after), b = walkAt(T.turn + (t + 1 / 60) * TURN / long, after); speed.push(Math.abs(b.yaw - a.yaw) * 60 * 180 / Math.PI); } assert.ok(Math.max(...speed) < 60, 'at most ' + Math.max(...speed)); assert.ok(speed[0] < 2 && speed.at(-3) < 3, [speed[0], speed.at(-3)].join()); }
});
