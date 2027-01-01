// WHAT THE LAB STANDS IN: flat ground, a sky, a sun. Before the experiment the ground is the lab's own concrete yard with its car park (lot.js); after
// it, what is outside the ball is a plain stand-in for the island (flat grass; the jungle comes in another round), pressed
// flat and torn up in a narrow band all round the ball, with a thin lip of turned soil at its edge (LIP), and
// inside it a bit of the yard has come along with the building. The ground is swapped with the ball, so there is no crater:
// the lab's floor is level with the grass. For the ball lifted out on its own: the earth it brought with it, its cut side.
// In a game's own world (lab.js, `hosted`) only what is seen before the experiment is used, and no light is made: the page's sun is
// dressed as this one (YARD); after it, the ball's edge on the game's real ground is footing.js.
import * as THREE from 'three';
import { makeCloudSky } from '../../pi-nebula/src/planet/cloudSky.js';
import { BALL } from './cut.js?v=15';
import { YARD } from './calm.js?v=4';
import { STAND, STAND_GLSL } from './stand.js?v=1';
import { FOOT } from './plan.js?v=5';
import { LOT_GLSL } from './lotplan.js?v=1';

export const SUN = new THREE.Vector3(...YARD.sun.way).normalize();
export const NOISE = `float h2( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float f2( vec2 p ) { return n2( p ) * 0.5 + n2( p * 2.1 + 7.3 ) * 0.27 + n2( p * 4.3 + 1.7 ) * 0.15 + n2( p * 8.9 ) * 0.08; }`;
const rects = FOOT.map((f) => `( p.x > ${f.x[0].toFixed(2)} && p.x < ${f.x[1].toFixed(2)} && p.y > ${f.z[0].toFixed(2)} && p.y < ${f.z[1].toFixed(2)} )`).join(' || ');
export const INFOOT = `bool inFoot( vec2 p ) { return ${rects}; }`;

// WHERE THE BALL LANDED: how far out the ball's edge is on the ground, and how high the lip of soil stands against it (a few
// centimetres: a person steps over it without seeing a step). All of it is worked out from the ball, so it follows the sliders
export const LIP = { high: 0.075, wide: 0.42, flat: 1.7 }, edgeOf = (S) => Math.sqrt(Math.max(0, S.r * S.r - S.y * S.y));
const EDGE = `float edgeR() { return sqrt( max( 0.0, uCutR * uCutR - uCutC.y * uCutC.y ) ); }
// (how wide the torn soil is along the edge, 0.4 to 1: a: the way round, in metres)
float torn( float a ) { return 0.4 + 0.6 * smoothstep( 0.25, 0.75, n2( vec2( a * 0.8, 3.0 ) ) * 0.65 + n2( vec2( a * 3.1, 9.0 ) ) * 0.35 ); }`;

export { YARD };                                          // (calm.js: the one room shown early is lit by it too)
export function makeWorld({ hosted = false } = {}) {
  const group = new THREE.Group(), U = { uCutC: BALL.c, uCutR: BALL.r, uAfter: { value: 1 }, uLift: { value: 0 }, ...STAND };
  const sky = makeCloudSky({ horizon: 0xb9d3e6, zenith: 0x4a86c8, radius: 900 });
  sky.uniforms.sunDirSky.value.copy(SUN); sky.uniforms.sunDisc.value.setRGB(1, 0.95, 0.85); sky.uniforms.cloudCover.value = 0.4;
  group.add(sky.mesh);
  const sun = new THREE.DirectionalLight(YARD.sun.colour, YARD.sun.strength), fill = new THREE.HemisphereLight(YARD.fill.sky, YARD.fill.low, YARD.fill.on); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true;
  const s = sun.shadow.camera; s.left = -27; s.right = 27; s.top = 24; s.bottom = -26; s.near = 20; s.far = 110; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  sun.shadow.autoUpdate = false;                           // (drawn only when something moved: lab.js shadows)
  if (!hosted) group.add(sun, sun.target, fill);
  // the ground: one square, its look worked out a pixel at a time
  const gm = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <project_vertex>', '#include <project_vertex>\nvG = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG; uniform vec3 uCutC; uniform float uCutR; uniform float uAfter; uniform float uLift;
${STAND_GLSL}
${NOISE}
${EDGE}
${INFOOT}
${LOT_GLSL}`).replace('#include <color_fragment>', `
  vec2 p = vG.xz; bool ours = uAfter < 0.5 || distance( vG, uCutC ) < uCutR;
  if ( ours ? inFoot( p ) : uLift > 0.5 ) discard;       // (lifted out: only the bit of yard that came along)
  float far = length( p - cutEye.xz ), near = 1.0 - smoothstep( 6.0, 34.0, far );
  if ( ours ) {                                          // the yard: poured slabs 4 m square, joints between them
    vec2 j = abs( fract( ( p - 2.0 ) / 4.0 ) - 0.5 ) * 4.0; float e = 2.0 - max( j.x, j.y );
    float w = fwidth( p.x ) + fwidth( p.y );
    vec3 c = vec3( 0.34, 0.335, 0.32 ) * ( 0.84 + 0.22 * f2( p * 0.35 ) + 0.10 * ( n2( p * 14.0 ) - 0.5 ) * near );
    c *= mix( 1.0, 0.55, ( 1.0 - smoothstep( 0.012, 0.03 + w, e ) ) * clamp( 0.05 / w, 0.0, 1.0 ) );
    if ( uAfter < 0.5 ) c = lotGround( p, c, far, w );
    diffuseColor.rgb = c; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.52, 0.56 ), smoothstep( 90.0, 620.0, far ) * 0.75 );
  } else {                                               // grass: broad patches, clumps, and blades close to
    float broad = f2( p * 0.045 ), mid = f2( p * 0.4 + 3.1 ), clump = n2( p * 3.1 ), blade = n2( vec2( p.x * 46.0, p.y * 19.0 ) ) * 0.55 + n2( vec2( p.y * 52.0 + 5.0, p.x * 17.0 ) ) * 0.45;
    float mids = 1.0 - smoothstep( 20.0, 110.0, far );
    vec3 c = mix( vec3( 0.085, 0.13, 0.04 ), vec3( 0.15, 0.185, 0.06 ), smoothstep( 0.2, 0.8, broad * 0.75 + mid * 0.25 * mids ) );
    c *= mix( 1.0, 0.8 + 0.4 * clump, mids * 0.8 ); c *= mix( 1.0, 0.42 + 1.16 * blade, near * 0.8 );
    c = mix( c, vec3( 0.16, 0.115, 0.07 ) * ( 0.6 + 0.8 * blade ), smoothstep( 0.66, 0.78, mid ) * 0.3 * mids );
    vec2 q = p - uCutC.xz; float out1 = length( q ) - edgeR();
    if ( out1 < 3.0 ) {                                  // (by the ball: blades pressed flat, away from it, then torn soil)
      float a = atan( q.y, q.x ) * edgeR(), w = torn( a ), lie = n2( vec2( a * 17.0, out1 * 2.2 ) ) * 0.6 + n2( vec2( a * 41.0, out1 * 4.0 ) ) * 0.4;
      float press = 1.0 - smoothstep( 0.35, 1.0, out1 / ( ${LIP.flat} * ( 0.55 + 0.45 * w ) ) );
      c = mix( c, mix( vec3( 0.115, 0.125, 0.045 ), vec3( 0.235, 0.225, 0.095 ), lie ), press * 0.8 * mix( 0.7, 1.0, near ) );
      float clod = n2( p * 9.0 ) * 0.6 + n2( p * 23.0 ) * 0.4, soil = 1.0 - smoothstep( 0.75, 1.15, out1 / ( 0.55 * w ) + ( clod - 0.5 ) * 0.9 );
      c = mix( c, vec3( 0.105, 0.068, 0.04 ) * ( 0.55 + 0.9 * clod ), soil );
    }
    c = mix( c, vec3( 0.42, 0.52, 0.56 ), smoothstep( 90.0, 620.0, far ) * 0.75 );
    diffuseColor.rgb = c;
  }`);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; ground.name = 'ground'; group.add(ground);
  // (in a game's world: the bit of yard that came along inside the ball, by itself)
  const bit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gm); bit.receiveShadow = true; bit.name = 'yard'; bit.visible = false; if (hosted) group.add(bit);
  // the lip of soil: a low strip round the ball's edge, five corners across, crumbled by the noise. Drawn only after, on the ground
  const lm = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true });
  lm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; uniform vec3 uCutC; uniform float uCutR;\n${NOISE}\n${EDGE}`).replace('#include <begin_vertex>', `
  // (position: x the way round, 0 to 1; y how far across, 0 at the ball to 1)
  float lipR = edgeR(), lipA = position.x * 6.2831853, lipS = lipA * lipR, lipW = torn( ( lipA > 3.14159265 ? lipA - 6.2831853 : lipA ) * lipR ); vec2 lipQ = vec2( cos( lipA ), sin( lipA ) );
  float lipN = n2( lipQ * lipR * 6.1 + position.y * 7.0 ), lipO = position.y * ${LIP.wide} * lipW * ( 0.8 + 0.4 * lipN ) + 0.004, lipH = ${LIP.high} * lipW * ( position.y < 0.01 ? 0.8 : position.y < 0.3 ? 1.0 : position.y < 0.6 ? 0.55 : position.y < 0.9 ? 0.25 : -0.15 ) * ( 0.35 + 0.85 * lipN );
  vec3 transformed = vec3( uCutC.x + lipQ.x * ( lipR + lipO ), lipH, uCutC.z + lipQ.y * ( lipR + lipO ) );`).replace('#include <project_vertex>', '#include <project_vertex>\nvG = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG;\n${NOISE}`).replace('#include <color_fragment>', `
  float clod = n2( vG.xz * 11.0 ) * 0.55 + n2( vG.xz * 29.0 + vG.y * 40.0 ) * 0.45; diffuseColor.rgb = vec3( 0.105, 0.068, 0.04 ) * ( 0.5 + clod );`);
  };
  const LN = 420, lp = [], li = []; for (let i = 0; i <= LN; i++) for (const k of [0, 0.22, 0.5, 0.78, 1]) lp.push(i === LN ? 0 : i / LN, k, 0); for (let i = 0; i < LN; i++) for (let k = 0; k < 4; k++) { const v = i * 5 + k; li.push(v, v + 5, v + 1, v + 1, v + 5, v + 6); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(lp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); lg.setIndex(li);   // (its normals are for the shadow's sake)
  const lip = new THREE.Mesh(lg, lm); lip.frustumCulled = false; lip.receiveShadow = true; lip.name = 'lip'; ground.add(lip);
  lip.onBeforeRender = () => { lm.envMap = gm.envMap; lm.envMapIntensity = gm.envMapIntensity; };   // (the same sky on both, or the soil of one would not match the other's)
  // the earth's cut side, for the ball lifted out: the ball's own surface, a hair inside it, under the ground
  const sm = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0 });
  sm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; uniform vec3 uCutC; uniform float uCutR;').replace('#include <begin_vertex>', 'vec3 transformed = position * ( uCutR - 0.02 ) + uCutC;').replace('#include <project_vertex>', '#include <project_vertex>\nvG = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG;\n${NOISE}\n${INFOOT}`).replace('#include <color_fragment>', `
  if ( vG.y > ( inFoot( vG.xz ) ? -1.5 : 0.0 ) ) discard;
  // (the pipes come through it: nothing inside them)
  if ( length( vec2( vG.y + 6.6, vG.z - 1.0 ) ) < 0.29 || ( vG.y > -6.5 && length( vec2( abs( vG.x ) - 2.0, vG.z - 1.0 ) ) < 0.14 ) ) discard;
  vec2 q = vec2( atan( vG.x, vG.z ) * 9.0, vG.y ); float wob = f2( vec2( q.x * 0.35, 1.0 ) ) * 0.7, d = vG.y + wob, g = f2( q * 1.6 ), fine = n2( q * 15.0 );
  vec3 c = mix( vec3( 0.13, 0.082, 0.05 ), vec3( 0.25, 0.165, 0.10 ), smoothstep( -1.5, -2.1, d ) ); c = mix( c, vec3( 0.32, 0.24, 0.16 ), smoothstep( -4.2, -4.6, d ) ); c = mix( c, vec3( 0.27, 0.25, 0.235 ), smoothstep( -7.0, -7.4, d ) );
  float st = n2( q * vec2( 2.3, 3.2 ) + 9.0 ); c = mix( c, vec3( 0.36, 0.34, 0.31 ), smoothstep( 0.86, 0.9, st ) * 0.45 );
  diffuseColor.rgb = c * ( 1.0 + 0.5 * g + 0.3 * fine );`);
  };
  const soil = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), sm); soil.frustumCulled = false; soil.name = 'soil'; soil.visible = false; group.add(soil);
  let lot = null;                                          // (the cars and the bushes: lot.js, when they have come; before the experiment only)
  return { group, sky, sun, get lot() { return lot; }, addLot(l) { if (!l) return; lot = l.group; lot.visible = ground.visible && U.uAfter.value < 0.5; group.add(lot); for (const m of lot.children) if (m.material.isMeshStandardMaterial) m.onBeforeRender = () => { m.material.envMap = gm.envMap; m.material.envMapIntensity = gm.envMapIntensity; }; }, fill, ground, soil, lip, bit, uniforms: U, set(after, lifted) {
    U.uAfter.value = after ? 1 : 0; U.uLift.value = lifted || (hosted && after) ? 1 : 0;
    if (hosted) { sky.mesh.visible = ground.visible = !after; lip.visible = soil.visible = false; bit.visible = after; const r = BALL.r.value + 0.5, g = bit.geometry.attributes.position; if (after) { for (let i = 0; i < 4; i++) g.setXYZ(i, BALL.c.value.x + (i % 2 ? r : -r), 0, BALL.c.value.z + (i < 2 ? -r : r)); g.needsUpdate = true; bit.geometry.computeBoundingSphere(); } return; } soil.visible = lifted; lip.visible = after && !lifted && edgeOf({ r: BALL.r.value, y: BALL.c.value.y }) > 1; } };
}
