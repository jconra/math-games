// THE PACK AS IT IS REMEMBERED, AND THE WORK GLOVES (danger.js; the game's maker, 2027-01-02: "What about raptors that take away gloves for no reason?", "Maybe the next time you see the raptor it is wearing your glove").
// Your partner's two work gloves hang on the points of the fence by the workbench, or lie beside it while there is no fence. Some nights a raptor takes ONE and trots off with it, for no reason at all. Run after it and it lets it fall; else the next
// time you meet that raptor, by day or night, it WEARS the glove on a front claw, a little crooked, for good. It may come for the other. Nothing you need is ever taken.
// Which ones come, from where: packplan.js. What they then do: the simulation (people.js following, goesFor). Numbers: rules_danger.js `pack2`.
//   const B = makePack(G, had, { M, seed, line, ring })          B.call(day, n, bold)  calls a pack for that night     B.on(e) events of isle.minds: true if it was its own     B.step(dt)     B.plain()     B.gloves: [{ at: 'home' | 'mouth' | 'ground' | 'worn', id, x, z }, the other]     here, sign, use: gather.js's `more`
import * as THREE from 'three';
import { DANGER } from './rules_danger.js?v=12';
import { planOf } from './packplan.js?v=1';
import { makeGlove } from './glove.js?v=1';
import { makeTread } from './tread.js?v=1';

const R = DANGER.pack2, PAWS = ['R', 'L'], num = (v) => (Number.isFinite(v) ? v : undefined);
// (drawn over its whole hand, and somewhat bigger, for the claws are all in it: big: times the hand's own length; crooked: radians)
const WORN = { big: 1.5, tilt: -0.16, roll: 0.24 };
// where the hand of that arm is, from the skin of the model, in the bone's own measure: { bone, y0, y1, x, z (its middle), wide: is it wider along z than along x }. Worked out once for each model
const HANDS = new WeakMap(); function handOf(B, paw) {
  let K = HANDS.get(B.M); if (!K) HANDS.set(B.M, K = {}); if (K[paw] !== undefined) return K[paw]; K[paw] = null; let S = null; B.o.traverse((m) => { if (m.isSkinnedMesh && !S) S = m; }); if (!S) return null; const names = S.skeleton.bones.map((b) => b.name), own = names.indexOf(`arm_${paw}_hand`), i = own >= 0 ? own : names.indexOf(`arm_${paw}_lo`); if (i < 0) return null;
  const P = S.geometry.attributes.position, J = S.geometry.attributes.skinIndex, Q = S.geometry.attributes.skinWeight, M4 = new THREE.Matrix4().multiplyMatrices(S.skeleton.boneInverses[i], S.bindMatrix), L = []; for (let k = 0; k < P.count; k++) { let w = 0; for (let c = 0; c < 4; c++) if (J.getComponent(k, c) === i) w += Q.getComponent(k, c); if (w > 0.55) L.push(new THREE.Vector3().fromBufferAttribute(P, k).applyMatrix4(M4)); } if (!L.length) return null;
  const top = Math.max(...L.map((v) => v.y)), H = own >= 0 ? L : L.filter((v) => v.y > top * 0.52), box = new THREE.Box3().setFromPoints(H), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); return (K[paw] = { bone: names[i], y0: box.min.y, y1: box.max.y, x: c.x, z: c.z, wide: s.z > s.x });
}
export const gloveOf = (q) => (q && ['home', 'ground', 'worn', 'mouth'].includes(q.at) && (q.at === 'home' || q.at === 'ground' ? q.at === 'home' || (Number.isFinite(q.x) && Number.isFinite(q.z)) : q.id > 0) ? { at: q.at === 'mouth' ? 'worn' : q.at /* (the page was closed as it trotted off) */, id: q.id || 0, x: q.x || 0, z: q.z || 0, known: !!q.known } : { at: 'home', id: 0, x: 0, z: 0, known: false });
export function makePack(G, had, { M, seed, line, ring }) {
  const { isle, sounds, me, partner, scene, carry, camera, lab: L } = G, V = new THREE.Vector3(), W = new THREE.Vector3(); had = had && typeof had === 'object' ? had : {};
  const was = { ids: Array.isArray(had.ids) ? had.ids.filter((v) => v > 0).slice(0, 6) : [], from: num(had.from), gap: num(had.gap), hurt: !!had.hurt }, gloves = [0, 1].map((i) => gloveOf(had.gloves?.[i])); let made = null, home = null, look = 0, now = null, t = 0, last = 0;
  const side = (x, z) => Math.atan2(z - L.z, x - L.x), bodyOf = (id) => { const B = isle.bodies.get(id)?.body; return B && B.o.visible ? B : null; }, bench = () => G.of.stations?.all?.('bench')?.[0] || null, saved = () => G.saved?.();
  // where they are kept: on the points of the piece of the closed fence nearest the bench, or beside the bench
  function homes() {
    const b = bench(); if (!b) return null; if (ring()) { let best = null, d0 = Infinity; for (const id of isle.fence.runs()) { const r = isle.fence.run(id); if (!r || !r.closed) continue; for (const p of r.pieces) if (p.built && !p.gate) { const d = Math.hypot((p.a[0] + p.b[0]) / 2 - b.x, (p.a[2] + p.b[2]) / 2 - b.z); if (d < d0) { d0 = d; best = p; } } }
      const w = best && isle.fence.wall(best.id); if (w) return { piece: best.id, list: [w.a, w.b].map((a, i) => ({ x: a[0], z: a[2], y: a[1] + (w.tops?.[i] ?? w.tall) - 0.12 })), turn: Math.atan2(w.b[0] - w.a[0], w.b[2] - w.a[2]) + Math.PI / 2 }; }
    return { piece: null, list: [0, 1].map((i) => { const p = b.to(1.25, 0, 0.1 + i * 0.2); return { x: p.x, z: p.z, y: isle.heightAt(p.x, p.z) + 0.03 }; }), turn: b.turn || 0 };
  }
  const free = () => gloves.filter((g) => g.at === 'home').length, thief = () => gloves.find((g) => g.at === 'worn')?.id || 0;
  function falls(g, p) { g.at = 'ground'; g.id = 0; g.x = p.x; g.z = p.z; g.known = false; saved(); }
  const B = {
    gloves, was, get home() { return home; }, get plan() { return now; },
    call(day, n, bold) {
      home = homes(); const P = planOf(seed, day, { ...was, thief: thief() }, { fence: ring(), gloves: bold && home ? free() : 0 }), i = gloves.findIndex((g) => g.at === 'home'), at = P.glove && home ? home.list[i] : null; now = { ...P, glove: at ? i : -1, day, heard: false };
      M.call({ kind: 'raptor', n: P.n ?? n, bold, ids: P.ids, from: P.from, first: P.first, quiet: P.quiet, follow: P.follow, takes: at ? { x: at.x, z: at.z, piece: home.piece } : undefined }); was.hurt = false; was.ids = []; return now;
    },
    on(e) {
      if (e.what === 'called' && now && M.of(e.ids?.[0])?.kind === 'raptor') { was.ids = e.ids.slice(0, 6); return false; }
      if (e.what === 'edge' && now) { const a = M.of(e.id); if (a && was.ids[0] === e.id) { was.from = side(a.x, a.z); saved(); } return !!now.quiet || !!now.follow; }          // (one that comes quietly is not told of)
      if (e.what === 'found') { was.gap = side(e.x, e.z); saved(); return false; } if (e.what === 'been round') { was.gap = undefined; return true; }
      if (e.what === 'struck' && M.of(e.id)?.kind === 'raptor') was.hurt = true;
      if (e.what === 'takes') { const g = now && gloves[now.glove]; if (g && g.at === 'home') { g.at = 'mouth'; g.id = e.id; now.glove = -1; sounds.play('fence pushed', { at: M.mouth(e.id) || { x: e.x, y: isle.heightAt(e.x, e.z) + 1, z: e.z }, k: 0.5 }); saved(); } return true; }
      if (e.what === 'gone') { for (const g of gloves) if (g.at === 'mouth' && g.id === e.id) { g.at = 'worn'; saved(); } }
      if (e.what === 'struck' || e.what === 'falls' || e.what === 'lit') for (const g of gloves) if (g.id === e.id && (g.at === 'mouth' || (g.at === 'worn' && e.what === 'falls'))) { const m = M.mouth(e.id) || M.of(e.id) || e; if (Number.isFinite(m.x)) falls(g, m); }
      return e.what === 'wants it' || e.what === 'one step more';
    },
    // ---- a glove that lies there is picked up, and goes back to the other ----
    here(p, out) { gloves.forEach((g, i) => { if (g.at === 'ground' && Math.hypot(g.x - p.x, g.z - p.z) < 5) out.push({ kind: 'glove', id: 'glove ' + i, g, x: g.x, z: g.z, r: 0.2, reach: 1.7, last: 0, use: true, by: B }); }); },
    sign(q, S) { S.text = 'Pick up the glove'; S.at = new THREE.Vector3(q.g.x, isle.heightAt(q.g.x, q.g.z) + 0.55, q.g.z); return S; },
    use(q) { q.g.at = 'home'; q.g.id = 0; carry.word('The glove is back with the other', 3); saved(); }, before() { return null; }, mate() { return null; }, update() {}, busy: false,
    step(dt) {
      t += dt; if ((look -= dt) <= 0) { look = 1; home = homes(); } if (!home && gloves.every((g) => g.at === 'home')) { if (made) for (const m of made) m.o.visible = false; return; }
      made ||= [0, 1].map((i) => { const m = makeGlove({ left: i === 1 }); m.o.visible = false; scene.add(m.o); m.arm = new THREE.Vector3(); return m; });
      gloves.forEach((g, i) => {
        const m = made[i], o = m.o, h = home?.list[i]; o.visible = false; let shake = 0;
        if (g.at === 'home') { if (!h) return; o.visible = true; o.scale.setScalar(1); o.position.set(h.x, h.y, h.z); if (home.piece) o.rotation.set(0.1, home.turn, i ? -0.14 : 0.1); else o.rotation.set(Math.PI / 2, 0, home.turn + i * 0.5); return; }
        if (g.at === 'ground') { o.visible = true; o.scale.setScalar(1); o.position.set(g.x, isle.heightAt(g.x, g.z) + 0.035, g.z); o.rotation.set(Math.PI / 2, 0, g.x * 3 % 6); return; }
        const body = bodyOf(g.id); if (!body) return; body.o.updateWorldMatrix(true, true);
        if (g.at === 'mouth') {
          const p = M.mouth(g.id), a = M.of(g.id); if (!p) return; o.visible = true; o.scale.setScalar(1); const yaw = a ? a.heading : 0; o.position.set(p.x, p.y - 0.02, p.z); o.rotation.set(Math.PI * 0.92, yaw + Math.PI / 2, 0.35, 'YXZ'); shake = 0.7;
          // (you, running at it: it lets go, and runs)
          const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); if (d < R.chase && last - d > 0.2 * dt) { falls(g, p); isle.scareOff(g.id, { x: me.pos.x, z: me.pos.z }, 'chased', R.shy); } last = d;
        } else {
          const hand = handOf(body, PAWS[i]), bone = hand && body.o.getObjectByName(hand.bone); if (!bone) return; o.visible = true; bone.matrixWorld.decompose(o.position, o.quaternion, o.scale); const s = i ? -1 : 1, size = (hand.y1 - hand.y0) * o.scale.y * WORN.big / 0.24; V.set(hand.x, hand.y0 - (hand.y1 - hand.y0) * 0.1, hand.z).applyMatrix4(bone.matrixWorld); o.position.copy(V);
          if (hand.wide) o.rotateY(s * Math.PI / 2); o.rotateX(WORN.tilt); o.rotateZ(WORN.roll * s); o.scale.setScalar(size); m.size = size; W.copy(V).sub(m.arm); shake = Math.min(1, W.length() / Math.max(dt, 0.004) * 0.25); m.arm.copy(V);
          // (your partner knows it again, once: seen by both of you, near enough)
          if (!g.known && Math.hypot(V.x - partner.pos.x, V.z - partner.pos.z) < R.notice && W.copy(V).project(camera).z < 1 && Math.abs(W.x) < 0.8 && Math.abs(W.y) < 0.9 && G.of.orders?.calls) { g.known = true; G.of.orders.calls('', { text: 'Is that... my glove?', secs: 5 }); saved(); }
        }
        m.flop(dt, shake);
      });
    },
    // (the one that goes along with you: each foot it sets down)
    feet: (() => { let tread = null, id = 0; return () => { if (!now?.follow) return; if (id !== was.ids[0]) { id = was.ids[0]; tread = makeTread(); } const b = id ? bodyOf(id) : null; if (!b) return; for (const k of tread(b)) sounds.play('raptor step', { at: b.o.position, k: k * R.step }); }; })(),
    over() { now = null; }, plain: () => ({ ids: was.ids, from: was.from, gap: was.gap, hurt: was.hurt, gloves: gloves.map((g) => ({ ...g })) }),
  }; return B;
}
