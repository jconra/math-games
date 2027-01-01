// WHAT HOME ASKS FOR, OUT ON THE ISLAND, AND WHAT COMES BACK (home.js hangs it on; letters.js has the words, rules_home.js jobs the numbers). Each is a real thing to do in the world, and what is found
// out is true: the T. rex in the picture is the one that stood there, the tree is the tallest there is round the lab, the sea is as far down as it is, the herd is counted beast by beast.
//   const J = makeJobs({ G, S, world, front, saved })
//   J.done() is what they asked for found (or in your pack)?     J.take() what goes with the message, handed over      J.here, J.sign, J.use   as gather.js asks
//   J.comes(dt, { gift, t, secs, from, to })  the parcel out of the crack      J.give(gift, fresh)  it stands in the world from now on      J.step(dt, step), J.draw(renderer)
import * as THREE from 'three';
import { count, take as takeOut, ITEMS } from '../../labs/holo-ui/logic.js?v=9';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=4';
import { HOME } from './rules_home.js?v=12';
import { JOBS, GIFTS } from './letters.js?v=2';
import { herdOf, tallest, giants, callIt, pictureOf, isSea, frameOf, before } from './homeplain.js?v=14';
import { makeParcel, makeBeacon } from './homelight.js?v=13';
import { makeGifts } from './homegifts.js?v=14';

const R = HOME.jobs, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function makeJobs({ G, S, world, front, saved }) {
  const { camera, renderer, me, carry, sounds, isle, floor, view, lab: L } = G, job = () => (S.read && S.job < JOBS.length ? JOBS[S.job] : null), V = new THREE.Vector3(), parcel = makeParcel(), gifts = makeGifts({ G, S, world }); world.add(parcel.group);
  const sea = isle.L.sea ?? 0, high = Math.max(1, Math.round(L.y - sea)); let snap = null, seen = null, look = 0, tree = null, beacon = null, marks = [], tells = [];

  // ── a word of light where it happened ── (a number over a beast's back, the height of the lab, at the sea)
  function tell(text, at, { size = 20, secs = 3.2, up = 0, wait = 0 } = {}) { const w = Math.ceil(widthOf(text, size)) + 28, h = size + 22, p = new Panel({ w, h, depth: false, order: 46, items: false, draw: (g) => { drawFrame(g, 0, 0, w, h, { cut: [9, 0, 9, 0], inner: 0, grid: 0, film: 0.6 }); write(g, text, w / 2, h - 12, size, { align: 'center', colour: '#ffffff' }); } }); p.speed = 6; front.add(p.group); tells.push({ p, at, up, t: -wait, secs }); }
  const live = (at) => (typeof at === 'function' ? at() : at);
  function hang(dt) { for (const q of [...tells]) { q.t += dt; if (q.t < 0) continue; q.p.show(q.t < q.secs); const a = live(q.at); if (a) { q.p.group.position.set(a.x, (a.y ?? 0) + q.up, a.z); const s = 2 * camera.position.distanceTo(q.p.group.position) * Math.tan(camera.fov * Math.PI / 360) * UNIT.k / innerHeight; q.p.group.scale.setScalar(s * 1.15); q.p.group.quaternion.copy(camera.quaternion); } q.p.update(dt); if (q.t > q.secs && q.p.open <= 0) { q.p.dispose(); tells.splice(tells.indexOf(q), 1); } } }

  // ── the picture ── what you see just then, without any light of the instruments on it: printed small, and it floats off to a corner
  let shot = null; const print = new Panel({ w: 300, h: 208, depth: false, order: 60, items: false, draw: (g) => { if (!snap) return; drawFrame(g, 0, 0, 300, 208, { cut: [14, 0, 14, 0], inner: 0, grid: 0, film: 0.85 }); g.drawImage(snap, 10, 10, 280, 175); write(g, S.found?.name || 'T. rex', 150, 201, 10, { align: 'center', colour: '#ffffff' }); } }); print.speed = 5; front.add(print.group); let printed = 9;
  // (the picture is taken from your own eyes and looks at the beast, near enough that it fills most of it; a step to the side where a trunk stands before it. The view itself is put back at once)
  const own = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }, aim = new THREE.Vector3(); function toBeast(a, part) {
    aim.set(a.x, a.y + a.long * 0.2, a.z); const dx = a.x - me.pos.x, dz = a.z - me.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, trunks = isle.near(me.pos.x + dx / 2, me.pos.z + dz / 2, d / 2 + 2).trunks; let best = null;
    for (const s of [0, 1.2, -1.2, 2.4, -2.4]) { const x = me.pos.x + ux * 0.7 + uz * s, z = me.pos.z + uz * 0.7 - ux * s, n = Math.abs(s) * 0.01 + before(trunks, [x, z], [a.x, a.z], a.long * 0.1) + 2 * before(trunks, [x, z], [a.x + Math.sin(a.heading) * a.long * 0.42, a.z + Math.cos(a.heading) * a.long * 0.42], a.long * 0.08); if (!best || n < best.n) best = { n, x, z }; }
    camera.position.set(best.x, floor(best.x, best.z) + 1.9, best.z); camera.lookAt(aim); camera.fov = Math.min(own.fov, frameOf(a.long, camera.position.distanceTo(aim), part)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function expose(beast) {
    const c = document.createElement('canvas'), W = 480, H = 300, src = renderer.domElement, a = src.width / src.height, cut = a > W / H ? [src.height * W / H, src.height] : [src.width, src.width * H / W]; c.width = W; c.height = H; const f = front.visible, w = world.visible; own.pos.copy(camera.position); own.q.copy(camera.quaternion); own.fov = camera.fov; if (beast) toBeast(beast, cut[1] / src.height);
    G.signs.group.visible = false; world.visible = false; front.visible = false; renderer.render(G.scene, camera); G.signs.group.visible = true; camera.position.copy(own.pos); camera.quaternion.copy(own.q); camera.fov = own.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); world.visible = w; front.visible = f;
    c.getContext('2d').drawImage(src, (src.width - cut[0]) / 2, (src.height - cut[1]) / 2, ...cut, 0, 0, W, H); snap = c; const small = document.createElement('canvas'); small.width = 288; small.height = 180; small.getContext('2d').drawImage(c, 0, 0, 288, 180); S.pic = small.toDataURL('image/jpeg', 0.62); print.dirty = true; print.show(true); printed = 0; saved();
  }
  // (the picture had again from the save)
  const picture = () => { if (snap || !S.pic) return snap; const im = new Image(); im.src = S.pic; snap = im; return im; };
  // can a beast be seen? on the screen, big enough on it, and no hill between
  function inSight(a) { V.set(a.x, a.y + a.long * 0.18, a.z); const d = camera.position.distanceTo(V); if (d > R.trex.see || a.long / d < 0.13) return false; const q = V.clone().project(camera); if (q.z > 1 || Math.abs(q.x) > 0.8 || Math.abs(q.y) > 0.85) return false; for (let i = 1; i < 10; i++) { const k = i / 10, x = camera.position.x + (V.x - camera.position.x) * k, z = camera.position.z + (V.z - camera.position.z) * k; if (isle.heightAt(x, z) > camera.position.y + (V.y - camera.position.y) * k) return false; } return true; }

  const J = {
    gifts, picture, high, get target() { return seen; }, get tree() { return tree; }, tell,
    done() { const j = job(); if (!j) return false; return j.id === 'stone' ? count(carry.inv, 'stone') >= R.stone.n : S.found?.id === j.id; },
    does: () => (job()?.id === 'trex' ? pictureOf(S.found?.name, rexes) : null),
    facts() { const j = job(); return !j ? {} : j.id === 'stone' ? { n: R.stone.n, lb: ITEMS.stone.lb } : S.found || {}; },
    take() { const j = job(); if (j?.id === 'stone') { let left = R.stone.n; carry.inv.slots.forEach((q, i) => { if (left > 0 && q && q.id === 'stone') left -= takeOut(carry.inv, i, left)?.n || 0; }); carry.A.changed(); carry.beam.flash('−' + R.stone.n + ' stones'); } S.found = null; },
    // every quarter of a second: is the thing they asked for here?
    look() {
      const j = job(); seen = null; if (!j || J.done() || G.indoors(me.pos)) return; const p = me.pos;
      if (j.id === 'trex') { let b = 1e9; for (const a of isle.near(p.x, p.z, R.trex.see, 'animals').animals) { if (!kinds.has(a.kind)) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < b && inSight(a)) { b = d; seen = { id: 'trex', a, d }; } } }
      else if (j.id === 'herd') { const near = isle.near(p.x, p.z, R.herd.see).animals.filter((a) => { V.set(a.x, a.y + 1, a.z).project(camera); return V.z < 1 && Math.abs(V.x) < 1.05; }), h = herdOf(near); if (h) seen = { id: 'herd', ...h }; }
      else if (j.id === 'sea') { if (p.y - sea < R.sea.up + 0.6) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = p.x + Math.sin(a) * R.sea.near, z = p.z + Math.cos(a) * R.sea.near, w = carry.waterAt?.(x, z, 0); if (isSea(w)) { seen = { id: 'sea', x, z }; break; } } }
      else if (j.id === 'leaf') { const t = theTree(); if (t && Math.hypot(t.x - p.x, t.z - p.z) < t.r + R.leaf.reach + 0.6) seen = { id: 'leaf', t }; }
    },
    here(p, out, owner) {
      if (gifts.here(p, out, owner)) return; if (!seen) return; const [ax, az] = view.ahead(), x = p.x + ax * 0.8, z = p.z + az * 0.8;
      if (seen.id === 'leaf') out.push({ kind: 'home job', id: 'job leaf', job: 'leaf', x: seen.t.x, z: seen.t.z, r: seen.t.r, reach: R.leaf.reach, last: -1, use: true, by: owner }); else out.push({ kind: 'home job', id: 'job ' + seen.id, job: seen.id, x, z, r: 0.3, reach: 2, last: seen.id === 'sea' ? 0.3 : -1, use: true, by: owner });
    },
    sign(t, s) {
      if (t.gift) return gifts.sign(t, s); const p = me.pos, [ax, az] = view.ahead(); if (t.job === 'trex' && seen?.a) { s.text = seen.d < R.trex.near ? 'Too close!' : 'Take a picture'; s.dull = seen.d < R.trex.near; s.at = new THREE.Vector3(seen.a.x, seen.a.y + seen.a.long * 0.42, seen.a.z); return s; }
      if (t.job === 'herd' && seen?.list) { s.text = 'Count them'; const c = seen.list.reduce((q, a) => [q[0] + a.x / seen.list.length, q[1] + a.z / seen.list.length], [0, 0]); s.at = new THREE.Vector3(c[0], floor(...c) + 3.2, c[1]); return s; }
      s.text = t.job === 'leaf' ? 'Take a leaf' : 'Measure'; s.at = new THREE.Vector3(p.x + ax * 1.1, p.y + 1.35, p.z + az * 1.1); return s;
    },
    use(t) {
      if (t.gift) return gifts.use(t); if (!seen || seen.id !== t.job) return; const at = V.set(me.pos.x, me.pos.y + 1.3, me.pos.z).clone();
      if (t.job === 'trex') { if (seen.d < R.trex.near) return; shot = { x: seen.a.x, y: seen.a.y, z: seen.a.z, long: seen.a.long, heading: seen.a.heading || 0 }; S.found = { id: 'trex', long: +seen.a.long.toFixed(1), name: callIt(seen.a.name) }; sounds.play('switch', { at }); }
      else if (t.job === 'leaf') { S.found = { id: 'leaf', tall: Math.round(seen.t.height) }; gifts.leaf(seen.t); tell(`${Math.round(seen.t.height)} m tall`, { x: at.x, y: at.y + 0.9, z: at.z }); sounds.play('taken', { at }); }
      else if (t.job === 'sea') { S.found = { id: 'sea', high }; tell(`The lab is ${high} m up`, { x: at.x, y: at.y + 0.6, z: at.z }, { size: 16, secs: 4 }); sounds.play('place found'); }
      else { const list = [...seen.list].sort((a, b) => Math.hypot(a.x - me.pos.x, a.z - me.pos.z) - Math.hypot(b.x - me.pos.x, b.z - me.pos.z)).slice(0, 20); S.found = { id: 'herd', n: list.length, name: seen.name }; marks = list.map((a) => a.id); list.forEach((a, i) => { const id = a.id; tell(String(i + 1), () => { const q = isle.near(a.x, a.z, 30).animals.find((b) => b.id === id) || a; return { x: q.x, y: q.y + q.long * 0.3 + 0.6, z: q.z }; }, { size: 22, wait: i * 0.42, secs: 1.4 + (list.length - i) * 0.42 + 1.6 }); soon.push([i * 0.42, () => sounds.play('right', { k: 0.5 })]); }); }
      seen = null; saved(); const j = JOBS[S.job]; soon.push([t.job === 'herd' ? S.found.n * 0.42 + 1.8 : 2.6, () => carry.word(j.there + ': at the radio desk', 4.5)]);
    },
    comes(dt, { gift, t, secs, from, to }) {
      const g = parcel.group; if (t < 0 || t > secs + 0.9) { g.visible = false; return; } const k = ss(t / (secs * 0.8)), end = clamp((t - secs * 0.86) / 0.5); g.visible = end < 1; g.position.lerpVectors(from, to, k); g.position.y += Math.sin(k * Math.PI) * 0.5; g.scale.setScalar((0.02 + 0.15 * k) * (1 + end * 0.6)); g.rotation.set(0.25, t * 2.4, 0); for (const o of g.children) { const m = o.material, k1 = 1 - end; if (m.uniforms?.uK) m.uniforms.uK.value = 0.22 * k1; else m.opacity = (o === g.children[0] ? 0.16 : 0.85) * k1; }
    },
    give(gift, fresh = true) { if (!GIFTS[gift]) return; if (!S.gifts.includes(gift)) S.gifts.push(gift); gifts.stand(gift, fresh); saved(); },
    step(dt) {
      look -= dt; if (look <= 0) { look = 0.25; J.look(); marker(); } seek(dt); hang(dt); gifts.step(dt); for (let i = soon.length; i--;) if ((soon[i][0] -= dt) <= 0) soon.splice(i, 1)[0][1](); beacon?.step(dt, camera);
      if (print.group.visible) { printed += dt; if (printed > 3) print.show(false); const d = 1.4, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), s = Math.min(h * 0.5 / 208, h * camera.aspect * 0.86 / 300); print.group.position.set(0, h * 0.06, -d).applyMatrix4(camera.matrixWorld); print.group.quaternion.copy(camera.quaternion); print.group.scale.setScalar(s); print.update(dt); }
    },
    draw() { if (shot) { const a = shot; shot = null; expose(a); } }, busyPrint: () => print.group.visible || tells.length > 0,
  };
  const soon = [], kinds = new Set(['tyrant']);
  // (the tallest tree round the lab: looked for once, and found again by its id; a light stands over it while it is wanted)
  function theTree() { if (tree) return tree; const ok = (t) => isle.waterDepthAt(t.x, t.z) < 0.05 && Math.abs(isle.heightAt(t.x + 3, t.z) - isle.heightAt(t.x - 3, t.z)) < 2.4 && Math.abs(isle.heightAt(t.x, t.z + 3) - isle.heightAt(t.x, t.z - 3)) < 2.4 && isle.heightAt(t.x, t.z) > sea + 1; tree = tallest(isle.near(L.x, L.z, R.leaf.to).trunks, L, ok); return tree; }
  function marker() { const j = job(), on = j?.id === 'leaf' && !J.done(); if (on && theTree()) { if (!beacon) { beacon = makeBeacon(); world.add(beacon.mesh); } beacon.at(tree.x, floor(tree.x, tree.z), tree.z, tree.height); carry.map?.mark?.('home tree', { x: tree.x, z: tree.z, kind: 'tree', name: 'The tallest tree' }); beacon.show(true); } else if (beacon) { if (beacon.on) carry.map?.unmark?.('home tree'); beacon.show(false); } }
  // WHERE TO LOOK: what they asked for has its mark on the map, the nearest there is of it anywhere on the island: a T. rex or what else is as big, a herd, the sea. (The tree has its own, and its light)
  const beasts = (r) => isle.near(me.pos.x, me.pos.z, r, 'animals').animals, SEEK = { trex: 'T. rex', herd: 'A herd', sea: 'The sea' }; let coast = null, sought = 0, marked = null, rexes = true;
  function shore() { if (coast) return coast; for (let r = 24; r < 2400; r += 8) for (let k = 0; k < 32; k++) { const a = k / 32 * 6.2832, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r; if (isSea(carry.waterAt?.(x, z, 0))) return coast = { x: x - Math.sin(a) * 6, z: z - Math.cos(a) * 6 }; } return coast = {}; }
  function seek(dt) {
    if ((sought -= dt) > 0) return; sought = 3; const j = job(), id = j && SEEK[j.id] && !J.done() ? j.id : null; let at = null;
    if (id === 'sea') at = shore(); else if (id === 'trex') { let b = 1e9; const big = giants(beasts(1e5)); kinds.clear(); rexes = big.some((a) => callIt(a.name) === 'T. rex'); for (const a of big) { kinds.add(a.kind); const d = Math.hypot(a.x - me.pos.x, a.z - me.pos.z); if (d < b) { b = d; at = a; } } } else if (id === 'herd') for (const r of [300, 900, 2400]) { const h = herdOf(beasts(r)); if (h) { at = h.list.reduce((q, a) => ({ x: q.x + a.x / h.list.length, z: q.z + a.z / h.list.length }), { x: 0, z: 0 }); break; } }
    if (marked && (marked !== id || at?.x == null)) { carry.map?.unmark?.('home ' + marked); marked = null; } if (id && at?.x != null) { marked = id; carry.map?.mark?.('home ' + id, { x: at.x, z: at.z, name: id === 'trex' ? callIt(at.name) : SEEK[id] }); }
  }
  for (const g of S.gifts) gifts.stand(g, false); return J;
}
