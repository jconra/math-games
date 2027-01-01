// THE DINOSAUR ARMOUR (Mathozoic Island): old bones picked up at the old skeletons (oldbones.js), four pieces made of them at the workbench (rules_things.js), and worn. "Wear" on a piece in the pack puts it on
// there and then, on you out in the world, on the figure of light beside the pack, and on your own arms as you look at them; "Take off" takes it off.
//   What you wear stays in the pack, in its slot, as the axe in your hand does: so it weighs what it weighs, it can never be lost, and what is put down or into a crate is taken off by that.
// YOUR PARTNER'S, DECIDED 2026-12-28 ("yes: you make a second set and give it to them"): made at the workbench like the first, of the same bones. Beside them the sign is "Give the armor" while you carry a piece you
// don't wear and they have none of: all such pieces at one press, and they put them on. They say so on the sheet you ask them by: "Armor back" (orders.js has both). What they wear is theirs, not in your pack: it is
// kept in the save by itself, stays on them whatever happens to either of you, and comes back only as far as your pack has room.
//   G.of.armour:  on (a Set of the pack's ids)      wear(id) on, or off again      stepped({ at }) a foot has landed      takes(who) what is left of a blow, 0 to 1 (danger.js)      D  how it sits on you (armourfit.js), once there is something to wear
//                 theirs (a Set of ids)      gives() what they would be given now      give()      back() -> how many came back      room() whether one would      mate  how it sits on them
// Nothing of it is asked for till there is a piece in the pack.
import * as THREE from 'three';
import { count } from '../../labs/holo-ui/logic.js?v=9';
import { wireOf } from '../../labs/holo-ui/figure.js?v=8';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { ITEMS } from './goods.js?v=11';
import { ARMOUR, leftOf } from './rules_armour.js?v=1';
import { loadArmour, dressing } from './armourfit.js?v=4';
import { makeOldBones } from './oldbones.js?v=4';
import { takeOut } from './stores.js?v=10';

const PIECES = ARMOUR.pieces, IDS = Object.keys(PIECES), STAND = 'Stand_Listen', MS = 4, GOES = 0.75;          // (GOES: seconds the light of a piece is on its way to your partner)

export async function make(G) {
  const { carry, me, people, sounds, gather, renderer, camera, scene } = G, inv = carry.inv, A = carry.A, on = new Set((Array.isArray(G.had?.on) ? G.had.on : []).filter((id) => PIECES[id])), bones = makeOldBones(G, G.had?.bones), partner = G.partner, theirs = new Set((Array.isArray(G.had?.mate) ? G.had.mate : []).filter((id) => PIECES[id]));
  let models = null, asked = 0, job = null, said = null, figure = null, drawn = '', bare = null, soon = 0; const You = { P: me, on, D: null, worn: '' }, They = { P: partner, on: theirs, D: null, worn: '' };
  const key = (b = You) => IDS.filter((id) => b.on.has(id)).map((id) => PIECES[id].piece).join();
  // (the card: what it is good for; where nothing ever strikes you, on Friendly, nothing is said of blows)
  function cards() { const f = G.scare() === 'friendly'; if (said === f) return; said = f; for (const id of IDS) ITEMS[id].does = f ? PIECES[id].plain : PIECES[id].says; }
  function wear(id) { if (!PIECES[id] || !count(inv, id)) return; const off = on.has(id); if (off) on.delete(id); else on.add(id); sounds.play(off ? 'armour off' : 'armour on', { at: me.pos }); G.saved(); }
  // (a foot has landed, main.js: running, what is worn clatters on each step, more the more there is of it; walking it is quiet. o.at: whose foot)
  const stepped = (o) => { for (const b of [You, They]) if (b.on.size && o.at === b.P.pos && b.P.speed > 3) sounds.play('armour steps', { at: b.P.pos, k: (b === You ? 0.4 : 0.25) + 0.15 * b.on.size }); };
  // GIVEN: written down as theirs at the press; the light of it goes over to them (stations.js fly) and is on them as it comes there
  const chestOf = (P) => new THREE.Vector3(P.pos.x, P.pos.y + 1.2, P.pos.z), gives = () => IDS.filter((id) => !theirs.has(id) && count(inv, id) > (on.has(id) ? 1 : 0));
  function give() {
    const L = gives(); if (!L.length) return false; for (const id of L) { takeOut(inv, id, 1); theirs.add(id); } A.changed(); if (G.of?.stations?.fly) { soon = GOES; G.of.stations.fly(L.map((id) => ({ id, n: 1, from: null })), () => chestOf(partner)); }
    sounds.play('armour on', { at: partner.pos }); sounds.say?.('thanks', { at: () => people.headOf(partner, new THREE.Vector3()) }); G.saved(); return true;
  }
  const room = () => IDS.some((id) => theirs.has(id) && carry.fits(id, 1) > 0);
  function back() { let n = 0; for (const id of IDS) if (theirs.has(id) && carry.give(id, 1) > 0) { theirs.delete(id); n++; } if (n) { A.changed(); sounds.play('armour off', { at: partner.pos }); G.saved(); } return n; }
  // THE PACK'S PAGE (inventory.js): its button, and what the person beside it is said to wear
  A.worn = on; A.wear = (id) => { wear(id); A.changed(); }; const clothes = A.wearing; A.wearing = () => (!on.size ? clothes?.() : on.size === 1 ? ITEMS[[...on][0]].name : 'Bone armor'); const plainOne = A.people.figure; A.people.figure = () => (on.size && figure) || plainOne();
  // (its own light, the lab's indoors, as the clothes have it: light.js)
  const envNow = (c) => { for (const [m, b] of c.shade?.mats || []) if (b > 0 && 'envMapIntensity' in m) return m.envMapIntensity / b; return 1; };
  const light = (c) => (m) => { if (c.shade) { G.building.lit?.(m, c.labLight); const b = m.envMapIntensity ?? 1; c.shade.mats.set(m, b); m.envMapIntensity = b * envNow(c); } };
  // PUT ON, a little a frame, so that no picture waits for it: the pieces' models (once), the clothes drawn in under them, the lines of the figure; then all of it in one picture
  function* dress(b, want) {
    const list = want ? want.split(',') : [], c = b.P.c; if (b.D && b.D.c !== c) b.D = null;          // (another body, picked while the slides were up)
    if (list.length || b.D) { b.D ||= dressing(c, models, { light: light(c) }); yield* b.D.readying(list); b.D.wear(list); const arms = b === You && gather.arms; unseen(b); if (arms?.again) b.D.sleeves(() => arms.again()); yield; } b.worn = want;
  }
  // (as they are drawn: not at all while the view is in them)
  const unseen = (b) => { const seen = !b.P.c.isGhost; for (const m of Object.values(b.D.mats)) if (m.colorWrite !== seen) m.colorWrite = m.depthWrite = seen; };
  function* lines(want) {
    const list = want ? want.split(',') : []; if (!list.length) { drawn = want; return; } while (!bare) { if (bare === null) { bare = undefined; makeCrew(people.lib, people.recipe, { far: true }).then((c) => { c.play(STAND, { fade: 0 }); c.update(0.4); bare = { c, D: dressing(c, models) }; }).catch((e) => { console.error(e); bare = false; }); } if (bare === false) { drawn = want; return; } yield; }
    const c = bare.c; yield* bare.D.readying(list); bare.D.wear(list); c.play(STAND, { fade: 0 }); c.update(0); bare.D.step(0, true); c.setFar(true); c.root.updateMatrixWorld(true); yield; const inv4 = c.root.matrixWorld.clone().invert(), pos = [], v = new THREE.Vector3(), all = []; c.root.traverse((o) => { if (o.isMesh && o.visible) all.push(o); });
    for (const o of all) { const g = o.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position.count, m = inv4.clone().multiply(o.matrixWorld), start = g.drawRange.start, end = Math.min(n, start + g.drawRange.count), at = g.attributes.position, P = new Float32Array(at.count * 3), used = new Uint8Array(at.count); for (let i = start; i < end; i++) { const k = ix ? ix.getX(i) : i; if (!used[k]) { used[k] = 1; v.fromBufferAttribute(at, k); if (o.isSkinnedMesh) o.applyBoneTransform(k, v); v.applyMatrix4(m).toArray(P, k * 3); } pos.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); if (i % 1500 === 1499) yield; } yield; }
    c.setFar(false); const was = figure; figure = wireOf(pos); if (was) { was.removeFromParent(); was.userData.first.geometry.dispose(); } drawn = want;
  }
  function step(dt) {
    bones.step(dt); cards(); for (const id of on) if (!count(inv, id)) on.delete(id);
    const any = on.size > 0 || theirs.size > 0 || IDS.some((id) => count(inv, id)); if (any && !models && (asked -= dt) <= 0) { asked = 60; loadArmour().then((m) => { models = m; for (const q of Object.values(m.mat)) if (q.map) renderer.initTexture(q.map); }).catch((e) => { console.error(e); asked = 20; }); }          // (tried again in a while)
    // (you first, then your partner, then the figure of light, if it is wanted at all)
    if (soon > 0) soon -= dt; if (models) { const mine = key(You), his = key(They), other = They.worn !== his || (They.D && They.D.c !== partner.c && his !== ''); if (!job && mine !== You.worn) job = dress(You, mine); else if (!job && other && soon <= 0) job = dress(They, his); else if (!job && mine !== drawn && (carry.own.open || !mine)) job = lines(mine); if (job) { const t0 = performance.now(); let q; do q = job.next(); while (!q.done && q.value !== 'wait' && bare !== undefined && performance.now() - t0 < MS); if (q.done) job = null; } }
    for (const b of [You, They]) if (b.D?.on.size) { b.D.step(dt); unseen(b); }
  }
  cards();
  return { on, wear, stepped, step, bones, theirs, gives, give, back, room, takes: (who = 0) => leftOf(who === 1 ? theirs : on), get D() { return You.D; }, get mate() { return They.D; }, get ready() { return You.worn === key(You) && They.worn === key(They) && !job; }, plain: () => ({ on: [...on], bones: bones.plain(), ...(theirs.size ? { mate: [...theirs] } : {}) }) };
}
