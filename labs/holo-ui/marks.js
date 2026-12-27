// WHAT IS SAID IN THE WORLD, not on the screen: a marker over your partner (who, and what they are doing), which shrinks to
// a tick with the distance when they are far off and shows as a faint tick through trees; and, when you are hungry, food
// asked for over the fire pit (hungry.js).
import * as THREE from 'three';
import { PARTNER } from './people.js?v=15';
import { heightAt, SPOT } from './stage.js?v=8';
import { makeOver, FAR } from './over.js?v=10';
import { makeHungry } from './hungry.js?v=15';

export { FAR };

export function makeMarks(A) {
  const over = makeOver(A.scene, PARTNER), { label, tick } = over, H0 = makeHungry(A.scene), hungry = H0.panel;
  const V = new THREE.Vector3(), D = new THREE.Vector3(), foot = new THREE.Vector3(SPOT.fire[0], heightAt(...SPOT.fire) + 0.5, SPOT.fire[1]); let lift = 0;
  return { label, tick, hungry, tap() { hungry.dirty = true; },
    update(dt, camera, H, on) {
      H0.place(camera, H, { at: foot, bob: 0.012 * A.drift * Math.sin(A.t * 0.9) });
      const p = A.people.partner; V.set(p.x, heightAt(p.x, p.z) + 2.0, p.z);
      // (by the fire they would stand in front of the hunger sign: the marker goes up until it is clear of it)
      let up = 0; if (hungry.group.visible && on.partner) { const k = hungry.group.scale.y, px = (v) => { v.project(camera); return [v.x * H * camera.aspect / 2, v.y * H / 2]; }, [mx, my] = px(D.copy(V)), [hx, hy] = px(D.copy(hungry.group.position)), [, top] = px(D.copy(hungry.group.position).setY(hungry.group.position.y + hungry.h / 2 * k)); if (Math.abs(mx - hx) < (hungry.w * (top - hy) * 2 / hungry.h + label.w) / 2 + 6 && my > 2 * hy - top - 70 && my < top + 10) up = top + 10 - my; }
      lift += (up - lift) * (1 - Math.exp(-dt * 7)); over.update(dt, camera, H, { at: V, doing: p.doing, on: on.partner, close: on.close, up: lift, bob: 0.004 * A.drift * Math.sin(A.t * 2) });
      H0.update(dt, { food: A.vital.food, on: on.hunger, at: foot });
    } };
}
