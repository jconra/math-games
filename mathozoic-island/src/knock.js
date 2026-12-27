// YOU ARE KNOCKED OVER, AND WAKE UP SAFE (danger.js). A blow is a shove: you are pushed back a step, the edges of the picture darken a moment, your breath is heard; no red, no blood. At none of your
// strength left you go down on your knees and onto your side, the picture closes as your eyes would, some hours go by, and it opens again from the cot: your partner stands by you. The game's maker:
// "If health runs out, you wake in the lab's med bay, with some of what you carried dropped where you fell." Nobody dies, on any setting.
//   const K = makeKnock(G, { spot, slept })      spot() -> { feet, heading, eye, look, mate, mateHeading }: where you wake, the world's (cot.js)       slept(how): everything is dark: what is to be done then, may give a promise
//   K.push(from, much, fell)    a blow from { x, z }: you go back so far; fell: it was the last of your strength        K.sleep()   the eyes close by themselves (the cot at night)
//   K.before(dt), K.step(dt)    each frame, as gather.js asks and after the view has moved       K.on 'hit', 'down', 'dark', 'wake', or ''     K.busy  the picture is not yours just now     K.edge(k) how dark the edges stay (0 to 1)     K.clear(dt) nothing of it over the plan
import * as THREE from 'three';
import { DANGER } from './rules_danger.js?v=4';

const D = DANGER.down, H = DANGER.hit, NONE = { x: 0, y: 0, mag: 0 }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function makeKnock(G, { spot, slept = () => {} }) {
  const { me, partner, camera, view, sounds, walls } = G, page = document.createElement('div'), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); let S = null, dark = 0, low = 0, t = 0, shown = '';
  // (two lids that come together, their edges round and soft, and the edges of the picture: laid over it; there only while there is something of it to see)
  page.className = 'knock'; page.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;z-index:6'; const edge = document.createElement('div'), lids = document.createElement('div'); for (const e of [edge, lids]) { e.style.cssText = 'position:absolute;inset:0'; page.append(e); } document.body.append(page);
  function paint(e, shut) {
    const s = (Math.round(e * 100) / 100) + ':' + (Math.round(shut * 200) / 200); if (s === shown) return; shown = s; const any = e > 0.004 || shut > 0.002; page.style.display = any ? 'block' : 'none'; if (!any) return;
    edge.style.background = e > 0.004 ? `radial-gradient(ellipse 57% 57% at 50% 50%, rgba(6,5,9,0) ${Math.round(60 - 28 * e)}%, rgba(6,5,9,${(0.7 * e).toFixed(3)}) 90%, rgba(6,5,9,${(0.95 * e).toFixed(3)}) 124%)` : 'none';
    const o = 1 - shut; lids.style.background = shut <= 0.002 ? 'none' : shut >= 0.998 ? '#040305' : `radial-gradient(ellipse ${Math.round(95 + 60 * o)}% ${(o * 92).toFixed(1)}% at 50% 50%, rgba(4,3,5,0) ${Math.round(38 + 30 * o)}%, rgba(4,3,5,0.82) ${Math.round(74 + 12 * o)}%, #040305 100%)`;
  }
  const K = {
    get on() { return S ? S.ph : ''; }, get busy() { return !!S && (S.ph !== 'hit' || S.fell); }, get t() { return S ? S.t : 0; }, shut: 0, edge(k) { low = k; },
    push(from, much = 1, fell = false) {
      if (K.busy) return; const dx = me.pos.x - from.x, dz = me.pos.z - from.z, d = Math.hypot(dx, dz) || 1; S = { ph: 'hit', t: 0, x: dx / d, z: dz / d, much: much * H.push, gone: 0, fell }; dark = 1; if (me.held) { me.held = false; me.moves.hold = null; }
    },
    fall() { S = { ph: 'down', t: 0, how: 'fell' }; }, sleep() { if (!S) S = { ph: 'shut', t: 0, how: 'slept' }; },
    // (in the dark at once: a page that was shut while you were down)
    wake() { S = { ph: 'shut', t: D.shut * 1.06, how: 'fell' }; },
    // (before you are walked: a step back that you do not take yourself)
    before(dt) {
      if (!S) return null; if (S.ph === 'hit') {
        S.t += dt; const k = 1 - (1 - clamp(S.t / H.secs)) ** 2, go = S.much * k - S.gone; S.gone += go; if (go > 1e-5 && G.ways.deck?.move(me.pos, S.x * go, S.z * go) == null) walls.move(me.pos, S.x * go, S.z * go);          // (up on the lookout: no further than its boards)
        if (S.t > H.secs && S.fell) K.fall(); else if (S.t > H.stagger) S = null; return S ? { move: NONE, run: false, yaw: view.yaw, clip: 'HitRecieve', clipSpeed: 1.15 } : null;
      }
      // (down on the knees and over: the fall is the kit's own; the last frame of it is held)
      if (S.ph === 'down' || (S.ph === 'shut' && S.how === 'fell')) return { move: NONE, run: false, yaw: view.yaw, clip: 'Death', clipSpeed: 0.85 }; return { move: NONE, run: false, yaw: view.yaw };
    },
    step(dt) {
      t += dt; dark = Math.max(0, dark - dt / 1.5); let shut = 0;
      if (S && S.ph !== 'hit') {
        S.t += dt; const p = S.ph;
        if (p === 'down') { const u = clamp(S.t / D.side); shut = 0.18 * ss(u); if (S.t > D.side) { S.ph = 'shut'; S.t = 0; } }
        else if (p === 'shut') { const u = S.t / D.shut; shut = S.how === 'fell' ? 0.18 + 0.82 * ss(u) - 0.16 * Math.sin(clamp(u) * Math.PI) : ss(u); if (u >= 1.05) { S.ph = 'dark'; S.t = 0; S.ready = false; const at = spot(); S.at = at; me.place(at.feet, at.heading); if (at.mate) partner.place(at.mate, at.mateHeading); Promise.resolve(slept(S.how)).catch((e) => console.error(e)).then(() => { if (S) S.ready = true; }); } }
        else if (p === 'dark') { shut = 1; if (S.ready && S.t > D.dark) { S.ph = 'wake'; S.t = 0; K.woke?.(S.how); } }
        // (open, half shut again, and open: then you are on your feet beside it)
        else if (p === 'wake') { const o = D.open, u = S.t / o; shut = u < 0.45 ? 1 - 0.78 * ss(u / 0.45) : u < 0.62 ? 0.22 + 0.4 * ss((u - 0.45) / 0.17) : 0.62 * (1 - ss((u - 0.62) / 0.38)); if (S.t > o + (S.how === 'fell' ? 1.7 : 0.7)) { S.ph = 'up'; S.t = 0; } }
        else { const u = S.t / 1.1; shut = u < 0.5 ? ss(u / 0.42) : 1 - ss((u - 0.5) / 0.5); if (!S.stood && u >= 0.46) { S.stood = true; view.own = false; view.snap(me.pos, S.at.heading); } if (u >= 1) S = null; }
        // (your eyes go down with you, to where you lie)
        if (S && S.how === 'fell' && (p === 'down' || (p === 'shut' && S.ph === 'shut'))) { V.set(me.pos.x - Math.sin(me.heading) * 0.55, me.pos.y + 0.5, me.pos.z - Math.cos(me.heading) * 0.55); M.lookAt(camera.position, V, UP); Q.setFromRotationMatrix(M); camera.quaternion.slerp(Q, 0.8 * (p === 'down' ? ss(S.t / D.side) : 1)); camera.updateMatrixWorld(); }
        // (from the pillow: up at whoever stands by you)
        if (S && S.at && (S.ph === 'dark' || S.ph === 'wake' || (S.ph === 'up' && !S.stood))) { const a = S.at, w = 0.012; camera.position.copy(a.eye); V.copy(a.look); V.y += w * Math.sin(t * 1.3); M.lookAt(camera.position, V, UP); Q.setFromRotationMatrix(M); W.set(0, 0, 1); camera.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromAxisAngle(W, (a.tilt || 0) * (S.ph === 'up' ? 1 : 1 - 0.7 * ss(S.t / 3)))); camera.updateMatrixWorld(); me.c.root.visible = false; } else if (S?.stood || !S) me.c.root.visible = true;
      }
      K.shut = shut; paint(clamp(Math.max(0.85 * ss(dark), low * (0.92 + 0.08 * Math.sin(t * 1.9)))), shut);
    },
    // (up over the plan, danger.js above(): the edges lighten there and stay light; on foot again they are as they were)
    clear(dt) { dark = Math.max(0, dark - dt / 1.5); low = Math.max(0, low - dt / 0.5); paint(clamp(Math.max(0.85 * ss(dark), low)), 0); },
    dispose() { page.remove(); },
  };
  return K;
}
