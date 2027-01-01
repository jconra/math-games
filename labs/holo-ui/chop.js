// USING A THING: a small prompt of light at the thing itself; the best axe taken by itself; the question on a card beside the
// tree (math on), or a ring that fills while the key is held (math off): both ask.js; then the same tree falls, a beam takes it
// away from its tip to its stump, and the same wood goes into storage. And the stand-in boulder and bush (stage.js), which give
// their stone and berries the same two ways. Which question: questions.js.
import * as THREE from 'three';
import { chopsFor, swingsFor, woodFrom, bestTool, room } from './logic.js?v=9';
import { logModel, modelOf, solidMaterial } from './items.js?v=6';
import { heightAt } from './stage.js?v=8';
import { makePrompt } from './prompt.js?v=10';
import { makeAsk } from './ask.js?v=13';

export function makeChop(A) {
  // ── the prompt ── (prompt.js; the thing it belongs to is where it hangs)
  const sign = makePrompt(A.front), prompt = sign.panel, V = new THREE.Vector3(), D = new THREE.Vector3();

  // ── the question at it, or the ring ── (ask.js. With math on the ring counts the chops the question counts, a swing's worth
  // of them lit at each bite; with math off, the swings)
  const ask = A.ask = makeAsk(A.front), { card, ring } = ask; let part = 0, swings = 4, chops = null, ringT = 0, tree = null; const UP = { tree: 1.45, stone: 1.0, berries: 1.0 };
  const fill = () => { const done = Math.floor(part * swings + 1e-6); ask.fill(part, { ticks: chops && chops <= 36 ? chops : swings, number: chops ? Math.round(done * chops / swings) : null, word: chops ? 'chops' : '' }); };
  // a thing's question at this player's level; each answer goes back to where it came from, to be recorded
  function question(t, kind, wide, done) { const q = A.asks.next(kind); tree = t; ask.open({ at: t.at, up: UP[kind], wide, q, pick: (i, o) => A.asks.answered(q, i, o), done: () => done(q), left: () => { if (!busy) tree = null; } }); }

  // ── chopping, falling ──
  // (one chop is one swing of the axe, swing.js; the tick on the ring, the chips and the shiver of the tree all come on the
  // frame its edge meets the wood. busy: come (walking to where they stand for it), then done and into (the blows landed,
  // and how far into the next); let go, the ring runs back a tick at a time)
  let busy = null; const chips = makeChips(A.scene), axis = new THREE.Vector3(), dir = new THREE.Vector3(), quat = new THREE.Quaternion(), DRAIN = 0.45;
  const start = (t, auto, q = null) => { tree = t; chops = q && q.chops; swings = swingsFor(chops || chopsFor(t.radius)); part = 0; busy = { come: true, auto, done: 0, into: 0, wait: DRAIN, at: A.standAt(t) }; ask.count({ at: t.at, ringUp: () => (A.eyes() ? 1.2 : 2.0) }); fill(); };
  const away = (at) => Math.hypot(at[0] - A.people.you.x, at[1] - A.people.you.z) > 0.3;
  const leave = () => { ask.ringOff(); busy = null; tree = null; };
  function begin(t) {          // E at a tree (or at the boulder, or the bush)
    if (busy || A.people.you.grip.busy || (ask.isOpen && tree === t)) return; if (t.kind) { gather(t); return; } const axe = bestTool(A.inv, 'axe'); if (!axe) return; A.pick(axe, true);
    if (A.math) { A.standAt(t); question(t, 'tree', 0.05, (q) => start(t, true, q)); } else start(t, false);
  }
  // the boulder and the bush: one question, or the key held; then what they give goes up the beam. As much either way
  function gather(t) {
    if (t.state !== 'up') return; A.sideOf(t); const give = () => { tree = null; t.state = 'going'; t.shake = 1; const n = Math.min(t.gives, Math.max(0, room(A.inv, t.kind) - A.beam.coming(t.kind))); if (t.gives - n) A.drop(t.kind, t.gives - n, [t.x + 0.5, t.z + 0.9]); chips.burst(V.set(t.x, t.y + t.high * 0.7, t.z), D.set(0, 0.6, 0), 14, t.bits); if (n) A.beam.send({ id: t.kind, n, secs: 1.5, size: t.kind === 'stone' ? 0.4 : 0.24, spread: [t.wide * 0.6, 0.2, t.wide * 0.6], from: (u, v) => v.set(t.x, t.y + t.high * (0.8 - 0.6 * u), t.z), onRun: (u) => t.take(u) }); else { t.take(1); A.beam.flash('No room: too heavy'); } };
    if (A.math) question(t, t.kind, t.wide, give); else { tree = t; ask.open({ at: t.at, up: UP[t.kind], wide: t.wide, ringUp: t.high + 0.35, q: null, secs: t.kind === 'stone' ? 2.6 : 1.8, done: give, left: () => { tree = null; } }); }
  }
  function stroke(t) { t.shake = 1; A.people.edge(V); D.set(A.people.you.x - t.x, 0, A.people.you.z - t.z).normalize(); chips.burst(V, D, 9, [0xd9b27c, 0xb98a55, 0x4b3a2c]); }
  function swing(dt, held) {
    const b = busy, t = tree, G = A.people.you.grip, go = b.auto || held;
    if (b.come) { if (!go) leave(); else if (!A.walk.going) { if (away(b.at)) leave(); else if (!G.busy) { b.come = false; A.people.chop(t, swings - b.done, t.seed + b.done, b.at[3]); } } return; }
    if (A.people.hits) { b.done = Math.min(swings, b.done + A.people.hits); b.into = 0; stroke(t); t.notch(b.done / swings, V.x - t.x - t.mid[0], V.z - t.z - t.mid[1]); }
    // (taken up again: from the same place, walked back to if they have strayed)
    if (go) { if (!G.busy) { if (away(b.at)) { b.at = A.standAt(t); b.come = true; return; } A.people.chop(t, swings - b.done, t.seed + b.done, b.at[3]); } b.wait = DRAIN; b.into = Math.max(G.into, b.into * Math.exp(-dt * 8)); }
    else { G.stop(); b.into *= Math.exp(-dt * 8); if (!G.busy && (b.wait -= dt) <= 0) { b.wait = DRAIN; b.done--; t.notch(Math.max(0, b.done / swings)); } }
    part = Math.min(1, Math.max(0, b.done + b.into) / swings); fill(); if (b.done >= swings) fell(t); else if (b.done < 0 || (!go && !G.busy && !b.done)) leave();
  }
  function fell(t) {
    ringT = 0.45; busy = { fall: true,  t: 0, tree: t, a: 0.02, v: 0 }; t.state = 'falling'; t.stump.visible = true; t.foot.value = t.footAt; if (t.shade) t.shade.visible = false; t.shake = 0;
    // (it falls away from who cut it, and away from the view; seen from behind them, a little to the open side)
    dir.set(t.x - A.people.you.x, 0, t.z - A.people.you.z).normalize(); const look = A.sight(t), off = look == null ? 0 : Math.sin(Math.atan2(-dir.x, -dir.z) - look), s = Math.abs(off) > 0.35 ? Math.sign(off) : t.x < 0 ? -1 : 1; dir.applyAxisAngle(axis.set(0, 1, 0), -s * 0.75); t.dir = dir.clone(); t.axis = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
  }
  // the beam takes the fallen tree, its tip first; what does not fit is left beside the stump as logs
  function collect(t) {
    const n = woodFrom(t), fits = Math.min(n, Math.max(0, room(A.inv, 'wood') - A.beam.coming('wood'))), L = t.high * 0.96, a = new THREE.Vector3(t.x, t.y + t.cut, t.z), lie = new THREE.Vector3(0, 1, 0).applyQuaternion(t.hinge.quaternion), secs = 0.42 * n + 0.35; t.plane.value.set(lie.x, lie.y, lie.z, 0);
    const base = lie.dot(a), at = (u) => L * (1 - u) + 0.0; const spread = [0.35, 0.3, 0.35], from = (u, v) => { const s = at(Math.min(1, u)); v.copy(a).addScaledVector(lie, s); return v; };
    const end = () => { t.plane.value.w = base - 1; t.hinge.visible = false; t.state = 'down'; }; t.plane.value.w = base + L + 0.5; busy = null; tree = null;
    if (fits) A.beam.send({ id: 'wood', n: fits, from, spread, secs, size: 0.62, onRun: (u) => { t.plane.value.w = base + at(u) + (u >= 1 ? -1 : 0); if (u >= 1) end(); } }); else { t.sweep = 0; A.beam.flash('No room: too heavy'); end(); }
    if (n - fits) A.drop('wood', n - fits, [t.x + t.dir.x * 0.9, t.z + t.dir.z * 0.9]);
  }

  return { prompt, ring, card, ask, answer: ask.answer, begin, cardClick: ask.click, shut() { ask.shut(); if (busy && busy.come) leave(); }, back: ask.back, help: ask.help, chips, get busy() { return !!busy; }, get tree() { return tree; }, get cardOpen() { return ask.isOpen; }, get chopping() { return !!busy && !busy.fall; },
    // (free to walk: on the way to the tree, or the key let go and the axe back at their side)
    get loose() { return !!busy && !busy.fall && (busy.come || !A.people.you.grip.busy); }, get part() { return part; },
    // what the prompt says and where it hangs this frame, or null
    update(dt, camera, target, held, H, tall) {
      if (target && !ask.isOpen && !busy && !(tree && tree.kind)) { const touch = A.touch, t = target; let text = t.word, dull = false; if (t.kind === 'tree' && !bestTool(A.inv, 'axe')) { text = 'No axe'; dull = true; } sign.set(touch ? 'Tap' : 'E', t.kind !== 'pile' && !A.math && !dull ? 'Hold to ' + text.toLowerCase() : text, dull); prompt.show(true); }
      else prompt.show(false);
      if (target) sign.hang(camera, target.at, target.up, H, target.kind === 'tree' ? 16 : 0);
      if (busy && !busy.fall) swing(dt, held);
      if (busy && busy.fall) { const b = busy, t = b.tree, flat = 1.5; b.t += dt; b.v += Math.sin(Math.max(0.05, b.a)) * 5.2 * dt; b.a += b.v * dt; if (b.a > flat) { if (!b.hit) { b.hit = true; for (let i = 1; i < 6; i++) { V.set(t.x, t.y + 0.25, t.z).addScaledVector(t.dir, t.high * i / 6); chips.burst(V, D.set(0, 1, 0), 12, [0x6f8f45, 0x86a552, 0x8a7a58]); } } b.a = flat; b.v *= -0.2; if (Math.abs(b.v) < 0.12) { b.v = 0; b.rest = (b.rest || 0) + dt; } } t.hinge.quaternion.setFromAxisAngle(t.axis, b.a); if (b.rest > 0.35) collect(t); }
      for (const t of A.stage.trees) if (t.state === 'up' && t.shake > 0) { t.shake = Math.max(0, t.shake - dt * 3.5); t.hinge.quaternion.setFromAxisAngle(axis.set(0.6, 0, 0.8), Math.sin(t.shake * 26) * 0.012 * t.shake); }
      if (ringT > 0 && (ringT -= dt) <= 0) ask.ringOff();                                // (the last chop is read before the ring goes)
      prompt.update(dt); ask.update(dt, camera, { W: A.W, H, held, touch: A.touch, top: A.top, tall, sway: 0.008 * A.drift * Math.sin(A.t) }); chips.update(dt); for (const t of A.stage.things) t.update(dt);
    } };
}

// bits of bark, wood and leaf thrown up by a stroke and a fall
function makeChips(scene) {
  const N = 160, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(N * 3).fill(-99), 3), col = new THREE.BufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('position', pos); g.setAttribute('color', col); const P = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.034, vertexColors: true })); P.frustumCulled = false; scene.add(P); const v = Array.from({ length: N }, () => [0, 0, 0, 0]); let at = 0; const C = new THREE.Color();
  return { burst(p, d, n, cols) { for (let i = 0; i < n; i++) { const k = at = (at + 1) % N; pos.setXYZ(k, p.x, p.y, p.z); C.setHex(cols[i % cols.length]); col.setXYZ(k, C.r, C.g, C.b); v[k] = [d.x * 1.3 + (Math.random() - 0.5) * 2, 0.8 + Math.random() * 2, d.z * 1.3 + (Math.random() - 0.5) * 2, 1.5]; } col.needsUpdate = true; },
    update(dt) { for (let k = 0; k < N; k++) { const q = v[k]; if (q[3] <= 0) continue; q[3] -= dt; q[1] -= 9 * dt; let x = pos.getX(k) + q[0] * dt, y = pos.getY(k) + q[1] * dt, z = pos.getZ(k) + q[2] * dt; const f = heightAt(x, z) + 0.012; if (y < f) { y = f; q[0] = q[1] = q[2] = 0; } if (q[3] <= 0) y = -99; pos.setXYZ(k, x, y, z); } pos.needsUpdate = true; } };
}

// ── things lying about ── (logs from the start, whatever is dropped, wood that did not fit)
export function makePiles(A) {
  const list = [], LOG = logModel(0.95, 0.105, 71);
  function build(p) {
    if (p.group) A.scene.remove(p.group); const g = p.group = new THREE.Group(), n = Math.min(p.id === 'wood' ? 7 : 5, p.n), m = solidMaterial(); let k = 0;
    if (p.id === 'wood') { for (let row = 0; k < n; row++) { const c = Math.max(1, (n > 3 ? 4 : 3) - row); for (let i = 0; i < c && k < n; i++, k++) { const q = new THREE.Mesh(LOG, m); q.rotation.set(Math.PI / 2, 0, k * 1.3, 'YXZ'); q.position.set((i - (Math.min(c, n - k + i) - 1) / 2) * 0.22, 0.1 + row * 0.18, (k % 3) * 0.03); g.add(q); } } }
    else for (; k < n; k++) { const q = new THREE.Mesh(modelOf(p.id), m), s = { stone: 0.34, ore: 0.34, berries: 0.22, fibre: 0.4, spear: 1.6, axe: 0.7, ironaxe: 0.7, skin: 0.42, hide: 0.7, rope: 0.42 }[p.id] || 0.4; q.scale.setScalar(s); const a = k * 2.4; q.position.set(k ? Math.cos(a) * s * 0.8 : 0, s * (p.id === 'spear' || p.id === 'hide' || p.id === 'axe' || p.id === 'ironaxe' ? 0.07 : 0.34), k ? Math.sin(a) * s * 0.8 : 0); if (['spear', 'hide', 'axe', 'ironaxe'].includes(p.id)) q.rotation.set(-Math.PI / 2, 0, a); else q.rotation.y = a; g.add(q); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.position.set(p.x, heightAt(p.x, p.z), p.z); g.rotation.y = p.turn; A.scene.add(g);
  }
  return { list,
    put(id, n, x, z) { const near = list.find((p) => p.id === id && Math.hypot(p.x - x, p.z - z) < 0.9); if (near) { near.n += n; build(near); return near; } const p = { id, n, x, z, turn: Math.random() * 3 }; build(p); list.push(p); return p; },
    take(p) { const fits = Math.min(p.n, Math.max(0, room(A.inv, p.id) - A.beam.coming(p.id))); if (!fits) { A.beam.flash('No room: too heavy'); return 0; } const y = heightAt(p.x, p.z), n0 = p.n; if (fits === p.n) { list.splice(list.indexOf(p), 1); } else { p.n -= fits; }
      const G = p.group, kids = G.children.slice(), all = fits === n0; A.beam.send({ id: p.id, n: fits, secs: Math.min(1.8, 0.3 + 0.32 * Math.min(fits, 12)), size: p.id === 'wood' ? 0.95 : 0.4, spread: p.id === 'wood' ? [0.7, 0.3, 0.7] : [0.4, 0.2, 0.4], from: (u, v) => v.set(p.x, y + 0.32 * (1 - u) + 0.1, p.z), onRun: (u) => { if (all) kids.forEach((k, i) => { k.visible = i < kids.length * (1 - u) && u < 1; }); }, done: () => { if (all) A.scene.remove(G); else build(p); } }); return fits; } };
}
