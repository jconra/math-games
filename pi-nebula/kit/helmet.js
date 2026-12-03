// A SPACE SUIT'S HELMET (SUITS 1; the game's maker, 2026-12-02: "I think anyone going on the moon needs to have a helmet
// on. I made a helmet for my portfolio project that will probably work", and "You can always try making a helmet too if
// you want"). The space suits (crew.json spaceMan, spaceWoman) have none. Two to choose from (his pick):
//   'pilot'  HIS PORTFOLIO HELMET (the pilot's from the jconra.com intro film, assets/crew/helmet_pilot.glb), as he made it:
//            its dark visor and its mask are part of it, so the face is not seen
//   'made'   ONE MADE HERE from simple parts: a faceted dark shell (the station's look, his ships' and vehicles' taste:
//            chunky, dark canopy glass), a chunky neck ring, ear pods and a lamp, and a dark glass visor the face is
//            seen through
// WORN ON THE SUIT'S COLLAR RING: the helmet's bottom middle over the suit's collar ring (the crew kit's own measure of
// the collar: c.collar, the head bone's frame at rest), just over the cloth there, and as big as it must be for this
// person's head to be inside it with HELMET_FIT.clear to spare (THE INSIDE, below). It rides the Head bone, so the head
// never moves inside it; a head point bound partly to the neck (the back of the skull, low) sways a little as the head
// nods on the neck, so it is given room for that too: its share on the neck times HELMET_FIT.sway (the sweep, standing:
// 12 mm at a third on the neck, 3 mm through the shell with the room to spare alone).
// JUST BIG ENOUGH (round two; the game's maker: "The helmet should be just big enough for the head (Like the one on the far
// right). The helmet in the video looks too big"): his pilot helmet's size and place on each head the game has, in each
// space suit, worked out ahead into a file beside it (fitsFile, assets/crew/helmet_pilot.fits.json; ~/pw/space-math/
// rigs/suits-2): each the size for its head that the far-right one on his sheet is for hers (head t9, the women's suit,
// 0.4308 as made), unless that leaves a point of the head (those partly on the neck wherever every pose worn outside puts
// them: the clips; looking round, up and down; a nod) less than 8 mm inside it: then the least that gives them that (the
// file's `cannot`). Its middle is set where the head's nearest point is farthest from it. A head or suit not in the file
// is fitted as above (a head added later: the test of the file says so).
// HAIR STAYS INSIDE (the brief: "never poking out"): the hair is bound to the Head bone alone, so where each of its points
// lies in the helmet never changes: every hair triangle with a point outside THE INSIDE (or below the helmet, out of its
// opening) is left out of that person's hair, as the helmet goes on, and again each time the hair's fit is made again
// (kit/crew.js fitHair: worn.uncut() before, worn.cut() after; the Crew Lab makes a fit again). Far off (the crew kit's far copy), the hair
// inside a helmet is not drawn. The paint hair (a buzz cut's stubble) is on the head itself, inside.
// THE INSIDE: from a point in the helmet's hollow (`centre`), how far the helmet's own surface is each way, worked out
// once a helmet by casting rays at its triangles (cavity(): HELMET_FIT.lat x lon of them); a way down out of its open
// bottom meets no surface: there the inside goes down as far as the opening's edge on that side (the lowest of the
// helmet's own points round that way: its rim), and no further. A point is inside when it is nearer the centre than the
// surface (or the rim) its way is (the nearest of the four table cells round its way, so an edge is never trusted), less
// the room to spare.
//
//   const H = await loadHelmet(kind, { loader, dir })     the helmet's template (H.scene), its inside (H.cavity), its numbers
//   const worn = wearHelmet(c, H)                         on a person of the crew kit (kit/crew.js makeCrew): worn.mesh,
//                                                         worn.stats { scale, hairKept, hairCut, headOut, headPoints, base,
//                                                         table (its size from the file of fits) };
//                                                         worn.uncut() each hair its own geometry back, worn.cut() cut again
//   insideOf(H, p, scale, clear)                          a point in the helmet's own frame (unscaled): inside it?
//   cavity(positions, index, centre, { lat, lon })        the table (Float32Array lat x lon: the distance each way, 0 open)
import * as THREE from 'three';

export const HELMETS = {
  // (centre: a point in its hollow; sits: 'head' (worn on the head, its hollow's middle at the head's: the pilot helmet, made
  // so) or 'ring' (its bottom on the collar ring); sizes: the least and the most it is ever made, times as made)
  pilot: { name: 'Pilot helmet (the game\'s maker\'s, from his portfolio)', file: 'helmet_pilot.glb', cavityFile: 'helmet_pilot.cavity.json', fitsFile: 'helmet_pilot.fits.json', centre: [0, 0.5, 0], sits: 'head', sizes: [0.25, 0.6], faceSeen: false },
  made: { name: 'Space helmet (made here: faceted, dark, a visor to see the face through)', centre: [0, 0.16, 0.01], sits: 'ring', sizes: [0.85, 1.3], faceSeen: true, ring: 0.158 },
};
// THE FIT (m): the room to spare round the head inside it; how far over the collar's rim (and over the cloth round its
// ring) its bottom stands; the sizes tried (the pilot helmet's, unscaled 0.86 m across), and the table's rays; sway: the
// room more for a head point's share on the neck (times it)
export const HELMET_FIT = { clear: 0.008, over: 0.004, lat: 25, lon: 48, below: 0.03, sway: 0.045 };
// (the fit's search asks every this many head points; the size it finds is then checked on every point: on a phone the
// whole search took a third of a second a person, CPU slowed 4 times)
const FIT_EVERY = 5;

// ── THE INSIDE ────────────────────────────────────────────────────────────────────────────────────────────────────
const dirOf = (i, j, lat, lon) => { const a = -Math.PI / 2 + (i / (lat - 1)) * Math.PI, b = (j / lon) * 2 * Math.PI; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
// (the nearest of the triangles a ray from o along d meets, how far; Infinity: none)
function rayHit(P, o, d) {
  let best = Infinity;
  for (let a = 0; a < P.length; a += 9) {
    const b = a + 3, c = a + 6;
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
    const s = (e2x * qx + e2y * qy + e2z * qz) * inv; if (s > 1e-6 && s < best) best = s;
  }
  return best;
}
// P: every triangle's three points, one after another (the helmet's own frame)
export function cavity(P, centre, { lat = HELMET_FIT.lat, lon = HELMET_FIT.lon, steps = 60 } = {}) {
  const o = centre, table = new Float32Array(lat * lon);
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) { const h = rayHit(P, o, dirOf(i, j, lat, lon)); table[i * lon + j] = h < Infinity ? h : 0; }
  // (the opening's edge each way round: the lowest height at which a level ray out from the centre's line still meets the
  // helmet, going down from the centre's height in `steps` steps to its lowest point)
  let low = Infinity; for (let k = 1; k < P.length; k += 3) low = Math.min(low, P[k]);
  const rim = new Float32Array(lon).fill(o[1]);
  for (let j = 0; j < lon; j++) {
    const b = (j / lon) * 2 * Math.PI, d = [Math.sin(b), 0, Math.cos(b)];
    let missed = 0;
    for (let k = 0; k <= steps; k++) {
      const y = o[1] - (o[1] - low) * k / steps;
      if (rayHit(P, [o[0], y, o[2]], d) < Infinity) { rim[j] = y; missed = 0; } else if (++missed > 3) break;
    }
  }
  return { centre: [...centre], table: Array.from(table), lat, lon, rim: Array.from(rim) };
}
// how far the surface is the way of (x, y, z) from the centre: the nearest of the four cells round that way
export function reachOf(C, x, y, z) {
  const r = Math.hypot(x, y, z); if (r < 1e-9) return Infinity;
  const a = Math.asin(Math.max(-1, Math.min(1, y / r))), b = Math.atan2(x, z);
  const fi = ((a + Math.PI / 2) / Math.PI) * (C.lat - 1), fj = (((b / (2 * Math.PI)) * C.lon) % C.lon + C.lon) % C.lon;
  const i0 = Math.max(0, Math.min(C.lat - 1, Math.floor(fi))), i1 = Math.min(C.lat - 1, i0 + 1), j0 = Math.floor(fj) % C.lon, j1 = (j0 + 1) % C.lon;
  const cells = [C.table[i0 * C.lon + j0], C.table[i0 * C.lon + j1], C.table[i1 * C.lon + j0], C.table[i1 * C.lon + j1]];
  // (a way out of the open bottom: down to the opening's edge on that side, the higher of the two round it)
  if (cells.some((d) => d === 0)) {
    if (y >= 0 || !C.rim) return 0;
    const edge = Math.max(C.rim[j0], C.rim[j1]), down = C.centre[1] - edge;
    if (down <= 0) return 0;
    const toEdge = down * r / -y, hits = cells.filter((d) => d > 0);
    return hits.length ? Math.min(toEdge, ...hits) : toEdge;
  }
  return Math.min(...cells);
}
// (the height of the opening's edge on the side of a point, in the helmet's own frame)
export function rimAt(H, p) {
  const C = H.cavity; if (!C.rim) return 0;
  const j = Math.floor((((Math.atan2(p[0] - C.centre[0], p[2] - C.centre[2]) / (2 * Math.PI)) * C.lon) % C.lon + C.lon) % C.lon);
  return C.rim[j];
}
// a point in the helmet's own frame (as made, unscaled), the helmet worn `scale` times its size: inside it, with `clear`
// metres to spare?
export function insideOf(H, p, scale = 1, clear = HELMET_FIT.clear) {
  const C = H.cavity, x = p[0] - C.centre[0], y = p[1] - C.centre[1], z = p[2] - C.centre[2];
  return Math.hypot(x, y, z) <= reachOf(C, x, y, z) - clear / scale;
}

// ── THE TWO HELMETS ───────────────────────────────────────────────────────────────────────────────────────────────
// (every mesh's triangles in the helmet's own frame, as one list: for the inside)
function trianglesOf(root) {
  const P = []; root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, pos = g.attributes.position, I = g.index;
    const n = I ? I.count : pos.count;
    for (let k = 0; k < n; k++) { v.fromBufferAttribute(pos, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); }
  });
  return new Float32Array(P);
}
export async function loadHelmet(kind, { loader = null, dir = '' } = {}) {
  const E = HELMETS[kind]; if (!E) throw new Error('no helmet ' + kind);
  let scene;
  if (E.file) {
    const g = await loader.loadAsync(dir + E.file);
    scene = g.scene;
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; const m = o.material; if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace; if (m) m.name = 'helmet'; } });
  } else scene = madeHelmet();
  scene.name = 'helmet:' + kind;
  const box = new THREE.Box3().setFromObject(scene);
  // (its inside: worked out ahead into a file beside it (cavityFile: the pilot helmet's, ~9,500 triangles, a long moment
  // to work out on a phone), or now)
  const t0 = performance.now();
  let C = null;
  if (E.cavityFile) { try { const r = await fetch(dir + E.cavityFile); if (r.ok) C = await r.json(); } catch (e) { C = null; } }
  if (!C || C.lat !== HELMET_FIT.lat || C.lon !== HELMET_FIT.lon || String(C.centre) !== String(E.centre)) C = cavity(trianglesOf(scene), E.centre);
  // (JUST BIG ENOUGH: its size and place on each head, worked out ahead into a file beside it (fitsFile; THE FIT))
  let fits = null;
  if (E.fitsFile) { try { const r = await fetch(dir + E.fitsFile); if (r.ok) fits = (await r.json()).fits || null; } catch (e) { fits = null; } }
  const H = { kind, entry: E, scene, box, cavity: C, fits, made: !E.file };
  H.ms = Math.round(performance.now() - t0);
  return H;
}

// THE HELMET MADE HERE (metres; its bottom ring's middle at the origin, +y up, +z its front): a faceted shell, ten sides
// round, a little narrower side to side; the visor cut from its front, with dark glass in it; a chunky neck ring; an ear
// pod each side, a lamp at its right temple
export const MADE = {
  sides: 10, narrow: 0.93,
  // the shell's profile, bottom to top: [height, radius]
  profile: [[0.02, 0.15], [0.06, 0.16], [0.12, 0.165], [0.185, 0.163], [0.24, 0.15], [0.28, 0.125], [0.31, 0.088], [0.327, 0.045], [0.332, 0]],
  thick: 0.012,
  visor: { from: 0.04, to: 0.275, half: 1.2 },      // its heights, and half its width round the front (radians)
  ring: { r: 0.158, h: [-0.022, 0.028], wall: 0.022 },
  colours: { shell: '#2b3036', ring: '#16191d', trim: '#3a4048', glass: '#1b2a36', lamp: '#bfe8ff', line: '#3fd0c4' },
};
function madeHelmet() {
  const M = MADE, N = M.sides, root = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: M.colours.shell, roughness: 0.55, metalness: 0.35, flatShading: true, name: 'helmet' });
  const ringMat = new THREE.MeshStandardMaterial({ color: M.colours.ring, roughness: 0.45, metalness: 0.6, flatShading: true, name: 'helmet' });
  const trimMat = new THREE.MeshStandardMaterial({ color: M.colours.trim, roughness: 0.5, metalness: 0.5, flatShading: true, name: 'helmet' });
  const glassMat = new THREE.MeshStandardMaterial({ color: M.colours.glass, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, name: 'helmet visor' });
  const glowMat = new THREE.MeshBasicMaterial({ color: M.colours.line, name: 'helmet glow' });
  const lampMat = new THREE.MeshBasicMaterial({ color: M.colours.lamp, name: 'helmet glow' });
  // (a point on the shell at height h, angle a round from the front toward its left (+x), radius r out)
  const at = (r, h, a) => [Math.sin(a) * r * M.narrow, h, Math.cos(a) * r];
  const inVisor = (h0, h1, a0, a1) => { const am = Math.abs(Math.atan2(Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2))), hm = (h0 + h1) / 2; return hm > M.visor.from && hm < M.visor.to && am < M.visor.half; };
  // the shell, outside and inside, faceted: each band between two profile points, each side a quad; the visor's quads left
  // out of the shell and put in the glass instead; the band's rim between outside and inside where the visor cuts it
  // (the visor's bands are split at its heights so its edges are straight)
  const prof = []; for (const [h, r] of M.profile) prof.push([h, r]);
  for (const h of [M.visor.from, M.visor.to]) { const k = prof.findIndex((p) => p[0] > h); const [h0, r0] = prof[k - 1], [h1, r1] = prof[k]; prof.splice(k, 0, [h, r0 + (r1 - r0) * (h - h0) / (h1 - h0)]); }
  const outer = [], inner = [], glass = [], rim = [];
  const quad = (L, a, b, c, d) => L.push(...a, ...b, ...c, ...a, ...c, ...d);
  const step = (2 * Math.PI) / N, a0 = -Math.PI;
  for (let k = 0; k + 1 < prof.length; k++) {
    const [h0, r0] = prof[k], [h1, r1] = prof[k + 1], ri0 = Math.max(0, r0 - M.thick), ri1 = Math.max(0, r1 - M.thick);
    for (let s = 0; s < N; s++) {
      const A = a0 + s * step + step / 2, B = A + step;
      const v = inVisor(h0, h1, A, B);
      const o00 = at(r0, h0, A), o01 = at(r0, h0, B), o11 = at(r1, h1, B), o10 = at(r1, h1, A);
      if (v) { quad(glass, at(r0 - M.thick / 2, h0, A), at(r0 - M.thick / 2, h0, B), at(r1 - M.thick / 2, h1, B), at(r1 - M.thick / 2, h1, A)); continue; }
      quad(outer, o00, o01, o11, o10);
      quad(inner, at(ri0, h0, A), at(ri1, h1, A), at(ri1, h1, B), at(ri0, h0, B));
    }
  }
  // (the visor's frame: a raised band round its edge, its sides and its top and bottom)
  for (let s = 0; s < N; s++) {
    const A = a0 + s * step + step / 2, B = A + step, am = Math.abs(Math.atan2(Math.sin((A + B) / 2), Math.cos((A + B) / 2)));
    if (am > M.visor.half) continue;
    for (const h of [M.visor.from, M.visor.to]) {
      const k = prof.findIndex((p) => Math.abs(p[0] - h) < 1e-9), r = prof[k][1];
      quad(rim, at(r + 0.006, h - 0.006, A), at(r + 0.006, h - 0.006, B), at(r + 0.006, h + 0.006, B), at(r + 0.006, h + 0.006, A));
    }
  }
  const mesh = (arr, mat, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = mat !== glassMat; return m; };
  root.add(mesh(outer, shellMat, 'helmet shell'), mesh(inner, trimMat, 'helmet inside'), mesh(rim, trimMat, 'helmet visor frame'));
  const vis = mesh(glass, glassMat, 'helmet visor'); vis.renderOrder = 2; root.add(vis);
  // the neck ring: a faceted ring, twelve sides, chunky, a thin glowing line round it
  const R = M.ring, ring = new THREE.CylinderGeometry(R.r + R.wall, R.r + R.wall * 0.7, R.h[1] - R.h[0], 12, 1, true);
  const ringIn = new THREE.CylinderGeometry(R.r, R.r, R.h[1] - R.h[0], 12, 1, true);
  const ringTop = new THREE.RingGeometry(R.r, R.r + R.wall, 12); ringTop.rotateX(-Math.PI / 2); ringTop.translate(0, R.h[1], 0);
  const ringBot = new THREE.RingGeometry(R.r, R.r + R.wall * 0.7, 12); ringBot.rotateX(Math.PI / 2); ringBot.translate(0, R.h[0], 0);
  for (const g of [ring, ringIn]) g.translate(0, (R.h[0] + R.h[1]) / 2, 0);
  const ringGroup = new THREE.Group(); ringGroup.scale.set(M.narrow, 1, 1);
  for (const [g, mat] of [[ring, ringMat], [ringIn, ringMat], [ringTop, ringMat], [ringBot, ringMat]]) { const m = new THREE.Mesh(g.toNonIndexed(), mat); m.geometry.computeVertexNormals(); m.name = 'helmet ring'; m.castShadow = true; ringGroup.add(m); }
  const line = new THREE.Mesh(new THREE.CylinderGeometry(R.r + R.wall + 0.0015, R.r + R.wall + 0.0015, 0.004, 12, 1, true), glowMat); line.position.y = R.h[0] + 0.012; line.name = 'helmet glow'; ringGroup.add(line);
  root.add(ringGroup);
  // the ear pods: a squat ten-sided drum each side at the shell's widest, a dark cap on it
  for (const sx of [1, -1]) {
    const pod = new THREE.CylinderGeometry(0.034, 0.04, 0.024, 10); pod.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(pod.toNonIndexed(), trimMat); m.geometry.computeVertexNormals(); m.position.set(sx * (0.165 * M.narrow + 0.008), 0.15, -0.045); m.name = 'helmet pod'; m.castShadow = true; root.add(m);
    const cap = new THREE.CylinderGeometry(0.022, 0.022, 0.01, 10); cap.rotateZ(Math.PI / 2);
    const k = new THREE.Mesh(cap.toNonIndexed(), ringMat); k.geometry.computeVertexNormals(); k.position.set(sx * (0.165 * M.narrow + 0.024), 0.15, -0.045); k.name = 'helmet pod'; root.add(k);
  }
  // a lamp at its right temple (the wearer's right, -x): a small box, its lens glowing
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.05).toNonIndexed(), ringMat); lamp.geometry.computeVertexNormals(); lamp.position.set(-0.142, 0.255, -0.02); lamp.rotation.y = -0.35; lamp.name = 'helmet lamp'; root.add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.011, 8), lampMat); lens.position.set(-0.133, 0.255, 0.006); lens.rotation.y = -0.35; lens.name = 'helmet glow'; root.add(lens);
  return root;
}

// ── WORN ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// (a skinned mesh's point i, as bound, in its Head bone's frame: the bind matrix, then the Head bone's inverse; for the
// hair, bound to that bone alone, that is where it is in every pose)
function inHead(m, hi, i, out) { out.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[hi]); return out; }
const ownOf = (m, hi, i) => { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k); return w; };

// where the helmet sits on this person, in the Head bone's frame: its bottom's middle over the collar ring, and its size
export function fitOf(c, H) {
  const C = c.collar, F = HELMET_FIT, E = H.entry;
  // (the collar's ring: its rim's highest, its middle there; none measured: under the head's own middle, at the neck)
  let ring = [0, -0.02, -0.03];
  if (C && C.rim) {
    const rims = Array.from(C.rim).filter((v) => v > -Infinity);
    if (rims.length) { const top = Math.max(...rims), k = Math.max(0, Math.min(C.ny - 1, Math.round((top - C.y0) / C.step))); ring = [C.cx[k], top, C.cz[k]]; }
  }
  // JUST BIG ENOUGH (the game's maker: "The helmet should be just big enough for the head (Like the one on the far
  // right)"): a head and suit the helmet's file of fits has (H.fits, worked out ahead from the head in every pose worn
  // outside: assets/crew/helmet_pilot.fits.json) wears it as that says; any other is fitted here, below
  const R = c.recipe || {}, T = H.fits && H.fits[R.head + '|' + R.suit];
  if (T) return { scale: T.scale, base: [...T.base], ring, mid: null, points: 0, table: true };
  // (the head's points (bound to the Head bone more than not), in its frame, and their box's middle)
  const head = c.meshes.head, v = new THREE.Vector3(), pts = [], ws = [], box = new THREE.Box3();
  if (head && head.isSkinnedMesh) {
    const hi = head.skeleton.bones.indexOf(c.bones.Head); let w;
    for (let i = 0; i < head.geometry.attributes.position.count; i++) if ((w = ownOf(head, hi, i)) >= 0.6) { inHead(head, hi, i, v); pts.push(v.x, v.y, v.z); ws.push(w); if (v.y > ring[1]) box.expandByPoint(v); }
  }
  const mid = box.isEmpty() ? [0, 0.11, -0.015] : box.getCenter(new THREE.Vector3()).toArray();
  // (does it fit at this size, its own origin (its bottom's middle) at `o` in the head's frame: every head point above the
  // opening's edge on its side (and F.below over it: the neck under the opening is not asked to be) inside, room to spare)
  // (the search asks every `every`-th point only (a phone's time: FIT_EVERY), the size found then checked on them all and
  // grown a little at a time until they all are inside)
  const fits = (s, o, every = 1) => {
    for (let i = 0; i < pts.length; i += 3 * every) {
      const p = [(pts[i] - o[0]) / s, (pts[i + 1] - o[1]) / s, (pts[i + 2] - o[2]) / s];
      if (p[1] < rimAt(H, p) + F.below / s) continue;
      if (!insideOf(H, p, s, F.clear + (1 - ws[i / 3]) * F.sway)) return false;
    }
    return true;
  };
  const least = (o, every = FIT_EVERY) => { let lo = E.sizes[0], hi = E.sizes[1]; if (fits(lo, o(lo), every)) return lo; if (!fits(hi, o(hi), every)) return hi; for (let it = 0; it < 12; it++) { const m = (lo + hi) / 2; if (fits(m, o(m), every)) hi = m; else lo = m; } return hi; };
  const sure = (b, o) => { let s = b.scale; for (let k = 0; k < 40 && !fits(s, o(s)); k++) s = Math.min(E.sizes[1], s * 1.005); return { scale: s, base: o(s) }; };
  let best = null;
  if (E.sits === 'ring') {
    // ON THE RING: its bottom's middle over the collar's ring, or forward of it toward the face as far as the collar's ring
    // still lies inside its own (the collar's top all round, inside its ring's inside, 5 mm to spare); the smallest
    const rimPts = [];
    if (C && C.wall) { const k = Math.max(0, Math.min(C.ny - 1, Math.round((ring[1] - C.y0) / C.step))); C.wall[k].forEach((r, j) => { if (r < Infinity) { const th = -Math.PI + (j + 0.5) * 2 * Math.PI / C.nt; rimPts.push([C.cx[k] + r * Math.sin(th), C.cz[k] + r * Math.cos(th)]); } }); }
    const holds = (s, o) => rimPts.every(([x, z]) => Math.hypot((x - o[0]) / (s * MADE.narrow), (z - o[2]) / s) <= E.ring - 0.005 / s);
    let bestO = null;
    for (const dz of [0, 0.01, 0.02, 0.03, 0.04]) {
      const o = () => [ring[0], ring[1] + F.over, ring[2] + dz], s = least(o);
      if (!holds(s, o())) continue;
      if (!best || s < best.scale - 1e-3) { best = { scale: s, base: o() }; bestO = o; }
    }
    if (!best) { bestO = () => [ring[0], ring[1] + F.over, ring[2]]; best = { scale: least(bestO), base: bestO() }; }
    best = sure(best, bestO);
  } else {
    // ON THE HEAD (a helmet made to be worn on a head, his pilot helmet): its hollow's middle at the head's, moved a little
    // up or down and back or forth to the place it fits smallest; then, of those near the least, the lowest-reaching (its
    // bottom nearest the ring)
    let bestO = null;
    for (const dy of [-0.04, -0.02, 0, 0.02]) for (const dz of [-0.02, 0, 0.02]) {
      const o = (s) => [mid[0] - E.centre[0] * s, mid[1] + dy - E.centre[1] * s, mid[2] + dz - E.centre[2] * s];
      const s = least(o), b = o(s);
      if (!best || s < best.scale - 1e-3 || (Math.abs(s - best.scale) <= 1e-3 && Math.abs(b[1] - ring[1]) < Math.abs(best.base[1] - ring[1]))) { best = { scale: s, base: b }; bestO = o; }
    }
    best = sure(best, bestO);
  }
  return { ...best, ring, mid, points: pts.length / 3, table: false };
}

export function wearHelmet(c, H) {
  const t0 = performance.now(), fit = fitOf(c, H), s = fit.scale;
  const mesh = H.scene.clone(true);
  mesh.position.set(...fit.base); mesh.scale.setScalar(s);
  // (each person's own materials (the textures shared): the game patches a person's materials for the light they stand
  // in, src/planet/inside.js, which a material shared by many would take again and again)
  const mats = [];
  mesh.traverse((o) => { o.userData.helmet = true; if (o.isMesh) { o.material = o.material.clone(); mats.push(o.material); } });
  c.bones.Head.add(mesh);
  // HAIR STAYS INSIDE: each hair mesh's triangles with a point outside the helmet's inside left out of this person's hair;
  // again whenever the hair's fit is made again (its points moved: kit/crew.js fitHair uncuts, fits, cuts)
  const v = new THREE.Vector3(), stats = { scale: +s.toFixed(4), base: fit.base.map((x) => +x.toFixed(4)), ring: fit.ring.map((x) => +x.toFixed(4)), table: !!fit.table, headPoints: fit.points, headOut: 0, hairKept: 0, hairCut: 0 };
  const local = (p) => [(p.x - fit.base[0]) / s, (p.y - fit.base[1]) / s, (p.z - fit.base[2]) / s];
  const hairs = []; c.root.traverse((o) => { if (o.isSkinnedMesh && o.userData.part === 'hair') hairs.push(o); });
  const cutOf = new Map();   // (a hair mesh -> { from: the geometry it was cut from, own: the cut one it wears })
  function uncut() {
    for (const [m, { from, own }] of cutOf) {
      if (m.geometry !== own) continue;
      m.geometry = from;
      // (its attributes are the hair's own (shared): taken off it first, so only its own index goes with it)
      for (const k of own.userData.fitShared) own.deleteAttribute(k);
      own.dispose();
    }
    cutOf.clear();
  }
  function cut() {
    uncut();
    stats.hairKept = 0; stats.hairCut = 0;
    for (const m of hairs) {
      const hi = m.skeleton.bones.indexOf(c.bones.Head), g = m.geometry, n = g.attributes.position.count, ok = new Uint8Array(n);
      for (let i = 0; i < n; i++) ok[i] = insideOf(H, local(inHead(m, hi, i, v)), s, 0.003) ? 1 : 0;
      const I = g.index, cnt = I ? I.count : n, keep = [];
      for (let t = 0; t + 2 < cnt; t += 3) {
        const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, d = I ? I.getX(t + 2) : t + 2;
        if (ok[a] && ok[b] && ok[d]) keep.push(a, b, d);
      }
      stats.hairKept += keep.length / 3; stats.hairCut += (cnt - keep.length) / 3;
      // (the person's own geometry: the part's attributes shared, an index of its own)
      const g2 = new THREE.BufferGeometry();
      for (const k of Object.keys(g.attributes)) g2.setAttribute(k, g.getAttribute(k));
      g2.userData.fitShared = Object.keys(g.attributes);
      g2.setIndex(keep.length ? new THREE.BufferAttribute(n > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1) : null);
      if (!keep.length) g2.setDrawRange(0, 0);
      g2.boundingSphere = g.boundingSphere; g2.boundingBox = g.boundingBox;
      m.geometry = g2; cutOf.set(m, { from: g, own: g2 });
    }
  }
  cut();
  // (the head's own points, for the rigs: how many above the opening are outside the helmet (none, by its size))
  if (c.meshes.head && c.meshes.head.isSkinnedMesh) {
    const head = c.meshes.head, hi = head.skeleton.bones.indexOf(c.bones.Head);
    for (let i = 0; i < head.geometry.attributes.position.count; i++) {
      if (ownOf(head, hi, i) < 0.6) continue;
      inHead(head, hi, i, v); const p = local(v); if (p[1] < rimAt(H, p) + HELMET_FIT.below / s) continue;
      if (!insideOf(H, p, s, 0)) stats.headOut++;
    }
  }
  // FAR OFF, the hair inside a helmet not drawn (the far copy has its own triangles, not cut)
  const setFar0 = c.setFar, dispose0 = c.dispose;
  c.setFar = (on) => { setFar0(on); for (const m of hairs) m.visible = !on; };
  c.dispose = () => { mesh.removeFromParent(); for (const m of mats) m.dispose(); dispose0(); };
  stats.ms = Math.round(performance.now() - t0);
  c.helmet = { kind: H.kind, mesh, stats, faceSeen: !!H.entry.faceSeen, cut, uncut };
  return c.helmet;
}
