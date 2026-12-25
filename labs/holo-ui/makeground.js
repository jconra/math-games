// MAKING, WAY B: WITH YOUR HANDS. C, and they go down on one knee; the parts come out of the pack as light and lie before them (a missing one only its faint
// wire); the wire of what they will be hangs over them. Then the hands do it: the stick taken up, the stone set and knocked home, the vines wound round, and
// they stand up with it. The work itself is makehands.js.
//   (a fabricator: the same wire over the same parts, on its own bed, its arms in place of the hands)
import * as THREE from 'three';
export function makeGround(X) {
  const { A, page, hands } = X, spot = new THREE.Vector3(); let up = false;
  // (turned so that the work is seen from the side of whoever watches: a third of a turn from their back)
  const turned = () => { const y = A.people.you, back = page.mode() === 'walk' ? A.walk.yaw : Math.atan2(A.camera.position.x - y.x, A.camera.position.z - y.z); return back - Math.PI - 1.15; };
  return { get up() { return up; }, get ready() { return hands.kind === 'kneel' && hands.ready && hands.W.mode === 'lay'; }, get secs() { return hands.secs; }, spot, card: { up: 0.14, wide: 0.3 }, ring: { up: 0.36, wide: 0.2 }, sign: { up: 0.14, aside: 105 }, choices: { up: 0.24, aside: 105 }, lean: [0.02, 0.72, -0.08, -0.33], leanAsk: [-0.5, 0.5, -0.12, -0.27],
    open() { if (hands.busy) return; up = true; A.people.hold(null); const y = A.people.you, a = turned(); A.walk.goTo(y.x, y.z, [y.x + Math.sin(a), y.z + Math.cos(a)], () => { if (up && !hands.busy) { A.walk.stop(); hands.kneel(X.recipe().of ? { id: X.chosen, recipe: X.recipe().of } : null); } }); },
    shut() { if (!up) return; up = false; if (hands.kind === 'kneel' && hands.W && hands.W.mode !== 'given') hands.rise(); },
    chose() { if (hands.kind === 'kneel' && hands.W) hands.change({ id: X.chosen, recipe: X.recipe().of }); },
    undo() { if (hands.W && hands.W.t < 0.6) hands.unwork(); }, run: (t) => hands.work(t), finish() { up = false; hands.take(); },
    update() { if (hands.kind === 'kneel' && hands.W) hands.joint(spot); } };
}
