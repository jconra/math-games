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
test('while the storage bar is up a name that would lie under it hangs below it, and comes down as softly as the bar comes', o, async () => {
  const { THREE } = await world({}), { keepIn, EDGE } = await ask('labs/holo-ui/holo.js'), W = 915, H = 412, cam = new THREE.PerspectiveCamera(66, W / H, 0.05, 500); cam.updateMatrixWorld(); const t = Math.tan(cam.fov * Math.PI / 360), d = 5, s = 2 * d * t / H;
  const hangs = (x, y) => { const P = { w: 200, h: 46, group: { position: new THREE.Vector3((x / W * 2 - 1) * d * t * W / H, (1 - y / H * 2) * d * t, -d) } }; keepIn(P, cam, s); return (1 - P.group.position.y / (d * t)) / 2 * H; };
  EDGE.left = EDGE.right = EDGE.top = null; assert.ok(Math.abs(hangs(700, 10) - 31) < 0.1); let was = 31; for (let k = 0; k <= 1.001; k += 0.1) { EDGE.top = [310, 70 * k]; const y = hangs(700, 10); assert.ok(y >= was - 0.01 && y - was < 12); was = y; } assert.ok(was > 78 + 22, 'under the bar still: ' + was); assert.ok(Math.abs(hangs(500, 200) - 200) < 0.1, 'one lower down stays');
  // (and what comes down beside the small map keeps clear of that too: its last word was under the map. Drawn 1.8 times as large, as signs are on a phone on its side; the bar and the map are not larger for it)
  const both = (x, y, k = 1.8) => { const P = { w: 160, h: 40, group: { position: new THREE.Vector3((x / W * 2 - 1) * d * t * W / H, (1 - y / H * 2) * d * t, -d) } }; keepIn(P, cam, s * k); return [(P.group.position.x / (d * t * W / H) + 1) / 2 * W, (1 - P.group.position.y / (d * t)) / 2 * H]; };
  EDGE.tall = H; EDGE.right = [140, 0.36]; EDGE.top = null; assert.ok(both(850, 10)[0] > 740, 'up there it may stand over the map'); EDGE.top = [310, 70]; { const [x, y] = both(850, 10); assert.ok(x + 144 <= W - 140 + 0.5, 'its end under the map: ' + (x + 144)); assert.ok(y - 36 > 78 && y - 36 < 90, 'just under the bar: ' + (y - 36)); } EDGE.right = null; EDGE.tall = 0;
  EDGE.top = [120, 70]; assert.ok(Math.abs(hangs(800, 10) - 31) < 0.1, 'one beside the bar stays up'); let before = null; for (let x = 500; x < 800; x += 2) { const y = hangs(x, 10); if (before != null) assert.ok(Math.abs(y - before) < 6, 'a jump at ' + x); before = y; } EDGE.top = null;
});
test('the bar says how far down it comes; and the partner\'s list says where it hangs, so that no line is written across it', () => { const s = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'); assert.match(s('carry.js'), /EDGE\.top = beam\.bar\.open > 0\.01 \? \[/); assert.match(s('orders.js'), /H\.box\(\); return \[x \+ w \/ 2 - size\.W \/ 2/); assert.match(s('orders.js'), /if \(H\.open\) carry\.hung\.push\(sheetIs\(\)\)/); });
test('the name over somebody\'s head is not read through a page that is up, whichever page it is; beside it, and when it is shut again, it is there', o, async () => {
  const { THREE } = await world({}), { PAGES, covered } = await ask('labs/holo-ui/holo.js'), { makeOver } = await ask('labs/holo-ui/over.js'), H = 720, cam = new THREE.PerspectiveCamera(66, 1280 / H, 0.05, 500); cam.updateMatrixWorld(); const M = makeOver(new THREE.Group(), 'Mara', { whole: true }), k = Math.tan(cam.fov * Math.PI / 360) * 6 / (H / 2);
  const at = (x, y) => { for (let i = 0; i < 30; i++) M.update(1 / 30, cam, H, { at: new THREE.Vector3(x * k, y * k, -6), doing: 'Look for stones.', on: true }); return [M.label.group.visible, M.tick.visible]; };
  const pages = [...PAGES]; PAGES.clear(); let box = null; PAGES.set('a page', () => box); assert.deepEqual(at(0, 0), [true, true]); assert.equal(covered(0, 0), false);
  box = [0, 0, 170, 210]; assert.deepEqual(at(0, 0), [false, false], 'in the middle of it'); assert.deepEqual(at(0, -230), [false, true], 'its words would hang over the foot of the page, the arrow below it'); assert.deepEqual(at(400, 0), [true, true], 'beside it');
  box = true; assert.deepEqual(at(400, 0), [false, false], 'a page over all of the screen'); box = null; assert.deepEqual(at(0, 0), [true, true], 'shut again'); PAGES.clear(); for (const [q, f] of pages) PAGES.set(q, f);
  for (const f of ['station', 'cratepage', 'lightpage', 'setpage', 'tamepage', 'gather', 'orders']) assert.match(readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), /PAGES\.set\(/, f + '.js has a page and does not say when it is up');
});
