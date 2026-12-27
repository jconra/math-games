// THE DINOSAUR ARMOUR (Mathozoic Island): old bones picked up at the old skeletons (oldbones.js), four pieces made of them at the workbench (rules_things.js), and worn. "Wear" on a piece in the pack puts it on
// there and then, on you out in the world, on the figure of light beside the pack, and on your own arms as you look at them; "Take off" takes it off.
//   What you wear stays in the pack, in its slot, as the axe in your hand does: so it weighs what it weighs, it can never be lost, and what is put down or into a crate is taken off by that.
//   G.of.armour:  on (a Set of the pack's ids)      wear(id) on, or off again      stepped({ at }) a foot has landed      takes(who) what is left of a blow, 0 to 1 (danger.js)      D  how it sits on you (armourfit.js), once there is something to wear
// Nothing of it is asked for till there is a piece in the pack.
import * as THREE from 'three';
import { count } from '../../labs/holo-ui/logic.js?v=9';
import { wireOf } from '../../labs/holo-ui/figure.js?v=5';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { ITEMS } from './goods.js?v=7';
import { ARMOUR, leftOf } from './rules_armour.js?v=1';
import { loadArmour, dressing } from './armourfit.js?v=2';
import { makeOldBones } from './oldbones.js?v=2';

const PIECES = ARMOUR.pieces, IDS = Object.keys(PIECES), STAND = 'Stand_Listen', MS = 4;

export async function make(G) {
  const { carry, me, people, sounds, gather, renderer, camera, scene } = G, inv = carry.inv, A = carry.A, on = new Set((Array.isArray(G.had?.on) ? G.had.on : []).filter((id) => PIECES[id])), bones = makeOldBones(G, G.had?.bones);
  let D = null, models = null, asked = 0, job = null, said = null, worn = '', figure = null, drawn = '', bare = null;
  const names = () => IDS.filter((id) => on.has(id)).map((id) => PIECES[id].piece), key = () => names().join();
  // (the card: what it is good for; where nothing ever strikes you, on Friendly, nothing is said of blows)
  function cards() { const f = G.scare() === 'friendly'; if (said === f) return; said = f; for (const id of IDS) ITEMS[id].does = f ? PIECES[id].plain : PIECES[id].says; }
  function wear(id) { if (!PIECES[id] || !count(inv, id)) return; const off = on.has(id); if (off) on.delete(id); else on.add(id); sounds.play(off ? 'armour off' : 'armour on', { at: me.pos }); G.saved(); }
  // (a foot has landed, main.js: running, what you wear clatters on each step, more the more there is of it; walking it is quiet. o.at: whose foot)
  const stepped = (o) => { if (on.size && o.at === me.pos && me.speed > 3) sounds.play('armour steps', { at: me.pos, k: 0.4 + 0.15 * on.size }); };
  // THE PACK'S PAGE (inventory.js): its button, and what the person beside it is said to wear
  A.worn = on; A.wear = (id) => { wear(id); A.changed(); }; const clothes = A.wearing; A.wearing = () => (!on.size ? clothes?.() : on.size === 1 ? ITEMS[[...on][0]].name : 'Bone armor'); const plainOne = A.people.figure; A.people.figure = () => (on.size && figure) || plainOne();
  // (its own light, the lab's indoors, as the clothes have it: light.js)
  const envNow = () => { for (const [m, b] of me.c.shade?.mats || []) if (b > 0 && 'envMapIntensity' in m) return m.envMapIntensity / b; return 1; };
  const light = (m) => { const c = me.c; if (c.shade) { G.building.lit?.(m, c.labLight); const b = m.envMapIntensity ?? 1; c.shade.mats.set(m, b); m.envMapIntensity = b * envNow(); } };
  // PUT ON, a little a frame, so that no picture waits for it: the pieces' models (once), the clothes drawn in under them, the lines of the figure; then all of it in one picture
  function* dress(want) {
    const list = want ? want.split(',') : []; if (list.length || D) { D ||= dressing(me.c, models, { light }); yield* D.readying(list); D.wear(list); const arms = gather.arms; for (const m of Object.values(D.mats)) m.colorWrite = m.depthWrite = !me.c.isGhost; if (arms?.again) D.sleeves(() => arms.again()); yield; } worn = want;
  }
  function* lines(want) {
    const list = want ? want.split(',') : []; if (!list.length) { drawn = want; return; } while (!bare) { if (bare === null) { bare = undefined; makeCrew(people.lib, people.recipe, { far: true }).then((c) => { c.play(STAND, { fade: 0 }); c.update(0.4); bare = { c, D: dressing(c, models) }; }).catch((e) => { console.error(e); bare = false; }); } if (bare === false) { drawn = want; return; } yield; }
    const c = bare.c; yield* bare.D.readying(list); bare.D.wear(list); c.play(STAND, { fade: 0 }); c.update(0); bare.D.step(0, true); c.setFar(true); c.root.updateMatrixWorld(true); yield; const inv4 = c.root.matrixWorld.clone().invert(), pos = [], v = new THREE.Vector3(), all = []; c.root.traverse((o) => { if (o.isMesh && o.visible) all.push(o); });
    for (const o of all) { const g = o.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position.count, m = inv4.clone().multiply(o.matrixWorld), start = g.drawRange.start, end = Math.min(n, start + g.drawRange.count), at = g.attributes.position, P = new Float32Array(at.count * 3), used = new Uint8Array(at.count); for (let i = start; i < end; i++) { const k = ix ? ix.getX(i) : i; if (!used[k]) { used[k] = 1; v.fromBufferAttribute(at, k); if (o.isSkinnedMesh) o.applyBoneTransform(k, v); v.applyMatrix4(m).toArray(P, k * 3); } pos.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); if (i % 1500 === 1499) yield; } yield; }
    c.setFar(false); const was = figure; figure = wireOf(pos); if (was) { was.removeFromParent(); was.userData.first.geometry.dispose(); } drawn = want;
  }
  function step(dt) {
    bones.step(dt); cards(); for (const id of on) if (!count(inv, id)) on.delete(id);
    const any = on.size > 0 || IDS.some((id) => count(inv, id)); if (any && !models && (asked -= dt) <= 0) { asked = 60; loadArmour().then((m) => { models = m; for (const q of Object.values(m.mat)) if (q.map) renderer.initTexture(q.map); }).catch((e) => { console.error(e); asked = 20; }); }          // (tried again in a while)
    // (you first, then the figure of light, if it is wanted at all)
    if (models) { const want = key(); if (!job && want !== worn) job = dress(want); else if (!job && want !== drawn && (carry.own.open || !want)) job = lines(want); if (job) { const t0 = performance.now(); let q; do q = job.next(); while (!q.done && q.value !== 'wait' && bare !== undefined && performance.now() - t0 < MS); if (q.done) job = null; } }
    if (D?.on.size) { D.step(dt); for (const m of Object.values(D.mats)) if (m.colorWrite === !!me.c.isGhost) m.colorWrite = m.depthWrite = !me.c.isGhost; }
  }
  cards();
  return { on, wear, stepped, step, bones, takes: (who = 0) => (who === 0 ? leftOf(on) : 1), get D() { return D; }, get ready() { return worn === key() && !job; }, plain: () => ({ on: [...on], bones: bones.plain() }) };
}
