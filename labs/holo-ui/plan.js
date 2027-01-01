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
import { Panel, HU, LIGHT } from './holo.js?v=10';
import { drawFrame, drawButton, glow, outline, INK } from './frame.js?v=1';
import { write, widthOf, fitted } from './type.js?v=4';
import { fence, sides, long, postsAlong, snap } from './logic.js?v=9';
import { lowButton } from './low.js?v=5';

const UP = 1.25, RAILS = [0.35, 0.75, 1.12], metres = (v) => v.toFixed(1) + ' m';
// how a piece of light is shown: standing in the plan; the side at the pointer, not yet put down; one that cannot stand where it is, a deeper blue and broken;
// one the pointer is on; what is built already, a bright line along its top; and a piece that stood and was broken out: a hole, till you are near it or planning
export const SHADE = { plan: 0, next: 1, barred: 2, lit: 3, stands: 4, gone: 5 };
// how much of it is left for somebody on foot (A page says so with plan.walk): the fill, the edges, how close together lines may lie before they grow fainter (a share of a log's width), what night takes of it, and in
// metres from the eye: nothing to all of it; and a piece broken out of what stood: all of it to nothing
const WALK = { fill: 0.045, edge: 0.45, line: 0.045, night: 0.55, eye: [1.0, 3.0], near: [6, 9] };
// how a fence of each look is drawn in light, as it will stand there: how tall, and of what (left out: posts and three rails, this lab's own). The game's (labs/dino/fence.js LOOKS says how tall each is)
export const LOOK_OF = { palisade: { tall: 2.3, post: 2.5, logs: 9 }, stone: { tall: 1.85, post: 2.15, rows: 4 }, iron: { tall: 2.1, post: 2.4, bars: 0.165 } };

// THIS LAB'S BOOK: one line of posts. A book has
//   point(p, snapped)   the pointer over the ground there, or null       click(p, touch)   a post put down there         press(id)   a button of the panel (Snap and Done are the panel's own)
//   light() -> { posts: [[x, z, shade, look], ...], bays: [[a, b, shade, gate, look, bays wide], ...], corners: [[x, z], ...], sides: [[a, b], ...], stands: [[a, b, gate, look], ...] }
//              what is to be seen of it; look: LOOK_OF; stands: what is built already, shown only while planning
//   face(tall) -> { cards: [{ id, name, lines: [two short ones], state }, ...], title, rows, say }: a page of things to pick, each with what it is for, over whatever the one picked takes; or
//              { sets: [[a word over them or '', how many across, [button ids]], ...] (a wide window only: the buttons in groups), and: } { title, long, heads, rows: [[name, a, b, short], ...], say, buttons: [[id, word, 'off' | 'on' | ''], ...], across }   what the panel says; across: buttons a line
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
  const mat = new THREE.ShaderMaterial({ uniforms: { uTime: HU.uTime, uK: { value: 1 }, uFoot: { value: 0 }, uDark: { value: 0 } }, ...LIGHT, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aE; attribute float aNew; varying vec2 vE; varying float vY, vN, vL; varying vec3 vW; void main() { vE = aE; vN = aNew; vL = position.x * length( instanceMatrix[0].xyz ) + position.y * length( instanceMatrix[1].xyz ); vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 ); vY = w.y; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    // (uFoot: seen by somebody standing beside it, not from above: thin lines and a breath of a fill, fainter the closer together they lie in the picture, so that a wall of many logs is a drawing you see
    //  through and never a lamp; by night a third of that (uDark); nothing of it within a step or two of the eye; and where a piece has been broken out (SHADE.gone) nothing till you are near)
    fragmentShader: `varying vec2 vE; varying float vY, vN, vL; varying vec3 vW; uniform float uTime, uK, uFoot, uDark; void main() { vec2 w = max( fwidth( vE ), vec2( 1e-5 ) ), q = min( vE, 1.0 - vE ) / w; float gone = step( 4.5, vN ), n = vN * ( 1.0 - gone ), l = 1.0 - smoothstep( 0.6, 1.7, min( q.x, q.y ) ), run = exp( -pow( ( fract( uTime * 0.3 ) * 2.2 - vY ) * 5.0, 2.0 ) ), barred = step( 1.5, n ) * step( n, 2.5 ), lit = step( 2.5, n ); if ( barred > 0.5 && fract( vL * 2.5 ) > 0.55 ) discard;
      float off = distance( vW, cameraPosition ), thin = min( 1.0, ${WALK.line} / max( w.x, w.y ) ), foot = ( 1.0 - ${WALK.night} * uDark ) * smoothstep( ${WALK.eye[0].toFixed(1)}, ${WALK.eye[1].toFixed(1)}, off ) * ( 1.0 - gone * smoothstep( ${WALK.near[0].toFixed(1)}, ${WALK.near[1].toFixed(1)}, off ) );
      float k = ( mix( 0.2, ${WALK.fill}, uFoot ) + l * mix( 0.8, ${WALK.edge} * thin, uFoot ) + run * mix( 0.35, 0.05, uFoot ) * ( 1.0 - barred ) ) * mix( mix( mix( 1.0, 0.5, min( n, 1.0 ) ), 0.85, barred ), 1.5, lit ) * uK * mix( 1.0, foot, uFoot );
      if ( n > 3.5 ) { gl_FragColor = vec4( vec3( 0.62, 0.9, 1.0 ) * ( 0.75 + 0.25 * l ) * uK, 0.75 ); return; } gl_FragColor = vec4( mix( mix( vec3( 0.1, 0.42, 1.0 ), vec3( 0.42, 0.8, 1.0 ), l ), vec3( 0.2, 0.26, 1.0 ), barred ) * k, k * 0.5 ); }` });
  const wires = new THREE.InstancedMesh(box, mat, MOST), fresh = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1); box.setAttribute('aNew', fresh); wires.count = 0; wires.frustumCulled = false; wires.renderOrder = 12; A.scene.add(wires);
  // (a log on end, cut to a point: four sides and a tip of four, its edges lit the same way. Only made for a page that has a book of its own: this lab's fence is posts and rails)
  let logs = null, freshL = null; if (G.book) {
    const P = [], E = [], q = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], top = 0.5 - 0.13, tri = (a, b, c) => { for (const [p, e] of [a, b, c]) { P.push(...p); E.push(...e); } };
    for (let i = 0; i < 4; i++) { const [a, b] = [q[i], q[(i + 1) % 4]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], A0 = [[a[0], -0.5, a[1]], [0, 0]], B0 = [[b[0], -0.5, b[1]], [1, 0]], A1 = [[a[0], top, a[1]], [0, 1]], B1 = [[b[0], top, b[1]], [1, 1]]; tri(A0, B0, B1); tri(A0, B1, A1); tri([[a[0], top, a[1]], [0, 0]], [[m[0], top, m[1]], [0.5, 0]], [[0, 0.5, 0], [0, 0.5]]); tri([[m[0], top, m[1]], [0.5, 0]], [[b[0], top, b[1]], [1, 0]], [[0, 0.5, 0], [1, 0.5]]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); freshL = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1); g.setAttribute('aNew', freshL);
    logs = new THREE.InstancedMesh(g, mat, MOST); logs.count = 0; logs.frustumCulled = false; logs.renderOrder = 12; A.scene.add(logs);
  }
  // rings of light on the ground at the posts put down, and under the pointer
  const RINGS = G.rings || 64, ringG = new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2), ringM = new THREE.ShaderMaterial({ ...LIGHT, depthTest: false, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'void main() { gl_FragColor = vec4( 0.75, 0.94, 1.0, 0.7 ); }' }), rings = new THREE.InstancedMesh(ringG, ringM, RINGS); rings.count = 0; rings.frustumCulled = false; rings.renderOrder = 13; A.scene.add(rings);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), P0 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), X1 = new THREE.Vector3();
  const put = (i, p, q, s, n) => { if (i >= MOST) return; wires.setMatrixAt(i, M4.compose(p, q, s)); fresh.setX(i, n); };
  // the length of each side, standing over its middle
  const tags = Array.from({ length: G.tags || 14 }, () => { const T = { text: '' }; T.P = new Panel({ w: 74, h: 26, depth: false, order: 34, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [8, 0, 8, 0], inner: 0, grid: 0, line: 1, film: 0.62 }); write(g, T.text, P.w / 2, 18, 11, { align: 'center', colour: INK.hot }); } }); T.P.speed = 9; A.scene.add(T.P.group); return T; });
  const panel = new Panel({ s: 1, w: 250, h: 330, depth: false, order: 74, draw }); A.hud.add(panel.group); panel.speed = 3.5;
  const snapping = () => tick || S.shift, lines = (F, n) => Math.ceil(F.buttons.length / n);
  // (on a phone on its side: three buttons in a row, each for a thumb, and what stands over them closer together)
  let low = false; const LOW = { w: 332, n: 3, high: 46, step: 52, top: 66, row: 19, foot: 12 }, lowHigh = (F) => LOW.top + F.rows.length * LOW.row + 14 + LOW.foot + lines(F, LOW.n) * LOW.step;
  function drawLow(g, P) {
    const w = P.w, h = P.h, F = book.face(false), n = LOW.n, bw = (w - 40 - (n - 1) * 8) / n, by = h - LOW.foot - lines(F, n) * LOW.step; drawFrame(g, 0, 0, w, h, { cut: [18, 12, 18, 12], steps: { top: [[16, 130, 7]], left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['top0', 'left0', 'bottom0'], film: 0.72 });
    write(g, F.title, 20, 30, 14, { colour: INK.hot }); write(g, F.long + ' long', w - 20, 30, 14, { align: 'right', colour: '#ffffff', weight: 1.05 }); write(g, F.heads[0], w - 82, 48, 10, { align: 'right', colour: INK.soft }); write(g, F.heads[1], w - 20, 48, 10, { align: 'right', colour: INK.soft });
    F.rows.forEach(([t, a, b, short], i) => { const y = LOW.top + i * LOW.row; write(g, t, 20, y, 12, { colour: INK.text }); if (a != null) write(g, String(a), w - 82, y, 13, { align: 'right', colour: INK.hot }); if (b != null) { write(g, String(b), w - 20, y, 13, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); if (short) { g.beginPath(); outline(w - 46, y - 14, 31, 18, { cut: [5, 0, 5, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, '#ffffff', 0.5); } } });
    write(g, F.say, 20, LOW.top + F.rows.length * LOW.row + 6, fitted(F.say, 11.5, w - 40), { colour: INK.text });
    F.buttons.forEach(([id, t, state], i) => { const bx = 20 + (i % n) * (bw + 8), yy = by + Math.floor(i / n) * LOW.step, off = state === 'off'; lowButton(g, P, id, id === 'snap' ? '' : t, bx, yy, bw, LOW.high, { act: id, dull: off, on: state === 'on' }); if (id === 'snap') { g.beginPath(); outline(bx + 14, yy + 16, 14, 14, { cut: [3, 0, 3, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, INK.hot, 0.5); if (snapping()) { g.fillStyle = '#dff4ff'; g.fill(); } write(g, t, bx + 37, yy + 28, 12, { colour: INK.hot }); } });
  }
  // ── a page of cards ── each thing by its name and what it is for; under them what the one picked takes, what to do, and Done
  const CARD = { high: 56, step: 62, top: 50, row: 19 }, cardsAcross = () => (tall || low ? 2 : 1), doneHigh = () => (low ? LOW.high : 34), cardsHigh = (F) => CARD.top + Math.ceil(F.cards.length / cardsAcross()) * CARD.step + (F.rows.length ? 18 + F.rows.length * CARD.row : 0) + 26 + doneHigh() + 14;
  function drawCards(g, P, F) {
    const w = P.w, h = P.h, n = cardsAcross(), cw = (w - 32 - (n - 1) * 8) / n; drawFrame(g, 0, 0, w, h, { cut: [18, 12, 18, 12], steps: { top: [[16, 130, 7]], left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['top0', 'left0', 'bottom0'], film: 0.72 }); write(g, F.title, 20, 34, 14, { colour: INK.hot }); write(g, 'Paused', w - 20, 34, 10, { align: 'right', colour: INK.soft });
    F.cards.forEach((q, i) => { const x = 16 + (i % n) * (cw + 8), y = CARD.top + Math.floor(i / n) * CARD.step, off = q.state === 'off', hot = !off && P.hit(q.id, x, y, cw, CARD.high, { act: q.id }), on = hot || q.state === 'on'; drawButton(g, x, y, cw, CARD.high, off ? 'off' : on ? 'hot' : ''); write(g, q.name, x + 13, y + 19, fitted(q.name, 12.5, cw - 24), { colour: off ? INK.soft : '#ffffff' }); q.lines.forEach((t, k) => write(g, t, x + 13, y + 34 + k * 13, fitted(t, 9.5, cw - 22), { colour: off ? INK.soft : INK.text })); });
    let y = CARD.top + Math.ceil(F.cards.length / n) * CARD.step + 14; if (F.rows.length) { write(g, F.heads[0], w - 76, y, 9, { align: 'right', colour: INK.soft }); write(g, F.heads[1], w - 20, y, 9, { align: 'right', colour: INK.soft }); for (const [t, a, b, short] of F.rows) { y += CARD.row; write(g, t, 20, y, 11.5, { colour: INK.text }); if (a != null) write(g, String(a), w - 76, y, 12, { align: 'right', colour: INK.hot }); if (b != null) write(g, String(b), w - 20, y, 12, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); } y += 18; }
    write(g, F.say, 20, h - doneHigh() - 14 - 12, fitted(F.say, 11, w - 40), { colour: INK.text }); const by = h - doneHigh() - 14, hot = P.hit('done', 20, by, w - 40, doneHigh(), { act: 'done' }); drawButton(g, 20, by, w - 40, doneHigh(), hot ? 'hot' : ''); write(g, 'Done', w / 2, by + doneHigh() / 2 + 5, 12, { align: 'center', colour: INK.hot });
  }
  // (a wide window's buttons, in groups with a word over each: where each goes, [button, x, y, width], the words, and how deep they all are)
  const HEAD = 20; function groups(F, w) { const B = new Map(F.buttons.map((q) => [q[0], q])), at = [], words = []; let y = 0; for (const [word, n, ids] of F.sets) { const L = ids.map((id) => B.get(id)).filter(Boolean); if (!L.length) continue; if (word) { words.push([word, y + 13]); y += HEAD; } const bw = (w - 40 - (n - 1) * 8) / n; L.forEach((q, i) => at.push([q, 20 + (i % n) * (bw + 8), y + Math.floor(i / n) * 40, bw])); y += Math.ceil(L.length / n) * 40; } return { at, words, deep: y }; }
  // (its rows and its buttons as many as the book has; held upright on a phone it is a low wide one, its buttons a line or two under it)
  function draw(g, P) {
    const C = book.face(tall); if (C.cards) { drawCards(g, P, C); return; } if (low) { drawLow(g, P); return; } const w = P.w, h = P.h, F = C; drawFrame(g, 0, 0, w, h, { cut: [18, 12, 18, 12], steps: { top: [[16, 130, 7]], left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['top0', 'left0', 'bottom0'], film: 0.72 });
    const sets = !tall && F.sets ? groups(F, w) : null, T = tall, y0 = T ? 30 : 34, n = T ? F.across || 4 : 2, deep = T ? 48 + (lines(F, n) - 1) * 38 : 12 + (sets ? sets.deep : lines(F, n) * 40); write(g, F.title, 20, y0, 14, { colour: INK.hot }); if (!T) write(g, 'Paused', w - 20, y0, 10, { align: 'right', colour: INK.soft }); write(g, F.long, 20, y0 + (T ? 34 : 42), T ? 21 : 25, { colour: '#ffffff', weight: 1.05 }); if (!T) write(g, 'long', w - 20, y0 + 42, 11, { align: 'right', colour: INK.soft });
    const rx = T ? 210 : 20, ry = T ? 34 : 118, rw = T ? w - 230 : w - 40, rh = T ? 17 : 24; if (!T) { write(g, F.heads[0], rx + rw - 62, ry - 22, 9, { align: 'right', colour: INK.soft }); write(g, F.heads[1], rx + rw, ry - 22, 9, { align: 'right', colour: INK.soft }); }
    F.rows.forEach(([n, a, b, short], i) => { const y = ry + i * rh; write(g, n, rx, y, T ? 10 : 12, { colour: INK.text }); if (a != null) write(g, String(a), rx + rw - (T ? 42 : 62), y, T ? 11 : 13, { align: 'right', colour: INK.hot }); if (b != null) { write(g, String(b), rx + rw, y, T ? 11 : 13, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); if (short) { g.beginPath(); outline(rx + rw - 26, y - (T ? 14 : 17), 31, T ? 18 : 22, { cut: [5, 0, 5, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, '#ffffff', 0.5); } } });
    // (one line, and never past the panel's edge: a long one is written a little smaller)
    write(g, F.say, 20, T ? h - deep - 10 : ry + F.rows.length * rh + 12, fitted(F.say, T ? 9.5 : 10, w - 40), { colour: INK.text });
    const by = h - deep, bw = T ? (w - 40 - (n - 1) * 7) / n : (w - 40 - 8) / 2; if (sets) for (const [t, y] of sets.words) write(g, t, 20, by + y, 10, { colour: INK.soft }); (sets ? sets.at : F.buttons.map((q, i) => [q, 20 + (i % n) * (bw + (T ? 7 : 8)), Math.floor(i / n) * (T ? 38 : 40), bw])).forEach(([[id, t, state], bx, down, bw]) => { const yy = by + down, off = state === 'off', hot = !off && P.hit(id, bx, yy, bw, 33, { act: id }); drawButton(g, bx, yy, bw, 33, off ? 'off' : hot || state === 'on' ? 'hot' : ''); if (id === 'snap') { const on = tick || S.shift; g.beginPath(); outline(bx + 11, yy + 10, 13, 13, { cut: [3, 0, 3, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, INK.hot, 0.5); if (on) { g.fillStyle = '#dff4ff'; g.fill(); } write(g, t, bx + 31, yy + 22, T ? 10 : 11.5, { colour: INK.hot }); } else write(g, t, bx + bw / 2, yy + 22, fitted(t, T ? 10 : bw < 70 ? 10.3 : 11.5, bw - 14), { align: 'center', colour: off ? INK.dim : INK.hot }); });
  }
  // everything the book has, laid out as light: a post but once, whoever shares it; a gate's piece has two stiles and a brace where a plain one has only rails
  const seen = new Map(), OPEN = [0.35, 1.12], ONE = new THREE.Quaternion(), rough = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  function build() {
    const L = book.light(), key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2); let k = 0, m = 0; seen.clear();
    const bar = (a, ya, c, yc, thick, wide, n) => { const dx = c[0] - a[0], dy = yc - ya, dz = c[1] - a[1], l = Math.hypot(dx, dy, dz); if (l < 0.05) return; Q.setFromUnitVectors(X, X1.set(dx / l, dy / l, dz / l)); put(k++, V.set((a[0] + c[0]) / 2, (ya + yc) / 2, (a[1] + c[1]) / 2), Q, P0.set(l, thick, wide), n); };
    // (a log stood at a place, turned as its line runs)
    const log = (x, z, tall, wide, n, q = ONE) => { if (m >= MOST) return; logs.setMatrixAt(m, M4.compose(V.set(x, heightAt(x, z) + tall / 2, z), q, P0.set(wide, tall, wide))); freshL.setX(m++, n); }, turned = (a, c) => Q.setFromAxisAngle(X1.set(0, 1, 0), -Math.atan2(c[1] - a[1], c[0] - a[0]));
    const lines = new Map(); for (const [a, c] of L.bays) for (const p of [a, c]) if (!lines.has(key(p))) lines.set(key(p), [a, c]);
    for (const p of L.posts) { const id = key(p); if (seen.has(id)) continue; seen.set(id, 1); const K = logs && LOOK_OF[p[3]], s = lines.get(id); if (K && K.logs) { log(p[0], p[1], K.post, 0.3, p[2], s ? turned(...s) : ONE); continue; } const h = K ? K.post : UP, w = K ? 0.42 : 0.13; put(k++, V.set(p[0], heightAt(p[0], p[1]) + h / 2, p[1]), s && K ? turned(...s) : Q.identity(), P0.set(K && K.bars ? 0.13 : w, h, K && K.bars ? 0.13 : w), p[2]); }
    for (const [a, c, n, gate, look, bays = 1] of L.bays) {
      const K = logs && LOOK_OF[look], at = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], l = Math.hypot(c[0] - a[0], c[1] - a[1]), ya = heightAt(a[0], a[1]), yc = heightAt(c[0], c[1]), y = (t) => ya + (yc - ya) * t;
      if (K && !gate && K.logs) { const w = l - 0.3, j = Math.max(1, Math.round(w / 0.215)), q = turned(a, c).clone(); for (let i = 0; i < j; i++) { const p = at((0.15 + w * (i + 0.5) / j) / l); log(p[0], p[1], K.tall + 0.2 * (rough(...p) - 0.5), w / j * 0.9, n, q); } continue; }
      if (K && !gate && K.bars) { for (const r of [0.34, 1.78]) bar(a, ya + r, c, yc + r, 0.05, 0.03, n); const j = Math.max(2, Math.round(l / K.bars / 2)); for (let i = 1; i < j; i++) { const p = at(i / j); put(k++, V.set(p[0], heightAt(p[0], p[1]) + K.tall / 2, p[1]), Q.identity(), P0.set(0.035, K.tall, 0.035), n); } continue; }
      if (K && !gate) { const h = K.tall / K.rows, q = turned(a, c).clone(); for (let r = 0; r < K.rows; r++) { const j = Math.max(1, Math.round(l / 0.62)), e = r % 2 ? 0.5 : 0; for (let i = 0; i < j + (e ? 1 : 0); i++) { const t0 = Math.max(0.1 / l, (i - e) / j), t1 = Math.min(1 - 0.1 / l, (i + 1 - e) / j); if (t1 - t0 < 0.04) continue; const t = (t0 + t1) / 2, p = at(t); put(k++, V.set(p[0], heightAt(p[0], p[1]) + h * (r + 0.5), p[1]), q, P0.set((t1 - t0) * l * 0.94, h * 0.9, 0.5 - 0.05 * r), n); } } continue; }
      if (!gate) { for (const r of RAILS) bar(a, ya + r, c, yc + r, 0.07, 0.05, n); continue; }
      // (a gate: a leaf, or two that meet in the middle, each a frame and its brace; as tall as the fence it is in)
      const f = K ? 2.15 / 1.12 : 1, leaves = bays > 1 ? [[0.05, 0.488], [0.95, 0.512]] : [[0.1, 0.9]], thick = K ? 0.09 : 0.07; for (const [s, e] of leaves) { for (const r of OPEN) bar(at(K ? s : s < 0.5 ? 0 : 1), y(s) + r * f, at(K ? e : e > 0.5 ? 1 : 0), y(e) + r * f, thick, 0.05, n); for (const t of [s, e]) put(k++, V.set(at(t)[0], y(t) + 0.72 * f, at(t)[1]), Q.identity(), P0.set(0.09, 0.95 * f, 0.09), n); bar(at(s), y(s) + 0.35 * f, at(e), y(e) + 1.12 * f, thick, 0.05, n); }
    }
    // (what stands already, seen from above: a bright line along its top; a gate a thinner one)
    if (on) for (const [a, c, gate, look] of L.stands || []) { const h = (LOOK_OF[look]?.post || UP) + 0.08; bar(a, heightAt(a[0], a[1]) + h, c, heightAt(c[0], c[1]) + h, 0.05, gate ? 0.12 : 0.34, SHADE.stands); }
    wires.count = Math.min(MOST, k); wires.instanceMatrix.needsUpdate = fresh.needsUpdate = true; if (logs) { logs.count = m; logs.visible = m > 0; logs.instanceMatrix.needsUpdate = freshL.needsUpdate = true; } let r = 0; if (on) for (const p of L.corners) if (r < RINGS) rings.setMatrixAt(r++, M4.makeTranslation(p[0], heightAt(p[0], p[1]) + 0.04, p[1])); rings.count = r; rings.instanceMatrix.needsUpdate = true;
    tags.forEach((T, i) => { const s = on && L.sides[i]; if (!s || long(s) < 0.4) { T.at = null; return; } const t = metres(long(s)); if (t !== T.text) { T.text = t; T.P.dirty = true; } T.at = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2]; }); panel.dirty = true;
  }
  const D = new THREE.Vector3(), at = (p) => (snapping() ? snap(p) : p);
  const api = { panel, book, wires, logs, tags, get on() { return on; }, get points() { return book.points; }, get closed() { return book.closed; }, get need() { return book.need; }, snapping, set shift(v) { if (S.shift === v) return; S.shift = v; if (raw) api.point(...raw); panel.dirty = true; }, set tick(v) { tick = v; panel.dirty = true; }, get tick() { return tick; }, build,
    // (seen by somebody on foot: all of the way 1, from above 0; and how dark it is out there, 0 to 1)
    walk(foot, dark = 0) { mat.uniforms.uFoot.value = foot; mat.uniforms.uDark.value = dark; },
    show(v) { on = v; panel.show(v); if (!v) { book.point(null); raw = null; S.shift = false; } build(); },
    // the pointer over the ground (null: off it); a click there
    point(x, z) { raw = x == null ? null : [x, z]; const p = raw && at(raw); book.point(p, snapping()); if (raw) G.grid.uAt.value.set(...(book.closed ? raw : p)); build(); },
    click(x, z) { book.click(at([x, z]), !!A.touch, snapping()); build(); },
    press(id) { if (id === 'snap') api.tick = !tick; else if (id === 'done') { A.go('walk'); return; } else book.press(id); build(); },
    layout(W, H, top) { const F = book.face(W < 700); tall = W < 700; low = !tall && H < 560 && !!A.touch; if (F.cards) panel.size(low ? LOW.w : tall ? Math.min(420, W - 24) : 250, cardsHigh(F)); else if (low) panel.size(LOW.w, lowHigh(F)); else if (tall) panel.size(Math.min(420, W - 24), 140 + 38 * lines(F, F.across || 4)); else panel.size(250, 154 + F.rows.length * 24 + (F.sets ? groups(F, 250).deep : 40 * lines(F, 2))); panel.group.position.set(tall ? 0 : W / 2 - panel.w / 2 - 26, tall ? -H / 2 + panel.h / 2 + 46 : H / 2 - top - panel.h / 2 - 22, 0); panel.dirty = true; },
    update(dt, camera, H) { grid += ((on && snapping() ? 1 : 0) - grid) * (1 - Math.exp(-dt * (on && snapping() ? 3.6 : 9))); if (grid < 0.004) grid = 0; G.grid.uGrid.value = grid; const up = D.set(0, 1, 0).applyQuaternion(camera.quaternion).clone();
      for (const T of tags) { T.P.show(!!T.at); if (T.at && T.P.group.visible) { const g = T.P.group; g.position.set(T.at[0], heightAt(...T.at) + UP, T.at[1]); const s = 2 * camera.position.distanceTo(g.position) * Math.tan(camera.fov * Math.PI / 360) / H; g.position.addScaledVector(up, 18 * s); g.scale.setScalar(s); g.quaternion.copy(camera.quaternion); } T.P.update(dt); } panel.update(dt); } };
  build(); return api;
}
