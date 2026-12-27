// THE SIGHT, and what you have to choose from: a few thin lines of light in the middle of the picture, only while you aim; and for a moment the row of your weapons and tools as things of light, the one in hand bright.
// Drawn as every screen of light here (labs/holo-ui/holo.js Panel), one of the sheet's dots to one of the screen's.
//   const S = makeSight()      S.aim({ on, ready, far, per, right, word, left })     each frame: far: metres to what is aimed at (null: nothing); per: it falls 1 m in so many metres (0: not at all); right: the sight is put right for this shot; left: what you have left to let go, in words; note: words beside it on a dark ground, clear of what stands in the middle (how a ballista is raised); quiet: how far is not written (a question is up, and it says it in round numbers)
//   S.row(list, now, { up, secs, has })     has: what is in each, { bow: { id: 'dart', n: 3, says: '3 sleeping darts' } }     the things you have: [id or null, ...], the one in hand; up: standing one over another (over a thumb); list null: away     S.over(x, y) -> which of them is there (canvas dots), or -1
//   S.update(dt, camera, W, H), S.draw(renderer, camera), S.warm(renderer, camera)
import * as THREE from 'three';
import { Panel } from '../../labs/holo-ui/holo.js?v=5';
import { glow, drawFrame, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=3';
import { film } from '../../labs/holo-ui/beam.js?v=10';
import { ITEMS } from '../../labs/holo-ui/logic.js?v=8';

const SIZE = 260, MID = SIZE / 2, BOX = 62;
// way (?sight=): 'A' the dot, its marks a metre apart and how far it is; 'B' a ring and nothing written; 'C' A's dot, and the way it will fly drawn in light out in the world (weapons.js)
export function makeSight({ way = 'A' } = {}) {
  const front = new THREE.Scene(), F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), A = { on: false, ready: false, far: null, per: 0, right: false, word: '', px: 20, left: '', note: '', quiet: false }; let key = '', list = [], has = {}, inKey = '', now = null, upright = false, left = 0, size = { W: 1, H: 1 }, rowAt = [0, 0], small = 1;
  const seg = (g, ...q) => { g.beginPath(); for (let i = 0; i < q.length; i += 4) { g.moveTo(q[i], q[i + 1]); g.lineTo(q[i + 2], q[i + 3]); } };
  const sight = new Panel({ w: SIZE, h: SIZE, s: 1, depth: false, order: 60, items: false, draw: (g) => {
    const c = A.ready ? '#ffffff' : INK.soft, k = A.ready ? 0.9 : 0.4, gap = A.right ? 5 : 9, l = A.right ? 9 : 11; g.globalAlpha = A.ready ? 1 : 0.75;
    if (S.way === 'B') { g.beginPath(); g.arc(MID, MID, 1.5, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.beginPath(); g.arc(MID, MID, A.right ? 9 : 14, 0, 7); glow(g, 1.4, c, k); if (A.word) write(g, A.word, MID, MID - 34, 11.5, { align: 'center', colour: '#ffffff' }); g.globalAlpha = 1; return; }
    // (the middle: a dot, and three short strokes toward it; closed up and bright once it is put right for this shot)
    g.beginPath(); g.arc(MID, MID, 1.5, 0, 7); g.fillStyle = '#ffffff'; g.fill(); seg(g, MID - gap - l, MID, MID - gap, MID, MID + gap, MID, MID + gap + l, MID, MID, MID - gap - l, MID, MID - gap); glow(g, 1.5, c, k);
    if (A.right) { g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(MID + Math.cos(i * 1.571 + 0.35) * 19, MID + Math.sin(i * 1.571 + 0.35) * 19); g.arc(MID, MID, 19, i * 1.571 + 0.35, i * 1.571 + 1.22); } glow(g, 1.3, '#ffffff', 1); }
    // (its marks: 1 m, 2 m ... under the middle, as large as a metre is out there. What it is aimed at stands on the mark it falls by, and the middle is that far above it)
    if (A.far != null && A.per > 0 && !A.right && S.way !== 'C') {
      const n = Math.min(12, Math.floor((MID - 24) / A.px)), need = A.far / A.per, most = Math.min(n, Math.max(1, Math.ceil(need + 1))), every = A.px >= 15 ? 1 : A.px >= 7.5 ? 2 : 5; seg(g, MID, MID + 7, MID, MID + 7 + 0.1); for (let i = 1; i <= most; i++) { const y = MID + i * A.px, w = i % every ? 4 : 8; seg(g, MID - w, y, MID + w, y); glow(g, 1.2, c, 0.55); if (!(i % every) && (A.px >= 11 || i % (2 * every) === 0 || every > 1)) write(g, String(i), MID - 13, y + 3.5, 7.4, { align: 'right', colour: INK.soft }); }
    }
    if (A.far != null && !A.quiet) write(g, Math.round(A.far) + ' m', MID + 27, MID + 4.8, 11.5, { colour: '#ffffff', weight: 1.1 }); if (A.left) write(g, A.left, MID + 27, MID + 19, 8.5, { colour: INK.soft }); if (A.word) write(g, A.word, MID, MID - 34, 11.5, { align: 'center', colour: '#ffffff' }); g.globalAlpha = 1;
    if (A.note) { const z = Math.min(10.5, 903 / widthOf(A.note, 10.5)), w = widthOf(A.note, z); film(g, MID + 27 + w / 2, MID + 21, w + 6, 18, 0.62); write(g, A.note, MID + 27, MID + 25, z, { colour: '#ffffff', weight: 1.05 }); }
  } }); sight.speed = 7; front.add(sight.group);
  // the row of what you have
  const titleOf = (id) => (ITEMS[id]?.name || '') + (has[id] ? ', ' + has[id].says : '');
  const row = new Panel({ w: 5 * BOX, h: BOX + 20, s: 1, depth: false, order: 62, items: true, draw: (g, P) => {
    const n = list.length; drawFrame(g, 0, 0, P.w, P.h, { cut: [12, 6, 12, 6], inner: 0, grid: 0, film: 0.5, line: 1 }); const all = [];
    list.forEach((id, i) => { const x = upright ? P.w / 2 : P.w / 2 + BOX * (i + 0.5 - n / 2), y = upright ? BOX * (i + 0.5) : BOX * 0.5, on = id === now; if (on) { g.beginPath(); g.rect(x - BOX / 2 + 5, y - BOX / 2 + 5, BOX - 10, BOX - 10); g.fillStyle = 'rgba(96, 186, 250, 0.28)'; g.fill(); glow(g, 1.3, '#ffffff', 0.8); } all.push({ key: 'w' + i, id, x, y, size: 40, hot: on }); const q = has[id]; if (q) { all.push({ key: 'a' + i, id: q.id, x: x + 19, y: y + 13, size: 17, hot: on }); write(g, String(q.n), x + 23, y - 15, 8.5, { align: 'right', colour: on ? '#ffffff' : INK.soft }); } if (!upright) write(g, String(i + 1), x - BOX / 2 + 11, y - BOX / 2 + 17, 8.5, { align: 'center', colour: on ? '#ffffff' : INK.soft }); });
    if (now && !upright) write(g, titleOf(now), P.w / 2, P.h - 9, 11, { align: 'center', colour: '#ffffff' }); P.items(all);
  } }); row.speed = 7; front.add(row.group);
  const S = {
    way, front, sight, get state() { return { ...A }; }, get rowOpen() { return row.want && list.length > 0; }, get list() { return list; },
    aim(o) { Object.assign(A, { word: '', left: '', note: '', quiet: false }, o); sight.show(A.on); },
    row(L, hand, { up = false, secs = 1.5, at = null, has: H = {} } = {}) { if (!L || !L.length) { row.show(false); left = 0; return; } const k3 = JSON.stringify(H), same = L.join() === list.join() && hand === now && up === upright && k3 === inKey; list = [...L]; has = H; inKey = k3; now = hand; upright = up; left = secs; rowAt = at || [0, 0]; const w = up ? BOX + 4 : Math.ceil(Math.max(BOX * L.length, hand ? widthOf(titleOf(hand), 11) + 26 : 0)) /* (what is written under it always fits) */, h = up ? BOX * L.length : BOX + 20; if (row.w !== w || row.h !== h) row.size(w, h); if (!same || !row.want) row.dirty = true; row.show(true); },
    over(x, y) { if (!row.want || !list.length) return -1; const [cx, cy] = S.rowSpot(), w = row.w * small, h = row.h * small; if (x < cx - w / 2 - 14 || x > cx + w / 2 + 14 || y < cy - h / 2 - 6 || y > cy + h / 2 + 6) return -1; const u = upright ? (y - cy + h / 2) / (BOX * small) : (x - cx) / (BOX * small) + list.length / 2; return Math.max(0, Math.min(list.length - 1, Math.floor(u))); },
    rowSpot() { return upright ? [rowAt[0], rowAt[1] - row.h * small / 2 - 40] : [size.W / 2, size.H - 128 - row.h * small / 2]; },
    update(dt, camera, W, H) {
      size = { W, H }; small = upright ? 1 : Math.min(1, (W - 24) / Math.max(1, row.w)); if (left > 0 && (left -= dt) <= 0) row.show(false); const s = 2 * Math.tan(camera.fov * Math.PI / 360) / H; F.set(0, 0, -1).applyQuaternion(camera.quaternion); R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion);
      const put = (P, x, y, k = 1) => { P.group.position.copy(camera.position).add(F).addScaledVector(R, (x - W / 2) * s).addScaledVector(U, (H / 2 - y) * s); P.group.quaternion.copy(camera.quaternion); P.group.scale.setScalar(s * k); };
      if (A.on || sight.group.visible) { A.px = A.far ? 1 / (A.far * s) : 20; const k2 = [A.ready, A.right, A.far == null ? '' : Math.round(A.far), Math.round(A.px * 2), A.per, A.word, A.left, A.note, !!A.quiet, S.way].join(); if (k2 !== key) { key = k2; sight.dirty = true; } put(sight, W / 2, H / 2); sight.update(dt); }
      if (row.group.visible || row.want) { put(row, ...S.rowSpot(), small); row.update(dt); }
    },
    draw(r, camera) { if (!sight.group.visible && !row.group.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(front, camera); r.autoClear = auto; },
    warm(r, camera) { S.aim({ on: true, ready: true, far: 40, per: 20 }); S.row(['spear', 'bow'], 'bow'); sight.open = row.open = 1; sight.group.visible = row.group.visible = true; S.update(0, camera, 800, 600); S.draw(r, camera); S.aim({ on: false }); S.row(null); sight.open = row.open = 0; sight.group.visible = row.group.visible = false; },
  };
  return S;
}
