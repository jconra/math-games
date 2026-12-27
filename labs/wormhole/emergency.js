// WHAT STILL GLOWS WHEN THE POWER IS OUT: a few red battery lamps and an EXIT sign over the door out of each room the ball
// leaves whole, so that it is dark but a person can find the way. Asked whether anything should still glow, the game's maker
// said: "yes: a few red battery lamps and a glowing exit sign, so it is dark but you can find your way".
//   WHERE they hang, for the whole building, is the list below, not in the rooms' files: rooms/index.js adds each room's
//   own to what its file placed (withLamps). Up on the slant where wall meets ceiling, clear of every post, rib and window, and of the next wall's
//   slant. Each has its whole body in front of what it hangs on (BODY, below, is asked of by tests/lamps.test.mjs).
//   WHEN they glow: only with the power out (cut.js reads it off the kit's own lamps). With the power on they are dark red
//   glass, with a small green light that says they are charged. One the ball took, or cut through, never glows (cutLamps).
//   WHAT they light: a little of what is near, worked out a pixel at a time (lampsAt, put into the lab's materials by
//   cut.js as the day is), each lamp only its own room or its own side of the hallway: there is no light through a wall.
// Plain numbers and shader text, no three.js, so the tests read it as it is.
import { PLAN, sideOf } from './plan.js?v=5';

// kind: 'slant' a lamp on the slant over a wall, 'wall' one flat on a tall wall, 'over' an EXIT sign over a door under the
// slant, 'flat' one over a door in the tall room. x, z: the wall's line; turn: the wall it is on (0 N, 1 W, 2 S, 3 E)
const { outer: O, inner: I } = PLAN.hall, SIDE = { n: [O.x[0], O.x[1], O.z[0], I.z[0]], s: [O.x[0], O.x[1], I.z[1], O.z[1]], w: [O.x[0], I.x[0], O.z[0], O.z[1]], e: [I.x[1], O.x[1], O.z[0], O.z[1]] };
export const LAMPS = [
  { room: 'control', kind: 'slant', x: 0.98, z: 6, turn: 0, glow: 5 }, { room: 'control', kind: 'over', x: 0, z: 10, turn: 2, glow: 1.2 },
  { room: 'machine', kind: 'wall', x: -6, z: -1.5, turn: 1, up: 4.3, glow: 40 }, { room: 'machine', kind: 'flat', x: 0, z: -6, turn: 0, glow: 1.6 },
  { room: 'hall', side: 'n', kind: 'slant', x: -5, z: -10, turn: 0, glow: 5 }, { room: 'hall', side: 'n', kind: 'slant', x: 5, z: -10, turn: 0, glow: 5 },
  { room: 'hall', side: 'e', kind: 'slant', x: 18, z: 1, turn: 3, glow: 5 }, { room: 'hall', side: 'w', kind: 'slant', x: -18, z: 1, turn: 1, glow: 5 },
  { room: 'hall', side: 's', kind: 'slant', x: -5, z: 10, turn: 0, glow: 5 }, { room: 'hall', side: 's', kind: 'slant', x: 3, z: 10, turn: 0, glow: 5 },
];

// ── each lamp's own frame: its wall behind it (z = 0 the wall's line), y up ──
const SLANT = { y: 2.746, z: 0.446 }, R2 = Math.SQRT1_2, FLAT = 0.22;
const PART = { slant: ['labBattery', 'slant'], wall: ['labBattery', 'wall'], over: ['labExit', 'over'], flat: ['labExit', 'flat'] };
// the sides of each one's body, from its wall's line and up [z, y]: none of it behind the slant (y = 2.3 + z) or the wall's face
export const BODY = { slant: [[-0.1, 0], [0.1, 0], [0.1, 0.155], [-0.1, 0.155]].map(([s, o]) => [SLANT.z + (s + o) * R2, SLANT.y + (s - o) * R2]), wall: [[FLAT, -0.1], [FLAT + 0.155, -0.1], [FLAT + 0.155, 0.1], [FLAT, 0.1]],
  over: [[0.228, 2.525], [0.494, 2.525], [0.494, 2.755], [0.458, 2.755]], flat: [[FLAT, 2.525], [FLAT + 0.074, 2.525], [FLAT + 0.074, 2.755], [FLAT, 2.755]] };
// where the light comes from and which way it looks; and the box it is all in: [x0, x1, y0, y1, z0, z1]
const FROM = { slant: [[0, SLANT.y - 0.075, SLANT.z + 0.075], [0, -R2, R2], [-0.23, 0.23, 2.62, 2.84, 0.35, 0.6]], wall: [[0, 0, FLAT + 0.1], [0, 0, 1], [-0.23, 0.23, -0.11, 0.11, FLAT, FLAT + 0.14]],
  over: [[0, 2.64, 0.55], [0, 0, 1], [-0.25, 0.25, 2.52, 2.76, 0.22, 0.52]], flat: [[0, 2.64, FLAT + 0.12], [0, 0, 1], [-0.25, 0.25, 2.52, 2.76, FLAT, FLAT + 0.1]] };
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];
// a lamp in the building: { at, way, box: [x0, y0, z0, x1, y1, z1] as sideOf asks for it, lights: the floor it may light [x0, x1, z0, z1] }
export function placed(L) {
  const [at, way, b] = FROM[L.kind], c = COS[L.turn], s = SIN[L.turn], up = L.up || 0, put = ([x, y, z]) => [L.x + x * c + z * s, y + up, L.z - x * s + z * c], p = put([b[0], b[2], b[4]]), q = put([b[1], b[3], b[5]]), r = PLAN.rooms.find((k) => k.id === L.room);
  return { at: put(at), way: [way[0] * c + way[2] * s, way[1], -way[0] * s + way[2] * c], box: [0, 1, 2].map((i) => Math.min(p[i], q[i])).concat([0, 1, 2].map((i) => Math.max(p[i], q[i]))), lights: r ? [...r.x, ...r.z] : SIDE[L.side] };
}

// the rooms' files, each with its lamps added to what it places (rooms/index.js); the two parts come with the hallway's
export function withLamps(rooms) {
  return Object.fromEntries(Object.entries(rooms).map(([id, room]) => { const mine = LAMPS.filter((L) => L.room === id); if (!mine.length) return [id, room];
    return [id, { ...room, furnish: (kit, r) => [...room.furnish(kit, r), ...mine.map((L) => kit.P(PART[L.kind][0], L.x, L.z, L.turn, PART[L.kind][1], L.up ? { off: [0, L.up, 0] } : undefined))], ...(id === 'hall' ? { parts: { ...room.parts, ...PARTS } } : {}) }]; }));
}

// ── how they look ──
// (a glow whose red is less than nothing is a battery's: batteryGlass, below, turns it about: lit when the power is out)
const LENS = [-2.3, 0.05, 0.025], WORD = [-1.9, 0.045, 0.02];
const asGlow = (p, g, colour) => { p.parts.pop(); g.deleteAttribute('color'); g.deleteAttribute('aRMW'); return p.add('glow', g, colour); };
// a caged lamp: a dark back, a red glass dome with a guard of two hoops and a ring over it, so that it is seen from the side as
// well as from below; beside it the white battery with its charge light. Drawn flat on z = 0, then moved to the wall or tipped
// onto the slant
function battery(p, v, { PI }) {
  const o = { r: 0 }, x = -0.11, r = 0.078, h = 0.115, from = p.parts.length;
  p.slab('black', -0.23, 0.23, -0.1, 0.1, 0, 0.03, { r: 0.006 });
  asGlow(p, p.lathe('red', [[r, 0], [r, h * 0.45], [r * 0.82, h * 0.8], [r * 0.4, h], [0.001, h]], 12, [x, 0, 0.03], [PI / 2, 0, 0]), LENS);
  p.lathe('black', [[r + 0.018, 0], [r + 0.018, 0.02], [r, 0.02]], 14, [x, 0, 0.03], [PI / 2, 0, 0]);
  for (const s of [-1, 1]) { p.slab('gun', x + s * 0.032 - 0.004, x + s * 0.032 + 0.004, -r - 0.012, r + 0.012, 0.03 + h, 0.04 + h, o); for (const q of [-1, 1]) p.slab('gun', x + s * 0.032 - 0.004, x + s * 0.032 + 0.004, q * (r + 0.008) - 0.004, q * (r + 0.008) + 0.004, 0.03, 0.04 + h, o); }
  p.slab('white2', 0.02, 0.215, -0.085, 0.085, 0.03, 0.105, { r: 0.008 }); p.slab('orange', 0.02, 0.2155, -0.055, -0.03, 0.03, 0.1055, o);
  p.glowSlab([0.35, 2.2, 0.7], 0.165, 0.19, 0.035, 0.06, 0.105, 0.109);
  for (const { geo } of p.parts.slice(from)) if (v === 'slant') { geo.rotateX(PI / 4); geo.translate(0, SLANT.y, SLANT.z); } else geo.translate(0, 0, FLAT);
}
// EXIT over a door: a white face in a dark box (under the slant a wedge, its back lying on it), the word in red strokes that glow
function exit(p, v, { PI }) {
  const o = { r: 0 }, z = v === 'over' ? 0.5 : FLAT + 0.08, y = 2.64, h = 0.13, w = 0.07, t = 0.021, X = [-0.165, -0.05, 0.045, 0.14], z0 = z, z1 = z + 0.012, bar = (x0, x1, y0, y1) => p.glowSlab(WORD, x0, x1, y + y0, y + y1, z0, z1), a = h / 2;
  // (drawn in its own side view and pushed out along the wall)
  p.extrude('black', BODY[v].map(([a, b]) => [-a, b]), 0.5, 0.006).rotateY(PI / 2).translate(-0.25, 0, 0); p.slab('white2', -0.225, 0.225, 2.55, 2.73, z - 0.006, z, o);
  const [E, K, L, T] = X; bar(E - w / 2, E - w / 2 + t, -a, a); for (const q of [-a, -t / 2, a - t]) bar(E - w / 2 + t, E + w / 2, q, q + t);
  for (const s of [-1, 1]) asGlow(p, p.box('red', [t, Math.hypot(h, w) - 0.012, 0.012 + s * 0.0004], [K, y, (z0 + z1) / 2], [0, 0, s * Math.atan2(w - t, h)], o), WORD);
  bar(L - t / 2, L + t / 2, -a, a); bar(T - w / 2, T + w / 2, a - t, a); bar(T - t / 2, T + t / 2, -a, a - t);
}
export const PARTS = {
  labBattery: { name: 'Battery lamp', variants: ['slant', 'wall'], foot: [0.5, 0.3, 0.3], hung: true, build: battery },
  labExit: { name: 'Exit sign', variants: ['over', 'flat'], foot: [0.5, 0.3, 0.5], hung: true, build: exit },
};

// ── which of them still work, and their light ──
const N = LAMPS.length, SET = LAMPS.map(placed);
// (four numbers a lamp each: where it is and how strong, 0 for one that is gone; which way it looks; the floor it may light. lit: 0,
// their glass glows but lights nothing round it: the cheapest step of its dial)
export const LIGHT = { at: { value: new Float32Array(N * 4) }, way: { value: new Float32Array(N * 4) }, box: { value: new Float32Array(N * 4) }, lit: { value: 1 } };
SET.forEach((q, i) => { LIGHT.way.value.set(q.way, i * 4); LIGHT.box.value.set(q.lights, i * 4); });
// the ball S has been through (null: it has not): only a lamp wholly inside it still works
export function cutLamps(S) { SET.forEach((q, i) => LIGHT.at.value.set([...q.at, !S || sideOf(S, ...q.box) === 1 ? LAMPS[i].glow : 0], i * 4)); }
cutLamps(null);

// A LAMP LIGHTS ITS OWN WALL: the panel it is fixed to is beside the lamp, not before it, and was left out, a grey patch round the red
// glass. What lies in the plane of its back, or before it (`back`: how far behind the glass, from none to all), is lit at least `k` as
// strongly as what is straight ahead, as though it leaned `graze` toward the lamp, less and less from `far` [m] on
export const SPILL = { back: [-0.17, -0.12], far: [0.5, 1.5], k: 0.6, graze: 0.45 };
const step3 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// (the same sum as the shader's below, for the tests: how bright a point r from the glass is, `ahead` of it (-1 to 1), leaning n toward it)
export function redAt(r, ahead, n, S = SPILL) { const own = S ? step3(...S.back, ahead * r) * (1 - step3(...S.far, r)) : 0; return Math.max(step3(-0.45, 0.6, ahead), S ? S.k * own : 0) / (r * r + 0.7) * (0.1 + 0.9 * Math.max(S ? S.graze * own : 0, n)); }
// A SMALL LAMP OVER A BED somebody has set up in the control room (Mathozoic Island's cot, src/cot.js): where its glass is in the plan and how strong it is (0: none, and nothing is worked out for it); what lies under it and keeps its light off
// the floor: the middle, half as long, half as wide; and how high that lies. Its light stays in that room; its hood lets little of it up
export const BED = { at: { value: [0, 0, 0, 0] }, by: { value: [0, 0, 1, 1] }, high: { value: 0 } }, ROOM = PLAN.rooms.find((r) => r.id === 'control');
export const LAMP_GLSL = `uniform float uOut; uniform float uLampLit; uniform vec4 uLampAt[ ${N} ]; uniform vec4 uLampWay[ ${N} ]; uniform vec4 uLampBox[ ${N} ];
const vec3 LAMPRED = vec3( 1.0, 0.075, 0.03 );
// x: what falls on a surface at p that faces n; y: what shines back off it, as off satin, to an eye toward v
vec2 lampsOn( vec3 p, vec3 n, vec3 v ) {
  vec2 e = vec2( 0.0 ); if ( uOut * uLampLit < 0.5 ) return e;
  for ( int i = 0; i < ${N}; i ++ ) {
    vec4 L = uLampAt[ i ], b = uLampBox[ i ]; if ( L.w <= 0.0 || p.x < b.x || p.x > b.y || p.z < b.z || p.z > b.w ) continue;
    vec3 to = L.xyz - p; float d2 = dot( to, to ); to /= sqrt( d2 ) + 1e-4;
    // (the wall it hangs on, close round it, sees the glass stand out from it: SPILL)
    float r = sqrt( d2 ), ahead = - dot( to, uLampWay[ i ].xyz ), own = smoothstep( ${SPILL.back[0].toFixed(3)}, ${SPILL.back[1].toFixed(3)}, ahead * r ) * ( 1.0 - smoothstep( ${SPILL.far[0].toFixed(3)}, ${SPILL.far[1].toFixed(3)}, r ) );
    float k = L.w * max( smoothstep( -0.45, 0.6, ahead ), ${SPILL.k.toFixed(3)} * own ) / ( d2 + 0.7 );
    e += k * vec2( 0.1 + 0.9 * max( ${SPILL.graze.toFixed(3)} * own, dot( n, to ) ), pow( max( 0.0, dot( n, normalize( to + v ) ) ), 14.0 ) );
  }
  return e;
}
vec3 lampsAt( vec3 p, vec3 n ) { return lampsOn( p, n, n ).x * LAMPRED; }
uniform vec4 uBedAt; uniform vec4 uBedBy; uniform float uBedHigh;
vec3 bedOn( vec3 p, vec3 n ) {
  if ( uBedAt.w <= 0.0 || p.x < ${ROOM.x[0].toFixed(1)} || p.x > ${ROOM.x[1].toFixed(1)} || p.z < ${ROOM.z[0].toFixed(1)} || p.z > ${ROOM.z[1].toFixed(1)} ) return vec3( 0.0 );
  vec3 to = uBedAt.xyz - p; float d2 = dot( to, to ); to /= sqrt( d2 ) + 1e-4;
  float k = uBedAt.w * smoothstep( - 0.6, 0.25, to.y ) * ( 0.12 + 0.88 * max( 0.0, dot( n, to ) ) ) / ( d2 + 0.12 );
  // (the bed's own shadow under it: where the way up to the lamp goes through it)
  if ( p.y < uBedHigh - 0.02 ) { vec2 q = mix( p.xz, uBedAt.xz, ( uBedHigh - p.y ) / ( uBedAt.y - p.y ) ), b = abs( q - uBedBy.xy ) - uBedBy.zw; k *= smoothstep( - 0.04, 0.05, max( b.x, b.y ) ); }
  return k * vec3( 1.0, 0.83, 0.6 );
}`;
// out: { value: 1 with the power out, 0 with it on }
export function lampUniforms(sh, out) { sh.uniforms.uOut = out; sh.uniforms.uLampAt = LIGHT.at; sh.uniforms.uLampWay = LIGHT.way; sh.uniforms.uLampBox = LIGHT.box; sh.uniforms.uLampLit = LIGHT.lit; sh.uniforms.uBedAt = BED.at; sh.uniforms.uBedBy = BED.by; sh.uniforms.uBedHigh = BED.high; }
// their light, in one of the lab's lit indoor materials (after daylight.js has been at it: vDayW is where the pixel is)
export function lamplight(sh, out) {
  lampUniforms(sh, out);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${LAMP_GLSL}`)
    .replace('#include <opaque_fragment>', '{ vec3 lampN = planDir( inverseTransformDirection( normal, viewMatrix ) ); vec2 lampE = lampsOn( vDayW, lampN, normalize( cutEye - vDayW ) ) * vAO; outgoingLight += LAMPRED * ( lampE.x * BRDF_Lambert( material.diffuseColor ) + lampE.y * 0.6 * material.specularColor ); outgoingLight += bedOn( vDayW, lampN ) * vAO * BRDF_Lambert( material.diffuseColor ); }\n#include <opaque_fragment>');
}
// their glass and the word EXIT, in the kit's glowing material: brighter where one looks straight into it; dark red glass when
// the power is on, or its lamp is cut
export function batteryGlass(sh, out) {
  lampUniforms(sh, out);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying float vBattery; uniform float uOut; uniform vec4 uLampAt[ ${N} ];`).replace('#include <color_vertex>', `#include <color_vertex>
vBattery = 0.0;
if ( color.r < 0.0 ) {
  vec3 lampW = position; float lampOn = 0.0; for ( int i = 0; i < ${N}; i ++ ) if ( uLampAt[ i ].w > 0.0 && distance( uLampAt[ i ].xyz, lampW ) < 0.5 ) lampOn = uOut;
  float lampFace = abs( normalize( normalMatrix * normal ).z ); vBattery = 1.0;
  vColor = vec3( - color.r, color.gb ) * ( lampOn > 0.5 ? 0.35 + 0.65 * lampFace * lampFace : ( 0.05 + 0.05 * lampFace ) * ( 1.0 - 0.8 * uOut ) );
}`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBattery;').replace('#include <color_fragment>', '#include <color_fragment>\nif ( vBattery > 0.5 ) diffuseColor.rgb = vColor;');
}
