// WHAT LIES LOOSE ON THE ISLAND, as island.js asks for it (Mathozoic Island, slice 4): the plain rules (loose.js) and the drawing (loosework.js) brought together, their dials and their
// calls. makeIsland({ loose: true }) has it; left out, none of this is made.
//   isle.near(x, z, r).loose, isle.take(id, { secs })       README.md, "What lies loose"
//   isle.loose    { glint (true or false, may be turned), shape(id) (the thing's corners and lines, as take gives them, while it lies there), thick (loose.js's table; setThick(table)),
//                   near(x, z, r),
//                   bar(fn) }      fn(x, z, r): does something you have built stand there. Nothing lies, and nothing comes back, where one says so: what lay there before it was built goes once nobody is by to see it.
//                                  (The fences are known already.) -> a call that takes it away again
import { looseSteps, onBar, THICK } from './loose.js?v=2';
import { makeLoosework } from './loosework.js?v=2';
import { BUILT, on } from './dials.js?v=6';

export function makeLying({ L, land, group, renderer, store, heightAt, options, fences = () => [], onTrouble = () => {} }) {
  const offs = []; let planted = null, S = null, W = null, thick = options.thick || THICK, glint = !!options.glint;
  // (a fence over this spot, or anything else a page has told of)
  const bars = [], barred = (t) => fences(t.x, t.z, 1).some((q) => onBar(q, t.x, t.z, t.size / 2)) || bars.some((f) => f(t.x, t.z, t.size / 2));
  const lying = {
    plants(p) { planted = p; },
    // (made a piece at a time as the island loads (steps.js), and what lies round the eye it will first be seen from laid out)
    *steps(from) {
      try { S = yield* looseSteps({ L, planted, thick }); yield; const p = from.position, B = BUILT, r = B.loose.value.reach * 1.6; for (let z = p.z - r; z <= p.z + r; z += 16) { S.near(p.x, z, 0.1); for (let x = p.x - r; x <= p.x + r; x += 16) S.each(x, z, 0.1, () => {}); yield; }
        W = makeLoosework({ L, land, group, renderer, loose: S, store, heightAt, barred, ...B.loose.value, tier: BUILT.loose.step ? 'normal' : 'potato', glint, glintFar: B.looseGlint.value }); offs.push(on('loose', (v, s) => { W.setReach(v.reach); W.setFine(v.fine); W.setTier(s ? 'normal' : 'potato'); }), on('looseGlint', (v) => W.setGlintFar(v)));
      } catch (e) { onTrouble('What lies on the ground could not be laid: ' + (e.message || e)); }
    },
    update(dt, camera) { if (W) W.update(dt, camera); }, near: (x, z, r) => (W ? W.near(x, z, r) : []), take: (id, how) => (W ? W.take(id, how) : null), seat() { if (W) W.seat(); }, get work() { return W; }, get rules() { return S; },
    dispose() { for (const off of offs) off(); if (W) W.dispose(); },
    api: { get glint() { return glint; }, set glint(v) { glint = !!v; if (W) W.setGlint(glint); }, shape: (id) => (W ? W.shape(id) : null), near: (x, z, r) => lying.near(x, z, r), bar(fn) { bars.push(fn); return () => { const i = bars.indexOf(fn); if (i >= 0) bars.splice(i, 1); }; }, get thick() { return thick; }, setThick(t) { thick = t; if (S) S.setThick(t); if (W) W.relay(); }, get drawing() { return W; }, get rules() { return S; }, show(v) { if (W) W.show(v); } },
  };
  return lying;
}
