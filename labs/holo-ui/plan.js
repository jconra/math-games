// PLANNING: the ground from above, everything stopped. A fence is drawn post to post, standing there as light; its length,
// parts and materials on a panel beside it. The blue grid is thrown on the ground, and posts snap to it, only while Shift is
// held or Snap is ticked (the game's maker: "holding shift or selecting a checkbox will snap it onto a grid").
//   One planning screen for this lab and for the game (mathozoic-island/src/base.js): what stands under it comes from whoever
//   makes it.   const plan = makePlan(A, G)
//   A: the page's parts: scene, hud, touch (a thumb presses it), go('walk') (Done)
//   G: heightAt(x, z)          the ground
//      grid                    { uGrid, uAt }: the two numbers its own ground draws the blue grid by, how far it is out (0 to 1) and round where
//      have(id)                how much of a thing there is to build with
//      most, tags, rings       how many posts and rails, lengths and corners it can show at once (left out: this lab's own)
//      book                    whose lines these are, and what is said of them. Left out: one line of at most 14 posts, as here (makeLine, below, says what one has)
import * as THREE from 'three';
import { Panel, HU, LIGHT } from './holo.js?v=4';
import { drawFrame, drawButton, glow, outline, INK } from './frame.js?v=1';
import { write } from './type.js?v=2';
import { fence, sides, long, postsAlong, snap } from './logic.js?v=7';

const UP = 1.25, RAILS = [0.35, 0.75, 1.12], metres = (v) => v.toFixed(1) + ' m';
// how a piece of light is shown: standing in the plan; the side at the pointer, not yet put down; one that cannot stand where it is, a deeper blue and broken;
// and one the pointer is on
export const SHADE = { plan: 0, next: 1, barred: 2, lit: 3 };

// THIS LAB'S BOOK: one line of posts. A book has
//   point(p, snapped)   the pointer over the ground there, or null       click(p, touch)   a post put down there         press(id)   a button of the panel (Snap and Done are the panel's own)
//   light() -> { posts: [[x, z, shade], ...], bays: [[a, b, shade, gate], ...], corners: [[x, z], ...], sides: [[a, b], ...] }     what is to be seen of it
//   face(tall) -> { title, long, heads, rows: [[name, a, b, short], ...], say, buttons: [[id, word, 'off' | 'on' | ''], ...], across }   what the panel says; across: buttons a line
function makeLine(A, G) {
  let pts = [], closed = false, cursor = null, need = fence([], false);
  const B = { get points() { return pts; }, get closed() { return closed; }, get need() { return need; }, point(p) { cursor = closed ? null : p; },
    click(p, touch) { if (closed) return; const near = pts.length > 2 && Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < 0.7, last = pts[pts.length - 1]; if (near) closed = true; else if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.3) { if (pts.length < 14) pts.push(p); } if (touch) cursor = null; },
    press(id) { if (id === 'undo') { if (closed) closed = false; else pts.pop(); } else if (id === 'clear') { pts = []; closed = false; } },
    light() {
      const all = pts.map((p) => [p, 0]), last = pts[pts.length - 1], next = cursor && !closed && !(last && long([last, cursor]) < 0.6); if (next) all.push([cursor, 1]); const P = all.map((q) => q[0]), list = sides(P, closed), posts = all.map(([p, n]) => [p[0], p[1], n]), bays = [];
      list.forEach((s, i) => { const n = next && i === list.length - 1 ? 1 : 0, ps = postsAlong(s); for (const p of ps) posts.push([p[0], p[1], n]); for (let j = 0; j + 1 < ps.length; j++) bays.push([ps[j], ps[j + 1], n]); }); need = fence(P, closed); return { posts, bays, corners: P, sides: list };
    },
    face() { const f = need, wood = G.have('wood'), rope = G.have('rope'), less = f.logs - wood, r2 = f.rope - rope;
      return { title: 'Wood fence', long: metres(f.length), heads: ['need', 'have'], rows: [['Posts', f.posts, null], ['Rails', f.rails, null], ['Logs', f.logs, wood, wood < f.logs], ['Rope', f.rope, rope, rope < f.rope]],
        say: !pts.length ? (A.touch ? 'Tap where a post goes' : 'Click where a post goes') : less > 0 ? less + ' more logs to gather' : r2 > 0 ? r2 + ' more rope to make' : pts.length > 1 ? 'You have all it takes' : 'Now the next post',
        buttons: [['snap', 'Snap'], ['undo', 'Undo', pts.length ? '' : 'off'], ['clear', 'Clear', pts.length ? '' : 'off'], ['done', 'Done']] }; } };
  return B;
}

export function makePlan(A, G) {
  const MOST = G.most || 400, heightAt = G.heightAt, book = G.book || makeLine(A, G), S = { shift: false }; let tick = false, tall = false, on = false, raw = null, grid = 0;
  // the fence as light: every post and rail one box of a single draw, its edges lit
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), b = new Float32Array(box.attributes.position.count * 2); for (let i = 0; i < b.length / 2; i++) { b[i * 2] = box.attributes.uv.getX(i); b[i * 2 + 1] = box.attributes.uv.getY(i); } box.setAttribute('aE', new THREE.BufferAttribute(b, 2));
  const mat = new THREE.ShaderMaterial({ uniforms: { uTime: HU.uTime, uK: { value: 1 } }, ...LIGHT, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aE; attribute float aNew; varying vec2 vE; varying float vY, vN, vL; void main() { vE = aE; vN = aNew; vL = position.x * length( instanceMatrix[0].xyz ) + position.y * length( instanceMatrix[1].xyz ); vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 ); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 vE; varying float vY, vN, vL; uniform float uTime, uK; void main() { vec2 q = min( vE, 1.0 - vE ) / max( fwidth( vE ), vec2( 1e-5 ) ); float l = 1.0 - smoothstep( 0.6, 1.7, min( q.x, q.y ) ), run = exp( -pow( ( fract( uTime * 0.3 ) * 2.2 - vY ) * 5.0, 2.0 ) ), barred = step( 1.5, vN ) * step( vN, 2.5 ), lit = step( 2.5, vN ); if ( barred > 0.5 && fract( vL * 2.5 ) > 0.55 ) discard; float k = ( 0.2 + l * 0.8 + run * 0.35 * ( 1.0 - barred ) ) * mix( mix( mix( 1.0, 0.5, min( vN, 1.0 ) ), 0.85, barred ), 1.5, lit ) * uK; gl_FragColor = vec4( mix( mix( vec3( 0.1, 0.42, 1.0 ), vec3( 0.42, 0.8, 1.0 ), l ), vec3( 0.2, 0.26, 1.0 ), barred ) * k, k * 0.5 ); }' });
  const wires = new THREE.InstancedMesh(box, mat, MOST), fresh = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1); box.setAttribute('aNew', fresh); wires.count = 0; wires.frustumCulled = false; wires.renderOrder = 12; A.scene.add(wires);
  // rings of light on the ground at the posts put down, and under the pointer
  const RINGS = G.rings || 64, ringG = new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2), ringM = new THREE.ShaderMaterial({ ...LIGHT, depthTest: false, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'void main() { gl_FragColor = vec4( 0.75, 0.94, 1.0, 0.7 ); }' }), rings = new THREE.InstancedMesh(ringG, ringM, RINGS); rings.count = 0; rings.frustumCulled = false; rings.renderOrder = 13; A.scene.add(rings);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), P0 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), X1 = new THREE.Vector3();
  const put = (i, p, q, s, n) => { if (i >= MOST) return; wires.setMatrixAt(i, M4.compose(p, q, s)); fresh.setX(i, n); };
  // the length of each side, standing over its middle
  const tags = Array.from({ length: G.tags || 14 }, () => { const T = { text: '' }; T.P = new Panel({ w: 74, h: 26, depth: false, order: 34, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [8, 0, 8, 0], inner: 0, grid: 0, line: 1, film: 0.62 }); write(g, T.text, P.w / 2, 18, 11, { align: 'center', colour: INK.hot }); } }); T.P.speed = 9; A.scene.add(T.P.group); return T; });
  const panel = new Panel({ s: 1, w: 250, h: 330, depth: false, order: 74, draw }); A.hud.add(panel.group); panel.speed = 3.5;
  const snapping = () => tick || S.shift, lines = (F, n) => Math.ceil(F.buttons.length / n);
  // (its rows and its buttons as many as the book has; held upright on a phone it is a low wide one, its buttons a line or two under it)
  function draw(g, P) {
    const w = P.w, h = P.h, F = book.face(tall); drawFrame(g, 0, 0, w, h, { cut: [18, 12, 18, 12], steps: { top: [[16, 130, 7]], left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['top0', 'left0', 'bottom0'], film: 0.72 });
    const T = tall, y0 = T ? 30 : 34, n = T ? F.across || 4 : 2, deep = T ? 48 + (lines(F, n) - 1) * 38 : 12 + lines(F, n) * 40; write(g, F.title, 20, y0, 14, { colour: INK.hot }); if (!T) write(g, 'Paused', w - 20, y0, 10, { align: 'right', colour: INK.soft }); write(g, F.long, 20, y0 + (T ? 34 : 42), T ? 21 : 25, { colour: '#ffffff', weight: 1.05 }); if (!T) write(g, 'long', w - 20, y0 + 42, 11, { align: 'right', colour: INK.soft });
    const rx = T ? 210 : 20, ry = T ? 34 : 118, rw = T ? w - 230 : w - 40, rh = T ? 17 : 24; if (!T) { write(g, F.heads[0], rx + rw - 62, ry - 22, 9, { align: 'right', colour: INK.soft }); write(g, F.heads[1], rx + rw, ry - 22, 9, { align: 'right', colour: INK.soft }); }
    F.rows.forEach(([n, a, b, short], i) => { const y = ry + i * rh; write(g, n, rx, y, T ? 10 : 12, { colour: INK.text }); if (a != null) write(g, String(a), rx + rw - (T ? 42 : 62), y, T ? 11 : 13, { align: 'right', colour: INK.hot }); if (b != null) { write(g, String(b), rx + rw, y, T ? 11 : 13, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); if (short) { g.beginPath(); outline(rx + rw - 26, y - (T ? 14 : 17), 31, T ? 18 : 22, { cut: [5, 0, 5, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, '#ffffff', 0.5); } } });
    write(g, F.say, 20, T ? h - deep - 10 : ry + F.rows.length * rh + 12, T ? 9.5 : 10, { colour: INK.text });
    const by = h - deep, bw = T ? (w - 40 - (n - 1) * 7) / n : (w - 40 - 8) / 2; F.buttons.forEach(([id, t, state], i) => { const bx = 20 + (i % n) * (bw + (T ? 7 : 8)), yy = by + Math.floor(i / n) * (T ? 38 : 40), off = state === 'off', hot = !off && P.hit(id, bx, yy, bw, 33, { act: id }); drawButton(g, bx, yy, bw, 33, off ? 'off' : hot || state === 'on' ? 'hot' : ''); if (id === 'snap') { const on = tick || S.shift; g.beginPath(); outline(bx + 11, yy + 10, 13, 13, { cut: [3, 0, 3, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, INK.hot, 0.5); if (on) { g.fillStyle = '#dff4ff'; g.fill(); } write(g, t, bx + 31, yy + 22, T ? 10 : 11.5, { colour: INK.hot }); } else write(g, t, bx + bw / 2, yy + 22, T ? 10 : 11.5, { align: 'center', colour: off ? INK.dim : INK.hot }); });
  }
  // everything the book has, laid out as light: a post but once, whoever shares it; a gate's piece has two stiles and a brace where a plain one has only rails
  const seen = new Map(), OPEN = [0.35, 1.12];
  function build() {
    const L = book.light(), key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2); let k = 0; seen.clear();
    const bar = (a, ya, c, yc, thick, wide, n) => { const dx = c[0] - a[0], dy = yc - ya, dz = c[1] - a[1], l = Math.hypot(dx, dy, dz); if (l < 0.05) return; Q.setFromUnitVectors(X, X1.set(dx / l, dy / l, dz / l)); put(k++, V.set((a[0] + c[0]) / 2, (ya + yc) / 2, (a[1] + c[1]) / 2), Q, P0.set(l, thick, wide), n); };
    for (const p of L.posts) { const id = key(p); if (seen.has(id)) continue; seen.set(id, 1); put(k++, V.set(p[0], heightAt(p[0], p[1]) + UP / 2, p[1]), Q.identity(), P0.set(0.13, UP, 0.13), p[2]); }
    for (const [a, c, n, gate] of L.bays) { const ya = heightAt(a[0], a[1]), yc = heightAt(c[0], c[1]); for (const r of gate ? OPEN : RAILS) bar(a, ya + r, c, yc + r, 0.07, 0.05, n); if (gate) { const at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], y = (t) => ya + (yc - ya) * t; for (const t of [0.1, 0.9]) put(k++, V.set(at(t)[0], y(t) + 0.72, at(t)[1]), Q.identity(), P0.set(0.09, 0.95, 0.09), n); bar(at(0.1), y(0.1) + 0.35, at(0.9), y(0.9) + 1.12, 0.07, 0.05, n); } }
    wires.count = Math.min(MOST, k); wires.instanceMatrix.needsUpdate = fresh.needsUpdate = true; let r = 0; if (on) for (const p of L.corners) if (r < RINGS) rings.setMatrixAt(r++, M4.makeTranslation(p[0], heightAt(p[0], p[1]) + 0.04, p[1])); rings.count = r; rings.instanceMatrix.needsUpdate = true;
    tags.forEach((T, i) => { const s = on && L.sides[i]; if (!s || long(s) < 0.4) { T.at = null; return; } const t = metres(long(s)); if (t !== T.text) { T.text = t; T.P.dirty = true; } T.at = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2]; }); panel.dirty = true;
  }
  const D = new THREE.Vector3(), at = (p) => (snapping() ? snap(p) : p);
  const api = { panel, book, wires, get on() { return on; }, get points() { return book.points; }, get closed() { return book.closed; }, get need() { return book.need; }, snapping, set shift(v) { if (S.shift === v) return; S.shift = v; if (raw) api.point(...raw); panel.dirty = true; }, set tick(v) { tick = v; panel.dirty = true; }, get tick() { return tick; }, build,
    show(v) { on = v; panel.show(v); if (!v) { book.point(null); raw = null; S.shift = false; } build(); },
    // the pointer over the ground (null: off it); a click there
    point(x, z) { raw = x == null ? null : [x, z]; const p = raw && at(raw); book.point(p, snapping()); if (raw) G.grid.uAt.value.set(...(book.closed ? raw : p)); build(); },
    click(x, z) { book.click(at([x, z]), !!A.touch, snapping()); build(); },
    press(id) { if (id === 'snap') api.tick = !tick; else if (id === 'done') { A.go('walk'); return; } else book.press(id); build(); },
    layout(W, H, top) { const F = book.face(W < 700); tall = W < 700; if (tall) panel.size(Math.min(420, W - 24), 140 + 38 * lines(F, F.across || 4)); else panel.size(250, 154 + F.rows.length * 24 + 40 * lines(F, 2)); panel.group.position.set(tall ? 0 : W / 2 - 125 - 26, tall ? -H / 2 + panel.h / 2 + 46 : H / 2 - top - panel.h / 2 - 22, 0); panel.dirty = true; },
    update(dt, camera, H) { grid += ((on && snapping() ? 1 : 0) - grid) * (1 - Math.exp(-dt * (on && snapping() ? 3.6 : 9))); if (grid < 0.004) grid = 0; G.grid.uGrid.value = grid; const up = D.set(0, 1, 0).applyQuaternion(camera.quaternion).clone();
      for (const T of tags) { T.P.show(!!T.at); if (T.at && T.P.group.visible) { const g = T.P.group; g.position.set(T.at[0], heightAt(...T.at) + UP, T.at[1]); const s = 2 * camera.position.distanceTo(g.position) * Math.tan(camera.fov * Math.PI / 360) / H; g.position.addScaledVector(up, 18 * s); g.scale.setScalar(s); g.quaternion.copy(camera.quaternion); } T.P.update(dt); } panel.update(dt); } };
  build(); return api;
}
