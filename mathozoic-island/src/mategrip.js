// YOUR PARTNER'S HANDS, closed round a thing as yours are (labs/holo-ui/grip.js): measured from another of the same person, never seen, as carry.js measures yours. One for each of them, made the first time it is asked for
// (the hand crank, the canoe's paddle).          gripOf(G) -> a promise of it
import * as THREE from 'three';
const made = new WeakMap();
export function gripOf(G) {
  const m = G.partner; if (made.has(m.c)) return made.get(m.c); const p = (async () => { const [{ makeCrew }, { recipeOf }, { Grip }] = await Promise.all([import('../../pi-nebula/kit/crew.js'), import('./cast.js?v=6'), import('../../labs/holo-ui/grip.js?v=6')]), two = G.people.two.partner, bare = await makeCrew(G.people.lib, recipeOf(two.id, two), { far: true }), kept = []; for (const [k, q] of Object.entries(m.c.bones)) { const from = bare.bones[k]; if (!q || !from) continue; kept.push([q, q.position.clone(), q.quaternion.clone()]); q.position.copy(from.position); q.quaternion.copy(from.quaternion); }
    const g = new Grip(m.c, { ground: (x, z) => G.isle.heightAt(x, z), tools: new THREE.Group() }); for (const [q, a, r] of kept) { q.position.copy(a); q.quaternion.copy(r); } m.c.root.updateMatrixWorld(true); bare.dispose(); return g; })();
  made.set(m.c, p); p.catch(() => made.delete(m.c)); return p;
}
