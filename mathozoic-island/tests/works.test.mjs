// What works by itself, with the real works.js and no page (weaponsworld.mjs has the page's stand-ins): the lab's fabricator, stepped past the last piece of a batch.
import test from 'node:test'; import assert from 'node:assert/strict'; import { world, there, ask } from './weaponsworld.mjs';
const o = { skip: !there && 'three.js is not on this machine' };
async function shop(kept = {}) {
  await world(); const THREE = await import('three'), { joinWorks } = await ask('mathozoic-island/src/works.js'), { STATIONS } = await ask('mathozoic-island/src/rules_stations.js'), said = [], kinds = new Map(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const S = { kind: (id, K) => kinds.set(id, K), fixed: [], recs: new Map(), R: STATIONS, stores: { have: () => 0 }, play: (n) => said.push(n), oops: (t, e) => said.push(t), saved: () => said.push('saved'), power: true, powered: () => S.power, whyOff: () => 'off', slept: 0, kept, G: { isle: { hour: 12 }, lab: { heading: 0.4 }, camera: new THREE.PerspectiveCamera(66, 1.6, 0.1, 100), gather: {}, input: {}, sounds: { keep() {} }, me: { pos: V(0, 0, 0) }, carry: { A: { H: 720 }, vital: { drink: 50 } }, scene: new THREE.Scene(), worldOf: ([x, y, z]) => V(x, y, z) } };
  joinWorks(S); return { S, said, kinds, fab: S.fab, go(secs) { for (let i = 0; i < secs * 30; i++) this.fab.K.step(this.fab, 1 / 30); } };
}
// (2026-12-27: with its last piece the list of what is to come is gone in that same frame, the fabricator asked for its first line, and the part "stations" was out of the game: no bench, no crate had a sign any more)
test('the fabricator past its last piece: the pieces lie there, what was drawn in light stands whole, and it can be set to work again', o, async () => {
  const W = await shop({ fab: { q: [['circsaw', 2, 2]] } }), secs = W.S.R.fabricator.secs; W.go(secs * 0.5); assert.ok(W.fab.view, 'drawn in light as it is made'); W.go(secs * 2); assert.deepEqual(W.fab.data.out, { circsaw: 2 }); assert.equal(W.fab.data.q, undefined); assert.equal(W.fab.view?.id, 'circsaw'); assert.equal(W.fab.view.u.uFront.value, 1);
  delete W.fab.data.out; W.go(0.2); assert.equal(W.fab.view, null, 'taken: nothing hangs there'); W.fab.data.q = [['round', 1, 1]]; W.go(secs * 1.5); assert.ok(W.fab.data.out.round > 0); W.S.power = false; W.fab.data.q = [['round', 1, 1]]; W.go(1); assert.ok(W.fab.data.q, 'without power it waits');
});
