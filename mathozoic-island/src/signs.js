// WHAT IS SAID IN LIGHT: the sign at a thing you can use, and the marker over your partner, both the Hologram UI Lab's own
// (labs/holo-ui/prompt.js, over.js: the very drawing its chopping and its marker use).
import * as THREE from 'three';
import { HU } from '../../labs/holo-ui/holo.js?v=10';
import { makePrompt } from '../../labs/holo-ui/prompt.js?v=11';
import { makeOver } from '../../labs/holo-ui/over.js?v=12';

export function makeSigns({ scene, name }) {
  const group = new THREE.Group(); group.name = 'signs'; scene.add(group); const prompt = makePrompt(group), over = makeOver(group, name, { whole: true }), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), at = new THREE.Vector3(); let t = 0;
  return {
    group, prompt, over, named: (n) => over.named(n),
    // each frame. H: the picture's height in points; use: { at, up, key, text, dull (nothing to do just now), aside (pixels to its right), below (points of others that hang under it: tame.js) } or null; partner: { at, doing, on, close (the words however far off), words (its name can be seen from here) }
    update(dt, camera, H, { use = null, partner = null } = {}) {
      t += dt; HU.uTime.value += dt; if (use) { prompt.set(use.key, use.text, !!use.dull); prompt.hang(camera, use.at, use.up || 0, H, use.aside || 0, use.below || 0); } prompt.panel.show(!!use); prompt.panel.update(dt);
      if (partner) { at.copy(partner.at); over.update(dt, camera, H, { at, doing: partner.doing || '', on: partner.on, close: !!partner.close, words: partner.words, bob: 0.004 * Math.sin(t * 2) }); }
    },
    // is a point of the screen (points from its corner) on the sign?
    hit(camera, x, y, W, H, pad = 0) { const P = prompt.panel; if (!P.group.visible) return false; ndc.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(ndc, camera); const m = P.meet(ray); return !!m && m.x > -pad && m.y > -pad && m.x < P.w + pad && m.y < P.h + pad; },
  };
}
