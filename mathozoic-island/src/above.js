// THE VIEW FROM ABOVE, for planning (base.js): the eye rises from behind your shoulder (or out of your own eyes) to over the base, moves, zooms and turns there, and comes
// down again to the very place it left. Never a cut, never under the ground, never inside a tree.
// A JUNGLE FROM ABOVE IS ALL CROWNS, so the trees make way: each tall plant sinks into the ground by its own distance from the eye, the way every plant of the island already comes
// and goes (labs/flora/lib/rise.js: each kind's own numbers, handed other ones while you plan), in a wave that runs outward ahead of the rising eye and back as it comes down.
// What stood there is left in light: the trunk, as thick as it is, and a faint ring as wide as its crown. No file of the island knows of it.
//   const V = makeAbove({ scene, camera, isle, look, lab, home })      look: rules.js plan.look, 'sunk' (as above) | 'light' (the island dimmed, all that matters drawn in light) | 'plain'
//     isle(): the island; lab: { x, z, r }; home(): [x, z] where you stand
//   V.go(true, { yaw, out })   up: from where the camera is this moment; yaw: the way it looks; out: a point [x, y, z] to go by first (out of a door), or null       V.go(false)   down again
//   V.step(dt) -> true while it has the camera (V.k: 0 on foot, 1 above)          V.warm(on)  all of it drawn once unseen, so that nothing is made ready as you first go up (-> true when the ground's sheet is laid: a few rows a frame)
//   V.hold(x, y), V.drag(x, y)   a point of the ground is taken hold of, and kept under the pointer          V.turn(dx, dy), V.zoom(steps)
//   V.slide(right, on, dt)       the keys' way to move it: -1 to 1 each, by the way it looks; every frame, 0 and 0 too (it comes to rest gently). Faster from higher up
//   V.ground(x, y) -> [x, z]     the ground under a point of the picture (points from its corner), or null     V.size(W, H, lift)   lift: how far up the picture its middle is (a panel lies low)
//   V.bar(list)    what is in the way: [{ id, kind: 'tree' | 'boulder', no: true if you cannot clear it }]           V.grid { uGrid, uAt }: labs/holo-ui/plan.js draws its blue grid with them
import * as THREE from 'three';
import { HU, LIGHT } from '../../labs/holo-ui/holo.js?v=10';
import { DIALS } from './quality.js?v=20';

export const EYE = { up: 1.7, down: 1.45, pitch: 1.1, tilt: [0.75, 1.5], far: 40, dist: [13, 78], stray: 95, clear: 5, sink: 2.7, least: 62 };     // (seconds up and down; how steeply it looks down, radians, and between what; metres from the ground it looks at, and between what; how far from you it may go; over the ground at the least; the trees sunk so many times its height round it, and at least so far)
const TALL = ['fig', 'crown', 'tall', 'tallDark', 'tallIvy', 'palm', 'palmTall', 'treeFern', 'banana', 'bamboo', 'horsetail'];                       // (labs/dino/jungle.js: the kinds that stand over your head)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (k) => k * k * k * (k * (6 * k - 15) + 10), out3 = (k) => 1 - (1 - k) ** 3, MARKS = 700, SEG = 26;

// the grid, and the drawing of the land: one sheet laid on the ground, a corner every `cell` metres, moved a whole number of cells at a time so that it lies still
function sheet(scene, n, cell, fragment, uniforms, order, over) {
  const g = new THREE.PlaneGeometry(n * cell, n * cell, n, n).rotateX(-Math.PI / 2), P = g.attributes.position, wet = new THREE.BufferAttribute(new Float32Array(P.count), 1); g.setAttribute('aWet', wet);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...LIGHT, depthTest: !over, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, extensions: { derivatives: true },
    vertexShader: 'attribute float aWet; varying vec3 vG; varying float vWet; void main() { vWet = aWet; vG = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vG, 1.0 ); }', fragmentShader: fragment })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m);
  // (laid anew a few rows a frame when `ms` says how long it may take: -> done)
  let at = null, todo = null; return { m, at: () => at, lay(I, x, z, ms = Infinity) {
    const X = Math.round(x / cell) * cell, Z = Math.round(z / cell) * cell; if (!todo && at && at[0] === X && at[1] === Z) return true; if (!todo || todo.X !== X || todo.Z !== Z) todo = { X, Z, i: 0, y: new Float32Array(P.count), w: new Float32Array(P.count) }; const t0 = performance.now(), row = n + 1;
    while (todo.i < P.count) { for (let k = 0; k < row; k++, todo.i++) { const a = X + P.getX(todo.i), b = Z + P.getZ(todo.i), h = I.heightAt(a, b), w = I.waterDepthAt(a, b); todo.y[todo.i] = h + Math.max(0, w); todo.w[todo.i] = w > 0 ? w : -0.05 - Math.max(0, (I.L.sea ?? -1e3) < h ? Math.min(3, h - (I.L.sea ?? -1e3)) * 0.02 : 0); } if (performance.now() - t0 > ms && todo.i < P.count) return false; }
    // (dry ground beside water: how far it stands above it, so the water's edge is a line and no staircase)
    if (over) { const w = todo.w, y = todo.y, r = n + 1, dry = w.slice(); for (let i = 0; i < P.count; i++) { if (w[i] > 0) continue; const c = i % r; let up = -1e9; for (const [a, b] of [[-1, -r], [0, -r], [1, -r], [-1, 0], [1, 0], [-1, r], [0, r], [1, r]]) { const j = i + a + b; if (c + a < 0 || c + a >= r || j < 0 || j >= P.count || !(w[j] > 0)) continue; up = Math.max(up, y[j]); } if (up > -1e8) dry[i] = Math.min(-0.001, up - y[i]); } todo.w = dry; }
    for (let i = 0; i < P.count; i++) { P.setY(i, todo.y[i] + 0.07); wet.setX(i, todo.w[i]); } P.needsUpdate = wet.needsUpdate = true; m.position.set(X, 0, Z); at = [X, Z]; todo = null; return true; } };
}
const LINES = 'float lines( vec2 p, float s, float w ) { vec2 q = p / s, f = fwidth( q ), d = abs( fract( q - 0.5 ) - 0.5 ) / max( f, vec2( 1e-5 ) ); vec2 k = 1.0 - smoothstep( w, w + 1.0, d ); return max( k.x, k.y ) * clamp( 0.35 / max( f.x, f.y ), 0.0, 1.0 ); }';
// (the Hologram UI Lab's own grid, labs/holo-ui/stage.js, as light on whatever ground there is: out from the pointer, a brighter line every five metres)
const GRID = `varying vec3 vG; uniform float uGrid, uK; uniform vec2 uAt; ${LINES}
void main() { if ( uGrid < 0.001 ) discard; float r = distance( vG.xz, uAt ), open = uGrid * 26.0, k = ( 1.0 - smoothstep( open - 3.0, open, r ) ) * exp( -r * 0.07 ) * uK, a = lines( vG.xz, 1.0, 0.35 ), b = lines( vG.xz, 5.0, 0.9 ); vec2 q = abs( fract( vG.xz - 0.5 ) - 0.5 );
  float glow = exp( -min( q.x, q.y ) * 22.0 ) * 0.16, wave = exp( -pow( ( r - open + 1.6 ) * 0.9, 2.0 ) ) * ( 1.0 - smoothstep( 0.86, 1.0, uGrid ) );
  vec3 c = vec3( 0.12, 0.5, 1.0 ) * ( a * 0.55 + b * 0.75 + glow + 0.04 ) + vec3( 0.5, 0.82, 1.0 ) * ( b * 0.25 + wave * ( 0.3 + a ) ); gl_FragColor = vec4( c * k, ( 0.3 + 0.45 * max( a, b ) ) * k ); }`;
// (the land drawn: a line every metre up, a stronger one every five, the water's edge, and the water)
const LAND = `varying vec3 vG; varying float vWet; uniform float uK; uniform vec2 uMid;
void main() { float f = max( fwidth( vG.y ), 1e-5 ), a = 1.0 - smoothstep( 0.5, 1.5, abs( fract( vG.y - 0.5 ) - 0.5 ) / f ), b = 1.0 - smoothstep( 0.8, 1.9, abs( fract( vG.y / 5.0 - 0.5 ) - 0.5 ) * 5.0 / f ), w = smoothstep( 0.0, 0.05, vWet ), e = 1.0 - smoothstep( 1.0, 2.4, abs( vWet ) / max( fwidth( vWet ), 1e-5 ) ), k = ( 1.0 - smoothstep( 48.0, 62.0, distance( vG.xz, uMid ) ) ) * uK;
  a *= clamp( 0.3 / f, 0.0, 1.0 ) * ( 1.0 - w ); vec3 c = vec3( 0.12, 0.45, 0.85 ) * ( a * 0.4 + b * 0.5 * ( 1.0 - w ) ) + vec3( 0.05, 0.22, 0.5 ) * w + vec3( 0.6, 0.9, 1.0 ) * e * 0.8; gl_FragColor = vec4( c * k, k * ( 0.12 + 0.3 * w ) ); }`;

export function makeAbove({ scene, camera, isle, look = 'sunk', lab, home }) {
  const S = { on: false, k: 0, dist: EYE.far, want: EYE.far, yaw: 0, pitch: EYE.pitch, x: 0, z: 0, y: 0, W: 1, H: 1, lift: 0 }, P0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), P1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), T = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), A = new THREE.Vector3(), group = new THREE.Group(); let by = null; group.name = 'above'; scene.add(group);
  const I = () => isle(), height = (x, z) => I().heightAt(x, z), top = (x, z) => height(x, z) + Math.max(0, I().waterDepthAt(x, z));

  // ── the trees make way ──
  const sunk = { a: 0, b: 0, of: [] }, U = { uSunk: { value: new THREE.Vector2(0, 1) }, uK: { value: 0 }, uTime: HU.uTime, uPx: { value: 0.05 } };
  function sink(r) {
    if (look !== 'sunk') return; const on = r > 0; if (!on) { for (const s of sunk.of) delete s.riseNow; sunk.of.length = 0; sunk.b = 0; return; }
    sunk.a = Math.max(0.02, r); sunk.b = r * 1.16 + Math.min(6, r); if (!sunk.of.length) for (const [k, q] of I().plants?.kinds || []) if (TALL.includes(k)) { q.s.riseNow = function () { const v = this._rise; v[0] = sunk.b; v[1] = sunk.a; v[2] = 0; v[3] = this.H; return v; }; sunk.of.push(q.s); }
  }

  // ── what stood there, in light ── (one draw: each a ring at its foot and one at the height of a fence, the wall between them, and its crown's ring)
  const geo = new THREE.InstancedBufferGeometry(), put = [], ix = []; for (let part = 0; part < 4; part++) for (let i = 0; i <= SEG; i++) for (const e of [0, 1]) put.push(i / SEG * 6.283185, e, part); for (let part = 0; part < 4; part++) for (let i = 0; i < SEG; i++) { const a = (part * (SEG + 1) + i) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(put, 3)); geo.setIndex(ix); const aP = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4), aQ = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4); geo.setAttribute('aP', aP); geo.setAttribute('aQ', aQ); geo.instanceCount = 0;
  // (aP: its foot, and how thick; aQ: the crown's radius, how a long one lies and half its length (a boulder: heading, half), and what it is: 0 a tree, 1 in the way, 2 in the way and not to be cleared, +4 a boulder; 7: the lab or an animal, in the look all of light)
  const marks = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, ...LIGHT, depthTest: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aP, aQ; uniform vec2 uSunk; uniform float uPx; varying float vPart, vE, vA, vShown, vWhat, vStone;
void main() { float a = position.x, e = position.y, stone = step( 3.5, aQ.w ); vPart = position.z; vE = e; vA = a; vStone = stone; vWhat = aQ.w - 4.0 * stone; vShown = stone > 0.5 ? 1.0 : smoothstep( 0.05, 0.6, smoothstep( uSunk.y, uSunk.x, distance( cameraPosition, aP.xyz ) ) );
  float hot = step( 0.5, vWhat ), px = uPx * distance( cameraPosition, aP.xyz ), thin = max( 0.05, px * mix( 1.3, 2.0, hot ) ), tall = stone > 0.5 ? 0.0 : 1.3, r = aP.w, y = 0.06; vec2 d = vec2( sin( a ), cos( a ) );
  if ( vPart < 0.5 ) { r += e * thin; } else if ( vPart < 1.5 ) { r += e * thin; y = tall; } else if ( vPart < 2.5 ) { y = e * tall; } else { r = aQ.x * ( 1.0 + 0.055 * sin( a * 7.0 + aP.x ) + 0.03 * sin( a * 12.0 + aP.z ) ) + e * thin * 0.9; y = 0.3; }
  vec2 u = vec2( sin( aQ.y ), cos( aQ.y ) ) * aQ.z; vec2 q = d * r + u * sign( dot( d, u ) + 1e-6 ); gl_Position = projectionMatrix * viewMatrix * vec4( aP.x + q.x, aP.y + y, aP.z + q.y, 1.0 ); }`,
    fragmentShader: `uniform float uK, uTime; varying float vPart, vE, vA, vShown, vWhat, vStone; void main() { float all = step( 2.5, vWhat ), hot = step( 0.5, vWhat ), no = step( 1.5, vWhat ) * ( 1.0 - all ), beat = mix( 0.82 + 0.18 * sin( uTime * 4.0 ), 0.8, all ), k = 0.0; if ( vStone > 0.5 && ( vPart > 0.5 || hot < 0.5 ) ) discard;
  if ( vPart < 0.5 ) k = mix( 0.42, 1.0, hot ); else if ( vPart < 1.5 ) k = mix( 0.8, 1.0, hot ); else if ( vPart < 2.5 ) k = mix( 0.2, 0.42, hot ) * ( 0.35 + 0.65 * vE ); else { k = mix( 0.2, 0.5, hot ); if ( hot > 0.5 && fract( vA * 3.8197 ) > 0.6 ) discard; }
  if ( no > 0.5 && vPart < 2.5 && fract( vA * 1.9099 ) > 0.62 ) discard; k *= vShown * uK * mix( 1.0, beat, hot ); if ( k < 0.004 ) discard; vec3 c = mix( vec3( 0.3, 0.68, 1.0 ), vec3( 0.9, 0.98, 1.0 ), hot ); gl_FragColor = vec4( c * k, k * mix( 0.35, 0.6, hot ) ); }` })); marks.frustumCulled = false; marks.renderOrder = 11; marks.visible = false; group.add(marks);
  let round = null, bad = new Map(), stale = true, seen = [], warmed = null;
  // (crowns by their kind's own recipe; a tree as it stands now)
  const crownOf = (t) => { const p = I().plants, s = p.kinds.get(t.kind)?.s, r = p.flora.recipeOf(t.kind); return r && s ? Math.min(r.crown?.r?.[0] ?? 2.5, 9) * t.height / s.H : 2.5; };
  function markAll() {
    stale = false; const N = I().near(S.x, S.z, DIALS.planMarks.value); round = [S.x, S.z]; seen = N; let n = 0; const add = (x, z, r, a, b, c, w) => { if (n >= MARKS) return; aP.setXYZW(n, x, height(x, z), z, r); aQ.setXYZW(n++, a, b, c, w); }, what = (id) => { const q = bad.get(id); return q ? (q.no ? 2 : 1) : 0; };
    for (const t of N.trunks) if (t.young !== true) add(t.x, t.z, t.r, crownOf(t), 0, 0, what(t.id)); for (const b of N.boulders) { const w = what(b.id); if (w || look === 'light') add(b.x, b.z, b.r + 0.1, 0, b.heading || 0, b.half || 0, 4 + (w || 0)); } if (look === 'light') { add(lab.x, lab.z, lab.r, 0, 0, 0, 7); for (const a of N.animals) add(a.x, a.z, a.wide / 2, 0, a.heading, a.half, 7); } geo.instanceCount = n; aP.needsUpdate = aQ.needsUpdate = true;
  }

  // ── the ground's two sheets ──
  const grid = { uGrid: { value: 0 }, uAt: { value: new THREE.Vector2() } }, G = sheet(group, 72, 1, GRID, { ...grid, uK: U.uK }, 9, false), uMid = { value: new THREE.Vector2() }, land = look === 'light' ? sheet(group, 84, 1.5, LAND, { uK: U.uK, uMid }, 8, true) : null;
  const dim = look === 'light' ? new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: U.uK }, ...LIGHT, depthTest: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4( vec3( 0.004, 0.02, 0.05 ) * uK, 0.86 * uK ); }' })) : null; if (dim) { dim.frustumCulled = false; dim.renderOrder = 7; dim.visible = false; group.add(dim); }

  // ── where the eye is ──
  function pose(p, q) {
    // (the picture's middle is lifted off a panel that lies along its foot: what it looks at is moved toward the eye by as much)
    const low = S.lift * 2 * S.dist * Math.tan(camera.fov * Math.PI / 360) / Math.sin(S.pitch), sx = Math.sin(S.yaw), cx = Math.cos(S.yaw), c = Math.cos(S.pitch); T.set(S.x - sx * low, S.y, S.z - cx * low); p.set(T.x - sx * c * S.dist, S.y + Math.sin(S.pitch) * S.dist, T.z - cx * c * S.dist);
    const g = top(p.x, p.z) + EYE.clear; if (p.y < g) p.y = g; q.setFromRotationMatrix(M.lookAt(p, T, UP));
  }
  // (never farther from where you stand than EYE.stray; push: how hard the keys push it just now, which comes and goes gently)
  const push = [0, 0], near = (x, z) => { const [hx, hz] = home(), l = Math.hypot(x - hx, z - hz), k = l > EYE.stray ? EYE.stray / l : 1; return [hx + (x - hx) * k, hz + (z - hz) * k]; };
  const V = {
    S, grid, group, look, get k() { return S.k; }, get on() { return S.on; }, get seen() { return seen; }, U,
    go(on, { yaw = S.yaw, out = null } = {}) {
      if (on && !S.on && S.k === 0) { const [x, z] = home(), d = Math.hypot(lab.x - x, lab.z - z), w = d < 40 ? 0.12 : 0; P0.copy(camera.position); Q0.copy(camera.quaternion); by = out && new THREE.Vector3(...out); S.yaw = yaw; S.pitch = EYE.pitch; S.x = x + Math.sin(yaw) * 3 * (1 - w) + (lab.x - x) * w; S.z = z + Math.cos(yaw) * 3 * (1 - w) + (lab.z - z) * w; S.y = top(S.x, S.z); S.dist = S.want = EYE.far * (S.W < S.H ? 1.15 : 1); stale = true; } S.on = on;
    },
    step(dt) {
      S.k = clamp(S.k + (S.on ? dt / EYE.up : -dt / EYE.down), 0, 1); if (S.k === 0) { if (!S.on) { sink(0); marks.visible = G.m.visible = false; if (land) land.m.visible = dim.visible = false; camera.position.copy(P0); camera.quaternion.copy(Q0); return false; } }
      S.dist += (S.want - S.dist) * (1 - Math.exp(-dt * 9)); S.y += (top(S.x, S.z) - S.y) * (1 - Math.exp(-dt * 5)); pose(P1, Q1); const turn = soft(clamp(S.k * 1.18, 0, 1));
      if (by) { const u = clamp(S.k / 0.42, 0, 1), v = soft(clamp((S.k - 0.3) / 0.7, 0, 1)); D.lerpVectors(P0, by, u * u * (3 - 2 * u)); camera.position.lerpVectors(D, P1, v); } else { const a = soft(clamp((S.k - 0.2) / 0.8, 0, 1)); camera.position.lerpVectors(P0, P1, a); camera.position.y = P0.y + (P1.y - P0.y) * Math.pow(soft(clamp(S.k / 0.92, 0, 1)), 0.75); } camera.quaternion.slerpQuaternions(Q0, Q1, turn);
      if (S.k > 0.25 && S.k < 1) { const g = top(camera.position.x, camera.position.z) + 1; if (camera.position.y < g) camera.position.y = g; }
      const g = height(camera.position.x, camera.position.z); sink(Math.max(EYE.least, (P1.y - Math.min(g, S.y)) * EYE.sink) * out3(clamp(S.k / 0.42, 0, 1))); U.uSunk.value.set(look === 'sunk' ? sunk.a : 1e6, look === 'sunk' ? sunk.b : 1e7); U.uK.value = clamp((S.k - 0.35) / 0.5, 0, 1); U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / S.H;
      marks.visible = U.uK.value > 0 && (look !== 'plain' || bad.size > 0); if (marks.visible && (stale || !round || Math.hypot(S.x - round[0], S.z - round[1]) > 14)) markAll(); if (dim) { dim.visible = land.m.visible = U.uK.value > 0; uMid.value.set(S.x, S.z); if (dim.visible && (!land.at() || Math.hypot(land.at()[0] - S.x, land.at()[1] - S.z) > 9)) land.lay(I(), S.x, S.z, 3); }
      G.m.visible = grid.uGrid.value > 0.001 && U.uK.value > 0; if (G.m.visible) { const a = grid.uAt.value, q = G.at(); if (!q || Math.hypot(q[0] - a.x, q[1] - a.y) > 7) G.lay(I(), a.x, a.y); } camera.updateMatrixWorld(); return true;
    },
    // ── moved by the pointer ──
    ray(x, y) { A.set(x / S.W * 2 - 1, 1 - y / S.H * 2, 0.5).unproject(camera).sub(camera.position).normalize(); return A; },
    ground(x, y) { if (S.k < 1) return null; const d = V.ray(x, y); if (d.y > -0.12) return null; const p = camera.position; let t = 0, a = 0; for (; t < 260; t += 0.6) { if (p.y + d.y * t < top(p.x + d.x * t, p.z + d.z * t)) break; a = t; } if (t >= 260) return null; for (let i = 0; i < 8; i++) { const m = (a + t) / 2; if (p.y + d.y * m < top(p.x + d.x * m, p.z + d.z * m)) t = m; else a = m; } return [p.x + d.x * t, p.z + d.z * t]; },
    held: null, hold(x, y) { const g = V.ground(x, y); V.held = g ? [g[0], top(...g), g[1]] : null; return !!g; },
    drag(x, y) { if (!V.held) return; const d = V.ray(x, y); if (d.y > -0.12) return; const p = camera.position, t = (V.held[1] - p.y) / d.y, mx = V.held[0] - p.x - d.x * t, mz = V.held[2] - p.z - d.z * t; const [nx, nz] = near(S.x + mx, S.z + mz); p.x += nx - S.x; p.z += nz - S.z; S.x = nx; S.z = nz; camera.updateMatrixWorld(); },
    slide(right, on, dt) {
      const l = Math.max(1, Math.hypot(right, on)), e = 1 - Math.exp(-dt * 9); push[0] += (right / l - push[0]) * e; push[1] += (on / l - push[1]) * e; if (!right && !on && Math.hypot(...push) < 0.01) { push[0] = push[1] = 0; return; }
      const s = Math.sin(S.yaw), c = Math.cos(S.yaw), v = S.dist * 0.6 * dt; [S.x, S.z] = near(S.x + (s * push[1] - c * push[0]) * v, S.z + (c * push[1] + s * push[0]) * v);
    },
    turn(dx, dy) { S.yaw -= dx * 0.0055; S.pitch = clamp(S.pitch + dy * 0.004, ...EYE.tilt); }, zoom(n) { S.want = clamp(S.want * Math.exp(0.13 * n), ...EYE.dist); }, spread(k) { S.want = S.dist = clamp(S.dist * k, ...EYE.dist); }, twist(a) { S.yaw += a; },
    size(W, H, lift = 0) { S.W = W; S.H = H; S.lift = lift; },
    bar(list) { bad = new Map(list.map((q) => [q.id, q])); stale = true; }, again() { stale = true; },
    // (all of it drawn once where nobody sees, so nothing is made ready as you first go up)
    warm(on) { if (on && !warmed) { const [x, z] = warmed = home(); S.x = x; S.z = z; markAll(); grid.uAt.value.set(x, z); return false; } if (on && !G.lay(I(), ...warmed, 3)) return false; marks.visible = G.m.visible = on; if (land) land.m.visible = dim.visible = on; return true; },
  };
  return V;
}
