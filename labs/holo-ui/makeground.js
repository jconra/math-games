// MAKING, WAY B: WITH YOUR HANDS. C, and they go down on one knee; the parts come out of the pack as light and lie before them (a missing one only its faint
// wire); the wire of what they will be hangs over them. Then the hands do it: the stick taken up, the stone set and knocked home, the vines wound round, and
// they stand up with it. The work itself is makehands.js.
//   (a fabricator: the same wire over the same parts, on its own bed, its arms in place of the hands)
import * as THREE from 'three';
export function makeGround(X) {
  const { A, page, hands } = X, spot = new THREE.Vector3(), see = page.eyes || ((own) => { A.walk.first = own; A.people.you.root.visible = !own; }); let up = false, eyes = false;
  // (turned so that the work is seen from the side of whoever watches: a little toward them: `side`, radians from straight away)
  const turned = () => { const y = A.people.you, back = page.mode() === 'walk' ? A.walk.yaw : Math.atan2(A.camera.position.x - y.x, A.camera.position.z - y.z); return back - Math.PI - way.side; };
  const way = { side: 1.85, get up() { return up; }, get ready() { return hands.kind === 'kneel' && hands.ready && hands.W.mode === 'lay'; }, get secs() { return hands.secs; }, spot, card: { up: 0.14, wide: 0.42 }, ring: { up: 0.36, wide: 0.34 }, sign: { up: 0.14, aside: 168 }, choices: { up: 0.24, aside: 168 }, lean: [0.1, 0.66, -0.06, -0.4], leanAsk: [-0.35, 0.4, -0.08, -0.38], leanTall: [0.05, 0.4, -0.05, -0.18],
    // (stand: a page whose ground is not all level and open says where there is room to kneel, and which way; or that there is none)
    open() { if (hands.busy) return; const y = A.people.you, s = page.stand ? page.stand(way.side) : { x: y.x, z: y.z, yaw: turned() }; if (!s) return; const a = s.yaw; up = true; if (page.mode() === 'walk' && page.first()) { eyes = true; see(false); } A.people.hold(null); A.walk.goTo(s.x, s.z, [s.x + Math.sin(a), s.z + Math.cos(a)], () => { if (up && !hands.busy) { A.walk.stop(); hands.kneel(X.recipe().of ? { id: X.chosen, recipe: X.recipe().of } : null); } }); },
    shut() { if (!up) return; up = false; if (hands.kind === 'kneel' && hands.W && hands.W.mode !== 'given') hands.rise(); },
    chose() { if (hands.kind === 'kneel' && hands.W) hands.change({ id: X.chosen, recipe: X.recipe().of }); },
    undo() { if (hands.W && hands.W.t < 0.6) hands.unwork(); }, run: (t) => hands.work(t), finish() { up = false; hands.take(); },
    // (in your own eyes the hands could not be seen at work: the view stands behind you while you kneel, and goes back into your eyes after)
    update() { if (eyes && !up && !hands.busy) { eyes = false; if (page.mode() === 'walk') see(true); } if (hands.kind === 'kneel' && hands.W) hands.joint(spot); } };
  return way;
}
