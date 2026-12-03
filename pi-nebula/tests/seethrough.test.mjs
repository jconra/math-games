// WHICH ROOMS ARE SEEN, THROUGH THE OPENINGS AS A PERSON SEES (polish 1; kit/seethrough.js, which kit/layout.js
// updateZones draws the station's rooms by). A plain camera (a projection times a view, by columns as three.js keeps
// them) down a made-up hallway: a hangar at its end, rooms past the hangar, a room off the hallway's side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomsSeen, screenRect, cut, SCREEN, ZONE_MARGIN } from '../kit/seethrough.js';

// (a camera: fov degrees, the screen's width over its height; from `eye` looking at `at`)
function camera(eye, at, fov = 70, aspect = 16 / 9, near = 0.1, far = 500) {
  const f = 1 / Math.tan((fov * Math.PI / 180) / 2);
  const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const E = [eye.x, eye.y, eye.z], z = nrm(sub(E, [at.x, at.y, at.z])), x = nrm(crs([0, 1, 0], z)), y = crs(z, x);
  const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, E), -dot(y, E), -dot(z, E), 1];
  const M = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) M[c * 4 + r] += P[k * 4 + r] * V[c * 4 + k];
  return M;
}
// THE PLACE: a hallway 2 m wide along +z from 0 to 20, its doorway at its end into a hangar (z 20 to 40, 40 m wide); in
// the hangar's far wall two doorways, one straight down the hallway's line (to 'ahead') and one 15 m to the side (to
// 'aside'); a room off the hallway's side at z 1, behind her as she walks down it ('side')
const box = (x0, x1, z0, z1, y1 = 2.4) => [[x0, 0, z0], [x1, y1, z1]];
const PORTALS = [
  { a: 'hall', b: 'hangar', box: box(-1, 1, 19.8, 20.2) },
  { a: 'hangar', b: 'ahead', box: box(-1, 1, 39.8, 40.2) },
  { a: 'hangar', b: 'aside', box: box(14, 16, 39.8, 40.2) },
  { a: 'hall', b: 'side', box: box(0.8, 1.2, 0.5, 1.5) },
];
const seenFrom = (eye, at, o = {}) => roomsSeen({ start: o.start || 'hall', portals: o.portals || PORTALS, eye, pm: camera(eye, at, o.fov), shut: o.shut });

test('down the hallway: the hangar at its end seen through its doorway; a room past the hangar off to the side, on screen but hidden behind the hallway\'s walls, not seen', () => {
  const eye = { x: 0, y: 1.6, z: 2 }, s = seenFrom(eye, { x: 0, y: 1.6, z: 30 }, { fov: 90 });
  assert.ok(s.has('hangar'));
  // (its doorway is well on the screen: the whole view sees it, the hallway's end does not)
  const r = screenRect(PORTALS[2].box, camera(eye, { x: 0, y: 1.6, z: 30 }, 90));
  assert.ok(r && cut(r, SCREEN), 'the side doorway is on the screen');
  assert.ok(!s.has('aside'), 'but not through the hallway\'s end: ' + [...s]);
  // (and the room off the hallway's side, behind her, not seen)
  assert.ok(!s.has('side'));
});

test('a room seen through two openings, one past the other, is seen; and one hallway\'s end too far to show nothing past it', () => {
  const s = seenFrom({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 1.6, z: 30 });
  assert.ok(s.has('hangar') && s.has('ahead'), [...s].join());
  // looking back up the hallway, away from its end: the hangar and all past it not seen (the side room's doorway, ahead
  // of her now, is)
  const back = seenFrom({ x: 0, y: 1.6, z: 12 }, { x: 0, y: 1.6, z: 0 });
  assert.deepEqual([...back].sort(), ['hall', 'side']);
  // at the hallway's end, in the doorway: everything the hangar shows (the side doorway too, now in sight)
  const end = seenFrom({ x: 0, y: 1.6, z: 19.6 }, { x: 6, y: 1.6, z: 40 }, { fov: 80 });
  assert.ok(end.has('hangar') && end.has('aside'), [...end].join());
});

test('a shut door in an opening: nothing past it; an opening within 0.8 m of the eye: the room past it always', () => {
  const s = seenFrom({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 1.6, z: 30 }, { shut: (P) => P.b === 'hangar' });
  assert.deepEqual([...s], ['hall']);
  // (beside the side room's doorway, looking down the hallway: its room drawn though its doorway is off the screen)
  const near = seenFrom({ x: 0.3, y: 1.6, z: 1.6 }, { x: 0, y: 1.6, z: 30 });
  assert.ok(near.has('side'));
  // (a margin: an opening just off the screen's edge, within ZONE_MARGIN of it, still seen)
  assert.ok(ZONE_MARGIN > 0 && ZONE_MARGIN < 0.1);
});

test('a room seen through two openings side by side is looked out of through both', () => {
  const P = [
    { a: 'hall', b: 'hangar', box: box(-3, -1.4, 19.8, 20.2) }, { a: 'hall', b: 'hangar', box: box(1.4, 3, 19.8, 20.2) },
    { a: 'hangar', b: 'left', box: box(-5.5, -4.5, 39.8, 40.2) }, { a: 'hangar', b: 'right', box: box(4.5, 5.5, 39.8, 40.2) },
  ];
  const s = seenFrom({ x: 0, y: 1.6, z: 2 }, { x: 0, y: 1.6, z: 30 }, { portals: P, fov: 80 });
  assert.ok(s.has('left') && s.has('right'), [...s].join());
});

test('a doorway beside her, mostly behind her, its far edge a hand in front of her: off the side of the screen, the room past it not seen', () => {
  // (as in the station's junction: the spines' openings in its side walls as she walks across it toward a hangar)
  const P = [{ a: 'hall', b: 'beside', box: box(1.2, 1.6, 8, 10.05) }, { a: 'hall', b: 'ahead', box: box(-1, 1, 19.8, 20.2) }];
  const eye = { x: 0, y: 1.6, z: 10 }, s = seenFrom(eye, { x: 0, y: 1.6, z: 30 }, { portals: P });
  assert.ok(s.has('ahead') && !s.has('beside'), [...s].join());
  // (its part in front of her lies far off the screen's side)
  const r = screenRect(P[0].box, camera(eye, { x: 0, y: 1.6, z: 30 }));
  assert.ok(r && Math.max(Math.abs(r[0]), Math.abs(r[2])) > 3 && !cut(r, SCREEN), JSON.stringify(r));
  // (and a doorway she is walking through, a metre on, its sides beside her: what of it is in front, still there)
  const through = screenRect(box(-1, 1, 9.5, 10.5), camera(eye, { x: 0, y: 1.6, z: 30 }));
  assert.ok(through && cut(through, SCREEN));
});

test('the station chooses its rooms after its doors have moved each frame (the frame a shut door begins to open, what is behind it drawn)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/station.js', import.meta.url), 'utf8'), f = src.slice(src.indexOf('function frame('));
  const doors = f.indexOf('updateDoors(ONE, best'), zones = f.indexOf('updateZones(built, W0.seenFrom');
  assert.ok(doors > 0 && zones > 0, 'both in the frame');
  assert.ok(zones > doors, 'the rooms chosen after the doors move');
  assert.ok(f.indexOf('if (W0.rooms)') > zones && f.indexOf('draw(dt)') > f.indexOf('if (W0.rooms)'), 'the last word on the rooms after, and the drawing after that');
});

test('seen slantwise through a thick doorway: only what shows through both its faces, not the whole box\'s rectangle', async () => {
  const { holeRects } = await import('../kit/seethrough.js');
  // (a doorway through a wall 2 m thick, seen from off to one side; past it a hangar, and in the hangar's far wall an
  // opening that the slant of the doorway's sides hides, though it lies within the rectangle of the doorway's whole box)
  const door = box(-1.2, 1.2, 19, 21), far = box(16, 17.2, 39.8, 40.2);
  const P = [{ a: 'hall', b: 'hangar', box: door }, { a: 'hangar', b: 'hidden', box: far }];
  const eye = { x: -5, y: 1.6, z: 10 }, at = { x: 0, y: 1.6, z: 20 }, pm = camera(eye, at);
  const whole = screenRect(door, pm), hole = holeRects(door, pm, eye).hole, target = screenRect(far, pm);
  assert.ok(whole && hole && target && cut(target, SCREEN), 'all on the screen');
  assert.ok(cut(whole, target), 'the far opening lies within the rectangle of the doorway\'s whole box');
  assert.ok(!cut(hole, target), 'but not within what shows through both its faces');
  const s = seenFrom(eye, at, { portals: P });
  assert.ok(s.has('hangar') && !s.has('hidden'), [...s].join());
});

test('an opening as deep as it is wide is taken whole (its wall could run either way), as is one whose wall she stands in line with', async () => {
  const { holeRects } = await import('../kit/seethrough.js');
  const eye = { x: -5, y: 1.6, z: 10 }, pm = camera(eye, { x: 0, y: 1.6, z: 20 }), sq = box(-1, 1, 19, 21);
  assert.deepEqual(holeRects(sq, pm, eye), { near: screenRect(sq, pm), hole: screenRect(sq, pm) });
  const inLine = box(4, 6, 9.6, 10.4);
  assert.deepEqual(holeRects(inLine, pm, eye), { near: screenRect(inLine, pm), hole: screenRect(inLine, pm) });
});

test('the room just past an opening is drawn when the opening\'s near side shows, though its far side is off the screen (its floor and frame may lie in the opening)', async () => {
  const { holeRects } = await import('../kit/seethrough.js');
  // (a doorway in the hallway's right-hand wall, a metre thick, near the edge of the screen: its near side on the
  // screen, its far side off it, so nothing shows through both; but the side room's own threshold, in the doorway, does)
  const eye = { x: 0, y: 1.6, z: 0 }, at = { x: 0, y: 1.6, z: 10 }, pm = camera(eye, at, 50);
  const door = box(1, 1.5, 0.9, 1.6), R = holeRects(door, pm, eye);
  assert.ok(R.near && cut(R.near, SCREEN), 'its near side on the screen');
  assert.ok(!R.hole || !cut(R.hole, SCREEN), 'nothing through both sides on the screen');
  const s = seenFrom(eye, at, { fov: 50, portals: [{ a: 'hall', b: 'side', box: door }, { a: 'side', b: 'beyond', box: box(4, 4.4, 0, 2) }] });
  assert.ok(s.has('side') && !s.has('beyond'), [...s].join());
});

test('a doorway in the far end of a long hallway\'s side wall, seen edge on: its room drawn, but nothing past it (the margin is given to what both its sides show, not to each side)', async () => {
  const { holeRects } = await import('../kit/seethrough.js');
  // (as the Medic's way in at the far end of the south spine, seen from the junction 28 m up it)
  const eye = { x: 0, y: 1.6, z: 0 }, at = { x: 0, y: 1.4, z: 30 }, pm = camera(eye, at, 60, 1.6);
  const side = box(1, 1.8, 28, 29.8), R = holeRects(side, pm, eye), R0 = holeRects(side, pm, eye, 0);
  assert.ok(R.near && cut(R.near, SCREEN), 'its near side on the screen');
  assert.equal(R0.hole, null, 'its two sides, exactly, do not overlap');
  assert.equal(R.hole, null, 'nor with the margin');
  const s = seenFrom(eye, at, { fov: 60, portals: [{ a: 'hall', b: 'stub', box: side }, { a: 'stub', b: 'hangar', box: box(3, 3.8, 27, 31) }] });
  assert.ok(s.has('stub') && !s.has('hangar'), [...s].join());
});
