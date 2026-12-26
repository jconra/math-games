// THE PEOPLE ROUND THE TABLE WHILE THE SLIDES ARE UP: made as soon as the first picture is there and before anything else of the game, one at a time, whoever the screen
// shows first; seen coming; dressed again as they are changed; and handed to the game as they are (people.js makePeople), so nobody is made twice. No second way of
// making a person: Pi Nebula's crew kit makes them, people.js sits them down and moves them.
//   const T = await makeTable({ renderer, scene, camera, lab: { matrix, heading, y }, env, looks, first, turn, onHere })
//       lab: where the lab will stand; env: what its rooms mirror (oneroom.js R.env); looks(id): how they are to be (pick.js look); first(): who is made next, if not yet;
//       turn(): a promise, the next frame. It resolves at once; T.all: a promise, everyone is there
//   T.here(id), T.head(id) -> [x, y, z] in the plan          T.posts(...without) -> everyone and every chair as closeup.js wants them
//   T.wear(id)      looks(id) has changed: their skin at once, another head or other hair on a new body, dissolved in over the old one when it is ready
//   T.step(dt, { eye, at, hide, turn })     eye: the camera (the world's); at(id): the point they look at; hide(id): not to be drawn (it is their own eyes that see); turn(id): how far round on their seat
//   T.hit(o, d) -> id            who a line of the plan meets first
//   T.lent(scene)   the bodies drawn in that scene for one picture, then put back
//   T.settled(still)  a promise: everyone is there and wears what was chosen; from then on nobody can be changed (still(): nobody has gone back to choose meanwhile)
//   T.leave()       the slides are left: every body stands in the scene the group is in by then (the game's), and is moved by the game
//   T.take(id)      the game's now: { c, moves, step, ... } as people.js sitter gives it
import * as THREE from 'three';
import { loadCrew, makeCrew } from '../../pi-nebula/kit/crew.js';
import { shine } from '../../pi-nebula/src/player.js';
import { SEATS } from '../../labs/wormhole/places.js?v=3';
import { labLit } from '../../labs/wormhole/onpeople.js?v=3';
import { CAST, EVERYONE, faceOf, recipeOf } from './cast.js?v=1';
import { settle, tableTop } from './people.js?v=5';
import { makeShade, ghost } from './light.js?v=2';
import { DIALS } from './quality.js?v=5';
// seconds: come: someone new to the table is seen coming; change: another head or hair over the last; off: the last one going. gone: metres from the eye to a head: whole, and not at all; own: the same for the one whose eyes it has just been, till the view is well away from them
export const COMES = { come: 0.7, change: 0.22, off: 0.12, gone: [0.75, 0.5], own: [1.5, 1.05] };
const ss = (t) => t * t * (3 - 2 * t), same = (a, b) => a.head === b.head && a.hair === b.hair;
export function makeTable({ renderer, scene, camera, lab, env, looks: asked, first, turn, onHere = () => {} }) {
  const looks = (id) => asked(id) || CAST[id];                       // (those nobody can pick: as they are)
  const at = (p) => new THREE.Vector3(...p).applyMatrix4(lab.matrix), inv = lab.matrix.clone().invert(), v = new THREE.Vector3(), plan = (x, z) => { v.set(x, lab.y, z).applyMatrix4(inv); return [v.x, v.z]; };
  const place = { seats: SEATS.map((s) => ({ at: at(s.at), heading: s.heading + lab.heading })), floor: lab.y, floorAt: tableTop(plan, lab.y), at, heading: (h) => h + lab.heading };
  const group = new THREE.Group(), all = new Map(); group.name = 'people at the table'; scene.add(group); let lib = null, given = false, gone = false;
  // (one body: made, given the room's light, its pictures and its programs sent to the graphics card a few at a time, and only then in anyone's sight)
  async function body(id, look, was = null) {
    const c = await makeCrew(lib, recipeOf(id, look), { far: DIALS.atTable.step === 0 }); await turn(); const S = settle(c, id, EVERYONE.indexOf(id), place, was); shine(c, env); makeShade(c, labLit); c.shade.set({ share: T.lamps, dark: 0 }, { env: 3, secs: 0 }); ghost(c, 0.001); c.root.visible = false; group.add(c.root);
    const maps = new Set(); c.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) if (m[k]) maps.add(m[k]); }); for (const t of maps) if (!sent.has(t)) { sent.add(t); renderer.initTexture(t); await turn(); }
    c.root.visible = true; if (renderer.compileAsync) await renderer.compileAsync(c.root, camera, scene); return S;
  }
  const sent = new WeakSet();
  async function dress(E) {
    if (E.busy || given) return; E.busy = true;
    try { while (!given && !same(E.worn, looks(E.id))) { const L = { ...looks(E.id) }, S = await body(E.id, L, E.S); if (given) { S.c.root.removeFromParent(); S.c.dispose(); break; } if (E.old) drop(E); E.old = E.S; E.S = S; E.over = 0; E.worn = L; if (L.tone !== looks(E.id).tone) skin(E); } } finally { E.busy = false; }
  }
  const drop = (E) => { E.old.c.root.removeFromParent(); E.old.c.dispose(); E.old = null; }, skin = (E) => { const L = looks(E.id); E.worn.tone = L.tone; E.S.c.setColours({ skin: recipeOf(E.id, L).colours.skin }); };
  const T = {
    group, get lib() { return lib; }, lamps: 1, crew: loadCrew().then((l) => (lib = l)), here: (id) => all.has(id), get given() { return given; },
    head(id) { const E = all.get(id); return E ? v.copy(E.S.head).applyMatrix4(inv).toArray() : null; },
    look: (id) => all.get(id)?.worn, busy: (id) => { const E = all.get(id); return !!E && (E.busy || !!E.old); },
    wear(id) { const E = all.get(id); if (!E || given) return; const L = looks(id); if (L.tone !== E.worn.tone && same(L, E.worn)) skin(E); dress(E); },
    step(dt, { eye, at: looksAt, hide = () => false, turn: turns = () => 0 }) {
      if (gone) return; for (const E of all.values()) {
        E.shown = Math.min(1, E.shown + dt / COMES.come); E.hid = Math.max(0, Math.min(1, E.hid + (hide(E.id) ? dt : -dt) / 0.3));
        if (E.hid > 0) E.mine = true; const [far, close] = COMES[E.mine ? 'own' : 'gone'], near = Math.max(0, Math.min(1, (eye.distanceTo(E.S.head) - close) / (far - close))); if (E.mine && !E.hid && near === 1) E.mine = false; const k = ss(E.shown) * Math.min(near, 1 - ss(E.hid)); E.seen = k;
        // (the new one comes in over the old one, dot by dot; only then the old one goes: nobody is ever seen without hair)
        const look = looksAt(E.id), a = turns(E.id), one = (S, b) => { S.turnsTo?.(a); S.step(dt, { look, do: null }); S.c.shade.set({ share: T.lamps, dark: 0 }, { env: 3, dt, secs: 0.15 }); S.c.root.visible = b > 0; if (b > 0) ghost(S.c, b); const plain = eye.distanceTo(S.head) > DIALS.atTable.value; if (S.c.far !== plain) S.c.setFar(plain); };
        if (E.old) { E.over += dt; one(E.S, k * Math.min(1, E.over / COMES.change)); one(E.old, k * Math.max(0, Math.min(1, 1 - (E.over - COMES.change) / COMES.off))); if (E.over > COMES.change + COMES.off) drop(E); } else one(E.S, k);
      }
    },
    posts(...without) {
      const out = []; for (const id of EVERYONE) { if (without.includes(id)) continue; const C = CAST[id], S = all.get(id)?.S; out.push({ id, head: S ? v.copy(S.head).applyMatrix4(inv).toArray() : faceOf(id, SEATS), faces: C.stand ? C.stand.heading : SEATS[C.seat].heading, low: C.stand ? 0 : 0.4 }); }
      for (const [i, s] of SEATS.entries()) if (!EVERYONE.some((id) => CAST[id].seat === i)) out.push({ chair: true, head: [s.at[0], 1, s.at[2]] }); return out;
    },
    hit(o, d) {
      let best = null; for (const E of all.values()) { if (!(E.seen > 0.3)) continue; const h = v.copy(E.S.head).applyMatrix4(inv).toArray(); for (const [y, r] of [[h[1], 0.2], [h[1] - 0.35, 0.3], [h[1] - 0.6, 0.3]]) { const w = [h[0] - o[0], y - o[1], h[2] - o[2]], t = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; if (t < 0.2) continue; const m = Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t); if (m < r && (!best || t < best.t)) best = { t, id: E.id }; } } return best?.id || null;
    },
    // (the game's own things are drawn ahead a few at a time, all the others kept out by their layers till then, labs/wormhole/lab.js warmSoon: these are seen in the slides' picture all the same,
    // and in the light of the slides' room, though the game has given them the lab's own by then: each picture keeps the programs it has)
    lent(to) {
      const was = group.parent; if (was === to) return () => {}; const kept = [], lit = new Map(); group.traverse((o) => { if (!o.isMesh) return; if (o.layers.mask === 0) { o.layers.mask = 1; kept.push(o); } for (const m of [].concat(o.material)) if (m.envMap && m.envMap !== env && !lit.has(m)) { lit.set(m, m.envMap); m.envMap = env; } });
      to.add(group); return () => { for (const o of kept) o.layers.mask = 0; for (const [m, e] of lit) m.envMap = e; if (was) was.add(group); };
    },
    // (before anyone is taken: everyone is there, and wears what was chosen; from here on nobody can be changed)
    async settled(still = () => true) { await T.all; for (const E of all.values()) while (E.busy || !same(E.worn, looks(E.id))) { if (!E.busy) await dress(E); else await turn(); } if (!still()) return; given = true; for (const E of all.values()) if (E.old) drop(E); },
    take(id) { return all.get(id)?.S || null; }, all: null,
    // (the game moves them from here on)
    leave() { const to = group.parent; gone = true; for (const E of all.values()) { E.S.c.root.visible = true; to.add(E.S.c.root); } group.removeFromParent(); },
  };
  T.all = (async () => {
    await T.crew; const left = [...EVERYONE]; while (left.length) { const f = first(), id = left.includes(f) ? f : left[0]; left.splice(left.indexOf(id), 1); const L = { ...looks(id) }, S = await body(id, L); all.set(id, { id, S, worn: L, old: null, shown: 0, hid: 0, over: 9, busy: false, seen: 0 }); onHere(id); T.wear(id); await turn(); }
  })();
  return T;
}
