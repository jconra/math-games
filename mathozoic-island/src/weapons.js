// THE WEAPONS IN THE HAND (a system: systems.js). The number keys take what you have; the right mouse button held (or the round button held with a thumb) takes aim, over the shoulder or through your own eyes, and the left lets
// go; the left alone, with the spear, is a stab with both hands. How each is held and moves: wield.js. What flies and stays: flight.js, stuck.js. The lines of light: sight.js. The question, once in a while and never with anything
// after you: aimsum.js. What a hit does is the simulation's (isle.hit). A small animal brought down is food: hunted.js. The ballista: ballista.js. Every number: rules_weapons.js. Not on Friendly: there nothing is aimed at anybody but the throwing net (net.js), which hurts nobody.
// For others, at G.of.weapons:   aiming   up and aimed just now      charge   { left, most } shots in the gauss gun, or null      fill()   filled at the power board      stop()   put it away
import * as THREE from 'three';
import { WEAPONS, MACHETE, STAB, GAUSS, AIM, STUCK, TRAIL, LOUD, BALLISTA } from './rules_weapons.js?v=5';
import { makeWield } from './wield.js?v=6';
import { makeSight } from './sight.js?v=11';
import { makeStuck } from './stuck.js?v=3';
import { makeNets } from './net.js?v=5';
import { makeBallista } from './ballista.js?v=14';
import { lead, aimedAt, hidden, fallAt, launch, step } from './flight.js?v=2';
import { ask } from './aimsum.js?v=13';
import './aimpics.js?v=5';
import { dartShape, shortDart } from './dartshape.js?v=1';
import { RECIPES } from './rules_things.js?v=11';
import { dartsFor } from '../../labs/dino/darts.js?v=4';
import { pounds } from '../../labs/dino/feedsum.js?v=4';
import { CAM } from '../../pi-nebula/src/chase.js';
import { VIEW } from './view.js?v=7';
import { ARROWS } from './quality.js?v=20';
import { UNOFFERED } from './batch.js?v=12';
import { toolMesh } from '../../labs/holo-ui/figure.js?v=8';
import { UNIT, spotOf, spotAt } from '../../labs/holo-ui/unit.js?v=1';
import { hisTool, askHis } from '../../labs/holo-ui/histools.js?v=2';
import { many, word } from './say.js?v=11';
import { count, take, toolsIn } from '../../labs/holo-ui/logic.js?v=9';

const DART_OF = RECIPES.find((q) => q.id === 'dart'), good = (id) => (id === 'shortdart' ? 'dart' : id) /* (what lies there -> what it is in the pack) */;
const baseFov = () => (innerWidth < innerHeight ? 80 : 66) /* (main.js fitted) */, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, NONE = { x: 0, y: 0, mag: 0 }, TURN = [CAM.turn, CAM.tilt, VIEW.turn, VIEW.tilt], BESIDE = [VIEW.side[0], VIEW.lift[0]];
const EYES = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.2"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/></svg>', CROSS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export async function make(G) {
  const { scene, camera, canvas, input, me, partner, people, view, walls, carry, gather, sounds, isle, address: Q } = G, had = G.had && typeof G.had === 'object' ? G.had : {}; await askHis();
  let W = null, wieldOf = null, held = false, thumb = null, pending = 0, frees = 0, wantHand, sizes = { W: 1, H: 1 }, zoomed = false, was = null, told = had.told || 0, hinted = had.hinted || 0, cutTold = had.cutTold || 0, dart = null, arrow = null, dtNow = 0.016, charge = had.charge ?? 0, flash = null, last = { hand: undefined }, stuckAt = 0;
  const T = { animal: null, d: null, right: null, calm: 0, since: 99, seen: new Set(had.asked || []), dosed: new Set(), word: '', wordFor: 0, aim: new THREE.Vector3(), dir: new THREE.Vector3(), yaw: 0, pitch: 0, fresh: true, wide: 0 }, V = new THREE.Vector3(), V2 = new THREE.Vector3(), SIGHT = Q.get('sight') || AIM.sight, sight = makeSight({ way: SIGHT }), H = () => sizes.H;
  const stuff = toolMesh('arrow'), shape = (id) => (id === 'bolt' ? bolted() : DARTS[id] ? (dartG[id] ||= DARTS[id]()) : hisTool(id)), dartG = {}, DARTS = { dart: () => dartShape(hisTool('arrow')), shortdart: shortDart }; let boltG = null; const bolted = () => { if (!boltG) { const k = 1.75 / 0.776; boltG = hisTool('arrow').clone(); boltG.scale(k * 0.8, k, k * 0.8); } return boltG; };
  const mesh = Object.assign((id) => { const m = id === 'bolt' || DARTS[id] ? new THREE.Mesh(shape(id), stuff.material) : toolMesh(id); m.frustumCulled = true; return m; }, { shape });
  // (how far a building's own walls let something by: the lab's, near it)
  const L = G.lab, P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), room = (p, way, l) => { if (Math.hypot(p[0] - L.x, p[2] - L.z) > L.r + 3 + l) return l; return walls.reach ? walls.reach(P1.set(...p), P2.set(...way), l) : l; };
  const K = makeStuck({ scene, isle, mesh, reach: room, had: had.stuck, most: STUCK.most[ARROWS.step], saved: () => G.saved() }); let fine = -1;
  // (the throwing net, held and thrown as the spear is: allowed on every setting, for it hurts nobody)
  const nets = makeNets(G, had.nets, { K }), netted = () => !!weapon()?.net; nets.back = () => { if (!carry.hand) { T.back = 1.4; T.backOf = 'net'; T.wait = 15; } };
  const setting = () => G.scare() || 'adventure' /* (an old save, from before there was a choice: as danger.js takes it) */, weapon = () => WEAPONS[carry.hand] || null, blade = () => carry.hand === 'machete' /* (it cuts bushes on Friendly too, and never an animal there) */, mount = () => G.of.tame?.mount?.on, hurt = () => G.of.danger?.busy, inside = () => G.indoors(me.pos);
  // (why you cannot aim just now, in a word for whoever looks for it in the console, `why()`; '' when you can)
  const whyNot = () => (!weapon() && !blade() ? 'nothing in hand' : setting() === 'friendly' && !netted() && !blade() ? 'friendly' : !carry.S.on || carry.open ? 'the pack' : inside() ? 'indoors' : mount() ? 'riding' : hurt() ? 'hurt' : gather.job || gather.bend?.on || carry.grip.busy ? 'at work' : gather.more.some((m) => m !== more && m.busy) ? 'busy with ' + gather.more.findIndex((m) => m !== more && m.busy) : G.craft?.up ? 'making' : ''), mayAim = () => !whyNot();
  const mine = () => gather.ask.isOpen && T.asking, others = () => gather.ask.isOpen && !T.asking;
  function wield() {
    if (wieldOf === me.c && W) return W; W = makeWield(carry.grip, { on: said }); wieldOf = me.c; arrow = mesh('arrow'); arrow.visible = false; arrow.frustumCulled = false; carry.tools.add(arrow); W.arrow = arrow; dart = mesh('dart'); dart.visible = false; dart.frustumCulled = false; dart.castShadow = true; carry.tools.add(dart); return W;
  }

  // (Friendly has no fighting at all: no weapon is offered; the spear is for fish)
  let offered = null; function offer() { const s = setting() !== 'friendly'; if (s === offered) return; offered = s; for (const [id, w] of Object.entries(WEAPONS)) if (!w.thrown) for (const q of [id, w.ammo, w.darts && 'dart']) if (q) UNOFFERED[s ? 'delete' : 'add'](q); const K2 = G.of.stations?.kinds?.get('ballista'); if (K2) K2.placed = s; }
  offer();

  // ---- what you have ----
  const row = () => toolsIn(carry.inv).filter(Boolean);
  // (thrown: out of the pack and the hand, on the very frame the arm is down)
  function away() { const id = T.threw; T.threw = false; if (W) W.gone = id; spend(id); if (!count(carry.inv, id)) carry.hold(null); }
  // (sleeping darts go in the bow and the rifle instead of their own ammunition: the weapon's own key again, or a press on it in the row, puts them in; again, and it is put away, as every tool is, and has its own in it the next
  // time. While you aim it only changes over: nothing is put away under your eyes. It is remembered, and never changes by itself while in your hand: an arrow let go for a dart would hurt)
  const D = new Set((had.darts || []).filter((id) => WEAPONS[id]?.darts)), darted = () => !!weapon()?.darts && D.has(carry.hand), ammoOf = (w) => (w && w === weapon() && darted() ? 'dart' : w?.ammo);
  function swap(id) { const w = WEAPONS[id], up = W && W.k > 0; if (!w?.darts) return false; const own = count(carry.inv, w.ammo) > 0; if (!D.has(id) && count(carry.inv, 'dart') > 0) D.add(id); else if (D.has(id) && up && own) D.delete(id); else { if (own) D.delete(id); return false; } T.right = null; T.wordFor = 0; if (T.asking) { drop(); over(); } sounds.play('to hand', { at: hand() }); G.saved(); return true; }
  // (taken in the hand with nothing of the one kind left and some of the other: that one is in it)
  function load(id) { const w = WEAPONS[id]; if (!w?.darts) return; const own = count(carry.inv, w.ammo), n = count(carry.inv, 'dart'); if (D.has(id) && !n && own) D.delete(id); else if (!D.has(id) && !own && n) D.add(id); }
  // (which is in it, for the row: { bow: { id: 'dart', n: 3 } })
  const inIt = () => Object.fromEntries(Object.entries(WEAPONS).filter(([, w]) => w.ammo).map(([id, w]) => { const a = w.darts && D.has(id) ? 'dart' : w.ammo; return [id, { id: a, n: count(carry.inv, a), says: many(a, count(carry.inv, a)) }]; }));
  function pick(id) { if (!id) return; if (id === carry.hand && swap(id)) return; const to = id === carry.hand ? null : id; carry.S.took = to; if (W && W.k > 0) { held = false; thumb = null; wantHand = to; W.way = null; return; } carry.hold(to); if (to) { load(to); /* (before the row is shown: with darts and no arrows it holds darts) */ sounds.play('to hand', { at: me.c.bones.WristR.getWorldPosition(new THREE.Vector3()) }); } G.saved(); }
  function shots() { const w = weapon(); return !w ? 0 : w.ammo ? count(carry.inv, ammoOf(w)) : w.charge ? charge : 1; }
  const countOf = (w) => { if (!w || !(w.ammo || w.charge)) return ''; const n = shots(), s = !w.ammo ? 'shot' : { arrow: 'arrow', dart: 'dart' }[ammoOf(w)] || 'cartridge'; return n + ' ' + s + (n === 1 ? '' : 's'); };
  const spend = (id, n = 1) => { const i = carry.inv.slots.findIndex((q) => q && q.id === id); if (i < 0) return 0; const got = take(carry.inv, i, n); carry.own.dirty(); G.saved(); return got ? got.n : 0; };

  // ---- the mouse, and the thumb's button ----
  const at = (e) => spotOf(e, canvas);
  canvas.addEventListener('mousedown', (e) => { if (ball.job) { if (e.button === 0 && !gather.ask.isOpen) ball.fire(); return; } if (e.button === 0 && blade()) down0 = { t: 0, x: e.clientX, y: e.clientY }; if (e.button === 2 && mayAim() && !others()) { held = true; frees = 0; } if (e.button === 0 && (held || frees > 0) && W && W.k > 0) { if (mine()) { gather.pressed(...at(e), false); return; } pending = 1.6; } });
  let down0 = null; /* (the machete's button, held: after a quarter of a second it swings, and goes on. Moved before that, it is the view that is turned) */ addEventListener('mousemove', (e) => { if (down0 && down0.t < MACHETE.held && Math.hypot(e.clientX - down0.x, e.clientY - down0.y) > 8) down0 = null; }); addEventListener('mouseup', (e) => { if (e.button === 2) held = false; if (e.button === 0) down0 = null; }); addEventListener('blur', () => { held = false; down0 = null; thumb = null; });
  gather.over = (x, y) => sight.over(x, y) >= 0;          // (a press on the row is the row's alone, not the small map's behind it: main.js)
  input.onPick((p) => { const [x, y] = spotAt(p.x, p.y, canvas), i = sight.over(x, y); if (i >= 0) { pick(sight.list[i]); showRow(true); return; } if (blade()) { if (!p.touch && !(performance.now() - gather.signed < 60) /* (the sign was pressed) */ && !gather.job && !carry.open && !gather.ask.isOpen && mayAim()) slash(); return; } if (held || frees > 0 || carry.hand !== 'spear' || gather.near || gather.job || carry.open || gather.ask.isOpen || !mayAim()) return; if (p.touch && !ahead(4.2)) return; stab(); });
  const btn = document.createElement('button'), off = document.createElement('button'); btn.className = off.className = 'mi-eyes'; btn.id = 'aim'; off.id = 'aimoff'; btn.innerHTML = EYES; off.innerHTML = CROSS; btn.setAttribute('aria-label', 'Hold to aim, lift to let go'); off.setAttribute('aria-label', 'Put it away'); btn.hidden = off.hidden = true;
  /* (left of the bag and the eye: above them is the small map) */ btn.style.cssText = 'bottom:calc(50px + env(safe-area-inset-bottom));right:calc(82px + env(safe-area-inset-right));touch-action:none'; off.style.cssText = 'bottom:calc(54px + env(safe-area-inset-bottom));right:calc(160px + env(safe-area-inset-right));width:46px;height:46px;pointer-events:none;opacity:.8'; document.body.append(btn, off);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (ball.job) { ball.fire(); return; } input.touch = true; try { btn.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } thumb = { id: e.pointerId, t: 0, x: e.clientX, y: e.clientY, on: false, far: 0 }; });
  btn.addEventListener('pointermove', (e) => { const q = thumb; if (!q || q.id !== e.pointerId) return; const was = { dx: e.clientX - q.x, dy: e.clientY - q.y }, { dx, dy } = G.own?.turned?.(was) || was /* (as fast, and the way up, as the settings say) */; q.x = e.clientX; q.y = e.clientY; q.far += Math.hypot(was.dx, was.dy); if (view.own) { view.yaw = wrap(view.yaw - dx * VIEW.turn); view.pitch = clamp(view.pitch - dy * VIEW.tilt, VIEW.down, VIEW.up); } else { view.yaw = wrap(view.yaw - dx * CAM.turn); view.chase.pitch = clamp(view.chase.pitch + dy * CAM.tilt, CAM.pitchMin, CAM.pitchMax); } input.lookedAt = performance.now(); });
  const lifted = (e) => {
    const q = thumb; if (!q || q.id !== e.pointerId) return; thumb = null; if (e.type === 'pointercancel') return; const r = off.getBoundingClientRect(), no = !off.hidden && Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < 34;
    if (blade()) { if (!q.on && mayAim()) slash(); return; }
    if (q.on) { if (!no && !mine()) { pending = 1.6; frees = Math.max(frees, 1.7); } else if (!mine()) frees = 0; return; }
    if (carry.hand === 'spear' && ahead(4.2) && mayAim()) { stab(); return; } showRow(true);
  }; btn.addEventListener('pointerup', lifted); btn.addEventListener('pointercancel', lifted);
  const showRow = (tap = false) => { const L2 = row(); if (!L2.length) return; const touch = !!input.touch; let where = null; if (touch) { const b = btn.getBoundingClientRect(); where = spotAt(b.left + b.width / 2 - (carry.A?.W < 700 ? 74 : 0) /* (a phone held upright: beside the small map, not over it) */, b.top, canvas); if (btn.hidden) return; } sight.row(L2, wantHand !== undefined ? wantHand : carry.hand, { up: touch, secs: tap ? 4 : 1.6, at: where, has: inIt() }); };

  // ---- the gauss gun drinks from the base ---- (at the power board with it, while the base has power to spare: a shot at a time, by itself)
  const desk = []; let fills = 0, told2 = false;
  function drinks(dt) {
    if (hurt()) return;          // (you lie on the cot, or are getting up: nothing is written over that. It goes on once you stand)
    const p = G.of.power, most = WEAPONS.gauss.charge; if (!p?.board || !inside() || !count(carry.inv, 'gauss')) { fills = 0; told2 = false; return; } desk.length = 0; p.board.here?.(me.pos, desk); const at2 = desk[0]; if (!at2 || Math.hypot(at2.x - me.pos.x, at2.z - me.pos.z) > GAUSS.near) { fills = 0; told2 = false; return; }
    if (charge >= most) return; if (!((p.left?.() ?? 0) >= GAUSS.needs)) { if (!told2) { told2 = true; carry.tell('No power to spare for the gauss gun'); } return; }
    sounds.keep?.('gauss drinks', 'lab hums', { at: hand(), k: 0.7 }); if ((fills += dt) < GAUSS.each) return; fills = 1e-4; charge++; carry.beam.flash(charge >= most ? 'Gauss gun full' : `Gauss gun ${charge} of ${most}`); if (charge >= most) { sounds.play('ring full'); G.saved(); }
  }

  // ---- a stab ----
  // (whoever stands before you, near: the stab goes to them)
  function ahead(r) { const N = isle.near(me.pos.x, me.pos.z, r + 1, 'animals').animals; let best = null, least = r; for (const a of N) { const d = Math.hypot(a.x - me.pos.x, a.z - me.pos.z) - a.half, off2 = Math.abs(wrap(Math.atan2(a.x - me.pos.x, a.z - me.pos.z) - view.yaw)); if (d < least && off2 < 0.9 && !yours(a.id)) { least = d; best = a; } } return best; }
  function stab() { if (!wield().thrust()) return false; const a = ahead(4.2); T.into = T.down = null; T.stab = a ? Math.atan2(a.x - me.pos.x, a.z - me.pos.z) : view.yaw; T.fresh = true; T.stabUp = 0; return true; }
  // (the machete: across, one hand, at the animal nearest before you, or the way you look: low, where the bushes are. Held down it goes on)
  function slash() { if (!wield().slash()) return false; const a = prey(MACHETE.long + 0.9); T.into = null; T.down = a ? -0.1 : -0.55; T.stab = a ? Math.atan2(a.x - me.pos.x, a.z - me.pos.z) : view.yaw; T.fresh = true; return true; }
  const prey = (r) => (setting() === 'friendly' ? null : ahead(r));
  function across() { sounds.play('spear', { at: hand() }); G.of.clear?.cut(T.stab); const a = prey(MACHETE.long); if (a && Math.abs(wrap(Math.atan2(a.x - me.pos.x, a.z - me.pos.z) - T.stab)) < MACHETE.turn) { sounds.play('arrow lands', { at: hand() }); struck(a, { harm: MACHETE.harm, push: 0.6 }); } }
  // (a stab at one spot, for others: a fish in the water. at: { x, y, z }; on(): told on the frame the point is there. No animal is ever struck by it, so it is there on Friendly too. False: the hands are busy)
  function thrust(at, on = null) { if (carry.hand !== 'spear' || !wield().thrust()) return false; const y0 = me.pos.y + 1.1; T.stab = Math.atan2(at.x - me.pos.x, at.z - me.pos.z); T.into = { on, down: clamp(Math.atan2((at.y ?? me.pos.y) - y0, Math.max(0.6, Math.hypot(at.x - me.pos.x, at.z - me.pos.z))), -0.7, 0.1) }; T.fresh = true; return true; }
  function reached() {
    if (T.into) { const f = T.into; T.into = null; sounds.play('spear', { at: hand() }); f.on?.(); return; }
    sounds.play('spear', { at: hand() }); const F = [Math.sin(T.stab), 0, Math.cos(T.stab)], from = [me.pos.x, me.pos.y + 1.12, me.pos.z], f = { p: from, v: [F[0] * STAB.long, -0.12, F[2] * STAB.long], g: 0, r: STAB.wide * 0.5, far: 0, t: 0 }, N = K.world({ p: from, v: [0, 0, 0] }, 1); N.animals = N.animals.filter((a) => !yours(a.id)); const h = step(f, 1, { ...N, ground: (x, z) => isle.heightAt(x, z) - 0.6 }); if (h && h.what === 'animal') struck(h, { harm: STAB.harm, push: 0.6 });
  }
  const hand = () => me.c.bones.WristR.getWorldPosition(new THREE.Vector3()), yours = (id) => (isle.tame?.list?.() || []).find((q) => q.id === id && (q.tame || q.trust > 0)) || null;
  // (a sleeping dart takes no health: how many are in it, and whether it sleeps, is the island's to say: isle.drowse, minding.js. Plant eaters are won with food: a dart is not let go at one. need: how many one of its weight takes)
  const dose = (a) => { const q = T.dose, now = performance.now(); if (q && q.id === a.id && now - q.t < 250) return q; const g = !a.meat ? null : isle.drowse ? isle.drowse(a.id, 0, { from: { x: me.pos.x, z: me.pos.z } }) : {}; return (T.dose = { id: a.id, t: now, none: !g /* (a plant eater, one in the water or the air) */, need: g?.need || dartsFor(a.kg || 1), has: g?.has || 0, asleep: !!g?.asleep }); };
  function pricked(h) { if (yours(h.id)) return; isle.drowse?.(h.id, 1, { from: { x: me.pos.x, z: me.pos.z } }); T.dose = null; }
  function struck(h, { harm, push = 0, from = me.pos }) { const y = yours(h.id); if (y) return; isle.hit(h.id, { harm, from: { x: from.x, z: from.z }, push }); }

  // ---- let go ---- (the spear's and the gauss gun's sounds begin with the arm and the hum, before it goes: `before` plays them)
  function said(what) {
    if (what === 'nock' || what === 'ready') return; if (what === 'bolt') { sounds.play('rifle bolt', { at: hand() }); return; } if (what === 'reach') { reached(); return; } if (what === 'slash') { across(); return; } if (what !== 'loose') return; const w = weapon(); if (!w) return; const P = T.aim, d = Math.max(4, T.d ?? 40), up = T.right || w.aimed ? fallAt(w.per, d) : 0, m = W.muzzle(new THREE.Vector3());
    if (w.net) { netThrown(w, m); return; }
    const dart = darted(); if (w.ammo) spend(ammoOf(w)); else if (w.charge) { charge = Math.max(0, charge - 1); G.saved(); }
    if (!w.thrown && w.way !== 'gauss') sounds.play(dart ? w.sound + ' dart' : w.sound, { at: m }) /* (a dart goes off softly: 'bow dart'; 'rifle dart', air behind it, no powder) */; if (w.way === 'rifle' || w.way === 'gauss') { if (dart) puff(m.toArray()); else spark(m, w.way === 'gauss'); view.chase.pitch -= 0.03; if (view.own) view.pitch += 0.03; for (const a of isle.near(me.pos.x, me.pos.z, LOUD[dart ? 'dart' : w.way], 'animals').animals) if (!a.meat && !yours(a.id)) isle.scareOff(a.id, { x: me.pos.x, z: me.pos.z }, 'shot', 25); }
    const on = w.per ? lead(T.animal, d, w.per, AIM.ahead) : [0, 0]; K.shoot({ from: m.toArray(), at: [P.x + on[0], P.y + up, P.z + on[1]], per: w.per, d, speed: w.per ? 0 : 420, id: w.thrown ? 'spear' : dart ? w.darts : w.sticks || null, thick: w.thick, fast: !w.sticks && !w.thrown && !dart, not: (a) => !!yours(a.id), on: (h) => { if (w.lands || dart) sounds.play(dart && h.what === 'animal' ? 'dart lands' : w.lands || 'arrow lands', { at: V.fromArray(h.at).clone() }); else if (h.what !== 'water') puff(h.at); if (h.what === 'animal') if (dart) pricked(h); else struck(h, { harm: w.harm, push: w.way === 'gauss' ? 1 : 0 }); } });
    if (w.thrown) T.threw = carry.hand; T.right = null; if (frees > 0) frees = Math.min(frees, w.way === 'bow' ? 0.35 : 1.3); T.shotAt = T.animal?.id ?? null;
  }
  // (the net: at the animal in the sight, a little over its back and to where it will be; or to that place on the ground, no farther than it can be thrown)
  function netThrown(w, m) {
    const a = T.animal, to = T.aim.clone(); if (a) to.y = nets.over(a); let d = Math.hypot(to.x - m.x, to.z - m.z); if (d > w.reach) { to.sub(m).multiplyScalar(w.reach / d).add(m); to.y = Math.max(to.y, isle.heightAt(to.x, to.z) + 0.1); d = w.reach; } d = Math.max(3, d); const on = a ? lead(a, d, w.per, 5) : [0, 0]; nets.throw({ from: m.toArray(), at: [to.x + on[0], to.y + fallAt(w.per, d), to.z + on[1]], d, per: w.per }); T.threw = 'net'; T.right = null; carry.tell(null); if (frees > 0) frees = Math.min(frees, 1.3);
  }
  // (a flash at the muzzle, and a puff of dust where a bullet goes in: each one small sprite)
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = [], sprite = (colour, add) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colour, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); scene.add(s); return s; };
  function spark(m, blue) { const s = sprite(blue ? 0x9fdcff : 0xffd9a0, true); s.position.copy(m); puffs.push({ s, t: 0, long: blue ? 0.14 : 0.07, size: [blue ? 0.3 : 0.34, 0.5], k: 1, up: 0 }); if (!blue) { const q = sprite(0xb9b6b0, false); q.position.copy(m); puffs.push({ s: q, t: 0, long: 1.1, size: [0.12, 0.7], k: 0.28, up: 0.35 }); } }
  function puff(p) { const s = sprite(0x9a8a70, false); s.position.fromArray(p); puffs.push({ s, t: 0, long: 0.8, size: [0.12, 0.75], k: 0.5, up: 0.5 }); }

  // (?sight=C: the way it will fly, as dots of light, to where it comes down)
  let path = null; function drawPath(on) {
    if (sight.way !== 'C') { if (path) path.visible = false; return; } const w = weapon(); if (!path) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3)); path = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color: 0xbfe6ff, size: 7, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); path.frustumCulled = false; scene.add(path); }
    path.visible = !!on && !!w && w.per > 0 && !T.threw; if (!path.visible) return; const m = W.muzzle(V), d = Math.max(4, T.d ?? 40), up = T.right ? fallAt(w.per, d) : 0, F = launch({ from: m.toArray(), at: [T.aim.x, T.aim.y + up, T.aim.z], per: w.per, d }), a = path.geometry.attributes.position; let n = 0; for (let i = 0; i < 26 && n < 26; i++) { const s = (i + 1) / 26 * Math.min(1.25 * d, 70) / Math.hypot(F.v[0], F.v[2]), y = F.p[1] + F.v[1] * s - F.g * s * s / 2, x = F.p[0] + F.v[0] * s, z = F.p[2] + F.v[2] * s; if (y < isle.heightAt(x, z)) break; a.setXYZ(n++, x, y, z); } path.geometry.setDrawRange(0, n); a.needsUpdate = true;
  }

  // ---- the question ---- once in a while, about this very shot, and only when nothing has you in mind
  // (an animal near that means you: a hunter creeping up, one that warns you off its young. The card goes away for it, whatever is in the sight)
  const threat = () => (isle.minds.list?.() || []).some((q) => (q.mind === 'stalking' || q.mind === 'testing' || q.mind === 'warning') && Math.hypot(q.x - me.pos.x, q.z - me.pos.z) < AIM.threat && !yours(q.id)) && !G.of.danger?.safe?.(me.pos);
  const drop = () => { if (T.asking && gather.ask.isOpen) gather.ask.shut(); T.asking = null; };
  const calmOf = (a) => { if (!a || a.speed > 1.8 || yours(a.id)) return false; if (G.of.danger?.safe?.(me.pos)) return true; const m = isle.minds.of(a.id); if (m && !IDLE.test(m.mind)) return false; return !isle.hunters(me.pos.x, me.pos.z, 30).some((q) => q.id !== a.id && !IDLE.test(q.mind)); }, IDLE = /^(watching|leaving|shut in)$/;
  function question(dt) {
    T.since += dt; if (netted()) return; const a = T.animal, w = weapon(); T.calm = a && W.steady && !T.pushed && calmOf(a) && a.id !== T.shotAt ? T.calm + dt : 0; if (hurt()) { T.calm = 0; return; }
    if (!gather.math || T.asking || gather.ask.isOpen || T.calm < AIM.calm || !shots()) return; let q = null;
    // (with darts in: how many this one takes, by its weight; once for each animal, as you first take aim at it awake, and before any other)
    if (darted() && !dose(a).none && !T.dosed.has(a.id)) { const D2 = dose(a); if (D2.need < 2 || D2.asleep || D2.has) T.dosed.add(a.id); else if (T.since >= AIM.dose) { q = ask({ weapon: 'dart', need: D2.need, lb: pounds(a.kg), n: shots(), each: DART_OF.of.berries / DART_OF.gives, name: a.name.toLowerCase() }, { grade: G.grade(), seen: T.seen, kind: Q.get('aimkind') || null }); if (!q) T.dosed.add(a.id); } }
    if (!q) { if (T.since < AIM.every) return; q = ask({ weapon: carry.hand, d: T.d, n: darted() ? 0 : w.ammo || w.charge ? shots() : 0, name: a.name.toLowerCase() }, { grade: G.grade(), seen: T.seen, kind: Q.get('aimkind') || null }); if (!q) { T.since = AIM.every - 20; return; } } else T.asks = a.id;
    T.asking = { id: a.id }; T.since = 0; const S = Math.sin(T.yaw), C = Math.cos(T.yaw), foot = new THREE.Vector3(me.pos.x + S * 2.3, me.pos.y, me.pos.z + C * 2.3);
    gather.ask.open({ at: foot, up: 1.5, wide: 0.5, who: () => (view.own ? null : me.pos), to: { x: me.pos.x + S, z: me.pos.z + C }, q, pick: (i, how) => { sounds.play(how.right ? 'right' : 'wrong'); if (how.right) T.right = a.id; }, left: () => { sounds.play('card shuts'); over(); }, done: () => { T.right = a.id; if (T.asks === a.id) T.dosed.add(a.id); over(); frees = AIM.frees; } }); sounds.play('card opens');
  }
  // (over it, with darts in: how many it takes and has; its weight as long as the number is still to be found)
  function doseWord() { const a = T.animal; if (netted()) return !a ? '' : yours(a.id)?.tame ? '' : T.d > weapon().reach ? 'Too far for a net' : nets.says(a); if (!a || !darted() || T.asking || yours(a.id)) return ''; const q = dose(a); if (q.none) return ''; if (q.asleep) return 'asleep'; if (q.has > 0) return `${Math.min(q.has, q.need)} of ${q.need} ${q.need > 1 ? 'darts' : 'dart'}`; return gather.math && q.need > 1 && !T.dosed.has(a.id) ? pounds(a.kg).toLocaleString('en-US') + ' pounds' : many2(q.need); }
  const many2 = (n) => 'takes ' + n + (n > 1 ? ' darts' : ' dart');
  function over() { T.asking = null; T.asks = null; T.since = 0; if (thumb == null && !held) frees = Math.max(frees, 0.6); }

  // ---- what is aimed at ----
  // (not what stands behind the lab or a hill; looked at four times a second for each)
  const looks = new Map(), seen = (a) => { const now = performance.now(), q = looks.get(a.id); if (q && now - q.t < 250) return q.v; if (looks.size > 60) looks.clear(); const v = !hidden(camera.position.toArray(), a, { ground: isle.heightAt, room }); looks.set(a.id, { t: now, v }); return v; };
  function look() {
    camera.updateMatrixWorld(); const w = weapon(), eye = camera.position, way = V.set(0, 0, -1).applyQuaternion(camera.quaternion), e = eye.toArray(), f = way.toArray(), N = isle.near(me.pos.x, me.pos.z, AIM.look, 'animals').animals; for (const a of N) { const m = Math.hypot(a.x - me.pos.x, a.z - me.pos.z) < 60 && isle.minds.mouth?.(a.id); if (m) a.mouth = m; }
    const got = aimedAt(N, e, f, { cone: AIM.cone, look: AIM.look, drop: (d) => (T.right || w.aimed ? 0 : fallAt(w.per, d)), seen }); let t; const from = me.pos.y + 1.4;
    if (got) { T.animal = got.animal; T.d = Math.hypot(got.mid[0] - me.pos.x, got.mid[1] - from, got.mid[2] - me.pos.z); t = got.d; } else { T.animal = null; T.d = null; t = 70; for (let s = 4; s < 70; s += Math.max(0.5, s * 0.05)) if (e[1] + f[1] * s < isle.heightAt(e[0] + f[0] * s, e[2] + f[2] * s)) { t = s; break; } }
    if (T.right && (!T.animal || T.animal.id !== T.right)) { if ((T.lost = (T.lost || 0) + dtNow) > AIM.lost) T.right = null; } else T.lost = 0;
    const to = V2.copy(eye).addScaledVector(way, t); if (T.fresh) T.aim.copy(to); else T.aim.lerp(to, 1 - Math.exp(-dtNow * 26)); const d = T.d ?? Math.min(60, t), up = T.right || w.aimed ? fallAt(w.per, Math.min(d, w.net ? w.reach : d)) : 0; const dx = T.aim.x - me.pos.x, dz = T.aim.z - me.pos.z, flat = Math.max(1.2, Math.hypot(dx, dz)), yaw = Math.atan2(dx, dz), pitch = Math.atan2(T.aim.y + up - from, flat);
    if (T.fresh) { T.yaw = yaw; T.pitch = pitch; T.fresh = false; } else { const k = 1 - Math.exp(-dtNow * 22); T.yaw = wrap(T.yaw + wrap(yaw - T.yaw) * k); T.pitch += (pitch - T.pitch) * k; }
  }
  // (what it will not be let go at: an animal of your own, or your partner in the way)
  function no() { if (netted() && T.animal && T.d > weapon().reach + 1) return 'Too far for a net'; const own = T.animal && yours(T.animal.id); if (own && (own.tame || !netted())) return `Not at ${own.name}`; /* (a net is let go at one that has begun to trust you: it does it no harm, and one that got away is won on so) */ if (T.animal && darted() && dose(T.animal).none) return 'Darts are for hunters on land'; const a = W.muzzle(V), dir = V2.copy(T.aim).sub(a), l = dir.length(); dir.normalize(); const p = P1.set(partner.pos.x, partner.pos.y + 1.1, partner.pos.z).sub(a), s = p.dot(dir); if (s > 0.2 && s < l + 1.5) { const q = p.addScaledVector(dir, -s); if (Math.hypot(q.x, q.z) < 0.55 && Math.abs(q.y) < 1.2) return 'Your partner is in the way'; } return null; }

  // ---- how you are walked while you aim, and stand ----
  const more = {
    get busy() { return !!W && (W.k > 0 || !!W.act); }, get arms() { return !!W && W.k > 0.02; }, get lifted() { return !!W && W.k > 0.25; }, get aims() { return W ? W.aims : 0; }, here(p, out) { const L2 = K.near(me.pos, STUCK.reach); if (L2.length) { const s = L2.sort((a, b) => a.mesh.position.distanceTo(me.pos) - b.mesh.position.distanceTo(me.pos))[0]; out.push({ kind: 'stuck', id: 'stuck', use: true, by: more, x: s.mesh.position.x, z: s.mesh.position.z, y: isle.heightAt(s.mesh.position.x, s.mesh.position.z), r: 0.2, L: L2, reach: 1.2 }); } },
    sign(t, S) { const P = []; for (const id of ['spear', 'arrow', 'dart']) { const n = t.L.filter((s) => good(s.id) === id).length; if (n) P.push(n > 1 ? many(id, n) : 'the ' + word(id, 1)); } S.text = 'Take ' + (P.length > 2 ? P[0] + ', ' + P.slice(1).join(' and ') : P.join(' and ')); S.at = new THREE.Vector3(t.x, t.y + 0.55, t.z); S.aside = 14; return S; },
    use(t) { const L2 = K.there(t.L) /* (what of the sign's list still lies there: pressed twice it is taken once) */, sp = L2.filter((s) => s.id === 'spear'), got = []; if (!L2.length) return; for (const id of ['arrow', 'dart']) { const n = L2.filter((s) => good(s.id) === id); if (n.length) got.push(...n.slice(0, carry.take(id, n.length, n.map((s) => s.mesh.position.clone())).took)); } if (sp.length && carry.take('spear', 1, [sp[0].mesh.position.clone()]).took) { got.push(sp[0]); T.back = 1.4; T.backOf = 'spear'; } sounds.play('taken', { at: me.pos }); K.take(got); },
    mate: () => null,
    before(dt, out, push) {
      // (at the ballista the body is its own: ballista.js. Let go of it, the arms come down as you walk off)
      dtNow = dt; T.ran = true; T.pushed = push; if (ball.job || lent) return null; if (mine() && (push || threat())) { drop(); over(); } if (W && W.cur === 'ballista' && W.k > 0) { W.way = null; W.walks = true; W.step(dt); T.fresh = true; return null; }
      if (thumb && !thumb.on && (thumb.t += dt) >= AIM.touch && mayAim()) { thumb.on = true; frees = 0; } if (frees > 0) frees -= dt; if (pending > 0) pending -= dt;
      if (down0) down0.t += dt; if (blade() && !W?.act && (down0?.t >= MACHETE.held || thumb?.on) && mayAim() && !others()) slash(); const stabbing = W && (W.act?.id === 'thrust' || W.act?.id === 'slash'), ok = mayAim() && !wantHand, want = ok && (held || thumb?.on || frees > 0 || mine() || (W && W.act)); if (!want && !W) return null; if (!W && !want) return null; wield();
      const w = weapon(); if (!stabbing) W.way = want && w && !(T.threw) ? w.way : null; W.own = !!view.own; if (W.way === 'bow') { const to = darted() ? dart : arrow; W.arrows = count(carry.inv, ammoOf(w)); if (W.arrow !== to) { if (W.nocked > 0) W.arrows = 0; /* (what lies on the string is put back first) */ else { W.arrow.visible = false; W.arrow = to; } } } if (!W.way && !W.act && W.k <= 0) { T.fresh = true; return null; }
      const move = out.move, a = me.pos; if (stabbing || W.cur === 'thrust' || W.cur === 'slash') { T.yaw = T.fresh ? T.stab : wrap(T.yaw + wrap(T.stab - T.yaw) * (1 - Math.exp(-dt * 16))); T.fresh = false; if (T.into) T.down = T.into.down; T.pitch = T.down ?? -0.04; } else if (w && carry.hand) look(); W.look(T.yaw, T.pitch);
      if (pending > 0 && W.k > 0.6 && !shots() && !W.act && !mine() && w) { T.word = darted() ? 'No darts' : w.ammo === 'arrow' ? 'No arrows' : w.ammo ? 'No cartridges' : 'Empty: fill it at the power board'; T.wordFor = 1.8; pending = 0; }
      if (pending > 0 && W.steady && !mine()) { const word = no(); if (word) { T.word = word; T.wordFor = 1.6; pending = 0; } else { pending = 0; W.loose(); if (w.way === 'gauss') sounds.play('gauss', { at: hand() }); if (w.thrown && !w.net) sounds.play('spear', { at: hand() }); /* (a net is heard as it leaves the hand and opens: net.js) */ } }
      // (walked slowly any way, the eyes on it: the legs forward or back, whichever turns the back least)
      let go = move.mag > 0.12 && !stabbing && !(W.act?.id === 'spear') && !mine(), clip = 'Stand_Listen', speed = 1; W.walks = go && W.k > 0.3; let to = T.yaw + ({ bow: -0.62, spear: -0.5, thrust: -0.42, slash: -0.3, rifle: -0.4, gauss: -0.36 }[W.cur] ?? 0) * ease(W.k * 1.3);
      if (go) { const s = Math.sin(out.yaw), c = Math.cos(out.yaw), dx = s * move.y - c * move.x, dz = c * move.y + s * move.x, l = Math.hypot(dx, dz) || 1, v = AIM.walk * Math.min(1, move.mag * 1.2), dir = Math.atan2(dx, dz), off2 = wrap(dir - T.yaw), back = off2 > 0.85 || off2 < -2.2; G.ways.move(a, dx / l * v * dt, dz / l * v * dt) /* (as your feet do: round trunks, along a fence, over a bridge's boards) */; to = back ? dir + Math.PI : dir; clip = 'Walk'; speed = (back ? -1 : 1) * clamp(v / me.c.stride.Walk, 0.5, 1.4); }
      me.heading = wrap(me.heading + wrap(to - me.heading) * (1 - Math.exp(-dt * (go ? 9 : 7)))); W.step(dt); if (T.threw && !W.act && W.k <= 0) away(); return { ...out, move: NONE, run: false, yaw: me.heading, clip, clipSpeed: speed, face: null };
    },
    update() {},
  };
  gather.more.push(more, nets.more); let lent = false;          // (the spear and its hold lent to somebody else for a while: fish.js, who steps it by himself; nothing is aimed at any animal then)

  // ---- the ballista ---- (it stands by itself: stations.js; what it shares with the weapons in the hand)
  const ball = makeBallista(G, { stuck: Object.assign(K, { arrow: hisTool('arrow'), material: stuff.material }), wield, yours, struck, setting, sight, calm: calmOf,
    ask(a, d, done) { const q = ask({ weapon: 'ballista', d, name: a.name.toLowerCase() }, { grade: G.grade() }); if (!q) return null; let right = false; const S = Math.sin(view.yaw), C = Math.cos(view.yaw), foot = new THREE.Vector3(me.pos.x + S * 2.3, me.pos.y, me.pos.z + C * 2.3); gather.ask.open({ at: foot, up: 1.5, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x + S, z: me.pos.z + C }, q, pick: (i, how) => { sounds.play(how.right ? 'right' : 'wrong'); if (how.right) right = true; }, left: () => { sounds.play('card shuts'); done(false); }, done: () => done(right || true) }); sounds.play('card opens'); return { id: a.id }; },
    threat, seen, partnerIn: (from, dir, l) => { const p = P1.set(partner.pos.x, partner.pos.y + 1.1, partner.pos.z).sub(from), s = p.dot(dir); if (s < 0.2 || s > l + 1.5) return false; const q = p.addScaledVector(dir, -s); return Math.hypot(q.x, q.z) < 0.6 && Math.abs(q.y) < 1.2; } });
  gather.more.push(ball.more); G.of.stations?.kind('ballista', ball.kind);

  // (everything put down at once: a blow, a fall, the cot, the view from above. The card goes away with it; the arms come down by themselves: `step`)
  function stop() { held = false; thumb = null; frees = pending = 0; if (T.asking) { drop(); over(); frees = 0; } if (ball.job) ball.stop(); }
  const aside = () => { const was = !!(held || thumb?.on || frees > 0 || T.asking || ball.job); stop(); return was; };

  // what the keys do, in the settings
  const may = () => setting() !== 'friendly' || count(carry.inv, 'net') > 0; G.keys?.add('Right button', 'aim', { when: may }); G.keys?.add('Left button', 'let go', { when: may }); G.keys?.add('Round mark, held', 'aim, lift: let go', { thumb: true, when: may });
  const sys = {
    ball, nets, get busy() { return more.busy || !!ball.job; }, get brief() { return more.busy && (W.cur === 'thrust' || W.cur === 'slash') && !ball.job; } /* (only a stab: nothing need make room for it) */, get aiming() { return !!W && W.k > 0.5 && !!W.way; }, get charge() { return count(carry.inv, 'gauss') ? { left: charge, most: WEAPONS.gauss.charge } : null; }, fill(n = WEAPONS.gauss.charge) { charge = Math.min(WEAPONS.gauss.charge, charge + n); G.saved(); return charge; }, stop, aside, K, T, sight, get W() { return W; }, row, get darts() { return darted(); }, dose, stab, slash, thrust, lend(f) { lent = !!f; const w = wield(); w.on = f || said; w.way = null; return w; },
    set(o) { K.set(o); }, why: whyNot,
    // the number keys: the best of each kind of tool you have, and the row of them for a moment
    keys() { if (ball.job && !gather.ask.isOpen && (input.tap('KeyE') | input.tap('Enter') | input.tap('Escape'))) { ball.stop(); return; } if (gather.ask.isOpen || carry.numbers === false || carry.open || !carry.S.on || G.craft?.up) return; const L2 = row(); for (let i = 1; i <= 9; i++) if (input.tap('Digit' + i) | input.tap('Numpad' + i)) { pick(L2[i - 1]); showRow(); } },
    step(dt) {
      offer(); if (!T.ran && W && (W.k > 0 || W.act)) { W.way = null; W.step(dt); T.fresh = true; } T.ran = false;          // (somebody else has your body: knocked down, riding. The weapon comes down all the same)
      const el = canvas, r = el.clientWidth || innerWidth; sizes = { W: r / UNIT.k, H: (el.clientHeight || innerHeight) / UNIT.k }; if (T.threw && W && !W.act && W.k <= 0) away();
      if (wantHand !== undefined && (!W || W.k <= 0)) { const to = wantHand; wantHand = undefined; carry.hold(to); if (to) { load(to); sounds.play('to hand', { at: hand() }); } G.saved(); showRow(); }
      if (T.back > 0 && (T.back -= dt) <= 0 && !carry.hand) { if (count(carry.inv, T.backOf || 'spear')) carry.hold(T.backOf || 'spear'); else if (T.backOf === 'net' && T.wait-- > 0) T.back = 0.2; /* (still on its way up the beam) */ }
      // (a weapon you took in your hand yourself, the first times: how it is aimed, said once under the bar, and never over a line that is still up. Given back to your hand after something else it says nothing)
      if (carry.hand !== last.hand) { last.hand = carry.hand; T.right = null; T.quiet = 0; load(carry.hand); T.how = !!carry.hand && carry.S.took === carry.hand; carry.S.took = null; }
      if (T.how && !carry.telling && !carry.open) { T.how = false; if (blade() && cutTold < MACHETE.tells) { cutTold++; carry.tell(input.touch ? 'Tap the round mark to cut the bushes' : 'Left button: cut the bushes'); } if (WEAPONS[carry.hand] && told < AIM.tells && (setting() !== 'friendly' || netted())) { told++; T.quiet = 7; carry.tell(input.touch ? 'Hold the round mark to aim, lift to let go' : 'Hold the right button to aim, the left lets go'); } }
      // (the first times you hold one of them with darts in your pack: how they go in)
      if (T.quiet > 0) T.quiet -= dt; else if (hinted < AIM.tells && !carry.telling && setting() !== 'friendly' && weapon()?.darts && !darted() && count(carry.inv, 'dart') && T.hint !== carry.hand && !carry.open) { T.hint = carry.hand; hinted++; const k = row().indexOf(carry.hand) + 1; carry.tell(input.touch ? `Tap the ${weapon().name.toLowerCase()} again in the row for the sleeping darts` : `Press ${k} again for the sleeping darts`); } else if (T.hint && T.hint !== carry.hand) T.hint = null;
      const show = !!input.touch && (mayAim() || !!ball.job) && document.visibilityState !== 'hidden'; if (btn.hidden === show && !(thumb && !show)) btn.hidden = !show; const cross = !!thumb?.on; if (off.hidden === cross) off.hidden = !cross;
      const up = !!W && W.k > 0 && W.cur !== 'thrust' && W.cur !== 'slash', w = weapon(), k = up ? ease(W.k) : 0; if (T.wordFor > 0) T.wordFor -= dt; if (up && w && W.way) question(dt); else if (T.asking && !gather.ask.isOpen) T.asking = null;
      if (!ball.step(dt)) sight.aim({ on: up && !!W.way && W.k > 0.35 && w && !T.threw && !T.asking /* (the card stands where it would: on a phone right under it) */, ready: !!W?.steady && shots() > 0, far: T.d, per: w?.aimed ? 0 : w?.per || 0, right: !!T.right && T.animal?.id === T.right, word: T.wordFor > 0 ? T.word : up && W.way ? doseWord() : '', left: countOf(w) });
      // (nearer, and past the shoulder, and a little closer on it; the hand steadier for it)
      if (k > 0 && w && !ball.job) { zoomed = true; const z = 1 + (w.zoom - 1) * k; camera.fov = baseFov() * z; camera.updateProjectionMatrix(); view.far = 1 + (AIM.far - 1) * k; CAM.turn = TURN[0] * z; CAM.tilt = TURN[1] * z; VIEW.turn = TURN[2] * z; VIEW.tilt = TURN[3] * z; } else if (zoomed) { zoomed = false; camera.fov = baseFov(); camera.updateProjectionMatrix(); view.far = 1; [CAM.turn, CAM.tilt, VIEW.turn, VIEW.tilt] = TURN; }
      // (behind the ballista: further to the side of you and higher, so that you do not stand before what it is aimed at)
      { const to = ball.job?.state === 'man' ? 1 : 0; if (T.wide !== to) { T.wide = to > T.wide ? Math.min(1, T.wide + dt / 0.9) : Math.max(0, T.wide - dt / 0.9); const e = ease(T.wide); VIEW.side[0] = BESIDE[0] + BALLISTA.view[0] * e; VIEW.lift[0] = BESIDE[1] + BALLISTA.view[1] * e; } view.aside = Math.max(ball.job ? 0 : k, ease(T.wide || 0)); }
      // (the gauss gun hums and glows before it lets go)
      if (W && W.lit > 0.01) { flash ||= sprite(0x7fd0ff, true); flash.visible = true; W.muzzle(flash.position); flash.scale.setScalar(0.06 + 0.2 * W.lit); flash.material.opacity = W.lit * 0.9; } else if (flash) flash.visible = false;
      for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.t += dt; const u = q.t / q.long; if (u >= 1) { scene.remove(q.s); q.s.material.dispose(); puffs.splice(i, 1); continue; } q.s.scale.setScalar(q.size[0] + (q.size[1] - q.size[0]) * Math.sqrt(u)); q.s.position.y += q.up * dt * (1 - u); q.s.material.opacity = q.k * (1 - u) * (1 - u); }
      if (fine !== ARROWS.step) { fine = ARROWS.step; K.set({ most: STUCK.most[fine], trail: TRAIL[fine] }); } drinks(dt); nets.step(dt); drawPath(up && !!W?.way && W.steady); K.update(dt, camera); sight.update(dt, camera, sizes.W, sizes.H); void people; void was; void stuckAt;
    },
    draw(r) { sight.draw(r, camera); },
    plain: () => ({ told, charge, nets: nets.plain(T.threw === 'net'), stuck: K.plain(T.threw === 'spear') /* (a spear just thrown is still counted in the pack till the arm is down) */, asked: [...T.seen], darts: [...D], hinted, cutTold }),
  };
  return sys;
}
