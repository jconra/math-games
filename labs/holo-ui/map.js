// THE MAP: the land itself as light, its shape drawn in height lines, with what stands on it. A small round one in a corner
// that turns as you turn, tipped like a table; the same one over the whole screen on M.
import * as THREE from 'three';
import { Panel, HU, LIGHT } from './holo.js?v=1';
import { drawFrame, glow, INK } from './frame.js?v=1';
import { write, widthOf } from './type.js?v=1';
import { on } from './dials.js?v=1';
import { heightAt, REACH, SPOT } from './stage.js?v=1';
import { PARTNER } from './people.js?v=1';

const VIEW = 30;                           // metres each way on the large map
const LV = `varying vec3 vP; varying vec3 vN; uniform float uLift; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x, position.y * uLift, position.z, 1.0 ); }`;
const LF = `varying vec3 vP; varying vec3 vN; uniform vec2 uMid; uniform float uR, uA, uTime, uRound; uniform vec2 uScan;
void main() {
  float r = uRound > 0.5 ? distance( vP.xz, uMid ) : max( abs( vP.x ), abs( vP.z ) ); if ( r > uR ) discard;
  float h = vP.y / 0.75 + 0.5, f = fwidth( h ), l = 1.0 - smoothstep( 0.4, 1.5, abs( fract( h - 0.5 ) - 0.5 ) / max( f, 1e-4 ) ); l *= clamp( 0.5 / max( f, 1e-4 ), 0.0, 1.0 ); float b = h / 5.0, fb = fwidth( b ), big = 1.0 - smoothstep( 0.6, 1.8, abs( fract( b - 0.5 ) - 0.5 ) / max( fb, 1e-4 ) );
  vec2 g = vP.xz / 10.0, fg = fwidth( g ), q = abs( fract( g - 0.5 ) - 0.5 ) / max( fg, vec2( 1e-4 ) ); float grid = 1.0 - smoothstep( 0.2, 1.1, min( q.x, q.y ) );
  float sweep = fract( uTime * 0.22 ) * uR * 1.35, ring = exp( -pow( ( distance( vP.xz, uMid ) - sweep ) * 26.0 / uR, 2.0 ) ) * uScan.y * ( 1.0 - sweep / uR / 1.35 ), up = clamp( vP.y / 7.0, 0.0, 1.0 );
  float k = 0.10 + 0.16 * up + l * 0.42 + big * 0.35 + grid * 0.13 + ring * 0.45, edge = 1.0 - smoothstep( uR * 0.9, uR, r );
  gl_FragColor = vec4( mix( vec3( 0.10, 0.42, 0.86 ), vec3( 0.62, 0.9, 1.0 ), clamp( l * 0.4 + big * 0.5 + up * 0.3, 0.0, 1.0 ) ) * k, 0.42 ) * uA * ( 0.35 + 0.65 * edge );
}`;
// the marks: 0 a tree, 1 one that can be felled, 2 the crate, 3 the fire, 4 your partner, 5 you
const MV = `attribute float aKind; varying float vK; varying float vIn; uniform float uPx, uR, uRound, uLift; uniform vec2 uMid; void main() { vK = aKind; vIn = uRound > 0.5 ? step( distance( position.xz, uMid ), uR * 0.97 ) : 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position.x, position.y * uLift, position.z, 1.0 ); gl_PointSize = uPx * ( aKind < 0.5 ? 7.0 : aKind < 1.5 ? 12.0 : 17.0 ); }`;
const MF = `varying float vK, vIn; uniform float uTurn, uA; float box( vec2 p, float r ) { vec2 d = abs( p ); return max( max( d.x, d.y ), ( d.x + d.y ) * 0.72 ) - r; }
void main() {
  if ( vIn < 0.5 ) discard; vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; float d; if ( vK > 4.5 ) { float c = cos( uTurn ), s = sin( uTurn ); p = vec2( c * p.x - s * p.y, s * p.x + c * p.y ); d = max( abs( p.x ) * 1.5 + p.y * 0.72 - 0.62, -( abs( p.x ) * 0.8 + p.y * 1.0 ) - 0.42 ); }
  else if ( vK > 3.5 ) d = abs( abs( p.x ) + abs( p.y ) - 0.62 ) - 0.14; else if ( vK > 2.5 ) d = max( abs( p.x ) * 1.25 + p.y * 0.62 - 0.44, -p.y - 0.6 ); else if ( vK > 1.5 ) d = abs( box( p, 0.62 ) ) - 0.13; else if ( vK > 0.5 ) d = min( abs( length( p ) - 0.62 ) - 0.14, length( p ) - 0.2 ); else d = length( p ) - 0.45;
  float w = fwidth( p.x ), a = 1.0 - smoothstep( 0.0, w * 1.6, d ); if ( a < 0.02 ) discard; vec3 c = vK < 0.5 ? vec3( 0.24, 0.62, 0.95 ) * 0.75 : vK < 1.5 ? vec3( 0.45, 0.82, 1.0 ) : vec3( 0.93, 0.99, 1.0 ); gl_FragColor = vec4( c * a, a * ( vK < 0.5 ? 0.4 : 0.9 ) ) * uA; }`;

export function makeMap(A) {
  let geo = null; const lands = [];
  on('relief', (n) => { const g = new THREE.PlaneGeometry(2 * REACH, 2 * REACH, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i))); geo?.dispose(); geo = g; for (const l of lands) l.geometry = g; });
  const mg = new THREE.BufferGeometry(), fixed = [...A.stage.big.map((t) => [t.x, t.z, 0]), ...A.stage.trees.map((t) => [t.x, t.z, 1]), [...SPOT.crate, 2], [...SPOT.fire, 3]], n = fixed.length + 2, pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), kind = new THREE.BufferAttribute(new Float32Array([...fixed.map((f) => f[2]), 4, 5]), 1); fixed.forEach(([x, z], i) => pos.setXYZ(i, x, heightAt(x, z) + 0.4, z)); mg.setAttribute('position', pos); mg.setAttribute('aKind', kind);
  const table = (round, order) => { const u = { uMid: { value: new THREE.Vector2() }, uR: { value: 13 }, uA: { value: 1 }, uRound: { value: round ? 1 : 0 }, uLift: { value: round ? 1 : 1.4 }, uPx: { value: 1 }, uTurn: { value: 0 }, uTime: HU.uTime, uScan: HU.uScan }, land = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: LV, fragmentShader: LF, ...LIGHT, side: THREE.DoubleSide, depthTest: false })), marks = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: u, vertexShader: MV, fragmentShader: MF, ...LIGHT, depthTest: false })); land.renderOrder = order; marks.renderOrder = order + 1; land.frustumCulled = marks.frustumCulled = false; lands.push(land); const turn = new THREE.Group(), tip = new THREE.Group(), slide = new THREE.Group(); slide.add(land, marks); turn.add(slide); tip.add(turn); return { u, tip, turn, slide }; };
  // ── the small one ──
  const R = 74, MIN = 13, mini = table(true, 61); let head = 0, tag = ''; const rim = new Panel({ w: 2 * R + 20, h: 2 * R - 16, depth: false, order: 60, draw: (g, P) => {
    P.hit('map', 0, 0, P.w, P.h, { map: true, tip: 'Open the map' }); const cx = R + 10, cy = R - 12, ry = 0.74, el = (r, a0 = 0, a1 = 6.2832) => { g.beginPath(); g.ellipse(cx, cy, r, r * ry, 0, a0, a1); }; el(R); g.fillStyle = 'rgba(5, 26, 52, 0.42)'; g.fill(); el(R); glow(g, 1.3, INK.line, 0.9); g.save(); g.globalAlpha = 0.5; el(R - 6); glow(g, 0.7, INK.dim, 0.3); g.restore(); for (const a of [0.5, 2.1, 3.64, 5.24]) { el(R + 5, a, a + 0.55); glow(g, 2.4, '#8ad6ff', 0.8); }
    g.save(); g.strokeStyle = INK.soft; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832 + head, k = i % 9 ? 3 : 7; g.moveTo(cx + Math.cos(a) * (R - 1), cy + Math.sin(a) * (R - 1) * ry); g.lineTo(cx + Math.cos(a) * (R - 1 - k), cy + Math.sin(a) * (R - 1 - k) * ry); } g.stroke(); g.restore(); const a = head - Math.PI / 2; write(g, 'N', cx + Math.cos(a) * (R - 14), cy + Math.sin(a) * (R - 14) * ry + 4, 9, { align: 'center', colour: '#ffffff', weight: 1.2 }); } }); A.hud.add(rim.group); rim.group.add(mini.tip); mini.tip.position.set(0, 2, 0); mini.tip.rotation.x = Math.asin(0.74); mini.tip.scale.setScalar((R - 7) / MIN);
  // ── the large one ──
  const full = table(false, 81); full.u.uR.value = VIEW; let spin = 0.0; const big = new Panel({ s: 1, w: 900, h: 560, depth: false, order: 80, draw: (g, P) => {
    const w = P.w, h = P.h, t = w < 560; drawFrame(g, 0, 0, w, h, { cut: [26, 14, 26, 14], steps: { top: [[34, 210, 8]], left: [[h * 0.3, h * 0.6, 7]], right: [[h * 0.36, h * 0.66, 7]], bottom: [[w * 0.3, w * 0.7, 7]] }, lit: ['top0', 'left0', 'right0', 'bottom0'], film: 0.8 }); write(g, 'Map', 32, 38, 18, { colour: INK.hot }); const x = P.hit('shut', w - 62, 12, 48, 42, { act: 'shut' }); g.beginPath(); g.moveTo(w - 46, 24); g.lineTo(w - 30, 40); g.moveTo(w - 30, 24); g.lineTo(w - 46, 40); glow(g, 1.6, x ? '#ffffff' : INK.soft, 0.6); if (!t) write(g, 'M', w - 76, 38, 12, { colour: INK.dim, align: 'right' });
    write(g, '10 m squares' + (t ? '' : ', a line every ¾ m up').replace('¾', '3/4'), 32, h - 20, t ? 9 : 10.5, { colour: INK.soft }); if (!t) write(g, 'Drag to turn', w - 32, h - 20, 10.5, { align: 'right', colour: INK.soft }); { const lx = t ? 34 : w / 2 - 88, ly = t ? h - 40 : h - 24; g.beginPath(); g.arc(lx, ly, 5, 0, 7); glow(g, 1.6, '#8ad6ff', 0.6); write(g, 'a tree you can fell', lx + 15, ly + 4, t ? 9 : 10.5, { colour: INK.soft }); }
    // names, each on a line up from its place
    for (const q of names) { if (!q.on) continue; const up = q.up; g.beginPath(); g.moveTo(q.x, q.y - 7); g.lineTo(q.x, q.y - up + 10); g.lineTo(q.x + 10, q.y - up); g.lineTo(q.x + 18, q.y - up); g.save(); g.globalAlpha = 0.8; glow(g, 0.9, INK.line, 0.5); g.restore(); write(g, q.t, q.x + 23, q.y - up + 4, t ? 9.5 : 11.5, { colour: q.hot ? '#ffffff' : INK.text, weight: q.hot ? 1.15 : 1 }); } } }); A.hud.add(big.group); big.group.add(full.tip); full.tip.rotation.x = 0.86; full.tip.visible = false; big.speed = 2.8;
  const names = [{ t: 'You', hot: true, up: 52 }, { t: PARTNER, hot: true, up: 76 }, { t: 'Crate', x0: SPOT.crate, up: 34 }, { t: 'Fire pit', x0: SPOT.fire, up: 30 }], V = new THREE.Vector3(); let nameT = 0;
  return { rim, big, get open() { return big.want > 0; }, show(on) { big.show(on); if (on) { big.dirty = true; nameT = 0; } }, drag(dx) { spin += dx * 0.006; nameT = 0; },
    layout(W, H, spot) { big.size(Math.min(1000, W - 56), Math.min(640, H - (W < 700 ? 330 : 130))); big.group.position.set(0, W < 700 ? 10 : -14, 0); const k = W < 700 ? 0.82 : 1; rim.group.scale.setScalar(k); rim.group.position.set(spot[0], spot[1], 0); const see = W < 700 ? 23 : VIEW; full.u.uR.value = see; full.tip.scale.setScalar(Math.min(big.w * (W < 700 ? 0.8 : 0.74), big.h * 1.02) / (2 * see)); full.tip.position.set(0, -big.h * 0.02, 20); },
    update(dt, camera, yaw, showMini, ratio) {
      const y = A.people.you, p = A.people.partner; pos.setXYZ(n - 2, p.x, heightAt(p.x, p.z) + 0.6, p.z); pos.setXYZ(n - 1, y.x, heightAt(y.x, y.z) + 0.8, y.z); A.stage.trees.forEach((t, i) => kind.setX(A.stage.big.length + i, t.state === 'up' ? 1 : -9)); pos.needsUpdate = kind.needsUpdate = true; mini.u.uPx.value = full.u.uPx.value = ratio;
      rim.show(showMini && big.want === 0); const h = -yaw; if (Math.abs(Math.atan2(Math.sin(h - head), Math.cos(h - head))) > 0.02) { head = h; rim.dirty = true; } rim.update(dt); if (rim.group.visible) { mini.u.uMid.value.set(y.x, y.z); mini.slide.position.set(-y.x, -heightAt(y.x, y.z), -y.z); mini.turn.rotation.y = -yaw; mini.u.uA.value = Math.max(0, rim.open * 2 - 1); mini.u.uTurn.value = -(y.yaw - Math.PI - yaw); }
      big.update(dt); full.tip.visible = big.group.visible && big.open > 0.35; full.u.uA.value = Math.max(0, big.open * 1.6 - 0.6); full.turn.rotation.y = spin; full.u.uTurn.value = -(y.yaw - Math.PI + spin); if (!big.group.visible) return;
      if ((nameT -= dt) <= 0) { nameT = 0.12; big.group.updateMatrixWorld(true); for (const q of names) { const [x, z] = q.t === 'You' ? [y.x, y.z] : q.t === PARTNER ? [p.x, p.z] : q.x0; V.set(x, (heightAt(x, z) + 0.5) * 1.4, z); full.slide.localToWorld(V); big.group.worldToLocal(V); // (seen from the front: the table's depth moves a mark up or down on the drawing)
        const k = A.hudFar / (A.hudFar - V.z); q.x = V.x * k + big.w / 2; q.y = big.h / 2 - V.y * k - (big.group.position.y * (k - 1)); q.on = true; }
        // (each name on its own height, clear of the others)
        const size = big.w < 560 ? 9.5 : 11.5, put = []; for (const q of names.slice().sort((a, b) => a.y - b.y)) { const w = widthOf(q.t, size) + 34; q.up = 28; while (q.up < 160 && put.some((p) => Math.abs(p.y - (q.y - q.up)) < 19 && q.x < p.x + p.w && p.x < q.x + w)) q.up += 6; put.push({ x: q.x, y: q.y - q.up, w }); } big.dirty = true; }
    } };
}
