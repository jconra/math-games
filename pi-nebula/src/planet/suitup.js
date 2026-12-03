// THE WARDROBE OUT ON A RESCUE'S WORLD (SUITS 1; its rules: src/suits.js): each person of the crew kit who may go out
// (the crew member on foot, her paramedic, the rescued) has two bodies, their own clothes and the space suit, the one not
// worn kept aside, ready; each frame, where they stand says which they wear (src/suits.js dressNow), and the swap is made
// at once: the body worn handed over as it is (where it stands and faces, its clip and how far through it, its eyes),
// the other put away. Only on a world with no air: with air nobody is ever given a suit.
// A body not ready yet when it is wanted (its making takes a moment: it is begun as soon as the person may go out, so it
// never should be) is put on as soon as it is, counted (stats.late). MADE AHEAD, unseen (W.prepare: while the jump's
// colours are round the ship, as the sleepers are): making a body holds a phone's page up to half a second, so none is
// made while she plays if it can be helped (the sleepers' own clothes, her suit, her paramedic's).
//
//   const W = makeWardrobe({ lib, medic, air, makeCrew })   medic: src/planet/medicdown.js (its airlock and rooms; or
//                     given later, W.medic = medic, before the first update)
//   W.prepare(recipe, { far, suited })   a body made ahead: that recipe (suited: in the space suit), for whoever is added
//                     later wanting it (the same recipe): a promise of it
//   W.add(id, { recipe, c, worn, far, pos, wear, active })   a person: their own recipe (their clothes), the body they
//                     have now (c, wearing `worn`: 'own' | 'suit'), far (made with the far copies), pos() (their feet in
//                     the world), wear(c) (put that body on them: their own code's part, its light and moves), active()
//                     (they are out here just now: the crew member on foot, not while her figure waits unseen);
//                     -> the entry; W.ready(id) a promise of their other body
//   W.update()        each frame, after everyone has moved
//   W.of(id)          { worn, c, other } ;  W.stats { lock, place, late, built, buildMs: [] } ;  W.dispose()
import * as THREE from 'three';
import { dressNow, suitRecipe, isAndroid } from '../suits.js';
import { lockHalf } from '../airlock.js';

// a body handed over to another: where it stands and faces, its parent, its clip and how far through it, its eyes and
// its far copy
export function handOver(a, b) {
  b.root.position.copy(a.root.position); b.root.quaternion.copy(a.root.quaternion);
  b.root.matrixAutoUpdate = a.root.matrixAutoUpdate;
  if (!a.root.matrixAutoUpdate) b.root.matrix.copy(a.root.matrix);
  b.root.visible = a.root.visible;
  if (a.root.parent) a.root.parent.add(b.root);
  a.root.removeFromParent();
  const name = a.person.curName, from = a.person.cur;
  if (name) {
    b.play(name, { fade: 0 });
    const to = b.person.cur;
    if (to && from) { to.time = from.time; to.setEffectiveTimeScale(from.getEffectiveTimeScale()); }
  }
  if (a.lids && b.setEyes) b.setEyes(a.lids.mode, { now: true });
  if (b.setFar) b.setFar(!!a.far);
  b.update(0);
}

export function makeWardrobe({ lib, medic, air, makeCrew }) {
  const people = new Map(), made = new Map(), done = new Map(), stats = { lock: 0, place: 0, late: 0, built: 0, buildMs: [], swaps: [], ahead: 0 };
  const skeletonOf = (s) => (lib.entry('suit', s) || {}).skeleton || 'm', keyOf = (r, far) => JSON.stringify([r, !!far]);
  // (a body made: counted and timed)
  const make = (r, far) => { const t0 = performance.now(); return makeCrew(lib, r, { far }).then((c) => { stats.built++; stats.buildMs.push(Math.round(performance.now() - t0)); return c; }); };
  const _q = new THREE.Vector3();
  // (the recipe of the body not worn now)
  const otherRecipe = (P) => (P.worn === 'own' ? P.suit : P.recipe);
  function build(P) {
    if (P.building) return P.building;
    // (made ahead for this very recipe: taken, not made again; made already, it is theirs at once, this very frame: the
    // skip puts everyone in their place at once, and the next frame may be too late to dress them there)
    const k = keyOf(otherRecipe(P), P.far), ahead = made.get(k);
    if (ahead) { made.delete(k); stats.ahead++; }
    if (ahead && done.has(k)) { P.other = done.get(k); done.delete(k); P.building = ahead; return ahead; }
    done.delete(k);
    P.building = (ahead || make(otherRecipe(P), P.far)).then((c) => {
      if (P.gone) { c.dispose(); return null; }
      P.other = c; return c;
    });
    return P.building;
  }
  // where a point is, as the airlock's rule has it: in the airlock (and which half), inside the cabin, or outside
  function whereOf(p) {
    const L = W.medic && W.medic.lock, medic = W.medic;
    if (L) {
      _q.copy(p).applyMatrix4(medic.inv);
      const h = lockHalf(L.A, _q.x, _q.z, _q.y - medic.space.deck);
      if (h) return { where: 'airlock', half: h };
    }
    return { where: medic && medic.inside(p) ? 'inside' : 'outside', half: null };
  }
  const W = {
    stats, medic,
    prepare(recipe, { far = false, suited = false } = {}) {
      if (air || !recipe || isAndroid(recipe)) return null;
      const r = suited ? suitRecipe(recipe, skeletonOf) : recipe, k = keyOf(r, far);
      if (!made.has(k)) { const pr = make(r, far).then((c) => { if (made.get(k) === pr) done.set(k, c); return c; }); made.set(k, pr); }
      return made.get(k);
    },
    add(id, { recipe, c, worn = 'own', far = false, pos, wear, active = () => true }) {
      // (an android, or a world with air: nobody is given a suit)
      if (air || !recipe || isAndroid(recipe)) return null;
      const suit = suitRecipe(recipe, skeletonOf);
      const P = { id, recipe, suit, c, worn, far, pos, wear, active, other: null, building: null, gone: false };
      people.set(id, P);
      build(P);
      return P;
    },
    ready(id) { const P = people.get(id); return P ? build(P) : Promise.resolve(null); },
    of(id) { const P = people.get(id); return P ? { worn: P.worn, c: P.c, other: P.other } : null; },
    has(id) { return people.has(id); },
    // (their own clothes again at once, wherever they are: the figure handed back to whoever lent it; or on the flight
    // home)
    own(id) { const P = people.get(id); if (P && P.worn === 'suit') swap(P, 'place'); return P ? P.c : null; },
    drop(id) { const P = people.get(id); if (!P) return; P.gone = true; if (P.other) P.other.dispose(); P.other = null; people.delete(id); },
    update() {
      const medic = W.medic, L = medic && medic.lock, shut = !!L && L.outer.t === 0 && L.inner.t === 0;
      for (const P of people.values()) {
        if (!P.active()) continue;
        const p = P.pos(); if (!p) continue;
        const at = whereOf(p);
        const r = dressNow({ air, android: false, where: at.where, half: at.half, shut, worn: P.worn });
        if (!r.how) continue;
        if (!P.other) { if (!P.late) { P.late = true; stats.late++; } build(P); continue; }
        swap(P, P.late ? 'place' : r.how, at);
      }
    },
    dispose() {
      for (const P of people.values()) { P.gone = true; if (P.other) P.other.dispose(); P.other = null; } people.clear();
      for (const pr of made.values()) pr.then((c) => c && c.dispose()); made.clear(); done.clear();
    },
  };
  function swap(P, how, at = null) {
    const now = P.c, next = P.other; if (!next) return;
    handOver(now, next);
    P.c = next; P.other = now; P.worn = P.worn === 'own' ? 'suit' : 'own'; P.late = false;
    stats[how === 'lock' ? 'lock' : 'place']++;
    const medic = W.medic;
    stats.swaps.push({ id: P.id, to: P.worn, how, where: at ? at.where : null, half: at ? at.half : null, outer: medic && medic.lock ? +medic.lock.outer.t.toFixed(3) : null, inner: medic && medic.lock ? +medic.lock.inner.t.toFixed(3) : null });
    P.wear(next, now);
  }
  return W;
}
