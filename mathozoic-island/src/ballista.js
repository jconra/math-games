// THE BALLISTA: the game's maker's own (assets/built/ballista.glb: every triangle as he made it, its stock, its two arms and its windlass pieces of their own so that they move; the string and the cables are drawn here, because
// they bend). A building: planned, asked about and raised like any (stations.js). You step behind it and take its two grips; it comes round and up after where you look, heavily; the left button lets the bolt go, and you wind it
// back with whole arms. When it is calm the angle is the question, out of the table painted on its side: right, and it stands raised right for this shot. Two bolts send a T. rex limping off for good, three bring it down (rules_weapons.js BALLISTA).
//   const M = makeBallista(G, W)     W: what weapons.js shares: { stuck, wield(), yours(id), struck(h, o), setting(), ask(target, d, done), sight, calm(a), partnerIn(from, dir, l) }
//   M.more (gather.js's), M.kind (stations.js's), M.job, M.fire(), M.step(dt), M.stop(), M.touch(on)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BUILDINGS } from './rules_things.js?v=12';
import { BALLISTA as R, AIM } from './rules_weapons.js?v=5';
import { angleFor, aimedAt } from './flight.js?v=2';
import { tableOf } from './aimsum.js?v=15';
import { inTheWay } from './follow.js?v=7';
import { inside } from '../../labs/dino/walk.js?v=6';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DEG = Math.PI / 180, NONE = { x: 0, y: 0, mag: 0 }, Y = V3(0, 1, 0);
// in his model's own units, its front toward -z: how large it is here (metres for one of them), how far it is raised as he made it, where it is hung, its arms' own axles, the string's ends and its middle, the bolt's way, the windlass's axle and its grips
const K = 2.15, A0 = 28.3 * DEG, HUNG = V3(0, 0.425, -0.05), F = V3(0, Math.sin(A0), -Math.cos(A0)), U = V3(0, Math.cos(A0), Math.sin(A0)), AXLE = V3(0.104, 0.755, -0.112), TIP = V3(0.425, 0.676, 0.036), NOCK = V3(0, 0.632, 0.119), CABLE = V3(0.077, 0.589, 0.104), WIND = V3(0, 0.3515, 0.2155), GRIP = V3(0.158, 0.425, 0.258), BACK = 0.19, STAND = 0.94, LONG = 1.75;
// its windlass: so many turns to wind it back, so many teeth on its wheel; and so many seconds before it is ready again the bolt lies in its groove
const TURNS = 3, TEETH = 8, LAID = 0.09;
const half = TIP.distanceTo(NOCK);
let file = null; const load = () => (file ||= new GLTFLoader().loadAsync(new URL('../assets/built/ballista.glb?v=1', import.meta.url).href).then((g) => { const M = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const n = /stand|head|windlass|armL|armR/.exec(o.name + ' ' + (o.parent?.name || '')); o.geometry.userData.kept = true; if (o.material.map) o.material.map.anisotropy = 4; if (n) M[n[0]] = o; }); return (file.M = M); }).catch((e) => { file = null; throw e; } /* (it did not come: it is asked for again) */));
// (the arm turned so far that the string, drawn back by `d`, is as long as it was)
const turned = (d) => { const n = NOCK.clone().addScaledVector(F, -d); let a = 0, b = 1.2; const at = (q) => TIP.clone().sub(AXLE).applyAxisAngle(U, -q).add(AXLE).distanceTo(n); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (at(m) > half) a = m; else b = m; } return (a + b) / 2; };

// (how it stands, in words: never a number below nought)
export const raised = (n) => (n ? `${n > 0 ? 'up' : 'down'} ${Math.abs(n)} ${Math.abs(n) === 1 ? 'degree' : 'degrees'}` : 'level');
export function makeBallista(G, W) {
  const { me, view, camera, input, carry, gather, sounds, isle, walls, scene } = G; let J = null, boltShape = null; const kind = BUILDINGS.ballista, v1 = V3(), v2 = V3(), Q = new THREE.Quaternion(), T = { animal: null, d: null, right: null, calm: 0, since: 99 };
  const bolt = () => { if (!boltShape) { const g = W.stuck.arrow.clone(), k = LONG / 0.776; g.scale(k * 0.8, k, k * 0.8); g.userData.kept = true; boltShape = g; } return boltShape; };
  const copy = (o) => { const m = new THREE.Mesh(o.geometry, o.material); m.castShadow = m.receiveShadow = true; return m; };
  // the table of angles, painted on the side of the stand: a board of its own with the numbers in white paint
  function table() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'), L = tableOf(); g.fillStyle = '#5b452f'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${i % 2 ? 30 : 120},${i % 2 ? 20 : 90},${i % 2 ? 10 : 60},.16)`; g.beginPath(); const y = (i * 37) % 256; g.moveTo(0, y); g.bezierCurveTo(80, y + 5, 160, y - 5, 256, y + (i % 5) - 2); g.stroke(); }
    g.fillStyle = '#e9e2cf'; g.strokeStyle = 'rgba(233,226,207,.7)'; g.lineWidth = 3; g.textBaseline = 'middle'; g.font = '700 27px "Trebuchet MS", Verdana, sans-serif'; L.forEach(([d, a], i) => { const y = 30 + i * 39; g.textAlign = 'right'; g.fillText(d + ' m', 122, y); g.fillText(a + '\u00b0', 226, y); if (i) { g.beginPath(); g.moveTo(22, y - 20); g.lineTo(234, y - 20); g.stroke(); } }); g.beginPath(); g.moveTo(146, 12); g.lineTo(146, 244); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const side = new THREE.MeshStandardMaterial({ color: 0x4d3a27, roughness: 0.9 }), m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.025), ((m) => [side, side, side, side, m, m])(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }))); /* (on both faces: the ballista comes round, the board does not) */ m.castShadow = true; return m;
  }
  function model(foot = {}) {
    const g = new THREE.Group(), his = new THREE.Group(), turn = new THREE.Group(), rise = new THREE.Group(), M = file.M, off = HUNG.clone().negate(); his.scale.setScalar(K); his.rotation.y = Math.PI; his.add(copy(M.stand), turn); turn.position.set(0, HUNG.y, 0); rise.position.set(0, 0, HUNG.z); turn.add(rise); const head = copy(M.head); head.position.copy(off); rise.add(head);
    const arms = ['armL', 'armR'].map((n, i) => { const a = new THREE.Group(), m = copy(M[n]), x = AXLE.clone(); if (i) x.x = -x.x; a.position.copy(x).add(off); m.position.copy(x).negate(); a.add(m); rise.add(a); return a; }), wind = new THREE.Group(), w = copy(M.windlass); wind.position.copy(WIND).add(off); w.position.copy(WIND).negate(); wind.add(w); rise.add(wind);
    const cord = new THREE.MeshStandardMaterial({ color: 0xb79a6a, roughness: 0.95 }), rod = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6), lines = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(rod, cord); m.castShadow = true; rise.add(m); return m; }), b = new THREE.Mesh(bolt(), W.stuck.material); b.scale.setScalar(1 / K); b.castShadow = true; rise.add(b);
    // (on a slope: a block of wood under each end of its cross that would hang in the air)
    for (const [x, z] of [[0.64, 0], [-0.64, 0], [0, 0.6], [0, -0.66]]) { const low = foot.ground?.(x, z) ?? 0; if (low < -0.03) { const h = 0.04 - low + 0.12, q = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.2), new THREE.MeshStandardMaterial({ color: 0x4d3a27, roughness: 0.95 })); q.position.set(x, 0.04 - h / 2, z); q.castShadow = q.receiveShadow = true; g.add(q); } }
    const t = table(); t.position.set(-0.36, 0.62, 0.1); t.rotation.set(0, -Math.PI / 2, 0); t.scale.setScalar(1); g.add(his); const post = new THREE.Group(); post.position.set(0, 0, 0); g.add(post); t.position.set(0.44, 0.62, -0.12); t.rotation.set(0.3, Math.PI * 0.86, 0, 'YXZ'); /* (turned to whoever stands behind it) */ g.add(t); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.055, 0.055), new THREE.MeshStandardMaterial({ color: 0x4d3a27, roughness: 0.95 })); arm.position.set(0.26, 0.62, -0.07); arm.rotation.y = 0.14; arm.castShadow = true; g.add(arm); g.userData.b = { his, turn, rise, arms, wind, lines, bolt: b, off, A: { yaw: 0, pitch: 6, wy: 0, wp: 0, draw: 1, wound: 0, bolt: 1 } }; pose(g.userData.b); return g;
  }
  // everything where it is just now: round and up, the string drawn so far back, the bolt on it
  function pose(q) {
    const A = q.A, d = BACK * A.draw, a = turned(d), n = NOCK.clone().addScaledVector(F, -d).add(q.off); q.turn.rotation.y = A.yaw; q.rise.rotation.x = A.pitch * DEG - A0; q.arms[0].quaternion.setFromAxisAngle(U, -a); q.arms[1].quaternion.setFromAxisAngle(U, a); q.wind.rotation.x = A.wound;
    const span = (m, p, r) => { const l = p.distanceTo(r); m.position.copy(p).lerp(r, 0.5); m.quaternion.setFromUnitVectors(Y, v1.copy(r).sub(p).divideScalar(l)); m.scale.set(1, l, 1); }; for (const s of [1, -1]) { const ax = AXLE.clone().setX(AXLE.x * s), tip = TIP.clone().setX(TIP.x * s).sub(ax).applyAxisAngle(U, -a * s).add(ax).add(q.off), i = s > 0 ? 0 : 1; span(q.lines[i], tip, n); span(q.lines[i + 2], tip, CABLE.clone().setX(CABLE.x * s).add(q.off)); }
    q.bolt.visible = A.bolt > 0.02; q.bolt.quaternion.setFromUnitVectors(Y, F); q.bolt.position.copy(n).addScaledVector(F, LONG / K * 0.5 + (1 - ease(A.bolt)) * 0.16).addScaledVector(U, (1 - ease(A.bolt)) * 0.12); q.bolt.scale.setScalar(Math.max(0.02, ease(A.bolt * 1.6)) / K);
  }
  const own = (b) => b.obj?.userData.b, head0 = (b) => b.turn * Math.PI / 2, heading = (b) => wrap(head0(b) + own(b).A.yaw);
  const place = (b, v, out) => { const q = own(b); b.obj.updateWorldMatrix(true, true); return q.rise.localToWorld(out.copy(v).add(q.off)); }, wayOf = (b, out) => { const h = heading(b), p = own(b).A.pitch * DEG; return out.set(Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)); };
  // ---- at it ----
  const spot = (b, h = heading(b)) => ({ x: b.x - Math.sin(h) * STAND, z: b.z - Math.cos(h) * STAND });
  function use(b) { if (J) { stop(); return; } place2 = null; if (W.setting() === 'friendly' || !own(b)) return; J = { b, state: 'go', t: 0, tool: carry.S?.hand || null, busy: 0 }; if (J.tool) carry.hold(null); }
  function stop() { if (!J) return; const j = J; J = null; W.wield().way = null; W.sight.aim({ on: false }); T.right = null; T.animal = null; if (T.asking) { T.asking = null; gather.ask.shut(); } G.saved(); after = [0.45, j.tool]; }
  let after = null;
  function fire() {
    if (!J || J.state !== 'man' || J.busy > 0 || T.asking) return; const b = J.b, q = own(b), from = place(b, NOCK.clone().addScaledVector(F, LONG / K * 0.55), V3()), way = wayOf(b, V3()); const word = T.animal && W.yours(T.animal.id) ? `Not at ${W.yours(T.animal.id).name}` : W.partnerIn(from, way, T.d ?? 60) ? 'Your partner is in the way' : null; if (word) { J.word = word; J.wordFor = 1.6; return; }
    J.busy = R.reload; J.tooth = 0; J.laid = false; J.t = 0; q.A.bolt = 0; J.kick = 1; sounds.play('ballista', { at: from.clone() }); const hit = (h) => { sounds.play('arrow lands', { at: v2.fromArray(h.at).clone() }); if (h.what === 'animal') W.struck(h, { harm: R.harm, push: R.push, from: { x: b.x, z: b.z } }); };
    W.stuck.shoot({ from: from.toArray(), at: from.clone().add(way).toArray(), per: 0, speed: R.speed, d: 60, id: 'bolt', thick: R.thick, on: hit, not: (a) => !!W.yours(a.id) }); T.right = null; T.shot = T.animal?.id;
  }
  // what it is meant for: the animal the picture's middle is at or above, and how far off it is; its angle, if the sum was right
  function look(dt) {
    const b = J.b, eye = camera.position.toArray(), way = v1.set(0, 0, -1).applyQuaternion(camera.quaternion).toArray(), N = isle.near(b.x, b.z, 150, 'animals').animals; for (const a of N) { const m = Math.hypot(a.x - b.x, a.z - b.z) < 90 && isle.minds.mouth?.(a.id); if (m) a.mouth = m; }
    const got = aimedAt(N, eye, way, { cone: 0.09, look: 150, drop: (d) => (T.right ? 0 : d * Math.tan((angleFor(d, R.speed) ?? 30) * DEG)), seen: W.seen }); T.animal = got ? got.animal : null; const from = place(b, NOCK, v2); T.d = got ? Math.hypot(got.mid[0] - from.x, got.mid[2] - from.z) : null; T.up = got ? got.mid[1] - from.y : 0; if (T.right && (!T.animal || T.animal.id !== T.right)) { if ((T.lost = (T.lost || 0) + dt) > 1.5) T.right = null; } else T.lost = 0;
    let yaw = Math.atan2(way[0], way[2]), pitch = Math.asin(way[1]) / DEG; if (got) { const t = got.d, px = eye[0] + way[0] * t, pz = eye[2] + way[2] * t; yaw = Math.atan2(px - b.x, pz - b.z); if (T.right === got.animal.id) { yaw = Math.atan2(got.mid[0] - b.x, got.mid[2] - b.z); pitch = angleFor(T.d, R.speed, T.up) ?? pitch; } } return [yaw, clamp(pitch, R.low, R.high)];
  }
  // your partner meanwhile: beside it, about level with you, watching what you aim at; never before the bolt, and never between the camera (it stands further back here) and you. As it comes round they come round with it
  let place2 = null; function beside(b) {
    const P = G.partner.pos, h = heading(b), s = spot(b, h), sh = G.ways?.near?.(b.x, b.z) || [], eye = view.own ? null : { eye: [camera.position.x, camera.position.z], yaw: view.yaw };
    const good = (x, z, k = 1) => { const a = Math.abs(wrap(Math.atan2(x - b.x, z - b.z) - h)); return a > 0.85 / k && Math.hypot(x - b.x, z - b.z) > 1.45 / k && Math.hypot(x - s.x, z - s.z) > 1.1 / k && !(eye && inTheWay(eye, s, x, z, 1 / k)) && sh.every((q) => inside(q, x, z, 0.35)[0] <= 0) && !(isle.waterDepthAt(x, z) > 0.6); };
    if (place2 && !good(...place2, 1.15)) place2 = null;
    if (!place2) { let best = 1e9; if (good(P.x, P.z) && Math.hypot(P.x - b.x, P.z - b.z) < 3.4) place2 = [P.x, P.z]; else for (const a of [1.2, 1.5, 1.8, 1.0, 2.1]) for (const k of [1, -1]) for (const r of [2, 2.5, 3.1]) { const x = b.x + Math.sin(h + a * k) * r, z = b.z + Math.cos(h + a * k) * r, d = Math.hypot(x - P.x, z - P.z); if (d < best && good(x, z)) { best = d; place2 = [x, z]; } } }
    if (!place2) return null; const d = Math.hypot(place2[0] - P.x, place2[1] - P.z), t = T.animal; return { to: d > 0.25 ? place2 : null, v: d > 0.25 ? Math.min(d > 5 ? 4 : 2, 0.5 + d * 1.3) : 0, face: h, look: d > 1 ? null : t ? V3(t.x, (t.y || 0) + 1, t.z) : V3(b.x + Math.sin(h) * 12, P.y + 1.5, b.z + Math.cos(h) * 12) };
  }
  const more = {
    get busy() { return !!J; }, get arms() { return !!J && J.state === 'man'; }, get lifted() { return !!J && J.state === 'man'; }, get aims() { return J ? W.wield().aims : 0; }, here() {}, mate: () => (J ? beside(J.b) : null),
    before(dt, o, push) {
      if (!J) return null; const b = J.b, q = own(b); if (!q) { stop(); return o; } J.t += dt; if (push || carry.open) { stop(); return o; }          // (E and Esc: weapons.js keys, first thing each frame)
      const h = heading(b), s = spot(b, h), dx = s.x - me.pos.x, dz = s.z - me.pos.z, d = Math.hypot(dx, dz);
      if (J.state === 'go') {
        // (round it, not through it: to its side first, if it stands between)
        let tx = s.x, tz = s.z; const mx = me.pos.x - b.x, mz = me.pos.z - b.z, a = Math.atan2(mx, mz), want = wrap(h + Math.PI), off2 = wrap(want - a); if (Math.abs(off2) > 0.5) { const n = a + Math.sign(off2) * Math.min(0.55, Math.abs(off2)), r = 1.75; tx = b.x + Math.sin(n) * r; tz = b.z + Math.cos(n) * r; }
        if (d > 0.07 && J.t < 9) return { ...o, move: { x: 0, y: 1, mag: clamp((0.25 + d * 2) / 2, 0.12, 0.75) }, run: false, yaw: Math.atan2(tx - me.pos.x, tz - me.pos.z) }; const ok = Math.abs(wrap(h - me.heading)) < 0.1 && !me.turning?.on; if (ok || J.t > 10) { J.state = 'man'; J.t = 0; view.yaw = view.own ? h : view.yaw; } return { ...o, move: NONE, run: false, yaw: h, face: ok ? null : h };
      }
      // (the heavy thing comes round and up after where you look: it takes time to start and to stop)
      const A = q.A, [yaw, pitch] = look(dt), still = J.busy > 0 ? 0.15 : 1, ey = wrap(yaw - heading(b)), ep = pitch - A.pitch, wy = clamp(ey * 3.2, -R.turn, R.turn) * still, wp = clamp(ep * 3, -R.raise / DEG, R.raise / DEG) * still; A.wy += clamp(wy - A.wy, -1.9 * dt, 1.9 * dt); A.wp += clamp(wp - A.wp, -60 * dt, 60 * dt); A.yaw = wrap(A.yaw + A.wy * dt); A.pitch = clamp(A.pitch + A.wp * dt, R.low, R.high); J.off = Math.abs(ey) + Math.abs(ep) * DEG;
      // let go, and wound back: the string home in a blink, then the windlass, hand over hand, and a new bolt laid on it
      if (J.busy > 0) { J.busy -= dt; const t = R.reload - J.busy; if (t < 0.09) A.draw = 1 - ease(t / 0.09) * 1.06; else if (t < 0.4) A.draw = -0.06 * Math.cos((t - 0.09) * 42) * Math.exp(-(t - 0.09) * 11); else { const u = clamp((t - 0.55) / (R.reload - 1.15)); A.draw = Math.max(0, u); A.wound = -u * Math.PI * 2 * TURNS; J.winds = u > 0 && u < 1; A.bolt = clamp((t - (R.reload - 0.55)) / 0.5); } if (J.busy <= 0) { A.draw = 1; A.bolt = 1; A.wound = 0; J.winds = false; } }
      // (each tooth of the windlass as it goes by under its catch, tighter as the string comes back; and the bolt, 0.14 s before it lies: DINO — BOLT LAID ON slides so long)
      if (J.busy > 0 && A.wound) { const n = Math.floor(A.draw * TURNS * TEETH + 1e-6); if (n > J.tooth) sounds.play('ballista wound', { at: place(b, WIND, v2).clone(), k: n % (TEETH / 2) ? 0.75 : 1, values: { tone: A.draw * 1.2 - 0.6 } }); J.tooth = n; }
      if (J.busy > 0 && J.busy < LAID + 0.14 && !J.laid) { J.laid = true; sounds.play('bolt laid', { at: place(b, NOCK, v2).clone() }); }
      J.kick = Math.max(0, (J.kick || 0) - dt / 0.35); pose(q); const nx = spot(b); walls.move(me.pos, (nx.x - me.pos.x) * Math.min(1, dt * 10), (nx.z - me.pos.z) * Math.min(1, dt * 10)); me.heading = wrap(me.heading + wrap(heading(b) - me.heading) * (1 - Math.exp(-dt * 9)));
      const w = W.wield(); w.way = 'ballista'; w.walks = false; w.look(heading(b), A.pitch * DEG * 0.6); const f = wayOf(b, V3()), side = V3(Math.cos(heading(b)), 0, -Math.sin(heading(b))); w.grips = ['L', 'R'].map((s2, i) => { const c = GRIP.clone().setX(GRIP.x * (i ? 1 : -1)).sub(WIND).applyAxisAngle(V3(1, 0, 0), A.wound).add(WIND), up = V3(0, 0.95, 0.35).normalize().applyAxisAngle(V3(1, 0, 0), A.wound).add(c); const p = place(b, c, V3()), e = place(b, up, V3()).sub(p).normalize(); return { p, h: e, f: f.clone(), side: side.clone().multiplyScalar(i ? -1 : 1) }; }); { const hands = (w.grips[0].p.y + w.grips[1].p.y) / 2 - me.pos.y, want = J.winds ? 0.72 + (0.95 - hands) * 0.9 : clamp((1.12 - hands) * 1.7, 0, 0.8); w.stoop = (w.stoop || 0) + (want - (w.stoop || 0)) * (1 - Math.exp(-dt * (J.winds ? 14 : 7))); } w.step(dt);
      return { ...o, move: NONE, run: false, yaw: me.heading, clip: 'Stand_Listen', clipSpeed: 1, face: null };
    },
  };
  const kindOf = { tall: 1.85, reach: 1.7, solid: [0.9, 0.9], load, model, use, get placed() { return W.setting() !== 'friendly'; }, at(b) { const q = own(b); if (Array.isArray(b.data.at)) [q.A.yaw, q.A.pitch] = b.data.at; pose(q); }, gone(b) { if (J && J.b === b) stop(); }, sign(b, S) { if (J) return false; if (W.setting() === 'friendly') { S.text = kind.name; S.dull = true; return S; } S.text = 'Aim the ballista'; return S; }, step() {} };
  return {
    more, kind: kindOf, fire, stop, T, get job() { return J; }, own, heading, spot,
    // each frame, after the camera: the sight, the question
    step(dt) {
      if (after && (after[0] -= dt) <= 0) { const id = after[1]; after = null; if (id && !J && !carry.S?.hand) carry.hold(id); } if (J && (G.of.danger?.busy || Math.hypot(J.b.x - me.pos.x, J.b.z - me.pos.z) > (J.state === 'man' ? 3 : 7))) stop(); /* (knocked down, or carried off: danger.js has the body then, and `before` above is never asked) */ if (!J || J.state !== 'man') return false; if (T.asking && W.threat()) { T.asking = null; gather.ask.shut(); T.since = 0; } const b = J.b, A = own(b).A; b.data.at = [+A.yaw.toFixed(3), +A.pitch.toFixed(1)]; if (J.wordFor > 0) J.wordFor -= dt; T.since += dt; const a = T.animal, up = Math.round(A.pitch);
      T.calm = a && a.id !== T.shot && W.calm(a) && J.busy <= 0 ? T.calm + dt : 0; if (gather.math && !T.asking && !gather.ask.isOpen && T.calm > AIM.calm && T.since > 20 && T.d > 14 && T.right !== a.id) { T.since = 0; const id = a.id; T.asking = W.ask(a, T.d, (right) => { T.asking = null; T.since = 0; if (right) T.right = id; }); if (!T.asking) T.since = -10; }
      W.sight.aim({ on: !T.asking, ready: J.busy <= 0 && J.off < 0.12, far: T.d, per: 0, right: !!T.right && a?.id === T.right, word: J.wordFor > 0 ? J.word : '', note: J.wordFor > 0 || J.busy > 0 || (T.right && a?.id === T.right) ? '' : raised(up) }); return true;          // (put right by the answer: its own number says it no more)
    },
  };
}
