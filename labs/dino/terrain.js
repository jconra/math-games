// THE GROUND, THE SEA AND THE FRESH WATER in three.js, from land.js's arrays. The island's pieces are made at the step
// their distance calls for (every cell near, every second, fourth or eighth further off), kept once made, and drawn
// with the Erosion Lab's colours lit by the sun. The sea is one wide plane at the land file's sea level; rivers and
// lakes one surface at their own water level.
import * as THREE from 'three';
import { CHUNK, chunkArrays, waterArrays, forestCount, looks, groundMaps, morphArrays, morphBand, GROUND_STEPS } from './land.js?v=3';
import { makeGroundLook } from './groundTex.js?v=3';

// (round twelve: the sea floor's colour fades to the deep water's, by half every FLOOR_FADE metres of water over it (linear
// colour); over water shallower than CLEAR_TO metres the sea sheet is no more solid than SEA_MOST, so near the shore what
// swims under it shows through; over deeper water no more solid than DEEP_MOST, so a swimmer near the surface shows
// there too (the swimmers and the floor darken with their own depth, sea.js `patch`, so the sheet need not hide them). Pieces of sea floor deeper than HIDE_UNDER are drawn only when the camera is under the water; from
// above, one plain sheet of the deep water's colour lies ABYSS metres down instead, out to the horizon (sea.js colours it))
const DEEP = [0.0017, 0.0144, 0.0242], FLOOR_FADE = 14, SHORE_MOST = 0.32, SEA_MOST = 0.42, DEEP_MOST = 0.55, CLEAR_TO = 30, HIDE_UNDER = 60, ABYSS = 45;
// the steps by distance (m from the eye to the piece's nearest point), for each quality
const STEPS = GROUND_STEPS;
// (DINO VIEW 1: a piece never changes in a block. Each piece made at a step carries the next coarser step's look at every
// corner (land.js morphArrays), and the drawing slides each corner over to it by the corner's own distance from the eye,
// in the band land.js morphBand gives, so by the time the piece changes step it already looks exactly like the coarser one)
const MORPH_HEAD = `attribute vec4 gmA; attribute vec3 gmNor; attribute vec3 gmCol; attribute vec4 gmMix;
float groundMorph() { if (gmA.z <= 0.0) return 0.0; vec2 w = (modelMatrix * vec4(position, 1.0)).xz; return smoothstep(gmA.y, gmA.z, distance(w, cameraPosition.xz)); }
`;
function morphLook(m) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + MORPH_HEAD)
      .replace('#include <color_vertex>', '#include <color_vertex>\nfloat gMorph = groundMorph();\n#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb, gmCol, gMorph);\n#endif')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, gmNor, gMorph));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = mix(transformed.y, gmA.x, gMorph);')
      .replace('vGMix = groundMix;', 'vGMix = mix(groundMix, gmMix, gMorph);');
  };
  m.customProgramCacheKey = () => 'gmorph|' + (prevKey ? prevKey.call(m) : '');
  m.needsUpdate = true;
}

// (DINO GROUND 1: `renderer` given and `textured` on, the ground wears groundTex.js's texture; `?ground=0` leaves it plain)
export function makeGround(L, scene, { tier = 'normal', shadows = true, renderer = null, textured = true } = {}) {
  const C = looks(), forest = forestCount(L), per = Math.ceil(L.n / CHUNK), pieces = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const look = renderer && textured ? makeGroundLook({ renderer, tier, sea: L.sea }) : null, maps = look ? groundMaps(L, forest) : undefined;
  if (look) look.dress(mat);
  morphLook(mat);
  const group = new THREE.Group(); group.name = 'ground'; scene.add(group);
  for (let cj = 0; cj < per; cj++) for (let ci = 0; ci < per; ci++) {
    // (round twelve: every piece, the sea floor's too: the sea's animals swim over it, seen through the water and from under it)
    const probe = chunkArrays(L, ci, cj, 8, C, null, false);
    pieces.push({ ci, cj, lo: probe.lo, hi: probe.hi, centre: probe.centre, radius: probe.radius, made: new Map(), mesh: null, step: 0 });
  }
  function meshOf(p, step) {
    let m = p.made.get(step);
    if (!m) {
      const a = chunkArrays(L, p.ci, p.cj, step, C, forest, true, maps), g = new THREE.BufferGeometry();
      deepen(p, a);
      // (the next coarser step's look at every corner, and the band it is slid over to it in; the coarsest none)
      const k = steps.findIndex((s) => s[1] === step), band = k >= 0 ? morphBand(steps, step, p.radius, a.flat) : null, V = a.pos.length / 3, gmA = new Float32Array(V * 4);
      let mo = null;
      if (band) { const c = chunkArrays(L, p.ci, p.cj, steps[k + 1][1], C, forest, true, maps); deepen(p, c); mo = morphArrays(a, c); for (let v = 0; v < V; v++) { gmA[v * 4] = mo.y[v]; gmA[v * 4 + 1] = band[0]; gmA[v * 4 + 2] = band[1]; } }
      g.setAttribute('gmA', new THREE.BufferAttribute(gmA, 4)); g.setAttribute('gmNor', new THREE.BufferAttribute(mo ? mo.nor : new Float32Array(V * 3), 3)); g.setAttribute('gmCol', new THREE.BufferAttribute(mo ? mo.col : new Float32Array(V * 3), 3));
      if (a.mix) g.setAttribute('gmMix', new THREE.BufferAttribute(mo && mo.mix ? mo.mix : new Float32Array(V * 4), 4));
      g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3)); if (a.mix) g.setAttribute('groundMix', new THREE.BufferAttribute(a.mix, 4));
      g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...a.centre), a.radius);
      m = new THREE.Mesh(g, mat); m.receiveShadow = shadows; m.matrixAutoUpdate = false; m.userData.tris = a.tris; p.made.set(step, m);
    }
    return m;
  }
  // (under the sea the light fades with depth: the sea floor takes on the deep water's colour, the deeper the more)
  function deepen(p, a) { if (p.lo < L.sea) for (let i = 0; i < a.pos.length; i += 3) { const d = L.sea - a.pos[i + 1]; if (d <= 0) continue; const f = 1 - Math.exp(-d * 0.693 / FLOOR_FADE); a.col[i] += (DEEP[0] - a.col[i]) * f; a.col[i + 1] += (DEEP[1] - a.col[i + 1]) * f; a.col[i + 2] += (DEEP[2] - a.col[i + 2]) * f; } }
  let steps = STEPS[tier] || STEPS.normal, budget = 2;   // (pieces made a frame at most, nearest first; far ones wait a frame or two)
  const v = new THREE.Vector3();
  function update(eye) {
    let made = 0, tris = 0;
    const want = pieces.map((p) => { v.set(...p.centre); const d = Math.max(0, Math.hypot(v.x - eye.x, v.z - eye.z) - p.radius * 0.75); let s = 8; for (const [dd, st] of steps) if (d < dd) { s = st; break; } return [d, p, s]; }).sort((a, b) => a[0] - b[0]);
    const above = eye.y > L.sea; abyss.visible = above;
    for (const [, p, s] of want) {
      if (above && p.hi < L.sea - HIDE_UNDER) { if (p.mesh) p.mesh.visible = false; continue; }
      if (p.mesh) p.mesh.visible = true;
      let st = s;
      if (!p.made.has(s)) { if (made < budget || !p.mesh) { made++; } else st = p.step || 8; }
      if (st !== p.step || !p.mesh) { const m = meshOf(p, st); if (p.mesh) group.remove(p.mesh); group.add(m); p.mesh = m; p.step = st; }
      tris += p.mesh.userData.tris;
      // (fine steps of pieces now far away are let go, to keep memory down)
      if (p.made.size > 2) for (const [k, m] of p.made) if (k < st && k !== 8) { m.geometry.dispose(); p.made.delete(k); }
    }
    return tris;
  }
  // the sea, and the rivers and lakes
  // (the sea: one sheet out to the horizon, see-through over the shallows and solid over the deep, each corner's share
  // by the depth under it, so the sand shows in the shallows and the sea floor's pieces never show their edges)
  const xs = [-30000, -12000, -5000]; for (let x = -L.world / 2; x <= L.world / 2 + 1e-6; x += L.cell * 8) xs.push(x); xs.push(5000, 12000, 30000);
  const N = xs.length, sp = new Float32Array(N * N * 3), sc = new Float32Array(N * N * 4), si = [];
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
    const v = b * N + a, x = xs[a], z = xs[b], inside = Math.abs(x) <= L.world / 2 && Math.abs(z) <= L.world / 2;
    const d = inside ? L.sea - L.heightAt(Math.max(-L.world / 2 + 1, Math.min(L.world / 2 - 1, x)), Math.max(-L.world / 2 + 1, Math.min(L.world / 2 - 1, z))) : 1e9;
    sp[v * 3] = x; sp[v * 3 + 1] = L.sea; sp[v * 3 + 2] = z; sc[v * 4] = sc[v * 4 + 1] = sc[v * 4 + 2] = 1; sc[v * 4 + 3] = d < CLEAR_TO ? SHORE_MOST + (SEA_MOST - SHORE_MOST) * d / CLEAR_TO : Math.min(DEEP_MOST, SEA_MOST + (DEEP_MOST - SEA_MOST) * (d - CLEAR_TO) / CLEAR_TO);
  }
  for (let b = 0; b < N - 1; b++) for (let a = 0; a < N - 1; a++) { const v = b * N + a; si.push(v, v + N, v + 1, v + 1, v + N, v + N + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 4)); sg.setIndex(si); sg.computeVertexNormals();
  // (round twelve: the shine is a soft path of light under a low sun or the moon; sea.js fades it out as the sun climbs, since a
  // flat sea mirrors a high sun as one pale disc)
  const seaMat = new THREE.MeshPhongMaterial({ color: 0x1f5a74, specular: 0x6d8a99, shininess: 60, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const sea = new THREE.Mesh(sg, seaMat); sea.renderOrder = 1; sea.receiveShadow = false; sea.frustumCulled = false; scene.add(sea);
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05202b }));
  abyss.position.y = L.sea - ABYSS; abyss.frustumCulled = false; scene.add(abyss);
  const w = waterArrays(L), wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(w.pos, 3)); wg.setIndex(new THREE.BufferAttribute(w.index, 1)); wg.computeVertexNormals();
  const fresh = new THREE.Mesh(wg, new THREE.MeshPhongMaterial({ color: 0x2f6a72, specular: 0x8aa0a0, shininess: 80, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  fresh.position.y = 0.15; fresh.renderOrder = 1; scene.add(fresh);
  // (setTier: each piece's coarser look and its band follow the steps, so every piece is made again)
  return { update, group, sea, abyss, fresh, pieces, look, material: mat, setTier(t) { steps = STEPS[t] || STEPS.normal; if (look) look.setTier(t); for (const p of pieces) { for (const m of p.made.values()) m.geometry.dispose(); p.made.clear(); if (p.mesh) group.remove(p.mesh); p.mesh = null; p.step = 0; } }, setShadows(on) { for (const p of pieces) for (const m of p.made.values()) m.receiveShadow = on; } };
}
// the ground's height under a point (the sea's level over the sea), for the camera and the animals
// (for the camera: over a river or a lake, its water's surface)
// (round twelve: the sea floor under a point, or the ground, or a river's or a lake's water: for a camera that may go under the sea)
export const seabedAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, isFinite(w) ? w : -1e9); };
export const groundAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, L.sea, isFinite(w) ? w : -1e9); };
