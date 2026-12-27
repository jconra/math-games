// THE MAP: the land itself as light, its shape drawn in height lines, with what stands on it. A small round one in a corner
// that turns as you turn, tipped like a table; the same one over the whole screen on M.
//   It asks for nothing of the page it is in, so a game can have it too: whoever calls says what there is to show (this lab's main.js; the game's own
//   mathozoic-island/src/map.js).   const M = makeMap(A, G)
//   A: hud (the scene drawn flat on the screen, beam.js fitHud), hudFar
//   G.land     { heightAt(x, z), reach }: a small land, all of it in one mesh, `reach` metres each way (this lab's clearing); or
//              { round }: a great one, read out of two grids of heights (maplogic.js), handed over with M.read(near, far) once there are any (the finer for the
//              small map). The graphics card reads them: a net of points held to the land's own places is all that is drawn, and nothing slides as you go.
//              round: { x, z, r } a level round place shown at its true size on the small map (or left out)
//   G.small    { sees: metres each way, square, line (metres between its height lines), high (the height at which the land is brightest), sizes: the marks }
//              lift: heights drawn so many times over; rise (a great land): how far it may stand up or down from where you are, metres; past that it flattens
//              off; rim: over how many metres a mark fades at the edge; beside: your partner's mark is never nearer yours than this (points);
//              north(yaw): where the N stands on the rim (left out: where north is)
//   G.large    the same, but sees: [on a wide screen, on a narrow one]; round: a round table; mid: { x, z } its middle (read afresh each frame); base: the
//              height that lies on the table (a great land's; left out: the land's own at its middle)
//   G.you, G.partner   { x, z, yaw (you) }            G.marks, G.largeMarks   [{ x, z, kind, on (0 to 1) }] besides those two, read afresh each frame; the
//              most there can ever be: G.most.  kinds: 0 a tree, 1 one that can be felled, 2 the crate, 3 the fire, 6 a round building,
//              7 an animal, 8 a tree that can be felled where there is only room for a dot
//   G.pins     more marks for both maps, a page's own (a great land): [{ x, z, kind, on }], read afresh each frame. kinds 10 a fence's post, and from 20 the small line drawings, SIGNS below by name
//   G.goal     { x, z, k (0 to 1) } or null: a line of light on the small map from you toward it
//   G.names    [{ t, at: { x, z }, hot }] on the large one    G.says { left, key, right, short (instead of right, where it is narrow) }: the small words along its foot (key: what mark 1 is; '' for none)
//   M.know(grid)  a great land that is dark until it is known: maplogic.js seenAt's grid -> its picture (set .needsUpdate when the numbers in the grid have changed). Never called: all of it shows
//   M.frame({ sees, line, square, base })  another cut of a great land on the large table, at once: how far it shows each way, metres, its lines and squares, and the height that lies on the table (its middle is G.large.mid's); M.layout after it
//   M.name(i, text, at)  the i-th of G.names says something else, or stands elsewhere; '' for nothing      M.spot(x, z)  where a place comes out on the large one's drawing, [x, y]
//   M.read(near, far), M.warm(on, camera), M.show(on), M.open, M.drag(points), M.layout(W, H, [x, y] the small one's middle), M.update(dt, camera, yaw, is the small one shown, dots a point)
import * as THREE from 'three';
import { Panel, HU, LIGHT } from './holo.js?v=8';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=3';
import { on } from './dials.js?v=2';
import { WET, SHORE, UP, landAt, seenAt, standing, turnOf, northOf, besideYou, apart } from './maplogic.js?v=2';

// (a great land read out of its grid: maplogic.js landAt in the graphics card's words. rise: how high it stands over the table at you)
const BELL = `uniform highp sampler2D uLand; uniform vec3 uGrid, uSoft; vec4 bell( float f ) { float g = 1.0 - f; return vec4( g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f ) / 6.0; }
vec2 landAt( vec2 w ) { vec2 c = ( w + uGrid.z ) / uGrid.y - 0.5, i = floor( c ); vec4 a = bell( c.x - i.x ), b = bell( c.y - i.y ); vec2 s = vec2( 0.0 ); ivec2 k = ivec2( i ), most = ivec2( int( uGrid.x ) - 1 );
  for ( int q = 0; q < 4; q ++ ) for ( int p = 0; p < 4; p ++ ) { float v = texelFetch( uLand, clamp( k + ivec2( p - 1, q - 1 ), ivec2( 0 ), most ), 0 ).r, t = v > ${WET / 2}.0 ? 1.0 : 0.0; s += a[ p ] * b[ q ] * vec2( v - t * ${WET}.0, t ); } return s; }
uniform highp sampler2D uSeen; uniform vec3 uSquares; float seenAt( vec2 w ) { vec2 c = ( w + uSquares.z ) / uSquares.y - 0.5, i = floor( c ); vec4 a = bell( c.x - i.x ), b = bell( c.y - i.y ); float s = 0.0; ivec2 k = ivec2( i ); int n = int( uSquares.x ); if ( n < 2 ) return 1.0;
  for ( int q = 0; q < 4; q ++ ) for ( int p = 0; p < 4; p ++ ) { ivec2 e = k + ivec2( p - 1, q - 1 ); if ( e.x >= 0 && e.y >= 0 && e.x < n && e.y < n ) s += a[ p ] * b[ q ] * texelFetch( uSeen, e, 0 ).r; } return s; }
float rise( float h ) { float d = ( h - uSoft.x ) * uSoft.z; return uSoft.y > 0.0 ? uSoft.y * tanh( d / uSoft.y ) : d; }
`;
const LV = `varying vec3 vP; varying vec3 vN; uniform float uLift;
#ifdef GRID
varying vec2 vL; varying float vB; uniform vec2 uMid, uNet; uniform float uStep; ${BELL}
void main() { vec2 w = position.xz * uStep + uNet; vL = landAt( w ); vB = seenAt( w ); vP = vec3( w.x, vL.x, w.y ); vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( w.x - uMid.x, rise( vL.x ) * smoothstep( 0.0, ${UP}, vB ), w.y - uMid.y, 1.0 ); }
#else
void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x, position.y * uLift, position.z, 1.0 ); }
#endif`;
const LF = `varying vec3 vP; varying vec3 vN; uniform vec2 uMid; uniform float uR, uA, uTime, uRound; uniform vec2 uScan;
#ifdef GRID
varying vec2 vL; varying float vB; uniform float uFine; uniform vec3 uEach; uniform vec4 uPlace; ${BELL}
#endif
void main() {
  float r = uRound > 0.5 ? distance( vP.xz, uMid ) : max( abs( vP.x - uMid.x ), abs( vP.z - uMid.y ) ); if ( r > uR ) discard;
#ifdef GRID
  vec2 L = uFine > 0.5 ? landAt( vP.xz ) : vL; float y = L.x;
#else
  float y = vP.y;
#endif
  float h = y / LINE + 0.5, f = fwidth( h ), l = 1.0 - smoothstep( 0.4, 1.5, abs( fract( h - 0.5 ) - 0.5 ) / max( f, 1e-4 ) ); l *= clamp( 0.5 / max( f, 1e-4 ), 0.0, 1.0 ); float b = h / 5.0, fb = fwidth( b ), big = 1.0 - smoothstep( 0.6, 1.8, abs( fract( b - 0.5 ) - 0.5 ) / max( fb, 1e-4 ) );
  vec2 g = vP.xz / SQUARE, fg = fwidth( g ), q = abs( fract( g - 0.5 ) - 0.5 ) / max( fg, vec2( 1e-4 ) ); float grid = 1.0 - smoothstep( 0.2, 1.1, min( q.x, q.y ) );
  float sweep = fract( uTime * 0.22 ) * uR * 1.35, ring = exp( -pow( ( distance( vP.xz, uMid ) - sweep ) * 26.0 / uR, 2.0 ) ) * uScan.y * ( 1.0 - sweep / uR / 1.35 ), up = clamp( y / HIGH, 0.0, 1.0 );
#ifdef GRID
  // (water: flat blue with no height lines, a bright line where it meets the land. A level round place: its rim, and no lines in it. On a steep side, where the thin lines would lie on each other, the bold ones are left)
  if ( uSoft.y > 0.0 ) up = clamp( 0.3 + ( y - uSoft.x ) / HIGH, 0.0, 1.0 ); float fw = max( fwidth( L.y ), 1e-4 ), wet = smoothstep( -0.7, 0.7, ( L.y - ${SHORE} ) / fw ), shore = 1.0 - smoothstep( 0.3, 1.6, abs( L.y - ${SHORE} ) / fw ), d = distance( vP.xz, uPlace.xy ), fd = max( fwidth( d ), 1e-4 ), in1 = uPlace.z > 0.0 ? 1.0 - smoothstep( -0.7, 0.7, ( d - uPlace.z ) / fd ) : 0.0, wall = uPlace.z > 0.0 ? 1.0 - smoothstep( 0.4, 1.7, abs( d - uPlace.z ) / fd ) : 0.0;
  l *= ( 1.0 - wet ) * ( 1.0 - in1 ) * ( 1.0 - smoothstep( 0.16, 0.34, f ) ); big *= ( 1.0 - wet ) * ( 1.0 - in1 );
#endif
  float k = 0.10 + 0.16 * up + l * 0.42 + big * 0.35 + grid * 0.13 + ring * 0.45, edge = 1.0 - smoothstep( uR * 0.9, uR, r );
  gl_FragColor = vec4( mix( vec3( 0.10, 0.42, 0.86 ), vec3( 0.62, 0.9, 1.0 ), clamp( l * 0.4 + big * 0.5 + up * 0.3, 0.0, 1.0 ) ) * k, 0.42 ) * uA * ( 0.35 + 0.65 * edge );
#ifdef GRID
  // (where nobody has been there is no land, no shore, no height: only the table's own squares, going out into the dark. The edge of what is known is a soft light that stirs)
  float at = uTime * 0.5, w1 = 9.0 / uR, stir = sin( vP.x * w1 + at + 1.7 * sin( vP.z * w1 * 0.7 - at * 0.8 ) ) * sin( vP.z * w1 * 1.2 - at * 0.9 + 1.3 * sin( vP.x * w1 * 0.8 + at * 0.6 ) ), seen = clamp( vB + 0.55 * stir * vB * ( 1.0 - vB ), 0.0, 1.0 ), know = smoothstep( 0.06, 0.8, seen ), brim = smoothstep( 0.02, 0.2, seen ) * ( 1.0 - smoothstep( 0.2, 0.62, seen ) );
  gl_FragColor.rgb += ( vec3( 0.03, 0.24, 0.62 ) * wet * 0.62 + vec3( 0.42, 0.82, 1.0 ) * shore * 0.4 ) * uA * edge; gl_FragColor.rgb = ( gl_FragColor.rgb + ( uSquares.x > 1.5 ? vec3( 0.02, 0.10, 0.22 ) * ( uPlace.z > 0.0 ? 0.35 : 0.8 ) * uA * edge : vec3( 0.0 ) ) ) * know;          // (what is known a little brighter, against the dark round it)
  gl_FragColor.rgb += ( vec3( 0.75, 0.95, 1.0 ) * wall * 0.85 + vec3( 0.2, 0.5, 0.75 ) * in1 * 0.3 + vec3( 0.08, 0.32, 0.6 ) * brim * ( 0.2 + 0.12 * stir ) + vec3( 0.10, 0.36, 0.7 ) * ( 1.0 - know ) * ( grid * 0.16 + ring * 0.12 ) * ( 1.0 - smoothstep( uR * 0.25, uR * 0.95, r ) ) ) * uA * edge; gl_FragColor.a = mix( 0.5 * uA * ( 0.35 + 0.65 * edge ), gl_FragColor.a, know );
#endif
}`;
// the marks: 0 a tree, 1 and 8 one that can be felled, 2 the crate, 3 the fire, 4 your partner, 5 you, 6 a round building, 7 an animal
const MV = `attribute float aKind, aOn; varying float vK; varying float vIn; uniform float uPx, uR, uRound, uLift, uRim; uniform vec2 uMid; uniform vec3 uSize;
#ifdef GRID
${BELL}
#endif
#ifdef GRID
#define ANIMAL 0.8
#else
#define ANIMAL 0.6
#endif
void main() { vK = aKind; vIn = aOn * ( uRound > 0.5 ? clamp( ( uR * 0.97 - distance( position.xz, uMid ) ) / uRim, 0.0, 1.0 ) : 1.0 );
#ifdef GRID
  // (trees come up as the land under them does; what is yours, and what has been marked, is always there)
  float b = seenAt( position.xz ); if ( aKind < 1.5 || ( aKind > 7.5 && aKind < 8.5 ) ) vIn *= smoothstep( 0.15, 0.75, b );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x - uMid.x, rise( landAt( position.xz ).x ) * smoothstep( 0.0, ${UP}, b ) + position.y, position.z - uMid.y, 1.0 );
#else
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x, position.y * uLift, position.z, 1.0 );
#endif
  gl_PointSize = uPx * ( aKind > 19.5 ? uSize.z * 1.7 : aKind > 9.5 ? uSize.x * 0.85 : aKind > 8.5 ? uSize.z * 0.72 : aKind < 0.5 ? uSize.x : aKind < 1.5 || aKind > 7.5 ? uSize.y : aKind > 6.5 ? uSize.z * ANIMAL : aKind > 5.5 ? uSize.z * 1.5 : uSize.z ); }`;
const MF = `varying float vK, vIn; uniform float uTurn, uA; uniform sampler2D uSigns; float box( vec2 p, float r ) { vec2 d = abs( p ); return max( max( d.x, d.y ), ( d.x + d.y ) * 0.72 ) - r; }
void main() {
  if ( vIn < 0.004 ) discard;
  if ( vK > 19.5 ) { float n = floor( vK - 19.5 ); vec2 t = texture2D( uSigns, ( gl_PointCoord + vec2( mod( n, 4.0 ), floor( n / 4.0 ) ) ) / vec2( 4.0, 2.0 ) ).rg; if ( t.r + t.g < 0.01 ) discard; gl_FragColor = vec4( mix( vec3( 0.25, 0.68, 1.0 ), vec3( 0.93, 0.99, 1.0 ), t.r ) * max( t.r, t.g * 0.3 ), max( t.r, t.g * 0.75 ) ) * uA * vIn; return; }
  vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; float d; if ( vK > 9.5 ) d = length( p ) - 0.7; else if ( vK > 8.5 ) { p.y += 0.12; d = max( abs( p.x ) * 0.95 + p.y * 0.5 - 0.4, -p.y - 0.5 ); d = max( d, -( abs( p.x ) * 1.2 + p.y * 0.9 + 0.12 ) ); } else if ( vK > 7.5 ) d = length( p ) - 0.62; else if ( vK > 6.5 )
#ifdef GRID
    d = abs( length( p * vec2( 0.8, 1.2 ) ) - 0.56 ) - 0.17;          // (an animal among trees that are dots: a small ring, longer than high)
#else
    d = length( p ) - 0.6;
#endif
  else if ( vK > 5.5 ) d = abs( length( p ) - 0.78 ) - 0.07; else if ( vK > 4.5 ) { float c = cos( uTurn ), s = sin( uTurn ); p = vec2( c * p.x - s * p.y, s * p.x + c * p.y ); d = max( abs( p.x ) * 1.5 + p.y * 0.72 - 0.62, -( abs( p.x ) * 0.8 + p.y * 1.0 ) - 0.42 ); }
  else if ( vK > 3.5 ) d = abs( abs( p.x ) + abs( p.y ) - 0.62 ) - 0.14; else if ( vK > 2.5 ) d = max( abs( p.x ) * 1.25 + p.y * 0.62 - 0.44, -p.y - 0.6 ); else if ( vK > 1.5 ) d = abs( box( p, 0.62 ) ) - 0.13; else if ( vK > 0.5 ) d = min( abs( length( p ) - 0.62 ) - 0.14, length( p ) - 0.2 ); else d = length( p ) - 0.45;
  float w = fwidth( p.x ), a = 1.0 - smoothstep( 0.0, w * 1.6, d ); if ( a < 0.02 ) discard; vec3 c = vK < 0.5 ? vec3( 0.24, 0.62, 0.95 ) * 0.75 : vK < 1.5 || ( vK > 6.5 && vK < 9.5 ) ? vec3( 0.45, 0.82, 1.0 ) : vec3( 0.93, 0.99, 1.0 ); gl_FragColor = vec4( c * a, a * ( vK < 0.5 ? 0.4 : 0.9 ) ) * uA * vIn; }`;

// (rise, above, in plain numbers. S: { x the height that lies on the table, y the most it may stand up, z how many times over })
const risen = (h, S) => { const d = (h - S.x) * S.z; return S.y > 0 ? S.y * Math.tanh(d / S.y) : d; };
// THE SIGNS a page can put on both maps, each a few lines of light: kind 20 and up, in this order (eight at the most: they stand in one small picture). A drawing is in a square 100 wide:
// lists of points, each a line; one that begins with 'o' an oval: its middle, how wide and how high, how it leans
export const SIGNS = ['spot', 'ore', 'crate', 'nest', 'pack', 'tame', 'building', 'tower'], signOf = (name) => 20 + Math.max(0, SIGNS.indexOf(name));
const DRAWN = {
  spot: [['o', 50, 50, 24, 24], [50, 8, 50, 38], [50, 62, 50, 92], [8, 50, 38, 50], [62, 50, 92, 50]],
  ore: [[34, 14, 66, 10, 88, 40, 72, 86, 30, 90, 12, 48, 34, 14], [34, 14, 46, 46, 88, 40], [12, 48, 46, 46, 72, 86], [46, 46, 30, 90]],
  crate: [[50, 8, 90, 28, 90, 70, 50, 92, 10, 70, 10, 28, 50, 8], [10, 28, 50, 48, 90, 28], [50, 48, 50, 92], [30, 18, 70, 38, 70, 80]],
  nest: [['o', 50, 62, 42, 26], ['o', 34, 48, 11, 16, -0.2], ['o', 52, 42, 11, 17], ['o', 69, 49, 11, 16, 0.2], [14, 74, 40, 84, 62, 76, 86, 78]],
  pack: [[26, 34, 32, 18, 68, 18, 74, 34, 80, 88, 20, 88, 26, 34], [26, 34, 50, 46, 74, 34], [36, 18, 40, 6, 60, 6, 64, 18], [34, 60, 66, 60, 66, 78, 34, 78, 34, 60]],
  tame: [[4, 58, 26, 46, 48, 40, 64, 42, 74, 30, 78, 12, 90, 10, 97, 18, 86, 22, 84, 40, 72, 58, 70, 90, 60, 90, 59, 66, 40, 66, 39, 90, 29, 90, 28, 62, 4, 58]],
  building: [[14, 40, 50, 14, 86, 40, 86, 88, 14, 88, 14, 40], [14, 40, 86, 40], [40, 88, 40, 60, 60, 60, 60, 88]],
  tower: [[28, 92, 44, 38, 56, 38, 72, 92], [34, 72, 66, 72], [38, 56, 62, 56], ['o', 50, 26, 11, 9], [20, 40, 12, 26, 20, 10], [80, 40, 88, 26, 80, 10]],
};
// (their one picture: red how bright a line is, green the soft light round it)
let signs = null; function signPicture() {
  if (signs) return signs; const N = 96, c = document.createElement('canvas'); c.width = N * 4; c.height = N * 2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
  SIGNS.forEach((name, k) => { g.setTransform(N * 0.0076, 0, 0, N * 0.0076, (k % 4 + 0.12) * N, (Math.floor(k / 4) + 0.12) * N); g.beginPath(); for (const q of DRAWN[name]) if (q[0] === 'o') { g.moveTo(q[1] + q[3] * Math.cos(q[5] || 0), q[2] + q[3] * Math.sin(q[5] || 0)); g.ellipse(q[1], q[2], q[3], q[4], q[5] || 0, 0, 6.2832); } else for (let i = 0; i < q.length; i += 2) g[i ? 'lineTo' : 'moveTo'](q[i], q[i + 1]); for (const [w, col] of [[22, 'rgb(0, 90, 0)'], [14, 'rgb(0, 120, 0)'], [7, 'rgb(255, 0, 0)']]) { g.lineWidth = w; g.strokeStyle = col; g.stroke(); } });
  signs = new THREE.CanvasTexture(c); signs.colorSpace = THREE.NoColorSpace; signs.flipY = false; return signs;
}
// THE LINE OF LIGHT on the small map, from you toward a place: dashes running that way, to the place itself or out over the edge
const GV = `attribute float aAlong; varying float vA; varying float vS; uniform vec4 uWay; uniform vec2 uWide; void main() { vA = aAlong; vS = position.x; float d = mix( uWay.z, uWay.w, aAlong ); gl_Position = projectionMatrix * modelViewMatrix * vec4( uWay.x * d - uWay.y * position.x * uWide.x, uWide.y, uWay.y * d + uWay.x * position.x * uWide.x, 1.0 ); }`;
const GF = `varying float vA, vS; uniform vec4 uWay; uniform float uTime, uA, uK; void main() { float m = mix( uWay.z, uWay.w, vA ), s = 1.0 - abs( vS ), dash = smoothstep( 0.0, 0.25, fract( m * 0.14 - uTime * 0.9 ) ) * ( 1.0 - smoothstep( 0.6, 0.85, fract( m * 0.14 - uTime * 0.9 ) ) ), k = s * ( 0.25 + dash ) * smoothstep( 0.0, 0.12, vA ) * uA * uK; gl_FragColor = vec4( mix( vec3( 0.3, 0.7, 1.0 ), vec3( 0.95, 1.0, 1.0 ), dash * s ) * k, k * 0.6 ); }`;

const num = (v) => (Number.isInteger(v) ? v + '.0' : String(v)), OFF = { x: 0, z: 0, r: 0 };
export function makeMap(A, G) {
  const great = !G.land.heightAt, { you, partner } = G, high = great ? null : G.land.heightAt;
  // the mesh the land is drawn on: the small land itself; or the net the great one is hung on, its points whole steps
  const flat = (n) => new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Math.PI / 2).scale(n, 1, n); let geo = null, dense = 0, fine = 1; const lands = [];
  on('relief', (n, step) => { dense = n; fine = step; for (const t of lands) if (t.net) t.net(n, step); if (great) return; const R = G.land.reach, g = new THREE.PlaneGeometry(2 * R, 2 * R, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, high(p.getX(i), p.getZ(i))); geo?.dispose(); geo = g; for (const t of lands) t.land.geometry = g; });
  // the marks of one map: a list of them each frame, then your partner, then you, drawn in that order
  const pins = () => G.pins || [], marksOf = (list) => { const most = Math.max(list().length, G.most || 0) + 2, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(most * 3), 3), kind = new THREE.BufferAttribute(new Float32Array(most), 1), lit = new THREE.BufferAttribute(new Float32Array(most), 1); g.setAttribute('position', pos); g.setAttribute('aKind', kind); g.setAttribute('aOn', lit);
    const put = (i, q, k, up, a = 1, x = q.x, z = q.z) => { pos.setXYZ(i, x, great ? up : high(x, z) + up, z); kind.setX(i, k); lit.setX(i, a); };
    return { g, fill(room = 0) { const L = list(), O = pins(), own = Math.min(O.length, most - 2), n0 = Math.min(L.length, most - 2 - own), n = n0 + own; for (let i = 0; i < n0; i++) put(i, L[i], L[i].kind, 0.4, L[i].on ?? 1); for (let i = 0; i < own; i++) put(n0 + i, O[i], O[i].kind, 0.5, O[i].on ?? 1); const [px, pz] = room ? besideYou(partner, you, room) : [partner.x, partner.z]; put(n, partner, 4, 0.6, 1, px, pz); put(n + 1, you, 5, 0.8); g.setDrawRange(0, n + 2); pos.needsUpdate = kind.needsUpdate = lit.needsUpdate = true; } }; };
  const small = marksOf(() => G.marks), whole = G.largeMarks ? marksOf(() => G.largeMarks) : small;
  // (until a page says what is known, all of it is: seenAt in the graphics card's words says 1 for a grid of one square)
  let none = null; const blank = () => { if (!none) { none = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); none.needsUpdate = true; } return none; };
  const table = (S, round, marked, order) => {
    const u = { uMid: { value: new THREE.Vector2() }, uR: { value: 13 }, uA: { value: 1 }, uRound: { value: round || S.round ? 1 : 0 }, uLift: { value: S.lift ?? 1 }, uPx: { value: 1 }, uTurn: { value: 0 }, uTime: HU.uTime, uScan: HU.uScan, uRim: { value: S.rim ?? 1e-4 }, uSize: { value: new THREE.Vector3(...(S.sizes || [7, 12, 17])) }, uSigns: { value: signPicture() } };
    const defines = { LINE: num(S.line), SQUARE: num(S.square), HIGH: num(S.high) }; let tex = null;
    if (great) { defines.GRID = ''; defines.LINE = 'uEach.x'; defines.SQUARE = 'uEach.y'; defines.HIGH = 'uEach.z'; tex = new THREE.DataTexture(new Float32Array(1), 1, 1, THREE.RedFormat, THREE.FloatType); tex.needsUpdate = true; const p = G.land.round || OFF; Object.assign(u, { uLand: { value: tex }, uGrid: { value: new THREE.Vector3(1, 1, 0.5) }, uSoft: { value: new THREE.Vector3(S.base || 0, S.rise || 0, S.lift ?? 1) }, uNet: { value: new THREE.Vector2() }, uStep: { value: 1 }, uFine: { value: 1 }, uEach: { value: new THREE.Vector3(S.line, S.square, S.high) }, uSeen: { value: blank() }, uSquares: { value: new THREE.Vector3(1, 1, 0.5) }, uPlace: { value: new THREE.Vector4(p.x, p.z, round ? p.r : 0, 0) } }); }
    const land = new THREE.Mesh(geo || new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: LV, fragmentShader: LF, ...LIGHT, side: THREE.DoubleSide, depthTest: false })), marks = new THREE.Points(marked.g, new THREE.ShaderMaterial({ uniforms: u, defines, vertexShader: MV, fragmentShader: MF, ...LIGHT, depthTest: false })); land.renderOrder = order; marks.renderOrder = order + 1; land.frustumCulled = marks.frustumCulled = false;
    const turn = new THREE.Group(), tip = new THREE.Group(), slide = new THREE.Group(); slide.add(land, marks); turn.add(slide); tip.add(turn); const T = { u, tip, turn, slide, land, has: !great };
    if (great) {
      let cells = 0; T.net = (n, step) => { cells = Math.round(n * (round ? 1 : 2) / 2) * 2; land.geometry.dispose(); land.geometry = flat(cells); u.uFine.value = step > 0 ? 1 : 0; T.at(u.uMid.value.x, u.uMid.value.y); };
      // (its middle: the net goes with it in whole steps, so its points are always the same places of the land)
      T.at = (x, z) => { const s = 2 * u.uR.value * 1.04 / Math.max(1, cells - 2); u.uStep.value = s; u.uMid.value.set(x, z); u.uNet.value.set(Math.round(x / s) * s, Math.round(z / s) * s); };
      T.read = (g) => { T.has = true; T.grid = g; u.uLand.value.dispose(); const t = u.uLand.value = new THREE.DataTexture(g.data, g.n, g.n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; u.uGrid.value.set(g.n, g.cell, g.n * g.cell / 2); return t; };
      T.know = (g, t) => { T.known = g; u.uSeen.value = t; u.uSquares.value.set(g.n, g.cell, g.n * g.cell / 2); };
      T.net(dense, fine);
    }
    lands.push(T); return T;
  };
  // ── the small one ──
  const R = 74, MIN = G.small.sees, mini = table(G.small, true, small, 61); mini.u.uR.value = MIN; let head = 0; const north = G.small.north || northOf, rim = new Panel({ w: 2 * R + 20, h: 2 * R - 16, depth: false, order: 60, draw: (g, P) => {
    P.hit('map', 0, 0, P.w, P.h, { map: true, tip: 'Open the map' }); const cx = R + 10, cy = R - 12, ry = 0.74, el = (r, a0 = 0, a1 = 6.2832) => { g.beginPath(); g.ellipse(cx, cy, r, r * ry, 0, a0, a1); }; el(R); g.fillStyle = 'rgba(5, 26, 52, 0.42)'; g.fill(); el(R); glow(g, 1.3, INK.line, 0.9); g.save(); g.globalAlpha = 0.5; el(R - 6); glow(g, 0.7, INK.dim, 0.3); g.restore(); for (const a of [0.5, 2.1, 3.64, 5.24]) { el(R + 5, a, a + 0.55); glow(g, 2.4, '#8ad6ff', 0.8); }
    g.save(); g.strokeStyle = INK.soft; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832 + head, k = i % 9 ? 3 : 7; g.moveTo(cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1) * ry); g.lineTo(cx + Math.cos(a) * (R - 1 - k), cy + Math.sin(a) * (R - 1 - k) * ry); } g.stroke(); g.restore(); const a = head - Math.PI / 2; write(g, 'N', cx + Math.cos(a) * (R - 14), cy + Math.sin(a) * (R - 14) * ry + 4, 9, { align: 'center', colour: '#ffffff', weight: 1.2 }); } }); A.hud.add(rim.group); rim.group.add(mini.tip); mini.tip.position.set(0, 2, 0); mini.tip.rotation.x = Math.asin(0.74); mini.tip.scale.setScalar((R - 7) / MIN);
  // (the line toward a place: uWay: which way it goes (x, z), from and to how far from you, metres; uWide: half its width there, and how high over the table)
  const way = great ? new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uWay: { value: new THREE.Vector4(0, 1, 0, 1) }, uWide: { value: new THREE.Vector2(1, 1) }, uA: mini.u.uA, uK: { value: 0 }, uTime: HU.uTime }, vertexShader: GV, fragmentShader: GF, ...LIGHT, side: THREE.DoubleSide, depthTest: false })) : null;
  if (way) { way.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0], 3)); way.geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute([0, 0, 1, 1], 1)); way.geometry.setIndex([0, 1, 2, 2, 1, 3]); way.frustumCulled = false; way.renderOrder = 63; way.visible = false; mini.slide.add(way); }
  function toward(q) { if (!way) return; way.visible = !!q && q.k > 0.003; if (!way.visible) return; const dx = q.x - you.x, dz = q.z - you.z, d = Math.hypot(dx, dz) || 1, m = 1 / mini.tip.scale.x, from = 10 * m, to = Math.max(from + 0.1, Math.min(d - 9 * m, MIN * 0.95)), u = way.material.uniforms; u.uWay.value.set(dx / d, dz / d, from, to); u.uWide.value.set(2.6 * m, 0.6); u.uK.value = q.k * Math.min(1, Math.max(0, d - from) / (8 * m)); }
  // ── the large one ──
  const mid = G.large.mid || OFF, wideSees = G.large.sees, full = table(G.large, false, whole, 81), says = G.says; full.u.uR.value = wideSees[0]; full.at?.(mid.x, mid.z); let spin = 0.0; const big = new Panel({ s: 1, w: 900, h: 560, depth: false, order: 80, draw: (g, P) => {
    const w = P.w, h = P.h, t = w < 560; drawFrame(g, 0, 0, w, h, { cut: [26, 14, 26, 14], steps: { top: [[34, 210, 8]], left: [[h * 0.3, h * 0.6, 7]], right: [[h * 0.36, h * 0.66, 7]], bottom: [[w * 0.3, w * 0.7, 7]] }, lit: ['top0', 'left0', 'right0', 'bottom0'], film: 0.8 }); write(g, 'Map', 32, 38, 18, { colour: INK.hot }); const x = P.hit('shut', w - 62, 12, 48, 42, { act: 'shut' }); g.beginPath(); g.moveTo(w - 46, 24); g.lineTo(w - 30, 40); g.moveTo(w - 30, 24); g.lineTo(w - 46, 40); glow(g, 1.6, x ? '#ffffff' : INK.soft, 0.6); if (!t) write(g, says.shuts ?? 'M', w - 76, 38, 12, { colour: INK.dim, align: 'right' });
    write(g, says.left[t ? 1 : 0], 32, h - 20, t ? 9 : 10.5, { colour: INK.soft }); if (!t || says.short) write(g, t ? says.short : says.right, w - 32, h - 20, t ? 9 : 10.5, { align: 'right', colour: INK.soft }); if (says.key) { const lx = t ? 34 : w / 2 - 88, ly = t ? h - 40 : h - 24; g.beginPath(); g.arc(lx, ly, 5, 0, 7); glow(g, 1.6, '#8ad6ff', 0.6); write(g, says.key, lx + 15, ly + 4, t ? 9 : 10.5, { colour: INK.soft }); }
    // names, each on a line up from its place
    if (!great) for (const q of names) { if (!q.on) continue; const up = q.up; g.beginPath(); g.moveTo(q.x, q.y - 7); g.lineTo(q.x, q.y - up + 10); g.lineTo(q.x + 10, q.y - up); g.lineTo(q.x + 18, q.y - up); g.save(); g.globalAlpha = 0.8; glow(g, 0.9, INK.line, 0.5); g.restore(); write(g, q.t, q.x + 23, q.y - up + 4, t ? 9.5 : 11.5, { colour: q.hot ? '#ffffff' : INK.text, weight: q.hot ? 1.15 : 1 }); } } }); A.hud.add(big.group); big.group.add(full.tip); full.tip.rotation.x = 0.86; full.tip.visible = false; big.speed = 2.8;
  let far = null; const names = G.names.map((q) => ({ ...q, off: !q.t, on: false, x: 0, y: 0, up: 28 })), V = new THREE.Vector3(); let nameT = 0;
  // (over a great land, whose own lines are many and bright, each name is a small panel of its own that goes with its place, with a dark film behind its letters)
  const TAG = { h: 196, foot: 188, x: 10 }, tags = !great ? [] : names.map((q) => { const w = widthOf(q.t, 12.5) + 48, P = new Panel({ s: 1, w, h: TAG.h, depth: false, order: 84, items: false, draw: (g, { w }) => { const m = q.left ? (v) => w - v : (v) => v, x = TAG.x, y = TAG.foot, up = q.at_; g.fillStyle = 'rgba(4, 20, 42, 0.72)'; g.beginPath(); g.moveTo(m(x + 13), y - up - 9); g.lineTo(m(w - 4), y - up - 9); g.lineTo(m(w), y - up - 5); g.lineTo(m(w), y - up + 9); g.lineTo(m(x + 17), y - up + 9); g.lineTo(m(x + 13), y - up + 5); g.fill(); g.beginPath(); g.moveTo(m(x), y - 8); g.lineTo(m(x), y - up + 10); g.lineTo(m(x + 10), y - up); g.lineTo(m(x + 17), y - up); glow(g, 1, INK.line, 0.6); write(g, q.t, q.left ? 4 : x + 22, y - up + 5, 12.5, { colour: q.hot ? '#ffffff' : INK.text, weight: q.hot ? 1.15 : 1 }); } }); q.at_ = 28; P.speed = 7; big.group.add(P.group); return P; });
  // (a name that would run out over the panel's right edge is written to the left of its place: it goes out and comes back there. They come when the panel has risen past them, and are gone before it folds)
  const hang = (dt) => tags.forEach((P, i) => { const q = names[i], over = q.x + P.w - TAG.x, side = q.left ? over > big.w - 30 : over > big.w - 4, turns = side !== !!q.left; if (turns && (P.open < 0.02 || big.open < 0.4)) { q.left = side; P.dirty = true; } const d = q.up - q.at_; if (d) { q.at_ = Math.abs(d) < 0.6 || !dt || big.open < 0.4 || P.open < 0.05 ? q.up : q.at_ + d * (1 - Math.exp(-dt * 12)); P.dirty = true; } P.group.position.set(q.x - big.w / 2 + (P.w / 2 - TAG.x) * (q.left ? -1 : 1), big.h / 2 - q.y + TAG.foot - TAG.h / 2, 24); P.show(!q.off && q.on && big.want > 0 && big.open > 0.55 && side === !!q.left); P.update(dt); });
  // (a place on the large table: how high the land stands there)
  const over = (x, z) => (great ? (full.grid ? risen(landAt(full.grid, x, z)[0], full.u.uSoft.value) * (full.known ? standing(seenAt(full.known, x, z)) : 1) : 0) : (high(x, z) + 0.5) * full.u.uLift.value);
  // (and where it comes out on the drawing, seen from the front: the table's depth moves a mark up or down on it)
  const spot = (x, z) => { const o = great ? mid : OFF; V.set(x - o.x, over(x, z), z - o.z); full.slide.localToWorld(V); big.group.worldToLocal(V); const k = A.hudFar / (A.hudFar - V.z); return [V.x * k + big.w / 2, big.h / 2 - V.y * k - (big.group.position.y * (k - 1))]; };
  const M = { rim, big, spot,
    // (close to, the finer of the two grids: the small map's own)
    frame({ sees, line, square, base = 0 }) { wideSees[0] = wideSees[1] = sees; full.u.uEach.value.set(line, square, G.large.high); full.u.uSoft.value.x = base; if (!mini.has || !full.has) return; far ||= [full.grid, full.u.uLand.value]; const [g, t] = sees < 700 ? [mini.grid, mini.u.uLand.value] : far; full.grid = g; full.u.uLand.value = t; full.u.uGrid.value.set(g.n, g.cell, g.n * g.cell / 2); },
    know(g) { const t = new THREE.DataTexture(g.data, g.n, g.n, THREE.RedFormat); t.needsUpdate = true; mini.know(g, t); full.know(g, t); return t; },
    name(i, text, at = null) { const q = names[i], P = tags[i]; if (at) { if (at !== q.at) q.on = false; q.at = at; } if (!P || q.t === text) return; q.off = !text; if (!text) { q.t = ''; return; } q.t = text; P.size(widthOf(text, 12.5) + 48, TAG.h); P.dirty = true; nameT = 0; },
    mini, full, get open() { return big.want > 0; }, get shown() { return rim.group.visible || big.group.visible; }, show(on) { big.show(on); if (on) { big.dirty = true; nameT = 0; for (const q of names) q.on = false; } }, drag(dx) { spin += dx * 0.006; nameT = 0; },
    // (a great land's two grids, once they are read: -> the two pictures, to be put on the graphics card ahead)
    read: (near, far) => [mini.read(near), full.read(far)],
    layout(W, H, spot, { k = W < 700 ? 0.82 : 1, size = [Math.min(1000, W - 56), Math.min(640, H - (W < 700 ? 330 : 130))], at = W < 700 ? 10 : -14, across = null } = {}) {
      big.size(...size); big.group.position.set(0, at, 0); rim.group.scale.setScalar(k); rim.group.position.set(spot[0], spot[1], 0); const see = W < 700 ? wideSees[1] : wideSees[0]; full.u.uR.value = see; full.tip.scale.setScalar((across ? across(big.w, big.h) : Math.min(big.w * (W < 700 ? 0.8 : 0.74), big.h * 1.02)) / (2 * see)); full.tip.position.set(0, -big.h * 0.02, 20); full.at?.(mid.x, mid.z); nameT = 0; big.dirty = true; },
    update(dt, camera, yaw, showMini, ratio) {
      const y = you; mini.u.uPx.value = full.u.uPx.value = ratio;
      rim.show(showMini && big.want === 0); toward(G.goal); if (rim.group.visible || (whole === small && big.group.visible)) small.fill((G.small.beside || 0) / mini.tip.scale.x); const h = north(yaw) + Math.PI / 2; if (Math.abs(Math.atan2(Math.sin(h - head), Math.cos(h - head))) > (great ? 0.005 : 0.02)) { head = h; rim.dirty = true; } rim.update(dt);
      if (rim.group.visible) { if (great) { mini.at(y.x, y.z); if (mini.grid) mini.u.uSoft.value.x = landAt(mini.grid, y.x, y.z)[0]; } else { mini.u.uMid.value.set(y.x, y.z); mini.slide.position.set(-y.x, -high(y.x, y.z), -y.z); } mini.turn.rotation.y = turnOf(yaw); mini.u.uA.value = Math.max(0, rim.open * 2 - 1); mini.u.uTurn.value = -(y.yaw - Math.PI - yaw); mini.tip.visible = mini.has; }
      big.update(dt); full.tip.visible = big.group.visible && big.open > 0.35 && full.has; full.u.uA.value = Math.max(0, big.open * 1.6 - 0.6); full.turn.rotation.y = spin; full.u.uTurn.value = -(y.yaw - Math.PI + spin); if (!big.group.visible) return; if (whole !== small) whole.fill((G.large.beside || 0) / full.tip.scale.x); if (great) { full.at(mid.x, mid.z); if (G.large.base == null && full.grid) full.u.uSoft.value.x = landAt(full.grid, mid.x, mid.z)[0]; }
      if ((nameT -= dt) <= 0) { nameT = great ? 0 : 0.12; big.group.updateMatrixWorld(true); let moved = false; for (const q of names) { if (q.off) { q.on = false; continue; } const [nx, ny] = spot(q.at.x, q.at.z); if (!q.on || Math.abs(nx - q.x) + Math.abs(ny - q.y) > 0.05) { moved = true; q.x = nx; q.y = ny; } q.on = true; }
        // (each name on its own height, clear of the others and of the others' marks; drawn again only when one of them has moved)
        const size = big.w < 560 ? 9.5 : 11.5; if (moved) { apart(names.some((q) => q.off) ? names.filter((q) => !q.off) : names, (t) => widthOf(t, great ? 12.5 : size), !great); if (!great) big.dirty = true; } }
      if (great) hang(dt);
    },
    // (everything drawn once where nobody sees it: warm(true), a picture, warm(false))
    warm(on, camera) { for (const T of [mini, full]) { if (on) { T.had = T.has; T.has = true; } else T.has = T.had; } for (const P of [rim, big, ...tags]) { P.open = P.want = on ? 1 : 0; P.group.visible = on; } if (on) { rim.update(0); const w = big.want; big.want = 0; M.update(0, camera, 0, true, 1); big.want = w; } } };
  return M;
}
