// WHAT YOU CARRY, IN THE GAME: your store, the inventory of light from the emitter on your wrist, the tool in your hand, the storage bar and the
// beam into it, and "Hungry" (beside its number with what you carry; over the door only if rules.js hungry.over says so). All of it is the Hologram UI Lab's own (labs/holo-ui/: logic.js, inventory.js, beam.js, hungry.js,
// figure.js, grip.js); this file hands those parts this page's scene, camera and people, and has the few calls the rest of the game uses:
//   carry.take(id, n, from, more)   n of a thing (logic.js ITEMS) picked up in the world: up the beam and in. Gives { took, left }: only what
//                                   fits goes, and the bar says "Full" for the rest, which is yours to leave lying
//      from: [point, ...]             one place, or several (the pieces of a rock, the bunches on a bush): each lifts from its own, in turn
//      from: { along: [a, b] }        end to end, b last (a felled trunk). A point is { x, y, z } or [x, y, z]
//      more: { spread, secs, onRun(u), onLift(k, n), done() }   how wide each place is, metres [x, y, z]; how long the taking lasts; how far it is,
//                                     0 to 1; the k-th of its n lights has just lifted (hide that piece); all of it is in
//   carry.fits(id, n)               how many of n would go in, counting what is still in the air
//   carry.fresh(), carry.drink()    the water to drink from where you stand, { x, z, level } or null (put the sign there); and a drink of it. They
//                                   ask carry.waterAt(x, z, reach) -> { fresh, x, z, level } or null, which the island hands in
//   carry.hold(id | null)           a tool in your hand, or none; carry.grip is the lab's Grip (its chop() is the two-handed swing)
//   carry.hits                      how many blows of the axe have landed this frame
//   carry.seen = true               the tool is drawn though you look through your own eyes (your own arms are too: arms.js)
//   carry.numbers = false           the keys 1 to 9 are somebody else's for now (a question's answers)
//   carry.hush = true               something else stands in the middle of the picture (the count of blows): the word on how to open the pack waits
//   carry.word(text)                a word of light, small, in the corner
//   carry.full()                    nothing more of it fits: "Full" at the end of the bar, and which key opens what you carry
//   carry.room()                    what you carry opened with the heaviest thing in it chosen, so that Drop is there to press
//   carry.map                       the map (map.js), which stands on this screen of light too: told of each step here, and folded away as the inventory opens
import { makePackButton } from './packbutton.js?v=1'; import { makeMenuButton } from './menubutton.js?v=1';
import * as THREE from 'three';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { STAND } from '../../pi-nebula/src/player.js';
import { laid, store, add, count, fits, toolsIn, paceOf, ITEMS } from '../../labs/holo-ui/logic.js?v=9';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { makeInventory, ownWrist } from '../../labs/holo-ui/inventory.js?v=19';
import { lowOf } from '../../labs/holo-ui/low.js?v=5';
import { makeBeam, fitHud, film } from '../../labs/holo-ui/beam.js?v=20';
import { makeHungry } from '../../labs/holo-ui/hungry.js?v=16';
import { figureOf, toolMesh } from '../../labs/holo-ui/figure.js?v=8';
import { solidMaterial } from '../../labs/holo-ui/items.js?v=6';
import { Grip } from '../../labs/holo-ui/grip.js?v=8';
import { Panel, EDGE } from '../../labs/holo-ui/holo.js?v=10';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=4';
import { RULES } from './rules.js?v=13';
import { makeNeeds, slowed, gait } from './needs.js?v=1';
import { makeGround } from './ground.js?v=13';
import { makeShade } from './light.js?v=4';
// (picking up and making: the sticks and vines are things of the pack, and the axe looks as it is made, from before the pack is opened: parts.js, made.js)
import './made.js?v=19';

// THE HEAVIEST THING IN THE PACK: what is chosen when it is opened because it is full, so that Drop is there to press. Tools are left out, and what you wear (worn: a Set of ids, armour.js, or nothing)
export function heaviestOf(slots, worn = null) { let id = null, most = 0; for (const q of slots) if (q && ITEMS[q.id].use !== 'hold' && !worn?.has(q.id) && q.n * ITEMS[q.id].lb > most) { most = q.n * ITEMS[q.id].lb; id = q.id; } return id; }

// how each kind goes up: metres round each place it lifts from, how long n of them take, and how big its lights are
export const GOES = {
  wood: { spread: [0.24, 0.16, 0.24], secs: (n) => 0.35 + 0.42 * n, size: 0.62 }, stone: { spread: [0.3, 0.2, 0.3], secs: (n) => 0.4 + 0.3 * n, size: 0.4 },
  rock: { spread: [0.4, 0.3, 0.4], secs: (n) => 0.5 + 0.5 * n, size: 0.6 }, ore: { spread: [0.22, 0.12, 0.22], secs: (n) => 0.4 + 0.3 * n, size: 0.36 }, copperore: { spread: [0.22, 0.12, 0.22], secs: (n) => 0.4 + 0.3 * n, size: 0.36 }, sulfur: { spread: [0.22, 0.12, 0.22], secs: (n) => 0.4 + 0.25 * n, size: 0.32 },
  berries: { spread: [0.6, 0.45, 0.6], secs: (n) => 0.9 + 0.045 * n }, other: { spread: [0.3, 0.2, 0.3], secs: (n) => 0.4 + 0.25 * n, size: 0.4 },
};
const MOST = 4.5;                                   // (no taking lasts longer, seconds)
const point = (p) => (Array.isArray(p) ? new THREE.Vector3(...p) : new THREE.Vector3(p.x, p.y, p.z));
// where the light comes from, u of the way through: along a line, or at each place in turn (crossing to the next in the last quarter of its time)
export function placesOf(from) {
  if (from.along) { const [a, b] = from.along.map(point); return (u, v) => v.lerpVectors(a, b, u); }
  // (read as they are at that moment: a piece of a rock may still be settling)
  const n = from.length; return (u, v) => { const q = Math.min(n - 1e-6, Math.max(0, u) * n), i = Math.floor(q), f = Math.max(0, (q - i - 0.75) * 4); v.copy(point(from[i])); if (f && from[i + 1]) v.lerp(point(from[i + 1]), f); return v; };
}

export async function makeCarry({ scene, camera, lib, recipe, me, view, input, canvas, heightAt, doorAt, facing, had = null, vital: numbers = null, day = 1, rules = RULES, lit = undefined, changed = () => {}, play = () => {} }) {
  const front = new THREE.Scene(), hud = new THREE.Scene(), hudCam = new THREE.PerspectiveCamera(30, 1, 50, 6000), S = { on: false, hand: null, left: null, from: null };          // (left: a thing held in the LEFT hand beside it, a torch: torch.js; from: where the hands had it as it was made)
  const inv = store(rules.carry.pounds, rules.carry.slots, had || rules.start), vital = { ...rules.numbers, ...(numbers || {}) }, told = () => { own.dirty(); if (S.hand && !count(inv, S.hand)) hold(null); if (S.left && !count(inv, S.left)) S.left = null; changed(); };
  // the person drawn as lines, and their hands as they are built, from another of the same person who is never seen: you have long been standing
  // by now, and grip.js measures a hand as it is made
  // (and again if somebody else is picked after all while the slides are up, C.recast: each body is measured once, for its hands are wrapped round its update)
  const tools = new THREE.Group(), grips = new Map(); let grip = null, figure = null, dressed = ''; tools.name = 'tools'; scene.add(tools);
  async function measured(as) { dressed = as.suit || '';
    const c = me.c, bare = await makeCrew(lib, as, { far: true }), kept = [];
    if (grips.has(c)) grip = grips.get(c); else {
      for (const [k, b] of Object.entries(c.bones)) { const from = bare.bones[k]; if (!b || !from) continue; kept.push([b, b.position.clone(), b.quaternion.clone()]); b.position.copy(from.position); b.quaternion.copy(from.quaternion); }
      grips.set(c, grip = new Grip(c, { ground: heightAt, tools })); for (const [b, p, q] of kept) { b.position.copy(p); b.quaternion.copy(q); } c.root.updateMatrixWorld(true);
    }
    bare.play(STAND, { fade: 0 }); bare.update(0.4); figure = figureOf(bare); bare.dispose();
  }
  await measured(recipe);
  // (the tool's own copy of the lab's one material: it takes the lab's light indoors as you do (lit: the lab's own), and not drawn while you look through your own eyes)
  const sheet = solidMaterial(), metal = sheet.clone(); metal.onBeforeCompile = sheet.onBeforeCompile; const shade = makeShade({ root: { traverse: (f) => f({ isMesh: true, material: metal }) } }, lit);
  // (what is held in the left hand leaves the right one as it is: asked for again it is put away; from: just made, it is kept)
  function hold(id, from = null) { if (id && !count(inv, id)) return; if (ITEMS[id]?.left) { S.left = S.left === id && !from ? null : id; S.from = from; own.dirty(); return; } S.hand = id; if (id && from) S.took = id; grip.hold(id, (k) => toolMesh(k, metal)); own.dirty(); }

  const A = { scene, front, hud, camera, hudCam, W: 1, H: 1, t: 0, drift: 1, inv, vital, on: { bar: true }, film: 0.5, tabs: [['tab:inv', 'Carrying']], gives: rules.gives, share: null, row: () => toolsIn(inv), go() {}, changed: () => told(),
    people: { get inHand() { return S.hand; }, get inLeft() { return S.left; }, figure: () => figure }, wearing: () => (/^field/.test(dressed) ? 'Field clothes' : 'Lab coat'), wristAt: (v) => (view.k > 0.5 ? ownWrist(camera, v) : me.c.bones.WristL.getWorldPosition(v)),
    pick: (id) => { if (ITEMS[id]?.left) { hold(id); changed(); return; } hold(id && id === S.hand ? null : id); S.took = S.hand; if (S.hand) play('to hand', me.c.bones.WristR.getWorldPosition(new THREE.Vector3())); changed(); }, drop: (id, n) => { const [x, z] = [Math.sin(me.heading), Math.cos(me.heading)]; ground.put(id, n, me.pos.x + x * 0.95, me.pos.z + z * 0.95).fresh = true; changed(); } };
  const own = makeInventory(A), beam = makeBeam(A), needs = makeNeeds({ vital, aDay: rules.aDay, day, on: () => own.dirty() }), hungry = makeHungry(scene), over = new THREE.Vector3();
  const ground = makeGround({ scene, heightAt, take: (id, n, from, more) => take(id, n, from, more), changed: () => changed() });
  // (out in front of what the ball left, clear of the wall, what hangs from the ceiling there and the roof's edge; its light comes from over the door)
  const out = (m, up) => new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing)).multiplyScalar(m).add(doorAt).setY(doorAt.y + up); over.copy(out(4, 1.95)); const lintel = out(0.3, 2.1);
  // a word of light in the corner
  let say = '', sayFor = 0, wasOpen = false, said = null, lifted = -1, fullIn = 0, wordW = 260; const word = new Panel({ s: 1, w: 260, h: 30, depth: false, order: 74, draw: (g) => { const w = widthOf(say, 14); film(g, 16 + w / 2, 17, w, 26, A.film); write(g, say, 16, 22, 14, { colour: '#ffffff' }); } }); word.speed = 6; hud.add(word.group);
  // and a line of it under the bar, in the middle, larger: which key opens what you carry
  let key = '', keyFor = 0, keyW = 300, during = null; const tell = new Panel({ s: 1, w: 300, h: 34, depth: false, order: 73, draw: (g) => { film(g, keyW / 2, 17, keyW - 60, 30, A.film + 0.12); write(g, key, keyW / 2, 23, 17, { align: 'center', colour: '#ffffff', weight: 1.05 }); } }); tell.speed = 6; hud.add(tell.group);
  const corner = makePackButton({ hud, el: typeof document === 'undefined' ? null : document.getElementById('bag') });          // (the backpack in the corner)
  const cog = makeMenuButton({ hud, el: typeof document === 'undefined' ? null : document.getElementById('menu') });              // (the menu's, above)

  function take(id, n, from, more = {}) {
    const g = GOES[id] || GOES.other, k = fits(inv, id, n, beam.onWay); if (k > 0) beam.send({ id, n: k, from: placesOf(from), spread: more.spread || g.spread, secs: more.secs ?? Math.min(MOST, g.secs(k)), size: g.size, onRun: more.onRun, done: more.done, onLift: (i, of) => { if (A.t - lifted >= 0.12) { lifted = A.t; play('lifts'); } more.onLift?.(i, of); } });
    if (k < n) full(); return { took: k, left: n - k };
  }
  // nothing more of it fits: the word at the end of the bar, at once or after what is still on its way in (beam.js says it 1.45 s after "+4 wood"), and its sound as it shows
  function full() { heavy = true; if (!beam.busy) { play('full'); hint(true); } beam.flash('Full', { end: true }); }
  // THE KEY THAT OPENS WHAT YOU CARRY, said for a few seconds where you are looking just then, under the bar, when it is needed and never else: as the
  // first thing lands in the pack, and each time "Full" shows (a child had no way to find it, and with a full pack no way on: the critic of slice 2,
  // fault 1). The backpack in the corner lights up with it (packbutton.js). It is gone as soon as what you carry opens
  let veil = 1;          // (what goes up the beam while the pack is open goes on, but the bar over it is put by: it lay over the names on the panels, which say the same)
  let shownKey = false, heavy = false, calling = 0; const TELLS = 5.5;
  // (never in one place with a sign, a ring or a card of the world, gather.js hung: said at the foot of the screen then; on a narrow one, where the foot is the thumbs', it waits till they are gone. One that belongs to a ride is always said at the foot: under the bar it lay over whoever rides a long-neck)
  let low = false, met1 = false; const LOW = 84;
  function hint(isFull = false) {
    if (!isFull && keyFor > 0) return; /* (another line is still being read: the next thing that comes in says it) */ shownKey = true; if (own.open) return; key = (input.touch ? 'Tap the bag to ' : 'Press I to ') + (isFull ? 'drop something' : 'open what you carry'); keyFor = TELLS; during = null; const w = Math.ceil(widthOf(key, 17)) + 64; if (w !== keyW) { keyW = w; tell.size(w, 34); stand(); } tell.dirty = true; tell.show(true); calling = TELLS;
  }
  const heaviest = () => heaviestOf(inv.slots, A.worn);
  // (the corner word stands a row above the page's own strip of help, `.mi-help` in game.css, which takes the middle of the bottom row)
  const WORD_UP = 76;
  // (its left end is always at the same place: clear of the small round map, if that has this corner: map.js `beside`, how far in it starts and how high at the least)
  const stand = () => { const [x, y] = C.map?.beside || [0, 0]; const k = Math.min(1, (A.W - 20 - x - (A.touch ? 78 : 12)) / wordW); word.group.scale.setScalar(k); word.group.position.set(-A.W / 2 + 20 + x + wordW * k / 2, -A.H / 2 + Math.max(WORD_UP, y), 0); tell.group.position.set(0, beam.bar.group.position.y - 98, 0); tell.group.scale.setScalar(Math.min(1, (A.W - 12) / keyW)); };          // (on a phone held upright both are written a little smaller, so that all of each is in the picture, and the word clear of the thumb's round buttons)
  const C = {
    inv, vital, needs, own, beam, corner, cog, get grip() { return grip; }, async recast(as) { await measured(as); }, tools, ground, hungry, over, A, front, hud, hudCam, S, take, hold, full, room() { if (S.on && !own.open) { heavy = true; own.show(true); } }, waterAt: null, map: null, numbers: true, hush: false, hits: 0, seen: false, hung: [], named: null,
    fits: (id, n) => fits(inv, id, n, beam.onWay), get hand() { return S.hand; }, get left() { return S.left; }, get open() { return own.open || !!C.map?.open; }, get slow() { return paceOf(vital); },
    fresh(reach = 1.6) { const w = C.waterAt?.(me.pos.x, me.pos.z, reach); return w && w.fresh ? w : null; },
    drink(clean = false) { if (!clean && !C.fresh()) return 0; const got = needs.drink(rules.fresh); if (got > 0) { C.word('Drink ' + Math.round(vital.drink)); changed(); } return got; },
    // (the word's sheet grows to a longer line, its left end where it was)
    word(text, secs = 1.8) { say = text; sayFor = secs; const w = Math.max(260, Math.ceil(widthOf(text, 14)) + 34); if (w !== wordW) { wordW = w; word.size(w, 30); stand(); } word.dirty = true; word.show(true); },
    // (the line under the bar said for something else that wants a key: craft.js, once all the parts of an axe are in the pack; null: it has been done)
    // (while: it belongs to something that goes on, as a ride does: it shows while that says so, though your hands are busy with it, and is gone with it)
    // (telling: a line is still up, or waits for its turn. Whoever only has a hint to give waits till it is gone: weapons.js, craft.js)
    get telling() { return keyFor > 0; },
    tell(text, { while: goes = null } = {}) { during = goes; if (!text) { keyFor = 0; tell.show(false); return; } key = text; keyFor = 5.5; const w = Math.ceil(widthOf(key, 17)) + 64; if (w !== keyW) { keyW = w; tell.size(w, 34); stand(); } tell.dirty = true; tell.show(true); },
    // (straight into the pack, nothing shown: ?give=)
    give(id, n) { const k = add(inv, id, fits(inv, id, n, beam.onWay)); told(); return k; },
    show(on) { if (on && !S.on) return; own.show(on); },
    // what is in the pack for the save: what is on its way in is counted as in
    pack() { const p = inv.slots.map((q) => q && [q.id, q.n]); for (const w of beam.onWay) { const q = p.find((s) => s && s[0] === w.id); if (q) q[1] += w.n; else { const i = p.indexOf(null); if (i >= 0) p[i] = [w.id, w.n]; } } return p.filter(Boolean); },
    size(W, H) { A.W = W; A.H = H; EDGE.tall = H; A.low = lowOf(W, H); /* (on a phone on its side the pack's pages have a shape of their own: labs/holo-ui/low.js) */ A.hudFar = fitHud(hudCam, W, H); own.layout(W < 700 && H > W, A.low); beam.layout(W, 6); C.map?.size(W, H); stand(); own.dirty(); },
    // the keys, before you are walked: on, once you may (after the experiment)
    before(dt, on) {
      C.map?.before(dt);
      S.on = on; const flip = input.tap('KeyI') | input.tap('Tab'), esc = input.tap('Escape'); if (!on) { if (own.open) own.show(false); } else if (own.open && (flip || esc)) own.show(false); else if (flip) own.show(true);
      for (let i = 1; C.numbers && i <= 9; i++) if ((input.tap('Digit' + i) | input.tap('Numpad' + i)) && on) { const id = A.row()[i - 1]; if (id) A.pick(id); }
      C.hits = grip.before(dt);
    },
    push: (move) => slowed(move, C.slow), gait: (run) => gait(run, C.slow, me.speed, me.c.stride.Run),
    // after you are walked and the camera is placed. hour: the island's, or null while its clock is not yet yours; mate: where your partner stands
    update(dt, { hour = null, sign = true, mate = null } = {}) {
      A.t += dt; grip.after(dt, me.speed); if (hour != null) needs.at(hour);
      if (rules.hungry.over === 'partner' && mate) { over.set(mate.x, mate.y + 1.95, mate.z); lintel.set(mate.x, mate.y + 1.8, mate.z); }
      const far = Math.hypot(over.x - me.pos.x, over.z - me.pos.z); hungry.place(camera, A.H, { at: over, lift: 0.12, bob: 0.012 * Math.sin(A.t * 0.9) }); hungry.update(dt, { food: vital.food, on: sign && rules.hungry.over !== 'none' && far < rules.hungry.from && !own.open, at: lintel });
      if (own.open !== wasOpen) { wasOpen = own.open; if (wasOpen) { shownKey = true; keyFor = 0; tell.show(false); if (heavy) own.choose(heaviest()); heavy = false; } play(wasOpen ? 'inventory opens' : 'inventory shuts'); } own.update(dt, camera); veil += ((own.open ? 0 : 1) - veil) * (1 - Math.exp(-dt * 11)); beam.bar.alpha = veil; beam.update(dt, camera); EDGE.top = beam.bar.open > 0.01 ? [beam.bar.w / 2, 70 * beam.bar.open] : null; /* (whoever's name would lie under the bar hangs below it: holo.js keepIn) */ beam.say.u.uAlpha.value *= veil; if (A.touch !== !!input.touch) { A.touch = !!input.touch; own.dirty(); } const j = beam.job; if (j && j.said && j !== said) { said = j; play('beam lands'); if (j.then) fullIn = 1.45; else if (!shownKey) hint(); } if (fullIn > 0 && (fullIn -= dt) <= 0) { play('full'); hint(true); } ground.update(me, beam.busy); if (sayFor > 0 && (sayFor -= dt) <= 0) word.show(false); word.update(dt); { const s = tell.group.scale.x, y = beam.bar.group.position.y - 98, foot = -A.H / 2 + LOW, over = (list, h) => keyFor > 0 && laid(list, [0, h, keyW / 2 * s, 17 * s]), met = over(C.hung, y); if (!tell.open) low = (met || !!during || !!C.named && over([C.named], y)) && A.W >= 700; met1 = low ? !during && over(C.hung, foot) : met; tell.group.position.y = low ? foot : y; }
      if (keyFor > 0) { const on = during ? during() : C.numbers && !C.hush && !C.page; /* (not over a page, a question or the count of blows: it waits till they have gone) */ if (during && !on) keyFor = 0; const shows = on && !met1; if (shows) keyFor -= dt; if (keyFor <= 0) tell.show(false); else if (shows !== tell.want > 0) tell.show(shows); } tell.update(dt); if (calling > 0) calling = own.open ? 0 : calling - dt; corner.update(dt, { on: S.on && !own.open && !C.map?.open, touch: A.touch, call: calling > 0, W: A.W, H: A.H }); cog.update(dt, { on: S.on && !C.open && !C.map?.open, touch: A.touch, W: A.W, H: A.H }); mouse(); C.map?.update(dt);
    },
    // the light on what you hold and on what lies about: part, env as light.js partOf gives them for you
    light(part, o) { shade.set(part, o); const off = !view.bodyShown && !C.seen; if (metal.colorWrite === off) { metal.colorWrite = !off; metal.depthWrite = !off; } },
    // over the world, after it is drawn, and only when there is something of it to see
    draw(renderer) {
      const a = own.root.visible, b = beam.bar.group.visible || beam.say.group.visible || word.group.visible || tell.group.visible || corner.shown || cog.shown || !!C.map?.shown; if (!a && !b) return; const auto = renderer.autoClear; renderer.autoClear = false;
      if (a) { renderer.clearDepth(); renderer.render(front, camera); } if (b) { renderer.clearDepth(); renderer.render(hud, hudCam); } renderer.autoClear = auto;
    },
    // a press at a point of the canvas: true if it was the inventory's (or folded it away)
    pressed(x, y, touch) { if (C.map?.pressed(x, y, touch)) return true; if (!own.open) return false; const h = find(x, y, touch ? 6 : 0); if (h && h.r) { const f = vital.food, d = vital.drink; own.click(h.r); const at = me.c.bones.WristR.getWorldPosition(new THREE.Vector3()); if (vital.food > f) play('eat', at); else if (vital.drink > d) play('drink', at); } else if (!h) own.show(false); return true; },
    // everything drawn once where nobody sees it (behind the loading notice), so that nothing is made ready the first time you look: world(): the
    // page's own picture, drawn
    warm(renderer, world) {
      const scrap = toolMesh('axe', metal), H = hungry.panel; scrap.position.copy(over); tools.add(scrap); own.show(true); for (const p of own.panels) p.open = p.want; own.update(0.016, camera); beam.warm(true); C.word('Saved'); word.open = 1; word.update(0); key = 'I'; tell.dirty = true; tell.show(true); tell.open = 1; tell.update(0); C.map?.warm(true);
      hungry.update(0, { food: 20, on: true, at: lintel }); H.open = 1; hungry.place(camera, A.H, { at: over }); hungry.update(0, { food: 20, on: true, at: lintel }); world(); C.draw(renderer);
      tools.remove(scrap); C.map?.warm(false); beam.warm(false); own.show(false); for (const p of own.panels) { p.open = 0; p.group.visible = false; } own.update(0, camera); sayFor = 0; for (const p of [word, tell, H]) { p.show(false); p.open = 0; p.group.visible = false; } hungry.update(0, { food: 100, on: false, at: lintel });
    },
  };
  // where a point of the canvas meets the inventory: { P, r (a place that answers, or null) }, or null
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hot = null, last = null;
  function find(x, y, pad = 0) { ndc.set(x / A.W * 2 - 1, 1 - y / A.H * 2); ray.setFromCamera(ndc, camera); let on = null; for (const P of own.panels) { const m = P.meet(ray); if (!m) continue; const r = P.at(m.x, m.y, pad); if (r) return { P, r }; if (m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h) on = { P, r: null }; } return on; }
  canvas.addEventListener('pointermove', (e) => { last = e.pointerType === 'touch' ? null : e; }); canvas.addEventListener('pointerleave', () => { last = null; });
  // (each frame, not only as the pointer moves: the sheet moves under a still pointer too)
  function mouse() { if (!own.open && !hot) return; const h = own.open && last && !last.buttons ? find(...spotOf(last, canvas)) : null; if (hot && (!h || h.P !== hot)) hot.setHot(null); hot = h ? h.P : null; if (hot) hot.setHot(h.r ? h.r.id : null); canvas.style.cursor = h && h.r ? 'pointer' : ''; }
  addEventListener('keydown', (e) => { if (e.code === 'Tab' && S.on) e.preventDefault(); });      // (or the browser takes it to go from button to button)
  C.find = find; if (!count(inv, S.hand)) S.hand = null; return C;
}
export const nameOf = (id) => ITEMS[id]?.name;
