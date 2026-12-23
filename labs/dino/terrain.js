// THE GROUND, THE SEA AND THE FRESH WATER in three.js, from land.js's arrays. The island's pieces are made at the step
// their distance calls for (every cell near, every second, fourth or eighth further off), kept once made, and drawn
// with the Erosion Lab's colours lit by the sun. The sea is one wide plane at the land file's sea level; rivers and
// lakes one surface at their own water level.
import * as THREE from 'three';
import { CHUNK, chunkArrays, waterArrays, forestCount, looks, groundMaps, morphArrays, morphBand, GROUND_STEPS } from './land.js?v=6';
import { SHADE_GLSL, ROCK } from '../erosion/rocklook.js?v=1';
import { makeGroundLook } from './groundTex.js?v=7';
import { makeWater } from './water.js?v=2';
import { shoreGround, joinStreams, sinkBanks } from './waterland.js?v=2';

// (DINO SEA 1: the sea's floor and its swimmers take the water's colour by their own depth, in their own shaders (water.js), and the
// surface is one sheet over them. Pieces of sea floor deeper than HIDE_UNDER are drawn only when the camera is under the water; from
// above, one plain sheet of the deep water's colour lies ABYSS metres down instead, out to the horizon (sea.js colours it))
const HIDE_UNDER = 60, ABYSS = 45;
// the steps by distance (m from the eye to the piece's nearest point), for each quality
const STEPS = GROUND_STEPS;
// (DINO VIEW 1: a piece never changes in a block. Each piece made at a step carries the next coarser step's look at every
// corner (land.js morphArrays), and the drawing slides each corner over to it by the corner's own distance from the eye,
// in the band land.js morphBand gives, so by the time the piece changes step it already looks exactly like the coarser one)
const MORPH_HEAD = `attribute vec4 gmA; attribute vec3 gmNor; attribute vec3 gmCol; attribute vec4 gmMix; attribute vec4 gTone;
uniform vec2 rockK; varying float vRockTone;
// (DINO VIEW 4: the rock as pale or dark as the dials say, in broad stretches: labs/erosion/rocklook.js's sum, by corner. t: how
// much of the corner's colour is rock, and the broad noise there; the vertex colour is the pale rock's)
${SHADE_GLSL}vec3 rockAt(vec2 t) { return 1.0 - t.x * (1.0 - pow(rockShade(t.y, rockK), vec3(2.2))); }
float groundMorph() { if (gmA.z <= 0.0) return 0.0; vec2 w = (modelMatrix * vec4(position, 1.0)).xz; return smoothstep(gmA.y, gmA.z, distance(w, cameraPosition.xz)); }
`;
function morphLook(m, rockK) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.rockK = rockK; sh.fragmentShader = '#define ROCK_TONE vRockTone\nvarying float vRockTone;\n' + sh.fragmentShader;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + MORPH_HEAD)
      .replace('#include <color_vertex>', '#include <color_vertex>\nfloat gMorph = groundMorph();\n#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb * rockAt(gTone.xy), gmCol * rockAt(gTone.zw), gMorph);\n#endif\nvRockTone = rockAt(vec2(1.0, mix(gTone.y, gTone.w, gMorph))).g;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, gmNor, gMorph));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = mix(transformed.y, gmA.x, gMorph);')
      .replace('vGMix = groundMix;', 'vGMix = mix(groundMix, gmMix, gMorph);');
  };
  m.customProgramCacheKey = () => 'gmorph|' + (prevKey ? prevKey.call(m) : '');
  m.needsUpdate = true;
}

// (DINO GROUND 1: `renderer` given and `textured` on, the ground wears groundTex.js's texture; `?ground=0` leaves it plain)
export function makeGround(L, scene, { tier = 'normal', shadows = true, renderer = null, textured = true, sky = {} } = {}) {
  const C = looks(), forest = forestCount(L), per = Math.ceil(L.n / CHUNK), pieces = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const water = makeWater({ L, sky, forest, tier }), look = renderer && textured ? makeGroundLook({ renderer, tier, sea: L.sea, water }) : null, maps = look ? groundMaps(L, forest) : undefined;
  if (look) look.dress(mat);
  // (the rock's tone and variance now: main.js's two dials, setRock below)
  const rock = { ...ROCK }, rockK = { value: new THREE.Vector2(rock.tone, rock.vary) };
  morphLook(mat, rockK); water.seen(mat, true);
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
      shoreGround(L, a, C); if (step === 1) joinStreams(L, a, (a.ni - 1) * (a.nj - 1)); else sinkBanks(L, a, step);
      // (the next coarser step's look at every corner, and the band it is slid over to it in; the coarsest none)
      const k = steps.findIndex((s) => s[1] === step), band = k >= 0 ? morphBand(steps, step, p.radius, a.flat) : null, V = a.pos.length / 3, gmA = new Float32Array(V * 4);
      let mo = null;
      if (band) { const c = chunkArrays(L, p.ci, p.cj, steps[k + 1][1], C, forest, true, maps); shoreGround(L, c, C); sinkBanks(L, c, steps[k + 1][1]); mo = morphArrays(a, c); for (let v = 0; v < V; v++) { gmA[v * 4] = mo.y[v]; gmA[v * 4 + 1] = band[0]; gmA[v * 4 + 2] = band[1]; } }
      g.setAttribute('gmA', new THREE.BufferAttribute(gmA, 4)); g.setAttribute('gmNor', new THREE.BufferAttribute(mo ? mo.nor : new Float32Array(V * 3), 3)); g.setAttribute('gmCol', new THREE.BufferAttribute(mo ? mo.col : new Float32Array(V * 3), 3));
      const tn = new Uint8Array(V * 4); for (let v = 0; v < V; v++) { tn[v * 4] = Math.round(255 * a.tone[v * 2]); tn[v * 4 + 1] = Math.round(255 * a.tone[v * 2 + 1]); if (mo) { tn[v * 4 + 2] = Math.round(255 * mo.tone[v * 2]); tn[v * 4 + 3] = Math.round(255 * mo.tone[v * 2 + 1]); } }
      g.setAttribute('gTone', new THREE.BufferAttribute(tn, 4, true));
      if (a.mix) g.setAttribute('gmMix', new THREE.BufferAttribute(mo && mo.mix ? mo.mix : new Float32Array(V * 4), 4));
      g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3)); if (a.mix) g.setAttribute('groundMix', new THREE.BufferAttribute(a.mix, 4));
      g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...a.centre), a.radius);
      m = new THREE.Mesh(g, mat); m.receiveShadow = shadows; m.matrixAutoUpdate = false; m.userData.tris = a.tris; p.made.set(step, m);
    }
    return m;
  }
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
  // (the sea: one flat sheet out to the horizon; water.js works out at each spot what it shows. In squares, not one great
  // one, so a spot's place on it stays exact near the eye)
  const xs = [-30000, -12000, -5000]; for (let x = -L.world / 2; x <= L.world / 2 + 1e-6; x += L.cell * 32) xs.push(x); xs.push(5000, 12000, 30000);
  const N = xs.length, sp = new Float32Array(N * N * 3), si = [];
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const v = b * N + a; sp[v * 3] = xs[a]; sp[v * 3 + 1] = L.sea; sp[v * 3 + 2] = xs[b]; }
  for (let b = 0; b < N - 1; b++) for (let a = 0; a < N - 1; a++) { const v = b * N + a; si.push(v, v + N, v + 1, v + 1, v + N, v + N + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(si);
  const sea = new THREE.Mesh(sg, water.sea()); sea.renderOrder = 1; sea.frustumCulled = false; scene.add(sea); scene.add(water.spray.points);
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05202b }));
  abyss.position.y = L.sea - ABYSS; abyss.frustumCulled = false; scene.add(abyss);
  const w = waterArrays(L); joinStreams(L, w); const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(w.pos, 3)); wg.setIndex(new THREE.BufferAttribute(w.index, 1)); 
  const fresh = new THREE.Mesh(wg, water.fresh(wg));
  fresh.position.y = 0.15; fresh.renderOrder = 1; scene.add(fresh);
  // (setTier: each piece's coarser look and its band follow the steps, so every piece is made again)
  // setRock: the rock's tone and variance, 0..1 (the ground at once; the water's mirror of the hills when the dial has come to rest)
  let rockWait = 0;
  function setRock(k, v) { rock[k] = v; rockK.value.set(rock.tone, rock.vary); clearTimeout(rockWait); rockWait = setTimeout(() => water.setRock(rock), 400); }
  return { update, group, sea, abyss, fresh, water, pieces, look, material: mat, rock, setRock, setTier(t) { steps = STEPS[t] || STEPS.normal; if (look) look.setTier(t); water.setTier(t); for (const p of pieces) { for (const m of p.made.values()) m.geometry.dispose(); p.made.clear(); if (p.mesh) group.remove(p.mesh); p.mesh = null; p.step = 0; } }, setShadows(on) { for (const p of pieces) for (const m of p.made.values()) m.receiveShadow = on; } };
}
// the ground's height under a point (the sea's level over the sea), for the camera and the animals
// (for the camera: over a river or a lake, its water's surface)
// (round twelve: the sea floor under a point, or the ground, or a river's or a lake's water: for a camera that may go under the sea)
export const seabedAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, isFinite(w) ? w : -1e9); };
export const groundAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, L.sea, isFinite(w) ? w : -1e9); };
