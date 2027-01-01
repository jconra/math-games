// THE BALL'S EDGE ON REAL GROUND, in a game's world (lab.js, `ground`). The lab's floor is flat; the land round it is a little
// higher here and a little lower there. So that there is no gap and nothing floats, all of it is laid on the land's own height,
// asked for point by point, in the plan's metres:
//   the lip    the thin rim of turned soil (world.js LIP), standing on the land at the ball's edge, with a bank on its inner side that
//              goes down past the lower of the land and the floor, so nobody sees in under the grass where the land is higher
//   the earth  the ball's own cut side, from the floor down into the lip: it shows where the land is lower
//   the torn band   the land pressed flat and torn, three metres out: a skin over the page's own ground, see-through outward
// The colours are world.js's own. Lit by the page's lights, as the page's ground is.
import * as THREE from 'three';
import { NOISE, LIP } from './world.js?v=16';
import { on } from './dials.js?v=3';

// (world.js's noise, in JavaScript, for the shapes)
const fr = (v) => v - Math.floor(v), mix = (a, b, k) => a + (b - a) * k, step3 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function h2(x, y) { let a = fr(x * 0.1031), b = fr(y * 0.103); const d = a * (b + 33.33) + b * (a + 33.33); a += d; b += d; return fr((a + b) * a); }
export function n2(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
const torn = (a) => 0.4 + 0.6 * step3(0.25, 0.75, n2(a * 0.8, 3) * 0.65 + n2(a * 3.1, 9) * 0.35);
// how far out the ball is at a height (the plan's)
const outAt = (S, y) => Math.sqrt(Math.max(0, S.r * S.r - (y - S.y) ** 2));
export const BANK = 0.35, WIDE = 3;                       // (how far below the lower of the two the bank goes; how far out the band reaches)

// THE LIP AND THE BANK as rows of points, one way round: `heightAt(x, z)` the land in the plan. Plain numbers, for the tests too
export function lipRows(S, heightAt, n) {
  const rows = [], R0 = outAt(S, 0);
  for (let i = 0; i <= n; i++) {
    const a = (i % n) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = torn((a > Math.PI ? a - 2 * Math.PI : a) * R0); let g = heightAt(S.x + c * R0, S.z + s * R0); g = heightAt(S.x + c * outAt(S, g), S.z + s * outAt(S, g));
    const inner = outAt(S, g) + 0.004, low = Math.min(g, 0) - BANK, row = [[S.x + c * (outAt(S, low) + 0.004), low, S.z + s * (outAt(S, low) + 0.004)]];
    for (const k of [0, 0.22, 0.5, 0.78, 1]) { const q = n2(c * R0 * 6.1 + k * 7, s * R0 * 6.1), out = inner + k * LIP.wide * w * (0.8 + 0.4 * q), x = S.x + c * out, z = S.z + s * out, up = LIP.high * w * (k < 0.01 ? 0.8 : k < 0.3 ? 1 : k < 0.6 ? 0.55 : k < 0.9 ? 0.25 : -1) * (0.35 + 0.85 * q); row.push([x, (k ? heightAt(x, z) : g) + up, z]); }
    rows.push(row);
  }
  return rows;
}
// a sheet from rows of points
function sheet(g, rows, extra = null) {
  const m = rows[0].length, P = [], ix = [], E = []; rows.forEach((r, i) => r.forEach((p, k) => { P.push(...p.slice(0, 3)); if (extra) E.push(...p.slice(3)); if (i && k) { const v = i * m + k; ix.push(v - m - 1, v - 1, v - m, v - m, v - 1, v); } }));
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(E, rows[0][0].length - 3)); g.setIndex(ix); g.deleteAttribute('normal') /* (three.js works the new ones out into the old list, however long that was: with other steps of `labEdge` the list was too short, and the graphics card drew none of it) */; g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const SOIL = 'vec3( 0.105, 0.068, 0.04 )';
function ground(mat, head, colour) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; ${head ? `attribute vec3 aBand; varying vec3 vBand;` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvG = transformed; ${head ? 'vBand = aBand;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; ${head}\n${NOISE}`).replace('#include <color_fragment>', colour);
  };
  mat.customProgramCacheKey = () => 'footing' + colour.length; return mat;
}
export function makeFooting() {
  const group = new THREE.Group(), mesh = (name, mat, more = {}) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.name = name; m.receiveShadow = true; Object.assign(m, more); group.add(m); return m; }; group.visible = false; group.name = 'footing';
  const lip = mesh('lip', ground(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide }), '', `
  float clod = n2( vG.xz * 11.0 ) * 0.55 + n2( vG.xz * 29.0 + vG.y * 40.0 ) * 0.45; diffuseColor.rgb = ${SOIL} * ( 0.5 + clod );`));
  // (the earth's layers as world.js has them on the ball lifted out: its top metre is all that is ever seen here; over it the floor's steel plate)
  const earth = mesh('earth', ground(new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0, side: THREE.DoubleSide }), '', `
  vec2 q = vec2( atan( vG.x, vG.z ) * 9.0, vG.y ); float g = f2( q * 1.6 ), fine = n2( q * 15.0 ), st = n2( q * vec2( 2.3, 3.2 ) + 9.0 );
  diffuseColor.rgb = mix( vec3( 0.13, 0.082, 0.05 ), vec3( 0.36, 0.34, 0.31 ), smoothstep( 0.86, 0.9, st ) * 0.45 ) * ( 1.0 + 0.5 * g + 0.3 * fine );
  if ( vG.y > -0.055 ) diffuseColor.rgb = vec3( 0.2, 0.205, 0.21 ) * ( 0.9 + 0.2 * fine );`));
  // (aBand: the way round in metres, how far out from the ball's edge, how wide the torn soil is there)
  const band = mesh('band', ground(new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), 'varying vec3 vBand;', `
  float a = vBand.x, out1 = vBand.y, w = vBand.z, blade = n2( vec2( vG.x * 46.0, vG.z * 19.0 ) ) * 0.55 + n2( vec2( vG.z * 52.0 + 5.0, vG.x * 17.0 ) ) * 0.45;
  float lie = n2( vec2( a * 17.0, out1 * 2.2 ) ) * 0.6 + n2( vec2( a * 41.0, out1 * 4.0 ) ) * 0.4, press = 1.0 - smoothstep( 0.35, 1.0, out1 / ( ${LIP.flat} * ( 0.55 + 0.45 * w ) ) );
  float clod = n2( vG.xz * 9.0 ) * 0.6 + n2( vG.xz * 23.0 ) * 0.4, soil = 1.0 - smoothstep( 0.75, 1.15, out1 / ( 0.55 * w ) + ( clod - 0.5 ) * 0.9 );
  vec3 c = mix( vec3( 0.115, 0.125, 0.045 ), vec3( 0.235, 0.225, 0.095 ), lie ) * ( 0.7 + 0.6 * blade ); diffuseColor.rgb = mix( c, ${SOIL} * ( 0.55 + 0.9 * clod ), soil ); diffuseColor.a = max( press * 0.8, soil );`), { renderOrder: 1 });
  let last = null, fine = [420, 9];
  function lay(S, heightAt) {
    last = [S, heightAt]; if (!(outAt(S, 0) > 1)) { group.visible = false; return; }
    const [n, across] = fine, rows = lipRows(S, heightAt, n); sheet(lip.geometry, rows);
    sheet(earth.geometry, rows.map((r, i) => { const a = (i % n) / n * Math.PI * 2, low = r[0][1]; return [-0.004, -0.055, low * 0.5, low].map((y) => [S.x + Math.cos(a) * (outAt(S, y) - 0.012), y, S.z + Math.sin(a) * (outAt(S, y) - 0.012)]); }));
    const R0 = outAt(S, 0); sheet(band.geometry, rows.map((r, i) => { const a = (i % n) / n * Math.PI * 2, t = (a > Math.PI ? a - 2 * Math.PI : a) * R0, w = torn(t), from = Math.hypot(r[1][0] - S.x, r[1][2] - S.z), turn = (i === n ? 1 : i / n) * 2 * Math.PI * R0; return Array.from({ length: across + 1 }, (_, k) => { const out = WIDE * (k / across) ** 1.4, x = S.x + Math.cos(a) * (from + out), z = S.z + Math.sin(a) * (from + out); return [x, heightAt(x, z) + 0.015, z, turn, out, w]; }); }), 'aBand');
  }
  on('labEdge', (v) => { fine = v; if (last) lay(...last); });
  return { group, lip, earth, band, lay, forget() { last = null; },
    // (laid once more on the same land: it may have been laid before that was drawn in its finest, which it lies on to the centimetre)
    again() { if (last) lay(...last); } };
}
