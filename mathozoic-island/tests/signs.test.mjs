// A sign of light is whole on the screen, and never under the small map or a thumb's buttons (labs/holo-ui/holo.js keepIn, EDGE; the game says where its map is, map.js).
// First seen on 2026-12-27: on a phone on its side 'Come' and 'Lead' lay half under the map, and the name over a big animal half out of the picture
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { world, there, ask } from './weaponsworld.mjs';
const o = { skip: !there && 'three.js is not on this machine' };
test('a sign near any edge comes in whole, and one as low as the map stands beside it; one in the middle is left where it is', o, async () => {
  const { THREE } = await world({}), { keepIn, EDGE } = await ask('labs/holo-ui/holo.js');
  for (const [W, H, side] of [[915, 412, 'right'], [412, 915, 'right'], [1280, 720, 'left']]) {
    const cam = new THREE.PerspectiveCamera(66, W / H, 0.05, 500); cam.position.set(3, 2, -4); cam.lookAt(9, 1, 7); cam.updateMatrixWorld(); const t = Math.tan(cam.fov * Math.PI / 360), d = 6, s = 2 * d * t / H, wide = side === 'left' ? 186 : 148, top = H < 520 || W < 700 ? H - 263 : H - 162; EDGE.left = EDGE.right = null; EDGE[side] = [wide, top / H];
    const put = (x, y) => new THREE.Vector3((x / W * 2 - 1) * d * t * W / H, (1 - y / H * 2) * d * t, -d).applyMatrix4(cam.matrixWorld), where = (p) => { const v = p.clone().applyMatrix4(cam.matrixWorldInverse); return [(v.x / (d * t * W / H) + 1) / 2 * W, (1 - v.y / (d * t)) / 2 * H]; };
    for (let x = -60; x <= W + 60; x += 20) for (let y = -10; y <= H - 30; y += 20) {
      const P = { w: 180, h: 40, group: { position: put(x, y) } }; keepIn(P, cam, s); const [X, Y] = where(P.group.position); assert.ok(X >= 101 && X <= W - 101, `${W}x${H}: at ${x}, ${y} it hangs at ${X.toFixed(0)}`); if (y > -10) assert.ok(Y >= 27.9, `${W}x${H}: at ${x}, ${y} it is ${Y.toFixed(0)} from the top`);
      if (Y + 20 > top + 1) assert.ok(side === 'left' ? X - 90 >= wide : X + 90 <= W - wide, `${W}x${H}: under the map at ${x}, ${y}: ${X.toFixed(0)}`); if (x > 110 + wide && x < W - 110 - wide && y > 40) assert.ok(Math.abs(X - x) < 0.5 && Math.abs(Y - y) < 0.5, 'moved, and need not have been');
    }
    // (going down past the map's top it moves aside bit by bit, not at once)
    let was = null; for (let y = top - 80; y < H - 30; y += 1) { const P = { w: 180, h: 40, group: { position: put(side === 'left' ? 60 : W - 60, y) } }; keepIn(P, cam, s); const X = where(P.group.position)[0]; if (was != null) assert.ok(Math.abs(X - was) < 14, `a jump of ${Math.abs(X - was).toFixed(0)} at ${y}`); was = X; }
  }
  EDGE.left = EDGE.right = null;
});
test('the game says where its map is, on both sides', () => { const m = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8'); assert.match(m, /EDGE\.left = EDGE\.right = null; EDGE\[side === 'left' \? 'left' : 'right'\] = \[/); });
