// THE NAMES OVER THEIR HEADS while everyone at the table is looked at on the slides that ask who you are: who they are and their title in light, the one who is offered lit, with a small arrow
// down to them; one press then takes that one, so nobody is taken unseen. Asked for by start.js once the first picture is up. (Out on the island the marker over your partner is
// labs/holo-ui/over.js's; this is the same light, without the island's screen that one needs.)
//   const N = makeTags({ parent })       parent: the room's own group, so everything here is in the plan's metres
//   N.step(dt, { P (pick.js), view: { eye, yaw, pitch, fov }, rest: the view it is going to, W, H, on, head(id) -> [x, y, z] or null, faces: everybody's heads, strangers: of those who can't be picked })     each frame (where each stands: tagplaces.js)
//   N.hit(o, d) -> id: whose name a line of the plan meets
import * as THREE from 'three';
import { placeTags } from './tagplaces.js?v=1';
const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif', W0 = 512, H0 = 224, DPR = 2;
// px: a name's height on the screen, by the window's, or by its width where that is narrow (least, most); up: metres over the middle of the face its foot is; off: how much of its light one that is not offered keeps; slide: seconds a name takes to another place
export const TAG = { px: [42, 0.076, 80], up: 0.2, off: 0.62, fade: 0.25, slide: 0.15 };
export function makeTags({ parent }) {
  const all = new Map(), group = new THREE.Group(); group.name = 'names over the table'; parent.add(group); let drift = 0, laidAs = '';
  const make = (id) => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }), s = new THREE.Sprite(m); s.center.set(0.5, 0); s.renderOrder = 60; s.visible = false; const lm = new THREE.LineBasicMaterial({ color: 0x9fdcff, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }), l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), lm); l.renderOrder = 59; l.visible = false; l.frustumCulled = false; group.add(l, s); const T = { id, c, t, m, s, l, lm, as: '', k: 0, wide: 0, dx: 0, dy: 0 }; all.set(id, T); return T; };
  function draw(T, name, title, lit, aside) {
    const g = T.c.getContext('2d'); g.clearRect(0, 0, W0, H0); let px = 78; g.font = `600 ${px}px ${FONT}`; const m = g.measureText(name).width; if (m > 440) { px *= 440 / m; g.font = `600 ${px}px ${FONT}`; } const a = g.measureText(name).width; g.font = `400 40px ${FONT}`; const b = title ? g.measureText(title).width : 0, w = Math.min(W0 - 12, Math.max(a, b) + 64), x = (W0 - w) / 2; T.wide = w / W0;
    g.beginPath(); g.moveTo(x + 18, 8); g.lineTo(x + w, 8); g.lineTo(x + w, 158); g.lineTo(x + w - 18, 176); g.lineTo(x, 176); g.lineTo(x, 26); g.closePath(); g.fillStyle = lit ? 'rgba(12,62,98,.86)' : 'rgba(4,20,34,.66)'; g.fill(); g.strokeStyle = lit ? '#ffffff' : 'rgba(110,205,255,.75)'; g.lineWidth = lit ? 6 : 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#f4fbff'; g.font = `600 ${px}px ${FONT}`; g.fillText(name, W0 / 2, title ? 92 : 120); if (title) { g.fillStyle = lit ? '#d6f0ff' : '#a9d8f2'; g.font = `400 40px ${FONT}`; g.fillText(title, W0 / 2, 148); }
    if (lit && !aside) { g.beginPath(); g.moveTo(W0 / 2 - 22, 190); g.lineTo(W0 / 2, 214); g.lineTo(W0 / 2 + 22, 190); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.stroke(); } T.t.needsUpdate = true;
  }
  const N = {
    group, step(dt, { P, view, rest = view, W, H, on, head, faces, strangers = () => [] }) {
      drift += dt; const ids = P.rules.pick, { eye, yaw, pitch, fov } = view, tall = Math.max(TAG.px[0], Math.min(TAG.px[2], Math.min(H, W * 9 / 16) * TAG.px[1])) * H0 / 176, per = 2 * Math.tan(fov * Math.PI / 360) / H, here = [];
      for (const id of ids) {
        const h = head(id), T = all.get(id) || (h ? make(id) : null); if (!T) continue; const you = P.turn === 'partner' && id === P.who.me, lit = id === P.id, L = P.look(id), as = [L.name, you ? 'You' : L.title, lit, !!T.to?.line].join('\n'); if (as !== T.as) { T.as = as; draw(T, L.name, you ? 'You' : L.title, lit, !!T.to?.line); }
        T.h = h; T.lit = lit; T.you = you; T.can = !you; T.k = Math.max(0, Math.min(1, T.k + (on && h ? dt : -dt) / TAG.fade)); T.s.visible = T.k > 0; T.l.visible = false; if (h) here.push(T);
      }
      // (laid out for the largest each can be, lit, so that nothing moves as another is; again only when somebody has come, is called something else, or the window has another shape. By the view as it will rest)
      if (on && here.length) { const key = JSON.stringify([W, H, ...here.map((T) => [T.id, Math.ceil(T.wide * 40), T.h.map((v) => v.toFixed(1))]), rest.eye, rest.fov]); if (key !== laidAs) { laidAs = key; const at = placeTags({ tags: here.map((T) => ({ id: T.id, head: T.h, w: Math.ceil(T.wide * 40) / 40 * tall * 1.12 * W0 / H0, h: tall * 1.12 * 0.97 })), faces: faces(), strangers: strangers(), view: rest, W, H, up: TAG.up }); for (const T of here) { T.to = at[T.id]; if (T.k <= dt / TAG.fade) { T.dx = T.to.dx; T.dy = T.to.dy; } } } }
      const k = 1 - Math.exp(-dt / TAG.slide), rx = Math.cos(yaw), rz = Math.sin(yaw), ux = -Math.sin(pitch) * Math.sin(yaw), uy = Math.cos(pitch), uz = Math.sin(pitch) * Math.cos(yaw);
      for (const T of here) {
        if (!T.s.visible || !T.to) continue; const { h, lit, you } = T; T.dx += (T.to.dx - T.dx) * k; T.dy += (T.to.dy - T.dy) * k; const deep = (h[0] - eye[0]) * Math.sin(yaw) * Math.cos(pitch) + (h[1] - eye[1]) * Math.sin(pitch) - (h[2] - eye[2]) * Math.cos(yaw) * Math.cos(pitch), px = per * deep, size = tall * px * (lit ? 1.12 : 1), bob = lit ? 0.02 * Math.sin(drift * 2.4) : 0;
        const x = h[0] + (rx * T.dx + ux * T.dy) * px, y = h[1] + TAG.up + uy * T.dy * px, z = h[2] + (rz * T.dx + uz * T.dy) * px; T.s.position.set(x, y + bob, z); T.s.scale.set(size * W0 / H0, size, 1); T.s.renderOrder = lit ? 61 : 60; T.m.opacity = T.k * (lit ? 1 : you ? 0.5 : 0.85); T.at = [x, y + size * 0.6, z, size * T.wide * W0 / H0 / 2, size * 0.4];
        // (moved aside: a thin line from its foot, on the side toward them, down to just over their head)
        if (T.to.line) { const half = size * T.wide * W0 / H0 / 2 / px - 14, s = Math.max(-half, Math.min(half, -T.dx)), p = T.l.geometry.attributes.position, foot = 46 / H0 * size; p.setXYZ(0, x + rx * s * px + ux * foot, y + bob + uy * foot, z + rz * s * px + uz * foot); p.setXYZ(1, h[0], h[1] + TAG.up * 0.95, h[2]); p.needsUpdate = true; T.l.visible = true; T.lm.color.set(lit ? 0xffffff : 0x9fdcff); T.lm.opacity = T.k * (lit ? 1 : 0.75); }
      }
    },
    hit(o, d) { let best = null; for (const T of all.values()) { if (!(T.k > 0.6) || !T.at || !T.can) continue; const [x, y, z, w, h] = T.at, t = (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2]; if (t < 0.2) continue; const px = o[0] + d[0] * t - x, pz = o[2] + d[2] * t - z; if (Math.hypot(px, pz) < w && Math.abs(o[1] + d[1] * t - y) < h && (!best || t < best.t)) best = { t, id: T.id }; } return best?.id || null; },
    dispose() { for (const T of all.values()) { T.t.dispose(); T.m.dispose(); T.lm.dispose(); T.l.geometry.dispose(); } group.removeFromParent(); all.clear(); },
  };
  return N;
}
