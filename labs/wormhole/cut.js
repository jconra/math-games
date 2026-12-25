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
//    A WALL is not a row of little boxes: its panels, bands and seams are one skin on the wall's front. Each is drawn as
//    a sheet 2 cm thick with the wall's one dark hollow behind it, running on into its neighbours', so that however
//    flat the ball meets a wall it reads as skin, hollow, wadding, hollow, skin. Ribs and posts are solid steel.
// 3. EVERYTHING ELSE (cables, rounded frames, coils) is solid: where the eye's line enters the ball inside such a part the
//    first thing it meets is the part's own back, and that back is painted as cut metal.
// 4. THE MAKER'S OWN MODELS are open shells pushed into one another, with no inside to speak of. Where each is solid was
//    worked out once (models.js cutFace): for each the ball passes through, a box round it is drawn whose pixels ask that,
//    at the point where the eye's line enters the ball: solid there, and it is cut like the lab's walls, on the ball itself: a
//    thin metal skin (MODEL_SKIN) round a dark hollow. Seen through the cut, the backs of its surfaces are that same dark.
// A cut face takes the light its own part has (the room's lamps, the day from outside), and mirrors what its room does.
// From inside the ball none of this shows: the cut faces outward.
import * as THREE from 'three';
import { builtPiece, expand, compact } from '../../pi-nebula/kit/layout.js';
import { sideOf } from './plan.js?v=5';
import { daylight, dayUniforms, DAY_GLSL } from './daylight.js?v=2';
import { cutLamps, lamplight, lampUniforms, batteryGlass, LAMP_GLSL } from './emergency.js?v=4';
import { chargelight } from './charge.js?v=2';
import { U as KU } from '../../pi-nebula/kit/materials.js';
import { MODEL_MATS, cutFace, standing } from './models.js?v=2';
import { STAND_GLSL, standUniforms, pageLights, plain } from './stand.js?v=1';

export const BALL = { c: { value: new THREE.Vector3(0, 3.5, 0) }, r: { value: 13 }, skin: { value: 1 } };
export const SHELL = { thin: 0.07, share: 0.24, most: 0.045, least: 0.016, card: 0.009 };       // (card: the wall of a carton inside a cabinet or a crate; a box thinner than `thin` is solid; a shell's wall: a share of its thinnest side, within these)
// is the power out? (the lab turns the kit's saved light down to a trace of itself when it is: lab.js power)
export const OUT = { get value() { return KU.bakeGain.value < 0.5 ? 1 : 0; } };
const STAMPED = new WeakSet();
export const CAPPED = new Set(['solid', ...MODEL_MATS]);                          // (the materials whose parts have a middle to show: the rest are screens, lights, stencils and glass)
// what a part is, where the ball cuts it: 1 a hollow box, 2 a solid box, 3 solid whatever its shape, 4 a pipe, 5 a panel of
// an inside wall, 7 a panel of an outside wall, 6 a wall's back board or a rib's back plate (nothing of it is drawn at the
// cut), 8 a post on a wall's front: solid, and only what stands out of the wall's skin (the wall's hollow runs on behind it)
const WALLS = new Set(['wall', 'labWall1', 'trim', 'labTrim1', 'filler']);
// (a part may say so itself: userData.cut 'solid' a solid box, 'whole' solid whatever its shape, 'pipe')
export function kindOf(id, g) {
  if (g.userData.cut === 'whole') return 3; if (g.userData.cut === 'solid') return 2; if (g.userData.cut === 'pipe') return 4; if (!isBox(g)) return 3;
  // (a crate's coloured band goes round it, not through it: nothing of it is drawn at the cut)
  if (id === 'crate' && band(g)) return 6;
  if (id === 'corner' || id === 'beam') return 2; if (id !== 'rib' && !WALLS.has(id) && id !== 'labSkin') return 1;
  // (a wall's panels are drawn without a back: which way is it, and how far from the wall's line is the front?)
  const N = g.attributes.normal, P = g.attributes.position; let front = 0, back = 0; for (let i = 0; i < N.count; i++) { if (N.getZ(i) > 0.9) front = 1; if (N.getZ(i) < -0.9) back = 1; }
  let far = 0, x0 = 1e9, x1 = -1e9; for (let i = 0; i < P.count; i++) { far = Math.max(far, Math.abs(P.getZ(i))); x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); }
  if (id === 'rib') return far < 0.22 ? 6 : 8; if (front === back) return 1;
  if (id === 'labSkin') return 7; if (far < 0.08) return 6; return x1 - x0 < 0.16 && far > 0.25 ? 8 : far > 0.32 ? 1 : 5;
}
const band = (g) => { const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z; return h > 0.07 && h < 0.15 && w > 0.4 && d > 0.4; };
// what is kept with a wall's part besides: which of its corners is on its front (so its way round is known once it is in its
// place), and for a post how much of it stands out of the skin, in tenths of a millimetre
function facts(geo, kind, a) {
  const P = geo.attributes.position, N = geo.attributes.normal; let far = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) > Math.abs(far)) far = P.getZ(i);
  for (let i = 0; i < N.count; i++) if (N.getZ(i) * Math.sign(far) > 0.9) { a[1] = - (i + 1); break; }
  if (kind === 8) a[2] = - 1e5 - Math.round((Math.abs(far) - 0.2) * 1e4);
}

// mark the first corner of every part of every piece in a room file, so the parts can be found again once merged
export function stampPieces(rooms) {
  const mark = (p, id) => {
    if (STAMPED.has(p)) return; STAMPED.add(p);
    for (const part of p.parts) { const n = part.geo.attributes.position.count, a = new Float32Array(n); const k = a[0] = kindOf(id, part.geo); if (k === 5 || k > 6) facts(part.geo, k, a); part.geo.setAttribute('aPart', new THREE.BufferAttribute(a, 1)); }
    for (const mv of p.movers) mark(mv.piece, 'leaf');
  };
  for (const r of rooms) for (const pl of expand(r.pieces)) mark(builtPiece(pl.piece, pl.variant, r.coarse), pl.piece);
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

// (the maker's models cut open: how wide the metal edge of a thin sheet shows, in metres, and the dark inside, as deep in a wall's
// hollow; a solid part's skin is thicker the larger the model, up to a wall's 2 cm: uThick, below)
const MODEL_SKIN = 0.012, HOLLOW = 'vec3( 0.017, 0.016, 0.015 )';
const DROP = 'if ( distance( vCutW, uCutC ) > uCutR ) discard;';
const HEAD = `varying vec3 vCutW; uniform vec3 uCutC; uniform float uCutR;\n${STAND_GLSL}`;
// where the line from the eye through w enters the ball (vec4: the point, 1), or w = 0 where it never does from outside
const ENTER = `vec4 cutEnter( vec3 w ) {
  vec3 eye = cutEye, o = eye - uCutC, d = normalize( w - eye ); float b = dot( o, d ), h = b * b - dot( o, o ) + uCutR * uCutR;
  if ( h <= 0.0 ) return vec4( 0.0 ); float t = - b - sqrt( h ); if ( t <= 0.0 ) return vec4( 0.0 );
  return vec4( eye + d * t, 1.0 );
}`;
// (every mesh of the lab hangs on its root with no move of its own, so where a corner is, is where it is in the plan: stand.js)
const worldOf = `{ vec4 cutP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  cutP = instanceMatrix * cutP;
#endif
  vCutW = cutP.xyz; }`;
// the sun's shadow looked up at the cut's own point, not at the surface behind it (any sun's, the lab's own or the page's: each by
// the matrix three.js hands over for it)
function cutLights(sh, indoors) { pageLights(sh, indoors); sh.fragmentShader = sh.fragmentShader.replace(/vDirectionalShadowCoord\[ i \]/g, 'cutShadow( vDirectionalShadowCoord[ i ], directionalShadowMatrix[ i ] )'); }
const SHADE_HEAD = `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
vec3 cutP = vec3( 0.0 ); vec3 cutN = vec3( 0.0, 1.0, 0.0 ); bool cutOn = false;
vec4 cutShadow( vec4 v, mat4 m ) { return cutOn ? m * ( uToWorld * vec4( cutP + cutN * 0.03, 1.0 ) ) : v; }`;

// (a pixel that catches the sun in a chrome edge or a rivet is many times brighter than any lamp, and the bloom would make a
// blot of it: held to a lit white. Every lit material of the lab goes through this)
const CALM = 'outgoingLight = min( max( outgoingLight, vec3( 0.0 ) ), vec3( 1.9 ) ) * uGain;\n#include <opaque_fragment>';
// day: this material is indoors, and takes the day that comes in at the cut (daylight.js), and with the power out the battery
// lamps' red (emergency.js)
export function calm(mat, day = false) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  plain(mat);
  mat.onBeforeCompile = (sh, r) => { was(sh, r); standUniforms(sh); if (day) { daylight(sh); lamplight(sh, OUT); chargelight(sh); } pageLights(sh, day); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${STAND_GLSL}`).replace('#include <opaque_fragment>', CALM); }; mat.customProgramCacheKey = () => key + '|calm' + (day ? 'd' : ''); return mat;
}
// (the kit's glowing material: the battery lamps' glass in it is lit when the rest goes dark)
const GLASSED = new WeakSet();
function glassed(mat) {
  if (GLASSED.has(mat)) return; GLASSED.add(mat); const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => { was(sh, r); batteryGlass(sh, OUT); }; mat.customProgramCacheKey = () => key + '|battery'; mat.needsUpdate = true;
}
function uniforms(sh) { sh.uniforms.uCutC = BALL.c; sh.uniforms.uCutR = BALL.r; standUniforms(sh); }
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
${mat.map ? `    // (the maker's models: their own face covers what is solid; a thin sheet by itself is cut metal just at its edge)
    cutOn = e.w > 0.5 && distance( e.xyz, vCutW ) < ${MODEL_SKIN.toFixed(3)}; cutBack = e.w > 0.5 && ! cutOn;` : `    if ( e.w < 0.5 || vLo.w > 0.5 || any( lessThan( e.xyz, vLo.xyz - 0.004 ) ) || any( greaterThan( e.xyz, vHi.xyz + 0.004 ) ) || distance( e.xyz, vCutW ) > vHi.w ) discard;
    cutOn = true;`}
    if ( cutOn ) { cutP = e.xyz; cutN = ( e.xyz - uCutC ) / uCutR; }
  }` : ''}`);
    if (caps) {
      f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if ( cutOn ) { normal = normalize( ( viewMatrix * ( uToWorld * vec4( cutN, 0.0 ) ) ).xyz ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.40, 0.41, 0.43 ), CUT_PLAIN ); roughnessFactor = 0.5; metalnessFactor *= 0.5; }`);
      if (mat.map) f = f.replace('#include <opaque_fragment>', `if ( cutBack ) outgoingLight = ${HOLLOW} * uGain;\n#include <opaque_fragment>`).replace('void main() {', 'bool cutBack = false;\nvoid main() {');
      f = f.replace('mix( 1.0, vAO, uAOStrength )', '( cutOn ? 1.0 : mix( 1.0, vAO, uAOStrength ) )');
      f = f.replace(/vDirectionalShadowCoord\[ i \]/g, 'cutShadow( vDirectionalShadowCoord[ i ], directionalShadowMatrix[ i ] )').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if ( cutOn ) totalEmissiveRadiance = vec3( 0.0 );').replace('#include <common>', `#include <common>
#define CUT_PLAIN ${mat.map ? '0.86' : '0.5'}`);      // (a part with a picture on it: plain metal inside, not its picture)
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
function capMaterial(day) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.1, side: THREE.BackSide }); plain(m);
  m.onBeforeCompile = (sh) => {
    uniforms(sh); cutLights(sh, day); dayUniforms(sh); lampUniforms(sh, OUT); sh.uniforms.uSkin = BALL.skin; sh.uniforms.uBakeGain = KU.bakeGain;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iLo; attribute vec4 iHi; attribute vec3 iCol; attribute vec3 iLit; varying vec3 vCutW; varying vec4 vLo; varying vec4 vHi; varying vec3 vCol; varying vec3 vLit;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mix( iLo.xyz - 0.002, iHi.xyz + 0.002, position + 0.5 ); vLo = iLo; vHi = iHi; vCol = iCol; vLit = iLit; vCutW = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${HEAD}
uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform float uSkin; uniform float uBakeGain; varying vec4 vLo; varying vec4 vHi; varying vec3 vCol; varying vec3 vLit; float cutIn = 0.0;
${ENTER}
${DAY_GLSL}
${LAMP_GLSL}
${SHADE_HEAD}`).replace('void main() {', `void main() {
  vec4 e = cutEnter( vCutW );
  if ( e.w < 0.5 || any( lessThan( e.xyz, vLo.xyz ) ) || any( greaterThan( e.xyz, vHi.xyz ) ) ) discard;
  vec3 q = min( e.xyz - vLo.xyz, vHi.xyz - e.xyz ), d = normalize( vCutW - cutEye ); vec3 sz = vHi.xyz - vLo.xyz;
  // (a flat part, as a wall panel: its faces full thickness, its long ends thinner, so a wall reads as two faces and a hollow)
  vec3 t = vLo.w * uSkin * mix( vec3( 1.0 ), vec3( 0.4 ), step( vec3( 3.5 * min( sz.x, min( sz.y, sz.z ) ) ), sz ) );
  cutOn = true; cutN = ( e.xyz - uCutC ) / uCutR;
  if ( vLo.w > 9.5 ) {
    // a wall's panel: a sheet at its front, a thin lining at its back, and between them the wall's hollow: plain dark, on
    // the ball's own surface, so nothing of the seams, studs and panel sides behind it shows through
    int way = int( vLo.w - 9.5 ); float a = way < 2 ? e.x : e.z, lo = way < 2 ? vLo.x : vLo.z, hi = way < 2 ? vHi.x : vHi.z; bool up = way == 0 || way == 2;
    float front = up ? hi - a : a - lo, back = ( hi - lo ) - front;
    if ( front > 0.02 && back > 0.012 ) { cutP = e.xyz + cutN * 0.0004; cutIn = 9.0 + smoothstep( 0.0, 0.16, front );
    } else { cutP = e.xyz + cutN * vHi.w; if ( front > 0.02 ) cutIn = - 1.0; }
  } else if ( t.x > 0.0 && all( greaterThan( q, t ) ) ) {
    // the hollow: on to the inside of the far wall (or, past it, out of the ball again)
    vec3 far = ( mix( vLo.xyz + t, vHi.xyz - t, step( 0.0, d ) ) - e.xyz ) / ( abs( d ) + 1e-6 ) * sign( d + 1e-9 );
    float k = min( far.x, min( far.y, far.z ) ); cutP = e.xyz + d * k; if ( distance( cutP, uCutC ) > uCutR ) discard;
    cutN = k == far.x ? vec3( - sign( d.x ), 0.0, 0.0 ) : k == far.y ? vec3( 0.0, - sign( d.y ), 0.0 ) : vec3( 0.0, 0.0, - sign( d.z ) );
    cutIn = 0.35 + 0.65 * exp( - 3.0 * k );
  } else cutP = e.xyz + cutN * vHi.w;
  vec4 cp = projectionMatrix * modelViewMatrix * vec4( cutP, 1.0 ); gl_FragDepth = clamp( cp.z / cp.w * 0.5 + 0.5, 0.0, 1.0 );`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = cutIn > 0.0 ? vec3( 0.05, 0.048, 0.045 ) * min( cutIn, 1.0 ) : cutIn < 0.0 ? vCol * 0.45 : vCol;`)
      .replace('#include <normal_fragment_maps>', `normal = normalize( ( viewMatrix * ( uToWorld * vec4( cutN, 0.0 ) ) ).xyz ); if ( cutIn > 0.0 ) { roughnessFactor = 0.9; metalnessFactor = 0.0; }`)
      // (the light its own part has: the lamps' as the part's corners have it, and the day)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += vLit * uBakeGain * BRDF_Lambert( material.diffuseColor );')
      .replace('#include <opaque_fragment>', `${day ? 'outgoingLight += ( dayAt( cutP, cutN ) * DAYLIGHT + lampsAt( cutP, cutN ) ) * BRDF_Lambert( material.diffuseColor );\n' : ''}if ( cutIn > 8.0 ) outgoingLight = mix( vec3( 0.036, 0.034, 0.031 ), vec3( 0.017, 0.016, 0.015 ), cutIn - 9.0 );\n${CALM}`);
  };
  m.customProgramCacheKey = () => 'cutcap' + (day ? 'd' : ''); return m;
}

// the maker's own models: a box round each, its pixels the solid part of the ball's face
const FACE_LIFT = 0.002, FACE = new THREE.Color('#bdbcb8');
function faceMaterial(q) {
  const D = cutFace(q.kind), m = new THREE.MeshStandardMaterial({ color: FACE, roughness: 0.55, metalness: 0.1, side: THREE.BackSide });
  const toMap = new THREE.Matrix4().makeRotationY(q.turn).scale(new THREE.Vector3(q.scale, q.scale, q.scale)).setPosition(...q.at).invert(), size = new THREE.Vector3(...D.d), o = new THREE.Vector3(...D.o);
  q.lit = { value: new THREE.Vector3() };
  plain(m);
  m.onBeforeCompile = (sh) => {
    uniforms(sh); cutLights(sh, true); dayUniforms(sh); sh.uniforms.uBakeGain = KU.bakeGain; Object.assign(sh.uniforms, { uSolid: { value: D.tex }, uToMap: { value: toMap }, uMapO: { value: o }, uMapS: { value: D.s }, uDeep: { value: 2 * D.reach * D.s * q.scale }, uThick: { value: Math.min(0.8 * D.reach * D.s * q.scale, Math.max(0.006, Math.min(0.02, 0.011 * D.s * q.scale * Math.max(...D.d)))) }, uMapD: { value: size }, uLit: q.lit });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutW;').replace('#include <project_vertex>', `#include <project_vertex>\n${worldOf}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${HEAD}
uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform float uBakeGain; uniform highp sampler3D uSolid; uniform mat4 uToMap; uniform vec3 uMapO; uniform float uMapS; uniform float uDeep; uniform float uThick; uniform vec3 uMapD; uniform vec3 uLit;
${ENTER}
${DAY_GLSL}
${SHADE_HEAD}`).replace('void main() {', `void main() {
  vec4 e = cutEnter( vCutW ); if ( e.w < 0.5 ) discard;
  vec3 g = ( ( uToMap * vec4( e.xyz, 1.0 ) ).xyz - uMapO ) / uMapS; if ( any( lessThan( g, vec3( 0.0 ) ) ) || any( greaterThan( g, uMapD - 1.0 ) ) ) discard;
  float deep = texture( uSolid, ( g + 0.5 ) / uMapD ).r; if ( deep > 0.5 ) discard;
  // (how many metres in from its surface: the map knows it for the first two of its own steps)
  bool hollow = ( 0.5 - deep ) * uDeep > uThick;
  cutOn = true; cutN = ( e.xyz - uCutC ) / uCutR; cutP = e.xyz + cutN * ${FACE_LIFT};
  vec4 cp = projectionMatrix * modelViewMatrix * vec4( cutP, 1.0 ); gl_FragDepth = clamp( cp.z / cp.w * 0.5 + 0.5, 0.0, 1.0 );`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * ( uToWorld * vec4( cutN, 0.0 ) ) ).xyz );')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += uLit * uBakeGain * BRDF_Lambert( material.diffuseColor );')
      .replace('#include <opaque_fragment>', `outgoingLight += dayAt( cutP, cutN ) * DAYLIGHT * BRDF_Lambert( material.diffuseColor );\nif ( hollow ) outgoingLight = ${HOLLOW};\n${CALM}`);
  };
  m.customProgramCacheKey = () => 'cutface'; return m;
}
// the light on a part: the middle of what its corners have (every fourth corner is enough)
function litOf(B, from, n) { const o = [0, 0, 0]; if (!B) return o; let k = 0; for (let i = from; i < from + n; i += 4, k++) for (let c = 0; c < 3; c++) o[c] += B.array[i * 3 + c]; return o.map((v) => v / k); }
// CUTTER for a set of built rooms: .add(buildRoom's, zone => its cut materials by name). setOf(zone): which set of cut boxes a
// zone's go with (each set a draw of its own, mirroring its own surroundings); outdoors: the sets that stand in the open
export function makeCutter({ setOf = () => 'all', outdoors = [] } = {}) {
  const parts = [], meshes = [], leaves = [], depth = cutDepth(), group = new THREE.Group(); group.name = 'cuts';
  let tex = { value: null }, texDirty = false;
  const C = new THREE.Color(), own = new THREE.Color();
  function add(built, cutMats) {
    for (const z of built.zones) for (const m of [...z.group.children]) take(z, m, cutMats);
    // (the door leaves: instanced; drawn by a cut material while the cut is on, whatever stands outside dropped by it)
    for (const m of built.group.children) if (m.isInstancedMesh) leaves.push({ m, was: m.material, cut: cutMats('leaf')[m.name.split(':').pop()] });
  }
  // one mesh of a zone, its parts found by their marks. holds: what is inside things, a run of its corners for each: [first corner, the thing]
  function take(z, m, cutMats, holds = null) {
      const g = m.geometry, A = g.attributes.aPart; if (!A) throw new Error('cut: ' + z.id + ' ' + m.name + ' was built before its pieces were stamped');
      // the runs: a part starts at each mark
      const mark = A.array, P = g.attributes.position.array, ix = g.index.array, n = mark.length, id = new Float32Array(n), mine = [];
      const col = g.attributes.color, cs = col ? col.itemSize : 0, ck = col && col.array instanceof Uint8Array ? 1 / 255 : 1;
      for (let i = 0, q = null; i < n; i++) {
        if (mark[i] < -9e4) q.out = (-mark[i] - 1e5) / 1e4; else if (mark[i] < 0) q.front = q.v0 - mark[i] - 1;
        if (mark[i] > 0) { q = { id: parts.length, kind: mark[i], x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9, from: 0, count: 0, v0: i, vn: 0, solid: m.name === 'solid', z, col: col ? [col.array[i * cs] * ck, col.array[i * cs + 1] * ck, col.array[i * cs + 2] * ck] : null }; parts.push(q); mine.push(q); }
        id[i] = q.id; q.vn++; const x = P[i * 3], y = P[i * 3 + 1], w = P[i * 3 + 2];
        if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x; if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y; if (w < q.z0) q.z0 = w; if (w > q.z1) q.z1 = w;
      }
      if (holds) for (const q of mine) for (const [v0, box] of holds) if (q.v0 >= v0) q.within = box;
      for (let t = 0; t < ix.length; t += 3) { const q = parts[id[ix[t]]]; if (!q.count) q.from = t; q.count += 3; }
      if (m.name === 'solid') for (const q of mine) {
        if (q.kind === 6) continue; q.lit = litOf(g.attributes.aBake, q.v0, q.vn);
        // (a wall's part: which way its front looks. 0 +x, 1 -x, 2 +z, 3 -z)
        if (q.front != null) { const N = g.attributes.normal, nx = N.getX(q.front), nz = N.getZ(q.front); q.way = Math.abs(nx) > 0.7 ? (nx > 0 ? 0 : 1) : nz > 0 ? 2 : 3; }
      }
      if (MODEL_MATS.includes(m.name)) for (const q of mine) { q.model = m.name; q.lit = litOf(g.attributes.aBake, q.v0, q.vn); }
      A.array = id; A.needsUpdate = true;
      if (!CAPPED.has(m.name)) g.deleteAttribute('aPart');
      // the parts the ball passes through: the same corners, their own list of triangles, a cut material
      const cg = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) cg.setAttribute(k, a);
      cg.boundingSphere = g.boundingSphere; cg.boundingBox = g.boundingBox;
      const mat = cutMats(z.id)[m.name]; if (!mat) throw new Error('cut: no cut material for ' + m.name); if (m.name === 'glow') { glassed(m.material); glassed(mat); }
      const cm = new THREE.Mesh(cg, mat); cm.name = 'cut:' + m.name; cm.matrixAutoUpdate = false; cm.castShadow = m.castShadow; cm.receiveShadow = m.receiveShadow; cm.renderOrder = m.renderOrder; cm.customDepthMaterial = depth; cm.visible = false;
      z.group.add(cm);
      const wholeIx = g.index, inIx = new THREE.BufferAttribute(new Uint32Array(ix.length), 1);
      meshes.push({ m, cm, z, wholeIx, inIx, cutIx: null, parts: mine, inside: !!holds });
    texDirty = true;
  }
  function partTexture() {
    const W = 512, H = Math.ceil(parts.length * 2 / W), d = new Float32Array(W * H * 4);
    parts.forEach((q, i) => d.set([q.x0, q.y0, q.z0, q.kind < 2.5 || q.kind > 4.5 ? 1 : 0, q.x1, q.y1, q.z1, q.kind === 4 ? 0.1 : 1e4], i * 8));
    tex.value?.dispose(); tex.value = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); tex.value.needsUpdate = true; texDirty = false;
  }
  // the cap boxes
  const cube = new THREE.BoxGeometry(1, 1, 1), caps = {}, faces = [];
  function capSet(k) { return (caps[k] ||= { mat: capMaterial(!outdoors.includes(k)), mesh: null, room: 0 }); }
  function capRoom(K, k, n) {
    if (K.mesh && n <= K.room) return; K.room = Math.ceil(n * 1.5) + 64;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', cube.attributes.position); g.setAttribute('normal', cube.attributes.normal); g.setIndex(cube.index);
    for (const [name, s] of [['iLo', 4], ['iHi', 4], ['iCol', 3], ['iLit', 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(K.room * s), s));
    if (K.mesh) { K.mesh.geometry.dispose(); K.mesh.geometry = g; } else { K.mesh = new THREE.Mesh(g, K.mat); K.mesh.name = 'caps:' + k; K.mesh.frustumCulled = false; K.mesh.receiveShadow = true; group.add(K.mesh); }
  }
  const METAL = new THREE.Color('#bdbcb8'), DARKM = new THREE.Color('#85827d');
  const cutter = {
    // the maker's models among a building's pieces: each its own face for the ball (after add)
    addModels(rooms) {
      for (const r of rooms) for (const pl of expand(r.pieces)) {
        const q = standing(pl); if (!q) continue; q.key = pl.piece; q.room = r.id; const D = cutFace(q.kind), g = new THREE.BoxGeometry(...D.d.map((v) => (v - 1) * D.s)).translate(...D.o.map((v, i) => v + (D.d[i] - 1) * D.s / 2));
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(q.turn).scale(new THREE.Vector3(q.scale, q.scale, q.scale)).setPosition(...q.at));
        const m = q.mesh = new THREE.Mesh(g, faceMaterial(q)); m.name = 'face:' + q.kind; m.receiveShadow = true; m.visible = false; g.computeBoundingBox(); q.box = g.boundingBox.clone(); group.add(m); faces.push(q);
        // (its light: that of its own part, the one standing where it stands)
        const far = (p) => Math.hypot((p.x0 + p.x1) / 2 - (q.box.min.x + q.box.max.x) / 2, (p.z0 + p.z1) / 2 - (q.box.min.z + q.box.max.z) / 2), part = parts.filter((p) => p.model === pl.piece).sort((a, b) => far(a) - far(b))[0]; q.part = part; q.lit.value.set(...part.lit);
      }
    },
    // WHAT IS INSIDE THINGS (parts.js contentsOf), for every cabinet, crate and box of a building's rooms (after add): built
    // here, once, a mesh a zone beside the zone's own, its parts cut as any others; each is drawn only while the ball goes
    // through the thing it is in. Its light: the thing's own, less of it, for it is in a box
    addInsides(built, rooms, contentsOf, mats, cutMats) {
      const E = new THREE.Matrix4(), v = new THREE.Vector3(), box = new THREE.Box3();
      for (const r of rooms) {
        const z = built.zones.find((q) => q.id === r.id), out = { position: [], normal: [], uv: [], color: [], aRMW: [], aAO: [], aBake: [], aPart: [] }, ix = [], holds = []; if (!r.things || !z) continue;
        for (const pl of expand(r.things)) {
          const own = builtPiece(pl.piece, pl.variant, r.coarse), roomy = own.parts.filter((q) => q.mat === 'solid' && q.geo.attributes.aPart.array[0] === 1).map((q) => { q.geo.computeBoundingBox(); return q.geo.boundingBox; }).map((b) => [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z]);
          const inner = roomy.filter((b) => Math.min(b[1] - b[0], b[3] - b[2], b[5] - b[4]) > 0.2).map((b) => { const t = Math.min(SHELL.most, SHELL.share * Math.min(b[1] - b[0], b[3] - b[2], b[5] - b[4])) + 0.003; return b.map((q, i) => (i % 2 ? q - t : q + t)); });
          const o = pl.off || [0, 0, 0], k = pl.turn % 4, co = [1, 0, -1, 0][k], si = [0, 1, 0, -1][k]; E.makeRotationY(k * Math.PI / 2).setPosition(pl.cell[0] + o[0] * co + o[2] * si, o[1], pl.cell[1] - o[0] * si + o[2] * co);
          // (a box at a time, so that of a shelf of cases only the case that is cut has anything in it)
          const all = pl.piece === 'cabinet' || pl.variant === 'cart', seed = Math.abs(Math.round(pl.cell[0] * 2) * 3 + Math.round(pl.cell[1] * 2) * 5 + pl.turn);
          for (const [i, boxes] of (all ? [inner] : inner.map((b) => [b])).entries()) {
            const c = contentsOf(pl.piece, pl.variant, seed + i, boxes); if (!c) continue;
            box.makeEmpty(); if (all) { for (const q of own.parts) if (q.mat === 'solid') box.union(q.geo.boundingBox || (q.geo.computeBoundingBox(), q.geo.boundingBox)); } else { const b = boxes[0]; box.min.set(b[0], b[2], b[4]).subScalar(SHELL.most); box.max.set(b[1], b[3], b[5]).addScalar(SHELL.most); } box.applyMatrix4(E);
            const lit = [0, 0, 0]; let n = 0; for (const q of parts) if (q.z === z && q.solid && q.lit && q.x0 > box.min.x - 0.01 && q.x1 < box.max.x + 0.01 && q.y0 > box.min.y - 0.01 && q.y1 < box.max.y + 0.01 && q.z0 > box.min.z - 0.01 && q.z1 < box.max.z + 0.01) { n++; q.lit.forEach((l, j) => { lit[j] += l; }); }
            holds.push([out.aAO.length, [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]]);
            for (const part of c.parts) {
              const g = part.geo, A = g.attributes, m = A.position.count, base = out.aAO.length, mark = kindOf('inside', g);
              for (let j = 0; j < m; j++) { v.fromBufferAttribute(A.position, j).applyMatrix4(E); out.position.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, j).transformDirection(E); out.normal.push(v.x, v.y, v.z); out.uv.push(v.x, v.y); out.aAO.push(0.72); out.aBake.push(...lit.map((l) => l / (n || 1) * 0.5)); out.aPart.push(j ? 0 : mark); }
              out.color.push(...A.color.array); out.aRMW.push(...A.aRMW.array); for (const j of g.index.array) ix.push(j + base); g.dispose();
            }
          }
        }
        if (!holds.length) continue; const g = new THREE.BufferGeometry(), size = { uv: 2, aAO: 1, aPart: 1 }; for (const [k, a] of Object.entries(out)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), size[k] || 3));
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); compact(g, 'color', Uint8Array, 255);
        const m = new THREE.Mesh(g, mats(r.id).solid); m.name = 'solid'; m.matrixAutoUpdate = false; m.receiveShadow = true; m.visible = false; z.group.add(m); take(z, m, cutMats, holds);
      }
    },
    group, faces, depth, caps, capSet, parts, meshes, parted: tex, stats: { inside: 0, cut: 0, gone: 0, boxes: 0, ms: 0 },
    add,
    // draw for a ball S ({ r, x, y, z }), or whole (null). hide(zone id): zones not drawn (the roof lifted off)
    apply(S, hide = () => false) {
      const t0 = performance.now(), st = cutter.stats; st.inside = st.cut = st.gone = 0; if (texDirty) partTexture(); cutLamps(S);
      if (!S) {
        for (const M of meshes) { M.m.geometry.setIndex(M.wholeIx); M.m.geometry.setDrawRange(0, Infinity); M.m.visible = !M.inside; M.cm.visible = false; }
        for (const L of leaves) { L.m.material = L.was; L.m.customDepthMaterial = undefined; }
        for (const K of Object.values(caps)) if (K.mesh) K.mesh.visible = false; for (const q of faces) q.mesh.visible = false; st.ms = performance.now() - t0; return;
      }
      BALL.c.value.set(S.x, S.y, S.z); BALL.r.value = S.r;
      const sets = {}; for (const q of faces) q.mesh.visible = sideOf(S, q.box.min.x, q.box.min.y, q.box.min.z, q.box.max.x, q.box.max.y, q.box.max.z) === 0;
      for (const M of meshes) {
        const src = M.wholeIx.array, dst = M.inIx.array; let n = 0, cn = 0, sig = 7; const cut = [], ins = [];
        for (const q of M.parts) {
          // (what is inside a thing the ball does not open is not there)
          const s = q.within && sideOf(S, ...q.within) !== 0 ? -1 : sideOf(S, q.x0, q.y0, q.z0, q.x1, q.y1, q.z1); if (s < 0 && q.within) { sig = Math.imul(sig ^ 1, 0x01000193); continue; }
          if (s > 0) { st.inside++; ins.push(q); n += q.count; } else if (s === 0) { st.cut++; cut.push(q); cn += q.count; if (q.solid && q.kind !== 3 && q.kind !== 4 && q.kind !== 6 && !hide(M.z.id)) (sets[setOf(M.z.id)] ||= []).push(q); } else st.gone++;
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
      st.boxes = 0; for (const [k, K] of Object.entries(caps)) if (K.mesh && !sets[k]) K.mesh.visible = false;
      for (const [k, boxes] of Object.entries(sets)) {
        const K = capSet(k); capRoom(K, k, boxes.length); K.mesh.visible = true; K.mesh.geometry.instanceCount = boxes.length; st.boxes += boxes.length;
        const { iLo, iHi, iCol, iLit } = K.mesh.geometry.attributes;
        boxes.forEach((q, i) => {
          const m = Math.min(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0), vol = (q.x1 - q.x0) * (q.y1 - q.y0) * (q.z1 - q.z0), wall = q.kind === 5 || q.kind === 7;
          const skin = wall ? 10 + q.way : q.kind === 2 || q.kind === 8 || m < SHELL.thin ? 0 : q.within ? SHELL.card : Math.max(SHELL.least, Math.min(SHELL.most, m * SHELL.share));
          // (two boxes that overlap at the cut: the smaller stands a hair further out, so they never flicker)
          const lift = 0.0045 - 0.0006 * Math.max(-3.5, Math.min(3.5, Math.log10(vol) + 1.5)), lo = [q.x0, q.y0, q.z0], hi = [q.x1, q.y1, q.z1];
          // (a wall's panels run on into one another over the seams, and back to the wall's own lining)
          if (wall) { const ax = q.way < 2 ? 0 : 2, side = 2 - ax, gap = 0.026, deep = q.kind === 5 ? 0.04 : 0; lo[side] -= gap; hi[side] += gap; lo[1] -= gap; hi[1] += gap; if (q.way % 2) hi[ax] += deep; else lo[ax] -= deep; }
          if (q.kind === 8) { const ax = q.way < 2 ? 0 : 2; if (q.way % 2) hi[ax] = lo[ax] + q.out; else lo[ax] = hi[ax] - q.out; }
          iLo.array.set([...lo, skin], i * 4); iHi.array.set([...hi, lift], i * 4); iLit.array.set(q.lit, i * 3);
          // (cut metal: pale where the paint is pale, darker where it is dark; what is solid stays what it is)
          const lum = q.col[0] * 0.3 + q.col[1] * 0.6 + q.col[2] * 0.1; own.setRGB(...q.col); if (q.kind === 2 || q.kind === 8 || q.within) C.copy(own); else C.copy(lum > 0.2 ? METAL : DARKM).lerp(own, 0.18);
          iCol.array.set([C.r, C.g, C.b], i * 3);
        });
        iLo.needsUpdate = iHi.needsUpdate = iCol.needsUpdate = iLit.needsUpdate = true;
      }
      st.ms = performance.now() - t0;
    },
  };
  return cutter;
}
