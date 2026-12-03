// WILDLIFE ON THE WORLDS WITH AIR, DRAWN: herds of deer, sheep or cows, or flocks of hens, one kind a world (the rules,
// which worlds, where they live and what they do: src/planet/herdsplan.js; a flock's hens: src/planet/henplan.js).
// The game's maker, 2026-11-30: "Some could even have some deer or something too", and of Mathwood Valley's deer and
// stag in small herds, recoloured for each world, grazing, looking up when you come near and trotting off: "Yeah the deer
// idea sounds good." And of these worlds: "We don't have to put a ton of work into them." Then, 2026-12-01: "it would be
// cool to bring other farm animals into some of the other worlds. Like maybe some chickens. I'd just not make the colors
// super vibrant. If they get colored purple or something I'd keep them pastel colors or closer to grey with a tint of
// blue or purple. Some wildlife on all the planets with an atmosphere would be nice." And of the deer: "I would probably
// make the deer not quite so blue."
//
// MATHWOOD'S OWN ANIMALS, NOT COPIES: its deer and stag (mathwood-valley/models/animals/deer.glb, stag.glb), its farm's
// sheep and cow (models/animals/farm/sheep.glb, cow.glb), loaded and made by its own code (mathwood-valley/src/actors/
// animals.js loadAnimals, makeAnimal: the skinned models, their clips, and the gaits that keep the hooves planted at any
// pace), and its hens (models/animals/chicken_white|gold|black.glb, by src/actors/chickens.js loadChickens, makeChicken:
// the town's own), fetched only on a world that has that animal (the code too: it is imported then, not before). The
// does tinted a little apart, as Mathwood's are (DOE_TINTS); the sheep's fleeces as the sheep pasture's (FLEECE); the
// cows' coats as the paddock's (COATS).
//
// THE PLANET'S OWN, as its rocks, plants and trees have it (src/planet/cover.js onGround, followed here for a skinned
// body): the planet's curve, the ground's own light where each stands (its long shadows, its hollows), the haze. THE
// COLOURS: the deer's coat turned to one of the world's leaf colours, the way the plants and trees are (cover.js
// planetTurn), keeping its light and dark (a pale belly and tail stay pale, the dark nose and hooves dark); the Pond
// meadow's deer kept nearer grey (a soft teal-grey: HERD_WORLDS sat). The other animals on the strange worlds soft,
// never vibrant: their own colours greyed (PASTEL.sat) and then drawn toward one of the world's leaf colours (PASTEL.tint):
// soft pastel, never bright (his answer, WILD1-1 B: "a little more colour"). On the Earth worlds every animal in its own
// colours. Each herd is drawn at the copy of the repeating ground nearest the camera; each deer, sheep or cow stands on
// the ground under its middle, tipped along a slope so the front and back hooves keep to it (a hen, as the town's, stands
// level).
//
// CHEAP, Mathwood's way: a herd past `far` is hidden and nothing of it worked out; past `mid` its clips step every third
// frame; only a herd within `shadow` metres casts a shadow (the planet's one kind of shadow: groundshadow.js, as the
// rocks' and plants' are, so not on the lowest level); the lowest level draws the nearest herd only. They are never
// solid: nobody's walking is told of them. Each herd or flock is ONE skinned body (herdBody): one draw.
//
//   const herds = await makeHerds({ land, look, ground, quality, sky })   (null on a world without animals)
//   herds.update(camera, dt, { walker, ship })   each frame: walker the player on foot ({ pos, speed }, or null), ship
//                                    where the ship is ({ x, y, z } or an array, or null)
//   herds.on(yes)                   shown and stepped, or hidden and left alone (the Planet Lab's row)
//   herds.startle(x, z)             the nearest herd to (x, z) bolts away from it (the Planet Lab's row, the rigs)
//   herds.animal, herds.name        which animal ('deer', 'sheep', 'cow', 'hen'), and what the Planet Lab's row calls it
//   herds.plan, herds.group, herds.stats, herds.state(), herds.dispose()
//   preloadHerds(seed, kind)        a world with animals: its animals fetched now (while its ground is made)
import * as THREE from 'three';
import { makeHerdsPlan, herdWorld, HERD_QUALITY, ANIMALS, COAT, PASTEL, coatOf } from './herdsplan.js';
import { TURN_GLSL, HAZE_SKY_GLSL } from './cover.js';
import { SKY_GLSL } from './cloudSky.js';
import { HAZE_GLSL } from './ground.js';
import { wrapD } from './land.js';
import { kindOf, lookOff } from './kinds.js';
import { DOE_TINTS } from '../../../mathwood-valley/src/deerways.js';
import { WANDER, FLEECE } from '../../../mathwood-valley/src/pastureways.js';
import { CHICKEN } from '../../../mathwood-valley/src/chickenways.js';

const MATHWOOD = new URL('../../../mathwood-valley/', import.meta.url).href;
// (the colours' numbers and the rule, COAT, PASTEL and coatOf, are src/planet/herdsplan.js's: plain, so the tests read them)
export { COAT, PASTEL };

// each animal's models, fetched once for the visit (a failed fetch is forgotten, so the next world asks again)
const loads = {};
function loadKind(animal) {
  if (!loads[animal]) {
    loads[animal] = (animal === 'hen'
      ? import('../../../mathwood-valley/src/actors/chickens.js').then((C) => C.loadChickens(MATHWOOD).then((lib) => ({ C, lib })))
      : import('../../../mathwood-valley/src/actors/animals.js').then((A) => A.loadAnimals(MATHWOOD, { kinds: ANIMALS[animal].models }).then((lib) => ({ A, lib }))))
      .catch((e) => { delete loads[animal]; throw e; });
  }
  return loads[animal];
}
export function preloadHerds(seed, kind = kindOf(seed)) {
  try { const e = herdWorld(seed, kind); if (e) loadKind(e.animal).catch(() => {}); } catch (e) { /* loaded when needed instead */ }
}

// THE COLOUR ON THE PLANET: a skinned body lit and placed as the cover is (src/planet/cover.js onGround, which is for
// instanced things: here each corner reads the ground's light where it is, under the animal it belongs to); turn: its
// colour turned round (hue), greyed (sat), lightened (light), then laid over with `tint`
function onPlanet(material, { ground, sky, turn }) {
  const U = ground.U;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uL: U.uL, uP: U.uP, uN: U.uN, uCam: U.uCam, uCurve: U.uCurve, uHaze: U.uHaze, uHazeH: U.uHazeH, uHazeBase: U.uHazeBase });
    if (sky) Object.assign(sh.uniforms, sky.uniforms);
    if (turn) Object.assign(sh.uniforms, { uHue: { value: turn.hue }, uSat: { value: turn.sat }, uLight: { value: turn.light }, uTint: { value: new THREE.Vector3(...turn.tint) } });
    sh.vertexShader = 'uniform sampler2D uL; uniform float uP, uN, uCurve; uniform vec3 uCam;\nvarying float vSun, vSky; varying vec3 vPlace;\n' + sh.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = modelMatrix * vec4(transformed, 1.0); vec2 d = wp.xz - uCam.xz; vPlace = wp.xyz;
          vec4 ls = texture2D(uL, (wp.xz + 0.5 * uP) / uP + 0.5 / uN); vSun = ls.r; vSky = ls.g;
          mvPosition.xyz -= (viewMatrix * vec4(0.0, dot(d, d) * uCurve, 0.0, 0.0)).xyz; gl_Position = projectionMatrix * mvPosition; }`);
    let f = 'varying float vSun, vSky; varying vec3 vPlace;\n' + (turn ? 'uniform float uHue, uSat, uLight; uniform vec3 uTint;\n' + TURN_GLSL + '\n' : '') + (sky ? SKY_GLSL + HAZE_GLSL : '') + sh.fragmentShader;
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
      .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vSun;')
      .replace(/irradiance \+= getHemisphereLightIrradiance/g, 'irradiance += vSky * getHemisphereLightIrradiance'));
    if (turn) f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = planetTurn(diffuseColor.rgb, uHue, uSat, uLight) * uTint;');
    if (sky) {
      f = f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeSky(vPlace), hazeAmt(cameraPosition, vPlace));\n#include <tonemapping_fragment>');
      f = f.replace('void main() {', HAZE_SKY_GLSL + '\nvoid main() {');
    }
    sh.fragmentShader = f;
  };
  material.customProgramCacheKey = () => 'planet-herd-3' + (turn ? '-turn' : '') + (sky ? '-air' : '') + (material.map ? '-map' : '');
  return material;
}
// A HERD DRAWN IN ONE GO (measured: each skinned body a draw of its own, and its shadow another, cost a phone's frame
// about a fifth of a millisecond apiece with the processor slowed): the herd's bodies (the files' own, each animal's
// own bones, moved by its own clips: Mathwood's makeAnimal, makeChicken) put together into one skinned body over all
// their bones. Each animal's own body is kept, unseen (its bones are what its clips move). Its colours: the corners'
// own, times the animal's tint (as makeAnimal's tint is laid over the coat). The hens' pictures (one each for the white,
// the gold and the black) side by side in one (`atlas`: each hen's corners moved onto its own), so a flock is one draw too.
const _c = new THREE.Color(), _pv = new THREE.Matrix4(), _fr = new THREE.Frustum(), _s = new THREE.Sphere();
function herdBody(animals, tints, material, atlas = null) {
  const parts = animals.map((a) => { a.root.updateMatrixWorld(true); return a.mesh; });
  let nv = 0, ni = 0;
  for (const m of parts) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const uv = atlas ? new Float32Array(nv * 2) : null;
  const index = new Uint32Array(ni), bones = [], inverses = [];
  let v0 = 0, i0 = 0;
  parts.forEach((m, k) => {
    const G = m.geometry, P = G.attributes.position, N = G.attributes.normal, C = G.attributes.color, UV = G.attributes.uv, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, n = P.count, b0 = bones.length;
    const t = tints[k] ? (Array.isArray(tints[k]) ? _c.setRGB(...tints[k]) : _c.set(tints[k])) : _c.setRGB(1, 1, 1);
    const cell = atlas ? atlas.cell(animals[k]) : 0;
    for (let v = 0; v < n; v++) {
      const o = (v0 + v) * 3, q = (v0 + v) * 4;
      pos[o] = P.getX(v); pos[o + 1] = P.getY(v); pos[o + 2] = P.getZ(v);
      if (N) { nor[o] = N.getX(v); nor[o + 1] = N.getY(v); nor[o + 2] = N.getZ(v); }
      if (C) { col[o] = C.getX(v) * t.r; col[o + 1] = C.getY(v) * t.g; col[o + 2] = C.getZ(v) * t.b; } else { col[o] = t.r; col[o + 1] = t.g; col[o + 2] = t.b; }
      if (uv && UV) { uv[(v0 + v) * 2] = (cell + Math.min(1, Math.max(0, UV.getX(v)))) / atlas.cells; uv[(v0 + v) * 2 + 1] = UV.getY(v); }
      for (let c = 0; c < 4; c++) { si[q + c] = SI.getComponent(v, c) + b0; sw[q + c] = SW.getComponent(v, c); }
    }
    if (G.index) for (let i = 0; i < G.index.count; i++) index[i0 + i] = G.index.getX(i) + v0; else for (let i = 0; i < n; i++) index[i0 + i] = v0 + i;
    i0 += G.index ? G.index.count : n; v0 += n;
    // (each bone's own inverse, with the body's bind laid in: the one body is bound where the world is)
    m.skeleton.bones.forEach((b, j) => { bones.push(b); inverses.push(m.skeleton.boneInverses[j].clone().multiply(m.bindMatrix)); });
    m.visible = false; m.removeFromParent();   // (not drawn, and not worked out with the bones each frame either)
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const body = new THREE.SkinnedMesh(geo, material); body.name = 'herd:body';
  body.bindMode = 'detached'; body.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  // (where it is drawn is its bones': it stays at the world's middle; the herd is hidden by its distance instead)
  body.frustumCulled = false; body.matrixAutoUpdate = false; body.castShadow = false; body.receiveShadow = false;
  return body;
}
// THE HENS' PICTURES SIDE BY SIDE (the white, the gold and the black: each file's own, at the size of the biggest)
const skinnedOf = (model) => { let m = null; model.traverse((o) => { if (o.isSkinnedMesh && !m) m = o; }); return m; };
function henAtlas(lib) {
  const kinds = Object.keys(lib.kinds), imgs = kinds.map((k) => { const m = skinnedOf(lib.kinds[k].scene); return m && m.material.map ? m.material.map.image : null; });
  const w = Math.max(...imgs.map((i) => (i ? i.width : 0))) || 256, h = Math.max(...imgs.map((i) => (i ? i.height : 0))) || 256;
  const cv = document.createElement('canvas'); cv.width = w * kinds.length; cv.height = h;
  const g = cv.getContext('2d');
  imgs.forEach((im, k) => { if (im) g.drawImage(im, k * w, 0, w, h); else { g.fillStyle = '#ccc'; g.fillRect(k * w, 0, w, h); } });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
  return { tex, cells: kinds.length, cell: (a) => Math.max(0, kinds.indexOf(a.kind)) };
}

export async function makeHerds({ land, look, ground, quality = 'medium', sky = null }) {
  const entry = herdWorld(land.seed, land.kind); if (!entry) return null;
  const t0 = performance.now(), AN = ANIMALS[entry.animal], HEN = !!AN.hen;
  const plan = makeHerdsPlan(land, { most: AN.most[quality] || AN.most.medium || (HERD_QUALITY[quality] || HERD_QUALITY.medium).most });
  if (!plan.herds.length) return null;
  const tPlan = performance.now() - t0;
  const { A, C, lib } = await loadKind(entry.animal);
  const P = land.width, group = new THREE.Group(); group.name = 'planet:herds';
  // the colours: toward the world's leaf colour the table names (none: as made)
  const coat = coatOf(entry, look);
  // ONE MATERIAL for every herd of the world, lit as the ground's plants and rocks are, Lambert's way (cheaper on a phone
  // than the file's own standard material; these bodies have no shine to lose); the hens' with their pictures side by side
  const atlas = HEN ? henAtlas(lib) : null;
  const m0 = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'planet:herd', map: atlas ? atlas.tex : null });
  const mat = lookOff('herdLook') ? m0 : onPlanet(m0, { ground, sky, turn: coat });
  const S = ground.shadows || null;
  // each animal of a herd made by Mathwood's own maker, and its tint (a doe's, a sheep's fleece, a cow's coat)
  const makeOne = (d) => {
    if (HEN) { const ch = C.makeChicken(lib, d.kind, { shadows: false }); ch.root.scale.setScalar(d.size); ch.mesh = skinnedOf(ch.model); return ch; }
    const a = A.makeAnimal(lib, d.kind, { shadows: false });
    a.play(entry.animal === 'deer' ? 'Eating' : 'Idle', { fade: 0 }); a.mixer.update(Math.random() * 5);
    return a;
  };
  const tintOf = (d) => (entry.animal === 'deer' ? (d.kind === 'deer' ? DOE_TINTS[d.i % DOE_TINTS.length] : null)
    : entry.animal === 'sheep' ? FLEECE[d.i % FLEECE.length] : entry.animal === 'cow' ? (d.i ? A.COATS[(d.i * 3) % A.COATS.length] : null) : null);
  const drawn = plan.herds.map((H) => {
    const g = new THREE.Group(); g.name = 'herd:' + H.id; g.visible = false; group.add(g);
    const T = { n: 0 };   // (counts the herd's steps: a skeleton is worked out again only after one)
    const animals = H.deer.map((d) => { const a = makeOne(d); a.root.rotation.order = 'YXZ'; g.add(a.root); return a; });
    const body = herdBody(animals, H.deer.map(tintOf), mat, atlas);
    // (its bones' picture worked out and sent once for each step of the herd's clips, not again for every picture drawn
    // that frame (its shadow's), nor on the frames a middling herd's clips rest)
    const sk = body.skeleton, own = sk.update.bind(sk); let done = -1;
    sk.update = () => { if (done !== T.n) { done = T.n; own(); } };
    g.add(body);
    return { H, g, animals, body, acc: 0, shade: null, T };
  });
  let on = true;
  const stats = { animal: entry.animal, herds: plan.herds.length, deer: plan.herds.reduce((s, H) => s + H.deer.length, 0), shown: 0, planMs: Math.round(tPlan), buildMs: 0 };
  const eye = new THREE.Vector3();
  const shipAt = (s) => (!s ? null : Array.isArray(s) ? { x: s[0], y: s[1], z: s[2] } : { x: s.x, y: s.y, z: s.z });
  // (a sheep or a cow pottering: the farm's slow walk, the WalkSlow clip at its own pace, as the farm plays it)
  const amble = entry.animal === 'sheep' || entry.animal === 'cow' ? AN.ways.walk[1] * 1.25 : 0;

  function update(camera, dt, { walker = null, ship = null } = {}) {
    if (!on) return;
    camera.getWorldPosition(eye);
    const at = walker && walker.pos ? { x: walker.pos.x, z: walker.pos.z } : null;
    plan.step(dt, { at, speed: walker ? walker.speed || 0 : 0, eye: { x: eye.x, z: eye.z }, ship: shipAt(ship), quality });
    let shown = 0;
    camera.updateMatrixWorld(); _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _fr.setFromProjectionMatrix(_pv);
    const curve = ground.U.uCurve ? ground.U.uCurve.value : 0;
    for (const R of drawn) {
      const { H, g } = R;
      // IN VIEW (round two): a herd the camera cannot see is not skinned, stepped or drawn: a sphere round its deer (at
      // the nearest copy of the ground, lowered by the planet's curve as it is drawn; wider by a shadow's reach while it
      // casts one) tested against what the camera sees
      let seen = H.show;
      if (seen) {
        let mx = 0, mz = 0; for (const d of H.deer) { mx += d.x; mz += d.z; } mx /= H.deer.length; mz /= H.deer.length;
        let r = 0; for (const d of H.deer) r = Math.max(r, Math.hypot(d.x - mx, d.z - mz));
        const cx = eye.x + wrapD(mx - eye.x, P), cz = eye.z + wrapD(mz - eye.z, P), dd = (cx - eye.x) ** 2 + (cz - eye.z) ** 2;
        _s.center.set(cx, land.heightAt(mx, mz) + 1 - dd * curve, cz); _s.radius = r + 2.5 + (H.shadows ? 6 : 0);
        seen = _fr.intersectsSphere(_s);
      }
      let step = H.animate && !lookOff('herdClips');
      if (g.visible !== seen) { g.visible = seen; R.acc = 0; step = seen; }
      R.acc += dt;
      // (its bones' places worked out only on the frames it steps: Mathwood's every third frame further off)
      g.matrixWorldAutoUpdate = step && seen;
      if (!seen) { if (R.shade) R.shade.show(false); continue; }
      shown++;
      if (!step) { if (R.shade) R.shade.show(H.shadows); continue; }
      R.T.n++;
      // (the copy of the repeating ground nearest the camera)
      const ox = eye.x + wrapD(H.mid.x - eye.x, P) - H.mid.x, oz = eye.z + wrapD(H.mid.z - eye.z, P) - H.mid.z;
      H.deer.forEach((d, k) => {
        const a = R.animals[k];
        if (HEN) {
          // (a hen: the town's way, level on the ground under it, its clip as its steps chose it; stopped after a scare,
          // its Idle from just before the ruffle of its wings)
          a.root.position.set(d.x + ox, land.heightAt(d.x, d.z), d.z + oz); a.root.rotation.set(0, d.h, 0);
          a.play(d.clip, d.fade, d.speed);
          if (d.ruffle) { if (a.actions.Idle) a.actions.Idle.time = CHICKEN.ruffleAt; d.ruffle = false; }
          return;
        }
        const half = a.length * 0.4, sx = Math.sin(d.h) * half, sz = Math.cos(d.h) * half;
        // (stood on the ground under its middle, tipped along the slope it faces: front and back hooves on the ground)
        const y = land.heightAt(d.x, d.z), pitch = Math.atan2(land.heightAt(d.x + sx, d.z + sz) - land.heightAt(d.x - sx, d.z - sz), 2 * half);
        a.root.position.set(d.x + ox, y, d.z + oz);
        a.root.rotation.set(-pitch, d.h, 0);
        if (amble && d.v > 0.05 && d.v <= amble && d.task === 'walk') a.play('WalkSlow', { fade: WANDER.fade, speed: d.v / a.stride.WalkSlow });
        else a.pace(d.v, d.task === 'walk' ? 'Idle' : d.task);
      });
      for (const a of R.animals) a.update(R.acc);
      R.acc = 0;
      // (its shadow only near, on the levels that draw the cover's: groundshadow.js 'animal')
      if (S && H.shadows && !R.shade && !lookOff('herdShadows')) R.shade = S.add(g, { kind: 'animal', test: (o) => o === R.body });
      if (R.shade) R.shade.show(H.shadows);
    }
    stats.shown = shown;
  }
  stats.buildMs = Math.round(performance.now() - t0);
  return {
    group, plan, stats, update, animal: entry.animal, name: AN.name,
    get herds() { return plan.herds; },
    on(yes) { on = !!yes; for (const R of drawn) { R.g.visible = on && R.H.show; if (R.shade) R.shade.show(on && R.H.shadows); } },
    get isOn() { return on; },
    startle(x, z) { const H = plan.nearest({ x, z }); if (H) plan.scare(H, x, z); return H ? H.id : null; },
    state: () => plan.state(),
    dispose() {
      for (const R of drawn) {
        if (R.shade) R.shade.dispose();
        // (a hen shares the flock's model, but its skeleton is its own copy with a bone texture: that is freed, as the
        // homestead lets one go)
        for (const a of R.animals) { if (HEN) { a.mixer.stopAllAction(); a.mixer.uncacheRoot(a.model); if (a.mesh && a.mesh.skeleton) a.mesh.skeleton.dispose(); a.root.removeFromParent(); } else a.dispose(); }
        R.body.geometry.dispose(); R.body.skeleton.dispose();
      }
      mat.dispose(); if (atlas) atlas.tex.dispose();
      group.removeFromParent();
    },
  };
}
