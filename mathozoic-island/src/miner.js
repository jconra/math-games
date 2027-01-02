// THE ROBOT MINER (one of systems.js's): the game's maker's own robot, set to a place where ore is dug, digging there by itself for as long as it has power. "i thought the drilling robot was cool"; "I want it to be usable at a
// site for a long time". It is a building like any other (stations.js: from above it goes to the rock by itself; or with all it takes on you, at the seam: "Set up the robot miner"), but it lives: it looks for a spot on the
// seam, drills, draws back, drills again, shifts its feet, looks round at you; once a minute a lump comes loose, falls before it and goes over into the box beside it as light. The box holds 60; then it waits.
// When the groove has gone on by half a metre it steps after it and takes the box along. What is in the box you take ("Take the iron ore", one question a box); one of yours standing by takes what you cannot carry.
//   const M = await make(G)      M.at(siteId) -> the miner that stands there, or null      M.all()      numbers: rules_miner.js; sums: minerwork.js; its body: minerbody.js; the question: minersum.js
//   what the save keeps is in the building's own data: { site, n in the box, t seconds toward the next, paid }
import * as THREE from 'three';
import { Maker, T, modelOf, solidMaterial } from '../../labs/holo-ui/items.js?v=6';
import { add, fits as roomFor } from '../../labs/holo-ui/logic.js?v=9';
import { apart } from '../../labs/dino/footprint.js?v=3';
import { BUILDINGS, RECIPES } from './rules_things.js?v=12';
import { MINER as R } from './rules_miner.js?v=1';
import { standAt, late, spotAt, tick, heap } from './minerwork.js?v=1';
import { askTake } from './minersum.js?v=12';
import { load, still, makeBody, REST } from './minerbody.js?v=2';
import { real, plank } from './kinds.js?v=6';
import { listOf } from './batch.js?v=13';
import { hop, HOP } from './hop.js?v=1';
import { word } from './say.js?v=12';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 }, BOX = { x: -0.6, z: 0.12, w: 0.74, d: 1.16, h: 0.44 }, SIZE = { ore: 0.2, copperore: 0.2, sulfur: 0.17 }, DUST = { iron: [[0.58, 0.45, 0.39], [0.42, 0.2, 0.12]], copper: [[0.52, 0.61, 0.57], [0.32, 0.5, 0.42]], sulfur: [[0.74, 0.7, 0.5], [0.75, 0.68, 0.35]] };
const of = BUILDINGS.miner.of, some = (a, b) => a + Math.random() * (b - a);

export async function make(G) {
  const S = G.of.stations, { isle, scene, camera, renderer, carry, gather, sounds, me, partner, view } = G, ask = gather.ask, floor = (x, z) => isle.heightAt(x, z), V = new THREE.Vector3(), loose = [], group = new THREE.Group(); group.name = 'what the miner digs'; scene.add(group); let J = null;
  if (!S || !isle.site) return {};
  const all = () => S.all('miner'), site = (b) => { if (!b.data.site) { let best = null, least = R.site; for (const s of isle.sites) { const q = standAt(s), d = Math.hypot(q.x - b.x, q.z - b.z); if (d < least) { least = d; best = s; } } if (best) b.data.site = best.id; else return null; } return isle.site(b.data.site); };
  const at = (id, not = null) => [...S.recs.values()].find((b) => b.kind === 'miner' && b.id !== not && site(b)?.id === id) || null;

  // ── the thing itself ── as it is placed and as it rises it stands still; once it stands, it lives (minerbody.js)
  function model(foot) {
    const g = new THREE.Group(), o = still(); o.name = 'standing'; o.position.x = R.aside; g.add(o); const m = new Maker(), s = foot.seed, { w, d, h } = BOX, box = new THREE.Group(); box.name = 'its box';
    // (split boards on two short runners, its middle on the ground at 0: it lies as the ground there lies)
    for (const e of [-1, 1]) { m.at(T(e * (w / 2 - 0.1), 0.02, 0, 0, Math.PI / 2, 0)); plank(m, 0, 0, 0, d + 0.2, 0.09, 0.13, s + 3 + e); m.end(); for (let i = 0; i < 2; i++) { m.at(T(e * w / 2, 0.2 + i * 0.215, 0, 0, Math.PI / 2, 0)); m.at(T(0, 0, 0, Math.PI / 2, 0, 0)); plank(m, 0, 0, 0, d + 0.04, 0.2, 0.034, s + 7 + e * 2 + i); m.end(); m.end(); m.at(T(0, 0.2 + i * 0.215, e * d / 2, Math.PI / 2, 0, 0)); plank(m, 0, 0, 0, w, 0.2, 0.034, s + 17 + e * 2 + i); m.end(); } }
    for (let i = 0; i < 4; i++) plank(m, 0, 0.1, (i - 1.5) * d / 4, w - 0.02, d / 4 - 0.012, 0.03, s + 30 + i); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { m.at(T(i * (w / 2 - 0.035), h / 2 + 0.11, j * (d / 2 - 0.035), 0, 0, Math.PI / 2)); plank(m, 0, 0, 0, h, 0.05, 0.05, s + 40 + i * 2 + j); m.end(); }
    box.add(real(m)); g.add(box); lies(box, (x, z) => { const b = foot.b; if (!b) return 0; const q = b.to(x, 0, z, V); return floor(q.x, q.z) - b.y; }); return g;
  }
  // (over: how high the ground stands at a place of its square, over the square's own level)
  const N1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), lies = (box, over) => { const { x, z, w, d } = BOX, a = over(x - w / 2, z), b = over(x + w / 2, z), c = over(x, z - d / 2), e = over(x, z + d / 2); box.position.set(x, (a + b + c + e) / 4, z); box.quaternion.setFromUnitVectors(UP, N1.set((a - b) / w, 1, (c - e) / d).normalize()); }, boxOf = (b) => b.obj?.getObjectByName('its box') || null, boxLies = (b) => { const o = boxOf(b); if (o) lies(o, (x, z) => { const q = b.to(x, 0, z, V); return floor(q.x, q.z) - b.y; }); };
  function pile(b, s) { if (b.pile) return; const g = modelOf(s.gives), p = b.pile = new THREE.InstancedMesh(g, solidMaterial(), R.bin), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), k = SIZE[s.gives] || 0.2; heap.slice(0, R.bin).forEach((h, i) => { M.compose(V.set(h.x, 0.115 + h.y, h.z), q.setFromEuler(e.set(...h.turn)), new THREE.Vector3(k, k, k)); p.setMatrixAt(i, M); }); g.userData.kept = true; p.count = 0; p.castShadow = p.receiveShadow = true; p.frustumCulled = false; boxOf(b).add(p); }
  const heapAt = (b, i, v = new THREE.Vector3()) => { const h = heap[clamp(i, 0, heap.length - 1)]; const o = boxOf(b); return o ? o.localToWorld(v.set(h.x, 0.115 + h.y, h.z)) : b.to(BOX.x + h.x, 0.115 + h.y, BOX.z + h.z, v); };
  function lives(b) {
    if (b.body) return; const M = b.body = makeBody({ ground: floor }), s = site(b); if (s) pile(b, s); const p = b.to(R.aside, 0, 0); Object.assign(M, { x: p.x, z: p.z, tip: null, goal: new THREE.Vector3(), rate: 4, points: REST.points, aim: REST.points, lean: [0, -0.03, 0, 0], want: [0, -0.03, 0, 0], sway: [0, 0], bite: 0, spins: 0, state: 'off', t: 0, last: '', due: 0, seen: 0 });
    M.group.visible = false; scene.add(M.group); pose(b, 0.001); (renderer.compileAsync ? renderer.compileAsync(M.group, camera, scene).catch(() => {}) : Promise.resolve()).then(() => { if (b.body !== M) return; M.group.visible = true; const o = b.obj?.getObjectByName('standing'); if (o) o.visible = false; });
  }

  // ── how it goes about it ── one thing after another, none of them always as long, and no order to them that comes round again
  const frame = (b) => { const h = b.turn * Math.PI / 2; return { f: [Math.sin(h), Math.cos(h)], u: [Math.cos(h), -Math.sin(h)], h }; };
  const front = (b, ahead, y, side = 0, v = new THREE.Vector3()) => { const M = b.body, { f, u } = frame(b); return v.set(M.x - f[0] * ahead + u[0] * side, (M.level ?? b.y) + y, M.z - f[1] * ahead + u[1] * side); };
  const go = (M, state, t) => { M.state = state; M.t = t; }, rest = (b) => { const M = b.body; front(b, REST.tip[0] * R.size, REST.tip[1] * R.size, 0, M.goal); M.aim = REST.points; M.rate = 2.2; };
  function next(b, s) {
    const M = b.body, away = Math.hypot(me.pos.x - M.x, me.pos.z - M.z), { f } = frame(b), r = Math.random(), was = M.last; M.want[0] = 0; M.want[1] = 0; M.want[3] = null; M.spins = 0;
    if (was !== 'other') {
      M.last = 'other'; if (away < 7 && M.seen > 22 && r < 0.5) { M.seen = 0; const a = Math.atan2(me.pos.x - M.x, me.pos.z - M.z) - Math.atan2(-f[0], -f[1]); M.want[3] = clamp(wrap(a), -0.5, 0.5); front(b, 0.86, 0.95, -Math.sin(M.want[3]) * 0.3, M.goal); M.aim = -0.2; M.rate = 3; go(M, 'look', some(1.3, 2.4)); return; }
      if (r < 0.16) { M.want[0] = 0.07; M.want[1] = -0.035; front(b, 0.86, s.y - (M.level ?? b.y) + some(-0.12, 0.2), some(-0.2, 0.3), M.goal); M.aim = -0.5; M.rate = 2.6; go(M, 'peer', some(1, 1.9)); return; }
      if (r < 0.34) { M.sway = [clamp(M.sway[0] + some(-0.16, 0.16), -0.12, 0.12), some(-0.03, 0.05)]; front(b, 0.84, some(0.6, 0.85), 0, M.goal); M.aim = -0.45; M.rate = 3; go(M, 'shift', some(1.1, 1.7)); return; }
      if (r < 0.41) { front(b, 0.8, 0.7, 0, M.goal); M.aim = -0.9; M.rate = 5; go(M, 'shake', some(0.35, 0.6)); const p = M.legs[Math.floor(Math.random() * 4)]; isle.felled?.bits?.puff({ at: [p.x, p.y + 0.12, p.z], r: 0.1, n: 1, colour: [0.3, 0.14, 0.09], chips: 7, chip: [0.28, 0.1, 0.05], ground: p.y, push: 0.25 }); return; }
    }
    M.last = 'dig'; let p = null; for (let i = 0; i < 6 && !p; i++) { p = spotAt(s, some(-0.14, 0.3), some(-0.17, 0.17)); if (p && M.spot && i < 4 && Math.hypot(p.x - M.spot.x, p.y - M.spot.y, p.z - M.spot.z) < 0.13) p = null; } if (!p) { rest(b); go(M, 'wait', 2); return; }
    M.spot = p; M.left = Math.random() < 0.2 ? 1 : 2 + Math.floor(Math.random() * 4); M.deep = some(0.015, 0.035); M.aim = clamp(-0.12 - (p.y - s.y) * 0.8 + some(-0.22, 0.16), -0.6, 0.2); back(b, 0.1); M.rate = some(3, 5); M.spins = 7; go(M, 'comes', 1.3);
  }
  const back = (b, by) => { const M = b.body, { f } = frame(b), c = Math.cos(M.aim); M.goal.set(M.spot.x + f[0] * by * c, M.spot.y - Math.sin(M.aim) * by, M.spot.z + f[1] * by * c); };
  function act(b, s, dt, on) {
    const M = b.body, D = b.data, busy = on && s.left > 0 && (D.n || 0) < R.bin; M.t -= dt; M.seen += dt; M.bite = M.state === 'shake' ? 0.9 : Math.max(0, M.bite - dt * 5); const [dust, chip] = DUST[s.ore];
    if (!busy) { if (M.state !== 'off') { rest(b); M.want = [0, on ? 0 : -0.05, 0, null]; M.spins = 0; go(M, 'off', 0); } if (M.due) { M.due = 0; } return; }
    if (M.state === 'off') { front(b, 0.8, 1.2, 0, M.goal); M.aim = -0.15; M.rate = 2.4; M.want = [0, 0, 0, 0.3]; M.spins = 0; go(M, 'wakes', 1.5); return; }
    if (M.state === 'wakes') { if (M.t < 0.75) { M.want[3] = -0.25; M.spins = 18; } if (M.t <= 0) next(b, s); return; }
    if (M.state === 'comes') { if (M.t <= 0 || M.tip.distanceTo(M.goal) < 0.03) { M.deep += some(0.01, 0.025); back(b, -Math.min(0.1, M.deep)); M.rate = some(9, 16); M.spins = 34; go(M, 'in', some(0.45, 1.7)); M.hit = false; M.puff = 0; M.want[0] = 0.045; } return; }
    if (M.state === 'in') {          // (the dust drifts off the face; so little that the bit is seen turning in it)
      const p = [M.spot.x, M.spot.y, M.spot.z], { f } = frame(b), g = floor(M.x - f[0] * 0.8, M.z - f[1] * 0.8), B = isle.felled?.bits; if (!M.hit) { if ((M.tip.x - p[0]) * f[0] + (M.tip.z - p[2]) * f[1] > 0.012) { if (M.t < 0.2) M.t = 0.2; return; } M.hit = true; B?.puff({ at: [p[0] + f[0] * 0.16, p[1], p[2] + f[1] * 0.16], r: 0.11, n: 2, colour: dust, chips: 6, chip, ground: g, push: 0.3 }); }
      M.bite = 1; sounds.keep?.(b.id + 'drill', 'drill grinds', { at: M.tip.clone() }); if ((M.puff -= dt) <= 0) { M.puff = some(0.2, 0.5); B?.puff({ at: [p[0] + f[0] * 0.14, p[1] - 0.03, p[2] + f[1] * 0.14], r: 0.08, n: 1, colour: dust, chips: Math.random() < 0.6 ? 2 : 0, chip, ground: g, push: 0.16 }); back(b, -Math.min(0.1, M.deep + some(-0.012, 0.012))); }
      if (M.t <= 0) { M.left--; back(b, some(0.05, 0.12)); M.rate = 6; M.spins = 9; M.want[0] = 0; go(M, 'out', some(0.22, 0.6)); if (M.left <= 0 && M.due > 0) { M.due--; falls(b, s); } } return;
    }
    if (M.state === 'out') { if (M.t <= 0) { if (M.left > 0) go(M, 'comes', 0); else { M.spins = 0; go(M, 'wait', Math.random() < 0.3 ? some(1.2, 2.4) : some(0.2, 0.9)); } } return; } if (M.t <= 0) next(b, s);
  }
  // (where its middle is: over its place in the square, going there no faster than it can walk; its box comes along with it)
  function pose(b, dt) {
    const M = b.body, { f, u, h } = frame(b), to = b.to(R.aside, 0, 0, V), dx = to.x - M.x, dz = to.z - M.z, d = Math.hypot(dx, dz), k = d > 0.0005 ? Math.min(1, 0.2 * dt / d) : 1; if (d > 1.5) { M.x = to.x; M.z = to.z; } else { M.x += dx * k; M.z += dz * k; } if (d > 0.002 || M.off) { M.off = d > 0.002; const [ox, oz] = [M.x - to.x, M.z - to.z]; b.obj.position.set(b.x + ox, b.y + (floor(b.x + ox, b.z + oz) - floor(b.x, b.z)), b.z + oz); }
    if (!M.tip) { rest(b); M.tip = M.goal.clone(); } M.tip.lerp(M.goal, 1 - Math.exp(-dt * M.rate)); M.points += (M.aim - M.points) * (1 - Math.exp(-dt * Math.min(5, M.rate)));
    const x = M.x + u[0] * M.sway[0] + f[0] * M.sway[1], z = M.z + u[1] * M.sway[0] + f[1] * M.sway[1], rx = M.tip.x - x, rz = M.tip.z - z, side = rx * u[0] + rz * u[1], ahead = -(rx * f[0] + rz * f[1]), over = clamp(side * 0.4, -0.13, 0.13), turn = -Math.atan2(side - over, Math.max(0.3, ahead + 0.19)), e = 1 - Math.exp(-dt * 4.5); M.want[2] = over; for (let i = 0; i < 4; i++) M.lean[i] += (((i === 3 ? (M.state === 'wakes' || M.state === 'look' ? (M.want[3] ?? 0) : turn) : M.want[i]) || 0) - M.lean[i]) * e;
    M.pose(dt, { at: [x, z], turn: h, lean: M.lean, tip: M.tip, points: M.points, bite: M.bite, spins: M.spins, on: b.on ? 1 : 0 }); if (M.put) sounds.play('robot steps', { at: M.put.at.clone() });
  }

  // ── a lump comes loose ── it falls before the rock, lies a moment, and goes over into the box as light
  function falls(b, s) {
    const id = s.gives, M = b.body, m = new THREE.Mesh(modelOf(id), solidMaterial()), from = [M.spot.x, M.spot.y, M.spot.z]; m.castShadow = m.receiveShadow = true; m.scale.setScalar(0.001); group.add(m); sounds.play('ore loose', { at: V.set(...from).clone() }); const L = hop({ from, out: s.heading, i: 0, n: 1, size: SIZE[id] || 0.2, floor, boots: [me.pos, partner.pos, M.legs[0], M.legs[1]] }); Object.assign(L, { m, b, id, wait: some(0.3, 1.1) }); loose.push(L); b.air = (b.air || 0) + 1;
  }
  function lumps(dt) {
    for (const L of loose) { L.step(dt); L.m.position.set(L.x, L.y, L.z); L.m.rotation.set(...L.turn); L.m.scale.setScalar(Math.max(0.001, L.size * Math.min(1, L.t / 0.09) * (L.gone > 0 ? Math.max(0, 1 - (L.gone += dt) / 0.22) : 1)));
      if (!L.gone && L.t > HOP.lie + L.wait) { L.gone = 0.001; const b = L.b; S.fly([{ id: L.id, n: 1, from: new THREE.Vector3(L.x, L.y, L.z) }], () => heapAt(b, shown(b)), { done: () => { b.air = Math.max(0, (b.air || 0) - 1); sounds.play('ore in box', { at: heapAt(b, shown(b)) }); } }); } if (L.gone > 0.22) L.m.removeFromParent(); }
    for (let i = loose.length; i--;) if (loose[i].gone > 0.22) loose.splice(i, 1);
  }
  // (what is to be seen in the box: all but the lumps that have not come down yet, or are on their way)
  const shown = (b) => clamp((b.data.n || 0) - (b.air || 0) - (b.body?.due || 0), 0, R.bin);

  // ── it steps on ── the groove has gone on: its square is the next one along the rock, if nothing and nobody is in the way
  function follow(b, s) {
    if (!late(b, s)) return; const q = standAt(s), to = { ...S.foot(b.K, b), ...q }; if (apart(to, me.pos.x, me.pos.z) < 0.5 || apart(to, partner.pos.x, partner.pos.z) < 0.5 || !S.can('miner', q.x, q.z, q.turn, b.id).ok || isle.build.beast(to)) return;
    isle.build.take(b.id); Object.assign(b, q); isle.build.put(S.foot(b.K, b)); if (b.obj) { const y = S.seatOf(b.K, b); b.y = y.y; b.low = y.low; boxLies(b); } G.saved();
  }

  function step(dt) {
    for (const b of all()) {
      const s = site(b); if (!s) continue; if (!b.data.ran && !S.powered(b)) G.of.power?.want?.(b.id, true); b.on = S.powered(b); if (b.on && !b.data.ran) { b.data.ran = 1; G.saved(); }          // (built, it begins by itself as soon as there is power for it: the lab's board is far from here. After that it is as somebody switched it)
      const k = tick(b.data, dt + (S.slept || 0), { on: b.on, left: s.left }); if (k) { isle.dig(s.id, k); G.saved(); if (b.body) b.body.due += k; } if ((b.looks = (b.looks || 0) - dt) <= 0) { b.looks = 3; follow(b, s); }
      if (!b.body || !b.obj) continue; const near = Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < R.near; if (b.pile) b.pile.count = shown(b); if (!near) { b.body.due = 0; continue; } act(b, s, Math.min(dt, 0.05), b.on); pose(b, Math.min(dt, 0.05));
    } lumps(Math.min(dt, 0.05));
  }

  // ── its box ──
  const fits = (id) => carry.fits(id, 1) > 0, yours = (b) => (isle.tame?.list?.() || []).filter((m) => m.tame && m.x != null && Math.hypot(m.x - b.x, m.z - b.z) < R.packs), pack = (m) => G.of.tame?.pack?.of?.(m.id) || null, ROOM = (b, id) => yours(b).some((m) => { const p = pack(m); return p && roomFor(p, id, 1) > 0; });
  const idle = (b, s) => { const W = G.of.power; return !!W && !b.on && s.left > 0 && !W.wants?.(b.id) && !W.short?.(b.id); };          // (switched off by somebody, and there is power for it)
  function sign(b, Q) {
    const s = site(b), n = b.data.n || 0; if (!s) { Q.dull = true; return Q; } const id = s.gives, name = word(id, 2);
    if (n) { if (!fits(id) && !ROOM(b, id)) { Q.text = 'Full: drop something first'; return Q; } Q.text = 'Take the ' + name + (gather.math && !(b.data.paid > 0) ? '' : '\n' + n + (n === 1 ? ' piece' : ' pieces')) + (n >= R.bin ? '\nThe box is full' : ''); return Q; }
    if (idle(b, s)) { Q.text = 'Switch it on'; return Q; } Q.dull = true; const short = G.of.power?.short?.(b.id); Q.text = 'Robot miner\n' + (s.left <= 0 ? 'No ore is left here' : b.on ? 'Its box is empty' : short ? `Needs ${short} more power` : 'Needs power'); return Q;
  }
  function use(b) {
    const s = site(b), n = b.data.n || 0; if (J || !s) return; if (!n && idle(b, s)) { G.of.power.want(b.id, true); return; } if (!n || carry.beam?.busy) return; if (!fits(s.gives) && !ROOM(b, s.gives)) { carry.room(); return; } if (!gather.math || b.data.paid > 0) { take(b, s); return; }
    const bar = RECIPES.find((r) => r.at === 'smelter' && r.of[s.gives]), q = askTake({ n, bin: R.bin, id: s.gives, left: s.left, bar: bar ? { id: bar.id, of: bar.of[s.gives] } : null }, { grade: G.grade(), turns: G.turns }), p = b.to(BOX.x, 0, BOX.z); J = { b, q }; sounds.play('card opens');
    ask.open({ at: new THREE.Vector3(p.x, floor(p.x, p.z), p.z), up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J?.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (J?.q !== q) return; J = null; if (S.recs.get(b.id) !== b) return; b.data.paid = b.data.n || 0; take(b, s); } });
  }
  // (as many as you can carry, from the top of the heap; the others onto the backs of yours that stand by)
  function take(b, s) {
    const id = s.gives, D = b.data; let n = D.n || 0; const k = Math.min(n, carry.fits(id, n)), from = Array.from({ length: Math.min(k, 12) }, (_, i) => heapAt(b, n - 1 - i).toArray()); if (k) { carry.take(id, k, from, { spread: [0.05, 0.05, 0.05] }); n -= k; }
    for (const m of n ? yours(b) : []) { const p = pack(m), got = p ? add(p, id, n) : 0; if (!got) continue; const a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === m.id), y = floor(m.x, m.z) + (a?.high || a?.height || 1.6) * 0.8; isle.tame.note(m.id, { load: listOf(p) }); S.fly([{ id, n: got, from: heapAt(b, n - 1) }], () => new THREE.Vector3(m.x + some(-0.2, 0.2), y, m.z + some(-0.2, 0.2))); n -= got; if (!n) break; }
    if (n && !k && n === D.n) carry.full?.(); D.paid = Math.max(0, (D.paid || 0) - (D.n - n)); if (!D.paid) delete D.paid; D.n = n; b.air = Math.min(b.air || 0, n); G.saved();
  }

  // ── at the rock with all it takes on you: no plan needed ──
  const mine = () => Object.entries(of).every(([id, n]) => carry.inv.slots.reduce((t, q) => t + (q && q.id === id ? q.n : 0), 0) >= n), more = {
    get busy() { return !!J; }, stop() { if (J) { J = null; ask.shut(); } }, mate: () => (J ? S.watch(J.b) : null),
    here(p, out) { if (J || !mine() || !S.has('fabricator')) return; for (const s of isle.near(p.x, p.z, 3.4).sites || []) { if (s.left <= 0 || at(s.id)) continue; const q = standAt(s); if (S.can('miner', q.x, q.z, q.turn).ok) out.push({ kind: 'sets', id: 'sets' + s.id, x: q.x, z: q.z, r: 0.8, reach: 1.5, last: -0.2, use: true, by: more, q }); } },
    sign(t, Q) { Q.at = new THREE.Vector3(t.x, floor(t.x, t.z) + 1.3, t.z); Q.text = 'Set up the robot miner'; return Q; }, use(t) { if (S.place('miner', t.q.x, t.q.z, t.q.turn)) sounds.play('post marked'); },
    before(dt, o, push) { if (!J) return null; if (push || carry.open) { more.stop(); return o; } if (!ask.isOpen) { J = null; return o; } return { ...o, move: NONE, run: false }; },
  };
  gather.more.push(more);

  const held = () => S.placing?.held?.id || null, by = (x, z, far) => { let best = null, least = far; for (const s of isle.sites) { if (s.left <= 0) continue; const q = standAt(s), d = Math.hypot(q.x - x, q.z - z); if (d < least) { least = d; best = { s, q }; } } return best; };
  S.kind('miner', {
    tall: 1.3, round: true, seat: 'middle', allows: ['boulder', 'bush'], load, model, sign, use, at: (b) => lives(b), empty: (b) => { const s = site(b); return s && b.data.n ? { [s.gives]: b.data.n } : {}; },
    can(q, not) { const f = by(q.x, q.z, R.site); if (!f || Math.hypot(f.q.x - q.x, f.q.z - q.z) > 0.3) return 'Only where ore is dug'; return at(f.s.id, not) ? 'A robot digs here already' : null; }, snaps(p) { const f = by(p[0], p[1], R.snap); return f && !at(f.s.id, held()) ? f.q : null; },
    gone(b) { b.body?.dispose(); b.body = b.pile = null; for (const L of loose) if (L.b === b) L.gone ||= 0.001; },
  });
  return { step, aside() { const had = !!J; more.stop(); return had; }, at: (id) => { const b = at(id); return b && b.built ? b : null; }, all, more, loose, take, site, get job() { return J; } };
}
