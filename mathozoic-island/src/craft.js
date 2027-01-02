// PICKING UP AND MAKING: what lies loose is taken (loose.js), and the first axe is made of it, as the Hologram UI Lab makes it (labs/holo-ui/make.js, its three ways: on the
// screen, with your hands, out of the air; rules.js make.way). This file joins that to the game: what the lab asks its own page for is given it here by the game's person,
// pack, card, sign, view and island. main.js asks for this file once you are out, never before.
//   const M = await makeCraft({ ... })     M.keys()  first thing each frame: C, and while something is being made E, Esc and the numbers
//   M.K the lab's making, M.L the picking up, M.open(id), M.close()
// Everything else it does from outside, so that what it joins need not know of it: it is one of gather.js's `more` (what E does, what holds you still, where your partner stands),
// and it goes on after the pack's, the view's and the gathering's own frames.
//   WHAT IS MADE: C begins the last thing you made or chose, if all of it is there; else the first of the axe, the pick and the spear that can be made and that you have not; else it kneels to the
//   first you have not, its parts faint. With the pack open C, or its second tab, is the page of all that can be made by hand, with what is missing (makescreen.js); a press there begins it
//   WHERE THERE IS ROOM to kneel: stand(), below. Level enough under you and under the parts, nothing standing there, no water, clear of the lab's walls; else a step or two off
//   AN ANIMAL big enough to knock you over, coming near, ends the kneeling: the parts are back in the pack (rules.js make.animal)
import * as THREE from 'three';
import { makeMaking, AN, nameOf } from '../../labs/holo-ui/make.js?v=18';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { Assembly, pieceGeo } from '../../labs/holo-ui/things.js?v=15';
import { modelOf } from '../../labs/holo-ui/items.js?v=6';
import { SETS, MANY, units, there, counted } from '../../labs/holo-ui/recipes.js?v=7';
import { ITEMS, count, bestTool } from '../../labs/holo-ui/logic.js?v=9';
import { askHis } from '../../labs/holo-ui/histools.js?v=2';
import { STAND } from '../../pi-nebula/src/player.js';
import { stepOf } from './step.js?v=4';
import { RULES } from './rules.js?v=13';
import { CHOSEN, LOOSE, next, wants, goesIn, back } from './parts.js?v=14';
import { roomFor } from './stops.js?v=15';
import { watchFrom } from './reach.js?v=22';
import { makeSum } from './makesum.js?v=10';
import { makePicking, figureOf } from './loose.js?v=16';
import { lieMaterial } from './lie.js?v=7';

const R = RULES.make, FULL = 'Full: drop something first', TAB = ['tab:make', 'Make'], NONE = { x: 0, y: 0, mag: 0 }, SETTLE = 0.24, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k);
// (where the work is, for one of the men's height: left, ahead; labs/holo-ui/makehands.js KNEEL, LIES)
const FEET = [[0.155, 0.3], [-0.11, -0.4]], PARTS = [[-0.27, 0.36], [-0.02, 0.57], [-0.52, 0], [-0.5, 0.45]], TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, 3.1];

export async function makeCraft({ scene, camera, renderer, canvas, input, me, partner, view, ways, carry, gather, sounds, isle, player, floor, lab, may, saved = () => {} }) {
  const front = new THREE.Scene(), hud = new THREE.Scene(), ask = gather.ask, way = CHOSEN.way, pack = carry.inv, V = new THREE.Vector3(), play = (name, at) => sounds.play(name, at ? { at: at.clone ? at.clone() : at } : {});
  const grade = () => { try { return stepOf(player); } catch (_) { return 0; } }, sum = makeSum({ grade });
  let goal = null, sign = null, held = false, finger = null, pushT = 0, linger = 0, was = null, soon = null, soonId = null, looked = 0, said = '', left = false, told = false, last = null; const FIRST = ['axe', 'pick', 'spear'], heardOf = new Set();
  // (what is put by while you kneel, for the save: the tool that was in your hand, and that you were looking through your own eyes)
  const put = { own: false, get hand() { return left && was && !carry.hand && count(pack, was) ? was : null; } };

  // ── what the lab's making asks of a page ──
  const you = { get x() { return me.pos.x; }, get y() { return me.pos.y; }, get z() { return me.pos.z; }, get yaw() { return me.heading; }, get root() { return me.c.root; }, get c() { return me.c; }, moves: me.moves, grip: carry.grip };
  const A = Object.create(carry.A, {
    front: { value: front }, hud: { value: hud }, ask: { value: ask }, own: { value: carry.own }, beam: { value: carry.beam }, tall: { get: () => carry.A.W < 700 && carry.A.H > carry.A.W }, math: { get: () => gather.math }, on: { value: { bar: true, mini: true } },
    people: { value: { you, hold: (id, at) => carry.hold(id, at), wrist: (v) => me.c.bones.WristL.getWorldPosition(v), get inHand() { return carry.hand; } } },
    // (facing: where the eyes behind you are, seen from you: three.js's own way of turning a camera)
    walk: { value: { stick: { x: 0, y: 0 }, get yaw() { return view.yaw + Math.PI; }, get first() { return view.own; }, goTo(x, z, at, then) { goal = { x, z, yaw: Math.atan2(at[0] - x, at[1] - z), then, t: 0, still: 0, from: [me.pos.x, me.pos.z, 0] }; }, stop() { goal = null; } } },
    chop: { value: { get cardOpen() { return ask.isOpen && !K?.asking; }, get busy() { return !!gather.job; }, chips: { burst(v, _, n) { isle.felled?.bits.puff({ at: [v.x, v.y, v.z], r: 0.04, n: 1, colour: [0.62, 0.6, 0.55], chips: n, chip: [0.6, 0.6, 0.58], ground: floor(v.x, v.z), push: 0.3 }); small(); } } } }, making: { value: null, writable: true },
  });
  const still = (on) => { if (RULES.pauses) isle.pause(on || document.hidden); };
  // (bits.js throws chips of a size for a boulder: these come off a stone in the hand, a third of it)
  function small() { const g = isle.felled?.bits.points.geometry.attributes, now = isle.felled?.bits.points.material.uniforms.bNow.value; if (!g) return; for (let i = 0; i < g.aFrom.count; i++) if (g.aFrom.getW(i) >= now && g.aLook.getW(i) === 2) g.aThrow.setW(i, g.aThrow.getW(i) * 0.35); g.aThrow.needsUpdate = true; }
  const page = {
    heightAt: floor, mode: () => 'walk', first: () => view.own, walks: () => pushT > 0 && !goal, mapOpen: () => !!carry.map?.open, bare: false, button: false, reset() {}, room: (id) => goesIn(pack, id), many: (id) => !ITEMS[id]?.one && ITEMS[id]?.use !== 'hold', stand: (side) => stand(side), eyes(own) { put.own = !own; if (view.own !== own) view.turnTo(own); }, sign(S) { sign = S; }, heard: (what, at) => play(what, at),
    asks: { q: (set, id, n) => { play('card opens'); still(true); return sum.q(set, id, n, (k) => counted(pack, k)); }, paid: (id, n) => sum.paid(id, n), done(id, n) { still(false); play('card shuts'); sum.done(id, n); }, left() { still(false); play('card shuts'); }, made: (id) => { sum.made(id); left = ITEMS[id]?.use !== 'hold' || !!ITEMS[id]?.left; /* (a rope goes up into the wrist: what was in your hand is in it again) */ }, on: { pick: (i, how) => { play(how.right ? 'right' : 'wrong'); } } },
  };
  const K = A.making = makeMaking(A, page); K.set = CHOSEN.set; K.way = way; K.switch(true);
  // (the game's eyes have whoever you are in the middle of the picture, the lab's further left: with the question up they go to the right, so that its card stands beside the wire and not on it)
  K.ways.B.leanAsk = [0.45, 0.4, -0.08, -0.38];
  // ("Make", beside "Carrying", in every way of making: way A's own page, or the pack put away and down to it. By touch it is the way in)
  if (way !== 'A') { carry.A.tabs.splice(1, 0, TAB); const click = carry.own.click; carry.own.click = (r) => { if (r.tab === 'make') { if (!carry.own.open) carry.show(true); /* (from your animals' page or the eggs the pack is shut: it was turned to Make and nothing was seen) */ list(); return; } if (page1() && (r.make || r.go)) { pressedOn(r.make || K.chosen); return; } click(r); }; }
  // the page of what can be made: turned to, and what a press on it does: it is begun, down on the ground, or what is missing is shown
  const page1 = () => way !== 'A' && carry.own.open && K.ways.A.page, list = () => { const id = fit(last) || nextUp(); if (id) K.X.choose(id); K.ways.A.turn(true); };
  function pressedOn(id) { const same = K.chosen === id; K.X.choose(id); if (K.X.can(id)) { carry.show(false); soon = 0.5; soonId = id; } else { if (same) K.ways.A.nudge(); carry.own.dirty(); if (!K.X.lack(id)) carry.word(FULL, 2.4); } }

  const hands = K.hands, working = () => hands.busy || !!hands.hand.R.air;          // (the hand on its way to the thing in the air is at work too)

  // ── where there is room to kneel ── the nearest place, and the way nearest to the one the work is best seen from (side: makeground.js), or null, and it is said
  const room = roomFor(ways, isle), at = (x, z, yaw, [l, a]) => [x + Math.cos(yaw) * l + Math.sin(yaw) * a, z - Math.sin(yaw) * l + Math.cos(yaw) * a];
  const indoors = (x, z) => Math.hypot(x - lab.x, z - lab.z) < lab.r + 1.5, open = (x, z, y) => !indoors(x, z) || [0.12, 0.5].every((h) => !ways.solidAt(x, y + h, z)), wet = (x, z) => !indoors(x, z) && isle.waterDepthAt(x, z) > 0.03;
  function fits(x, z, yaw, y) {
    let worst = 0; for (const p of FEET) { const [px, pz] = at(x, z, yaw, p); if (wet(px, pz)) return null; worst = Math.max(worst, Math.abs(floor(px, pz) - y) * 1.0); }
    const shapes = ways.near(x, z); for (const p of PARTS) { const [px, pz] = at(x, z, yaw, p), h = floor(px, pz); if (wet(px, pz) || !open(px, pz, y) || shapes.some((s) => clears(s, px, pz) < 0.1)) return null; worst = Math.max(worst, Math.abs(h - y)); }
    return worst <= R.room.rise ? worst : null;
  }
  // (metres from a point to a thing's side)
  const clears = (s, x, z) => { let dx = x - s.x, dz = z - s.z; if (s.half) { const ux = Math.sin(s.heading), uz = Math.cos(s.heading), k = clamp(dx * ux + dz * uz, -s.half, s.half); dx -= ux * k; dz -= uz * k; } return Math.hypot(dx, dz) - s.r; };
  function stand(side) {
    const best = view.yaw - side, x0 = me.pos.x, z0 = me.pos.z; let to = null, least = 1e9; const spots = [[0, 0]]; for (let d = 0.6; d <= R.room.step + 0.01; d += 0.6) for (let i = 0; i < 12; i++) spots.push([Math.sin(view.yaw + i * 0.5236) * d, Math.cos(view.yaw + i * 0.5236) * d]);
    for (const [dx, dz] of spots) {
      const d = Math.hypot(dx, dz), x = x0 + dx, z = z0 + dz; if (d * 0.7 >= least) continue; const y = floor(x, z); if (d > 0 && (!ways.free(x, y, z, 0.3) || (!indoors(x, z) && !room(x, z)) || !ways.clear(x0, z0, x, z, me.pos.y))) continue; if (wet(x, z)) continue;
      const by = Math.hypot(partner.pos.x - x, partner.pos.z - z) < 0.7 ? 0.5 : 0; for (const t of TURNS) { const c = d * 0.7 + Math.abs(t) * 0.35 + by; if (c >= least) continue; const w = fits(x, z, best + t, y); if (w == null || c + w * 2 >= least) continue; least = c + w * 2; to = { x, z, yaw: wrap(best + t) }; }
    }
    if (!to) carry.word('No room to kneel here', 2.4); return to;
  }

  // ── animals ── one that could knock you over, by how near its side is (not one of your own: they follow you and stand beside you, and nothing could ever be made)
  function danger() { for (const a of isle.near(me.pos.x, me.pos.z, R.animal.near + 14).animals) if (a.long >= R.animal.long && a.air < 2 && !isle.tame?.of?.(a.id)?.tame && clears({ x: a.x, z: a.z, heading: a.heading, half: a.half, r: a.wide / 2 }, me.pos.x, me.pos.z) < R.animal.near) return a; return null; }

  // ── what C makes ── (one that can be made now and is not carried already, or null; a thing made of another that is made first gives that other)
  // (a torch when the evening comes, if none is carried and nothing more useful wants making)
  const evening = () => { const h = isle.sunHour ?? isle.hour ?? 12; return h > 17 || h < 6; }, nextUp = () => FIRST.map(fit).find(Boolean) || (evening() && !count(pack, 'torch') && fit('torch')) || undefined;
  const fit = (id) => (id && SETS[CHOSEN.set].of[id] && !(ITEMS[id]?.one && count(pack, id)) ? next(pack, CHOSEN.set, id).make : null), without = () => FIRST.find((id) => !count(pack, id)) || 'rope';
  // ── begun and put away ──
  const idle = () => !K.up && !working() && !goal;
  function start(id = null) {
    if (!idle() || !may() || gather.busy || ask.isOpen) return false; if (way === 'B' && danger()) { carry.word('An animal is near', 2.4); return false; }
    was = carry.hand; left = true; if (told) { told = false; carry.tell(null); } const it = id && SETS[CHOSEN.set].of[id] ? id : fit(last) || nextUp() || without(); last = it; K.at(it); return true;
  }
  function shut() { goal = null; K.close(); }

  // ── a tree while you carry no axe, a boulder or a place to dig while you carry no pick ──
  const NEEDS = (t) => t.needs || t.tool || (t.kind === 'tree' ? 'axe' : 'pick');          // (t.needs: another tool, for a thing of somebody else's: the spear for fish, fish.js)
  gather.bare = {
    sign(t, S) { const id = NEEDS(t), n = next(pack, CHOSEN.set, id), made = n.make && goesIn(pack, n.make); if (n.make) { S.text = made ? 'Make ' + AN(nameOf(n.make)) : FULL; S.dull = false; S.key = input.touch ? 'Tap' : 'E'; } else { S.dull = true; S.key = input.touch ? 'Tap' : 'E'; S.text = 'Needs ' + AN(nameOf(id)) + (CHOSEN.tells === 'A' ? (carry.A.W < 560 ? '\n' : ': ') + wants(pack, CHOSEN.set, id) : ''); } },
    use(t) { const n = next(pack, CHOSEN.set, NEEDS(t)); if (!n.make) return; if (!goesIn(pack, n.make)) { carry.room(); return; } start(n.make); },
  };

  // ── picking up ──
  const L = makePicking({ scene, camera, ways, lab, isle, carry, sounds, view, me, partner, input, saved });
  L.bend = (t, touched) => {
    if (!idle() || gather.busy) return false; const S = you.grip.size, d = Math.hypot(t.x - me.pos.x, t.z - me.pos.z) || 1, l = 0.14 * S, f = 0.44 * S, yaw = Math.atan2(t.x - me.pos.x, t.z - me.pos.z) - Math.atan2(l, f), x = t.x - Math.cos(yaw) * l - Math.sin(yaw) * f, z = t.z + Math.sin(yaw) * l - Math.cos(yaw) * f; if (d < 0.02 || !ways.clear(me.pos.x, me.pos.z, x, z, me.pos.y)) return false;
    A.walk.goTo(x, z, [x + Math.sin(yaw), z + Math.cos(yaw)], () => { goal = null; K.hands.stoop({ x: t.x, y: t.y + t.high * 0.4, z: t.z }, touched); }); return true;
  };

  // ── before you are walked ──
  function steer(dt, o) {
    const G = goal, dx = G.x - me.pos.x, dz = G.z - me.pos.z, d = Math.hypot(dx, dz); G.t += dt; if (Math.hypot(me.pos.x - G.from[0], me.pos.z - G.from[1]) > 0.06) G.from = [me.pos.x, me.pos.z, 0]; else G.from[2] += dt;
    // (held up on the way: from here, if it is near enough; else not at all)
    if (!G.there && d > 0.1 && G.from[2] < 0.7 && G.t < 5) return { ...o, move: { x: 0, y: 1, mag: clamp((0.25 + d * 2.6) / 2, 0.1, 0.8) }, run: false, yaw: Math.atan2(dx, dz) };
    if (!G.there && d > 0.35) { shut(); return o; } G.there = true; G.still = me.speed < 0.12 ? G.still + dt : 0; const set = G.still > SETTLE || !!me.turning?.on; if (set && !me.turning?.on && Math.abs(wrap(G.yaw - me.heading)) < 0.12) { const f = G.then; goal = null; f(); return { ...o, move: NONE, run: false, clip: STAND }; }
    return { ...o, move: NONE, run: false, yaw: G.yaw, face: set ? G.yaw : null };
  }
  const more = {
    get busy() { return !!goal || working() || K.up; }, use() {}, here(p, out) {
      // (with no axe or no pick, what lies there to be taken comes before the tree or the boulder it lies at: the tool is made of it)
      for (const t of out) if ((t.kind === 'tree' || t.kind === 'stone' || t.kind === 'site') && !bestTool(pack, NEEDS(t)) && !next(pack, CHOSEN.set, NEEDS(t)).make) t.last = 0.45;
    },
    before(dt, o, push) {
      // (the arrows turn the number while there is one: they walk nobody off)
      if (K.many && !K.job && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].some((k) => input.held(k))) push = false; pushT = push ? pushT + dt : 0; const live = K.up || working() || hands.airK > 0; if (live) linger = 0.4; if (live || (linger -= dt) > 0) K.before(dt); if (!live && !goal) return null;
      carry.numbers = false; if (way !== 'A' && carry.open && K.up) shut(); if (push && K.up && K.job?.auto && pushT > 0.15) shut();
      if (goal) { if (push && pushT > 0.15) { shut(); return o; } return steer(dt, o); }
      if (way === 'A') return K.asking || K.job || working() ? { ...o, move: NONE, run: false } : null;
      return K.busy || K.up || working() ? { ...o, move: NONE, run: false, clip: STAND } : null;
    },
    mate: (dt) => mate(dt), stop: shut,
  };
  gather.more.unshift(L); gather.more.push(more);

  // ── your partner ── off the work and out of your view of it, to watch; there till you are up again
  // (nor nearer the eye than you are, at the picture's edge or behind the card: beyond you, or behind the eye altogether)
  let spot = null, asked = false; const nearEye = (x, z) => { if (view.own) return false; const s = Math.sin(view.yaw), c = Math.cos(view.yaw), on = (a, b) => (a - camera.position.x) * s + (b - camera.position.z) * c, f = on(x, z); return f > -0.4 && f < on(me.pos.x, me.pos.z) + 0.8 && Math.abs((x - camera.position.x) * c - (z - camera.position.z) * s) < 3.2; };
  function mate() {
    if (way === 'A' || !(K.up || working()) || goal || K.hands.kind === 'stoop') { asked = false; return null; } const w = K.spot, x = me.pos.x + Math.sin(me.heading) * 0.4, z = me.pos.z + Math.cos(me.heading) * 0.4;
    if (!asked) { asked = true; spot = watchFrom({ now: partner.pos, tree: { x, z, r: 0.2, height: 0 }, crown: { r: 0, from: 0 }, way: [0, 1], you: [me.pos.x, me.pos.z], eye: view.own ? null : [camera.position.x, camera.position.z], ok: (a, b) => !nearEye(a, b) && (indoors(a, b) ? ways.free(a, me.pos.y, b, 0.3) : room(a, b)) && Math.abs(floor(a, b) - me.pos.y) < 1.4 }); }
    const face = Math.atan2(x - partner.pos.x, z - partner.pos.z), look = V.copy(w).setY(Math.max(w.y, me.pos.y + 0.4)), d = spot ? Math.hypot(spot[0] - partner.pos.x, spot[1] - partner.pos.z) : 0; if (d < 0.25) return { to: null, v: 0, face, look };
    // (round you and the work, never over it)
    const a = Math.atan2(partner.pos.x - x, partner.pos.z - z), b = Math.atan2(spot[0] - x, spot[1] - z), turn = wrap(b - a), c = a + clamp(turn, -0.5, 0.5), near = Math.max(1.3, Math.hypot(partner.pos.x - x, partner.pos.z - z)), to = Math.abs(turn) < 0.5 ? spot : [x + Math.sin(c) * near, z + Math.cos(c) * near]; return { to, v: Math.min(2, 0.5 + d * 1.2), face, look: d > 1 ? null : look };
  }

  // ── the keys, before anything else has them ──
  function keys() {
    if (input.tap(R.key)) { if (K.up || goal) shut(); else if (may() && !carry.map?.open) { if (way === 'A' || !carry.open) start(); else if (page1()) pressedOn(K.chosen); else list(); } }
    if (page1() && !K.up) { if (input.tap('KeyE') | input.tap('Enter')) pressedOn(K.chosen); for (const k of ['ArrowDown', 'ArrowUp', 'KeyS', 'KeyW']) if (input.tap(k) && K.ways.A.press(k)) carry.own.dirty(); }          // (its words and its frame are drawn again with the thing: they are told of a choice only by the way that is in use)
    if (!K.up) return; const go = input.tap('KeyE') | input.tap('Enter'); if (go && !K.asking && !K.job && gather.math) K.start(); if (way !== 'A') input.tap('KeyV');          // (down on one knee the view stands behind you: V waits till you are up)
    if (K.asking) return; if (K.many && !K.job) { const d = (input.tap('ArrowRight') ? 1 : 0) - (input.tap('ArrowLeft') ? 1 : 0) + (input.tap('ArrowUp') ? 5 : 0) - (input.tap('ArrowDown') ? 5 : 0); if (d) K.turn(d); } if (way !== 'A' && !carry.open && input.tap('Escape')) { shut(); return; } if (K.job && way === 'A' && input.tap('Escape')) { shut(); return; } if (K.X.list.length > 1) for (let i = 1; i <= K.X.list.length; i++) if (input.tap('Digit' + i) | input.tap('Numpad' + i)) K.press('Digit' + i);
  }

  // ── after the others' own frames ──
  const g = carry.grip, after = g.after; g.after = (dt, v) => { after.call(g, dt, v); if (K.up || working() || hands.airK > 0 || linger > 0) K.after(dt); };
  { const own = Object.getOwnPropertyDescriptor(gather, 'flat').get; Object.defineProperty(gather, 'flat', { configurable: true, get: () => Math.min(own.call(gather), K.hands.P ? 1 - ease(K.hands.P.k) : 1) }); }
  // (the eyes behind you come down and nearer with you, but never into the ground, nor where there is no room for them)
  camera.rotation.reorder('YXZ'); const P0 = new THREE.Vector3(), seen = view.update; view.update = (dt, o) => { seen(dt, o); if (way !== 'B') { K.look(dt, camera); return; } P0.copy(camera.position); const p0 = camera.rotation.x; K.look(dt, camera); const k = clamp((view.back - 1.5) / 0.9) * (1 - view.k); if (k < 1) { camera.position.lerpVectors(P0, V.copy(camera.position), k); camera.rotation.x = p0 + (camera.rotation.x - p0) * k; } const y = floor(camera.position.x, camera.position.z) + 0.3; if (camera.position.y < y) camera.position.y = y; };
  let clearK = 0; const work = new THREE.Vector3(); const update = gather.update; gather.update = (dt, o) => {
    update(dt, o); held = gather.held || finger != null; if (soon != null && (soon -= dt) <= 0) { soon = null; start(soonId); soonId = null; }
    K.update(dt, camera, held && !gather.math); L.update(dt); if (sign && !gather.job && !ask.isOpen) gather.sign = { at: sign.at, up: sign.up + (A.tall ? 0.3 : 0), aside: sign.aside, key: input.touch && !gather.math && sign.ok ? 'Hold' : input.touch ? 'Tap' : 'E', text: sign.ok ? (gather.math || input.touch ? 'Make ' : 'Hold to make ') + (sign.n > 1 ? `${sign.n} ${MANY[sign.id] || nameOf(sign.id)}` : AN(nameOf(sign.id))) : sign.lack || FULL, dull: !sign.ok && !!sign.lack };
    // (the same for what is to be made as for the tool it takes: what you had in your hand is in it again if you made nothing)
    if (left && idle()) { left = false; if (was && !carry.hand && count(pack, was)) carry.hold(was); }
    if ((looked -= dt) <= 0) { looked = 0.25; if (way === 'B' && (K.up || goal) && !K.hands.given && danger()) { shut(); carry.word('An animal is near', 2.4); }
      // (all of it in the pack for the first time: the key that makes something of it, where the pack's own key is told)
      const n = nextUp(), all = n && !carry.beam.busy ? n : ''; if (all !== said && !(all && (carry.telling || carry.open || (way === 'B' && danger()) /* (nor while C would only say that an animal is near) */))) { said = all; if (all && idle() && !carry.open && (all === 'axe' || !heardOf.has(all))) { heardOf.add(all); last = all; told = true; carry.tell(input.touch ? 'Tap the bag, then Make' : 'Press C to make ' + AN(nameOf(all))); } } }
    // (the leaves over the work make way for the eyes, as they do over what you put down)
    clearK = clamp(clearK + (K.hands.P && K.hands.P.want ? dt / 0.6 : -dt / 0.5)); const F = isle.plants?.flora; if (clearK > 0 && F?.setLies) { if (K.hands.P) work.set(...((q) => [q[0], me.pos.y + 0.25, q[1]])(at(me.pos.x, me.pos.z, me.heading, [-0.1, 0.25]))); F.setLies(work.x - camera.position.x, work.y - camera.position.y, work.z - camera.position.z, 1.15 * ease(clearK)); }
    hologram(dt);
  };
  const letGo = gather.letGo; gather.letGo = () => { letGo(); shut(); };
  // (what a making under way has taken out is in the pack still, for the save)
  const packed = carry.pack; carry.pack = () => back(packed(), K.job ? K.job.took : []);

  // ── the pointer ── the card before the page it stands beside; the few things over the work; and with the math off a finger held on what a held key would do
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), aim = (x, y) => { ndc.set(x / carry.A.W * 2 - 1, 1 - y / carry.A.H * 2); ray.setFromCamera(ndc, camera); return ray; }, on = (P, x, y, pad = 0) => { if (!P.group.visible) return null; const m = P.meet(aim(x, y)); return m && m.x > -pad && m.y > -pad && m.x < P.w + pad && m.y < P.h + pad ? m : null; };
  const pressed = carry.pressed; carry.pressed = (x, y, touch) => {
    if (K.asking || (K.up && K.job)) { gather.pressed(x, y, touch); return true; } if (K.up && way !== 'A') { const m = on(K.choices.panel, x, y); const r = m && K.choices.panel.at(m.x, m.y, touch ? 6 : 0); if (r) { K.click(r); return true; } } return pressed(x, y, touch);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (gather.math || finger != null || !K.up) return; const [x, y] = spotOf(e, canvas), touch = e.pointerType === 'touch', pad = touch ? 26 : 6; let mine = false;
    if (way === 'A') { const h = carry.find(x, y, touch ? 6 : 0); mine = !!(h && h.r && K.grab(h.r)); } else mine = !!(gather.sign && !gather.sign.dull && sign && gather.signPanel && on(gather.signPanel, x, y, pad)); mine ||= !!(ask.ring.group.visible && on(ask.ring, x, y, pad)); if (!mine) return;
    e.stopImmediatePropagation(); e.preventDefault(); if (touch) input.touch = true; finger = e.pointerId; try { canvas.setPointerCapture(finger); } catch (_) { /* gone already */ }
  }, true);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, (e) => { if (e.pointerId === finger) finger = null; }, true);

  // ── over the world ── (way A's question stands beside its page: drawn after it)
  const drawn = carry.draw, card = gather.draw, late = () => way === 'A' && carry.own.root.visible; gather.draw = (r) => { if (!late()) card(r); }; const any = (s, cam, r) => { if (!s.children.some((o) => o.visible)) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(s, cam); r.autoClear = auto; };
  carry.draw = (r) => { drawn(r); any(front, camera, r); any(hud, carry.hudCam, r); if (late()) card(r); };

  // the third way of telling what an axe takes: its wire over the sign, what you have of it bright
  let holo = null, holoK = 0; function hologram(dt) {
    if (CHOSEN.tells !== 'C') return; const n = gather.near, on = !!n && n.kind === 'tree' && !count(pack, 'axe') && !next(pack).make && idle(); holoK = clamp(holoK + (on ? dt / 0.4 : -dt / 0.3)); if (!holoK) { if (holo) { holo.group.removeFromParent(); holo.dispose(); holo = null; } return; }
    const of = SETS[CHOSEN.set].of.axe; if (!holo) { holo = new Assembly('axe', { order: 34, n: units(of).length, depth: false }); scene.add(holo.group); } holo.have = there(pack, of); holo.size = 0.85 * ease(holoK); holo.dim = 2.8; if (gather.sign) holo.group.position.copy(gather.sign.at).add(V.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(0.5)).setY(gather.sign.at.y + 0.5); holo.group.rotation.set(0, Math.atan2(camera.position.x - holo.group.position.x, camera.position.z - holo.group.position.z) + 0.4 * Math.sin(carry.A.t * 0.8), -0.3, 'YXZ'); holo.update(dt, ease(holoK));
  }
  // MADE READY a little at a time, while you are still by the door: every shape the work needs, and the programs that draw it, so that nothing stops the picture when you first kneel
  const later = () => new Promise((go) => setTimeout(go, 60)); async function ready() {
    const n = { t: 0, worst: 0 }, did = (f) => { const t = performance.now(), r = f(), d = performance.now() - t; n.t += d; n.worst = Math.max(n.worst, d); return r; }, of = SETS[CHOSEN.set].of; await askHis();          // (the game's maker's own tools, half a megabyte: first, so that the pieces made ready are his)
    for (const id of [...LOOSE, ...Object.keys(of)]) { await later(); did(() => modelOf(id)); } const all = new THREE.Group(); for (const id in of) for (let i = 0; i < units(of[id]).length; i++) { await later(); did(() => pieceGeo(id, i)); }
    await later(); did(() => { const a = new Assembly('axe', { order: 34, n: units(of.axe).length }); a.have = units(of.axe).map(() => true); a.update(0, 1); a.group.traverse((o) => { o.visible = true; }); all.add(a.group, K.hands.sample(), figureOf(new Float32Array([0, 0, 0, 0, 1, 0])), new THREE.Mesh(modelOf('stone'), lieMaterial())); }); await later();
    try { await renderer.compileAsync(all, camera, scene); } catch (e) { console.warn('making: not made ready ahead', e); } for (const p of [...renderer.info.programs]) { did(() => p.getUniforms()); } all.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial) o.material.dispose(); }); C.ready = n;
  }
  const C = { K, L, A, sum, stand, danger, put, start, open: start, close: shut, keys, get goal() { return goal; }, get up() { return K.up; }, get sign() { return sign; }, ready: null }; ready(); return C;
}
