// FISH IN THE WATER, AND A SPEAR FOR THEM (Mathozoic Island). The game's maker's own table of the food on Friendly says "Gathered, farmed, fished"; this is the last of the three, and it is in every game. By the bank of any river, lake
// or of the sea a few fish hang and turn under the surface, off as you run or splash in, back as you stand still; how many there are is the island's own (isle.fish: labs/dino/fishing.js, the simulation's), and what you take is out of that
// very water and grows again there. With a spear the sign says "Fish here": the question about these fish (fishsum.js), or with the math off E held while the ring fills, then one thrust, the splash on that frame, the fish on the point, and
// up the light. No blood, no struggle. ON FRIENDLY the spear is a fishing spear and that is all it is for: nothing there is ever aimed at an animal (weapons.js says the same).
//   systems.js has it as `fish`:  F.shoal (shoal.js: how they swim), F.bank where you would fish from, F.left how many are left there       saved: the water you have fished in, and a fish still on the point as the page was shut
// The hold and the thrust are WEAPONS' (wield.js, 'thrust'), lent for as long as it takes; the fish is Mathwood's (labs/fishing/fish.js), its bass, a shade greyer. Numbers: rules_fish.js
import * as THREE from 'three';
import { STAND } from '../../pi-nebula/src/player.js';
import { makeFish } from '../../mathwood-valley/labs/fishing/fish.js';
import { count, bestTool } from '../../labs/holo-ui/logic.js?v=9';
import { ONE, MANY } from '../../labs/holo-ui/recipes.js?v=7';
import { ITEMS } from './goods.js?v=13';
import { FISH as R } from './rules_fish.js?v=2';
import { SHOAL } from './quality.js?v=20';
import { bankAt, bankStill, makeShoal } from './shoal.js?v=1';
import { makeDrops } from './drops.js?v=1';
import { ask } from './fishsum.js?v=10';
import './fishpics.js?v=3';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, NONE = { x: 0, y: 0, mag: 0 }, FULL = 'Full: drop something first';
// (how far the point goes from where it is held ready to where it is at the end of the thrust: along the aim, up from it, to the left of it; measured. SEEN: from how far round your side the view shows it, at the least and the most, and from how high)
const GOES = { on: 0.86, up: 0.39, left: 0.08 }, TURN = -0.42, REST = 1.2, SEEN = [0.62, 1.25, 0.46], STEEP = -1.2;          // (steeper than anything else is aimed: a bank is above its water)

// (Mathwood's bass is a strong green: here it is a plain grey-green; lighter under the water than out of it, or on a river's dark bed nobody would see it)
export const TINT = { under: [1.8, 1.6, 2.2], out: [1.55, 1.45, 2.0] };

export async function make(G) {
  const { scene, camera, input, me, partner, view, carry, gather, sounds, isle, floor } = G, had = G.had && typeof G.had === 'object' ? G.had : {}, V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), group = new THREE.Group(); group.name = 'fish'; scene.add(group);
  // (the water as it is drawn: by a fall its sheet goes down sooner than its own level does, and a fish would hang in the air over it)
  const depthAt = isle.fish?.sheet ? (x, z) => Math.max(0, isle.fish.sheet(x, z) - floor(x, z)) : isle.waterDepthAt, shoal = makeShoal(R, Math.random, depthAt, floor), bodies = new Map(), seen = new Set(Array.isArray(had.asked) ? had.asked : []), weapons = () => G.of.weapons; let bank = null, left = null, looked = 0, J = null, W = null, told = !!had.told, named = null, tip = null;
  isle.fish?.restore(had.low); if (had.lying && Number.isFinite(had.lying.x) && Number.isFinite(had.lying.z)) carry.ground.put('fish', 1, had.lying.x, had.lying.z);          // (it was on the point as the page was shut: it lies on the bank)

  // ── the spear's name ── on Friendly it is a fishing spear, on the page of what can be made, in the pack and on the sign
  const WAS = { name: ITEMS.spear.name, does: ITEMS.spear.does, one: ONE.spear, many: MANY.spear };
  function name() { const f = G.scare() === 'friendly'; if (f === named) return; named = f; Object.assign(ITEMS.spear, f ? { name: 'Fishing spear', does: 'For the fish in the rivers and by the shore.' } : { name: WAS.name, does: WAS.does }); ONE.spear = f ? 'fishing spear' : WAS.one; MANY.spear = f ? 'fishing spears' : WAS.many; carry.own.dirty(); } name();

  // ── what is seen of them ── one body for each, a shade greyer than Mathwood's; it lies in the water, so the water over it takes its colour as it takes the ground's
  function drawn(f) { let b = bodies.get(f); if (!b) { b = makeFish('bass', f.long); b.mesh.castShadow = false; b.mesh.material.color.setRGB(...TINT.under); b.f = f; bodies.set(f, b); group.add(b.root); } return b; }
  const drop = (f) => { const b = bodies.get(f); if (b) { b.dispose(); bodies.delete(f); } };
  function swim(dt) {
    for (const f of shoal.list) { if (f.k <= 0.01) { const b = bodies.get(f); if (b) b.root.visible = false; continue; } const b = drawn(f), y = (shoal.place?.level ?? 0) + (f.slope || 0) - f.under, l = f.long * 0.42; b.root.visible = true; b.root.position.set(f.x + Math.sin(f.h) * l, y, f.z + Math.cos(f.h) * l); b.root.rotation.set(0, f.h, clamp((f.bend || 0) * -0.05, -0.25, 0.25)); b.root.scale.setScalar(Math.max(0.05, ease(f.k))); b.wiggle = clamp(0.22 + f.v * 0.45 + Math.abs(f.bend || 0) * 0.08, 0.15, 0.9); b.speed = 3.2 + Math.min(9, f.v * 5); b.update(dt); }
    for (const f of [...bodies.keys()]) if (!shoal.list.includes(f) && f !== J?.fish) drop(f);
  }
  // (now and then one of them touches the surface: small rings on the water, which are seen from farther off than the fish itself)
  let rise = 2; function rises(dt) { if (J || (rise -= dt) > 0) return; rise = R.rises[0] + Math.random() * (R.rises[1] - R.rises[0]); const L = shoal.list.filter((f) => f.near), f = L[Math.floor(Math.random() * L.length)]; if (!f || !shoal.place) return; isle.land?.water?.stirUp?.('fish' + nth++, f.x, f.z, 0.6, camera.position.distanceTo(V2.set(f.x, shoal.place.level, f.z))); }
  // (where the spear goes in and the fish comes out: drops, the water's own rings, and one thin line of light round it that is seen by any light)
  const drops = makeDrops(scene), rings = [], ringG = new THREE.RingGeometry(0.965, 1, 48).rotateX(-Math.PI / 2); function ring(x, y, z, size) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xdfeef2, transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, y + 0.012, z); m.renderOrder = 3; scene.add(m); rings.push({ m, t: 0, size }); }
  function spread(dt) { drops.step(dt); for (let i = rings.length; i--;) { const q = rings[i]; q.t += dt; const u = q.t / 1.1; if (u >= 1) { scene.remove(q.m); q.m.material.dispose(); rings.splice(i, 1); continue; } q.m.scale.setScalar(0.06 + q.size * Math.sqrt(u)); q.m.material.opacity = 0.3 * (1 - u) * (1 - u) * clamp(0.2 + (isle.sun?.intensity ?? 3) / 3, 0.2, 1); } }
  let darts = 0, nth = 0; function splash(x, y, z, big = 1) { drops.burst([x, y, z], Math.round((16 + 10 * SHOAL.step) * big)); ring(x, y, z, 0.7 * big); isle.land?.water?.stirUp?.('fish' + nth++, x, z, 1.4 * big, camera.position.distanceTo(V2.set(x, y, z))); sounds.play('fish speared', { at: V.set(x, y, z).clone() }); }

  // ── where you would fish ── asked anew twice a second as you go along the water
  function look() {
    if (J) return; const I = me.pos; bank = isle.fish && !G.indoors(I) ? bankStill(bank, I, { depthAt, heightAt: floor }, R) : null; left = bank ? isle.fish.at(bank.x, bank.z) : null;
    if (bank && left === null) { shoal.to(null); return; } shoal.to(bank && left > 0 ? bank : null, bank ? Math.min(SHOAL.value, left) : 0);
    // (the first time: your partner says so; not before there is something to fish with, or you could eat and have an axe to make a spear by)
    if (!told && (spear() || (carry.vital.food < R.speaks && bestTool(carry.inv, 'axe'))) && shoal.near > 1 && bank.gap < 5 && Math.hypot(partner.pos.x - I.x, partner.pos.z - I.z) < 14) { told = true; sounds.say?.('lets go fishing', { at: partner.pos }); G.saved(); }
  }
  const full = () => carry.fits('fish', 1) === 0, spear = () => count(carry.inv, 'spear') > 0, busy = () => !!J;

  // ── the job ──
  function begin() {
    if (J || !bank || !weapons()?.lend) return; if (full()) { carry.room(); return; } let b = bankAt(me.pos, { depthAt, heightAt: floor }, R, view.own ? null : view.yaw); if (!(left > 0)) return; const there = b && Math.abs(b.level - bank.level) <= R.step ? isle.fish.at(b.x, b.z) : 0; if (there > 0) { bank = b; left = there; } else b = bank;          // (turned the way you look, if there are fish to take there: it may be other water, and fished down)
    shoal.to(b, Math.min(SHOAL.value, left));
    if (carry.hand !== 'spear') { carry.hold('spear'); sounds.play('to hand', { at: me.c.bones.WristR.getWorldPosition(V).clone() }); }
    J = { state: 'come', b, t: 0, still: 0, on: [me.pos.x, me.pos.z, 0], auto: gather.math, into: 0, rest: REST, ok: !gather.math, yaw: b.yaw, pitch: -0.6, fish: null }; const foot = { x: b.x, y: b.level, z: b.z };
    if (gather.math) {
      const n = Math.max(1, Math.min(left, shoal.near || 1)), q = ask({ n, more: Math.min(2, left - n), have: count(carry.inv, 'fish'), deep: depthAt(b.stand[0] + b.out[0] * 1.83, b.stand[1] + b.out[1] * 1.83) }, { grade: G.grade(), seen, kind: G.address.get('fishkind') || null }); shoal.only(n); if (q.go) shoal.go(q.go); if (q.come) shoal.more(q.come); J.q = q; sounds.play('card opens');
      gather.ask.open({ at: foot, up: 1.35, wide: 0.75, who: () => (view.own ? null : me.pos), to: { x: b.stand[0], z: b.stand[1] }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q && !J.ok) letGo(); }, done: () => { sounds.play('card shuts'); if (J && J.q === q) J.ok = true; } });
    } else { gather.ask.count({ at: foot, wide: 0, ringUp: () => (view.own ? 0.9 : 1.15) }); fill(); }
  }
  const fill = () => gather.ask.fill(J.into, { ticks: 12, number: null, word: '' });
  let sound = null; const quiet = () => { sound?.h?.stop?.(0.05); sound = null; };
  // (let go before the thrust: nothing has happened, the spear goes down again)
  function letGo() { if (!J || J.fish) return; const j = J; J = null; if (gather.ask.isOpen && j.q) gather.ask.shut(); if (!j.q) gather.ask.ringOff(); quiet(); shoal.let(); down(); }
  let lowering = false; function down() { if (!W) return; W.way = null; lowering = true; } function given() { if (W) { W.way = null; W = null; } lowering = false; weapons()?.lend?.(null); }
  // where the point of the spear is just now, and where it will be at the end of a thrust from here
  const point = (v) => v.set(0, tip, 0).applyQuaternion(W.grip.toolQ).add(W.grip.tool); const ahead = (v) => { const a = W.along(V2), l = Math.cos(J.yaw), s = -Math.sin(J.yaw); point(v).addScaledVector(a, GOES.on); v.x += l * GOES.left; v.z += s * GOES.left; v.y += GOES.up; return v; };

  // THE THRUST: at its longest, on that very frame, the water breaks and the fish is on the point; it is out of that water from then on, and yours
  function reached(what) {
    if (what !== 'reach' || !J || J.fish) return; const p = point(V).clone(); J.log = { was: J.guess, is: p.toArray() }; const got = !!shoal.called && isle.fish.take(J.b.x, J.b.z); splash(p.x, J.b.level, p.z); left = got ? left - 1 : shoal.called ? 0 : left; if (!got) { shoal.fright(0.6); J.miss = true; return; }
    J.fish = shoal.taken(); J.t = 0; shoal.fright(1.2); G.saved();
  }
  function hang(dt) {
    // (across the point, its middle on it, side to the eye; still, but for the water running off)
    const b = drawn(J.fish), p = point(V), a = W.along(V2).clone(), side = new THREE.Vector3(Math.cos(J.yaw), 0, -Math.sin(J.yaw)), up = new THREE.Vector3().crossVectors(side, a).normalize(); if (up.y < 0) up.negate(); p.addScaledVector(a, -0.2); Q4.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, side), up, side)); b.root.quaternion.copy(Q4); b.root.position.copy(p).addScaledVector(side, J.fish.long * 0.4).addScaledVector(up, -0.01); b.root.scale.setScalar(Math.max(0.01, J.gone ? 1 - ease(J.gone) : 1)); b.root.visible = !(J.gone >= 1); b.wiggle += (0.02 - b.wiggle) * Math.min(1, dt * 5); b.speed = 4; b.setLift(0.05); b.update(dt); b.mesh.castShadow = true; b.mesh.material.color.setRGB(...TINT.out);
    if ((J.drip = (J.drip || 0) - dt) <= 0 && J.t < 1.6) { J.drip = 0.07 + J.t * 0.09; drops.fall([p.x, p.y - 0.08, p.z], 1, depthAt(p.x, p.z) > 0 ? J.b.level : floor(p.x, p.z)); }
  }
  // (up the light, as everything goes)
  function give() { if (J.sent) return; J.sent = true; const p = point(V).clone(), k = carry.fits('fish', 1); if (k) carry.take('fish', 1, [p], { spread: [0.12, 0.05, 0.05], onRun: (u) => { if (J) J.gone = Math.max(J.gone || 0, u); }, done: () => { if (J) J.gone = 1; } }); else { carry.full(); carry.ground.put('fish', 1, J.b.stand[0], J.b.stand[1]); J.gone = 1; } G.saved(); }

  const more = {
    get busy() { return busy(); }, get arms() { return busy(); }, get lifted() { return busy() && !!W && W.k > 0.25; }, get aims() { return W ? W.aims : 0; }, get page() { return false; },
    here(p, out) { if (J || !bank || bank.gap > R.use || left === null || G.ways?.deck?.at(me) != null) return;          // (on a bridge or the lookout nobody fishes: the place to stand is on the bank)
      if (left > 0 && !shoal.near) return; const thirst = 100 - carry.vital.drink, at = { x: bank.x - bank.out[0] * 0.55, z: bank.z - bank.out[1] * 0.55 }; out.push({ kind: 'fish', id: 'fish', use: true, by: more, needs: 'spear', x: at.x, z: at.z, r: 0.35, y: bank.level, reach: R.use + 0.6, last: carry.hand !== 'spear' && G.of.canoe?.byIt?.(p) ? 3 /* (at the canoe its own sign comes first) */ : thirst > (carry.hand === 'spear' ? 50 : 25) ? 1.2 : spear() ? 0 : 0.9, hold: left > 0 && spear() }); },
    sign(t, S) { if (!bank) return null; /* (you have just left it) */ S.at = V.set(bank.x, Math.max(bank.level + 0.55, (me.drawnY ?? me.pos.y) + 0.8) /* (from a high bank the water is below the picture's edge) */, bank.z).clone(); S.aside = 14; if (!(left > 0)) { S.text = 'No more fish here for now'; S.dull = true; return S; } if (!spear()) { gather.bare?.sign(t, S); return S; } S.text = full() ? FULL : gather.math || input.touch ? 'Fish here' : 'Hold to fish'; if (!gather.math && input.touch && !full()) S.key = 'Hold'; return S; },
    use(t) { if (!(left > 0)) return; if (!spear()) { gather.bare?.use(t); return; } begin(); },
    before(dt, out, push) {
      if (!J && !lowering) return null;
      // (put away: the spear comes down as you walk off)
      if (!J) { W.walks = push; W.step(dt); if (W.k <= 0) given(); return push ? null : { ...out, move: NONE, run: false, clip: STAND, yaw: me.heading }; }
      const b = J.b; J.t += dt; if ((push || carry.open) && !J.fish && !(W && W.act)) { letGo(); return out; }
      if (J.state === 'come') {
        if (lowering && W) { W.walks = true; W.step(dt); if (W.k <= 0) given(); }          // (the spear still on its way down from the last one)
        const dx = b.stand[0] - me.pos.x, dz = b.stand[1] - me.pos.z, d = Math.hypot(dx, dz); if (Math.hypot(me.pos.x - J.on[0], me.pos.z - J.on[1]) > 0.06) J.on = [me.pos.x, me.pos.z, 0]; else J.on[2] += dt; const held = J.on[2] > 0.9 || J.t > 7; if (d > 0.09 && !held) return { ...out, move: { x: 0, y: 1, mag: clamp((0.25 + d * 2.4) / 2, 0.1, 0.8) }, run: false, yaw: Math.atan2(dx, dz) };
        if (d > 0.5) { letGo(); return out; } J.still = me.speed < 0.15 ? J.still + dt : 0; if (J.still > 0.22) { J.state = 'ready'; J.t = 0; lowering = false; W = weapons().lend(reached); W.walks = false; if (tip === null) { const g = W.grip.meshes.spear?.geometry; g?.computeBoundingBox(); tip = g ? g.boundingBox.max.y : 0.9; } }
        return { ...out, move: NONE, run: false, yaw: me.heading, clip: STAND };
      }
      // held ready over the water in both hands, its point where the thrust will bring it to the right depth; the fish nearest comes there
      const want = J.state === 'lift' ? 0.42 : J.aim ?? -0.62; J.pitch += (want - J.pitch) * (1 - Math.exp(-dt * (J.state === 'lift' ? 5.5 : 7))); W.way = J.state === 'down' ? null : 'thrust'; W.look(J.yaw, J.pitch); W.aim.pitch = J.pitch; me.heading = wrap(me.heading + wrap(J.yaw + TURN * ease(W.k * 1.3) - me.heading) * (1 - Math.exp(-dt * 8))); W.step(dt);
      return { ...out, move: NONE, run: false, yaw: me.heading, clip: STAND, face: null };
    },
    mate() {
      if (!J && !lowering) return null; const b = (J || last).b, L = (s) => [b.stand[0] + b.out[1] * s - b.out[0] * 0.7, b.stand[1] - b.out[0] * s - b.out[1] * 0.7], dry = (q) => depthAt(q[0], q[1]) < 0.1 && Math.abs(floor(q[0], q[1]) - me.pos.y) < 1; const at = [2, -2].map(L).filter(dry).sort((p, q) => Math.hypot(p[0] - partner.pos.x, p[1] - partner.pos.z) - Math.hypot(q[0] - partner.pos.x, q[1] - partner.pos.z)), P = partner.pos, face = Math.atan2(b.x - P.x, b.z - P.z), look2 = new THREE.Vector3(b.x, b.level + 0.3, b.z); const far = Math.hypot(b.stand[0] - P.x, b.stand[1] - P.z);
      if (far > 1.5 && far < 4.5 || !at.length) return { to: null, v: 0, face, look: look2 }; return { to: at[0], v: 1.4, face, look: look2 };
    },
    update() {},
  };
  gather.more.push(more); let last = { b: null };

  // each frame, once the spear is where it is
  function work(dt) {
    if (!J) return; last = J; if (J.state === 'come') { if (!J.q) hold(dt); return; } const b = J.b;
    if (J.state === 'ready') {
      if (W.k > 0.75 && !W.act) { const g = ahead(V); J.guess = g.toArray(); const err = b.level - R.under - g.y; J.aim = clamp((J.aim ?? -0.62) + err * Math.min(1, dt * 3.2), STEEP, -0.2); if (depthAt(g.x, g.z) > 0.2) shoal.point = [g.x, g.z]; J.set = Math.abs(err) < 0.05 || J.aim <= STEEP && g.y < b.level - 0.03 || J.t > 6 ? (J.set || 0) + dt : 0; } shoal.call(); if (!J.q) hold(dt);
      if (!J) return; J.wait = J.ok && J.full !== false ? (J.wait || 0) + dt : 0; if (J.ok && J.full !== false && W.steady && J.set > 0.12 && (shoal.there || J.wait > 5)) { if (!shoal.called) { letGo(); return; } if (W.thrust()) { J.state = 'thrust'; J.t = 0; quiet(); if (!J.q) { gather.ask.ringOff(); } } }
      return;
    }
    if (J.state === 'thrust') { if (J.fish) hang(dt); if (!W.act) { if (J.fish) { J.state = 'lift'; J.t = 0; } else { J = null; shoal.let(); down(); } } return; }
    if (J.state === 'lift') { hang(dt); if (J.t > 0.35 + R.shown) give(); if (J.sent && J.t > 0.35 + R.shown + 0.25) { J.state = 'down'; J.t = 0; } return; }
    if (J.state === 'down') { if (J.gone >= 1 || J.t > 4) { const f = J.fish; J = null; drop(f); shoal.let(); down(); looked = 0; } else hang(dt); }
  }
  // (the math off: the ring fills while the key is held, once the spear is up; let go, it empties and the spear goes down)
  function hold(dt) { const up = W && W.k > 0.6; J.full = J.into >= 1; if (J.full) return; if (gather.held) { J.rest = REST; if (up) { sound ||= sounds.play('ring fills') || { h: null }; J.into = Math.min(1, J.into + dt / R.hold); if (J.into >= 1) { quiet(); sounds.play('ring full'); J.full = true; } } } else { quiet(); J.into = Math.max(0, J.into - dt * 0.9); if ((J.rest -= dt) <= 0) { letGo(); return; } } fill(); }

  // (the view, unless you look round yourself: through your own eyes down to the water and up with the fish; from behind, round to one side of you and a little higher, or your own back would hide all of it)
  function eyes(dt) {
    if (!J || performance.now() - input.lookedAt < 700) return;
    if (!view.own) { const c = view.chase, off = wrap(view.yaw - J.yaw), k = 1 - Math.exp(-dt * 2.4); if (!c) return; J.side ||= off < 0 ? -1 : 1; if (Math.abs(off) < SEEN[0] || Math.abs(off) > SEEN[1]) view.yaw += wrap(J.yaw + J.side * (SEEN[0] + 0.12) - view.yaw) * k; if (c.pitch < SEEN[2]) c.pitch += (SEEN[2] - c.pitch) * k; return; }
    if (J.state === 'come') return; const p = J.fish ? point(V) : V.set(J.b.x, J.b.level, J.b.z), dx = p.x - me.pos.x, dz = p.z - me.pos.z, k = 1 - Math.exp(-dt * 3.5), up = clamp(Math.atan2(p.y - me.pos.y - 1.62, Math.max(0.3, Math.hypot(dx, dz))) * 0.72, -1.1, 0.7); view.yaw += wrap(Math.atan2(dx, dz) - view.yaw) * k; view.pitch += (up - view.pitch) * k;
  }

  return {
    shoal, get bank() { return bank; }, get left() { return left; }, get job() { return J; }, get W() { return W; }, rings, begin, look, get busy() { return !!J && !!(J.fish || J.q); },
    // (P, a blow, the cot: the card shut, the hands let go; a fish on the point is yours at once)
    aside() { if (!J) return false; if (J.fish) { const f = J.fish; give(); J = null; drop(f); shoal.let(); } else letGo(); if (J) { J = null; } W && (W.act = null); down(); return true; },
    step(dt) {
      name(); if ((looked -= dt) <= 0) { looked = 0.5; look(); }
      work(dt); shoal.step(dt, { x: me.pos.x, z: me.pos.z, speed: me.speed, wet: Math.max(0, depthAt(me.pos.x, me.pos.z)), still: !!J }); if (shoal.darts !== darts) { darts = shoal.darts; if (!J && shoal.place) sounds.play('fish dart off', { at: new THREE.Vector3(shoal.place.x, shoal.place.level, shoal.place.z) }); } swim(dt); rises(dt); spread(dt); eyes(dt); if (lowering && !J && W && W.k <= 0) given();
    },
    plain: () => ({ told, asked: [...seen], low: isle.fish?.saved() || [], ...(J && J.fish && !J.sent ? { lying: { x: +J.b.stand[0].toFixed(2), z: +J.b.stand[1].toFixed(2) } } : {}) }),
  };
}
