// THE SPHERE CUT, in the shader. Everything outside a ball is dropped, a pixel at a time, so the cut is exact: a perfect
// sphere through walls, floors, roof and furniture, wherever the sliders put it. Three parts:
//
// 1. WHICH PARTS TO CUT. A room built by the kit is one big mesh a material, but inside it every panel, post and table top
//    still lies in one unbroken run of the triangle list. stampPieces() marks where each run starts (on the kit's kept
//    pieces, before the room is built), and makeCutter() reads the runs back and measures each part's box. For a ball, a
//    part wholly inside is drawn by the kit's own material as ever; one wholly outside is not drawn at all; only one the
//    ball passes through is drawn by a cut material (and by a cut shadow material: what is gone casts no shadow).
// 2. BOXES ARE SHELLS. Most of the kit is boxes (panels, posts, cabinets). For each box the ball passes through, one more
//    box is drawn (one instanced draw for all of them) whose pixels work out where the eye's line meets the ball: if that
//    point is inside the box, the cut is seen there. Within `skin` of the box's faces it is cut metal, drawn on the ball's
//    own surface; further in it is hollow, and the line runs on to the far inside wall, which is drawn dark. A box under
//    7 cm thick, and one marked solid (concrete), is solid all through.
//    A pipe has a real inside; only its thin wall is filled.
// 3. EVERYTHING ELSE (cables, rounded frames, coils) is solid: where the eye's line enters the ball inside such a part the
//    first thing it meets is the part's own back, and that back is painted as cut metal.
// From inside the ball none of this shows: the cut faces outward.
import * as THREE from 'three';
import { builtPiece, expand } from '../../pi-nebula/kit/layout.js';
import { sideOf } from './plan.js?v=1';

export const BALL = { c: { value: new THREE.Vector3(0, 3.5, 0) }, r: { value: 13 }, sun: { value: new THREE.Matrix4() }, skin: { value: 1 } };
export const SHELL = { thin: 0.07, share: 0.24, most: 0.045, least: 0.016 };       // (a box thinner than `thin` is solid; a shell's wall: a share of its thinnest side, within these)
const STAMPED = new WeakSet();

// mark the first corner of every part of every piece in a room file, so the parts can be found again once merged
export function stampPieces(rooms) {
  const mark = (p) => {
    if (STAMPED.has(p)) return; STAMPED.add(p);
    for (const part of p.parts) { const n = part.geo.attributes.position.count, a = new Float32Array(n); a[0] = part.geo.userData.cut === 'solid' ? 2 : part.geo.userData.cut === 'pipe' ? 4 : isBox(part.geo) ? 1 : 3; part.geo.setAttribute('aPart', new THREE.BufferAttribute(a, 1)); }
    for (const mv of p.movers) mark(mv.piece);
  };
  for (const r of rooms) for (const pl of expand(r.pieces)) mark(builtPiece(pl.piece, pl.variant, r.coarse));
}
// is a part a box, square to its piece? Each side of its bounds that has any flat of it at all is covered right across (but
// for a rounded edge), and at least four sides are (the kit leaves out a panel's hidden back)
export function isBox(g) {
  g.computeBoundingBox(); const P = g.attributes.position.array, ix = g.index.array, lo = g.boundingBox.min.toArray(), hi = g.boundingBox.max.toArray();
  const size = hi.map((v, i) => v - lo[i]), m = Math.min(...size), e = Math.min(0.065, m * 0.49); if (m < 1e-4) return false;
  const area = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    for (let k = 0; k < 3; k++) for (const [s, v] of [[0, lo[k]], [1, hi[k]]]) if (Math.abs(P[a + k] - v) < 5e-4 && Math.abs(P[b + k] - v) < 5e-4 && Math.abs(P[c + k] - v) < 5e-4) {
      const u = (k + 1) % 3, w = (k + 2) % 3; area[k * 2 + s] += Math.abs((P[b + u] - P[a + u]) * (P[c + w] - P[a + w]) - (P[b + w] - P[a + w]) * (P[c + u] - P[a + u])) / 2;
    }
  }
  let sides = 0;
  for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) { const A = area[k * 2 + s]; if (A < 1e-7) continue; if (A < 0.97 * (size[(k + 1) % 3] - 2 * e) * (size[(k + 2) % 3] - 2 * e)) return false; sides++; }
  return sides >= 4;
}

const DROP = 'if ( distance( vCutW, uCutC ) > uCutR ) discard;';
const HEAD = `varying vec3 vCutW; uniform vec3 uCutC; uniform float uCutR;`;
// where the line from the eye through w enters the ball (vec4: the point, 1), or w = 0 where it never does from outside
const ENTER = `vec4 cutEnter( vec3 w ) {
  vec3 o = cameraPosition - uCutC, d = normalize( w - cameraPosition ); float b = dot( o, d ), h = b * b - dot( o, o ) + uCutR * uCutR;
  if ( h <= 0.0 ) return vec4( 0.0 ); float t = - b - sqrt( h ); if ( t <= 0.0 ) return vec4( 0.0 );
  return vec4( cameraPosition + d * t, 1.0 );
}`;
const worldOf = `{ vec4 cutP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  cutP = instanceMatrix * cutP;
#endif
  vCutW = ( modelMatrix * cutP ).xyz; }`;
// the sun's shadow looked up at the cut's own point, not at the surface behind it
const SHADOW = THREE.ShaderChunk.lights_fragment_begin.replace(/vDirectionalShadowCoord\[ i \]/g, 'cutShadow( vDirectionalShadowCoord[ i ] )');
const SHADE_HEAD = `uniform mat4 uCutSun; vec3 cutP = vec3( 0.0 ); vec3 cutN = vec3( 0.0, 1.0, 0.0 ); bool cutOn = false;
vec4 cutShadow( vec4 v ) { return cutOn ? uCutSun * vec4( cutP + cutN * 0.03, 1.0 ) : v; }`;

// (a pixel that catches the sun in a chrome edge or a rivet is many times brighter than any lamp, and the bloom would make a
// blot of it: held to a lit white. Every lit material of the lab goes through this)
const CALM = 'outgoingLight = min( max( outgoingLight, vec3( 0.0 ) ), vec3( 1.9 ) );\n#include <opaque_fragment>';
export function calm(mat) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => { was(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', CALM); }; mat.customProgramCacheKey = () => key + '|calm'; return mat;
}
function uniforms(sh) { sh.uniforms.uCutC = BALL.c; sh.uniforms.uCutR = BALL.r; sh.uniforms.uCutSun = BALL.sun; }
// a material that drops what is outside the ball. caps: the part's back, seen through the cut, painted as its solid middle
// (box: parts that have a cap box of their own leave their backs undrawn, by the vertex's vBox)
export function cutMaterial(mat, { caps = false } = {}) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.side = THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (sh, r) => {
    if (was) was(sh, r); uniforms(sh); if (caps) sh.uniforms.uParts = mat.userData.parts;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vCutW;
${caps ? `#ifndef USE_INSTANCING
attribute float aPart; uniform highp sampler2D uParts;
#endif
varying vec4 vLo; varying vec4 vHi;` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
${worldOf}
${caps ? `#ifdef USE_INSTANCING
  vLo = vec4( vec3( -1e4 ), 0.0 ); vHi = vec4( 1e4 );
#else
  { int q = int( aPart + 0.5 ) * 2; int W = textureSize( uParts, 0 ).x; vLo = texelFetch( uParts, ivec2( q % W, q / W ), 0 ); vHi = texelFetch( uParts, ivec2( ( q + 1 ) % W, ( q + 1 ) / W ), 0 ); }
#endif` : ''}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
${HEAD}
${caps ? `varying vec4 vLo; varying vec4 vHi;
${ENTER}
${SHADE_HEAD}` : ''}`);
    f = f.replace('void main() {', `void main() {
  ${DROP}
${caps ? `  if ( ! gl_FrontFacing ) {
    vec4 e = cutEnter( vCutW );
    if ( e.w < 0.5 || vLo.w > 0.5 || any( lessThan( e.xyz, vLo.xyz - 0.004 ) ) || any( greaterThan( e.xyz, vHi.xyz + 0.004 ) ) || distance( e.xyz, vCutW ) > vHi.w ) discard;
    cutOn = true; cutP = e.xyz; cutN = ( e.xyz - uCutC ) / uCutR;
  }` : ''}`);
    if (caps) {
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if ( cutOn ) { normal = normalize( ( viewMatrix * vec4( cutN, 0.0 ) ).xyz ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.40, 0.41, 0.43 ), 0.5 ); roughnessFactor = 0.5; metalnessFactor *= 0.5; }`);
      f = f.replace('vBake * uBakeGain', '( cutOn ? vec3( 0.5 ) : vBake ) * uBakeGain').replace('mix( 1.0, vAO, uAOStrength )', '( cutOn ? 1.0 : mix( 1.0, vAO, uAOStrength ) )');
      f = f.replace('#include <lights_fragment_begin>', SHADOW);
    }
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key + '|cut' + (caps ? 'c' : '');
  return mat;
}
// the same for the shadow pass
export function cutDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { uniforms(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutW;').replace('#include <project_vertex>', `#include <project_vertex>\n${worldOf}`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('void main() {', `void main() {\n  ${DROP}`); };
  m.customProgramCacheKey = () => 'cutdepth'; return m;
}

// the cut boxes: one instanced cube, each drawn by its far side (so the eye may stand in front of any part of it)
function capMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.1, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    uniforms(sh); sh.uniforms.uSkin = BALL.skin;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iLo; attribute vec4 iHi; attribute vec3 iCol; varying vec3 vCutW; varying vec4 vLo; varying vec4 vHi; varying vec3 vCol;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mix( iLo.xyz - 0.002, iHi.xyz + 0.002, position + 0.5 ); vLo = iLo; vHi = iHi; vCol = iCol; vCutW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${HEAD}
uniform mat4 projectionMatrix; uniform float uSkin; varying vec4 vLo; varying vec4 vHi; varying vec3 vCol; float cutIn = 0.0;
${ENTER}
${SHADE_HEAD}`).replace('void main() {', `void main() {
  vec4 e = cutEnter( vCutW );
  if ( e.w < 0.5 || any( lessThan( e.xyz, vLo.xyz ) ) || any( greaterThan( e.xyz, vHi.xyz ) ) ) discard;
  vec3 q = min( e.xyz - vLo.xyz, vHi.xyz - e.xyz ), d = normalize( vCutW - cameraPosition ); vec3 sz = vHi.xyz - vLo.xyz;
  // (a flat part, as a wall panel: its faces full thickness, its long ends thinner, so a wall reads as two faces and a hollow)
  vec3 t = vLo.w * uSkin * mix( vec3( 1.0 ), vec3( 0.4 ), step( vec3( 3.5 * min( sz.x, min( sz.y, sz.z ) ) ), sz ) );
  cutOn = true; cutN = ( e.xyz - uCutC ) / uCutR;
  if ( t.x > 0.0 && all( greaterThan( q, t ) ) ) {
    // the hollow: on to the inside of the far wall (or, past it, out of the ball again)
    vec3 far = ( mix( vLo.xyz + t, vHi.xyz - t, step( 0.0, d ) ) - e.xyz ) / ( abs( d ) + 1e-6 ) * sign( d + 1e-9 );
    float k = min( far.x, min( far.y, far.z ) ); cutP = e.xyz + d * k; if ( distance( cutP, uCutC ) > uCutR ) discard;
    cutN = k == far.x ? vec3( - sign( d.x ), 0.0, 0.0 ) : k == far.y ? vec3( 0.0, - sign( d.y ), 0.0 ) : vec3( 0.0, 0.0, - sign( d.z ) );
    cutIn = 0.35 + 0.65 * exp( - 3.0 * k );
  } else cutP = e.xyz + cutN * vHi.w;
  vec4 cp = projectionMatrix * viewMatrix * vec4( cutP, 1.0 ); gl_FragDepth = clamp( cp.z / cp.w * 0.5 + 0.5, 0.0, 1.0 );`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = cutIn > 0.0 ? vec3( 0.05, 0.048, 0.045 ) * cutIn : vCol;`)
      .replace('#include <normal_fragment_maps>', `normal = normalize( ( viewMatrix * vec4( cutN, 0.0 ) ).xyz ); if ( cutIn > 0.0 ) { roughnessFactor = 0.9; metalnessFactor = 0.0; }`)
      .replace('#include <lights_fragment_begin>', SHADOW).replace('#include <opaque_fragment>', CALM);
  };
  m.customProgramCacheKey = () => 'cutcap'; return m;
}

// CUTTER for a set of built rooms: list = [{ built (buildRoom's), cutMats(zoneId) -> the cut materials by name }]
export function makeCutter() {
  const parts = [], meshes = [], leaves = [], depth = cutDepth(), group = new THREE.Group(); group.name = 'cuts';
  let tex = { value: null }, texDirty = false;
  const C = new THREE.Color(), own = new THREE.Color();
  function add(built, cutMats) {
    for (const z of built.zones) for (const m of [...z.group.children]) {
      const g = m.geometry, A = g.attributes.aPart; if (!A) throw new Error('cut: ' + z.id + ' ' + m.name + ' was built before its pieces were stamped');
      // the runs: a part starts at each mark
      const mark = A.array, P = g.attributes.position.array, ix = g.index.array, n = mark.length, id = new Float32Array(n), mine = [];
      const col = g.attributes.color, cs = col ? col.itemSize : 0, ck = col && col.array instanceof Uint8Array ? 1 / 255 : 1;
      for (let i = 0, q = null; i < n; i++) {
        if (mark[i]) { q = { id: parts.length, kind: mark[i], x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9, from: 0, count: 0, solid: m.name === 'solid', z, col: col ? [col.array[i * cs] * ck, col.array[i * cs + 1] * ck, col.array[i * cs + 2] * ck] : null }; parts.push(q); mine.push(q); }
        id[i] = q.id; const x = P[i * 3], y = P[i * 3 + 1], w = P[i * 3 + 2];
        if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x; if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y; if (w < q.z0) q.z0 = w; if (w > q.z1) q.z1 = w;
      }
      for (let t = 0; t < ix.length; t += 3) { const q = parts[id[ix[t]]]; if (!q.count) q.from = t; q.count += 3; }
      A.array = id; A.needsUpdate = true;
      if (m.name !== 'solid') g.deleteAttribute('aPart');
      // the parts the ball passes through: the same corners, their own list of triangles, a cut material
      const cg = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) cg.setAttribute(k, a);
      cg.boundingSphere = g.boundingSphere; cg.boundingBox = g.boundingBox;
      const mat = cutMats(z.id)[m.name]; if (!mat) throw new Error('cut: no cut material for ' + m.name);
      const cm = new THREE.Mesh(cg, mat); cm.name = 'cut:' + m.name; cm.matrixAutoUpdate = false; cm.castShadow = m.castShadow; cm.receiveShadow = m.receiveShadow; cm.renderOrder = m.renderOrder; cm.customDepthMaterial = depth; cm.visible = false;
      z.group.add(cm);
      const wholeIx = g.index, inIx = new THREE.BufferAttribute(new Uint32Array(ix.length), 1);
      meshes.push({ m, cm, z, wholeIx, inIx, cutIx: null, parts: mine, on: true });
    }
    // (the door leaves: instanced; drawn by a cut material while the cut is on, whatever stands outside dropped by it)
    for (const m of built.group.children) if (m.isInstancedMesh) leaves.push({ m, was: m.material, cut: cutMats('leaf')[m.name.split(':').pop()] });
    texDirty = true;
  }
  function partTexture() {
    const W = 512, H = Math.ceil(parts.length * 2 / W), d = new Float32Array(W * H * 4);
    parts.forEach((q, i) => d.set([q.x0, q.y0, q.z0, q.kind < 2.5 ? 1 : 0, q.x1, q.y1, q.z1, q.kind === 4 ? 0.1 : 1e4], i * 8));
    tex.value?.dispose(); tex.value = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); tex.value.needsUpdate = true; texDirty = false;
  }
  // the cap boxes
  const cube = new THREE.BoxGeometry(1, 1, 1), capMat = capMaterial(); let capMesh = null, room = 0;
  function capRoom(n) {
    if (capMesh && n <= room) return; room = Math.ceil(n * 1.5) + 256;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal); g.setIndex(cube.index);
    for (const [k, s] of [['iLo', 4], ['iHi', 4], ['iCol', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(room * s), s));
    if (capMesh) { capMesh.geometry.dispose(); capMesh.geometry = g; } else { capMesh = new THREE.Mesh(g, capMat); capMesh.name = 'caps'; capMesh.frustumCulled = false; capMesh.receiveShadow = true; group.add(capMesh); }
  }
  const METAL = new THREE.Color('#bdbcb8'), DARKM = new THREE.Color('#85827d');
  const cutter = {
    group, depth, capMat, parts, meshes, parted: tex, stats: { inside: 0, cut: 0, gone: 0, boxes: 0, ms: 0 },
    add,
    // draw for a ball S ({ r, x, y, z }), or whole (null). hide(zone id): zones not drawn (the roof lifted off)
    apply(S, hide = () => false) {
      const t0 = performance.now(), st = cutter.stats; st.inside = st.cut = st.gone = 0; if (texDirty) partTexture();
      if (!S) {
        for (const M of meshes) { M.m.geometry.setIndex(M.wholeIx); M.m.geometry.setDrawRange(0, Infinity); M.m.visible = true; M.cm.visible = false; }
        for (const L of leaves) { L.m.material = L.was; L.m.customDepthMaterial = undefined; }
        if (capMesh) capMesh.visible = false; st.ms = performance.now() - t0; return;
      }
      BALL.c.value.set(S.x, S.y, S.z); BALL.r.value = S.r;
      const boxes = [];
      for (const M of meshes) {
        const src = M.wholeIx.array, dst = M.inIx.array; let n = 0, cn = 0, sig = 7; const cut = [], ins = [];
        for (const q of M.parts) {
          const s = sideOf(S, q.x0, q.y0, q.z0, q.x1, q.y1, q.z1);
          if (s > 0) { st.inside++; ins.push(q); n += q.count; } else if (s === 0) { st.cut++; cut.push(q); cn += q.count; if (q.solid && q.kind < 2.5 && !hide(M.z.id) && M.z.group.visible) boxes.push(q); } else st.gone++;
          sig = Math.imul(sig ^ (s + 2), 0x01000193);
        }
        // (the same parts whole and cut as last time, as for most meshes while a slider moves: their lists stand as they are)
        const same = sig === M.sig; M.sig = sig;
        if (!same) { let k = 0; for (const q of ins) { dst.set(src.subarray(q.from, q.from + q.count), k); k += q.count; } M.inIx.updateRange.offset = 0; M.inIx.updateRange.count = n || 1; M.inIx.needsUpdate = true; }
        M.m.geometry.setIndex(M.inIx); M.m.geometry.setDrawRange(0, n); M.m.visible = n > 0;
        if (cn && !same) {
          if (!M.cutIx || M.cutIx.array.length < cn) { M.cutIx = new THREE.BufferAttribute(new Uint32Array(Math.ceil(cn * 1.4)), 1); M.cm.geometry.dispose(); M.cm.geometry.setIndex(M.cutIx); }
          let k = 0; for (const q of cut) { M.cutIx.array.set(src.subarray(q.from, q.from + q.count), k); k += q.count; }
          M.cutIx.needsUpdate = true; M.cm.geometry.setDrawRange(0, cn);
        }
        M.cm.visible = cn > 0;
      }
      for (const L of leaves) { L.m.material = L.cut; L.m.customDepthMaterial = depth; }
      capRoom(boxes.length); capMesh.visible = boxes.length > 0; capMesh.geometry.instanceCount = boxes.length;
      const { iLo, iHi, iCol } = capMesh.geometry.attributes;
      boxes.forEach((q, i) => {
        const m = Math.min(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0), vol = (q.x1 - q.x0) * (q.y1 - q.y0) * (q.z1 - q.z0);
        const skin = q.kind === 2 || m < SHELL.thin ? 0 : Math.max(SHELL.least, Math.min(SHELL.most, m * SHELL.share));
        // (two boxes that overlap at the cut: the smaller stands a hair further out, so they never flicker)
        const lift = 0.0045 - 0.0006 * Math.max(-3.5, Math.min(3.5, Math.log10(vol) + 1.5));
        iLo.array.set([q.x0, q.y0, q.z0, skin], i * 4); iHi.array.set([q.x1, q.y1, q.z1, lift], i * 4);
        // (cut metal: pale where the paint is pale, darker where it is dark; concrete stays concrete)
        const lum = q.col[0] * 0.3 + q.col[1] * 0.6 + q.col[2] * 0.1; own.setRGB(...q.col); if (q.kind === 2) C.copy(own); else C.copy(lum > 0.2 ? METAL : DARKM).lerp(own, 0.18);
        iCol.array.set([C.r, C.g, C.b], i * 3);
      });
      iLo.needsUpdate = iHi.needsUpdate = iCol.needsUpdate = true; st.boxes = boxes.length; st.ms = performance.now() - t0;
    },
  };
  return cutter;
}
