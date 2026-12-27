// THE NAMES OVER THEIR HEADS while everyone at the table is looked at on the slides that ask who you are: who they are and their title in light, the one who is offered lit, with a small arrow
// down to them; one press then takes that one, so nobody is taken unseen. Asked for by start.js once the first picture is up. (Out on the island the marker over your partner is
// labs/holo-ui/over.js's; this is the same light, without the island's screen that one needs.)
//   const N = makeTags({ parent })       parent: the room's own group, so everything here is in the plan's metres
//   N.step(dt, { P (pick.js), eye, fov, W, H, on, head(id) -> [x, y, z] or null })     each frame       N.hit(o, d) -> id: whose name a line of the plan meets
import * as THREE from 'three';
const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif', W0 = 512, H0 = 224, DPR = 2;
// px: a name's height on the screen, by the window's (least, most); up: metres over the middle of the face its foot is; off: how much of its light one that is not offered keeps
export const TAG = { px: [42, 0.076, 80], up: 0.2, off: 0.62, fade: 0.25 };
export function makeTags({ parent }) {
  const all = new Map(), group = new THREE.Group(); group.name = 'names over the table'; parent.add(group); let drift = 0;
  const make = (id) => { const c = document.createElement('canvas'); c.width = W0; c.height = H0; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }), s = new THREE.Sprite(m); s.center.set(0.5, 0); s.renderOrder = 60; s.visible = false; group.add(s); const T = { id, c, t, m, s, as: '', k: 0, wide: 0 }; all.set(id, T); return T; };
  function draw(T, name, title, lit) {
    const g = T.c.getContext('2d'); g.clearRect(0, 0, W0, H0); let px = 78; g.font = `600 ${px}px ${FONT}`; const m = g.measureText(name).width; if (m > 440) { px *= 440 / m; g.font = `600 ${px}px ${FONT}`; } const a = g.measureText(name).width; g.font = `400 40px ${FONT}`; const b = title ? g.measureText(title).width : 0, w = Math.min(W0 - 12, Math.max(a, b) + 64), x = (W0 - w) / 2; T.wide = w / W0;
    g.beginPath(); g.moveTo(x + 18, 8); g.lineTo(x + w, 8); g.lineTo(x + w, 158); g.lineTo(x + w - 18, 176); g.lineTo(x, 176); g.lineTo(x, 26); g.closePath(); g.fillStyle = lit ? 'rgba(12,62,98,.86)' : 'rgba(4,20,34,.66)'; g.fill(); g.strokeStyle = lit ? '#ffffff' : 'rgba(110,205,255,.75)'; g.lineWidth = lit ? 6 : 3; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#f4fbff'; g.font = `600 ${px}px ${FONT}`; g.fillText(name, W0 / 2, title ? 92 : 120); if (title) { g.fillStyle = lit ? '#d6f0ff' : '#a9d8f2'; g.font = `400 40px ${FONT}`; g.fillText(title, W0 / 2, 148); }
    if (lit) { g.beginPath(); g.moveTo(W0 / 2 - 22, 190); g.lineTo(W0 / 2, 214); g.lineTo(W0 / 2 + 22, 190); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.stroke(); } T.t.needsUpdate = true;
  }
  const N = {
    group, step(dt, { P, eye, fov, W, H, on, head }) {
      drift += dt; const ids = P.rules.pick, tall = Math.max(TAG.px[0], Math.min(TAG.px[2], H * TAG.px[1])) * H0 / 176, per = 2 * Math.tan(fov * Math.PI / 360) / H;
      for (const id of ids) {
        const h = head(id), T = all.get(id) || (h ? make(id) : null); if (!T) continue; const you = P.turn === 'partner' && id === P.who.me, lit = id === P.id, L = P.look(id), as = [L.name, you ? 'You' : L.title, lit].join('\n'); if (as !== T.as) { T.as = as; draw(T, L.name, you ? 'You' : L.title, lit); }
        T.k = Math.max(0, Math.min(1, T.k + (on && h ? dt : -dt) / TAG.fade)); T.s.visible = T.k > 0; if (!h || !T.s.visible) continue; const d = Math.hypot(h[0] - eye[0], h[1] - eye[1], h[2] - eye[2]), size = tall * per * d * (lit ? 1.12 : 1);
        T.s.position.set(h[0], h[1] + TAG.up + (lit ? 0.02 * Math.sin(drift * 2.4) : 0), h[2]); T.s.scale.set(size * W0 / H0, size, 1); T.s.renderOrder = lit ? 61 : 60; T.m.opacity = T.k * (lit ? 1 : you ? 0.5 : 0.85); T.at = [h[0], h[1] + TAG.up + size * 0.6, h[2], size * T.wide * W0 / H0 / 2, size * 0.4]; T.can = !you;
      }
    },
    hit(o, d) { let best = null; for (const T of all.values()) { if (!(T.k > 0.6) || !T.at || !T.can) continue; const [x, y, z, w, h] = T.at, t = (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2]; if (t < 0.2) continue; const px = o[0] + d[0] * t - x, pz = o[2] + d[2] * t - z; if (Math.hypot(px, pz) < w && Math.abs(o[1] + d[1] * t - y) < h && (!best || t < best.t)) best = { t, id: T.id }; } return best?.id || null; },
    dispose() { for (const T of all.values()) { T.t.dispose(); T.m.dispose(); } group.removeFromParent(); all.clear(); },
  };
  return N;
}
