// THE GROUND, THE SEA AND THE FRESH WATER in three.js, from land.js's arrays. The island's pieces are made at the step
// their distance calls for (every cell near, every second, fourth or eighth further off), kept once made, and drawn
// with the Erosion Lab's colours lit by the sun. The sea is one wide plane at the land file's sea level; rivers and
// lakes one surface at their own water level.
import * as THREE from 'three';
import { CHUNK, chunkArrays, waterArrays, forestCount, looks, groundMaps, morphArrays, morphBand, heightIn, lookIn, GROUND_STEPS } from './land.js?v=7';
import { EASE } from './clearing.js?v=2';
import { drain } from './steps.js?v=2';
import { topSteps, depthSteps, rippleSteps, foamSteps } from './waterland.js?v=5';
import { SHADE_GLSL, ROCK } from '../erosion/rocklook.js?v=1';
import { makeGroundLook } from './groundTex.js?v=12';
import { makeWater } from './water.js?v=9';
import { shoreGround, joinStreams, sinkBanks } from './waterland.js?v=5';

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
// (A CLEARING (clearing.js). `hole`: [x, z, radius], the ground is left out inside it. `seat`: the ground's own bands (metres from the
// eye), for the round laid into that hole, which carries how much lower the coarser ground round it is drawn at each of its steps, and
// goes down with it as the plants do (kinds.js floraSeat))
function morphLook(m, rockK, { hole = null, seat = null } = {}) {
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.rockK = rockK; sh.fragmentShader = '#define ROCK_TONE vRockTone\nvarying float vRockTone;\n' + sh.fragmentShader;
    if (hole) { sh.uniforms.holeAt = { value: hole }; sh.fragmentShader = 'uniform vec3 holeAt;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (distance(vSeaP.xz, holeAt.xy) < holeAt.z) discard;'); }
    if (seat) { sh.uniforms.gSeatAt = { value: seat }; sh.vertexShader = 'attribute vec3 gSeat; uniform vec2 gSeatAt[3];\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float far = distance((modelMatrix * vec4(position, 1.0)).xz, cameraPosition.xz); transformed.y += gSeat.x * smoothstep(gSeatAt[0].x, gSeatAt[0].y, far) + gSeat.y * smoothstep(gSeatAt[1].x, gSeatAt[1].y, far) + gSeat.z * smoothstep(gSeatAt[2].x, gSeatAt[2].y, far); }'); }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + MORPH_HEAD)
      .replace('#include <color_vertex>', '#include <color_vertex>\nfloat gMorph = groundMorph();\n#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb * rockAt(gTone.xy), gmCol * rockAt(gTone.zw), gMorph);\n#endif\nvRockTone = rockAt(vec2(1.0, mix(gTone.y, gTone.w, gMorph))).g;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, gmNor, gMorph));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = mix(transformed.y, gmA.x, gMorph);')
      .replace('vGMix = groundMix;', 'vGMix = mix(groundMix, gmMix, gMorph);');
  };
  m.customProgramCacheKey = () => (hole ? 'hole|' : '') + (seat ? 'seat|' : '') + 'gmorph|' + (prevKey ? prevKey.call(m) : '');
  m.needsUpdate = true;
}

// (DINO GROUND 1: `renderer` given and `textured` on, the ground wears groundTex.js's texture; `?ground=0` leaves it plain)
// (groundSteps: the same work a piece at a time, steps.js. L with a clearing in it (clearing.js inClearing): the ground is drawn cleared)
export const makeGround = (L, scene, how) => drain(groundSteps(L, scene, how));
export const groundAway = (away) => ({ water: Promise.all(['top', 'bed', 'ripples'].map((k) => away.ask(k))), tiles: away.ask('tiles', { base: new URL('./ground/', import.meta.url).href }) });          // (asked of the workers, ahead.js)
// (what a piece's corners carry, all in one buffer, one corner after another: the graphics card is handed 768 of them for the island's ground and not 2560, and each costs it about as much
// whatever its size: a second and more of the loading. What there is none of is zeros)
export function together(g, V, list) {
  const wide = list.reduce((s, q) => s + q[2], 0), all = new Float32Array(V * wide), buf = new THREE.InterleavedBuffer(all, wide); let at = 0;
  for (const [name, from, k] of list) { if (from) for (let v = 0, i = 0, o = at; v < V; v++, o += wide) for (let q = 0; q < k; q++) all[o + q] = from[i++]; g.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, k, at)); at += k; }
  return g;
}
export function* groundSteps(L, scene, { tier = 'normal', soil = tier, sea: waterTier = tier, shadows = true, renderer = null, textured = true, sky = {}, apart = false, breathe = null, away = null } = {}) {
  const C = looks(), forest = forestCount(L), per = Math.ceil(L.n / CHUNK), pieces = [];
  const CL = L.clearing || null, HOLE = CL ? CL.r + EASE + 0.5 : 0;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // (`apart`: the water's three pictures made a piece at a time)
  // (`away`: groundAway below, a worker's: the very same three pictures and the ground's tiles made there; whatever does not come is made here)
  let made = null; if (away) yield away.water.then(([top, bed, ripples]) => { if (top && bed && ripples) made = { top, bed, ripples }; });
  if (!made && apart) made = { top: yield* topSteps(L, forest), bed: yield* depthSteps(L), ripples: yield* rippleSteps(256) };
  const water = makeWater({ L, sky, forest, tier: waterTier, made }); if (away && renderer) water.ahead(renderer).catch(() => {}); yield;
  const look = renderer && textured ? makeGroundLook({ renderer, tier: soil, sea: L.sea, water, tiles: away?.tiles, ...(breathe ? { breathe } : {}) }) : null, maps = look ? groundMaps(L, forest) : undefined;
  if (look) look.dress(mat);
  // (the rock's tone and variance now: main.js's two dials, setRock below)
  const rock = { ...ROCK }, rockK = { value: new THREE.Vector2(rock.tone, rock.vary) };
  morphLook(mat, rockK, { hole: CL ? new THREE.Vector3(CL.x, CL.z, HOLE - 0.3) : null }); water.seen(mat, true);
  const roundMat = CL ? new THREE.MeshLambertMaterial({ vertexColors: true }) : null, roundSeat = [0, 1, 2].map(() => new THREE.Vector2(1e8, 1e9));
  if (CL) { if (look) look.dress(roundMat); morphLook(roundMat, rockK, { seat: roundSeat }); water.seen(roundMat, true); }
  const group = new THREE.Group(); group.name = 'ground'; scene.add(group);
  for (let cj = 0; cj < per; cj++) for (let ci = 0; ci < per; ci++) {
    // (round twelve: every piece, the sea floor's too: the sea's animals swim over it, seen through the water and from under it)
    if (ci === 0) yield;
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
      const tn = new Uint8Array(V * 4); for (let v = 0; v < V; v++) { tn[v * 4] = Math.round(255 * a.tone[v * 2]); tn[v * 4 + 1] = Math.round(255 * a.tone[v * 2 + 1]); if (mo) { tn[v * 4 + 2] = Math.round(255 * mo.tone[v * 2]); tn[v * 4 + 3] = Math.round(255 * mo.tone[v * 2 + 1]); } }
      together(g, V, [['gmA', gmA, 4], ['gmNor', mo && mo.nor, 3], ['gmCol', mo && mo.col, 3], ...(a.mix ? [['gmMix', mo && mo.mix, 4]] : []), ['position', a.pos, 3], ['normal', a.nor, 3], ['color', a.col, 3], ...(a.mix ? [['groundMix', a.mix, 4]] : [])]);
      g.setAttribute('gTone', new THREE.BufferAttribute(tn, 4, true));
      g.userData.grid = { is: a.is, js: a.js, step, pos: a.pos };
      g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...a.centre), a.radius);
      m = new THREE.Mesh(g, mat); m.receiveShadow = shadows; m.matrixAutoUpdate = false; m.userData.tris = a.tris; p.made.set(step, m);
    }
    return m;
  }
  let steps = STEPS[tier] || STEPS.normal, budget = 2;   // (pieces made a frame at most, nearest first; far ones wait a frame or two)
  const wants = (eye) => pieces.map((p) => { const d = Math.max(0, Math.hypot(p.centre[0] - eye.x, p.centre[2] - eye.z) - p.radius * 0.75); let s = 8; for (const [dd, st] of steps) if (d < dd) { s = st; break; } return [d, p, s]; }).sort((a, b) => a[0] - b[0]);
  const put = (p, st) => { const m = meshOf(p, st); if (p.mesh !== m) { if (p.mesh) { group.remove(p.mesh); if (p.stale) p.mesh.geometry.dispose(); } group.add(m); p.mesh = m; } p.step = st; p.stale = false; };
  // (the whole island's pieces round an eye made ahead, one at a time: steps.js)
  function* lay(eye) { for (const [, p, s] of wants(eye)) if (p.stale || p.step !== s || !p.mesh) { put(p, s); yield; } }
  function update(eye) {
    let made = 0, tris = 0;
    const want = wants(eye);
    const above = eye.y > L.sea; abyss.visible = above;
    for (const [, p, s] of want) {
      if (above && p.hi < L.sea - HIDE_UNDER) { if (p.mesh) p.mesh.visible = false; continue; }
      if (p.mesh) p.mesh.visible = true;
      let st = s;
      // (a piece made at another fineness than the ground's now (setSteps): kept as it is until its turn to be made again)
      if (p.stale) { if (made++ < budget) put(p, s); tris += p.mesh.userData.tris; continue; }
      if (!p.made.has(s)) { if (made < budget || !p.mesh) { made++; } else st = p.step || 8; }
      if (st !== p.step || !p.mesh) put(p, st);
      tris += p.mesh.userData.tris;
      // (fine steps of pieces now far away are let go, to keep memory down)
      if (p.made.size > 2) for (const [k, m] of p.made) if (k < st && k !== 8) { m.geometry.dispose(); p.made.delete(k); }
    }
    return tris;
  }
  // THE GROUND OF A CLEARING (clearing.js): its own fine round, in the hole left in the island's: rings close together where the ground
  // turns (the lip at r, the slope back to the land), its outer edge on the land's own triangles, and a skirt under it
  let round = null;
  function* roundSteps() {
    if (!CL) return; const list = steps, pcs = new Map(), size = CHUNK * L.cell, half = L.world / 2;
    const pieceAt = (x, z, st) => { const ci = Math.max(0, Math.min(per - 1, Math.floor(((x + half) / L.cell - 0.5) / CHUNK))), cj = Math.max(0, Math.min(per - 1, Math.floor(((z + half) / L.cell - 0.5) / CHUNK))), k = st + ':' + cj + ',' + ci; let a = pcs.get(k); if (!a) { a = chunkArrays(L, ci, cj, st, C, forest, false, maps); shoreGround(L, a, C); if (st > 1) sinkBanks(L, a, st); pcs.set(k, a); } return a; };
    const R = [0, 3, 6, 9]; for (const q of [CL.r - 1, CL.r - 0.5, CL.r - 0.4, CL.r - 0.2, CL.r - 0.05, CL.r, CL.r + 0.05, CL.r + 0.25]) if (q > R[R.length - 1]) R.push(q); for (let q = 0.5; q < EASE; q += 0.25) R.push(CL.r + q); R.push(CL.r + EASE, HOLE - 0.3, HOLE, HOLE + 0.01);
    const A = 192, N = R.length, V = N * A, at = { pos: new Float32Array(V * 3), nor: new Float32Array(V * 3), col: new Float32Array(V * 3), mix: new Float32Array(V * 4), tone: new Uint8Array(V * 4), seat: new Float32Array(V * 3) }, idx = [];
    const h = (x, z, st) => CL.lower(lookIn(pieceAt(x, z, st), L, x, z).y[0], x, z);
    for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) {
      if (j % 48 === 0) yield;
      const a = (j + (i % 2) * 0.5) / A * 2 * Math.PI, x = CL.x + Math.cos(a) * R[i], z = CL.z + Math.sin(a) * R[i], v = i * A + j, s0 = list[0][1], o = lookIn(pieceAt(x, z, s0), L, x, z), y = CL.lower(o.y[0], x, z), last = i === N - 1, edge = i >= N - 2;
      at.pos.set([x, y - (last ? 1.5 : edge ? 0.04 : 0), z], v * 3);
      // (how it leans: the land's own lean there, and what the clearing changes)
      const e = 0.12, own = (px, pz) => lookIn(pieceAt(px, pz, s0), L, px, pz).y[0], d = (px, pz) => { const w = own(px, pz); return CL.lower(w, px, pz) - w; }, gx = -o.nor[0] / o.nor[1] + (d(x + e, z) - d(x - e, z)) / (2 * e), gz = -o.nor[2] / o.nor[1] + (d(x, z + e) - d(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
      at.nor.set([-gx / l, 1 / l, -gz / l], v * 3); at.col.set(o.col, v * 3); if (o.mix) at.mix.set(o.mix, v * 4); at.tone.set([255 * o.tone[0], 255 * o.tone[1], 0, 0].map(Math.round), v * 4);
      for (let s = 0, was = y; s < 3 && s < list.length - 1; s++) { const w = h(x, z, list[s + 1][1]); at.seat[v * 3 + s] = w - was; was = w; }
      if (i) { const p = v - A, k = i * A + (j + 1) % A, q = p - j + (j + 1) % A; if (i % 2) idx.push(p, q, v, q, k, v); else idx.push(p, k, v, p, q, k); }
    }
    const g = new THREE.BufferGeometry(), put3 = (k, a, n, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
    put3('position', at.pos, 3); put3('normal', at.nor, 3); put3('color', at.col, 3); put3('gSeat', at.seat, 3); put3('gTone', at.tone, 4, true); put3('gmA', new Float32Array(V * 4), 4); put3('gmNor', new Float32Array(V * 3), 3); put3('gmCol', new Float32Array(V * 3), 3); if (maps) { put3('groundMix', at.mix, 4); put3('gmMix', new Float32Array(V * 4), 4); }
    g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 60;
    list.forEach((s, i) => { const b = i < 3 ? morphBand(list, s[1], 205, 177) : null; if (i < 3) roundSeat[i].set(...(b || [1e8, 1e9])); }); for (let i = list.length; i < 3; i++) roundSeat[i].set(1e8, 1e9);
    if (round) { group.remove(round); round.geometry.dispose(); } round = new THREE.Mesh(g, roundMat); round.name = 'clearing'; round.receiveShadow = shadows; round.matrixAutoUpdate = false; group.add(round);
  }
  const layRound = () => drain(roundSteps()); yield* roundSteps(); yield;
  // THE HEIGHT OF THE DRAWN GROUND under a point (metres), read off the very triangles drawn there when the eye is near (their finest
  // step), cleared where there is a clearing; no water in it (the sea floor, a river's bed)
  const byCell = new Map(pieces.map((p) => [p.cj * per + p.ci, p]));
  function heightAt(x, z) {
    const lim = (v) => Math.max(0, Math.min(L.n - 1.001, (v + L.world / 2) / L.cell - 0.5)), p = byCell.get(Math.min(per - 1, Math.floor(lim(z) / CHUNK)) * per + Math.min(per - 1, Math.floor(lim(x) / CHUNK))), m = p && (p.made.get(steps[0][1]) || p.mesh);
    let h = NaN; if (m) { const g = m.geometry; h = heightIn({ ...g.userData.grid, index: g.index.array }, L, x, z); } if (!(h === h)) return L.heightAt(x, z);
    return CL ? CL.lower(h, x, z) : h;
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
  yield; const w = waterArrays(L); yield; joinStreams(L, w); yield; const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(w.pos, 3)); wg.setIndex(new THREE.BufferAttribute(w.index, 1)); 
  const fresh = new THREE.Mesh(wg, water.fresh(wg, yield* foamSteps()));
  fresh.position.y = 0.15; fresh.renderOrder = 1; scene.add(fresh);
  // (setTier: each piece's coarser look and its band follow the steps, so every piece is made again)
  // setRock: the rock's tone and variance, 0..1 (the ground at once; the water's mirror of the hills when the dial has come to rest)
  let rockWait = 0;
  function setRock(k, v) { rock[k] = v; rockK.value.set(rock.tone, rock.vary); clearTimeout(rockWait); rockWait = setTimeout(() => water.setRock(rock), 400); }
  // (setSteps: the ground finer or coarser with no jump: each piece stays as it is until it is made again, `most` a frame)
  function setSteps(t, most = 4) { steps = STEPS[t] || STEPS.normal; budget = most; for (const p of pieces) { for (const m of p.made.values()) if (m !== p.mesh) m.geometry.dispose(); p.made.clear(); if (p.mesh) p.stale = true; } layRound(); }
  return { update, lay, heightAt, setSteps, group, sea, abyss, fresh, water, pieces, look, material: mat, rock, setRock, setTier(t) { steps = STEPS[t] || STEPS.normal; layRound(); if (look) look.setTier(t); water.setTier(t); for (const p of pieces) { for (const m of p.made.values()) m.geometry.dispose(); p.made.clear(); if (p.mesh) { group.remove(p.mesh); if (p.stale) p.mesh.geometry.dispose(); } p.mesh = null; p.step = 0; p.stale = false; } }, setShadows(on) { if (round) round.receiveShadow = on; for (const p of pieces) for (const m of p.made.values()) m.receiveShadow = on; } };
}
// the ground's height under a point (the sea's level over the sea), for the camera and the animals
// (for the camera: over a river or a lake, its water's surface)
// (round twelve: the sea floor under a point, or the ground, or a river's or a lake's water: for a camera that may go under the sea)
export const seabedAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, isFinite(w) ? w : -1e9); };
export const groundAt = (L) => (x, z) => { const h = L.heightAt(x, z), k = L.cellAt(x, z), w = k >= 0 ? L.water[k] : NaN; return Math.max(h, L.sea, isFinite(w) ? w : -1e9); };
