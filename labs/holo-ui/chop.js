// USING A THING: a small prompt of light at the thing itself; the best axe taken by itself; the question on a card beside the
// tree (math on), or a ring that fills while the key is held (math off); then the same tree falls, a beam takes it away from
// its tip to its stump, and the same wood goes into storage.
import * as THREE from 'three';
import { Panel, keepIn } from './holo.js?v=3';
import { drawFrame, drawButton, outline, glow, INK } from './frame.js?v=1';
import { write, wrap, widthOf } from './type.js?v=1';
import { question, help, chopsFor, swingsFor, woodFrom, bestTool, room } from './logic.js?v=3';
import { fit } from './inventory.js?v=3';
import { logModel, modelOf, solidMaterial } from './items.js?v=3';
import { heightAt } from './stage.js?v=3';

const pxAt = (camera, p, H) => 2 * camera.position.distanceTo(p) * Math.tan(camera.fov * Math.PI / 360) / H;

export function makeChop(A) {
  // ── the prompt ── (its size on the screen is always the same; the thing it belongs to is where it hangs)
  let label = 'Chop', key = 'E', kw = 40, off = false, wide = 100; const V = new THREE.Vector3(), R = new THREE.Vector3(), D = new THREE.Vector3();
  const prompt = new Panel({ w: 150, h: 40, depth: false, order: 50, draw: (g, P) => {
    const hot = P.hit('go', 0, -4, P.w, P.h + 8, { go: true }); drawFrame(g, kw - 10, 3, P.w - kw + 10, 34, { cut: [0, 10, 0, 10], inner: 0, grid: 0, film: hot ? 0.8 : 0.58, line: hot ? 1.8 : 1.2 }); g.beginPath(); outline(0, 0, kw, 40, { cut: [11, 0, 11, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = hot ? 'rgba(110, 200, 255, 0.75)' : 'rgba(28, 104, 168, 0.8)'; g.fill(); glow(g, 1.6, '#bfe9ff', 1);
    write(g, key, kw / 2, 28, key.length > 1 ? 13 : 17, { align: 'center', colour: '#ffffff', weight: 1.25 }); write(g, label, kw + 12, 26, 14, { colour: off ? INK.soft : INK.hot }); } }); A.front.add(prompt.group); prompt.speed = 7;
  function setPrompt(k, text, dull) { if (k === key && text === label && dull === off) return; key = k; label = text; off = dull; kw = k.length > 1 ? widthOf(k, 13) + 24 : 40; const w = kw + 12 + widthOf(text, 14) + 18; if (Math.abs(w - wide) > 0.5) { wide = w; prompt.size(w, 40); } prompt.dirty = true; }

  // ── the ring ── with math on a tick for every chop the question counts, a swing's worth of them lit at each bite and the
  // number with them; with math off a tick for every swing
  let part = 0, swings = 4, chops = 12, ringT = 0; const ring = new Panel({ w: 120, h: 120, depth: false, order: 51, draw: (g) => {
    const n = A.math ? chops : swings, done = Math.floor(part * swings + 1e-6) * n / swings; g.beginPath(); g.arc(60, 60, 50, 0, 7); g.fillStyle = 'rgba(5, 26, 52, 0.5)'; g.fill(); g.beginPath(); g.arc(60, 60, 38, 0, 7); g.save(); g.globalAlpha = 0.45; glow(g, 0.9, INK.line, 0.4); g.restore();
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832 - 1.5708, b = (i + 1) / n * 6.2832 - 1.5708, m = 0.055, k = 3.5; g.beginPath(); g.moveTo(60 + Math.cos(a + m) * 43, 60 + Math.sin(a + m) * 43); g.arc(60, 60, 50, a + m + 0.03, b - m); g.lineTo(60 + Math.cos(b - m - k * 0.012) * 43, 60 + Math.sin(b - m - k * 0.012) * 43); g.arc(60, 60, 43, b - m - k * 0.012, a + m, true); g.closePath(); const on = i < done; g.fillStyle = on ? 'rgba(150, 222, 255, 0.92)' : 'rgba(30, 100, 160, 0.35)'; g.fill(); if (on) glow(g, 0.8, '#bfe9ff', 1); }
    g.beginPath(); g.arc(60, 60, 55, -1.5708, -1.5708 + Math.min(0.9999, part) * 6.2832); glow(g, 1.8, '#e6f7ff', 1); if (A.math) { write(g, String(done), 60, 67, 20, { align: 'center', colour: '#ffffff', weight: 1.1 }); write(g, 'chops', 60, 82, 7.5, { align: 'center', colour: INK.soft }); } else write(g, key === 'Tap' ? '' : 'E', 60, 69, 24, { align: 'center', colour: '#ffffff', weight: 1.2 }); } }); A.front.add(ring.group); ring.speed = 6;

  // ── the card ──
  let Qn = null, tree = null, helping = false, wrong = new Set(), won = -1, wonT = 0;
  const card = new Panel({ w: 372, h: 330, depth: false, order: 54, draw: drawCard }); A.front.add(card.group); card.speed = 3.4;
  function drawCard(g, P) {
    if (!Qn) return; const w = P.w, h = P.h; drawFrame(g, 0, 0, w, h, { cut: [20, 12, 20, 12], steps: { top: [[20, 160, 7]], right: [[-150, -50, 6]], bottom: [[-140, -26, 6]], left: [[70, 130, 5]] }, lit: ['top0', 'right0', 'left0'], film: 0.7 });
    write(g, 'Chop the tree', 24, 32, 14, { colour: INK.hot }); const x = P.hit('shut', w - 42, 6, 34, 34, { act: 'shut' }); g.beginPath(); g.moveTo(w - 31, 18); g.lineTo(w - 19, 30); g.moveTo(w - 19, 18); g.lineTo(w - 31, 30); glow(g, 1.3, x ? '#ffffff' : INK.soft, 0.6);
    // the trunk cut across, its radius marked: the question's own numbers
    const cx = w - 74, cy = 100, r = 40, q = tree.radius; for (let i = 1; i <= 4; i++) { g.save(); g.globalAlpha = i === 4 ? 1 : 0.4; g.beginPath(); for (let a = 0; a <= 48; a++) { const t = a / 48 * 6.2832, k = r * i / 4 * (1 + 0.03 * Math.sin(t * 3 + i) + 0.015 * Math.sin(t * 7)); g[a ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * k, cy + Math.sin(t) * k); } glow(g, i === 4 ? 1.7 : 0.8, INK.line, 0.7); g.restore(); }
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r, cy); glow(g, 1.5, '#ffffff', 1); if (helping) { g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy); glow(g, 1.5, '#8ad6ff', 1); write(g, q + ' in', cx - r / 2, cy - 6, 9, { align: 'center', colour: INK.hot }); write(g, 2 * q + ' in across', cx, cy + r + 18, 10, { align: 'center', colour: INK.hot }); } g.beginPath(); g.arc(cx, cy, 2.6, 0, 7); g.fillStyle = '#ffffff'; g.fill(); write(g, q + ' in', cx + r / 2, cy - 6, 9, { align: 'center', colour: '#ffffff' });
    let y = 58; const S = 12.5; if (!helping) { for (const t of wrap(Qn.lines[0], S, w - 152)) { write(g, t, 24, y, S, { colour: INK.text }); y += 21; } y = Math.max(y + 8, 160); for (const t of wrap(Qn.lines[1], 13.5, w - 48)) { write(g, t, 24, y, 13.5, { colour: '#ffffff', weight: 1.1 }); y += 22; } } else help(tree.radius).forEach((s, i) => { for (const t of wrap(s, 11.5, i < 2 ? w - 156 : w - 48)) { write(g, t, 24, y, 11.5, { colour: i === 2 ? '#ffffff' : INK.text }); y += 17.5; } y += 6; });
    // four answers, their keys outside them
    const bw = (w - 48 - 20 - 2 * 24) / 2; Qn.answers.forEach((v, i) => { const bx = 24 + 24 + (i % 2) * (bw + 24 + 20), by = 188 + Math.floor(i / 2) * 50, bad = wrong.has(i), yes = won === i, hot = !bad && won < 0 && P.hit('ans:' + i, bx, by, bw, 40, { answer: i }); write(g, String(i + 1), bx - 9, by + 26, 12, { align: 'right', colour: bad ? INK.dim : INK.soft }); if (yes) { g.beginPath(); outline(bx - 2, by - 2, bw + 4, 44, { cut: [13, 0, 13, 0] }).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = 'rgba(190, 236, 255, 0.9)'; g.fill(); glow(g, 2.4, '#ffffff', 1.3); } else drawButton(g, bx, by, bw, 40, bad ? 'off' : hot ? 'hot' : ''); write(g, String(v), bx + bw / 2, by + 28, 17, { align: 'center', colour: yes ? '#06304f' : bad ? INK.dim : '#ffffff', weight: 1.1 }); if (bad) { g.beginPath(); g.moveTo(bx + bw / 2 - 16, by + 20); g.lineTo(bx + bw / 2 + 16, by + 20); glow(g, 1.2, INK.soft, 0.4); } });
    write(g, won >= 0 ? 'Yes!' : wrong.size ? 'Not that one. Try again.' : '', 24, h - 18, 11.5, { colour: INK.text }); const hh = P.hit('help', w - 122, h - 40, 74, 30, { act: 'help' }); drawButton(g, w - 122, h - 40, 74, 30, hh || helping ? 'hot' : ''); write(g, 'Help', w - 85, h - 19, 12, { align: 'center', colour: INK.hot }); write(g, 'H', w - 40, h - 19, 11, { colour: INK.soft });
  }
  const answer = (i) => { if (!Qn || won >= 0 || wrong.has(i) || Qn.answers[i] == null) return; if (Qn.answers[i] === Qn.right) { won = i; wonT = 0.55; } else wrong.add(i); card.dirty = true; };
  const shut = () => { card.show(false); if (!busy) tree = null; };
  function cardClick(r) { if (r.answer != null) answer(r.answer); else if (r.act === 'help') { helping = !helping; card.dirty = true; } else if (r.act === 'shut') { shut(); } }

  // ── chopping, falling ──
  // (one chop is one swing of the axe, swing.js; the tick on the ring, the chips and the shiver of the tree all come on the
  // frame its edge meets the wood. busy: come (walking to where they stand for it), then done and into (the blows landed,
  // and how far into the next); let go, the ring runs back a tick at a time)
  let busy = null; const chips = makeChips(A.scene), axis = new THREE.Vector3(), dir = new THREE.Vector3(), quat = new THREE.Quaternion(), DRAIN = 0.45;
  const start = (t, auto) => { tree = t; chops = chopsFor(t.radius); swings = swingsFor(t.radius); part = 0; busy = { come: true, auto, done: 0, into: 0, wait: DRAIN, at: A.standAt(t) }; ring.dirty = true; ring.show(true); };
  const away = (at) => Math.hypot(at[0] - A.people.you.x, at[1] - A.people.you.z) > 0.3;
  const leave = () => { ring.show(false); busy = null; tree = null; };
  function begin(t) {          // E at a tree
    if (busy || A.people.you.grip.busy || (card.want && tree === t)) return; const axe = bestTool(A.inv, 'axe'); if (!axe) return; A.pick(axe, true);
    if (A.math) { A.standAt(t); tree = t; Qn = question(t.radius, t.seed); helping = false; wrong = new Set(); won = -1; card.dirty = true; card.show(true); } else start(t, false);
  }
  function stroke(t) { t.shake = 1; A.people.edge(V); D.set(A.people.you.x - t.x, 0, A.people.you.z - t.z).normalize(); chips.burst(V, D, 9, [0xd9b27c, 0xb98a55, 0x4b3a2c]); }
  function swing(dt, held) {
    const b = busy, t = tree, G = A.people.you.grip, go = b.auto || held;
    if (b.come) { if (!go) leave(); else if (!A.walk.going) { if (away(b.at)) leave(); else if (!G.busy) { b.come = false; A.people.chop(t, swings - b.done, t.seed + b.done, b.at[3]); } } return; }
    if (A.people.hits) { b.done = Math.min(swings, b.done + A.people.hits); b.into = 0; stroke(t); t.notch(b.done / swings, V.x - t.x - t.mid[0], V.z - t.z - t.mid[1]); }
    // (taken up again: from the same place, walked back to if they have strayed)
    if (go) { if (!G.busy) { if (away(b.at)) { b.at = A.standAt(t); b.come = true; return; } A.people.chop(t, swings - b.done, t.seed + b.done, b.at[3]); } b.wait = DRAIN; b.into = Math.max(G.into, b.into * Math.exp(-dt * 8)); }
    else { G.stop(); b.into *= Math.exp(-dt * 8); if (!G.busy && (b.wait -= dt) <= 0) { b.wait = DRAIN; b.done--; t.notch(Math.max(0, b.done / swings)); } }
    part = Math.min(1, Math.max(0, b.done + b.into) / swings); ring.dirty = true; if (b.done >= swings) fell(t); else if (b.done < 0 || (!go && !G.busy && !b.done)) leave();
  }
  function fell(t) {
    ringT = 0.45; ring.dirty = true; busy = { fall: true,  t: 0, tree: t, a: 0.02, v: 0 }; t.state = 'falling'; t.stump.visible = true; t.foot.value = t.footAt; if (t.shade) t.shade.visible = false; t.shake = 0;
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

  return { prompt, ring, card, answer, begin, cardClick, shut, chips, get busy() { return !!busy; }, get tree() { return tree; }, get cardOpen() { return card.want > 0; }, get chopping() { return !!busy && !busy.fall; },
    // (free to walk: on the way to the tree, or the key let go and the axe back at their side)
    get loose() { return !!busy && !busy.fall && (busy.come || !A.people.you.grip.busy); }, get part() { return part; },
    help() { if (card.want) { helping = !helping; card.dirty = true; } },
    // what the prompt says and where it hangs this frame, or null
    update(dt, camera, target, held, H, tall) {
      if (target && !card.want && !busy) { const touch = A.touch, t = target; let text = t.word, dull = false; if (t.kind === 'tree' && !bestTool(A.inv, 'axe')) { text = 'No axe'; dull = true; } setPrompt(touch ? 'Tap' : 'E', t.kind === 'tree' && !A.math && !dull ? 'Hold to chop' : text, dull); prompt.show(true); }
      else prompt.show(false);
      if (target) { const p = target.at; V.set(p.x, p.y + target.up, p.z); const s = pxAt(camera, V, H) * 1.05; R.set(1, 0, 0).applyQuaternion(camera.quaternion); prompt.group.position.copy(V).addScaledVector(R, (prompt.w / 2 + (target.kind === 'tree' ? 16 : 0)) * s); keepIn(prompt, camera, s); prompt.group.quaternion.copy(camera.quaternion); prompt.group.scale.setScalar(s); }
      // the card on the tree's right, facing you: they stand on its left (people.js spot); on an upright screen above them both
      if (tree && card.group.visible) { V.set(tree.x, tree.y + 1.45, tree.z); const d = Math.max(0.9, camera.position.distanceTo(V)), s = tall ? fit(camera, d, card.w + 12, card.h, 0.94, 0.5) : Math.min(pxAt(camera, V, H) * 1.18, fit(camera, d, card.w, card.h, 0.42, 0.62)); R.set(1, 0, 0).applyQuaternion(camera.quaternion); D.set(0, 1, 0).applyQuaternion(camera.quaternion);
        if (tall) { camera.getWorldDirection(card.group.position).multiplyScalar(d).add(camera.position).addScaledVector(D, 0.25 * d); } else card.group.position.copy(V).addScaledVector(R, (card.w / 2 + 34) * s).addScaledVector(D, 0.008 * A.drift * Math.sin(A.t)); card.group.quaternion.copy(camera.quaternion); if (!tall) card.group.rotateY(-0.16); card.group.scale.setScalar(s); }
      if (won >= 0 && wonT > 0 && (wonT -= dt) <= 0) { card.show(false); start(tree, true); }
      if (busy && !busy.fall) swing(dt, held);
      // (the ring up beside the trunk, above the axe's way: neither hides the other; through your own eyes, at their height)
      if (tree && ring.group.visible) { V.set(tree.x, tree.y + (A.eyes() ? 1.2 : 2.0), tree.z); const s = pxAt(camera, V, H) * 1.05; R.set(1, 0, 0).applyQuaternion(camera.quaternion); ring.group.position.copy(V).addScaledVector(R, 78 * s); keepIn(ring, camera, s); ring.group.quaternion.copy(camera.quaternion); ring.group.scale.setScalar(s); }
      if (busy && busy.fall) { const b = busy, t = b.tree, flat = 1.5; b.t += dt; b.v += Math.sin(Math.max(0.05, b.a)) * 5.2 * dt; b.a += b.v * dt; if (b.a > flat) { if (!b.hit) { b.hit = true; for (let i = 1; i < 6; i++) { V.set(t.x, t.y + 0.25, t.z).addScaledVector(t.dir, t.high * i / 6); chips.burst(V, D.set(0, 1, 0), 12, [0x6f8f45, 0x86a552, 0x8a7a58]); } } b.a = flat; b.v *= -0.2; if (Math.abs(b.v) < 0.12) { b.v = 0; b.rest = (b.rest || 0) + dt; } } t.hinge.quaternion.setFromAxisAngle(t.axis, b.a); if (b.rest > 0.35) collect(t); }
      for (const t of A.stage.trees) if (t.state === 'up' && t.shake > 0) { t.shake = Math.max(0, t.shake - dt * 3.5); t.hinge.quaternion.setFromAxisAngle(axis.set(0.6, 0, 0.8), Math.sin(t.shake * 26) * 0.012 * t.shake); }
      if (ringT > 0 && (ringT -= dt) <= 0) ring.show(false);                                // (the last chop is read before the ring goes)
      for (const p of [prompt, ring, card]) p.update(dt); chips.update(dt);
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
