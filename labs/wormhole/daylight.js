// THE DAY COMING IN. With the power out, the rooms the ball cut open are lit by the open side: strongest at the cut,
// fading with the way in, more on what faces out. (The sun itself, with its shadows, is the page's one real light; this is
// the sky and the bright ground outside.) A room the ball left whole has none of it, but for what comes in at its own door
// when that stands open: the doorway counted as one bright patch. All worked out a pixel at a time from a few numbers, so
// it follows the sliders. DAY.set() is told the ball, the whole rooms and how far their doors are open.
import * as THREE from 'three';
import { STAND_GLSL, standUniforms } from './stand.js?v=1';

const V4 = () => new THREE.Vector4(0, 0, 0, 0), N = 3;       // (as many whole rooms as the plan can have: the machine room, the control room, the closet)
export const DAY = {
  on: { value: 0 }, c: { value: new THREE.Vector3() }, r: { value: 1 }, rooms: { value: Array.from({ length: N }, V4) }, gates: { value: Array.from({ length: N }, V4) },
  // the light itself: its colour and strength (the page's hour: lab.js day); and which side of the ball has more of it, the low
  // sun's (the way to it in the plan, w how much more: 0, as on the lab's own page, the same all round)
  light: { value: new THREE.Vector3(0.96, 0.98, 1) }, lean: { value: V4() },
  // ball: { r, x, y, z } or null (before the experiment: no day indoors); whole: [{ x, z, gate: [x, z, 'h' or 'v', how far open 0..1] }]
  set(ball, whole = []) {
    DAY.on.value = ball ? 1 : 0; if (!ball) return; DAY.c.value.set(ball.x, ball.y, ball.z); DAY.r.value = ball.r;
    for (let i = 0; i < N; i++) {
      const w = whole[i], R = DAY.rooms.value[i], G = DAY.gates.value[i]; if (!w) { R.set(0, 0, 0, 0); G.set(0, 0, 0, 0); continue; }
      R.set(w.x[0], w.x[1], w.z[0], w.z[1]);
      // (z: which way in is, 1 or -1 along z, 2 or -2 along x; w: how open)
      const [gx, gz, way, open] = w.gate, into = way === 'h' ? Math.sign((w.z[0] + w.z[1]) / 2 - gz) : 2 * Math.sign((w.x[0] + w.x[1]) / 2 - gx); G.set(gx, gz, into, open);
    }
  },
};
export const DAY_GLSL = `${STAND_GLSL}
uniform vec3 uDayLight; uniform vec4 uDayLean;
#define DAYLIGHT uDayLight
uniform float uDay; uniform vec3 uDayC; uniform float uDayR; uniform vec4 uDayRoom[ ${N} ]; uniform vec4 uDayGate[ ${N} ];
float dayAt( vec3 p, vec3 n ) {
  if ( uDay < 0.5 ) return 0.0;
  for ( int i = 0; i < ${N}; i ++ ) {
    vec4 b = uDayRoom[ i ], g = uDayGate[ i ];
    if ( p.x > b.x && p.x < b.y && p.z > b.z && p.z < b.w ) {
      if ( g.w < 0.01 ) return 0.0;
      vec3 to = vec3( g.x, 1.15, g.y ) - p; float d2 = dot( to, to ), d = sqrt( d2 ); to /= d;
      vec3 into = abs( g.z ) > 1.5 ? vec3( sign( g.z ), 0.0, 0.0 ) : vec3( 0.0, 0.0, sign( g.z ) );
      return ( 1.0 - uDayLean.w * dot( into, uDayLean.xyz ) ) * g.w * 12.0 * max( 0.0, dot( - to, into ) ) * ( 0.12 + 0.88 * max( 0.0, dot( n, to ) ) ) / ( d2 + 0.9 );
    }
  }
  vec3 o = p - uDayC; float d = length( o ), deep = max( 0.0, uDayR - d );
  return ( 1.0 + uDayLean.w * dot( o / max( d, 0.01 ), uDayLean.xyz ) ) * 1.9 * exp( - deep / 2.6 ) * ( 0.3 + 0.7 * max( 0.0, dot( n, o / max( d, 0.01 ) ) ) );
}`;
export function dayUniforms(sh) { sh.uniforms.uDay = DAY.on; sh.uniforms.uDayC = DAY.c; sh.uniforms.uDayR = DAY.r; sh.uniforms.uDayRoom = DAY.rooms; sh.uniforms.uDayGate = DAY.gates; sh.uniforms.uDayLight = DAY.light; sh.uniforms.uDayLean = DAY.lean; standUniforms(sh); }
// put it into one of the kit's lit materials (their shader carries vAO, the corner darkening)
export function daylight(sh) {
  dayUniforms(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDayW;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 dayP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  dayP = instanceMatrix * dayP;
#endif
  vDayW = dayP.xyz; }`);         // (its place in the plan: stand.js)
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDayW;\n${DAY_GLSL}`)
    .replace('#include <opaque_fragment>', 'outgoingLight += dayAt( vDayW, planDir( inverseTransformDirection( normal, viewMatrix ) ) ) * DAYLIGHT * vAO * BRDF_Lambert( material.diffuseColor );\n#include <opaque_fragment>');
}
