// ONE PAGE OF LIGHT FOR EVERY STATION: the workbench, the smelter, the lab's own fabricator (and the still) make things from it in batches. It stands beside you, thrown up from the station:
// what can be made, each a figure of light; what goes in and what comes out, in things you can count; what you have, yours and the crates'; how many, a dial (the wheel, the arrow keys, a thumb);
// one question for the batch (stationsum.js), or with the math off a ring held; then the page is gone and it is made where you can see it. Nothing waits for you, nothing is lost by walking off.
//   const P = makeStation(S)       S: stations.js       P.open(b)  b a building of a kind that has `makes`       P.shut(), P.open_, P.on (the page, its card, or your hands at work)
//   a kind that makes things: S.kind('bench', { makes: 'bench', by: 'hand' | 'time', spot: [x, y, z], ... })
//     makes   its rows in rules_things.js RECIPES (`at`)         by 'hand': you put the blows in, now         by 'time': it works by itself, so many seconds a piece (rules_stations.js), and what is
//     done lies there until taken: b.data.q [[recipe, how many are still to come], ...], b.data.out { id: n }, b.data.t seconds into the one under way         uses  units of power while it works
//     spot    where the thing is while it is made, in the building's own metres
import * as THREE from 'three';
import { Panel, HU, makeCone } from '../../labs/holo-ui/holo.js?v=5';
import { drawFrame, drawButton, drawSlot, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=3';
import { ItemView } from '../../labs/holo-ui/items.js?v=5';
import { setHold } from '../../pi-nebula/src/moves.js';
import { rowsFor, takes, most, coming, lying, recipe, saysOf, needsOf, wantsOf, sizeFor, cells, pulled } from './batch.js?v=3';
import { askBatch } from './stationsum.js?v=3';
import { many, word } from './say.js?v=3';
import { CIRC, circSaw } from './kinds.js?v=2';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k), NONE = { x: 0, y: 0, mag: 0 }, cap = (s) => s[0].toUpperCase() + s.slice(1);
export function makeStation(S) {
  const { G, R, stores } = S, { carry, gather, input, me, view, camera, canvas, scene } = G, hud = new THREE.Scene(), play = S.play, V = new THREE.Vector3(), W3 = new THREE.Vector3(); let b = null, up = false, L = [], pick = 0, n = 1, roll = 0, J = null, ring = 0, over = 0, finger = null, drag = null, tall = false, hum = null, tK = 0;
  const lens = new THREE.Vector3(), from1 = new THREE.Vector3(), X3 = new THREE.Vector3(), memory = new Map(), at = () => [b.x, b.z], r = () => L[pick], secs = (q) => R[q.kind]?.secs ?? 10, room = (q) => (q.K.by === 'time' ? (R[q.kind]?.waits ?? 12) - coming(q.data, q.K.makes) - lying(q.data) : Infinity), top = () => (r() ? most(r(), stores, at(), room(b)) : 0), power = () => S.powered(b);

  // ── what it says ──
  function lack() { if (b.K.uses && !power()) return S.whyOff(b); if (room(b) < r().gives) return 'It is full: take what is ready'; const M = stores.lacks(takes(r(), 1), at()); return needsOf(r(), M) || null; }
  let over_ = G.address?.get('page') === 'B';          // (?page=B, to choose by: it stands over the station itself and not beside it)
  const wide = () => (tall ? Math.min(420, carry.A.W - 20) : 348);
  const P = new Panel({ w: 348, h: 420, depth: false, order: 74, draw: (g, P) => {
    if (!b || !r()) return; const w = P.w, h = P.h, X = r(), list = [], no = lack(), m = top(), hush = gather.math; drawFrame(g, 0, 0, w, h, { cut: [18, 12, 18, 12], steps: { top: [[18, 140, 7]], right: [[h * 0.3, h * 0.56, 6]], bottom: [[-130, -26, 6]] }, lit: ['top0', 'right0', 'bottom0'], film: 0.74 });
    write(g, b.K.name, 20, 30, 14, { colour: INK.hot }); { const hx = P.hit('shut', w - 44, 8, 34, 30, { act: 'shut' }); g.beginPath(); g.moveTo(w - 32, 17); g.lineTo(w - 22, 27); g.moveTo(w - 22, 17); g.lineTo(w - 32, 27); glow(g, 1.6, hx ? '#ffffff' : INK.soft, hx ? 1 : 0.5); }
    // (what it makes: the numbers over their figures)
    const bright = [], SAY = saysOf(X), fit = (t, x, y, size, o = {}) => write(g, t, x, y, sizeFor(t, size, w - 40), o); let over1 = null; const C = cells(L.length, w - 40, tall ? 50 : 54), s = C.s; let y0 = 54; L.forEach((q, i) => { const x = 20 + (i % C.cols) * (s + C.gap), y0 = 54 + Math.floor(i / C.cols) * (s + 14), can = most(q, stores, at(), room(b)) > 0, hot = P.hit('make:' + i, x - 2, y0 - 2, s + 4, s + 4, { act: 'make:' + i }), on = i === pick; if (!input.touch && L.length > 1) write(g, String(i + 1), x + s - 3, y0 - 4, 9, { align: 'right', colour: on ? INK.hot : INK.soft }); drawSlot(g, x, y0, s, hot ? 'hot' : on ? 'on' : 'full'); list.push({ key: 'm' + i, id: q.id, x: x + s / 2, y: y0 + s * 0.47, size: s * 0.84, hot: on || hot, dim: !can && !on }); bright.push(['m' + i, can || on ? 2 : 1.3]); if (hot && !on) over1 = [q, can]; });
    // (a board at the bench: with the lab's saw, or why not)
    { const c = b.K.by === 'hand' && R.bench.sawn.includes(X.id) ? S.cordless(b) : null; if (c != null) SAY.line += c ? ', all in one cut' : '. The saw has no charge'; }
    // (so many of this make so many of that)
    y0 += (C.rows - 1) * (s + 14); let y = y0 + s + 28; write(g, SAY.name, 20, y, 16, { colour: '#ffffff', weight: 1.05 }); y += 12; const parts = [...Object.entries(X.of)], u = tall ? 44 : 50, arrow = 26, W = parts.length * (u + 24) + arrow + u + 24; let x = 20; const count = (k, q, cx, hot) => { write(g, String(q), cx, y + u * 0.66, 15, { colour: '#ffffff', align: 'right' }); list.push({ key: 'r' + k, id: k, x: cx + 6 + u / 2, y: y + u * 0.48, size: u * 0.9, hot }); };
    parts.forEach(([id, k], i) => { if (i) { write(g, '+', x - 4, y + u * 0.64, 12, { colour: INK.soft, align: 'center' }); } count(id, k, x + 18, true); x += u + 34; }); g.beginPath(); g.moveTo(x - 2, y + u / 2); g.lineTo(x + arrow - 8, y + u / 2); g.moveTo(x + arrow - 14, y + u / 2 - 6); g.lineTo(x + arrow - 8, y + u / 2); g.lineTo(x + arrow - 14, y + u / 2 + 6); glow(g, 1.6, INK.hot, 0.8); count(X.id === 'x' ? '' : X.id, X.gives, x + arrow + 16, true); void W; y += u + 18;
    // (pointed at another: its name, and what it still wants)
    const O = over1 && saysOf(over1[0]); if (O) fit((!over1[1] && wantsOf(over1[0], stores.lacks(takes(over1[0], 1), at()))) || O.name, 20, y, 10, { colour: '#ffffff' }); else fit(SAY.line, 20, y, 10, { colour: INK.text }); y += 10; if (fires()) { if (SAY.fire && !O) fit(SAY.fire, 20, y + 6, 10, { colour: INK.text }); y += 16; }
    // (what goes in, and what there is. What the question will ask for is kept back)
    const T = takes(X, Math.max(1, n)), rx = w - 20; write(g, 'takes', rx - 66, y + 12, 9, { align: 'right', colour: INK.soft }); write(g, 'have', rx, y + 12, 9, { align: 'right', colour: INK.soft }); Object.entries(T).forEach(([id, k], i) => { const yy = y + 30 + i * 19, have = stores.have(id, at()), short = have < k; write(g, cap(word(id, 2)), 20, yy, 11, { colour: INK.text }); write(g, hush && n > 1 ? '?' : String(k), rx - 66, yy, 12, { align: 'right', colour: INK.hot }); write(g, String(have), rx, yy, 12, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); }); y += 30 + rowsMost() * 19;
    // (the dial: how many. Its middle is what you get, its neighbours one batch less and one more)
    const dx = 20, dw = w - 40, dh = 46; P.hit('dial', dx, y - 4, dw, dh + 8, { act: 'dial' }); g.save(); g.beginPath(); outline(dx, y, dw, dh, { cut: [10, 10, 10, 10] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = 'rgba(16, 66, 112, 0.5)'; g.fill(); glow(g, 1.1, INK.line, 0.6); g.clip(); const mid = dx + dw / 2, step = 58; for (let k = Math.max(1, Math.floor(n - 3)); k <= Math.min(Math.max(m, 1), n + 3); k++) { const px = mid + (k - n + roll) * step, d = Math.abs(px - mid) / step, a = clamp(1.15 - d * 0.42, 0, 1); if (a <= 0.02) continue; g.globalAlpha = m ? a : 0.35; write(g, String(k * X.gives), px, y + 31, d < 0.5 ? 21 : 14, { align: 'center', colour: d < 0.5 ? '#ffffff' : INK.soft }); g.beginPath(); g.moveTo(px, y + 2); g.lineTo(px, y + (d < 0.5 ? 9 : 6)); for (let q = 1; q < 5; q++) { g.moveTo(px + q * step / 5, y + 2); g.lineTo(px + q * step / 5, y + 4); } glow(g, 1, INK.line, 0.5); } g.restore(); g.beginPath(); g.moveTo(mid - 6, y - 5); g.lineTo(mid, y + 2); g.lineTo(mid + 6, y - 5); g.closePath(); g.fillStyle = '#e6f7ff'; g.fill(); y += dh + 14;
    const off = !!no, bh = 38, hot = !off && P.hit('go', 20, y, w - 40, bh, { act: 'go' }), t = off ? no : `Make ${many(X.id, n * X.gives)}`, key = input.touch ? (gather.math ? '' : 'Hold') : 'E'; drawButton(g, 20, y, w - 40, bh, off ? 'off' : hot ? 'hot' : ''); const tz = sizeFor(t, 13, w - 64 - (off ? 0 : 40)), tw = widthOf(t, tz), kw = !off && key ? widthOf(key, 11) + 18 : 0, x1 = w / 2 - (tw + kw) / 2; if (kw) { g.beginPath(); outline(x1, y + 9, kw - 8, 20, { cut: [5, 0, 5, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = 'rgba(110, 200, 255, 0.35)'; g.fill(); glow(g, 1, '#bfe9ff', 0.7); write(g, key, x1 + (kw - 8) / 2, y + 23, 11, { align: 'center', colour: '#ffffff' }); } write(g, t, x1 + kw, y + 24, tz, { colour: off ? INK.soft : '#ffffff' });
    P.items(list); for (const [k, d] of bright) { const v = P.views.get(k); if (v) v.dim = d; } } }); P.speed = 3.6; hud.add(P.group); const cone = makeCone({ depth: false, order: 60, soft: 0.7 }); hud.add(cone.group);
  const fires = () => L.some((q) => q.burns), rowsMost = () => Math.max(1, ...L.map((q) => Object.keys(takes(q, 1)).length));
  function layout() { tall = carry.A.W < 700; const w = wide(), C = cells(L.length || 1, w - 40, tall ? 50 : 54), h = 54 + C.rows * (C.s + 14) - 14 + 28 + 12 + (tall ? 44 : 50) + 18 + 10 + 30 + (fires() ? 16 : 0) + rowsMost() * 19 + 60 + 38 + 16; if (P.w !== w || P.h !== h) P.size(w, h); const k = Math.min(1, (carry.A.H - (tall ? 90 : 40)) / h); P.group.scale.setScalar(k); if (tall) P.group.position.set(0, -carry.A.H / 2 + h * k / 2 + 18, 0); else if (over_) { b.to(0, b.K.tall * 0.8, 0, V).project(camera); const A = carry.A, kk = k * 0.86; P.group.scale.setScalar(kk); P.group.position.set(clamp(V.x * A.W / 2, -A.W / 2 + w * kk / 2 + 12, A.W / 2 - w * kk / 2 - 12), Math.min(V.y * A.H / 2 + h * kk / 2 + 10, A.H / 2 - h * kk / 2 - 12), 0); } else P.group.position.set(Math.min(carry.A.W / 2 - w * k / 2 - 28, 150 + w * k / 2), 0, 0); }

  // ── open and shut ──
  const set = (k) => { n = clamp(k, 1, Math.max(1, top())); P.dirty = true; }, choose = (i) => { if (i === pick || !L[i]) return; pick = i; memory.set(b.id, pick); n = 1; set(memory.get(b.id + L[i].id) || Math.min(4, Math.max(1, top()))); play('piece down'); };
  function open(q, i = null) { if (J || !q) return; b = q; L = rowsFor(q.K.makes); if (!L.length) return; pick = clamp(i ?? memory.get(q.id) ?? Math.max(0, L.findIndex((z) => most(z, stores, at(), room(q)) > 0)), 0, L.length - 1); n = 1; set(memory.get(q.id + r().id) || Math.min(4, Math.max(1, top()))); up = true; carry.show?.(false); layout(); P.dirty = true; P.show(true); play('card opens'); }
  function shut() { if (!up) return; up = false; drag = finger = null; P.show(false); P.setHot(null); play('card shuts'); if (J && J.state === 'hold') { gather.ask.ringOff(); hush(); J = null; } }
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; };
  // (the question put away for good: the page does not come back. One already answered right counts, and the work begins)
  let off = false; const letAsk = () => { off = true; gather.ask.shut(); off = false; if (J && J.state === 'ask') J = null; };
  // everything that is open goes, at once: the view from above is wanted, or the station is taken down. What was paid for is made and given
  function stop() { if (J && J.state === 'ask') letAsk(); if (J && J.state === 'work') finish(); shut(); if (over > 0) { over = 0; gather.ask.ringOff(); } }

  // ── make them ──
  function go() {
    if (!up || J || lack()) { if (up && !J) play('wrong'); return; } const X = r(), q = b, k = n; memory.set(b.id + X.id, n); J = { b: q, r: X, n: k, state: 'ask', t: 0 }; const f = q.to(...(q.K.spot || [0, 0.9, 0]), new THREE.Vector3()), foot = new THREE.Vector3((f.x + me.pos.x) / 2, me.pos.y, (f.z + me.pos.z) / 2);
    if (gather.math) { up = false; P.show(false); const Q = J.q = askBatch({ ...X, n: k, have: (id) => stores.have(id, at()) }, { grade: G.grade() }); play('card opens'); gather.ask.open({ at: foot, up: 1.35, wide: 0.75, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q: Q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J && J.q === Q) { J = null; if (!off) open(q, L.indexOf(X)); } }, done: () => { play('card shuts'); if (J && J.q === Q) start(); } }); }
    else { J.state = 'hold'; ring = 0; gather.ask.count({ at: foot, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = play('ring fills'); }
  }
  function start() {
    const { r: X, n: k } = J, q = J.b; up = false; P.show(false); const L2 = S.spend(takes(X, k), [q.x, q.z]); if (!L2) { J = null; return; } const spot = q.to(...(q.K.spot || [0, 0.9, 0]), new THREE.Vector3()), last = S.fly(L2, () => spot.clone().add(V.set((Math.random() - 0.5) * 0.3, 0.05, (Math.random() - 0.5) * 0.15)), { each: (id, m, v) => play('part laid', v) });
    if (q.K.by === 'time') { const d = q.data; (d.q = d.q || []).push([X.id, k, k]); if (d.t == null) d.t = -last; J = null; S.saved(); return; }
    // (what your hands are at is yours already: were the page put away now, it is in the save as made)
    q.data.out = q.data.out || {}; q.data.out[X.id] = (q.data.out[X.id] || 0) + k * X.gives; S.saved(); const sawn = R.bench.sawn.includes(X.id), B = R.bench, cord = sawn && S.cordless(q) ? circSaw() : null; if (cord) { cord.visible = false; scene.add(cord); } Object.assign(J, { state: 'work', t: -Math.max(0.2, last), sawn, cord, times: cord ? 1 : sawn ? B.strokes : B.blows, each: cord ? B.cord : sawn ? B.each : B.every, hit: 0, tool: carry.S?.hand || null, v: new ItemView(X.id, { order: 24 }) }); J.v.size = 0.42; J.v.group.position.copy(spot); J.v.group.position.y += 0.08; J.v.group.visible = false; scene.add(J.v.group); if (J.tool) carry.hold(null);          // (what you had in your hand is put by while the hammer is in it)
  }
  // what is ready goes up the beam
  function take(q) { const O = q.data.out; if (!O) return; delete q.data.out; const s = q.to(...(q.K.gives || q.K.spot || [0, 0.9, 0]), new THREE.Vector3()).toArray(); for (const [id, m] of Object.entries(O)) S.give(id, m, [s], [q.x, q.z]); S.saved(); }
  function finish() { const j = J; J = null; j.cord?.removeFromParent(); j.v.group.removeFromParent(); j.v.dispose(); letTool(j); me.moves.hold = null; me.moves.bow = 0; if (j.tool) carry.hold(j.tool); if (j.b.data.out) { play('made', j.v.group.position.clone()); take(j.b); } }

  // ── your hands at the work ── the hammer up and down, or the saw to and fro, the other hand on the piece
  const HOLD = { hands: [[0, 0, 0], [0, 0, 0]], palms: [[0, -1, 0], [0, 0, 0]], fingers: [[0, 0, 0], [0, 0, 0]], elbows: [[0, 0, 0], [0, 0, 0]], share: [1, 1] };
  function letTool(j) { const T = j.b.obj?.userData.tools; if (T) for (const k in T) { const o = T[k]; if (o.userData.was) { o.position.copy(o.userData.was[0]); o.rotation.copy(o.userData.was[1]); o.userData.was = null; } } }
  function atWork(dt) {
    const j = J, q = j.b, K = q.K, [sx, sy, sz] = K.spot || [0, 0.9, 0.2]; j.t += dt; const all = j.times * j.each, k = clamp(j.t / all, 0, 1), dir = (x, y, z) => { const c = Math.cos(q.turn * Math.PI / 2), s = Math.sin(q.turn * Math.PI / 2); return [x * c + z * s, y, -x * s + z * c]; }; if (j.t > 0) { const v = j.v; v.group.visible = true; v.hot = false; v.k = 1; v.turn = 0.35; v.update(0, 1); v.spin.rotation.set(0.1, q.turn * Math.PI / 2 + (j.cord ? Math.PI / 2 + 0.04 : 0.25), 0); v.u.uFront.value = k; v.solid.visible = k > 0; }
    if (!j.at) return; const u = clamp(j.t / j.each, 0, j.times), i = Math.floor(u), f = u - i, tool = j.cord ? null : q.obj?.userData.tools?.[j.sawn ? 'saw' : 'hammer']; let hx, hy, hz, tilt, yaw;
    // (a blow: up slowly, down fast, the head on the piece at two thirds of its time. A stroke: away from you and back)
    if (j.cord) return cuts(j, q, all, dir, sx, sy, sz, dt);
    if (j.sawn) { const p = Math.sin(u * Math.PI * 2) * 0.13; hx = sx + 0.13; hy = sy + 0.12; hz = sz + 0.2 + p; tilt = -0.16; yaw = Math.PI / 2 + 0.06; if (j.t > 0 && i > j.hit - 1 && j.hit < j.times) { j.hit++; play('saw', j.v.group.position); } }
    else { const rise = f < 0.42 ? ease(f / 0.42) : f < 0.66 ? 1 - ((f - 0.42) / 0.24) ** 2 : 0, h = j.t <= 0 || j.t >= all ? 0.25 : rise; hx = sx + 0.2; hy = sy + 0.1 + h * 0.2; hz = sz + 0.16 - h * 0.02; tilt = h * 1.0 - 0.05; yaw = Math.PI - 0.62; if (j.t > 0 && j.hit < j.times && u >= j.hit + 0.66) { j.hit++; play('bench knock', j.v.group.position); j.shake = 1; } } j.shake = Math.max(0, (j.shake || 0) - dt * 9); j.v.group.position.y = q.y + sy + 0.08 - 0.012 * j.shake;
    const p = (x, y, z, o) => { q.to(x, y, z, W3); o[0] = W3.x; o[1] = W3.y; o[2] = W3.z; }, w = clamp((j.t + 0.6) / 0.4, 0, 1) * clamp((all + 0.35 - j.t) / 0.3, 0, 1);
    // (the tool goes no further than the arm that holds it: half of what the arm lacks brings the whole stroke nearer, the rest makes it shorter)
    const near = (j.short || 0) / 2; hz += near; p(hx + 0.015, hy, hz + 0.075, HOLD.hands[1]); const m = Math.max(0, lacks(1, HOLD.hands[1], dir(0, 0, 1))); if (j.t > 0) j.short = Math.max(j.short || 0, near + m); hz += m; p(hx + 0.015, hy, hz + 0.075, HOLD.hands[1]);
    if (tool) { if (!tool.userData.was) tool.userData.was = [tool.position.clone(), tool.rotation.clone()]; const g = clamp((j.t + 0.5) / 0.3, 0, 1); tool.position.lerpVectors(tool.userData.was[0], V.set(hx, hy, hz), ease(g)); tool.rotation.set(0, yaw * ease(g), tilt * ease(g), 'YXZ'); }
    p(sx - 0.2, sy + 0.035, sz + 0.13, HOLD.hands[0]); rests(j, HOLD.hands[0], dir(0, 0, 1), dt); HOLD.palms[1] = dir(-0.9, -0.3, -0.2); HOLD.fingers[1] = dir(-0.35, -0.1, -0.9); HOLD.fingers[0] = dir(0.35, -0.12, -0.9); HOLD.elbows[0] = dir(-0.7, -0.5, 0.5); HOLD.elbows[1] = dir(0.7, -0.45, 0.5); HOLD.share[0] = HOLD.share[1] = w; setHold(me.moves, HOLD); me.moves.bow = (view.own ? OWN : 0.4 + j.lean) * w;
    if (j.t >= all + 0.3) finish();
  }

  // (how far a hand's place has to come back toward you, along `back`, for that arm to reach it; under 0 there is so much to spare. From the shoulder as it was a frame ago)
  const SH = new THREE.Vector3(), lacks = (i, at, back) => { const u = me.c.bones[i ? 'UpperArmR' : 'UpperArmL'], B = me.moves.body; if (!u || !B) return 0; u.getWorldPosition(SH); return pulled([at[0] - SH.x, at[1] - SH.y, at[2] - SH.z], back, (B.u + B.f) * 0.985); };
  // (the free hand lies on the bench as far in as the arm goes, and who has short arms leans in further, little by little: LEAN more at the most. Through your own eyes OWN and no more: the eyes do not go down with you, and the shoulders would come into the picture; the free hand reaches over the bench as it is, which from above looks laid on it)
  const LEAN = 0.22, OWN = 0.2, rests = (j, at, back, dt) => { if (view.own) return; const m = Math.max(0, lacks(0, at, back)); at[0] += back[0] * m; at[2] += back[2] * m; j.lean = clamp((j.lean || 0) + (m - 0.01) * dt * 4, 0, LEAN); };

  // THE LAB'S SAW, in one go: the piece lies away from you, the saw's plate on it, pushed from its near end to its far one; the right hand closed round the grip from behind, the left holding the piece well beside the cut.
  // He leans into it as it goes; and it never goes further than the arm that holds it (batch.js pulled), or the hand slides off the grip, as it did on 2026-12-27
  function cuts(j, q, all, dir, sx, sy, sz, dt) {
    const f = clamp(j.t / j.each, 0, 1), go = ease(clamp((f - 0.14) / 0.72, 0, 1)), g = ease(clamp((j.t + 0.5) / 0.4, 0, 1)), off = ease(clamp((j.t - all) / 0.3, 0, 1)), runs = f > 0.04 && f < 0.95, x = sx - CIRC.right + 0.12 * (1 - g), y = sy + 0.115 + CIRC.plate + 0.14 * (1 - g) + 0.05 * off + (runs ? 0.0012 * Math.sin(j.t * 190) : 0), z = sz + 0.2 + CIRC.ahead - go * 0.4 + 0.06 * (1 - g) + (j.back || 0), w = clamp((j.t + 0.6) / 0.4, 0, 1) * clamp((all + 0.35 - j.t) / 0.3, 0, 1);
    q.to(x, y, z, j.cord.position); j.cord.rotation.set(0.1 * (1 - g), q.turn * Math.PI / 2, 0, 'YXZ'); j.cord.visible = g > 0.02; j.cord.scale.setScalar(Math.max(0.02, Math.min(1, g * 1.3))); if (runs && !j.hit) { j.hit = 1; play('circular saw', j.v.group.position); }
    const p = (a, b2, c, o) => { q.to(a, b2, c, W3); o[0] = W3.x; o[1] = W3.y; o[2] = W3.z; }; p(x + 0.015, y + 0.052, z + 0.05, HOLD.hands[1]); j.back = Math.max(0, (j.back || 0) + lacks(1, HOLD.hands[1], dir(0, 0, 1))); p(sx - 0.24, sy + 0.035, sz + 0.2, HOLD.hands[0]); rests(j, HOLD.hands[0], dir(0, 0, 1), dt); HOLD.palms[1] = dir(-1, 0, 0); HOLD.fingers[1] = dir(0, -0.7, -0.7); HOLD.fingers[0] = dir(0.3, -0.12, -0.9); HOLD.elbows[0] = dir(-0.7, -0.5, 0.5); HOLD.elbows[1] = dir(0.6, 0.05, 0.75); HOLD.share[0] = HOLD.share[1] = w; setHold(me.moves, HOLD); me.moves.bow = (view.own ? OWN : Math.min(0.62, 0.2 + 0.24 * go + j.lean)) * w; if (j.t >= all + 0.3) finish();
  }

  // ── each frame ──
  const P0 = () => { const q = J ? J.b : b, s = q.K.stand || [0, (q.d || 1) / 2 + 0.34]; return [q.to(s[0], 0, s[1], new THREE.Vector3()), q.turn * Math.PI / 2 + Math.PI]; };
  function before(dt, o, push) {
    carry.numbers = carry.numbers && !up && !J; const walks = push && !(input.held('ArrowLeft') || input.held('ArrowRight') || input.held('ArrowUp') || input.held('ArrowDown')); if (!up && !J) return null; if (!walks) aside(dt, J ? J.b : b);
    if (J && J.state === 'ask') { if (walks || carry.open) { letAsk(); return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J && J.state === 'ask') J = null; return o; }
    if (J && J.state === 'hold') { const h = gather.held || finger != null; if (walks || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return walks ? null : { ...o, move: NONE, run: false }; } if (h) hum ||= play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.hold : -dt * 1.6), 0, 1); gather.ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); play('ring full'); over = 0.35; start(); } return { ...o, move: NONE, run: false, yaw: face(), face: turned() }; }
    // (hands at the work: you stand where it is done from, turned to it. A push lets go: it is made all the same)
    if (J) { if (walks || carry.open) { finish(); return walks ? null : o; } const [p, yaw] = P0(), dx = p.x - me.pos.x, dz = p.z - me.pos.z, d = Math.hypot(dx, dz); J.walk = (J.walk || 0) + dt; if (!J.at && d > 0.08 && J.walk < 3) { J.t = Math.min(J.t, -0.65); return { ...o, move: { x: 0, y: 1, mag: clamp((0.25 + d * 2.4) / 2, 0.12, 0.7) }, run: false, yaw: Math.atan2(dx, dz) }; } const ok = Math.abs(wrap(yaw - me.heading)) < 0.12 && !me.turning?.on && me.speed < 0.15; if (!J.at && !ok) J.t = Math.min(J.t, -0.65); J.at ||= ok; return { ...o, move: NONE, run: false, yaw, face: ok && !me.turning?.on ? null : yaw }; }
    if (walks) return null; return { ...o, move: NONE, run: false, yaw: face(), face: turned() };
  }
  // (the eyes behind you go round a little to your left, so that the work is seen beside you and not behind your back; unless you look about yourself)
  function aside(dt, q) {
    if (performance.now() - input.lookedAt < 1400) return; if (view.own) { if (J && J.state === 'work') { const s = q.to(...(q.K.spot || [0, 0.9, 0]), V), k = 1 - Math.exp(-dt * 3), dx = s.x - me.pos.x, dz = s.z - me.pos.z; view.yaw += wrap(Math.atan2(dx, dz) - view.yaw) * k; view.pitch += (clamp(Math.atan2(s.y - me.pos.y - 1.55, Math.hypot(dx, dz)), -0.8, 0.2) - view.pitch) * k; } return; }
    const f = Math.atan2(q.x - me.pos.x, q.z - me.pos.z), d = wrap(f - 0.8 - view.yaw); view.yaw += d * (1 - Math.exp(-dt * 2.4)); }
  const face = () => Math.atan2(b.x - me.pos.x, b.z - me.pos.z), turned = () => (me.speed < 0.2 && Math.abs(wrap(face() - me.heading)) > 0.4 ? face() : me.turning?.on ? face() : null);
  function keys() {
    if (!up) return; if (input.tap('Escape') | input.tap('KeyQ')) { shut(); return; } if (J) return; const l = input.tap('ArrowLeft'), rr = input.tap('ArrowRight'), u = input.tap('ArrowUp'), d = input.tap('ArrowDown'); if (l || rr || u || d) turn((rr ? 1 : 0) - (l ? 1 : 0) + (u ? 5 : 0) - (d ? 5 : 0)); for (let i = 1; i <= Math.min(9, L.length); i++) if (input.tap('Digit' + i) | input.tap('Numpad' + i)) choose(i - 1); if (input.tap('KeyE') | input.tap('Enter')) go();
  }
  function turn(d) { const was = n; set(n + d); if (n !== was) { roll += n - was; play('post marked'); } }
  function step(dt) {
    if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J && J.state === 'work') atWork(dt); if (up && Math.hypot(b.x - me.pos.x, b.z - me.pos.z) - Math.max(b.w, b.d) / 2 > R.shut) shut(); if (up && (carry.open || G.base.open || G.base.up)) shut(); if (roll) { roll *= Math.exp(-dt * 14); if (Math.abs(roll) < 0.01) roll = 0; P.dirty = true; }
    if (up) { layout(); tK += dt; if (tK > 0.5) { tK = 0; const m = Math.max(1, top()); if (n > m) n = m; P.dirty = true; } hot(); } P.update(dt);
    // (the light it stands in comes from the station's top, wherever that is on the screen)
    if (P.group.visible && b) {
      // (from the corner of its top nearest to the page, so that it does not cross you)
      const side = P.group.position.x, hw = b.w * 0.46, hd = b.d * 0.46, y = b.K.lens ?? b.tall; let best = 1e9; for (const p of b.K.lamps || (b.K.lens ? [[0, y, 0]] : [[-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd]])) { b.to(...p, V); X3.copy(V).project(camera); const d = Math.abs(X3.x * carry.A.W / 2 - side) - X3.y * carry.A.H * 0.25; if (X3.z < 1 && d < best) { best = d; from1.copy(V); } } if (P.open < 0.03) lens.copy(from1); else lens.lerp(from1, 1 - Math.exp(-dt * 6)); V.copy(lens); V.project(camera); const s = V.z < 1; W3.set(clamp(V.x, -1.2, 1.2) * carry.A.W / 2, clamp(V.y, -1.2, 1.2) * carry.A.H / 2, 0); cone.group.visible = s; cone.set(W3, P, 8); } else cone.group.visible = false;
  }
  // ── the pointer ──
  let mouse = null; const spotOf = (e) => { const q = canvas.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }, on = (x, y, pad = 0) => { const g = P.group, k = g.scale.x, m = [(x - carry.A.W / 2 - g.position.x) / k + P.w / 2, (y - carry.A.H / 2 + g.position.y) / k + P.h / 2]; return m[0] > -8 && m[1] > -8 && m[0] < P.w + 8 && m[1] < P.h + 8 ? { m, r: P.at(m[0], m[1], pad) } : null; };
  const hot = () => { const h = mouse && !input.touch ? on(...mouse) : null; P.setHot(h && h.r ? h.r.id : null); };
  canvas.addEventListener('pointerdown', (e) => { if (!up) return; const [x, y] = spotOf(e), t = e.pointerType !== 'mouse', h = on(x, y, t ? 6 : 0); if (!h) return; e.stopImmediatePropagation(); e.preventDefault(); if (t) input.touch = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } drag = { id: e.pointerId, x, x0: x, r: h.r, n0: n, moved: 0 }; if (h.r?.act === 'go' && !gather.math && !J) { finger = e.pointerId; go(); } }, true);
  canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' ? spotOf(e) : null; if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const [x] = spotOf(e); drag.moved = Math.max(drag.moved, Math.abs(x - drag.x0)); if (drag.r?.act === 'dial') { const k = P.group.scale.x, f = (drag.x0 - x) / (58 * k), was = n; set(Math.round(drag.n0 + f)); roll = clamp(n - (drag.n0 + f), -0.5, 0.5); if (n !== was) play('post marked'); P.dirty = true; } }, true);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, (e) => { if (e.pointerId === finger) finger = null; if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const d = drag; drag = null; if (k !== 'pointerup' || !up || !d.r) return; const [x, y] = spotOf(e), h = on(x, y, 6), a = d.r.act; if (!h || !h.r || h.r.id !== d.r.id) return; if (a === 'shut') shut(); else if (a.startsWith('make:')) choose(+a.slice(5)); else if (a === 'go') { if (gather.math) go(); } else if (a === 'dial' && d.moved < 8) turn(h.m[0] < P.w / 2 - 20 ? -1 : h.m[0] > P.w / 2 + 20 ? 1 : 0); }, true);
  canvas.addEventListener('wheel', (e) => { if (!up || J) return; e.preventDefault(); e.stopImmediatePropagation(); turn(e.deltaY < 0 ? 1 : -1); }, { capture: true, passive: false });

  const A = {
    P, get over() { return over_; }, set over(v) { over_ = !!v; }, open, shut, stop, above(dt) { cone.group.visible = false; P.update(dt); }, before, keys, step, take, makes: (q) => rowsFor(q.K.makes), get up() { return up; }, get on() { return up || !!J; }, get open_() { return up; }, get job() { return J; }, get n() { return n; }, get row() { return r(); }, get at() { return J ? J.b : up ? b : null; }, go, turn, choose,
    draw(R3) { if (!P.group.visible) return; const auto = R3.autoClear; R3.autoClear = false; R3.clearDepth(); R3.render(hud, carry.hudCam); R3.autoClear = auto; },
    recipe, mate() { return J || up ? S.watch(J ? J.b : b) : null; },
  };
  return A;
}
