// THE ROPE BRIDGE (ropes.js joins it; its numbers rules_ropes.js `bridge`, its sums bridgesum.js): planned from above like a fence ("Rope bridge" on the plan's panel: a click on this bank, a click on the other), there in light till
// you come to it with what it takes; one press (a question first, with the math on), and board after board goes over. Two posts at each end, two ropes underfoot with boards tied across them, two for the hands, thin ones between.
// It hangs in the middle, gives a little under each step and swings a little; in wind more. You and your partner walk over it, one after the other, a hand on the rope, and your small animals come over behind you, one at a time (crossing.js). A big one does not: it goes round by a ford, or waits.
// No other animal walks through it, and none swims under it: to the island it is a bar from bank to bank.
//   makeBridge(G, had) -> { list, step(dt), above(dt), plain(), aside(), busy, stands(P): on its boards, meets(q): a footprint is on one of its ends, lay(A, B): planned there (for a try page), build(r) }
// How somebody stands on it: stops.js W.deck, as the lookout's floor: deck.move(pos, dx, dz) -> metres gone, or null: not mine; deck.at(P) -> its height there; deck.over(x, z) -> the same for a place, or null.
import * as THREE from 'three';
import { Maker, T, CELL as C, lash } from '../../labs/holo-ui/items.js?v=6';
import { count } from '../../labs/holo-ui/logic.js?v=9';
import { inside } from '../../labs/dino/walk.js?v=6';
import { apart } from '../../labs/dino/footprint.js?v=2';
import { real, round, plank } from './kinds.js?v=6';
import { makeTube, ropeStuff } from './rope.js?v=3';
import { spanOf, place, own, lineAt, dipAt, lowAt, askBridge, STEPS } from './bridgesum.js?v=4';
import { makeCrossing } from './crossing.js?v=2';
import { ROPES } from './rules_ropes.js?v=2';
import { ROPED } from './quality.js?v=20';

const R = ROPES.bridge, HALF = R.wide / 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NONE = { x: 0, y: 0, mag: 0 }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), WORD = { wood: ['log', 'logs'], board: ['board', 'boards'], rope: ['rope', 'ropes'] };
// (seconds till all of it is there, a board at a time; how much it gives under one person, metres; how far it swings, metres, in still air and as somebody walks)
const LOOK = { goes: 0.085, gives: 0.12, swing: 0.012, walks: 0.05, near: 90 }, LIGHT = { yes: [0.1, 0.9, 0.3], no: [1, 0.12, 0.06], plan: [0.12, 0.65, 1] };

export function makeBridge(G, had = {}) {
  const { isle, me, partner, view, carry, gather, sounds, scene, ways, base, input } = G, S = G.of.stations, list = [], on = new Map(), V = V3(), W = V3(), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }); let next = 1, J = null, now = 0, first = null, aim = null, hot = null, over = 0, ring = 0, hum = null, tool = '';
  // the land as the sums want it: what stands in its way at its ends are trunks, boulders and buildings
  const water = (x, z) => { const d = isle.waterDepthAt(x, z); return d > 0 ? isle.heightAt(x, z) + d : -1e9; }, land = { ground: isle.heightAt, over: water, blocked: (x, z, r) => { const n = isle.near(x, z, r + 2.5); return [...n.trunks, ...n.boulders, ...(n.built || []), ...(n.fences || [])].some((s) => inside(s, x, z, r)[0] > 0) || Math.hypot(x - G.lab.x, z - G.lab.z) < G.lab.r + 1.5 || list.some((b) => { const [s, t] = own(b, x, z); return s > -STEPS - r && s < b.long + STEPS + r && Math.abs(t) < HALF + 0.3 + r; }); } };
  const at3 = (r, s, t = 0, up = 0) => { const [x, z] = place(r, s, t); return V3(x, lineAt(r, s) + up, z); }, dirOf = (r) => Math.atan2(r.b[0] - r.a[0], r.b[2] - r.a[2]);

  // ── what is seen of one ──
  // the posts and the steps up to them: they stand still, one piece
  function posts(r) {
    const m = new Maker(), g0 = V3(...r.a), h = R.post[0], P = (s, t, y) => at3(r, s, t).sub(g0).setY(y - r.a[1]); let n = r.seed || 7;
    for (const s of [0, r.long]) { const y = lineAt(r, s), out = s ? 1 : -1; for (const t of [-1, 1]) { const x = t * (HALF + 0.1), [gx, gz] = place(r, s, x), g = isle.heightAt(gx, gz); round(m, P(s, x, g - 0.5), P(s + out * 0.06, x * 1.02, y + R.rail + 0.18), R.post[1], R.post[1] * 0.84, n++, { ends: [false, true] }); for (const up of [0.0, R.rail]) { const p = P(s + out * 0.02, x, y + up); m.at(T(p.x, p.y, p.z)); lash(m, 0, R.post[1] * 1.08, 4, C.cord, 0.03); m.end(); }
        // (a rope back from its head to a peg in the ground, that it does not lean in)
        const [px, pz] = place(r, s + out * 1.5, t * (HALF + 0.75)), pg = isle.heightAt(px, pz), head = P(s + out * 0.05, x, y + R.rail + 0.02), peg = V3(px - g0.x, pg - g0.y, pz - g0.z); m.tube([head, head.clone().lerp(peg, 0.5).add(V3(0, -0.05, 0)), peg.clone().add(V3(0, 0.1, 0))], ROPES.thick, 5, C.rope, { v: 14, eu: 3 }); round(m, peg.clone().add(V3(0, -0.25, 0)), peg.clone().add(P(s + out * 0.2, 0, 0).sub(P(s, 0, 0)).setY(0.2)), 0.035, 0.03, n++); }
      // (a log across under the first board, and the steps: two poles up from the ground, boards on them)
      round(m, P(s, -HALF - 0.24, y - 0.09), P(s, HALF + 0.24, y - 0.09), 0.06, 0.055, n++); const foot = s + out * STEPS, low = lineAt(r, foot); if (y - low > 0.08) for (const t of [-0.32, 0.32]) round(m, P(foot, t, low - 0.12), P(s + out * 0.02, t, y - 0.09), 0.05, 0.045, n++);
      const k = Math.max(3, Math.round(STEPS / 0.3)), way = dirOf(r), tilt = Math.atan2(y - low, STEPS) * out; for (let i = 0; i < k; i++) { const u = (i + 0.5) / k, p = P(s + out * STEPS * u, 0, y + (low - y) * u - 0.012); m.at(new THREE.Matrix4().makeRotationY(way - Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(-tilt)).setPosition(p.x, p.y, p.z)); plank(m, 0, 0, 0, R.wide - 0.06, STEPS / k - 0.03, 0.04, n++, { turn: Math.PI / 2 }); m.end(); } }
    const o = real(m); o.position.copy(g0); return o;
  }
  // one board, its middle the origin, long across; and the turn of rope that ties it at each end
  let one = null; const kit = () => (one ||= (() => { const m = new Maker(); plank(m, 0, 0, 0, R.wide + 0.1, R.board, 0.036, 5); const b = real(m), t = new THREE.TorusGeometry(0.031, 0.009, 5, 9); t.scale(1, 1.15, 1.4); return { board: b.geometry, wood: b.material, tie: t, thin: new THREE.CylinderGeometry(0.0065, 0.0065, 1, 5, 1, true) }; })());
  const lit = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  function dress(r, light = null) {
    undress(r); const g = r.g = new THREE.Group(), K = kit(), n = Math.round(r.long / R.step), many = (geo, mat, k) => { const q = new THREE.InstancedMesh(geo, mat, k); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = q.receiveShadow = !light; g.add(q); return q; }, mat = light ? (r.mat = lit(light)) : null; r.light = light; r.n = n; r.fine = ROPED.value;
    r.boards = many(K.board, mat || K.wood, n); r.ties = light ? null : many(K.tie, ropeStuff(), n * 2); r.thins = light || r.fine < 20 ? null : many(K.thin, ropeStuff(), (Math.round(r.long) - 1) * 2); r.ropes = [0, 1, 2, 3].map((i) => { const t = makeTube(mat || ropeStuff(), { most: 26, sides: 5, thick: (i < 2 ? 1.45 : 1.15) * ROPES.thick * (light ? 2 : 1) }); g.add(t); return t; });
    if (!r.trial) { r.still = posts(r); if (light) { r.still.material = mat; r.still.castShadow = false; } g.add(r.still); } g.name = 'rope bridge'; scene.add(g); r.was = null; shape(r);
  }
  function undress(r) { if (!r.g) return; r.g.removeFromParent(); for (const t of r.ropes) t.dispose(); r.still?.geometry.dispose(); r.mat?.dispose(); for (const q of [r.boards, r.ties, r.thins]) q?.dispose(); r.g = r.still = r.mat = null; }

  // ITS SHAPE NOW: how it hangs, pressed down under who is on it, swung to the side and a little turned over
  const side = (r, s) => (r.swing || 0) * Math.sin(Math.PI * clamp(s / r.long)), roll = (r, s) => (r.swing || 0) * 1.5 * Math.sin(Math.PI * clamp(s / r.long)), high = (r, s) => { let m = 0, all = 0; for (const q of on.values()) if (q.r === r) { const d = dipAt(r, s, q.s, q.dip); all += d; m = Math.max(m, d); } return lineAt(r, s) - eased(m + (all - m) * 0.4); }, eased = (d) => (d <= 0.14 ? d : 0.2 - 0.06 * Math.exp((0.14 - d) / 0.06)); /* (never so deep that the boards lie in the water: bridge.clear) */
  // (a point of it, metres along, to the side and up from its boards; the hand ropes: from the posts' inner sides, drawn in a little by the thin ones)
  const bow = (r, s) => Math.sin(Math.PI * clamp(s / r.long)), upOf = (r, s) => R.rail - 0.07 * bow(r, s), handOf = (r, s) => { let w = HALF + 0.1 - 0.07 * bow(r, s) ** 0.5; for (const q of on.values()) if (q.wide > w - 0.06 && q.r === r) w += (q.wide + 0.06 - w) * clamp(1.6 - Math.abs(s - q.s) / (q.half + 0.4)) * bow(r, s) ** 0.3; return w; }, /* (a wide body pushes them apart as it goes by) */ spotOf = (r, s, t, h, o) => { const w = side(r, s), a = roll(r, s), [x, z] = place(r, s, t * Math.cos(a) + w - h * Math.sin(a)); return o.set(x, high(r, s) + h * Math.cos(a) + t * Math.sin(a), z); }, railAt = (r, s, d, o) => spotOf(r, s, d * handOf(r, s), upOf(r, s), o);
  const M = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(), pts = new Float64Array(26 * 3), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  function shape(r) {
    const n = 26, ux = (r.b[0] - r.a[0]) / r.long, uz = (r.b[2] - r.a[2]) / r.long, k = r.built ? r.k : 1, up = (s) => upOf(r, s), hand = (s) => handOf(r, s), spot = (s, t, h, o) => spotOf(r, s, t, h, o);
    r.ropes.forEach((t, i) => { const d = i % 2 ? 1 : -1, to = r.long * clamp(k * 4 - i * 0.25); if (to < 0.3) { t.show(false); return; } for (let j = 0; j < n; j++) { const s = to * j / (n - 1); spot(s, d * (i < 2 ? HALF : hand(s)), i < 2 ? -0.03 : up(s), V); pts[j * 3] = V.x; pts[j * 3 + 1] = V.y; pts[j * 3 + 2] = V.z; } t.lay(pts, n); });
    const shown = Math.floor(clamp((k - 0.25) / 0.75) * r.n + 1e-6); for (let i = 0; i < r.n; i++) {
      const s = (i + 0.5) * r.long / r.n; if (i >= shown) { r.boards.setMatrixAt(i, HIDE); r.ties?.setMatrixAt(i * 2, HIDE); r.ties?.setMatrixAt(i * 2 + 1, HIDE); continue; }
      // (each lies along its own piece of the ropes, no two quite straight)
      spot(s, 0, 0, V); const dy = (high(r, s + 0.1) - high(r, s - 0.1)) / 0.2, a = roll(r, s), j = Math.sin(i * 12.9898 + r.seed) * 0.03, c = Math.cos(j), q = Math.sin(j); X.set(uz * Math.cos(a), Math.sin(a), -ux * Math.cos(a)); Z.set(ux, dy, uz).normalize(); X.multiplyScalar(c).addScaledVector(Z, q).normalize(); if (i % 2) X.negate(); Y.crossVectors(Z, X); if (Y.y < 0) Y.negate(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(V.x, V.y - 0.012 + 0.004 * Math.sin(i * 7.7), V.z); r.boards.setMatrixAt(i, M);
      if (r.ties) for (const d of [0, 1]) { spot(s, (d ? 1 : -1) * HALF, -0.022, V); M.makeBasis(X, Y, Z).setPosition(V.x, V.y, V.z); r.ties.setMatrixAt(i * 2 + d, M); }
    }
    if (r.thins) { const m = Math.round(r.long) - 1; for (let i = 0; i < m; i++) for (const d of [0, 1]) { const s = i + 1; if (k < 0.25 + 0.75 * s / r.long) { r.thins.setMatrixAt(i * 2 + d, HIDE); continue; } spot(s, (d ? 1 : -1) * HALF, -0.03, V); spot(s, (d ? 1 : -1) * hand(s), up(s), W); Y.copy(W).sub(V); const l = Y.length(); Y.divideScalar(l); X.set(ux, 0, uz).addScaledVector(Y, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y.multiplyScalar(l), Z).setPosition((V.x + W.x) / 2, (V.y + W.y) / 2, (V.z + W.z) / 2); r.thins.setMatrixAt(i * 2 + d, M); } r.thins.instanceMatrix.needsUpdate = true; }
    r.boards.instanceMatrix.needsUpdate = true; if (r.ties) r.ties.instanceMatrix.needsUpdate = true;
  }

  // ── who is on it ── { r, s, t, dip }, by the place of theirs that is moved
  const reachAt = (s, long) => { const u = s < 0 ? -s : s > long ? s - long : 0; return HALF - 0.17 + 0.3 * clamp(u / 0.7); }, whichAt = (x, y, z) => { for (const r of list) { if (!r.built || r.k < 1) continue; const [s, t0] = own(r, x, z), t = t0 - side(r, s); if (s < -STEPS || s > r.long + STEPS || Math.abs(t) > HALF + 0.14) continue; const h = high(r, s); if (Math.abs(h - y) < (s > 0.3 && s < r.long - 0.3 ? 0.25 : 0.45)) return { r, s, t, y: h }; } return null; };
  const mine = (pos) => { const q = on.get(pos); return q && Math.hypot(q.x - pos.x, q.z - pos.z) < 0.6 && list.includes(q.r) ? q : null; };
  function set(pos, r, s, t, body = null) { const q = on.get(pos) || { dip: 0, v: 0, gone: 0, ...body }, [x, z] = place(r, s, t + side(r, s)), was = q.r === r ? Math.hypot(s - q.s, t - q.t) : 0; q.r = r; q.s = s; q.t = t; q.gone += was; on.set(pos, q); pos.set(x, high(r, s), z); q.x = x; q.z = z; return was; }
  const deck = {
    move(pos, dx, dz) {
      let q = mine(pos); if (!q) { on.delete(pos); const w = whichAt(pos.x, pos.y, pos.z); if (!w) return null; q = { r: w.r, s: w.s, t: w.t }; } const r = q.r, ux = (r.b[0] - r.a[0]) / r.long, uz = (r.b[2] - r.a[2]) / r.long; let s = q.s + dx * ux + dz * uz, t = q.t + dx * uz - dz * ux; if (s < -STEPS || s > r.long + STEPS) { on.delete(pos); return null; }
      const wide = reachAt(s, r.long); if (Math.abs(t) > wide) { if (s < -0.25 || s > r.long + 0.25) { on.delete(pos); return null; } t = Math.sign(t) * Math.max(wide, Math.abs(q.t) - 0.02); }
      // (one behind the other: nobody goes through anybody)
      for (const [p, o] of on) if (p !== pos && o.r === r && Math.abs(s - o.s) < 0.31 + (o.half ?? 0.31) && Math.abs(s - o.s) < Math.abs(q.s - o.s)) s = q.s; return set(pos, r, s, t);
    },
    at(P) { const q = mine(P.pos); if (q) return high(q.r, q.s); const w = whichAt(P.pos.x, P.pos.y, P.pos.z); return w ? w.y : null; },
    over(x, z) { for (const r of list) { if (!r.built || r.k < 1) continue; const [s, t] = own(r, x, z); if (s >= -STEPS && s <= r.long + STEPS && Math.abs(t) < HALF) return lineAt(r, s); } return null; },
  }; ways.deck = deck;
  // (its posts are walked round; and with you on its back an animal goes round the whole of it, through the water beside it)
  ways.stands?.push((x, z) => list.flatMap((r) => (r.built && Math.hypot((r.a[0] + r.b[0]) / 2 - x, (r.a[2] + r.b[2]) / 2 - z) < r.long / 2 + 8 ? [0, r.long].flatMap((s) => [-1, 1].map((t) => { const [px, pz] = place(r, s, t * (HALF + 0.1)); return { id: r.id + s + t, x: px, z: pz, r: R.post[1], low: true }; })) : [])));
  // (for the animal you ride: it goes neither over it nor through it, but round it, through the river: mount.js)
  const solid = (x, z) => list.flatMap((r) => (r.built && Math.hypot((r.a[0] + r.b[0]) / 2 - x, (r.a[2] + r.b[2]) / 2 - z) < r.long / 2 + 12 ? [{ id: r.id + 'all', x: (r.a[0] + r.b[0]) / 2, z: (r.a[2] + r.b[2]) / 2, r: HALF + 0.12, half: r.long / 2 + 0.3, heading: dirOf(r) }] : []));

  // (where you step on and off: nothing is built there, whatever else may stand in the water under its middle. meets(q): a building's footprint is on one of its ends (stations.js); and for a fence (labs/dino/fencing.js `also`) the same as shapes)
  const ends = (r) => [[-STEPS - 0.5, 0.3], [r.long - 0.3, r.long + STEPS + 0.5]], meets = (q) => list.some((r) => ends(r).some(([a, b]) => { for (let s = a; s <= b + 1e-6; s += 0.15) if (apart(q, ...place(r, s)) < HALF + 0.15) return true; return false; }));
  isle.fence?.also?.push((x, z, d) => list.flatMap((r) => ends(r).map(([a, b]) => { const [ax, az] = place(r, (a + b) / 2); return { id: r.id, x: ax, z: az, r: HALF + 0.15, half: (b - a) / 2, heading: dirOf(r) }; })).filter((s) => Math.hypot(s.x - x, s.z - z) < d + s.half + s.r));

  // (where one hangs lower than `top` within d metres of a place, as shapes: the canoe does not go through its boards, canoe.js)
  const low = (x, z, d, top) => list.flatMap((r) => (r.built && Math.hypot((r.a[0] + r.b[0]) / 2 - x, (r.a[2] + r.b[2]) / 2 - z) < r.long / 2 + d ? lowAt(r, top).map(([a, b], i) => { const [mx, mz] = place(r, (a + b) / 2); return { id: r.id + 'low' + i, x: mx, z: mz, r: HALF + 0.15, half: (b - a) / 2, heading: dirOf(r) }; }) : []));

  // ── from above ── the plan panel's two tools (base.js `tools`, as wire.js has its own)
  const try_ = (A, B) => { const q = spanOf(land, A, B); return q ? Object.assign(q, { trial: true, k: 1, seed: 3 }) : null; }, clearAim = () => { if (aim) { undress(aim); aim = null; } }, leave = () => { first = null; clearAim(); if (hot) { tint(hot, null); hot = null; } }, near = (p) => { let b = null, d = 2.5; for (const r of list) { const [s, t] = own(r, p[0], p[1]), e = Math.hypot(t, s < 0 ? s : s > r.long ? s - r.long : 0); if (e < d) { d = e; b = r; } } return b; };
  const tint = (r, c) => { if (!r.built) { r.mat?.color.setRGB(...(c || LIGHT.plan)); return; } r.boards.material = c ? (r.mat ||= lit(c)) : kit().wood; }, has = (id) => count(carry.inv, id), short = (n, id) => `${n} ${WORD[id][n === 1 ? 0 : 1]}`;
  const rows = (of) => ['wood', 'board', 'rope'].map((id) => [{ wood: 'Logs', board: 'Boards', rope: 'Ropes' }[id], of ? of[id] : 0, has(id), !!of && of[id] > has(id)]);
  base?.book?.tools?.push({ id: 'bridge', name: 'Rope bridge', lines: ['Walk over a river.', 'Takes boards, rope.'], word: () => 'Rope bridge', say: (click) => (aim ? aim.say || `${aim.long} m: ${click.toLowerCase()} to plan it` : first ? 'Now the other side of the river' : click + ' beside a river'), face: () => ({ title: 'Rope bridge', long: aim ? aim.long + ' m' : '0 m', rows: rows(aim && aim.ok ? aim.of : null) }),
    at(p) { if (!first) return null; const key = p.join(); if (aim && aim.key === key) return null; clearAim(); aim = try_(first, p); if (aim) { aim.key = key; dress(aim, aim.ok ? LIGHT.yes : LIGHT.no); } return null; },
    click(p) { if (!first) { if (isle.waterDepthAt(...p) > 0.1) return false; first = [...p]; aim = null; return true; } const q = try_(first, p); if (!q) { leave(); return false; } clearAim(); if (!q.ok) { aim = q; dress(aim, LIGHT.no); return false; } first = null; add(q); G.saved(); return true; } });
  base?.book?.tools?.push({ id: 'unbridge', name: 'Take down a bridge', lines: ['You get back what', 'it is made of.'], word: () => (list.length ? 'Bridge down' : null), say: (click) => (hot && busyOn(hot) ? 'Somebody is on it' : click + ' the bridge to take down'), at(p) { const r = near(p); if (r !== hot) { if (hot) tint(hot, null); hot = r; if (r) tint(r, LIGHT.no); } return null; }, click(p) { const r = near(p); if (!r || busyOn(r)) return false; const go = () => { if (!list.includes(r) || busyOn(r)) return; if (hot === r) hot = null; drop(r); G.saved(); }; if (r.built && base.sure) { base.sure({ title: 'Take this bridge down?', lines: ['You have built it already.', 'You get back what it is made of.'], yes: 'Take it down' }, go); return false; } go(); return true; } });
  const busyOn = (r) => [...on].some(([pos, q]) => q.r === r && mine(pos));
  function add(q) { const r = { id: 'b' + next++, a: q.a, b: q.b, long: q.long, n: q.n, e: q.e, sag: q.sag, ga: q.ga, gb: q.gb, of: q.of, built: false, k: 0, seed: next * 13, swing: 0, sv: 0 }; list.push(r); dress(r, LIGHT.plan); return r; }
  // (all it took comes back, once: it is off the list first)
  function drop(r) { const i = list.indexOf(r); if (i < 0) return; list.splice(i, 1); undress(r); if (J && J.r === r) end(); if (!r.built) return; const m = place(r, 0.6), y = r.a[1] + 0.8, spots = [0.5, r.long * 0.3, r.long * 0.7, r.long - 0.5].map((s) => { const [x, z] = place(r, s); return [x, lineAt(r, s) + 0.3, z]; }); play('piece down', V3(m[0], y, m[1])); for (const [id, n] of Object.entries(r.of)) { const { left } = carry.take(id, n, spots, { spread: [1, 0.3, 1], secs: Math.min(3, 0.4 + n * 0.1) }); if (left) carry.ground.put(id, left, m[0], m[1]); } }

  // ── on foot ── at either end of its light: "Hang the bridge"
  const lacks = (r) => Object.entries(r.of).map(([id, n]) => [id, n - (S ? S.stores.have(id, [me.pos.x, me.pos.z]) : has(id))]).filter((q) => q[1] > 0), endOf = (r) => (Math.hypot(r.a[0] - me.pos.x, r.a[2] - me.pos.z) <= Math.hypot(r.b[0] - me.pos.x, r.b[2] - me.pos.z) ? 0 : r.long);
  const more = {
    get busy() { return !!J; }, get lifted() { return !!mine(me.pos); }, stop() { end(); },
    here(p, out) { if (J) return; for (const r of list) { if (r.built) continue; for (const s of [0, r.long]) { const [x, z] = place(r, s); if (Math.hypot(x - p.x, z - p.z) < 3.2) { const ready = !lacks(r).length; out.push({ kind: 'bridge', id: 'bridge' + r.id + s, x, z, r: 0.45, reach: 2.4, last: ready ? 0.2 : 1.5, use: true, hold: !gather.math && ready, by: more, r1: r, s, ready }); } } } },
    sign(t, Q) { Q.at = V3(t.x, isle.heightAt(t.x, t.z) + 1.5, t.z); const L = lacks(t.r1); if (L.length) { Q.text = 'Rope bridge\nneeds ' + L.map(([id, n]) => short(n, id)).join(', '); Q.dull = true; return Q; } if (!gather.math && input.touch) Q.key = 'Hold'; Q.text = gather.math || input.touch ? 'Hang the bridge' : 'Hold to hang the bridge'; return Q; },
    use(t) {
      const r = t.r1; if (J || r.built || lacks(r).length || !list.includes(r)) return; const at = V3(me.pos.x + (t.x - me.pos.x) * 0.5, isle.heightAt(t.x, t.z), me.pos.z + (t.z - me.pos.z) * 0.5); J = { r, state: 'ask', t: 0, face: Math.atan2(t.x - me.pos.x, t.z - me.pos.z) };
      if (gather.math && !r.paid) { const q = J.q = r.q ||= askBridge({ long: r.long, n: r.n, of: r.of, have: (id) => (S ? S.stores.have(id, [me.pos.x, me.pos.z]) : has(id)) }, { grade: G.grade() }); play('card opens'); gather.ask.open({ at, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J && J.q === q) J = null; }, done: () => { play('card shuts'); if (!J || J.q !== q) return; r.paid = true; r.q = null; hang(r); } }); }
      else if (gather.math) hang(r); else { J.state = 'hold'; ring = 0; gather.ask.count({ at, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = play('ring fills'); }
    },
    before(dt, o, push) {
      if (!J) return null; const stay = { ...o, move: NONE, run: false, face: me.turning?.on || Math.abs(wrap(J.face - me.heading)) > 0.3 ? J.face : null };
      if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return stay; J = null; return o; }
      if (J.state === 'hold') { const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { end(); return o; } if (h) hum ||= play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / 1.1 : -dt * 1.6)); gather.ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); play('ring full'); over = 0.35; hang(J.r); } return stay; }
      return null;
    },
    update() {},
    // your partner: over it after you, as soon as you are across or well on it; and out of your way again if you turn round to them
    mate() {
      for (const r of list) { if (!r.built || r.k < 1) continue; const [s, t] = own(r, me.pos.x, me.pos.z), [ps, pt] = own(r, partner.pos.x, partner.pos.z), mid = r.long / 2, far = (q) => (q < 0 ? -q : q > r.long ? q - r.long : 0); if (far(s) > 14 || far(ps) > 14 || Math.abs(t) > 16 || Math.abs(pt) > 16) continue; const his = mine(partner.pos), you = mine(me.pos); if (!his && !you && (s < mid) === (ps < mid)) continue;
        const to = you ? (s > ps ? 1 : -1) : s > mid ? 1 : -1, back = you && his && Math.abs(s - ps) < 1.6 && Math.cos(me.heading - dirOf(r) - (to > 0 ? 0 : Math.PI)) < -0.3 && me.speed > 0.2, way = back ? -to : to, end_ = way > 0 ? r.long + STEPS + 1.2 : -STEPS - 1.2, start = way > 0 ? -STEPS : r.long + STEPS;
        if (!his) { if (way > 0 ? ps > r.long : ps < 0) continue; const [x, z] = place(r, start - way * 0.4, 0); if (Math.hypot(x - partner.pos.x, z - partner.pos.z) > 0.7) return { to: [x, z], v: 2.2, face: null, look: null }; }
        const gap = you ? Math.abs(s - ps) : 9; if (!back && gap < 1.7) return { to: null, v: 0, face: Math.atan2(me.pos.x - partner.pos.x, me.pos.z - partner.pos.z), look: null }; const go = clamp(ps + way * 1.5, Math.min(start, end_), Math.max(start, end_)), [x, z] = place(r, go, 0); return { to: [x, z], v: back ? 1.8 : Math.min(1.9, 0.8 + gap * 0.3), face: null, look: null }; }
      return null;
    },
  }; gather.more.push(more);
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; }; function end() { if (!J) return; const j = J; J = null; if (j.state === 'ask') gather.ask.shut(); else { gather.ask.ringOff(); hush(); } }
  // (paid, and written down as hanging, in one: then it is seen to grow, board by board)
  function hang(r) { J = null; if (r.built) return; const L = S ? S.spend(r.of, [me.pos.x, me.pos.z]) : null; if (!L) return; r.built = true; r.k = 0; r.from = endOf(r); if (r.from) { const w = { a: r.b, b: r.a, ga: r.gb, gb: r.ga }; Object.assign(r, w); } dress(r); r.k = 0.001; const p = at3(r, 0, 0, 0.8); S.fly?.(L, () => p, {}); play('post set', p); G.saved(); }

  // ── each frame ──
  const HOLDS = new Map(); function hands(P, q) {
    // (a hand along the rope, the one on the side you are nearer to; only while nothing is in it and nobody else has your hands. It lies where an arm can reach: a little before you)
    const mv = P.moves; let H = HOLDS.get(P); if (!H) HOLDS.set(P, H = { k: 0, i: 1, hands: [V3(), V3()], palms: [V3(), V3()], fingers: [V3(), V3()], elbows: [V3(), V3()], share: [0, 0] }); const ours = !mv.hold || mv.hold === H; if (!q && H.k <= 0) return; if (!ours) { H.k = 0; return; }
    /* (what is in that hand already: a tool in the right, a torch in the left) */ const full = (i) => (P === me ? !!(i ? carry.hand : carry.left) : !i && G.of.defence?.torch?.theirs?.s.g > 0), r = q?.r, dir = r ? dirOf(r) : 0, way = Math.cos(P.heading - dir) >= 0 ? 1 : -1, near = q ? (q.t * way < 0 || (Math.abs(q.t) < 0.08 && full(0)) ? 1 : 0) : H.i; if (H.k <= 0) H.i = near; const i = H.i, free = q && q.s > 0.1 && q.s < r.long - 0.1 && !full(i) && !P.holds && (i === near || Math.abs(q.t) < 0.08); H.k = clamp(H.k + (free ? 0.05 : -0.07)); if (H.k <= 0 || !q) { H.k = 0; mv.hold = null; return; }
    const sd = (i ? -1 : 1) * way /* (your right is the side of -t as you go up it) */, s = clamp(q.s + way * 0.16, 0.05, r.long - 0.05); railAt(r, s, sd, V); H.hands[i].copy(V).setY(V.y + 0.03); H.palms[i].set(0, -1, 0); H.fingers[i].set(Math.sin(P.heading), -0.12, Math.cos(P.heading)); const c = Math.cos(P.heading), n = Math.sin(P.heading), o = i ? -1 : 1; H.elbows[i].set(c * o * 0.5 - n * 0.4, -0.8, -n * o * 0.5 - c * 0.4); H.share[i] = H.k * 0.97; H.share[1 - i] = 0; mv.hold = H;
  }
  const over_ = makeCrossing(G, { list, set, high, off: (pos) => on.delete(pos), at: (P) => { const q = mine(P.pos); return q && { r: q.r, s: q.s }; } });
  // (to the island's animals each that hangs is a bar from bank to bank, as long as it is there)
  const barred = new Set(); function bars() { for (const r of list) if (r.built && !barred.has(r.id)) { barred.add(r.id); const a = place(r, -0.3), b = place(r, r.long + 0.3); isle.tame?.bar?.('bridge ' + r.id, { a, b, r: HALF + 0.12 }); } for (const id of barred) if (!list.some((r) => r.id === id)) { barred.delete(id); isle.tame?.bar?.('bridge ' + id); } }
  const gust = () => { const w = isle.weather?.open; return w == null ? 0 : clamp((1 - w) * 1.4); };
  // (a game shut while you stood on one is opened with you on it again, your partner behind you, and not in the river under it. It goes by the place that was saved (G.at, main.js): over deep water no room was found for you
  // there, and you were put on the bank or at the lab's door. Not if you have walked since)
  let opened = !had.list?.length; function again() {
    const H = G.at || null, P = H || me.pos; if (H && !H.put) return; opened = true; if (H && Math.hypot(me.pos.x - H.put[0], me.pos.z - H.put[1]) > 1) return; const upon = (r, s) => (H ? P.y > lineAt(r, s) - 0.4 && P.y < lineAt(r, s) + 0.3 : isle.waterDepthAt(P.x, P.z) >= 0.4);
    for (const r of list) { if (!r.built) continue; const [s, t] = own(r, P.x, P.z); if (s < 0 || s > r.long || Math.abs(t) > HALF + 0.4 || !upon(r, s)) continue; set(me.pos, r, s, clamp(t, 0.17 - HALF, HALF - 0.17)); const b = clamp(s > r.long / 2 ? s + 1.1 : s - 1.1, 0.2, r.long - 0.2); if (H || Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z) < 6) set(partner.pos, r, b, 0); if (H) view.snap?.(me.pos, H.yaw); return; }
  }
  function step(dt) {
    if (!opened) again(); now += dt; if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); const open = base?.up; if (!open && (first || aim || hot)) leave();
    for (const [pos, q] of on) { if (!mine(pos)) { on.delete(pos); continue; } const P = pos.beast ? pos : pos === me.pos ? me : partner;
      // (it gives under you, and a little more at each step)
      const heavy = q.kg ? Math.max(0.25, (q.kg / R.over.gives[0]) ** R.over.gives[1]) : 1, want = q.s > 0 && q.s < q.r.long ? Math.min(R.over.most, LOOK.gives * heavy) : 0; if (q.gone > (q.half ? 0.6 + q.half * 0.15 : 0.72)) { q.gone = 0; q.v += 0.5 * Math.min(1.2, heavy); q.r.sv += (q.foot = -(q.foot || 1)) * LOOK.walks * (1.4 + P.speed) * (q.kg ? 1.2 : 2.2); } q.v += ((want - q.dip) * 60 - q.v * 7) * dt; q.dip = clamp(q.dip + q.v * dt, 0, 0.3); q.r.sv += (q.t / HALF) * 0.02 * dt; set(pos, q.r, q.s, q.t); }
    over_.step(dt); for (const P of [me, partner]) hands(P, mine(P.pos)); bars();
    for (const r of list) {
      if (r.built && r.k < 1) { r.k = Math.min(1, r.k + dt / (0.8 + r.n * LOOK.goes)); const at = Math.floor(clamp((r.k - 0.25) / 0.75) * r.n); if (at !== r.at) { r.at = at; if (at % 3 === 1) play('rail laid', at3(r, (at + 0.5) * r.long / r.n)); } }
      const d = Math.hypot((r.a[0] + r.b[0]) / 2 - me.pos.x, (r.a[2] + r.b[2]) / 2 - me.pos.z); if (!r.g) continue; r.g.visible = d < 260; if (!r.built) { r.mat.opacity = 0.42 + 0.1 * Math.sin(now * 2.2); continue; } if (r.fine !== ROPED.value) dress(r);
      // (a pendulum: a good two seconds to and fro)
      const w = gust(), h = Math.min(dt, 0.05); r.sv += (-r.swing * 8.2 - r.sv * (0.55 + 0.3 * w)) * h + (LOOK.swing + 0.06 * w) * 8.2 * (Math.sin(now * 1.7 + r.seed) * 0.5 + Math.sin(now * 0.63 + r.seed * 2) * 0.5) * h; r.swing = clamp(r.swing + r.sv * h, -0.16, 0.16); if (d < LOOK.near) shape(r); if (d < 40) { const v = clamp(Math.abs(r.sv) * 3.2); r.loud = (r.loud || 0) + (v - (r.loud || 0)) * Math.min(1, dt * 3); if (r.loud > 0.03) sounds.keep?.('bridge' + r.id, 'bridge creaks', { at: at3(r, r.long / 2), values: { speed: r.loud } }); }
    }
  }
  for (const q of Array.isArray(had.list) ? had.list : []) { if (!q || !Array.isArray(q.a) || !Array.isArray(q.b) || !(q.long > 0)) continue; const r = { ...q, k: q.built ? 1 : 0, swing: 0, sv: 0 }; list.push(r); next = Math.max(next, (parseInt(String(q.id).slice(1)) || 0) + 1); dress(r, r.built ? null : LIGHT.plan); }
  carry.map && (carry.map.adds = () => list.filter((r) => r.built).flatMap((r) => Array.from({ length: Math.ceil(r.long / 1.5) + 1 }, (_, i, L = Math.ceil(r.long / 1.5)) => { const [x, z] = place(r, r.long * i / L); return { x, z, kind: 10, on: 1 }; })));

  return {
    list, over: over_, solid, step, above(dt) { now += dt; tool = base?.tool; if (tool !== 'bridge' && tool !== 'unbridge' && (first || aim || hot)) leave(); for (const r of list) if (!r.built && r.mat && r !== hot) r.mat.opacity = 0.6; if (aim?.mat) aim.mat.opacity = 0.75; }, stands: (P) => !!mine(P.pos), meets, low, deck, hang, drop, get busy() { return !!J; },
    aside() { if (!J) return false; end(); return true; }, lay(A, B) { const q = try_(A, B); return q ? (q.ok ? add(q) : q.say) : null; }, get aim() { return aim; }, at: (r, s, t = 0) => at3(r, s, t),
    plain: () => ({ list: list.map(({ id, a, b, long, n, e, sag, ga, gb, of, built, paid, seed }) => ({ id, a, b, long, n, e, sag, ga, gb, of, built, ...(paid ? { paid } : {}), seed })) }),
  };
}
